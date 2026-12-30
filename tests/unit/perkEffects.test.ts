import { afterEach, describe, expect, it } from 'vitest';
import { blastRadius } from '../../src/combat/weapons/fireModes/projectile';
import type { PerkId } from '../../src/progression/talentSchema';
import { talentIndex } from '../../src/progression/talentSchema';
import { computeStat } from '../../src/core/stats';
import {
  DUMMY_HP,
  hold,
  numbers,
  perkRig,
  press,
  type PerkRig,
} from './perkRig';

const open: PerkRig[] = [];
afterEach(() => {
  for (const rig of open.splice(0)) rig.dispose();
});
async function rig(...perks: PerkId[]): Promise<PerkRig> {
  const result = await perkRig(perks);
  open.push(result);
  return result;
}
/** Ta sama próba bez perka i z perkiem. */
async function compare(
  perk: PerkId,
  measure: (rig: PerkRig) => number,
  more: PerkId[] = [],
): Promise<{ off: number; on: number }> {
  return {
    off: measure(await rig(...more)),
    on: measure(await rig(perk, ...more)),
  };
}
const damageTo = (r: PerkRig, id: number, act: () => void): number => {
  const before = r.hp(id);
  act();
  return before - r.hp(id);
};

describe('Rezonant: Kanał', () => {
  it('resCapacitor podnosi maksymalną energię', async () => {
    const { off, on } = await compare('resCapacitor', (r) => r.energy.max);
    expect(on - off).toBe(numbers('resCapacitor').energy);
  });

  it('resFlow oddaje część kosztu za zabójstwo spellem, najwyżej tyle, ile zapłacono', async () => {
    const r = await rig('resFlow');
    const { cost } = r.powers.get(0)!.def as { cost: number };
    r.step(press('power'));
    expect(r.energy.current).toBe(r.energy.max - cost);
    const before = r.energy.current;
    const kill = () => {
      const id = r.spawn('gunner', 0, -5);
      r.spell(id, 9999);
    };
    kill();
    expect(r.energy.current - before).toBeCloseTo(
      cost * numbers('resFlow').refund,
    );
    kill();
    kill();
    kill();
    expect(r.energy.current - before).toBeCloseTo(cost);
    expect(r.fired('resFlow').length).toBeGreaterThan(0);
  });

  it('resThirdPower działa w ekwipunku, nie w walce', () => {
    expect(talentIndex.get('resThirdPower')!.node.effects.perks).toEqual([
      'thirdPower',
    ]);
  });

  it('resBloodCast płaci zdrowiem tylko za brakującą energię i nie zabija', async () => {
    const { healthPerEnergy, minHealth } = numbers('resBloodCast');
    const r = await rig('resBloodCast');
    const cost = (r.powers.get(0)!.def as { cost: number }).cost;
    r.energy.set(4);
    const health = r.health.current;
    expect(r.perks.spells.affords(cost)).toBe(true);
    r.step(press('power'));
    expect(r.energy.current).toBe(0);
    expect(health - r.health.current).toBeCloseTo((cost - 4) * healthPerEnergy);
    r.ready();
    r.health.set(minHealth + 1);
    expect(r.perks.spells.affords(cost)).toBe(false);
    r.step(press('power'));
    expect(r.health.current).toBe(minHealth + 1);

    const plain = await rig();
    plain.energy.set(4);
    plain.step(press('power'));
    expect(plain.health.current).toBe(plain.health.max);
    expect(plain.energy.current).toBe(4);
  });

  it('resOverflow powtarza spell rzucony przy pełnej energii, słabiej i za darmo', async () => {
    const r = await rig('resOverflow');
    const id = r.spawn('dummy', 0, -8);
    r.step(press('power2'));
    // Przeciążenie z pierwszego trafienia podbiłoby powtórkę.
    r.statuses.reset();
    r.run(1);
    const own = r.hits.filter((e) => e.target === id && e.powerId === 'chain');
    expect(own).toHaveLength(2);
    expect(own[1]!.amount / own[0]!.amount).toBeCloseTo(
      numbers('resOverflow').strength,
      1,
    );
    const { cost } = r.powers.get(1)!.def as { cost: number };
    expect(r.energy.current).toBe(r.energy.max - cost);
    // Niepełna energia: bez powtórki.
    r.ready();
    r.hits.length = 0;
    r.step(press('power2'));
    r.run(1);
    expect(r.hits.filter((e) => e.powerId === 'chain')).toHaveLength(1);
  });
});

