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
// Środek czaszki w pierwszej klatce spoczynku, z GLB. Chimera przechyla się w skręcie razem ze strefami.
// Strzelec ma przechył w klipach, więc `lean` nie rusza ani modelu, ani stref. Promień z góry
// omija jego klatkę piersiową, której kapsuła sięga ponad szyję.
it.each([
  { id: 'chimera', x: 0, y: 1.852, leans: true },
  { id: 'gunner', x: -0.113, y: 1.635, leans: false },
])(
  '$id: promień w środek hełmu trafia głowę w skręcie',
  ({ id, leans, ...skull }) => {
    const world = new World({ x: 0, y: 0, z: 0 });
    try {
      const entities = new EntityRegistry(),
        hurtboxes = new Hurtboxes();
      const definition = enemyDefinitions.get(id)!;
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
        entities.create(id, 'enemy'),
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
      const angle = leans ? lean : 0;
      const x = skull.x * Math.cos(angle) - skull.y * Math.sin(angle);
      const y = skull.x * Math.sin(angle) + skull.y * Math.cos(angle);
      const ray = leans
        ? new Ray({ x, y, z: 2 }, { x: 0, y: 0, z: -1 })
        : new Ray({ x, y: 3, z: 0.03 }, { x: 0, y: -1, z: 0 });
      const hit = world.castRay(
        ray,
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
  },
);
