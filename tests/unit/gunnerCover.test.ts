import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ColliderDesc,
  Ray,
  RigidBodyDesc,
  type World,
} from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import {
  buildCoverMap,
  type RoomBlock,
} from '../../src/enemies/cover/coverMap';
import { directorConfigSchema } from '../../src/enemies/director';
import { EnemyManager } from '../../src/enemies/manager';
import type { Enemy } from '../../src/enemies/types';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { difficulties } from '../../src/world/difficulty';
import aiTest from '../../src/data/scenes/aiTest.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

it('Granatnik mieści się przy niskiej osłonie razem z odstępem kontrolera', () => {
  const { manager, step } = setup();
  const enemy = manager.spawn('grenadier', { x: 0, y: 0, z: 6 });
  const map = tuning.enemies.cover.map;
  const body = enemy.definition.body!;
  expect(
    map.capsuleRadiusM + map.wallGapM - body.radius - body.controllerOffset,
  ).toBeCloseTo(0.07);
  step();
  expect(enemy.current.cover?.phase).toBe('travel');
});

it('Rewolwerowiec strzela na zmianę z prawej i lewej lufy', () => {
  const s = setup({ blocks: [floor], map: false });
  const e = s.manager.spawn('pistolero', { x: 0, y: 0, z: 0 });
  const { muzzle, muzzleLeft } = e.definition;
  const spawn = vi.spyOn(s.projectiles, 'spawn');
  const lefts: (boolean | undefined)[] = [];
  for (let i = 0; i < 1200 && lefts.length < 4; i++) {
    s.step();
    if (spawn.mock.calls.length === lefts.length) continue;
    const { position, yaw, shotLeft } = e.current;
    const { origin } = spawn.mock.lastCall![0];
    const dx = origin.x - position.x;
    const dz = origin.z - position.z;
    const from = shotLeft ? muzzleLeft! : muzzle!;
    lefts.push(shotLeft);
    // Ruch w tym samym kroku przesuwa ciało już po strzale.
    expect(Math.cos(yaw) * dx - Math.sin(yaw) * dz).toBeCloseTo(from.x, 0.7);
    expect(origin.y - position.y).toBeCloseTo(from.y, 1);
  }
  expect(lefts).toEqual([false, true, false, true]);
});

const AIM_S = 0.5;

it.each(['pistolero', 'gunner'])(
  '%s wycofuje się za dalszą osłonę bez Sanitariusza',
  (kind) => {
    const s = setup({ director: true, blocks: [floor, crate(3, 3)] });
    const e = s.manager.spawn(kind, { x: 0, y: 0, z: 0 });
    const victim =
      kind === 'gunner' ? s.manager.spawn('warden', { x: -2, y: 0, z: 1 }) : e;
    s.damage.deal(victim.id, {
      source: s.target.id,
      tags: ['#debug'],
      amount: kind === 'gunner' ? 1000 : 22,
    });
    s.step();
    expect(e.current.shaken).toBe(true);
    expect(e.orders?.retreat?.z).toBeGreaterThan(1);
    for (let i = 0; i < 60; i++) s.step();
    expect(e.current.position.z).toBeGreaterThan(0);
  },
);
const loseLeader = (s: ReturnType<typeof setup>): void => {
  const leader = s.manager.spawn('warden', { x: -2, y: 0, z: 9 });
  s.step();
  s.damage.deal(leader.id, {
    source: s.target.id,
    tags: ['#debug'],
    amount: 1000,
  });
  s.step();
};

it('po stracie dowódcy strzelec za osłoną zostaje w niej i strzela dalej', () => {
  const s = setup({ director: true, blocks: [floor, crate(), crate(4, 5)] });
  const e = s.spawn();
  s.until(() => e.current.cover?.phase === 'hide');
  const at = { ...e.current.position };
  loseLeader(s);
  expect(e.current.shaken).toBeFalsy();
  expect(e.current.cover).toBeDefined();
  s.until(() => e.current.cover?.phase === 'peekHold', 6);
  const { x, z } = e.current.position;
  expect(Math.hypot(x - at.x, z - at.z)).toBeLessThan(1);
});

