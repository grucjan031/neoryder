import { resolveBlade, bladeSchema } from '../../src/combat/melee/bladeSchema';
import { simulate, enemyDefinitions } from '../../src/balance/simulator';
import { StatusSystem } from '../../src/combat/status';
import { loadoutDefinitions, loadLoadout } from '../../src/progression/loadout';
import {
  isWorkshopOffer,
  unlockIdSchema,
} from '../../src/progression/unlocksSchema';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import type { GameEvents } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import type { Action, InputSnapshot } from '../../src/core/input';
import { SIM_DT } from '../../src/core/loop';
import { ResourcePool } from '../../src/core/resource';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { DamageSystem, Health } from '../../src/combat/damage';
import type { Hurtbox } from '../../src/combat/damage';
import { PlasmaBlade } from '../../src/combat/melee/plasmaBlade';

const input = (
  held: Action[] = [],
  pressed: Action[] = [],
  released: Action[] = [],
): InputSnapshot => ({
  held: new Set(held),
  pressed: new Set(pressed),
  released: new Set(released),
  lookDelta: { x: 0, y: 0 },
});

function setup(id = 'plasmaBlade', xs = [0], direct = 1, wall = Infinity) {
  const t = structuredClone(tuning),
    bus = new EventBus(),
    registry = new EntityRegistry(bus),
    damage = new DamageSystem(bus, registry);
  const player = registry.create('player', 'player');
  const ids = xs.map(() => registry.create('trooper', 'enemy'));
  const enemy = ids[0]!;
  const targets = () => [...ids].reverse();
  const position = (id: number) => ({
    x: xs[ids.indexOf(id)] ?? 0,
    y: 1,
    z: -1,
  });
  const statuses = new StatusSystem(bus, damage, { targets, position });
  for (const id of ids)
    damage.register(id, new Health(() => 1000), {
      stats: new Stats({ damageTaken: 1 }),
    });
  const def = resolveBlade(id);
  const reflect = vi.fn(() => true);
  const boxes: Hurtbox[] = ids
    .slice(0, direct)
    .map((entity) => ({ entity, colliderHandle: 1, multiplier: 1 }));
  const blade = new PlasmaBlade(
    def,
    {
      owner: player,
      team: 'player',
      damage,
      stats: new Stats({}),
      energy: new ResourcePool({ max: () => 100, regenPerS: () => 0 }),
      statuses,
      targets,
      positionOf: position,
      castWall: () => (wall === Infinity ? null : wall),
      dashActive: () => true,
      querySegment: () => boxes,
      queryArc: () => boxes,
      aim: () => ({
        origin: { x: 0, y: 1.6, z: 0 },
        dir: { x: 0, y: 0, z: -1 },
      }),
      projectiles: { reflect, nearestEnemyInCone: () => position(enemy) },
    },
    bus,
    t,
  );
  const log: { type: keyof GameEvents; payload: unknown }[] = [];
  for (const type of [
    'damage_dealt',
    'melee_swing',
    'hitstop',
    'melee_blocked',
  ] as const)
    bus.on(type, (payload) => log.push({ type, payload }));
  const step = (snapshot: InputSnapshot = input(), n = 1) => {
    for (let i = 0; i < n; i++) blade.step(SIM_DT, snapshot);
  };

  const light = () => {
    step(input(['attack'], ['attack']));
    step(input([], [], ['attack']));
    step(input(), 20);
  };
  const heavy = () => {
    step(input(['attack'], ['attack']));
    step(input(['attack']), 60);
    step(input([], [], ['attack']));
    step(input(), 20);
  };
  const dash = () => {
    bus.emit('dash_used', { user: player, dir: { x: 0, y: 0, z: -1 } });
    step(input(['attack'], ['attack']));
  };
  const toss = () => {
    step(input([], ['bladeThrow']));
    step(input(), 100);
  };
  const hits: GameEvents['damage_dealt'][] = [];
  bus.on('damage_dealt', (e) => hits.push(e));
  return {
    ids,
    def,
    enemy,
    player,
    damage,
    statuses,
    bus,
    blade,
    log,
    step,
    light,
    heavy,
    dash,
    toss,
    reflect,
    hits,
    registry,
  };
}
it('HEAD plasma', () => {
  const f = setup();
  for (let i = 0; i < 3; i++) {
    f.step(input(['attack'], ['attack']));
    f.step(input([], [], ['attack']));
    f.step(input(), 20);
  }
  expect(f.log).toMatchInlineSnapshot(`
  [
    {
      "payload": {
        "attacker": 1,
        "stage": 1,
      },
      "type": "melee_swing",
    },
    {
      "payload": {
        "amount": 25,
        "dir": {
          "x": 0,
          "y": 0,
          "z": -1,
        },
        "killed": false,
        "knockback": 1.8,
        "point": {
          "x": 0,
          "y": 1.6,
          "z": -1.32,
        },
        "source": 1,
        "tags": [
          "#melee",
          "#bladeCut",
        ],
        "target": 2,
      },
      "type": "damage_dealt",
    },
    {
      "payload": {
        "ms": 40,
      },
      "type": "hitstop",
    },
    {
      "payload": {
        "attacker": 1,
        "stage": 2,
      },
      "type": "melee_swing",
    },
    {
      "payload": {
        "amount": 25,
        "dir": {
          "x": 0,
          "y": 0,
          "z": -1,
        },
        "killed": false,
        "knockback": 2.2,
        "point": {
          "x": 0,
          "y": 1.6,
          "z": -1.32,
        },
        "source": 1,
        "tags": [
          "#melee",
          "#bladeCut",
        ],
        "target": 2,
      },
      "type": "damage_dealt",
    },
    {
      "payload": {
        "ms": 40,
      },
      "type": "hitstop",
    },
    {
      "payload": {
        "attacker": 1,
        "stage": 3,
      },
      "type": "melee_swing",
    },
    {
      "payload": {
        "amount": 40,
        "dir": {
          "x": 0,
          "y": 0,
          "z": -1,
        },
        "killed": false,
        "knockback": 7,
        "point": {
          "x": 0,
          "y": 1.6,
          "z": -1.44,
        },
        "source": 1,
        "tags": [
          "#melee",
          "#bladeCut",
        ],
        "target": 2,
      },
      "type": "damage_dealt",
    },
    {
      "payload": {
        "ms": 40,
      },
      "type": "hitstop",
    },
  ]
`);
});

