import { beforeAll, expect, it } from 'vitest';
import { World, Ray } from '@dimforge/rapier3d-compat';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { Hurtboxes, DamageSystem } from '../../src/combat/damage';
import { EnemyBody } from '../../src/enemies/enemyBody';
import { enemyDefinitions } from '../../src/enemies/registry';
import { initPhysics } from '../../src/physics';

beforeAll(async () => {
  await initPhysics();
});
it('promień w środek hełmu wychylonego strzelca trafia głowę', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  try {
    const entities = new EntityRegistry(),
      hurtboxes = new Hurtboxes();
    const definition = enemyDefinitions.get('gunner')!;
    const position = { x: 0, y: 0, z: 0 },
      lean = 0.28;
    const body = new EnemyBody(
      {
        entities,
        hurtboxes,
        world,
        damage: new DamageSystem(new EventBus(), entities),
        getTarget: () => null,
      },
      entities.create('gunner', 'enemy'),
      definition.body!,
      position,
      definition,
    );
    body.updatePose({
      position,
      yaw: 0,
      speed: 0,
      distance: 0,
      lean,
      state: 'idle',
      stateTimeS: 0,
    });
    world.step();
    // Środek obrysu hełmu w pierwszej klatce Pistol_Idle_Loop z GLB.
    const x = -0.0364 * Math.cos(lean) - 1.6415 * Math.sin(lean);
    const y = -0.0364 * Math.sin(lean) + 1.6415 * Math.cos(lean);
    const hit = world.castRay(
      new Ray({ x, y, z: 2 }, { x: 0, y: 0, z: -1 }),
      4,
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      (c) => !!hurtboxes.get(c.handle),
    );
    expect(hit && hurtboxes.get(hit.collider.handle)).toMatchObject({
      zone: 'head',
      headshot: true,
    });
  } finally {
    world.free();
  }
});
