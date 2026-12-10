import { describe, expect, it, vi } from 'vitest';
import { Civilian, type CivilianSnapshot } from '../../src/civilians/civilian';
import {
  civilianDefinitions,
  civilianSchema,
  type CivilianTemper,
} from '../../src/civilians/civilianSchema';
import { CivilianPopulation } from '../../src/civilians/population';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import roomData from '../../src/data/scenes/scientistTest.json';
import scientist from '../../src/data/civilians/scientist.json';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { buildFloorNavigation } from '../../src/allies/squadPresenter';
import { inmateReaction } from '../../src/render/inmateMotion';
import { roomDefinitions } from '../../src/world/rooms';
import { loadRoom } from '../../src/world/roomSchema';

const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const def = civilianDefinitions.get('scientist')!;
const t = tuning.civilians;

function person(
  temper: CivilianTemper,
  env: { spot?: Vec3 | null; yaw?: number | null; blocked?: boolean } = {},
) {
  const sight = { clear: true };
  const panicked = vi.fn();
  const civilian = new Civilian(
    1,
    def,
    v(0, 0),
    0,
    0,
    new Health(() => def.maxHealth),
    new Stats({ maxHealth: def.maxHealth, moveSpeed: def.fleeSpeedMps }),
    t,
    {
      visible: () => sight.clear,
      reserve: () => (env.spot === undefined ? v(0, -6) : env.spot),
      next: (_from, to) => to,
      move: (from, d) =>
        env.blocked
          ? from
          : { x: from.x + d.x, y: from.y + d.y, z: from.z + d.z },
      proneYaw: (_p, yaw) => (env.yaw === undefined ? yaw : env.yaw),
      panicked,
    },
    temper,
  );
  const run = (seconds: number, player: Vec3 | null) => {
    for (let i = 0; i < seconds * 60; i++) civilian.step(SIM_DT, player);
    return civilian.current;
  };
  return { civilian, sight, panicked, run };
}

describe('cywile — reakcje', () => {
  it('po strzale odwraca się do źródła, a dopiero potem działa', () => {
    const { civilian, panicked, run } = person('flee');
    civilian.alarm(v(20, 0), false);
    civilian.alarm(v(20, 0), false);
    expect(panicked).toHaveBeenCalledTimes(1);
    run(0.2, null);
    expect(civilian.current.state).toBe('startled');
    expect(civilian.current.yaw).toBeGreaterThan(1);
    expect(run(3, null).state).toBe('crouching');
  });

  it('unosi ręce przy graczu, obraca się za nim, a po jego zniknięciu ucieka', () => {
    const { civilian, sight, run } = person('surrender');
    expect(run(1, v(0, 6)).state).toBe('surrendering');
    expect(civilian.motion.clip).toBe('Hands_Up_Loop');
    run(1, v(6, 0));
    expect(civilian.current.yaw).toBeCloseTo(Math.PI / 2, 1);
    expect(civilian.current.position).toEqual(v(0, 0));
    sight.clear = false;
    expect(run(8, v(6, 0)).state).toBe('crouching');
  });

  it('strzał tuż obok kładzie na ziemię osobę z rękami w górze', () => {
    const { civilian, run } = person('surrender');
    run(1, v(0, 6));
    civilian.alarm(v(0, 6), true);
    expect(run(0.1, v(0, 6)).state).toBe('prone');
    expect(Math.abs(civilian.current.yaw)).toBeCloseTo(Math.PI, 5);
    expect(civilian.motion.clip).toBe('Prone_Loop');
  });

  it('leży, dopóki padają strzały albo gracz stoi obok, potem biegnie do kryjówki', () => {
    const { civilian, sight, run } = person('prone');
    civilian.alarm(v(0, 20), false);
    expect(run(1, null).state).toBe('prone');
    expect(run(20, v(0, 3)).state).toBe('prone');
    sight.clear = false;
    run(t.proneCalmS * 0.6, v(0, 3));
    civilian.alarm(v(0, 20), false);
    expect(run(t.proneCalmS * 0.6, v(0, 3)).state).toBe('prone');
    expect(run(t.proneCalmS + 4, v(0, 3)).state).toBe('crouching');
  });

  it('bez kryjówki, miejsca do leżenia lub drogi kuca zamiast biec w miejscu', () => {
    const nowhere = person('flee', { spot: null });
    expect(nowhere.run(2, v(0, 5)).state).toBe('crouching');
    expect(nowhere.civilian.motion.clip).toBe('Cower_Loop');
    expect(person('prone', { yaw: null }).run(2, v(0, 5)).state).toBe(
      'crouching',
    );
    expect(person('flee', { blocked: true }).run(3, v(0, 5)).state).toBe(
      'crouching',
    );
  });

  it('wagi usposobienia mają domyślne wartości i odrzucają same zera', () => {
    expect(civilianSchema.parse(scientist).reactions.flee).toBeGreaterThan(0);
    expect(
      civilianSchema.safeParse({
        ...scientist,
        reactions: { flee: 0, surrender: 0, prone: 0 },
      }).success,
    ).toBe(false);
  });

  it('więźniowie w celach reagują oprócz leżących i martwych', () => {
    for (const inmate of roomDefinitions.get('run14')!.inmates!) {
      const clip = inmateReaction(inmate, 0.3);
      if (inmate.pose === 'dead' || inmate.pose === 'rest')
        expect(clip).toBeNull();
      else expect(clip).not.toBeNull();
    }
  });
});

