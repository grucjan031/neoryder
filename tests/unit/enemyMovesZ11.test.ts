import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import type { Enemy } from '../../src/enemies/types';
import {
  leapLanding,
  leapPosition,
  inChargePath,
} from '../../src/enemies/assaulterMoves';
import { blastDamage } from '../../src/enemies/explosion';
import { enemySchema } from '../../src/enemies/enemySchema';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EnemyManager } from '../../src/enemies/manager';
import { enemyDefinitions } from '../../src/enemies/registry';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import bomber from '../../src/data/enemies/bomber.json';
import leaper from '../../src/data/enemies/leaper.json';
import ram from '../../src/data/enemies/ram.json';
import bombDrone from '../../src/data/enemies/bombDrone.json';
import kamikazeDrone from '../../src/data/enemies/kamikazeDrone.json';
import kurogane from '../../src/data/sectors/kurogane.json';
import bulwar from '../../src/data/sectors/bulwar.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

const director = {
  attackTokens: 1,
  shotTokens: 1,
  maxHoldS: 6,
  reassignS: 0.5,
  probeHeightM: 1,
  slots: {
    melee: { count: 8, offsetDeg: 0 },
    shot: { count: 8, offsetDeg: 0 },
  },
};

function setup(playerZ: number, withDirector = false) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const ctx = { bus, rng: new Rng('z11'), tuning: settings };
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(60, 0.5, 60)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const player = entities.create('player', 'player');
  const body = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.95, playerZ),
  );
  const collider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    body,
  );
  hurtboxes.add(player, collider);
  entities.bindCollider(player, collider.handle);
  const health = new Health(() => 10000);
  damage.register(player, health);
  let position = { x: 0, y: 0.9, z: playerZ };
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
    getTarget: () => ({ id: player, position }),
  };
  const manager = new EnemyManager(
    ctx,
    deps,
    withDirector ? { director } : undefined,
  );
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const log = {
    explosions: [] as { radiusM: number; owner: number }[],
    hits: [] as {
      amount: number;
      knockback: number;
      tags: readonly string[];
    }[],
    stuns: [] as number[],
  };
  bus.on('explosion', ({ radiusM, owner }) =>
    log.explosions.push({ radiusM, owner }),
  );
  bus.on('damage_dealt', (e) => {
    if (e.target === player)
      log.hits.push({
        amount: e.amount,
        knockback: e.knockback,
        tags: e.tags,
      });
  });
  bus.on('enemy_stunned', ({ durationS }) => log.stuns.push(durationS));
  const steps = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      damage.step(SIM_DT);
      manager.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
    }
  };
  /** Kroki, aż warunek będzie spełniony (maks. `limit`); zwraca liczbę wykonanych kroków. */
  const until = (done: () => boolean, limit = 1200): number => {
    let n = 0;
    while (!done() && n < limit) {
      steps();
      n++;
    }
    return n;
  };
  const moveTarget = (x: number, z: number): void => {
    position = { x, y: 0.9, z };
    body.setTranslation(position, true);
    body.setNextKinematicTranslation(position);
    world.step();
  };
  return {
    bus,
    world,
    damage,
    health,
    manager,
    player,
    log,
    body,
    steps,
    until,
    moveTarget,
    spawn: (id: string, x = 0, z = 0): Enemy =>
      manager.spawn(id, { x, y: 0, z }),
  };
}

