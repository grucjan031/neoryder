import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Quaternion,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Tuning } from '../core/tuning';
import { gradientMap } from '../render/materials';
import { inOutfit } from '../render/npcAssets';
import type { HubCrowdDef } from '../world/hubCrowd';
import type { HubNpcDef } from '../world/hubSchema';
import { mergeFarBody } from './hubNpcFar';
import type { FarPart } from './hubNpcFar';
import { npcOutfit } from './hubNpcs';
import {
  attachResident,
  attachWear,
  GARB_PART,
  subdivided,
  WEAR_PART,
  withoutHead,
} from './hubResidents';

type Look = HubCrowdDef['casts'][string];

const ACCENT: Record<Look['accent'], string> = {
  amber: '#ffae1a',
  green: '#6dff4a',
  violet: '#8a5cff',
  blue: '#3d7bff',
  white: '#fff1d6',
};
const UNIFORM_TRIM = /^(over_vest|top_jacket)__accent/;
const GARMENT = /^(top|over)_/;

/** Trzy poziomy szczegółu jednej sylwetki; wszystkie w pozie spoczynkowej wspólnego szkieletu. */
export interface CrowdBody {
  near: BufferGeometry;
  mid: BufferGeometry;
  low: BufferGeometry;
  far: BufferGeometry;
}

/** Strefa wierzchołka: x = barwiona odcieniem osoby, a przy −1 świeci; y = ile obrotu głowy przejmuje. */
const ZONE = 'crowdZone';

interface ZonedPart extends FarPart {
  zone: number;
}

function finish(
  merged: SkinnedMesh,
  parts: readonly ZonedPart[],
  head: number,
  neck: number,
): BufferGeometry {
  const { geometry } = merged;
  const count = geometry.getAttribute('position').count;
  const zones = new Float32Array(count * 2);
  let at = 0;
  for (const { mesh, zone } of parts) {
    const vertices = mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < vertices; i++) zones[(at + i) * 2] = zone;
    at += vertices;
  }
  const joints = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 4; k++) {
      const bone = joints.getComponent(i, k);
      zones[i * 2 + 1]! +=
        weights.getComponent(i, k) *
        (bone === head ? 1 : bone === neck ? 0.45 : 0);
    }
  geometry.setAttribute(ZONE, new Float32BufferAttribute(zones, 2));
  return asCrowd(geometry);
}

/** Atrybuty kości pod własnymi nazwami: `InstancedMesh` nie jest skórowany przez Three.js. */
function asCrowd(geometry: BufferGeometry): BufferGeometry {
  geometry.setAttribute('crowdBone', geometry.getAttribute('skinIndex'));
  geometry.setAttribute('crowdWeight', geometry.getAttribute('skinWeight'));
  geometry.deleteAttribute('skinIndex');
  geometry.deleteAttribute('skinWeight');
  return geometry;
}

/** Zlepia wierzchołki leżące w jednym oczku siatki i na tej samej kości; zostaje sylwetka i plamy koloru. */
export function clusterGeometry(
  source: BufferGeometry,
  cellM: number,
): BufferGeometry {
  const names = [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['npcRim', 4],
    [ZONE, 2],
  ] as const;
  const read = names.map(([name]) => source.getAttribute(name));
  const bones = source.getAttribute('crowdBone');
  const weights = source.getAttribute('crowdWeight');
  const count = bones.count;
  const cluster = new Uint32Array(count);
  const keys = new Map<string, number>();
  const sums: number[][] = [];
  const main: number[] = [];
  for (let i = 0; i < count; i++) {
    let bone = 0;
    let best = -1;
    for (let k = 0; k < 4; k++)
      if (weights.getComponent(i, k) > best) {
        best = weights.getComponent(i, k);
        bone = bones.getComponent(i, k);
      }
    const cell = [0, 1, 2].map((k) =>
      Math.round(read[0]!.getComponent(i, k) / cellM),
    );
    // Przód i tył cienkiej warstwy zostają osobno, żeby normalne się nie zniosły.
    const face = read[1]!.getZ(i) >= 0 ? 1 : 0;
    const key = `${cell.join()}|${bone}|${face}`;
    let id = keys.get(key);
    if (id === undefined) {
      id = sums.length;
      keys.set(key, id);
      sums.push(new Array<number>(16).fill(0));
      main.push(bone);
    }
    cluster[i] = id;
    const sum = sums[id]!;
    let at = 0;
    names.forEach(([, size], n) => {
      for (let k = 0; k < size; k++) sum[at++]! += read[n]!.getComponent(i, k);
    });
    sum[15]!++;
  }
  const out = names.map(([, size]) => new Float32Array(sums.length * size));
  sums.forEach((sum, id) => {
    let at = 0;
    names.forEach(([name, size], n) => {
      const length =
        name === 'normal'
          ? Math.hypot(sum[3]!, sum[4]!, sum[5]!) || 1
          : sum[15]!;
      for (let k = 0; k < size; k++)
        out[n]![id * size + k] = sum[at++]! / length;
    });
  });
  const index = source.getIndex();
  const corners = index?.count ?? count;
  const triangles: number[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < corners; i += 3) {
    const t = [0, 1, 2].map((k) => cluster[index ? index.getX(i + k) : i + k]!);
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    const key = [...t].sort((a, b) => a - b).join();
    if (seen.has(key)) continue;
    seen.add(key);
    triangles.push(...t);
  }
  const geometry = new BufferGeometry();
  names.forEach(([name, size], n) =>
    geometry.setAttribute(name, new Float32BufferAttribute(out[n]!, size)),
  );
  geometry.setAttribute(
    'crowdBone',
    new Float32BufferAttribute(
      main.flatMap((bone) => [bone, 0, 0, 0]),
      4,
    ),
  );
  geometry.setAttribute(
    'crowdWeight',
    new Float32BufferAttribute(
      main.flatMap(() => [1, 0, 0, 0]),
      4,
    ),
  );
  geometry.setIndex(triangles);
  return geometry;
}

