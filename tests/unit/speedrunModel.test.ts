import { it, expect } from 'vitest';
import { modelSpeedruns } from '../../src/balance/speedrunModel';
import { speedrun } from '../../src/world/speedrun';
import results from '../../docs/bot-misje.json';

it('kalibruje wszystkie misje z zachowaniem zegarów i zapisanych medali', () => {
  const times = new Map(
    results.normal.filter((r) => r.success).map((r) => [r.id, r.time]),
  );
  const rows = modelSpeedruns(times);
  expect(rows).toHaveLength(20);
  for (const { id, medals, timerS, model, basis, bronzeRaised } of rows) {
    expect(medals).toEqual(speedrun.missions[id]);
    expect(medals.gold).toBeGreaterThanOrEqual(timerS);
    const time = times.get(id);
    expect(basis).toBe(Math.min(model, time ?? Infinity));
    expect(medals.gold).toBeGreaterThanOrEqual(basis);
    const ceil5 = (s: number) => 5 * Math.ceil(s / 5);
    const gold = Math.max(timerS, basis * 1.1);
    expect(medals.gold).toBe(ceil5(gold));
    expect(medals.silver).toBe(ceil5(gold * 1.35));
    expect(bronzeRaised).toBe(time !== undefined && ceil5(gold * 1.8) < time);
    if (!bronzeRaised) expect(medals.bronze).toBe(ceil5(gold * 1.8));
    if (time !== undefined) {
      expect(medals.bronze).toBeGreaterThanOrEqual(time);
      if (bronzeRaised)
        expect(medals.bronze).toBe(Math.ceil((time * 1.1) / 5) * 5);
    }
    expect(medals.gold).toBeLessThan(900);
    expect(medals.silver).toBeGreaterThan(medals.gold);
    expect(medals.bronze).toBeGreaterThan(medals.silver);
    for (const seconds of Object.values(medals)) expect(seconds % 5).toBe(0);
  }
  expect(rows[10]!.medals.gold).toBeGreaterThan(210);
  expect(rows[10]!.timerS).toBeGreaterThanOrEqual(210);
  expect(rows[14]!.timers).toEqual(
    expect.arrayContaining([
      { id: 'antresola', seconds: 75 },
      { id: 'lacznosc', seconds: 35 },
      { id: 'zastawka', seconds: 72 },
    ]),
  );
  expect(rows[19]!.timers).toContainEqual({ id: 'transfer', seconds: 28 });
  expect(rows[19]!.medals.gold).toBeGreaterThan(28 + rows[19]!.routeS);
  expect(rows[18]!.path.liftS).toBeGreaterThan(130);
  expect(rows[3]!.fights.map((f) => f.id)).toEqual(
    expect.arrayContaining(['patrol', 'rogatka', 'wschodni']),
  );
  expect(rows[15]!.timerS).toBe(28);
  expect(rows[15]!.timers.map((t) => t.id)).not.toContain('bajt');
});

it('każdy krok obu serii należy do jednego odcinka, a w M04 także do jednego stanu wagonu', () => {
  for (const series of [results.normal, results.assist]) {
    expect(new Set(series.map((r) => r.id)).size).toBe(20);
    for (const r of series) {
      expect(
        r.segments.reduce((sum, s) => sum + s.steps, 0) * results.stepS,
      ).toBeCloseTo(r.time, 8);
      for (const segment of r.segments) {
        expect(segment.progressSteps).toBeLessThanOrEqual(segment.steps);
        expect(segment.combatSteps).toBeLessThanOrEqual(segment.steps);
        if (r.id.startsWith('m04-'))
          expect(
            Object.values(segment.payloadSteps).reduce<number>(
              (sum, n) => sum + Number(n),
              0,
            ),
          ).toBe(segment.steps);
      }
    }
  }
});
