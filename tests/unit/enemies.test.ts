import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { ProjectileRenderer } from '../../src/render/projectileRenderer';
import { getMaterial } from '../../src/render/materials';
import {
  DamageSystem,
  Health,
  Hurtboxes,
  PIERCE_BLOCK_TAG,
  queryHurtboxes,
} from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { enemySchema } from '../../src/enemies/enemySchema';
import { EnemyManager } from '../../src/enemies/manager';
import {
  availableEnemyIds,
  createEnemy,
  enemyDefinitions,
} from '../../src/enemies/registry';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import gunnerRaw from '../../src/data/enemies/gunner.json';
import raw from '../../src/data/enemies/assaulter.json';
import { Assaulter } from '../../src/enemies/assaulter';
import { Gunner } from '../../src/enemies/gunner';
import { Heist } from '../../src/world/heist';
import { heistDefinition } from '../../src/world/modes';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];

it.each(['assaulter', 'gunner'])(
  '%s maszeruje do celu trybu, zatrzymuje się i wraca do walki',
  (kind) => {
    const { enemy, steps, moveTarget } = setup('conquest-march', 25, kind);
    enemy.moveGoal = { x: 6, y: 0, z: 0 };
    steps(360);
    expect(enemy.current.position.x).toBeGreaterThan(5);
    expect(Math.abs(enemy.current.position.z)).toBeLessThan(1);
    const position = { ...enemy.current.position };
    steps(60);
    expect(
      Math.hypot(
        enemy.current.position.x - position.x,
        enemy.current.position.z - position.z,
      ),
    ).toBeLessThan(0.2);
    moveTarget(2, 6);
    steps(60);
    expect(enemy.current.state).not.toBe('idle');
    expect(Math.abs(enemy.current.yaw)).toBeLessThan(1);
  },
);
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

it.each(['assaulter', 'gunner'])(
  '%s nie zatrzymuje się ani nie hamuje przy węźle pośrednim trasy',
  (kind) => {
    const run = (final: boolean) => {
      const { enemy, steps } = setup('via-waypoint', 25, kind);
      const start = enemy.current.position.x;
      for (let i = 0; i < 60; i++) {
        // Węzeł 0,3 m przed wrogiem: poniżej progu zatrzymania celu końcowego (0,5 m).
        enemy.moveGoal = {
          x: enemy.current.position.x + 0.3,
          y: 0,
          z: enemy.current.position.z,
        };
        enemy.moveGoalFinal = final;
        steps(1);
      }
      return enemy.current.position.x - start;
    };
    expect(run(true)).toBeLessThan(0.5);
    expect(run(false)).toBeGreaterThan(3);
  },
);

it('boss hamuje do zasięgu ataku zamiast wjeżdżać w niego z pełną prędkością', () => {
  const { enemy, steps, moveTarget } = setup('boss-brake', 25, 'securityChief');
  moveTarget(14);
  const attackRange = enemy.definition.attackRange;
  let closest = Infinity;
  for (let i = 0; i < 600 && enemy.current.state !== 'telegraph'; i++) {
    steps(1);
    closest = Math.min(closest, 14 - enemy.current.position.z);
  }
  expect(enemy.current.state).toBe('telegraph');
  // Bez hamowania ruch wygasałby dopiero w zapowiedzi ataku (ponad 0,3 m za zasięgiem).
  for (let i = 0; i < 20; i++) {
    steps(1);
    closest = Math.min(closest, 14 - enemy.current.position.z);
  }
  expect(closest).toBeGreaterThan(attackRange - 0.15);
});

