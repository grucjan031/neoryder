import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { Mesh, MeshBasicMaterial, MeshToonMaterial, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { allyDefinitions } from '../../src/allies/allySchema';
import { tuning } from '../../src/core/tuning';
import * as cosmetics from '../../src/progression/cosmeticSave';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { AllyView } from '../../src/render/allyView';
import * as weapons from '../../src/render/weaponModelLoader';

vi.mock('../../src/scenes/hubNpcs', async (original) => {
  const actual = await original<typeof import('../../src/scenes/hubNpcs')>();
  return {
    ...actual,
    loadBody: async () => {
      const bytes = readFileSync('public/assets/models/npc_civilian.glb');
      return (
        await new GLTFLoader().parseAsync(
          bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ),
          '',
        )
      ).scene;
    },
    loadClips: async () => [],
  };
});
vi.mock('../../src/enemies/enemyView', () => ({
  loadEnemyModel: async () => null,
}));
vi.mock('../../src/render/weaponModelLoader', () => ({
  loadWeaponScene: async () => null,
}));

it('Szron nosi zapisany strój w modelu cywila', async () => {
  const meta = new MetaManager(createStarterMetaState());
  meta.debugGrantAchievement('wspolny-front');
  meta.equipOutfit('szron', 'nocny-konwoj');
  const read = vi
    .spyOn(cosmetics, 'readCosmeticSelection')
    .mockResolvedValue(meta.serialize());
  const view = new AllyView(tuning, allyDefinitions.get('szron')!);
  try {
    await view.load();
    expect(view.root.getObjectByName('head_hood')).toBeInstanceOf(Mesh);
    expect(view.root.getObjectByName('top_jacket')).toBeUndefined();
    const hoodie = view.root.getObjectByName('top_hoodie') as Mesh;
    expect((hoodie.material as MeshToonMaterial).color.getHexString()).toBe(
      '1f2328',
    );
  } finally {
    view.dispose();
    read.mockRestore();
  }
});

it('zwalnia teksturę kości modelu drużyny po opuszczeniu pokoju', async () => {
  const view = new AllyView(tuning, allyDefinitions.get('szron')!);
  await view.load();
  const jacket = view.root.getObjectByName('top_jacket');
  expect(jacket).toBeInstanceOf(SkinnedMesh);
  const skeleton = (jacket as SkinnedMesh).skeleton;
  skeleton.computeBoneTexture();
  const dispose = vi.fn();
  skeleton.boneTexture!.addEventListener('dispose', dispose);
  view.dispose();
  expect(dispose).toHaveBeenCalledTimes(1);
});

it('zwalnia geometrię broni drużyny i zachowuje współdzielony materiał', async () => {
  const weapon = new Mesh(undefined, new MeshBasicMaterial());
  weapon.add(new Mesh(weapon.geometry, weapon.material));
  const geometryDisposed = vi.fn();
  const materialDisposed = vi.fn();
  weapon.geometry.addEventListener('dispose', geometryDisposed);
  weapon.material.addEventListener('dispose', materialDisposed);
  const load = vi.spyOn(weapons, 'loadWeaponScene').mockResolvedValue(weapon);
  const view = new AllyView(tuning, allyDefinitions.get('szron')!);
  try {
    await view.load();
    expect(view.root.getObjectByName('allyWeapon')?.children).toContain(weapon);
  } finally {
    view.dispose();
    load.mockRestore();
  }
  expect(geometryDisposed).toHaveBeenCalledTimes(1);
  expect(materialDisposed).not.toHaveBeenCalled();
});

it.each(['nadia', 'szron'])(
  '%s: strój GLB ma kolor z danych i emisję w ciemności',
  async (id) => {
    const definition = allyDefinitions.get(id)!;
    const view = new AllyView(tuning, definition);
    await view.load();
    const jacket = view.root.getObjectByName('top_jacket') as Mesh;
    expect(jacket).toBeInstanceOf(Mesh);
    const material = jacket.material as MeshToonMaterial;
    expect(`#${material.color.getHexString()}`).toBe(
      definition.look.outerColor,
    );
    expect(material.emissiveIntensity).toBeGreaterThan(0);
    let accents = 0;
    view.root.traverse((node) => {
      if (!(node instanceof Mesh) || !node.name.includes('__accent')) return;
      const accent = node.material as MeshToonMaterial;
      expect(accent.emissive.getHexString()).toBe('ffae1a');
      expect(accent.emissiveIntensity).toBeGreaterThan(
        material.emissiveIntensity,
      );
      accents++;
    });
    expect(accents).toBeGreaterThan(0);
    view.dispose();
  },
);
