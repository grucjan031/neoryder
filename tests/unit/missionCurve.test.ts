import { expect, it } from 'vitest';
import {
  analyzeAct,
  evaluateMissionCurve,
} from '../../src/balance/missionBalance';
import {
  missionCurve,
  missionCurveSchema,
} from '../../src/data/balance/missionCurveSchema';
import { levelWaves } from '../../src/world/levels';

const gatedMissions = Array.from({ length: 20 }, (_, i) => i + 1);
const result = evaluateMissionCurve(analyzeAct());

it.each(gatedMissions)(
  'M%i mieści się w przedziale i limicie starcia',
  (number) => {
    const mission = result.missions.find((m) => m.number === number);
    expect(mission).toMatchObject({ passed: true });
  },
);

it('średnia utrata HP w akcie II rośnie względem aktu I', () => {
  expect(result.acts[1]!.average).toBeGreaterThanOrEqual(
    result.acts[0]!.average * missionCurve.actGrowth,
  );
});

it('średnia aktu III rośnie względem II i cała kampania spełnia R28-M', () => {
  expect(result.acts[2]!.average).toBeGreaterThanOrEqual(
    result.acts[1]!.average * missionCurve.actGrowth,
  );
  expect(result.passed).toBe(true);
});

it('M18 rozdziela posiłki od dotychczasowych grup i ogranicza liczbę żywych', () => {
  for (const [id, limit, groups] of [
    ['m18Pasaz', 5, { drone: 7 }],
    ['m18Wezel', 5, { drone: 4, shielder: 2, gunner: 2 }],
  ] as const) {
    const wave = levelWaves.get(id)!;
    expect(wave.maxAlive, id).toBe(limit);
    expect(wave.waves, id).toHaveLength(2);
    expect(wave.waves[0]!.groups, id).toEqual(
      Object.entries(groups).map(([enemy, count]) => ({ enemy, count })),
    );
  }
});

it('uwzględnia oba końce przedziału, wyjątki i najgorszą ścieżkę', () => {
  const check = (number: number, percent: number, loss = 400) =>
    evaluateMissionCurve([
      {
        number,
        act: 1,
        percent,
        rows: [{ id: 'test', pressure: [0, loss, 0] }],
      },
    ]).missions[0]!.passed;
  expect(check(1, 58.5)).toBe(true);
  expect(check(1, 58.49)).toBe(false);
  expect(check(1, 121.5)).toBe(true);
  expect(check(1, 121.51)).toBe(false);
  expect(check(1, 90, 400.01)).toBe(false);
  expect(check(7, 46)).toBe(true);
  expect(check(7, 45)).toBe(false);
  expect(check(6, 198)).toBe(true);
  expect(check(6, 198.01)).toBe(false);
  expect(check(20, 298.8)).toBe(true);
});

it('wymaga wzrostu obu średnich nawet przy poprawnych misjach', () => {
  const campaign: Parameters<typeof evaluateMissionCurve>[0] =
    result.missions.map(({ number }) => ({
      number,
      act: number <= 6 ? 1 : number <= 13 ? 2 : 3,
      percent: number <= 6 ? 100 : number <= 13 ? 105 : 111,
      rows: [{ id: 'test', pressure: [100, 100, 100] }],
    }));
  expect(campaign).toHaveLength(20);
  expect(evaluateMissionCurve(campaign).passed).toBe(true);
  for (const index of [6, 13]) {
    const changed = campaign.map((m, i) =>
      i === index ? { ...m, percent: 99 } : m,
    );
    const verdict = evaluateMissionCurve(changed);
    expect(verdict.missions.every((m) => m.passed)).toBe(true);
    expect(verdict.passed).toBe(false);
  }
});

it('odrzuca czwarty oddech oraz brak uzasadnienia', () => {
  const parse = (breathers: typeof missionCurve.breathers) =>
    missionCurveSchema.safeParse({ ...missionCurve, breathers }).success;
  expect(
    parse([1, 2, 3, 4].map((mission) => ({ mission, reason: 'test' }))),
  ).toBe(false);
  expect(parse([{ mission: 7, reason: ' ' }])).toBe(false);
});