describe('cywile — słuch w pokoju', () => {
  async function setup() {
    const rapier = await initPhysics();
    const world = new rapier.World({ x: 0, y: tuning.physics.gravity, z: 0 });
    const room = loadRoom(roomData);
    for (const { size, position: p } of room.blocks)
      world.createCollider(
        rapier.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
          .setTranslation(p.x, p.y, p.z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
    const bus = new EventBus(),
      entities = new EntityRegistry(bus),
      hurtboxes = new Hurtboxes();
    const damage = new DamageSystem(bus, entities);
    const playerId = entities.create('player', 'player');
    const enemyId = entities.create('gunner', 'enemy');
    const navigation = buildFloorNavigation(room, tuning)!;
    const civilians = new CivilianPopulation(
      {
        ctx: { bus, rng: new Rng('hearing'), tuning },
        rapier,
        world,
        entities,
        damage,
        hurtboxes,
        playerId,
        navigation: () => navigation,
        positionOf: (id) => (id === enemyId ? v(0, -9) : null),
      },
      room,
    );
    world.step();
    const dispose = () => {
      civilians.dispose();
      world.free();
    };
    const step = (n: number, player: Vec3 | null) => {
      for (let i = 0; i < n; i++) {
        civilians.step(SIM_DT, player);
        world.step();
      }
      return civilians.snapshots() as CivilianSnapshot[];
    };
    return { bus, damage, playerId, enemyId, civilians, step, dispose };
  }

  it('reagują na strzał wroga i wybuch, a bez hałasu stoją', async () => {
    for (const noise of ['shot', 'blast'] as const) {
      const p = await setup();
      try {
        expect(p.step(30, null).every((s) => s.state === 'idle')).toBe(true);
        if (noise === 'shot')
          p.bus.emit('projectile_spawned', {
            id: 99,
            owner: p.enemyId,
            team: 'enemy',
          });
        else
          p.bus.emit('explosion', {
            point: v(0, -9),
            radiusM: 3,
            owner: p.enemyId,
            tags: [],
          });
        expect(p.step(2, null).every((s) => s.state !== 'idle')).toBe(true);
      } finally {
        p.dispose();
      }
    }
  });

  it('leżącego trafia pocisk na wysokości ciała, a nie tułowia stojącej osoby', async () => {
    const p = await setup();
    try {
      p.civilians.forEachPose((c) => {
        c.current.temper = 'prone';
        c.alarm(v(0, 9), false);
      });
      const lying = p.step(90, null).filter((s) => s.state === 'prone');
      expect(lying.length).toBeGreaterThan(0);
      for (const target of p.civilians.targets())
        if (lying.some((s) => s.id === target.id))
          expect(target.position.y).toBeLessThan(0.3);
    } finally {
      p.dispose();
    }
  });

  it('ranna osoba i świadkowie reagują, choć wcześniej nic nie widzieli', async () => {
    const p = await setup();
    try {
      p.step(1, v(0, 60));
      const [first] = p.civilians.snapshots();
      p.damage.deal(first!.id, {
        source: p.playerId,
        amount: 5,
        tags: ['#gun'],
      });
      expect(p.step(1, null)[0]!.state).toBe('startled');
    } finally {
      p.dispose();
    }
  });
});
