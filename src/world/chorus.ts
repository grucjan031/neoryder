import { tuning } from '../core/tuning';

/** Stan wspólnego zegara oddziału. elapsedS mierzy czas od początku taktu. */
export interface ChorusSnapshot {
  elapsedS: number;
  periodS: number;
  windowS: number;
  active: boolean;
}

type ChorusConfig = Partial<Pick<ChorusSnapshot, 'periodS' | 'windowS'>>;

export class Chorus {
  private elapsedS: number;
  private periodS: number;
  private readonly windowS: number;
  private enabled: boolean;

  constructor(config: ChorusConfig = {}, saved?: ChorusSnapshot) {
    const defaults = tuning.missions.chorus;
    this.periodS = saved?.periodS ?? config.periodS ?? defaults.periodS;
    this.windowS = saved?.windowS ?? config.windowS ?? defaults.windowS;
    this.elapsedS = saved?.elapsedS ?? 0;
    this.enabled = saved?.active ?? true;
  }

  get active(): boolean {
    return this.enabled;
  }

  get phase(): number {
    return this.elapsedS / this.periodS;
  }

  inWindow(leadS = 0): boolean {
    const impact = (this.elapsedS + leadS + 1e-9) % this.periodS;
    return this.enabled && impact < this.windowS;
  }

  step(dt: number): { pulse: boolean; warning: boolean } {
    if (!this.enabled || !(dt > 0)) return { pulse: false, warning: false };
    const end = this.elapsedS + dt;
    // Uwzględnij błąd dodawania kolejnych kroków 1/60 na granicy taktu.
    const cycles = Math.floor((end + 1e-9) / this.periodS);
    const half = this.periodS / 2;
    const nextWarning =
      this.elapsedS < half - 1e-9 ? half : this.periodS + half;
    this.elapsedS = Math.max(0, end - cycles * this.periodS);
    return { pulse: cycles > 0, warning: end + 1e-9 >= nextWarning };
  }

  setPeriod(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds < this.windowS || seconds <= 0)
      throw new RangeError('Okres Chóru musi obejmować całe okno pulsu.');
    this.elapsedS = this.phase * seconds;
    this.periodS = seconds;
  }

  off(): void {
    this.enabled = false;
  }

  snapshot(): ChorusSnapshot {
    return {
      elapsedS: this.elapsedS,
      periodS: this.periodS,
      windowS: this.windowS,
      active: this.enabled,
    };
  }
}
