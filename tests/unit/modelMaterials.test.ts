import { expect, it, vi } from 'vitest';
import { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';
import bounds from '../../src/data/render/mapModelBounds.json';
import { applyStyle } from '../../src/render/materials';

it('każdy materiał modeli map ma odpowiednik w stylu gry', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const names = new Set(
    Object.values(bounds as Record<string, { materials: string[] }>).flatMap(
      ({ materials }) => materials,
    ),
  );
  expect(names.size).toBeGreaterThan(20);
  for (const name of names) {
    const material = new MeshStandardMaterial();
    material.name = name;
    applyStyle(new Mesh(new BufferGeometry(), material));
  }
  const unknown = warn.mock.calls.map(([message]) => String(message));
  warn.mockRestore();
  expect(unknown).toEqual([]);
});
