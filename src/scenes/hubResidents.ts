import { shapeGeometry } from './hubPhysique';
import type { Physique } from './hubPhysique';
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix3,
  MathUtils,
  Mesh,
  MeshToonMaterial,
  SkinnedMesh,
  Uint16BufferAttribute,
} from 'three';
import type {
  Material,
  Matrix4,
  Object3D,
  WebGLProgramParametersWithUniforms,
} from 'three';
import type { Tuning } from '../core/tuning';
import { gradientMap } from '../render/materials';
import { loadBody } from '../render/npcAssets';

/** Głowy, fryzury i rekwizyty mieszkańców Kamiennej (`tools/blender/residents.py`). */
export const RESIDENTS_PATH = '/assets/models/npc_residents.glb';
/** Ludzie z Kamiennej Dolnej: dwunastu z imieniem i sylwetki tłumu (`residents.py --cast dolna`). */
export const DOLNA_PATH = '/assets/models/npc_dolna.glb';

/** Mieszkańcy z własną głową; misje z innymi postaciami nie pobierają biblioteki. */
export const RESIDENT_IDS: ReadonlySet<string> = new Set(
  (
    'mira hela tomasz szron bajt wolan jarek ewa rudy nina lena zofia teo iga marek grzes witek ' +
    'kuba pawel ola stas bogna feliks kaja bruno irena olek lucja tadek wiesia ida tymon ocalala seweryn'
  ).split(' '),
);

/** Mieszkańcy, których głowy są w `DOLNA_PATH`. */
export const DOLNA_IDS: ReadonlySet<string> = new Set(
  'halszka dyszel lipa pliszka bednarz malwa zubr kminek heban zdzisia wrobel kania'.split(
    ' ',
  ),
);

/** Węzły `<id>__<część>` i kość, na której siedzi część. */
const PART_BONES = {
  head: 'DEF-head',
  lids: 'DEF-head',
  mouth: 'DEF-head',
  lip: 'DEF-head',
  far: 'DEF-head',
  hand_r: 'DEF-handR',
  hand_l: 'DEF-handL',
} as const;
type Part = keyof typeof PART_BONES;
/** Detale stroju: siatka w układzie kości klatki, z indeksami i wagami kości ubrania cywila. */
/** Szwy, kieszenie i łaty widoczne z bliska oraz duże elementy stroju, które budują sylwetkę z daleka. */
export const WEAR_PART = 'chest';
export const GARB_PART = 'garb';
const WEAR_BONE = 'DEF-spine003';
const HEAD_BONE = 'DEF-head';

/** Jaka część barwy światła zostaje na twarzy; reszta to sama jasność, żeby skóra nie robiła się zielona. */
const LIGHT_TINT = 0.45;

/** Wyrównanie barwy: postać przejmuje jasność światła, a w `LIGHT_TINT` także jego kolor. */
export const KEEP_HUE_GLSL = `const vec3 npcLuma = vec3(0.2126, 0.7152, 0.0722);
      float npcLight = dot(outgoingLight, npcLuma) / max(dot(diffuseColor.rgb, npcLuma), 0.004);
      npcLight = npcLight / (1.0 + 0.32 * npcLight);
      outgoingLight = mix(diffuseColor.rgb * npcLight, outgoingLight, ${LIGHT_TINT.toFixed(2)});`;

