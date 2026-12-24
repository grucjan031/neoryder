import { afterEach, describe, expect, it } from 'vitest';
import { SpellLab, type SpellLabOptions } from '../../src/balance/spellLab';
import type { BarrierPower } from '../../src/combat/powers/barrier';
import type { FireballPower } from '../../src/combat/powers/fireball';
import type { GravityWellPower } from '../../src/combat/powers/gravityWell';
import type { HealPower } from '../../src/combat/powers/heal';
import type { PhaseStepPower } from '../../src/combat/powers/phaseStep';
import type { QuantumAlliesPower } from '../../src/combat/powers/quantumAllies';
import type { SoulBindPower } from '../../src/combat/powers/soulBind';
import type { SpectralArmorPower } from '../../src/combat/powers/spectralArmor';
import type { SpectralDaggersPower } from '../../src/combat/powers/spectralDaggers';
import type { SpectralWolfPower } from '../../src/combat/powers/spectralWolf';
import type { TimeRewindPower } from '../../src/combat/powers/timeRewind';
import {
  POWER_LEVELS,
  type PowerDefinition,
  type PowerLevel,
} from '../../src/combat/powers/powerSchema';
import { powerDefinitions } from '../../src/combat/powers/definitions';
import { SIM_DT } from '../../src/core/loop';
import { powerAtLevel } from '../../src/progression/patches';
import { powerShop } from '../../src/progression/powerShop';

const labs: SpellLab[] = [];
afterEach(() => labs.splice(0).forEach((lab) => lab.dispose()));

async function lab(id: string, options: SpellLabOptions = {}) {
  const created = await SpellLab.create(id, options);
  labs.push(created);
  return created;
}

type Of<Kind extends PowerDefinition['kind']> = Extract<
  PowerDefinition,
  { kind: Kind }
>;
const at = <Kind extends PowerDefinition['kind']>(
  id: string,
  _kind: Kind,
  level: PowerLevel = 1,
) => powerAtLevel(id, level) as Of<Kind>;

const FRONT = [{ x: 0, z: -4 }];
const GROUP = [
  { x: 0, z: -5 },
  { x: 1.4, z: -5.4 },
  { x: -1.4, z: -5.4 },
];
const WALL = {
  center: { x: 0, y: 2, z: -2.5 },
  size: { x: 12, y: 4, z: 0.4 },
};

const LEGACY = ['barrier', 'chain', 'focus', 'grab', 'push', 'shockwave'];
const SPELLS = [...powerDefinitions.keys()].filter(
  (id) => !['focus', 'grab'].includes(id),
);

