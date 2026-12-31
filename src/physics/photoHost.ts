import { Ball, QueryFilterFlags } from '@dimforge/rapier3d-compat';
import type { World } from '@dimforge/rapier3d-compat';
import { distance } from '../core/math';
import type { PhotoHost } from '../core/photo';
import type { Tuning } from '../core/tuning';
import { CollisionGroup, interactionGroups, shotObstacles } from './index';

const upright = { x: 0, y: 0, z: 0, w: 1 };
const solid = interactionGroups(0xffff, shotObstacles | CollisionGroup.World);
/** Odstęp od przeszkody, żeby kolejne zapytanie nie startowało w jej wnętrzu. */
const SKIN_M = 0.005;

/** Kamera trybu foto na świecie Rapiera: wyłącznie zapytania, bez nowych ciał. */
export function createPhotoHost(
  world: World,
  eye: {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number };
  },
  tuning: Pick<Tuning, 'photo'>,
): PhotoHost {
  const { x, y, z } = eye.position;
  return {
    origin: {
      position: { x, y, z },
      yaw: eye.rotation.y,
      pitch: eye.rotation.x,
    },
    sweep: (from, to) => {
      const length = distance(from, to);
      if (length === 0) return { ...from };
      const delta = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
      const hit = world.castShape(
        from,
        upright,
        delta,
        new Ball(tuning.photo.radiusM),
        0,
        1,
        false,
        QueryFilterFlags.EXCLUDE_SENSORS,
        solid,
      );
      if (!hit) return { ...to };
      const part = Math.max(0, hit.time_of_impact - SKIN_M / length);
      return {
        x: from.x + delta.x * part,
        y: from.y + delta.y * part,
        z: from.z + delta.z * part,
      };
    },
  };
}
