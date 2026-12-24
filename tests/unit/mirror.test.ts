import { expect, it } from 'vitest';
import { mirrorGeometry } from '../../src/render/city/mirror';
import { setPieceSchema } from '../../src/world/dressingSchema';

const def = {
  kind: 'mirror' as const,
  position: { x: 1, y: 1.5, z: 2 },
  reflectBox: { min: { x: -3, y: 0, z: -3 }, max: { x: 3, y: 4, z: 3 } },
  panes: [
    { position: { x: 1, y: 1.5, z: 0 }, yaw: 0, w: 2, h: 2.4 },
    { position: { x: -2, y: 1.5, z: 2 }, yaw: Math.PI / 2, w: 1, h: 2 },
  ],
};

it('tafle luster stoją pionowo względem sondy i patrzą w stronę yaw', () => {
  const geometry = mirrorGeometry(def);
  const p = geometry.getAttribute('position'),
    n = geometry.getAttribute('normal');
  expect(p.count).toBe(8);
  // Pierwsza: 2 × 2,4 m w płaszczyźnie z = −2 od sondy, lico +Z.
  expect([p.getX(0), p.getY(0), p.getZ(0)].map((v) => +v.toFixed(3))).toEqual([
    -1, -1.2, -2,
  ]);
  expect(n.getZ(0)).toBeCloseTo(1);
  // Druga: lico +X.
  expect(p.getX(4)).toBeCloseTo(-3);
  expect(n.getX(4)).toBeCloseTo(1);
  geometry.dispose();
});

it('schemat wymaga prostopadłościanu odbić i co najmniej jednej tafli', () => {
  expect(setPieceSchema.safeParse(def).success).toBe(true);
  expect(setPieceSchema.safeParse({ ...def, panes: [] }).success).toBe(false);
  expect(
    setPieceSchema.safeParse({ ...def, reflectBox: undefined }).success,
  ).toBe(false);
});
