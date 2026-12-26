import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  AnimationMixer,
  Mesh,
  SkinnedMesh,
  Vector3,
  type MeshToonMaterial,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { civilianDefinitions } from '../../src/civilians/civilianSchema';
import { tuning } from '../../src/core/tuning';
import { CivilianView } from '../../src/render/civilianView';
import { loadClips } from '../../src/render/npcAssets';

beforeEach(() => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
    async function (this: GLTFLoader, path) {
      const file = await readFile('public' + path);
      return this.parseAsync(Uint8Array.from(file).buffer, '');
    },
  );
});
afterEach(() => vi.restoreAllMocks());

const meshes = (view: CivilianView) => {
  const out: Mesh[] = [];
  view.root.traverseVisible((node) => {
    if (node instanceof Mesh) out.push(node);
  });
  return out;
};

it('każdy strój cywila rysuje się najwyżej dwiema siatkami ze wspólnym materiałem', async () => {
  const materials = new Set<unknown>();
  for (const def of civilianDefinitions.values())
    for (const variant of def.clothingVariants.keys()) {
      const view = new CivilianView(def, variant, tuning);
      await view.load();
      const drawn = meshes(view);
      expect(drawn.length, `${def.id}/${variant}`).toBeLessThanOrEqual(2);
      for (const mesh of drawn) {
        expect(mesh.geometry.getAttribute('color')).toBeDefined();
        expect((mesh.material as MeshToonMaterial).vertexColors).toBe(true);
        materials.add(mesh.material);
      }
      view.dispose();
    }
  expect(materials.size).toBe(1);
});

it('zniknięcie jednej postaci nie zwalnia geometrii drugiej w tym samym stroju', async () => {
  const def = civilianDefinitions.values().next().value!;
  const [a, b] = [0, 0].map((v) => new CivilianView(def, v, tuning));
  await Promise.all([a!.load(), b!.load()]);
  const released = vi.fn();
  const geometry = meshes(b!)[0]!.geometry;
  geometry.addEventListener('dispose', released);
  a!.dispose();
  expect(released).not.toHaveBeenCalled();
  b!.dispose();
});

it('zasięg używany do pomijania poza kadrem obejmuje postać w każdej pozie', async () => {
  const def = civilianDefinitions.values().next().value!;
  const view = new CivilianView(def, 0, tuning);
  await view.load();
  const skin = meshes(view)[0] as SkinnedMesh;
  const rig = skin.parent!.parent ?? skin.parent!;
  const point = new Vector3();
  for (const clip of await loadClips()) {
    const mixer = new AnimationMixer(rig);
    mixer.clipAction(clip).play();
    for (const at of [0, 0.35, 0.8]) {
      mixer.setTime(at * clip.duration);
      view.root.updateMatrixWorld(true);
      skin.skeleton.update();
      const sphere = skin
        .boundingSphere!.clone()
        .applyMatrix4(skin.matrixWorld);
      const count = skin.geometry.getAttribute('position').count;
      for (let i = 0; i < count; i += 7) {
        skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld);
        expect(sphere.containsPoint(point), `${clip.name} ${at}`).toBe(true);
      }
    }
    mixer.stopAllAction();
  }
  view.dispose();
});
