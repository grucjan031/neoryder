import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Box3, Mesh, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enemySchema } from '../../src/enemies/enemySchema';
import { rifleman } from '../../src/enemies/enemyAnimation';
import hunter from '../../src/data/enemies/hunter.json';
import rozstrojony from '../../src/data/enemies/rozstrojony.json';
import hacker from '../../src/data/enemies/hacker.json';
import orbisDirector from '../../src/data/enemies/orbisDirector.json';
import orbisStrikeLead from '../../src/data/enemies/orbisStrikeLead.json';
import securityChief from '../../src/data/enemies/securityChief.json';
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

describe('osobne modele wrogów (B-Z9)', () => {
  it.each([
    [hunter, 'enemy_hunter', ['hand_R', 'baton', 'baton_tip', 'visor'], 1.84],
    [
      rozstrojony,
      'enemy_rozstrojony',
      ['hand_R', 'baton', 'baton_tip', 'visor'],
      1.84,
    ],
    [
      orbisDirector,
      'enemy_orbis_director',
      ['hand_R', 'rifle', 'muzzle', 'visor', 'eye'],
      1.84,
    ],
    [
      orbisStrikeLead,
      'enemy_orbis_lead',
      ['hand_R', 'rifle', 'muzzle', 'visor', 'eye'],
      1.84,
    ],
    [
      securityChief,
      'enemy_security_chief',
      ['hand_R', 'blade_hilt', 'visor', 'chest_core'],
      2.208,
    ],
  ] as const)(
    '%#: dane wskazują model, szkielet, klipy i budżet',
    async (raw, model, nodes, height) => {
      expect(raw.model).toBe(model);
      const definition = enemySchema.parse(raw);
      const gltf = await load(model);
      let skin: SkinnedMesh | undefined;
      gltf.scene.traverse((node) => {
        if (node instanceof SkinnedMesh && node.name === 'armored_body')
          skin = node;
      });
      expect(skin).toBeDefined();
      expect(skin!.skeleton.bones).toHaveLength(53);
      expect(triangles(gltf.scene)).toBeLessThanOrEqual(ENEMY_TRIANGLE_BUDGET);
      expect(gltf.animations).toHaveLength(7);
      const clips = new Set(gltf.animations.map((c) => c.name));
      for (const clip of rifleman(definition)
        ? ['Pistol_Idle_Loop', 'Pistol_Aim_Neutral', 'Pistol_Shoot']
        : ['Idle_Loop', 'Sword_Idle', 'Sword_Attack'])
        expect(clips.has(clip), clip).toBe(true);
      for (const name of nodes)
        expect(gltf.scene.getObjectByName(name), name).toBeDefined();
      gltf.scene.updateMatrixWorld(true);
      expect(new Box3().setFromObject(skin!, true).max.y).toBeCloseTo(
        height,
        1,
      );
      const visor = gltf.scene.getObjectByName('visor') as Mesh;
      expect((visor.material as { name: string }).name).toBe('mat_enemy_glow');
    },
  );

  it('Orbis nosi karabin jak Snajper (poza strzelca z modelu)', () => {
    expect(rifleman(enemySchema.parse(orbisDirector))).toBe(true);
    expect(rifleman(enemySchema.parse(orbisStrikeLead))).toBe(true);
    expect(rifleman(enemySchema.parse(securityChief))).toBe(false);
  });

  it('Haker: osobny kadłub bez szkieletu z własną anteną, okiem i obrotowym pierścieniem', async () => {
    expect(hacker.model).toBe('enemy_hacker');
    const gltf = await load('enemy_hacker');
    for (const name of ['eye', 'antenna', 'rotor_ring', 'muzzle'])
      expect(gltf.scene.getObjectByName(name), name).toBeDefined();
    let skinned = false;
    gltf.scene.traverse((node) => {
      if (node instanceof SkinnedMesh) skinned = true;
    });
    expect(skinned).toBe(false);
    expect(triangles(gltf.scene)).toBeLessThanOrEqual(3500);
  });
});
