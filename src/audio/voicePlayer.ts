import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { spatialize } from './audioSystem';
import type { Listener } from './audioSystem';
import type { AudioBackend } from './synth';
import { voiceLine } from './voiceLines';

export interface VoicePlayerOptions {
  /** Wspólny kontekst audio (AudioSystem.getContext). */
  getContext: () => AudioBackend | null;
  tuning: Pick<Tuning, 'audio'>;
  masterVolume: () => number;
  voiceVolume?: () => number;
  listener?: () => Listener | null;
  /** Pobiera plik nagrania (domyślnie fetch z /assets/voice/). */
  loadFile?: (file: string) => Promise<ArrayBuffer>;
  /** Mapa nagrań (domyślnie src/data/audio/voice.json). */
  lookup?: typeof voiceLine;
}

const VOICE_DIR = '/assets/voice/';

function fetchVoice(file: string): Promise<ArrayBuffer> {
  return fetch(VOICE_DIR + file).then((r) => {
    if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
    return r.arrayBuffer();
  });
}

interface Playing {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * Głos NPC: czyta nagrane kwestie (public/assets/voice/, mapa w voiceLines.ts) dla rozmów
 * w kryjówce. Jedna kwestia naraz — nowa ucina poprzednią; przerwanie rozmowy ją wycisza.
 * Kwestie bez nagrania zostają samym napisem.
 */
export class VoicePlayer {
  private readonly off: (() => void)[];
  private readonly cache = new Map<string, Promise<AudioBuffer | null>>();
  private playing: Playing | null = null;
  /** Numer bieżącej kwestii — spóźnione wczytanie starszej nie zagra po nowszej. */
  private serial = 0;
  /** Ostatnio rozpoczęte nagranie (debug, testy). */
  lastFile: string | null = null;

  constructor(
    bus: EventBus,
    private readonly opts: VoicePlayerOptions,
  ) {
    this.off = [
      bus.on('hub_chatter_line', ({ npc, text, point }) =>
        this.say(npc, text, point ?? null),
      ),
      bus.on('hub_npc_talk', ({ npc, text, point }) =>
        this.say(npc, text, point ?? null),
      ),
      bus.on('hub_chatter_stopped', () => this.stop()),
      // Boss5: kwestie bossa w walce, bez przestrzenności (słychać je w całej arenie).
      bus.on('boss_line', ({ speaker, text }) => this.say(speaker, text, null)),
      bus.on('scene_loaded', () => this.stop()),
    ];
  }

  say(npc: string, text: string, point: Vec3 | null): void {
    const serial = ++this.serial;
    this.stop(false);
    const line = (this.opts.lookup ?? voiceLine)(npc, text);
    if (!line) return;
    const ctx = this.opts.getContext();
    if (!ctx?.decodeAudioData) return;
    void this.buffer(ctx, line.file).then((buffer) => {
      if (buffer && serial === this.serial) this.start(ctx, buffer, point);
    });
    this.lastFile = line.file;
  }

  stop(bumpSerial = true): void {
    if (bumpSerial) this.serial++;
    const playing = this.playing;
    this.playing = null;
    if (!playing) return;
    const ctx = this.opts.getContext();
    const now = ctx?.currentTime ?? 0;
    const fade = this.opts.tuning.audio.voiceFadeOutS;
    try {
      playing.gain.gain.cancelScheduledValues(now);
      playing.gain.gain.setValueAtTime(playing.gain.gain.value, now);
      playing.gain.gain.linearRampToValueAtTime(0, now + fade);
      playing.source.stop(now + fade + 0.02);
    } catch {
      // Źródło mogło się już zakończyć.
    }
  }

  dispose(): void {
    this.stop();
    for (const off of this.off.splice(0)) off();
  }

  private buffer(ctx: AudioBackend, file: string): Promise<AudioBuffer | null> {
    let entry = this.cache.get(file);
    if (!entry) {
      const load = this.opts.loadFile ?? fetchVoice;
      entry = load(file)
        .then((data) => ctx.decodeAudioData!(data))
        .catch(() => null);
      this.cache.set(file, entry);
    }
    return entry;
  }

  private start(
    ctx: AudioBackend,
    buffer: AudioBuffer,
    point: Vec3 | null,
  ): void {
    const a = this.opts.tuning.audio;
    let level =
      a.masterGain *
      a.voiceGain *
      this.opts.masterVolume() *
      (this.opts.voiceVolume?.() ?? 1);
    const gain = ctx.createGain();
    let out: AudioNode = gain;
    const listener = this.opts.listener?.() ?? null;
    if (point && listener) {
      const { pan, attenuation } = spatialize(
        point,
        listener,
        a.voiceRefDistanceM,
        a.voiceMaxPan,
      );
      level *= attenuation;
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, ctx.currentTime);
      gain.connect(panner);
      out = panner;
    }
    gain.gain.setValueAtTime(Math.max(0, level), ctx.currentTime);
    out.connect(ctx.destination);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (out !== gain) out.disconnect();
      if (this.playing?.source === source) this.playing = null;
    };
    source.start(ctx.currentTime);
    this.playing = { source, gain };
  }
}
