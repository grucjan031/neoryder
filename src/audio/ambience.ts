import type { Vec3 } from '../core/math';
import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { spatialize } from './audioSystem';
import type { Listener } from './audioSystem';
import type { AmbienceSource } from './ambienceSchema';
import { AmbienceSynth } from './ambienceSynth';
import type { AmbienceGraph } from './ambienceSynth';
import type { LoopLibrary } from './loops';
import type { AudioBackend } from './synth';

/** Smoothstep do dokładnego zera na granicy zasięgu, także w osi Y. */
export function ambienceAttenuation(
  position: Vec3,
  listener: Vec3,
  radiusM: number,
): number {
  if (!(radiusM > 0)) return 0;
  const d = Math.min(
    1,
    Math.hypot(
      position.x - listener.x,
      position.y - listener.y,
      position.z - listener.z,
    ) / radiusM,
  );
  return (1 - d) ** 2 * (1 + 2 * d);
}

export function selectAmbience(
  sources: readonly AmbienceSource[],
  listener: Vec3,
  maxActive: number,
): number[] {
  return sources
    .map((source, index) => ({
      index,
      distance: Math.hypot(
        source.position.x - listener.x,
        source.position.y - listener.y,
        source.position.z - listener.z,
      ),
    }))
    .filter(
      ({ index, distance }) =>
        distance < sources[index]!.radiusM && (sources[index]!.gain ?? 1) > 0,
    )
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, Math.max(0, Math.floor(maxActive)))
    .map(({ index }) => index);
}

/** Źródła zasilane z sieci: przy spadku napięcia cichną proporcjonalnie do poziomu zasilania. */
export const POWERED_AMBIENCE = new Set([
  'generator',
  'hum',
  'beep',
  'screens',
  'jukebox',
  'radio',
]);

interface Playing {
  graph: AmbienceGraph;
  recorded: boolean;
  /** Synteza, którą właśnie zastępuje nagranie, i chwila zamiany. */
  old?: AmbienceGraph;
  since: number;
}

export class Ambience {
  private readonly bus: GainNode;
  private readonly synth: AmbienceSynth;
  private readonly graphs = new Map<number, Playing>();
  private readonly rng: Rng;
  private sources: readonly AmbienceSource[] = [];
  private train: Playing | null = null;
  private active: { kind: string; gain: number }[] = [];

  constructor(
    private readonly ctx: AudioBackend,
    master: AudioNode,
    noise: AudioBuffer,
    private readonly t: Tuning['audio'],
    seed: string,
    private readonly loops?: LoopLibrary,
  ) {
    this.bus = ctx.createGain();
    this.bus.connect(master);
    this.rng = new Rng(`${seed}:loops`);
    this.synth = new AmbienceSynth(ctx, noise, t, new Rng(seed));
  }

  setSources(sources: readonly AmbienceSource[] | null): void {
    this.stop();
    this.sources = sources ?? [];
  }

  /** Nagrania użytych rodzajów (najwyżej loopWaitS), potem bufory syntezy dla reszty. */
  async prepare(): Promise<void> {
    const kinds = [...new Set(this.sources.map((s) => s.kind))];
    const loops = this.loops;
    if (loops && kinds.length) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        Promise.all(kinds.map((kind) => loops.request(kind))),
        new Promise((resolve) => {
          timer = setTimeout(resolve, this.t.loopWaitS * 1000);
        }),
      ]);
      clearTimeout(timer);
    }
    for (const source of this.sources)
      if (!loops?.get(source.kind))
        await this.synth.prepare(source.kind, source.track);
  }

  private start(
    kind: AmbienceSource['kind'] | 'train',
    hub?: Tuning['hub'],
    track = 0,
  ): Playing {
    void this.loops?.request(kind);
    const recording = this.loops?.create(kind, this.bus, this.rng);
    return {
      graph: recording ?? this.synth.create(kind, this.bus, hub, track),
      recorded: !!recording,
      since: -Infinity,
    };
  }

  /** Głośność i panorama źródła; późno wczytane nagranie wchodzi na miejsce syntezy z przenikaniem. */
  private apply(
    playing: Playing,
    kind: AmbienceSource['kind'] | 'train',
    gain: number,
    pan: number,
  ): void {
    const now = this.ctx.currentTime;
    if (!playing.recorded && this.loops?.get(kind)) {
      const recording = this.loops.create(kind, this.bus, this.rng);
      if (recording) {
        playing.old = playing.graph;
        playing.graph = recording;
        playing.recorded = true;
        playing.since = now;
      }
    }
    const mix = Math.min(
      1,
      Math.max(0, (now - playing.since) / this.t.loopFadeS),
    );
    playing.graph.gain.gain.setValueAtTime(gain * Math.sqrt(mix), now);
    playing.graph.pan.pan.setValueAtTime(pan, now);
    if (!playing.old) return;
    if (mix >= 1) {
      playing.old.dispose();
      playing.old = undefined;
      return;
    }
    playing.old.gain.gain.setValueAtTime(gain * Math.sqrt(1 - mix), now);
    playing.old.pan.pan.setValueAtTime(pan, now);
  }

  private end(playing: Playing | null): void {
    playing?.graph.dispose();
    playing?.old?.dispose();
  }

  get snapshot(): { kind: string; gain: number }[] {
    return this.active.map((s) => ({ ...s }));
  }

  update(
    listener: Listener | null,
    paused: boolean,
    trainProgress: number | null,
    hub?: Tuning['hub'],
    power = 1,
  ): void {
    const now = this.ctx.currentTime;
    this.bus.gain.setValueAtTime(this.t.ambienceGain, now);
    if (paused || !listener || this.ctx.state !== 'running') {
      this.stop();
      return;
    }
    const selected = selectAmbience(
      this.sources,
      listener.position,
      this.t.ambienceMaxActive,
    );
    for (const [index, playing] of this.graphs)
      if (!selected.includes(index)) {
        this.end(playing);
        this.graphs.delete(index);
      }
    this.active = [];
    for (const index of selected) {
      const source = this.sources[index]!;
      let playing = this.graphs.get(index);
      if (!playing) {
        playing = this.start(source.kind, undefined, source.track ?? 0);
        this.graphs.set(index, playing);
      }
      const gain =
        (source.gain ?? this.t.ambienceProfiles[source.kind].gain) *
        ambienceAttenuation(
          source.position,
          listener.position,
          source.radiusM,
        ) *
        (POWERED_AMBIENCE.has(source.kind) ? power : 1) *
        (source.kind === 'rain' ? this.t.ambienceRainScale : 1);
      this.apply(
        playing,
        source.kind,
        gain,
        spatialize(source.position, listener, this.t.refDistance, this.t.maxPan)
          .pan,
      );
      this.active.push({ kind: source.kind, gain });
    }
    if (trainProgress !== null && hub) {
      this.train ??= this.start('train', hub);
      this.apply(
        this.train,
        'train',
        hub.trainGain * Math.sin(Math.PI * trainProgress) ** 2,
        (trainProgress * 2 - 1) * Math.cos(listener.yaw) * this.t.maxPan,
      );
    } else {
      // Kryjówka zna przejazd z góry: nagranie wczytuje się, zanim pociąg nadjedzie.
      if (hub) void this.loops?.request('train');
      this.end(this.train);
      this.train = null;
    }
  }

  private stop(): void {
    for (const playing of this.graphs.values()) this.end(playing);
    this.graphs.clear();
    this.active = [];
    this.end(this.train);
    this.train = null;
  }

  dispose(): void {
    this.stop();
    this.sources = [];
    this.bus.disconnect();
  }
}
