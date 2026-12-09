import { afterEach, beforeAll, describe, expect, it } from 'vitest';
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
import { EnemyManager } from '../../src/enemies/manager';
import { Bastion, hitsEmitter, inFront } from '../../src/enemies/bastion';
import { MarkTracker } from '../../src/enemies/marking';
import { inNullZone } from '../../src/enemies/nullZone';
import { AbsorbTank } from '../../src/enemies/absorb';
import { zoneMoves } from '../../src/enemies/zoneQuery';
import { PlayerEnergy } from '../../src/combat/powers/energy';
import { PowerBase } from '../../src/combat/powers/power';
import type { PowerDefinition } from '../../src/combat/powers/powerSchema';
import type { Enemy } from '../../src/enemies/types';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { baselineProfile } from './difficultyHarness';
import colossus from '../../src/data/enemies/colossus.json';
import bastion from '../../src/data/enemies/bastion.json';
import spotter from '../../src/data/enemies/spotter.json';
import jammer from '../../src/data/enemies/jammer.json';
import absorber from '../../src/data/enemies/absorber.json';
import broodMother from '../../src/data/enemies/broodMother.json';
import bulwar from '../../src/data/sectors/bulwar.json';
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
    { bus, rng: new Rng('z20'), tuning: settings },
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
    projectiles,
    world,
    ordnance: manager.ordnance,
  };
}

const planar = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe('dane i schemat (B-Z20)', () => {
  it('sześć plików przechodzi schemat i ma blok mechaniki', () => {
    expect(enemySchema.parse(colossus).throw?.cooldownS).toBe(6);
    expect(enemySchema.parse(bastion).barrier?.emitter.hp).toBe(30);
    expect(enemySchema.parse(bastion).barrier?.downS).toBe(8);
    expect(enemySchema.parse(spotter).mark?.lockS).toBe(1.2);
    expect(enemySchema.parse(jammer).nullZone?.radiusM).toBe(6);
    expect(enemySchema.parse(absorber).absorb?.idleReleaseS).toBe(2);
    expect(enemySchema.parse(broodMother).splitOnDeath?.count).toBe(3);
  });

  it('schemat: mechaniki na właściwych archetypach i wykluczają się', () => {
    expect(
      enemySchema.safeParse({ ...spotter, barrier: bastion.barrier }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...jammer, absorb: absorber.absorb }).success,
    ).toBe(true);
    expect(
      enemySchema.safeParse({ ...bastion, mark: spotter.mark }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...bastion, kind: 'assaulter' }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({
        ...colossus,
        throw: { ...colossus.throw, minRangeM: 30 },
      }).success,
    ).toBe(false);
  });

  it('pule Bulwaru i fale areny zawierają wszystkich sześciu', () => {
    const ids = [
      'colossus',
      'bastion',
      'spotter',
      'jammer',
      'absorber',
      'broodMother',
    ];
    for (const id of ids)
      expect(Object.hasOwn(bulwar.threat.pools.elite, id), id).toBe(true);
    for (const id of ids.filter((x) => x !== 'colossus'))
      expect(Object.hasOwn(bulwar.threat.pools.combat, id), id).toBe(true);
    const inWaves = new Set(
      arena.waves.flatMap((w) => w.groups.map((g) => g.enemy)),
    );
    for (const id of ids) expect(inWaves.has(id), id).toBe(true);
  });
});

describe('Kolos: rzut po łuku', () => {
  it('zapowiedź 1 s, skrzynia leci łukiem i wybucha w promieniu 2,5 m', () => {
    const w = setup({ playerZ: 12 });
    const e = w.spawn('colossus', 0, 0);
    let windup = false;
    expect(
      w.until(() => {
        const m = e.current.move;
        if (m?.kind === 'throw') windup = true;
        return w.ordnance.items.length > 0;
      }, 8),
    ).toBe(true);
    expect(windup).toBe(true);
    const item = w.ordnance.items[0]!;
    expect(item.crateM).toBeCloseTo(colossus.throw.crateM, 5);
    let peak = 0;
    while (w.ordnance.items.length > 0 && w.log.time < 20) {
      for (const i of w.ordnance.items) peak = Math.max(peak, i.position.y);
      w.steps();
    }
    expect(peak).toBeGreaterThan(2);
    w.seconds(0.3);
    expect(w.log.playerHits.some((h) => h.tags.includes('#explosion'))).toBe(
      true,
    );
  });
});

