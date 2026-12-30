// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { powerDefinitions } from '../../src/combat/powers/registry';
import { DERIVED_DAMAGE_TAG } from '../../src/combat/damage/types';
import { Rng } from '../../src/core/rng';
import type { Action } from '../../src/core/input';
import type { PerkId } from '../../src/progression/talentSchema';
import { talentIndex, talentTrees } from '../../src/progression/talentSchema';
import { DUMMY_HP, numbers, perkRig, press } from './perkRig';
import type { PerkRig } from './perkRig';

const ALL = [...talentIndex.keys()] as PerkId[];
const rigs: PerkRig[] = [];
const rig = async (perks: PerkId[], extra: Record<string, string> = {}) => {
  const r = await perkRig(perks, extra);
  rigs.push(r);
  return r;
};
afterEach(() => rigs.splice(0).forEach((r) => r.dispose()));

describe('trzeci slot spella', () => {
  it('działa tylko z resThirdPower i rzuca z klawisza C', async () => {
    const plain = await rig([]);
    expect(plain.powers.get(2) ?? null).toBeNull();
    const r = await rig(['resThirdPower']);
    plain.commands.execute('perk resThirdPower');
    expect(plain.powers.get(2)?.def.id).toBe('fireball');
    plain.commands.execute('perk resThirdPower');
    expect(plain.powers.get(2) ?? null).toBeNull();
    expect(r.powers.get(2)?.def.id).toBe('fireball');
    const casts: string[] = [];
    r.bus.on('power_used', ({ power }) => casts.push(power));
    r.step(press('power3'));
    r.run(0.3);
    expect(casts).toEqual(['fireball']);
    expect(r.energy.current).toBeLessThan(r.energy.max);
  });
});

describe('bez podwójnego naliczania', () => {
  it('włączanie i wyłączanie wszystkich perków nie zostawia ani nie mnoży premii', async () => {
    const r = await rig([]);
    r.step();
    const snapshot = () =>
      [r.playerStats, r.player.stats].map((stats) =>
        stats
          .modifiers()
          .filter(({ source }) => /^(talent|perk):/.test(source))
          .map(({ source, stat }) => `${source}/${stat}`)
          .sort(),
      );
    const clean = snapshot();
    let full: string[][] | undefined;
    for (let i = 0; i < 3; i++) {
      r.commands.execute('talent all');
      r.step();
      full ??= snapshot();
      expect(snapshot()).toEqual(full);
      for (const list of snapshot())
        expect(new Set(list).size).toBe(list.length);
      r.commands.execute('talent reset');
      r.step();
      expect(snapshot()).toEqual(clean);
    }
  });

  it('iskra perka nie przeskakuje dalej i nie dostaje drugi raz tej samej premii', async () => {
    const r = await rig(['resSplit', 'resConduct', 'resBrittle']);
    const a = r.spawn('dummy', 0, -5);
    const b = r.spawn('dummy', 3, -5);
    const c = r.spawn('dummy', 6, -5);
    r.spell(a, 20);
    const chain = r.hits
      .map(({ target, amount }) => ({ target, amount }))
      .sort((x, y) => x.target - y.target);
    expect(chain).toHaveLength(2);
    expect(chain[0]!.target).toBe(a);
    expect(chain[1]!.target).toBe(b);
    expect(chain[1]!.amount).toBeCloseTo(20 * numbers('resSplit').damage);
    expect(r.hp(c)).toBe(DUMMY_HP);
    expect(r.statuses.has(a, 'brittle')).toBe(true);
  });

  it('obrażenia przeniesione przez inne systemy nie uruchamiają iskier perków', async () => {
    const r = await rig(['resSplit', 'gunArcRelay']);
    const a = r.spawn('dummy', 0, -5);
    r.spawn('dummy', 3, -5);
    r.statuses.apply(a, { id: 'burning', durationS: 5 }, r.playerId);
    r.spell(a, 10, { tags: ['#power', DERIVED_DAMAGE_TAG] });
    r.gun(a, 10, { tags: ['#gun', '#synergy'] });
    expect(r.effects.filter(({ kind }) => kind === 'arc')).toEqual([]);
  });

  it('jedno zabójstwo liczy się raz dla Szału i Arsenału, także z wybuchem duszy', async () => {
    const r = await rig(['resSoulBurst', 'gunSparkArsenal', 'melFrenzy']);
    const [a] = [r.spawn('dummy', 0, -5, 5), r.spawn('dummy', 1.5, -5, 5)];
    const kills: number[] = [];
    r.bus.on('enemy_killed', ({ id }) => kills.push(id));
    r.spell(a, 20);
    r.run(0.5);
    expect(new Set(kills).size).toBe(kills.length);
    expect(kills).toHaveLength(2);
    expect(r.fired('melFrenzy')).toEqual([]);
  });
});

