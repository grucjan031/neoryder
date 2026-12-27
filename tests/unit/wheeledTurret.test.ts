import { Box3, Mesh } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus, type GameEvents } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { EnemyManager, type SpawnOptions } from '../../src/enemies/manager';
import { MountPosts } from '../../src/enemies/mountPosts';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0).reverse()) dispose();
});

interface Box {
  at: Vec3;
  half: Vec3;
}

function setup(walls: Box[] = []) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const world = new rapier.World({ x: 0, y: -20, z: 0 });
  for (const { at, half } of [
    { at: { x: 0, y: -0.5, z: 0 }, half: { x: 40, y: 0.5, z: 40 } },
    ...walls,
  ])
    world.createCollider(
      ColliderDesc.cuboid(half.x, half.y, half.z)
        .setTranslation(at.x, at.y, at.z)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  const player = entities.create('player', 'player');
  damage.register(player, new Health(() => 1e6), {});
  let target: Vec3 = { x: 0, y: 1, z: 0 };
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const manager = new EnemyManager(
    { bus, rng: new Rng('kolka'), tuning },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      stepClimbing: true,
      getTarget: () => ({ id: player, position: target }),
    },
  );
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  return {
    bus,
    world,
    manager,
    move: (position: Vec3) => (target = position),
    spawn: (id: string, position: Vec3, options?: SpawnOptions) =>
      manager.spawn(id, position, undefined, options),
    step: (count = 1) => {
      for (let i = 0; i < count; i++) {
        damage.step(SIM_DT);
        manager.step(SIM_DT);
        world.step();
        projectiles.step(SIM_DT);
      }
    },
  };
}
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

describe('wieżyczki jezdne', () => {
  it.each(['turret', 'laserTurret'])(
    '%s podjeżdża na zasięg, celuje dopiero po zatrzymaniu i po serii zmienia stanowisko',
    (id) => {
      const c = setup();
      const turret = c.spawn(id, { x: 0, y: 0, z: -24 });
      const cues: GameEvents['enemy_drive'][] = [];
      c.bus.on('enemy_drive', (e) => cues.push(e));
      const posts: Vec3[] = [];
      let last = '';
      for (let i = 0; i < 60 * 40; i++) {
        c.step();
        const { state, chassis, position } = turret.current;
        if (state === 'aim' && last !== 'aim') {
          expect(Math.abs(chassis!.speed)).toBeLessThan(0.1);
          posts.push({ ...position });
        }
        if (state === 'burst')
          expect(Math.abs(chassis!.speed)).toBeLessThan(0.1);
        last = state;
      }
      expect(flat(posts[0]!, { x: 0, y: 0, z: -24 })).toBeGreaterThan(5);
      expect(posts.length).toBeGreaterThan(2);
      expect(
        posts.slice(1).some((post, i) => flat(post, posts[i]!) > 1.5),
      ).toBe(true);
      expect(cues.some((e) => e.cue === 'roll')).toBe(true);
      expect(cues.some((e) => e.cue === 'brake')).toBe(true);
    },
  );

  it('koła liczą przejechaną drogę, kadłub nurkuje przy hamowaniu, a głowica śledzi cel niezależnie', () => {
    const c = setup();
    const turret = c.spawn('turret', { x: 0, y: 0, z: -24 });
    let travelled = 0,
      dive = 0,
      split = 0;
    let before = { ...turret.current.position };
    for (let i = 0; i < 60 * 12; i++) {
      const speed = turret.current.chassis?.speed ?? 0;
      c.step();
      const now = turret.current;
      travelled += flat(now.position, before);
      before = { ...now.position };
      if (Math.abs(now.chassis!.speed) < Math.abs(speed) - 0.05)
        dive = Math.max(dive, Math.abs(now.chassis!.pitch));
      split = Math.max(
        split,
        Math.abs(Math.sin((now.yaw - now.chassis!.yaw) / 2)),
      );
    }
    const { left, right } = turret.current.chassis!;
    expect(travelled).toBeGreaterThan(5);
    expect(Math.max(Math.abs(left), Math.abs(right))).toBeGreaterThan(3);
    expect(dive).toBeGreaterThan(0.02);
    expect(split).toBeGreaterThan(0.2);
  });

  it('próg wyższy niż koło jest ścianą, niski próg pokonuje', () => {
    const ledge = (height: number) => {
      const c = setup([
        {
          at: { x: 0, y: height / 2, z: -26 },
          half: { x: 39, y: height / 2, z: 14 },
        },
      ]);
      c.move({ x: 0, y: 1 + height, z: -38 });
      const turret = c.spawn('turret', { x: 0, y: 0, z: 8 });
      let highest = 0;
      for (let i = 0; i < 60 * 30; i++) {
        c.step();
        highest = Math.max(highest, turret.current.position.y);
      }
      return highest;
    };
    expect(ledge(0.6)).toBeLessThan(0.1);
    expect(ledge(0.18)).toBeGreaterThan(0.12);
  });

  it('na trasie nawigacji po nieudanym podejściu powoli wspina się na próg dostępny dla pieszych', () => {
    const c = setup([
      { at: { x: 0, y: 0.2, z: -26 }, half: { x: 39, y: 0.2, z: 14 } },
    ]);
    const goal = { x: 0, y: 0.4, z: -34 };
    c.move({ x: 0, y: 200, z: -38 });
    const turret = c.spawn('turret', { x: 0, y: 0, z: -4 });
    turret.routeToPlayer = true;
    let highest = 0;
    for (let i = 0; i < 60 * 20; i++) {
      turret.moveGoal = goal;
      turret.moveGoalFinal = false;
      c.step();
      highest = Math.max(highest, turret.current.position.y);
    }
    expect(highest).toBeGreaterThan(0.35);
  });

  it('wieżyczka na stanowisku nie rusza się, a strzela', () => {
    const c = setup();
    const at = { x: 0, y: 0, z: -10 };
    const turret = c.spawn('turret', at, { mounted: true });
    let shots = 0;
    c.bus.on('projectile_spawned', () => shots++);
    c.step(60 * 10);
    expect(turret.current.position).toEqual(at);
    expect(turret.current.chassis).toBeUndefined();
    expect(shots).toBeGreaterThan(2);
  });
});

