import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { DecalRenderer } from '../../src/render/city/decals';
import { decalSchema } from '../../src/world/dressingSchema';

const base = {
  texture: 'ab_graffiti_spiral',
  position: { x: 0, y: 2, z: 0 },
  size: { w: 2, h: 1 },
  yaw: 0,
  surface: 'wall' as const,
};
const materials = (defs: unknown[]) => {
  const renderer = new DecalRenderer(
    defs.map((d) => decalSchema.parse(d)),
    () => undefined,
  );
  const out: Mesh['material'][] = [];
  renderer.root.traverse((o) => {
    if (o instanceof Mesh) out.push(o.material);
  });
  return out;
};

describe('decale oświetlane (lit)', () => {
  it('schemat przyjmuje opcjonalne `lit`, brak oznacza dotychczasowe zachowanie', () => {
    expect(decalSchema.parse(base).lit).toBeUndefined();
    expect(decalSchema.parse({ ...base, lit: true }).lit).toBe(true);
    expect(() => decalSchema.parse({ ...base, lit: 'tak' })).toThrow();
  });
  it('domyślny decal jest nieoświetlony, `lit: true` używa materiału Lamberta z tint i opacity', () => {
    const [plain] = materials([{ ...base, tint: '#808080', opacity: 0.5 }]);
    expect(plain).toBeInstanceOf(MeshBasicMaterial);
    const [lit] = materials([{ ...base, lit: true, tint: '#808080', opacity: 0.5 }]);
    expect(lit).toBeInstanceOf(MeshLambertMaterial);
    const material = lit as MeshLambertMaterial;
    expect(material.opacity).toBe(0.5);
    expect(material.color.getHexString()).toBe('808080');
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.polygonOffset).toBe(true);
  });
  it('nie łączy materiałów oświetlanego i nieoświetlonego tej samej tekstury', () => {
    const list = materials([
      { ...base, lit: true },
      { ...base, position: { x: 0, y: 2, z: 5 }, lit: false },
    ]);
    expect(new Set(list).size).toBe(2);
  });
});
