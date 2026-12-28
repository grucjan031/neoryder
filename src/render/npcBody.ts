import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshToonMaterial,
  SkinnedMesh,
  Sphere,
  Vector3,
} from 'three';
import type { Camera, Object3D, Skeleton } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tuning } from '../core/tuning';
import { KEEP_HUE_GLSL } from './npcLight';
import { gradientMap } from './materials';

/** Kula wokół postaci (m): mieści uniesione ręce, siad, leżenie i pełzanie. Ragdoll wychodzi poza nią. */
const BODY_SPHERE = new Sphere(new Vector3(0, 0.9, 0), 2.2);

/** Bez rysowania (testy, scena bez renderera) nikt nie zgłosi klatki, więc każda postać jest animowana. */
let rendered = false;

/**
 * Usypia postać poza kadrem: ani animacji, ani liczenia macierzy kości. Kula postaci wchodzi w kadr
 * ponad metr przed ciałem, a rysowanie budzi ją na następną klatkę, więc ruch wraca, zanim ją widać.
 */
export class NpcSleep {
  private idle = 0;
  private readonly eye = new Vector3();
  /** Odległość od kamery gracza (m) w ostatniej narysowanej klatce. */
  distance = Infinity;

  /** `figure` to rodzic kości i złączonej siatki. */
  constructor(
    private readonly figure: Object3D,
    private readonly body: SkinnedMesh,
    ...variants: SkinnedMesh[]
  ) {
    const draw = (_r?: unknown, _s?: unknown, camera?: Camera): void => {
      rendered = true;
      this.idle = 0;
      if (camera && 'isPerspectiveCamera' in camera)
        this.distance = this.eye
          .setFromMatrixPosition(camera.matrixWorld)
          .distanceTo(figure.getWorldPosition(this.origin));
    };
    for (const mesh of [body, ...variants]) mesh.onBeforeRender = draw;
  }

  private readonly origin = new Vector3();

  /** Raz na klatkę, po ustawieniu położenia postaci. `false`: pomiń animację. */
  awake(): boolean {
    const awake = this.idle++ < 2 || !rendered;
    if (awake) {
      delete (this.figure as Partial<Object3D>).updateMatrixWorld;
      return true;
    }
    this.figure.updateMatrixWorld = () => undefined;
    // Kula do sprawdzania kadru idzie za postacią także we śnie.
    this.body.updateWorldMatrix(true, false);
    return false;
  }

  wake(): void {
    this.idle = 0;
    this.awake();
  }
}

/**
 * Oświetlenie jak u mieszkańców kryjówki: postać przejmuje jasność lamp, ale zachowuje kolor skóry
 * i ubrania, nie ginie w zupełnej czerni i ma delikatny, chłodny brzeg sylwetki.
 */
function npcLightShader(fragment: string): string {
  const { npcLightFloor, npcEdge } = tuning.hub;
  return fragment.replace(
    '#include <opaque_fragment>',
    `outgoingLight -= totalEmissiveRadiance;
      ${KEEP_HUE_GLSL}
      outgoingLight = max(outgoingLight, diffuseColor.rgb * ${npcLightFloor.toFixed(3)});
      float npcRim = pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 3.0);
      outgoingLight += (diffuseColor.rgb * 0.5 + vec3(0.10, 0.13, 0.20)) * npcRim * ${npcEdge.toFixed(3)};
      outgoingLight += totalEmissiveRadiance;
      #include <opaque_fragment>`,
  );
}

let paint: MeshToonMaterial | undefined;
/** Ruchome części twarzy i detale malowane kolorem wierzchołków, w tym samym świetle co ciało. */
export function npcPaint(): MeshToonMaterial {
  if (paint) return paint;
  paint = new MeshToonMaterial({
    name: 'npc_paint',
    gradientMap,
    side: DoubleSide,
    vertexColors: true,
  });
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = npcLightShader(shader.fragmentShader);
  };
  paint.customProgramCacheKey = () => 'npc-paint';
  return paint;
}