describe('Rezonant: Burzyciel', () => {
  it('resConduct wzmacnia spelle na celach ze statusem', async () => {
    const r = await rig('resConduct');
    const id = r.spawn('dummy', 0, -5);
    const clean = damageTo(r, id, () => r.spell(id, 20));
    r.statuses.apply(id, { id: 'slowed', durationS: 5 }, r.playerId);
    expect(damageTo(r, id, () => r.spell(id, 20)) / clean).toBeCloseTo(
      1 + numbers('resConduct').damage,
    );
    expect(damageTo(r, id, () => r.gun(id, 20))).toBeCloseTo(clean);
  });

  it('resSplit razi najbliższego sąsiada raz na odstęp i nie tworzy pętli', async () => {
    const { damage, rangeM } = numbers('resSplit');
    const r = await rig('resSplit');
    const a = r.spawn('dummy', 0, -5);
    const near = r.spawn('dummy', 2, -5);
    const far = r.spawn('dummy', 0, -5 - rangeM - 3);
    r.spell(a, 40);
    const split = r.hits.filter((e) => e.target === near);
    expect(split).toHaveLength(1);
    expect(split[0]!.amount).toBeCloseTo(40 * damage);
    expect(r.hits.filter((e) => e.target === far)).toEqual([]);
    expect(r.hits.filter((e) => e.target === a)).toHaveLength(1);
    r.spell(a, 40);
    expect(r.hits.filter((e) => e.target === near)).toHaveLength(1);
    r.run(numbers('resSplit').cooldownS + 0.05);
    r.spell(a, 40);
    expect(r.hits.filter((e) => e.target === near)).toHaveLength(2);
    expect(r.effects.some((e) => e.kind === 'arc')).toBe(true);
  });

  it('resBrittle osłabia trafiony cel na każde źródło obrażeń', async () => {
    const { bonus, durationS } = numbers('resBrittle');
    const r = await rig('resBrittle');
    const id = r.spawn('dummy', 0, -5);
    const clean = damageTo(r, id, () => r.gun(id, 10));
    r.spell(id, 5);
    expect(damageTo(r, id, () => r.gun(id, 10)) / clean).toBeCloseTo(1 + bonus);
    r.run(durationS + 0.1);
    expect(r.statuses.has(id, 'brittle')).toBe(false);
  });

  it('resSoulBurst: zabity spellem wybucha, ale wybuch nie zapala następnych', async () => {
    const { damage } = numbers('resSoulBurst');
    const r = await rig('resSoulBurst');
    const a = r.spawn('gunner', 0, -5);
    const tough = r.spawn('dummy', 2, -5);
    const weak = r.spawn('gunner', -2, -5, 5);
    const behind = r.spawn('dummy', -5.4, -5);
    r.spell(a, 9999);
    r.step();
    expect(r.hits.find((e) => e.target === tough)?.amount).toBeCloseTo(damage);
    expect(r.hp(weak)).toBe(0);
    r.run(0.3);
    expect(r.hits.filter((e) => e.target === tough)).toHaveLength(1);
    expect(r.hp(behind)).toBe(DUMMY_HP);
  });

  it('resCataclysm: co piąty spell darmowy i dwa razy mocniejszy', async () => {
    const { casts, strength } = numbers('resCataclysm');
    const r = await rig('resCataclysm');
    const amounts: number[] = [];
    const paid: number[] = [];
    for (let i = 0; i < casts + 1; i++) {
      const id = r.spawn('dummy', 0, -8);
      r.energy.set(r.energy.max);
      r.ready();
      r.hits.length = 0;
      r.step(press('power2'));
      amounts.push(r.hits.find((e) => e.target === id)!.amount);
      paid.push(r.energy.max - r.energy.current);
      r.manager.despawnAll();
      r.run(0.2);
    }
    expect(paid[casts - 1]).toBe(0);
    expect(paid[casts - 2]).toBeGreaterThan(0);
    expect(paid[casts]).toBeGreaterThan(0);
    expect(amounts[casts - 1]! / amounts[0]!).toBeCloseTo(strength);
    expect(amounts[casts]).toBeCloseTo(amounts[0]!);
  });
});

