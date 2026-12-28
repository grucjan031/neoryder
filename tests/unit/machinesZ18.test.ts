import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { StatusSystem } from '../../src/combat/status/statusSystem';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EnemyManager } from '../../src/enemies/manager';
import { enemySchema } from '../../src/enemies/enemySchema';
import { beamHits } from '../../src/enemies/beam';
import { pickHopPoint } from '../../src/enemies/hop';
import { RadiatorSet } from '../../src/enemies/radiators';
import { SwarmCoordinator } from '../../src/enemies/swarm';
import type { Enemy, EnemyDependencies } from '../../src/enemies/types';
import { clearWorld } from '../../src/enemies/tactics';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import swarmling from '../../src/data/enemies/swarmling.json';
import swarmNest from '../../src/data/enemies/swarmNest.json';
import spider from '../../src/data/enemies/spider.json';
import sentinelMech from '../../src/data/enemies/sentinelMech.json';
import laserTurret from '../../src/data/enemies/laserTurret.json';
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
  playerX?: number;
  playerZ?: number;
  /** Wysokość kapsuły gracza i jej środek (kucnięcie: 1,0 i 0,5). */
  height?: number;
  centerY?: number;
  /** Ściana poprzeczna na z = wallZ (osłona). */
  wallZ?: number;
}

function setup(options: Options = {}) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const ctx = { bus, rng: new Rng('z18'), tuning: settings };
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  const worldGroups = interactionGroups(CollisionGroup.World, 0xffff);
  world.createCollider(
    ColliderDesc.cuboid(80, 0.5, 80)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(worldGroups),
  );
  if (options.wallZ !== undefined)
    world.createCollider(
      ColliderDesc.cuboid(10, 2, 0.25)
        .setTranslation(0, 2, options.wallZ)
        .setCollisionGroups(worldGroups),
    );
  const player = entities.create('player', 'player');
  const height = options.height ?? 1.8;
  let position = {
    x: options.playerX ?? 0,
    y: options.centerY ?? height / 2,
    z: options.playerZ ?? 10,
  };
  const body = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(
      position.x,
      position.y,
      position.z,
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
  damage.register(player, new Health(() => 100000));
  let playerHeight = height;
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
  const manager = new EnemyManager(ctx, {
    world,
    entities,
    damage,
    hurtboxes,
    projectiles,
    statuses,
    getTarget: () => ({
      id: player,
      position,
      velocity: { x: 0, y: 0, z: 0 },
      height: playerHeight,
    }),
  });
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const hits: { amount: number; tags: readonly string[] }[] = [];
  bus.on('damage_dealt', (e) => {
    if (e.target === player) hits.push({ amount: e.amount, tags: e.tags });
  });
  const steps = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      damage.step(SIM_DT);
      statuses.step(SIM_DT);
      manager.step(SIM_DT);
      projectiles.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
    }
  };
  const all = (): Enemy[] => {
    const list: Enemy[] = [];
    manager.forEach((enemy) => list.push(enemy));
    return list;
  };
  const byDef = (id: string): Enemy[] =>
    all().filter((enemy) => enemy.definition.id === id && !enemy.removed);
  return {
    bus,
    world,
    entities,
    damage,
    hurtboxes,
    statuses,
    manager,
    player,
    hits,
    steps,
    all,
    byDef,
    move(x: number, z: number, h = playerHeight, y = h / 2): void {
      playerHeight = h;
      position = { x, y, z };
    },
    deps: { world } as unknown as EnemyDependencies,
    spawn: (id: string, x = 0, z = 0) => {
      const enemy = manager.spawn(id, { x, y: 0.05, z });
      world.step();
      return enemy;
    },
  };
}