describe('perki Rezonanta razem', () => {
  it('Kataklizm z Przelewem i Awatarem: darmowe spelle nie liczą się do puli energii', async () => {
    const r = await rig(['resCataclysm', 'resAvatar', 'resOverflow']);
    const { energy } = numbers('resAvatar');
    const id = r.spawn('dummy', 0, -8);
    let paid = 0;
    let casts = 0;
    let free = 0;
    while (!r.fired('resAvatar').length && casts < 30) {
      r.ready();
      r.damage.health(id)!.reset();
      r.step();
      r.energy.set(r.energy.max);
      r.step(press('power2'));
      const price = r.energy.max - r.energy.current;
      paid += price;
      if (price === 0) free++;
      casts++;
    }
    expect(paid).toBeGreaterThanOrEqual(energy);
    expect(paid).toBeLessThan(energy + 40);
    expect(free).toBe(Math.floor(casts / numbers('resCataclysm').casts));
    r.ready();
    r.energy.set(0);
    r.step(press('power2'));
    expect(r.energy.current).toBe(0);
    expect(r.perks.spells.freeCastS).toBeGreaterThan(0);
  });

  it('Krwawy rzut z Przepływem oddaje najwyżej to, co zapłacono energią', async () => {
    const r = await rig(['resFlow', 'resBloodCast']);
    const id = r.spawn('dummy', 0, -8);
    r.energy.set(3);
    r.step(press('power2'));
    expect(r.energy.current).toBe(0);
    r.damage.health(id)!.set(5);
    r.spell(id, 20, { powerId: 'chain' });
    expect(r.energy.current).toBeLessThanOrEqual(3);
  });

  it.each([1, 2, 3])(
    'wszystkie spelle na poziomie %i działają z kompletem perków',
    async (level) => {
      const ids = [...powerDefinitions.keys()];
      expect(ids).toHaveLength(17);
      for (let i = 0; i < ids.length; i += 3) {
        const spells = ids.slice(i, i + 3);
        const r = await rig(ALL, {
          spells: spells.join(','),
          level: String(level),
        });
        const used = new Set<string>();
        r.bus.on('power_used', ({ power }) => used.add(power));
        spells.forEach((_, slot) => {
          const action = (['power', 'power2', 'power3'] as const)[slot]!;
          for (let cast = 0; cast < 3; cast++) {
            for (const x of [-2, 0, 2]) r.spawn('dummy', x, -8);
            r.ready();
            r.energy.set(r.energy.max);
            r.health.set(50);
            r.step(press(action));
            r.run(0.5);
            r.manager.despawnAll();
          }
        });
        r.run(1);
        expect([...used].sort()).toEqual([...spells].sort());
        expect(Number.isFinite(r.health.current)).toBe(true);
        r.dispose();
      }
    },
    60000,
  );
});

