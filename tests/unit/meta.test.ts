import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import type { GameEvents } from '../../src/core/events';
import type { RunSummary } from '../../src/core/runTypes';
import {
  MetaManager,
  computeRunRewards,
  defaultMetaRules,
  levelFromXp,
  runIdOf,
  talentPoints,
} from '../../src/progression/meta';
import { talentIndex } from '../../src/progression/talentSchema';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { loadoutSchema } from '../../src/progression/loadout';
import { runRewardsConfig } from '../../src/progression/runRewardCards';
import { MAX_APPLIED_RUN_IDS, MAX_LAST_RUNS } from '../../src/core/metaTypes';

const { xpToNext } = defaultMetaRules.progression.levels;
const rules = defaultMetaRules.progression.rewards;
const threat = defaultMetaRules.threat;

function summary(over: Partial<RunSummary> = {}): RunSummary {
  return {
    outcome: 'death',
    seed: 's',
    loadoutId: 'custom',
    elapsedS: 300,
    kills: 10,
    roomsCleared: 3,
    elitesCleared: 1,
    threatLevel: 0,
    layerReached: 1,
    implants: [],
    damage: {} as RunSummary['damage'],
    ...over,
  };
}

function make(bus?: EventBus) {
  return new MetaManager(createStarterMetaState(), bus);
}

describe.each(['debugAddXp', 'debugAddData'] as const)('%s', (method) => {
  it.each([NaN, Infinity, -Infinity, -1])(
    'odrzuca %s bez zmiany stanu',
    (amount) => {
      const meta = make();
      const before = meta.serialize();
      expect(() => meta[method](amount)).toThrow(
        'Wartość musi być skończoną liczbą ≥ 0.',
      );
      expect(meta.serialize()).toEqual(before);
    },
  );
});

describe('levelFromXp', () => {
  it('poziom 1 przy 0 XP i progi', () => {
    expect(levelFromXp(0, xpToNext)).toEqual({
      level: 1,
      xpIntoLevel: 0,
      xpForNext: xpToNext[0],
    });
    expect(levelFromXp(xpToNext[0]! - 1, xpToNext).level).toBe(1);
    const at = levelFromXp(xpToNext[0]!, xpToNext);
    expect(at.level).toBe(2);
    expect(at.xpIntoLevel).toBe(0);
    expect(at.xpForNext).toBe(xpToNext[1]);
  });
  it('limit poziomu i dalsze sumowanie XP', () => {
    const total = xpToNext.reduce((a, b) => a + b, 0);
    const max = levelFromXp(total, xpToNext);
    expect(max).toEqual({
      level: xpToNext.length + 1,
      xpIntoLevel: 0,
      xpForNext: null,
    });
    expect(levelFromXp(total + 500, xpToNext).xpIntoLevel).toBe(500);
  });
  it('punkty talentów', () => {
    expect(talentPoints(1)).toBe(0);
    expect(talentPoints(5)).toBe(4);
  });
});

describe('computeRunRewards', () => {
  it('śmierć i zwycięstwo wg danych i rewardMult', () => {
    const death = computeRunRewards(summary(), threat[0]!, rules);
    expect(death).toEqual({
      xp: 3 * rules.xpPerRoom + rules.xpPerElite,
      data: Math.round(
        3 * rules.dataPerRoom + rules.dataPerElite + 10 * rules.dataPerKill,
      ),
    });
    const t = threat[1]!;
    const win = computeRunRewards(summary({ outcome: 'victory' }), t, rules);
    expect(win.xp).toBe(
      Math.round(
        (3 * rules.xpPerRoom + rules.xpPerElite + rules.xpVictory) *
          t.rewardMult,
      ),
    );
    expect(win.data).toBe(
      Math.round(
        (3 * rules.dataPerRoom +
          rules.dataPerElite +
          10 * rules.dataPerKill +
          rules.dataVictory) *
          t.rewardMult,
      ) + t.victoryData,
    );
  });
  it('runIdOf', () => {
    expect(runIdOf({ seed: 'abc', startedAtMs: 5 })).toBe('abc:5');
  });
});

