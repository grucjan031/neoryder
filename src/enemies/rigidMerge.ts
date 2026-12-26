import {
  AttachedBindMode,
  Bone,
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  Mesh,
  SkinnedMesh,
  type Material,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SKIN_ATTRIBUTES = new Set(['skinIndex', 'skinWeight']);
/**
 * Brak atrybutu UV w WebGL daje stałą (0, 0): części bez UV można dopełnić zerami
 * i scalić z ciałem, które UV ma, bez zmiany obrazu.
 */
const PADDED = /^uv\d?$/;

/** Cechy, które muszą być wspólne, żeby kilka siatek dało się narysować jednym wywołaniem. */
function mergeKey(mesh: Mesh): string | null {
  const material = mesh.material as Material | Material[];
  if (Array.isArray(material)) return null;
  const geometry = mesh.geometry;
  if (
    Object.keys(geometry.morphAttributes).length ||
    geometry.groups.length > 1
  )
    return null;
  // Przekształcenie wierzchołków wymaga pozycji i normalnych bez kwantyzacji.
  for (const name of ['position', 'normal', 'tangent']) {
    const a = geometry.getAttribute(name);
    if (a && !(a.array instanceof Float32Array)) return null;
  }
  const attributes = Object.entries(geometry.attributes)
    .filter(([name]) => !SKIN_ATTRIBUTES.has(name) && !PADDED.test(name))
    .map(
      ([name, a]) =>
        `${name}:${a.itemSize}:${a.normalized ? 1 : 0}:${a.array.constructor.name}:${'isInterleavedBufferAttribute' in a ? 'i' : 'b'}`,
    )
    .sort()
    .join(',');
  return [
    material.uuid,
    attributes,
    geometry.index ? 'idx' : 'raw',
    mesh.castShadow,
    mesh.receiveShadow,
    mesh.renderOrder,
    mesh.layers.mask,
    mesh.frustumCulled,
    mesh.visible,
    // GLTFLoader wpisuje do userData nazwę węzła; nie odróżnia ona części.
    JSON.stringify({ ...mesh.userData, name: undefined }),
  ].join('|');
}

/** Dopełnia brakujące UV zerami; false, gdy UV w grupie mają różne formaty. */
function padUvs(geometries: BufferGeometry[]): boolean {
  const formats = new Map<string, BufferAttribute>();
  for (const g of geometries)
    for (const [name, a] of Object.entries(g.attributes)) {
      if (!PADDED.test(name)) continue;
      if (!(a instanceof BufferAttribute)) return false;
      const seen = formats.get(name);
      if (
        seen &&
        (seen.itemSize !== a.itemSize ||
          seen.normalized !== a.normalized ||
          seen.array.constructor !== a.array.constructor)
      )
        return false;
      formats.set(name, a);
    }
  for (const g of geometries)
    for (const [name, a] of formats) {
      if (g.getAttribute(name)) continue;
      const count = g.getAttribute('position').count;
      const Array = a.array.constructor as Float32ArrayConstructor;
      g.setAttribute(
        name,
        new BufferAttribute(
          new Array(count * a.itemSize),
          a.itemSize,
          a.normalized,
        ),
      );
    }
  return true;
}

/** Czy druga skóra wisi na tym samym szkielecie i w tym samym miejscu, więc jej wierzchołki pasują wprost. */
function sharesRig(skin: SkinnedMesh, other: SkinnedMesh): boolean {
  const a = skin.skeleton;
  const b = other.skeleton;
  if (
    other.bindMode !== AttachedBindMode ||
    other.parent !== skin.parent ||
    other.children.length ||
    !other.bindMatrix.equals(skin.bindMatrix) ||
    !other.position.equals(skin.position) ||
    !other.quaternion.equals(skin.quaternion) ||
    !other.scale.equals(skin.scale)
  )
    return false;
  if (
    a !== b &&
    (a.bones.length !== b.bones.length ||
      a.bones.some(
        (bone, i) =>
          bone !== b.bones[i] || !a.boneInverses[i]!.equals(b.boneInverses[i]!),
      ))
  )
    return false;
  for (const name of SKIN_ATTRIBUTES) {
    const x = skin.geometry.getAttribute(name);
    const y = other.geometry.getAttribute(name);
    if (
      !x ||
      !y ||
      x.normalized !== y.normalized ||
      x.array.constructor !== y.array.constructor
    )
      return false;
  }
  return true;
}

/** Kopia geometrii części w przestrzeni skóry z wagą 1 na kości-rodzicu. */
function skinnedPart(
  part: Mesh,
  boneIndex: number,
  skin: SkinnedMesh,
  indexType: ArrayConstructor16,
  weightType:
    Float32ArrayConstructor | Uint8ArrayConstructor | Uint16ArrayConstructor,
  weightNormalized: boolean,
): BufferGeometry {
  // Skóra w trybie attached: świat = kość.matrixWorld · boneInverse · bindMatrix · v.
  // Część sztywna: świat = kość.matrixWorld · part.matrix · v.
  // Stąd v = bindMatrix⁻¹ · boneInverse⁻¹ · part.matrix · v_części, niezależnie od pozy.
  const boneInverse = skin.skeleton.boneInverses[boneIndex]!;
  const matrix = new Matrix4()
    .copy(skin.bindMatrix)
    .invert()
    .multiply(boneInverse.clone().invert())
    .multiply(part.matrix);
  const geometry = part.geometry.clone();
  geometry.applyMatrix4(matrix);
  const count = geometry.getAttribute('position').count;
  const index = new indexType(count * 4);
  const weight = new weightType(count * 4);
  const one =
    weightNormalized && !(weight instanceof Float32Array)
      ? weight instanceof Uint8Array
        ? 255
        : 65535
      : 1;
  for (let i = 0; i < count; i++) {
    index[i * 4] = boneIndex;
    weight[i * 4] = one;
  }
  geometry.setAttribute('skinIndex', new BufferAttribute(index, 4));
  geometry.setAttribute(
    'skinWeight',
    new BufferAttribute(weight, 4, weightNormalized),
  );
  return geometry;
}

type ArrayConstructor16 = Uint8ArrayConstructor | Uint16ArrayConstructor;

export interface RigidMergeResult {
  /** Siatki (sztywne i dodatkowe skóry) wchłonięte przez skórę. */
  merged: number;
  /** Siatki w modelu po scaleniu (z ciałem i niewidocznymi węzłami pomiarowymi). */
  meshes: number;
}

/**
 * Scala sztywne części modelu przypięte bezpośrednio do kości skóry (`SkinnedMesh`) oraz
 * pozostałe skóry tego samego szkieletu (poły, peleryny) w skóry o tym samym materiale: każda część dostaje wagę 1 na swojej kości, więc rusza się
 * dokładnie jak przedtem, a model zamiast kilkudziesięciu wywołań rysowania ma kilka.
 * Pomija części z listy `keep` (kod odwołuje się do nich po nazwie), części z dziećmi,
 * siatki wielomateriałowe i części, których rodzic nie jest kością skóry.
 */
export function mergeRigidParts(
  root: Object3D,
  keep: ReadonlySet<string>,
  /**
   * Części scalane do rysowania, ale zostawione w drzewie jako niewidoczne węzły: kod
   * liczy z nich położenia i obwiednie (np. odstęp tarczy), a nie generują wywołań.
   */
  proxies: ReadonlySet<string> = new Set(),
): RigidMergeResult {
  const skins: SkinnedMesh[] = [];
  let meshes = 0;
  root.traverse((node) => {
    if (node instanceof SkinnedMesh) skins.push(node);
    if (node instanceof Mesh) meshes++;
  });
  const skin = skins.find((s) => s.name === 'armored_body') ?? skins[0];
  if (!skin || skin.bindMode !== AttachedBindMode) return { merged: 0, meshes };
  const bodyKey = mergeKey(skin);
  const bones = new Map(skin.skeleton.bones.map((bone, i) => [bone, i]));
  /** `index` = kość-rodzic części sztywnej; brak = skóra z własnymi wagami. */
  const groups = new Map<string, { index?: number; mesh: Mesh }[]>();
  const push = (key: string, part: { index?: number; mesh: Mesh }) => {
    const group = groups.get(key);
    if (group) group.push(part);
    else groups.set(key, [part]);
  };
  for (const other of skins) {
    if (other === skin || keep.has(other.name) || !sharesRig(skin, other))
      continue;
    const key = mergeKey(other);
    if (key) push(key, { mesh: other });
  }
  root.traverse((node) => {
    if (!(node instanceof Mesh) || node instanceof SkinnedMesh) return;
    if (keep.has(node.name) || node.children.length) return;
    const parent = node.parent;
    const index = parent instanceof Bone ? bones.get(parent) : undefined;
    if (index === undefined || !(parent instanceof Bone)) return;
    const key = mergeKey(node);
    if (key) push(key, { index, mesh: node });
  });

  const skinIndex = skin.geometry.getAttribute('skinIndex');
  const skinWeight = skin.geometry.getAttribute('skinWeight');
  const indexType = (
    skinIndex && skinIndex.array instanceof Uint8Array
      ? Uint8Array
      : Uint16Array
  ) as ArrayConstructor16;
  const weightType =
    skinWeight?.array instanceof Uint8Array
      ? Uint8Array
      : skinWeight?.array instanceof Uint16Array
        ? Uint16Array
        : Float32Array;
  const weightNormalized = skinWeight?.normalized ?? false;
  if (skin.skeleton.bones.length > (indexType === Uint8Array ? 255 : 65535))
    return { merged: 0, meshes };

  skin.updateMatrix();
  let merged = 0;
  for (const [key, parts] of groups) {
    const withBody = key === bodyKey;
    if (parts.length + (withBody ? 1 : 0) < 2) continue;
    const geometries = parts.map(({ mesh, index }) =>
      index === undefined
        ? mesh.geometry.clone()
        : skinnedPart(
            mesh,
            index,
            skin,
            indexType,
            weightType,
            weightNormalized,
          ),
    );
    // Ciało dostaje nową geometrię; oryginał (np. we wzorcu GLB) zostaje nietknięty.
    if (withBody) geometries.unshift(skin.geometry.clone());
    const geometry = padUvs(geometries)
      ? mergeGeometries(geometries, false)
      : null;
    for (const g of geometries) g.dispose();
    if (!geometry) continue;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const first = parts[0]!.mesh;
    if (withBody) {
      skin.geometry = geometry;
    } else {
      const mesh = new SkinnedMesh(geometry, first.material);
      mesh.name = `rigid:${(first.material as Material).name || 'merged'}`;
      mesh.position.copy(skin.position);
      mesh.quaternion.copy(skin.quaternion);
      mesh.scale.copy(skin.scale);
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder;
      mesh.layers.mask = first.layers.mask;
      mesh.frustumCulled = first.frustumCulled;
      mesh.userData = structuredClone(first.userData);
      skin.parent?.add(mesh);
      mesh.updateMatrixWorld(true);
      mesh.bind(skin.skeleton, skin.bindMatrix);
    }
    for (const { mesh } of parts) {
      if (!proxies.has(mesh.name)) {
        mesh.removeFromParent();
        continue;
      }
      mesh.visible = false;
      mesh.userData.rigidProxy = true;
    }
    merged += parts.length;
    const removed = parts.filter(({ mesh }) => !proxies.has(mesh.name)).length;
    meshes -= removed - (withBody ? 0 : 1);
  }
  return { merged, meshes };
}

/**
 * Scala liście-siatki o tym samym materiale pod jednym rodzicem, który nie jest kością
 * (tarcza, karabin, kadłub drona, głowica wieżyczki): część zachowuje położenie względem
 * rodzica, więc ruch rodzica przenosi się bez zmian. Zwraca liczbę usuniętych siatek.
 */
export function mergeStaticSiblings(
  root: Object3D,
  keep: (name: string) => boolean,
): number {
  const parents = new Set<Object3D>();
  root.traverse((node) => {
    if (node.parent && !(node.parent instanceof Bone)) parents.add(node.parent);
  });
  let removed = 0;
  for (const parent of parents) {
    const groups = new Map<string, Mesh[]>();
    for (const node of parent.children) {
      if (!(node instanceof Mesh) || node instanceof SkinnedMesh) continue;
      if (node.children.length || keep(node.name) || node.userData.rigidProxy)
        continue;
      const key = mergeKey(node);
      if (!key) continue;
      let group = groups.get(key);
      if (!group) groups.set(key, (group = []));
      group.push(node);
    }
    for (const parts of groups.values()) {
      if (parts.length < 2) continue;
      const geometries = parts.map((part) => {
        part.updateMatrix();
        return part.geometry.clone().applyMatrix4(part.matrix);
      });
      const geometry = padUvs(geometries)
        ? mergeGeometries(geometries, false)
        : null;
      for (const g of geometries) g.dispose();
      if (!geometry) continue;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const first = parts[0]!;
      const mesh = new Mesh(geometry, first.material);
      mesh.name = `static:${(first.material as Material).name || 'merged'}`;
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder;
      mesh.layers.mask = first.layers.mask;
      mesh.frustumCulled = first.frustumCulled;
      mesh.userData = structuredClone({ ...first.userData, name: undefined });
      parent.add(mesh);
      for (const part of parts) part.removeFromParent();
      removed += parts.length - 1;
    }
  }
  return removed;
}
