import { computeStat } from '../../core/stats';
import type { DamageInfo } from '../damage/types';
import { DERIVED_DAMAGE_TAG } from '../damage/types';
import type { PowerInput } from './power';
import type { SpectralArmorPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

/** Widmowy pancerz: obrona w `DamageSystem`, kolce i ostatni ratunek. */
export class SpectralArmorPower extends SpellPower<SpectralArmorPowerDefinition> {
  private remainingS = 0;
  private hitFlashS = 0;
  private offGuard: (() => void) | null = null;
  /** Kolce i pęknięcie rozliczane w następnym kroku, poza trwającym trafieniem. */
  private readonly pendingThorns: number[] = [];
  private pendingBreak = false;

  override get active(): boolean {
    return this.remainingS > 0;
  }

  /** 1 → 0 po przyjęciu ciosu (obraz). */
  get flash(): number {
    return this.hitFlashS / this.deps.tuning.powers.barrierFlashS;
  }

  get remaining(): number {
    return this.remainingS;
  }

  override step(dt: number, input: PowerInput, worldDt = dt): void {
    super.step(
      dt,
      { ...input, pressed: input.pressed && !this.active },
      worldDt,
    );
  }

  protected override activate(strength = 1): number {
    const { origin } = this.deps.aim();
    this.remainingS = Math.max(this.remainingS, this.def.durationS * strength);
    this.offGuard ??= this.deps.damage.addGuard(this.deps.owner, (info) =>
      this.guard(info),
    );
    this.emitActive(this.remainingS);
    this.emitEffect('open', origin);
    this.castFeedback();
    return 0;
  }

  private guard(info: DamageInfo): number {
    if (!this.active || this.pendingBreak) return this.pendingBreak ? 0 : 1;
    this.hitFlashS = this.deps.tuning.powers.barrierFlashS;
    const { thorns, lastStand } = this.def;
    if (thorns && info.source !== null && info.tags.includes('#melee'))
      this.pendingThorns.push(info.source);
    const scale = 1 - this.def.reduction;
    const { damage, owner } = this.deps;
    const health = damage.health(owner);
    const taken = computeStat(
      1,
      damage.stats(owner)?.modifiers('damageTaken') ?? [],
    );
    if (lastStand && health && info.amount * scale * taken >= health.current) {
      this.pendingBreak = true;
      return 0;
    }
    return scale;
  }

  protected override stepEffect(dt: number): void {
    this.hitFlashS = Math.max(0, this.hitFlashS - dt);
    if (!this.active) return;
    if (this.pendingThorns.length > 0) {
      const { origin } = this.deps.aim();
      const targets = this.hostiles();
      for (const id of new Set(this.pendingThorns)) {
        const target = targets.find((entry) => entry.id === id);
        if (!target) continue;
        this.strike(target, this.def.thorns ?? 0, origin, {
          tags: [...this.def.tags, DERIVED_DAMAGE_TAG],
        });
        this.emitEffect('hit', target.position);
      }
      this.pendingThorns.length = 0;
    }
    if (this.pendingBreak) {
      const { origin } = this.deps.aim();
      const { damage, owner, bus } = this.deps;
      const health = damage.health(owner);
      if (health && !health.dead) {
        health.set(Math.min(health.current, 1));
        bus.emit('health_changed', {
          id: owner,
          current: health.current,
          max: health.max,
        });
      }
      this.emitEffect('break', origin);
      this.end();
      if (this.def.lastStand) this.burst(origin, this.def.lastStand);
      return;
    }
    this.remainingS = Math.max(0, this.remainingS - dt);
    if (this.remainingS <= 1e-9) {
      this.emitEffect('end', this.deps.aim().origin);
      this.end();
    }
  }

  private end(): void {
    const wasActive = this.active || this.pendingBreak;
    this.remainingS = 0;
    this.pendingBreak = false;
    this.pendingThorns.length = 0;
    this.offGuard?.();
    this.offGuard = null;
    if (wasActive) this.emitActive(0);
  }

  protected override resetEffect(): void {
    this.end();
    this.hitFlashS = 0;
  }
}
