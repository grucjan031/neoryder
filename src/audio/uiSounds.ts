import { tuning } from '../core/tuning';
import { loadSettings } from '../core/save';
import samples from '../data/audio/uiSamples.json';

/** Dźwięki interfejsu: krótkie, proceduralne (WebAudio); szelest kartek i okładki z nagrań. */
export type UiSoundName =
  | 'hover'
  | 'confirm'
  | 'back'
  | 'tab'
  | 'error'
  | 'purchase'
  | 'headshot'
  | 'bookOpen'
  | 'pageFlip'
  | 'fragmentClick';

interface Note {
  wave: OscillatorType;
  from: number;
  to?: number;
  durationS: number;
  gain: number;
  delayS?: number;
}

const recipes: Record<UiSoundName, readonly Note[]> = {
  headshot: [
    {
      wave: 'sine',
      from: tuning.weapons.headshotTone.fromHz,
      to: tuning.weapons.headshotTone.toHz,
      durationS: tuning.weapons.headshotTone.durationS,
      gain: tuning.weapons.headshotTone.gain,
    },
  ],
  hover: [
    { wave: 'square', from: 1900, to: 1500, durationS: 0.018, gain: 0.3 },
  ],
  confirm: [
    { wave: 'triangle', from: 660, durationS: 0.07, gain: 0.8 },
    { wave: 'triangle', from: 990, durationS: 0.1, gain: 0.7, delayS: 0.05 },
  ],
  back: [{ wave: 'triangle', from: 560, to: 380, durationS: 0.11, gain: 0.7 }],
  tab: [{ wave: 'sine', from: 1200, to: 1500, durationS: 0.05, gain: 0.7 }],
  error: [
    { wave: 'sawtooth', from: 200, durationS: 0.09, gain: 0.5 },
    { wave: 'sawtooth', from: 150, durationS: 0.14, gain: 0.5, delayS: 0.09 },
  ],
  purchase: [
    { wave: 'triangle', from: 880, durationS: 0.06, gain: 0.7 },
    { wave: 'triangle', from: 1175, durationS: 0.06, gain: 0.7, delayS: 0.06 },
    { wave: 'triangle', from: 1760, durationS: 0.16, gain: 0.7, delayS: 0.12 },
  ],
  // Klaser: miękkie skrzypnięcie okładki (dwa niskie, opadające tony) i szelest kartek.
  bookOpen: [
    { wave: 'sawtooth', from: 150, to: 92, durationS: 0.55, gain: 0.22 },
    {
      wave: 'triangle',
      from: 230,
      to: 140,
      durationS: 0.45,
      gain: 0.3,
      delayS: 0.1,
    },
  ],
  pageFlip: [
    { wave: 'triangle', from: 520, to: 260, durationS: 0.05, gain: 0.25 },
    {
      wave: 'triangle',
      from: 480,
      to: 240,
      durationS: 0.05,
      gain: 0.25,
      delayS: 0.08,
    },
    {
      wave: 'triangle',
      from: 440,
      to: 220,
      durationS: 0.05,
      gain: 0.25,
      delayS: 0.16,
    },
  ],
  fragmentClick: [
    { wave: 'square', from: 1500, to: 900, durationS: 0.03, gain: 0.5 },
    { wave: 'triangle', from: 2200, durationS: 0.08, gain: 0.45, delayS: 0.02 },
  ],
};

/** Zbyt gęste tiki (np. przeciągnięcie myszy po liście) zlewają się w szum. */
const MIN_REPEAT_S: Record<UiSoundName, number> = {
  headshot: tuning.weapons.headshotTone.durationS,
  bookOpen: 0.5,
  pageFlip: 0.1,
  fragmentClick: 0.08,
  hover: 0.045,
  confirm: 0.06,
  back: 0.06,
  tab: 0.05,
  error: 0.12,
  purchase: 0.2,
};
const BASE_GAIN = 0.12;

export interface UiAudioContext {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: AudioNode;
  createGain(): GainNode;
  createOscillator(): OscillatorNode;
  createBufferSource?(): AudioBufferSourceNode;
  decodeAudioData?(data: ArrayBuffer): Promise<AudioBuffer>;
  resume(): Promise<void>;
  close?(): Promise<void>;
}

