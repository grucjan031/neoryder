import { describe, it, expect } from 'vitest';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { medalAt, speedrun, raceTime } from '../../src/world/speedrun';
import { isoWeek, weeklyChallenge, validWeek } from '../../src/world/weekly';
import { createMemorySaveStore } from '../../src/core/save';
import { missionDefinitions } from '../../src/world/missions';
const id = 'm01-maszty',
  date = '2026-01-01T00:00:00.000Z';
describe('Na czas', () => {
  it('każda misja ma progi domknięte i uporządkowane', () => {
    expect(Object.keys(speedrun.missions).sort()).toEqual(
      [...missionDefinitions.values()]
        .filter((m) => m.level && m.kind !== 'side')
        .map((m) => m.id)
        .sort(),
    );
    for (const [id, t] of Object.entries(speedrun.missions)) {
      expect(
        [t.gold, t.silver, t.bronze, t.bronze + 0.01].map((s) =>
          medalAt(id, s),
        ),
      ).toEqual(['gold', 'silver', 'bronze', null]);
    }
  });
  it.each([
    [0, '0:00.0'],
    [59.94, '0:59.9'],
    [59.96, '1:00.0'],
    [61.2, '1:01.2'],
    [600, '10:00.0'],
  ])('formatuje %ss jako %s', (s, label) => {
    expect(raceTime(s)).toBe(label);
  });
  it('wypłaca po razie za lepszą klasę medalu i trzyma pięć najlepszych wyników', () => {
    const state = createStarterMetaState(),
      meta = new MetaManager(state);
    const t = speedrun.missions[id]!;
    const results = [
      t.bronze,
      t.bronze,
      t.silver,
      t.gold,
      t.gold - 1,
      t.gold + 1,
      t.gold - 2,
    ].map((s) => meta.recordSpeedrun(id, s, date));
    expect(results.map(({ reward }) => reward)).toEqual([
      speedrun.rewards.bronze,
      null,
      speedrun.rewards.silver,
      speedrun.rewards.gold,
      null,
      null,
      null,
    ]);
    expect(results.map(({ rank }) => rank)).toEqual([1, 2, 1, 1, 1, 3, 1]);
    expect(meta.recordSpeedrun(id, t.bronze, date)).toMatchObject({
      rank: null,
      reward: null,
    });
    expect(meta.state.data - state.data).toBe(70);
    expect(meta.state.cores - state.cores).toBe(1);
    expect(meta.state.speedrun[id]?.history.map((r) => r.s)).toEqual([
      t.gold - 2,
      t.gold - 1,
      t.gold,
      t.gold + 1,
      t.silver,
    ]);
    expect(meta.state.achievements.counters.speedrun_gold).toBe(1);
    for (const other of Object.keys(speedrun.missions).slice(1, 5))
      meta.recordSpeedrun(other, 1, date);
    expect(meta.hasAchievement('zloty-kurier')).toBe(true);
  });
  it('uzupełnia starszy zapis bez utraty postępu', () => {
    const { speedrun, weekly, ...old } = createStarterMetaState();
    old.data = 202;
    expect(metaStateSchema.parse(old)).toEqual({ ...old, speedrun, weekly });
  });
});
describe('Wyzwanie tygodnia', () => {
  it.each([
    ['2016-01-01', '2015-W53'],
    ['2017-01-01', '2016-W52'],
    ['2018-12-31', '2019-W01'],
    ['2021-01-04', '2021-W01'],
  ])('%s → %s', (d, w) => expect(isoWeek(new Date(d))).toBe(w));
  it('losuje dwa różne mutatory na cały tydzień', () => {
    expect(validWeek('2021-W53')).toBe(false);
    expect(validWeek('2020-W53')).toBe(true);
    const draw = (d: string) => weeklyChallenge(isoWeek(new Date(d)));
    const a = draw('2026-11-30'),
      b = draw('2026-12-06');
    expect(a).toEqual(b);
    expect(new Set(a.mutators.map((m) => m.id)).size).toBe(2);
    const draws = Array.from({ length: 8 }, (_, i) =>
      weeklyChallenge('2026-W0' + (i + 1)),
    );
    expect(
      new Set(
        draws.map((c) => [c.loadout, ...c.mutators.map((m) => m.id)].join()),
      ).size,
    ).toBeGreaterThan(1);
  });
  it('przyznaje nagrodę po celu tylko raz, również przy opóźnionym wyniku', () => {
    const state = createStarterMetaState(),
      meta = new MetaManager(state);
    const goal = weeklyChallenge('2020-W53').goal,
      next = weeklyChallenge('2021-W01').goal;
    expect(meta.claimWeekly('2020-W53', goal - 1)).toBe(false);
    expect(meta.claimWeekly('2020-W53', goal)).toBe(true);
    expect(meta.claimWeekly('2020-W53', goal + 1)).toBe(false);
    expect(meta.claimWeekly('2021-W01', next)).toBe(true);
    expect(meta.claimWeekly('2020-W53', goal)).toBe(false);
    expect(meta.state.data - state.data).toBe(120);
    expect(meta.state.cores - state.cores).toBe(4);
  });
  it('ogranicza ranking do dziesięciu wyników osobno dla każdego tygodnia', async () => {
    const save = createMemorySaveStore().endless!;
    for (let wave = 0; wave < 12; wave++)
      await save.finish({ wave, elapsedS: 20 }, undefined, 'weekly:2026-W01');
    expect(
      (await save.loadBoard('weekly:2026-W01')).map((r) => r.wave),
    ).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    expect(await save.loadBest('weekly:2026-W02')).toBeNull();
    expect(await save.loadBest('freeplay')).toBeNull();
  });
});
