import { expect, it } from 'vitest';
import { Hurtboxes } from '../../src/combat/damage';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { PlayerController } from '../../src/player/playerController';
import { CombatQueries } from '../../src/scenes/combatQueries';

it('różnicuje zasięg wiązki, cięcia, obrotu i sond ścian', async () => {
  const rapier = await initPhysics();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  const boxes = new Hurtboxes();
  const player = new PlayerController(
    1,
    world,
    { bus: new EventBus(), tuning },
    { x: 0, y: tuning.player.capsuleHeight / 2, z: 0 },
  );
  try {
    const queries = new CombatQueries(rapier, world, boxes, player, tuning);
    const { origin, dir } = queries.aim();
    expect(origin.y).toBeCloseTo(tuning.player.eyeHeight);
    expect(dir.z).toBeCloseTo(-1);
    const block = (z: number, group: number) =>
      world.createCollider(
        rapier.ColliderDesc.cuboid(0.25, 0.25, 0.25)
          .setTranslation(0, origin.y, z)
          .setCollisionGroups(interactionGroups(group, 0xffff)),
      );
    boxes.add(2, block(-2, CollisionGroup.Enemy).handle);
    boxes.add(3, block(2, CollisionGroup.Enemy).handle);
    const wall = block(-4, CollisionGroup.World);
    world.step();
    expect(queries.castBeam(origin, dir, 5).target).toBe(2);
    expect(queries.queryArc(3, 1).map((b) => b.entity)).toEqual([2]);
    expect(
      queries
        .queryArc(3, 1, 'spin')
        .map((b) => b.entity)
        .sort(),
    ).toEqual([2, 3]);
    expect(queries.castWall(origin, dir, 5)).toBeCloseTo(3.75);
    expect(queries.castWall(origin, dir, 5, wall.handle)).toBeNull();
    expect(queries.castDebrisWall(origin, dir, 5)?.normal.z).toBeCloseTo(1);
  } finally {
    player.dispose();
    world.free();
  }
});