describe('Nosiciel rdzenia — regresja AI', () => {
  const carry = {
    speedMultiplier: heistDefinition.enemyCarrySpeed,
    defendRangeM: heistDefinition.enemyDefendRangeM,
  };
  it.each(['assaulter', 'gunner'])(
    '%s wraca do bazy ze spowolnieniem i oddaje rdzeń',
    (kind) => {
      const { enemy, steps } = setup('heist-return', 8, kind);
      if (!(enemy instanceof Assaulter || enemy instanceof Gunner))
        throw new Error('Nieobsługiwany nosiciel');
      const base = { x: 6, y: 0, z: 0 };
      const player = { x: 0, y: 0, z: 8 };
      const heist = new Heist({ ...heistDefinition, base });
      heist.grab();
      heist.drop(enemy.current.position);
      const sync = () => {
        heist.step(SIM_DT, player, [
          { id: enemy.id, position: enemy.current.position },
        ]);
        enemy.moveGoal = heist.moveGoal(enemy.id, player);
        enemy.setCarry(heist.carrierId === enemy.id ? carry : null);
      };
      sync();
      expect(heist.state).toBe('enemy');
      for (let i = 0; i < 10; i++) enemy.setCarry({ ...carry });
      expect(
        enemy.stats
          .modifiers('moveSpeed')
          .filter((m) => m.source === 'heistCarry'),
      ).toHaveLength(1);
      steps(30);
      const cruise = enemy.definition.moveSpeed * carry.speedMultiplier;
      const acceleration =
        tuning.enemies.accelerationMps2 *
        enemy.definition.body!.locomotionScale!;
      const expected = Array.from(
        { length: 30 },
        (_, step) =>
          Math.min(cruise, acceleration * (step + 1) * SIM_DT) * SIM_DT,
      ).reduce((sum, distance) => sum + distance, 0);
      // Rozpęd zaczyna się po obrocie, więc szybszy wróg traci na starcie do 10 cm.
      expect(Math.abs(enemy.current.position.x - expected)).toBeLessThan(0.1);
      expect(Math.abs(enemy.current.position.z)).toBeLessThan(0.1);
      for (let i = 0; i < 240 && heist.state === 'enemy'; i++) {
        steps();
        sync();
      }
      expect(heist.state).toBe('base');
      expect(heist.position).toEqual(base);
      expect(enemy.stats.get('moveSpeed')).toBe(enemy.definition.moveSpeed);
      expect(
        enemy.stats.modifiers().some((m) => m.source === 'heistCarry'),
      ).toBe(false);
    },
  );
  it.each(['assaulter', 'gunner'])(
    '%s przerywa atak na rzecz powrotu, ale broni się przy bliskim graczu',
    (kind) => {
      const { enemy, steps, moveTarget } = setup('heist-priority', 8, kind);
      enemy.moveGoal = { x: 6, y: 0, z: 0 };
      enemy.setCarry!(carry);
      const attack = kind === 'assaulter' ? 'telegraph' : 'aim';
      enemy.current.state = attack;
      steps();
      expect(enemy.current.state).toBe(
        kind === 'assaulter' ? 'chase' : 'reposition',
      );
      moveTarget(enemy.current.position.z + 1.5, enemy.current.position.x);
      enemy.current.state = attack;
      enemy.current.stateTimeS = 0;
      steps();
      expect(enemy.current.state).toBe(attack);
    },
  );
  it.each(['assaulter', 'gunner'])(
    '%s bez rdzenia zachowuje identyczny ruch i stan po usunięciu modyfikatora',
    (kind) => {
      const normal = setup('heist-regression', 8, kind);
      const restored = setup('heist-regression', 8, kind);
      for (const ctx of [normal, restored])
        ctx.enemy.moveGoal = { x: 6, y: 0, z: 0 };
      restored.enemy.setCarry!(carry);
      restored.enemy.setCarry!(null);
      for (let i = 0; i < 120; i++) {
        normal.steps();
        restored.steps();
        expect(restored.enemy.current).toEqual(normal.enemy.current);
      }
    },
  );
});

function setup(seed = 'enemies', targetZ = 1.5, kind = 'assaulter') {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const ctx = { bus, rng: new Rng(seed), tuning: settings };
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(30, 0.5, 30)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const player = entities.create('player', 'player');
  const playerBody = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.9, targetZ),
  );
  const playerCollider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    playerBody,
  );
  hurtboxes.add(player, playerCollider);
  entities.bindCollider(player, playerCollider.handle);
  const health = new Health(() => 10000);
  damage.register(player, health);
  let target: {
    id: number;
    position: { x: number; y: number; z: number };
  } | null = { id: player, position: { x: 0, y: 0.9, z: targetZ } };
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const deps = {
    world,
    entities,
    damage,
    hurtboxes,
    projectiles,
    getTarget: () => target,
  };
  const manager = new EnemyManager(ctx, deps);
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const steps = (n = 1, dt = SIM_DT): void => {
    for (let i = 0; i < n; i++) {
      damage.step(dt);
      manager.step(dt);
      if (dt > 0) {
        world.timestep = dt;
        world.step();
        projectiles.step(dt);
      }
    }
  };
  const moveTarget = (z: number, x = 0): void => {
    target = { id: player, position: { x, y: 0.9, z } };
    playerBody.setTranslation(target.position, true);
    playerBody.setNextKinematicTranslation(target.position);
    world.step();
  };
  const enemy = manager.spawn(kind, { x: 0, y: 0, z: 0 });
  world.step();
  return {
    bus,
    projectiles,
    entities,
    damage,
    hurtboxes,
    settings,
    world,
    ctx,
    deps,
    player,
    playerCollider,
    health,
    manager,
    enemy,
    steps,
    moveTarget,
    removeTarget: () => {
      target = null;
    },
  };
}

