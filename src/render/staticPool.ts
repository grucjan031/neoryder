import {
  BufferAttribute,
  BufferGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  Object3D,
  Vector3,
} from 'three';
import type { Material } from 'three';
import { isEmissive } from './bloom';

/** Wspólne bufory, z których rysuje siatka; `DrawRuns` łączy sąsiadów z tej samej puli. */
const pools = new WeakMap<BufferGeometry, object>();
export const staticPoolOf = (geometry: BufferGeometry): object | undefined =>
  pools.get(geometry);

/** `uv` dostają wszystkie: brakujący atrybut WebGL czyta jako zera, więc zera nic nie zmieniają. */
const PLAIN = ['position', 'normal', 'uv'] as const;
const IDENTITY = new Matrix4();

function signature(mesh: Mesh): string | null {
  const { geometry } = mesh;
  const { attributes } = geometry;
  if (!attributes.position?.count || !attributes.normal) return null;
  if (
    geometry.drawRange.start !== 0 ||
    geometry.drawRange.count !== Infinity ||
    Object.keys(geometry.morphAttributes).length ||
    attributes.tangent
  )
    return null;
  const extra: string[] = [];
  for (const [name, attribute] of Object.entries(attributes)) {
    if (
      !(attribute instanceof BufferAttribute) ||
      !(attribute.array instanceof Float32Array)
    )
      return null;
    if (!(PLAIN as readonly string[]).includes(name))
      extra.push(name + attribute.itemSize);
  }
  return extra.sort().join();
}

function inherited(mesh: Mesh, root: Object3D) {
  let noOutline = false;
  let bloom: unknown;
  let ordered = false;
  for (let node: Object3D | null = mesh; node; node = node.parent) {
    noOutline ||= node.userData.noOutline === true;
    bloom ??= node.userData.bloom;
    ordered ||= node !== mesh && node.renderOrder !== 0;
    if (node === root) break;
  }
  return { noOutline, bloom, ordered };
}

/**
 * Ostatni krok statyki: siatki, których nie dało się scalić (szyby sortowane według głębi, różne
 * materiały, części poza wspólnym kadrem), zostają osobnymi obiektami z własnym odrzucaniem
 * i kolejnością, ale czytają wspólne bufory w układzie świata. Dzięki temu `DrawRuns` rysuje
 * sąsiadów o tym samym materiale jednym wywołaniem.
 *
 * Tylko dla korzeni w początku układu, w których nic się nie rusza.
 */
export function poolStaticMeshes(
  roots: readonly Object3D[],
  ownedGeometries: Set<BufferGeometry>,
): void {
  const groups = new Map<string, { mesh: Mesh; root: Object3D }[]>();
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    if (!root.matrixWorld.equals(IDENTITY)) continue;
    root.traverseVisible((object) => {
      if (
        !(object instanceof Mesh) ||
        object.type !== 'Mesh' ||
        // Instancje też mają typ `Mesh`, ale rysują się innym wywołaniem: zakres `DrawRuns` zostałby
        // dla następnej siatki, a dołączone instancje by zniknęły.
        'isInstancedMesh' in object ||
        object === root ||
        object.children.length ||
        object.morphTargetInfluences ||
        object.onBeforeRender !== Object3D.prototype.onBeforeRender ||
        object.onAfterRender !== Object3D.prototype.onAfterRender ||
        object.customDepthMaterial ||
        object.customDistanceMaterial ||
        // Neon leży często tuż przy obudowie; maska poświaty porównuje głębię co do ostatnich bitów,
        // więc zostaje przy własnej macierzy.
        isEmissive(object.material) ||
        // Odbite siatki mają odwrócone strony trójkątów.
        object.matrixWorld.determinant() <= 0
      )
        return;
      const key = signature(object);
      if (key === null || inherited(object, root).ordered) return;
      const group = groups.get(key);
      if (group) group.push({ mesh: object, root });
      else groups.set(key, [{ mesh: object, root }]);
    });
  }
  const released = new Set<BufferGeometry>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const pool = {};
    const { attributes, index, ranges } = merge(group.map(({ mesh }) => mesh));
    group.forEach(({ mesh, root }, i) => {
      const source = mesh.geometry;
      const { start, count } = ranges[i]!;
      const geometry = new BufferGeometry();
      for (const [name, attribute] of attributes)
        geometry.setAttribute(name, attribute);
      geometry.setIndex(index);
      geometry.setDrawRange(start, count);
      for (const part of source.groups)
        geometry.addGroup(start + part.start, part.count, part.materialIndex);
      if (!source.boundingBox) source.computeBoundingBox();
      if (!source.boundingSphere) source.computeBoundingSphere();
      geometry.boundingBox = source
        .boundingBox!.clone()
        .applyMatrix4(mesh.matrixWorld);
      geometry.boundingSphere = source
        .boundingSphere!.clone()
        .applyMatrix4(mesh.matrixWorld);
      pools.set(geometry, pool);
      ownedGeometries.add(geometry);
      if (ownedGeometries.has(source)) released.add(source);

      const { noOutline, bloom } = inherited(mesh, root);
      mesh.userData = { ...mesh.userData, noOutline };
      if (bloom !== undefined) mesh.userData.bloom = bloom;
      mesh.geometry = geometry;
      if (mesh.parent !== root) root.add(mesh);
      mesh.position.set(0, 0, 0);
      mesh.quaternion.identity();
      mesh.scale.set(1, 1, 1);
      mesh.matrix.identity();
      mesh.matrixWorld.identity();
      mesh.onBeforeRender = armRun;
    });
  }
  for (const geometry of released) {
    ownedGeometries.delete(geometry);
    geometry.dispose();
  }
}

