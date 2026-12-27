import {
  Box3,
  Matrix4,
  Mesh,
  Object3D,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { emissionOf } from './bloom';
import { flatMaterial, ignoresUv, paintFlat } from './flatMaterials';

export interface StaticBatchOptions {
  /** Rozłączne naklejki na wspólnej płaszczyźnie nie wymagają sortowania względem siebie. */
  batchTransparent?: (mesh: Mesh) => boolean;
  /**
   * Bok komórki siatki XZ (m, w układzie korzenia). Siatki scala się tylko w obrębie
   * komórki zawierającej środek ich prostopadłościanu, żeby frustum culling dalej
   * odrzucał to, co poza kadrem. Bez wartości: jedna siatka na materiał.
   */
  cellSize?: number;
  /**
   * Zamiast stałej siatki: grupa o tym samym materiale dzieli się przestrzennie (mediana po
   * dłuższej osi XZ) tylko tak długo, aż jej suma trójkątów mieści się w budżecie, a rozrzut
   * środków przekracza `cellSize`. Mało trójkątów = jedno wywołanie rysowania na całą arenę.
   */
  triangleBudget?: number;
  /**
   * Łączy też siatki różnych jednolitych materiałów (kolor w wierzchołkach) i pomija `uv`, których
   * materiał nie czyta. Tylko dla statyki, której materiałów nikt potem nie podmienia po nazwie.
   */
  shareMaterials?: boolean;
}

export interface PartitionItem {
  x: number;
  z: number;
  triangles: number;
}

/**
 * Dzieli elementy na grupy, z których każda ma co najwyżej `budget` trójkątów albo rozrzut
 * środków nie większy niż `minExtentM` (po obu osiach XZ). Wynik jest deterministyczny.
 */
export function partitionByTriangles<T extends PartitionItem>(
  items: readonly T[],
  budget: number,
  minExtentM: number,
): T[][] {
  const leaves: T[][] = [];
  const stack: T[][] = [[...items]];
  while (stack.length) {
    const group = stack.pop()!;
    if (!group.length) continue;
    let total = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const item of group) {
      total += item.triangles;
      minX = Math.min(minX, item.x);
      maxX = Math.max(maxX, item.x);
      minZ = Math.min(minZ, item.z);
      maxZ = Math.max(maxZ, item.z);
    }
    if (
      group.length < 2 ||
      total <= budget ||
      (maxX - minX <= minExtentM && maxZ - minZ <= minExtentM)
    ) {
      leaves.push(group);
      continue;
    }
    const alongX = maxX - minX >= maxZ - minZ;
    group.sort((a, b) =>
      alongX ? a.x - b.x || a.z - b.z : a.z - b.z || a.x - b.x,
    );
    let sum = 0;
    let cut = group.length - 1;
    for (let i = 0; i < group.length; i++) {
      sum += group[i]!.triangles;
      if (sum >= total / 2) {
        cut = Math.min(Math.max(i + 1, 1), group.length - 1);
        break;
      }
    }
    stack.push(group.slice(cut), group.slice(0, cut));
  }
  return leaves;
}

/** Klon GLB przed instancingiem: jedna geometria na zgodny materiał zamiast na detal. */
export function batchInstancedTemplate(
  root: Object3D,
  ownedGeometries: Set<BufferGeometry>,
): void {
  batchStaticGeometry(root, ownedGeometries);
}

/** Szyby jednego modelu w jedną siatkę: przezroczyste nie wchodzą do wspólnej partii, więc sortują się modelami. */
export function mergeModelPanes(
  decor: Object3D,
  ownedGeometries: Set<BufferGeometry>,
): void {
  for (const model of [...decor.children]) {
    let panes = 0;
    model.traverse((object) => {
      if (isPane(object)) panes++;
    });
    if (panes > 1)
      batchStaticGeometry(model, ownedGeometries, { batchTransparent: isPane });
  }
}

const UV_ATTRIBUTE = /^uv\d*$/;
/** Tyle czyta jednolity materiał; `color` i `surface` dopisuje `paintFlat`. */
const PAINTED_ATTRIBUTES: ReadonlySet<string> = new Set(['color', 'surface']);
const FLAT_ATTRIBUTES: ReadonlySet<string> = new Set([
  'position',
  'normal',
  ...PAINTED_ATTRIBUTES,
]);

const DECAL_TOUCH_EPSILON_M = 0.001;

/** Krok `renderOrder` między warstwami naklejek; tysiąc warstw mieści się przed następnym porządkiem. */
const DECAL_LAYER_STEP = 0.001;

