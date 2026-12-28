import { describe, expect, it, vi } from 'vitest';
import {
  BoxGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
  InstancedMesh,
  Object3D,
} from 'three';
import type { BufferGeometry, WebGLRenderer } from 'three';
import { DrawRuns } from '../../src/render/drawRuns';
import type { DrawItem } from '../../src/render/drawRuns';
import { poolStaticMeshes, takeRun } from '../../src/render/staticPool';
import type { RunGroup } from '../../src/render/staticPool';

const glass = new MeshBasicMaterial({ transparent: true, depthWrite: false });
const metal = new MeshBasicMaterial();

function hall() {
  const root = new Group();
  const model = new Group();
  model.position.set(2, 0, 1);
  model.rotation.y = 0.5;
  const mesh = (material: MeshBasicMaterial, x: number) => {
    const made = new Mesh(new BoxGeometry(1, 2, 0.1), material);
    made.position.x = x;
    made.scale.setScalar(1.5);
    model.add(made);
    return made;
  };
  root.add(model);
  return { root, model, mesh };
}
const item = (mesh: Mesh): DrawItem => ({
  object: mesh,
  geometry: mesh.geometry as BufferGeometry,
  material: mesh.material as MeshBasicMaterial,
  group: null,
});
const world = (mesh: Mesh): number[][] => {
  mesh.updateWorldMatrix(true, false);
  const { index, attributes, drawRange } = mesh.geometry;
  const count = Math.min(drawRange.count, index!.count);
  return Array.from({ length: count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(
        attributes.position!,
        index!.getX(drawRange.start + i),
      )
      .applyMatrix4(mesh.matrixWorld)
      .toArray()
      .map((v) => Math.round(v * 1e4) / 1e4),
  );
};

describe('wspólne bufory statyki', () => {
  it('siatki stoją tam, gdzie stały, i dzielą jedne bufory', () => {
    const { root, mesh } = hall();
    const a = mesh(glass, 0);
    const b = mesh(metal, 3);
    const before = [world(a), world(b)];
    const sphere = a.geometry.boundingSphere;
    const owned = new Set<BufferGeometry>([a.geometry]);
    const old = vi.spyOn(a.geometry, 'dispose');
    poolStaticMeshes([root], owned);
    expect([world(a), world(b)]).toEqual(before);
    expect(a.geometry.index).toBe(b.geometry.index);
    expect(a.geometry.attributes.position).toBe(b.geometry.attributes.position);
    expect(a.geometry.boundingSphere).not.toBe(sphere);
    expect(a.geometry.boundingSphere!.center.x).toBeCloseTo(2);
    expect(old).toHaveBeenCalled();
    expect([...owned]).toEqual([a.geometry, b.geometry]);
  });

  it('nie bierze instancji: ich zakres trafiłby do następnej siatki', () => {
    const { root, mesh } = hall();
    mesh(glass, 0);
    mesh(glass, 1);
    const crowd = new InstancedMesh(new BoxGeometry(), glass, 3);
    root.add(crowd);
    const { geometry } = crowd;
    poolStaticMeshes([root], new Set());
    expect(crowd.geometry).toBe(geometry);
    expect(crowd.onBeforeRender).toBe(Object3D.prototype.onBeforeRender);
  });

  it('omija to, co ma własne rysowanie, odbicie albo przesunięty korzeń', () => {
    const { root, mesh } = hall();
    const hooked = mesh(glass, 0);
    hooked.onBeforeRender = () => {};
    const mirrored = mesh(glass, 1);
    mirrored.scale.x = -1;
    const geometries = [hooked.geometry, mirrored.geometry];
    mesh(glass, 2);
    mesh(glass, 3);
    poolStaticMeshes([root], new Set());
    expect([hooked.geometry, mirrored.geometry]).toEqual(geometries);
    const moved = hall();
    const plain = moved.mesh(glass, 0);
    moved.mesh(glass, 1);
    moved.root.position.x = 5;
    const { geometry } = plain;
    poolStaticMeshes([moved.root], new Set());
    expect(plain.geometry).toBe(geometry);
  });
});

describe('DrawRuns', () => {
  it('łączy sąsiadów o tym samym materiale i nie zmienia kolejności', () => {
    const { root, mesh } = hall();
    const [a, b, c, d] = [0, 1, 2, 3].map((x) => mesh(glass, x));
    const wall = mesh(metal, 4);
    poolStaticMeshes([root], new Set());
    const runs = new DrawRuns();
    const list = [c!, a!, b!, wall, d!].map(item);
    runs.join(list);
    expect(list.map(({ object }) => object)).toEqual([c, wall, d]);
    const { multi } = list[0]!.group as RunGroup;
    // a i b leżą w indeksie obok siebie, więc są jednym kawałkiem.
    const { counts, offsets } = runs.parts(multi);
    expect([...counts]).toEqual([36, 72]);
    expect([...offsets]).toEqual([72 * 4, 0]);
    expect(multi.skipped).toBe(72);
    expect(list[1]!.group).toBeNull();
  });

  it('nie łączy szkła rysowanego osobno z tyłu i z przodu ani siatek spoza puli', () => {
    const { root, mesh } = hall();
    const twoSided = glass.clone();
    twoSided.side = DoubleSide;
    const list = [mesh(twoSided, 0), mesh(twoSided, 1)];
    poolStaticMeshes([root], new Set());
    const loose = [new Mesh(new BoxGeometry(), metal)];
    loose.push(new Mesh(loose[0]!.geometry, metal));
    const items = [...list, ...loose].map(item);
    new DrawRuns().join(items);
    expect(items).toHaveLength(4);
  });

  it('rysuje połączone jednym wywołaniem i po odpięciu oddaje renderer', () => {
    const { root, mesh } = hall();
    const [a, , c] = [0, 1, 2].map((x) => mesh(glass, x));
    poolStaticMeshes([root], new Set());
    const items = [a!, c!].map(item);
    const list = { opaque: [], transparent: items, sort: vi.fn() };
    const get = vi.fn(() => list);
    const multi = { multiDrawElementsWEBGL: vi.fn() };
    const single = vi.fn();
    const gl = Object.create({
      drawElements: single,
      getExtension: () => multi,
    }) as WebGL2RenderingContext;
    const renderer = {
      renderLists: { get },
      getContext: () => gl,
      info: { render: { triangles: 0 } },
    } as unknown as WebGLRenderer;
    const detach = new DrawRuns().attach(renderer);
    const lists = renderer.renderLists as unknown as {
      get: (scene: Group, depth: number) => typeof list;
    };
    lists.get(root, 0).sort();
    expect(items).toHaveLength(1);
    const { object, geometry, material, group } = items[0]!;
    const camera = new PerspectiveCamera();
    object.onBeforeRender(
      renderer,
      root as never,
      camera,
      geometry,
      material,
      group as never,
    );
    gl.drawElements(4, group!.count, 5125, 0);
    gl.drawElements(4, 6, 5125, 0);
    expect(multi.multiDrawElementsWEBGL).toHaveBeenCalledTimes(1);
    expect(multi.multiDrawElementsWEBGL.mock.calls[0]!.at(-1)).toBe(2);
    expect(single).toHaveBeenCalledTimes(1);
    expect(renderer.info.render.triangles).toBe(12);
    expect(takeRun()).toBeNull();
    detach();
    expect(Object.hasOwn(gl, 'drawElements')).toBe(false);
    expect(renderer.renderLists.get).toBe(get);
  });
});
