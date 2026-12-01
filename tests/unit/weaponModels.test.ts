import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mesh, MeshStandardMaterial } from 'three';
import { applyStyle } from '../../src/render/materials';
import { applyFppSurfaces } from '../../src/render/fppMaterials';
import { applyWeaponSkin } from '../../src/render/weaponSkin';
import { skinDefinitions } from '../../src/progression/skinSchema';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';

describe('modele broni', () => {
  const withModel = [...weaponDefinitions.values()].filter((d) => d.model);

  it('każda broń gracza ma pole model', () => {
    expect(withModel.length).toBe(weaponDefinitions.size);
  });

  it.each(withModel.map((d) => [d.id, d.model] as const))(
    '%s: plik modelu istnieje w public/assets/models',
    (_id, model) => {
      expect(
        existsSync(join('public', 'assets', 'models', `${model}.glb`)),
      ).toBe(true);
    },
  );
});

/** Budżet szlifu komiksowego: bryły z fazami, ale bez drobnicy (docs/assets.md). */
const TRIANGLE_BUDGET = 3000;
/** Budżet pojedynczej broni palnej z tabeli budżetów w docs/assets.md. */
const GUN_BUDGET = 1000;

async function load(model: string): Promise<Object3D> {
  const bytes = readFileSync(
    join('public', 'assets', 'models', `${model}.glb`),
  );
  const gltf = await new GLTFLoader().parseAsync(
    new Uint8Array(bytes).buffer,
    '',
  );
  return gltf.scene;
}

function triangles(root: Object3D): number {
  let count = 0;
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const geometry = node.geometry;
    count +=
      (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
  });
  return count;
}

describe('modele broni: kontrakt GLB po szlifie', () => {
  const guns = [
    'pistol',
    'blaster',
    'rifle',
    'scatter',
    'sniper_rifle',
    'beam',
    'emp_launcher',
    'revolver',
    'smg',
    'arc_caster',
    'cluster_launcher',
    'mag_crossbow',
  ];
  const blades = ['plasma_blade', 'blade_twin', 'blade_staff'];

  it.each(guns)('%s: węzły dla kodu i budżet trójkątów', async (model) => {
    const root = await load(model);
    for (const name of [
      'frame',
      'trim',
      'grip',
      'heat_vents',
      'heat_cell',
      'muzzle',
      'support',
    ])
      expect(root.getObjectByName(name), `${model}: ${name}`).toBeDefined();
    expect(triangles(root)).toBeLessThanOrEqual(TRIANGLE_BUDGET);
  });

  it.each(guns)(
    '%s: mieści się w budżecie broni z docs/assets.md',
    async (model) => {
      // Szlif FPP (runda 2): szczegóły z oczu gracza, ale broń nadal ≤ 1000 trójkątów.
      expect(triangles(await load(model))).toBeLessThanOrEqual(GUN_BUDGET);
    },
  );

  it.each([
    ['arc_caster', 'mistrz-arc-caster', 'feed_cable'],
    ['cluster_launcher', 'mistrz-cluster-launcher', 'cassette_bands'],
  ])(
    '%s zachowuje barwę ceramiki i przyjmuje skin mistrzowski',
    async (model, skinId, part) => {
      const root = await load(model);
      applyStyle(root);
      applyFppSurfaces(root);
      const ceramic = root.getObjectByName('ceramic') as Mesh;
      const original = ceramic.material as MeshStandardMaterial;
      expect(original.color.getHexString()).toBe('c9c4b8');
      const skin = skinDefinitions.get(skinId)!;
      applyWeaponSkin(root, skin);
      for (const node of ['ceramic', part, 'frame']) {
        const mesh = root.getObjectByName(node) as Mesh;
        expect(
          (mesh.material as MeshStandardMaterial).color.getHexString(),
        ).toBe(skin.colors.armor.slice(1));
      }
      const vents = root.getObjectByName('heat_vents') as Mesh;
      expect(
        (vents.material as MeshStandardMaterial).color.getHexString(),
      ).toBe(skin.colors.accent.slice(1));
      applyWeaponSkin(root, null);
      expect(ceramic.material).toBe(original);
    },
  );

  it.each(blades)('%s: węzły rękojeści i budżet trójkątów', async (model) => {
    const root = await load(model);
    for (const name of [
      'hilt',
      'grip',
      'trim',
      'emitter_ring',
      'blade',
      'blade_core',
      'blade_tip',
    ])
      expect(root.getObjectByName(name), `${model}: ${name}`).toBeDefined();
    expect(triangles(root)).toBeLessThanOrEqual(TRIANGLE_BUDGET);
  });
});
