import { expect, it } from 'vitest';
import {
  Color,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
} from 'three';
import { GlowQuads } from '../../src/render/city/glowQuads';
import { FrameScene } from '../../src/render/frameScene';

function setup() {
  const quads = new GlowQuads('plamy', [new Color('#fff'), new Color('#f80')]);
  const matrices = [-12.35, 4.1].map((x) =>
    new Matrix4().compose(
      new Vector3(x, 0.012, -7.77),
      new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2),
      new Vector3(3.3, 3.3, 1),
    ),
  );
  matrices.forEach((matrix, i) => quads.place(i, matrix));
  const camera = new PerspectiveCamera(75, 16 / 9, 0.1, 200);
  camera.position.set(-3.21, 1.65, 6.4);
  camera.lookAt(-4, 0.5, -8);
  camera.updateMatrixWorld();
  const scene = new Scene();
  scene.add(quads);
  return { quads, matrices, camera, scene };
}

it('głębia plamy liczy się z tej samej macierzy model-widok co osobna siatka', () => {
  const { quads, matrices, camera, scene } = setup();
  new FrameScene().begin(scene, camera);
  const views = quads.geometry.getAttribute('glowView').array;
  matrices.forEach((matrix, i) => {
    const expected = new Matrix4().multiplyMatrices(
      camera.matrixWorldInverse,
      matrix,
    );
    expect([...views.slice(i * 16, i * 16 + 16)]).toEqual(
      expected.elements.map(Math.fround),
    );
  });
});

it('sonda z inną kamerą nie używa macierzy klatki', () => {
  const { quads, camera, scene } = setup();
  const { ownView } = quads.material.uniforms;
  new FrameScene().begin(scene, camera);
  quads.onBeforeRender(null, null, camera);
  expect(ownView!.value).toBe(true);
  quads.onBeforeRender(null, null, new PerspectiveCamera());
  expect(ownView!.value).toBe(false);
});
