import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { StatusSystem } from '../../src/combat/status/statusSystem';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { enemySchema } from '../../src/enemies/enemySchema';
import { Flight } from '../../src/enemies/flight';
import { EnemyManager } from '../../src/enemies/manager';
import { inCone, inWaveBand } from '../../src/enemies/reachMoves';
import { reachMoves } from '../../src/enemies/reachQuery';
import type { Enemy } from '../../src/enemies/types';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { baselineProfile } from './difficultyHarness';
import chainer from '../../src/data/enemies/chainer.json';
import monk from '../../src/data/enemies/monk.json';
import tunnelRat from '../../src/data/enemies/tunnelRat.json';
import crusher from '../../src/data/enemies/crusher.json';
import flamer from '../../src/data/enemies/flamer.json';
import netter from '../../src/data/enemies/netter.json';
import bulwar from '../../src/data/sectors/bulwar.json';
import kurogane from '../../src/data/sectors/kurogane.json';
import arena from '../../src/data/waves/arena.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

interface Options {
  playerZ?: number;
  playerX?: number;
  /** Środek kapsuły gracza nad ziemią (domyślnie 0,95 = stoi na podłożu). */
  playerY?: number;
  forward?: { x: number; z: number };
  wallZ?: number;
  /** Nadpisania danych wroga zarejestrowanego pod id (np. wolniejszy Szczur). */
  definitions?: Record<string, unknown>;
}

function setup(options: Options = {}) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(80, 0.5, 80)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  if (options.wallZ !== undefined)
    world.createCollider(
      ColliderDesc.cuboid(80, 3, 0.2)
        .setTranslation(0, 3, options.wallZ)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  const player = entities.create('player', 'player');
  const body = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(
      options.playerX ?? 0,
      options.playerY ?? 0.95,
      options.playerZ ?? 16,
    ),
  );
  const collider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    body,
  );
  hurtboxes.add(player, collider);
  entities.bindCollider(player, collider.handle);
  const stats = new Stats({ moveSpeed: 5, maxHealth: 1e9 });
  damage.register(player, new Health(() => 1e9), { stats });
  const statuses = new StatusSystem(bus, damage, {
    position: () => null,
    targets: () => [],
  });
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const position = { x: 0, y: 0.95, z: 0 };
  const sync = () => {
    const t = body.translation();
    position.x = t.x;
    position.y = t.y;
    position.z = t.z;
  };
  sync();
  const forward = options.forward ?? { x: 0, z: -1 };
  const manager = new EnemyManager(
    { bus, rng: new Rng('z19'), tuning: settings },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      statuses,
      targetForward: () => ({ x: forward.x, y: 0, z: forward.z }),
      getTarget: () => ({ id: player, position, height: 1.8 }),
    },
    { profile: baselineProfile },
  );
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const log = {
    telegraphs: [] as { id: number; kind: string; point?: unknown }[],
    playerHits: [] as {
      amount: number;
      tags: readonly string[];
      statuses?: unknown;
    }[],
    time: 0,
  };
  bus.on('enemy_telegraph', (e) =>
    log.telegraphs.push({ id: e.id, kind: e.kind, point: e.point }),
  );
  bus.on('damage_dealt', (e) => {
    if (e.target === player)
      log.playerHits.push({
        amount: e.amount,
        tags: e.tags,
        statuses: e.statuses,
      });
  });
  const steps = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      log.time += SIM_DT;
      damage.step(SIM_DT);
      statuses.step(SIM_DT);
      manager.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
      projectiles.step(SIM_DT);
      sync();
    }
  };
  const seconds = (s: number) => steps(Math.round(s / SIM_DT));
  /** Kroki, aż warunek się spełni (maks. `limitS`); zwraca, czy się spełnił. */
  const until = (cond: () => boolean, limitS = 10): boolean => {
    for (let i = 0; i < limitS / SIM_DT; i++) {
      if (cond()) return true;
      steps();
    }
    return cond();
  };
  const spawn = (id: string, x = 0, z = 0) => manager.spawn(id, { x, y: 0, z });
  const teleportPlayer = (x: number, y: number, z: number) => {
    body.setTranslation({ x, y, z }, true);
    body.setNextKinematicTranslation({ x, y, z });
    sync();
  };
  return {
    bus,
    manager,
    damage,
    statuses,
    player,
    position,
    stats,
    forward,
    log,
    steps,
    seconds,
    until,
    spawn,
    teleportPlayer,
    hit: (id: EntityId, amount: number) =>
      damage.deal(id, { source: player, amount, tags: ['t'] }),
    hp: (id: EntityId) => damage.health(id)!,
    control: manager.control,
  };
}

