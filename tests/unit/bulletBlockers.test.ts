import { beforeAll, expect, it } from 'vitest';
import { Ray, World } from '@dimforge/rapier3d-compat';
import {
  initPhysics,
  CollisionGroup,
  interactionGroups,
  shotObstacles,
} from '../../src/physics';
import { addBulletBlockers } from '../../src/world/bulletBlockers';

beforeAll(async () => {
  await initPhysics();
});
it('obrócona osłona zatrzymuje obie drużyny pocisków i przepuszcza postacie', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  try {
    addBulletBlockers(
      world,
      [
        {
          model: 'city_barrier',
          position: { x: 1, y: 0, z: 3 },
          yaw: Math.PI / 2,
        },
      ],
      0.03,
    );
    world.step();
    const ray = new Ray({ x: -5, y: 0.3, z: 3 }, { x: 1, y: 0, z: 0 });
    for (const team of [
      CollisionGroup.EnemyProjectile,
      CollisionGroup.PlayerProjectile,
    ])
      expect(
        world.castRay(
          ray,
          12,
          true,
          undefined,
          interactionGroups(team, shotObstacles),
        ),
      ).toBeTruthy();
    for (const actor of [CollisionGroup.Player, CollisionGroup.Enemy])
      expect(
        world.castRay(
          ray,
          12,
          true,
          undefined,
          interactionGroups(actor, 0xffff),
        ),
      ).toBeNull();
  } finally {
    world.free();
  }
});