describe('dane (B-Z18)', () => {
  it('pięć wrogów przechodzi schemat; bloki są związane z właściwymi archetypami', () => {
    for (const raw of [swarmling, swarmNest, spider, sentinelMech, laserTurret])
      expect(enemySchema.safeParse(raw).success, raw.id).toBe(true);
    expect(enemySchema.parse(swarmNest).swarm?.maxAttackers).toBe(2);
    expect(enemySchema.parse(spider).hop?.minRangeM).toBe(4);
    expect(enemySchema.parse(spider).hop?.maxRangeM).toBe(10);
    expect(enemySchema.parse(sentinelMech).salvo?.count).toBe(3);
    expect(enemySchema.parse(sentinelMech).salvo?.everyS).toBe(8);
    expect(enemySchema.parse(sentinelMech).radiators?.multiplier).toBe(2.5);
    expect(enemySchema.parse(sentinelMech).radiators?.overheatS).toBe(4);
    expect(enemySchema.parse(sentinelMech).radiators?.overheatDamageMult).toBe(
      1.5,
    );
    expect(enemySchema.parse(laserTurret).beam?.sweepDegS).toBe(35);
    expect(enemySchema.parse(laserTurret).telegraphS).toBeCloseTo(0.8);
    expect(enemySchema.parse(laserTurret).beam?.onS).toBe(4);
    expect(enemySchema.parse(laserTurret).cooldownS).toBe(2);
    expect(
      enemySchema.safeParse({ ...spider, kind: 'drone' }).success,
      'hop tylko dla gunner',
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...laserTurret, kind: 'turret' }).success,
      'beam tylko dla beamTurret',
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...swarmNest, swarm: undefined }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({
        ...sentinelMech,
        radiators: undefined,
        salvo: sentinelMech.salvo,
      }).success,
    ).toBe(true);
    expect(
      enemySchema.safeParse({ ...sentinelMech, salvo: undefined }).success,
      'chłodnice opisane razem z salwą',
    ).toBe(false);
  });

  it('pule Bulwaru i fale areny zawierają maszyny; Mech to elita ograniczona do 1 na falę', () => {
    const pools = JSON.stringify(bulwar);
    for (const id of ['swarmNest', 'spider', 'laserTurret', 'sentinelMech'])
      expect(pools).toContain(`"${id}"`);
    expect(JSON.stringify(arena)).toContain('"sentinelMech"');
    expect(sentinelMech.elite).toBe(true);
    expect(sentinelMech.maxPerWave).toBe(1);
    expect(sentinelMech.threatCost).toBeGreaterThanOrEqual(6);
    for (const wave of arena.waves)
      expect(
        wave.groups
          .filter((g) => g.enemy === 'sentinelMech')
          .reduce((n, g) => n + g.count, 0),
      ).toBeLessThanOrEqual(1);
    expect(swarmling.bossMinion).toBe(true);
  });
});

