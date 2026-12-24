import { Capsule, QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { World } from '@dimforge/rapier3d-compat';
import type { PowerWorld } from '../combat/powers/powerWorld';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { PlayerController } from '../player/playerController';
import { CollisionGroup, interactionGroups } from './index';

const upright = { x: 0, y: 0, z: 0, w: 1 };
const down = { x: 0, y: -1, z: 0 };
const worldOnly = interactionGroups(0xffff, CollisionGroup.World);

export interface PowerWorldHost {
  world: World;
  player: Pick<PlayerController, 'getState' | 'teleport'>;
  tuning: Pick<Tuning, 'player' | 'powers'>;
  navigation?(): { next(from: Vec3, to: Vec3): Vec3 } | null;
}

/** `PowerWorld` na Rapierze: te same zapytania dla pokoi, areny i scen testowych. */
export function createPowerWorld(host: PowerWorldHost): PowerWorld {
  const { world, player, tuning } = host;
  return {
    body: () => {
      const { position, height, yaw, grounded } = player.getState();
      return { position, height, yaw, grounded };
    },
    fits: (center) => {
      const { capsuleHeight, capsuleRadius } = tuning.player;
      const skin = tuning.powers.teleportSkinM;
      const radius = capsuleRadius - skin;
      return (
        world.intersectionWithShape(
          center,
          upright,
          new Capsule(capsuleHeight / 2 - capsuleRadius, radius),
          QueryFilterFlags.EXCLUDE_SENSORS,
          worldOnly,
        ) === null
      );
    },
    teleport: (center) => player.teleport(center),
    clear: (from, to) => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dz = to.z - from.z;
      const length = Math.hypot(dx, dy, dz);
      if (length <= 1e-6) return true;
      return (
        world.castRay(
          new Ray(from, { x: dx / length, y: dy / length, z: dz / length }),
          length,
          true,
          QueryFilterFlags.EXCLUDE_SENSORS,
          worldOnly,
        ) === null
      );
    },
    ground: (point, maxDropM) => {
      const hit = world.castRay(
        new Ray(point, down),
        maxDropM,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        worldOnly,
      );
      return hit ? point.y - hit.timeOfImpact : null;
    },
    next: (from, to) => host.navigation?.()?.next(from, to) ?? null,
  };
}
