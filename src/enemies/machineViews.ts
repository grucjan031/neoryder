import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterial } from '../render/materials';
import { tuning } from '../core/tuning';
import { AimLaser } from './aimLaser';
import { deathPose } from './enemyDeath';
import { loadEnemyModel } from './enemyView';
import { RoverChassis } from './roverChassis';
import type { Enemy, EnemyVisual } from './types';

export type MachineKind =
  'enemy' | 'enemyDark' | 'enemyGlow' | 'helixShell' | 'neon_amber';
export type Vec = readonly [number, number, number];

const UP = new Vector3(0, 1, 0);
const TWO_PI = Math.PI * 2;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---------------------------------------------------------------- warsztat brył

/** Kąt [rad], od którego krawędź jest ostra (ośmiokąt kanciasty, dziesięciokąt gładki). */
const CREASE = 0.68;
const at = (p: Vec): Vector3 => new Vector3(p[0], p[1], p[2]);

/**
 * Płaszcz rozpięty na kolejnych pierścieniach punktów, ze ścianami na zewnątrz. `hoop` łączy ostatni
 * pierścień z pierwszym (obręcz), bez niego końce są zaślepione.
 */
function skin(rings: Vector3[][], hoop = false): BufferGeometry {
  const triangles: Vector3[][] = [];
  const side = new Vector3();
  const other = new Vector3();
  let volume = 0;
  const face = (a: Vector3, b: Vector3, c: Vector3): void => {
    side.subVectors(b, a).cross(other.subVectors(c, a));
    if (side.lengthSq() < 1e-14) return;
    volume += a.dot(other.crossVectors(b, c));
    triangles.push([a, b, c]);
  };
  const n = rings[0]!.length;
  for (let i = 0; i < rings.length - (hoop ? 0 : 1); i++) {
    const a = rings[i]!;
    const b = rings[(i + 1) % rings.length]!;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      face(a[j]!, a[k]!, b[k]!);
      face(a[j]!, b[k]!, b[j]!);
    }
  }
  if (!hoop) {
    const first = rings[0]!;
    const last = rings[rings.length - 1]!;
    for (let j = 1; j < n - 1; j++) {
      face(first[0]!, first[j + 1]!, first[j]!);
      face(last[0]!, last[j]!, last[j + 1]!);
    }
  }
  return soup(triangles, volume < 0);
}

function soup(triangles: Vector3[][], flip: boolean): BufferGeometry {
  const points = triangles.flatMap(([a, b, c]) =>
    flip ? [a!, c!, b!] : [a!, b!, c!],
  );
  return new BufferGeometry().setFromPoints(points);
}

function superellipse(
  rx: number,
  ry: number,
  sides: number,
  power: number,
): [number, number][] {
  return Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * TWO_PI;
    const bend = (v: number): number =>
      Math.sign(v) * Math.abs(v) ** (2 / power);
    return [rx * bend(Math.sin(a)), ry * bend(Math.cos(a))];
  });
}

/** Kadłub wzdłuż osi Z z przekrojów [z, rx, ry, środek y]; `power` 2 = owal, 4+ = skrzynka z fazą. */
export function loft(
  sections: readonly (readonly number[])[],
  sides = 12,
  power = 2.4,
): BufferGeometry {
  return skin(
    sections.map(([z, rx, ry, cy = 0]) =>
      superellipse(rx!, ry!, sides, power).map(
        ([x, y]) => new Vector3(x, cy + y, z),
      ),
    ),
  );
}

/** Jak `loft`, ale wzdłuż osi Y: przekroje [y, rx, rz, środek z]. */
export function tower(
  sections: readonly (readonly number[])[],
  sides = 8,
  power = 4,
): BufferGeometry {
  return skin(
    sections.map(([y, rx, rz, cz = 0]) =>
      superellipse(rx!, rz!, sides, power).map(
        ([x, z]) => new Vector3(x, y, cz + z),
      ),
    ),
  );
}

/** Bryła obrotowa wokół osi Y z profilu [promień, y]. */
export function lathe(
  profile: readonly (readonly [number, number])[],
  sides = 10,
): BufferGeometry {
  return skin(
    profile.map(([r, y]) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * TWO_PI;
        return new Vector3(r * Math.sin(a), y, r * Math.cos(a));
      }),
    ),
  );
}

/** Obręcz wokół osi Y o zamkniętym profilu [promień, y]. */
export function hoop(
  profile: readonly (readonly [number, number])[],
  sides = 14,
): BufferGeometry {
  return skin(
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * TWO_PI;
      return profile.map(
        ([r, y]) => new Vector3(r * Math.sin(a), y, r * Math.cos(a)),
      );
    }),
    true,
  );
}

/** Rura o zmiennym promieniu przez kolejne punkty (przewody, kły, pazury). */
export function tube(
  points: readonly Vec[],
  radii: readonly number[],
  sides = 6,
): BufferGeometry {
  const path = points.map(at);
  const across = new Vector3();
  return skin(
    path.map((p, i) => {
      const along = path[Math.min(i + 1, path.length - 1)]!.clone()
        .sub(path[Math.max(i - 1, 0)]!)
        .normalize();
      if (i === 0)
        across.set(Math.abs(along.y) > 0.9 ? 1 : 0, 1, 0).cross(along);
      across.addScaledVector(along, -across.dot(along)).normalize();
      const other = new Vector3().crossVectors(along, across);
      return Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * TWO_PI;
        return p
          .clone()
          .addScaledVector(across, Math.cos(a) * radii[i]!)
          .addScaledVector(other, Math.sin(a) * radii[i]!);
      });
    }),
  );
}

/** Płyta o wypukłym obrysie [x, y] i grubości wzdłuż Z, ze ściętymi krawędziami. */
export function plate(
  outline: readonly (readonly [number, number])[],
  depth: number,
  bevel = 0.02,
): BufferGeometry {
  const n = outline.length;
  const cx = outline.reduce((s, p) => s + p[0], 0) / n;
  const cy = outline.reduce((s, p) => s + p[1], 0) / n;
  const ring = (inset: number, z: number): Vector3[] =>
    outline.map(([x, y]) => {
      const k = 1 - inset / Math.max(Math.hypot(x - cx, y - cy), 1e-3);
      return new Vector3(cx + (x - cx) * k, cy + (y - cy) * k, z);
    });
  const h = depth / 2;
  return skin([
    ring(bevel * 1.4, -h),
    ring(0, bevel - h),
    ring(0, h - bevel),
    ring(bevel * 1.4, h),
  ]);
}

/** Skrzynka ze ściętymi narożnikami i krawędziami. */
export function box(w: number, h: number, d: number, bevel = 0.02) {
  const x = w / 2;
  const y = h / 2;
  const c = bevel;
  return plate(
    [
      [-x + c, -y],
      [x - c, -y],
      [x, -y + c],
      [x, y - c],
      [x - c, y],
      [-x + c, y],
      [-x, y - c],
      [-x, -y + c],
    ],
    d,
    bevel,
  );
}

/**
 * Wygięta płyta pancerza: `point(u, v)` (0..1) daje licową powierzchnię, `core` to punkt, który płyta
 * osłania (lico odwraca się od niego). Płyta ma grubość `thick` i zamknięty spód, bo zachodzące łuski widać od tyłu.
 */
export function patch(
  point: (u: number, v: number) => Vec,
  core: Vec,
  nu: number,
  nv: number,
  thick: number,
): BufferGeometry {
  const grid = Array.from({ length: nv + 1 }, (_, r) =>
    Array.from({ length: nu + 1 }, (_, c) => at(point(c / nu, r / nv))),
  );
  const middle = at(core);
  const inward = (p: Vector3): Vector3 =>
    p.clone().add(middle.clone().sub(p).setLength(thick));
  const triangles: Vector3[][] = [];
  const normal = new Vector3();
  const edge = new Vector3();
  let outward = 0;
  for (let r = 0; r < nv; r++)
    for (let c = 0; c < nu; c++) {
      const a = grid[r]![c]!;
      const b = grid[r]![c + 1]!;
      const d = grid[r + 1]![c + 1]!;
      const e = grid[r + 1]![c]!;
      triangles.push([a, b, d], [a, d, e]);
      const [ai, bi, di, ei] = [inward(a), inward(b), inward(d), inward(e)];
      triangles.push([ai, di, bi], [ai, ei, di]);
      normal.subVectors(b, a).cross(edge.subVectors(e, a));
      outward += normal.dot(edge.subVectors(a, middle));
    }
  const border = [
    ...grid[0]!,
    ...grid.slice(1).map((row) => row[nu]!),
    ...grid[nv]!.slice(0, nu).reverse(),
    ...grid
      .slice(1, nv)
      .reverse()
      .map((row) => row[0]!),
  ];
  for (let i = 0; i < border.length; i++) {
    const a = border[i]!;
    const b = border[(i + 1) % border.length]!;
    triangles.push([a, inward(a), inward(b)], [a, inward(b), b]);
  }
  return soup(triangles, outward < 0);
}

/** Śmigło o skręconych łopatach wokół osi Y. */
export function propeller(radius: number, blades = 3): BufferGeometry {
  const parts = Array.from({ length: blades }, (_, i) =>
    skin(
      (
        [
          [radius * 0.1, radius * 0.13, 0.5],
          [radius, radius * 0.09, 0.2],
        ] as const
      ).map(([x, half, pitch]) =>
        (
          [
            [-half, 0],
            [0, radius * 0.03],
            [half, 0],
            [0, -radius * 0.02],
          ] as const
        ).map(
          ([z, y]) =>
            new Vector3(
              x,
              y * Math.cos(pitch) + z * Math.sin(pitch),
              z * Math.cos(pitch) - y * Math.sin(pitch),
            ),
        ),
      ),
    ).rotateY((i / blades) * TWO_PI),
  );
  parts.push(
    lathe(
      [
        [radius * 0.16, -radius * 0.06],
        [radius * 0.16, radius * 0.05],
        [radius * 0.05, radius * 0.16],
      ],
      6,
    ),
  );
  return mergeGeometries(parts);
}

