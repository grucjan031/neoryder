import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Mesh, PerspectiveCamera, SkinnedMesh } from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { allyDefinitions } from '../../src/allies/allySchema';
import { civilianDefinitions } from '../../src/civilians/civilianSchema';
import { tuning } from '../../src/core/tuning';
import { AllyView } from '../../src/render/allyView';
import { CivilianView } from '../../src/render/civilianView';
import { loadFaces } from '../../src/render/npcFigure';

beforeEach(() => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
    async function (this: GLTFLoader, path) {
      const file = await readFile('public' + path);
      return this.parseAsync(Uint8Array.from(file).buffer, '');
    },
  );
});
afterEach(() => vi.restoreAllMocks());

const names = (root: Object3D): string[] => {
  const out: string[] = [];
  root.traverseVisible((node) => {
    if (node instanceof Mesh) out.push(...node.name.split(' '));
  });
  return out;
};

it('każda głowa użyta w danych cywili istnieje w bibliotece', async () => {
  const library = (await loadFaces())!;
  for (const def of civilianDefinitions.values())
    for (const { face } of def.clothingVariants)
      if (face)
        for (const part of ['head', 'lids', 'mouth', 'lip', 'far'])
          expect(
            library.getObjectByName(`${face}__${part}`),
            `${def.id}: ${face}__${part}`,
          ).toBeDefined();
});

it('cywil z daleka jest jedną siatką, a z bliska ma ruchomą twarz', async () => {
  const def = civilianDefinitions.get('metroCommuter')!;
  const view = new CivilianView(def, 0, tuning);
  await view.load();
  const pose = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
  const civilian = {
    definition: def,
    previous: pose,
    current: { ...pose, state: 'idle', variant: 0 },
    ragdoll: null,
    lastDt: 1 / 60,
    motion: { clip: 'Idle_Loop', time: 0, since: 9 },
  } as unknown as Parameters<CivilianView['render']>[0];
  const seenFrom = (z: number): string[] => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 1.6, z);
    camera.updateMatrixWorld();
    view.root.traverseVisible((node) => {
      if (node instanceof SkinnedMesh)
        (node.onBeforeRender as (...args: unknown[]) => void)(
          null,
          null,
          camera,
        );
    });
    view.render(civilian, 1);
    return names(view.root);
  };
  const near = seenFrom(2);
  const far = seenFrom(30);
  expect(near.length).toBeGreaterThan(far.length);
  let meshes = 0;
  view.root.traverseVisible((node) => {
    if (node instanceof Mesh) meshes++;
  });
  expect(meshes).toBe(1);
  view.dispose();
});

it('Nadia i Szron mają własne głowy zamiast głowy manekina', async () => {
  for (const id of ['nadia', 'szron']) {
    const view = new AllyView(tuning, allyDefinitions.get(id)!);
    await view.load();
    const worn = names(view.root);
    expect(worn.some((name) => name.startsWith(`resident:${id}`))).toBe(true);
    expect(worn).not.toContain('head_hood');
    view.dispose();
  }
});