const planar = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe('dane i schemat (B-Z19)', () => {
  it('sześć plików przechodzi schemat i ma blok mechaniki', () => {
    expect(enemySchema.parse(chainer).pull?.pullToM).toBe(2);
    expect(enemySchema.parse(monk).dodge?.distanceM).toBe(2.5);
    expect(enemySchema.parse(tunnelRat).burrow?.hideAfterS).toBe(10);
    expect(enemySchema.parse(crusher).shockwave?.radiusM).toBe(5);
    expect(enemySchema.parse(flamer).cone?.angleDeg).toBe(35);
    expect(enemySchema.parse(netter).net?.rootS).toBe(1.5);
    expect(netter.cooldownS).toBe(8);
    expect(chainer.pull.interruptFrac).toBe(0.15);
    expect(monk.dodge.cooldownS).toBe(3);
    expect(crusher.shockwave.waveSpeedMS).toBe(8);
  });

  it('schemat: mechaniki na właściwych archetypach i wykluczają się', () => {
    expect(
      enemySchema.safeParse({ ...netter, pull: chainer.pull }).success,
    ).toBe(false);
    expect(enemySchema.safeParse({ ...chainer, net: netter.net }).success).toBe(
      false,
    );
    expect(
      enemySchema.safeParse({ ...chainer, dodge: monk.dodge }).success,
    ).toBe(false);
    expect(enemySchema.safeParse({ ...flamer, net: netter.net }).success).toBe(
      false,
    );
    expect(
      enemySchema.safeParse({
        ...chainer,
        pull: { ...chainer.pull, minRangeM: 12 },
      }).success,
    ).toBe(false);
  });

  it('pule: Bulwar (Łańcuchowiec, Szczur, Łapacz) i Kurogane (Mnich, Miażdżyciel, Miotacz); fale areny', () => {
    for (const id of ['chainer', 'tunnelRat', 'netter'])
      for (const pool of [
        bulwar.threat.pools.combat,
        bulwar.threat.pools.elite,
      ])
        expect(Object.hasOwn(pool, id), id).toBe(true);
    for (const id of ['monk', 'crusher', 'flamer'])
      for (const pool of [
        kurogane.threat.pools.combat,
        kurogane.threat.pools.elite,
      ])
        expect(Object.hasOwn(pool, id), id).toBe(true);
    const inWaves = new Set(
      arena.waves.flatMap((w) => w.groups.map((g) => g.enemy)),
    );
    for (const id of [
      'chainer',
      'monk',
      'tunnelRat',
      'crusher',
      'flamer',
      'netter',
    ])
      expect(inWaves.has(id), id).toBe(true);
  });
});