describe('MetaManager.applyRun', () => {
  it('stosuje nagrody, statystyki i zdarzenia', () => {
    const bus = new EventBus();
    const events: string[] = [];
    bus.on('meta_rewards', (e) => events.push(`r${e.levelAfter}`));
    bus.on('level_up', (e) => events.push(`l${e.level}`));
    const meta = make(bus);
    const res = meta.applyRun(
      summary({ outcome: 'victory', roomsCleared: 20, elapsedS: 500 }),
      'a',
    );
    expect(res.applied).toBe(true);
    expect(res.levelAfter).toBeGreaterThan(res.levelBefore);
    expect(events[0]).toBe(`r${res.levelAfter}`);
    expect(events.length).toBe(1 + res.levelAfter - res.levelBefore);
    const s = meta.state;
    expect(s.xp).toBe(res.rewards.xp);
    expect(s.stats).toMatchObject({ runs: 1, victories: 1, bestVictoryS: 500 });
    meta.applyRun(summary({ outcome: 'victory', elapsedS: 400 }), 'b');
    meta.applyRun(summary({ outcome: 'victory', elapsedS: 600 }), 'c');
    expect(meta.state.stats.bestVictoryS).toBe(400);
    expect(meta.state.lastRuns[0]?.runId).toBe('c');
  });
  it('idempotentne po runId', () => {
    const meta = make();
    meta.applyRun(summary(), 'x');
    const before = meta.serialize();
    const res = meta.applyRun(summary(), 'x');
    expect(res.applied).toBe(false);
    expect(meta.serialize()).toEqual(before);
  });
  it('przycina historię i identyfikatory', () => {
    const meta = make();
    for (let i = 0; i < 30; i += 1) meta.applyRun(summary(), `r${i}`);
    const s = meta.state;
    expect(s.lastRuns).toHaveLength(MAX_LAST_RUNS);
    expect(s.appliedRunIds).toHaveLength(MAX_APPLIED_RUN_IDS);
    expect(s.appliedRunIds).not.toContain('r0');
    expect(s.appliedRunIds).toContain('r29');
  });
  it('threat.max rośnie tylko po zwycięstwie na max i do limitu', () => {
    const meta = make();
    meta.applyRun(summary({ outcome: 'death', threatLevel: 0 }), 'a');
    expect(meta.state.threat.max).toBe(0);
    const res = meta.applyRun(
      summary({ outcome: 'victory', threatLevel: 0 }),
      'b',
    );
    expect(res.threatUnlocked).toBe(true);
    expect(meta.state.threat.max).toBe(1);
    meta.applyRun(summary({ outcome: 'victory', threatLevel: 0 }), 'c');
    expect(meta.state.threat.max).toBe(1);
    const last = threat.length - 1;
    for (let i = 1; i <= last + 2; i += 1)
      meta.applyRun(
        summary({ outcome: 'victory', threatLevel: meta.state.threat.max }),
        `t${i}`,
      );
    expect(meta.state.threat.max).toBe(last);
  });
});

