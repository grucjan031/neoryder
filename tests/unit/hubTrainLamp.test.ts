import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { trainLampLevel } from '../../src/world/hubTrain';

it('lampy drżą tylko w czasie przejazdu i tylko przy włączonych błyskach', () => {
  const t = tuning.hub;
  const levels = Array.from({ length: 200 }, (_, i) =>
    trainLampLevel(i / 199, t, true),
  );
  expect(trainLampLevel(null, t, true)).toBe(1);
  expect(levels[0]).toBeCloseTo(1);
  expect(levels.at(-1)).toBeCloseTo(1);
  expect(Math.min(...levels)).toBeLessThan(0.92);
  expect(Math.min(...levels)).toBeGreaterThanOrEqual(1 - t.trainLampDip);
  expect(trainLampLevel(0.5, t, false)).toBe(1);
});