/**
 * Właścicielem płaszczyzn decali jest scena. Po scaleniu zwalniamy źródła. Naklejki z `layered` leżą na
 * podłożu i mają kolejność z listy: późniejsza na wierzchu. Dostają warstwy `renderOrder`, w obrębie
 * warstwy nic się nie nakłada, więc scalają się wszystkie.
 */
export function batchStaticDecals(
  root: Object3D,
  decals: Mesh[],
  layered: ReadonlySet<Mesh> = new Set(),
): void {
  if (decals.length < 2) return;
  // Kafle stykające się krawędzią (np. pasy dotykowe) nie nakładają się: 1 mm luzu.
  const bounds = decals.map((mesh) => {
    const box = new Box3().setFromObject(mesh);
    // Tylko osie z wymiarem: płaszczyzna o zerowej grubości nie może stać się pustym pudłem.
    for (const axis of ['x', 'y', 'z'] as const)
      if (box.max[axis] - box.min[axis] > 2 * DECAL_TOUCH_EPSILON_M) {
        box.min[axis] += DECAL_TOUCH_EPSILON_M;
        box.max[axis] -= DECAL_TOUCH_EPSILON_M;
      }
    return box;
  });
  const layers: number[] = [];
  decals.forEach((mesh, i) => {
    let layer = 0;
    if (layered.has(mesh))
      for (let j = 0; j < i; j++)
        if (layered.has(decals[j]!) && bounds[j]!.intersectsBox(bounds[i]!))
          layer = Math.max(layer, layers[j]! + 1);
    layers.push(layer);
    mesh.renderOrder += layer * DECAL_LAYER_STEP;
  });
  // Pozostałe nakładające się warstwy alfa nadal sortuje renderer dla bieżącej kamery.
  const disjoint = new Set(
    decals.filter(
      (mesh, i) =>
        layered.has(mesh) ||
        !bounds.some((box, j) => i !== j && box.intersectsBox(bounds[i]!)),
    ),
  );
  batchStaticGeometry(root, new Set(), {
    batchTransparent: (mesh) => disjoint.has(mesh),
  });
  for (const mesh of decals) if (!mesh.parent) mesh.geometry.dispose();
}

/**
 * Po scaleniu: usuwa puste węzły po modelach i liczy macierze ostatni raz. Stojące drzewo nie jest już
 * przechodzone co klatkę. Tylko dla korzeni, w których nic się nie rusza ani nie dochodzi.
 */
export function freezeStatic(root: Object3D): void {
  const prune = (node: Object3D): void => {
    for (const child of [...node.children]) {
      prune(child);
      if (
        !child.children.length &&
        (child.type === 'Object3D' || child.type === 'Group')
      )
        child.removeFromParent();
    }
  };
  prune(root);
  root.updateWorldMatrix(true, true);
  root.updateMatrixWorld = () => {};
}