describe('MetaManager zakupy i ekwipunek', () => {
  it.each([false, true])(
    'zapisuje tylko zwalidowane moduły (niezgodny odblokowany: %s)',
    (unlocked) => {
      const state = createStarterMetaState();
      state.unlocks.push('weapon:sniper', 'module:ricochet');
      if (unlocked) state.unlocks.push('module:collimator');
      const meta = new MetaManager(state);
      const choice = {
        ...state.loadout,
        weapons: ['sniper'],
        modules: { sniper: ['ricochet', 'collimator', 'unknown-module'] },
      };
      meta.setLoadout(choice);
      expect(meta.state.loadout.modules).toEqual({ sniper: ['ricochet'] });
      choice.modules.sniper.push('pierce');
      expect(meta.serialize().loadout.modules).toEqual({
        sniper: ['ricochet'],
      });
      const before = meta.serialize();
      expect(() =>
        meta.setLoadout({ ...choice, modules: { sniper: ['pierce'] } }),
      ).toThrow('nieodblokowany');
      expect(meta.serialize()).toEqual(before);
    },
  );

  it('moduły wymagają odblokowania, właściwej broni i wolnych slotów; walidacja jest atomowa', () => {
    const meta = make();
    const base = meta.state.loadout;
    expect(() =>
      meta.setLoadout({ ...base, modules: { blaster: ['ricochet'] } }),
    ).toThrow('nieodblokowany');
    meta.debugUnlockAll();
    const before = meta.serialize();
    const invalidModules: Record<string, string[]>[] = [
      { blaster: ['ricochet', 'pierce', 'incendiary'] },
      { blaster: ['ricochet', 'ricochet'] },
      { pistol: ['ricochet'] },
    ];
    for (const modules of invalidModules) {
      expect(() => meta.setLoadout({ ...base, modules })).toThrow();
      expect(meta.serialize()).toEqual(before);
    }
    meta.setLoadout({
      ...base,
      weapons: ['blaster', 'rifle'],
      modules: {
        blaster: ['ricochet', 'incendiary', 'collimator'],
        rifle: ['ricochet'],
      },
    });
    const resolved = meta.loadout();
    expect(resolved.modules).toEqual(meta.state.loadout.modules);
    resolved.modules!.blaster!.pop();
    expect(meta.state.loadout.modules.blaster).toEqual([
      'ricochet',
      'incendiary',
      'collimator',
    ]);
  });

  it('nieznane i niepasujące moduły są usuwane z meta przy zmianie ekwipunku', () => {
    const state = createStarterMetaState();
    state.loadout.weapons = ['beam'];
    state.loadout.modules = {
      beam: [
        'unknown',
        'ricochet',
        'superconductor',
        'collimator',
        'incendiary',
      ],
    };
    const meta = MetaManager.restore(state);
    expect(meta.loadout().modules).toEqual({
      beam: ['collimator', 'incendiary'],
    });
    expect(meta.serialize()).toEqual(state);
    meta.debugUnlockAll();
    meta.setLoadout(meta.state.loadout);
    expect(meta.serialize().loadout.modules.beam).toEqual([
      'collimator',
      'incendiary',
    ]);
    expect(meta.loadout().modules).toEqual({
      beam: ['collimator', 'incendiary'],
    });
    expect(MetaManager.restore(meta.serialize()).state).toEqual(meta.state);
  });

  it('pomijane id nie zajmują limitu, ale znane nieodblokowane i nadmiarowe są odrzucane', () => {
    const meta = make();
    expect(() =>
      meta.setLoadout({
        ...meta.state.loadout,
        modules: { blaster: ['unknown', 'collimator'] },
      }),
    ).toThrow('nieodblokowany');
    meta.debugUnlockAll();
    meta.setLoadout({
      ...meta.state.loadout,
      modules: { blaster: ['unknown', 'pierce', 'incendiary', 'scope'] },
    });
    const before = meta.serialize();
    expect(() =>
      meta.setLoadout({
        ...meta.state.loadout,
        modules: { blaster: ['pierce', 'incendiary', 'scope', 'collimator'] },
      }),
    ).toThrow('Limit');
    expect(meta.serialize()).toEqual(before);
  });

  it('ceny i progi modułów są egzekwowane przy zakupie', () => {
    const cases = [
      { id: 'ricochet', currency: 'data', cost: 160, minLevel: 3 },
      { id: 'pierce', currency: 'data', cost: 180, minLevel: 4 },
      { id: 'incendiary', currency: 'data', cost: 200, minLevel: 4 },
      { id: 'superconductor', currency: 'data', cost: 240, minLevel: 5 },
    ] as const;
    for (const { id, currency, cost, minLevel } of cases) {
      const meta = make();
      // Nagroda za pierwszy zakup i bramka Nadprzewodnika to osobne testy naszywek.
      meta.debugGrantAchievement('pierwszy-zakup');
      meta.debugGrantAchievement('reka-strzelca');
      const unlockId = `module:${id}`;
      expect(defaultMetaRules.unlocks.get(unlockId)).toMatchObject({
        cost: { [currency]: cost },
        minLevel,
      });
      const requiredXp = xpToNext
        .slice(0, minLevel - 1)
        .reduce((sum, xp) => sum + xp, 0);
      meta.debugAddXp(requiredXp - 1);
      expect(() => meta.buyUnlock(unlockId)).toThrow(`poziom ${minLevel}`);
      meta.debugAddXp(1);
      expect(() => meta.buyUnlock(unlockId)).toThrow('NOX');
      meta.debugAddData(cost);
      meta.buyUnlock(unlockId);
      expect(meta.state[currency]).toBe(0);
      expect(meta.isUnlocked(unlockId)).toBe(true);
    }
  });
  it('odrzuca zakup bez waluty i poniżej minLevel', () => {
    const meta = make();
    const def = [...defaultMetaRules.unlocks.values()].find(
      (u) => u.minLevel !== undefined && u.minLevel > 1,
    );
    expect(def).toBeDefined();
    meta.debugAddData(1_000_000);
    expect(() => meta.buyUnlock(def!.id)).toThrow();
    const poor = make();
    const cheap = [...defaultMetaRules.unlocks.values()].find(
      (u) =>
        (u.minLevel ?? 1) <= 1 &&
        !poor.isUnlocked(u.id) &&
        (u.cost.data ?? 0) > 0,
    );
    expect(() => poor.buyUnlock(cheap!.id)).toThrow();
  });
  it('zakup odejmuje walutę i emituje zdarzenie', () => {
    const bus = new EventBus();
    const bought: string[] = [];
    bus.on('unlock_purchased', (e) => bought.push(e.id));
    const meta = make(bus);
    meta.debugGrantAchievement('pierwszy-zakup');
    const def = [...defaultMetaRules.unlocks.values()].find(
      (u) => (u.minLevel ?? 1) <= 1 && !meta.isUnlocked(u.id),
    )!;
    meta.debugAddData(1_000_000);
    meta.buyUnlock(def.id);
    expect(meta.isUnlocked(def.id)).toBe(true);
    expect(meta.state.data).toBe(1_000_000 - (def.cost.data ?? 0));
    expect(bought).toEqual([def.id]);
    expect(() => meta.buyUnlock(def.id)).toThrow();
    expect(() => meta.buyUnlock('weapon:nie-ma')).toThrow();
  });
  it('ekwipunek: nieodblokowane i ponad sloty odrzucone, poprawny emituje', () => {
    const bus = new EventBus();
    const got: GameEvents['loadout_changed'][] = [];
    bus.on('loadout_changed', (e) => got.push(e));
    const meta = make(bus);
    const base = meta.state.loadout;
    expect(() =>
      meta.setLoadout({ ...base, weapons: ['railgun-nie-ma'] }),
    ).toThrow();
    expect(() =>
      meta.setLoadout({ ...base, weapons: ['blaster', 'pistol'] }),
    ).toThrow();
    meta.debugUnlockAll();
    expect(meta.dualPrimary).toBe(false);
    expect(meta.powerSlots).toBe(2);
    expect(() =>
      meta.setLoadout({ ...base, weapons: ['blaster', 'blaster'] }),
    ).toThrow();
    // Sloty: 2 — broń główna, 3 — podręczna; druga główna tylko z perkiem.
    expect(() =>
      meta.setLoadout({ ...base, weapons: ['blaster', 'pistol'] }),
    ).toThrow('Slot podręczny');
    expect(() =>
      meta.setLoadout({ ...base, weapons: ['rifle', 'sniper'] }),
    ).toThrow('Podwójny arsenał');
    expect(() =>
      meta.setLoadout({ ...base, weapons: ['rifle', 'sniper', 'pistol'] }),
    ).toThrow();
    meta.setLoadout({ ...base, weapons: ['blaster', 'rifle'] });
    expect(meta.state.loadout.weapons).toEqual(['rifle', 'blaster']);
    expect(got).toHaveLength(1);
    expect(loadoutSchema.safeParse(meta.loadout()).success).toBe(true);
    expect(meta.loadout().id).toBe('custom');
  });
  it('perk Podwójny arsenał: druga broń główna w slocie 3, reset talentów ją zdejmuje', () => {
    const meta = make();
    meta.debugUnlockAll();
    const base = meta.state.loadout;
    meta.setLoadout({
      ...base,
      weapons: ['pistol', 'rifle'],
      modules: { rifle: [], pistol: [] },
    });
    meta.debugGrantTalent('gunDualPrimary');
    expect(meta.dualPrimary).toBe(true);
    meta.setLoadout({ ...base, weapons: ['sniper', 'rifle'], modules: {} });
    expect(meta.state.loadout.weapons).toEqual(['sniper', 'rifle']);
    meta.resetTalents();
    expect(meta.dualPrimary).toBe(false);
    expect(meta.state.loadout.weapons).toEqual(['sniper']);
  });
  it('stary zapis z trzema broniami: zostaje broń główna i podręczna', () => {
    const state = createStarterMetaState();
    state.unlocks.push('weapon:rifle', 'weapon:sniper', 'slot:weapon2');
    state.loadout.weapons = ['blaster', 'rifle', 'sniper'];
    state.loadout.modules = { sniper: ['collimator'] };
    const meta = MetaManager.restore(state);
    expect(meta.state.loadout.weapons).toEqual(['rifle', 'blaster']);
    expect(meta.state.loadout.modules).toEqual({});
  });
  it('selectThreat w zakresie 0..max', () => {
    const bus = new EventBus();
    const levels: number[] = [];
    bus.on('threat_selected', (e) => levels.push(e.level));
    const meta = make(bus);
    expect(() => meta.selectThreat(1)).toThrow();
    meta.applyRun(summary({ outcome: 'victory' }), 'w');
    meta.selectThreat(1);
    expect(meta.state.threat.selected).toBe(1);
    expect(levels).toEqual([1]);
  });
});