describe('Rezonant: Opiekun', () => {
  const hurt = (r: PerkRig, amount: number) =>
    r.damage.deal(r.playerId, { amount, source: null, tags: ['#test'] });

  it('resMindShield zmniejsza obrażenia po każdym spellu na kilka sekund', async () => {
    const { reduction, durationS } = numbers('resMindShield');
    const r = await rig('resMindShield');
    r.step(press('power'));
    const before = r.health.current;
    hurt(r, 20);
    expect(before - r.health.current).toBeCloseTo(20 * (1 - reduction));
    expect(r.fired('resMindShield')[0]?.activeS).toBe(durationS);
    r.run(durationS + 0.1);
    const later = r.health.current;
    hurt(r, 20);
    expect(later - r.health.current).toBeCloseTo(20);
    expect(r.fired('resMindShield').at(-1)?.activeS).toBe(0);
  });

  it('resPhaseReturn oddaje energię za odbity pocisk', async () => {
    const r = await rig('resPhaseReturn');
    r.energy.set(10);
    r.bus.emit('projectile_reflected', { id: 1, newOwner: r.playerId });
    expect(r.energy.current).toBe(10 + numbers('resPhaseReturn').energy);
    r.bus.emit('projectile_reflected', { id: 1, newOwner: r.playerId + 1 });
    expect(r.energy.current).toBe(10 + numbers('resPhaseReturn').energy);
  });

  it('resLifeEcho leczy ułamkiem obrażeń spelli z limitem na sekundę', async () => {
    const { share, maxPerS } = numbers('resLifeEcho');
    const r = await rig('resLifeEcho');
    const id = r.spawn('dummy', 0, -8);
    const spell = (amount: number) => {
      r.damage.health(id)!.set(DUMMY_HP);
      r.spell(id, amount);
    };
    r.health.set(20);
    r.gun(id, 50);
    expect(r.health.current).toBe(20);
    spell(50);
    expect(r.health.current).toBeCloseTo(20 + 50 * share);
    for (let i = 0; i < 10; i++) spell(100);
    expect(r.health.current).toBeCloseTo(20 + maxPerS);
    r.run(1);
    spell(200);
    expect(r.health.current).toBeCloseTo(20 + maxPerS * 2, 0);
  });

  it('resWarp zwalnia świat przy niskim zdrowiu, z odnowieniem', async () => {
    const { healthFraction, worldScale, durationS, cooldownS } =
      numbers('resWarp');
    const r = await rig('resWarp');
    const focus: { worldScale: number; durationS: number }[] = [];
    r.bus.on('focus', (event) => focus.push(event));
    hurt(r, r.health.max * (1 - healthFraction) - 2);
    expect(focus).toEqual([]);
    r.run(1);
    hurt(r, 5);
    expect(focus).toEqual([{ worldScale, durationS }]);
    r.run(1);
    hurt(r, 1);
    expect(focus).toHaveLength(1);
    r.run(cooldownS);
    hurt(r, 1);
    expect(focus).toHaveLength(2);
  });

  it('resAvatar: po wydaniu energii spelle są przez chwilę darmowe', async () => {
    const { energy, durationS } = numbers('resAvatar');
    const r = await rig('resAvatar');
    let spent = 0;
    const cast = () => {
      r.energy.set(r.energy.max);
      r.ready();
      r.step(press('power'));
      const cost = r.energy.max - r.energy.current;
      spent += cost;
      return cost;
    };
    while (spent < energy) expect(cast()).toBeGreaterThan(0);
    expect(r.perks.spells.freeCastS).toBeCloseTo(durationS, 1);
    expect(cast()).toBe(0);
    r.run(durationS);
    expect(cast()).toBeGreaterThan(0);
  });
});

/** Strzelec: prawdziwe strzały w cel na wprost, z wysokości oczu. */
async function shooter(...perks: PerkId[]): Promise<PerkRig> {
  const r = await rig(...perks);
  r.heldItem.reset('gun');
  r.step();
  return r;
}
const weaponOf = (r: PerkRig) => r.weapons[0]!;