describe('rój (#41)', () => {
  it('gniazdo to jeden wpis (threatCost grupy), a każda z 6–8 kul to osobny wróg z 6 HP', () => {
    const c = setup();
    const nest = c.spawn('swarmNest');
    const members = c.byDef('swarmling');
    expect(members.length).toBeGreaterThanOrEqual(6);
    expect(members.length).toBeLessThanOrEqual(8);
    expect(new Set(members.map((m) => m.id)).size).toBe(members.length);
    for (const m of members) {
      expect(c.damage.health(m.id)?.max).toBe(6);
      expect(m.id).not.toBe(nest.id);
    }
    expect(c.damage.health(nest.id)).toBeUndefined();
    expect(nest.definition.threatCost).toBe(3);
    expect(c.all()).toHaveLength(members.length + 1);
  });

  it('koordynator oddaje najwyżej dwa sloty naraz i zwalnia je po `end` i `forget`', () => {
    const swarm = new SwarmCoordinator();
    swarm.register(100, 2);
    for (const id of [1, 2, 3]) swarm.join(100, id);
    expect(swarm.begin(1)).toBe(true);
    expect(swarm.begin(2)).toBe(true);
    expect(swarm.begin(3)).toBe(false);
    expect(swarm.begin(1)).toBe(true);
    expect(swarm.attackers(100)).toBe(2);
    swarm.end(1);
    expect(swarm.begin(3)).toBe(true);
    swarm.forget(2);
    expect(swarm.attackers(100)).toBe(1);
    expect(swarm.begin(999)).toBe(true);
  });

  it('w symulacji atakują naprzemiennie: nigdy więcej niż 2 naraz, ale kolejno więcej kul', () => {
    const c = setup({ playerZ: 6 });
    c.spawn('swarmNest');
    const members = c.byDef('swarmling');
    let most = 0;
    const attackers = new Set<number>();
    for (let i = 0; i < 900; i++) {
      c.steps();
      const now = members.filter(
        (m) => m.current.state === 'aim' || m.current.state === 'burst',
      );
      most = Math.max(most, now.length);
      for (const m of now) attackers.add(m.id);
    }
    expect(most).toBe(2);
    expect(attackers.size).toBeGreaterThan(2);
    expect(c.hits.length).toBeGreaterThan(0);
    for (const hit of c.hits) expect(hit.amount).toBeLessThanOrEqual(4.001);
  });

  it('EMP (status jammed) wyłącza wszystkie kule: opadają, nie strzelają, po zakłóceniu wracają', () => {
    const c = setup({ playerZ: 6 });
    c.spawn('swarmNest');
    const members = c.byDef('swarmling');
    c.steps(120);
    for (const m of members)
      expect(m.current.position.y, 'przed EMP wiszą').toBeGreaterThan(0.8);
    for (const m of members)
      c.statuses.apply(m.id, { id: 'jammed', durationS: 2 }, c.player);
    let shooting = 0;
    for (let i = 0; i < 90; i++) {
      c.steps();
      for (const m of members)
        if (m.current.state === 'aim' || m.current.state === 'burst')
          shooting++;
    }
    for (const m of members) {
      expect(m.current.state).toBe('stunned');
      expect(m.current.machine?.downed).toBe(true);
      expect(m.current.position.y).toBeLessThan(0.35);
    }
    expect(shooting).toBe(0);
    c.steps(240);
    for (const m of members) {
      expect(m.current.machine?.downed).toBe(false);
      expect(m.current.state).not.toBe('stunned');
      expect(m.current.position.y).toBeGreaterThan(0.8);
    }
  });

  it('gniazdo ginie (enemy_killed) dopiero po ostatniej kuli, raz, i liczy się jako jeden wróg fali', () => {
    const c = setup();
    const nest = c.spawn('swarmNest');
    const killed: number[] = [];
    c.bus.on('enemy_killed', ({ id }) => killed.push(id));
    const members = c.byDef('swarmling');
    for (const m of members.slice(0, -1))
      c.damage.deal(m.id, { source: c.player, amount: 99, tags: ['#gun'] });
    c.steps(5);
    expect(killed).not.toContain(nest.id);
    expect(nest.removed).toBe(false);
    c.damage.deal(members.at(-1)!.id, {
      source: c.player,
      amount: 99,
      tags: ['#gun'],
    });
    c.steps(5);
    expect(killed.filter((id) => id === nest.id)).toEqual([nest.id]);
    expect(nest.removed).toBe(true);
  });
});

