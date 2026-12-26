import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import bomber from '../../src/data/enemies/bomber.json';
import leaper from '../../src/data/enemies/leaper.json';
import ram from '../../src/data/enemies/ram.json';
import assaulter from '../../src/data/enemies/assaulter.json';
import bladeDancer from '../../src/data/enemies/bladeDancer.json';
import hunter from '../../src/data/enemies/hunter.json';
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

const base = ['hand_R', 'baton', 'baton_tip', 'baton_hit', 'visor'];
const variants = [
  [bomber, 'enemy_bomber', [...base, 'beacon', 'barrel_L', 'barrel_R']],
  [
    leaper,
    'enemy_leaper',
    [...base, 'tail', 'piston_rod_L', 'spring_L0', 'crest'],
  ],
  [ram, 'enemy_ram', [...base, 'wedge', 'yoke', 'pauldron_L']],
] as const;

describe('modele mechanik wrogów (B-Z11)', () => {
  it.each(variants)(
    '%#: dane przechodzą schemat, model ma szkielet 53 kości, klipy i węzły',
    async (raw, model, nodes) => {
      expect(raw.model).toBe(model);
      expect(raw.kind).toBe('assaulter');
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
      const clips = new Set(gltf.animations.map((c) => c.name));
      for (const clip of ['Idle_Loop', 'Sword_Idle', 'Sword_Attack'])
        expect(clips.has(clip), clip).toBe(true);
      for (const name of nodes)
        expect(gltf.scene.getObjectByName(name), name).toBeDefined();
      const visor = gltf.scene.getObjectByName('visor') as Mesh;
      expect((visor.material as { name: string }).name).toBe('mat_enemy_glow');
    },
  );

  it('każdy ma własny model, inny niż baza i niż poprzednie warianty', () => {
    const models = variants.map(([raw]) => raw.model);
    expect(new Set(models).size).toBe(3);
    for (const other of [assaulter, bladeDancer, hunter])
      expect(models).not.toContain(other.model);
  });

  it('emisja zostaje czerwona, bez cyanu i magenty', async () => {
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
