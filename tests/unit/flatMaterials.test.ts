import { expect, it } from 'vitest';
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Texture,
  Vector3,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import {
  batchStaticGeometry,
  stackStaticMaterials,
} from '../../src/render/staticBatch';
import { oneMaterial } from '../../src/render/frameScene';
import { flatMaterial } from '../../src/render/flatMaterials';
import { ScatterRenderer } from '../../src/render/scatterRenderer';
import type { ScatterProps, ScatterView } from '../../src/world/scatterProps';

const box = (material: Material, x: number, uv = true): Mesh => {
  const geometry = new BoxGeometry();
  if (!uv) geometry.deleteAttribute('uv');
  const mesh = new Mesh(geometry, material);
  mesh.position.x = x;
  return mesh;
};
const standard = (color: string, roughness: number, metalness: number) => {
  const material = new MeshStandardMaterial({ color, roughness, metalness });
  material.userData.wetness = 0;
  return material;
};
const merge = (root: Group) => {
  const owned = new Set<BufferGeometry>();
  batchStaticGeometry(root, owned, { shareMaterials: true });
  return root.children as Mesh[];
};

it('łączy jednolite materiały, a kolor i odbicie światła każdego zostają w wierzchołkach', () => {
  const red = standard('#804020', 0.3, 0.6);
  const blue = standard('#203080', 0.9, 0.1);
  const root = new Group();
  root.add(box(red, 0), box(blue, 3, false));
  const [merged, ...rest] = merge(root);
  expect(rest).toEqual([]);
  const { geometry } = merged!;
  expect(geometry.hasAttribute('uv')).toBe(false);
  [red, blue].forEach((source, i) => {
    const at = i * 24;
    const color = geometry.getAttribute('color');
    expect(color.getX(at)).toBeCloseTo(source.color.r);
    expect(color.getY(at)).toBeCloseTo(source.color.g);
    expect(color.getZ(at)).toBeCloseTo(source.color.b);
    const surface = geometry.getAttribute('surface');
    expect(surface.getX(at)).toBeCloseTo(source.roughness);
    expect(surface.getY(at)).toBeCloseTo(source.metalness);
  });
});

it('drugie scalenie dokłada nowe siatki do już połączonych', () => {
  const first = new Group();
  first.add(
    box(standard('#804020', 0.3, 0.6), 0),
    box(standard('#203080', 0.9, 0), 2),
  );
  merge(first);
  const station = new Group();
  station.add(first, box(standard('#888888', 0.5, 0), 5));
  batchStaticGeometry(station, new Set(), { shareMaterials: true });
  const meshes: Mesh[] = [];
  station.traverse((o) => o instanceof Mesh && meshes.push(o));
  expect(meshes).toHaveLength(1);
  expect(meshes[0]!.geometry.getAttribute('position').count).toBe(72);
});

it('neony łączą się osobno i nadal świecą', () => {
  const neon = (color: string) => {
    const material = new MeshBasicMaterial({ color });
    material.userData.bloom = true;
    return material;
  };
  const root = new Group();
  root.add(
    box(neon('#ffae1a'), 0),
    box(neon('#6dff4a'), 2),
    box(standard('#888888', 0.5, 0), 4),
    box(standard('#222222', 0.5, 0), 6),
  );
  const meshes = merge(root);
  expect(meshes).toHaveLength(2);
  const glow = meshes.find((m) => m.material instanceof MeshBasicMaterial)!;
  expect((glow.material as Material).userData.bloom).toBe(true);
});

it('zostawia osobno teksturę, emisję, przezroczystość, własny shader i inną wilgotność', () => {
  const emissive = standard('#000000', 1, 0);
  emissive.emissive.set('#fff1d6');
  const glass = standard('#ffffff', 0.4, 0);
  glass.transparent = true;
  const label = standard('#ffffff', 0.7, 0);
  label.map = new Texture();
  const patched = standard('#ffffff', 0.7, 0);
  patched.onBeforeCompile = () => {};
  for (const material of [emissive, glass, label, patched])
    expect(flatMaterial(material)).toBeNull();
  const wet = standard('#ffffff', 0.7, 0);
  wet.userData.wetness = 0.4;
  expect(flatMaterial(wet)).not.toBe(flatMaterial(standard('#ffffff', 0.7, 0)));
});

