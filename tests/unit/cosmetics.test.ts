import { describe, expect, it, vi } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bladeDefinitions } from '../../src/combat/melee/bladeSchema';
import { FppBlade } from '../../src/render/fppBlade';
import {
  type BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';
import { readFileSync } from 'node:fs';
import {
  bladeSkins,
  bladeSkinSchema,
  weaponNeonSchema,
  allyOutfitSchema,
  weaponNeons,
  allyOutfits,
} from '../../src/progression/cosmetics';
import { skinDefinitions } from '../../src/progression/skinSchema';
import { achievementDefinitions } from '../../src/progression/achievementsSchema';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { MetaManager } from '../../src/progression/meta';
import { applyWeaponNeon, neonBrightness } from '../../src/render/weaponNeon';

const hsl = (hex: string) =>
  new Color(hex).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
function playerColor(hex: string, white = false) {
  const { h, s } = hsl(hex);
  expect(
    (s > 0 && h * 360 >= 170 && h * 360 <= 200) ||
      (white && hex.toLowerCase() === '#ffffff'),
    hex,
  ).toBe(true);
}
function environment(hex: string) {
  const { h, s } = hsl(hex);
  expect(
    s === 0 ||
      (h * 360 > 20 && h * 360 < 170) ||
      (h * 360 > 200 && h * 360 < 285),
    hex,
  ).toBe(true);
}
describe('Kosmetyki warsztatu', () => {
  it('odrzuca nieznaną naszywkę, błędny puls i nieistniejący typ ubrania', () => {
    expect(
      bladeSkinSchema.safeParse({
        ...bladeSkins.get('lod'),
        achievement: 'brak',
      }).success,
    ).toBe(false);
    expect(
      weaponNeonSchema.safeParse({
        ...weaponNeons.get('puls'),
        pulse: { min: 1, max: 0.7, periodS: 1.6 },
      }).success,
    ).toBe(false);
    expect(
      allyOutfitSchema.safeParse({
        ...allyOutfits.get('kamienna'),
        torso: 'brak',
      }).success,
    ).toBe(false);
  });
  it('nakłada wykończenie na modele wszystkich trzech ostrzy i oba chwyty pary', async () => {
    const loader = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation(async (path) => {
        const file = readFileSync('public' + path);
        return new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
      });
    try {
      for (const id of ['plasmaBlade', 'staffBlade', 'twinBlades']) {
        const view = new FppBlade(bladeDefinitions.get(id)!);
        try {
          view.setFinish('lod');
          await view.load(true);
          const hilts = view.root.getObjectsByProperty('name', 'hilt') as Mesh<
            BufferGeometry,
            MeshStandardMaterial
          >[];
          expect(hilts).toHaveLength(id === 'twinBlades' ? 2 : 1);
          for (const hilt of hilts)
            expect(hilt.material.color.getHexString()).toBe('dfe8ee');
          const core = view.root.getObjectByName('blade_core') as Mesh<
            BufferGeometry,
            MeshBasicMaterial
          >;
          expect(core.material.color.getHexString()).toBe('ffffff');
          const trim = view.root.getObjectByName('trim') as Mesh<
            BufferGeometry,
            MeshStandardMaterial
          >;
          expect(trim.material.color.getHexString()).toBe('9fb3c2');
        } finally {
          view.dispose();
        }
      }
    } finally {
      loader.mockRestore();
    }
  });
  it('części strojów mają siatki w modelu cywila', () => {
    const bytes = readFileSync('public/assets/models/npc_civilian.glb');
    const gltf: { nodes: { mesh?: number; name: string }[] } = JSON.parse(
      bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
    );
    for (const outfit of allyOutfits.values())
      for (const part of outfit.parts) {
        expect(
          gltf.nodes.some(
            (n) =>
              n.mesh !== undefined &&
              (n.name === part || n.name.startsWith(part + '_')),
          ),
          part,
        ).toBe(true);
      }
  });
  it('izoluje emisję broni i modułu oraz przywraca materiały przy odpięciu', () => {
    const root = new Group();
    const shared = new MeshBasicMaterial({ color: '#00e5ff' });
    shared.name = 'mat_player_cyan';
    const stripe = new Mesh(undefined, shared);
    const casing = new MeshStandardMaterial({
      color: '#222222',
      emissive: '#00e5ff',
      roughness: 0.31,
    });
    casing.userData.neonStrip = true;
    const module = new Mesh(undefined, casing);
    root.add(stripe, module);
    const applied = applyWeaponNeon(root, weaponNeons.get('turkus'));
    expect(stripe.material.color.getHexString()).toBe('3ff2d8');
    expect(shared.color.getHexString()).toBe('00e5ff');
    expect(module.material).toBe(casing);
    expect(casing.emissive.getHexString()).toBe('3ff2d8');
    expect(casing.color.getHexString()).toBe('222222');
    expect(casing.roughness).toBe(0.31);
    applied.dispose();
    expect(stripe.material).toBe(shared);
    expect(casing.emissive.getHexString()).toBe('00e5ff');
  });
  it('wszystkie pliki przestrzegają palety ADR 0006', () => {
    for (const skin of bladeSkins.values()) {
      playerColor(skin.glow);
      if (skin.core) playerColor(skin.core, true);
      environment(skin.hilt);
      environment(skin.trim);
    }
    for (const neon of weaponNeons.values()) playerColor(neon.color);
    for (const suit of allyOutfits.values())
      [suit.outerColor, suit.pantsColor, suit.accentColor].forEach(environment);
  });
  it('co najmniej 20 kosmetyków wymaga istniejącej naszywki', () => {
    expect([bladeSkins.size, weaponNeons.size, allyOutfits.size]).toEqual([
      6, 4, 6,
    ]);
    const rewards = [
      ...skinDefinitions.values(),
      ...bladeSkins.values(),
      ...weaponNeons.values(),
      ...allyOutfits.values(),
    ].filter((item) => item.achievement);
    expect(rewards.length).toBeGreaterThanOrEqual(20);
    for (const item of rewards)
      expect(achievementDefinitions.has(item.achievement!)).toBe(true);
    for (const skin of skinDefinitions.values())
      if (skin.achievement)
        expect(
          achievementDefinitions.get(skin.achievement)?.reward.unlocks,
        ).toContain('skin:' + skin.id);
  });
  it('migruje poprzedni zapis, blokuje niedostępne wybory i zachowuje wygląd', () => {
    const old = createStarterMetaState();
    delete old.loadout.bladeSkin;
    delete old.loadout.weaponNeon;
    old.allies.szron = { xp: 30, gear: null };
    const meta = MetaManager.restore(old);
    expect(meta.state.loadout).toMatchObject({ bladeSkin: '', weaponNeon: '' });
    expect(meta.state.allies.szron).toEqual({ xp: 30, gear: null, outfit: '' });
    expect(() =>
      meta.setLoadout({ ...meta.state.loadout, bladeSkin: 'lod' }),
    ).toThrow();
    expect(() =>
      meta.setLoadout({ ...meta.state.loadout, weaponNeon: 'puls' }),
    ).toThrow();
    expect(() => meta.equipOutfit('szron', 'kamienna')).toThrow();
    meta.debugUnlockAll();
    meta.setLoadout({
      ...meta.state.loadout,
      bladeSkin: 'lod',
      weaponNeon: 'puls',
    });
    expect(() => meta.equipOutfit('szron', 'zwiad-zimowy')).toThrow();
    meta.equipOutfit('szron', 'kamienna');
    const restored = MetaManager.restore(meta.serialize());
    expect(restored.loadout()).toMatchObject({
      bladeSkin: 'lod',
      weaponNeon: 'puls',
    });
    expect(restored.state.allies.szron).toMatchObject({
      xp: 30,
      outfit: 'kamienna',
    });
  });
  it('Puls osiąga oba krańce i powtarza cykl po 1,6 s', () => {
    const puls = weaponNeons.get('puls');
    expect([0, 0.8, 1.6].map((t) => neonBrightness(puls, t))).toEqual([
      1, 0.7, 1,
    ]);
  });
});
