import type { DamageInfo } from '../combat/damage';
import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';

export type WeakPointDefinition = NonNullable<EnemyDefinition['weakPoint']>;

const EPSILON = 1e-6;

/**
 * Mnożnik obrażeń za trafienie w słaby punkt wroga (np. plecak Pancernika) albo undefined.
 * Region `back`: pocisk lub cios leci mniej więcej w kierunku, w którym patrzy wróg
 * (trafia go od tyłu), a punkt trafienia leży w paśmie wysokości od stóp.
 */
export function weakPointMultiplier(
  weakPoint: WeakPointDefinition,
  pose: { position: Vec3; yaw: number },
  info: Pick<DamageInfo, 'point' | 'dir'>,
): number | undefined {
  const { point, dir } = info;
  if (!point || !dir) return undefined;
  const length = Math.hypot(dir.x, dir.z);
  if (length <= EPSILON) return undefined;
  const along =
    (dir.x * Math.sin(pose.yaw) + dir.z * Math.cos(pose.yaw)) / length;
  if (along + EPSILON < Math.cos((weakPoint.arcDeg * Math.PI) / 360))
    return undefined;
  const height = point.y - pose.position.y;
  if (height < weakPoint.minHeightM || height > weakPoint.maxHeightM)
    return undefined;
  return weakPoint.multiplier;
}
