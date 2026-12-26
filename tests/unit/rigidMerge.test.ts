import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AnimationMixer,
  Mesh,
  SkinnedMesh,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  mergeRigidParts,
  mergeStaticSiblings,
} from '../../src/enemies/rigidMerge';

async function load(name: string) {
  const file = readFileSync(
    join(__dirname, '../../public/assets/models', `${name}.glb`),
  );
  return new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  );
}

type Vertex = { material: string; x: number; y: number; z: number };

/** Wierzchołki wszystkich widocznych siatek w świecie (skóry liczone na CPU). */
function worldVertices(root: Object3D): Vertex[] {
  root.updateMatrixWorld(true);
  const out: Vertex[] = [];
  const v = new Vector3();
  root.traverse((node) => {
    if (!(node instanceof Mesh) || !node.visible) return;
    const material = (node.material as Material).name;
    const count = node.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) {
      if (node instanceof SkinnedMesh) node.getVertexPosition(i, v);
      else v.fromBufferAttribute(node.geometry.getAttribute('position'), i);
      v.applyMatrix4(node.matrixWorld);
      out.push({ material, x: v.x, y: v.y, z: v.z });
    }
  });
  return out;
}

/** Liczba wierzchołków B bez pary w A (ten sam materiał, odległość ≤ tolerancji); multizbiory. */
function unmatched(a: Vertex[], b: Vertex[], tolerance = 1e-4): number {
  const cell = (n: number) => Math.floor(n / 0.01);
  const buckets = new Map<string, Vertex[]>();
  for (const p of a) {
    const k = `${p.material}|${cell(p.x)}|${cell(p.y)}|${cell(p.z)}`;
    const list = buckets.get(k);
    if (list) list.push(p);
    else buckets.set(k, [p]);
  }
  let missing = 0;
  for (const p of b) {
    let found = false;
    search: for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const k = `${p.material}|${cell(p.x) + dx}|${cell(p.y) + dy}|${cell(p.z) + dz}`;
          const list = buckets.get(k);
          const i =
            list?.findIndex(
              (q) =>
                Math.abs(q.x - p.x) <= tolerance &&
                Math.abs(q.y - p.y) <= tolerance &&
                Math.abs(q.z - p.z) <= tolerance,
            ) ?? -1;
          if (list && i >= 0) {
            list.splice(i, 1);
            found = true;
            break search;
          }
        }
    if (!found) missing++;
  }
  return missing;
}

function meshCount(root: Object3D): number {
  let n = 0;
  root.traverse((node) => {
    if (node instanceof Mesh) n++;
  });
  return n;
}

/** Materiały stroju + wizjer + broń w dłoni; bez scalania wróg w płaszczu miał ich 60–100. */
const MAX_ENEMY_MESHES = 24;

const MODELS = [
  'enemy_gunner',
  'enemy_trooper',
  'enemy_executor',
  'enemy_shielder',
  'enemy_sniper',
  'enemy_helix_guard',
  'enemy_helix_medic',
  'enemy_lind',
  // Stroje z tkaniny: kilkanaście skór na jednym szkielecie.
  'enemy_hunter',
  'enemy_warden',
  'enemy_shotgunner',
  'enemy_monk',
];

