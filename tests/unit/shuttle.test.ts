import { World } from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics';
import { setPieceSchema } from '../../src/world/dressingSchema';
import {
  ShuttleBlockers,
  shuttlePosition,
  shuttleProgress,
} from '../../src/world/shuttles';
import type { ShuttleDefinition } from '../../src/world/shuttles';

const def: ShuttleDefinition = {
  kind: 'shuttle',
  model: 'run30_washer',
  position: { x: 0, y: 2, z: 0 },
  to: { x: 6, y: 2, z: 0 },
  periodS: 12,
  stops: 3,
};

beforeAll(initPhysics);

describe('shuttle', () => {
  it('jedzie tam i z powrotem bez skoków i nie wychodzi poza szynę', () => {
    let last = shuttleProgress(def, 0);
    expect(last).toBeCloseTo(0);
    expect(shuttleProgress(def, 6 - 1e-6)).toBeCloseTo(1);
    for (let t = 0; t <= 24; t += 1 / 60) {
      const now = shuttleProgress(def, t);
      expect(now).toBeGreaterThanOrEqual(-1e-9);
      expect(now).toBeLessThanOrEqual(1 + 1e-9);
      expect(Math.abs(now - last)).toBeLessThan(0.03);
      last = now;
    }
  });

  it('staje na przystankach pośrednich', () => {
    const at = shuttleProgress(def, 1.95);
    expect(at).toBeCloseTo(1 / 3, 2);
    expect(shuttleProgress(def, 1.85)).toBeCloseTo(at, 2);
  });

  it('bryła pocisków podąża za widokiem', () => {
    const world = new World({ x: 0, y: 0, z: 0 });
    const blockers = new ShuttleBlockers(world, [def]);
    for (let i = 0; i < 240; i++) {
      blockers.step(1 / 60);
      world.timestep = 1 / 60;
      world.step();
    }
    let x = 0;
    world.bodies.forEach((body) => (x = body.translation().x));
    expect(world.bodies.len()).toBe(1);
    expect(x).toBeCloseTo(shuttlePosition(def, 4).x, 1);
    world.free();
  });

  it('schemat wymaga dodatniego okresu', () => {
    expect(setPieceSchema.safeParse(def).success).toBe(true);
    expect(setPieceSchema.safeParse({ ...def, periodS: 0 }).success).toBe(
      false,
    );
  });
});