describe('Strzelec: Snajper', () => {
  it('gunColdBlood zdejmuje ciepło za strzał w głowę, raz na oddany strzał', async () => {
    const r = await shooter('gunColdBlood');
    const id = r.spawn('colossus', 0, -8);
    const weapon = weaponOf(r);
    r.step(press('attack'));
    r.step(press('attack'));
    weapon.heat.set(60);
    const shot = weapon.shotHeat;
    r.gun(id, 10, { headshot: true });
    expect(weapon.heat.current).toBeCloseTo(
      60 - shot * numbers('gunColdBlood').heatShare,
    );
    const after = weapon.heat.current;
    for (let i = 0; i < 6; i++) r.gun(id, 10, { headshot: true });
    expect(weapon.heat.current).toBeGreaterThan(after - shot * 3);
    r.gun(id, 10);
    expect(weapon.heat.current).toBeGreaterThan(after - shot * 3);
  });

  it('gunColdBlood leczy tylko za zabójstwo strzałem w głowę', async () => {
    const r = await shooter('gunColdBlood');
    r.health.set(40);
    r.gun(r.spawn('dummy', 0, -5), 1e6);
    expect(r.health.current).toBeCloseTo(40);
    r.gun(r.spawn('dummy', 2, -5), 1e6, { headshot: true });
    expect(r.health.current).toBeCloseTo(40 + numbers('gunColdBlood').health);
  });

  it('gunWeakSpot wzmacnia tylko strzały w głowę', async () => {
    const r = await shooter('gunWeakSpot');
    const id = r.spawn('dummy', 0, -5);
    const body = damageTo(r, id, () => r.gun(id, 10));
    const head = damageTo(r, id, () => r.gun(id, 10, { headshot: true }));
    expect(head / body).toBeCloseTo(1 + numbers('gunWeakSpot').damage);
  });

  it('gunPierce: pocisk rani też wroga za pierwszym', async () => {
    const shoot = async (...perks: PerkId[]) => {
      const r = await shooter(...perks);
      const a = r.spawn('dummy', 0, -4);
      const b = r.spawn('dummy', 0, -6.5);
      r.step(press('attack'));
      r.run(0.4);
      return { first: DUMMY_HP - r.hp(a), second: DUMMY_HP - r.hp(b) };
    };
    const plain = await shoot();
    expect(plain.first).toBeGreaterThan(0);
    expect(plain.second).toBe(0);
    const pierced = await shoot('gunPierce');
    expect(pierced.first).toBeCloseTo(plain.first);
    expect(pierced.second / pierced.first).toBeCloseTo(
      1 - numbers('gunPierce').falloff,
      1,
    );
  });

  it('gunDeadeye ładuje mocny strzał po sekundzie celowania i zużywa go', async () => {
    const { chargeS, damage } = numbers('gunDeadeye');
    const shot = async (aimS: number, ...perks: PerkId[]) => {
      const r = await shooter(...perks);
      const id = r.spawn('dummy', 0, -5);
      r.run(aimS, hold('aim'));
      r.step({ ...press('attack'), held: new Set(['attack', 'aim']) });
      r.run(0.3, hold('aim'));
      return { r, dealt: DUMMY_HP - r.hp(id) };
    };
    const plain = await shot(chargeS + 0.6);
    const quick = await shot(0.4, 'gunDeadeye');
    const charged = await shot(chargeS + 0.6, 'gunDeadeye');
    expect(quick.dealt).toBeCloseTo(plain.dealt);
    expect(charged.dealt / plain.dealt).toBeCloseTo(1 + damage);
    expect(charged.r.hits[0]!.tags).toContain('#critical');
    expect(quick.r.hits[0]!.tags).not.toContain('#critical');
    expect(charged.r.perks.weapon.armed.critical).toBe(false);
  });

  it('gunDeathMark znaczy najbliższych po zabójstwie w głowę', async () => {
    const { targets, bonus } = numbers('gunDeathMark');
    const r = await shooter('gunDeathMark');
    const victim = r.spawn('gunner', 0, -5);
    const others = [2, 4, -2, -4, 8].map((x) => r.spawn('dummy', x, -5));
    const clean = damageTo(r, others[0]!, () => r.gun(others[0]!, 10));
    r.gun(victim, 9999, { headshot: true });
    const marked = others.filter((id) => r.statuses.has(id, 'marked'));
    expect(marked).toHaveLength(targets);
    expect(marked).not.toContain(others[4]);
    expect(
      damageTo(r, others[0]!, () => r.gun(others[0]!, 10)) / clean,
    ).toBeCloseTo(1 + bonus);
  });
});

describe('Strzelec: Szturm', () => {
  it('gunRapidLock przyspiesza broń palną, ale nie ostrze', async () => {
    const r = await rig('gunRapidLock');
    const base = (await rig()).playerStats.get('attackSpeed');
    expect(r.playerStats.get('attackSpeed')).toBeCloseTo(base);
    r.heldItem.reset('gun');
    expect(r.playerStats.get('attackSpeed') / base).toBeCloseTo(
      1 + numbers('gunRapidLock').attackSpeed,
    );
    r.heldItem.reset('blade');
    expect(r.playerStats.get('attackSpeed')).toBeCloseTo(base);
  });

  it('gunDualPrimary działa w ekwipunku', () => {
    expect(talentIndex.get('gunDualPrimary')!.node.effects.perks).toHaveLength(
      1,
    );
  });

  it('gunRunCool: doskok zrzuca część ciepła', async () => {
    const heatAfterDash = (r: PerkRig) => {
      r.heldItem.reset('gun');
      weaponOf(r).heat.set(80);
      r.step(press('dash', 'moveForward'));
      return weaponOf(r).heat.current;
    };
    const { off, on } = await compare('gunRunCool', heatAfterDash);
    const max = weaponOf(open[0]!).heat.max;
    expect(off - on).toBeCloseTo(max * numbers('gunRunCool').heatShare, 0);
  });

  it('gunRunCool: po doskoku gracz przez chwilę dostaje mniej', async () => {
    const r = await shooter('gunRunCool');
    const taken = () => {
      const before = r.health.current;
      r.damage.deal(r.playerId, {
        amount: 10,
        source: null,
        tags: ['#gun'],
        knockback: 0,
      });
      r.run(1);
      return (before - r.health.current) / 10;
    };
    expect(taken()).toBeCloseTo(1);
    r.step(press('dash', 'moveForward'));
    expect(taken()).toBeCloseTo(1 - numbers('gunRunCool').guard);
    r.run(numbers('gunRunCool').guardS);
    expect(taken()).toBeCloseTo(1);
  });

  it('gunHotBarrel rośnie z ciepłem broni', async () => {
    const r = await shooter('gunHotBarrel');
    const id = r.spawn('dummy', 0, -5);
    const weapon = weaponOf(r);
    const at = (fraction: number) => {
      weapon.heat.set(weapon.heat.max * fraction);
      return damageTo(r, id, () => r.gun(id, 10));
    };
    const cold = at(0);
    expect(at(0.5) / cold).toBeCloseTo(1 + numbers('gunHotBarrel').damage / 2);
    expect(at(1) / cold).toBeCloseTo(1 + numbers('gunHotBarrel').damage);
  });

  it('gunOverdrive: zamiast blokady strzela bez ciepła, potem ma odnowienie', async () => {
    const { durationS, endHeat, cooldownS } = numbers('gunOverdrive');
    const r = await shooter('gunOverdrive');
    const weapon = weaponOf(r);
    const overheat = () => {
      weapon.heat.set(weapon.heat.max - 1);
      r.step(press('attack'));
    };
    overheat();
    expect(weapon.overdrive).toBe(true);
    expect(weapon.overheated).toBe(false);
    const fired: unknown[] = [];
    r.bus.on('weapon_fired', (event) => fired.push(event));
    for (let i = 0; i < 6; i++) {
      r.run(0.3);
      r.step(press('attack'));
    }
    expect(fired.length).toBeGreaterThan(4);
    r.run(durationS - 1.8);
    expect(weapon.overdrive).toBe(false);
    expect(weapon.overheated).toBe(false);
    expect(weapon.heat.fraction).toBeLessThanOrEqual(endHeat + 0.01);
    r.run(0.3);
    overheat();
    expect(weapon.overheated).toBe(true);
    weapon.reset();
    r.run(cooldownS);
    overheat();
    expect(weapon.overdrive).toBe(true);
  });
});

