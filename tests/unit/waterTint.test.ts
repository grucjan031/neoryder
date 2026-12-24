import { MeshStandardMaterial, type Mesh } from 'three';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { WaterSurface } from '../../src/render/city/waterSurface';
import { setPieceSchema } from '../../src/world/dressingSchema';

const def = {
  kind: 'waterSurface' as const,
  position: { x: 1, y: 0.5, z: 2 },
  size: { x: 4, z: 2 },
};

it('barwa wody świeci słabo, a tafla okrągła mieści się w podanym rozmiarze', () => {
  const water = new WaterSurface({ ...def, tint: '#3d7bff', round: true });
  const mesh = water.root.children[0] as Mesh;
  const material = mesh.material as MeshStandardMaterial;
  expect(material.emissive.getHexString()).toBe('3d7bff');
  expect(material.emissiveIntensity).toBe(tuning.setPieces.waterTintGlow);
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  expect(box.max.x).toBeCloseTo(2);
  expect(box.max.z).toBeCloseTo(1);
  water.dispose();
});

it('schemat przyjmuje tylko barwę w zapisie #rrggbb', () => {
  expect(setPieceSchema.safeParse({ ...def, tint: '#3d7bff' }).success).toBe(
    true,
  );
  expect(setPieceSchema.safeParse({ ...def, tint: 'blue' }).success).toBe(
    false,
  );
});
