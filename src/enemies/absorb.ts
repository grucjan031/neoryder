import type { DamageInfo } from '../combat/damage';
import type { EnemyDefinition } from './enemySchema';

export type AbsorbParams = NonNullable<EnemyDefinition['absorb']>;

/**
 * Zbiornik Pochłaniacza (B-Z20), czysty stan bez Rapiera i bez DamageSystem. `guard` zwraca mnożnik obrażeń
 * dla `DamageSystem.addGuard`: pociski gracza (`absorbTags`, bez ostrza) ładują zbiornik i nie ranią (0),
 * trafienie ostrzem (`bladeTags`) rozładowuje zbiornik bez wybuchu i rani normalnie (1).
 */
export class AbsorbTank {
  charge = 0;
  private idleS = 0;
  private releaseRequested = false;

  constructor(private readonly p: AbsorbParams) {}

  /** Naładowanie 0..1. */
  get level(): number {
    return Math.min(1, this.charge / this.p.chargeCap);
  }

  /** Czas od ostatniego pochłonięcia (do testów i widoku). */
  get idleSeconds(): number {
    return this.idleS;
  }

  /** Zbiornik chce oddać ładunek (pełny albo `idleReleaseS` bez trafień). */
  get due(): boolean {
    return this.releaseRequested;
  }

  isAbsorbed(info: DamageInfo): boolean {
    return (
      !info.tags.some((tag) => this.p.bladeTags.includes(tag)) &&
      info.tags.some((tag) => this.p.absorbTags.includes(tag))
    );
  }

  isBlade(info: DamageInfo): boolean {
    return info.tags.some((tag) => this.p.bladeTags.includes(tag));
  }

  guard(info: DamageInfo, fromPlayer: boolean): number {
    if (!(info.amount > 0) || !fromPlayer) return 1;
    if (this.isBlade(info)) {
      this.discharge();
      return 1;
    }
    if (!this.isAbsorbed(info)) return 1;
    this.charge = Math.min(this.p.chargeCap, this.charge + info.amount);
    this.idleS = 0;
    if (this.charge + 1e-9 >= this.p.chargeCap) this.releaseRequested = true;
    return 0;
  }

  discharge(): void {
    this.charge = 0;
    this.idleS = 0;
    this.releaseRequested = false;
  }

  /** Odliczanie bezczynności: z ładunkiem i bez trafień przez `idleReleaseS` zbiornik oddaje ładunek. */
  step(dt: number): void {
    if (this.charge <= 0) return;
    this.idleS += dt;
    if (this.idleS + 1e-9 >= this.p.idleReleaseS) this.releaseRequested = true;
  }

  /** Obrażenia wybuchu przy aktualnym ładunku. */
  blastDamage(): number {
    return Math.min(this.p.maxDamage, this.charge * this.p.damagePerCharge);
  }
}
