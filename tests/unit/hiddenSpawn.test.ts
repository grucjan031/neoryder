import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { outOfView, pickHiddenSpawn } from '../../src/world/arenaSpawns';

const view = (yaw = 0, pitch = 0) => ({
  origin: { x: 0, y: 1.6, z: 0 },
  dir: {
    x: -Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  },
  yaw,
  pitch,
  fovDeg: 75,
  aspect: 16 / 9,
});
const at = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });

describe('spawn poza wzrokiem gracza', () => {
  it('kadr: przed graczem widać, za plecami, z boku i za ścianą nie', () => {
    const open = outOfView(view(), 1.4, () => null);
    expect(open(at(0, -10))).toBe(false);
    expect(open(at(0, 10))).toBe(true);
    expect(open(at(-30, -5))).toBe(true);
    expect(open(at(0, -6, 12))).toBe(true);
    const walled = outOfView(view(), 1.4, () => 1);
    expect(walled(at(0, -10))).toBe(true);
    // Patrzenie w dół: daleki punkt na wprost wychodzi ponad kadr.
    expect(outOfView(view(0, -1.2), 1.4, () => null)(at(0, -20))).toBe(true);
  });

  it('bierze ukryty punkt poza minimum, a bez ukrytych dalszą połowę', () => {
    const points = [at(0, -8), at(0, -20), at(0, 12), at(0, 3)];
    const rng = new Rng('spawn');
    for (let i = 0; i < 20; i++) {
      expect(pickHiddenSpawn(points, at(0, 0), 6, (p) => p.z > 0, rng)).toEqual(
        at(0, 12),
      );
      const far = pickHiddenSpawn(points, at(0, 0), 6, () => false, rng)!;
      expect(Math.abs(far.z)).toBeGreaterThan(8);
    }
    expect(pickHiddenSpawn([], at(0, 0), 6, () => true, rng)).toBeNull();
  });
});
