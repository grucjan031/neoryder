import {
  DataArrayTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  ShaderMaterial,
  Texture,
  Vector3,
} from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { HazardView } from '../../src/render/hazardView';
import { SignRenderer } from '../../src/render/city/signs';
import type { SignDef } from '../../src/world/dressingSchema';
import type { HazardState } from '../../src/world/hazards';
import type { Hazard } from '../../src/world/roomSchema';

afterEach(() => vi.unstubAllGlobals());

class FakeImage {
  constructor(
    readonly width: number,
    readonly height: number,
    readonly src: string,
  ) {}
}

const sign = (texture: string, x: number): SignDef => ({
  kind: 'neon',
  texture,
  position: { x, y: 3, z: 0 },
  size: { w: 2, h: 1 },
  yaw: Math.PI / 2,
  tint: '#6dff4a',
});

function planes(root: SignRenderer['root']) {
  const own: Mesh[] = [];
  const batches: InstancedMesh[] = [];
  root.traverseVisible((object) => {
    if (object.name === 'sign-batch') batches.push(object as InstancedMesh);
    else if (
      object instanceof Mesh &&
      object.material instanceof ShaderMaterial &&
      'tint' in object.material.uniforms &&
      !(object instanceof InstancedMesh)
    )
      own.push(object);
  });
  return { own, batches };
}

it('po wczytaniu tekstur napisy o wspólnym rozmiarze rysuje jedna siatka na rozmiar', () => {
  vi.stubGlobal('HTMLImageElement', FakeImage);
  vi.stubGlobal('document', {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        clearRect() {},
        strokeRect() {},
        fillText() {},
        drawImage() {},
        getImageData: (_x: number, _y: number, w: number, h: number) => ({
          data: new Uint8ClampedArray(w * h * 4).fill(200),
        }),
      }),
    }),
  });
  const waiting: (() => void)[] = [];
  const signs = new SignRenderer(
    [sign('a', 0), sign('b', 5), sign('a', 10), sign('big', 15)],
    1,
    (url, ok) =>
      waiting.push(() => {
        const image = url.includes('big')
          ? new FakeImage(8, 4, url)
          : new FakeImage(4, 2, url);
        ok(new Texture(image as unknown as HTMLImageElement));
      }),
  );
  const camera = new PerspectiveCamera();
  signs.update(0.1, 0.1, camera);
  expect(planes(signs.root).own).toHaveLength(4);
  for (const done of waiting.splice(0)) done();
  signs.update(0.1, 0.1, camera);

  const { own, batches } = planes(signs.root);
  expect(own).toHaveLength(1);
  expect(batches).toHaveLength(1);
  const batch = batches[0]!;
  expect(batch.count).toBe(3);
  const material = batch.material as ShaderMaterial;
  expect(material.userData.bloom).toBe(true);
  expect(material.fragmentShader).not.toMatch(/texture2D|uniform vec3 tint/);
  const array = material.uniforms.map!.value as DataArrayTexture;
  expect(array.image).toMatchObject({ width: 4, height: 2, depth: 2 });
  const look = batch.geometry.getAttribute('signLook');
  expect([0, 1, 2].map((i) => look.getZ(i))).toEqual([0, 1, 0]);
  const at = new Vector3().setFromMatrixPosition(
    (() => {
      const m = new Matrix4();
      batch.getMatrixAt(1, m);
      return m;
    })(),
  );
  expect(at.x).toBeGreaterThan(5);
  expect(at.y).toBe(3);
  signs.dispose();
});

it('słupki bramek laserowych rysuje jedna siatka; wyłączona bramka znika razem ze słupkami', () => {
  const gate = (id: string, x: number): Hazard => ({
    id,
    kind: 'laser_gate',
    from: { x, y: 1, z: -2 },
    to: { x, y: 1, z: 2 },
    cycle: { onS: 1, offS: 1 },
  });
  const view = new HazardView([gate('a', 0), gate('b', 6)]);
  const state = (id: string, alive: boolean): HazardState => ({
    id,
    kind: 'laser_gate',
    alive,
    phase: alive ? 'on' : 'off',
    phaseT: 0,
  });
  const posts = view.root.getObjectByName('hazard-posts') as InstancedMesh;
  const drawn = () => {
    const matrix = new Matrix4();
    let count = 0;
    for (let i = 0; i < posts.count; i++) {
      posts.getMatrixAt(i, matrix);
      if (matrix.determinant() > 0) count++;
    }
    return count;
  };
  expect(posts.count).toBe(8);
  view.update([state('a', true), state('b', true)], 1);
  expect(drawn()).toBe(8);
  view.update([state('a', true), state('b', false)], 1);
  expect(drawn()).toBe(4);
  view.update([state('a', true), state('b', true)], 1);
  expect(drawn()).toBe(8);
  view.dispose();
});