describe('Chimera', () => {
  it('zmienia tempo, zapowiada różne ciosy i przestaje walczyć podczas dezorientacji', () => {
    const { enemy, steps, moveTarget, health } = setup(
      'lab-claws',
      28,
      'chimera',
    );
    let fastest = 0;
    for (let i = 0; i < 300; i++) {
      steps();
      fastest = Math.max(fastest, enemy.current.speed);
    }
    expect(fastest).toBeGreaterThan(enemy.definition.moveSpeed * 2);
    const claws = new Set<string>();
    let lostTicks = 0;
    for (let i = 0; i < 2400; i++) {
      if (i % 60 === 0)
        moveTarget(enemy.current.position.z + 1.1, enemy.current.position.x);
      const hp = health.current;
      steps();
      const s = enemy.current;
      if (s.state === 'telegraph') claws.add(s.claw!);
      if (s.chimeraMode === 'lost' && s.state === 'idle') {
        lostTicks++;
        expect(health.current).toBe(hp);
      }
    }
    expect(lostTicks).toBeGreaterThan(30);
    expect(claws.size).toBe(3);
    expect(health.current).toBeLessThan(10000);
  });

  it('łapy trafiają wybranego żołnierza Kurogane i omijają chimerę w tym samym hurtboksie', () => {
    const { manager, enemy, removeTarget, world, bus } = setup(
      'lab-prey',
      20,
      'chimera',
    );
    removeTarget();
    const pos = { x: 0, y: 0, z: 1.25 };
    const guard = manager.spawn('assaulter', pos);
    const kin = manager.spawn('chimera', pos);
    const hits: number[] = [];
    bus.on('damage_dealt', (e) => {
      if (e.source === enemy.id) hits.push(e.target);
    });
    world.step();
    for (let i = 0; i < 36000 && !hits.length; i++) {
      enemy.step(SIM_DT);
      world.step();
    }
    expect(hits).toContain(guard.id);
    expect(hits).not.toContain(kin.id);
  });
});