describe('dane i funkcje pomocnicze (B-Z11)', () => {
  it('nowi wrogowie przechodzą schemat, każdy ma jedną mechanikę', () => {
    expect(enemySchema.parse(bomber).explode).toBeDefined();
    expect(enemySchema.parse(leaper).leap).toBeDefined();
    expect(enemySchema.parse(ram).charge).toBeDefined();
    const drone = enemySchema.parse(bombDrone);
    expect(drone.drone?.kamikaze).toBeDefined();
    expect(drone.drone?.look).toBe('bomb');
    expect(drone.bossMinion).toBeUndefined();
    expect(drone.drone?.look).not.toBe(
      enemySchema.parse(kamikazeDrone).drone?.look,
    );
    expect(
      enemySchema.safeParse({ ...bomber, leap: leaper.leap }).success,
    ).toBe(false);
    expect(enemySchema.safeParse({ ...bomber, kind: 'gunner' }).success).toBe(
      false,
    );
  });

  it('liczby odpowiadają opisom mechanik', () => {
    const b = enemySchema.parse(bomber).explode!;
    expect(b.armRangeM).toBeCloseTo(2.5);
    expect(b.fuseS).toBeCloseTo(0.6);
    expect(b.radiusM).toBeCloseTo(3);
    const l = enemySchema.parse(leaper).leap!;
    expect([l.minRangeM, l.maxRangeM]).toEqual([4, 8]);
    expect(l.windupS).toBeCloseTo(0.45);
    expect(l.landRecoverS).toBeCloseTo(0.6);
    const c = enemySchema.parse(ram).charge!;
    expect([c.minRangeM, c.maxRangeM]).toEqual([5, 14]);
    expect(c.speedMS).toBeCloseTo(11);
    expect(c.wallStunS).toBeCloseTo(2);
    expect(enemyDefinitions.get('ram')!.knockbackResist).toBeGreaterThan(0.5);
  });

  it('wybuch: pełne obrażenia w środku, spadek do brzegu, zero poza promieniem', () => {
    expect(blastDamage(38, 0.5, 0, 3)).toBeCloseTo(38);
    expect(blastDamage(38, 0.5, 3, 3)).toBeCloseTo(19);
    expect(blastDamage(38, 0.5, 1.5, 3)).toBeCloseTo(28.5);
    expect(blastDamage(38, 0.5, 3.01, 3)).toBe(0);
    expect(blastDamage(6, 0, 1.8, 1.8)).toBeCloseTo(6);
  });

  it('łuk doskoku zaczyna i kończy się na ziemi, apex w połowie; lądowanie przycięte do zasięgu', () => {
    const from = { x: 0, y: 0, z: 0 };
    const to = { x: 0, y: 0, z: 6 };
    expect(leapPosition(from, to, 0, 0.55, 1.6)).toEqual(from);
    expect(leapPosition(from, to, 0.55, 0.55, 1.6).z).toBeCloseTo(6);
    expect(leapPosition(from, to, 0.55, 0.55, 1.6).y).toBeCloseTo(0);
    const mid = leapPosition(from, to, 0.275, 0.55, 1.6);
    expect(mid.y).toBeCloseTo(1.6);
    expect(mid.z).toBeCloseTo(3);
    expect(leapLanding(from, { x: 0, y: 1, z: 20 }, 8)).toEqual({
      x: 0,
      y: 0,
      z: 8,
    });
  });

  it('pas szarży obejmuje cel przed Taranem, nie ten z boku ani z tyłu', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const dir = { x: 0, z: 1 };
    expect(inChargePath(origin, dir, { x: 0.2, y: 0, z: 1 }, 1.2, 0.9)).toBe(
      true,
    );
    expect(inChargePath(origin, dir, { x: 2, y: 0, z: 1 }, 1.2, 0.9)).toBe(
      false,
    );
    expect(inChargePath(origin, dir, { x: 0, y: 0, z: -3 }, 1.2, 0.9)).toBe(
      false,
    );
  });

  it('wrogowie trafiają do pul właściwych sektorów, nie do pozostałych', () => {
    const pools = (sector: typeof kurogane) => [
      ...Object.keys(sector.threat.pools.combat),
      ...Object.keys(sector.threat.pools.elite),
    ];
    expect(pools(kurogane)).toContain('leaper');
    expect(pools(kurogane)).not.toContain('bomber');
    const bulwarPools = pools(bulwar as unknown as typeof kurogane);
    expect(bulwarPools).toEqual(
      expect.arrayContaining(['bomber', 'ram', 'bombDrone']),
    );
    expect(bulwarPools).not.toContain('leaper');
  });
});