describe('Strzelec: Saper', () => {
  it('gunShrapnel powiększa promień i obrażenia wybuchów', async () => {
    const { radius, damage } = numbers('gunShrapnel');
    const r = await shooter('gunShrapnel');
    expect(blastRadius(4, r.playerStats)).toBeCloseTo(4 * (1 + radius));
    expect(blastRadius(4, (await rig()).playerStats)).toBeCloseTo(4);
    const id = r.spawn('dummy', 0, -5);
    const plain = damageTo(r, id, () => r.gun(id, 10));
    const blast = damageTo(r, id, () =>
      r.gun(id, 10, { tags: ['#gun', '#explosion'] }),
    );
    expect(blast / plain).toBeCloseTo(1 + damage);
  });

  it('gunThermal podpala cel trafiony z broni', async () => {
    const r = await shooter('gunThermal');
    const id = r.spawn('dummy', 0, -5);
    r.cut(id, 5);
    expect(r.statuses.has(id, 'burning')).toBe(false);
    r.gun(id, 5);
    expect(r.statuses.remaining(id, 'burning')).toBeCloseTo(
      numbers('gunThermal').durationS,
    );
    const before = r.hp(id);
    r.run(1.2);
    expect(r.hp(id)).toBeLessThan(before);
  });

  it('gunArcRelay przeskakuje tylko z płonącego celu', async () => {
    const r = await shooter('gunArcRelay');
    const a = r.spawn('dummy', 0, -5);
    const b = r.spawn('dummy', 2, -5);
    r.gun(a, 40);
    expect(r.hp(b)).toBe(DUMMY_HP);
    r.statuses.apply(a, { id: 'burning', durationS: 5 }, r.playerId);
    r.gun(a, 40);
    expect(DUMMY_HP - r.hp(b)).toBeCloseTo(40 * numbers('gunArcRelay').damage);
  });

  it('gunChainReaction: płonący po śmierci wybucha i podpala, a wybuchy się łańcuchują', async () => {
    const { damage } = numbers('gunChainReaction');
    const r = await shooter('gunChainReaction');
    const a = r.spawn('gunner', 0, -5);
    const b = r.spawn('gunner', 2.5, -5, 10);
    const c = r.spawn('dummy', 5.5, -5);
    r.statuses.apply(a, { id: 'burning', durationS: 5 }, r.playerId);
    r.gun(a, 9999);
    expect(r.hp(b)).toBe(10);
    r.run(0.25);
    expect(r.hp(b)).toBe(0);
    expect(DUMMY_HP - r.hp(c)).toBeLessThan(damage);
    // Zabity wybuchem nie płonął przed trafieniem, więc łańcuch wymaga wcześniejszego ognia.
    const d = r.spawn('gunner', -8, -5, 10);
    const e = r.spawn('dummy', -10, -5);
    r.statuses.apply(d, { id: 'burning', durationS: 5 }, r.playerId);
    r.statuses.apply(e, { id: 'burning', durationS: 5 }, r.playerId);
    r.gun(d, 9999);
    r.run(0.25);
    expect(DUMMY_HP - r.hp(e)).toBeGreaterThanOrEqual(damage - 1);
    expect(r.statuses.has(e, 'burning')).toBe(true);
  });

  it('gunSparkArsenal: co czwarte zabójstwo z broni ładuje strzał wybuchowy', async () => {
    const { kills, damage } = numbers('gunSparkArsenal');
    const r = await shooter('gunSparkArsenal');
    for (let i = 0; i < kills; i++) {
      expect(r.perks.weapon.armed.explosive).toBe(false);
      r.gun(r.spawn('gunner', 6, -14), 9999);
      r.run(0.1);
    }
    expect(r.perks.weapon.armed.explosive).toBe(true);
    const a = r.spawn('dummy', 0, -5);
    const side = r.spawn('dummy', 2, -5);
    r.step(press('attack'));
    r.run(0.4);
    expect(DUMMY_HP - r.hp(side)).toBeCloseTo(damage);
    expect(DUMMY_HP - r.hp(a)).toBeGreaterThan(damage);
    expect(r.perks.weapon.armed.explosive).toBe(false);
  });
});