describe('komplet spelli', () => {
  it('17 mocy ma poziomy, streszczenie, ikonę i cenę', () => {
    expect(powerDefinitions.size).toBe(17);
    for (const id of LEGACY) expect(powerDefinitions.has(id)).toBe(true);
    for (const [id, def] of powerDefinitions) {
      expect(def.levels, id).toHaveLength(3);
      expect(def.summary?.length, id).toBeGreaterThan(10);
      expect(def.icon).toBe(`powers/${id}`);
      expect(powerShop.has(id)).toBe(true);
    }
  });

  it.each([...powerDefinitions.keys()])(
    '%s: każdy poziom zmienia liczby i jest droższy od poprzedniego',
    (id) => {
      const [one, two, three] = POWER_LEVELS.map((level) =>
        powerAtLevel(id, level),
      );
      expect(one).toEqual(powerDefinitions.get(id));
      expect(two).not.toEqual(one);
      expect(three).not.toEqual(two);
      expect(three!.cost).toBeLessThanOrEqual(one!.cost);
      const { price, upgrades } = powerShop.get(id)!;
      expect(upgrades[0].price + price).toBeGreaterThan(price);
      expect(upgrades[1].price).toBeGreaterThan(upgrades[0].price);
      expect(upgrades[1].minLevel).toBeGreaterThan(upgrades[0].minLevel);
      expect(upgrades[0].minLevel).toBeGreaterThanOrEqual(
        powerShop.get(id)!.minLevel,
      );
    },
  );

  it.each([...powerDefinitions.keys()])(
    '%s: liczby w opisach poziomów wynikają z danych',
    (id) => {
      const numbers = (value: unknown): number[] =>
        typeof value === 'number'
          ? [value, value * 100, (1 - value) * 100]
          : value && typeof value === 'object'
            ? Object.entries(value)
                .filter(([key]) => key !== 'levels')
                .flatMap(([, child]) => numbers(child))
            : [];
      for (const level of POWER_LEVELS) {
        const def = powerAtLevel(id, level);
        const base = powerAtLevel(id, 1);
        const allowed = numbers(def);
        // „odrzut o 6 większy”, „przebija jednego”: różnica względem poziomu 1.
        if (def.kind === 'cone' && base.kind === 'cone')
          allowed.push(def.knockback - base.knockback);
        if (def.kind === 'stun') allowed.push(15);
        for (const [text] of def.levels![level - 1]!.description.matchAll(
          /\d+(?:,\d+)?/g,
        )) {
          const value = Number(text.replace(',', '.'));
          expect(
            allowed.some((entry) => Math.abs(entry - value) < 1e-6),
            `${id} poziom ${level}: ${text}`,
          ).toBe(true);
        }
      }
    },
  );

  it.each(
    SPELLS.flatMap((id) => POWER_LEVELS.map((level) => [id, level] as const)),
  )(
    '%s poziom %i: rzucenie bez celu, reset i śmierć w trakcie niczego nie zostawiają',
    async (id, level) => {
      const empty = await lab(id, { level, walls: [WALL] });
      empty.run(0.5);
      empty.cast();
      empty.run(6);
      expect(empty.health.dead).toBe(false);

      const c = await lab(id, { level, enemies: GROUP });
      c.run(0.6);
      c.hurt(40);
      c.cast();
      c.run(0.2);
      c.power.reset();
      c.projectiles.dispose();
      c.statuses.reset();
      const left = c.enemies.map((_, i) => c.taken(i));
      expect(c.power.active).toBe(false);
      expect(c.power.cooldownRemaining).toBe(0);
      c.run(6);
      expect(c.enemies.map((_, i) => c.taken(i))).toEqual(left);

      const dead = await lab(id, { level, enemies: GROUP });
      dead.run(0.6);
      dead.hurt(40);
      dead.cast();
      dead.hurt(1000);
      dead.run(8);
      expect(dead.power.active).toBe(false);
      expect(dead.health.current).toBe(0);
    },
  );

  // Kula i sztylety to pociski: celny rzut w cywila rani go tak jak strzał z broni.
  it.each(
    SPELLS.filter(
      (id) => ![...LEGACY, 'fireball', 'spectralDaggers'].includes(id),
    ),
  )(
    '%s nie rani cywili',
    async (id) => {
      const c = await lab(id, {
        level: 3,
        enemies: [
          { x: 0, z: -4, neutral: true, hp: 1000 },
          { x: 1, z: -4.5, hp: 1000 },
        ],
      });
      c.run(0.6);
      c.hurt(40);
      c.cast();
      c.run(5);
      expect(c.taken(0)).toBe(0);
    },
  );
});

describe('Kula ognia', () => {
  it('trafia, wybucha i podpala; nie przechodzi przez ścianę', async () => {
    const def = at('fireball', 'fireball');
    const c = await lab('fireball', { enemies: [{ x: 0, z: -6, hp: 1000 }] });
    c.cast();
    expect((c.power as FireballPower).inFlight).toBe(1);
    c.run(0.5);
    expect(c.taken(0)).toBeGreaterThanOrEqual(def.directDamage + def.damage);
    expect(c.statuses.has(c.enemies[0]!.id, 'burning')).toBe(true);
    expect((c.power as FireballPower).inFlight).toBe(0);

    const blocked = await lab('fireball', {
      enemies: [{ x: 0, z: -5 }],
      walls: [WALL],
    });
    blocked.cast();
    blocked.run(1);
    expect(blocked.taken(0)).toBe(0);
    expect(blocked.effect('burst')).toBe(1);
  });

  it('poziom 2 zostawia płonącą plamę na podłodze, poziom 3 pięć odłamków', async () => {
    const c = await lab('fireball', { level: 2, enemies: [{ x: 0, z: -6 }] });
    c.cast();
    c.run(0.5);
    const [patch] = (c.power as FireballPower).patches;
    expect(patch!.point.y).toBeCloseTo(0, 1);
    c.run(at('fireball', 'fireball', 2).patch!.durationS);
    expect((c.power as FireballPower).patches).toHaveLength(0);

    const three = await lab('fireball', {
      level: 3,
      enemies: [{ x: 0, z: -6 }],
    });
    three.cast();
    three.run(2);
    expect(three.effect('pulse')).toBe(5);
  });
});