describe('Flight i PlayerControl', () => {
  const capsule = {
    center: { x: 0, y: 1, z: 10 },
    radiusM: 0.35,
    halfHeightM: 0.9,
  };
  const free = () => false;

  it('hak trafia kapsułę na torze i leci za cel, gdy jej nie ma', () => {
    const hit = new Flight({
      from: { x: 0, y: 1.3, z: 0 },
      to: { x: 0, y: 1, z: 10 },
      speedMS: 25,
      apexM: 0,
      overshootM: 1.5,
      hitRadiusM: 0.45,
    });
    let result = 'flying';
    let steps = 0;
    while (result === 'flying' && steps < 120) {
      result = hit.step(SIM_DT, capsule, free);
      steps++;
    }
    expect(result).toBe('hit');
    // 10 m minus promienie trafienia, ~25 m/s: ok. 0,3 s.
    expect(steps * SIM_DT).toBeGreaterThan(0.25);
    expect(steps * SIM_DT).toBeLessThan(0.45);
    const miss = new Flight({
      from: { x: 3, y: 1.3, z: 0 },
      to: { x: 3, y: 1, z: 10 },
      speedMS: 25,
      apexM: 0,
      overshootM: 1.5,
      hitRadiusM: 0.45,
    });
    let r = 'flying';
    for (let i = 0; i < 120 && r === 'flying'; i++)
      r = miss.step(SIM_DT, capsule, free);
    expect(r).toBe('landed');
  });

  it('przeszkoda zatrzymuje lot, sieć opada łukiem na ziemię', () => {
    const wall = new Flight({
      from: { x: 0, y: 1.3, z: 0 },
      to: { x: 0, y: 1, z: 10 },
      speedMS: 25,
      apexM: 0,
      overshootM: 0,
      hitRadiusM: 0.45,
    });
    let r = 'flying';
    for (let i = 0; i < 120 && r === 'flying'; i++)
      r = wall.step(SIM_DT, capsule, (_a, b) => b.z > 4);
    expect(r).toBe('blocked');
    expect(wall.position.z).toBeLessThanOrEqual(4.01);
    const lob = new Flight({
      from: { x: 0, y: 1.4, z: 0 },
      to: { x: 0, y: 0.5, z: 8 },
      speedMS: 18,
      apexM: 1.2,
      overshootM: 0,
      hitRadiusM: 0.55,
    });
    let peak = 0;
    let end = 'flying';
    for (let i = 0; i < 200 && end === 'flying'; i++) {
      end = lob.step(SIM_DT, null, free);
      peak = Math.max(peak, lob.position.y);
    }
    expect(peak).toBeGreaterThan(1.9);
    expect(end).toBe('landed');
  });

  it('sieć zeruje prędkość ruchu gracza, wygasa i jest przecinana ciosem wręcz', () => {
    const w = setup();
    expect(w.stats.get('moveSpeed')).toBe(5);
    expect(w.control.apply(w.player, 'net', 0, 1.5, null)).toBe(true);
    expect(w.stats.get('moveSpeed')).toBe(0);
    w.seconds(1.4);
    expect(w.control.has(w.player, 'net')).toBe(true);
    w.seconds(0.2);
    expect(w.control.has(w.player, 'net')).toBe(false);
    expect(w.stats.get('moveSpeed')).toBe(5);
    w.control.apply(w.player, 'net', 0, 1.5, null);
    w.bus.emit('melee_swing', { attacker: w.player, stage: 1 });
    expect(w.control.has(w.player, 'net')).toBe(false);
    expect(w.stats.get('moveSpeed')).toBe(5);
    // Spowolnienie nie jest przecinane ciosem.
    w.control.apply(w.player, 'slow', 0.5, 1, null);
    w.bus.emit('melee_swing', { attacker: w.player, stage: 1 });
    expect(w.stats.get('moveSpeed')).toBe(2.5);
  });
});

