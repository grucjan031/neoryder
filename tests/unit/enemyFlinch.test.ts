import { expect, it } from 'vitest';
import { FlinchSprings } from '../../src/enemies/enemyFlinch';
import { tuning } from '../../src/core/tuning';

it('sumuje impulsy, opóźnia głowę i ogranicza wychylenia', () => {
  const s = new FlinchSprings();
  const t = tuning.enemies.enemyMotions;
  const pulse = () => s.hit(-1, 1, 1, 25, 1, false, false, false);
  pulse();
  s.step(1 / 60);
  expect(s.x[3]).toBe(0);
  expect(s.x[0]).toBeLessThan(0);
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) pulse();
    s.step(1 / 60);
    expect(Math.hypot(...s.x.slice(0, 3))).toBeLessThanOrEqual(
      (t.torsoLimitDeg * Math.PI) / 180 + 1e-10,
    );
    expect(Math.hypot(...s.x.slice(3, 6))).toBeLessThanOrEqual(
      (t.headLimitDeg * Math.PI) / 180 + 1e-10,
    );
    expect(Math.abs(s.x[6]!)).toBeLessThanOrEqual(t.hipDropM);
  }
  s.step(0.8);
  expect(s.x.every((x) => x === 0)).toBe(true);
});
it('podział czasu klatki nie zmienia reakcji, blok działa osobno', () => {
  const run = (n: number) => {
    const s = new FlinchSprings();
    for (let i = 0; i < 6; i++) {
      s.hit(-1, 1, 0, 10, 1, false, false, false);
      for (let j = 0; j < n; j++) s.step(0.09 / n);
    }
    return s.x;
  };
  expect(run(1)).toEqual(run(7));
  const s = new FlinchSprings();
  s.hit(1, 1, 1, 25, 1, false, false, true);
  s.step(0.06);
  expect(s.x.slice(0, -1).every((v) => v === 0)).toBe(true);
  expect(s.x.at(-1)).toBeGreaterThan(0);
});
