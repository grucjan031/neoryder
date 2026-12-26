import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import grenadier from '../../src/data/enemies/grenadier.json';
import mortarman from '../../src/data/enemies/mortarman.json';
import rocketeer from '../../src/data/enemies/rocketeer.json';
import minelayer from '../../src/data/enemies/minelayer.json';
import gunner from '../../src/data/enemies/gunner.json';
import shotgunner from '../../src/data/enemies/shotgunner.json';
import heavyGunner from '../../src/data/enemies/heavyGunner.json';
import hitboxes from '../../src/data/hitboxes/enemy_grenadier.json';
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

const base = ['hand_R', 'rifle', 'muzzle'];
const variants = [
  [
    grenadier,
    'enemy_grenadier',
    [...base, 'pack_lid', 'chest_grenade_R0', 'belt_grenade_0'],
  ],
  [
    mortarman,
    'enemy_mortarman',
    [...base, 'tube', 'helmet_antenna', 'lens', 'rifle_screen'],
  ],
  [
    rocketeer,
    'enemy_rocketeer',
    [...base, 'rocket_L', 'rocket_nose_R', 'pauldron_R', 'rifle_band'],
  ],
  [
    minelayer,
    'enemy_minelayer',
    [...base, 'back_mine_0', 'rack', 'belt_crate_L'],
  ],
] as const;

describe('modele wrogów z ładunkami (B-Z14)', () => {
  it.each(variants)(
    '%#: dane przechodzą schemat, model ma szkielet 53 kości, klipy strzelca i węzły',
    async (raw, model, nodes) => {
      expect(raw.model).toBe(model);
      expect(raw.kind).toBe('gunner');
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
      for (const clip of [
        'Pistol_Idle_Loop',
        'Pistol_Aim_Neutral',
        'Pistol_Shoot',
      ])
        expect(clips.has(clip), clip).toBe(true);
      for (const name of nodes)
        expect(gltf.scene.getObjectByName(name), name).toBeDefined();
    },
  );

  it('każdy ma własny model, inny niż baza i niż pozostałe warianty strzelców', () => {
    const models = variants.map(([raw]) => raw.model);
    expect(new Set(models).size).toBe(4);
    for (const other of [gunner, shotgunner, heavyGunner])
      expect(models).not.toContain(other.model);
  });

  it('hitboxy są wypieczone dla wszystkich czterech modeli', () => {
    expect(hitboxes.zones).toHaveLength(7);
    for (const [, model] of variants)
      expect(
        readFileSync(
          join(__dirname, '../../src/data/hitboxes', `${model}.json`),
          'utf-8',
        ).length,
      ).toBeGreaterThan(1000);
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