describe('Kamikadze: wybuch', () => {
  it('od 2,5 m zapowiada 0,6 s, potem wybucha w promieniu 3 m i ginie', () => {
    const { spawn, until, steps, log, health, moveTarget } = setup(20);
    const enemy = spawn('bomber');
    until(() => enemy.current.move?.kind === 'fuse');
    expect(enemy.current.move?.kind).toBe('fuse');
    expect(enemy.current.state).toBe('telegraph');
    const distance = Math.hypot(
      enemy.current.position.x,
      20 - enemy.current.position.z,
    );
    expect(distance).toBeLessThanOrEqual(2.6);
    expect(log.explosions).toHaveLength(0);
    // Zapowiedź trwa 0,6 s: tuż przed końcem jeszcze nie ma wybuchu.
    steps(Math.round(0.5 / SIM_DT));
    expect(log.explosions).toHaveLength(0);
    // Gracz stoi w zasięgu: zostaje, by przyjąć wybuch.
    moveTarget(0, enemy.current.position.z + 1);
    steps(Math.round(0.25 / SIM_DT));
    expect(log.explosions).toHaveLength(1);
    expect(log.explosions[0]!.radiusM).toBe(3);
    expect(enemy.current.state).toBe('dead');
    const hit = log.hits.find((h) => h.tags.includes('#explosion'));
    expect(hit).toBeDefined();
    expect(hit!.amount).toBeGreaterThan(19 - 1e-6);
    expect(hit!.amount).toBeLessThanOrEqual(38);
    expect(health.current).toBeLessThan(10000);
  });

  it('gracz poza promieniem nie dostaje obrażeń (doskok w bok w zapowiedzi)', () => {
    const { spawn, until, steps, log, moveTarget } = setup(20);
    const enemy = spawn('bomber');
    until(() => enemy.current.move?.kind === 'fuse');
    steps(Math.round(0.3 / SIM_DT));
    moveTarget(8, enemy.current.position.z);
    steps(Math.round(0.4 / SIM_DT));
    expect(log.explosions).toHaveLength(1);
    expect(log.hits.filter((h) => h.tags.includes('#explosion'))).toHaveLength(
      0,
    );
  });

  it('wybuch rani też wrogów obok (hurtsEnemies)', () => {
    const { spawn, until, steps, damage } = setup(20);
    const bomb = spawn('bomber');
    until(() => bomb.current.move?.kind === 'fuse');
    // Sąsiad pojawia się 1 m od Kamikadze, gdy ten zapala lont.
    const neighbour = spawn(
      'assaulter',
      bomb.current.position.x + 1,
      bomb.current.position.z,
    );
    steps(Math.round(0.7 / SIM_DT));
    expect(bomb.current.state).toBe('dead');
    const health = damage.health(neighbour.id)!;
    expect(health.current).toBeLessThan(health.max);
  });

  it('zabity w trakcie zapowiedzi wybucha w miejscu', () => {
    const { spawn, until, steps, log, damage, moveTarget, player } = setup(20);
    const enemy = spawn('bomber');
    until(() => enemy.current.move?.kind === 'fuse');
    moveTarget(0, enemy.current.position.z + 1.5);
    damage.deal(enemy.id, {
      source: player,
      amount: 1000,
      tags: ['#gun'],
    });
    steps(2);
    expect(log.explosions).toHaveLength(1);
    expect(enemy.current.state).toBe('dead');
    // Nie wybucha drugi raz po upływie zapowiedzi.
    steps(Math.round(1 / SIM_DT));
    expect(log.explosions).toHaveLength(1);
  });

  it('zabity przed zapowiedzią pada bez wybuchu', () => {
    const { spawn, steps, log, damage, player } = setup(20);
    const enemy = spawn('bomber');
    steps(30);
    expect(enemy.current.move).toBeUndefined();
    damage.deal(enemy.id, {
      source: player,
      amount: 1000,
      tags: ['#gun'],
    });
    steps(120);
    expect(enemy.current.state).toBe('dead');
    expect(log.explosions).toHaveLength(0);
  });

  it('Dron kamikadze (bombDrone) wybucha przy graczu jak dron z main', () => {
    const { spawn, until, log, health } = setup(20);
    const drone = spawn('bombDrone');
    until(() => log.explosions.length > 0, 1800);
    expect(log.explosions).toHaveLength(1);
    expect(log.explosions[0]!.radiusM).toBe(
      enemyDefinitions.get('bombDrone')!.drone!.kamikaze!.blastRadiusM,
    );
    expect(drone.current.state === 'dead' || drone.removed).toBe(true);
    expect(health.current).toBeLessThan(10000);
  });
});