for (const [id, status, duration] of [
  ['infernoBlade', 'burning', 3],
  ['voltBlade', 'overload', 4],
] as const) {
  describe(id, () => {
    it('zapis, wymagania i oferta rdzenia zachowują id', () => {
      const key = 'blade:' + id;
      expect(unlockIdSchema.parse(key)).toBe(key);
      expect(isWorkshopOffer('core:slashWave', [key])).toBe(true);
      for (const core of ['slashWave', 'homingMirror']) {
        const loadout = loadLoadout({
          ...loadoutDefinitions.get('blade'),
          blade: id,
          cores: { blade: core },
        });
        expect(loadout).toMatchObject({ blade: id, cores: { blade: core } });
      }
    });
    it('odrzuca niepoprawne kolory i czas statusu', () => {
      const def = resolveBlade(id);
      for (const invalid of [
        { glow: '#000' },
        { onHit: [{ id: status, durationS: 0 }] },
      ]) {
        expect(
          bladeSchema.safeParse({
            ...def,
            element: { ...def.element, ...invalid },
          }).success,
        ).toBe(false);
      }
    });
    it.each(['light', 'heavy', 'dash', 'toss'] as const)(
      '%s przekazuje status',
      (action) => {
        const f = setup(id);
        f[action]();
        if (action !== 'heavy')
          expect(f.statuses.remaining(f.enemy, status)).toBe(duration);
        expect(f.hits.at(-1)?.statuses?.[0]).toMatchObject({
          id: status,
          durationS: duration,
        });
      },
    );
    it('obsługuje oba rdzenie', () => {
      const f = setup(id);
      expect(f.def.upgradeable).toBe(true);
      f.blade.setCore('homingMirror');
      f.step(input(['block'], ['block']));
      expect(
        f.blade.interceptProjectile({
          projectile: 999,
          owner: f.enemy,
          target: f.player,
          team: 'enemy',
          point: { x: 0, y: 1, z: 0 },
          dir: { x: 0, y: 0, z: 1 },
          speed: 10,
        }),
      ).toBe(true);
      expect(f.reflect).toHaveBeenCalledWith(
        999,
        f.player,
        'player',
        expect.anything(),
        expect.objectContaining({
          damageMult:
            tuning.melee.parryDamageMult *
            tuning.melee.perfectParryDamageMult *
            2,
        }),
      );
      const g = setup(id);
      g.blade.setCore('slashWave');

      g.step(input(['attack'], ['attack']));
      g.step(input(['attack']), 60);
      g.step(input([], [], ['attack']));
      for (let i = 0; i < 30 && !g.blade.view().wave; i++) g.step();
      expect(g.blade.view().wave).toBeDefined();
    });
  });
}
it('zapłon raz na cios, zużywa tylko podpalenie pierwszego celu', () => {
  const f = setup('infernoBlade', [0, 1, 2.6, 3], 2);
  const boom = vi.fn();
  f.bus.on('explosion', boom);
  f.heavy();
  expect(boom).toHaveBeenCalledTimes(1);
  expect(f.statuses.has(f.enemy, 'burning')).toBe(false);
  expect(f.statuses.has(f.ids[2]!, 'burning')).toBe(true);
  expect(f.statuses.has(f.ids[3]!, 'burning')).toBe(false);
  expect(
    f.hits.filter((h) => h.tags.includes('#derived')).map((h) => h.amount),
  ).toEqual([30, 30]);
});
it('ciężkie trafienie bez wcześniejszego podpalenia nie wybucha', () => {
  const f = setup('infernoBlade', [0, 1]);
  f.step(input(['attack'], ['attack']));
  f.step(input(['attack']), 60);
  f.statuses.clear(f.enemy);
  f.step(input([], [], ['attack']));
  f.step(input(), 20);
  expect(f.hits.some((h) => h.tags.includes('#derived'))).toBe(false);
  expect(f.statuses.has(f.enemy, 'burning')).toBe(true);
});
it('łuk wybiera po id, omija martwych i swoich, nie wraca i słabnie', () => {
  const f = setup('voltBlade', [0, 1, -1, 2, 7, 0.2]);
  const friend = f.registry.create('ally', 'player');
  f.damage.register(friend, new Health(() => 100));
  f.damage.deal(f.ids[5]!, { amount: 1000, source: null, tags: [] });
  f.ids.push(friend);
  f.dash();
  const arcs = f.hits.filter((h) => h.tags.includes('#synergy'));
  expect(f.blade.view().elementArc?.points.map((p) => p.x)).toEqual([0, 1, 2]);
  expect(arcs.map((h) => h.target)).toEqual([f.ids[1], f.ids[3]]);
  expect(arcs.map((h) => h.amount)).toEqual([15, 11.25]);
  expect(f.statuses.stacks(f.ids[1]!, 'overload')).toBe(1);
});
it('ściana i zasięg odcinają łuk', () => {
  for (const f of [
    setup('voltBlade', [0, 4.51]),
    setup('voltBlade', [0, 1], 1, 0.5),
  ]) {
    f.dash();
    expect(f.hits).toHaveLength(1);
  }
});
it('trzeci cios ogłusza i trafia łukiem dwa cele', () => {
  const f = setup('voltBlade', [0, 1, 2, 3]);
  f.light();
  f.light();
  f.light();
  expect(f.statuses.has(f.enemy, 'stunned')).toBe(true);
  expect(f.hits.filter((h) => h.tags.includes('#derived'))).toHaveLength(2);
});
it('ciężki przeskakuje cztery razy, a stos z ostrza dostaje tylko pierwszy cel', () => {
  const f = setup('voltBlade', [0, 1, 2, 3, 4, 5], 2);
  f.heavy();
  expect(f.hits.filter((h) => h.tags.includes('#derived'))).toHaveLength(4);
  // Lekki cios przed ładowaniem i ciężki znaczą pierwszy cel; drugi ma stos tylko z łuku.
  expect(f.statuses.stacks(f.ids[0]!, 'overload')).toBe(2);
  expect(f.statuses.stacks(f.ids[1]!, 'overload')).toBe(1);
});