describe('pająk (#43)', () => {
  it('punkt skoku leży 4–10 m od startu, za osłoną, gdy ta jest; nie ląduje przy graczu', () => {
    const c = setup({ wallZ: 4 });
    const hop = enemySchema.parse(spider).hop!;
    const target = { x: 0, y: 0.9, z: 12 };
    for (let seed = 0; seed < 12; seed++) {
      const choice = pickHopPoint(
        c.deps,
        new Rng(`hop${seed}`),
        hop,
        { x: 0, y: 0, z: 0 },
        target,
        18,
        0.78,
      );
      expect(choice).not.toBeNull();
      const d = Math.hypot(choice!.point.x, choice!.point.z);
      expect(d).toBeGreaterThanOrEqual(hop.minRangeM - 1e-6);
      expect(d).toBeLessThanOrEqual(hop.maxRangeM + 1e-6);
      expect(choice!.covered).toBe(true);
      expect(
        clearWorld(c.deps, { ...choice!.point, y: 0.78 }, target),
        'punkt jest zasłonięty przed celem',
      ).toBe(false);
      expect(
        Math.hypot(choice!.point.x - target.x, choice!.point.z - target.z),
      ).toBeGreaterThanOrEqual(2.5);
    }
  });

  it('ląduje na faktycznym podłożu, także wyższym niż miejsce startu', () => {
    const c = setup({ playerZ: 30 });
    // Posadzka podniesiona o 0,5 m wszędzie poza miejscem startu.
    for (const [x, z] of [
      [0, 12],
      [0, -12],
      [12, 0],
      [-12, 0],
    ] as const)
      c.deps.world.createCollider(
        ColliderDesc.cuboid(x ? 9.5 : 30, 0.25, z ? 9.5 : 30)
          .setTranslation(x, 0.25, z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
    c.deps.world.step();
    for (let seed = 0; seed < 12; seed++) {
      const choice = pickHopPoint(
        c.deps,
        new Rng(`rampa${seed}`),
        enemySchema.parse(spider).hop!,
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0.9, z: 14 },
        30,
        0.78,
      );
      expect(choice!.point.y).toBeGreaterThanOrEqual(0.5);
      expect(choice!.point.y).toBeLessThan(0.6);
    }
  });

  it('skacze łukiem co kilka sekund: przysiad, lot do wybranego punktu, bezbronność po lądowaniu', () => {
    const c = setup({ playerZ: 12 });
    const enemy = c.spawn('spider');
    const phases: string[] = [];
    let landing: { x: number; z: number } | null = null;
    let from: { x: number; z: number } | null = null;
    let apex = 0;
    let hops = 0;
    for (let i = 0; i < 60 * 12; i++) {
      c.steps();
      const move = enemy.current.move;
      if (move?.kind !== 'hop') continue;
      if (phases.at(-1) !== move.phase) {
        phases.push(move.phase);
        if (move.phase === 'windup') {
          hops++;
          from = { ...enemy.current.position };
        }
        if (move.phase === 'recover') landing = { ...enemy.current.position };
      }
      if (move.phase === 'air') {
        apex = Math.max(apex, enemy.current.position.y);
      }
      if (move.phase === 'windup') {
        expect(enemy.current.state).toBe('telegraph');
        landing = null;
      }
      if (move.phase === 'recover' && landing) {
        expect(
          Math.hypot(landing.x - move.to!.x, landing.z - move.to!.z),
        ).toBeLessThan(0.05);
        const run = Math.hypot(move.to!.x - from!.x, move.to!.z - from!.z);
        expect(run).toBeGreaterThanOrEqual(3.5);
        expect(run).toBeLessThanOrEqual(10.5);
      }
    }
    expect(hops).toBeGreaterThanOrEqual(2);
    expect(hops).toBeLessThanOrEqual(5);
    expect(phases.slice(0, 3)).toEqual(['windup', 'air', 'recover']);
    expect(apex).toBeGreaterThan(1.1);
    expect(apex).toBeLessThan(1.6);
  });

  it('odwłok (×1,8) to słaby punkt, nogi i korpus (×0,6) przyjmują mniej', () => {
    const c = setup();
    const enemy = c.spawn('spider');
    const boxes = [...c.hurtboxes.values()].filter(
      (box) => box.entity === enemy.id,
    );
    expect(boxes.map((box) => box.multiplier).sort()).toEqual([0.6, 1.8]);
    expect(boxes.find((box) => box.multiplier === 1.8)?.headshot).toBe(true);
  });
});

describe('mech-strażnik (#44)', () => {
  const back = (index: number) => ({
    x: index === 0 ? -0.4 : 0.4,
    y: 2.2,
    z: -0.62,
  });

  it('chłodnice na plecach mnożą obrażenia ×2,5, trafienie z przodu — ×1', () => {
    const c = setup();
    const mech = c.spawn('sentinelMech');
    c.manager.frozen = true;
    const events: { weak?: boolean; amount: number }[] = [];
    c.bus.on('damage_dealt', (e) => {
      if (e.target === mech.id)
        events.push({
          ...(e.weakPoint ? { weak: true } : {}),
          amount: e.amount,
        });
    });
    const shot = (point: { x: number; y: number; z: number }) =>
      c.damage.deal(mech.id, {
        source: c.player,
        amount: 10,
        tags: ['#gun'],
        point,
        dir: { x: 0, y: 0, z: 1 },
      });
    expect(shot({ x: 0, y: 1.8, z: 0.8 })).toBeCloseTo(10);
    expect(shot(back(0))).toBeCloseTo(25);
    expect(events.at(-1)?.weak).toBe(true);
    expect(events[0]?.weak).toBeUndefined();
  });

  it('zniszczenie obu chłodnic przegrzewa Mecha: 4 s ogłuszenia i ×1,5 obrażeń', () => {
    const c = setup();
    const mech = c.spawn('sentinelMech');
    c.manager.frozen = true;
    const stunned: number[] = [];
    c.bus.on('enemy_stunned', ({ id, durationS }) => {
      if (id === mech.id) stunned.push(durationS);
    });
    const hit = (point: { x: number; y: number; z: number }) =>
      c.damage.deal(mech.id, {
        source: c.player,
        amount: 10,
        tags: ['#gun'],
        point,
        dir: { x: 0, y: 0, z: 1 },
      });
    for (let i = 0; i < 4; i++) hit(back(0));
    expect(mech.current.state).not.toBe('stunned');
    for (let i = 0; i < 4; i++) hit(back(1));
    expect(stunned).toEqual([4]);
    expect(mech.current.state).toBe('stunned');
    c.damage.health(mech.id)!.heal(200);
    // Z przodu w przegrzaniu: ×1,5; zniszczona chłodnica już nie daje ×2,5, tylko przegrzanie.
    expect(hit({ x: 0, y: 1.8, z: 0.8 })).toBeCloseTo(15);
    expect(hit(back(0))).toBeCloseTo(15);
    c.manager.frozen = false;
    c.steps(60 * 3.7);
    expect(mech.current.state).toBe('stunned');
    expect(mech.current.machine?.radiators?.alive).toEqual([false, false]);
    c.steps(60 * 0.6);
    expect(mech.current.state).not.toBe('stunned');
    expect(hit({ x: 0, y: 1.8, z: 0.8 })).toBeCloseTo(10);
  });

  it('chłodnica ma własne HP: trafienia obok niej nie odejmują, zniszczona gaśnie w snapshotcie', () => {
    const set = new RadiatorSet(enemySchema.parse(sentinelMech).radiators!);
    const pose = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
    expect(set.hit(pose, { x: 0, y: 1, z: 1 })).toBe(-1);
    expect(set.hit(pose, back(1))).toBe(1);
    expect(set.damage(1, 30)).toBe(false);
    expect(set.hp[1]).toBe(10);
    expect(set.damage(1, 30)).toBe(false);
    expect(set.alive()).toEqual([true, false]);
    expect(set.hit(pose, back(1))).toBe(-1);
    expect(set.damage(0, 100)).toBe(true);
    expect(set.allDown).toBe(true);
    expect(set.overheatS).toBe(4);
    expect(set.damage(0, 100)).toBe(false);
    // Obrócony Mech: plecy w drugą stronę.
    const turned = new RadiatorSet(enemySchema.parse(sentinelMech).radiators!);
    expect(
      turned.hit(
        { position: { x: 0, y: 0, z: 0 }, yaw: Math.PI },
        {
          x: 0.4,
          y: 2.2,
          z: 0.62,
        },
      ),
    ).toBe(0);
  });

  it('salwa: trzy namierzane rakiety jedna po drugiej po zapowiedzi, co ok. 8 s; karabin między salwami', () => {
    const c = setup({ playerZ: 14 });
    const mech = c.spawn('sentinelMech');
    const launches: number[] = [];
    const seen = new Set<number>();
    const telegraphs: number[] = [];
    c.bus.on('enemy_telegraph', ({ id, durationS }) => {
      if (id === mech.id) telegraphs.push(durationS);
    });
    let salvoAim = false;
    for (let i = 0; i < 60 * 22; i++) {
      c.steps();
      if (mech.current.machine?.radiators?.salvo) salvoAim = true;
      for (const item of c.manager.ordnance.items)
        if (item.kind === 'rocket' && !seen.has(item.id)) {
          seen.add(item.id);
          launches.push(i / 60);
        }
    }
    expect(salvoAim).toBe(true);
    expect(telegraphs).toContain(1);
    expect(launches.length).toBeGreaterThanOrEqual(6);
    // Pierwsza salwa: 3 rakiety w odstępach spacingS (0,45 s), druga ≥ ~8 s później.
    expect(launches[1]! - launches[0]!).toBeCloseTo(0.45, 1);
    expect(launches[2]! - launches[1]!).toBeCloseTo(0.45, 1);
    expect(launches[3]! - launches[0]!).toBeGreaterThanOrEqual(7.5);
    expect(c.hits.some((hit) => hit.tags.includes('#gun'))).toBe(true);
  });

  it('korpus ×1, kokpit ×1,4 (hurtboxy z danych)', () => {
    const c = setup();
    const mech = c.spawn('sentinelMech');
    const boxes = [...c.hurtboxes.values()].filter(
      (box) => box.entity === mech.id,
    );
    expect(boxes.map((box) => box.multiplier).sort()).toEqual([1, 1.4]);
  });
});

describe('wieżyczka laserowa (#46)', () => {
  const beam = enemySchema.parse(laserTurret).beam!;

  it('wiązka rani tylko przy styku z kapsułą: kucnięcie i ślizg pod nią (kapsuła 1,0 m) = 0, skok nad nią = 0', () => {
    const origin = { x: 0, y: beam.heightM, z: 0 };
    const hit = (h: number, y: number, x = 0) =>
      beamHits(origin, 0, 20, beam.radiusM, {
        position: { x, y, z: 8 },
        height: h,
        radius: tuning.player.capsuleRadius,
      });
    expect(hit(1.8, 0.9)).toBe(true);
    expect(
      hit(
        tuning.player.slideCapsuleHeight,
        tuning.player.slideCapsuleHeight / 2,
      ),
    ).toBe(false);
    expect(hit(tuning.player.slideCapsuleHeight, 0.5)).toBe(false);
    expect(hit(1.8, 2.6)).toBe(false);
    expect(hit(1.8, 0.9, 1.2)).toBe(false);
    expect(
      beamHits(origin, 0, 5, beam.radiusM, {
        position: { x: 0, y: 0.9, z: 8 },
        height: 1.8,
        radius: 0.35,
      }),
    ).toBe(false);
  });

  it('zapowiedź 0,8 s bez obrażeń, potem wiązka; po 4 s przegrzanie 2 s bez wiązki', () => {
    const c = setup({ playerZ: 8 });
    const turret = c.spawn('laserTurret');
    const log: { state: string; at: number; hits: number }[] = [];
    let last = '';
    for (let i = 0; i < 60 * 14; i++) {
      c.steps();
      if (turret.current.state !== last) {
        last = turret.current.state;
        log.push({ state: last, at: i / 60, hits: c.hits.length });
      }
    }
    const find = (state: string, n = 0) =>
      log.filter((entry) => entry.state === state)[n]!;
    const aim = find('aim');
    const burst = find('burst');
    const cooldown = find('cooldown');
    expect(burst.at - aim.at).toBeCloseTo(0.8, 1);
    expect(burst.hits - aim.hits, 'w zapowiedzi brak obrażeń').toBe(0);
    expect(cooldown.at - burst.at).toBeCloseTo(4, 1);
    expect(cooldown.hits).toBeGreaterThan(burst.hits);
    for (const hit of c.hits) {
      expect(hit.amount).toBeCloseTo(8);
      expect(hit.tags).toContain('#laser');
    }
    const next = log.find((_entry, i) => i > log.indexOf(cooldown))!;
    expect(next.at - cooldown.at).toBeCloseTo(2, 1);
    expect(next.hits, 'w przegrzaniu brak obrażeń').toBe(cooldown.hits);
    expect(turret.current.machine?.beam).toBeDefined();
  });

  it('kucający gracz stojący na linii wiązki nie dostaje obrażeń przez cały cykl', () => {
    const standing = setup({ playerZ: 8 });
    const t1 = standing.spawn('laserTurret');
    const crouched = setup({
      playerZ: 8,
      height: tuning.player.slideCapsuleHeight,
    });
    const t2 = crouched.spawn('laserTurret');
    let beamed = 0;
    for (let i = 0; i < 60 * 8; i++) {
      standing.steps();
      crouched.steps();
      if (t2.current.state === 'burst') beamed++;
    }
    expect(t1.current.machine).toBeDefined();
    expect(beamed).toBeGreaterThan(60 * 3);
    expect(standing.hits.length).toBeGreaterThanOrEqual(8);
    expect(crouched.hits).toHaveLength(0);
  });

  it('obrót wiązki ograniczony do sweepDegS, z opóźnieniem za graczem', () => {
    const c = setup({ playerZ: 8 });
    const turret = c.spawn('laserTurret');
    for (let i = 0; i < 60 * 6 && turret.current.state !== 'burst'; i++)
      c.steps();
    expect(turret.current.state).toBe('burst');
    const before = turret.current.yaw;
    c.move(8, 0);
    let maxRate = 0;
    let previous = turret.current.yaw;
    let lagged = false;
    for (let i = 0; i < 60 * 3; i++) {
      c.steps();
      const delta = Math.atan2(
        Math.sin(turret.current.yaw - previous),
        Math.cos(turret.current.yaw - previous),
      );
      maxRate = Math.max(maxRate, Math.abs(delta) / SIM_DT);
      previous = turret.current.yaw;
      // Po 0,2 s gracz jest już o 90° bokiem, a wiązka wciąż daleko od niego.
      if (i === 12 && Math.abs(turret.current.yaw - Math.PI / 2) > 0.6)
        lagged = true;
    }
    expect((maxRate * 180) / Math.PI).toBeLessThanOrEqual(beam.sweepDegS + 0.5);
    expect(lagged).toBe(true);
    expect(Math.abs(turret.current.yaw - before)).toBeGreaterThan(0.4);
  });

  it('bez linii strzału (ściana) wieżyczka nie zapala wiązki i nie rani gracza za osłoną', () => {
    const c = setup({ playerZ: 12, wallZ: 5 });
    const turret = c.spawn('laserTurret');
    c.steps(60 * 5);
    expect(turret.current.state).not.toBe('burst');
    expect(turret.current.machine?.beam?.on ?? false).toBe(false);
    expect(c.hits).toHaveLength(0);
  });

  it('soczewka (×2) i korpus mają osobne hurtboxy', () => {
    const c = setup();
    const turret = c.spawn('laserTurret');
    const boxes = [...c.hurtboxes.values()].filter(
      (box) => box.entity === turret.id,
    );
    expect(boxes.map((box) => box.multiplier).sort()).toEqual([1, 2]);
  });
});
