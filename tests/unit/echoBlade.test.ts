import { Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { attachEchoBlade } from '../../src/render/echoBlade';

it.each(['kane', 'twin'] as const)(
  'Krąg Echa: %s ma osobny rdzeń, blask i otoczkę w granicach gniazda',
  (id) => {
    const root = new Group();
    const owned: { dispose(): void }[] = [];
    const style = tuning.render[id];
    attachEchoBlade(root, id, style, (resource) => {
      owned.push(resource);
      return resource;
    });
    expect(root.children).toHaveLength(3);
    for (const node of root.children) {
      expect(node).toBeInstanceOf(Mesh);
      const mesh = node as Mesh;
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!;
      expect(box.min.y).toBeCloseTo(0);
      expect(box.max.y).toBeCloseTo(1);
      expect(box.max.x - box.min.x).toBeGreaterThan(5 * style.bladeRadiusM);
      expect(mesh.userData.noOutline).toBe(true);
    }
    const glow = (root.children[1] as Mesh).material as MeshBasicMaterial;
    expect(glow.userData.bloom).toBe(true);
    expect(glow.depthWrite).toBe(false);
    expect(owned).toHaveLength(6);
    owned.forEach((x) => x.dispose());
  },
);