it('bez opcji materiały i uv zostają bez zmian', () => {
  const root = new Group();
  root.add(
    box(standard('#804020', 0.3, 0), 0),
    box(standard('#203080', 0.9, 0), 2),
  );
  batchStaticGeometry(root, new Set());
  expect(root.children).toHaveLength(2);
  expect((root.children[0] as Mesh).geometry.hasAttribute('uv')).toBe(true);
});

it('pachołki jednego modelu to jedna siatka na materiał, a przewrócony dostaje własną macierz', () => {
  const material = standard('#d08a1c', 0.5, 0);
  const objects = [0, 4].map((x) => {
    const object = new Group();
    object.add(box(material, 0));
    object.position.x = x;
    return object;
  });
  const views = objects.map(
    (object) =>
      ({
        model: 'city_traffic_cone',
        position: { x: object.position.x, y: 0, z: 0 },
        previousPosition: { x: object.position.x, y: 0, z: 0 },
        quat: { x: 0, y: 0, z: 0, w: 1 },
        previousQuat: { x: 0, y: 0, z: 0, w: 1 },
        moving: false,
      }) as { -readonly [K in keyof ScatterView]: ScatterView[K] },
  );
  const system = {
    forEach: (cb: (i: number, v: ScatterView) => void) =>
      views.forEach((v, i) => cb(i, v)),
  } as unknown as ScatterProps;
  const renderer = new ScatterRenderer(system, objects);
  expect(renderer.root.children).toHaveLength(1);
  const mesh = renderer.root.children[0] as InstancedMesh;
  expect(mesh.count).toBe(2);
  views[1]!.moving = true;
  views[1]!.position = { x: 9, y: 0, z: 1 };
  renderer.render(1);
  const at = (i: number) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(i, matrix);
    return new Vector3().setFromMatrixPosition(matrix).toArray();
  };
  expect(at(0)).toEqual([0, 0, 0]);
  expect(at(1)).toEqual([9, 0, 1]);
  expect(mesh.boundingSphere!.center.x).toBeCloseTo(4.5);
  renderer.dispose();
  expect(renderer.root.children).toHaveLength(0);
});

it('stos materiałów: jedna geometria, grupa na materiał, a materiał zastępczy rysuje całość naraz', () => {
  const urban = (color: string, wetness: number) => {
    const material = standard(color, 0.8, 0.3);
    material.onBeforeCompile = () => {};
    material.customProgramCacheKey = () => `urban:${color}`;
    material.userData.wetness = wetness;
    return material;
  };
  const [metal, trim, wet] = [
    urban('#435169', 0),
    urban('#8894a8', 0),
    urban('#33363d', 0.7),
  ];
  const neon = new MeshBasicMaterial();
  neon.userData.bloom = true;
  const glass = standard('#ffffff', 0.4, 0);
  glass.transparent = true;
  const root = new Group();
  root.position.set(2, 0, 0);
  root.add(
    ...[metal!, trim!, metal!, wet!, neon, glass].map((m, i) => box(m, i * 2)),
  );
  const owned = new Set<BufferGeometry>();
  stackStaticMaterials(root, owned);
  const stack = root.children.find(
    (o) => o.name === 'static:stack',
  ) as unknown as Mesh<BufferGeometry, Material[]>;
  expect(stack.material).toEqual([metal, trim]);
  expect(stack.geometry.groups).toEqual([
    { start: 0, count: 72, materialIndex: 0 },
    { start: 72, count: 36, materialIndex: 1 },
  ]);
  expect(stack.geometry.boundingBox!.min.x).toBeCloseTo(-0.5);
  expect(stack.geometry.boundingBox!.max.x).toBeCloseTo(4.5);
  expect(owned.size).toBe(1);
  // Mokry, świecący i przezroczysty zostają osobno.
  expect(root.children).toHaveLength(4);
  const [a, b] = [new MeshBasicMaterial(), new MeshBasicMaterial()];
  expect(oneMaterial([a, a])).toBe(a);
  expect(oneMaterial([a, b])).toEqual([a, b]);
});