describe('Łańcuchowiec: przyciąganie', () => {
  it('zapowiedź 0,7 s, hak, przyciągnięcie na ok. 2 m w ok. 0,4 s i cios', () => {
    const w = setup({ playerZ: 9 });
    const e = w.spawn('chainer', 0, 0);
    let windup = false;
    expect(
      w.until(() => {
        const m = e.current.move;
        if (m?.kind === 'pull' && m.phase === 'windup') windup = true;
        return m?.kind === 'pull' && m.phase === 'pull';
      }, 4),
    ).toBe(true);
    expect(windup).toBe(true);
    expect(w.log.telegraphs.some((t) => t.kind === 'aim')).toBe(true);
    const startZ = w.position.z;
    expect(startZ).toBeGreaterThan(7);
    let pulledS = 0;
    while (e.current.move?.kind === 'pull' && e.current.move.phase === 'pull') {
      w.steps();
      pulledS += SIM_DT;
    }
    expect(pulledS).toBeLessThan(0.55);
    expect(planar(w.position, e.current.position)).toBeGreaterThan(1.7);
    expect(planar(w.position, e.current.position)).toBeLessThan(2.3);
    // Hak zadał małe obrażenia, a zaraz po przyciągnięciu pada cios.
    expect(w.log.playerHits.some((h) => h.amount > 0 && h.amount < 10)).toBe(
      true,
    );
    expect(w.until(() => e.current.state === 'telegraph', 1)).toBe(true);
    expect(
      w.until(
        () => w.log.playerHits.some((h) => h.amount >= chainer.damage - 1),
        2,
      ),
    ).toBe(true);
  });

  it('obrażenia ≥ 15% HP w zapowiedzi przerywają rzut, mniejsze nie', () => {
    const small = setup({ playerZ: 9 });
    const a = small.spawn('chainer', 0, 0);
    small.until(() => a.current.move?.kind === 'pull', 4);
    small.hit(a.id, 4);
    small.seconds(0.1);
    expect(a.current.move?.kind).toBe('pull');
    const big = setup({ playerZ: 9 });
    const b = big.spawn('chainer', 0, 0);
    big.until(() => b.current.move?.kind === 'pull', 4);
    big.hit(b.id, 10);
    big.steps();
    expect(b.current.move).toBeUndefined();
    expect(b.current.state).toBe('recovery');
    big.seconds(1.5);
    // Odnowienie: od razu nie rzuca ponownie.
    expect(b.current.move?.phase).not.toBe('hook');
    expect(big.position.z).toBeGreaterThan(8.5);
  });

  it('ściana na linii rzutu blokuje start, poza zasięgiem nie rzuca', () => {
    const wall = setup({ playerZ: 9, wallZ: 4 });
    const e = wall.spawn('chainer', 0, 0);
    wall.seconds(1);
    expect(e.current.move?.kind).not.toBe('pull');
    const far = setup({ playerZ: 20 });
    const f = far.spawn('chainer', 0, 0);
    far.seconds(0.4);
    expect(f.current.move).toBeUndefined();
  });
});

describe('Mnich Chóru: unik', () => {
  it('celowanie ≥ 0,15 s w stożku 6° daje unik 2,5 m w bok, potem 3 s bez uników', () => {
    const w = setup({ playerZ: 12 });
    const e = w.spawn('monk', 0, 0);
    // Gracz patrzy w stronę Mnicha (-Z), więc od razu celuje w niego.
    expect(w.until(() => e.current.move?.kind === 'dodge', 2)).toBe(true);
    expect(w.log.time).toBeGreaterThan(0.12);
    const start = { ...e.current.position };
    w.until(() => e.current.move === undefined, 1);
    const sideM = Math.abs(e.current.position.x - start.x);
    expect(sideM).toBeGreaterThan(1.9);
    expect(sideM).toBeLessThan(3.1);
    const endS = w.log.time;
    // Do końca odnowienia nie uskakuje ponownie (nawet gdy dalej na niego celuje).
    let second = -1;
    for (let i = 0; i < 6 / SIM_DT && second < 0; i++) {
      // Gracz cofa się, by Mnich został dalej niż 3 m, i nadal na niego celuje.
      const gap = planar(w.position, e.current.position);
      if (gap < 10)
        w.teleportPlayer(
          e.current.position.x,
          w.position.y,
          e.current.position.z + 12,
        );
      w.steps();
      if (e.current.move?.kind === 'dodge') second = w.log.time;
    }
    expect(second).toBeGreaterThan(0);
    expect(second - endS).toBeGreaterThan(2.7);
  });

  it('bez celowania nie robi uników, strzał w jego stronę wywołuje unik od razu', () => {
    const away = setup({ playerZ: 12, forward: { x: 0, z: 1 } });
    const a = away.spawn('monk', 0, 0);
    away.seconds(1.5);
    expect(a.current.move?.kind).not.toBe('dodge');
    const off = setup({ playerZ: 12, forward: { x: 0.5, z: -0.87 } });
    const b = off.spawn('monk', 0, 0);
    off.seconds(0.6);
    expect(b.current.move?.kind).not.toBe('dodge');
    // Strzał w stożku 18° (kierunek obrócony o ok. 15°) uruchamia unik bez czekania.
    off.forward.x = 0.26;
    off.forward.z = -0.97;
    off.bus.emit('weapon_fired', { weapon: 'test', owner: off.player });
    off.steps(2);
    expect(b.current.move?.kind).toBe('dodge');
  });

  it('za blisko (poniżej 3 m) nie uskakuje', () => {
    const w = setup({ playerZ: 2 });
    const e = w.spawn('monk', 0, 0);
    w.seconds(0.5);
    expect(e.current.move?.kind).not.toBe('dodge');
  });
});

