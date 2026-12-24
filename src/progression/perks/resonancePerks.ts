import type {
  CastTerms,
  PowerBase,
  SpellPerks,
} from '../../combat/powers/power';
import { DERIVED_DAMAGE_TAG } from '../../combat/damage/types';
import type { Vec3 } from '../../core/math';
import type { DamageDealt, EnemyKilled, PerkRuntime } from './runtime';
import { bySpell, isTick, PERK_TAG } from './runtime';

const EPSILON = 1e-6;
/** Status odświeżany dopiero po tylu sekundach: studnia trafia 10 razy na sekundę. */
const REFRESH_S = 0.5;

/** Perki zakładki Rezonant. */
export class ResonancePerks implements SpellPerks {
  /** Ile energii można jeszcze oddać za ostatnie rzucenie każdego spella. */
  private readonly refunds = new Map<string, { cost: number; left: number }>();
  private readonly repeats: {
    power: PowerBase;
    delayS: number;
    strength: number;
  }[] = [];
  private readonly bursts: { point: Vec3; powerId: string }[] = [];
  private avatarS = 0;
  private echoBudget = 0;
  private warpCooldownS = 0;

  constructor(private readonly rt: PerkRuntime) {
    this.echoBudget = rt.get('resLifeEcho')?.maxPerS ?? 0;
  }

  /** Pozostały czas darmowych spelli (HUD). */
  get freeCastS(): number {
    return this.avatarS;
  }

  /** Czy gracza stać teraz na spell o tym koszcie (przygaszenie ikony na HUD). */
  affords(cost: number): boolean {
    return this.price(cost).energy <= this.rt.ctx.energy.current + EPSILON;
  }

  terms(power: PowerBase): CastTerms {
    const { cost } = power.def;
    const { energy } = this.rt.ctx;
    const full = energy.current >= energy.max - EPSILON;
    const price = this.price(cost);
    return {
      energy: price.energy,
      strength: price.strength,
      commit: () => this.commit(power, price, full),
    };
  }

  private price(cost: number) {
    const { energy, health } = this.rt.ctx;
    const cataclysm = this.rt.get('resCataclysm');
    const empowered = !!cataclysm && this.rt.carry.casts + 1 >= cataclysm.casts;
    const strength = empowered ? cataclysm.strength : 1;
    if (empowered || this.avatarS > 0)
      return { energy: 0, health: 0, strength, empowered, free: true };
    const blood = this.rt.get('resBloodCast');
    const missing = cost - energy.current;
    if (blood && missing > EPSILON) {
      const price = missing * blood.healthPerEnergy;
      if (health.current - price >= blood.minHealth)
        return {
          energy: energy.current,
          health: price,
          strength,
          empowered,
          free: false,
        };
    }
    return { energy: cost, health: 0, strength, empowered, free: false };
  }

  private commit(
    power: PowerBase,
    price: ReturnType<ResonancePerks['price']>,
    full: boolean,
  ): void {
    const { rt } = this;
    const { carry, ctx } = rt;
    if (rt.get('resCataclysm')) {
      carry.casts = price.empowered ? 0 : carry.casts + 1;
      if (price.empowered) rt.notify('resCataclysm');
    }
    if (price.health > 0) {
      ctx.health.set(ctx.health.current - price.health);
      rt.emitHealth();
      rt.notify('resBloodCast');
    }
    this.refunds.set(power.def.id, {
      cost: power.def.cost,
      left: price.energy,
    });
    const overflow = rt.get('resOverflow');
    if (overflow && full && !price.free)
      this.repeats.push({
        power,
        delayS: overflow.delayS,
        strength: overflow.strength,
      });
    const avatar = rt.get('resAvatar');
    if (avatar && this.avatarS <= 0) {
      carry.spentEnergy += price.energy;
      if (carry.spentEnergy >= avatar.energy - EPSILON) {
        carry.spentEnergy = 0;
        this.avatarS = avatar.durationS;
        rt.notify('resAvatar', avatar.durationS);
      }
    }
    const shield = rt.get('resMindShield');
    if (shield)
      rt.buff(
        'resMindShield',
        [{ stat: 'damageTaken', type: 'mult', value: 1 - shield.reduction }],
        shield.durationS,
      );
  }

  /** Mnożnik obrażeń przed trafieniem. */
  outgoing(
    target: number,
    hit: { powerId?: string; tags: readonly string[] },
  ): number {
    const conduct = this.rt.get('resConduct');
    return conduct && bySpell(hit) && this.rt.ctx.statuses.list(target).length
      ? 1 + conduct.damage
      : 1;
  }

