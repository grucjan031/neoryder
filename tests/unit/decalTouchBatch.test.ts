import { describe, expect, it } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { batchStaticDecals } from '../../src/render/staticBatch';
import { DecalRenderer } from '../../src/render/city/decals';
import type { DecalDef } from '../../src/world/dressingSchema';

function floorDecal(
  root: Group,
  material: MeshBasicMaterial,
  x: number,
  w: number,
): Mesh {
  const mesh = new Mesh(new PlaneGeometry(w, 0.4), material);
  mesh.rotation.set(-Math.PI / 2, 0, 0);
  mesh.position.set(x, 0.01, 0);
  root.add(mesh);
  return mesh;
}

describe('batchStaticDecals', () => {
  it('łączy kafle stykające się krawędzią', () => {
    const root = new Group();
    const material = new MeshBasicMaterial({ transparent: true });
    const decals = [0, 0.75, 1.5, 2.25].map((x) =>
      floorDecal(root, material, x, 0.75),
    );
    batchStaticDecals(root, decals);
    expect(root.children.length).toBe(1);
  });

  it('nie łączy naklejek, które naprawdę się nakładają', () => {
    const root = new Group();
    const material = new MeshBasicMaterial({ transparent: true });
    const decals = [0, 0.3].map((x) => floorDecal(root, material, x, 0.75));
    batchStaticDecals(root, decals);
    expect(root.children.length).toBe(2);
  });
});

describe('DecalRenderer: grounded', () => {
  const streaks = (grounded?: boolean): DecalDef[] =>
    [0, 1, 2].map((i) => ({
      texture: 'leak_streak',
      position: { x: i * 4, y: 3, z: i * 5 },
      size: { w: 1, h: 2 },
      yaw: (i * Math.PI) / 2,
      surface: 'wall' as const,
      lit: true,
      ...(grounded ? { grounded } : {}),
    }));

  it('scala tę samą teksturę między płaszczyznami i rysuje ją przed resztą przezroczystych', () => {
    const renderer = new DecalRenderer(streaks(true), () => {});
    expect(renderer.root.children.length).toBe(1);
    expect(renderer.root.children[0]!.renderOrder).toBeLessThan(0);
    renderer.dispose();
  });

  it('nakładające się naklejki na podłożu trzymają kolejność z listy i scalają się w warstwach', () => {
    const at = (texture: string, x: number): DecalDef => ({
      texture,
      position: { x, y: 0.012, z: 0 },
      size: { w: 1, h: 1 },
      yaw: 0,
      surface: 'floor',
      grounded: true,
    });
    const renderer = new DecalRenderer(
      [
        at('puddle1', 0),
        at('puddle1', 9),
        at('crack_floor', 0.4),
        at('crack_floor', 9.4),
      ],
      () => {},
    );
    const orders = renderer.root.children.map((mesh) => mesh.renderOrder);
    expect(orders).toHaveLength(2);
    expect(orders[1]).toBeGreaterThan(orders[0]!);
    expect(orders[1]).toBeLessThan(0);
    renderer.dispose();
  });

  it('bez pola zostawia osobne płaszczyzny do sortowania', () => {
    const renderer = new DecalRenderer(streaks(), () => {});
    expect(renderer.root.children.length).toBe(3);
    renderer.dispose();
  });
});
