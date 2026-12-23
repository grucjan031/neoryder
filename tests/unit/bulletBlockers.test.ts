import { beforeAll, expect, it } from 'vitest';
import { ColliderDesc, Ray, World } from '@dimforge/rapier3d-compat';
import {
  initPhysics,
  CollisionGroup,
  interactionGroups,
  shotObstacles,
} from '../../src/physics';
import {
  addBulletBlockers,
  blockGroups,
  bodyOnlyBlocks,
  type ShotBlock,
} from '../../src/world/bulletBlockers';
import shapes from '../../src/world/decorShapes.json';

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

const shot = interactionGroups(CollisionGroup.PlayerProjectile, shotObstacles);
const at = { x: 0, y: 0, z: 0 };

it('strzał obok słupa lampy leci dalej, a trafienie w słup zatrzymuje pocisk', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  try {
    addBulletBlockers(world, [{ model: 'blk_floor_lamp', position: at }], 0.03);
    world.step();
    const boxes = shapes.blk_floor_lamp as number[][];
    const reach = Math.max(...boxes.map((b) => b[3]!)) * 0.005;
    const cast = (x: number) =>
      world.castRay(
        new Ray({ x, y: 0.7, z: -5 }, { x: 0, y: 0, z: 1 }),
        10,
        true,
        undefined,
        shot,
      );
    expect(cast(0)).toBeTruthy();
    // Wewnątrz prostopadłościanu całego modelu, ale obok widocznego słupa.
    expect(cast(reach * 0.8)).toBeNull();
  } finally {
    world.free();
  }
});

it('ukryta bryła mebla zatrzymuje ciała, a pociski tylko bez widocznego modelu', () => {
  const size = { x: 1.6, y: 0.8, z: 0.8 };
  const hidden: ShotBlock = {
    position: { x: 0, y: 0.4, z: 0 },
    size,
    visible: false,
    walkable: false,
  };
  const border = { ...hidden, position: { x: 20, y: 0.4, z: 0 } };
  const forced = { ...hidden, bullets: true };
  const ramp = { ...hidden, rotation: { x: 0.4, y: 0, z: 0 } };
  const result = bodyOnlyBlocks(
    [hidden, border, forced, ramp],
    [{ model: 'blk_desk', position: at }],
  );
  expect([...result]).toEqual([hidden]);

  const world = new World({ x: 0, y: 0, z: 0 });
  try {
    world.createCollider(
      ColliderDesc.cuboid(1, 1, 1).setCollisionGroups(blockGroups(true)),
    );
    world.step();
    const hit = (group: number) =>
      world.castRay(
        new Ray({ x: -5, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }),
        10,
        true,
        undefined,
        group,
      );
    expect(hit(shot)).toBeNull();
    expect(
      hit(interactionGroups(CollisionGroup.EnemyProjectile, shotObstacles)),
    ).toBeNull();
    for (const actor of [CollisionGroup.Player, CollisionGroup.Enemy])
      expect(hit(interactionGroups(actor, CollisionGroup.World))).toBeTruthy();
  } finally {
    world.free();
  }
});

it('każdy model dekoracji map run ma kształt kolizji pocisków', () => {
  const rooms = import.meta.glob<{ decor?: { model: string }[] }>(
    '../../src/data/rooms/run*.json',
    { eager: true, import: 'default' },
  );
  const missing = Object.values(rooms)
    .flatMap((room) => room.decor ?? [])
    .filter(({ model }) => !(model in shapes))
    .map(({ model }) => model);
  expect([...new Set(missing)]).toEqual([]);
});
