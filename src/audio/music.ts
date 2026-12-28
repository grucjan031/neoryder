import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { recordingSpan } from './musicSchema';
import type {
  MusicDefinition,
  MusicLoopId,
  MusicRecording,
  MusicState,
} from './musicSchema';
import type { AudioBackend } from './synth';

/** Wstrzykiwany zegar harmonogramu (testy; domyślnie setInterval). */
export interface MusicTimer {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface MusicSystemOptions {
  /** Ten sam kontekst co AudioSystem (null = brak Web Audio). */
  getContext: () => AudioBackend | null;
  tuning: Pick<Tuning, 'audio'>;
  /** Settings.masterVolume (0..1). */
  masterVolume: () => number;
  /** Settings.musicVolume (0..1). */
  musicVolume: () => number;
  seed?: string;
  timer?: MusicTimer;
  /** Wołane na każdym tyknięciu harmonogramu (dyrektor liczy histerezę). */
  onTick?: () => void;
  /** Jak daleko w przód planujemy przebiegi nagrania (s). */
  lookaheadS?: number;
  /** Okres tyknięcia harmonogramu (ms). */
  intervalMs?: number;
  /** Pobiera plik utworu (public/assets/music/); brak = cisza. */
  loadTrack?: (file: string) => Promise<ArrayBuffer>;
}

/** Plik utworu z public/assets/music/. */
export function fetchTrack(file: string): Promise<ArrayBuffer> {
  return fetch(`/assets/music/${file}`).then((r) => {
    if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
    return r.arrayBuffer();
  });
}

interface Run {
  id: MusicLoopId;
  bus: GainNode;
  recording: MusicRecording;
  buffer: AudioBuffer;
  /** Numer następnego przebiegu pliku. */
  pass: number;
  /** Czas kontekstu, w którym odtwarzanie dochodzi do `offsetS` w pliku. */
  time: number;
  offsetS: number;
  /** Łączy zegar z pozycją w pliku (do przejść w fazie). */
  anchor: { time: number; positionS: number };
  startedAt: number;
  sources: AudioBufferSourceNode[];
}

/**
 * Muzyka z nagrań (src/data/audio/music.json): pętle z przenikaniem planowane z wyprzedzeniem na
 * AudioContext.currentTime i crossfade między stanami. Dopóki pliku nie ma, gra poprzedni utwór albo
 * cisza. Używa kontekstu AudioSystem; własna szyna idzie wprost do destination (głośność:
 * masterGain × masterVolume × musicVolume × musicGain, bez sfxVolume).
 */
export class MusicSystem {
  private ctx: AudioBackend | null = null;
  private out: GainNode | null = null;
  private duck: GainNode | null = null;
  private radioActive = false;
  private readonly variants: Rng;
  private run: Run | null = null;
  private fading: {
    bus: GainNode;
    endTime: number;
    sources: AudioBufferSourceNode[];
  }[] = [];
  /** Wczytane pliki utworów, najdawniej używany pierwszy (najwyżej `musicKeep`). */
  private readonly recordings = new Map<string, AudioBuffer>();
  private readonly loading = new Set<string>();
  private readonly failed = new Set<string>();
  /** Numer nagrania na następne wejście w stan (kolejno po wariantach). */
  private readonly turn = new Map<MusicLoopId, number>();
  private filter: BiquadFilterNode | null = null;
  private muffled = 0;
  private wanted: MusicState = 'off';
  private timerHandle: unknown = null;
  private disposed = false;
  /** Liczba zaplanowanych przebiegów nagrań (debug, testy). */
  scheduledEvents = 0;

  constructor(
    private readonly def: MusicDefinition,
    private readonly opts: MusicSystemOptions,
  ) {
    this.variants = new Rng(`${opts.seed ?? 'music'}:variants`);
    this.timerHandle = this.timer.set(
      () => this.update(),
      opts.intervalMs ?? 250,
    );
  }

  private get timer(): MusicTimer {
    return (
      this.opts.timer ?? {
        set: (fn, ms) => setInterval(fn, ms),
        clear: (h) => clearInterval(h as ReturnType<typeof setInterval>),
      }
    );
  }

  /** Stan docelowy ('off' = cisza). */
  get state(): MusicState {
    return this.wanted;
  }

  /** Aktualnie grany utwór (null przy ciszy); do wczytania pliku bywa inny niż `state`. */
  get playing(): MusicLoopId | null {
    return this.run?.id ?? null;
  }

  /** Przełącza pętlę z crossfade'em. Powtórzenie tego samego stanu nic nie zmienia. */
  setState(state: MusicState): void {
    if (this.disposed || state === this.wanted) return;
    this.wanted = state;
    this.syncRun();
  }

