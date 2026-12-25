import { concertSong, renderSong, songDurationS } from './concertSong';
import { isStationSound, renderStationSound } from './stationSounds';
import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import type { AmbienceKind } from './ambienceSchema';
import type { AudioBackend } from './synth';

export interface AmbienceGraph {
  gain: GainNode;
  pan: StereoPannerNode;
  dispose(): void;
}

/** Bufory i grafy współdzielą kontekst AudioSystem; brak timerów i własnego zegara. */
export class AmbienceSynth {
  private readonly buffers = new Map<string, AudioBuffer>();

  constructor(
    private readonly ctx: AudioBackend,
    private readonly noise: AudioBuffer,
    private readonly t: Tuning['audio'],
    private readonly rng: Rng,
  ) {}

  create(
    kind: AmbienceKind | 'train',
    out: AudioNode,
    hub?: Tuning['hub'],
    track = 0,
  ): AmbienceGraph {
    const { ctx, t } = this;
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.connect(pan);
    pan.connect(out);
    nodes.push(gain, pan);
    const layer = (
      wave: OscillatorType | 'noise' | 'buffer',
      hz: number,
      filterType: BiquadFilterType,
      filterHz: number,
      level = 1,
      q = t.ambienceFilterQ,
    ): void => {
      let source: OscillatorNode | AudioBufferSourceNode;
      if (wave === 'noise' || wave === 'buffer') {
        source = ctx.createBufferSource();
        source.buffer =
          wave === 'buffer' && kind !== 'train'
            ? this.buffer(kind, track)
            : this.noise;
        source.loop = true;
      } else {
        source = ctx.createOscillator();
        source.type = wave;
        source.frequency.setValueAtTime(hz, ctx.currentTime);
      }
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterHz, ctx.currentTime);
      filter.Q.setValueAtTime(q, ctx.currentTime);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(
        level *
          (1 -
            (kind === 'purr' ? t.ambiencePurrDepth / 2 : t.ambienceLfoDepth)),
        ctx.currentTime,
      );
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(
        kind === 'purr'
          ? t.ambiencePurrPulseHz
          : t.ambienceLfoHz *
              this.rng.float(t.ambienceLfoRateMin, t.ambienceLfoRateMax),
        ctx.currentTime,
      );
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(
        level *
          (kind === 'purr' ? t.ambiencePurrDepth / 2 : t.ambienceLfoDepth),
        ctx.currentTime,
      );
      lfo.connect(depth);
      depth.connect(amp.gain);
      source.connect(filter);
      filter.connect(amp);
      amp.connect(gain);
      source.start();
      lfo.start();
      sources.push(source, lfo);
      nodes.push(source, filter, amp, lfo, depth);
    };
    if (kind === 'train' && hub) {
      layer('noise', 0, 'lowpass', hub.trainFilterHz);
      layer(
        'sine',
        hub.trainLowHz,
        'lowpass',
        hub.trainFilterHz,
        hub.trainToneGain,
      );
    } else if (kind !== 'train') {
      const p = t.ambienceProfiles[kind];
      switch (kind) {
        case 'hum':
          layer('sawtooth', p.toneHz, 'bandpass', p.filterHz);
          layer('sine', p.toneHz * 2, 'bandpass', p.filterHz, 0.4);
          break;
        case 'resonance':
          layer('triangle', p.toneHz, 'lowpass', p.filterHz);
          layer(
            'triangle',
            p.toneHz * 1.5 * 2 ** (t.ambienceResonanceCents / 1200),
            'lowpass',
            p.filterHz,
          );
          break;
        case 'beep':
          layer('buffer', 0, 'lowpass', p.filterHz);
          break;
        case 'rain':
          layer('noise', 0, 'highpass', p.filterHz);
          break;
        case 'wind':
          layer('noise', 0, 'lowpass', p.filterHz);
          break;
        case 'purr':
          layer('noise', 0, 'lowpass', p.filterHz);
          break;
        case 'generator':
          layer('sawtooth', p.toneHz, 'lowpass', p.filterHz);
          break;
        case 'screens':
          layer('square', p.toneHz, 'lowpass', p.filterHz);
          break;
        case 'water':
          layer('noise', 0, 'bandpass', p.filterHz);
          break;
        case 'rumble':
          layer('noise', 0, 'lowpass', p.filterHz);
          layer('sine', p.toneHz, 'lowpass', p.filterHz, 0.6);
          break;
        case 'steam':
        case 'cooking':
          layer('noise', 0, 'highpass', p.filterHz);
          break;
        case 'crowd':
          for (const hz of [
            t.ambienceCrowdBands.lowHz,
            t.ambienceCrowdBands.midHz,
            t.ambienceCrowdBands.highHz,
          ])
            layer(
              'noise',
              0,
              'bandpass',
              hz,
              t.ambienceCrowdBands.gain,
              t.ambienceCrowdBands.q,
            );
          break;
        case 'radio':
          layer('buffer', 0, 'bandpass', p.filterHz);
          break;
        case 'fire':
          layer(
            'noise',
            0,
            'lowpass',
            t.ambienceFireBodyHz,
            t.ambienceFireBodyGain,
          );
          layer('buffer', 0, 'highpass', p.filterHz);
          break;
        case 'drip':
        case 'keys':
        case 'snore':
        case 'concert':
        case 'jukebox':
        case 'murmur':
        case 'drill':
        case 'press':
        case 'hammer':
          layer('buffer', 0, 'lowpass', p.filterHz);
          break;
      }
    }
    let disposed = false;
    return {
      gain,
      pan,
      dispose: () => {
        if (disposed) return;
        disposed = true;
        for (const source of sources) source.stop();
        for (const node of nodes) node.disconnect();
      },
    };
  }

  private buffer(kind: AmbienceKind, track: number): AudioBuffer {
    const key = `${kind}:${kind === 'jukebox' ? track : 0}`;
    const cached = this.buffers.get(key);
    if (cached) return cached;
    const synthesis = this.synthesize(kind, track);
    let result = synthesis.next();
    while (!result.done) result = synthesis.next();
    this.buffers.set(key, result.value);
    return result.value;
  }

  async prepare(kind: AmbienceKind, track = 0): Promise<void> {
    if (
      ![
        'fire',
        'drip',
        'radio',
        'beep',
        'jukebox',
        'concert',
        'keys',
        'snore',
      ].includes(kind) &&
      !isStationSound(kind)
    )
      return;
    const key = `${kind}:${kind === 'jukebox' ? track : 0}`;
    if (this.buffers.has(key)) return;
    let deadline = performance.now() + 6;
    const synthesis = this.synthesize(kind, track);
    let result = synthesis.next();
    while (!result.done) {
      if (performance.now() >= deadline) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        deadline = performance.now() + 6;
      }
      result = synthesis.next();
    }
    this.buffers.set(key, result.value);
  }

  private *synthesize(
    kind: AmbienceKind,
    track: number,
  ): Generator<void, AudioBuffer> {
    const { t, ctx } = this;
    const rng = this.rng.fork(kind);
    const phrase =
      track === 1
        ? t.ambienceJukeboxPhrases.rain
        : track === 2
          ? t.ambienceJukeboxPhrases.dawn
          : track === 3
            ? t.ambienceJukeboxPhrases.waltz
            : null;
    const beatS = 60 / (phrase?.bpm ?? t.ambienceJukeboxBpm);
    const barS =
      beatS *
      (track === 3
        ? t.ambienceJukeboxPhrases.waltz.beatsPerBar
        : t.ambienceJukeboxBeatsPerBar);
    const duration =
      kind === 'jukebox'
        ? barS * t.ambienceJukeboxBars
        : kind === 'concert'
          ? songDurationS(concertSong)
          : t.ambienceLoopS;
    const length = Math.max(1, Math.ceil(duration * ctx.sampleRate));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    if (kind === 'concert') {
      yield* renderSong(concertSong, data, ctx.sampleRate, t.concert, rng);
    } else if (isStationSound(kind)) {
      yield* renderStationSound(
        kind,
        data,
        ctx.sampleRate,
        t.ambienceStation,
        rng,
      );
    } else if (kind === 'beep') {
      const span = t.ambienceBeepDurationS;
      for (
        let at = 0;
        at + span < duration;
        at +=
          t.ambienceBeepPeriodS +
          rng.float(-t.ambienceBeepJitterS, t.ambienceBeepJitterS)
      ) {
        const start = Math.floor(at * ctx.sampleRate);
        for (let j = 0; j < span * ctx.sampleRate; j++) {
          if (j % 2048 === 0) yield;
          const age = j / ctx.sampleRate;
          data[start + j] =
            Math.sin(2 * Math.PI * t.ambienceProfiles.beep.toneHz * age) *
            Math.sin((Math.PI * age) / span) ** 2;
        }
      }
    } else if (kind === 'keys') {
      // Serie uderzeń w klawisze z przerwami na myślenie; co kilka znaków niższa spacja.
      const k = t.ambienceKeys;
      let at = 0;
      while (at < duration) {
        for (let n = rng.int(k.burstMin, k.burstMax); n > 0; n--) {
          const low = rng.next() < k.spaceChance;
          const level = rng.float(k.softest, 1);
          const start = Math.floor(at * ctx.sampleRate);
          for (let j = 0; j < k.clickS * ctx.sampleRate; j++) {
            if (j % 2048 === 0) yield;
            if (start + j >= length) break;
            const age = j / ctx.sampleRate;
            const env = Math.exp((-t.ambiencePulseDecay * age) / k.clickS);
            data[start + j]! +=
              level *
              env *
              ((rng.next() * 2 - 1) * k.noiseGain +
                Math.sin(2 * Math.PI * (low ? k.spaceHz : k.keyHz) * age) *
                  k.toneGain);
          }
          at += rng.float(k.gapMinS, k.gapMaxS);
        }
        at += rng.float(k.pauseMinS, k.pauseMaxS);
      }
    } else if (kind === 'snore') {
      // Chrapliwy wdech, przerwa i cichy wydech; co któryś oddech cała sala czeka dłużej.
      const s = t.ambienceSnore;
      let at = 0;
      while (at + s.inhaleS + s.gapS + s.exhaleS < duration) {
        const level = rng.float(s.softest, 1);
        const hz = s.rattleHz * rng.float(1 - s.drift, 1 + s.drift);
        for (const [from, span, gain, rattle] of [
          [at, s.inhaleS, level, true],
          [at + s.inhaleS + s.gapS, s.exhaleS, level * s.exhaleGain, false],
        ] as const) {
          const start = Math.floor(from * ctx.sampleRate);
          for (let j = 0; j < span * ctx.sampleRate; j++) {
            if (j % 2048 === 0) yield;
            if (start + j >= length) break;
            const age = j / ctx.sampleRate;
            const env = Math.sin((Math.PI * age) / span) ** 2;
            const flutter = rattle
              ? Math.max(0, Math.sin(2 * Math.PI * hz * age)) ** 3
              : 1;
            data[start + j]! += gain * env * flutter * (rng.next() * 2 - 1);
          }
        }
        at +=
          s.inhaleS +
          s.gapS +
          s.exhaleS +
          (rng.next() < s.holdChance ? s.holdS : s.restS);
      }
    } else if (kind === 'jukebox') {
      // Oryginalna fraza bez melodii: osiem taktów basu i minorowych padów.
      const roots = phrase?.roots ?? t.ambienceJukeboxRoots;
      for (let i = 0; i < length; i++) {
        if (i % 2048 === 0) yield;
        const time = i / ctx.sampleRate;
        const root =
          t.ambienceJukeboxRootHz *
          2 ** (roots[Math.floor(time / barS) % roots.length]! / 12);
        const beat = (time % beatS) / beatS;
        const padEnv = Math.sin((Math.PI * (time % barS)) / barS) ** 2;
        let pad = 0;
        for (const semitone of phrase?.chordSemitones ??
          t.ambienceJukeboxChordSemitones)
          pad += Math.sin(
            2 * Math.PI * root * 2 ** (semitone / 12) * (time % barS),
          );
        data[i] =
          t.ambienceJukeboxBassGain *
            Math.sin(2 * Math.PI * root * (time % beatS)) *
            Math.sin(Math.PI * beat) *
            Math.exp(-t.ambienceJukeboxBassDecay * beat) +
          t.ambienceJukeboxPadGain * pad * padEnv;
      }
    } else {
      for (let i = 0; i < length; i++) {
        if (i % 2048 === 0) yield;
        data[i] =
          (rng.next() * 2 - 1) *
          (kind === 'drip'
            ? 0
            : kind === 'fire'
              ? t.ambienceFireNoiseFloorGain
              : t.ambienceNoiseFloorGain);
      }
      let time = 0;
      while (time < duration) {
        const drip = kind === 'drip';
        const span = drip
          ? t.ambienceDripDecayS * t.ambiencePulseDecay
          : kind === 'fire'
            ? t.ambienceFireCrackleS
            : t.ambienceRadioToneS;
        for (let j = 0; j < span * ctx.sampleRate; j++) {
          if (j % 2048 === 0) yield;
          const index = Math.floor(time * ctx.sampleRate) + j;
          if (index >= length) break;
          const age = j / ctx.sampleRate;
          const env =
            Math.sin((Math.PI * age) / span) *
            Math.exp((-t.ambiencePulseDecay * age) / span);
          const value = drip
            ? Math.sin(2 * Math.PI * t.ambienceDripHz * age)
            : kind === 'fire'
              ? (rng.next() * 2 - 1) * t.ambienceFireCrackleGain
              : Math.sin(2 * Math.PI * t.ambienceRadioToneHz * age) *
                t.ambienceRadioToneGain;
          data[index]! += value * env;
        }
        time += drip
          ? rng.float(t.ambienceDripMinS, t.ambienceDripMaxS)
          : -Math.log(Math.max(Number.EPSILON, rng.next())) /
            (kind === 'fire'
              ? t.ambienceFireCrackleRate
              : t.ambienceRadioToneRate);
      }
      // Gładka spoina zapętlenia.
      for (let i = 0; i < length; i++) {
        if (i % 2048 === 0) yield;
        data[i]! *= Math.min(
          1,
          i / ctx.sampleRate / t.ambienceFireCrackleS,
          (length - 1 - i) / ctx.sampleRate / t.ambienceFireCrackleS,
        );
      }
    }
    return buffer;
  }
}