/** Wyłącznie korzenie statyczne. Oryginały należą do cache/modelu, wynik do sceny. */
export function batchStaticGeometry(
  root: Object3D,
  ownedGeometries: Set<BufferGeometry>,
  options: StaticBatchOptions = {},
): void {
  root.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const cellSize = options.cellSize;
  const triangleBudget = options.triangleBudget;
  const placement = new Map<Mesh, PartitionItem>();
  const bounds = new Box3();
  const center = new Vector3();
  const groups = new Map<
    string,
    { meshes: Mesh[]; noOutline: boolean; bloom: unknown }
  >();
  root.traverseVisible((object) => {
    if (
      !(object instanceof Mesh) ||
      ('isInstancedMesh' in object && object.isInstancedMesh) ||
      ('isSkinnedMesh' in object && object.isSkinnedMesh) ||
      ('isBatchedMesh' in object && object.isBatchedMesh) ||
      Array.isArray(object.material) ||
      (object.material.transparent && !options.batchTransparent?.(object)) ||
      object.morphTargetInfluences ||
      object.children.length ||
      object.onBeforeRender !== Object3D.prototype.onBeforeRender ||
      object.onAfterRender !== Object3D.prototype.onAfterRender ||
      object.customDepthMaterial ||
      object.customDistanceMaterial
    )
      return;
    const geometry: BufferGeometry = object.geometry;
    if (
      geometry.drawRange.start !== 0 ||
      geometry.drawRange.count !== Infinity ||
      Object.keys(geometry.morphAttributes).length
    )
      return;
    const matrix = new Matrix4().multiplyMatrices(inverse, object.matrixWorld);
    // Odbite transformacje wymagają odwrócenia windingu; pozostają osobno.
    if (matrix.determinant() <= 0) return;
    let cell: [number, number] | null = null;
    if (cellSize) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      bounds.copy(geometry.boundingBox!).applyMatrix4(matrix).getCenter(center);
      if (triangleBudget)
        placement.set(object, {
          x: center.x,
          z: center.z,
          triangles:
            (geometry.index?.count ?? geometry.attributes.position!.count) / 3,
        });
      else
        cell = [
          Math.floor(center.x / cellSize),
          Math.floor(center.z / cellSize),
        ];
    }
    let noOutline = false;
    let bloom: unknown = object.userData.bloom;
    for (
      let ancestor: Object3D | null = object;
      ancestor;
      ancestor = ancestor.parent
    ) {
      noOutline ||= ancestor.userData.noOutline === true;
      bloom ??= ancestor.userData.bloom;
      if (ancestor === root) break;
    }
    const flat = options.shareMaterials ? flatMaterial(object.material) : null;
    const attributes = Object.entries(geometry.attributes)
      .filter(
        ([name]) =>
          !(flat
            ? !FLAT_ATTRIBUTES.has(name)
            : options.shareMaterials &&
              UV_ATTRIBUTE.test(name) &&
              ignoresUv(object.material)),
      )
      .sort(([a], [b]) => a.localeCompare(b));
    if (
      attributes.some(
        ([, attribute]) => 'isInterleavedBufferAttribute' in attribute,
      )
    )
      return;
    // GLTFLoader kopiuje nazwę węzła do extras; nie jest stanem renderowania.
    const metadata = { ...object.userData };
    delete metadata.name;
    // Obie flagi są w kluczu już po uwzględnieniu przodków; siatka po scaleniu ma je wpisane jawnie.
    delete metadata.noOutline;
    delete metadata.bloom;
    const key = JSON.stringify([
      (flat ?? object.material).uuid,
      object.layers.mask,
      object.renderOrder,
      object.castShadow,
      object.receiveShadow,
      object.frustumCulled,
      cell,
      noOutline,
      bloom,
      metadata,
      !!geometry.index,
      (flat
        ? attributes.filter(([name]) => !PAINTED_ATTRIBUTES.has(name))
        : attributes
      ).map(([name, attr]) => [
        name,
        attr.itemSize,
        attr.normalized,
        attr.array.constructor.name,
      ]),
    ]);
    let group = groups.get(key);
    if (!group) {
      group = { meshes: [], noOutline, bloom };
      groups.set(key, group);
    }
    group.meshes.push(object);
  });
  const batches: { meshes: Mesh[]; noOutline: boolean; bloom: unknown }[] = [];
  for (const group of groups.values()) {
    if (!triangleBudget || !cellSize) {
      batches.push(group);
      continue;
    }
    const items = group.meshes.map((mesh) => ({
      mesh,
      ...placement.get(mesh)!,
    }));
    for (const leaf of partitionByTriangles(items, triangleBudget, cellSize))
      batches.push({
        meshes: leaf.map((item) => item.mesh),
        noOutline: group.noOutline,
        bloom: group.bloom,
      });
  }
  for (const { meshes, noOutline, bloom } of batches) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => {
      const geometry = mesh.geometry.clone();
      geometry.applyMatrix4(
        new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld),
      );
      geometry.clearGroups();
      if (options.shareMaterials) {
        const source = mesh.material as Material;
        const flat = flatMaterial(source);
        for (const name of Object.keys(geometry.attributes))
          if (
            flat
              ? !FLAT_ATTRIBUTES.has(name)
              : UV_ATTRIBUTE.test(name) && ignoresUv(source)
          )
            geometry.deleteAttribute(name);
        if (flat) paintFlat(geometry, source);
      }
      return geometry;
    });
    const geometry = mergeGeometries(geometries, false);
    for (const temporary of geometries) temporary.dispose();
    if (!geometry) continue;
    const first = meshes[0]!;
    // Grupa z jednego materiału też dostaje wspólny: kolejne scalenie połączy ją z resztą.
    const own = first.material as Material;
    const material = (options.shareMaterials && flatMaterial(own)) || own;
    const merged = new Mesh(geometry, material);
    merged.name = `static:${material.name}`;
    merged.layers.mask = first.layers.mask;
    merged.renderOrder = first.renderOrder;
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.frustumCulled = first.frustumCulled;
    merged.userData = { ...first.userData, noOutline };
    delete merged.userData.name;
    if (bloom !== undefined) merged.userData.bloom = bloom;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    ownedGeometries.add(geometry);
    root.add(merged);
    for (const mesh of meshes) mesh.removeFromParent();
  }
}