function merge(meshes: readonly Mesh[]) {
  const layout = new Map<string, number>(
    PLAIN.map((name) => [name, name === 'uv' ? 2 : 3]),
  );
  let vertices = 0;
  let indices = 0;
  for (const { geometry } of meshes) {
    const { count } = geometry.attributes.position!;
    vertices += count;
    indices += geometry.index?.count ?? count;
    for (const [name, { itemSize }] of Object.entries(geometry.attributes))
      layout.set(name, itemSize);
  }
  const index = new Uint32Array(indices);
  const attributes = [...layout].map(
    ([name, size]) =>
      [
        name,
        new BufferAttribute(new Float32Array(vertices * size), size),
      ] as const,
  );
  const ranges: { start: number; count: number }[] = [];
  const point = new Vector3();
  const normals = new Matrix3();
  let base = 0;
  let start = 0;
  for (const { geometry, matrixWorld } of meshes) {
    const { count } = geometry.attributes.position!;
    const moved = !matrixWorld.equals(IDENTITY);
    normals.getNormalMatrix(matrixWorld);
    for (const [name, { array, itemSize }] of attributes) {
      const source = geometry.attributes[name];
      if (!source) continue;
      const target = array as Float32Array;
      target.set(source.array as Float32Array, base * itemSize);
      if (!moved || (name !== 'position' && name !== 'normal')) continue;
      for (let i = base * 3; i < (base + count) * 3; i += 3) {
        point.fromArray(target, i);
        if (name === 'position') point.applyMatrix4(matrixWorld);
        else point.applyMatrix3(normals).normalize();
        point.toArray(target, i);
      }
    }
    const own = geometry.index;
    const length = own?.count ?? count;
    for (let i = 0; i < length; i++)
      index[start + i] = base + (own ? own.getX(i) : i);
    ranges.push({ start, count: length });
    base += count;
    start += length;
  }
  return { attributes, index: new BufferAttribute(index, 1), ranges };
}

/** Zakres z listy rysowania; `multi` = kilka kawałków indeksu w jednym wywołaniu. */
export interface RunGroup {
  start: number;
  count: number;
  materialIndex: number;
  multi: { from: number; parts: number; skipped: number };
}

let armed: RunGroup['multi'] | null = null;
function armRun(
  _renderer: unknown,
  _scene: unknown,
  _camera: unknown,
  _geometry: unknown,
  _material: Material,
  group: unknown,
): void {
  armed = (group as RunGroup | null)?.multi ?? null;
}
/** Zakresy dla najbliższego rysowania; odczyt je zużywa. */
export function takeRun(): RunGroup['multi'] | null {
  const run = armed;
  armed = null;
  return run;
}