it('uśpione stanowisko stoi od wczytania ze zgaszonym okiem i jest przeszkodą do chwili zajęcia', () => {
  const c = setup();
  const posts = new MountPosts(rapier, c.world, false);
  const before = c.world.colliders.len();
  posts.place('a', 'turret', { x: 3, y: 0, z: 3 }, 1);
  posts.place('a', 'turret', { x: 3, y: 0, z: 3 }, 1);
  expect(posts.keys).toEqual(['a']);
  expect(c.world.colliders.len()).toBe(before + 1);
  const eye = posts.root.getObjectByName('eye');
  expect(eye?.visible).toBe(false);
  posts.remove('a');
  expect(posts.root.children).toHaveLength(0);
  expect(c.world.colliders.len()).toBe(before);
});

it('uśpione stanowiska rysuje wspólna siatka na materiał, a zajęte znika z niej od razu', async () => {
  const c = setup();
  const posts = new MountPosts(rapier, c.world, false);
  const drawn = () => {
    const meshes: Mesh[] = [];
    posts.root.traverseVisible((object) => {
      if (object instanceof Mesh) meshes.push(object);
    });
    return meshes;
  };
  const width = () => {
    const box = new Box3();
    posts.root.updateMatrixWorld(true);
    for (const mesh of drawn()) box.expandByObject(mesh, true);
    return box.max.x - box.min.x;
  };
  posts.place('a', 'turret', { x: 3, y: 0, z: 3 }, 1);
  posts.render();
  const single = width();
  const separate = drawn().length;
  posts.place('b', 'turret', { x: 9, y: 0, z: 3 }, 1);
  await Promise.resolve();
  posts.render();
  expect(drawn().length).toBeLessThan(separate / 3);
  expect(width()).toBeCloseTo(single + 6, 3);
  posts.remove('b');
  expect(width()).toBeCloseTo(single, 3);
  posts.render();
  expect(drawn().length).toBeLessThan(separate / 3);
  expect(width()).toBeCloseTo(single, 3);
  posts.clear();
  expect(posts.root.children).toHaveLength(0);
});
