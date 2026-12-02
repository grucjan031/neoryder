import { it, expect } from 'vitest';
import { modelSpeedruns } from '../../src/balance/speedrunModel';
import { speedrun } from '../../src/world/speedrun';

it('kalibruje wszystkie misje z zachowaniem zegarów i zapisanych medali', () => {
  const rows = modelSpeedruns();
  expect(rows).toHaveLength(20);
  for (const { id, medals, timerS, model } of rows) {
    expect(medals).toEqual(speedrun.missions[id]);
    expect(medals.gold).toBeGreaterThanOrEqual(timerS);
    expect(medals.gold).toBeGreaterThanOrEqual(model);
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
});
