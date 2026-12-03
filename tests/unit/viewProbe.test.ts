import {
  BoxGeometry,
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