/** Numer punktu na siatce 0,1 mm (±6,5 m na oś mieści się w liczbie całkowitej). */
function spot(x: number, y: number, z: number): number {
  const n = (v: number): number => Math.round(v * 1e4) + 65536;
  return (n(x) * 131072 + n(y)) * 131072 + n(z);
}

/**
 * Normalne (gładkie poniżej `CREASE`) i atrybut `_surf` jak w modelach v3 (`tools/blender/enemy_kit.py`):
 * x = cień szczelin (uzupełnia `occlude`), y = wypukła krawędź, z = odcień części. Tablice liczbowe
 * zamiast wektorów, bo plan powstaje w trakcie gry, przy pierwszym egzemplarzu maszyny.
 */
function dress(geometry: BufferGeometry, tint: number): void {
  const p = geometry.getAttribute('position').array;
  const count = p.length / 3;
  const ids = new Map<number, number>();
  const corner = new Uint32Array(count);
  const around: number[][] = [];
  const raw = new Float32Array(count);
  const unit = new Float32Array(count);
  const center = new Float32Array(count);
  const edges = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const key = spot(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
      around.push([]);
    }
    corner[i] = id;
    around[id]!.push(Math.floor(i / 3) * 3);
  }
  const sum = new Vector3();
  const side = new Vector3();
  for (let f = 0; f < count; f += 3) {
    const o = f * 3;
    sum.set(p[o + 3]! - p[o]!, p[o + 4]! - p[o + 1]!, p[o + 5]! - p[o + 2]!);
    side.set(p[o + 6]! - p[o]!, p[o + 7]! - p[o + 1]!, p[o + 8]! - p[o + 2]!);
    sum.cross(side).toArray(raw, f);
    sum.normalize().toArray(unit, f);
    for (let i = 0; i < 3; i++) {
      center[f + i] = (p[o + i]! + p[o + 3 + i]! + p[o + 6 + i]!) / 3;
      edges.set(corner[f + i]! * count + corner[f + ((i + 1) % 3)]!, f);
    }
  }
  const facing = (f: number, g: number): number =>
    unit[f]! * unit[g]! +
    unit[f + 1]! * unit[g + 1]! +
    unit[f + 2]! * unit[g + 2]!;
  const worn = new Float32Array(ids.size);
  for (const [name, f] of edges) {
    const from = Math.floor(name / count);
    const to = name % count;
    const g = edges.get(to * count + from);
    if (g === undefined || from > to) continue;
    const bend = Math.acos(Math.min(1, Math.max(-1, facing(f, g))));
    const rise =
      (center[g]! - center[f]!) * unit[f]! +
      (center[g + 1]! - center[f + 1]!) * unit[f + 1]! +
      (center[g + 2]! - center[f + 2]!) * unit[f + 2]!;
    if (bend < 0.35 || rise >= 0) continue;
    const amount = Math.min(1, bend / 1.3);
    worn[from] = Math.max(worn[from]!, amount);
    worn[to] = Math.max(worn[to]!, amount);
  }
  const normals = new Float32Array(count * 3);
  const surf = new Float32Array(count * 3);
  const limit = Math.cos(CREASE);
  for (let i = 0; i < count; i++) {
    const own = Math.floor(i / 3) * 3;
    sum.set(0, 0, 0);
    for (const f of around[corner[i]!]!)
      if (facing(f, own) > limit) {
        sum.x += raw[f]!;
        sum.y += raw[f + 1]!;
        sum.z += raw[f + 2]!;
      }
    sum.normalize().toArray(normals, i * 3);
    surf[i * 3 + 1] = worn[corner[i]!]!;
    surf[i * 3 + 2] = tint;
  }
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('_surf', new BufferAttribute(surf, 3));
}

/** Cień szczelin: zasłonięcie wierzchołków przez pozostałe trójkąty (dyski) w promieniu `reach`. */
function occlude(geometries: BufferGeometry[], reach: number): void {
  // Dyski w kubełkach o boku `reach`: wierzchołek pyta tylko 27 najbliższych.
  const cells = new Map<number, number[]>();
  const cell = (x: number, y: number, z: number): number =>
    ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
  const grid = (v: number): number => Math.floor(v / reach);
  const [u, v] = [new Vector3(), new Vector3()];
  for (const g of geometries) {
    const p = g.getAttribute('position').array;
    for (let o = 0; o < p.length; o += 9) {
      u.set(p[o + 3]! - p[o]!, p[o + 4]! - p[o + 1]!, p[o + 5]! - p[o + 2]!);
      v.set(p[o + 6]! - p[o]!, p[o + 7]! - p[o + 1]!, p[o + 8]! - p[o + 2]!);
      const area = u.cross(v).length() / 2;
      u.normalize();
      const x = (p[o]! + p[o + 3]! + p[o + 6]!) / 3;
      const y = (p[o + 1]! + p[o + 4]! + p[o + 7]!) / 3;
      const z = (p[o + 2]! + p[o + 5]! + p[o + 8]!) / 3;
      const key = cell(grid(x), grid(y), grid(z));
      let list = cells.get(key);
      if (!list) cells.set(key, (list = []));
      list.push(x, y, z, u.x, u.y, u.z, area);
    }
  }
  const nearby = new Map<number, Float32Array>();
  const discsAt = (x: number, y: number, z: number): Float32Array => {
    const key = cell(x, y, z);
    let discs = nearby.get(key);
    if (!discs) {
      const all: number[] = [];
      for (let i = 0; i < 27; i++)
        for (const k of cells.get(
          cell(
            x + (i % 3) - 1,
            y + (Math.floor(i / 3) % 3) - 1,
            z + Math.floor(i / 9) - 1,
          ),
        ) ?? [])
          all.push(k);
      nearby.set(key, (discs = Float32Array.from(all)));
    }
    return discs;
  };
  for (const g of geometries) {
    const p = g.getAttribute('position').array;
    const q = g.getAttribute('normal').array;
    const surf = g.getAttribute('_surf').array;
    // Wierzchołki tego samego punktu o zbliżonej normalnej dzielą wynik.
    const seen = new Map<number, number[]>();
    for (let o = 0; o < p.length; o += 3) {
      const [x, y, z] = [p[o]!, p[o + 1]!, p[o + 2]!];
      const [nx, ny, nz] = [q[o]!, q[o + 1]!, q[o + 2]!];
      const key = spot(x, y, z);
      let known = seen.get(key);
      if (!known) seen.set(key, (known = []));
      let shade = -1;
      for (let k = 0; k < known.length; k += 4)
        if (nx * known[k]! + ny * known[k + 1]! + nz * known[k + 2]! > 0.99)
          shade = known[k + 3]!;
      if (shade < 0) {
        shade = 0;
        const discs = discsAt(grid(x), grid(y), grid(z));
        for (let d = 0; d < discs.length; d += 7) {
          const dx = discs[d]! - x;
          const dy = discs[d + 1]! - y;
          const dz = discs[d + 2]! - z;
          const up = nx * dx + ny * dy + nz * dz;
          if (up <= 0) continue;
          const far = dx * dx + dy * dy + dz * dz;
          if (far > reach * reach || far < 1e-8) continue;
          const toward = -(
            discs[d + 3]! * dx +
            discs[d + 4]! * dy +
            discs[d + 5]! * dz
          );
          if (toward <= 0) continue;
          const area = discs[d + 6]!;
          shade +=
            ((area * up * toward) / (far * (Math.PI * far + area))) *
            (1 - Math.sqrt(far) / reach) *
            2;
        }
        known.push(nx, ny, nz, shade);
      }
      surf[o] = Math.min(1, shade);
    }
  }
}

/** Zbiera bryły jednej sztywnej części maszyny; po złożeniu zostaje jedna siatka na materiał. */
export class Blueprint {
  private readonly shapes: { kind: MachineKind; geometry: BufferGeometry }[] =
    [];

  /** `rotation` = [pochylenie, odchylenie, przechył]: najpierw przechył, na końcu odchylenie wokół Y. */
  add(
    kind: MachineKind,
    geometry: BufferGeometry,
    position: Vec = [0, 0, 0],
    rotation: Vec = [0, 0, 0],
  ): this {
    geometry.applyMatrix4(
      new Matrix4().compose(
        at(position),
        new Quaternion().setFromEuler(new Euler(...rotation, 'YXZ')),
        new Vector3(1, 1, 1),
      ),
    );
    this.shapes.push({ kind, geometry });
    return this;
  }

  /** `scale` przelicza wymiary (np. z promieni drona na metry); `limbM` centruje kończynę do `stretch`. */
  build(scale: number, limbM?: number): Map<MachineKind, BufferGeometry> {
    const all = this.shapes.map(({ geometry }) => geometry);
    for (const [i, geometry] of all.entries()) {
      geometry.scale(scale, scale, scale);
      // Złoty podział rozrzuca odcienie sąsiednich części bez losowania.
      dress(geometry, 0.15 + 0.7 * ((i * 0.618) % 1));
    }
    const size = new Vector3();
    const whole = mergeGeometries(all);
    whole.computeBoundingBox();
    whole.boundingBox!.getSize(size);
    occlude(all, size.length() * 0.09);
    const out = new Map<MachineKind, BufferGeometry>();
    for (const kind of new Set(this.shapes.map((s) => s.kind))) {
      const merged = mergeGeometries(
        this.shapes.filter((s) => s.kind === kind).map((s) => s.geometry),
      );
      if (limbM !== undefined)
        merged.translate(0, -limbM / 2, 0).scale(1, 1 / limbM, 1);
      merged.computeBoundingSphere();
      out.set(kind, merged);
    }
    return out;
  }
}