describe('MetaManager zapis', () => {
  it('wczytuje stan meta v3 bez modules bez migracji i zachowuje postęp', () => {
    const meta = make();
    meta.debugAddData(217);
    meta.debugGrantTalent('melPerfectParry');
    const old = meta.serialize();
    const { modules: omitted, ...loadout } = old.loadout;
    expect(omitted).toEqual({});
    const restored = MetaManager.restore({ ...old, loadout });
    expect(restored.serialize()).toEqual(old);
    expect(restored.loadout().modules).toEqual({});
  });
  it('restore(serialize()) jest identyczny', () => {
    const meta = make();
    meta.applyRun(summary({ outcome: 'victory' }), 'a');
    meta.debugUnlockAll();
    const copy = MetaManager.restore(meta.serialize());
    expect(copy.serialize()).toEqual(meta.serialize());
    expect(() => MetaManager.restore({ xp: -1 })).toThrow();
  });
  it('state zwraca kopię; debugReset przywraca stan startowy', () => {
    const meta = make();
    meta.state.xp = 999;
    expect(meta.state.xp).toBe(0);
    meta.debugAddXp(500);
    expect(meta.level).toBeGreaterThan(1);
    meta.debugReset();
    expect(meta.serialize()).toEqual(createStarterMetaState());
    expect(meta.freePoints).toBe(0);
  });
});

