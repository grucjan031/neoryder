import { Group, Object3D, PointLight } from 'three';
import { expect, it } from 'vitest';
import {
  reserveSteadyLights,
  SteadyLight,
} from '../../src/render/steadyLights';

const lights = (root: Group) =>
  root.children.filter((c): c is PointLight => c instanceof PointLight);

it('liczba widocznych świateł nie zmienia się, gdy ostrza gasną, znikają i wracają', () => {
  const root = new Group();
  reserveSteadyLights(root, 4);
  const blade = new Object3D();
  blade.position.set(2, 1, -3);
  blade.updateMatrixWorld();
  const boss = new SteadyLight('#ff0000', 3);
  const echo = new SteadyLight('#ff0000', 3);
  boss.update(root, blade, 0.5, 2);
  expect(lights(root)).toHaveLength(4);
  expect(lights(root)[0]!.position.toArray()).toEqual([2, 1.5, -3]);
  blade.visible = false;
  boss.update(root, blade, 0.5, 0);
  echo.update(root, blade, 0.5, 1);
  echo.release();
  boss.release();
  expect(lights(root)).toHaveLength(4);
  expect(lights(root).every((l) => l.visible && l.intensity === 0)).toBe(true);
  // Zwolnione światło wraca do użytku zamiast tworzyć kolejne.
  new SteadyLight('#00ff00', 5).update(root, blade, 0, 1);
  expect(lights(root)).toHaveLength(4);
});
