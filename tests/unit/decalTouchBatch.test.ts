import { describe, expect, it } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { batchStaticDecals } from '../../src/render/staticBatch';

function floorDecal(root: Group, material: MeshBasicMaterial, x: number, w: number): Mesh {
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
    const decals = [0, 0.75, 1.5, 2.25].map((x) => floorDecal(root, material, x, 0.75));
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