  /** Tyknięcie harmonogramu: głośność, start/stop pętli, planowanie nagrań, sprzątanie. */
  update(): void {
    if (this.disposed) return;
    this.opts.onTick?.();
    this.syncRun();
    const ctx = this.ctx;
    if (!ctx) return;
    this.updateVolume();
    // Zawieszony kontekst ma zamrożony czas; przebiegi zaplanowane teraz zagrałyby się naraz po wznowieniu.
    if (ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    this.fading = this.fading.filter((f) => {
      if (f.endTime > now) return true;
      stopSources(f.sources);
      f.bus.disconnect();
      return false;
    });
    const run = this.run;
    if (!run) return;
    this.schedule(run, now + (this.opts.lookaheadS ?? 1.5));
  }

  /** Wczytuje nagranie utworu z wyprzedzeniem (bez skutku, gdy go nie ma w danych). */
  preload(id: MusicLoopId): void {
    const next = this.disposed ? null : this.pick(id);
    if (next && this.ctx) this.request(next.file, this.ctx);
  }

  /** 0 = czysto, 1 = muzyka zza ściany (filtr dolnoprzepustowy). */
  setMuffled(amount: number): void {
    const level = Math.max(0, Math.min(1, amount));
    if (level === this.muffled || !this.ctx || !this.duck) return;
    this.muffled = level;
    const t = this.opts.tuning.audio.musicMuffle;
    const now = this.ctx.currentTime;
    if (!this.filter) {
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.setValueAtTime(t.openHz, now);
      this.duck.disconnect();
      this.duck.connect(this.filter);
      this.filter.connect(this.ctx.destination);
    }
    this.filter.frequency.setTargetAtTime(
      t.openHz * (t.closedHz / t.openHz) ** level,
      now,
      t.smoothS,
    );
  }

  setRadioActive(active: boolean): void {
    if (this.radioActive === active) return;
    this.radioActive = active;
    if (!this.ctx || !this.duck) return;
    const gain = this.duck.gain;
    const now = this.ctx.currentTime;
    const audio = this.opts.tuning.audio;
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current, now);
    gain.linearRampToValueAtTime(
      active ? audio.radioDuck : 1,
      now + (active ? audio.radioDuckAttackS : audio.radioDuckReleaseS),
    );
  }

  updateVolume(): void {
    const ctx = this.ctx;
    if (!this.out || !ctx) return;
    const a = this.opts.tuning.audio;
    this.out.gain.setValueAtTime(
      Math.max(
        0,
        a.masterGain *
          this.opts.masterVolume() *
          this.opts.musicVolume() *
          a.musicGain,
      ),
      ctx.currentTime,
    );
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.timerHandle !== null) {
      this.timer.clear(this.timerHandle);
      this.timerHandle = null;
    }
    const buses = [this.run?.bus, ...this.fading.map((f) => f.bus)];
    for (const { sources } of [...(this.run ? [this.run] : []), ...this.fading])
      stopSources(sources);
    this.recordings.clear();
    this.run = null;
    this.fading = [];
    for (const bus of buses) {
      try {
        bus?.disconnect();
      } catch {
        // Kontekst mógł zostać już zamknięty.
      }
    }
    try {
      const now = this.ctx?.currentTime ?? 0;
      this.out?.gain.cancelScheduledValues(now);
      this.out?.gain.setValueAtTime(0, now);
      this.out?.disconnect();
      this.duck?.disconnect();
      this.filter?.disconnect();
    } catch {
      // Kontekst mógł zostać już zamknięty.
    }
    this.out = null;
  }

  // ------------------------------------------------------------------ pętle

  private ensureContext(): AudioBackend | null {
    if (this.ctx) return this.ctx;
    const ctx = this.opts.getContext();
    if (!ctx) return null;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.duck = ctx.createGain();
    this.duck.gain.value = this.radioActive
      ? this.opts.tuning.audio.radioDuck
      : 1;
    this.out.connect(this.duck);
    this.duck.connect(ctx.destination);
    this.updateVolume();
    return ctx;
  }

