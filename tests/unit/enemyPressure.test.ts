import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { EnemyDirector } from '../../src/enemies/director';
import { EnemyManager } from '../../src/enemies/manager';
import { enemyDefinitions } from '../../src/enemies/registry';
import { StrandedWatch } from '../../src/enemies/stranded';
import { leadPoint } from '../../src/enemies/tactics';
import type { Enemy } from '../../src/enemies/types';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { difficulties } from '../../src/world/difficulty';
import {
  scaledCounts,
  scaledMaxAlive,
  WaveDirector,
  type WavesDefinition,
} from '../../src/world/waves';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

const directorConfig = {
  attackTokens: 4,
  shotTokens: 4,
  maxHoldS: 6,
  reassignS: 0.5,
  probeHeightM: 1,
  slots: {
    melee: { count: 8, offsetDeg: 0 },
    shot: { count: 8, offsetDeg: 0 },
  },
};

function arena() {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const world = new rapier.World({ x: 0, y: -20, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(80, 0.5, 80)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const player = entities.create('player', 'player');
  const target = { x: 0, y: 0.9, z: 0 };
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const manager = new EnemyManager(
    { bus, rng: new Rng('nacisk'), tuning },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      getTarget: () => ({ id: player, position: target }),
    },
  );
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      damage.step(SIM_DT);
      manager.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
    }
  };
  const wall = (at: Vec3, half: Vec3) => {
    world.createCollider(
      ColliderDesc.cuboid(half.x, half.y, half.z)
        .setTranslation(at.x, at.y, at.z)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    world.step();
  };
  return { manager, target, step, wall };
}

describe('zazębianie fal i skala liczby wrogów', () => {
  const def: WavesDefinition = {
    id: 't',
    firstBreakS: 0,
    breakS: 1,
    overlapAlive: 1,
    maxAlive: 8,
    minSpawnDistance: 0,
    spawnPoints: [{ x: 0, z: 0 }],
    waves: [
      { spawnIntervalS: 0.1, groups: [{ enemy: 'a', count: 3 }] },
      { spawnIntervalS: 0.1, groups: [{ enemy: 'b', count: 2 }] },
    ],
  };
  function run(patch: Partial<WavesDefinition> = {}) {
    const bus = new EventBus();
    const ids: EntityId[] = [];
    const log: string[] = [];
    bus.on('wave_started', ({ wave, count }) => log.push(`s${wave}:${count}`));
    bus.on('wave_cleared', ({ wave }) => log.push(`c${wave}`));
    bus.on('wave_last_kill', ({ wave }) => log.push(`k${wave}`));
    const waves = new WaveDirector(
      { ...def, ...patch },
      {
        spawn: () => {
          ids.push(ids.length + 1);
          return ids.length;
        },
        playerPosition: () => ({ x: 0, y: 0, z: 0 }),
      },
      bus,
      new Rng('f'),
    );
    waves.start();
    return {
      log,
      ids,
      waves,
      kill: (id: EntityId) =>
        bus.emit('enemy_killed', { id, killer: null, tags: [] }),
      seconds: (s: number) => {
        for (let i = 0; i < Math.round(s / SIM_DT); i++) waves.step(SIM_DT);
      },
    };
  }

  it('następna fala wchodzi przy niedobitkach i licznik je obejmuje', () => {
    const t = run();
    t.seconds(0.5);
    t.kill(1);
    t.seconds(2);
    expect(t.log).toEqual(['s1:3']);
    t.kill(2);
    t.seconds(1.2);
    expect(t.log).toEqual(['s1:3', 'c1', 's2:3']);
    t.seconds(0.5);
    // Ostatnia fala czeka na śmierć wszystkich, także niedobitka z pierwszej.
    t.kill(4);
    t.kill(5);
    expect(t.log.at(-1)).toBe('s2:3');
    t.kill(3);
    expect(t.log.slice(-2)).toEqual(['k2', 'c2']);
  });

  it('bez zazębiania fala czeka na ostatniego wroga i pełną przerwę', () => {
    const t = run({ overlapAlive: 0 });
    t.seconds(0.5);
    t.kill(1);
    t.kill(2);
    t.seconds(5);
    expect(t.log).toEqual(['s1:3']);
    t.kill(3);
    t.seconds(0.9);
    expect(t.log).toEqual(['s1:3', 'k1', 'c1']);
    t.seconds(0.2);
    expect(t.log.at(-1)).toBe('s2:2');
  });

  it('ułamki przechodzą między grupami, a jednostki z limitem na falę nie rosną', () => {
    const groups = ['assaulter', 'gunner', 'drone', 'monk'].map((enemy) => ({
      enemy,
      count: 1,
    }));
    const sum = (counts: number[]) => counts.reduce((a, b) => a + b, 0);
    expect(scaledCounts(groups, 'normal')).toEqual([1, 1, 1, 1]);
    expect(sum(scaledCounts(groups, 'hard'))).toBe(
      Math.floor(4 * difficulties.hard.count + 0.5),
    );
    const limited = [...enemyDefinitions.values()].find(
      (d) => d.maxPerWave !== undefined,
    )!;
    expect(
      scaledCounts([{ enemy: limited.id, count: 1 }], 'nightmare'),
    ).toEqual([1]);
    expect(scaledMaxAlive(8, 'normal')).toBe(8);
    expect(scaledMaxAlive(8, 'hard')).toBeGreaterThan(8);
  });
});

