import {
  ReplayPlayer,
  ReplayRecorder,
  replaySchema,
  replaySettingsSchema,
  type ReplayFile,
  type ReplayHeader,
} from '../core/replay';
import {
  createMemorySaveStore,
  loadSettings,
  missionSaveSchema,
  replayByteLimit,
  usePlaybackStore,
  type SaveStore,
} from '../core/save';
import type { InputSnapshot } from '../core/input';
import { ReplayChoices, type ReplayChoice } from '../core/replayChoices';
import { SIM_DT } from '../core/loop';
import { tuning } from '../core/tuning';
import type { EventBus, GameEvents } from '../core/events';
import { appBuild } from './buildInfo';
import { selectedDifficulty } from '../world/difficulty';

type Archive = NonNullable<SaveStore['replays']>;
export async function openReplay(params: URLSearchParams, archive: Archive) {
  const name = params.get('replay');
  if (name === null) return null;
  const key = name.startsWith('file-') ? 'replayImports' : 'replays';
  const entry = (await archive.list(key)).find((row) => row.name === name);
  if (!entry) throw new Error('Nie znaleziono przebiegu: ' + name);
  const file = replaySchema.parse(JSON.parse(entry.json));
  const { header } = file;
  const memory = createMemorySaveStore();
  if (header.meta) await memory.saveMeta(header.meta);
  if (header.run) await memory.saveRun(header.run);
  if (header.mission) await memory.saveMission!(header.mission);
  usePlaybackStore(memory, {
    ...loadSettings(),
    ...header.settings,
    lastDistrict: header.settings.lastDistrict,
  });
  const query = new URLSearchParams(header.params);
  query.set('scene', header.scene);
  if (query.has('seed')) query.set('seed', header.seed);
  query.set('difficulty', header.difficulty);
  if (header.missionId) query.set('mission', header.missionId);
  query.set('replay', name);
  if (params.has('replaySpeed'))
    query.set('replaySpeed', params.get('replaySpeed')!);
  history.replaceState(null, '', '?' + query);
  return file;
}
export async function replayHeader(
  store: SaveStore,
  scene: string,
  seed: string,
  params: URLSearchParams,
): Promise<ReplayHeader> {
  const [meta, run, mission] = await Promise.all([
    store.loadMeta().catch((error: unknown) => {
      console.warn('Nie można wczytać meta-progresu do nagrania.', error);
      return null;
    }),
    scene === 'run' || scene === 'conquest' ? store.loadRun() : null,
    scene === 'mission' ? store.loadMission!() : null,
  ]);
  if (meta) {
    meta.meta.loadout.skins = {};
    meta.meta.loadout.bladeSkin = '';
    meta.meta.loadout.weaponNeon = '';
    for (const ally of Object.values(meta.meta.allies)) ally.outfit = '';
    meta.meta.savedBuilds = [];
    meta.meta.unlocks = meta.meta.unlocks.filter(
      (id) => !id.startsWith('skin:'),
    );
  }
  if (run) {
    delete run.run.loadout.skins;
    delete run.run.loadout.bladeSkin;
    delete run.run.loadout.weaponNeon;
  }
  const startup = new URLSearchParams(params);
  for (const key of ['replay', 'replaySpeed', 'recordReplay'])
    startup.delete(key);
  return {
    startedAt: Date.now(),
    debug: import.meta.env.DEV || params.get('debug') === '1',
    buildInfo: appBuild,
    scene,
    seed,
    missionId:
      params.get('mission') ?? (scene === 'mission' ? 'm01-maszty' : null),
    mode:
      params.get('speedrun') === '1'
        ? 'speedrun'
        : scene === 'weekly' || scene === 'freeplay'
          ? scene
          : null,
    difficulty: selectedDifficulty(),
    params: Object.fromEntries(startup),
    settings: replaySettingsSchema.parse(loadSettings()),
    meta,
    run,
    mission: mission && missionSaveSchema.parse(mission),
  };
}
export class ReplaySession {
  private readonly badge = document.createElement('output');
  private recorder?: ReplayRecorder;
  private player?: ReplayPlayer;
  private selected?: ReplayFile;
  private readonly name: string = crypto.randomUUID();
  private readonly listeners = new AbortController();
  private state = 'idle';
  private step = 0;
  private time = 0;
  private divergence: GameEvents['replay_diverged'] | null = null;
  private error: string | null = null;
  private speed = 1;
  private readonly archive: Archive;
  readonly choices: ReplayChoices;
  private choiceIndex = 0;
  private pendingChoices: ReplayChoice[] = [];
  private manual = false;
  private checkpoint?: {
    step: number;
    time: number;
    changes: number;
    choices: number;
    checksums: number;
  };
  constructor(
    private header: ReplayHeader,
    file: ReplayFile | null,
    archive: Archive,
    private bus: EventBus,
    private query: (name: string) => unknown,
  ) {
    this.choices = new ReplayChoices((choice) => {
      if (this.recorder && this.state === 'recording')
        this.pendingChoices.push({ ...choice, step: this.step + 1 });
    }, !!file);
    this.archive = archive;
    const params = new URLSearchParams(location.search);
    if (file) {
      this.selected = file;
      this.player = new ReplayPlayer(file);
      this.speed = this.readSpeed(params.get('replaySpeed'));
      this.state = 'playing';
    } else {
      this.manual = params.has('recordReplay');
      if (
        this.manual ||
        (loadSettings().autoReplay !== false &&
          [
            'mission',
            'run',
            'arena',
            'weekly',
            'freeplay',
            'endless',
            'arena-mutators',
            'conquest',
          ].includes(header.scene))
      ) {
        this.recorder = new ReplayRecorder(header);
        this.state = 'recording';
      }
    }
    if (file) {
      const guard = (event: Event) => {
        if (
          event instanceof KeyboardEvent &&
          ['Escape', 'Backquote'].includes(event.code)
        )
          return;
        if (
          event.target instanceof Element &&
          event.target.closest('.debug-console,.pause-menu')
        )
          return;
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      for (const type of [
        'keydown',
        'keyup',
        'click',
        'mousedown',
        'mouseup',
        'pointerdown',
        'pointerup',
      ])
        window.addEventListener(type, guard, {
          capture: true,
          signal: this.listeners.signal,
        });
    }
    this.badge.className = 'replay-badge';
    this.badge.setAttribute('aria-live', 'off');
    document.body.append(this.badge);
    this.render();
  }
  get playback() {
    return !!this.player;
  }
  status() {
    return {
      state: this.state,
      step: this.step,
      time: this.time,
      speed: this.speed,
      divergence: this.divergence,
      error: this.error,
      name: this.playback
        ? new URLSearchParams(location.search).get('replay')
        : this.name,
      loaded: !!this.selected,
    };
  }
  private readSpeed(raw: string | null | undefined) {
    return raw === '4' ? 4 : raw === '2' ? 2 : 1;
  }
  private report(error: unknown) {
    this.error = String(error);
    console.warn(error);
    this.render();
  }
  private recordingJson(file: ReplayFile) {
    const json = JSON.stringify(file);
    if (new Blob([json]).size <= replayByteLimit) {
      this.checkpoint = {
        step: file.steps,
        time: this.time,
        changes: file.changes.length,
        choices: file.choices.length,
        checksums: file.checksums.length,
      };
      return json;
    }
    this.state = 'stopped';
    const last = this.checkpoint;
    if (!last)
      throw new Error('Stan początkowy przekracza limit pliku przebiegu.');
    file.steps = this.step = last.step;
    this.time = last.time;
    file.changes.length = last.changes;
    file.choices.length = last.choices;
    file.checksums.length = last.checksums;
    this.report('Limit 8 MiB. Nagranie kończy się w kroku ' + last.step + '.');
    return JSON.stringify(file);
  }
  private persist() {
    if (!this.recorder || !this.step) return;
    try {
      const json = this.recordingJson(this.recorder.file);
      void this.archive
        .put({ name: this.name, json })
        .catch((e) => this.report(e));
    } catch (error) {
      this.report(error);
    }
  }
  get playerDt() {
    return this.player?.playerDt;
  }
  advance(
    dt: number,
    playerDt: number,
    live: () => InputSnapshot,
    simulate: (dt: number, input: InputSnapshot) => void,
  ) {
    if (this.player) {
      for (let i = 0; i < this.speed && this.state === 'playing'; i++) {
        const decisions = this.player.file.choices;
        while (
          decisions[this.choiceIndex]?.step === this.step + 1 &&
          !this.loading()
        )
          this.choices.play(decisions[this.choiceIndex++]!);
        if (this.loading()) break;
        const snap = this.player.next();
        if (!snap) {
          this.state = 'finished';
          break;
        }
        if (this.player.mouseChange)
          Object.assign(loadSettings(), this.player.mouseChange);
        this.step = this.player.step;
        try {
          simulate(this.player.dt, snap);
        } catch (error) {
          this.state = 'error';
          this.report(
            'Błąd odtworzenia w kroku ' + this.step + ': ' + String(error),
          );
          return;
        }
        this.time += this.player.dt;
        const divergence = this.player.compareChecksum(() => this.checksum());
        if (divergence) {
          this.divergence = divergence;
          this.bus.emit('replay_diverged', divergence);
          console.warn('Rozjazd odtwarzania', divergence);
        }
        if (this.step === this.player.file.steps) this.state = 'finished';
      }
      return;
    }
    if (this.loading()) {
      live();
      return;
    }
    const snap = live();
    if (this.recorder && this.state === 'recording') {
      if (!this.manual && loadSettings().autoReplay === false) {
        this.state = 'idle';
        this.recorder = undefined;
      } else {
        if (this.pendingChoices.length)
          this.recorder.file.choices.push(...this.pendingChoices.splice(0));
        this.recorder.capture(++this.step, snap, dt, playerDt, loadSettings());
        this.time += dt;
      }
    }
    try {
      simulate(dt, snap);
    } catch (error) {
      this.persist();
      this.state = 'stopped';
      throw error;
    }
    if (this.state === 'recording' && this.recorder) {
      if (
        this.step %
          Math.max(1, Math.round(tuning.replay.checksumEveryS / SIM_DT)) ===
        0
      ) {
        const value = this.checksum();
        if (value !== null)
          this.recorder.file.checksums.push({ step: this.step, value });
      }
      if (this.step === 1 || this.step % 300 === 0) this.persist();
    }
  }
  private loading() {
    return (
      (this.header.scene === 'run' ||
        this.header.scene === 'mission' ||
        this.header.scene === 'conquest') &&
      this.query('loading') === true
    );
  }
  private checksum() {
    const value = this.query('replayChecksum');
    return typeof value === 'number' ? value : null;
  }
  render() {
    this.badge.hidden = !this.player && !this.error;
    if (!this.badge.hidden)
      this.badge.textContent =
        this.error ??
        'ODTWARZANIE · krok ' +
          this.step +
          ' · ' +
          this.time.toFixed(1) +
          ' s · ×' +
          this.speed +
          (this.divergence ? ' · Rozjazd w kroku ' + this.divergence.step : '');
  }
  command(args: string[]): string {
    const [action, arg] = args;
    if (action === 'record') {
      if (this.state === 'recording') {
        this.manual = true;
        return 'Nagrywanie od początku próby.';
      }
      const q = new URLSearchParams(this.header.params);
      q.set('seed', this.header.seed);
      q.set('recordReplay', '1');
      location.assign('?' + q);
      return 'Nowa próba.';
    }
    if (action === 'stop') {
      if (this.player) {
        this.state = 'stopped';
        const params = new URLSearchParams(location.search);
        const menu = new URLSearchParams();
        for (const key of ['debug', 'fx'])
          if (params.has(key)) menu.set(key, params.get(key)!);
        location.assign('/?' + menu);
        return 'Zakończono odtwarzanie.';
      }
      if (
        this.state === 'recording' &&
        this.recorder &&
        this.step > 0 &&
        this.recorder.file.checksums.at(-1)?.step !== this.step
      ) {
        const value = this.checksum();
        if (value !== null)
          this.recorder.file.checksums.push({ step: this.step, value });
      }
      this.persist();
      this.state = 'stopped';
      return 'Zatrzymano zapis.';
    }
    if (action === 'speed') {
      this.speed = this.readSpeed(arg);
      return '×' + this.speed;
    }
    if (action === 'load') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        void (async () => {
          if (file.size > replayByteLimit)
            throw new Error('Zbyt duży plik przebiegu.');
          const parsed = replaySchema.parse(JSON.parse(await file.text()));
          this.selected = parsed;
          this.error = null;
        })().catch((e) => this.report(e));
      };
      input.click();
      return 'Wybierz plik przebiegu.';
    }
    if (action === 'export' || action === 'play') {
      void (async () => {
        let name = this.name;
        let file = this.selected ?? this.recorder?.file;
        if (!file || (action === 'export' && arg)) {
          const key = action === 'export' ? (arg ?? '1') : '1';
          const entry = (await this.archive.list()).find(
            (e, i) => e.name === key || String(i + 1) === key,
          );
          if (!entry) throw new Error('Nie znaleziono nagrania.');
          name = entry.name;
          file = replaySchema.parse(JSON.parse(entry.json));
        }
        const json =
          file === this.recorder?.file
            ? this.recordingJson(file)
            : JSON.stringify(file);
        if (action === 'export') {
          const link = document.createElement('a');
          const url = URL.createObjectURL(
            new Blob([json], { type: 'application/json' }),
          );
          link.href = url;
          link.download = file.header.scene + '.neoreplay.json';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } else {
          if (this.selected) {
            name = 'file-' + crypto.randomUUID();
            await this.archive.put({ name, json }, 'replayImports');
          } else if (this.recorder) {
            this.state = 'stopped';
            await this.archive.put({ name, json });
          }
          const q = new URLSearchParams(location.search);
          q.set('replay', name);
          q.set('replaySpeed', String(this.readSpeed(arg)));
          location.assign('?' + q);
        }
      })().catch((e) => this.report(e));
      return action === 'play' ? 'Wczytywanie próby.' : 'Eksport przebiegu.';
    }
    return 'replay record | stop | export [1–3] | load | play [1|2|4] | speed [1|2|4]';
  }
  dispose() {
    if (this.state === 'recording') this.persist();
    this.listeners.abort();
    this.badge.remove();
  }
}