describe('Bastion: bariera', () => {
  const params = enemySchema.parse(bastion).barrier!;
  const blocked = (
    w: ReturnType<typeof setup>,
    from: { x: number; z: number },
  ): boolean => {
    const dx = 0 - from.x;
    const dz = 1.5 - from.z;
    const len = Math.hypot(dx, dz);
    const ray = new rapier.Ray(
      { x: from.x, y: 1.4, z: from.z },
      { x: dx / len, y: 0, z: dz / len },
    );
    return !!w.world.castRay(
      ray,
      len + 4,
      true,
      undefined,
      interactionGroups(
        CollisionGroup.PlayerProjectile,
        CollisionGroup.BulletBlocker,
      ),
    );
  };

  it('blokuje pociski gracza z przodu, nie z boku ani z tyłu', () => {
    const w = setup();
    const b = new Bastion(w.world, params);
    cleanup.push(() => b.dispose());
    const pose = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
    const front = { x: 0, y: 0.95, z: 10 };
    b.step(SIM_DT, pose, front);
    w.world.step();
    expect(b.active).toBe(true);
    expect(blocked(w, front)).toBe(true);
    const side = { x: 10, y: 0.95, z: 0 };
    b.step(SIM_DT, pose, side);
    w.world.step();
    expect(b.active).toBe(false);
    expect(blocked(w, side)).toBe(false);
    const back = { x: 0, y: 0.95, z: -10 };
    b.step(SIM_DT, pose, back);
    w.world.step();
    expect(b.active).toBe(false);
    expect(inFront(pose, back, params.frontDeg)).toBe(false);
  });

  it('emiter na plecach: zniszczony zdejmuje barierę na 8 s, potem wraca', () => {
    const w = setup();
    const b = new Bastion(w.world, params);
    cleanup.push(() => b.dispose());
    const pose = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
    const player = { x: 0, y: 0.95, z: 10 };
    const spot = {
      x: params.emitter.x,
      y: params.emitter.y,
      z: params.emitter.z,
    };
    expect(hitsEmitter(pose, params, spot)).toBe(true);
    expect(b.hit(pose, { x: 5, y: 1, z: 5 }, 100)).toBe(false);
    expect(b.hit(pose, spot, params.emitter.hp - 1)).toBe(false);
    expect(b.hit(pose, spot, 5)).toBe(true);
    b.step(SIM_DT, pose, player);
    w.world.step();
    expect(b.active).toBe(false);
    expect(b.downS).toBeGreaterThan(7.9);
    for (let i = 0; i < 7.9 / SIM_DT; i++) b.step(SIM_DT, pose, player);
    expect(b.active).toBe(false);
    for (let i = 0; i < 0.3 / SIM_DT; i++) b.step(SIM_DT, pose, player);
    w.world.step();
    expect(b.active).toBe(true);
    expect(b.emitterHealth).toBe(1);
  });

  it('rozbłysk: trafienie w łuk bariery jest zapamiętane i wygasa, trafienie obok nie', () => {
    const w = setup();
    const b = new Bastion(w.world, params);
    cleanup.push(() => b.dispose());
    const pose = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
    expect(b.flash(pose, { x: 0, y: 1, z: params.standoffM })).toBe(false);
    b.step(SIM_DT, pose, { x: 0, y: 0.95, z: 10 });
    expect(b.flash(pose, { x: 0.5, y: 1, z: params.standoffM })).toBe(true);
    expect(b.flash(pose, { x: 0, y: 1, z: 6 })).toBe(false);
    expect(b.flash(pose, { x: 6, y: 1, z: params.standoffM })).toBe(false);
    expect(b.hits).toHaveLength(1);
    for (let i = 0; i < 0.7 / SIM_DT; i++)
      b.step(SIM_DT, pose, { x: 0, y: 0.95, z: 10 });
    expect(b.hits).toHaveLength(0);
  });

  it('wróg w świecie publikuje strefę bariery w zapytaniu enemyMoves', () => {
    const w = setup({ playerZ: 10 });
    const e = w.spawn('bastion', 0, 0);
    w.seconds(0.5);
    expect(e.current.zone?.barrier).toBeDefined();
    const moves = zoneMoves((cb) => w.manager.forEach(cb));
    expect(moves.some((m) => m.phase === 'barrier')).toBe(true);
    expect(moves.some((m) => m.phase === 'emitter')).toBe(true);
  });
});

