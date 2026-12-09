import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';
import type { AllyView } from './types';

export type HealParams = NonNullable<EnemyDefinition['heal']>;

export interface HealPick {
  ally: AllyView;
  /** W zasięgu i (gdy wymagane) z linią wzroku: można zacząć wiązkę. */
  ready: boolean;
}

export function chestOf(ally: AllyView): Vec3 {
  return {
    x: ally.position.x,
    y: ally.position.y + ally.chestY,
    z: ally.position.z,
  };
}

/**
 * Wybiera rannego sojusznika (nie boss, nie on sam bez `selfHeal`) z największym brakiem HP
 * i brakiem co najmniej `minMissingFrac`. Najpierw cele gotowe (zasięg + LOS); bez nich
 * najbardziej ranny w zasięgu poszukiwania (`seekRangeM`), do którego trzeba podejść.
 */
export function pickHealTarget(
  selfId: EntityId,
  origin: Vec3,
  allies: readonly AllyView[],
  params: HealParams,
  sees: (chest: Vec3) => boolean,
): HealPick | undefined {
  const seek = params.seekRangeM ?? params.rangeM * 2;
  let ready: HealPick | undefined;
  let readyMissing = 0;
  let near: HealPick | undefined;
  let nearMissing = 0;
  for (const ally of allies) {
    if (ally.boss || ally.health <= 0 || ally.maxHealth <= 0) continue;
    if (ally.id === selfId && !params.selfHeal) continue;
    const missing = ally.maxHealth - ally.health;
    if (missing / ally.maxHealth < params.minMissingFrac || missing <= 1e-6)
      continue;
    const chest = chestOf(ally);
    const distance = Math.hypot(
      chest.x - origin.x,
      chest.y - origin.y,
      chest.z - origin.z,
    );
    if (ally.id !== selfId && distance > seek) continue;
    const visible = ally.id === selfId || !params.requiresLos || sees(chest);
    if (distance <= params.rangeM && visible) {
      if (missing > readyMissing) {
        ready = { ally, ready: true };
        readyMissing = missing;
      }
    } else if (missing > nearMissing) {
      near = { ally, ready: false };
      nearMissing = missing;
    }
  }
  return ready ?? near;
}