describe('liczniki między pokojami', () => {
  it('pokój oddaje liczniki do stanu runu, a następny z nimi startuje', async () => {
    const first = await rig(['resCataclysm', 'gunSparkArsenal']);
    expect(first.scene.exportState().perkCounters).toBeUndefined();
    first.step(press('power'));
    first.gun(first.spawn('gunner', 6, -14), 9999);
    first.run(0.1);
    const saved = first.scene.exportState().perkCounters;
    expect(saved).toEqual({ casts: 1, spentEnergy: 0, sparkKills: 1 });
    first.perks.reset();
    expect(first.scene.exportState().perkCounters).toBeUndefined();

    const next = await rig(['resCataclysm', 'gunSparkArsenal']);
    next.perks.restoreCounters(saved);
    next.step(press('power'));
    expect(next.scene.exportState().perkCounters).toMatchObject({ casts: 2 });
  });

  it('naładowany strzał Arsenału czeka po wznowieniu, a po oddaniu licznik rusza od zera', async () => {
    const { kills } = numbers('gunSparkArsenal');
    const r = await rig(['gunSparkArsenal'], { held: 'gun' });
    r.perks.restoreCounters({ casts: 0, spentEnergy: 0, sparkKills: kills });
    expect(r.perks.weapon.armed.explosive).toBe(true);
    expect(r.fired('gunSparkArsenal').at(-1)?.activeS).toBe(Infinity);
    expect(r.scene.exportState().perkCounters?.sparkKills).toBe(kills);
    r.step(press('attack'));
    expect(r.perks.weapon.armed.explosive).toBe(false);
    expect(r.scene.exportState().perkCounters).toBeUndefined();
  });
});

describe('komplet perków w prawdziwej walce', () => {
  it.each([
    ['blade', 'bez implantów', ''],
    ['gun', 'bez implantów', ''],
    ['blade', 'z kompletem implantów i synergii', 'all'],
    ['gun', 'z kompletem implantów i synergii', 'all'],
  ])(
    'broń startowa %s, %s: 40 s losowego wejścia bez błędu i bez złych liczb',
    async (held, _name, implants) => {
      const r = await rig(ALL, { foes: 'live', held, implants });
      let synergies = 0;
      r.bus.on('synergy_triggered', () => synergies++);
      const rng = new Rng(`perk-soak-${held}`);
      const actions: Action[] = [
        'attack',
        'block',
        'aim',
        'dash',
        'jump',
        'power',
        'power2',
        'power3',
        'swap',
        'moveForward',
        'moveLeft',
        'moveRight',
      ];
      const wave = ['gunner', 'executor', 'colossus'];
      let held_ = new Set<Action>();
      for (let i = 0; i < 40 * 60; i++) {
        if (i % 300 === 0)
          for (const kind of wave)
            r.scene.spawnEncounterEnemy(kind, {
              x: rng.float(-6, 6),
              y: 0,
              z: rng.float(-10, -4),
            });
        const next = new Set(
          actions.filter((a) => (i % 6 ? held_.has(a) : rng.next() < 0.3)),
        );
        r.scene.step(1 / 60, {
          held: next,
          pressed: new Set([...next].filter((a) => !held_.has(a))),
          released: new Set([...held_].filter((a) => !next.has(a))),
          lookDelta: { x: i % 6 ? 0 : rng.float(-60, 60), y: 0 },
        });
        held_ = next;
        for (const value of [r.health.current, r.energy.current])
          expect(Number.isFinite(value)).toBe(true);
        expect(r.health.current).toBeLessThanOrEqual(r.health.max + 1e-6);
        expect(r.energy.current).toBeLessThanOrEqual(r.energy.max + 1e-6);
      }
      expect(r.hits.length).toBeGreaterThan(10);
      expect(r.hits.every(({ amount }) => Number.isFinite(amount))).toBe(true);
      if (implants) expect(synergies).toBeGreaterThan(0);
    },
    60000,
  );
});

it('każda zakładka osobno uruchamia się w scenie prób', async () => {
  for (const tree of talentTrees.keys()) {
    const r = await rig([tree as unknown as PerkId]);
    expect(r.scene.query('talents')).toHaveLength(tree === 'gunner' ? 17 : 15);
  }
});