describe('Szturmowiec — prawdziwy Rapier', () => {
  it('validates data and exposes a factory per archetype', () => {
    expect(enemySchema.parse(raw)).toMatchObject({
      maxHealth: 60,
      moveSpeed: 4.8,
      damage: 15,
    });
    for (const patch of [
      { maxHealth: 0 },
      { moveSpeed: -1 },
      { knockbackResist: 1.1 },
      { telegraphS: 0 },
      { damage: Infinity },
      { id: '' },
    ])
      expect(enemySchema.safeParse({ ...raw, ...patch }).success).toBe(false);
    expect(availableEnemyIds()).toContain('assaulter');
    expect(enemyDefinitions.get('assaulter')?.kind).toBe('assaulter');
    const f = setup();
    expect(() =>
      createEnemy(f.ctx, f.deps, 'missing', { x: 0, y: 0, z: 0 }),
    ).toThrow();
  });

  it('registers torso/head hurtboxes and health, chases and winds up from lunge range', () => {
    const f = setup('chase', 8);
    const boxes = queryHurtboxes(
      f.world,
      f.hurtboxes,
      new rapier.Ball(0.1),
      { x: 0, y: 1.65, z: 0 },
      { x: 0, y: 0, z: 0, w: 1 },
      interactionGroups(CollisionGroup.Player, CollisionGroup.Enemy),
    );
    expect(boxes).toEqual([
      expect.objectContaining({ entity: f.enemy.id, multiplier: 1.5 }),
    ]);
    expect(f.damage.health(f.enemy.id)?.current).toBe(60);
    expect(f.entities.kind(f.enemy.id)).toBe('assaulter');
    f.steps(30);
    expect(f.enemy.current.position.z).toBeGreaterThan(1);
    for (let i = 0; i < 180 && f.enemy.current.state !== 'telegraph'; i++)
      f.steps();
    expect(f.enemy.current.state).toBe('telegraph');
    const position = { ...f.enemy.current.position };
    expect(8 - position.z).toBeGreaterThan(raw.attackRange);
    expect(8 - position.z).toBeLessThanOrEqual(raw.lunge.rangeM + 0.001);
    // Podchodzi w trakcie zapowiedzi, ale nie wchodzi w gracza.
    f.steps(10);
    expect(f.enemy.current.position.z).toBeGreaterThan(position.z);
    expect(8 - f.enemy.current.position.z).toBeGreaterThan(
      raw.attackRange * f.settings.enemies.lunge.stopFrac - 0.01,
    );
    expect(f.enemy.current.position.y).toBeGreaterThanOrEqual(0);
  });

  it('telegraphs for telegraphS before damage, hits only once per swing and can hit on the next swing', () => {
    const f = setup();
    const telegraph = vi.fn();
    const dealt = vi.fn();
    f.bus.on('enemy_telegraph', telegraph);
    f.bus.on('damage_dealt', dealt);
    f.steps();
    expect(telegraph).toHaveBeenCalledExactlyOnceWith({
      id: f.enemy.id,
      kind: 'swing',
      durationS: raw.telegraphS,
    });
    f.steps(Math.round(raw.telegraphS / SIM_DT) - 1);
    expect(dealt).not.toHaveBeenCalled();
    expect(f.enemy.current.state).toBe('telegraph');
    f.steps();
    expect(f.enemy.current.state).toBe('swing');
    expect(dealt).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        source: f.enemy.id,
        target: f.player,
        amount: 15,
        tags: ['#melee'],
      }),
    );
    f.steps(Math.ceil(raw.swingActiveS / SIM_DT));
    expect(dealt).toHaveBeenCalledOnce();
    f.steps(120);
    expect(dealt.mock.calls.length).toBeGreaterThan(1);
  });

  it('swings into empty space when the player leaves during telegraph', () => {
    const f = setup();
    const dealt = vi.fn();
    f.bus.on('damage_dealt', dealt);
    f.steps();
    // Doskok gracza zabiera go dalej niż podejście i wypad razem.
    f.moveTarget(raw.lunge.rangeM + 4);
    f.steps(
      Math.round(raw.telegraphS / SIM_DT) +
        Math.ceil(raw.swingActiveS / SIM_DT),
    );
    expect(dealt).not.toHaveBeenCalled();
  });

  it('freezes AI and physics decisions at dt=0', () => {
    const f = setup('freeze', 8);
    f.steps(5);
    const before = structuredClone(f.enemy.current);
    f.steps(100, 0);
    expect(f.enemy.current).toEqual(before);
    expect(f.enemy.previous).toEqual(before);
  });

  it('knocks down, interrupts telegraph on heavy and does not attack while stunned', () => {
    const f = setup();
    const stunned = vi.fn();
    const dealt = vi.fn();
    const durationS = f.settings.enemies.knockdownStunS;
    f.bus.on('enemy_stunned', stunned);
    f.bus.on('damage_dealt', dealt);
    f.steps();
    f.damage.deal(f.enemy.id, {
      source: f.player,
      amount: 1,
      tags: [PIERCE_BLOCK_TAG],
      dir: { x: 0, y: 0, z: -1 },
      knockback: 8,
    });
    expect(stunned).toHaveBeenCalledExactlyOnceWith({
      id: f.enemy.id,
      durationS,
    });
    expect(f.enemy.current.state).toBe('stunned');
    expect(f.enemy.current.knockdown).toEqual({ x: 0, z: -1 });
    f.steps(Math.ceil(durationS / SIM_DT) - 1);
    expect(f.enemy.current.state).toBe('stunned');
    expect(f.enemy.current.position.z).toBeLessThan(-0.5);
    expect(
      dealt.mock.calls.filter(([event]) => event.source === f.enemy.id),
    ).toHaveLength(0);
    f.steps();
    expect(f.enemy.current.state).toBe('chase');
    expect(f.enemy.current.knockdown).toBeUndefined();
  });

  it('survives a real swing that gets parried mid-strike (hitbox cleared by stun)', () => {
    const f = setup();
    let parried = 0;
    f.damage.addGuard(f.player, (info) => {
      if (info.source !== f.enemy.id) return 1;
      parried++;
      f.bus.emit('melee_parried', {
        defender: f.player,
        attacker: f.enemy.id,
        point: { x: 0, y: 1, z: 1 },
      });
      return 0;
    });
    for (let i = 0; i < 600 && parried === 0; i++) f.steps();
    expect(parried).toBe(1);
    expect(f.enemy.current.state).toBe('stunned');
    expect(f.health.current).toBe(10000);
    expect(() => f.steps(10)).not.toThrow();
  });

  it('stuns and pushes back an assaulter whose melee hit was parried', () => {
    const f = setup();
    const stunned = vi.fn();
    f.bus.on('enemy_stunned', stunned);
    f.steps();
    f.bus.emit('melee_parried', {
      defender: f.player,
      attacker: f.enemy.id,
      point: { x: 0, y: 1, z: 1 },
    });
    expect(stunned).toHaveBeenCalledExactlyOnceWith({
      id: f.enemy.id,
      durationS: f.settings.melee.meleeParryStunS,
    });
    expect(f.enemy.current.state).toBe('stunned');
    f.steps(Math.round(f.settings.melee.meleeParryStunS / SIM_DT) + 1);
    expect(f.enemy.current.state).not.toBe('stunned');
  });

  it('uses knockback threshold without heavy, resolves null dir from known attacker and ignores unknown direction', () => {
    const f = setup();
    f.damage.deal(f.enemy.id, {
      source: f.player,
      amount: 1,
      tags: [],
      knockback: f.settings.enemies.stunKnockback,
    });
    expect(f.enemy.current.state).toBe('stunned');
    f.steps(3);
    expect(f.enemy.current.position.z).toBeLessThan(0);
    const other = f.manager.spawn('assaulter', { x: 4, y: 0, z: 0 });
    f.world.step();
    f.damage.deal(other.id, {
      source: null,
      amount: 1,
      tags: [],
      knockback: 8,
    });
    f.steps(5);
    expect(other.current.position.x).toBeCloseTo(4, 5);
    expect(other.current.position.z).toBeCloseTo(0, 5);
  });

  it('kills once and removes body, hurtboxes, damage registration and entity after corpseS', () => {
    const f = setup();
    const killed = vi.fn();
    f.bus.on('enemy_killed', killed);
    const bodies = f.world.bodies.len();
    f.damage.deal(f.enemy.id, {
      source: f.player,
      amount: 1000,
      tags: ['#debug'],
    });
    f.damage.deal(f.enemy.id, {
      source: f.player,
      amount: 1000,
      tags: ['#debug'],
    });
    expect(killed).toHaveBeenCalledOnce();
    expect(f.enemy.current.state).toBe('dead');
    // Ciało zostaje do końca klipu upadku i jeszcze jeden krok, nie krócej niż `corpseS`.
    const bodyS = Math.max(
      f.settings.enemies.corpseS,
      f.enemy.current.death!.durationS + SIM_DT,
    );
    f.steps(Math.ceil(bodyS / SIM_DT - 1e-6) - 1);
    expect(f.entities.alive(f.enemy.id)).toBe(true);
    f.steps();
    expect(f.enemy.removed).toBe(true);
    expect(f.entities.alive(f.enemy.id)).toBe(false);
    expect(f.damage.health(f.enemy.id)).toBeUndefined();
    expect(f.world.bodies.len()).toBe(bodies - 1);
    const remaining: number[] = [];
    f.manager.forEach((enemy) => remaining.push(enemy.id));
    expect(remaining).toEqual([]);
  });

  it('separates neighbors and despawns idempotently', () => {
    const f = setup();
    f.removeTarget();
    const other = f.manager.spawn('assaulter', { x: 0.65, y: 0, z: 0 });
    f.world.step();
    f.steps(120);
    expect(
      Math.hypot(
        other.current.position.x - f.enemy.current.position.x,
        other.current.position.z - f.enemy.current.position.z,
      ),
    ).toBeGreaterThan(0.9);
    f.manager.despawnAll();
    f.manager.dispose();
    expect(f.entities.alive(other.id)).toBe(false);
    expect(f.entities.alive(f.enemy.id)).toBe(false);
  });

  it('separates coincident spawns even while telegraphing', () => {
    const f = setup();
    const other = f.manager.spawn('assaulter', { x: 0, y: 0, z: 0 });
    f.world.step();
    f.steps(120);
    expect(
      Math.hypot(
        other.current.position.x - f.enemy.current.position.x,
        other.current.position.z - f.enemy.current.position.z,
      ),
    ).toBeGreaterThan(0.6);
  });

  it('uses seeded wall avoidance and produces identical snapshots for identical seeds', () => {
    const run = (seed: string) => {
      const f = setup(seed, 12);
      f.world.createCollider(
        ColliderDesc.cuboid(0.6, 2, 0.3)
          .setTranslation(0, 2, 3)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
      f.world.step();
      const positions = [];
      for (let i = 0; i < 240; i++) {
        f.steps();
        positions.push(structuredClone(f.enemy.current));
      }
      expect(positions.some((s) => Math.abs(s.position.x) > 0.5)).toBe(true);
      expect(f.enemy.current.position.z).toBeGreaterThan(3.5);
      return positions;
    };
    expect(run('same-seed')).toEqual(run('same-seed'));
  });
});