describe('uczciwość: ataki spoza kadru', () => {
  it('spoza kadru atakuje naraz jeden wróg, a przed graczem obowiązują zwykłe tokeny', () => {
    const at = new Map<EntityId, Vec3>([
      [1, { x: 0, y: 0, z: 5 }],
      [2, { x: 1, y: 0, z: 5 }],
      [3, { x: 0, y: 0, z: -5 }],
      [4, { x: 1, y: 0, z: -5 }],
    ]);
    const director = new EnemyDirector(
      new EventBus(),
      directorConfig,
      {
        // yaw 0 = gracz patrzy w -z.
        target: () => ({ id: 0, position: { x: 0, y: 0, z: 0 }, yaw: 0 }),
        position: (id) => at.get(id) ?? null,
      },
      {
        profile: difficulties.hard,
        rng: new Rng('tyl'),
        tuning: tuning.enemies,
      },
    );
    expect(director.requestToken(1, 'melee')).toBe(true);
    expect(director.requestToken(2, 'melee')).toBe(false);
    expect(director.requestToken(3, 'melee')).toBe(true);
    expect(director.requestToken(4, 'shot')).toBe(true);
    director.releaseToken(1);
    expect(director.requestToken(2, 'melee')).toBe(true);
    director.dispose();
  });

  it('wyprzedzenie strzału rośnie z trudnością i ma sufit czasu', () => {
    const origin = { x: 0, y: 1, z: 0 };
    const target = { x: 0, y: 1, z: 10 };
    const aim = (id: keyof typeof difficulties, speed = 20) =>
      leadPoint(
        {
          difficulty: difficulties[id],
          getTarget: () => ({
            id: 1,
            position: target,
            velocity: { x: 6, y: 0, z: 0 },
          }),
        } as unknown as Parameters<typeof leadPoint>[0],
        origin,
        target,
        speed,
        0.8,
      ).x;
    expect(aim('easy')).toBe(0);
    expect(aim('normal')).toBeLessThan(aim('hard'));
    expect(aim('hard')).toBeLessThan(aim('nightmare'));
    expect(aim('hard')).toBeCloseTo(6 * 0.5 * difficulties.hard.lead);
    expect(aim('hard', 1)).toBeCloseTo(6 * 0.8 * difficulties.hard.lead);
  });
});

describe('wypad wroga wręcz', () => {
  it('zaczyna zapowiedź z dystansu wypadu i dosięga cofającego się gracza', () => {
    const { manager, target, step } = arena();
    const enemy = manager.spawn('assaulter', { x: 0, y: 0, z: 8 });
    const lunge = enemyDefinitions.get('assaulter')!.lunge!;
    for (let i = 0; i < 600 && enemy.current.state !== 'telegraph'; i++) step();
    const gap = () => Math.abs(enemy.current.position.z - target.z);
    expect(gap()).toBeGreaterThan(enemy.definition.attackRange);
    expect(gap()).toBeLessThanOrEqual(lunge.rangeM + 0.01);
    for (let i = 0; i < 120 && enemy.current.state !== 'swing'; i++) {
      target.z -= 1.5 * SIM_DT;
      step();
    }
    expect(enemy.current.state).toBe('swing');
    for (let i = 0; i < 60 && enemy.current.state === 'swing'; i++) step();
    expect(gap()).toBeLessThanOrEqual(enemy.definition.attackRange);
  });
});

describe('gracz na meblu', () => {
  /** Trasa kończy się przy meblu: nawigacja stale podaje węzeł pośredni. */
  const attacks = (kind: string, feetY: number) => {
    const { manager, target, step } = arena();
    target.y = feetY + 0.9;
    const enemy = manager.spawn(kind, { x: 0, y: 0, z: 1.4 });
    enemy.routeToPlayer = true;
    for (let i = 0; i < 180; i++) {
      enemy.moveGoal = { x: 0.2, y: 0, z: 1.2 };
      enemy.moveGoalFinal = false;
      step();
      if (enemy.current.state === 'telegraph') return true;
    }
    return false;
  };
  it('stół ani skrzynia nie chronią przed ciosem, a piętro wyżej tak', () => {
    for (const kind of ['assaulter', 'shielder']) {
      expect(attacks(kind, 0.95)).toBe(true);
      expect(attacks(kind, 2.6)).toBe(false);
    }
  });
});