describe('Skoczek: doskok', () => {
  it('z 4–8 m kuca 0,45 s i ląduje w punkcie z chwili wybicia, nie śledząc gracza w locie', () => {
    const { spawn, until, moveTarget, log } = setup(6);
    const enemy = spawn('leaper');
    until(() => enemy.current.move?.kind === 'leap');
    expect(enemy.current.move?.phase).toBe('windup');
    expect(enemy.current.state).toBe('telegraph');
    const windup = until(() => enemy.current.move?.phase === 'air');
    expect(windup * SIM_DT).toBeGreaterThan(0.3);
    expect(windup * SIM_DT).toBeLessThan(0.6);
    const landing = { ...enemy.current.move!.to! };
    expect(enemy.current.state).toBe('swing');
    // Gracz odskakuje w bok już po wybiciu: lądowanie się nie zmienia.
    moveTarget(5, 6);
    let apex = 0;
    until(() => {
      apex = Math.max(apex, enemy.current.position.y);
      return enemy.current.move?.phase === 'recover';
    });
    expect(apex).toBeGreaterThan(1.2);
    expect(apex).toBeLessThanOrEqual(1.7);
    expect(enemy.current.position.x).toBeCloseTo(landing.x, 1);
    expect(enemy.current.position.z).toBeCloseTo(landing.z, 1);
    expect(enemy.current.state).toBe('recovery');
    expect(log.hits.filter((h) => h.tags.includes('#melee'))).toHaveLength(0);
  });

  it('cios przy lądowaniu rani gracza stojącego w kręgu 1,2 m', () => {
    const { spawn, until, log } = setup(6);
    const enemy = spawn('leaper');
    until(() => enemy.current.move?.phase === 'recover');
    expect(enemy.current.move?.kind).toBe('leap');
    const hit = log.hits.find((h) => h.tags.includes('#melee'));
    expect(hit).toBeDefined();
    expect(hit!.amount).toBeCloseTo(
      enemyDefinitions.get('leaper')!.leap!.damage,
    );
  });

  it('po lądowaniu stoi bezbronny 0,6 s, potem wraca do pościgu; cooldown blokuje kolejny skok', () => {
    const { spawn, until, steps, moveTarget } = setup(6);
    const enemy = spawn('leaper');
    until(() => enemy.current.move?.phase === 'recover');
    const landed = { ...enemy.current.position };
    steps(Math.round(0.4 / SIM_DT));
    expect(enemy.current.move?.phase).toBe('recover');
    expect(enemy.current.position.z).toBeCloseTo(landed.z, 1);
    until(() => enemy.current.move === undefined, 200);
    expect(enemy.current.move).toBeUndefined();
    // Gracz ucieka na 6 m: cooldown 3,5 s jeszcze nie pozwala na skok.
    for (let i = 0; i < 90; i++) {
      moveTarget(0, enemy.current.position.z + 6);
      steps();
    }
    expect(enemy.current.move?.kind).not.toBe('leap');
    // Po cooldownie skacze ponownie (gracz stale 6 m przed nim).
    let again = 0;
    while (enemy.current.move?.kind !== 'leap' && again < 400) {
      moveTarget(0, enemy.current.position.z + 6);
      steps();
      again++;
    }
    expect(again).toBeLessThan(400);
  });

  it('żeton ataku: drugi Skoczek nie skacze, dopóki pierwszy trzyma token', () => {
    const { spawn, until, steps } = setup(6, true);
    const a = spawn('leaper', -3, 0);
    const b = spawn('leaper', 3, 0);
    until(() => !!a.current.move || !!b.current.move);
    steps(2);
    const jumping = [a, b].filter((e) => e.current.move?.kind === 'leap');
    expect(jumping).toHaveLength(1);
  });
});