/**
 * Geometrie są liczone raz na rodzaj części i wspólne dla wszystkich egzemplarzy (jak wzorce GLB),
 * więc widoki ich nie zwalniają.
 */
const blueprints = new Map<string, Map<MachineKind, BufferGeometry>>();

/** Dokłada do `parent` część z planu `draw`: jedna siatka na materiał, wszystkie pod nazwą `name`. */
export function mount(
  key: string,
  parent: Object3D,
  draw: (plan: Blueprint) => void,
  options: { name?: string; scale?: number; limbM?: number } = {},
): Mesh[] {
  let parts = blueprints.get(key);
  if (!parts) {
    const plan = new Blueprint();
    draw(plan);
    parts = plan.build(options.scale ?? 1, options.limbM);
    blueprints.set(key, parts);
  }
  return [...parts].map(([kind, geometry]) => {
    const mesh = new Mesh(geometry, getMaterial(kind));
    mesh.name = options.name ?? '';
    if (kind === 'enemyGlow') mesh.userData.noOutline = true;
    parent.add(mesh);
    return mesh;
  });
}

/** Sztywna część ruszana w całości: węzeł z siatkami z planu `draw`. */
function joint(
  key: string,
  parent: Object3D,
  draw: (plan: Blueprint) => void,
  limbM?: number,
): Group {
  const group = new Group();
  parent.add(group);
  mount(key, group, draw, limbM === undefined ? {} : { limbM });
  return group;
}

const SIDES = [1, -1] as const;
/** Obroty kładące oś Y bryły obrotowej wzdłuż osi Z (przód) albo X (bok). */
export const ALONG_Z: Vec = [Math.PI / 2, 0, 0];
export const ALONG_X: Vec = [0, 0, -Math.PI / 2];

// ---------------------------------------------------------------- wspólny ruch

/** Własne geometrie i materiały widoku (światło zmienne w czasie), zwalniane razem z nim. */
class Parts {
  readonly geometries: BufferGeometry[] = [];
  readonly materials: Material[] = [];

  /** Własny materiał (świecenie zmienne w czasie); zwalniany razem z widokiem. */
  basic(color: number, opacity = 1, additive = false): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color,
      transparent: opacity < 1 || additive,
      opacity,
      toneMapped: false,
      depthWrite: !additive && opacity >= 1,
      ...(additive ? { blending: AdditiveBlending } : {}),
    });
    this.materials.push(material);
    return material;
  }

  glow(
    geometry: BufferGeometry,
    material: Material,
    parent: Object3D,
    position: [number, number, number] = [0, 0, 0],
    rotation: [number, number, number] = [0, 0, 0],
  ): Mesh {
    this.geometries.push(geometry);
    const part = new Mesh(geometry, material);
    part.position.set(...position);
    part.rotation.set(...rotation);
    part.userData.noOutline = true;
    parent.add(part);
    return part;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}

/** Człon kończyny (wysokość 1 wzdłuż Y) rozpięty między dwoma punktami, licem (+Z) w stronę `front`. */
function stretch(limb: Object3D, a: Vector3, b: Vector3, front: Vector3): void {
  const along = b.clone().sub(a);
  limb.position.copy(a).add(b).multiplyScalar(0.5);
  limb.scale.set(1, Math.max(along.length(), 1e-4), 1);
  along.normalize();
  const side = new Vector3().crossVectors(along, front).normalize();
  limb.quaternion.setFromRotationMatrix(
    new Matrix4().makeBasis(
      side,
      along,
      new Vector3().crossVectors(side, along),
    ),
  );
}

/** Kolano dwuczłonowej nogi (dwa odcinki o długościach l1, l2) wygięte w stronę `bend`. */
function kneeOf(
  hip: Vector3,
  foot: Vector3,
  l1: number,
  l2: number,
  bend: Vector3,
): Vector3 {
  const delta = foot.clone().sub(hip);
  const d = Math.min(Math.max(delta.length(), 1e-3), l1 + l2 - 1e-3);
  const dir = delta.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = bend
    .clone()
    .sub(dir.clone().multiplyScalar(bend.dot(dir)))
    .normalize();
  return hip.clone().add(dir.multiplyScalar(a)).add(side.multiplyScalar(h));
}

function interpolate(enemy: Enemy, alpha: number, root: Group): void {
  const { previous: a, current: b } = enemy;
  const t = Math.max(0, Math.min(1, alpha));
  root.position.set(
    lerp(a.position.x, b.position.x, t),
    lerp(a.position.y, b.position.y, t),
    lerp(a.position.z, b.position.z, t),
  );
  const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  root.rotation.y = a.yaw + delta * t;
}

/** Upadek po śmierci: przechył i zsuw w kierunku trafienia (jak u humanoidów, bez zapadania w podłoże). */
function collapse(enemy: Enemy, root: Group, inner: Group): boolean {
  const b = enemy.current;
  const death =
    b.state === 'dead' && b.death && b.stateTimeS < b.death.durationS
      ? b.death
      : null;
  root.visible = (b.state !== 'dead' || death !== null) && !enemy.removed;
  inner.quaternion.identity();
  if (!death) return false;
  const pose = deathPose(b.stateTimeS / death.durationS, false, tuning.enemies);
  root.position.x = b.position.x + death.dir.x * pose.slide;
  root.position.z = b.position.z + death.dir.z * pose.slide;
  const axis = new Vector3(death.dir.z, 0, -death.dir.x)
    .applyAxisAngle(UP, -root.rotation.y)
    .normalize();
  inner.quaternion.setFromAxisAngle(axis, pose.tilt);
  return true;
}

const walkPhase = (enemy: Enemy, alpha: number, stride: number): number => {
  const { previous: a, current: b } = enemy;
  return (lerp(a.distance, b.distance, alpha) / stride) * TWO_PI;
};

/** Pusty widok gniazda roju: samo gniazdo nie ma bryły, widać tylko jego kule. */
export class NullView {
  readonly root = new Group();
  render(): void {}
  dispose(): void {
    this.root.removeFromParent();
  }
}

const SPIDER_THIGH_M = 0.55;
const SPIDER_SHIN_M = 0.62;

function spiderBody(b: Blueprint): void {
  // Przedtułów z twarzą, miękki rdzeń odwłoka i gniazda bioder.
  b.add(
    'enemyDark',
    loft(
      [
        [-0.08, 0.12, 0.09, 0.51],
        [0.05, 0.19, 0.12, 0.5],
        [0.26, 0.2, 0.12, 0.5],
        [0.4, 0.17, 0.1, 0.5],
        [0.45, 0.13, 0.07, 0.495],
      ],
      10,
      2.8,
    ),
  );
  b.add(
    'enemyDark',
    loft(
      [
        [-0.8, 0.05, 0.04, 0.61],
        [-0.7, 0.16, 0.14, 0.61],
        [-0.48, 0.27, 0.24, 0.615],
        [-0.26, 0.3, 0.26, 0.61],
        [-0.06, 0.22, 0.19, 0.58],
        [0.03, 0.12, 0.11, 0.54],
      ],
      12,
      2.2,
    ),
  );
  for (const x of SIDES)
    for (const z of SIDES)
      b.add(
        'enemyDark',
        tube(
          [
            [x * 0.1, 0.5, z * 0.1 + 0.02],
            [x * 0.19, 0.5, z * 0.19 + 0.01],
            [x * 0.25, 0.5, z * 0.25],
          ],
          [0.085, 0.085, 0.05],
          8,
        ),
      );
  // Tarcza przedtułowia z daszkiem nad oczami.
  b.add(
    'enemy',
    patch(
      (u, v) => {
        const side = 2 * u - 1;
        const a = side * 1.36;
        const w = 0.245 - 0.075 * v * v;
        return [
          w * Math.sin(a),
          0.5 + (0.165 - 0.05 * v) * Math.cos(a),
          -0.06 + (0.6 - 0.17 * Math.abs(side) ** 1.4) * v,
        ];
      },
      [0, 0.45, 0.2],
      6,
      3,
      0.02,
    ),
  );
  // Łuski odwłoka po obu stronach świecącej płyty i zadarty kądziel.
  const wide = [0.25, 0.32, 0.325, 0.3];
  const high = [0.21, 0.28, 0.285, 0.265];
  for (const s of SIDES)
    for (let i = 0; i < 4; i++)
      b.add(
        'enemy',
        patch(
          (u, v) => {
            const a = 0.4 + 1.5 * u;
            const grow = 1.02 + (i < 3 ? 0.09 : -0.3) * v;
            return [
              s * wide[i]! * grow * Math.sin(a),
              0.61 + high[i]! * grow * Math.cos(a),
              -0.01 - 0.175 * i - (0.2 + 0.05 * Math.sin(u * 3)) * v,
            ];
          },
          [0, 0.6, -0.11 - 0.175 * i],
          4,
          1,
          0.022,
        ),
      );
  b.add(
    'enemy',
    tube(
      [
        [0, 0.62, -0.74],
        [0, 0.7, -0.88],
        [0, 0.84, -0.95],
      ],
      [0.075, 0.045, 0.003],
      6,
    ),
  );
  // Kolce na łuskach i skrzela po bokach odwłoka.
  for (const s of SIDES)
    for (let i = 0; i < 3; i++) {
      const z = -0.12 - 0.175 * i;
      const [w, h] = [wide[i]! * 1.06, high[i]! * 1.06];
      const on = (a: number, r: number, back: number): Vec => [
        s * (w + r) * Math.sin(a),
        0.61 + (h + r) * Math.cos(a),
        z - back,
      ];
      b.add(
        'enemy',
        tube(
          [on(0.85, -0.02, 0), on(0.85, 0.05, 0.03), on(0.85, 0.1, 0.11)],
          [0.032, 0.022, 0.002],
          5,
        ),
      );
      b.add(
        'enemyDark',
        tube(
          [on(1.3, 0.012, 0), on(1.55, 0.014, 0.01), on(1.78, 0.01, 0.03)],
          [0.01, 0.018, 0.008],
          5,
        ),
      );
    }
  // Szczękoczułki i krótkie nogogłaszczki.
  for (const s of SIDES) {
    b.add(
      'enemy',
      tube(
        [
          [s * 0.07, 0.44, 0.4],
          [s * 0.105, 0.385, 0.53],
          [s * 0.085, 0.28, 0.575],
          [s * 0.035, 0.22, 0.545],
        ],
        [0.04, 0.045, 0.026, 0.002],
        6,
      ),
    );
    b.add(
      'enemyDark',
      tube(
        [
          [s * 0.16, 0.46, 0.36],
          [s * 0.225, 0.45, 0.5],
          [s * 0.19, 0.33, 0.6],
        ],
        [0.03, 0.024, 0.006],
        5,
      ),
    );
    b.add(
      'enemyDark',
      box(0.12, 0.13, 0.03, 0.02),
      [s * 0.085, 0.5, 0.435],
      [0, s * 0.35, 0],
    );
  }
  // Wieżyczka działka na przedtułowiu, z bębnem po prawej.
  b.add(
    'enemyDark',
    lathe(
      [
        [0.13, 0.6],
        [0.13, 0.65],
        [0.1, 0.67],
      ],
      10,
    ),
  );
  b.add(
    'enemy',
    loft(
      [
        [-0.13, 0.06, 0.045, 0.73],
        [-0.07, 0.095, 0.075, 0.73],
        [0.08, 0.09, 0.075, 0.725],
        [0.17, 0.055, 0.05, 0.72],
      ],
      8,
      4.5,
    ),
  );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.045, -0.04],
        [0.07, -0.028],
        [0.07, 0.028],
        [0.045, 0.04],
      ],
      9,
    ),
    [0.125, 0.725, 0.0],
    ALONG_X,
  );
  // Listwy na świecącej płycie: żar widać szczelinami.
  for (const z of [-0.13, -0.26, -0.39])
    b.add('enemyDark', box(0.24, 0.045, 0.03, 0.01), [0, 0.895, z]);
}

