import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { Hurtboxes } from '../../src/combat/damage';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { SIM_DT } from '../../src/core/loop';
import { EnemyManager } from '../../src/enemies/manager';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { EventBus } from '../../src/core/events';
import type { GameEvents } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { DamageSystem, Health } from '../../src/combat/damage';
import type { DamageInfo } from '../../src/combat/damage';
import { enemySchema } from '../../src/enemies/enemySchema';
import { weakPointMultiplier } from '../../src/enemies/weakPoint';
import carapaceData from '../../src/data/enemies/carapace.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

const carapace = enemySchema.parse(carapaceData);
const weakPoint = carapace.weakPoint!;
// Wróg w (0,0,0) patrzy w +Z (yaw 0): plecak jest po stronie −Z, na wysokości ~0,9 m.
const pose = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };

describe('słaby punkt Pancernika (B-Z12)', () => {
  it('dane: mnożnik z pliku wroga', () => {
    expect(weakPoint.region).toBe('back');
    expect(weakPoint.multiplier).toBe(2.5);
  });

  it('strzał w plecy w pasmie plecaka daje mnożnik, przód i złe wysokości nie', () => {
    const back = {
      point: { x: 0, y: 0.9, z: -0.3 },
      dir: { x: 0, y: 0, z: 1 },
    };
    const front = {
      point: { x: 0, y: 0.9, z: 0.3 },
      dir: { x: 0, y: 0, z: -1 },
    };
    expect(weakPointMultiplier(weakPoint, pose, back)).toBe(2.5);
    expect(weakPointMultiplier(weakPoint, pose, front)).toBeUndefined();
    expect(
      weakPointMultiplier(weakPoint, pose, {
        ...back,
        point: { x: 0, y: 1.7, z: -0.3 },
      }),
    ).toBeUndefined();
    expect(
      weakPointMultiplier(weakPoint, pose, { dir: back.dir }),
    ).toBeUndefined();
    const side = { point: back.point, dir: { x: 1, y: 0, z: 0 } };
    expect(weakPointMultiplier(weakPoint, pose, side)).toBeUndefined();
  });

  it('DamageSystem: plecy ×2,5 z flagą weakPoint, przód zablokowany tarczą', () => {
    const bus = new EventBus();
    const registry = new EntityRegistry(bus);
    const damage = new DamageSystem(bus, registry);
    const events: GameEvents['damage_dealt'][] = [];
    bus.on('damage_dealt', (e) => events.push(e));
    const player = registry.create('player', 'player');
    const enemy = registry.create('carapace', 'enemy');
    damage.register(player, new Health(() => 100));
    damage.register(enemy, new Health(() => 1000), {
      // jak Assaulter.guard: tarcza blokuje trafienia z przodu (dir przeciwny do kierunku wroga)
      guard: (info) => ((info.dir?.z ?? 0) < 0 ? 0 : 1),
    });
    damage.setWeakPoint(enemy, (info) =>
      weakPointMultiplier(weakPoint, pose, info),
    );
    const shot = (z: number, dirZ: number): DamageInfo => ({
      amount: 10,
      source: player,
      tags: ['#gun'],
      point: { x: 0, y: 0.9, z },
      dir: { x: 0, y: 0, z: dirZ },
    });
    expect(damage.deal(enemy, shot(-0.3, 1))).toBeCloseTo(25);
    expect(events.at(-1)?.weakPoint).toBe(true);
    expect(damage.deal(enemy, shot(0.3, -1))).toBe(0);
    // Trafienie poza pasmem plecaka: zwykłe obrażenia, bez flagi.
    expect(
      damage.deal(enemy, {
        ...shot(-0.3, 1),
        point: { x: 0, y: 1.7, z: -0.3 },
      }),
    ).toBeCloseTo(10);
    expect(events.at(-1)?.weakPoint).toBeUndefined();
  });

  it('Pancernik z managera: plecy ×2,5, przód osłonięty tarczą', () => {
    const bus = new EventBus();
    const entities = new EntityRegistry(bus);
    const damage = new DamageSystem(bus, entities);
    const hurtboxes = new Hurtboxes();
    const settings = structuredClone(tuning);
    const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
    world.createCollider(
      ColliderDesc.cuboid(30, 0.5, 30)
        .setTranslation(0, -0.5, 0)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    const player = entities.create('player', 'player');
    damage.register(player, new Health(() => 10000));
    const projectiles = new ProjectileSystem(
      world,
      entities,
      hurtboxes,
      damage,
      bus,
      settings,
    );
    const manager = new EnemyManager(
      { bus, rng: new Rng('weak-point'), tuning: settings },
      {
        world,
        entities,
        damage,
        hurtboxes,
        projectiles,
        getTarget: () => null,
      },
    );
    cleanup.push(() => {
      manager.dispose();
      projectiles.dispose();
      world.free();
    });
    world.step();
    const enemy = manager.spawn('carapace', { x: 0, y: 0, z: 0 });
    world.step();
    for (let i = 0; i < 5; i++) {
      damage.step(SIM_DT);
      manager.step(SIM_DT);
      world.step();
    }
    const yaw = enemy.current.yaw;
    const forward = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    const at = (distance: number) => ({
      x: forward.x * distance,
      y: 0.9,
      z: forward.z * distance,
    });
    const shot = (dir: number, point: number): DamageInfo => ({
      amount: 10,
      source: player,
      tags: ['#gun'],
      point: at(point),
      dir: { x: forward.x * dir, y: 0, z: forward.z * dir },
    });
    const fromBack = damage.deal(enemy.id, shot(1, -0.3));
    const fromFront = damage.deal(enemy.id, shot(-1, 0.3));
    expect(fromBack).toBeGreaterThan(0);
    expect(fromFront).toBeLessThan(fromBack / 2.4);
    expect(fromBack).toBeCloseTo(10 * weakPoint.multiplier, 5);
  });
});