export interface UiSoundsOptions {
  createContext?: () => UiAudioContext | null;
  /** Mnożnik głośności 0..1 (domyślnie ustawienia: główna × dźwięki interfejsu). */
  volume?: () => number;
  /** Pobiera nagranie (domyślnie z /assets/sfx/); null = tylko synteza. */
  loadSample?: ((file: string) => Promise<ArrayBuffer>) | null;
}

interface UiSample {
  file: string;
  gain: number;
}
const recorded: Partial<Record<UiSoundName, readonly UiSample[]>> = samples;

export class UiSounds {
  private ctx: UiAudioContext | null = null;
  private readonly last = new Map<UiSoundName, number>();
  private unlockCleanup: (() => void) | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private samplesFor: UiAudioContext | null = null;
  private turn = 0;

  constructor(private readonly options: UiSoundsOptions = {}) {}

  private volume(): number {
    if (this.options.volume) return this.options.volume();
    const settings = loadSettings();
    return settings.masterVolume * settings.uiVolume;
  }

  private context(): UiAudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      this.ctx =
        this.options.createContext?.() ??
        (typeof AudioContext === 'undefined' ? null : new AudioContext());
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  /** Odblokowanie audio po pierwszej interakcji (polityka autoodtwarzania przeglądarek). */
  attachUnlock(
    target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
  ): void {
    this.unlockCleanup?.();
    const unlock = (): void => {
      void this.context()
        ?.resume()
        .catch(() => undefined);
    };
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    for (const name of events) target.addEventListener(name, unlock);
    this.unlockCleanup = () => {
      for (const name of events) target.removeEventListener(name, unlock);
    };
  }

  play(name: UiSoundName): void {
    const volume = this.volume();
    if (volume <= 0) return;
    const ctx = this.context();
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      // Bez wcześniejszej interakcji przeglądarka i tak nie zagra; próba wznowienia jest bezpieczna.
      void ctx.resume().catch(() => undefined);
      return;
    }
    const now = ctx.currentTime;
    const previous = this.last.get(name);
    if (previous !== undefined && now - previous < MIN_REPEAT_S[name]) return;
    this.last.set(name, now);
    this.loadSamples(ctx);
    if (this.playSample(ctx, name, volume)) return;
    for (const note of recipes[name]) {
      const start = now + (note.delayS ?? 0);
      const end = start + note.durationS;
      const osc = ctx.createOscillator();
      osc.type = note.wave;
      osc.frequency.setValueAtTime(note.from, start);
      if (note.to !== undefined)
        osc.frequency.exponentialRampToValueAtTime(note.to, end);
      const gain = ctx.createGain();
      const peak = Math.max(0.0002, BASE_GAIN * note.gain * volume);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }

  /** Wczytuje nagrania po pierwszym dźwięku interfejsu, czyli zanim gracz otworzy dziennik. */
  private loadSamples(ctx: UiAudioContext): void {
    if (this.samplesFor === ctx || !ctx.decodeAudioData) return;
    this.samplesFor = ctx;
    const load =
      this.options.loadSample === undefined
        ? (file: string) =>
            fetch(`/assets/sfx/${file}`).then((r) => {
              if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
              return r.arrayBuffer();
            })
        : this.options.loadSample;
    if (!load) return;
    for (const { file } of Object.values(recorded).flat())
      void load(file)
        .then((bytes) => ctx.decodeAudioData!(bytes))
        .then((buffer) => this.buffers.set(file, buffer))
        .catch(() => undefined);
  }

  private playSample(
    ctx: UiAudioContext,
    name: UiSoundName,
    volume: number,
  ): boolean {
    const ready = recorded[name]?.filter((s) => this.buffers.has(s.file));
    if (!ready?.length || !ctx.createBufferSource) return false;
    const sample = ready[this.turn++ % ready.length]!;
    const source = ctx.createBufferSource();
    source.buffer = this.buffers.get(sample.file)!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sample.gain * volume, ctx.currentTime);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(ctx.currentTime);
    return true;
  }

  dispose(): void {
    this.unlockCleanup?.();
    this.unlockCleanup = null;
    void this.ctx?.close?.().catch(() => undefined);
    this.ctx = null;
  }
}

let shared: UiSounds | undefined;

/** Wspólna instancja dla interfejsu; własny kontekst, niezależny od AudioSystem sceny. */
export function uiSounds(): UiSounds {
  if (!shared) {
    shared = new UiSounds();
    if (typeof window !== 'undefined') shared.attachUnlock(window);
  }
  return shared;
}

export function playUiSound(name: UiSoundName): void {
  uiSounds().play(name);
}
