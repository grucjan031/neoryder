import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  Frustum,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  Skeleton,
  SkinnedMesh,
} from 'three';
import type { Object3D, WebGLRenderer } from 'three';
import { tuning } from '../../src/core/tuning';
import {
  KeyShadowPass,
  ShadowCeiling,
  castsKeyShadow,
  keyShadowStrength,
} from '../../src/render/keyShadows';
import { applyQuality } from '../../src/render/quality';
import { applyTheme, resolveTheme } from '../../src/render/themes';

const render = { ...tuning.render };
const keyShadow = { ...tuning.keyShadow };
afterEach(() => {
  applyQuality('high');
  Object.assign(tuning.render, render);
  Object.assign(tuning.keyShadow, keyShadow);
});

const frustumOf = (camera: OrthographicCamera | PerspectiveCamera) => {
  camera.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ),
  );
};
const box = (material = new MeshToonMaterial()) =>
  new Mesh(new BoxGeometry(1, 1, 1), material);

describe('kiedy działa', () => {
  it('motyw miasta w medium i high; bez cieni: low, white, kamera ortograficzna i wyłącznik', () => {
    applyTheme(resolveTheme('neonStreet', ''));
    for (const [quality, on] of [
      ['low', false],
      ['medium', true],
      ['high', true],
    ] as const) {
      applyQuality(quality);
      expect(keyShadowStrength() > 0).toBe(on);
    }
    expect(keyShadowStrength(false)).toBe(0);
    tuning.keyShadow.enabled = 0;
    expect(keyShadowStrength()).toBe(0);
    tuning.keyShadow.enabled = 1;
    applyTheme(resolveTheme('white', ''));
    expect(keyShadowStrength()).toBe(0);
  });
});

describe('poziom odcięcia sufitów', () => {
  it('nie rusza się przy skoku, a po zmianie piętra dochodzi płynnie', () => {
    const { aboveEyeM } = tuning.keyShadow;
    const ceiling = new ShadowCeiling();
    expect(ceiling.update(1.7, 0.016)).toBeCloseTo(1.7 + aboveEyeM);
    expect(ceiling.update(2.9, 0.016)).toBeCloseTo(1.7 + aboveEyeM);
    const step = ceiling.update(5.2, 0.016);
    expect(step).toBeGreaterThan(1.7 + aboveEyeM);
    expect(step).toBeLessThan(5.2 + aboveEyeM);
    for (let i = 0; i < 400; i++) ceiling.update(5.2, 0.016);
    expect(ceiling.update(5.2, 0.016)).toBeCloseTo(5.2 + aboveEyeM, 2);
    // Teleport na inny poziom: od razu.
    expect(ceiling.update(40, 0.016)).toBeCloseTo(40 + aboveEyeM);
  });
});

describe('co rzuca cień', () => {
  const wide = frustumOf(new OrthographicCamera(-50, 50, 50, -50, -50, 50));

  it('bryły tak; efekty, woda i lustra nie', () => {
    expect(castsKeyShadow(box(), wide)).toBe(true);
    const glow = new MeshBasicMaterial({
      transparent: true,
      blending: AdditiveBlending,
    });
    expect(castsKeyShadow(box(glow as never), wide)).toBe(false);
    const water = box();
    water.userData.noShadow = true;
    expect(castsKeyShadow(water, wide)).toBe(false);
    // Scalone elementy mapy mają własny `onBeforeRender`, a cień rzucać muszą.
    const pooled = box();
    pooled.onBeforeRender = () => undefined;
    expect(castsKeyShadow(pooled, wide)).toBe(true);
  });

  it('postać poza kadrem gracza nie jest rysowana (nie budzi animacji), mebel tak', () => {
    const eye = frustumOf(new PerspectiveCamera(75, 1.7, 0.1, 100));
    const behind = (object: Object3D) => {
      object.position.z = 10;
      object.updateMatrixWorld();
      return object;
    };
    const body = new SkinnedMesh(new BoxGeometry(1, 1, 1));
    body.bind(new Skeleton([]), new Matrix4());
    body.geometry.computeBoundingSphere();
    body.boundingSphere = body.geometry.boundingSphere!.clone();
    expect(castsKeyShadow(behind(body), wide, eye)).toBe(false);
    expect(castsKeyShadow(behind(box()), wide, eye)).toBe(true);
  });
});

it('po przebiegu scena, materiały i dzieci wracają na miejsce', () => {
  const scene = new Scene();
  scene.background = new Color('#123456');
  const parent = box();
  const child = box();
  parent.add(child);
  scene.add(parent);
  scene.updateMatrixWorld();
  const materials = [parent.material, child.material];
  let drawn: Object3D[] = [];
  const renderer = {
    setRenderTarget: vi.fn(),
    clear: vi.fn(),
    render: (target: Scene) => {
      drawn = [...target.children];
      expect(target.background).toBeNull();
      expect(parent.children).toHaveLength(0);
    },
  } as unknown as WebGLRenderer;
  const eye = new PerspectiveCamera();
  eye.position.y = 1.7;
  eye.updateMatrixWorld();
  const pass = new KeyShadowPass();
  pass.render(renderer, scene, eye, scene.children, 0.016);
  expect(drawn).toEqual([parent, child]);
  expect([parent.material, child.material]).toEqual(materials);
  expect(parent.children).toEqual([child]);
  expect(scene.children).toEqual([parent]);
  expect(scene.background).toBeInstanceOf(Color);
  pass.dispose();
});
