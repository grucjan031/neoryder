import { tuning } from '../core/tuning';
import { enemyDefinitions } from '../enemies/registry';

interface HitFlags {
  crit?: boolean;
  weakpoint?: boolean;
}

export class RangeMeter {
  private recent: { tS: number; amount: number }[] = [];
  private sum = 0;
  private total = 0;
  private hits = 0;
  private crits = 0;
  private weakpoints = 0;
  private peak = 0;
  private firstHitS: number | undefined;

  constructor(private readonly windowS = tuning.range.windowS) {
    if (!Number.isFinite(windowS) || windowS <= 0)
      throw new RangeError('Okno DPS musi być dodatnie.');
  }

  private expire(tS: number): void {
    let expired = 0;
    for (const hit of this.recent) {
      if (hit.tS > tS - this.windowS) break;
      this.sum -= hit.amount;
      expired++;
    }
    if (expired) this.recent.splice(0, expired);
    if (!this.recent.length) this.sum = 0;
  }

  private span(tS: number): number {
    return tS - (this.recent[0]?.tS ?? tS);
  }

  private dps(tS: number): number {
    const span = this.span(tS);
    return (
      this.sum / Math.max(tuning.range.minSpanS, Math.min(this.windowS, span))
    );
  }

  record(tS: number, amount: number, flags: HitFlags = {}): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    this.expire(tS);
    this.firstHitS ??= tS;
    this.recent.push({ tS, amount });
    this.sum += amount;
    this.total += amount;
    this.hits++;
    if (flags.crit) this.crits++;
    if (flags.weakpoint) this.weakpoints++;
    this.updatePeak(tS);
  }

  snapshot(tS: number) {
    this.expire(tS);
    const dpsWindow = this.dps(tS);
    this.updatePeak(tS);
    return {
      dpsWindow,
      dpsPeak: this.peak,
      total: this.total,
      hits: this.hits,
      critShare: this.hits ? this.crits / this.hits : 0,
      weakpointShare: this.hits ? this.weakpoints / this.hits : 0,
      sinceFirstHitS: tS - (this.firstHitS ?? tS),
    };
  }

  /** Szczyt liczony dopiero z serii co najmniej `peakMinSpanS`: pojedyncza salwa nie zawyża wyniku. */
  private updatePeak(tS: number): void {
    if (this.span(tS) >= tuning.range.peakMinSpanS)
      this.peak = Math.max(this.peak, this.dps(tS));
  }

  reset(): void {
    this.recent.length = 0;
    this.sum = 0;
    this.total = 0;
    this.hits = 0;
    this.crits = 0;
    this.weakpoints = 0;
    this.peak = 0;
    this.firstHitS = undefined;
  }
}

export function ttkTable(dps: number, enemyIds: readonly string[]) {
  return enemyIds.map((id) => {
    const enemy = enemyDefinitions.get(id);
    if (!enemy) throw new RangeError(`Nieznany archetyp: ${id}`);
    return { id, seconds: dps > 0 ? enemy.maxHealth / dps : Infinity };
  });
}
