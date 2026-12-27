import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import {
  ALL_MUSIC_LOOPS,
  compileTrack,
  loopSteps,
  recordingSpan,
  stepSeconds,
} from './musicSchema';
import type {
  MusicDefinition,
  MusicEvent,
  MusicLoop,
  MusicLoopId,
  MusicRecording,
  MusicState,
  MusicTrack,
  ToneTrack,
} from './musicSchema';
import { createNoiseBuffer } from './synth';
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
  /** Jak daleko w przód planujemy nuty (s). */
  lookaheadS?: number;
  /** Okres tyknięcia harmonogramu (ms). */
  intervalMs?: number;
  /** Pobiera plik utworu (public/assets/music/); brak = tylko synteza. */
  loadTrack?: (file: string) => Promise<ArrayBuffer>;
}

/** Plik utworu z public/assets/music/. */
export function fetchTrack(file: string): Promise<ArrayBuffer> {
  return fetch(`/assets/music/${file}`).then((r) => {
    if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
    return r.arrayBuffer();
  });
}

interface ScheduledEvent {
  track: MusicTrack;
  event: MusicEvent;
}

interface CompiledLoop {
  loop: MusicLoop;
  stepS: number;
  total: number;
  byStep: ScheduledEvent[][];
}

interface Run {
  id: MusicLoopId;
  compiled: CompiledLoop;
  bus: GainNode;
  /** Licznik kroków od startu (modulo długość pętli przy odczycie). */
  step: number;
  /** Czas kontekstu następnego kroku. */
  time: number;
  /**
   * Nagranie grane zamiast nut. `step` liczy wtedy przebiegi, `time` to chwila, w której odtwarzanie
   * dochodzi do `offsetS` w pliku, a `anchor` łączy zegar z pozycją (do przejść w fazie).
   */
  recorded: {
    recording: MusicRecording;
    buffer: AudioBuffer;
    offsetS: number;
    anchor: { time: number; positionS: number };
  } | null;
  sources: AudioBufferSourceNode[];
}

const SILENCE = 0.0001;

/**
 * Muzyka syntezowana w locie (S7-02): trzy pętle (calm / combat / boss) opisane danymi
 * (src/data/audio/music.json), harmonogram z wyprzedzeniem na AudioContext.currentTime
 * i crossfade między pętlami. Używa kontekstu AudioSystem; własna szyna idzie wprost do
 * destination (głośność: masterGain × masterVolume × musicVolume × musicGain, bez sfxVolume).
 */
export class MusicSystem {
  private ctx: AudioBackend | null = null;
  private out: GainNode | null = null;
  private duck: GainNode | null = null;
  private radioActive = false;
  private noise: AudioBuffer | null = null;
  private readonly rng: Rng;
  /** Osobny generator: wybór nagrania nie zależy od liczby zagranych nut. */
  private readonly variants: Rng;
  private readonly compiled = new Map<MusicLoopId, CompiledLoop>();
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
  /** Czekanie na plik żądanego utworu: do tej chwili gra to, co grało. */
  private waiting: { id: MusicLoopId; until: number } | null = null;
  private wanted: MusicState = 'off';
  private timerHandle: unknown = null;
  private disposed = false;
  /** Liczba zaplanowanych zdarzeń (debug, testy). */
  scheduledEvents = 0;