describe('Znacznik: oznaczenie laserem', () => {
  it('tracker: blokada po 1,2 s ciągłego kontaktu, utrata kontaktu zeruje', () => {
    const t = new MarkTracker(enemySchema.parse(spotter).mark!);
    let fired = false;
    for (let i = 0; i < 1.1 / SIM_DT; i++) fired ||= t.step(SIM_DT, true);
    expect(fired).toBe(false);
    for (let i = 0; i < 0.2 / SIM_DT; i++) fired ||= t.step(SIM_DT, true);
    expect(fired).toBe(true);
    t.step(SIM_DT, false);
    expect(t.contactS).toBe(0);
  });

  it('oznaczony gracz dostaje ×1,3 i status wygasa po 5 s od utraty linii wzroku', () => {
    const w = setup({ playerZ: 14 });
    const e = w.spawn('spotter', 0, 0);
    let first = 0;
    expect(
      w.until(() => {
        if (first === 0 && w.statuses.has(w.player, 'spotted'))
          first = w.log.time;
        return first > 0;
      }, 6),
    ).toBe(true);
    expect(first).toBeGreaterThan(1.1);
    const plain = setup({ playerZ: 14 });
    w.damage.deal(w.player, { source: null, amount: 10, tags: ['t'] });
    plain.damage.deal(plain.player, { source: null, amount: 10, tags: ['t'] });
    const marked = w.log.playerHits.at(-1)!.amount;
    const normal = plain.log.playerHits.at(-1)!.amount;
    expect(marked / normal).toBeCloseTo(1.3, 2);
    // Utrata linii wzroku: gracz za ścianą, status zanika w ciągu 5 s.
    w.teleportPlayer(0, 0.95, 40);
    e.current.position.z = 0;
    expect(w.until(() => !w.statuses.has(w.player, 'spotted'), 6)).toBe(true);
  });

  it('zasłonięty ścianą Znacznik nie oznacza', () => {
    const w = setup({ playerZ: 14, wallZ: 7 });
    w.spawn('spotter', 0, 0);
    w.seconds(4);
    expect(w.statuses.has(w.player, 'spotted')).toBe(false);
  });
});

describe('Zagłuszacz: strefa bez mocy', () => {
  it('geometria strefy: kopuła 6 m, wysokość 3 m', () => {
    const z = enemySchema.parse(jammer).nullZone!;
    const c = { x: 0, y: 0, z: 0 };
    expect(inNullZone(z, c, { x: 5.5, y: 0.95, z: 0 }, 1.8)).toBe(true);
    expect(inNullZone(z, c, { x: 6.5, y: 0.95, z: 0 }, 1.8)).toBe(false);
  });

  it('w strefie status jammed, poza strefą go nie ma', () => {
    const inside = setup({ playerZ: 3 });
    inside.spawn('jammer', 0, 0);
    inside.seconds(0.3);
    expect(inside.statuses.has(inside.player, 'jammed')).toBe(true);
    const outside = setup({ playerZ: 20 });
    const j = outside.spawn('jammer', 0, 0);
    outside.steps(5);
    expect(j.current.zone?.nullZone?.inside).toBe(false);
    expect(outside.statuses.has(outside.player, 'jammed')).toBe(false);
  });

  it('moc w strefie jest odmowna bez zużycia energii, poza strefą działa', () => {
    class Probe extends PowerBase {
      casts = 0;
      protected activate(): number {
        this.casts++;
        return 1;
      }
      protected stepEffect(): void {}
      protected resetEffect(): void {}
    }
    const run = (playerZ: number) => {
      const w = setup({ playerZ });
      w.spawn('jammer', 0, 0);
      w.seconds(0.3);
      const stats = new Stats({ maxEnergy: 100, energyRegen: 0 });
      const energy = new PlayerEnergy(w.player, stats, w.bus, tuning);
      const denied: string[] = [];
      w.bus.on('power_denied', (e) => denied.push(e.reason));
      const power = new Probe(
        { id: 'probe', cost: 30 } as unknown as PowerDefinition,
        {
          owner: w.player,
          bus: w.bus,
          tuning,
          damage: w.damage,
          energy,
          aim: () => ({ origin: w.position, dir: { x: 0, y: 0, z: -1 } }),
          targets: () => [],
          castWall: () => null,
          statuses: w.statuses,
        },
      );
      power.use();
      return { power, energy, denied };
    };
    const inZone = run(3);
    expect(inZone.denied).toEqual(['jammed']);
    expect(inZone.energy.current).toBe(100);
    expect(inZone.power.casts).toBe(0);
    const away = run(20);
    expect(away.denied).toEqual([]);
    expect(away.energy.current).toBe(70);
    expect(away.power.casts).toBe(1);
  });
});