describe('MetaManager talenty', () => {
  /** Poziom 30 daje 29 punktów talentów. */
  function rich(bus?: EventBus): MetaManager {
    const meta = make(bus);
    meta.debugAddXp(xpToNext.reduce((a, b) => a + b, 0));
    expect(meta.level).toBe(30);
    expect(meta.talentPoints).toBe(29);
    return meta;
  }
  const buyPath = (meta: MetaManager, ids: readonly string[]) =>
    ids.forEach((id) => meta.buyTalent(id));
  const pathOf = (id: string) =>
    talentIndex.get(id)!.path.perks.map((perk) => perk.id);

  it('odrzuca zakup bez punktów, nieznany i powtórzony perk', () => {
    expect(() => make().buyTalent('melPerfectParry')).toThrow(
      'Za mało punktów',
    );
    const meta = rich();
    expect(() => meta.buyTalent('bladeRoot')).toThrow('Nieznany talent');
    meta.buyTalent('melPerfectParry');
    expect(() => meta.buyTalent('melPerfectParry')).toThrow('Już kupione');
    expect(meta.freePoints).toBe(28);
  });

  it('ścieżki walki i Laboratorium kupuje się po kolei według kosztów w danych', () => {
    for (const { path, node, previous } of talentIndex.values()) {
      if (!previous) continue;
      const meta = rich();
      const before = path.perks.slice(0, path.perks.indexOf(previous));
      buyPath(
        meta,
        before.map(({ id }) => id),
      );
      const free = meta.freePoints;
      expect(() => meta.buyTalent(node.id), node.id).toThrow('Wymagany talent');
      meta.buyTalent(previous.id);
      expect(meta.freePoints).toBe(free - previous.cost);
      meta.buyTalent(node.id);
      expect(meta.freePoints).toBe(free - previous.cost - node.cost);
    }
    for (const { path } of talentIndex.values())
      expect(path.perks.map(({ cost }) => cost)).toEqual(
        path.id === 'implantLab' ? [1, 2] : [1, 1, 2, 2, 3],
      );
  });

  it('29 punktów to trzy pełne ścieżki i dwa pierwsze perki, więcej się nie da', () => {
    const meta = rich();
    buyPath(meta, pathOf('resCapacitor'));
    buyPath(meta, pathOf('gunColdBlood'));
    buyPath(meta, pathOf('melPerfectParry'));
    expect(meta.spentPoints).toBe(27);
    for (const tree of ['resonance', 'gunner', 'blade'] as const)
      expect(meta.spentInTree(tree)).toBe(9);
    meta.buyTalent('melLightStep');
    meta.buyTalent('melBloodPulse');
    expect(meta.freePoints).toBe(0);
    expect(() => meta.buyTalent('melThroatLeap')).toThrow('Za mało punktów');
    expect(meta.state.talents).toHaveLength(17);
  });

  it('zakup emituje talents_changed, a reset zwraca wszystkie punkty', () => {
    const bus = new EventBus();
    const events: GameEvents['talents_changed'][] = [];
    bus.on('talents_changed', (e) => events.push(e));
    const meta = rich(bus);
    const ids = ['melPerfectParry', 'resCapacitor', 'gunColdBlood'];
    buyPath(meta, ids);
    expect(events.at(-1)?.talents).toEqual(ids);
    expect(meta.spentPoints).toBe(3);
    meta.resetTalents();
    expect(meta.state.talents).toEqual([]);
    expect(meta.freePoints).toBe(29);
    expect(events.at(-1)?.talents).toEqual([]);
    meta.buyTalent('melPerfectParry');
    expect(meta.freePoints).toBe(28);
  });

  it('trzeci slot spella: otwiera go resThirdPower, reset zdejmuje spell, ale zostawia go kupionego', () => {
    const meta = rich();
    meta.debugUnlockAll();
    expect(meta.powerSlots).toBe(2);
    const three = { ...meta.state.loadout, powers: ['push', 'grab', 'chain'] };
    expect(() => meta.setLoadout(three)).toThrow();
    buyPath(meta, ['resCapacitor', 'resFlow', 'resThirdPower']);
    expect(meta.powerSlots).toBe(3);
    meta.setLoadout(three);
    expect(meta.loadout().powers).toEqual(three.powers);
    meta.resetTalents();
    expect(meta.powerSlots).toBe(2);
    expect(meta.loadout().powers).toEqual(['push', 'grab']);
    expect(meta.powerLevel('chain')).toBeGreaterThan(0);
  });

  it('debugGrantTalent dodaje bez kosztu i odrzuca nieznany id', () => {
    const meta = make();
    meta.debugGrantTalent('melRiposte');
    meta.debugGrantTalent('melRiposte');
    expect(meta.state.talents).toEqual(['melRiposte']);
    expect(() => meta.debugGrantTalent('nope')).toThrow('Nieznany talent');
  });
});

