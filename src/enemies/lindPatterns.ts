import type { Vec3 } from '../core/math';
import { distance, normalize, sub } from '../core/math';
import type { BossPattern } from './enemySchema';
import {
  Ray,
  ColliderDesc,
  QueryFilterFlags,
  type Collider,
  type World,
} from '@dimforge/rapier3d-compat';
import type { EntityRegistry } from '../core/entities';
import { CollisionGroup, interactionGroups } from '../physics';

export type GrabPattern = Extract<BossPattern, { kind: 'grab' }>;
export type BarrierPattern = Extract<BossPattern, { kind: 'barrier' }>;
export interface LindArena {
  covered(from: Vec3, to: Vec3): boolean;
  debrisAnchors: readonly Vec3[];
  moveTarget(id: number, delta: Vec3, pinned?: boolean): boolean;
  dropTarget?(id: number): boolean;
  endHold?(): void;
}

export function physicsArena(
  world: World,
  entities: EntityRegistry,
  clearance: number,
): LindArena {
  const groups = interactionGroups(CollisionGroup.Player, CollisionGroup.World);
  let capsule: Collider | undefined;
  let support: Collider | undefined;
  return {
    debrisAnchors: [],
    covered(from, to) {
      const length = distance(from, to);
      return (
        length > 0 &&
        !!world.castRay(
          new Ray(from, direction(from, to)),
          length,
          true,
          QueryFilterFlags.EXCLUDE_SENSORS,
          groups,
        )
      );
    },
    moveTarget(id, delta, pinned) {
      if (!capsule?.isValid() || entities.byCollider(capsule.handle) !== id) {
        capsule = undefined;
        world.forEachCollider((c) => {
          if (!c.isSensor() && entities.byCollider(c.handle) === id)
            capsule = c;
        });
      }
      const body = capsule?.parent();
      if (!capsule || !body?.isKinematic()) return true;
      const from = pinned ? body.translation() : body.nextTranslation();
      const hit = world.castShape(
        from,
        capsule.rotation(),
        delta,
        capsule.shape,
        0,
        1,
        false,
        QueryFilterFlags.EXCLUDE_SENSORS,
        groups,
        undefined,
        body,
      );
      const fraction = hit?.time_of_impact ?? 1;
      const next = {
        x: from.x + delta.x * fraction,
        y: from.y + delta.y * fraction,
        z: from.z + delta.z * fraction,
      };
      body.setNextKinematicTranslation(next);
      if (pinned && delta.y > 0) {
        // Podparcie kapsuły podczas lewitacji wygasza grawitację w kontrolerze gracza.
        const radius = capsule.radius();
        const feet = next.y - capsule.halfHeight() - radius;
        support ??= world.createCollider(
          ColliderDesc.cuboid(radius, radius, radius).setCollisionGroups(
            interactionGroups(CollisionGroup.Debris, CollisionGroup.Player),
          ),
        );
        support.setTranslation({ x: next.x, y: feet - radius, z: next.z });
      }
      return fraction < 1;
    },
    endHold() {
      if (support) world.removeCollider(support, false);
      support = undefined;
    },
    dropTarget(id) {
      const body = capsule?.parent();
      if (!body || !capsule || entities.byCollider(capsule.handle) !== id)
        return false;
      const from = body.translation();
      const floor = world.castRay(
        new Ray(from, { x: 0, y: -1, z: 0 }),
        Number.MAX_SAFE_INTEGER,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        groups,
      );
      if (!floor) return false;
      const drop = Math.max(
        0,
        floor.timeOfImpact -
          capsule.halfHeight() -
          capsule.radius() -
          clearance,
      );
      this.moveTarget(id, { x: 0, y: -drop, z: 0 }, true);
      return true;
    },
  };
}

export function nearestAnchor(
  origin: Vec3,
  anchors: readonly Vec3[],
  radius: number,
) {
  let nearest: Vec3 | undefined;
  for (const anchor of anchors) {
    const separation = distance(anchor, origin);
    if (separation <= radius) {
      nearest = anchor;
      radius = separation;
    }
  }
  return nearest;
}

export function aimedPoint(from: Vec3, to: Vec3, spread: number): Vec3 {
  const x = to.x - from.x,
    z = to.z - from.z;
  return {
    x: from.x + x * Math.cos(spread) + z * Math.sin(spread),
    y: to.y,
    z: from.z + z * Math.cos(spread) - x * Math.sin(spread),
  };
}

export function direction(from: Vec3, to: Vec3) {
  return normalize(sub(to, from));
}
