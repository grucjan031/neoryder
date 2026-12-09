import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';

export type NullZoneParams = NonNullable<EnemyDefinition['nullZone']>;

/**
 * Czy gracz jest wewnątrz strefy bez mocy (Zagłuszacz, B-Z20): poziomo w promieniu `radiusM`, a stopy gracza
 * nie wyżej niż `heightM` nad stopami wroga i nie niżej niż 1,5 m pod nimi.
 */
export function inNullZone(
  p: NullZoneParams,
  center: Vec3,
  player: Vec3,
  playerHeight = 1.8,
): boolean {
  const feet = player.y - playerHeight / 2;
  return (
    Math.hypot(player.x - center.x, player.z - center.z) <= p.radiusM &&
    feet <= center.y + p.heightM &&
    feet >= center.y - 1.5
  );
}
