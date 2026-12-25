import chainPower from '../../data/powers/chain.json';
import type { EntityId, EventBus } from '../../core/events';
import { length, scale, sub, type Vec3 } from '../../core/math';
import { SYNERGY_TAG } from '../../progression/synergies';
import { DERIVED_DAMAGE_TAG } from '../damage/types';
import type { BladeDefinition } from './bladeSchema';
import type { BladeDeps } from './plasmaBlade';

type Element = NonNullable<BladeDefinition['element']>;
type Attack = 'light' | 'heavy' | 'finisher' | 'dash' | 'throw';
const fireTags = ['#melee', '#fire', DERIVED_DAMAGE_TAG, SYNERGY_TAG];
const voltTags = ['#melee', '#elektrycznosc', DERIVED_DAMAGE_TAG, SYNERGY_TAG];

/** Stan jednego zamachu, cięcia w biegu albo całego rzutu. */
export class BladeElement {
  private readonly touched = new Set<EntityId>();
  arc?: { points: Vec3[]; ageS: number; fork: true };
  ignition?: Vec3;
  private triggered = false;
  private ignitionAgeS = 0;

  step(dt: number, explosionDurationS: number): void {
    if (this.arc) {
      this.arc.ageS += dt;
      if (this.arc.ageS >= chainPower.vfx.arcLifeS) this.arc = undefined;
    }
    if (this.ignition) {
      this.ignitionAgeS += dt;
      if (this.ignitionAgeS >= explosionDurationS) this.ignition = undefined;
    }
  }

  constructor(
    private readonly element: Element,
    private readonly deps: BladeDeps,
    private readonly bus: EventBus,
  ) {}
  prepare(id: EntityId, attack: Attack) {
    if (this.touched.has(id)) return;
    const { ignite, chain, onHit } = this.element;
    const burns =
      ignite && attack === 'heavy' && this.deps.statuses?.has(id, 'burning');
    const jump =
      attack === 'throw' || attack === 'light' ? undefined : chain?.[attack];
    const pos =
      !this.triggered && (burns || jump)
        ? (this.deps.elementPosition ?? this.deps.positionOf)?.(id)
        : null;
    const origin = pos ? { ...pos } : null;
    return {
      extra: onHit ? { statuses: onHit } : {},
      resolve: (dealt: number) => {
        this.touched.add(id);
        if (!origin) return;
        this.triggered = true;
        if (burns && ignite) {
          // Wspólna ścieżka wygaśnięcia usuwa wyłącznie burning, zachowując pozostałe statusy.
          this.deps.statuses?.['remove'](id, 'burning');
          this.ignition = { ...origin };
          this.bus.emit('explosion', {
            owner: this.deps.owner,
            point: this.ignition,
            radiusM: ignite.radiusM,
            tags: fireTags,
          });
          for (const target of this.candidates(origin, ignite.radiusM, false)) {
            if (target.id === id) continue;
            this.deps.damage.deal(target.id, {
              source: this.deps.owner,
              amount: ignite.damage,
              point: target.point,
              dir: target.dir,
              knockback: ignite.knockback,
              tags: fireTags,
              statuses: onHit,
            });
          }
        } else if (jump && chain) {
          const points = [{ ...origin }];
          let amount = dealt * jump.fraction;
          for (let i = 0; i < jump.count; i++) {
            const next = this.candidates(
              points[points.length - 1]!,
              chain.jumpRangeM,
              true,
            )[0];
            if (!next) break;
            points.push(next.point);
            const hit = this.deps.damage.deal(next.id, {
              source: this.deps.owner,
              amount,
              point: next.point,
              dir: next.dir,
              tags: voltTags,
              statuses: onHit,
            });
            if (!hit) break;
            this.touched.add(next.id);
            amount *= 1 - chain.falloff;
          }
          if (points.length > 1) this.arc = { points, ageS: 0, fork: true };
        }
      },
    };
  }
  private candidates(from: Vec3, range: number, arc: boolean) {
    const { targets, damage, owner, positionOf, castWall } = this.deps;
    const found = [];
    for (const id of targets?.() ?? []) {
      if (
        (arc && this.touched.has(id)) ||
        damage.health(id)?.dead !== false ||
        !damage.canDamage(owner, id)
      )
        continue;
      const pos = (this.deps.elementPosition ?? positionOf)?.(id);
      if (!pos) continue;
      const delta = sub(pos, from),
        dist = length(delta);
      if (dist > range) continue;
      const dir = dist ? scale(delta, 1 / dist) : delta;
      if (arc && dist && (castWall?.(from, dir, dist) ?? dist) < dist) continue;
      found.push({ id, dist, dir, point: { ...pos } });
    }
    return found.sort((a, b) => a.dist - b.dist || a.id - b.id);
  }
}
