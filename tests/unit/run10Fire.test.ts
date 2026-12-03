import {
  Group,
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { afterEach, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { CityLights } from '../../src/render/city/lights';
import { applyQuality } from '../../src/render/quality';
import { AmbientFire } from '../../src/vfx/ambientFire';
import { disposeCityGroup } from '../../src/render/city/resources';
import type { CityLightDef } from '../../src/world/dressingSchema';

afterEach(() => applyQuality('high'));

it('low utrzymuje migoczące światło przy krawędzi kadru i wygasza je przed zmianą źródła', () => {
  applyQuality('low');
  const fire: CityLightDef = {
    position: { x: 4.5, y: 0, z: -5 },
    range: 1.2,
    intensity: 100,
    color: '#ff9a3c',
    flicker: { pattern: 'fire', strength: 1 },
  };
  const defs: CityLightDef[] = [
    fire,
    { ...fire, position: { x: 0, y: 0, z: -4 }, range: 10, intensity: 20 },
    {
      position: { x: -4, y: 0, z: -6 },
      range: 3,
      intensity: 4,
      color: '#ffb347',
    },
  ];
  const lights = new CityLights(defs);
  const steadyLights = new CityLights(defs);
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  const steadyCamera = camera.clone();
  steadyCamera.position.x = 0.5;
  const dt = 1 / 60;
  const update = () => lights.update(dt, dt, camera);
  try {
    camera.position.x = 0.5;
    for (let frame = 0; frame < 60; frame++) {
      update();
      steadyLights.update(dt, dt, steadyCamera);
    }
    const index = lights.pool.findIndex(
      (light) => light.position.x === fire.position.x,
    );
    const slot = lights.pool[index]!;
    expect(slot).toBeDefined();
    const magnitudes = new Set<number>();
    for (let frame = 0; frame < 90; frame++) {
      camera.position.x = frame % 2 ? 0.5 : 0;
      update();
      steadyLights.update(dt, dt, steadyCamera);
      expect(slot.position.x).toBe(fire.position.x);
      expect(slot.intensity).toBe(steadyLights.pool[index]!.intensity);
      magnitudes.add(slot.intensity);
    }
    expect(magnitudes.size).toBeGreaterThan(1);
    camera.position.x = -6;
    const prior = slot.intensity;
    update();
    expect(slot.position.x).toBe(fire.position.x);
    expect(slot.intensity).toBeGreaterThan(0);
    expect(slot.intensity).toBeLessThan(prior);
    for (
      let frame = 0;
      frame < 180 && slot.position.x === fire.position.x;
      frame++
    )
      update();
    expect(slot.position.x).toBe(-4);
    expect(slot.intensity).toBeGreaterThan(0);
    expect(slot.intensity).toBeCloseTo(
      4 *
        tuning.city.lightIntensityScale *
        (1 - Math.exp(-tuning.city.lightFadeRate * dt)),
    );
    expect(lights.pool.filter((light) => light.visible)).toHaveLength(2);
  } finally {
    lights.dispose();
    steadyLights.dispose();
  }
});

it.each(['low', 'medium', 'high'] as const)(
  '%s rozmieszcza narodziny płomieni w czasie niezależnie od grupowania kroków',
  (profile) => {
    applyQuality(profile);
    const run = (steps: number) => {
      const root = new Group();
      const fire = new AmbientFire(
        root,
        [
          { kind: 'fire', position: { x: 0, y: 1, z: -8 }, rate: 40 },
          { kind: 'fire', position: { x: 5, y: 1, z: -8 }, rate: 40 },
        ],
        new Rng('run10-fire'),
      );
      const camera = new PerspectiveCamera();
      const matrix = new Matrix4();
      try {
        for (let i = 0; i < steps; i++) fire.update(0.43 / steps, camera);
        const mesh = root.getObjectByName(
          'ambient-fire:flame',
        ) as InstancedMesh;
        const ages = mesh.geometry.getAttribute('particleAge');
        return Array.from({ length: mesh.count }, (_, i) => {
          mesh.getMatrixAt(i, matrix);
          const center = new Vector3().setFromMatrixPosition(matrix);
          return { age: ages.getX(i), center };
        }).sort((a, b) => a.age - b.age);
      } finally {
        disposeCityGroup(root);
      }
    };
    const frames = run(26);
    const batched = run(1);
    expect(frames).toHaveLength(batched.length);
    expect(frames.some((p) => p.center.x < 1)).toBe(true);
    expect(frames.some((p) => p.center.x > 4)).toBe(true);
    const expected = 0.43 * 40 * 2 * tuning.quality[profile].particleDensity;
    expect(Math.abs(frames.length - expected)).toBeLessThan(2);
    for (const [i, p] of frames.entries()) {
      expect(p.age).toBeCloseTo(batched[i]!.age, 5);
      expect(p.center.distanceTo(batched[i]!.center)).toBeLessThan(1e-5);
    }
  },
);