it('wycofujący się strzelec kończy odwrót, gdy dobiegnie do osłony', () => {
  const s = setup({
    director: true,
    coverUse: 0,
    blocks: [floor, crate(0, 1)],
  });
  const e = s.spawn(1.6, 1.5);
  loseLeader(s);
  expect(e.current.shaken).toBe(true);
  s.until(() => !e.current.shaken, tuning.enemies.tactics.regroupS * 0.7);
});

it('za osłoną walczy dalej, gdy tylko pamięta pozycję gracza', () => {
  const s = setup();
  const e = s.spawn();
  s.until(() => e.current.cover?.phase === 'hide');
  Object.assign(s.target, { guessed: true });
  for (let i = 0; i < 30; i++) s.step();
  expect(e.current.cover).toBeDefined();
  Object.assign(s.target, { guessed: false });
  s.until(() => e.current.state === 'aim', 5);
});

it.each(['a', 'b', 'c'])(
  'obejście dostaje strzelec bez osłony, a nie ten, który już za nią siedzi (%s)',
  (seed) => {
    const s = setup({
      seed,
      director: true,
      blocks: [floor, crate(-6), crate(), crate(6)],
    });
    const squad = [-6, 0, 6].map((x) => s.spawn(x));
    let covered = 0;
    for (let i = 0; i < 60 * 60; i++) {
      // Gracz chodzi, więc oddział go nie wypiera.
      s.moveTarget(Math.sin(i / 90) * 6, -9);
      const before = squad.map((e) =>
        e.current.role === 'flank' ? undefined : e.current.cover?.phase,
      );
      s.step();
      expect(s.manager.director!.squad!.camp.leftS).toBe(0);
      squad.forEach((e, k) => {
        if (before[k] !== 'hide') return;
        covered++;
        expect(e.current.role).not.toBe('flank');
      });
    }
    expect(covered).toBeGreaterThan(300);
  },
);

const floor: RoomBlock = {
  position: { x: 0, y: -0.5, z: 0 },
  size: { x: 80, y: 1, z: 80 },
};
const crate = (x = 0, z = 0, width = 2): RoomBlock => ({
  position: { x, y: 0.6, z },
  size: { x: width, y: 1.2, z: 2 },
});

interface Options {
  blocks?: RoomBlock[];
  seed?: string;
  /** false = menedżer bez mapy; mapa i tak nie zmienia świata. */
  map?: boolean;
  director?: boolean;
  coverUse?: number;
  statuses?: Set<string>;
}