describe('Pochłaniacz: zbiornik', () => {
  const params = enemySchema.parse(absorber).absorb!;
  const shot = (amount: number, tags: string[]) => ({
    source: 1,
    amount,
    tags,
    point: { x: 0, y: 1, z: 0 },
  });

  it('pochłania pociski gracza (obrażenia 0), ostrze przechodzi i rozładowuje', () => {
    const tank = new AbsorbTank(params);
    expect(tank.guard(shot(20, ['#gun']) as never, true)).toBe(0);
    expect(tank.charge).toBe(20);
    expect(tank.guard(shot(20, ['#gun']) as never, false)).toBe(1);
    expect(tank.guard(shot(15, ['#melee']) as never, true)).toBe(1);
    expect(tank.charge).toBe(0);
  });

  it('wybuch po limicie ładunku i po 2 s przerwy; obrażenia rosną z ładunkiem', () => {
    const full = new AbsorbTank(params);
    full.guard(shot(params.chargeCap, ['#gun']) as never, true);
    expect(full.due).toBe(true);
    expect(full.blastDamage()).toBe(params.maxDamage);
    const idle = new AbsorbTank(params);
    idle.guard(shot(20, ['#gun']) as never, true);
    expect(idle.due).toBe(false);
    for (let i = 0; i < 1.9 / SIM_DT; i++) idle.step(SIM_DT);
    expect(idle.due).toBe(false);
    for (let i = 0; i < 0.2 / SIM_DT; i++) idle.step(SIM_DT);
    expect(idle.due).toBe(true);
    expect(idle.blastDamage()).toBeCloseTo(20 * params.damagePerCharge, 5);
    idle.discharge();
    expect(idle.charge).toBe(0);
    expect(idle.due).toBe(false);
  });

  it('w świecie: strzał gracza nie rani wroga i ładuje zbiornik, wybuch rani gracza', () => {
    const w = setup({ playerZ: 2.5 });
    const e = w.spawn('absorber', 0, 0);
    w.seconds(0.2);
    const before = w.hp(e.id).current;
    w.damage.deal(e.id, { source: w.player, amount: 20, tags: ['#gun'] });
    expect(w.hp(e.id).current).toBe(before);
    expect(e.current.zone?.absorb).toBeDefined();
    expect(w.until(() => e.current.move?.kind === 'release', 4)).toBe(true);
    expect(
      w.until(
        () => w.log.playerHits.some((h) => h.tags.includes('#explosion')),
        2,
      ),
    ).toBe(true);
  });
});

describe('Matka roju: rozpad', () => {
  it('po śmierci powstają 3 Pełzacze w łuku wokół niej', () => {
    const w = setup({ playerZ: 8 });
    const e = w.spawn('broodMother', 0, 0);
    w.seconds(0.2);
    const before = new Set<Enemy>();
    w.manager.forEach((x) => before.add(x));
    w.hit(e.id, 1e6);
    w.seconds(0.2);
    const crawlers: Enemy[] = [];
    w.manager.forEach((x) => {
      if (x.definition.id === 'crawler' && !before.has(x)) crawlers.push(x);
    });
    expect(crawlers).toHaveLength(3);
    for (const c of crawlers)
      expect(planar(c.current.position, e.current.position)).toBeLessThan(3);
    w.seconds(1);
    let again = 0;
    w.manager.forEach((x) => {
      if (x.definition.id === 'crawler') again++;
    });
    expect(again).toBe(3);
  });
});