/** Kolor i świecenie części siedzą w wierzchołkach, więc wszystkie postacie mają jeden materiał. */
let shared: MeshToonMaterial | undefined;
function bodyMaterial(): MeshToonMaterial {
  if (shared) return shared;
  shared = new MeshToonMaterial({
    name: 'npc_body',
    gradientMap,
    side: DoubleSide,
    vertexColors: true,
  });
  shared.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec3 glow; varying vec3 vGlow;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vGlow = glow;',
    )}`;
    shader.fragmentShader = `varying vec3 vGlow;\n${npcLightShader(
      shader.fragmentShader.replace(
        'vec3 totalEmissiveRadiance = emissive;',
        'vec3 totalEmissiveRadiance = vGlow;',
      ),
    )}`;
  };
  shared.customProgramCacheKey = () => 'npc-body';
  return shared;
}

/** Tylko jednolity materiał toon da się zapisać kolorem wierzchołka bez zmiany obrazu. */
const plain = (material: unknown): material is MeshToonMaterial =>
  material instanceof MeshToonMaterial &&
  !material.map &&
  !material.emissiveMap &&
  !material.alphaMap &&
  !material.normalMap &&
  !material.transparent &&
  material.gradientMap === gradientMap;

const sameSkin = (a: Skeleton, b: Skeleton): boolean =>
  a === b ||
  (a.bones.length === b.bones.length &&
    a.bones.every(
      (bone, i) =>
        bone === b.bones[i] && a.boneInverses[i]!.equals(b.boneInverses[i]!),
    ));

/**
 * Części postaci (skóry na wspólnych kościach i sztywne dodatki przypięte do kości) jako jedna siatka:
 * jedno wywołanie i jeden szkielet zamiast kilku na postać. Zwraca `null`, gdy części nie dają się
 * złączyć bez zmiany obrazu; model zostaje wtedy nietknięty. Geometria i szkielet należą do wołającego.
 */
export function mergeBody(root: Object3D): SkinnedMesh | null {
  return mergeBodies(root)?.near ?? null;
}

/** Części, które należą tylko do wersji z bliska albo z daleka, oraz te, które zostają osobno. */
export interface BodyVariants {
  near: readonly Object3D[];
  far: Object3D;
  loose: readonly Object3D[];
}

/** Jak `mergeBody`, ale z drugą siatką na dystans (na tym samym szkielecie), gdy są `variants`. */
export function mergeBodies(
  root: Object3D,
  variants?: BodyVariants,
): { near: SkinnedMesh; far?: SkinnedMesh } | null {
  root.updateMatrixWorld(true);
  const inside = (node: Object3D, roots: readonly Object3D[]): boolean => {
    for (let at: Object3D | null = node; at && at !== root; at = at.parent)
      if (roots.includes(at)) return true;
    return false;
  };
  const skins: SkinnedMesh[] = [];
  const rigid: { mesh: Mesh; bone: number; matrix: Matrix4 }[] = [];
  const only = new Map<Mesh, 'near' | 'far'>();
  root.traverse((node) => {
    if (node instanceof SkinnedMesh) skins.push(node);
  });
  const first = skins[0];
  if (!first) return null;
  const { skeleton, bindMatrix } = first;
  const bones = new Map<Object3D, number>(
    skeleton.bones.map((bone, i) => [bone, i]),
  );
  const parts = skins.filter(
    (skin) =>
      plain(skin.material) &&
      !skin.children.length &&
      sameSkin(skeleton, skin.skeleton) &&
      skin.bindMatrix.equals(bindMatrix),
  );
  if (parts.length !== skins.length) return null;
  root.traverse((node) => {
    if (!(node instanceof Mesh) || node instanceof SkinnedMesh) return;
    if (!plain(node.material) || node.children.length || !node.visible) return;
    if (variants && inside(node, variants.loose)) return;
    const matrix = new Matrix4();
    let parent: Object3D | null = node;
    for (; parent && !(parent instanceof Bone); parent = parent.parent) {
      if (parent === root) return;
      matrix.premultiply(parent.matrix);
    }
    const bone = parent ? bones.get(parent) : undefined;
    if (bone === undefined) return;
    // Skóra: świat = kość · odwrotność · wiązanie · v; część sztywna: świat = kość · macierz · v.
    matrix.premultiply(
      new Matrix4()
        .multiplyMatrices(skeleton.boneInverses[bone]!, bindMatrix)
        .invert(),
    );
    rigid.push({ mesh: node, bone, matrix });
    if (variants && inside(node, [variants.far])) only.set(node, 'far');
    else if (variants && inside(node, variants.near)) only.set(node, 'near');
  });

  const compose = (range: 'near' | 'far'): SkinnedMesh | null => {
    const worn = rigid.filter(
      ({ mesh }) => (only.get(mesh) ?? range) === range,
    );
    const sources = [
      ...parts.map((mesh) => partGeometry(mesh)),
      ...worn.map(({ mesh, bone, matrix }) => partGeometry(mesh, bone, matrix)),
    ];
    const geometry = mergeGeometries(sources, false);
    for (const source of sources) source.dispose();
    if (!geometry) return null;
    const body = new SkinnedMesh(geometry, bodyMaterial());
    body.name = [
      'npc-body',
      ...[...parts, ...worn.map((part) => part.mesh)].map((part) => part.name),
    ].join(' ');
    body.boundingSphere = BODY_SPHERE.clone();
    return body;
  };
  const near = compose('near');
  const far = variants ? compose('far') : undefined;
  if (!near || far === null) return null;
  for (const body of far ? [near, far] : [near]) {
    root.add(body);
    body.updateMatrixWorld(true);
    body.bind(skeleton, bindMatrix);
  }
  for (const mesh of [...parts, ...rigid.map((part) => part.mesh)])
    mesh.removeFromParent();
  for (const skin of parts)
    if (skin.skeleton !== skeleton) skin.skeleton.dispose();
  return { near, ...(far && { far }) };
}

function partGeometry(
  mesh: Mesh,
  bone?: number,
  matrix?: Matrix4,
): BufferGeometry {
  const material = mesh.material as MeshToonMaterial;
  const source = mesh.geometry;
  const count = source.getAttribute('position').count;
  const geometry = new BufferGeometry();
  const floats = (name: string, size: number): BufferAttribute => {
    const from = source.getAttribute(name);
    const out = new Float32Array(count * size);
    for (let i = 0; i < count; i++)
      for (let k = 0; k < size; k++)
        out[i * size + k] = from.getComponent(i, k);
    return new BufferAttribute(out, size);
  };
  geometry.setAttribute('position', floats('position', 3));
  geometry.setAttribute('normal', floats('normal', 3));
  if (matrix) geometry.applyMatrix4(matrix);
  const index = new Uint16Array(count * 4);
  const joints = source.getAttribute('skinIndex');
  for (let i = 0; i < count; i++)
    if (bone !== undefined) index[i * 4] = bone;
    else
      for (let k = 0; k < 4; k++) index[i * 4 + k] = joints.getComponent(i, k);
  geometry.setAttribute('skinIndex', new BufferAttribute(index, 4));
  if (bone === undefined)
    geometry.setAttribute('skinWeight', floats('skinWeight', 4));
  else {
    const weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) weight[i * 4] = 1;
    geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  }
  const glow = new Color(material.emissive).multiplyScalar(
    material.emissiveIntensity,
  );
  const fill = (color: Color, paints = false): BufferAttribute => {
    const out = new Float32Array(count * 3);
    const painted =
      paints && material.vertexColors && source.getAttribute('color');
    for (let i = 0; i < count; i++) {
      color.toArray(out, i * 3);
      if (painted)
        for (let k = 0; k < 3; k++)
          out[i * 3 + k]! *= painted.getComponent(i, k);
    }
    return new BufferAttribute(out, 3);
  };
  geometry.setAttribute('color', fill(material.color, true));
  geometry.setAttribute('glow', fill(glow));
  geometry.setIndex(
    source.index
      ? [...source.index.array]
      : Array.from({ length: count }, (_, i) => i),
  );
  return geometry;
}