describe('mergeRigidParts', () => {
  it.each(MODELS)(
    '%s: scalone części trafiają w te same miejsca świata w każdej pozie',
    async (name) => {
      const gltf = await load(name);
      const original = gltf.scene;
      const merged = clone(original);
      const before = meshCount(merged);
      const hadVisor = !!merged.getObjectByName('visor');
      const result = mergeRigidParts(merged, new Set(['visor']));
      expect(result.merged).toBeGreaterThan(0);
      expect(meshCount(merged)).toBe(result.meshes);
      expect(result.meshes).toBeLessThan(before);
      // Wzorzec nie może stracić geometrii: ciało dostaje nową, scaloną kopię.
      expect(meshCount(original)).toBe(before);
      expect(!!merged.getObjectByName('visor')).toBe(hadVisor);

      const clips = gltf.animations.slice(0, 3);
      const poses: [number, number][] = [
        [-1, 0],
        ...clips.flatMap((_, c): [number, number][] => [
          [c, 0.13],
          [c, 0.61],
        ]),
      ];
      for (const [clip, time] of poses) {
        const roots = [original, merged];
        for (const root of roots) {
          const mixer = new AnimationMixer(root);
          if (clip >= 0) {
            mixer.clipAction(clips[clip]!).play();
            mixer.setTime(time * clips[clip]!.duration);
          }
        }
        const a = worldVertices(original);
        const b = worldVertices(merged);
        expect(b.length).toBe(a.length);
        expect(unmatched(a, b)).toBe(0);
      }
    },
  );

  it.each(
    readdirSync(join(__dirname, '../../public/assets/models'))
      .filter((file) => /^enemy_.*\.glb$/.test(file))
      // Bossowie z własnym widokiem (KaneView, TwinView) nie przechodzą przez loadEnemyModel.
      .filter((file) => !/_(kane|twin)\.glb$/.test(file))
      .map((file) => file.replace('.glb', '')),
  )(
    '%s: po scaleniu zostaje najwyżej kilka wywołań rysowania',
    async (name) => {
      const { scene } = await load(name);
      let skins = 0;
      scene.traverse((node) => {
        if (node instanceof SkinnedMesh) skins++;
      });
      if (!skins) return;
      const { meshes } = mergeRigidParts(
        scene,
        new Set(['visor', 'baton_tip']),
      );
      mergeStaticSiblings(scene, () => false);
      expect(meshCount(scene)).toBeLessThanOrEqual(meshes);
      expect(meshCount(scene)).toBeLessThanOrEqual(MAX_ENEMY_MESHES);
    },
  );

  it('węzły pomiarowe zostają w drzewie niewidoczne, z tą samą obwiednią w świecie', async () => {
    const { scene } = await load('enemy_shielder');
    const original = clone(scene);
    const names = ['chest_plate', 'helmet'];
    mergeRigidParts(scene, new Set(), new Set(names));
    // Jak w loadEnemyModel: części tarczy wiszą pod jednym węzłem i scala je drugi krok.
    mergeStaticSiblings(scene, () => false);
    scene.updateMatrixWorld(true);
    original.updateMatrixWorld(true);
    let visible = 0;
    scene.traverse((node) => {
      if (node instanceof Mesh && node.visible) visible++;
    });
    expect(visible).toBeLessThanOrEqual(13);
    for (const name of names) {
      const proxy = scene.getObjectByName(name) as Mesh;
      const source = original.getObjectByName(name) as Mesh;
      expect(proxy.visible).toBe(false);
      expect(proxy.matrixWorld.equals(source.matrixWorld)).toBe(true);
      expect(proxy.geometry.getAttribute('position').count).toBe(
        source.geometry.getAttribute('position').count,
      );
    }
  });

  it('model bez skóry zostaje bez zmian', async () => {
    const { scene } = await load('enemy_turret');
    const before = meshCount(scene);
    expect(mergeRigidParts(scene, new Set()).merged).toBe(0);
    expect(meshCount(scene)).toBe(before);
  });

  it.each(['enemy_turret', 'enemy_drone', 'enemy_shielder', 'enemy_gunner'])(
    '%s: scalanie rodzeństwa nie przesuwa wierzchołków, a ruchome węzły zostają',
    async (name) => {
      const { scene } = await load(name);
      const original = clone(scene);
      const keep = (n: string) =>
        ['turret_head', 'barrels', 'eye', 'baton_tip'].includes(n) ||
        n.startsWith('rotor');
      const before = meshCount(scene);
      const removed = mergeStaticSiblings(scene, keep);
      expect(removed).toBeGreaterThan(0);
      expect(meshCount(scene)).toBe(before - removed);
      for (const n of ['turret_head', 'barrels', 'eye'])
        expect(!!scene.getObjectByName(n)).toBe(!!original.getObjectByName(n));
      // Ruch rodzica (np. obrót głowicy) przenosi się na scalone części.
      for (const root of [scene, original]) {
        const head = root.getObjectByName('turret_head');
        if (head) head.rotation.y += 0.7;
      }
      const a = worldVertices(original);
      const b = worldVertices(scene);
      expect(b.length).toBe(a.length);
      expect(unmatched(a, b)).toBe(0);
    },
  );
});