describe('Strzelec — prawdziwy Rapier i ProjectileSystem', () => {
  it('validates ranged fields without changing assaulter data', () => {
    expect(enemySchema.parse(raw)).toEqual(raw);
    expect(enemySchema.parse(gunnerRaw)).toMatchObject({
      maxHealth: 45,
      moveSpeed: 3.4,
      projectileSpeed: 11,
      projectileDamage: 12,
      burstCount: 3,
    });
    expect(availableEnemyIds()).toContain('gunner');
    for (const patch of [
      { projectileSpeed: 0 },
      { burstCount: 1.5 },
      { aimTelegraphS: 0 },
      { projectileLifetimeS: -1 },
      { spreadDeg: -1 },
      { preferredRange: undefined },
      { losRequired: undefined },
      { rangeTolerance: 10 },
      { body: undefined },
    ])
      expect(enemySchema.safeParse({ ...gunnerRaw, ...patch }).success).toBe(
        false,
      );
  });

  it('backs away from 2 m into the 7–11 m band with seeded strafe before aiming', () => {
    const range = 2;
    const f = setup('range', range, 'gunner');
    f.steps(20);
    expect(-f.enemy.current.position.z).toBeGreaterThan(0.5);
    expect(Math.abs(f.enemy.current.position.x)).toBeGreaterThan(0);
    for (let i = 0; i < 300 && f.enemy.current.state !== 'aim'; i++) f.steps();
    const p = f.enemy.current.position;
    const distance = Math.hypot(p.x, p.z - range);
    expect(f.enemy.current.state).toBe('aim');
    expect(distance).toBeGreaterThanOrEqual(7 - 1e-5);
    expect(distance).toBeLessThanOrEqual(11 + 1e-5);
  });

  it('shoots from 18 m without closing in (maxRange 22 m)', () => {
    const f = setup('far', 18, 'gunner');
    for (let i = 0; i < 60 && f.enemy.current.state !== 'aim'; i++) f.steps();
    expect(f.enemy.current.state).toBe('aim');
    const p = f.enemy.current.position;
    expect(Math.hypot(p.x, p.z - 18)).toBeGreaterThan(17);
  });

  it('closes in from 30 m only to its maximum range of 22 m, then aims', () => {
    const f = setup('farther', 30, 'gunner');
    for (let i = 0; i < 600 && f.enemy.current.state !== 'aim'; i++) f.steps();
    expect(f.enemy.current.state).toBe('aim');
    const p = f.enemy.current.position;
    const distance = Math.hypot(p.x, p.z - 30);
    expect(distance).toBeLessThanOrEqual(22 + 1e-5);
    expect(distance).toBeGreaterThan(19);
  });

  it('waits a full aim telegraph, fires exactly three shots at the current target and cools down', () => {
    const f = setup('burst', 9, 'gunner');
    const telegraph = vi.fn();
    const spawn = vi.spyOn(f.projectiles, 'spawn');
    f.bus.on('enemy_telegraph', telegraph);
    f.steps();
    expect(telegraph).toHaveBeenCalledExactlyOnceWith({
      id: f.enemy.id,
      kind: 'aim',
      durationS: 0.5,
    });
    const pos = { ...f.enemy.current.position };
    f.steps(29);
    expect(f.enemy.current.state).toBe('aim');
    expect(spawn).not.toHaveBeenCalled();
    expect(f.enemy.current.position.x).toBeCloseTo(pos.x);
    expect(f.enemy.current.position.z).toBeCloseTo(pos.z);
    f.steps();
    expect(spawn).toHaveBeenCalledTimes(1);
    const before = structuredClone(f.enemy.current);
    f.steps(50, 0);
    expect(f.enemy.current).toEqual(before);
    expect(spawn).toHaveBeenCalledTimes(1);
    f.moveTarget(10.5, 2);
    f.steps(26);
    expect(spawn).toHaveBeenCalledTimes(2);
    f.steps();
    expect(spawn).toHaveBeenCalledTimes(3);
    for (const [spec] of spawn.mock.calls)
      expect(spec).toMatchObject({
        owner: f.enemy.id,
        team: 'enemy',
        speed: 11,
        damage: 12,
        lifetimeS: 4,
        tags: ['#gun'],
      });
    expect(spawn.mock.calls[1]?.[0].dir).not.toEqual(
      spawn.mock.calls[0]?.[0].dir,
    );
    const second = spawn.mock.calls[1]![0];
    const expectedYaw = Math.atan2(2 - second.origin.x, 10.5 - second.origin.z);
    const expectedPitch = Math.atan2(
      0.9 - second.origin.y,
      Math.hypot(2 - second.origin.x, 10.5 - second.origin.z),
    );
    expect(
      Math.abs(Math.atan2(second.dir.x, second.dir.z) - expectedYaw),
    ).toBeLessThanOrEqual((gunnerRaw.spreadDeg * Math.PI) / 180);
    expect(
      Math.abs(Math.asin(second.dir.y) - expectedPitch),
    ).toBeLessThanOrEqual((gunnerRaw.spreadDeg * Math.PI) / 180);
    expect(f.enemy.current.state).toBe('cooldown');
    f.steps(95);
    expect(f.enemy.current.state).toBe('cooldown');
    expect(spawn).toHaveBeenCalledTimes(3);
    f.steps();
    expect(f.enemy.current.state).toBe('reposition');
  });

  it('does not shoot through World and interrupts aim when LOS is lost', () => {
    const f = setup('wall', 9, 'gunner');
    const spawn = vi.spyOn(f.projectiles, 'spawn');
    f.steps();
    expect(f.enemy.current.state).toBe('aim');
    f.world.createCollider(
      ColliderDesc.cuboid(20, 3, 0.25)
        .setTranslation(0, 3, 4)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    f.world.step();
    f.steps(240);
    expect(f.enemy.current.state).toBe('reposition');
    expect(spawn).not.toHaveBeenCalled();
  });

  it('moves a slow projectile at 11 m/s and deals exactly projectileDamage to the player', () => {
    const f = setup('damage', 9, 'gunner');
    const dealt = vi.fn();
    f.bus.on('damage_dealt', dealt);
    f.steps(31);
    let first: { x: number; y: number; z: number } | undefined;
    f.projectiles.forEachActive((_id, pos) => {
      first = { ...pos };
    });
    expect(first).toBeDefined();
    f.steps();
    f.projectiles.forEachActive((_id, pos) => {
      expect(
        Math.hypot(pos.x - first!.x, pos.y - first!.y, pos.z - first!.z),
      ).toBeCloseTo(11 * SIM_DT);
    });
    for (let i = 0; i < 90 && dealt.mock.calls.length === 0; i++) f.steps();
    expect(dealt.mock.calls[0]?.[0]).toMatchObject({
      source: f.enemy.id,
      target: f.player,
      amount: gunnerRaw.projectileDamage,
      tags: ['#gun'],
    });
    expect(f.health.current).toBe(10000 - gunnerRaw.projectileDamage);
  });

  it('reflects an enemy shot back into its owner using the shared ProjectileSystem', () => {
    const f = setup('reflect', 9, 'gunner');
    f.steps(40);
    let reflected = false;
    f.projectiles.forEachActive((id, pos) => {
      if (reflected) return;
      reflected = true;
      f.projectiles.reflect(id, f.player, 'player', {
        x: f.enemy.current.position.x - pos.x,
        y: f.enemy.current.position.y + 1.05 - pos.y,
        z: f.enemy.current.position.z - pos.z,
      });
    });
    expect(reflected).toBe(true);
    f.steps(30);
    expect(f.damage.health(f.enemy.id)?.current).toBe(45 - 12);
  });

  it('cancels a burst on stun, does not shoot while stunned and cleans up after death', () => {
    const f = setup('stun', 9, 'gunner');
    const spawn = vi.spyOn(f.projectiles, 'spawn');
    f.steps(31);
    expect(spawn).toHaveBeenCalledTimes(1);
    f.damage.deal(f.enemy.id, {
      source: f.player,
      amount: 1,
      tags: [PIERCE_BLOCK_TAG],
    });
    f.steps(35);
    expect(f.enemy.current.state).toBe('stunned');
    expect(spawn).toHaveBeenCalledTimes(1);
    f.damage.deal(f.enemy.id, {
      source: f.player,
      amount: 1000,
      tags: ['#debug'],
    });
    f.steps(Math.ceil(f.enemy.current.death!.durationS / SIM_DT) + 1);
    expect(f.enemy.removed).toBe(true);
    expect(f.entities.alive(f.enemy.id)).toBe(false);
    expect(f.damage.health(f.enemy.id)).toBeUndefined();
    expect(spawn).toHaveBeenCalledTimes(1);
  });

  it('reproduces positions, bursts and spread with the same seed', () => {
    const run = (seed: string) => {
      const f = setup(seed, 15, 'gunner');
      const trace: unknown[] = [];
      const spawn = vi.spyOn(f.projectiles, 'spawn');
      for (let i = 0; i < 360; i++) {
        f.steps();
        trace.push(structuredClone(f.enemy.current));
      }
      expect(spawn.mock.calls.length).toBeGreaterThan(3);
      return { trace, shots: spawn.mock.calls.map(([spec]) => spec) };
    };
    const a = run('same');
    expect(a).toEqual(run('same'));
    expect(a).not.toEqual(run('other'));
  });

  it('renders interpolated enemy shots with glow, flight orientation and larger instances, then changes team on reflect', () => {
    const f = setup('render', 9, 'gunner');
    const renderer = new ProjectileRenderer(f.projectiles, 4, false);
    cleanup.unshift(() => renderer.dispose());
    const id = f.projectiles.spawn({
      owner: f.enemy.id,
      team: 'enemy',
      origin: { x: 5, y: 2, z: 0 },
      dir: { x: 1, y: 0, z: 0 },
      speed: 11,
      damage: 12,
      tags: ['#gun'],
    });
    renderer.capturePrevious();
    f.projectiles.step(SIM_DT);
    renderer.render(0.5);
    const meshes = renderer.root.children.filter(
      (node): node is InstancedMesh => node instanceof InstancedMesh,
    );
    const enemy = meshes.find(
      (mesh) => mesh.material === getMaterial('enemyGlow'),
    )!;
    const player = meshes.find(
      (mesh) => mesh.material === getMaterial('player'),
    )!;
    expect(enemy.count).toBe(1);
    expect(player.count).toBe(0);
    const matrix = new Matrix4(),
      position = new Vector3(),
      rotation = new Quaternion(),
      scale = new Vector3();
    enemy.getMatrixAt(0, matrix);
    matrix.decompose(position, rotation, scale);
    expect(position.x).toBeCloseTo(5 + (11 * SIM_DT) / 2);
    expect(scale.x).toBeCloseTo(1.6);
    expect(new Vector3(0, 0, 1).applyQuaternion(rotation).x).toBeCloseTo(1);
    f.projectiles.reflect(id, f.player, 'player', { x: -1, y: 0, z: 0 });
    renderer.render(1);
    expect(enemy.count).toBe(0);
    expect(player.count).toBe(1);
    player.getMatrixAt(0, matrix);
    matrix.decompose(position, rotation, scale);
    expect(scale.x).toBeCloseTo(1);
  });
});

it('Strzelec w manewrze osłony maszeruje do celu trybu, gdy włącza się marsz', () => {
  const { enemy, steps } = setup('cover-march', 25, 'gunner');
  const internals = enemy as unknown as {
    coverPhase: 'travel' | 'hold' | 'exit' | null;
    tacticalGoal?: { x: number; y: number; z: number };
  };
  internals.coverPhase = 'travel';
  internals.tacticalGoal = { x: -6, y: 0, z: 0 };
  enemy.moveGoal = { x: 6, y: 0, z: 0 };
  steps(360);
  expect(enemy.current.position.x).toBeGreaterThan(5);
});

it('Szturmowiec kończy flankowanie po dojściu do bieżącego punktu flanki, gdy gracz się przesunie', () => {
  const { enemy, steps, moveTarget, settings } = setup('flank-moved', 8);
  const internals = enemy as unknown as {
    tacticalGoal?: { x: number; y: number; z: number };
    flanking: boolean;
    tacticS: number;
  };
  steps(5);
  internals.tacticalGoal = { x: 0, y: 0, z: 4 };
  internals.flanking = true;
  internals.tacticS = settings.enemies.flankTimeoutS;
  moveTarget(8, 6);
  steps(Math.floor(2.5 / SIM_DT));
  expect(internals.tacticalGoal).toBeUndefined();
});