it('tarcza zatrzymuje łuk bez statusu i kolejnego przeskoku', () => {
  const f = setup('voltBlade', [0, 1, 2]);
  f.damage.addGuard(f.ids[1]!, () => 0);
  f.dash();
  expect(f.hits).toHaveLength(1);
  expect(f.statuses.has(f.ids[1]!, 'overload')).toBe(false);
});
it('usuwa wygasłe efekty bez kolejnego zamachu', () => {
  const f = setup('voltBlade', [0, 1]);
  f.dash();
  expect(f.blade.view().elementArc).toBeDefined();
  f.step(input(), 60);
  expect(f.blade.view().elementArc).toBeUndefined();
  const g = setup('infernoBlade', [0, 1]);
  g.heavy();
  g.step(input(), 60);
  expect(g.blade.view().ignition).toBeUndefined();
});
it('DPS combo na jednym celu i czterech w zasięgu', () => {
  const enemy = {
    ...Array.from(enemyDefinitions.values()).find((e) => e.kind !== 'boss')!,
    maxHealth: 100000,
  };
  for (const size of [1, 4]) {
    const values = ['plasmaBlade', 'infernoBlade', 'voltBlade'].map(
      (id) =>
        simulate(
          { kind: 'blade', definition: resolveBlade(id), mode: 'combo' },
          enemy,
          { arcGroupSize: size, maxTimeS: 60 },
        ).dps,
    );
    if (size === 1)
      for (const dps of values.slice(1))
        expect(Math.abs(dps / values[0]! - 1)).toBeLessThanOrEqual(0.12);
    expect(values[0]).toBeGreaterThan(0);
    const enemies = [...enemyDefinitions.values()].filter(
      (e) => e.kind !== 'boss',
    );
    for (const mode of ['combo', 'heavy'] as const) {
      const all = ['plasmaBlade', 'infernoBlade', 'voltBlade'].map((id) => {
        let sum = 0,
          time = 0;
        for (const e of enemies) {
          const result = simulate(
            { kind: 'blade', definition: resolveBlade(id), mode },
            e,
            { arcGroupSize: size, maxTimeS: 60 },
          );
          sum += result.damage;
          time += result.elapsedS;
        }
        return sum / time;
      });
      for (const dps of all.slice(1)) {
        if (size === 1)
          expect(Math.abs(dps / all[0]! - 1)).toBeLessThanOrEqual(0.12);
        else expect(dps / all[0]!).toBeLessThanOrEqual(1.35);
      }
    }
  }
});
