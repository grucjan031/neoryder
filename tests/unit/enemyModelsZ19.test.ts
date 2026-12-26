import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import chainer from '../../src/data/enemies/chainer.json';
import monk from '../../src/data/enemies/monk.json';
import tunnelRat from '../../src/data/enemies/tunnelRat.json';
import crusher from '../../src/data/enemies/crusher.json';
import flamer from '../../src/data/enemies/flamer.json';
import netter from '../../src/data/enemies/netter.json';
import trooper from '../../src/data/enemies/assaulter.json';
import gunner from '../../src/data/enemies/gunner.json';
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
    chainer,
    'enemy_chainer',
    'assaulter',
    ['chain_coil_0', 'sling_link_0', 'neck_muscle_L', 'baton_coil'],
  ],
  [
    monk,
    'enemy_monk',
    'assaulter',
    ['bell', 'bell_rim', 'robe_front', 'sleeve_L'],
  ],
  [
    tunnelRat,
    'enemy_tunnelRat',
    'assaulter',
    ['mask_filter', 'lamp_lens', 'sack', 'tail_0'],
  ],
  [
    crusher,
    'enemy_crusher',
    'assaulter',
    ['pauldron_L', 'yoke', 'baton_shaft', 'baton_coil'],
  ],
  [
    flamer,
    'enemy_flamer',
    'gunner',
    ['tank_L', 'tank_R', 'hose_0', 'rifle_body'],
  ],
  [
    netter,
    'enemy_netter',
    'gunner',
    ['net_roll', 'cape_back', 'rifle_net', 'rifle_body'],
  ],
] as const;

describe('modele wrogów partii 6 (B-Z19)', () => {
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

  it('każdy ma własny model, inny niż Szturmowiec i Strzelec', () => {
    const models = variants.map(([raw]) => raw.model);
    expect(new Set(models).size).toBe(6);
    expect(models).not.toContain(trooper.model);
    expect(models).not.toContain(gunner.model);
  });

  it('hitboxy są wypieczone dla wszystkich sześciu modeli', () => {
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
