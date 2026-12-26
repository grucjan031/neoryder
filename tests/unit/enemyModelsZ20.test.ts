import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import colossus from '../../src/data/enemies/colossus.json';
import bastion from '../../src/data/enemies/bastion.json';
import spotter from '../../src/data/enemies/spotter.json';
import jammer from '../../src/data/enemies/jammer.json';
import absorber from '../../src/data/enemies/absorber.json';
import broodMother from '../../src/data/enemies/broodMother.json';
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
    colossus,
    'enemy_colossus',
    'assaulter',
    ['piston_L', 'piston_R', 'yoke', 'pauldron_L', 'baton_shaft'],
  ],
  [
    bastion,
    'enemy_bastion',
    'gunner',
    ['emitter_mast', 'emitter_head', 'front_plate', 'rifle_body'],
  ],
  [
    spotter,
    'enemy_spotter',
    'gunner',
    ['binocular_L', 'designator', 'designator_lens', 'cape_back'],
  ],
  [
    jammer,
    'enemy_jammer',
    'assaulter',
    ['jam_mast', 'jam_dish_0', 'jam_antenna_0', 'helmet_antenna_L'],
  ],
  [
    absorber,
    'enemy_absorber',
    'assaulter',
    ['tank_glass', 'tank_core', 'hose_0', 'pack'],
  ],
  [
    broodMother,
    'enemy_broodMother',
    'assaulter',
    ['cocoon_0', 'cocoon_stalk_0', 'hump', 'belly'],
  ],
] as const;

describe('modele wrogów partii 7 (B-Z20)', () => {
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