describe('applyRun: misja liniowa (D6)', () => {
  const linear = summary({
    outcome: 'victory',
    missionId: 'm01-maszty',
    missionCompleted: true,
    roomsCleared: 0,
    elitesCleared: 0,
    kills: 12,
    layerReached: 0,
  });

  it('pierwsze ukończenie daje zwykłe nagrody runu i firstClear', () => {
    const meta = make();
    const before = meta.state;
    const first = meta.applyRun(linear, 'first');
    const ordinary = computeRunRewards(linear, threat[0]!, rules);
    expect(first.rewards).toEqual({ ...ordinary, data: ordinary.data + 60 });
    // Osiągnięcia mogą przy pierwszym ukończeniu dodać własną nagrodę.
    expect(meta.state.data - before.data).toBe(
      first.rewards.data +
        first.achievements.reduce((sum, a) => sum + a.reward.data, 0),
    );
    expect(meta.state.xp - before.xp).toBe(ordinary.xp);
    expect(meta.state.lastRuns[0]?.rewards).toEqual(first.rewards);
    expect(meta.state.campaign.completed).toEqual(['m01-maszty']);
  });

  it('kolejne ukończenie daje 25% zwykłych nagród runu bez firstClear', () => {
    const meta = make();
    const first = meta.applyRun(linear, 'first');
    const before = meta.state;
    const second = meta.applyRun(linear, 'second');
    const ordinary = computeRunRewards(linear, threat[0]!, rules);
    const repeat = {
      xp: Math.round(ordinary.xp * runRewardsConfig.missionRepeatMult),
      data: Math.round(ordinary.data * runRewardsConfig.missionRepeatMult),
    };
    expect(runRewardsConfig.missionRepeatMult).toBe(0.25);
    expect(second.rewards).toEqual(repeat);
    expect(first.rewards.data).toBe(ordinary.data + 60);
    expect(repeat.xp).toBeGreaterThan(0);
    expect(repeat.data).toBeGreaterThan(0);
    expect(meta.state.xp - before.xp).toBe(repeat.xp);
    expect(meta.state.data - before.data).toBeGreaterThanOrEqual(repeat.data);
    expect(meta.state.lastRuns[0]?.rewards).toEqual(repeat);
    expect(meta.state.campaign.completed).toEqual(['m01-maszty']);
    expect(second.threatUnlocked).toBe(false);
    expect(meta.state.threat.max).toBe(before.threat.max);
  });

  it('premia za cel dodatkowy płaci raz, także po wczytaniu zapisu', () => {
    const meta = make();
    meta.applyRun(linear, 'first');
    const before = meta.state;
    const bonuses = [
      { id: 'cicho', data: 20 },
      { id: 'szybko', data: 10 },
    ];
    const first = meta.claimMissionBonuses('m01-maszty', [bonuses[0]!]);
    expect([...first]).toEqual([['cicho', 20]]);
    expect(meta.state.data - before.data).toBe(20);
    expect(meta.state.lastRuns[0]!.rewards.data).toBe(
      before.lastRuns[0]!.rewards.data + 20,
    );
    const loaded = MetaManager.restore(meta.serialize());
    loaded.applyRun(linear, 'second');
    expect([...loaded.claimMissionBonuses('m01-maszty', bonuses)]).toEqual([
      ['szybko', 10],
    ]);
    expect(loaded.claimMissionBonuses('m01-maszty', bonuses).size).toBe(0);
    // Ten sam identyfikator premii w innej misji jest osobną premią.
    expect(
      loaded.claimMissionBonuses('m02-punkt-kontrolny', bonuses).size,
    ).toBe(2);
  });

  it.each([false, true])(
    'nieukończona misja liniowa nie daje nagród (wcześniej ukończona: %s)',
    (completed) => {
      const meta = make();
      if (completed) meta.applyRun(linear, 'first');
      for (const outcome of ['death', 'victory'] as const) {
        const failed = meta.applyRun(
          { ...linear, outcome, missionCompleted: false },
          `failed-${outcome}`,
        );
        expect(failed.rewards).toEqual({ xp: 0, data: 0 });
      }
      expect(meta.state.campaign.completed).toEqual(
        completed ? ['m01-maszty'] : [],
      );
    },
  );
});