describe('gracz blisko, ale za ścianą', () => {
  it('Truciciel i Sygnalista idą trasą, zamiast się cofać w głąb kąta', () => {
    for (const kind of ['poisoner', 'signaler']) {
      const { manager, step, wall } = arena();
      wall({ x: 0, y: 2, z: 4 }, { x: 3, y: 2, z: 0.3 });
      const enemy = manager.spawn(kind, { x: 0, y: 0, z: 7 });
      enemy.routeToPlayer = true;
      for (let i = 0; i < 90; i++) {
        enemy.moveGoal = { x: 5, y: 0, z: 7 };
        enemy.moveGoalFinal = false;
        step();
      }
      expect(enemy.current.position.x).toBeGreaterThan(2);
      expect(enemy.current.position.z).toBeCloseTo(7, 0);
    }
  });
});

describe('dron w niskim pokoju', () => {
  it('pojawia się i lata pod stropem, a nie na dachu', () => {
    const { manager, step, wall } = arena();
    const ceiling = 2.8;
    wall({ x: 0, y: ceiling + 0.2, z: 0 }, { x: 20, y: 0.2, z: 20 });
    for (const kind of ['drone', 'hacker', 'shieldDrone']) {
      const enemy = manager.spawn(kind, { x: 3, y: 0, z: 6 });
      expect(enemy.current.position.y).toBeLessThan(ceiling);
      step(60);
      expect(enemy.current.position.y).toBeLessThan(ceiling);
      expect(enemy.current.position.y).toBeGreaterThan(0.5);
      enemy.moveTo!({ x: -3, y: 0, z: 6 });
      expect(enemy.current.position.y).toBeLessThan(ceiling);
    }
  });

  it('punkt spawnu w ścianie po strop nie wynosi go na dach', () => {
    const { manager, wall } = arena();
    const ceiling = 2.9;
    wall({ x: 0, y: ceiling + 0.15, z: 0 }, { x: 20, y: 0.15, z: 20 });
    wall({ x: 1.7, y: ceiling / 2, z: 7 }, { x: 0.2, y: ceiling / 2, z: 4 });
    const { position } = manager.spawn('drone', { x: 1.7, y: 0, z: 7 }).current;
    expect(position.y).toBeLessThan(ceiling);
    expect(position.y).toBeGreaterThan(0);
  });
});

describe('dobieg', () => {
  it('daleki wróg przyspiesza, a przy graczu wraca do kroku walki', () => {
    const { manager, step } = arena();
    const enemy = manager.spawn('assaulter', { x: 0, y: 0, z: 40 });
    const base = enemy.stats!.get('moveSpeed');
    enemy.routeToPlayer = true;
    step();
    expect(enemy.stats!.get('moveSpeed')).toBeCloseTo(
      base * tuning.enemies.hurry.scale,
    );
    let steps = 0;
    while (
      enemy.current.position.z > tuning.enemies.hurry.untilM - 0.5 &&
      steps++ < 1200
    )
      step();
    expect(enemy.stats!.get('moveSpeed')).toBeCloseTo(base);
  });
});

describe('siatka bezpieczeństwa zaklinowanych', () => {
  const t = tuning.enemies.stranded;
  function watch(hidden = true) {
    const moves: Vec3[] = [];
    const enemy = {
      id: 7,
      removed: false,
      routeToPlayer: true,
      definition: { kind: 'gunner' },
      current: { position: { x: 0, y: 0, z: 0 }, state: 'reposition' },
      moveTo: (to: Vec3) => moves.push(to),
    } as unknown as Enemy;
    const stranded = new StrandedWatch(t, {
      hidden: () => hidden,
      place: () => ({ x: 9, y: 0, z: 9 }),
      bottomY: -10,
    });
    return {
      enemy,
      moves,
      seconds: (s: number) => {
        for (let i = 0; i < s / SIM_DT; i++)
          stranded.step(SIM_DT, { forEach: (cb) => cb(enemy) });
      },
    };
  }

  it('przestawia wroga dopiero po postoju, a ruch zeruje licznik', () => {
    const w = watch();
    w.seconds(t.afterS - 1);
    expect(w.moves).toHaveLength(0);
    w.enemy.current.position.x = 3;
    w.seconds(t.afterS - 1);
    expect(w.moves).toHaveLength(0);
    w.seconds(3);
    expect(w.moves).toEqual([{ x: 9, y: 0, z: 9 }]);
  });

  it('wróg, który wypadł pod mapę, wraca od razu, także bez trasy do gracza', () => {
    const w = watch(false);
    w.enemy.routeToPlayer = false;
    w.enemy.current.position.y = -4;
    w.seconds(2);
    expect(w.moves).toHaveLength(0);
    w.enemy.current.position.y = -40;
    w.seconds(t.checkS + 0.1);
    expect(w.moves[0]).toEqual({ x: 9, y: 0, z: 9 });
  });

  it('nie rusza wroga na oczach gracza', () => {
    const w = watch(false);
    w.seconds(t.afterS * 3);
    expect(w.moves).toHaveLength(0);
  });
});
