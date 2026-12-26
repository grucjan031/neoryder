import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import shade from '../../src/data/enemies/shade.json';
import blinker from '../../src/data/enemies/blinker.json';
import illusionist from '../../src/data/enemies/illusionist.json';
import decoy from '../../src/data/enemies/illusionistDecoy.json';
import trooper from '../../src/data/enemies/assaulter.json';
import { ENEMY_TRIANGLE_BUDGET } from './enemyModelBudget';

async function load(name: string) {
  const file = readFileSync(
    join(__dirname, '../../public/assets/models', `${name}.glb`),
  );
  return new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  );
}

const triangles = (scene: { traverse: (f: (n: unknown) => void) => void }) => {
  let total = 0;
  scene.traverse((node) => {
    if (node instanceof Mesh)
      total +=
        (node.geometry.index?.count ??
          node.geometry.getAttribute('position').count) / 3;
  });
  return total;
};

const variants = [
  [
    shade,
    'enemy_shade',
    'assaulter',
    ['hood', 'hood_peak', 'rag_0', 'arm_ext_L'],
  ],
  [
    blinker,
    'enemy_blinker',
    'assaulter',
    ['robe_front', 'robe_cut_0', 'sleeve_L', 'mask_slit'],
  ],
  [
    illusionist,
    'enemy_illusionist',
    'gunner',
    ['face_front', 'face_side_L', 'face_side_R', 'coat_back'],
  ],
] as const;

describe('modele wrogów ukrycia (B-Z17)', () => {
  it.each(variants)(
    '%#: dane przechodzą schemat, model ma szkielet 53 kości, klipy i węzły',
    async (raw, model, kind, nodes) => {
      expect(raw.model).toBe(model);
      expect(raw.kind).toBe(kind);
      enemySchema.parse(raw);
      const gltf = await load(model);
      let skin: SkinnedMesh | undefined;
      gltf.scene.traverse((node) => {
        if (node instanceof SkinnedMesh && node.name === 'armored_body')
          skin = node;
      });
      expect(skin).toBeDefined();
      expect(skin!.skeleton.bones).toHaveLength(53);
      const total = triangles(gltf.scene);
      expect(total).toBeGreaterThanOrEqual(3570);
      expect(total).toBeLessThanOrEqual(ENEMY_TRIANGLE_BUDGET);
      expect(gltf.animations.length).toBeGreaterThanOrEqual(5);
      for (const name of nodes)
        expect(gltf.scene.getObjectByName(name), name).toBeDefined();
    },
  );

  it('każdy ma własny model, inny niż Szturmowiec; kopia dzieli model z prawdziwym', () => {
    const models = variants.map(([raw]) => raw.model);
    expect(new Set(models).size).toBe(3);
    expect(models).not.toContain(trooper.model);
    expect(decoy.model).toBe(illusionist.model);
    expect(enemySchema.parse(decoy).decoy).toBe(true);
  });

  it('hitboxy są wypieczone dla wszystkich trzech modeli', () => {
    for (const [, model] of variants)
      expect(
        readFileSync(
          join(__dirname, '../../src/data/hitboxes', `${model}.json`),
          'utf-8',
        ).length,
      ).toBeGreaterThan(1000);
  });

  it('bez cyanu i magenty w materiałach', async () => {
    for (const [, model] of variants) {
      const gltf = await load(model);
      gltf.scene.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material)
          ? node.material
          : [node.material];
        for (const material of materials)
          expect(material.name).not.toMatch(/cyan|magenta/);
      });
    }
  });
});
