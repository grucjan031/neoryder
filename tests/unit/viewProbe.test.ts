import {
  BoxGeometry,
  DefaultLoadingManager,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
} from 'three';
import type { WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { createViewProbe } from '../../src/render/viewProbe';

it('czeka na oba modele przed następnym krokiem porównania', async () => {
  const manager = DefaultLoadingManager;
  const start = manager.onStart;
  const load = manager.onLoad;
  const wait = createViewProbe(
    new Scene(),
    new PerspectiveCamera(),
    {} as WebGLRenderer,
  ).trackAssetLoads();
  try {
    manager.itemStart('model-a');
    manager.itemStart('model-b');
    let ready = false;
    const finished = wait().then(() => {
      ready = true;
    });
    manager.itemEnd('model-a');
    await Promise.resolve();
    expect(ready).toBe(false);
    manager.itemEnd('model-b');
    await finished;
    expect(ready).toBe(true);
  } finally {
    manager.onStart = start;
    manager.onLoad = load;
  }
});

it('mierzy dystans korzenia i oddziela siatki w kadrze od siatek za kamerą', () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000);
  const root = new Group();
  root.position.z = -150;
  const surface = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  const behind = surface.clone();
  behind.position.z = 200;
  const marker = new Group();
  marker.name = 'executeMarker';
  root.add(marker, surface, behind);
  scene.add(root);
  scene.updateMatrixWorld();
  const probe = createViewProbe(scene, camera, {} as WebGLRenderer);
  expect(probe.enemyDistances().enemies).toEqual([
    { distance: 150, meshes: 2, inFrame: 1 },
  ]);
  expect(surface.visible).toBe(true);
  surface.geometry.dispose();
  surface.material.dispose();
});

it('liczy widoczną instancję cywila, zachowuje stan ukrytego cywila i przywraca światło', () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  const civilian = new Group();
  civilian.name = 'civilian:test';
  const mesh = new Mesh(
    new BoxGeometry(),
    new MeshBasicMaterial({ transparent: true }),
  );
  civilian.add(mesh);
  civilian.position.z = -5;
  const hidden = civilian.clone();
  hidden.visible = false;
  scene.add(civilian, hidden);
  const legs = mesh.clone();
  legs.name = 'civ_pants';
  const player = new Group();
  player.name = 'fppLegs';
  player.add(legs);
  scene.add(player);
  const lights = Array.from({ length: 5 }, () => new PointLight());
  scene.add(...lights);
  scene.updateMatrixWorld();
  const probe = createViewProbe(scene, camera, {
    info: { programs: [] },
  } as unknown as WebGLRenderer);
  expect(probe.snapshot()).toMatchObject({
    groups: { cywile: 1, viewmodel: 1 },
    transparent: 2,
    point: 5,
  });
  probe.disable('civilians');
  expect(legs.layers.mask).toBe(1);
  expect(probe.snapshot().groups.cywile).toBe(0);
  probe.disable('lights');
  expect(civilian.visible).toBe(true);
  expect(hidden.visible).toBe(false);
  expect(lights.map((light) => light.layers.mask)).toEqual([1, 1, 1, 1, 0]);
  probe.disable('baseline');
  expect(lights[4]?.layers.mask).toBe(1);
  mesh.geometry.dispose();
  mesh.material.dispose();
});
