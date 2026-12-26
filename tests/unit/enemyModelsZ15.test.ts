import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import warden from '../../src/data/enemies/warden.json';
import signaler from '../../src/data/enemies/signaler.json';
import caller from '../../src/data/enemies/caller.json';
import engineer from '../../src/data/enemies/engineer.json';
import medic from '../../src/data/enemies/helixMedic.json';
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
  [warden, 'enemy_warden', ['emitter_disc', 'emitter_rim', 'emitter_core']],
  [signaler, 'enemy_signaler', ['flag_pole', 'flag_cloth', 'megaphone']],
  [
    caller,
    'enemy_caller',
    ['dock', 'dock_drone_L', 'dock_drone_R', 'antenna_tip'],
  ],
  [engineer, 'enemy_engineer', ['toolbox', 'wrench_head', 'torch_tip']],
] as const;

describe('modele wrogów wsparcia (B-Z15)', () => {
  it.each(variants)(
    '%#: dane przechodzą schemat, model ma szkielet 53 kości, klipy i węzły',
    async (raw, model, nodes) => {
      expect(raw.model).toBe(model);
      expect(raw.kind).toBe('support');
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

  it('każdy ma własny model, inny niż Sanitariusz', () => {
    const models = variants.map(([raw]) => raw.model);
    expect(new Set(models).size).toBe(4);
    expect(models).not.toContain(medic.model);
  });

  it('hitboxy są wypieczone dla wszystkich czterech modeli', () => {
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
