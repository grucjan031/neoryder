import { Scene } from 'three';
import { MeleeTest } from '../../src/scenes/meleeTest';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { expect, it, vi } from 'vitest';
import { initPhysics } from '../../src/physics';
import { DamageSystem, Hurtboxes, Health } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { EnemyManager } from '../../src/enemies/manager';
import { createEnemyView } from '../../src/enemies/views';
import { presentations } from '../../src/combat/melee/executionStyle';
import { DebrisSystem } from '../../src/vfx/debris';
import { EnemyShatter } from '../../src/vfx/enemyShatter';
it('20 egzekucji i reset, brak kolizji i ataków, ciało do rozpadu', async () => {
  const r = await initPhysics(),
    world = new r.World({ x: 0, y: 0, z: 0 }),
    bus = new EventBus(),
    entities = new EntityRegistry(bus),
    damage = new DamageSystem(bus, entities),
    owner = entities.create('player', 'player');
  const point = { x: 0, y: 1, z: 0 },
    dir = { x: 0, y: 0, z: -1 };
  const debris = new DebrisSystem({ tuning: tuning.vfx, maxDebris: 100 }),
    burst = vi.spyOn(debris, 'burst');
  const shatter = new EnemyShatter(bus, debris, {
    tuning,
    positionOf: () => ({ x: 0, y: 0, z: 0 }),
  });
  damage.register(owner, new Health(() => 100));
  const hurtboxes = new Hurtboxes(),
    projectiles = new ProjectileSystem(
      world,
      entities,
      hurtboxes,
      damage,
      bus,
      tuning,
    );
  let hits = 0;
  bus.on('damage_dealt', (e) => {
    if (e.target === owner) hits++;
  });
  for (let round = 0; round < 2; round++) {
    const manager = new EnemyManager(
      { bus, tuning, rng: new Rng('death') },
      {
        world,
        entities,
        damage,
        hurtboxes,
        projectiles,
        getTarget: () => ({ id: owner, position: point }),
      },
    );
    for (let i = 0; i < 10; i++) {
      const enemy = manager.spawn(['assaulter', 'gunner', 'drone'][i % 3]!, {
        x: 0,
        y: 0,
        z: 0,
      });
      const view = createEnemyView(enemy, false, bus);
      const cue = {
        style: 'pierce' as const,
        timeS: 0,
        contactS: 0.07,
        endS: 0.21,
        point,
        dir,
      };
      presentations(bus).set(enemy.id, cue);
      world.step();
      const colliders = world.colliders
        .getAll()
        .filter((c) => entities.byCollider(c.handle) === enemy.id);
      expect(colliders.length).toBeGreaterThan(0);
      burst.mockClear();
      damage.deal(enemy.id, {
        amount: 10000,
        source: owner,
        tags: ['#melee', '#execute'],
        point,
        dir,
      });
      expect(enemy.current.state).toBe('dead');
      expect(colliders.every((c) => !c.isValid())).toBe(true);
      for (let j = 1; j <= 21; j++) {
        cue.timeS = j / 100;
        manager.step(0.01);
        world.step();
        projectiles.step(0.01);
        shatter.step(0.01);
        view.render(1);
        expect(view.root.visible).toBe(j < 21);
        expect(burst.mock.calls.length > 0).toBe(j === 21);
      }
      presentations(bus).delete(enemy.id);
      view.dispose();
    }
    manager.dispose();
    expect(world.bodies.len()).toBe(0);
    expect(world.colliders.len()).toBe(0);
  }
  expect(hits).toBe(0);
  projectiles.dispose();
  shatter.dispose();
  world.free();
});

it('podgląd powtarza tę samą klatkę i zamraża czas między krokami', async () => {
  const scene = new MeleeTest(false),
    commands = new CommandRegistry();
  const input = {
    held: new Set<never>(),
    pressed: new Set<never>(),
    released: new Set<never>(),
    lookDelta: { x: 0, y: 0 },
  };
  await scene.init(
    {
      commands,
      bus: new EventBus(),
      debug: false,
      rng: new Rng('execution'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
    },
    new Scene(),
  );
  try {
    expect(commands.execute('execute style whirl')).toBe('whirl');
    expect(scene.query('bladeId')).toBe('staffBlade');
    commands.execute('execute step 6');
    const frame = scene.query('execution');
    expect(frame).toMatchObject({
      style: 'whirl',
      phase: 'active',
      timeS: expect.closeTo(0.1, 6),
    });
    scene.step(SIM_DT, input);
    expect(scene.query('execution')).toEqual(frame);
    commands.execute('execute replay');
    expect(scene.query('execution')).toMatchObject({ timeS: 0 });
    commands.execute('execute step 6');
    expect(scene.query('execution')).toEqual(frame);
    commands.execute('execute style scissors');
    expect(scene.query('bladeId')).toBe('twinBlades');
    for (let i = 0; i < 96; i++) scene.step(SIM_DT, input);
    expect(scene.query('execution')).toMatchObject({
      style: 'scissors',
      timeS: 0,
    });
  } finally {
    scene.dispose();
  }
});
