import type RAPIER from '@dimforge/rapier3d-compat';
import { CollisionGroup, interactionGroups } from '../physics';
import type { FreeFloor } from '../world/hubGiveWay';

/** Bryła, którą osoba sprawdza, czy ma dokąd zejść z drogi (m nad stopami, połowa wysokości, promień). */
const PROBE = { centerM: 1.05, halfM: 0.65, radiusM: 0.2 };
/** Co ile metrów skraca krok, który kończyłby się poza podłogą. */
const EDGE_STEP_M = 0.2;

/**
 * Wolna podłoga według fizyki kryjówki: ściany, meble i inni ludzie, a na krawędzi peronu ostatnie miejsce,
 * które jeszcze ma podłogę. `owners` łączy kolider z osobą (albo zespołem), żeby nie wadziła sama sobie.
 */
export function createFreeFloor<T>(
  rapier: typeof RAPIER,
  world: RAPIER.World,
  owners: ReadonlyMap<number, unknown>,
  ownerOf: (who: T) => unknown,
): FreeFloor<T> {
  const shape = new rapier.Cylinder(PROBE.halfM, PROBE.radiusM);
  const down = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const solid = interactionGroups(0xffff, CollisionGroup.World);
  return (who, from, dx, dz, reach) => {
    if (!(reach > 0)) return 0;
    const own = ownerOf(who);
    const hit = world.castShape(
      { x: from.x, y: from.y + PROBE.centerM, z: from.z },
      { x: 0, y: 0, z: 0, w: 1 },
      { x: dx, y: 0, z: dz },
      shape,
      0,
      reach,
      true,
      undefined,
      solid,
      undefined,
      undefined,
      (collider) => owners.get(collider.handle) !== own,
    );
    const room = hit ? Math.max(0, hit.time_of_impact - 0.02) : reach;
    for (let step = room; step > 0.1; step -= EDGE_STEP_M) {
      down.origin.x = from.x + dx * (step + PROBE.radiusM);
      down.origin.y = from.y + 0.6;
      down.origin.z = from.z + dz * (step + PROBE.radiusM);
      const floor = world.castRay(
        down,
        1.2,
        true,
        undefined,
        solid,
        undefined,
        undefined,
        (collider) => !owners.has(collider.handle),
      );
      if (floor) return step;
    }
    return 0;
  };
}
