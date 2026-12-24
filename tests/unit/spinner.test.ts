import { describe, expect, it } from 'vitest';
import { riderPose, spinnerAngle } from '../../src/render/city/spinner';
import { setPieceSchema } from '../../src/world/dressingSchema';

const base = {
  kind: 'spinner' as const,
  model: 'run29_wheel',
  position: { x: 0, y: 0, z: 0 },
  axis: 'z' as const,
  periodS: 8,
};

describe('spinner', () => {
  it('pełny obrót trwa periodS, a kołysanie nie przekracza swingRad', () => {
    expect(spinnerAngle(base, 8)).toBeCloseTo(Math.PI * 2);
    const swing = { ...base, swingRad: 0.4 };
    for (let t = 0; t < 8; t += 0.5)
      expect(Math.abs(spinnerAngle(swing, t))).toBeLessThanOrEqual(0.4);
  });

  it('gondola koła zostaje na promieniu i zachowuje pion', () => {
    const rider = { model: 'a', count: 4, radiusM: 5, upright: true };
    const pose = riderPose('z', rider, 1, 1.2);
    expect(Math.hypot(pose.x, pose.y)).toBeCloseTo(5);
    expect(pose.turn + 1.2).toBeCloseTo(0);
  });

  it('koń karuzeli faluje najwyżej o bobM', () => {
    const rider = { model: 'a', count: 6, radiusM: 3, heightM: 1, bobM: 0.2 };
    for (let a = 0; a < 6; a += 0.3)
      expect(Math.abs(riderPose('y', rider, 2, a).y - 1)).toBeLessThanOrEqual(
        0.2,
      );
  });

  it('schemat odrzuca zerowy okres', () => {
    expect(setPieceSchema.safeParse(base).success).toBe(true);
    expect(setPieceSchema.safeParse({ ...base, periodS: 0 }).success).toBe(
      false,
    );
  });
});