function spiderThigh(b: Blueprint): void {
  b.add(
    'enemyDark',
    tower(
      [
        [0, 0.034, 0.04],
        [0.07, 0.052, 0.062],
        [0.36, 0.04, 0.052],
        [0.52, 0.03, 0.036],
      ],
      8,
      3.5,
    ),
  );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.04, -0.06],
        [0.06, -0.045],
        [0.06, 0.045],
        [0.04, 0.06],
      ],
      8,
    ),
    [0, SPIDER_THIGH_M, 0],
    ALONG_X,
  );
  b.add(
    'enemyDark',
    tube(
      [
        [0, 0.08, -0.075],
        [0, 0.46, -0.055],
      ],
      [0.018, 0.014],
      5,
    ),
  );
}

/** Goleń: ostrze pancerza z kolcem nad kolanem, zwężone do szpica. */
function spiderShin(b: Blueprint): void {
  b.add(
    'enemy',
    tower(
      [
        [-0.17, 0.005, 0.007, 0.085],
        [-0.03, 0.044, 0.05, 0.05],
        [0.1, 0.055, 0.068, 0.024],
        [0.3, 0.036, 0.045, 0.012],
        [0.54, 0.016, 0.02],
        [SPIDER_SHIN_M, 0.004, 0.004],
      ],
      8,
      3,
    ),
  );
  b.add('enemy', box(0.13, 0.05, 0.05, 0.014), [0, 0.18, 0.03]);
}

/**
 * Pająk (B-Z18): czworonożny robot ~0,9 m z szerokim rozstawem nóg i odwłokiem z działkiem.
 * Nogi chodzą procedurą (droga stóp z `current.distance`, dwa człony z kolanem), skok pokazuje przysiad,
 * podkulone nogi w locie i przysiad po lądowaniu. Odwłok (słaby punkt) ma świecącą płytę z góry.
 */
export class SpiderView {
  readonly root = new Group();
  private readonly inner = new Group();
  private readonly body = new Group();
  private readonly legs: {
    hip: Vector3;
    rest: Vector3;
    phase: number;
    thigh: Object3D;
    shin: Object3D;
    foot: Object3D;
  }[] = [];
  private readonly eyes: Mesh[] = [];
  private readonly barrel: Mesh;
  private readonly plate: Mesh;

  constructor(private readonly enemy: Enemy) {
    this.root.add(this.inner);
    this.inner.add(this.body);
    mount('spider:body', this.body, spiderBody, { name: 'abdomen' });
    [this.plate] = mount(
      'spider:plate',
      this.body,
      (b) =>
        b.add(
          'enemyGlow',
          loft(
            [
              [-0.25, 0.03, 0.02],
              [-0.17, 0.085, 0.045],
              [0.1, 0.1, 0.05],
              [0.23, 0.05, 0.03],
            ],
            8,
            2.6,
          ),
        ),
      { name: 'weakPlate' },
    ) as [Mesh];
    this.plate.position.set(0, 0.86, -0.26);
    [this.barrel] = mount(
      'spider:barrel',
      this.body,
      (b) =>
        b.add(
          'enemyDark',
          lathe(
            [
              [0.03, -0.2],
              [0.046, -0.18],
              [0.046, 0.02],
              [0.028, 0.04],
              [0.028, 0.22],
              [0.045, 0.23],
              [0.045, 0.32],
              [0.028, 0.34],
            ],
            8,
          ),
          [0, 0, 0],
          ALONG_Z,
        ),
      { name: 'barrel' },
    ) as [Mesh];
    this.barrel.position.set(0, 0.72, 0.28);
    for (const x of SIDES)
      for (const [dx, y, z] of [
        [0.105, 0.53, 0.445],
        [0.062, 0.468, 0.458],
      ] as const) {
        const [eye] = mount('spider:eye', this.body, (b) =>
          b.add(
            'enemyGlow',
            lathe(
              [
                [0.034, -0.01],
                [0.03, 0.012],
                [0.014, 0.022],
              ],
              8,
            ),
            [0, 0, 0],
            ALONG_Z,
          ),
        ) as [Mesh];
        eye.position.set(x * dx, y, z);
        this.eyes.push(eye);
      }
    const stance = (x: number, z: number): Vector3 =>
      new Vector3(x * 0.62, 0, z * 0.5);
    for (const [x, z, phase] of [
      [1, 1, 0],
      [-1, 1, Math.PI],
      [1, -1, Math.PI],
      [-1, -1, 0],
    ] as const) {
      this.legs.push({
        hip: new Vector3(x * 0.2, 0.5, z * 0.2),
        rest: stance(x, z),
        phase,
        thigh: joint('spider:thigh', this.body, spiderThigh, SPIDER_THIGH_M),
        shin: joint('spider:shin', this.body, spiderShin, SPIDER_SHIN_M),
        foot: joint('spider:foot', this.body, (b) =>
          b.add(
            'enemyGlow',
            lathe(
              [
                [0.05, 0],
                [0.044, 0.018],
                [0.02, 0.04],
              ],
              7,
            ),
          ),
        ),
      });
    }
  }

  render(alpha: number, frameDt = 1 / 60): void {
    void frameDt;
    const { enemy } = this;
    const b = enemy.current;
    interpolate(enemy, alpha, this.root);
    const move = b.move?.kind === 'hop' ? b.move : null;
    const phase = walkPhase(enemy, alpha, 1.15);
    const moving = Math.min(1, b.speed / 1.2);
    // Przysiad: zapowiedź skoku i bezbronność po lądowaniu; w locie nogi są podkulone.
    let crouch = 0;
    let tuck = 0;
    if (move) {
      const u = Math.min(1, move.t / Math.max(move.durationS, 1e-3));
      if (move.phase === 'windup') crouch = u;
      else if (move.phase === 'air') tuck = Math.sin(u * Math.PI);
      else crouch = 1 - u * 0.6;
    }
    this.body.position.y = -0.17 * crouch + 0.04 * tuck;
    this.body.rotation.x =
      move?.phase === 'air'
        ? -0.35 * Math.sin(Math.min(1, move.t / move.durationS) * Math.PI)
        : 0;
    for (const leg of this.legs) {
      const foot = leg.rest.clone();
      const swing = Math.sin(phase + leg.phase);
      foot.z += swing * 0.26 * moving;
      foot.y += Math.max(0, Math.cos(phase + leg.phase)) * 0.14 * moving;
      foot.x *= 1 + 0.25 * crouch;
      foot.lerp(new Vector3(leg.rest.x * 0.55, 0.38, leg.rest.z * 0.55), tuck);
      const hip = leg.hip.clone();
      hip.y += this.body.position.y;
      const bend = new Vector3(Math.sign(leg.rest.x) * 0.5, 1, 0.1);
      const knee = kneeOf(hip, foot, SPIDER_THIGH_M, SPIDER_SHIN_M, bend);
      const outward = new Vector3(leg.rest.x, 0, leg.rest.z);
      stretch(leg.thigh, hip, knee, outward);
      stretch(leg.shin, knee, foot, outward);
      leg.foot.position.copy(foot);
    }
    // Zapowiedź i seria: oczy i płyta słabego punktu rozżarzone, lufa cofa się po strzale.
    const aiming = b.state === 'aim' || b.state === 'burst';
    const pulse = aiming ? 1.5 + Math.sin(b.stateTimeS * 40) * 0.4 : 1;
    for (const eye of this.eyes) eye.scale.setScalar(pulse);
    this.plate.scale.set(1, 1, aiming ? 1.1 : 1);
    this.barrel.position.z =
      0.28 - (b.shotTimeS !== undefined && b.shotTimeS < 0.1 ? 0.05 : 0);
    collapse(enemy, this.root, this.inner);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
  }
}