describe('Szczur tunelowy: właz', () => {
  it('startuje pod ziemią w punkcie 4–8 m od gracza z zapowiedzią 0,8 s i dźwiękiem', () => {
    const w = setup({ playerZ: 16 });
    const e = w.spawn('tunnelRat', 0, 0);
    expect(w.until(() => e.current.move?.kind === 'burrow', 1)).toBe(true);
    const move = e.current.move!;
    expect(move.phase).toBe('gone');
    expect(move.durationS).toBe(0.8);
    const hatch = move.to!;
    const d = planar(hatch, w.position);
    expect(d).toBeGreaterThanOrEqual(3.9);
    expect(d).toBeLessThanOrEqual(8.1);
    expect(e.current.position.z).toBeCloseTo(hatch.z, 1);
    const sound = w.log.telegraphs.find((t) => t.kind === 'hatch');
    expect(sound).toBeDefined();
    expect(sound?.point).toBeDefined();
    expect(e.current.cloak?.hidden).toBe(true);
    // Pod ziemią nie przyjmuje obrażeń.
    const before = w.hp(e.id).current;
    w.hit(e.id, 5);
    expect(w.hp(e.id).current).toBe(before);
    // Po zapowiedzi wynurza się i da się go zranić.
    w.seconds(0.8 + 0.3 + 0.1);
    expect(e.current.move).toBeUndefined();
    expect(e.current.cloak?.alpha).toBe(1);
    w.hit(e.id, 5);
    expect(w.hp(e.id).current).toBe(before - 5);
  });

  it('po 10 s bez kontaktu nurkuje i wychodzi w innym miejscu', () => {
    const w = setup({ playerZ: 16 });
    const e = w.spawn('tunnelRat', 0, 0);
    w.seconds(0.8 + 0.3 + 0.1);
    const first = { ...e.current.position };
    // Gracz stale odchodzi poza zasięg kontaktu, więc licznik bez kontaktu rośnie.
    const phases = new Set<string>();
    let relocated = false;
    for (let i = 0; i < 40 / SIM_DT && !relocated; i++) {
      // Gracz stale odchodzi na bezpieczny dystans > contactRangeM i nie dostaje trafień.
      const dx = e.current.position.x - w.position.x;
      const dz = e.current.position.z - w.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 9)
        w.teleportPlayer(
          w.position.x - (dx / (dist || 1)) * (9 - dist + 0.5),
          w.position.y,
          w.position.z - (dz / (dist || 1)) * (9 - dist + 0.5),
        );
      w.steps();
      const m = e.current.move;
      if (m?.kind === 'burrow') phases.add(m.phase);
      relocated = phases.has('dive') && phases.has('gone') && !m;
    }
    expect(phases.has('dive')).toBe(true);
    expect(phases.has('gone')).toBe(true);
    expect(w.log.time).toBeGreaterThan(9);
    expect(planar(e.current.position, first)).toBeGreaterThan(1);
    expect(w.log.telegraphs.filter((t) => t.kind === 'hatch').length).toBe(2);
  });
});