  /** Doprowadza grający utwór do stanu `wanted` (crossfade). Bez pliku zostaje to, co gra. */
  private syncRun(): void {
    if (this.wanted === 'off' && !this.run) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.out) return;
    const { wanted, run: old } = this;
    const now = ctx.currentTime;
    if (wanted === 'off') {
      this.fadeOut(now, this.def.fadeS);
      return;
    }
    const again = old?.id === wanted;
    if (again && now - old.startedAt < this.opts.tuning.audio.musicRotateS)
      return;
    const pick = this.pick(wanted);
    if (!pick || (again && pick === old.recording)) return;
    const buffer = this.request(pick.file, ctx);
    if (!buffer) return;
    const fadeS = again
      ? this.opts.tuning.audio.musicRotateFadeS
      : this.def.fadeS;
    this.fadeOut(now, fadeS);
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + fadeS);
    bus.connect(this.out);
    const time = now + 0.05;
    const offsetS = old ? syncedOffset(pick, buffer, time, old) : 0;
    this.run = {
      id: wanted,
      bus,
      recording: pick,
      buffer,
      pass: 0,
      time,
      offsetS,
      anchor: { time, positionS: offsetS },
      startedAt: now,
      sources: [],
    };
    this.turn.set(wanted, (this.turn.get(wanted) ?? 0) + 1);
  }

  private fadeOut(now: number, fadeS: number): void {
    if (!this.run) return;
    const { bus, sources } = this.run;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + fadeS);
    this.fading.push({ bus, endTime: now + fadeS + 0.1, sources });
    this.run = null;
  }

  /** Nagranie na najbliższe wejście w stan; pliki z błędem są pomijane. */
  private pick(id: MusicLoopId): MusicRecording | null {
    const all = this.def.loops[id].recordings;
    const usable = all.filter((rec) => !this.failed.has(rec.file));
    if (!usable.length) return null;
    let turn = this.turn.get(id);
    if (turn === undefined) {
      turn = this.variants.int(0, all.length - 1);
      this.turn.set(id, turn);
    }
    return usable[turn % usable.length]!;
  }

  /** Bufor nagrania; gdy go jeszcze nie ma, zaczyna wczytywanie i oddaje null. */
  private request(file: string, ctx: AudioBackend): AudioBuffer | null {
    const ready = this.recordings.get(file);
    if (ready) {
      this.recordings.delete(file);
      this.recordings.set(file, ready);
      return ready;
    }
    const { loadTrack } = this.opts;
    if (
      !loadTrack ||
      !ctx.decodeAudioData ||
      this.loading.has(file) ||
      this.failed.has(file)
    )
      return null;
    this.loading.add(file);
    void loadTrack(file)
      .then((bytes) => ctx.decodeAudioData!(bytes))
      .then((buffer) => {
        if (this.disposed) return;
        this.recordings.set(file, buffer);
        // Rozkodowany utwór zajmuje dziesiątki MB: zostają tylko ostatnio używane.
        const keep = Math.max(2, this.opts.tuning.audio.musicKeep);
        for (const old of [...this.recordings.keys()]) {
          if (this.recordings.size <= keep) break;
          this.recordings.delete(old);
        }
      })
      .catch(() => this.failed.add(file))
      .finally(() => this.loading.delete(file));
    return null;
  }

  /**
   * Kolejne przebiegi nagrania w czasie AudioContext: drugi egzemplarz wchodzi w punkcie pętli
   * i przenika się z pierwszym ze stałą mocą.
   */
  private schedule(run: Run, horizon: number): void {
    const ctx = this.ctx!;
    const { recording, buffer } = run;
    const span = recordingSpan(recording, buffer.duration);
    while (run.time < horizon) {
      const now = ctx.currentTime;
      const start = run.time;
      const leaveAt = start + (span.endS - run.offsetS) - span.leadS;
      const stopAt = leaveAt + span.fadeS;
      run.anchor = { time: start, positionS: run.offsetS };
      if (stopAt > now) {
        const begin = Math.max(start, now);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const env = ctx.createGain();
        if (run.pass > 0 && begin === start)
          fade(env.gain, start, span.fadeS, recording.gain, true);
        else env.gain.setValueAtTime(recording.gain, begin);
        if (leaveAt > begin)
          fade(env.gain, leaveAt, span.fadeS, recording.gain, false);
        source.connect(env);
        env.connect(run.bus);
        source.start(begin, run.offsetS + begin - start);
        source.stop(stopAt);
        run.sources.push(source);
        source.onended = () => {
          source.disconnect();
          env.disconnect();
          const at = run.sources.indexOf(source);
          if (at >= 0) run.sources.splice(at, 1);
        };
        this.scheduledEvents++;
      }
      run.pass++;
      run.time = leaveAt;
      run.offsetS = span.startS - span.leadS;
    }
  }
}

/** Miejsce startu: początek pliku albo faza poprzedniego utworu z tej samej grupy `sync`. */
function syncedOffset(
  recording: MusicRecording,
  buffer: AudioBuffer,
  time: number,
  old: Run,
): number {
  if (!recording.sync || old.recording.sync !== recording.sync) return 0;
  const from = recordingSpan(old.recording, old.buffer.duration);
  const to = recordingSpan(recording, buffer.duration);
  const at = old.anchor.positionS + time - old.anchor.time - from.startS;
  const phase = wrap(at, from.endS - from.startS);
  return to.startS + wrap(phase, to.endS - to.startS);
}

function stopSources(sources: AudioBufferSourceNode[]): void {
  for (const source of sources.splice(0))
    try {
      source.stop();
    } catch {
      // Źródło mogło się już zakończyć.
    }
}

function wrap(value: number, length: number): number {
  return ((value % length) + length) % length;
}

const FADE_STEPS = 8;

/** Przenikanie o stałej mocy (ćwiartka sinusa) z krótkich odcinków prostych. */
function fade(
  param: AudioParam,
  at: number,
  durationS: number,
  gain: number,
  rising: boolean,
): void {
  for (let i = 0; i <= FADE_STEPS; i++) {
    const angle = ((rising ? i : FADE_STEPS - i) / FADE_STEPS) * (Math.PI / 2);
    const value = gain * Math.sin(angle);
    if (i === 0) param.setValueAtTime(value, at);
    else
      param.linearRampToValueAtTime(value, at + (durationS * i) / FADE_STEPS);
  }
}
