import { it, expect } from 'vitest';
import {
  simulateFreeplay,
  simulateHourSet,
} from '../../src/balance/freeplayVariety';

it('powtarza pełną godzinę dla tego samego seeda', () => {
  expect(simulateFreeplay('F6-1')).toEqual(simulateFreeplay('F6-1'));
});
it('spełnia cele na każdym z dziesięciu seedów', () => {
  const runs = simulateHourSet();
  expect(runs).toHaveLength(10);
  for (const { after } of runs) {
    expect(after.waves).toBeGreaterThan(1);
    expect(after.identical).toBe(0);
    expect(after.jaccard).toBeLessThan(0.8);
    expect(after.maxStreak).toBeLessThanOrEqual(6);
    expect(after.gapMin).toBeLessThanOrEqual(5);
  }
});