function setup(options: Options = {}) {
  const blocks = options.blocks ?? [floor, crate()];
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const ctx = { bus, rng: new Rng(options.seed ?? 'cover'), tuning: settings };
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  for (const b of blocks)
    world.createCollider(
      ColliderDesc.cuboid(b.size.x / 2, b.size.y / 2, b.size.z / 2)
        .setTranslation(b.position.x, b.position.y, b.position.z)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  const player = entities.create('player', 'player');
  const playerBody = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.9, -9),
  );
  const playerCollider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    playerBody,
  );
  hurtboxes.add(player, playerCollider);
  entities.bindCollider(player, playerCollider.handle);
  damage.register(player, new Health(() => 1e9));
  const target = { id: player, position: { x: 0, y: 0.9, z: -9 } };
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const statuses = options.statuses;
  const manager = new EnemyManager(
    ctx,
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      getTarget: () => target,
      ...(statuses
        ? {
            statuses: {
              has: (_: number, id: string) => statuses.has(id),
              remaining: (_: number, id: string) =>
                statuses.has(id) ? 0.5 : 0,
            } as never,
          }
        : {}),
    },
    {
      profile: { ...difficulties.normal, coverUse: options.coverUse ?? 1 },
      ...(options.director
        ? { director: directorConfigSchema.parse(aiTest.director) }
        : {}),
      ...(options.map === false
        ? {}
        : { cover: buildCoverMap(blocks, settings.enemies.cover.map) }),
    },
  );
  const events: string[] = [];
  let time = 0;
  const log: { time: number; type: string; id: number }[] = [];
  bus.on('enemy_telegraph', ({ id }) =>
    log.push({ time, type: 'telegraph', id }),
  );
  bus.on('projectile_spawned', (e) => {
    log.push({ time, type: 'shot', id: e.owner });
    events.push(`shot ${e.owner}`);
  });
  const worldHits: Vec3[] = [];
  bus.on('world_hit', ({ point }) => worldHits.push(point));
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  world.step();
  const step = (): void => {
    time += SIM_DT;
    damage.step(SIM_DT);
    manager.step(SIM_DT);
    world.timestep = SIM_DT;
    world.step();
    projectiles.step(SIM_DT);
  };
  const spawn = (x = 0, z = 6): Enemy => {
    const enemy = manager.spawn('gunner', { x, y: 0, z });
    world.step();
    return enemy;
  };
  const until = (done: () => boolean, maxS = 20): void => {
    for (let i = 0; i < maxS / SIM_DT && !done(); i++) step();
    expect(done()).toBe(true);
  };
  const moveTarget = (x: number, z: number): void => {
    target.position = { x, y: 0.9, z };
    playerBody.setTranslation(target.position, true);
    playerBody.setNextKinematicTranslation(target.position);
    world.step();
  };
  return {
    bus,
    damage,
    hurtboxes,
    world,
    manager,
    projectiles,
    target,
    log,
    events,
    worldHits,
    step,
    spawn,
    until,
    moveTarget,
  };
}

/** Czy promień z oczu gracza w którykolwiek hurtbox wroga trafia go przed ścianą. */
function exposed(
  world: World,
  hurtboxes: Hurtboxes,
  id: number,
  eye: Vec3,
): boolean {
  return [...hurtboxes.values()]
    .filter((box) => box.entity === id)
    .some((box) => {
      const collider = world.getCollider(box.colliderHandle);
      const center = collider.translation();
      const dx = center.x - eye.x,
        dy = center.y - eye.y,
        dz = center.z - eye.z;
      const length = Math.hypot(dx, dy, dz);
      const hit = world.castRay(
        new Ray(eye, { x: dx / length, y: dy / length, z: dz / length }),
        length + 0.5,
        true,
        undefined,
        interactionGroups(
          CollisionGroup.PlayerProjectile,
          CollisionGroup.World | CollisionGroup.Enemy,
        ),
        undefined,
        undefined,
        (c) =>
          hurtboxes.get(c.handle) !== undefined ||
          c.collisionGroups() >>> 16 === CollisionGroup.World,
      );
      return !!hit && hurtboxes.get(hit.collider.handle)?.entity === id;
    });
}
const eye = { x: 0, y: 1.6, z: -9 };
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

