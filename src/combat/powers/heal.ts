import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { distance } from '../../core/math';
import type { HealPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

const TICK_S = 0.25;

/**
 * Leczenie: porcja od razu i reszta w czasie. Odnowienie biegnie tylko w walce
 * (`combatWindowS` od ostatnich obrażeń), więc po oczyszczeniu pokoju nie ma darmowej regeneracji.
 */
export class HealPower extends SpellPower<HealPowerDefinition> {
  private remainingS = 0;
  private strength = 1;
  private tickS = 0;
  private pulseS = 0;
  private sinceCombatS = 0;
  private paused = false;
  private off: (() => void) | null = null;

  override get active(): boolean {
    return this.remainingS > 0;
  }

  get remaining(): number {
    return this.remainingS;
  }

  protected override canActivate(): boolean {
    if (this.ownerDead) return false;
    // Pełne zdrowie: nie marnuj długiego odnowienia.
    return this.wounded(this.deps.owner) ||
      this.nearbyFriends().some(({ id }) => this.wounded(id))
      ? true
      : this.deny('full_health');
  }

  private wounded(id: EntityId): boolean {
    const health = this.deps.damage.health(id);
    return !!health && !health.dead && health.current < health.max;
  }

  private nearbyFriends(): readonly { id: EntityId; position: Vec3 }[] {
    const { allies } = this.def;
    if (!allies) return [];
    const { origin } = this.deps.aim();
    return (this.deps.friends?.() ?? []).filter(
      ({ position }) => distance(position, origin) <= allies.radiusM,
    );
  }

  /** Rdzeń Echo oddaje samą porcję natychmiastową, bez drugiego leczenia w czasie. */
  override repeat(strength: number): void {
    if (this.ownerDead) return;
    this.restore(this.def.instant * strength);
    this.emitEffect('pulse', this.deps.aim().origin);
  }

  protected override activate(strength = 1): number {
    this.strength = strength;
    this.remainingS = this.def.durationS;
    this.tickS = 0;
    this.pulseS = 0;
    this.watchCombat();
    this.restore(this.def.instant * strength);
    if (this.def.cleanse) this.deps.statuses?.clear?.(this.deps.owner);
    const { origin } = this.deps.aim();
    this.emitActive(this.remainingS);
    this.emitEffect('open', origin, {
      ...(this.def.allies ? { radiusM: this.def.allies.radiusM } : {}),
    });
    this.beat();
    return 0;
  }

  private watchCombat(): void {
    this.sinceCombatS = 0;
    const { owner } = this.deps;
    this.off ??= this.deps.bus.on(
      'damage_dealt',
      ({ source, target, tags }) => {
        if (tags.includes('#status') || source === null || source === target)
          return;
        if (
          target === owner ||
          (source === owner &&
            this.deps.targets().some((t) => t.id === target && !t.neutral))
        )
          this.sinceCombatS = 0;
      },
    );
  }

  protected override cooldownRuns(dt: number): boolean {
    this.sinceCombatS += dt;
    const paused = this.sinceCombatS > this.def.combatWindowS;
    if (paused !== this.paused) {
      this.paused = paused;
      this.deps.bus.emit('power_cooldown_paused', {
        power: this.def.id,
        user: this.deps.owner,
        paused,
      });
    }
    return !paused;
  }

  private restore(amount: number): void {
    this.healTarget(this.deps.owner, amount);
    const fraction = this.def.allies?.fraction ?? 0;
    for (const { id } of this.nearbyFriends())
      this.healTarget(id, amount * fraction);
  }

  private healTarget(id: EntityId, amount: number): void {
    const health = this.deps.damage.health(id);
    if (!health || health.dead || health.current >= health.max) return;
    health.heal(amount);
    this.deps.bus.emit('health_changed', {
      id,
      current: health.current,
      max: health.max,
    });
  }

  private beat(): void {
    const { pulse } = this.def;
    if (pulse) this.burst(this.deps.aim().origin, pulse, this.strength);
  }

  protected override stepEffect(dt: number): void {
    if (!this.active) {
      if (this.off && this.cooldownRemaining <= 0) {
        this.off();
        this.off = null;
      }
      return;
    }
    if (this.ownerDead) {
      this.end();
      return;
    }
    const elapsed = Math.min(dt, this.remainingS);
    this.remainingS -= elapsed;
    this.tickS += elapsed;
    const done = this.remainingS <= 1e-9;
    if (this.tickS + 1e-9 >= TICK_S || done) {
      this.restore(
        (this.def.overTime * this.strength * this.tickS) / this.def.durationS,
      );
      this.tickS = 0;
    }
    const { pulse } = this.def;
    if (pulse) {
      this.pulseS += elapsed;
      if (this.pulseS + 1e-9 >= pulse.intervalS && !done) {
        this.pulseS -= pulse.intervalS;
        this.beat();
      }
    }
    if (done) {
      this.emitEffect('end', this.deps.aim().origin);
      this.end();
    }
  }

  private end(): void {
    this.remainingS = 0;
    this.emitActive(0);
  }

  protected override resetEffect(): void {
    if (this.active) this.end();
    this.off?.();
    this.off = null;
    this.paused = false;
    this.sinceCombatS = 0;
  }
}