describe('Taran: szarża', () => {
  it('zapowiada 0,7 s, biegnie ~11 m/s w linii prostej i nie skręca za graczem', () => {
    const { spawn, until, steps, moveTarget } = setup(10);
    const enemy = spawn('ram');
    until(() => enemy.current.move?.kind === 'charge');
    expect(enemy.current.move?.phase).toBe('windup');
    const dir = { ...enemy.current.move!.dir! };
    const windup = until(() => enemy.current.move?.phase === 'run');
    expect(windup * SIM_DT).toBeGreaterThan(0.5);
    expect(windup * SIM_DT).toBeLessThan(0.9);
    moveTarget(6, 8);
    let top = 0;
    for (let i = 0; i < 30; i++) {
      steps();
      top = Math.max(top, enemy.current.speed);
    }
    expect(top).toBeGreaterThan(9.5);
    expect(top).toBeLessThan(12);
    expect(enemy.current.move?.dir).toEqual(dir);
    // Biegnie po prostej: bez skrętu w stronę przesuniętego gracza.
    expect(Math.abs(enemy.current.position.x)).toBeLessThan(0.15);
  });

  it('strzał w zapowiedzi nie przerywa szarży, mocny cios tak', () => {
    const light = setup(10);
    const a = light.spawn('ram');
    light.until(() => a.current.move?.kind === 'charge');
    light.damage.deal(a.id, {
      source: light.player,
      amount: 1,
      tags: ['#gun'],
      dir: { x: 0, y: 0, z: -1 },
      knockback: 1,
    });
    light.steps(5);
    expect(a.current.move?.kind).toBe('charge');
    cleanup.pop()!();
    const heavy = setup(10);
    const b = heavy.spawn('ram');
    heavy.until(() => b.current.move?.kind === 'charge');
    heavy.damage.deal(b.id, {
      source: heavy.player,
      amount: 1,
      tags: ['#melee', '#heavy'],
      dir: { x: 0, y: 0, z: -1 },
      knockback: 12,
    });
    heavy.steps(2);
    expect(b.current.move).toBeUndefined();
    expect(b.current.state).toBe('stunned');
  });

  it('trafiony gracz dostaje obrażenia i odrzut, szarża się kończy', () => {
    const { spawn, until, log, steps } = setup(10);
    const enemy = spawn('ram');
    until(() => enemy.current.move?.phase === 'run');
    until(() => log.hits.some((h) => h.tags.includes('#melee')), 200);
    const hit = log.hits.find((h) => h.tags.includes('#melee'))!;
    expect(hit.amount).toBeCloseTo(enemyDefinitions.get('ram')!.charge!.damage);
    expect(hit.knockback).toBe(enemyDefinitions.get('ram')!.charge!.knockback);
    steps(2);
    expect(enemy.current.move).toBeUndefined();
  });

  it('trafienie szarżą odpycha gracza o ~knockback × knockbackS wzdłuż toru', () => {
    const { spawn, until, log, steps, body } = setup(10);
    const enemy = spawn('ram');
    until(() => enemy.current.move?.phase === 'run');
    until(() => log.hits.some((h) => h.tags.includes('#melee')), 200);
    const z0 = body.translation().z;
    steps(30);
    const c = enemyDefinitions.get('ram')!.charge!;
    const pushed = body.translation().z - z0;
    expect(pushed).toBeGreaterThan(c.knockback * c.knockbackS * 0.6);
    expect(pushed).toBeLessThan(c.knockback * c.knockbackS * 1.2);
  });

  it('uderzenie w ścianę ogłusza na ~2 s, potem cooldown 5 s blokuje kolejną szarżę', () => {
    const { spawn, until, steps, moveTarget, world, log } = setup(10);
    world.createCollider(
      ColliderDesc.cuboid(10, 3, 0.5)
        .setTranslation(0, 3, 14.5)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    const enemy = spawn('ram');
    until(() => enemy.current.move?.phase === 'run');
    // Gracz ucieka z toru: Taran mija go i staje na ścianie.
    moveTarget(7, 10);
    until(() => enemy.current.state === 'stunned', 300);
    expect(enemy.current.state).toBe('stunned');
    expect(enemy.current.move).toBeUndefined();
    expect(enemy.current.position.z).toBeGreaterThan(11);
    expect(log.stuns.some((s) => Math.abs(s - 2) < 0.05)).toBe(true);
    steps(Math.round(1.8 / SIM_DT));
    expect(enemy.current.state).toBe('stunned');
    steps(Math.round(0.4 / SIM_DT));
    expect(enemy.current.state).not.toBe('stunned');
    // Cooldown 5 s: w ciągu następnych 3 s nie ma nowej szarży, mimo gracza w zasięgu.
    moveTarget(0, enemy.current.position.z - 8);
    steps(Math.round(3 / SIM_DT));
    expect(enemy.current.move?.kind).not.toBe('charge');
  });
});