/** Pocisk wroga lecący w gracza z `z` metrów. */
function incoming(r: PerkRig, shooterId: number, z = -4, x = 0): void {
  const y = r.player.getState().position.y + 0.5;
  r.scene.fireEncounterProjectile({
    owner: shooterId,
    team: 'enemy',
    origin: { x, y, z },
    dir: { x: 0, y: 0, z: 1 },
    speed: 25,
    damage: 10,
    lifetimeS: 3,
    tags: ['#gun'],
  });
}

describe('Walka wręcz: Szermierz', () => {
  it('melPerfectParry wydłuża okno parady i dodaje energię', async () => {
    const { window, energy } = numbers('melPerfectParry');
    const parry = async (blockedFor: number, ...perks: PerkId[]) => {
      const r = await rig(...perks);
      const id = r.spawn('dummy', 0, -9);
      r.energy.set(20);
      const ms = tuningWindow(r) * blockedFor;
      r.run(ms / 1000, press('block'));
      const reflected: unknown[] = [];
      r.bus.on('projectile_reflected', (event) => reflected.push(event));
      incoming(r, id, -1.6);
      r.run(0.1, hold('block'));
      return { parried: reflected.length > 0, energy: r.energy.current };
    };
    const base = await parry(0.3);
    const good = await parry(0.3, 'melPerfectParry');
    expect(base.parried).toBe(true);
    expect(good.energy - base.energy).toBeCloseTo(energy);
    // Między starym a nowym końcem okna.
    expect((await parry(1.05)).parried).toBe(false);
    expect((await parry(1.05, 'melPerfectParry')).parried).toBe(true);
    expect(open[1]!.perks.blade.parryWindow).toBeCloseTo(1 + window);
  });

  it('melRiposte wzmacnia tylko pierwszy cios po paradzie', async () => {
    const r = await rig('melRiposte');
    const id = r.spawn('dummy', 0, -2.2);
    const swing = () => {
      const before = r.hp(id);
      r.step(press('attack'));
      r.run(0.9);
      return before - r.hp(id);
    };
    const normal = swing();
    expect(normal).toBeGreaterThan(0);
    r.scene.teleportPlayer({ x: 0, y: 0, z: r.at(id).z + 1.7 }, 0);
    r.bus.emit('parry_success', {
      defender: r.playerId,
      projectileId: 1,
      point: { x: 0, y: 1, z: 0 },
    } as never);
    const riposte = swing();
    expect(riposte / normal).toBeCloseTo(1 + numbers('melRiposte').damage, 1);
    r.scene.teleportPlayer({ x: 0, y: 0, z: r.at(id).z + 1.7 }, 0);
    expect(swing()).toBeCloseTo(normal, 0);
  });

  it('melReturnFire: odbity pocisk goni strzelca i bije mocniej', async () => {
    const reflect = async (...perks: PerkId[]) => {
      const r = await rig(...perks);
      const id = r.spawn('dummy', 0, -12);
      r.run(0.02, press('block'));
      incoming(r, id, -1.6);
      r.run(0.05, hold('block'));
      r.run(1.2, hold('block'));
      return DUMMY_HP - r.hp(id);
    };
    const plain = await reflect();
    const boosted = await reflect('melReturnFire');
    expect(plain).toBeGreaterThan(0);
    expect(boosted / plain).toBeCloseTo(1 + numbers('melReturnFire').damage, 1);
    // Pocisk lecący obok skręca do strzelca.
    const r = await rig('melReturnFire');
    const id = r.spawn('dummy', 4, -12);
    const { y } = r.player.getState().position;
    const projectile = r.projectiles.spawn({
      owner: r.playerId,
      team: 'player',
      origin: { x: 0, y, z: -1 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 25,
      damage: 10,
      lifetimeS: 3,
      tags: ['#gun'],
    });
    r.bus.emit('projectile_reflected', {
      id: projectile!,
      newOwner: r.playerId,
      previousOwner: id,
    });
    r.run(1.2);
    expect(DUMMY_HP - r.hp(id)).toBeGreaterThan(0);
  });

  it('melRhythm przyspiesza ostrze po trafieniach i gaśnie', async () => {
    const { attackSpeed, stacks, durationS } = numbers('melRhythm');
    const r = await rig('melRhythm');
    const id = r.spawn('colossus', 0, -8);
    const base = r.playerStats.get('attackSpeed');
    r.cut(id, 1);
    expect(r.playerStats.get('attackSpeed') / base).toBeCloseTo(
      1 + attackSpeed,
    );
    for (let i = 0; i < stacks + 3; i++) r.cut(id, 1);
    expect(r.playerStats.get('attackSpeed') / base).toBeCloseTo(
      1 + attackSpeed * stacks,
    );
    r.heldItem.reset('gun');
    expect(r.playerStats.get('attackSpeed')).toBeCloseTo(base);
    r.heldItem.reset('blade');
    r.run(durationS + 0.05);
    expect(r.playerStats.get('attackSpeed')).toBeCloseTo(base);
  });

  it('melBladeWave: ostatni cios kombo puszcza falę na odległość', async () => {
    const combo = async (...perks: PerkId[]) => {
      const r = await rig(...perks);
      const id = r.spawn('dummy', 0, -7);
      for (let i = 0; i < 3; i++) {
        r.step(press('attack'));
        r.run(0.3);
      }
      r.run(0.6);
      return r.hits.filter((e) => e.target === id);
    };
    expect(await combo()).toEqual([]);
    const [wave, ...rest] = await combo('melBladeWave');
    expect(rest).toEqual([]);
    expect(wave!.amount / (wave!.headshot ? 1.5 : 1)).toBeCloseTo(
      40 * numbers('melBladeWave').damage,
    );
  });
});

const tuningWindow = (r: PerkRig): number =>
  (r.blade as unknown as { tuning: { melee: { parryWindowMs: number } } })
    .tuning.melee.parryWindowMs;

describe('Walka wręcz: Drapieżnik', () => {
  it('melLightStep daje drugi skok', async () => {
    const { off, on } = await compare('melLightStep', (r) =>
      r.player.stats.get('extraJumps'),
    );
    expect(on - off).toBe(numbers('melLightStep').jumps);
  });

  it('melBloodPulse leczy za zabójstwo wręcz, nie za inne', async () => {
    const r = await rig('melBloodPulse');
    r.health.set(40);
    r.gun(r.spawn('gunner', 0, -5), 9999);
    expect(r.health.current).toBe(40);
    r.cut(r.spawn('gunner', 2, -5), 9999);
    expect(r.health.current).toBe(40 + numbers('melBloodPulse').health);
  });

  it('melThroatLeap: doskok rani po drodze, a zabójstwo go odnawia', async () => {
    const { damage } = numbers('melThroatLeap');
    const r = await rig('melThroatLeap');
    r.heldItem.reset('gun');
    const id = r.spawn('dummy', 1, -2.5);
    r.step(press('dash', 'moveForward'));
    r.run(0.4, hold('moveForward'));
    expect(r.hits.filter((e) => e.target === id).map((e) => e.amount)).toEqual([
      damage,
    ]);
    expect(r.player.getState().dashCooldownS).toBeGreaterThan(0);
    r.gun(r.spawn('gunner', 5, -14), 9999);
    expect(r.player.getState().dashCooldownS).toBe(0);
  });

  it('melExecutioner podnosi próg egzekucji i wydłuża odporność', async () => {
    const { threshold, invulnS } = numbers('melExecutioner');
    const executable = async (...perks: PerkId[]) => {
      const r = await rig(...perks);
      const id = r.spawn('gunner', 0, -2);
      r.hit(id, { amount: 45 * (1 - 0.25 - threshold / 2) });
      r.step();
      return { r, id, ready: r.scene.query('executeTarget') };
    };
    const execute = (rig: PerkRig) =>
      (
        rig.scene as unknown as {
          execute: { tryExecute(): boolean; invulnerable(): boolean };
        }
      ).execute;
    const plain = await executable();
    expect(execute(plain.r).tryExecute()).toBe(false);
    const { r, id } = await executable('melExecutioner');
    expect(execute(r).tryExecute()).toBe(true);
    r.run(invulnS - 0.2);
    expect(r.hp(id)).toBe(0);
    expect(execute(r).invulnerable()).toBe(true);
    r.run(0.4);
    expect(execute(r).invulnerable()).toBe(false);
  });

  it('melFrenzy: trzy szybkie zabójstwa dają premie na czas', async () => {
    const p = numbers('melFrenzy');
    const r = await rig('melFrenzy');
    const read = () =>
      [
        r.playerStats.get('damage'),
        r.playerStats.get('attackSpeed'),
        computeStat(7, r.player.stats.modifiers('moveSpeed')),
      ] as const;
    const base = read();
    const kill = () => r.cut(r.spawn('gunner', 4, -10), 9999);
    kill();
    r.run(p.windowS + 0.1);
    kill();
    kill();
    expect(read()).toEqual(base);
    kill();
    const now = read();
    expect(now[0] / base[0]).toBeCloseTo(1 + p.damage);
    expect(now[1] / base[1]).toBeCloseTo(1 + p.attackSpeed);
    expect(now[2] / base[2]).toBeCloseTo(1 + p.moveSpeed);
    r.run(p.durationS + 0.05);
    expect(read()).toEqual(base);
  });
});

describe('Walka wręcz: Pancernik', () => {
  it('melHardGuard: blok przepuszcza mniej i kosztuje mniej energii', async () => {
    const block = (r: PerkRig) => {
      const id = r.spawn('dummy', 0, -3);
      r.run(0.5, press('block'));
      const health = r.health.current;
      const energy = r.energy.current;
      r.damage.deal(r.playerId, {
        amount: 30,
        source: id,
        tags: ['#melee'],
        dir: { x: 0, y: 0, z: 1 },
        point: { x: 0, y: 1, z: -0.8 },
      });
      return {
        lost: health - r.health.current,
        paid: energy - r.energy.current,
      };
    };
    const plain = block(await rig());
    const hard = block(await rig('melHardGuard'));
    const { reduction, energy } = numbers('melHardGuard');
    expect(plain.lost).toBeGreaterThan(0);
    expect(hard.lost / plain.lost).toBeCloseTo(1 - reduction);
    expect(hard.paid / plain.paid).toBeCloseTo(1 - energy);
  });

  it('melTitanArm: ciężki cios zdejmuje odporność i osłabia cel', async () => {
    const { bonus, durationS } = numbers('melTitanArm');
    const r = await rig('melTitanArm');
    const id = r.spawn('helixGuard', 0, -5);
    r.damage.health(id)!.set(72);
    r.damage.setDamageTakenScale?.(id, { ranged: 0.5 });
    const armoured = damageTo(r, id, () => r.gun(id, 4));
    expect(armoured).toBeCloseTo(2);
    r.cut(id, 1, { tags: ['#melee', '#heavy'] });
    expect(r.statuses.remaining(id, 'sundered')).toBeCloseTo(durationS);
    expect(damageTo(r, id, () => r.gun(id, 4))).toBeCloseTo(4 * (1 + bonus));
  });

  it('melBoomerang: rzucone ostrze rani także w drodze powrotnej', async () => {
    const thrown = (r: PerkRig) => {
      const id = r.spawn('dummy', 0, -6);
      r.step(press('bladeThrow'));
      r.run(2.2);
      return DUMMY_HP - r.hp(id);
    };
    const { off, on } = await compare('melBoomerang', thrown);
    expect(off).toBeGreaterThan(0);
    expect(on / off).toBeCloseTo(1 + numbers('melBoomerang').damage);
  });

  it('melQuake: ciężki cios rani dookoła na ziemi, latających nie', async () => {
    const { damage, radiusM } = numbers('melQuake');
    const r = await rig('melQuake');
    const near = r.spawn('dummy', 4, 2);
    const flying = r.scene.spawnEncounterEnemy('drone', {
      x: -4,
      y: 3,
      z: 2,
    })!;
    const far = r.spawn('dummy', 0, -2 - radiusM);
    const flyingHp = r.hp(flying);
    r.step(press('attack'));
    r.run(1.2, hold('attack'));
    r.run(0.6);
    expect(r.fired('melQuake')).toHaveLength(1);
    expect(DUMMY_HP - r.hp(near)).toBeCloseTo(damage);
    expect(r.hp(flying)).toBe(flyingHp);
    expect(r.hp(far)).toBe(DUMMY_HP);
    expect(r.effects.some((e) => e.kind === 'ring')).toBe(true);
  });

  it('melUndying: śmiertelny cios zostawia 1 zdrowia raz na pokój', async () => {
    const { damage, invulnS } = numbers('melUndying');
    const r = await rig('melUndying');
    const id = r.spawn('dummy', 0, -4);
    const died: unknown[] = [];
    r.bus.on('player_died', (event) => died.push(event));
    const kill = () =>
      r.damage.deal(r.playerId, { amount: 9999, source: id, tags: ['#test'] });
    kill();
    expect(r.health.current).toBe(1);
    kill();
    expect(r.health.current).toBe(1);
    r.step();
    expect(DUMMY_HP - r.hp(id)).toBeCloseTo(damage);
    r.run(invulnS + 0.1);
    kill();
    expect(r.health.current).toBe(0);
    expect(died).toHaveLength(1);
  });
});
