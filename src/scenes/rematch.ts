import type { Scene as ThreeScene } from 'three';
import type { GameContext } from '../core/context';
import { EventBus, type EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import type { PhotoHost } from '../core/photo';
import { Rng } from '../core/rng';
import { createIndexedDbSaveStore, type SaveStore } from '../core/save';
import { settled } from '../core/settled';
import type { MapNode, RunState } from '../core/runTypes';
import text from '../data/ui/rematch.pl.json';
import playerData from '../data/scenes/roomPlayer.json';
import { enemyDefinitions } from '../enemies/registry';
import type { EnemyDefinition } from '../enemies/enemySchema';
import { addTally, BestiaryTracker } from '../progression/bestiary';
import { loadoutDefinitions } from '../progression/loadout';
import { loadMetaManager, updateMetaManager } from '../progression/metaSave';
import { preserveLiteFx, getLiteFx } from '../render/fxMode';
import { warmUpRender } from '../render/renderWarmUp';
import { CommandRegistry } from '../ui/debugCommands';
import { el } from '../ui/components/dom';
import { EndlessScreens } from '../ui/endlessScreens';
import { RematchHud } from '../ui/rematchHud';
import {
  showRematchSummary,
  type RematchSummaryView,
} from '../ui/rematchSummary';
import { createRunPanel } from '../ui/runPanel';
import { endless, endlessImplantOffers } from '../world/endless';
import type { ArenaMutator } from '../world/arenaMutators';
import {
  conditionCooldownMult,
  highestRematchTier,
  parseRematchCondition,
  parseRematchTier,
  rematchBoss,
  rematchRules,
  type RematchTier,
} from '../world/rematch';
import { roomDefinitions } from '../world/rooms';
import { RunManager } from '../world/run';
import type { ImplantDefinition } from '../progression/implantSchema';
import type { CameraPose, Scene } from './index';
import { RoomScene } from './roomScene';

const CUSTOM_LOADOUT_ID = 'custom';
const IDLE_INPUT: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
/** Komendy debug przekazywane do bieżącego pokoju. */
const ROOM_COMMANDS = [
  'god',
  'kill all',
  'kill',
  'boss phase',
  'boss pattern',
  'hurt',
  'hit',
  'spawn',
  'tp',
  'hold',
  'status',
  'weather',
] as const;

export type RematchPhase =
  'loading' | 'fight' | 'victory' | 'choice' | 'summary';

export interface RematchSceneOptions {
  params?: URLSearchParams;
  store?: SaveStore;
  loadModels?: boolean;
  navigate?: (url: string) => void;
}

/** Sześć walk z bossami pod rząd: kolejne `RoomScene`, leczenie i implant między nimi, jeden zegar. */
export class RematchScene implements Scene {
  readonly id = 'rematch';
  private ctx!: GameContext;
  private three!: ThreeScene;
  private store!: SaveStore;
  private tier: RematchTier = '1';
  /** Stan próby przekazywany pokojom (zdrowie, energia, implanty). */
  private state!: RunState;
  private base!: RunState;
  private rng!: Rng;
  private firstIndex = 0;
  private index = 0;
  private attempt = 0;
  private bosses = 0;
  private elapsedS = 0;
  private introLeftS = 0;
  private holdLeftS = 0;
  private phase: RematchPhase = 'loading';
  private outcome: 'cleared' | 'dead' | null = null;
  private condition: ArenaMutator | null = null;
  private room: RoomScene | null = null;
  private roomCommands: CommandRegistry | null = null;
  private playerId: EntityId | null = null;
  private offers: ImplantDefinition[] = [];
  private loading: Promise<void> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private summary: RematchSummaryView | null = null;
  private closeSummary: (() => void) | null = null;
  private bestiary?: BestiaryTracker;
  private hud?: RematchHud;
  private screens?: EndlessScreens;
  private cover?: HTMLElement;
  private god = false;
  private disposed = false;
  private error: string | null = null;
  /** Komenda zmieniła walkę: do końca próby to trening. */
  private practice = false;
  /** Wyniki, których jeszcze nie ma w zapisie; nieudany zapis ich nie gubi. */
  private results: { s: number; bosses: number }[] = [];
  private readonly off: (() => void)[] = [];
  private readonly navigate: (url: string) => void;
  private params = new URLSearchParams();

  constructor(private readonly options: RematchSceneOptions = {}) {
    this.navigate =
      options.navigate ??
      ((url) => {
        if (typeof location !== 'undefined') location.assign(url);
      });
  }

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    this.three = three;
    this.params =
      this.options.params ??
      new URLSearchParams(
        typeof location === 'undefined' ? '' : location.search,
      );
    this.store = this.options.store ?? createIndexedDbSaveStore();
    const meta = await loadMetaManager(this.store, ctx.bus);
    if (this.disposed) return;
    const state = meta.state;
    this.tier = parseRematchTier(this.params.get('tier'));
    this.condition = parseRematchCondition(this.params.get('condition'));
    if (!ctx.debug)
      this.tier = String(
        Math.min(Number(this.tier), highestRematchTier(state.rematch)),
      ) as RematchTier;
    if (ctx.debug) {
      const from = rematchRules.bosses.findIndex(
        (boss) =>
          boss.room === this.params.get('from') ||
          boss.enemy === this.params.get('from'),
      );
      this.firstIndex = Math.max(0, from);
    }

    // Menedżer runu tylko składa stan z ekwipunku z kryjówki; osobna szyna, żeby nie słuchał walk.
    const builder = new RunManager(new EventBus(), {
      generateMap: () => ({ sectorId: 'kurogane', layers: [[this.node(0)]] }),
      initialHp: playerData.maxHealth,
      initialEnergy: playerData.maxEnergy,
    });
    const loadout = this.params.get('loadout') ?? 'meta';
    if (loadout !== 'meta' && !loadoutDefinitions.has(loadout))
      throw new Error(`Nieznany ekwipunek: ${loadout}`);
    const seed = this.params.get('seed') ?? String(ctx.rng.getState());
    this.base =
      loadout === 'meta'
        ? builder.newRun(seed, CUSTOM_LOADOUT_ID, {
            loadout: meta.loadout(),
            talents: state.talents,
            gear: meta.runGear(),
            powerLevels: meta.runPowerLevels(),
            threatLevel: rematchRules.threatLevel,
            baseMaxHealth: playerData.maxHealth,
          })
        : builder.newRun(seed, loadout, {
            gear: meta.runGear(),
            threatLevel: rematchRules.threatLevel,
            baseMaxHealth: playerData.maxHealth,
          });
    builder.dispose();

    if (typeof document !== 'undefined') {
      this.hud = new RematchHud();
      this.screens = new EndlessScreens(text.title);
    }
    this.off.push(
      ctx.bus.on('entity_spawned', ({ id, kind }) => {
        if (kind === 'player') this.playerId = id;
      }),
      ctx.bus.on('player_died', ({ id }) => {
        if (id === this.playerId && this.phase === 'fight')
          this.outcome = 'dead';
      }),
      ctx.bus.on('room_cleared', ({ nodeId }) => {
        if (nodeId === this.node(this.index).id && this.phase === 'fight')
          this.outcome = 'cleared';
      }),
    );
    this.bestiary = new BestiaryTracker(ctx.bus, {
      active: () => !this.training,
    });
    this.registerCommands();
    this.resetAttempt();
    await this.openRoom(false);
  }

  private node(index: number): MapNode {
    return {
      id: `rematch-${index + 1}`,
      layer: 1,
      index: 0,
      type: 'boss',
      next: [],
    };
  }

  private resetAttempt(): void {
    this.attempt++;
    this.rng = new Rng(`${this.base.seed}:rematch:${this.attempt}`);
    this.state = structuredClone(this.base);
    this.index = this.firstIndex;
    this.bosses = 0;
    this.elapsedS = 0;
    this.outcome = null;
    this.summary = null;
    this.error = null;
    this.practice = this.god;
  }

  /** Trening (start od wybranego bossa albo komendy) nie daje rekordu, nagrody ani wpisów w bestiariuszu. */
  private get training(): boolean {
    return this.firstIndex > 0 || this.practice;
  }

  private definitions(): ReadonlyMap<string, EnemyDefinition> {
    const id = rematchRules.bosses[this.index]!.enemy;
    return new Map([
      [
        id,
        rematchBoss(
          enemyDefinitions.get(id)!,
          this.tier,
          conditionCooldownMult(this.condition),
        ),
      ],
    ]);
  }

  private openRoom(warm = true): Promise<void> {
    this.phase = 'loading';
    this.loading = this.buildRoom(warm)
      .catch((error: unknown) => {
        console.error(error);
        this.error = error instanceof Error ? error.message : String(error);
        this.showCover(`${text.loadError} ${this.error}`, true);
      })
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }

  private async buildRoom(warm: boolean): Promise<void> {
    const entry = rematchRules.bosses[this.index]!;
    const layout = roomDefinitions.get(entry.room);
    if (!layout) throw new Error(`Nieznany pokój: ${entry.room}`);
    const definitions = this.definitions();
    const boss = definitions.get(entry.enemy)!.boss!.name;
    this.hud?.hide();
    this.showCover(boss);
    const node = this.node(this.index);
    this.state.map = { sectorId: 'kurogane', layers: [[node]] };
    this.state.currentNodeId = node.id;
    this.state.visited = [node.id];
    const room = new RoomScene(
      layout,
      structuredClone(this.state),
      {
        id: `room:${node.id}`,
        firstBreakS: 0,
        breakS: 0,
        maxAlive: layout.maxAlive ?? 1,
        minSpawnDistance: 0,
        spawnPoints: [],
        waves: [],
      },
      {
        enemyDefinitions: definitions,
        hideCredits: true,
        mutators: this.condition ? [this.condition] : [],
        loadModels: this.options.loadModels,
      },
    );
    this.room = room;
    this.roomCommands = new CommandRegistry();
    try {
      await room.init(
        {
          ...this.ctx,
          commands: this.roomCommands,
          rng: this.rng.fork(`room:${node.id}`),
        },
        this.three,
      );
    } catch (error) {
      try {
        room.dispose();
      } catch {
        // Niedokończony init: resztę sprzątnęło dispose() w finally.
      }
      this.room = null;
      throw error;
    }
    // Zasłona jeszcze wisi: shadery i tekstury nowej areny kompilujemy teraz.
    if (warm)
      await warmUpRender().catch((error: unknown) =>
        console.warn('Rozgrzewka renderu pokoju nie powiodła się.', error),
      );
    if (this.disposed) {
      this.disposeRoom();
      return;
    }
    if (this.god) this.roomCommands.execute('god');
    this.cover?.remove();
    this.cover = undefined;
    this.phase = 'fight';
    this.introLeftS = rematchRules.introS;
    this.hud?.start(this.index + 1, {
      boss,
      twist: rematchRules.tiers[this.tier].twist
        ? text.twists[entry.enemy as keyof typeof text.twists]
        : undefined,
      condition: this.condition ?? undefined,
    });
    this.hud?.update(this.elapsedS, true);
  }

  private showCover(message: string, failed = false): void {
    if (typeof document === 'undefined') return;
    this.cover?.remove();
    const root = el('section', 'run-screen rematch-cover');
    root.setAttribute('role', failed ? 'alert' : 'status');
    // Samo wczytywanie nie blokuje pauzy: inaczej utrata fokusu zostawia zamrożoną walkę bez menu.
    if (!failed) root.dataset.loading = '';
    const { frame, body } = createRunPanel();
    body.append(
      el('p', 'ui-kicker', failed ? text.title : text.loading),
      el('h1', 'ui-title', message),
    );
    if (failed) {
      const back = el('button', 'ui-button ui-interactive', text.back);
      back.type = 'button';
      back.dataset.padBack = '';
      back.addEventListener('click', () => this.leave());
      body.append(back);
    }
    root.append(frame);
    (document.querySelector('#app') ?? document.body).append(root);
    this.cover = root;
  }

  private disposeRoom(): void {
    this.room?.dispose();
    this.room = null;
    this.roomCommands = null;
    this.playerId = null;
  }

  step(dt: number, input: InputSnapshot): void {
    if (this.disposed || !this.room) return;
    if (this.phase === 'fight') {
      this.elapsedS += dt;
      this.introLeftS = Math.max(0, this.introLeftS - dt);
      this.room.step(dt, input);
      this.hud?.update(this.elapsedS, this.introLeftS > 0);
      const outcome = this.outcome;
      this.outcome = null;
      if (outcome === 'dead') this.finish(false);
      else if (outcome === 'cleared') {
        this.bosses++;
        this.phase = 'victory';
        this.holdLeftS = getLiteFx() ? 0 : this.ctx.tuning.vfx.bossVictoryHoldS;
        this.room.enterVictoryHold();
        this.hud?.update(this.elapsedS, false);
      }
    } else if (this.phase === 'victory') {
      this.room.step(dt, IDLE_INPUT);
      this.holdLeftS -= dt;
      if (this.holdLeftS <= 0) this.afterVictory();
    }
  }

  private afterVictory(): void {
    if (this.index === rematchRules.bosses.length - 1) {
      this.finish(true);
      return;
    }
    const room = this.room!;
    // Po każdej walce, żeby przerwana próba nie zgubiła pokonanych.
    void this.flush().catch(() => undefined);
    const exported = room.exportState();
    const hp = exported.hp!;
    this.state.hp = hp + (room.maxHealth - hp) * rematchRules.healMissing;
    this.state.energy = exported.energy!;
    this.state.echoCharge = exported.echoCharge;
    this.state.perkCounters = exported.perkCounters;
    this.disposeRoom();
    this.hud?.hide();
    this.phase = 'choice';
    this.offers = endlessImplantOffers(
      this.index + 1,
      this.state.implants,
      this.rng,
      {
        ...endless,
        implantEveryWaves: 1,
        implantChoices: rematchRules.implantChoices,
      },
    );
    this.screens?.offer(this.offers, (id) => this.chooseImplant(id));
    if (typeof document !== 'undefined') document.exitPointerLock?.();
  }

  /** Wybór implantu (albo pominięcie) otwiera następną walkę. */
  chooseImplant(id?: string): void {
    if (this.phase !== 'choice') return;
    if (id !== undefined) {
      if (!this.offers.some((offer) => offer.id === id)) return;
      this.state.implants.push(id);
    }
    this.offers = [];
    this.screens?.hide();
    this.index++;
    void this.openRoom();
    this.ctx.resume?.();
  }

  private finish(completed: boolean): void {
    this.phase = 'summary';
    this.disposeRoom();
    this.hud?.hide();
    this.summary = {
      tier: Number(this.tier),
      condition: this.condition?.name,
      s: this.elapsedS,
      bosses: this.bosses,
      completed,
      status: this.training ? 'practice' : 'saving',
    };
    if (this.training) {
      this.showSummary();
      return;
    }
    this.results.push({ s: this.elapsedS, bosses: this.bosses });
    this.save();
  }

  private save(): void {
    const summary = this.summary!;
    const show = (status: RematchSummaryView['status']): void => {
      summary.status = status;
      if (this.summary === summary) this.showSummary();
    };
    show('saving');
    void this.flush().then(
      (result) => {
        summary.result = result;
        show('saved');
      },
      () => show('error'),
    );
  }

  /** Zapisuje zaległe wyniki i pokonanych wrogów. Po błędzie jedno i drugie czeka na następny zapis. */
  private flush(): Promise<RematchSummaryView['result']> {
    const write = this.saving.then(async () => {
      const results = [...this.results];
      const tally = this.bestiary?.drain() ?? {};
      if (results.length === 0 && Object.keys(tally).length === 0) return;
      let last: RematchSummaryView['result'];
      try {
        await updateMetaManager(this.store, (meta) => {
          let reward = 0;
          for (const { s, bosses } of results) {
            last = meta.recordRematch(this.tier, s, bosses, this.condition?.id);
            reward += last.reward;
          }
          if (last) last = { ...last, reward };
          meta.addBestiary(tally);
          return true;
        });
      } catch (error) {
        console.error('Zapis rewanży:', error);
        this.bestiary?.restore(addTally(tally, this.bestiary.tally));
        throw error;
      }
      this.results.splice(0, results.length);
      return last;
    });
    this.saving = write.then(
      () => undefined,
      () => undefined,
    );
    return write;
  }

  /** Przed wyjściem jeszcze raz próbuje zapisać to, co się nie zapisało. */
  async beforeLeave(): Promise<void> {
    await this.saving;
    await this.flush().catch(() => undefined);
  }

  private showSummary(): void {
    if (this.disposed || typeof document === 'undefined') return;
    this.closeSummary?.();
    this.closeSummary = showRematchSummary(this.summary!, {
      retry: () => this.retry(),
      back: () => this.leave(),
      save: () => this.save(),
    });
  }

  /** Nowa próba od początku w tej samej scenie. */
  retry(): void {
    if (this.phase !== 'summary' || this.summary?.status === 'saving') return;
    this.closeSummary?.();
    this.closeSummary = null;
    this.resetAttempt();
    void this.openRoom();
    this.ctx.resume?.();
  }

  private leave(): void {
    const query = new URLSearchParams({ scene: 'hub' });
    if (this.params.get('debug') === '1') query.set('debug', '1');
    preserveLiteFx(this.params, query);
    void settled(
      this.beforeLeave(),
      this.ctx.tuning.run.rewardSaveTimeoutS,
    ).then(() => this.navigate(`/?${query}`));
  }

  private registerCommands(): void {
    const register = (
      name: string,
      run: (args: string[]) => string,
      help = `${name} — komenda walki rewanżowej`,
    ): void => {
      const off = this.ctx.commands?.register(name, help, run);
      if (off) this.off.push(off);
    };
    const fighting = () => this.phase === 'fight' && this.roomCommands;
    for (const name of ROOM_COMMANDS)
      register(name, (args) => {
        if (!fighting()) return 'Brak aktywnej walki.';
        this.practice = true;
        if (name === 'god') this.god = !this.god;
        return this.roomCommands!.execute([name, ...args].join(' '));
      });
    register('run clear', () => {
      if (!fighting()) return 'Brak aktywnej walki.';
      this.practice = true;
      this.room!.clear();
      return 'Pokój wyczyszczony.';
    });
    register('rematch pick', ([id]) => {
      if (this.phase !== 'choice') return 'Brak wyboru implantu.';
      this.chooseImplant(id);
      return 'Następna walka.';
    });
  }

  render(alpha: number, frameDt?: number, cameraOverride?: CameraPose): void {
    // Pokój w budowie nie ma jeszcze części, których render potrzebuje.
    if (this.phase !== 'loading')
      this.room?.render(alpha, frameDt, cameraOverride);
  }

  photo(): PhotoHost | null {
    if (this.phase !== 'fight' && this.phase !== 'victory') return null;
    return this.room?.photo() ?? null;
  }

  async whenReady(): Promise<void> {
    await this.loading;
    await this.saving;
  }

  query(name: string): unknown {
    switch (name) {
      case 'rematch':
        return {
          tier: Number(this.tier),
          condition: this.condition?.id ?? null,
          index: this.index,
          room: rematchRules.bosses[this.index]!.room,
          phase: this.phase,
          bosses: this.bosses,
          elapsedS: this.elapsedS,
          hp: this.state?.hp,
          implants: [...(this.state?.implants ?? [])],
          offers: this.offers.map(({ id }) => id),
          error: this.error,
        };
      case 'screen':
        return this.phase;
      default:
        return this.phase === 'loading' ? undefined : this.room?.query?.(name);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const off of this.off.splice(0)) off();
    void this.flush().catch(() => undefined);
    this.bestiary?.dispose();
    // Pokój w budowie zwolni buildRoom po powrocie z init().
    if (this.phase !== 'loading') this.disposeRoom();
    else this.room?.dispose();
    this.closeSummary?.();
    this.hud?.dispose();
    this.screens?.dispose();
    this.cover?.remove();
  }
}