/** Ubiera kopię cywila w głowę i strój sylwetki, po czym scala całość w trzy siatki. */
export function buildCrowdBody(
  template: Object3D,
  library: Object3D,
  id: string,
  { look, accent }: Look,
  child: boolean,
  tuning: Tuning['hub'],
): CrowdBody | null {
  const body = clone(template);
  const glow = new MeshBasicMaterial({ color: new Color(ACCENT[accent]) });
  const bodyMeshes: Mesh[] = [];
  body.traverse((node) => {
    if (node instanceof Mesh) bodyMeshes.push(node);
  });
  const face = attachResident(library, body, id, glow, {
    girth: look.girth,
    headScale: child ? tuning.npcChildHead : 1,
    phase: 0,
    asleep: false,
  });
  if (!face) return null;
  const own: Record<string, string> = {
    mat_npc_outer: look.colors.outer,
    mat_npc_shirt: look.colors.shirt,
    mat_npc_pants: look.colors.pants,
    mat_npc_boots: tuning.npcBootsColor,
    mat_npc_skin: face.skin,
    mat_npc_metal: tuning.npcMetalColor,
  };
  const outfit = npcOutfit({ id, look } as unknown as HubNpcDef).filter(
    (part) => part !== 'head_hood' && part !== 'prop_none',
  );
  const rim = new Color(ACCENT[accent]);
  const solid = new MeshToonMaterial({ gradientMap });
  const skinned: ZonedPart[] = [];
  const rigid: ZonedPart[] = [];
  let first: SkinnedMesh | undefined;
  for (const node of bodyMeshes) {
    if (UNIFORM_TRIM.test(node.name) || !inOutfit(node.name, outfit)) continue;
    const name = (node.material as Material).name;
    const accented = name === 'mat_npc_accent';
    const outer = name === 'mat_npc_outer';
    const part: ZonedPart = {
      mesh: node,
      color: accented ? rim : new Color(own[name] ?? tuning.npcGearColor),
      ...(outer && { rim }),
      keepHue: outer || /skin|shirt|pants/.test(name),
      zone: accented ? -1 : /outer|shirt|pants/.test(name) ? 1 : 0,
    };
    node.material = solid;
    if (node instanceof SkinnedMesh) {
      if (first) node.bind(first.skeleton, node.bindMatrix);
      first ??= node;
      if (node.name.startsWith('civ_skin')) node.geometry = withoutHead(node);
      skinned.push(part);
    } else rigid.push(part);
  }
  if (!first) return null;
  const paint = (mesh: Mesh, zone: number): ZonedPart => {
    const shines = mesh.material === glow;
    return {
      mesh,
      color: shines ? rim : new Color('#ffffff'),
      keepHue: !shines,
      zone: shines ? -1 : zone,
    };
  };
  const all = (node: Object3D | undefined): ZonedPart[] => {
    const found: ZonedPart[] = [];
    node?.traverse((child) => {
      if (child instanceof Mesh) found.push(paint(child, 0));
    });
    return found;
  };
  const wear = (part: typeof WEAR_PART | typeof GARB_PART): ZonedPart[] =>
    attachWear(library, first!, id, part, glow).map((mesh) => paint(mesh, 1));
  const garb = wear(GARB_PART);
  const bones = first.skeleton.bones;
  const head = bones.findIndex(({ name }) => name === 'DEF-head');
  const neck = bones.findIndex(({ name }) => name === 'DEF-neck');
  const merge = (parts: ZonedPart[]): BufferGeometry | null => {
    const merged = mergeFarBody(parts, solid);
    if (!merged) return null;
    merged.removeFromParent();
    return finish(merged, parts, head, neck);
  };
  const mid = merge([...skinned, ...garb, ...rigid, ...all(face.far)]);
  const details = wear(WEAR_PART);
  for (const { mesh } of skinned)
    if (GARMENT.test(mesh.name)) mesh.geometry = subdivided(mesh.geometry);
  const near = merge([
    ...skinned,
    ...garb,
    ...details,
    ...rigid,
    ...face.near.flatMap(all),
  ]);
  glow.dispose();
  solid.dispose();
  if (!mid || !near) return null;
  return {
    near,
    mid,
    low: clusterGeometry(mid, tuning.crowdLowCellM),
    far: clusterGeometry(mid, tuning.crowdFarCellM),
  };
}