it('wybuch Kuli ognia omija cywila obok celu', async () => {
  const c = await lab('fireball', {
    enemies: [
      { x: 0, z: -5, hp: 1000 },
      { x: 1.2, z: -5, neutral: true, hp: 1000 },
    ],
  });
  c.cast();
  c.run(1);
  expect(c.taken(0)).toBeGreaterThan(40);
  expect(c.taken(1)).toBe(0);
});

describe('Ogłuszenie', () => {
  it('ogłusza w stożku, omija wroga za plecami i za ścianą', async () => {
    const c = await lab('stun', {
      enemies: [...FRONT, { x: 0, z: 4 }],
    });
    c.cast();
    expect(c.statuses.has(c.enemies[0]!.id, 'stunned')).toBe(true);
    expect(c.statuses.has(c.enemies[1]!.id, 'stunned')).toBe(false);
    const wall = await lab('stun', { enemies: FRONT, walls: [WALL] });
    wall.cast();
    expect(wall.statuses.has(wall.enemies[0]!.id, 'stunned')).toBe(false);
  });

  it('boss chwieje się krócej', async () => {
    const def = at('stun', 'stun');
    const c = await lab('stun', { enemies: [{ x: 0, z: -4, kind: 'boss' }] });
    c.cast();
    c.run(def.bossStunS + 0.1);
    expect(c.statuses.has(c.enemies[0]!.id, 'stunned')).toBe(false);
  });

  it('poziom 2 odsłania, poziom 3 wyładowuje się na sąsiadów po ogłuszeniu', async () => {
    const two = await lab('stun', { level: 2, enemies: FRONT });
    two.cast();
    expect(two.statuses.has(two.enemies[0]!.id, 'exposed')).toBe(true);
    const def = at('stun', 'stun', 3);
    const c = await lab('stun', {
      level: 3,
      enemies: [
        { x: 0, z: -4, hp: 1000 },
        { x: 1, z: -4.5, hp: 1000 },
      ],
    });
    c.cast();
    const before = c.taken(0);
    c.run(def.stunS + 0.1);
    expect(c.taken(0)).toBeGreaterThan(before);
    expect(c.effect('burst')).toBe(2);
  });
});