describe('Miażdżyciel: fala uderzeniowa', () => {
  it('zapowiedź 0,9 s, pierścień ~8 m/s do 5 m, trafia stojącego i spowalnia', () => {
    const w = setup({ playerZ: 4 });
    const e = w.spawn('crusher', 0, 0);
    expect(
      w.until(
        () =>
          e.current.move?.kind === 'shockwave' &&
          e.current.move.phase === 'windup',
        2,
      ),
    ).toBe(true);
    expect(e.current.move?.durationS).toBeCloseTo(0.9, 5);
    const slowBefore = w.stats.get('moveSpeed');
    expect(w.until(() => e.current.move?.phase === 'wave', 2)).toBe(true);
    const t0 = w.log.time;
    // Pierścień rośnie 8 m/s (po 0,25 s ok. 2 m).
    w.seconds(0.25);
    expect(e.current.move?.waveM).toBeGreaterThan(1.6);
    expect(e.current.move?.waveM).toBeLessThan(2.4);
    expect(w.log.playerHits.filter((h) => h.amount === 20)).toHaveLength(0);
    expect(w.until(() => w.control.has(w.player, 'slow'), 1)).toBe(true);
    expect(w.log.time - t0).toBeLessThan(0.62);
    expect(w.log.playerHits.some((h) => h.amount === 20)).toBe(true);
    expect(w.stats.get('moveSpeed')).toBeCloseTo(slowBefore * 0.5, 5);
    w.seconds(1.3);
    expect(w.control.has(w.player, 'slow')).toBe(false);
    expect(w.stats.get('moveSpeed')).toBe(slowBefore);
  });

  it('gracz w powietrzu (skok) nie dostaje obrażeń od fali', () => {
    // Środek kapsuły 1,2 m nad normalną wysokością: stopy ok. 1,2 m nad ziemią (> heightM 0,4).
    const w = setup({ playerZ: 4, playerY: 2.15 });
    const e = w.spawn('crusher', 0, 0);
    expect(w.until(() => e.current.move?.phase === 'wave', 3)).toBe(true);
    w.until(() => e.current.move === undefined, 2);
    expect(w.log.playerHits.filter((h) => h.amount === 20)).toHaveLength(0);
    expect(w.control.has(w.player, 'slow')).toBe(false);
  });

  it('poza promieniem 5 m fala nie sięga, a pas i stożek mają właściwą geometrię', () => {
    const w = setup({ playerZ: 8 });
    const e = w.spawn('crusher', 0, 0);
    w.seconds(0.3);
    // Zbliża się, a fala startuje dopiero w zasięgu.
    expect(e.current.move?.kind).not.toBe('shockwave');
    expect(
      inWaveBand({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 3 }, 3.2, 0.7),
    ).toBe(true);
    expect(
      inWaveBand({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 3 }, 4.2, 0.7),
    ).toBe(false);
  });
});

describe('Miotacz: stożek ognia', () => {
  it('stożek 35° i zasięg 7 m (czysta geometria)', () => {
    const o = { x: 0, y: 1, z: 0 };
    expect(inCone(o, 0, { x: 0, y: 1, z: 5 }, 7, 35)).toBe(true);
    expect(inCone(o, 0, { x: 0, y: 1, z: 8 }, 7, 35)).toBe(false);
    // 15° od osi mieści się w połowie kąta 17,5°, 20° już nie.
    const at = (deg: number, r: number) => ({
      x: Math.sin((deg * Math.PI) / 180) * r,
      y: 1,
      z: Math.cos((deg * Math.PI) / 180) * r,
    });
    expect(inCone(o, 0, at(15, 5), 7, 35)).toBe(true);
    expect(inCone(o, 0, at(20, 5), 7, 35)).toBe(false);
    expect(inCone(o, 0, at(0, 5), 7, 35)).toBe(true);
    expect(inCone(o, Math.PI, { x: 0, y: 1, z: 5 }, 7, 35)).toBe(false);
  });

  it('rani i podpala w stożku; podpalenie tyka 3 s; zasłonięty gracz nie dostaje obrażeń', () => {
    const w = setup({ playerZ: 5.5 });
    const e = w.spawn('flamer', 0, 0);
    expect(w.until(() => e.current.reach?.flame?.on === true, 4)).toBe(true);
    expect(reachMoves((cb) => w.manager.forEach(cb))[0]?.phase).toBe('flame');
    expect(w.until(() => w.log.playerHits.length > 0, 1)).toBe(true);
    const fireHit = w.log.playerHits.find((h) => h.tags.includes('#fire'))!;
    expect(fireHit).toBeDefined();
    expect(JSON.stringify(fireHit.statuses)).toContain('burning');
    w.seconds(0.2);
    expect(w.statuses.has(w.player, 'burning')).toBe(true);
    expect(w.statuses.remaining(w.player, 'burning')).toBeGreaterThan(2.5);
    // Po zakończeniu serii podpalenie tyka jeszcze do końca 3 s.
    const ticksBefore = w.log.playerHits.filter((h) =>
      h.tags.includes('#status'),
    ).length;
    w.until(() => e.current.reach?.flame?.on === false, 4);
    const left = w.statuses.remaining(w.player, 'burning');
    // Gracz wychodzi poza zasięg stożka (ogień nie podtrzymuje podpalenia).
    w.teleportPlayer(0, w.position.y, 40);
    w.seconds(left + 0.2);
    expect(w.statuses.has(w.player, 'burning')).toBe(false);
    const ticks = w.log.playerHits.filter((h) =>
      h.tags.includes('#status'),
    ).length;
    expect(ticks - ticksBefore).toBeGreaterThanOrEqual(Math.floor(left / 0.5));

    // Ściana między nimi: ogień nie przechodzi.
    const wall = setup({ playerZ: 5.5, wallZ: 2.8 });
    const f = wall.spawn('flamer', 0, 0);
    wall.seconds(3);
    expect(wall.log.playerHits).toHaveLength(0);
    expect(f.current.reach?.flame).toBeDefined();
  });

  it('nie strzela poza zasięgiem 7 m (podchodzi)', () => {
    const w = setup({ playerZ: 14 });
    const e = w.spawn('flamer', 0, 0);
    w.seconds(0.4);
    expect(e.current.reach?.flame?.on).toBe(false);
    expect(w.log.playerHits).toHaveLength(0);
  });
});

