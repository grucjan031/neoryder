import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { AllyView } from './types';

const flat = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Sojusznicy, których wsparcie osłania: żywi, nie bossowie, nie on sam, nie inni wspierający i drony-tarcze. */
function coverable(self: { id: EntityId; defId: string }, ally: AllyView) {
  return (
    ally.id !== self.id &&
    ally.defId !== self.defId &&
    !ally.boss &&
    ally.health > 0 &&
    ally.kind !== 'support'
  );
}

/**
 * Osłaniacz: kogo objąć tarczą. `nearest` — najbliższy w `rangeM`, `strongest` — o największym maxHP
 * w `rangeM` (remis rozstrzyga odległość). Pomija już osłoniętych.
 */
export function pickShieldTarget(
  self: { id: EntityId; defId: string },
  origin: Vec3,
  allies: readonly AllyView[],
  params: { rangeM: number; target: 'nearest' | 'strongest' },
  shielded: (id: EntityId) => boolean,
): AllyView | undefined {
  let best: AllyView | undefined;
  let bestScore = Infinity;
  for (const ally of allies) {
    if (!coverable(self, ally) || shielded(ally.id)) continue;
    const distance = Math.hypot(
      ally.position.x - origin.x,
      ally.position.y - origin.y,
      ally.position.z - origin.z,
    );
    if (distance > params.rangeM) continue;
    const score =
      params.target === 'strongest'
        ? -ally.maxHealth * 1000 + distance
        : distance;
    if (score < bestScore) {
      best = ally;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Dron-tarcza: najbliższy sojusznik w `rangeM`, którego nikt jeszcze nie osłania (`taken`).
 * Drony-tarcze i wspierający nie są osłaniani.
 */
export function pickScreenAnchor(
  self: { id: EntityId; defId: string },
  origin: Vec3,
  allies: readonly AllyView[],
  rangeM: number,
  taken: (id: EntityId) => boolean,
): AllyView | undefined {
  let best: AllyView | undefined;
  let bestDistance = Infinity;
  for (const ally of allies) {
    if (!coverable(self, ally) || taken(ally.id)) continue;
    const distance = flat(ally.position, origin);
    if (distance <= rangeM && distance < bestDistance) {
      best = ally;
      bestDistance = distance;
    }
  }
  return best;
}

/** Punkt `standoffM` od sojusznika w stronę gracza (poziomo); bez gracza — sam sojusznik. */
export function screenPoint(
  ally: Vec3,
  player: Vec3 | null,
  standoffM: number,
): Vec3 {
  if (!player) return { ...ally };
  const x = player.x - ally.x,
    z = player.z - ally.z;
  const length = Math.hypot(x, z);
  if (length < 1e-6) return { ...ally };
  const reach = Math.min(standoffM, length);
  return {
    x: ally.x + (x / length) * reach,
    y: ally.y,
    z: ally.z + (z / length) * reach,
  };
}

/** Najbliższy wróg frontu, za którym wspierający się trzyma (pomija wspierających i bossów). */
export function pickFollowAnchor(
  self: { id: EntityId; defId: string },
  origin: Vec3,
  allies: readonly AllyView[],
): AllyView | undefined {
  let best: AllyView | undefined;
  let bestDistance = Infinity;
  for (const ally of allies) {
    if (ally.id === self.id || ally.kind === 'support' || ally.health <= 0)
      continue;
    if (ally.kind === 'turret') continue;
    const distance = flat(ally.position, origin);
    if (distance < bestDistance) {
      best = ally;
      bestDistance = distance;
    }
  }
  return best;
}
