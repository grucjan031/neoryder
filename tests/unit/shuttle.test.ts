import { World } from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics';
import { setPieceSchema } from '../../src/world/dressingSchema';
import { MovingPieces } from '../../src/world/movingPieces';
import {
  shuttleArrivals,
  shuttlePosition,
  shuttleProgress,
  spinnerAngle,
  spinnerRotation,
} from '../../src/world/shuttles';
import type {
  ShuttleDefinition,
  SpinnerDefinition,
} from '../../src/world/shuttles';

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

  it('liczy dojazdy do końca szyny w chwili, gdy model tam staje', () => {
    const at = 6 * (2 / 3 + 0.7 / 3);
    expect(shuttleProgress(def, at)).toBeCloseTo(1);
    expect(shuttleArrivals(def, at + 1e-6) - shuttleArrivals(def, 0)).toBe(1);
    expect(shuttleArrivals(def, at - 0.01)).toBe(shuttleArrivals(def, 0));
    expect(shuttleArrivals(def, 24) - shuttleArrivals(def, 0)).toBe(2);
  });

  it('bryła pocisków podąża za widokiem', () => {
    const world = new World({ x: 0, y: 0, z: 0 });
    const blockers = new MovingPieces(world, [def]);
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

  it('bryła obrotowa kręci się jak model, z yaw i osią lokalną', () => {
    const base: SpinnerDefinition = {
      kind: 'spinner',
      model: 'run30_washer',
      position: { x: 1, y: 2, z: 3 },
      yaw: -1.1,
      axis: 'x',
      periodS: 12,
      blocksBullets: true,
      blockerTurns: true,
    };
    for (const axis of ['x', 'y', 'z'] as const) {
      const spin = { ...base, axis };
      const q = spinnerRotation(spin, 2.3);
      const angle = spinnerAngle(spin, 2.3);
      const want = new Quaternion()
        .setFromAxisAngle(new Vector3(0, 1, 0), -1.1)
        .multiply(
          new Quaternion().setFromAxisAngle(
            new Vector3(+(axis === 'x'), +(axis === 'y'), +(axis === 'z')),
            angle,
          ),
        );
      expect(
        Math.abs(want.dot(new Quaternion(q.x, q.y, q.z, q.w))),
      ).toBeCloseTo(1, 6);
    }
    const world = new World({ x: 0, y: 0, z: 0 });
    const blockers = new MovingPieces(world, [
      base,
      { ...base, blockerTurns: undefined },
    ]);
    expect(world.bodies.len()).toBe(1);
    world.timestep = 1 / 60;
    for (let i = 0; i < 120; i++) {
      blockers.step(1 / 60);
      world.step();
    }
    const want = spinnerRotation(base, 2);
    world.bodies.forEach((body) => {
      expect(body.rotation().x).toBeCloseTo(want.x, 2);
      expect(body.rotation().w).toBeCloseTo(want.w, 2);
    });
    world.free();
  });

  it('schemat wymaga dodatniego okresu', () => {
    expect(setPieceSchema.safeParse(def).success).toBe(true);
    expect(setPieceSchema.safeParse({ ...def, periodS: 0 }).success).toBe(
      false,
    );
  });
});