  constructor(
    private readonly def: MusicDefinition,
    private readonly opts: MusicSystemOptions,
  ) {
    this.rng = new Rng(opts.seed ?? 'music');
    this.variants = new Rng(`${opts.seed ?? 'music'}:variants`);
    for (const id of ALL_MUSIC_LOOPS) {
      const loop = def.loops[id];
      const total = loopSteps(loop);
      const byStep: ScheduledEvent[][] = Array.from(
        { length: total },
        () => [],
      );
      for (const track of loop.tracks)
        for (const event of compileTrack(loop, track))
          byStep[event.step]?.push({ track, event });
      this.compiled.set(id, { loop, stepS: stepSeconds(loop), total, byStep });
    }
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

  /** Aktualnie grana pętla (null przy ciszy). */
  get playing(): MusicLoopId | null {
    return this.run?.id ?? null;
  }

  /** Przełącza pętlę z crossfade'em. Powtórzenie tego samego stanu nic nie zmienia. */
  setState(state: MusicState): void {
    if (this.disposed || state === this.wanted) return;
    this.wanted = state;
    this.syncRun();
  }

  /** Tyknięcie harmonogramu: głośność, start/stop pętli, planowanie nut, sprzątanie. */
  update(): void {
    if (this.disposed) return;
    this.opts.onTick?.();
    this.syncRun();
    const ctx = this.ctx;
    if (!ctx) return;
    this.updateVolume();
    // Zawieszony kontekst ma zamrożony czas; nuty zaplanowane teraz zagrałyby się naraz po wznowieniu.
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
    const horizon = now + (this.opts.lookaheadS ?? 1.5);
    if (run.recorded) {
      this.scheduleRecording(run, run.recorded, horizon);
      return;
    }
    const lag = now - run.time;
    if (lag > this.opts.tuning.audio.musicMaxCatchUpS) {
      const skipped = Math.floor(
        (lag - this.opts.tuning.audio.musicMaxCatchUpS) / run.compiled.stepS,
      );
      run.step += skipped;
      run.time += skipped * run.compiled.stepS;
    }
    while (run.time < horizon) {
      this.scheduleStep(run);
      run.step++;
      run.time += run.compiled.stepS;
    }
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
    this.noise = createNoiseBuffer(ctx, () => this.rng.next());
    this.updateVolume();
    return ctx;
  }

  /** Doprowadza uruchomioną pętlę do stanu `wanted` (crossfade). */
  private syncRun(): void {
    if (this.wanted === 'off' && !this.run) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.out) return;
    const wanted = this.wanted;
    const now = ctx.currentTime;
    if (this.run?.id === wanted && this.run.recorded) {
      this.waiting = null;
      return;
    }
    const pick = wanted === 'off' ? null : this.pick(wanted);
    const buffer = pick && this.request(pick.file, ctx);
    if (this.run?.id === wanted) {
      this.waiting = null;
      // Synteza grała tylko do czasu wczytania pliku.
      if (!buffer) return;
    } else if (pick && !buffer && this.run && this.loading.has(pick.file)) {
      if (this.waiting?.id !== wanted)
        this.waiting = {
          id: wanted as MusicLoopId,
          until: now + this.opts.tuning.audio.musicWaitS,
        };
      if (now < this.waiting.until) return;
    }
    this.waiting = null;
    const fadeS = this.def.fadeS;
    const old = this.run?.recorded;
    if (this.run) {
      const { bus } = this.run;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.linearRampToValueAtTime(0, now + fadeS);
      this.fading.push({
        bus,
        endTime: now + fadeS + 0.1,
        sources: this.run.sources,
      });
      this.run = null;
    }
    if (this.wanted === 'off') return;
    const compiled = this.compiled.get(this.wanted);
    if (!compiled) return;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + fadeS);
    bus.connect(this.out);
    this.run = {
      id: this.wanted,
      compiled,
      bus,
      step: 0,
      time: now + 0.05,
      recorded:
        pick && buffer ? this.enter(pick, buffer, now + 0.05, old) : null,
      sources: [],
    };
    if (this.run.recorded)
      this.turn.set(this.wanted, (this.turn.get(this.wanted) ?? 0) + 1);
  }

  /** Nagranie na najbliższe wejście w stan; pliki z błędem są pomijane. */
  private pick(id: MusicLoopId): MusicRecording | null {
    const all = this.def.loops[id].recordings ?? [];
    const usable = all.filter((rec) => !this.failed.has(rec.file));
    if (!usable.length) return null;
    let turn = this.turn.get(id);
    if (turn === undefined) {
      turn = this.variants.int(0, all.length - 1);
      this.turn.set(id, turn);
    }
    return usable[turn % usable.length]!;
  }

  /** Miejsce startu: początek pliku albo faza poprzedniego utworu z tej samej grupy `sync`. */
  private enter(
    recording: MusicRecording,
    buffer: AudioBuffer,
    time: number,
    old: Run['recorded'] | undefined,
  ): NonNullable<Run['recorded']> {
    let offsetS = 0;
    if (old && recording.sync && old.recording.sync === recording.sync) {
      const from = recordingSpan(old.recording, old.buffer.duration);
      const to = recordingSpan(recording, buffer.duration);
      const at = old.anchor.positionS + time - old.anchor.time - from.startS;
      const loopS = to.endS - to.startS;
      const phase = wrap(at, from.endS - from.startS);
      offsetS = to.startS + wrap(phase, loopS);
    }
    return {
      recording,
      buffer,
      offsetS,
      anchor: { time, positionS: offsetS },
    };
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
  private scheduleRecording(
    run: Run,
    rec: NonNullable<Run['recorded']>,
    horizon: number,
  ): void {
    const ctx = this.ctx!;
    const { recording, buffer } = rec;
    const span = recordingSpan(recording, buffer.duration);
    while (run.time < horizon) {
      const now = ctx.currentTime;
      const start = run.time;
      const leaveAt = start + (span.endS - rec.offsetS) - span.leadS;
      const stopAt = leaveAt + span.fadeS;
      rec.anchor = { time: start, positionS: rec.offsetS };
      if (stopAt > now) {
        const begin = Math.max(start, now);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const env = ctx.createGain();
        if (run.step > 0 && begin === start)
          fade(env.gain, start, span.fadeS, recording.gain, true);
        else env.gain.setValueAtTime(recording.gain, begin);
        if (leaveAt > begin)
          fade(env.gain, leaveAt, span.fadeS, recording.gain, false);
        source.connect(env);
        env.connect(run.bus);
        source.start(begin, rec.offsetS + begin - start);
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
      run.step++;
      run.time = leaveAt;
      rec.offsetS = span.startS - span.leadS;
    }
  }

  private scheduleStep(run: Run): void {
    const hits = run.compiled.byStep[run.step % run.compiled.total];
    if (!hits) return;
    for (const { track, event } of hits) {
      this.playEvent(run, track, event, run.time);
      this.scheduledEvents++;
    }
  }

  private playEvent(
    run: Run,
    track: MusicTrack,
    event: MusicEvent,
    t: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = track.gain * event.vel;
    switch (track.kind) {
      case 'tone':
        this.tone(ctx, run.bus, track, event, t, g, run.compiled.stepS);
        return;
      case 'kick':
        this.kick(ctx, run.bus, t, g);
        return;
      case 'snare':
        this.snare(ctx, run.bus, t, g);
        return;
      case 'hat':
        this.hat(ctx, run.bus, t, g);
        return;
    }
  }

  private tone(
    ctx: AudioBackend,
    bus: AudioNode,
    track: ToneTrack,
    event: MusicEvent,
    t: number,
    g: number,
    stepS: number,
  ): void {
    const attack = track.attackS;
    const end = t + Math.max(event.lenSteps * stepS, attack);
    const stop = end + track.releaseS + 0.05;
    const peak = Math.max(
      SILENCE,
      g / Math.sqrt(event.freqs.length * (track.detuneCents ? 2 : 1)),
    );
    const env = ctx.createGain();
    env.gain.setValueAtTime(SILENCE, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.setValueAtTime(peak, end);
    env.gain.exponentialRampToValueAtTime(SILENCE, end + track.releaseS);
    let head: AudioNode = env;
    if (track.pan !== undefined) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(track.pan, t);
      env.connect(panner);
      head = panner;
    }
    head.connect(bus);
    let input: AudioNode = env;
    if (track.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = track.filter.type;
      filter.frequency.setValueAtTime(track.filter.freq, t);
      if (track.filter.freqEnd !== undefined)
        filter.frequency.exponentialRampToValueAtTime(
          track.filter.freqEnd,
          end,
        );
      if (track.filter.q !== undefined)
        filter.Q.setValueAtTime(track.filter.q, t);
      filter.connect(env);
      input = filter;
    }
    let lastOsc: OscillatorNode | undefined;
    const cents = track.detuneCents ? [0, track.detuneCents] : [0];
    for (const freq of event.freqs) {
      for (const c of cents) {
        const osc = ctx.createOscillator();
        osc.type = track.wave;
        osc.frequency.setValueAtTime(freq, t);
        if (c) osc.detune.setValueAtTime(c, t);
        osc.connect(input);
        osc.start(t);
        osc.stop(stop);
        lastOsc = osc;
      }
    }
    if (lastOsc) {
      const chain = [lastOsc, env, head, input];
      lastOsc.onended = () => {
        for (const node of new Set(chain)) node.disconnect();
      };
    }
  }

  private kick(ctx: AudioBackend, bus: AudioNode, t: number, g: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const env = ctx.createGain();
    env.gain.setValueAtTime(SILENCE, t);
    env.gain.linearRampToValueAtTime(Math.max(SILENCE, g), t + 0.004);
    env.gain.exponentialRampToValueAtTime(SILENCE, t + 0.32);
    osc.connect(env);
    env.connect(bus);
    osc.start(t);
    osc.stop(t + 0.35);
    this.disconnectOnEnd(osc, env);
  }

  private snare(ctx: AudioBackend, bus: AudioNode, t: number, g: number): void {
    this.noiseHit(ctx, bus, t, g, 0.17, 'bandpass', 1900, 0.8);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.1);
    const env = ctx.createGain();
    env.gain.setValueAtTime(SILENCE, t);
    env.gain.linearRampToValueAtTime(Math.max(SILENCE, g * 0.5), t + 0.003);
    env.gain.exponentialRampToValueAtTime(SILENCE, t + 0.12);
    osc.connect(env);
    env.connect(bus);
    osc.start(t);
    osc.stop(t + 0.14);
    this.disconnectOnEnd(osc, env);
  }

  private hat(ctx: AudioBackend, bus: AudioNode, t: number, g: number): void {
    this.noiseHit(ctx, bus, t, g, 0.05, 'highpass', 7500, 0.7);
  }

  private noiseHit(
    ctx: AudioBackend,
    bus: AudioNode,
    t: number,
    g: number,
    decay: number,
    type: BiquadFilterType,
    freq: number,
    q: number,
  ): void {
    if (!this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);
    const env = ctx.createGain();
    env.gain.setValueAtTime(SILENCE, t);
    env.gain.linearRampToValueAtTime(Math.max(SILENCE, g), t + 0.002);
    env.gain.exponentialRampToValueAtTime(SILENCE, t + decay);
    src.connect(filter);
    filter.connect(env);
    env.connect(bus);
    src.start(t, this.rng.float(0, 0.8));
    src.stop(t + decay + 0.02);
    this.disconnectOnEnd(src, filter, env);
  }

  /** Po zakończeniu źródła odpina jego węzły od szyny (nuty nie zostają w grafie). */
  private disconnectOnEnd(
    source: AudioScheduledSourceNode,
    ...rest: AudioNode[]
  ): void {
    source.onended = () => {
      source.disconnect();
      for (const node of rest) node.disconnect();
    };
  }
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