const MECH_THIGH_M = 0.9;
const MECH_SHIN_M = 0.98;

function mechPelvis(b: Blueprint): void {
  b.add('enemyDark', box(0.6, 0.28, 0.46, 0.07), [0, 1.42, 0]);
  for (const s of SIDES)
    b.add(
      'enemyDark',
      lathe(
        [
          [0.13, -0.15],
          [0.2, -0.11],
          [0.2, 0.11],
          [0.13, 0.15],
        ],
        12,
      ),
      [s * 0.41, 1.4, 0],
      ALONG_X,
    );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.27, 1.52],
        [0.33, 1.56],
        [0.25, 1.61],
        [0.33, 1.66],
        [0.25, 1.71],
        [0.33, 1.76],
        [0.3, 1.82],
      ],
      12,
    ),
  );
  // Fartuch pancerny: klin z przodu, płyta z tyłu i skrzydła nad biodrami.
  b.add(
    'enemy',
    plate(
      [
        [-0.23, 0.17],
        [-0.15, -0.2],
        [0, -0.36],
        [0.15, -0.2],
        [0.23, 0.17],
      ],
      0.09,
      0.03,
    ),
    [0, 1.42, 0.29],
    [-0.12, 0, 0],
  );
  b.add(
    'enemy',
    plate(
      [
        [-0.25, 0.15],
        [-0.17, -0.22],
        [0.17, -0.22],
        [0.25, 0.15],
      ],
      0.08,
      0.03,
    ),
    [0, 1.41, -0.28],
    [0.16, 0, 0],
  );
  for (const s of SIDES)
    b.add(
      'enemy',
      plate(
        [
          [-0.24, 0.17],
          [-0.27, -0.1],
          [-0.1, -0.3],
          [0.12, -0.26],
          [0.25, 0],
          [0.2, 0.17],
        ],
        0.07,
        0.025,
      ),
      [s * 0.68, 1.45, 0],
      [s * 0.2, -Math.PI / 2, 0],
    );
}

function mechTorso(b: Blueprint): void {
  // Kirys: beczka zwężona w pasie, pod nią grafitowy kręgosłup i kołnierz.
  b.add(
    'enemy',
    tower(
      [
        [1.76, 0.32, 0.25, 0.02],
        [1.88, 0.47, 0.36, 0.03],
        [2.2, 0.6, 0.44, 0.02],
        [2.42, 0.56, 0.4, -0.01],
        [2.54, 0.38, 0.3, -0.03],
      ],
      12,
      4,
    ),
  );
  b.add(
    'enemyDark',
    hoop(
      [
        [0.29, 2.5],
        [0.4, 2.49],
        [0.45, 2.57],
        [0.39, 2.64],
        [0.29, 2.62],
      ],
      12,
    ),
    [0, 0, 0.06],
  );
  b.add('enemyDark', box(0.24, 0.86, 0.3, 0.05), [0, 2.12, -0.48]);
  // Płyty piersiowe z ciemną szczeliną; w niej rdzeń.
  for (const s of SIDES) {
    b.add(
      'enemy',
      plate(
        [
          [s * 0.02, 0.21],
          [s * 0.3, 0.24],
          [s * 0.5, 0.1],
          [s * 0.46, -0.1],
          [s * 0.22, -0.24],
          [s * 0.02, -0.17],
        ],
        0.13,
        0.035,
      ),
      [s * 0.09, 2.23, 0.45],
      [-0.1, s * 0.27, 0],
    );
    b.add(
      'helixShell',
      plate(
        [
          [s * 0.1, 0.07],
          [s * 0.42, 0.13],
          [s * 0.42, 0.07],
          [s * 0.1, 0.0],
        ],
        0.03,
        0.008,
      ),
      [s * 0.09 + s * 0.022, 2.25, 0.517],
      [-0.1, s * 0.27, 0],
    );
    // Żebra wentylacji pod piersią.
    for (let i = 0; i < 3; i++)
      b.add(
        'enemyDark',
        box(0.24 - 0.03 * i, 0.032, 0.06, 0.012),
        [s * 0.24, 1.955 - 0.055 * i, 0.4 - 0.025 * i],
        [0.25, s * 0.25, 0],
      );
  }
  b.add('enemyDark', box(0.2, 0.42, 0.12, 0.04), [0, 2.21, 0.45]);
  b.add(
    'enemyGlow',
    lathe(
      [
        [0.07, 0],
        [0.06, 0.03],
        [0.03, 0.045],
      ],
      6,
    ),
    [0, 2.27, 0.505],
    ALONG_Z,
  );
  b.add('enemyGlow', box(0.05, 0.13, 0.03, 0.01), [0, 2.1, 0.51]);

  // Głowa: hełm z klinowym daszkiem, ciemna wnęka szyby i żuchwa z kratą.
  b.add(
    'enemy',
    loft(
      [
        [-0.26, 0.15, 0.1, 2.72],
        [-0.12, 0.29, 0.17, 2.74],
        [0.14, 0.33, 0.185, 2.745],
        [0.34, 0.31, 0.15, 2.755],
        [0.42, 0.27, 0.1, 2.78],
      ],
      12,
      3.6,
    ),
  );
  b.add('enemyDark', box(0.6, 0.27, 0.2, 0.05), [0, 2.67, 0.34]);
  for (const s of SIDES) {
    b.add(
      'enemy',
      plate(
        [
          [s * 0.0, 0.035],
          [s * 0.37, 0.095],
          [s * 0.37, 0.02],
          [s * 0.0, -0.05],
        ],
        0.17,
        0.02,
      ),
      [0, 2.79, 0.44],
      [0, s * 0.24, 0],
    );
    // Policzek hełmu i antena-róg.
    b.add(
      'enemy',
      plate(
        [
          [-0.2, 0.1],
          [-0.15, -0.12],
          [0.1, -0.2],
          [0.2, -0.1],
          [0.12, 0.1],
        ],
        0.06,
        0.02,
      ),
      [s * 0.335, 2.66, 0.24],
      [0, s * 0.08 - Math.PI / 2, 0],
    );
    b.add('enemyDark', box(0.045, 0.1, 0.04, 0.012), [s * 0.08, 2.56, 0.45]);
  }
  b.add(
    'helixShell',
    plate(
      [
        [-0.3, 0],
        [-0.16, 0.13],
        [0.16, 0.055],
        [0.34, 0],
      ],
      0.07,
      0.02,
    ),
    [0, 2.91, 0.04],
    [0, -Math.PI / 2, 0],
  );

  // Barki: grafitowy przegub, na nim dwie zachodzące lamy; lewy niższy, bo dźwiga wyrzutnię.
  for (const s of SIDES) {
    b.add(
      'enemyDark',
      lathe(
        [
          [0.12, -0.2],
          [0.19, -0.14],
          [0.19, 0.14],
          [0.12, 0.2],
        ],
        10,
      ),
      [s * 0.72, 2.2, 0],
      ALONG_X,
    );
    const top = s > 0 ? 2.3 : 2.2;
    b.add(
      'enemy',
      tower(
        [
          [-0.17, 0.2, 0.29],
          [-0.04, 0.27, 0.37],
          [0.09, 0.25, 0.34],
          [0.17, 0.13, 0.22],
        ],
        8,
        4.5,
      ),
      [s * 0.88, top, 0],
      [0, 0, -s * 0.22],
    );
    // Niższa lama zachodzi pod kapę i osłania ramię.
    b.add(
      'enemy',
      plate(
        [
          [-0.3, 0.16],
          [-0.34, -0.04],
          [-0.2, -0.2],
          [0.2, -0.2],
          [0.34, -0.04],
          [0.3, 0.16],
        ],
        0.07,
        0.025,
      ),
      [s * 1.07, top - 0.2, 0],
      [s * 0.12, -Math.PI / 2, 0],
    );
  }
  b.add(
    'helixShell',
    box(0.055, 0.02, 0.46, 0.008),
    [0.93, 2.462, 0],
    [0, 0, -0.42],
  );

  // Prawe ramię z obrotowym działkiem: wylot w punkcie `muzzle` z danych.
  b.add(
    'enemyDark',
    tower(
      [
        [1.72, 0.12, 0.14, 0.03],
        [1.95, 0.13, 0.14],
        [2.2, 0.11, 0.12],
      ],
      8,
      3,
    ),
    [0.86, 0, 0],
  );
  b.add(
    'enemy',
    loft(
      [
        [-0.2, 0.1, 0.12],
        [-0.1, 0.17, 0.19],
        [0.48, 0.16, 0.18],
        [0.66, 0.11, 0.12],
      ],
      8,
      4.5,
    ),
    [0.86, 1.75, 0.2],
  );
  b.add('helixShell', box(0.02, 0.06, 0.42, 0.008), [1.027, 1.79, 0.36]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TWO_PI;
    b.add(
      'enemyDark',
      tube(
        [
          [0.86 + 0.06 * Math.sin(a), 1.75 + 0.06 * Math.cos(a), 0.8],
          [0.86 + 0.06 * Math.sin(a), 1.75 + 0.06 * Math.cos(a), 1.63],
        ],
        [0.024, 0.024],
        5,
      ),
    );
  }
  for (const z of [0.95, 1.26, 1.56])
    b.add(
      'enemyDark',
      lathe(
        [
          [0.085, -0.025],
          [0.1, -0.012],
          [0.1, 0.012],
          [0.085, 0.025],
        ],
        10,
      ),
      [0.86, 1.75, z],
      ALONG_Z,
    );
  b.add(
    'enemyGlow',
    lathe(
      [
        [0.03, 0],
        [0.024, 0.025],
      ],
      6,
    ),
    [0.86, 1.75, 1.585],
    ALONG_Z,
  );
  // Taśma z plecaka do działka.
  b.add(
    'enemyDark',
    tube(
      [
        [0.4, 1.98, -0.46],
        [0.8, 1.74, -0.5],
        [1.0, 1.6, -0.22],
        [0.96, 1.63, 0.12],
      ],
      [0.07, 0.065, 0.06, 0.055],
      6,
    ),
  );

  // Lewe ramię: przedramię z trójpalczastym chwytakiem.
  b.add(
    'enemyDark',
    tower(
      [
        [1.7, 0.12, 0.13, 0.02],
        [1.95, 0.12, 0.13],
        [2.16, 0.1, 0.11],
      ],
      8,
      3,
    ),
    [-0.88, 0, 0],
  );
  b.add(
    'enemy',
    loft(
      [
        [-0.17, 0.1, 0.12],
        [-0.06, 0.17, 0.19],
        [0.34, 0.15, 0.165],
        [0.46, 0.1, 0.11],
      ],
      8,
      4.5,
    ),
    [-0.88, 1.68, 0.06],
    [0.62, 0, 0],
  );
  for (const [x, y, bend] of [
    [-0.96, 1.42, -0.02],
    [-0.8, 1.42, 0.02],
    [-0.88, 1.31, 0],
  ] as const)
    b.add(
      'enemyDark',
      tube(
        [
          [x, y, 0.4],
          [x - bend * -2, y - 0.09, 0.57],
          [x + bend, y - 0.2, 0.62],
          [x + bend * 2, y - 0.28, 0.56],
        ],
        [0.05, 0.045, 0.03, 0.004],
        5,
      ),
    );

  // Kominy wydechu nad chłodnicami.
  for (const s of SIDES) {
    b.add(
      'enemyDark',
      tube(
        [
          [s * 0.13, 2.42, -0.45],
          [s * 0.17, 2.72, -0.5],
          [s * 0.22, 2.98, -0.62],
        ],
        [0.075, 0.07, 0.06],
        8,
      ),
    );
    b.add(
      'enemy',
      hoop(
        [
          [0.055, 0],
          [0.095, 0.02],
          [0.09, 0.12],
          [0.055, 0.12],
        ],
        8,
      ),
      [s * 0.187, 2.8, -0.535],
      [-0.42, 0, -s * 0.18],
    );
  }
}

