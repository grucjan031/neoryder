import { FRIENDLY_FIRE_TAG } from '../combat/damage';
import type { DamageSystem } from '../combat/damage';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';

export interface BlastSpec {
  /** Podpalenie trafionych (s). */
  burnS?: number;
  point: Vec3;
  radiusM: number;
  /** Obrażenia w środku wybuchu. */
  damage: number;
  /** 0 = pełne obrażenia na całym promieniu, 1 = zero na brzegu. */
  falloff: number;
  owner: EntityId;
  tags: readonly string[];
}

export interface BlastTarget {
  id: EntityId;
  /** Punkt, od którego liczymy odległość do środka wybuchu (środek ciała). */
  point: Vec3;
  /** Cel z tej samej drużyny co właściciel wybuchu (obrażenia ze znacznikiem ognia przyjacielskiego). */
  friendly?: boolean;
}

/** Obrażenia po uwzględnieniu spadku z odległością; poza promieniem 0. */
export function blastDamage(
  damage: number,
  falloff: number,
  distanceM: number,
  radiusM: number,
): number {
  if (distanceM > radiusM) return 0;
  return damage * (1 - falloff * Math.min(1, distanceM / radiusM));
}

/**
 * Wspólny wybuch wrogów (dron kamikaze, Kamikadze): rani cele w promieniu z malejącymi
 * obrażeniami i emituje `explosion` (efekty, hałas, audio). Zwraca id trafionych celów.
 * Wybuch właściciela nie rani jego samego; samobójstwo właściciela należy do wołającego.
 */
export function detonateBlast(
  bus: EventBus,
  damage: DamageSystem,
  spec: BlastSpec,
  targets: readonly BlastTarget[],
): EntityId[] {
  const hit: EntityId[] = [];
  const { point, radiusM } = spec;
  for (const target of targets) {
    if (target.id === spec.owner) continue;
    const distance = Math.hypot(
      target.point.x - point.x,
      target.point.y - point.y,
      target.point.z - point.z,
    );
    const amount = blastDamage(spec.damage, spec.falloff, distance, radiusM);
    if (distance > radiusM) continue;
    const dealt = damage.deal(target.id, {
      source: spec.owner,
      amount,
      tags: target.friendly ? [...spec.tags, FRIENDLY_FIRE_TAG] : spec.tags,
      point,
      ...(spec.burnS
        ? { statuses: [{ id: 'burning', durationS: spec.burnS }] }
        : {}),
    });
    if (dealt > 0 || amount <= 0) hit.push(target.id);
  }
  bus.emit('explosion', {
    point,
    radiusM,
    owner: spec.owner,
    tags: spec.tags,
  });
  return hit;
}
