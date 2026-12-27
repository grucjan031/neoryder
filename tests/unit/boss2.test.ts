import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { Boss } from '../../src/enemies/boss';
import { enemyDefinitions } from '../../src/enemies/registry';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});

/** Złomiarz w (0, 0), gracz poza zasięgiem ataku na +Z, między nimi skrzynie [x, z, pół szerokości, pół głębokości]. */
function chase(crates: [number, number, number, number][], seconds: number) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const world = new rapier.World({ x: 0, y: tuning.physics.gravity, z: 0 });
  const box = (at: [number, number, number], half: [number, number, number]) =>
    world.createCollider(
      ColliderDesc.cuboid(...half)
        .setTranslation(...at)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  box([0, -0.5, 0], [60, 0.5, 60]);
  for (const [x, z, hx, hz] of crates) box([x, 1, z], [hx, 1, hz]);
  const mech = enemyDefinitions.get('scrapMech')!;
  const player = entities.create('player', 'player');
  damage.register(player, new Health(() => 1000), {
    stats: new Stats({ maxHealth: 1000 }),
  });
  const position = { x: 0, y: 1, z: mech.attackRange + 3 };
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const boss = new Boss(
    { bus, rng: new Rng('boss2'), tuning },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      getTarget: () => ({ id: player, position }),
    },
    mech,
    { x: 0, y: 0, z: 0 },
  );
  world.step();
  let attackS = -1;
  for (let t = 0; t < seconds && attackS < 0; t += SIM_DT) {
    boss.step(SIM_DT);
    world.step();
    if (boss.current.state === 'telegraph') attackS = t;
  }
  const end = { ...boss.current.position };
  boss.dispose();
  projectiles.dispose();
  world.free();
  return { attackS, end };
}

describe('boss2 — Złomowisko Kurogane Arms', () => {
  it('jest pokojem bossa ze Złomiarzem w puli bossów obu sektorów', () => {
    const room = roomDefinitions.get('boss2')!;
    expect(room.type).toBe('boss');
    expect(room.bossEnemy).toBe('scrapMech');
    for (const sector of [kuroganeSector, bulwarSector])
      expect(sector.roomPools?.boss).toContain('boss2');
  });

  it('Złomiarz: wolny mech z ciężkimi pociskami, rojem, robotami i awarią', () => {
    const mech = enemyDefinitions.get('scrapMech')!;
    expect(mech.kind).toBe('boss');
    expect(mech.boss?.view).toBe('scrapMech');
    expect(mech.moveSpeed).toBeLessThan(2);
    const kinds = new Set(
      mech.boss!.phases.flatMap((p) => p.patterns.map((x) => x.kind)),
    );
    for (const kind of ['fan', 'slam', 'summon', 'swarm', 'malfunction'])
      expect(kinds.has(kind as never)).toBe(true);
    for (const pattern of mech.boss!.phases.flatMap((p) => p.patterns)) {
      if (pattern.kind === 'fan') {
        expect(pattern.projectileSpeed).toBeLessThan(12);
        expect(pattern.damage).toBeGreaterThanOrEqual(20);
        expect(pattern.explode).toBeDefined();
      }
      if (pattern.kind === 'swarm')
        expect(
          enemyDefinitions.get(pattern.enemyId)?.drone?.kamikaze,
        ).toBeDefined();
      if (pattern.kind === 'summon')
        expect(enemyDefinitions.get(pattern.enemyId)?.drone?.look).toBe(
          'scrapBot',
        );
    }
    expect(
      enemyDefinitions.get('kamikazeDrone')!.projectileDamage,
    ).toBeLessThan(10);
  });

  it('spawny, start gracza i boss leżą w polu walki', () => {
    const room = roomDefinitions.get('boss2')!;
    for (const p of [room.playerSpawn, ...room.spawnPoints]) {
      expect(Math.abs(p.x)).toBeLessThan(20);
      expect(Math.abs(p.z)).toBeLessThan(20);
    }
  });

  it('w pościgu obchodzi skrzynię stojącą na wprost', () => {
    const { attackS, end } = chase([[0, 2.6, 0.9, 0.9]], 12);
    expect(attackS).toBeGreaterThan(0);
    // Odległość do gracza spadła do zasięgu, a nie skończyła się atakiem z miejsca.
    expect(end.z).toBeGreaterThan(2);
  });

  it('zaklinowany między skrzyniami atakuje z miejsca zamiast stać', () => {
    const { attackS, end } = chase(
      [
        [0, 1.8, 3, 0.4],
        [-1.8, 0, 0.4, 3],
        [1.8, 0, 0.4, 3],
        [0, -1.8, 3, 0.4],
      ],
      8,
    );
    expect(attackS).toBeGreaterThan(0);
    expect(end.z).toBeLessThan(1);
  });
});