/** Wyrzutnia: skrzynia z fazą, trzy lufy z głowicami rakiet; oś obrotu w kołysce na barku. */
function mechPod(b: Blueprint): void {
  b.add(
    'enemy',
    loft(
      [
        [-0.2, 0.15, 0.1],
        [-0.1, 0.24, 0.17],
        [0.6, 0.25, 0.175],
        [0.7, 0.225, 0.15],
      ],
      8,
      7,
    ),
  );
  for (const x of [-0.14, 0, 0.14]) {
    b.add(
      'enemyDark',
      hoop(
        [
          [0.045, 0.66],
          [0.068, 0.66],
          [0.068, 0.84],
          [0.045, 0.84],
        ],
        8,
      ),
      [x, 0, 0],
      ALONG_Z,
    );
    b.add(
      'enemyGlow',
      lathe(
        [
          [0.044, 0.7],
          [0.04, 0.78],
          [0.012, 0.86],
        ],
        7,
      ),
      [x, 0, 0],
      ALONG_Z,
    );
  }
  b.add('enemyGlow', box(0.32, 0.02, 0.05, 0.008), [0, 0.18, 0.1]);
  b.add('enemyDark', box(0.2, 0.2, 0.26, 0.04), [0, -0.2, 0.02]);
  for (const s of SIDES) {
    b.add(
      'enemyDark',
      lathe(
        [
          [0.05, -0.03],
          [0.09, -0.015],
          [0.09, 0.03],
        ],
        8,
      ),
      [s * 0.25, 0, 0.02],
      ALONG_X,
    );
    b.add('helixShell', box(0.02, 0.05, 0.4, 0.008), [s * 0.249, 0.05, 0.38]);
  }
  // Osłona termiczna nad wylotami.
  b.add(
    'enemy',
    plate(
      [
        [-0.25, -0.12],
        [0.25, -0.12],
        [0.19, 0.14],
        [-0.19, 0.14],
      ],
      0.05,
      0.018,
    ),
    [0, 0.18, 0.66],
    [Math.PI / 2 - 0.12, 0, 0],
  );
}

function mechRadiator(b: Blueprint): void {
  b.add(
    'enemyDark',
    hoop(
      [
        [0.29, -0.16],
        [0.34, -0.15],
        [0.36, -0.08],
        [0.34, 0.16],
        [0.29, 0.16],
      ],
      16,
    ),
    [0, 0, 0],
    ALONG_Z,
  );
  // Stelaż do bioder: gdy przegrzany mech pochyla tułów, chłodnice zostają na nim.
  for (const x of [-0.09, 0.09])
    b.add(
      'enemyDark',
      tube(
        [
          [x, -0.24, 0.08],
          [x, -0.48, 0.16],
          [x * 0.6, -0.8, 0.44],
        ],
        [0.05, 0.05, 0.04],
        6,
      ),
    );
  b.add('enemyDark', box(0.3, 0.09, 0.1, 0.025), [0, -0.46, 0.15]);
  // Krata z trzech prętów i cztery śruby kołnierza.
  for (const x of [-0.15, 0.15])
    b.add('enemyDark', box(0.028, 0.52, 0.03, 0.01), [x, 0, -0.165]);
  b.add('enemyDark', box(0.6, 0.028, 0.03, 0.01), [0, 0, -0.165]);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TWO_PI;
    b.add('enemyDark', box(0.09, 0.07, 0.14, 0.02), [
      0.36 * Math.sin(a),
      0.36 * Math.cos(a),
      0,
    ]);
  }
}

function mechThigh(b: Blueprint): void {
  b.add(
    'enemyDark',
    tower(
      [
        [0, 0.1, 0.11],
        [MECH_THIGH_M, 0.1, 0.11],
      ],
      8,
      3,
    ),
  );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.1, -0.2],
        [0.15, -0.16],
        [0.15, 0.16],
        [0.1, 0.2],
      ],
      10,
    ),
    [0, MECH_THIGH_M, 0],
    ALONG_X,
  );
  for (const s of SIDES)
    b.add(
      'enemyDark',
      tube(
        [
          [s * 0.085, 0.1, -0.2],
          [s * 0.085, 0.45, -0.205],
          [s * 0.085, 0.46, -0.2],
          [s * 0.085, 0.86, -0.13],
        ],
        [0.042, 0.042, 0.024, 0.024],
        6,
      ),
    );
  b.add(
    'enemy',
    tower(
      [
        [0.06, 0.13, 0.13, 0.03],
        [0.17, 0.2, 0.2, 0.04],
        [0.52, 0.18, 0.19, 0.05],
        [0.74, 0.12, 0.12, 0.05],
      ],
      8,
      5,
    ),
  );
  b.add(
    'enemy',
    plate(
      [
        [-0.12, -0.2],
        [0.12, -0.2],
        [0.15, 0.1],
        [0, 0.24],
        [-0.15, 0.1],
      ],
      0.07,
      0.025,
    ),
    [0, 0.36, 0.245],
    [0.03, 0, 0],
  );
}

function mechShin(b: Blueprint): void {
  b.add(
    'enemyDark',
    tower(
      [
        [0, 0.09, 0.1],
        [0.5, 0.09, 0.1],
        [MECH_SHIN_M, 0.075, 0.08],
      ],
      8,
      3,
    ),
  );
  b.add(
    'enemyDark',
    lathe(
      [
        [0.08, -0.17],
        [0.115, -0.13],
        [0.115, 0.13],
        [0.08, 0.17],
      ],
      10,
    ),
    [0, 0.93, 0],
    ALONG_X,
  );
  for (const s of SIDES)
    b.add(
      'enemyDark',
      tube(
        [
          [s * 0.08, 0.12, -0.17],
          [s * 0.08, 0.5, -0.19],
          [s * 0.08, 0.51, -0.18],
          [s * 0.08, 0.9, -0.1],
        ],
        [0.045, 0.045, 0.026, 0.026],
        6,
      ),
    );
  // Nagolennik z kłem nad kolanem.
  b.add(
    'enemy',
    tower(
      [
        [-0.24, 0.05, 0.03, 0.21],
        [-0.08, 0.15, 0.08, 0.17],
        [0.1, 0.2, 0.15, 0.1],
        [0.46, 0.17, 0.15, 0.06],
        [0.8, 0.12, 0.1, 0.06],
      ],
      8,
      4.5,
    ),
  );
  b.add(
    'enemy',
    plate(
      [
        [-0.06, -0.28],
        [0.06, -0.28],
        [0.09, 0.12],
        [0, 0.26],
        [-0.09, 0.12],
      ],
      0.06,
      0.022,
    ),
    [0, 0.4, 0.225],
    [0.09, 0, 0],
  );
}

/** Stopa: dwa palce z przodu, ostroga z tyłu i podbicie. */
function mechFoot(b: Blueprint): void {
  for (const s of SIDES)
    b.add(
      'enemy',
      loft(
        [
          [-0.14, 0.09, 0.08, -0.04],
          [0.12, 0.115, 0.085, -0.045],
          [0.36, 0.085, 0.055, -0.075],
          [0.47, 0.045, 0.025, -0.1],
        ],
        8,
        4.5,
      ),
      [s * 0.125, 0, 0],
      [0, s * 0.14, 0],
    );
  b.add(
    'enemy',
    loft(
      [
        [-0.44, 0.05, 0.03, -0.1],
        [-0.34, 0.085, 0.05, -0.08],
        [-0.08, 0.13, 0.08, -0.045],
      ],
      8,
      4.5,
    ),
  );
  b.add(
    'enemy',
    tower(
      [
        [-0.09, 0.19, 0.2],
        [0.02, 0.17, 0.17, -0.02],
        [0.12, 0.1, 0.1, -0.06],
      ],
      8,
      4,
    ),
  );
}