/** Neony kryjówki są mocno nasycone: twarz przejmuje ich jasność, ale zachowuje własny kolor. */
export function keepHue(material: MeshToonMaterial): void {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `${KEEP_HUE_GLSL}
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'npcKeepHue';
}

const paint = new MeshToonMaterial({
  color: new Color('#ffffff'),
  gradientMap,
  vertexColors: true,
  side: DoubleSide,
});
paint.name = 'npc_paint';
keepHue(paint);

const IDENTITY = new Matrix3();
const wearCache = new WeakMap<BufferGeometry, BufferGeometry>();

/** Atrybuty `_bones` i `_share` z Blendera jako skórowanie; geometria przesunięta do pozy spoczynkowej. */
function wearGeometry(source: BufferGeometry, rest: Matrix4): BufferGeometry {
  let geometry = wearCache.get(source);
  if (geometry) return geometry;
  geometry = source.clone().applyMatrix4(rest);
  const bones = source.getAttribute('_bones');
  const share = source.getAttribute('_share');
  const index = new Uint16Array(bones.count * 4);
  const weight = new Float32Array(bones.count * 4);
  for (let i = 0; i < bones.count; i++)
    for (let k = 0; k < 4; k++) {
      index[i * 4 + k] = Math.round(bones.getComponent(i, k));
      weight[i * 4 + k] = share.getComponent(i, k);
    }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
  geometry.deleteAttribute('_bones');
  geometry.deleteAttribute('_share');
  wearCache.set(source, geometry);
  return geometry;
}

/**
 * Szwy, kieszenie, łaty, szaliki: skórowane tym samym szkieletem co `skin`, więc uginają się z ubraniem.
 */
export function attachWear(
  library: Object3D,
  skin: SkinnedMesh,
  id: string,
  part: typeof WEAR_PART | typeof GARB_PART,
  accent: Material,
  physique?: Physique,
): Mesh[] {
  const template = library.getObjectByName(`${id}__${part}`);
  const bone = skin.skeleton.bones.findIndex(({ name }) => name === WEAR_BONE);
  if (!template || bone < 0 || !skin.parent) return [];
  // Tylko przesunięcie: siatka jest w osiach modelu, a nie w obróconych osiach kości.
  const bindWorld = skin.skeleton.boneInverses[bone]!.clone().invert();
  const rest = bindWorld.clone();
  rest.setFromMatrix3(IDENTITY).copyPosition(bindWorld);
  const meshes: Mesh[] = [];
  template.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  const worn: Mesh[] = [];
  for (const mesh of meshes) {
    const glows = (mesh.material as Material).name === 'mat_npc_accent';
    const wear = new SkinnedMesh(
      shapeGeometry(
        wearGeometry(mesh.geometry as BufferGeometry, rest),
        physique,
      ),
      glows ? accent : paint,
    );
    wear.name = `resident:${id}:${part}`;
    wear.boundingSphere = skin.boundingSphere;
    wear.userData.noOutline = glows;
    wear.bind(skin.skeleton, skin.bindMatrix);
    skin.parent.add(wear);
    worn.push(wear);
  }
  return worn;
}

const dense = new WeakMap<BufferGeometry, BufferGeometry>();

/**
 * Strój z każdym trójkątem podzielonym na cztery. Przy skórowaniu punkt w środku dużego trójkąta ugina się
 * inaczej niż naszyty tam detal; gęstsza siatka trzyma kieszenie na tkaninie i łagodniej się zgina.
 */
export function subdivided(source: BufferGeometry): BufferGeometry {
  const cached = dense.get(source);
  if (cached) return cached;
  const index = source.getIndex();
  const position = source.getAttribute('position');
  const count = index?.count ?? position.count;
  const names = ['position', 'normal'] as const;
  const values = names.map((name) => {
    const attribute = source.getAttribute(name);
    const list: number[] = [];
    for (let i = 0; i < attribute.count; i++)
      list.push(attribute.getX(i), attribute.getY(i), attribute.getZ(i));
    return list;
  });
  const joints: number[] = [];
  const weights: number[] = [];
  const skinIndex = source.getAttribute('skinIndex');
  const skinWeight = source.getAttribute('skinWeight');
  for (let i = 0; i < position.count; i++)
    for (let k = 0; k < 4; k++) {
      joints.push(skinIndex.getComponent(i, k));
      weights.push(skinWeight.getComponent(i, k));
    }
  const middles = new Map<number, number>();
  const middle = (a: number, b: number): number => {
    const key = Math.min(a, b) * position.count + Math.max(a, b);
    const known = middles.get(key);
    if (known !== undefined) return known;
    const vertex = values[0]!.length / 3;
    for (const list of values)
      for (let k = 0; k < 3; k++)
        list.push((list[a * 3 + k]! + list[b * 3 + k]!) / 2);
    const share = new Map<number, number>();
    for (const end of [a, b])
      for (let k = 0; k < 4; k++) {
        const bone = joints[end * 4 + k]!;
        share.set(bone, (share.get(bone) ?? 0) + weights[end * 4 + k]! / 2);
      }
    const top = [...share].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const total = top.reduce((sum, [, weight]) => sum + weight, 0) || 1;
    for (let k = 0; k < 4; k++) {
      joints.push(top[k]?.[0] ?? 0);
      weights.push((top[k]?.[1] ?? 0) / total);
    }
    middles.set(key, vertex);
    return vertex;
  };
  const triangles: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index?.getX(i + k) ?? i + k) as [
      number,
      number,
      number,
    ];
    const ab = middle(a, b);
    const bc = middle(b, c);
    const ca = middle(c, a);
    triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const geometry = new BufferGeometry();
  names.forEach((name, i) =>
    geometry.setAttribute(name, new Float32BufferAttribute(values[i]!, 3)),
  );
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  geometry.setIndex(triangles);
  dense.set(source, geometry);
  return geometry;
}

const headless = new WeakMap<BufferGeometry, BufferGeometry>();

/** Geometria skóry cywila bez trójkątów głowy (wspólna dla wszystkich mieszkańców). */
export function withoutHead(skin: SkinnedMesh): BufferGeometry {
  const source = skin.geometry;
  const cached = headless.get(source);
  if (cached) return cached;
  const head = skin.skeleton.bones.findIndex(({ name }) => name === HEAD_BONE);
  const joints = source.getAttribute('skinIndex');
  const weights = source.getAttribute('skinWeight');
  const index = source.getIndex();
  const count = index?.count ?? source.getAttribute('position').count;
  const headShare = (vertex: number): number => {
    let share = 0;
    for (let slot = 0; slot < 4; slot++)
      if (joints.getComponent(vertex, slot) === head)
        share += weights.getComponent(vertex, slot);
    return share;
  };
  const kept: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const triangle = [0, 1, 2].map((k) => index?.getX(i + k) ?? i + k);
    if (triangle.every((vertex) => headShare(vertex) > 0.5)) continue;
    kept.push(...triangle);
  }
  const geometry = source.clone();
  geometry.setIndex(kept);
  headless.set(source, geometry);
  return geometry;
}

/** Mimika: mruganie i ruch ust. Czysta kosmetyka, bez wpływu na symulację. */
export interface ResidentFace {
  /** Kolor skóry głowy, do dopasowania dłoni i szyi. */
  skin: string;
  lids?: Object3D;
  mouth?: Object3D;
  lip?: Object3D;
  lipY: number;
  /** Siatki pokazywane tylko z bliska i uproszczona głowa na dystans. */
  near: Object3D[];
  far?: Object3D;
  /** Przesunięcie fazy [0, 1), żeby mieszkańcy nie mrugali razem. */
  phase: number;
  /** Śpi: powieki zostają zamknięte. */
  asleep: boolean;
}

/** Domknięcie powiek 0..1 w chwili `time`: krótkie mrugnięcie raz na okres, co trzecie podwójne. */
export function blinkAt(
  time: number,
  phase: number,
  t: Pick<Tuning['hub'], 'npcBlinkPeriodS' | 'npcBlinkS'>,
): number {
  const period = t.npcBlinkPeriodS * (0.8 + phase * 0.5);
  const shifted = time + phase * period * 3;
  const local = shifted % period;
  const double = Math.floor(shifted / period) % 3 === 0;
  const pulse = (start: number): number => {
    const k = (local - start) / t.npcBlinkS;
    return k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
  };
  return Math.max(pulse(0), double ? pulse(t.npcBlinkS * 1.6) : 0);
}

/** Otwarcie ust 0..1 przy mówieniu: nierówny rytm sylab z krótkimi pauzami. */
export function speechAt(
  time: number,
  phase: number,
  t: Pick<Tuning['hub'], 'npcMouthHz'>,
): number {
  const w = (time + phase * 7) * t.npcMouthHz * Math.PI * 2;
  const syllable = Math.abs(Math.sin(w * 0.5));
  const accent = 0.55 + 0.45 * Math.sin(w * 0.23 + 1.3);
  const pause = MathUtils.smoothstep(
    Math.sin(w * 0.071 + phase * 6),
    -0.8,
    -0.5,
  );
  return syllable * accent * pause;
}

export function animateFace(
  face: ResidentFace,
  time: number,
  speaking: boolean,
  t: Tuning['hub'],
): void {
  if (face.lids)
    face.lids.rotation.x =
      (face.asleep ? 1 : blinkAt(time, face.phase, t)) * t.npcLidCloseRad;
  const open = speaking ? speechAt(time, face.phase, t) : 0;
  if (face.mouth) {
    face.mouth.scale.y = 1 + open * t.npcMouthOpen;
    face.mouth.position.y = face.lipY - open * t.npcLipDropM * 0.5;
  }
  if (face.lip) face.lip.position.y = face.lipY - open * t.npcLipDropM;
}

/** Przełącza postać między pełnym modelem a wersją na dystans. */
export function showDetail(face: ResidentFace, detailed: boolean): void {
  for (const node of face.near) node.visible = detailed || !face.far;
  if (face.far) face.far.visible = !detailed;
}

export interface ResidentFit {
  /** Szerokość sylwetki; głowa jest przeciwskalowana, żeby twarz się nie rozlała. */
  girth: number;
  headScale: number;
  phase: number;
  asleep: boolean;
}

/**
 * Zakłada mieszkańcowi `id` własną głowę i rekwizyty na kości `body`. Zwraca `null`, gdy postać nie ma
 * swojego modelu — wtedy zostaje manekin z prostym nakryciem głowy.
 */
export function attachResident(
  library: Object3D,
  body: Object3D,
  id: string,
  accent: Material,
  fit: ResidentFit,
): ResidentFace | null {
  const source = (part: Part): Object3D | undefined =>
    library.getObjectByName(`${id}__${part}`);
  const head = source('head');
  if (!head) return null;
  const face: ResidentFace = {
    skin: String(head.userData.skin ?? '#8f6f5c'),
    lipY: 0,
    near: [],
    phase: fit.phase,
    asleep: fit.asleep,
  };
  const groups = new Map<string, Group>();
  for (const part of Object.keys(PART_BONES) as Part[]) {
    const template = source(part);
    const boneName = PART_BONES[part];
    const bone = body.getObjectByName(boneName);
    if (!template || !bone) continue;
    let group = groups.get(boneName);
    if (!group) {
      group = new Group();
      group.name = `resident:${id}:${boneName}`;
      if (boneName === HEAD_BONE)
        group.scale.set(
          fit.headScale / fit.girth,
          fit.headScale,
          fit.headScale / fit.girth,
        );
      bone.add(group);
      groups.set(boneName, group);
    }
    const node = template.clone();
    node.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const glows = (child.material as Material).name === 'mat_npc_accent';
      child.material = glows ? accent : paint;
      if (glows) child.userData.noOutline = true;
    });
    group.add(node);
    if (part === 'far') face.far = node;
    else face.near.push(node);
    if (part === 'lids' || part === 'mouth' || part === 'lip')
      face[part] = node;
    if (part === 'lip') face.lipY = node.position.y;
  }
  return face;
}

/** Biblioteki głów potrzebne podanym postaciom; `null`, gdy żadna nie ma własnej głowy. */
export async function loadResidents(
  ids: readonly string[],
): Promise<Object3D | null> {
  const [main, dolna] = await Promise.all([
    ids.some((id) => RESIDENT_IDS.has(id)) ? loadBody(RESIDENTS_PATH) : null,
    ids.some((id) => DOLNA_IDS.has(id)) ? loadBody(DOLNA_PATH) : null,
  ]);
  if (!main || !dolna) return main ?? dolna;
  // Szablony są wspólne dla wszystkich widoków, więc wchodzą tu ich lekkie kopie.
  const both = new Group();
  both.add(main.clone(), dolna.clone());
  return both;
}