describe('Strzelec przy osłonie', () => {
  it('dobiega, chowa się za skrzynią i wystawia tylko przy strzale', () => {
    const s = setup();
    const enemy = s.spawn();
    s.until(
      () =>
        enemy.current.cover?.phase === 'hide' &&
        enemy.current.cover.crouch === 1,
    );
    expect(enemy.current.cover!.height).toBe('low');
    expect(enemy.current.position.z).toBeGreaterThan(1);
    expect(enemy.current.position.z).toBeLessThan(1.8);
    expect(exposed(s.world, s.hurtboxes, enemy.id, eye)).toBe(false);
    s.until(
      () =>
        enemy.current.cover?.phase === 'peekHold' &&
        enemy.current.cover.crouch === 0,
    );
    expect(enemy.current.state).toBe('burst');
    expect(exposed(s.world, s.hurtboxes, enemy.id, eye)).toBe(true);
  });

  it('zapowiada strzał co najmniej aimDuration i nie trafia we własną osłonę', () => {
    const s = setup();
    s.spawn();
    s.until(() => s.log.filter((e) => e.type === 'shot').length >= 9);
    let telegraph = -Infinity;
    let first = true;
    for (const event of s.log) {
      if (event.type === 'telegraph') {
        telegraph = event.time;
        first = true;
      } else if (first) {
        first = false;
        expect(event.time - telegraph).toBeGreaterThanOrEqual(AIM_S - 1e-6);
      }
    }
    for (const hit of s.worldHits) expect(hit.z).toBeLessThan(-1.1);
  });

  it('dwóch Strzelców nie zajmuje jednego punktu', () => {
    const s = setup({ blocks: [floor, crate(0, 0, 4)] });
    const a = s.spawn(-0.5, 6);
    const b = s.spawn(0.5, 6);
    s.until(
      () =>
        a.current.cover?.phase === 'hide' && b.current.cover?.phase === 'hide',
    );
    expect(flat(a.current.position, b.current.position)).toBeGreaterThan(0.7);
  });

  const single = () => {
    // Skrzynia o jednym punkcie od strony wrogów.
    const s = setup({ blocks: [floor, crate(0, 0, 0.8)], director: true });
    const a = s.spawn(0, 6);
    s.until(() => a.current.cover?.phase === 'peekOut');
    expect(s.manager.director!.snapshot().tokens.shot).toContain(a.id);
    return { s, a };
  };
  const takesOver = (s: ReturnType<typeof setup>) => {
    const b = s.spawn(0.2, 6);
    s.until(() => b.current.cover !== undefined, 3);
  };

  it.each(['śmierć', 'ogłuszenie'])('%s zwalnia punkt i token', (kind) => {
    const { s, a } = single();
    s.damage.deal(a.id, {
      source: s.target.id,
      amount: kind === 'śmierć' ? 1000 : 1,
      tags: [],
      ...(kind === 'ogłuszenie' ? { knockback: 100 } : {}),
    });
    expect(a.current.state).toBe(kind === 'śmierć' ? 'dead' : 'stunned');
    expect(s.manager.director!.snapshot().tokens.shot).not.toContain(a.id);
    takesOver(s);
  });

  it('despawnAll zwalnia punkt i token', () => {
    const { s } = single();
    s.manager.despawnAll();
    expect(s.manager.director!.snapshot().tokens.shot).toEqual([]);
    takesOver(s);
  });

  it('zagłuszony porzuca osłonę i się nie wychyla', () => {
    const statuses = new Set<string>();
    const s = setup({ statuses });
    const enemy = s.spawn();
    s.until(() => enemy.current.cover?.phase === 'hide');
    statuses.add('jammed');
    for (let i = 0; i < 120; i++) {
      s.step();
      expect(enemy.current.state).not.toBe('aim');
    }
    expect(enemy.current.cover).toBeUndefined();
  });

  it('zajście z boku wyrzuca go z osłony', () => {
    const s = setup();
    const enemy = s.spawn();
    s.until(() => enemy.current.cover?.phase === 'hide');
    s.moveTarget(0, 10);
    s.until(() => enemy.current.cover?.phase === 'leave', 2);
    // Z tej strony nie ma dokąd uciec prostą drogą: walczy otwarcie, na nogach.
    s.until(() => enemy.current.state === 'aim', 5);
    expect(enemy.current.cover).toBeUndefined();
  });

  it('po maxPeeks wychyleniach zmienia miejsce', () => {
    const s = setup({ blocks: [floor, crate(0, 0, 4)] });
    const enemy = s.spawn();
    s.until(() => enemy.current.cover?.phase === 'hide');
    const from = { ...enemy.current.position };
    let peeks = 0;
    let previous = '';
    let left = false;
    s.until(() => {
      const phase = enemy.current.cover?.phase ?? '';
      if (phase === 'peekOut' && previous !== phase && !left) peeks++;
      left ||= phase === 'leave';
      previous = phase;
      return (
        left && phase === 'hide' && flat(from, enemy.current.position) > 0.5
      );
    }, 30);
    expect(peeks).toBe(tuning.enemies.cover.maxPeeks);
  });

  it('pusta mapa: przebieg jest taki sam jak bez mapy', () => {
    // Ściana bez rogów w zasięgu i za niska na osłonę: mapa pusta, świat identyczny.
    const blocks = [
      floor,
      { position: { x: 0, y: 0.25, z: 0 }, size: { x: 2, y: 0.5, z: 2 } },
    ];
    const run = (map: boolean) => {
      const s = setup({ blocks, map, seed: 'same' });
      const enemies = [s.spawn(-3, 6), s.spawn(3, 6)];
      const trace: unknown[] = [];
      for (let i = 0; i < 600; i++) {
        s.step();
        if (i % 90 === 0)
          s.damage.deal(enemies[0]!.id, {
            source: s.target.id,
            amount: 2,
            tags: [],
          });
        trace.push(enemies.map((e) => structuredClone(e.current)));
      }
      return { trace, log: s.log };
    };
    expect(run(true)).toEqual(run(false));
  });

  it('ten sam seed daje ten sam przebieg', () => {
    const run = () => {
      const s = setup({ blocks: [floor, crate(-2, 0), crate(3, 1)] });
      const enemies = [s.spawn(-2, 7), s.spawn(3, 7)];
      const trace: unknown[] = [];
      for (let i = 0; i < 900; i++) {
        s.step();
        trace.push(enemies.map((e) => structuredClone(e.current)));
      }
      return { trace, log: s.log };
    };
    expect(run()).toEqual(run());
  });

  const crowd = (map: boolean) => {
    const blocks = [floor];
    for (let x = -18; x <= 18; x += 4)
      blocks.push(crate(x, 0), crate(x + 2, 5));
    const s = setup({ blocks, map });
    const enemies = Array.from({ length: 30 }, (_, i) =>
      s.spawn(((i % 10) - 4.5) * 2.5, 8 + Math.floor(i / 10) * 2),
    );
    return { s, enemies };
  };

  it('30 Strzelców przez 20 s: nikt nie utyka i każdy strzela', () => {
    const { s, enemies } = crowd(true);
    const last = enemies.map((e) => ({ ...e.current.position }));
    const still = enemies.map(() => 0);
    let worst = 0;
    for (let i = 0; i < 20 / SIM_DT; i++) {
      s.step();
      enemies.forEach((e, j) => {
        const p = e.current.position;
        const travelling =
          e.current.cover?.phase === 'travel' && flat(p, last[j]!) < 0.005;
        still[j] = travelling ? still[j]! + SIM_DT : 0;
        worst = Math.max(worst, still[j]!);
        last[j] = { ...p };
      });
    }
    expect(worst).toBeLessThanOrEqual(tuning.enemies.cover.travelTimeoutS);
    const shooters = new Set(
      s.log.filter((e) => e.type === 'shot').map((e) => e.id),
    );
    expect(enemies.filter((e) => !shooters.has(e.id))).toEqual([]);
  });

  it('koszt kroku 30 wrogów (pomiar)', () => {
    const median = (map: boolean) => {
      const { s } = crowd(map);
      const times: number[] = [];
      for (let i = 0; i < 600; i++) {
        const start = performance.now();
        s.manager.step(SIM_DT);
        times.push(performance.now() - start);
        s.world.step();
      }
      return times.sort((a, b) => a - b)[300]!;
    };
    const without = median(false);
    const withMap = median(true);
    console.log(
      `krok 30 wrogów: bez mapy ${without.toFixed(3)} ms, z mapą ${withMap.toFixed(3)} ms`,
    );
    expect(withMap).toBeLessThan(without * 3 + 1);
  });
});