/**
 * Mech-strażnik (B-Z18): dwunożny, ~3 m. Czerwony pancerz na grafitowej ramie z białymi pasami Orbisu,
 * hełm z klinową szybą, obrotowe działko w prawej ręce, wyrzutnia rakiet na lewym barku (unosi się przy
 * zapowiedzi salwy), dwie chłodnice z wentylatorami na plecach — świecą rozgrzane, po zniszczeniu gasną
 * i czernieją. Przegrzany mech klęka (pochył tułowia) i dymi. Bryły z warsztatu powyżej, bez szkieletu.
 */
export class SentinelMechView {
  readonly root = new Group();
  private readonly inner = new Group();
  private readonly body = new Group();
  private readonly torso = new Group();
  private readonly pod = new Group();
  private readonly parts = new Parts();
  private readonly legs: {
    hip: Vector3;
    rest: Vector3;
    phase: number;
    thigh: Object3D;
    shin: Object3D;
    foot: Object3D;
  }[] = [];
  private readonly radiators: {
    group: Group;
    blades: Mesh;
    glow: Mesh;
    material: MeshBasicMaterial;
    halo: Mesh;
  }[] = [];
  private readonly visor: Mesh;
  private readonly laser?: AimLaser;
  private spin = 0;
  private readonly cool = new Color(0x3a1408);
  private readonly hot = new Color(0xff6a2c);

  constructor(private readonly enemy: Enemy) {
    const p = this.parts;
    this.root.add(this.inner);
    this.inner.add(this.body);
    this.body.add(this.torso);
    mount('mech:pelvis', this.body, mechPelvis);
    mount('mech:torso', this.torso, mechTorso);
    [this.visor] = mount(
      'mech:visor',
      this.torso,
      (b) => {
        for (const s of SIDES)
          b.add(
            'enemyGlow',
            plate(
              [
                [s * 0.015, 0.005],
                [s * 0.27, 0.06],
                [s * 0.25, -0.035],
                [s * 0.015, -0.075],
              ],
              0.05,
              0.012,
            ),
            [0, 0, 0],
            [0, s * 0.2, 0],
          );
      },
      { name: 'cockpit' },
    ) as [Mesh];
    this.visor.position.set(0, 2.7, 0.45);
    this.torso.add(this.pod);
    this.pod.position.set(-0.9, 2.62, 0.05);
    mount('mech:pod', this.pod, mechPod);
    // Plecy: dwie chłodnice (obudowa, obrotowy wentylator, rozżarzony dysk).
    const points = enemy.definition.radiators?.points ?? [];
    for (const point of points) {
      const group = new Group();
      group.position.set(point.x, point.y, point.z);
      this.body.add(group);
      mount('mech:radiator', group, mechRadiator, { name: 'radiatorHousing' });
      const material = p.basic(0x3a1408);
      const glow = p.glow(
        new CylinderGeometry(0.29, 0.29, 0.04, 14),
        material,
        group,
        [0, 0, -0.05],
        [Math.PI / 2, 0, 0],
      );
      const [blades] = mount(
        'mech:fan',
        group,
        (b) => b.add('enemy', propeller(0.27, 6), [0, 0, 0], ALONG_Z),
        { name: 'fan' },
      ) as [Mesh];
      blades.position.z = -0.1;
      const halo = p.glow(
        new TorusGeometry(0.36, 0.03, 4, 18),
        p.basic(0xff7a38, 0.6, true),
        group,
        [0, 0, -0.04],
      );
      this.radiators.push({ group, blades, glow, material, halo });
    }
    // Nogi: dwa człony (udo, goleń) i stopa.
    for (const [x, phase] of [
      [1, 0],
      [-1, Math.PI],
    ] as const)
      this.legs.push({
        hip: new Vector3(x * 0.42, 1.38, 0),
        rest: new Vector3(x * 0.48, 0.08, 0),
        phase,
        thigh: joint('mech:thigh', this.body, mechThigh, MECH_THIGH_M),
        shin: joint('mech:shin', this.body, mechShin, MECH_SHIN_M),
        foot: joint('mech:foot', this.body, mechFoot),
      });
    if (enemy.definition.laserSight) {
      this.laser = new AimLaser(enemy, 0.02);
      this.root.add(this.laser.mesh);
    }
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const { enemy } = this;
    const b = enemy.current;
    interpolate(enemy, alpha, this.root);
    const phase = walkPhase(enemy, alpha, 2.4);
    const moving = Math.min(1, b.speed / 1.2);
    const machine = b.machine?.radiators;
    const overheated = (machine?.overheatS ?? 0) > 0;
    // Przegrzany mech klęka: tułów pochyla się do przodu, ciało opada.
    const kneel = overheated ? 1 : 0;
    this.body.position.y =
      Math.abs(Math.sin(phase)) * 0.05 * moving - 0.22 * kneel;
    this.torso.rotation.x = 0.28 * kneel;
    for (const leg of this.legs) {
      const foot = leg.rest.clone();
      foot.z += Math.sin(phase + leg.phase) * 0.5 * moving;
      foot.y += Math.max(0, Math.cos(phase + leg.phase)) * 0.28 * moving;
      if (kneel) foot.z += leg.rest.x > 0 ? 0.35 : -0.15;
      const hip = leg.hip.clone();
      const front = new Vector3(0, 0, 1);
      const knee = kneeOf(hip, foot, MECH_THIGH_M, MECH_SHIN_M, front);
      stretch(leg.thigh, hip, knee, front);
      stretch(leg.shin, knee, foot, front);
      leg.foot.position.set(foot.x, foot.y + 0.05, foot.z + 0.1);
    }
    const salvo = machine?.salvo ?? false;
    this.pod.rotation.x = lerp(this.pod.rotation.x, salvo ? -0.55 : 0, 0.2);
    this.visor.scale.y = b.state === 'aim' ? 1.5 : 1;
    const heat = machine?.heat ?? 0;
    this.spin += frameDt * (2 + heat * 14);
    for (const [index, radiator] of this.radiators.entries()) {
      const alive = machine?.alive[index] ?? true;
      radiator.blades.visible = alive;
      radiator.halo.visible = alive && heat > 0.5;
      radiator.blades.rotation.z = this.spin * (index % 2 ? 1 : -1);
      radiator.material.color.copy(
        alive ? this.cool.clone().lerp(this.hot, heat) : new Color(0x0c0806),
      );
      radiator.glow.scale.setScalar(alive ? 1 : 0.8);
    }
    this.laser?.render(this.root);
    collapse(enemy, this.root, this.inner);
  }

  dispose(): void {
    this.laser?.dispose();
    this.root.removeFromParent();
    this.root.clear();
    this.parts.dispose();
  }
}

function laserBase(height: number): (b: Blueprint) => void {
  const neck = height - 0.44;
  return (b) => {
    b.add(
      'enemyDark',
      lathe(
        [
          [0.27, 0],
          [0.27, 0.05],
          [0.16, 0.11],
          [0.12, 0.2],
          [0.12, neck - 0.16],
          [0.21, neck - 0.08],
          [0.21, neck],
          [0.15, neck + 0.05],
        ],
        12,
      ),
    );
    b.add(
      'enemy',
      hoop(
        [
          [0.115, 0.22],
          [0.165, 0.24],
          [0.165, 0.36],
          [0.115, 0.38],
        ],
        12,
      ),
    );
    b.add(
      'enemy',
      hoop(
        [
          [0.2, neck - 0.07],
          [0.245, neck - 0.045],
          [0.2, neck - 0.02],
        ],
        14,
      ),
    );
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * TWO_PI + Math.PI / 6;
      const [x, z] = [Math.sin(angle), Math.cos(angle)];
      const on = (r: number, y: number): Vec => [x * r, y, z * r];
      // Noga: grafitowy łuk, biała osłona uda i goleni, talerz stopy.
      b.add(
        'enemyDark',
        tube(
          [
            on(0.08, neck - 0.12),
            on(0.4, neck - 0.1),
            on(0.6, neck * 0.45),
            on(0.68, 0.04),
          ],
          [0.05, 0.05, 0.04, 0.032],
          7,
        ),
      );
      b.add(
        'helixShell',
        tube(
          [
            on(0.2, neck - 0.08),
            on(0.3, neck - 0.06),
            on(0.43, neck - 0.09),
            on(0.5, neck - 0.2),
          ],
          [0.045, 0.075, 0.08, 0.05],
          8,
        ),
      );
      b.add(
        'helixShell',
        tube(
          [
            on(0.54, neck * 0.62),
            on(0.6, neck * 0.5),
            on(0.65, neck * 0.24),
            on(0.67, neck * 0.17),
          ],
          [0.04, 0.066, 0.055, 0.034],
          8,
        ),
      );
      b.add(
        'enemyDark',
        lathe(
          [
            [0.11, 0],
            [0.11, 0.022],
            [0.06, 0.05],
            [0.04, 0.09],
          ],
          8,
        ),
        on(0.685, 0),
      );
    }
  };
}

