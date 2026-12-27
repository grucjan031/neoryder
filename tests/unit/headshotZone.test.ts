import { afterEach, beforeAll, expect, it } from 'vitest';
import { World } from '@dimforge/rapier3d-compat';
import {
  DamageSystem,
  Health,
  Hurtboxes,
  type Hurtbox,
} from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { Vec3 } from '../../src/core/math';
import { tuning } from '../../src/core/tuning';
import { EnemyBody } from '../../src/enemies/enemyBody';
import { enemyDefinitions } from '../../src/enemies/registry';
import { initPhysics } from '../../src/physics';

beforeAll(async () => {
  await initPhysics();
});
const headThroughChest = tuning.damage.headThroughChest;
afterEach(() => {
  tuning.damage.headThroughChest = headThroughChest;
});

const eyeM = 1.65;
const directions = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** Strzela prawdziwym pociskiem i zwraca obrażenia oraz to, czy gra uznała trafienie w głowę. */
function range(id: string) {
  const world = new World({ x: 0, y: 0, z: 0 });
  const bus = new EventBus();
  const entities = new EntityRegistry();
  const hurtboxes = new Hurtboxes();
  const damage = new DamageSystem(bus, entities);
  const definition = enemyDefinitions.get(id)!;
  const enemy = entities.create(id, 'enemy');
  const player = entities.create('player', 'player');
  damage.register(enemy, new Health(() => 1e6));
  const body = new EnemyBody(
    { entities, hurtboxes, world, damage, getTarget: () => null },
    enemy,
    definition.body!,
    { x: 0, y: 0, z: 0 },
    definition,
  );
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const hits: { headshot: boolean; amount: number }[] = [];
  bus.on('damage_dealt', ({ headshot, amount }) =>
    hits.push({ headshot: !!headshot, amount }),
  );
  body.updatePose({
    position: { x: 0, y: 0, z: 0 },
    yaw: 0,
    speed: 0,
    distance: 0,
    state: 'idle',
    stateTimeS: 0,
  });
  world.step();
  const zone = (name: Hurtbox['zone']) =>
    world.getCollider(
      [...hurtboxes.values()].find((box) => box.zone === name)!.colliderHandle,
    );
  const shoot = (origin: Vec3, target: Vec3) => {
    hits.length = 0;
    projectiles.spawn({
      owner: player,
      team: 'player',
      origin,
      dir: {
        x: target.x - origin.x,
        y: target.y - origin.y,
        z: target.z - origin.z,
      },
      speed: 60,
      damage: 10,
      tags: [],
      lifetimeS: 2,
    });
    for (let i = 0; i < 60 && !hits.length; i++) projectiles.step(1 / 60);
    return hits[0];
  };
  return { world, zone, shoot };
}

it.each([
  'gunner',
  'sniper',
  'grenadier',
  'rocketeer',
  'bomber',
  'ram',
  'colossus',
  'broodMother',
  'tunnelRat',
  'executor',
  'securityChief',
])('%s: strzał w hełm z każdej strony liczy się jako głowa', (id) => {
  const { world, zone, shoot } = range(id);
  try {
    const head = zone('head').translation();
    const chest = zone('chest').translation();
    for (const yaw of directions) {
      const from = { x: 10 * Math.sin(yaw), y: eyeM, z: 10 * Math.cos(yaw) };
      const skull = shoot(from, head)!;
      expect.soft(skull.headshot, `hełm z ${yaw.toFixed(2)}`).toBe(true);
      const body = shoot(from, chest)!;
      expect.soft(body.headshot, `tors z ${yaw.toFixed(2)}`).toBe(false);
      expect.soft(skull.amount).toBeGreaterThan(body.amount);
    }
  } finally {
    world.free();
  }
});

it('strzał od dołu w tors nie staje się trafieniem w głowę, choć linia ognia idzie dalej przez hełm', () => {
  const { world, zone, shoot } = range('gunner');
  try {
    const head = zone('head').translation();
    // Pion od pasa w górę przechodzi przez całą klatkę, a dopiero potem przez głowę.
    const hit = shoot({ x: head.x, y: -3, z: head.z }, head)!;
    expect(hit.headshot).toBe(false);
  } finally {
    world.free();
  }
});

it('muśnięcie szyi przez klatkę zostaje klatką, a granicę ustawia tuning', () => {
  const { world, zone, shoot } = range('gunner');
  try {
    const head = zone('head');
    const { x, y, z } = head.translation();
    const neck = { x, y: y - head.radius() * 0.85, z };
    const front = { ...neck, z: 10 };
    expect(shoot(front, neck)!.headshot).toBe(false);
    tuning.damage.headThroughChest = 1;
    expect(shoot(front, neck)!.headshot).toBe(true);
  } finally {
    world.free();
  }
});