/** Rekwizyt jako siatka na jednej kości: te same atrybuty co postać, więc ten sam materiał. */
function onBone(geometry: BufferGeometry, bone: number): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  const repeat = (values: readonly number[]): Float32BufferAttribute =>
    new Float32BufferAttribute(
      Array.from({ length: count }, () => values).flat(),
      values.length,
    );
  geometry.deleteAttribute('uv');
  geometry.setAttribute('crowdBone', repeat([bone, 0, 0, 0]));
  geometry.setAttribute('crowdWeight', repeat([1, 0, 0, 0]));
  geometry.setAttribute('npcRim', repeat([0, 0, 0, 0]));
  geometry.setAttribute(ZONE, repeat([1, 0]));
  return geometry;
}

function painted(source: BufferGeometry, color: Color): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes))
    if (name !== 'position' && name !== 'normal')
      geometry.deleteAttribute(name);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Model z Blendera spłaszczony do kolorów wierzchołków (kolor bazowy materiału). */
export function paintedModel(
  model: Object3D,
  place: Matrix4,
  bone: number,
): BufferGeometry | null {
  model.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const { color } = node.material as MeshToonMaterial;
    parts.push(
      painted(node.geometry as BufferGeometry, color)
        .applyMatrix4(node.matrixWorld)
        .applyMatrix4(place),
    );
  });
  const merged = parts.length ? mergeGeometries(parts) : null;
  for (const part of parts) part.dispose();
  return merged && onBone(merged, bone);
}

export const crowdGun = (
  geometry: BufferGeometry,
  bone: number,
): BufferGeometry => onBone(geometry.clone(), bone);

type Piece = readonly [
  shape: BufferGeometry,
  color: string,
  at: readonly [number, number, number],
  turn?: readonly [number, number, number],
];

function pieces(list: readonly Piece[], bone: number): BufferGeometry {
  const parts = list.map(([shape, color, at, turn = [0, 0, 0]]) => {
    const geometry = painted(shape, new Color(color)).applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...turn)),
        new Vector3(1, 1, 1),
      ),
    );
    shape.dispose();
    return geometry;
  });
  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return onBone(merged, bone);
}

/** Drobne rekwizyty z brył: worek, miska z łyżką, podkładka z kartkami, torba kuriera, kij ćwiczebny. */
export const CROWD_PIECES = {
  sack: (bone: number) =>
    pieces(
      [
        [
          new SphereGeometry(0.19, 14, 10).scale(1.25, 0.95, 1),
          '#7d6b4c',
          [0, 0.02, 0],
        ],
        [
          new CylinderGeometry(0.05, 0.085, 0.1, 10),
          '#8d7a58',
          [0.22, 0.06, 0],
          [0, 0, -1.2],
        ],
        [
          new CylinderGeometry(0.056, 0.056, 0.022, 10),
          '#3a2f20',
          [0.2, 0.055, 0],
          [0, 0, -1.2],
        ],
        [new BoxGeometry(0.16, 0.1, 0.006), '#c9bda0', [-0.04, 0.03, 0.185]],
      ],
      bone,
    ),
  bowl: (bone: number) =>
    pieces(
      [
        [
          new CylinderGeometry(0.075, 0.045, 0.055, 14),
          '#5d6a70',
          [0, 0.02, 0],
        ],
        [
          new CylinderGeometry(0.066, 0.066, 0.004, 14),
          '#a86a2a',
          [0, 0.046, 0],
        ],
        [
          new BoxGeometry(0.012, 0.008, 0.15),
          '#9aa0a6',
          [-0.05, 0.075, -0.02],
          [0.5, 0.3, 0],
        ],
      ],
      bone,
    ),
  papers: (bone: number) =>
    pieces(
      [
        [new BoxGeometry(0.21, 0.008, 0.29), '#4a3524', [0, 0, 0]],
        [new BoxGeometry(0.19, 0.006, 0.255), '#d6ccb2', [0, 0.007, 0.01]],
        [new BoxGeometry(0.07, 0.014, 0.022), '#8a9099', [0, 0.012, -0.13]],
        ...[-0.07, -0.03, 0.01, 0.05].map((z, i): Piece => [
          new BoxGeometry(0.13 - (i % 2) * 0.04, 0.002, 0.012),
          '#3b3a3c',
          [-0.01, 0.0115, z],
        ]),
      ],
      bone,
    ),
  baton: (bone: number) =>
    pieces(
      [
        [
          new CylinderGeometry(0.017, 0.021, 0.92, 10),
          '#8a6a42',
          [0, 0, 0.36],
          [Math.PI / 2, 0, 0],
        ],
        [
          new CylinderGeometry(0.024, 0.024, 0.2, 10),
          '#2b2622',
          [0, 0, 0.0],
          [Math.PI / 2, 0, 0],
        ],
        [
          new CylinderGeometry(0.036, 0.036, 0.018, 10),
          '#55595f',
          [0, 0, 0.12],
          [Math.PI / 2, 0, 0],
        ],
      ],
      bone,
    ),
} as const;
