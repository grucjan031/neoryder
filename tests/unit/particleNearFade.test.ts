import { expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { CityParticleBatch } from '../../src/render/city/particles';

function scaleAt(distance: number, nearFade: number, minAngle = 0): number {
  const batch = new CityParticleBatch(4, 'flame', 1);
  const p = batch.pool.spawn(1);
  p.x = 0;
  p.y = 0;
  p.z = 0;
  p.size = 1;
  p.color = 0xffffff;
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, distance);
  batch.render(camera, 0, nearFade, minAngle);
  const m = new Matrix4();
  batch.mesh.getMatrixAt(0, m);
  return new Vector3().setFromMatrixScale(m).x;
}

it('cząstka blisko kamery gaśnie, daleka zachowuje rozmiar, nearFade 0 wyłącza efekt', () => {
  expect(scaleAt(0.5, 3.2)).toBeCloseTo(0, 5);
  expect(scaleAt(2.4, 3.2)).toBeGreaterThan(0);
  expect(scaleAt(2.4, 3.2)).toBeLessThan(1);
  expect(scaleAt(10, 3.2)).toBeCloseTo(1, 5);
  expect(scaleAt(0.5, 0)).toBeCloseTo(1, 5);
});

it('minAngle powiększa daleką cząstkę, ale najwyżej 2,2 razy i nie zmienia bliskiej', () => {
  expect(scaleAt(10, 0, 0.04)).toBeCloseTo(1, 5);
  expect(scaleAt(40, 0, 0.04)).toBeCloseTo(1.6, 5);
  expect(scaleAt(200, 0, 0.04)).toBeCloseTo(2.2, 5);
  expect(scaleAt(0.5, 3.2, 0.04)).toBeCloseTo(0, 5);
});
