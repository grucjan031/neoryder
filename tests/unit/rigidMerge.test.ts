import { readFileSync } from 'node:fs';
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
import { mergeRigidParts } from '../../src/enemies/rigidMerge';

async function load(name: string) {
  const file = readFileSync(
    join(__dirname, '../../public/assets/models', `${name}.glb`),
  );
  return new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  );
}

/** Wierzchołki wszystkich siatek w świecie (skóry liczone na CPU), posortowane, z nazwą materiału. */
function worldVertices(root: Object3D): string[] {
  root.updateMatrixWorld(true);
  const out: string[] = [];
  const v = new Vector3();
  root.traverse((node) => {
    if (!(node instanceof Mesh) || !node.visible) return;
    const material = (node.material as Material).name;
    const count = node.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) {
      if (node instanceof SkinnedMesh) node.getVertexPosition(i, v);
      else v.fromBufferAttribute(node.geometry.getAttribute('position'), i);
      v.applyMatrix4(node.matrixWorld);
      out.push(
        `${material} ${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`,
      );
    }
  });
  return out.sort();
}

function meshCount(root: Object3D): number {
  let n = 0;
  root.traverse((node) => {
    if (node instanceof Mesh) n++;
  });
  return n;
}

const MODELS = [
  'enemy_gunner',
  'enemy_trooper',
  'enemy_executor',
  'enemy_shielder',
  'enemy_sniper',
  'enemy_helix_guard',
  'enemy_helix_medic',
  'enemy_lind',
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
        let mismatches = 0;
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) mismatches++;
        // Zaokrąglenie do mm może rozjechać pojedyncze wartości na granicy.
        expect(mismatches / a.length).toBeLessThan(0.002);
      }
    },
  );

  it('model bez skóry zostaje bez zmian', async () => {
    const { scene } = await load('enemy_turret');
    const before = meshCount(scene);
    expect(mergeRigidParts(scene, new Set()).merged).toBe(0);
    expect(meshCount(scene)).toBe(before);
  });
});