describe('Bariera', () => {
  it('kopuła gasi pociski ze wszystkich stron, nie odbija i nie kosztuje dodatkowo', async () => {
    const c = await lab('barrier', { enemies: FRONT, energyRegen: 0 });
    c.cast();
    const energy = c.energy.current;
    for (const [x, z] of [
      [0, -6],
      [0, 6],
      [6, 0],
      [-6, 0],
    ] as const)
      c.shoot({ x, y: 1.3, z });
    c.run(0.6);
    expect(c.health.current).toBe(100);
    expect(c.effect('block')).toBe(4);
    expect(c.projectiles.activeCount).toBe(0);
    expect(c.energy.current).toBe(energy);
  });

  it('własny pocisk przechodzi, cios wręcz też, a po czasie kopuła znika', async () => {
    const def = at('barrier', 'barrier');
    const c = await lab('barrier', { enemies: FRONT });
    c.cast();
    c.projectiles.spawn({
      owner: c.player,
      team: 'player',
      origin: { x: 0, y: 1, z: -0.6 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 40,
      damage: 10,
      tags: ['#gun'],
    });
    c.damage.deal(c.player, {
      source: c.enemies[0]!.id,
      amount: 7,
      tags: ['#melee'],
    });
    c.run(0.3);
    expect(c.taken(0)).toBe(10);
    expect(c.health.current).toBe(93);
    c.run(def.durationS);
    expect(c.power.active).toBe(false);
    c.shoot({ x: 0, y: 1.3, z: -3 });
    c.run(0.5);
    expect(c.health.current).toBeLessThan(93);
  });

  it('poziom 2 odsyła pocisk strzelcowi, poziom 3 wybucha mocniej po zatrzymaniu pocisków', async () => {
    const two = await lab('barrier', { level: 2, enemies: FRONT });
    two.cast();
    two.shoot({ x: 0, y: 1, z: -3.4 });
    two.run(0.6);
    expect(two.taken(0)).toBe(12);
    const blast = async (shots: number) => {
      const c = await lab('barrier', {
        level: 3,
        enemies: [{ x: 5, z: 0, hp: 1000 }],
      });
      c.cast();
      // Strzelec bez linii powrotu: pocisk pochodzi z tyłu.
      for (let i = 0; i < shots; i++) c.shoot({ x: 0, y: 1.3, z: 5 });
      c.run(at('barrier', 'barrier', 3).durationS - 0.05);
      const before = c.taken(0);
      c.run(0.2);
      return c.taken(0) - before;
    };
    const plain = await blast(0);
    expect(plain).toBeGreaterThan(0);
    expect(await blast(3)).toBeGreaterThan(plain);
    expect((two.power as BarrierPower).ripples.length).toBeLessThanOrEqual(6);
  });
});

describe('Prąd czasowy', () => {
  const walk = (c: SpellLab, dx: number, seconds: number) => {
    const steps = Math.round(seconds / SIM_DT);
    for (let i = 0; i < steps; i++) {
      c.position = { ...c.position, x: c.position.x + dx / steps };
      c.step();
    }
  };

  it('wraca po śladzie do ducha i oddaje zdrowie stracone w oknie', async () => {
    const c = await lab('timeRewind');
    walk(c, 6, 2);
    const power = c.power as TimeRewindPower;
    expect(power.ghost!.position.x).toBeLessThan(0.2);
    c.hurt(30);
    c.cast();
    c.run(0.2);
    expect(power.active).toBe(true);
    // Podczas przelotu gracz jest nietykalny.
    expect(
      c.damage.deal(c.player, { source: null, amount: 50, tags: ['#gun'] }),
    ).toBe(0);
    c.run(0.5);
    expect(c.position.x).toBeLessThan(0.2);
    expect(c.health.current).toBe(100);
  });

  it('nie oddaje zdrowia straconego przed oknem i ma limit poziomu 1', async () => {
    const def = at('timeRewind', 'timeRewind');
    const c = await lab('timeRewind');
    c.hurt(50);
    c.run(def.rewindS + 0.5);
    c.cast();
    c.run(1);
    expect(c.health.current).toBe(50);
    const limited = await lab('timeRewind');
    limited.run(1);
    limited.hurt(90);
    limited.cast();
    limited.run(1);
    expect(limited.health.current).toBe(10 + def.maxRestore);
    const full = await lab('timeRewind', { level: 3 });
    full.run(1);
    full.hurt(90);
    full.cast();
    full.run(1);
    expect(full.health.current).toBe(100);
  });

  it('nie przechodzi przez drzwi zamknięte po przejściu ani po dalekim teleporcie', async () => {
    const door = {
      center: { x: 3, y: 2, z: 0 },
      size: { x: 0.4, y: 4, z: 6 },
    };
    const c = await lab('timeRewind', { walls: [door] });
    // Ślad sprzed zamknięcia drzwi: gracz „przeszedł” z x=0 na x=6.
    walk(c, 6, 2);
    c.cast();
    c.run(1);
    expect(c.position.x).toBeGreaterThan(3.2);

    const far = await lab('timeRewind');
    far.run(1);
    far.position = { ...far.position, x: 30 };
    far.run(0.5);
    far.cast();
    far.run(1);
    expect(far.position.x).toBeCloseTo(30, 1);
  });

  it('poziom 2 zostawia echo w miejscu odejścia, poziom 3 tnie wrogów na śladzie', async () => {
    const two = await lab('timeRewind', {
      level: 2,
      enemies: [{ x: 7, z: 0.5, hp: 1000 }],
    });
    walk(two, 6, 2);
    two.cast();
    two.run(1.2);
    expect(two.taken(0)).toBeGreaterThan(0);
    const three = await lab('timeRewind', {
      level: 3,
      enemies: [{ x: 5, z: 1, hp: 1000 }],
    });
    walk(three, 12, 3);
    three.cast();
    three.run(0.45);
    expect(three.effect('hit')).toBe(1);
    expect(three.taken(0)).toBeGreaterThanOrEqual(
      at('timeRewind', 'timeRewind', 3).trail!.damage,
    );
  });
});

describe('Leczenie', () => {
  it('leczy od razu i w czasie, a przy pełnym zdrowiu odmawia bez kosztu', async () => {
    const def = at('heal', 'heal');
    const c = await lab('heal', { energyRegen: 0 });
    const denied: string[] = [];
    c.bus.on('power_denied', ({ reason }) => denied.push(reason));
    c.cast();
    expect(denied).toEqual(['full_health']);
    expect(c.energy.current).toBe(100);
    c.hurt(80);
    c.cast();
    expect(c.health.current).toBeCloseTo(20 + def.instant);
    c.run(def.durationS + 0.1);
    expect(c.health.current).toBeCloseTo(20 + def.instant + def.overTime);
    expect(c.power.active).toBe(false);
  });

  it('odnawia się tylko w walce: po walce licznik stoi, trafienie go wznawia', async () => {
    const def = at('heal', 'heal');
    const c = await lab('heal', { enemies: [{ x: 0, z: -4, hp: 1e6 }] });
    c.hurt(80);
    c.cast();
    c.run(60);
    const frozen = c.power.cooldownRemaining;
    expect(frozen).toBeCloseTo(def.cooldownS - def.combatWindowS, 0);
    c.damage.deal(c.enemies[0]!.id, {
      source: c.player,
      amount: 1,
      tags: ['#gun'],
    });
    c.run(1);
    expect(c.power.cooldownRemaining).toBeCloseTo(frozen - 1, 0);
  });

  it('poziom 2 zdejmuje statusy, poziom 3 odpycha i rani przy każdym uderzeniu serca', async () => {
    const two = await lab('heal', { level: 2, enemies: FRONT });
    two.statuses.apply(
      two.player,
      { id: 'burning', durationS: 5 },
      two.enemies[0]!.id,
    );
    two.hurt(50);
    two.cast();
    expect(two.statuses.has(two.player, 'burning')).toBe(false);
    const def = at('heal', 'heal', 3);
    const c = await lab('heal', {
      level: 3,
      enemies: [{ x: 0, z: -2, hp: 1000 }],
    });
    c.hurt(90);
    c.cast();
    c.run(def.durationS);
    expect(c.effect('burst')).toBe(5);
    expect(c.taken(0)).toBeGreaterThan(def.pulse!.damage * 3);
    expect((c.power as HealPower).remaining).toBe(0);
  });
});

describe('Widmowy pancerz', () => {
  const hit = (c: SpellLab, amount: number, tags = ['#melee']) =>
    c.damage.deal(c.player, { source: c.enemies[0]!.id, amount, tags });

  it('zmniejsza obrażenia na czas działania', async () => {
    const def = at('spectralArmor', 'spectralArmor');
    const c = await lab('spectralArmor', { enemies: FRONT });
    c.cast();
    hit(c, 20);
    expect(c.health.current).toBe(100 - 20 * (1 - def.reduction));
    expect((c.power as SpectralArmorPower).flash).toBeGreaterThan(0);
    c.run(def.durationS + 0.1);
    const before = c.health.current;
    hit(c, 20);
    expect(c.health.current).toBe(before - 20);
  });

  it('poziom 2 oddaje cios wręcz, ale nie strzał', async () => {
    const def = at('spectralArmor', 'spectralArmor', 2);
    const c = await lab('spectralArmor', { level: 2, enemies: FRONT });
    c.cast();
    hit(c, 5, ['#gun']);
    c.step();
    expect(c.taken(0)).toBe(0);
    hit(c, 5);
    c.step();
    expect(c.taken(0)).toBe(def.thorns);
  });

  it('poziom 3 przeżywa śmiertelny cios z 1 zdrowia i pęka falą tylko raz', async () => {
    const c = await lab('spectralArmor', {
      level: 3,
      enemies: [{ x: 0, z: -3, hp: 1000 }],
    });
    c.cast();
    hit(c, 5000);
    hit(c, 5000);
    c.step();
    expect(c.health.current).toBe(1);
    expect(c.power.active).toBe(false);
    expect(c.effect('break')).toBe(1);
    expect(c.taken(0)).toBeGreaterThan(20);
    hit(c, 5000);
    expect(c.health.dead).toBe(true);
  });
});

describe('Widmowe sztylety', () => {
  it('wachlarz krwawi i zatrzymuje się na ścianie', async () => {
    const def = at('spectralDaggers', 'spectralDaggers');
    const c = await lab('spectralDaggers', {
      enemies: [{ x: 0, z: -4, hp: 1000 }],
    });
    c.cast();
    expect(c.projectiles.activeCount).toBe(def.count);
    c.run(0.4);
    expect(c.taken(0)).toBeGreaterThanOrEqual(def.damage);
    expect(c.statuses.has(c.enemies[0]!.id, 'bleeding')).toBe(true);
    const wall = await lab('spectralDaggers', {
      enemies: FRONT,
      walls: [WALL],
    });
    wall.cast();
    wall.run(1);
    expect(wall.taken(0)).toBe(0);
  });

  it('poziom 2 przebija pierwszego wroga, poziom 3 wraca do dłoni', async () => {
    const two = await lab('spectralDaggers', {
      level: 2,
      enemies: [
        { x: 0, z: -4, hp: 1000 },
        { x: 0, z: -7, hp: 1000 },
      ],
    });
    two.cast();
    two.run(0.6);
    expect(two.taken(1)).toBeGreaterThan(0);
    const def = at('spectralDaggers', 'spectralDaggers', 3);
    const c = await lab('spectralDaggers', {
      level: 3,
      enemies: [{ x: 0, z: -4, hp: 1000 }],
    });
    c.cast();
    c.run(def.returnAfterS! - 0.05);
    const before = c.taken(0);
    expect(before).toBeGreaterThan(0);
    c.run(0.8);
    expect(c.effect('return')).toBe(1);
    expect(c.taken(0)).toBeGreaterThan(before + def.damage);
    expect((c.power as SpectralDaggersPower).stuck).toHaveLength(0);
  });
});

describe('Studnia grawitacyjna', () => {
  it('ciągnie i miażdży w promieniu, ściana chroni', async () => {
    const def = at('gravityWell', 'gravityWell');
    const c = await lab('gravityWell', {
      enemies: [
        { x: 0, z: -6, hp: 1000 },
        { x: 3, z: -7, hp: 1000 },
        { x: 0, z: 8, hp: 1000 },
      ],
    });
    const pulls: number[] = [];
    c.bus.on('damage_dealt', ({ target, dir }) => {
      if (target === c.enemies[1]!.id && dir) pulls.push(dir.x);
    });
    c.cast();
    c.run(def.durationS + 0.1);
    const ticks = Math.floor(def.durationS * def.tickHz);
    expect(c.taken(0)).toBeCloseTo((def.crushDps * ticks) / def.tickHz, 0);
    expect(c.taken(1)).toBeGreaterThan(0);
    expect(c.taken(2)).toBe(0);
    expect(pulls.every((x) => x < 0)).toBe(true);
    expect((c.power as GravityWellPower).wells).toHaveLength(0);
    const wall = await lab('gravityWell', { enemies: FRONT, walls: [WALL] });
    wall.cast();
    wall.run(4);
    expect(wall.taken(0)).toBe(0);
  });

  it('poziom 2 wybucha na końcu, poziom 3 połyka pociski i wzmacnia zapaść', async () => {
    const collapse = async (level: PowerLevel, shots: number) => {
      const def = at('gravityWell', 'gravityWell', level);
      const c = await lab('gravityWell', {
        level,
        enemies: [{ x: 0, z: -6, hp: 1000 }],
      });
      c.cast();
      for (let i = 0; i < shots; i++) c.shoot({ x: 0.5, y: 1.2, z: -7 });
      c.run(def.durationS - 0.1);
      const before = c.taken(0);
      c.run(0.3);
      return { damage: c.taken(0) - before, hp: c.health.current };
    };
    expect((await collapse(2, 0)).damage).toBeGreaterThan(30);
    const plain = await collapse(3, 0);
    const fed = await collapse(3, 4);
    expect(fed.damage).toBeGreaterThan(plain.damage + 20);
    expect(fed.hp).toBe(100);
  });
});

describe('Skok fazowy', () => {
  it('przenosi o pełny dystans, a przed ścianą staje', async () => {
    const def = at('phaseStep', 'phaseStep');
    const c = await lab('phaseStep');
    c.cast();
    expect(c.position.z).toBeCloseTo(-def.distanceM, 0);
    const wall = await lab('phaseStep', { walls: [WALL] });
    wall.cast();
    expect(wall.position.z).toBeGreaterThan(-2.3);
    expect(wall.position.z).toBeLessThan(-1);
  });

  it('bez miejsca lub bez podłogi odmawia i nie pobiera energii', async () => {
    const tight = await lab('phaseStep', {
      energyRegen: 0,
      walls: [
        { center: { x: 0, y: 2, z: -0.8 }, size: { x: 12, y: 4, z: 0.4 } },
      ],
    });
    const denied: string[] = [];
    tight.bus.on('power_denied', ({ reason }) => denied.push(reason));
    tight.cast();
    expect(denied).toEqual(['no_space']);
    expect(tight.energy.current).toBe(100);
    const abyss = await lab('phaseStep', { noFloor: true });
    abyss.cast();
    expect(abyss.position.z).toBe(0);
  });

  it('poziom 2 zostawia wybuchające odbicie, poziom 3 daje jeden darmowy skok', async () => {
    const two = at('phaseStep', 'phaseStep', 2);
    const c = await lab('phaseStep', {
      level: 2,
      enemies: [{ x: 1.5, z: 0, hp: 1000 }],
    });
    c.cast();
    expect((c.power as PhaseStepPower).reflections).toHaveLength(1);
    c.run(two.echo!.delayS + 0.05);
    expect(c.taken(0)).toBeGreaterThan(0);
    const three = await lab('phaseStep', { level: 3, energyRegen: 0 });
    three.cast();
    const energy = three.energy.current;
    three.run(0.5);
    three.cast();
    expect(three.energy.current).toBe(energy);
    expect(three.position.z).toBeCloseTo(
      -2 * at('phaseStep', 'phaseStep', 3).distanceM,
      0,
    );
    three.run(0.3);
    three.cast();
    expect(three.position.z).toBeGreaterThan(-20);
    expect(three.power.cooldownRemaining).toBeGreaterThan(0);
  });
});

describe('Więź', () => {
  it('przenosi udział obrażeń bez zapętlenia i respektuje limit celów', async () => {
    const def = at('soulBind', 'soulBind');
    const c = await lab('soulBind', {
      enemies: [0, 1, 2, 3].map((i) => ({ x: i, z: -5, hp: 1000 })),
    });
    c.cast();
    const { links } = c.power as SoulBindPower;
    expect(links).toHaveLength(def.maxTargets);
    const linked = c.enemies.filter(({ id }) =>
      links.some((link) => link.id === id),
    );
    c.damage.deal(linked[0]!.id, {
      source: c.player,
      amount: 100,
      tags: ['#gun'],
    });
    expect(1000 - linked[1]!.health.current).toBeCloseTo(1 + 100 * def.share);
    expect(1000 - linked[0]!.health.current).toBeCloseTo(101);
    c.run(def.durationS + 0.1);
    expect(c.power.active).toBe(false);
  });

  it('boss dostaje mniejszy udział; bez celu odmowa', async () => {
    const def = at('soulBind', 'soulBind');
    const c = await lab('soulBind', {
      enemies: [
        { x: 0, z: -5, hp: 1000 },
        { x: 1, z: -5, hp: 1000, kind: 'boss' },
      ],
    });
    c.cast();
    c.damage.deal(c.enemies[0]!.id, {
      source: c.player,
      amount: 100,
      tags: ['#gun'],
    });
    expect(c.taken(1)).toBeCloseTo(
      1 + 100 * def.share * c.tuning.powers.bossShareScale,
    );
    const none = await lab('soulBind', { energyRegen: 0 });
    none.cast();
    expect(none.energy.current).toBe(100);
  });

  it('poziom 2 spowalnia, poziom 3 rani pozostałych śmiercią powiązanego', async () => {
    const two = await lab('soulBind', { level: 2, enemies: GROUP });
    two.cast();
    expect(two.statuses.has(two.enemies[0]!.id, 'slowed')).toBe(true);
    const def = at('soulBind', 'soulBind', 3);
    const c = await lab('soulBind', {
      level: 3,
      enemies: [
        { x: 0, z: -5, hp: 20 },
        { x: 1, z: -5, hp: 1000 },
      ],
    });
    c.cast();
    c.damage.deal(c.enemies[0]!.id, {
      source: c.player,
      amount: 100,
      tags: ['#gun'],
    });
    expect(c.taken(1)).toBeGreaterThan(def.deathDamage!);
  });
});

describe('przywołańcy', () => {
  it('wilk goni wroga, gryzie i odchodzi po czasie; nie ma hurtboxa', async () => {
    const def = at('spectralWolf', 'spectralWolf');
    const c = await lab('spectralWolf', {
      enemies: [{ x: 6, z: -10, hp: 1e5 }],
    });
    const boxes = c.entities.ids().length;
    c.cast();
    const power = c.power as SpectralWolfPower;
    expect(power.wolves).toHaveLength(1);
    expect(c.entities.ids().length).toBe(boxes);
    c.run(3);
    expect(c.taken(0)).toBeGreaterThanOrEqual(def.damage * 2);
    c.run(def.durationS);
    expect(power.wolves).toHaveLength(0);
    expect(power.active).toBe(false);
  });

  it('wilk nie przechodzi przez ścianę, tylko szuka szczeliny', async () => {
    const c = await lab('spectralWolf', { walls: [WALL] });
    c.cast();
    for (let i = 0; i < 240; i++) {
      c.step();
      for (const wolf of (c.power as SpectralWolfPower).wolves)
        expect(
          Math.abs(wolf.position.z - WALL.center.z) > 0.15 ||
            Math.abs(wolf.position.x) > 6,
        ).toBe(true);
    }
  });

  it('boss dostaje od przywołańców połowę', async () => {
    for (const id of ['spectralWolf', 'quantumAllies']) {
      const total = async (kind: string) => {
        const c = await lab(id, { enemies: [{ x: 0, z: -5, hp: 1e5, kind }] });
        c.cast();
        c.run(3);
        return c.taken(0);
      };
      expect(await total('boss')).toBeCloseTo((await total('gunner')) / 2);
    }
  });

  it('wilki poziomu 2 są dwa i wywołują krwawienie, poziomu 3 wzbudzają fale', async () => {
    const two = await lab('spectralWolf', {
      level: 2,
      enemies: [{ x: 0, z: -5, hp: 1e5 }],
    });
    two.cast();
    expect((two.power as SpectralWolfPower).wolves).toHaveLength(2);
    two.run(2);
    expect(two.statuses.has(two.enemies[0]!.id, 'bleeding')).toBe(true);
    expect(two.effect('burst')).toBe(0);
    const three = await lab('spectralWolf', {
      level: 3,
      enemies: [{ x: 0, z: -5, hp: 1e5 }],
    });
    three.cast();
    three.run(2);
    expect(three.effect('burst')).toBeGreaterThan(0);
  });

  it.each(POWER_LEVELS)(
    'kwantowi pomocnicy poziom %i: liczba, szarże i koniec',
    async (level) => {
      const def = at('quantumAllies', 'quantumAllies', level);
      const c = await lab('quantumAllies', {
        level,
        enemies: GROUP.map((enemy) => ({ ...enemy, hp: 1e5 })),
      });
      c.cast();
      const power = c.power as QuantumAlliesPower;
      expect(power.allies).toHaveLength(def.count);
      c.run(def.durationS);
      expect(c.effect('hit')).toBeGreaterThanOrEqual(def.count);
      c.run(1.5);
      expect(power.allies).toHaveLength(0);
      expect(c.effect('burst')).toBe(def.finale ? def.count : 0);
    },
  );

  it('ten sam przebieg daje ten sam wynik', async () => {
    for (const id of ['spectralWolf', 'quantumAllies', 'fireball']) {
      const run = async () => {
        const c = await lab(id, {
          level: 3,
          enemies: GROUP.map((enemy) => ({ ...enemy, hp: 1e5 })),
        });
        c.cast();
        c.run(5);
        return c.enemies.map((_, i) => c.taken(i));
      };
      expect(await run()).toEqual(await run());
    }
  });
});

describe('Rezonans, Fala, Błyskawica: poziomy', () => {
  it('druga fala uderza po chwili', async () => {
    for (const id of ['push', 'shockwave']) {
      const def = at(id, 'cone', 2);
      const c = await lab(id, {
        level: 2,
        enemies: [{ x: 0, z: -3, hp: 1000 }],
      });
      c.cast();
      expect(c.taken(0)).toBeCloseTo(def.damage);
      c.run(def.echoWaves!.delayS + 0.05);
      expect(c.taken(0)).toBeCloseTo(
        def.damage * (1 + def.echoWaves!.strength),
      );
    }
  });

  it('poziom 3 Rezonansu odsłania, a Fali ogłusza', async () => {
    const push = await lab('push', { level: 3, enemies: FRONT });
    push.cast();
    expect(push.statuses.has(push.enemies[0]!.id, 'exposed')).toBe(true);
    const wave = await lab('shockwave', { level: 3, enemies: FRONT });
    wave.cast();
    expect(wave.statuses.has(wave.enemies[0]!.id, 'stunned')).toBe(true);
  });

  it('Błyskawica rozwidla się: gałęzie sięgają dalszych wrogów', async () => {
    const enemies = [
      { x: 0, z: -5 },
      { x: 3, z: -7 },
      { x: 6, z: -9 },
      { x: 9, z: -11 },
      { x: -3, z: -7 },
      { x: -6, z: -9 },
      { x: -9, z: -11 },
    ].map((enemy) => ({ ...enemy, hp: 1000 }));
    const hits = async (level: PowerLevel) => {
      const c = await lab('chain', { level, enemies });
      c.cast();
      return enemies.filter((_, i) => c.taken(i) > 0).length;
    };
    const [one, two] = [await hits(1), await hits(2)];
    expect(one).toBe(at('chain', 'chain').jumps + 1);
    expect(two).toBeGreaterThan(one);
  });
});