  dealt(event: DamageDealt): void {
    if (!bySpell(event)) return;
    const { rt } = this;
    const echo = rt.get('resLifeEcho');
    if (echo) {
      const healed = rt.heal(
        Math.min(this.echoBudget, event.amount * echo.share),
      );
      this.echoBudget -= healed;
      if (healed > 0) rt.notify('resLifeEcho');
    }
    // Przeniesione obrażenia (Więź, inne perki) nie rozszczepiają się dalej.
    if (isTick(event.tags) || event.tags.includes(DERIVED_DAMAGE_TAG)) return;
    const brittle = rt.get('resBrittle');
    if (
      brittle &&
      !event.killed &&
      rt.ctx.statuses.remaining(event.target, 'brittle') <
        brittle.durationS - REFRESH_S
    ) {
      rt.ctx.statuses.apply(
        event.target,
        { id: 'brittle', durationS: brittle.durationS },
        rt.ctx.user,
      );
      rt.notify('resBrittle');
    }
    if (!event.tags.includes(PERK_TAG)) rt.arc('resSplit', event, ['#power']);
  }

  /** Zabity spellem: pozycja z trafienia, zanim scena usunie ciało. */
  finished(event: DamageDealt): void {
    if (!event.powerId || !this.rt.get('resSoulBurst')) return;
    // Wybuch duszy nie zapala kolejnych wybuchów.
    if (event.tags.includes(PERK_TAG) && event.tags.includes('#explosion'))
      return;
    const point = this.rt.target(event.target)?.position ?? event.point;
    if (point)
      this.bursts.push({ point: { ...point }, powerId: event.powerId });
  }

  killed(event: EnemyKilled): void {
    const flow = this.rt.get('resFlow');
    const paid = event.powerId ? this.refunds.get(event.powerId) : undefined;
    if (!flow || !paid || paid.left <= EPSILON) return;
    const back = Math.min(paid.left, paid.cost * flow.refund);
    paid.left -= back;
    this.rt.ctx.energy.add(back);
    this.rt.notify('resFlow');
  }

  reflected(): void {
    const phase = this.rt.get('resPhaseReturn');
    if (!phase) return;
    this.rt.ctx.energy.add(phase.energy);
    this.rt.notify('resPhaseReturn');
  }

  hurt(): void {
    const warp = this.rt.get('resWarp');
    const { health, bus } = this.rt.ctx;
    if (
      !warp ||
      this.warpCooldownS > 0 ||
      health.dead ||
      health.current >= health.max * warp.healthFraction
    )
      return;
    this.warpCooldownS = warp.cooldownS;
    bus.emit('focus', {
      worldScale: warp.worldScale,
      durationS: warp.durationS,
    });
    this.rt.notify('resWarp', warp.durationS);
  }

  step(dt: number): void {
    const echo = this.rt.get('resLifeEcho');
    this.echoBudget = echo
      ? Math.min(echo.maxPerS, this.echoBudget + echo.maxPerS * dt)
      : 0;
    this.warpCooldownS = Math.max(0, this.warpCooldownS - dt);
    if (this.avatarS > 0) {
      this.avatarS = Math.max(0, this.avatarS - dt);
      if (this.avatarS === 0) this.rt.notify('resAvatar', 0);
    }
    const soul = this.rt.get('resSoulBurst');
    for (const { point, powerId } of this.bursts.splice(0)) {
      if (!soul) continue;
      this.rt.notify('resSoulBurst');
      this.rt.blast('resSoulBurst', point, {
        damage: soul.damage,
        radiusM: soul.radiusM,
        tags: ['#power'],
        powerId,
      });
    }
    for (let i = this.repeats.length - 1; i >= 0; i--) {
      const entry = this.repeats[i]!;
      entry.delayS -= dt;
      if (entry.delayS > EPSILON) continue;
      this.repeats.splice(i, 1);
      if (this.rt.ctx.health.dead) continue;
      this.rt.notify('resOverflow');
      entry.power.repeat(entry.strength);
    }
  }

  reset(): void {
    this.refunds.clear();
    this.repeats.length = 0;
    this.bursts.length = 0;
    this.avatarS = 0;
    this.warpCooldownS = 0;
    this.echoBudget = this.rt.get('resLifeEcho')?.maxPerS ?? 0;
  }
}