describe('Łapacz: sieć', () => {
  it('zapowiedź 0,5 s, sieć po łuku, unieruchomienie 1,5 s; cooldown 8 s', () => {
    const w = setup({ playerZ: 9 });
    const apply = vi.spyOn(w.control, 'apply');
    const e = w.spawn('netter', 0, 0);
    expect(w.until(() => e.current.reach?.net?.windup === true, 4)).toBe(true);
    expect(reachMoves((cb) => w.manager.forEach(cb))[0]?.phase).toBe(
      'netWindup',
    );
    let flew = false;
    expect(
      w.until(() => {
        if (e.current.reach?.net?.flight) flew = true;
        return w.control.has(w.player, 'net');
      }, 3),
    ).toBe(true);
    expect(flew).toBe(true);
    expect(w.stats.get('moveSpeed')).toBe(0);
    const t0 = w.log.time;
    w.until(() => !w.control.has(w.player, 'net'), 3);
    expect(w.log.time - t0).toBeGreaterThan(1.3);
    expect(w.log.time - t0).toBeLessThan(1.6);
    expect(w.stats.get('moveSpeed')).toBe(5);
    expect(apply).toHaveBeenCalledTimes(1);
    // Nie rzuca ponownie przed końcem 8 s od serii.
    w.seconds(5);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('cios wręcz przecina sieć natychmiast; gracz w ruchu bokiem unika sieci', () => {
    const w = setup({ playerZ: 9 });
    const e = w.spawn('netter', 0, 0);
    w.until(() => w.control.has(w.player, 'net'), 6);
    expect(w.control.has(w.player, 'net')).toBe(true);
    w.bus.emit('melee_swing', { attacker: w.player, stage: 1 });
    expect(w.control.has(w.player, 'net')).toBe(false);
    expect(w.stats.get('moveSpeed')).toBe(5);
    expect(e.current.state).not.toBe('dead');

    // Uskok w bok w chwili rzutu: sieć leci w zamrożony punkt i chybia.
    const dodge = setup({ playerZ: 9 });
    const g = dodge.spawn('netter', 0, 0);
    dodge.until(() => g.current.reach?.net?.flight !== undefined, 6);
    dodge.teleportPlayer(4, dodge.position.y, dodge.position.z);
    dodge.seconds(1.2);
    expect(dodge.control.has(dodge.player, 'net')).toBe(false);
  });

  it('poza zasięgiem 5–12 m nie rzuca', () => {
    const w = setup({ playerZ: 20 });
    const apply = vi.spyOn(w.control, 'apply');
    w.spawn('netter', 0, 0);
    w.seconds(0.3);
    expect(apply).not.toHaveBeenCalled();
  });
});

describe('typy snapshotów', () => {
  it('Enemy ma pola mechanik tylko tam, gdzie trzeba', () => {
    const w = setup({ playerZ: 50 });
    const a: Enemy = w.spawn('assaulter', 0, 0);
    expect(a.current.reach).toBeUndefined();
  });
});
