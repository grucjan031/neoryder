import type { Tuning } from '../core/tuning';

/** Najdłuższa klatka (ms) wliczana do średniej; dłuższa to przełączona karta albo doczytywanie. */
const LONGEST_SAMPLE_MS = 400;

/**
 * Skala rozdzielczości obrazu 3D dobierana do czasu klatek. Ma wyłącznie zwiększać płynność:
 * gdy obniżenie nie skraca klatek (ogranicza procesor albo monitor), wraca do poprzedniej skali
 * i przez dłuższy czas nie próbuje. Własny czas liczy z próbek, więc działa tak samo w teście.
 */
export class AutoResolution {
  scale = 1;
  private readonly samples: number[] = [];
  private windowMs = 0;
  private skipS: number;
  private blockedS = 0;
  private stableS = 0;
  private raiseWaitS: number;
  /** Stan sprzed obniżeń, dopóki nie wiadomo, czy pomogły. */
  private trial: { from: number; meanMs: number; drops: number } | null = null;
  /** Czas od ostatniego podniesienia; szybki powrót niżej wydłuża przerwę przed następną próbą. */
  private raisedS = Infinity;

  constructor(private readonly tuning: Tuning['autoResolution']) {
    this.skipS = tuning.startDelayS;
    this.raiseWaitS = tuning.raiseAfterS;
  }

  /** Pauza, ukryta karta albo nowy pokój: nie oceniaj klatek zebranych przed przerwą. */
  interrupt(): void {
    this.clearWindow();
    this.skipS = Math.max(this.skipS, this.tuning.settleS);
  }

  /** Zwraca `true`, gdy skala się zmieniła. */
  frame(ms: number): boolean {
    const t = this.tuning;
    if (!(ms > 0) || ms > LONGEST_SAMPLE_MS) return false;
    if (this.skipS > 0) {
      this.skipS -= ms / 1000;
      return false;
    }
    this.samples.push(ms);
    this.windowMs += ms;
    if (this.windowMs < t.windowS * 1000 || this.samples.length < t.minSamples)
      return false;
    const seconds = this.windowMs / 1000;
    const mean = trimmedMean(this.samples);
    this.clearWindow();
    return this.judge(mean, seconds);
  }

  private judge(meanMs: number, seconds: number): boolean {
    const t = this.tuning;
    const budgetMs = 1000 / t.targetFps;
    const slow = meanMs > budgetMs * t.slowFactor;
    this.blockedS = Math.max(0, this.blockedS - seconds);
    this.raisedS += seconds;
    if (!slow) {
      this.trial = null;
      this.stableS += seconds;
      if (this.scale >= 1 || this.stableS < this.raiseWaitS) return false;
      this.raisedS = 0;
      return this.set(this.scale + t.step);
    }
    this.stableS = 0;
    const trial = this.trial;
    if (trial) {
      const expected = trial.meanMs * (1 - (this.scale / trial.from) ** 2);
      if (trial.meanMs - meanMs >= expected * t.minGain) this.trial = null;
      else if (trial.drops >= t.blindDrops || this.scale <= t.minScale) {
        this.trial = null;
        this.blockedS = t.blockS;
        return this.set(trial.from);
      }
    }
    if (this.blockedS > 0) return false;
    if (this.raisedS <= t.raiseAfterS)
      this.raiseWaitS = Math.min(t.raiseMaxS, this.raiseWaitS * 2);
    this.raisedS = Infinity;
    // Koszt rośnie mniej więcej z liczbą pikseli, czyli z kwadratem skali.
    const wanted = this.scale * Math.sqrt(budgetMs / meanMs);
    const next = Math.max(
      t.minScale,
      this.scale - t.maxDrop,
      Math.min(this.scale - t.step, Math.floor(wanted / t.step) * t.step),
    );
    const from = this.scale;
    if (!this.set(next)) return false;
    // Synchronizacja z monitorem zaokrągla klatkę w górę, więc zysk może wyjść dopiero po kolejnym kroku.
    this.trial ??= { from, meanMs, drops: 0 };
    this.trial.drops++;
    return true;
  }

  private set(scale: number): boolean {
    const next =
      Math.round(Math.min(1, Math.max(this.tuning.minScale, scale)) * 100) /
      100;
    if (next === this.scale) return false;
    this.scale = next;
    this.stableS = 0;
    this.skipS = this.tuning.settleS;
    return true;
  }

  private clearWindow(): void {
    this.samples.length = 0;
    this.windowMs = 0;
  }
}

/** Średnia bez dziesiątej części najdłuższych klatek: pojedyncze zacięcia nie zmieniają skali. */
function trimmedMean(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  const kept = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.9)));
  return kept.reduce((sum, ms) => sum + ms, 0) / kept.length;
}