/** Głowica: grafitowa kula w białych płatach, czerwone powieki nad soczewką, chłodnica z tyłu. */
function laserHead(b: Blueprint): void {
  const rows = 7;
  b.add(
    'enemyDark',
    lathe(
      Array.from({ length: rows + 1 }, (_, i) => {
        const a = (i / rows) * Math.PI;
        return [
          Math.max(0.38 * Math.sin(a), 0.02),
          -0.38 * Math.cos(a),
        ] as const;
      }),
      14,
    ),
    [0, 0, -0.04],
    ALONG_Z,
  );
  /** Punkt kuli: `polar` od osi soczewki (+Z), `around` od góry. */
  const globe =
    (r: number, polar: [number, number], around: [number, number]) =>
    (u: number, v: number): Vec => {
      const t = polar[0] + (polar[1] - polar[0]) * v;
      const a = around[0] + (around[1] - around[0]) * u;
      return [
        r * Math.sin(t) * Math.sin(a),
        r * Math.sin(t) * Math.cos(a),
        r * Math.cos(t) - 0.04,
      ];
    };
  const core: Vec = [0, 0, -0.04];
  for (let i = 0; i < 6; i++) {
    const mid = (i / 6) * TWO_PI;
    b.add(
      'helixShell',
      patch(
        globe(0.42, [0.86, 2.02], [mid - 0.47, mid + 0.47]),
        core,
        4,
        4,
        0.045,
      ),
    );
  }
  for (let i = 0; i < 3; i++) {
    const mid = ((i + 0.5) / 3) * TWO_PI;
    b.add(
      'enemy',
      patch(
        globe(0.41, [2.1, 2.72], [mid - 0.92, mid + 0.92]),
        core,
        4,
        2,
        0.04,
      ),
    );
  }
  // Powieki: górna szersza i niżej opuszczona, więc oko patrzy spode łba.
  b.add(
    'enemy',
    patch(globe(0.462, [0.56, 1.02], [-1.25, 1.25]), core, 8, 2, 0.05),
  );
  b.add(
    'enemy',
    patch(
      globe(0.45, [0.68, 0.98], [Math.PI - 0.8, Math.PI + 0.8]),
      core,
      5,
      1,
      0.04,
    ),
  );
  b.add(
    'enemyDark',
    hoop(
      [
        [0.225, 0.24],
        [0.33, 0.21],
        [0.35, 0.27],
        [0.315, 0.35],
        [0.24, 0.335],
      ],
      18,
    ),
    [0, 0, 0],
    ALONG_Z,
  );
  // Zatrzaski spinające białe płaty na szwach.
  for (let i = 0; i < 6; i++) {
    const seam = ((i + 0.5) / 6) * TWO_PI;
    b.add(
      'enemyDark',
      box(0.05, 0.035, 0.16, 0.01),
      globe(0.43, [1.45, 1.45], [seam, seam])(0, 0),
      [0, 0, -seam],
    );
  }
  // Czopy obrotu po bokach i grzebień czujnika.
  for (const s of SIDES) {
    b.add(
      'enemyDark',
      lathe(
        [
          [0.13, 0.33],
          [0.15, 0.37],
          [0.15, 0.42],
          [0.1, 0.45],
        ],
        10,
      ),
      [0, 0, -0.04],
      [0, 0, (-s * Math.PI) / 2],
    );
    b.add(
      'enemy',
      lathe(
        [
          [0.07, 0.44],
          [0.07, 0.465],
          [0.04, 0.48],
        ],
        8,
      ),
      [0, 0, -0.04],
      [0, 0, (-s * Math.PI) / 2],
    );
  }
  b.add(
    'enemy',
    plate(
      [
        [-0.26, 0],
        [-0.2, 0.13],
        [0.06, 0.09],
        [0.2, 0],
      ],
      0.045,
      0.014,
    ),
    [0, 0.375, -0.08],
    [0, -Math.PI / 2, 0],
  );
  for (const x of [-0.12, -0.04, 0.04, 0.12])
    b.add('enemyDark', box(0.028, 0.3 - Math.abs(x) * 0.7, 0.12, 0.01), [
      x,
      0,
      -0.44,
    ]);
}

/**
 * Wieżyczka laserowa (B-Z18): trzy nogi (stanowisko stałe) albo podwozie z modelu `enemy_laser_rover`
 * (`drive`), kolumna i kula w białych płatach Helixy z dużą soczewką pod czerwoną powieką. Głowica obraca się
 * wraz z kierunkiem wiązki. Zapowiedź to cienka czerwona linia, wiązka — jasny walec (rdzeń i poświata)
 * na wysokości soczewki, do pierwszej przeszkody; soczewka rozżarza się z nagrzaniem i stygnie w przerwie.
 */
export class LaserTurretView {
  readonly root = new Group();
  private readonly parts = new Parts();
  private readonly head = new Group();
  private readonly beam = new Group();
  private readonly core: Mesh;
  private readonly aura: Mesh;
  private readonly line: Mesh;
  private readonly lensMaterial: MeshBasicMaterial;
  private readonly ringMaterial: MeshBasicMaterial;
  private readonly cool = new Color(0x2a0c08);
  private readonly hot = new Color(0xff5030);
  private readonly lensZ = 0.36;
  /** Nogi, kolumna i kopuła z prymitywów; znikają po wczytaniu modelu z podwoziem. */
  private readonly stand: Object3D[] = [];
  private chassis: RoverChassis | null = null;
  private disposed = false;
  /** Model jest już na miejscu albo go nie będzie. */
  readonly loaded: Promise<void> = Promise.resolve();

  constructor(
    private readonly enemy: EnemyVisual,
    loadModels = true,
  ) {
    const p = this.parts;
    const def = enemy.definition;
    const height = def.beam?.heightM ?? 1.1;
    this.root.add(this.head);
    this.stand.push(
      ...mount(`laser:base:${height}`, this.root, laserBase(height)),
    );
    // Głowica: kula, powieki i soczewka (+Z).
    this.head.position.y = height;
    this.stand.push(...mount('laser:head', this.head, laserHead));
    this.ringMaterial = p.basic(0x2a0c08);
    p.glow(
      new TorusGeometry(0.29, 0.035, 6, 22),
      this.ringMaterial,
      this.head,
      [0, 0, this.lensZ - 0.02],
    );
    this.lensMaterial = p.basic(0x2a0c08);
    p.glow(
      new CylinderGeometry(0.22, 0.2, 0.06, 18),
      this.lensMaterial,
      this.head,
      [0, 0, this.lensZ - 0.01],
      [Math.PI / 2, 0, 0],
    );
    // Wiązka: walec jednostkowy wzdłuż +Z, skalowany długością i grubością.
    this.head.add(this.beam);
    this.beam.position.z = this.lensZ;
    this.beam.rotation.x = Math.PI / 2;
    const radius = def.beam?.radiusM ?? 0.05;
    this.core = p.glow(
      new CylinderGeometry(radius * 0.5, radius * 0.5, 1, 8, 1, true),
      p.basic(0xfff0e6, 1),
      this.beam,
    );
    this.aura = p.glow(
      new CylinderGeometry(radius * 1.7, radius * 1.7, 1, 10, 1, true),
      p.basic(0xff2418, 0.55, true),
      this.beam,
    );
    this.line = p.glow(
      new CylinderGeometry(0.012, 0.012, 1, 5, 1, true),
      p.basic(0xff3a2a, 0.8),
      this.beam,
    );
    for (const mesh of [this.core, this.aura, this.line]) mesh.visible = false;
    if (loadModels && def.drive && def.model)
      this.loaded = loadEnemyModel(def.model).then((source) => {
        if (source && !this.disposed) this.useRover(source.clone(true), height);
      });
  }

  private useRover(model: Object3D, height: number): void {
    const head = model.getObjectByName('turret_head');
    const chassis = RoverChassis.from(
      model,
      this.enemy.definition.drive!.wheelRadiusM,
    );
    if (!head || !chassis) return;
    for (const part of this.stand) part.removeFromParent();
    this.chassis = chassis;
    this.root.add(chassis.root);
    // Soczewka i wiązka zostają z kodu; bryła głowicy ma pivot na ziemi, a ten widok na wysokości soczewki.
    head.position.y = -height;
    this.head.add(head);
    chassis.headMount.add(this.head);
  }

  render(alpha: number): void {
    const { enemy } = this;
    const b = enemy.current;
    const a = enemy.previous;
    const t = Math.max(0, Math.min(1, alpha));
    this.root.position.set(
      lerp(a.position.x, b.position.x, t),
      lerp(a.position.y, b.position.y, t),
      lerp(a.position.z, b.position.z, t),
    );
    const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    const yaw = a.yaw + delta * t;
    if (this.chassis && b.chassis)
      this.chassis.render(a.chassis ?? b.chassis, b.chassis, t, this.head, yaw);
    else this.head.rotation.y = yaw;
    this.root.visible = !enemy.removed;
    const beam = b.machine?.beam;
    const length = Math.max(0.1, (beam?.lengthM ?? 0) - this.lensZ);
    const on = beam?.on ?? false;
    const warning = beam?.warning ?? false;
    const flicker = on ? 0.9 + Math.sin(b.stateTimeS * 90) * 0.1 : 1;
    this.core.visible = on;
    this.aura.visible = on;
    this.line.visible = warning;
    for (const mesh of [this.core, this.aura, this.line]) {
      mesh.scale.y = length;
      mesh.position.y = length / 2;
    }
    this.aura.scale.x = this.aura.scale.z = flicker;
    const heat = beam?.heat ?? 0;
    const glow = this.cool.clone().lerp(this.hot, on || warning ? 1 : heat);
    this.lensMaterial.color.copy(glow);
    this.ringMaterial.color.copy(glow);
    if (enemy.dormant)
      for (const material of [this.lensMaterial, this.ringMaterial])
        material.color.setHex(0x1a1416);
  }

  dispose(): void {
    this.disposed = true;
    this.root.removeFromParent();
    this.root.clear();
    this.parts.dispose();
  }
}
