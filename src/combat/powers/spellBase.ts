import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { distance, dot, normalize, scale, sub } from '../../core/math';
import type { StatusApplication } from '../damage/types';
import { PowerBase } from './power';
import type { PowerBurst, PowerDefinition } from './powerSchema';
import type { PushTarget } from './push';

const BOSS_KIND = 'boss';
const epsilon = 1e-6;

/** Wspólne trafienia spelli: wrogowie w zasięgu, wybuchy i krótsze ogłuszenie bossów. */
export abstract class SpellPower<
  Definition extends PowerDefinition = PowerDefinition,
> extends PowerBase<Definition> {
  /** Żywi wrogowie gracza; cywile i inni neutralni odpadają. */
  protected hostiles(): PushTarget[] {
    const { damage, owner } = this.deps;
    return this.deps
      .targets()
      .filter(
        (target) =>
          !target.neutral &&
          !damage.health(target.id)?.dead &&
          damage.canDamage(owner, target.id, this.def.tags),
      );
  }

  protected get ownerDead(): boolean {
    return this.deps.damage.health(this.deps.owner)?.dead ?? false;
  }

  protected isBoss(id: EntityId): boolean {
    return this.deps.kindOf?.(id) === BOSS_KIND;
  }

  /** Bossowie dostają od przywołańców ułamek obrażeń. */
  protected summonShare(id: EntityId): number {
    return this.isBoss(id) ? this.deps.tuning.powers.summonBossScale : 1;
  }

  /** Czy ściana dzieli dwa punkty. */
  protected blocked(from: Vec3, to: Vec3): boolean {
    const length = distance(from, to);
    if (length <= epsilon) return false;
    const wall = this.deps.castWall(
      from,
      scale(sub(to, from), 1 / length),
      length,
    );
    return wall !== null && wall < length - epsilon;
  }

  protected inCone(target: Vec3, rangeM: number, coneDeg: number): boolean {
    const { origin, dir } = this.deps.aim();
    const to = sub(target, origin);
    const length = Math.hypot(to.x, to.y, to.z);
    if (length > rangeM || length <= epsilon) return false;
    const cosHalf = Math.cos((coneDeg * Math.PI) / 360);
    return (
      (coneDeg >= 360 ||
        dot(scale(to, 1 / length), normalize(dir)) >= cosHalf - epsilon) &&
      !this.blocked(origin, target)
    );
  }

  protected stunOf(id: EntityId, stunS: number): StatusApplication {
    return {
      id: 'stunned',
      durationS: this.isBoss(id)
        ? stunS * this.deps.tuning.powers.bossShareScale
        : stunS,
    };
  }

  protected strike(
    target: PushTarget,
    amount: number,
    from: Vec3,
    options: {
      knockback?: number;
      statuses?: readonly StatusApplication[];
      tags?: readonly string[];
    } = {},
  ): number {
    const away = sub(target.position, from);
    const flat = Math.hypot(away.x, away.y, away.z) > epsilon;
    return this.deps.damage.deal(target.id, {
      amount,
      source: this.deps.owner,
      powerId: this.def.id,
      tags: options.tags ?? this.def.tags,
      point: { ...target.position },
      ...(flat ? { dir: normalize(away) } : {}),
      ...(options.knockback ? { knockback: options.knockback } : {}),
      ...(options.statuses?.length ? { statuses: options.statuses } : {}),
    });
  }

  /** Wybuch wokół punktu: słabnie ku brzegowi, nie przechodzi przez ściany, nie rani gracza. */
  protected burst(
    center: Vec3,
    burst: PowerBurst,
    strength = 1,
    skip?: EntityId,
  ): number {
    const { tuning, bus } = this.deps;
    const edge = tuning.powers.burstEdgeScale;
    let hits = 0;
    for (const target of this.hostiles()) {
      if (target.id === skip) continue;
      const reach = distance(center, target.position);
      if (reach > burst.radiusM || this.blocked(center, target.position))
        continue;
      const falloff = 1 - (1 - edge) * (reach / burst.radiusM);
      const dealt = this.strike(
        target,
        burst.damage * falloff * strength,
        center,
        {
          knockback: (burst.knockback ?? 0) * strength,
          ...(burst.stunS
            ? { statuses: [this.stunOf(target.id, burst.stunS)] }
            : {}),
        },
      );
      if (dealt > 0) hits++;
    }
    this.emitEffect('burst', center, { radiusM: burst.radiusM });
    const { origin } = this.deps.aim();
    const near = Math.max(
      0,
      1 - distance(origin, center) / (burst.radiusM * 4),
    );
    if (near > 0)
      this.shake(tuning.powers.burstShake * near, tuning.powers.burstShakeS);
    if (hits > 0) bus.emit('hitstop', { ms: tuning.powers.burstHitstopMs });
    return hits;
  }

  protected castFeedback(): void {
    const { castShake, castShakeS } = this.deps.tuning.powers;
    this.shake(castShake, castShakeS);
  }
}