/**
 * Ostatni krok statyki: różne nieświecące materiały w jednej geometrii z grupami. Obraz rysuje grupę na
 * materiał jak dotąd, ale przebiegi normalnych i poświaty dają wszystkim grupom ten sam materiał zastępczy
 * (`oneMaterial`), więc rysują całość jednym wywołaniem. Siatki o innej wilgotności zostają osobno: od niej
 * zależy materiał normalnych. Po tym kroku `batchStaticGeometry` pomija te siatki.
 */
export function stackStaticMaterials(
  root: Object3D,
  ownedGeometries: Set<BufferGeometry>,
): void {
  root.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const stacks = new Map<string, Mesh<BufferGeometry, Material>[]>();
  root.traverseVisible((object) => {
    if (
      !(object instanceof Mesh) ||
      object.type !== 'Mesh' ||
      object.children.length ||
      Array.isArray(object.material) ||
      object.onBeforeRender !== Object3D.prototype.onBeforeRender
    )
      return;
    const mesh = object as Mesh<BufferGeometry, Material>;
    const { geometry, material } = mesh;
    if (
      material.transparent ||
      !material.depthWrite ||
      emissionOf(material) ||
      material.userData.normalMaterial ||
      geometry.drawRange.start !== 0 ||
      geometry.drawRange.count !== Infinity ||
      Object.keys(geometry.morphAttributes).length ||
      new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld).determinant() <=
        0
    )
      return;
    const metadata = { ...mesh.userData };
    delete metadata.name;
    let noOutline = false;
    for (let node: Object3D | null = mesh; node; node = node.parent) {
      noOutline ||= node.userData.noOutline === true;
      if (node === root) break;
    }
    delete metadata.noOutline;
    const key = JSON.stringify([
      material.userData.wetness ?? 0,
      material.side,
      mesh.layers.mask,
      mesh.renderOrder,
      mesh.castShadow,
      mesh.receiveShadow,
      mesh.frustumCulled,
      noOutline,
      metadata,
      !!geometry.index,
      Object.entries(geometry.attributes)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, attr]) => [
          name,
          attr.itemSize,
          attr.normalized,
          attr.array.constructor.name,
        ]),
    ]);
    const stack = stacks.get(key);
    if (stack) stack.push(mesh);
    else stacks.set(key, [mesh]);
  });
  for (const meshes of stacks.values()) {
    if (meshes.length < 2) continue;
    // Jeden materiał = jedna grupa, także gdy budżet trójkątów podzielił go wcześniej na kilka siatek.
    meshes.sort((a, b) => a.material.id - b.material.id);
    const geometries = meshes.map((mesh) => {
      const geometry = mesh.geometry.clone();
      geometry.applyMatrix4(
        new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld),
      );
      geometry.clearGroups();
      return geometry;
    });
    const geometry = mergeGeometries(geometries, true);
    for (const temporary of geometries) temporary.dispose();
    if (!geometry) continue;
    const materials: Material[] = [];
    const ranges = geometry.groups.map((group, i) => ({
      ...group,
      material: meshes[i]!.material,
    }));
    geometry.clearGroups();
    let start = 0;
    let count = 0;
    ranges.forEach((range, i) => {
      count += range.count;
      if (ranges[i + 1]?.material === range.material) return;
      geometry.addGroup(start, count, materials.length);
      materials.push(range.material);
      start += count;
      count = 0;
    });
    const first = meshes[0]!;
    const stacked = new Mesh(
      geometry,
      materials.length > 1 ? materials : materials[0]!,
    );
    stacked.name = 'static:stack';
    stacked.layers.mask = first.layers.mask;
    stacked.renderOrder = first.renderOrder;
    stacked.castShadow = first.castShadow;
    stacked.receiveShadow = first.receiveShadow;
    stacked.frustumCulled = first.frustumCulled;
    stacked.userData = { ...first.userData };
    delete stacked.userData.name;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    ownedGeometries.add(geometry);
    root.add(stacked);
    for (const mesh of meshes) {
      mesh.removeFromParent();
      // Geometria pośrednia należy do scalania; źródła z cache modeli zostają.
      if (ownedGeometries.delete(mesh.geometry)) mesh.geometry.dispose();
    }
  }
}

/** Szyba: przezroczysta i bez zapisu głębi. */
export const isPane = (object: Object3D): boolean =>
  object instanceof Mesh &&
  !Array.isArray(object.material) &&
  object.material.transparent &&
  !object.material.depthWrite;
