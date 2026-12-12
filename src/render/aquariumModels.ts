import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AquariumShoal } from '../world/aquariumSchema';

type Vec2 = [x: number, y: number];
type Ring = [x: number, y: number, height: number, width: number];
type WingSlice = [span: number, x: number, halfWidth: number, rise: number];

const MILK = '#f4efe0';
const IVORY = '#e2d5b5';
const INK = '#152033';
const NAVY = '#22334f';
const SLATE = '#3d536d';
const STEEL = '#658cac';
const SILVER = '#a8bdd0';
const AMBER = '#d2ad64';
const VIOLET = '#8a79ba';
const SEA_GREEN = '#28634e';
const SAGE = '#789b70';

/** Wspólna geometria z kolorami wierzchołków: cały gatunek = jeden InstancedMesh. */
export class AquariumModel {
  private readonly parts: BufferGeometry[] = [];

  constructor(private readonly withSway = false) {}

  add(
    geometry: BufferGeometry,
    color: string,
    x = 0,
    y = 0,
    z = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    rz = 0,
    swayFn?: (vx: number, vy: number, vz: number) => number,
  ): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    g.deleteAttribute('uv');
    g.applyMatrix4(new Matrix4().makeScale(sx, sy, sz));
    if (rz !== 0) g.applyMatrix4(new Matrix4().makeRotationZ(rz));
    g.translate(x, y, z);
    if (!g.hasAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    if (!g.hasAttribute('color')) {
      const colors = new Float32Array(pos.count * 3);
      const c = new Color(color);
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    }
    if (this.withSway && !g.hasAttribute('aquariumSway')) {
      const sway = new Float32Array(pos.count);
      if (swayFn) {
        for (let i = 0; i < pos.count; i++) {
          sway[i] = swayFn(pos.getX(i), pos.getY(i), pos.getZ(i));
        }
      }
      g.setAttribute('aquariumSway', new Float32BufferAttribute(sway, 1));
    }
    this.parts.push(g);
  }

  ellipsoid(
    color: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rz = 0,
    tiny = false,
  ): void {
    const small = Math.min(sx, sy, sz) < 0.045;
    this.add(
      // Oczy i polipy poniżej 2 cm: dwudziestościan zamiast sfery.
      tiny || Math.max(sx, sy, sz) < 0.02
        ? new IcosahedronGeometry(1, 0)
        : new SphereGeometry(1, small ? 8 : 14, small ? 5 : 9),
      color,
      x,
      y,
      z,
      sx,
      sy,
      sz,
      rz,
    );
  }

  /** Zamknięta trójwymiarowa płetwa o gładkim obrysie i rzeczywistej grubości w osi Z. */
  finPoly(
    color: string | ((x: number, y: number) => string),
    contour: readonly Vec2[],
    thickness = 0.014,
  ): void {
    const pts = [...contour];
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      area += a[0] * b[1] - b[0] * a[1];
    }
    if (area < 0) pts.reverse();
    let cx = 0;
    let cy = 0;
    for (const [px, py] of pts) {
      cx += px;
      cy += py;
    }
    cx /= pts.length;
    cy /= pts.length;

    const positions: number[] = [];
    const colors: number[] = [];
    const pickColor = (px: number, py: number) =>
      new Color(typeof color === 'function' ? color(px, py) : color);
    const pushVert = (px: number, py: number, pz: number) => {
      positions.push(px, py, pz);
      const c = pickColor(px, py);
      colors.push(c.r, c.g, c.b);
    };
    const rimZ = thickness * 0.22;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      // Prawa strona (+Z)
      pushVert(cx, cy, thickness);
      pushVert(a[0], a[1], rimZ);
      pushVert(b[0], b[1], rimZ);
      // Lewa strona (-Z)
      pushVert(cx, cy, -thickness);
      pushVert(b[0], b[1], -rimZ);
      pushVert(a[0], a[1], -rimZ);
      // Krawędź obwodu
      pushVert(a[0], a[1], -rimZ);
      pushVert(b[0], b[1], -rimZ);
      pushVert(b[0], b[1], rimZ);
      pushVert(a[0], a[1], -rimZ);
      pushVert(b[0], b[1], rimZ);
      pushVert(a[0], a[1], rimZ);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    this.add(g, typeof color === 'string' ? color : MILK);
  }

  finish(normalize = true): BufferGeometry {
    const geometry = mergeGeometries(this.parts)!;
    this.parts.forEach((g) => g.dispose());
    if (normalize) {
      const pos = geometry.getAttribute('position');
      let maxRadius = 1e-4;
      for (let i = 0; i < pos.count; i++) {
        const d = Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i));
        if (d > maxRadius) maxRadius = d;
      }
      // Rezerwa > 0,25 promienia na deformację płetw i ciała w shaderze.
      const s = 0.72 / maxRadius;
      geometry.scale(s, s, s);
    }
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function body(
  m: AquariumModel,
  rings: readonly Ring[],
  sides: number,
  pigment: (x: number, up: number, sideAbs: number) => string,
): void {
  const pos: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const [k, [x, y, h, w]] of rings.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides;
      const up = Math.sin(a);
      const lat = Math.cos(a);
      pos.push(x, y + h * up, w * lat);
      const c = new Color(pigment(x, up, Math.abs(lat)));
      colors.push(c.r, c.g, c.b);
      if (k > 0) {
        const prev = (k - 1) * sides + j;
        const next = (k - 1) * sides + ((j + 1) % sides);
        indices.push(prev, prev + sides, next, next, prev + sides, next + sides);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  m.add(g, MILK);
}

function tube(
  m: AquariumModel,
  color: string,
  coords: readonly number[][],
  radius: number,
  segments = 8,
  radialSegments = 5,
  swayFn?: (vx: number, vy: number, vz: number) => number,
): void {
  const curve = new CatmullRomCurve3(
    coords.map((p) => new Vector3(p[0], p[1], p[2])),
  );
  m.add(
    new TubeGeometry(curve, segments, radius, radialSegments, false),
    color,
    0,
    0,
    0,
    1,
    1,
    1,
    0,
    swayFn,
  );
}

function eyes(
  m: AquariumModel,
  x: number,
  y: number,
  z: number,
  r: number,
  iris = '#d8c58e',
  /** Ryba ławicowa: oko ma kilka milimetrów — tęczówka i źrenica z rzadszej siatki, bez blasku. */
  simple = false,
): void {
  for (const side of [-1, 1]) {
    m.ellipsoid(iris, x, y, z * side, r * 1.28, r * 1.28, r * 0.48, 0, simple);
    m.ellipsoid(INK, x + r * 0.06, y, (z + r * 0.34) * side, r * 0.92, r * 0.92, r * 0.44, 0, simple);
    if (simple) continue;
    m.ellipsoid(
      MILK,
      x + r * 0.28,
      y + r * 0.32,
      (z + r * 0.68) * side,
      r * 0.28,
      r * 0.28,
      r * 0.16,
    );
  }
}

/** Płetwa boczna / skrzydło rozpięte na przekrojach o zaokrąglonym obrysie. */
function wing(
  m: AquariumModel,
  side: number,
  rows: readonly WingSlice[],
  pigment: (k: number, span: number, along: number, up: number) => string,
  thicknessScale = 0.12,
): void {
  const cols = 14;
  const pos: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const [k, [span, x, halfWidth, rise]] of rows.entries()) {
    for (let j = 0; j < cols; j++) {
      const a = (j * Math.PI * 2) / cols;
      const along = Math.cos(a);
      const up = Math.sin(a);
      pos.push(
        x + halfWidth * along,
        rise + up * (0.01 + halfWidth * thicknessScale),
        span * side,
      );
      const c = new Color(pigment(k, span, along, up));
      colors.push(c.r, c.g, c.b);
      if (k > 0) {
        const lo = (k - 1) * cols + j;
        const hi = (k - 1) * cols + ((j + 1) % cols);
        const face = [lo, hi, lo + cols, hi, hi + cols, lo + cols];
        indices.push(...(side > 0 ? face : face.reverse()));
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  m.add(g, MILK);
}

/** Gęsta siatka pierścieni ze zdublowanymi przekrojami na granicach pasów barwnych (brak ząbkowania). */
function bandedRings(
  length: number,
  height: number,
  width: number,
  cuts: readonly number[],
  profile: (t: number) => [hScale: number, wScale: number, yShift?: number],
): Ring[] {
  const ts = new Set<number>();
  for (let i = 0; i <= 22; i++) ts.add(i / 22);
  for (const cut of cuts) {
    ts.add(Math.max(0.01, cut - 0.004));
    ts.add(Math.min(0.99, cut + 0.004));
  }
  const sorted = [...ts].sort((a, b) => a - b);
  return sorted.map((t) => {
    const [hs, ws, ys = 0] = profile(t);
    return [(t - 0.5) * length, ys, Math.max(0.004, height * hs), Math.max(0.003, width * ws)];
  });
}

function buildTang(m: AquariumModel, color: string): void {
  // Pokolec: wysoki, bocznie spłaszczony dysk z sierpowatymi płetwami i kontrastowym ogonem.
  const len = 1.08;
  const h = 0.36;
  const w = 0.062;
  const rings = bandedRings(len, h, w, [0.22, 0.76, 0.84], (t) => {
    const arch = Math.pow(Math.sin(Math.PI * t), 0.68);
    const snout = t > 0.82 ? Math.pow((1 - t) / 0.18, 0.55) : 1;
    const peduncle = t < 0.14 ? 0.24 + 0.76 * (t / 0.14) : 1;
    return [arch * snout * peduncle, Math.pow(Math.sin(Math.PI * t), 0.75) * 0.95, 0.02 * Math.sin(Math.PI * t)];
  });
  body(m, rings, 16, (x, up) => {
    const t = x / len + 0.5;
    if (t > 0.765) return INK;
    if (t < 0.215) return MILK;
    if (up > 0.58) return NAVY;
    if (up < -0.58) return IVORY;
    return color;
  });
  // Ciągła wysoka płetwa grzbietowa i odbytowa
  m.finPoly(
    (_x, y) => (y > 0.43 ? INK : color),
    [
      [0.24, 0.24],
      [0.08, 0.45],
      [-0.18, 0.48],
      [-0.42, 0.38],
      [-0.46, 0.12],
      [-0.12, 0.26],
    ],
    0.012,
  );
  m.finPoly(
    (_x, y) => (y < -0.39 ? INK : color),
    [
      [0.12, -0.22],
      [-0.10, -0.42],
      [-0.36, -0.43],
      [-0.46, -0.11],
      [-0.16, -0.24],
    ],
    0.012,
  );
  // Księżycowaty ogon
  m.finPoly(
    (x) => (x < -0.68 ? STEEL : MILK),
    [
      [-0.48, 0.07],
      [-0.76, 0.30],
      [-0.66, 0.08],
      [-0.63, 0],
      [-0.66, -0.08],
      [-0.76, -0.30],
      [-0.48, -0.07],
    ],
    0.012,
  );
  for (const side of [-1, 1]) {
    wing(
      m,
      side,
      [
        [0.055, 0.14, 0.055, -0.04],
        [0.14, 0.06, 0.075, -0.05],
        [0.21, -0.04, 0.045, -0.07],
        [0.23, -0.09, 0.014, -0.08],
      ],
      () => AMBER,
    );
  }
  eyes(m, 0.34, 0.09, 0.044, 0.038);
}

function buildWrasse(m: AquariumModel, color: string): void {
  // Wargacz: smukłe, wydłużone wrzeciono z pasami wzdłuż ciała i długą niską płetwą grzbietową.
  const len = 1.38;
  const h = 0.165;
  const w = 0.068;
  const rings = bandedRings(len, h, w, [0.16, 0.78], (t) => {
    const sleek = Math.pow(Math.sin(Math.PI * t), 0.62);
    const tail = t < 0.14 ? 0.38 + 0.62 * (t / 0.14) : 1;
    return [sleek * tail, sleek, 0.008 * Math.sin(Math.PI * 2 * t)];
  });
  body(m, rings, 14, (x, up) => {
    const t = x / len + 0.5;
    if (t > 0.785 && up > -0.15) return STEEL;
    if (up > 0.42) return color;
    if (up > 0.08) return AMBER;
    if (up > -0.38) return SAGE;
    return MILK;
  });
  m.finPoly(
    AMBER,
    [
      [0.34, 0.11],
      [0.12, 0.24],
      [-0.22, 0.25],
      [-0.52, 0.21],
      [-0.58, 0.07],
      [-0.15, 0.13],
    ],
    0.01,
  );
  m.finPoly(
    SAGE,
    [
      [0.06, -0.12],
      [-0.22, -0.22],
      [-0.50, -0.19],
      [-0.57, -0.06],
      [-0.18, -0.12],
    ],
    0.01,
  );
  m.finPoly(
    (x) => (x < -0.78 ? AMBER : color),
    [
      [-0.62, 0.07],
      [-0.88, 0.20],
      [-0.83, 0],
      [-0.88, -0.20],
      [-0.62, -0.07],
    ],
    0.011,
  );
  for (const side of [-1, 1]) {
    wing(
      m,
      side,
      [
        [0.06, 0.22, 0.05, -0.03],
        [0.15, 0.13, 0.06, -0.05],
        [0.21, 0.04, 0.022, -0.06],
      ],
      () => MILK,
    );
  }
  eyes(m, 0.48, 0.038, 0.046, 0.034);
}

function buildAngelfish(m: AquariumModel, color: string): void {
  // Skalar: wysoki trójkątno-rombowy dysk z długimi żaglowymi płetwami i ostrymi pionowymi pasami.
  const len = 0.88;
  const h = 0.42;
  const w = 0.054;
  const rings = bandedRings(len, h, w, [0.22, 0.36, 0.54, 0.68, 0.80], (t) => {
    const diamond = t < 0.55 ? Math.pow(t / 0.55, 0.72) : Math.pow((1 - t) / 0.45, 0.78);
    const peduncle = t < 0.13 ? 0.22 + 0.78 * (t / 0.13) : 1;
    return [
      Math.max(0.05, diamond * peduncle),
      Math.pow(Math.sin(Math.PI * t), 0.72),
      t > 0.6 ? -0.02 * (t - 0.6) : 0,
    ];
  });
  body(m, rings, 16, (x, up) => {
    const t = x / len + 0.5;
    if ((t > 0.68 && t < 0.80) || (t > 0.36 && t < 0.54)) return INK;
    if (t <= 0.22) return color;
    if (up > 0.48) return AMBER;
    return MILK;
  });
  // Wysoki żagiel grzbietowy i brzuszny
  m.finPoly(
    (_x, y) => (y > 0.58 ? color : INK),
    [
      [0.12, 0.26],
      [-0.06, 0.62],
      [-0.36, 0.86],
      [-0.30, 0.52],
      [-0.32, 0.14],
    ],
    0.011,
  );
  m.finPoly(
    (_x, y) => (y < -0.54 ? color : INK),
    [
      [0.06, -0.26],
      [-0.10, -0.58],
      [-0.38, -0.82],
      [-0.30, -0.48],
      [-0.32, -0.14],
    ],
    0.011,
  );
  // Wici brzuszne
  m.finPoly(
    MILK,
    [
      [0.14, -0.24],
      [0.02, -0.46],
      [-0.22, -0.68],
      [-0.14, -0.44],
      [0.08, -0.24],
    ],
    0.007,
  );
  // Wachlarzowy ogon
  m.finPoly(
    MILK,
    [
      [-0.38, 0.06],
      [-0.66, 0.22],
      [-0.60, 0],
      [-0.66, -0.22],
      [-0.38, -0.06],
    ],
    0.01,
  );
  for (const side of [-1, 1]) {
    wing(
      m,
      side,
      [
        [0.05, 0.10, 0.05, -0.04],
        [0.14, 0.02, 0.065, -0.05],
        [0.19, -0.06, 0.02, -0.06],
      ],
      () => AMBER,
    );
  }
  eyes(m, 0.25, 0.08, 0.038, 0.036);
}

function buildButterfly(m: AquariumModel, color: string): void {
  // Chetonik: wysoki zaokrąglony dysk z wydłużonym pyszczkiem, ciemną przepaską oczną i plamką z tyłu.
  const len = 0.96;
  const h = 0.38;
  const w = 0.056;
  const rings = bandedRings(len, h, w, [0.46, 0.73, 0.84], (t) => {
    const snout = t > 0.84 ? 0.18 + 0.35 * ((1 - t) / 0.16) : Math.pow(Math.sin(Math.PI * Math.min(1, t / 0.92)), 0.62);
    const peduncle = t < 0.13 ? 0.25 + 0.75 * (t / 0.13) : 1;
    return [snout * peduncle, Math.pow(Math.sin(Math.PI * t), 0.74), 0];
  });
  body(m, rings, 16, (x, up) => {
    const t = x / len + 0.5;
    if (t > 0.73 && t < 0.84) return INK;
    if (t < 0.32 && t > 0.18 && up > 0.25 && up < 0.72) return INK;
    if (t < 0.46) return color;
    return MILK;
  });
  m.finPoly(
    color,
    [
      [0.18, 0.24],
      [-0.04, 0.46],
      [-0.32, 0.44],
      [-0.42, 0.14],
      [-0.12, 0.25],
    ],
    0.011,
  );
  m.finPoly(
    AMBER,
    [
      [0.06, -0.24],
      [-0.18, -0.42],
      [-0.38, -0.36],
      [-0.42, -0.12],
      [-0.14, -0.24],
    ],
    0.011,
  );
  m.finPoly(
    MILK,
    [
      [-0.43, 0.06],
      [-0.66, 0.19],
      [-0.64, 0],
      [-0.66, -0.19],
      [-0.43, -0.06],
    ],
    0.01,
  );
  for (const side of [-1, 1]) {
    wing(
      m,
      side,
      [
        [0.05, 0.12, 0.05, -0.04],
        [0.13, 0.04, 0.06, -0.05],
        [0.18, -0.03, 0.02, -0.06],
      ],
      () => MILK,
    );
  }
  eyes(m, 0.30, 0.06, 0.038, 0.035);
}

export function aquariumAnimal(
  species: AquariumShoal['species'],
  color: string,
): BufferGeometry {
  const m = new AquariumModel();
  if (species === 'school') {
    // Smukła srebrzysta ryba ławicowa: ciemny grzbiet, jasny brzuch łapiący światło z góry.
    body(
      m,
      [
        [-0.56, 0, 0.016, 0.01],
        [-0.42, 0, 0.052, 0.026],
        [-0.20, 0.005, 0.125, 0.058],
        [0.08, 0.008, 0.155, 0.068],
        [0.32, 0.004, 0.132, 0.058],
        [0.48, -0.004, 0.072, 0.034],
        [0.58, -0.008, 0.016, 0.012],
      ],
      8,
      (_x, up) => (up > 0.48 ? NAVY : up > 0.08 ? color : MILK),
    );
    m.finPoly(
      SILVER,
      [
        [0.10, 0.13],
        [-0.04, 0.26],
        [-0.14, 0.12],
      ],
      0.009,
    );
    m.finPoly(
      MILK,
      [
        [-0.50, 0.04],
        [-0.78, 0.22],
        [-0.66, 0],
        [-0.78, -0.20],
        [-0.50, -0.04],
      ],
      0.009,
    );
    eyes(m, 0.40, 0.025, 0.042, 0.024, undefined, true);
  } else if (species === 'reef') {
    buildTang(m, color);
  } else if (species === 'wrasse') {
    buildWrasse(m, color);
  } else if (species === 'angelfish') {
    buildAngelfish(m, color);
  } else if (species === 'butterfly') {
    buildButterfly(m, color);
  } else if (species === 'shark') {
    // Rekin pelagiczny: wyraźny countershading (ciemny grzbiet, stalowy bok, jasny brzuch) i wysoka płetwa grzbietowa.
    body(
      m,
      [
        [-1.06, 0.01, 0.028, 0.018],
        [-0.88, 0.01, 0.068, 0.05],
        [-0.64, 0.015, 0.125, 0.095],
        [-0.36, 0.022, 0.19, 0.155],
        [-0.04, 0.024, 0.235, 0.20],
        [0.26, 0.012, 0.22, 0.195],
        [0.52, -0.004, 0.175, 0.168],
        [0.74, -0.016, 0.11, 0.12],
        [0.90, -0.022, 0.052, 0.064],
        [0.98, -0.024, 0.016, 0.022],
      ],
      18,
      (_x, up) =>
        up > 0.34
          ? '#1e3048'
          : up > -0.06
            ? SLATE
            : up > -0.28
              ? color
              : MILK,
    );
    // Pierwsza płetwa grzbietowa: wysoka, sierpowata, lekko pochylona ku tyłowi
    m.finPoly(
      (_x, y) => (y > 0.44 ? '#1e3048' : SLATE),
      [
        [0.20, 0.19],
        [0.08, 0.42],
        [-0.05, 0.62],
        [-0.10, 0.44],
        [-0.14, 0.26],
        [-0.22, 0.19],
      ],
      0.018,
    );
    // Druga płetwa grzbietowa i odbytowa
    m.finPoly(
      SLATE,
      [
        [-0.56, 0.11],
        [-0.68, 0.25],
        [-0.74, 0.10],
      ],
      0.012,
    );
    m.finPoly(
      MILK,
      [
        [-0.58, -0.09],
        [-0.70, -0.22],
        [-0.76, -0.08],
      ],
      0.011,
    );
    // Niesymetryczna płetwa ogonowa rekina
    m.finPoly(
      (_x, y) => (y > 0.1 ? '#1e3048' : SLATE),
      [
        [-0.92, 0.05],
        [-1.16, 0.28],
        [-1.34, 0.48],
        [-1.24, 0.24],
        [-1.12, 0.04],
        [-1.24, -0.28],
        [-0.96, -0.05],
      ],
      0.016,
    );
    for (const s of [-1, 1]) {
      wing(
        m,
        s,
        [
          [0.12, 0.12, 0.17, -0.06],
          [0.34, 0.01, 0.14, -0.11],
          [0.58, -0.16, 0.085, -0.15],
          [0.74, -0.28, 0.025, -0.17],
        ],
        (k, _span, _along, up) =>
          up < -0.05 ? (k >= 3 ? '#1e3048' : MILK) : SLATE,
      );
      // Płetwy brzuszne
      wing(
        m,
        s,
        [
          [0.08, -0.34, 0.08, -0.12],
          [0.20, -0.42, 0.05, -0.15],
          [0.25, -0.47, 0.018, -0.16],
        ],
        (_k, _s, _a, up) => (up < 0 ? MILK : SLATE),
      );
      for (let j = 0; j < 5; j++) {
        const gx = 0.30 - j * 0.046;
        tube(
          m,
          INK,
          [
            [gx, 0.078, s * 0.184],
            [gx - 0.018, 0, s * 0.20],
            [gx + 0.008, -0.075, s * 0.182],
          ],
          0.0065,
          4,
        );
      }
      tube(
        m,
        INK,
        [
          [0.84, -0.042, s * 0.075],
          [0.71, -0.068, s * 0.122],
          [0.57, -0.082, s * 0.142],
        ],
        0.009,
        5,
      );
    }
    eyes(m, 0.64, 0.045, 0.142, 0.032, SILVER);
  } else if (species === 'ray') {
    // Manta oceaniczna: ciemny grzbiet z jasnymi łatami barkowymi, jasny brzuch ze skrzelami i cętkami.
    body(
      m,
      [
        [-0.68, 0, 0.015, 0.025],
        [-0.34, 0.018, 0.085, 0.19],
        [0.10, 0.03, 0.135, 0.30],
        [0.44, 0.035, 0.098, 0.27],
        [0.58, 0.02, 0.038, 0.16],
      ],
      14,
      (x, up, sideAbs) => {
        if (up < -0.05) return MILK;
        if (x > 0.12 && x < 0.42 && sideAbs > 0.45) return MILK;
        return NAVY;
      },
    );
    for (const side of [-1, 1]) {
      wing(
        m,
        side,
        [
          [0.10, 0.0, 0.50, 0.005],
          [0.28, 0.02, 0.48, 0.018],
          [0.52, 0.06, 0.38, 0.032],
          [0.78, 0.06, 0.26, 0.025],
          [1.02, -0.02, 0.14, -0.015],
          [1.18, -0.14, 0.055, -0.045],
          [1.24, -0.21, 0.016, -0.055],
        ],
        (k, span, along, up) => {
          if (up < -0.06) {
            return k >= 5 ? SLATE : MILK;
          }
          // Jasne łaty barkowe i cętki grzbietowe
          if (span < 0.48 && along > 0.15 && along < 0.72) return SILVER;
          if ((k * 5 + Math.round((along + 1) * 4)) % 7 === 0) return SILVER;
          return color === SILVER ? SLATE : color;
        },
        0.1,
      );
      // Płetwy głowowe manty
      wing(
        m,
        side,
        [
          [0.15, 0.48, 0.11, 0.02],
          [0.21, 0.58, 0.13, 0.025],
          [0.24, 0.68, 0.085, 0.04],
          [0.22, 0.75, 0.028, 0.06],
        ],
        (_k, _s, _a, up) => (up < 0 ? MILK : NAVY),
      );
      // Skrzela i cętki na jasnym brzuchu (czytelne ze szklanego stropu i od dołu)
      for (let i = 0; i < 5; i++) {
        const gx = 0.26 - i * 0.062;
        tube(
          m,
          INK,
          [
            [gx, -0.068, side * 0.08],
            [gx - 0.01, -0.078, side * 0.18],
          ],
          0.008,
          3,
        );
      }
      for (let i = 0; i < 4; i++) {
        m.ellipsoid(
          SLATE,
          -0.06 - i * 0.08,
          -0.072 + i * 0.01,
          side * (0.12 + (i % 2) * 0.09),
          0.036,
          0.012,
          0.03,
        );
      }
    }
    eyes(m, 0.42, 0.068, 0.245, 0.034, AMBER);
    tube(
      m,
      NAVY,
      [
        [-0.50, 0.02, 0],
        [-0.84, 0.0, 0],
        [-1.16, -0.03, 0.02],
        [-1.38, -0.01, 0.05],
      ],
      0.018,
    );
  } else if (species === 'turtle') {
    // Żółw morski: kopulasty pancerz z tarczkami, segmentowany plastron, głowa z dziobem i szerokie, zaokrąglone wiosła.
    const skin = '#7d9c76';
    const scuteDark = '#254a3b';
    const scuteMid = '#587856';
    const scuteWarm = '#9c8f58';
    body(
      m,
      [
        [-0.62, 0.01, 0.02, 0.04],
        [-0.48, 0.02, 0.13, 0.28],
        [-0.20, 0.05, 0.23, 0.41],
        [0.12, 0.055, 0.25, 0.43],
        [0.38, 0.035, 0.18, 0.34],
        [0.54, 0.01, 0.07, 0.17],
      ],
      18,
      (x, up, sideAbs) => {
        if (up < -0.12) {
          // Segmenty jasnego plastronu od spodu
          return Math.abs(Math.sin(x * 9.5)) < 0.14 || sideAbs > 0.88
            ? scuteWarm
            : IVORY;
        }
        if (up < 0.08) return AMBER;
        return scuteDark;
      },
    );
    // Wypukłe tarczki pancerza (kręgowe i żebrowe) z czytelnym rysunkiem
    for (let i = 0; i < 5; i++) {
      const x = -0.38 + i * 0.185;
      const dome = Math.sqrt(Math.max(0.08, 1 - (x / 0.56) ** 2));
      for (const row of [-1, 0, 1]) {
        const tile = new SphereGeometry(1, 8, 5);
        tile.scale(0.115 * dome, 0.036, (row === 0 ? 0.13 : 0.145) * dome);
        tile.rotateX(row * 0.52);
        m.add(
          tile,
          row === 0 ? scuteWarm : (i + row) % 2 === 0 ? scuteMid : SAGE,
          x,
          0.068 + 0.232 * dome * (row === 0 ? 1 : 0.78),
          row * 0.22 * dome,
        );
      }
    }
    // Szyja, głowa i rogowy dziób
    m.ellipsoid(skin, 0.56, 0.0, 0, 0.18, 0.09, 0.125);
    m.ellipsoid(skin, 0.73, 0.035, 0, 0.175, 0.13, 0.145);
    m.ellipsoid(IVORY, 0.81, -0.018, 0, 0.125, 0.065, 0.11);
    m.ellipsoid(scuteDark, 0.74, 0.115, 0, 0.11, 0.038, 0.095);
    for (const s of [-1, 1]) {
      // Szerokie, zaokrąglone przednie płetwy wiosłujące (bez kolczastych końcówek)
      wing(
        m,
        s,
        [
          [0.24, 0.31, 0.105, -0.015],
          [0.40, 0.34, 0.155, -0.035],
          [0.60, 0.27, 0.16, -0.065],
          [0.78, 0.16, 0.135, -0.09],
          [0.90, 0.07, 0.092, -0.105],
          [0.95, 0.02, 0.048, -0.11],
        ],
        (_k, _span, along, up) =>
          up < -0.08 ? IVORY : along > 0.25 ? scuteDark : skin,
        0.16,
      );
      // Zaokrąglone tylne płetwy sterowe
      wing(
        m,
        s,
        [
          [0.18, -0.38, 0.09, -0.025],
          [0.32, -0.49, 0.125, -0.05],
          [0.44, -0.57, 0.105, -0.065],
          [0.50, -0.61, 0.055, -0.07],
        ],
        (_k, _span, along, up) =>
          up < -0.08 ? IVORY : along > 0.2 ? scuteDark : skin,
        0.16,
      );
      m.ellipsoid(scuteDark, 0.72, 0.06, s * 0.12, 0.055, 0.035, 0.025);
    }
    eyes(m, 0.79, 0.058, 0.128, 0.032, AMBER);
  } else {
    // Meduza: półprzezroczysty dzwon z falbanką brzegu, świecącym rdzeniem, 4 ramionami gębowymi i 12 czułkami.
    m.add(
      new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      color,
      0,
      0.26,
      0,
      0.52,
      0.38,
      0.52,
    );
    m.ellipsoid(MILK, 0, 0.27, 0, 0.19, 0.15, 0.19);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      const arm = Array.from({ length: 8 }, (_, j) => [
        Math.cos(a) * (0.09 + 0.04 * Math.sin(j * 0.9)),
        0.24 - j * 0.11,
        Math.sin(a) * (0.09 + 0.04 * Math.cos(j * 0.9)),
      ]);
      tube(m, MILK, arm, 0.026, 8);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const path = Array.from({ length: 9 }, (_, j) => [
        Math.cos(a) * (0.34 + Math.sin(j * 0.7 + a) * 0.07),
        0.24 - j * (0.115 + 0.014 * (i % 3)),
        Math.sin(a) * (0.34 + Math.cos(j * 0.8 + a) * 0.07),
      ]);
      // Czułki mają 1–2 cm średnicy: trzy boki rury wystarczą.
      tube(m, i % 3 ? color : MILK, path, i % 3 ? 0.012 : 0.018, 9, 3);
    }
  }
  return m.finish();
}

type TankSize = { x: number; y: number; z: number };

// Cokół szyby sięga 17 cm w głąb wody, a ściana śluzy 20 cm.
function seatDecoration(geometry: BufferGeometry, size: TankSize): void {
  const pos = geometry.getAttribute('position');
  const sway = geometry.getAttribute('aquariumSway');
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const dx = Math.abs(sway.getX(i)), dz = 0.65 * dx;
    min.x = Math.min(min.x, x - dx);
    max.x = Math.max(max.x, x + dx);
    min.y = Math.min(min.y, y);
    max.y = Math.max(max.y, y);
    min.z = Math.min(min.z, z - dz);
    max.z = Math.max(max.z, z + dz);
  }

  const halfX = size.x / 2 - Math.min(0.25, size.x / 4);
  const halfZ = size.z / 2 - Math.min(0.25, size.z / 4);
  const floor = -size.y / 2 + Math.min(aquariumSandDepth, size.y / 4);
  const ceiling = size.y / 2 - Math.min(0.05, size.y / 4);
  const scale = Math.min(1, 2 * halfX / (max.x - min.x),
    (ceiling - floor) / (max.y - min.y), 2 * halfZ / (max.z - min.z));
  const shift = (lo: number, hi: number, half: number) =>
    Math.max(-half - lo * scale, Math.min(0, half - hi * scale));

  if (scale < 1) {
    geometry.scale(scale, scale, scale);
    for (let i = 0; i < sway.count; i++) sway.setX(i, sway.getX(i) * scale);
  }
  geometry.translate(shift(min.x, max.x, halfX), floor - min.y * scale,
    shift(min.z, max.z, halfZ));
}

export const aquariumSandDepth = 0.08;

export function* habitatDecorations(
  seed: number,
  count: number,
  size: TankSize,
  noise: (i: number) => number,
  glassSign = 0,
): Generator<BufferGeometry> {
  const base = -size.y / 2;
  for (let i = 0; i < count; i++) {
    const m = new AquariumModel(true);
    const rawX = noise(i * 7 + seed) - 0.5;
    // Zagęszczamy rafę w pasie dobrze widocznym zza szyby, zachowując głębię tła.
    const biasedX =
      glassSign !== 0
        ? glassSign * (0.46 - Math.pow(noise(i * 7 + seed), 1.35) * 0.88)
        : rawX;
    const x = biasedX * (size.x - 1.6);
    const z = (noise(i * 7 + 1) - 0.5) * (size.z - 1.6);
    const h = 0.35 + noise(i * 7 + 2) * 1.65;
    const type = i % 6;
    if (type === 0) {
      // Wielowarstwowa skała rafowa
      m.add(
        new IcosahedronGeometry(1, 1),
        i % 2 ? '#2e3e54' : '#495a72',
        x,
        base + h * 0.24,
        z,
        h * 1.3,
        h * 0.58,
        h * 1.05,
      );
    } else if (type === 1 || type === 2) {
      // Rozgałęziony koralowiec rogowy (Acropora) z jasnymi końcówkami polipów
      const branchColor = type === 1 ? VIOLET : AMBER;
      const branches = 5;
      for (let j = 0; j < branches; j++) {
        const az = (j * Math.PI * 2) / branches + noise(i + j) * 0.5;
        const spread = (0.28 + 0.24 * noise(i * 3 + j)) * h;
        const topY = base + h * (0.85 + 0.32 * noise(i + j * 2));
        const midX = x + Math.cos(az) * spread * 0.48;
        const midZ = z + Math.sin(az) * spread * 0.48;
        const tipX = x + Math.cos(az) * spread;
        const tipZ = z + Math.sin(az) * spread;
        tube(
          m,
          branchColor,
          [
            [x, base, z],
            [midX, base + (topY - base) * 0.52, midZ],
            [tipX, topY, tipZ],
          ],
          0.052 * h,
          4,
          4,
          (_vx, vy) => Math.max(0, (vy - base) / Math.max(0.4, h)) * 0.025,
        );
        m.ellipsoid(MILK, tipX, topY, tipZ, 0.055 * h, 0.065 * h, 0.055 * h, 0, true);
        for (const fork of [-1, 1]) {
          const fAz = az + fork * 0.55;
          const fx = midX + Math.cos(fAz) * spread * 0.46;
          const fy = base + (topY - base) * 0.86;
          const fz = midZ + Math.sin(fAz) * spread * 0.46;
          tube(
            m,
            branchColor,
            [
              [midX, base + (topY - base) * 0.5, midZ],
              [fx, fy, fz],
            ],
            0.034 * h,
            3,
            4,
            (_vx, vy) => Math.max(0, (vy - base) / Math.max(0.4, h)) * 0.03,
          );
          m.ellipsoid(MILK, fx, fy, fz, 0.04 * h, 0.048 * h, 0.04 * h, 0, true);
        }
      }
    } else if (type === 3) {
      // Wysokie falujące wstęgi wodorostów (laminaria)
      for (let j = 0; j < 4; j++) {
        const verts: number[] = [];
        const indices: number[] = [];
        const tall = h * (1.35 + noise(i + j) * 0.85);
        for (let l = 0; l <= 7; l++) {
          const v = l / 7;
          const mid = x + (j - 1.5) * v * 0.26 + Math.sin(v * 4.5 + j) * v * 0.18;
          const width = h * (0.018 + 0.105 * Math.sin(Math.PI * v));
          const vy = base + tall * v;
          const depth = z + v * Math.cos(j * 1.7) * 0.35;
          verts.push(mid - width, vy, depth, mid + width, vy, depth + width * 0.4);
          if (l > 0) {
            indices.push(l * 2 - 2, l * 2, l * 2 - 1, l * 2 - 1, l * 2, l * 2 + 1);
          }
        }
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(verts, 3));
        g.setIndex(indices);
        g.computeVertexNormals();
        m.add(
          g,
          j % 2 ? SAGE : SEA_GREEN,
          0,
          0,
          0,
          1,
          1,
          1,
          0,
          (_vx, vy) => Math.pow(Math.max(0, (vy - base) / Math.max(0.5, tall)), 1.4) * 0.22,
        );
      }
    } else if (type === 4) {
      // Falujący ukwiał morski: mięsista stopa i korona miękkich czułków falujących w prądzie wody
      const scaleH = 0.55 + h * 0.55;
      m.ellipsoid('#4a4368', x, base + scaleH * 0.16, z, scaleH * 0.36, scaleH * 0.22, scaleH * 0.34);
      const tentacles = 14;
      for (let j = 0; j < tentacles; j++) {
        const a = (j * Math.PI * 2) / tentacles + (j % 2) * 0.15;
        const ring = j % 2 === 0 ? 1 : 0.62;
        const dx = Math.cos(a) * scaleH * ring;
        const dz = Math.sin(a) * scaleH * ring;
        const tipY = base + scaleH * (0.62 + 0.18 * Math.sin(j * 1.7));
        const tentColor = i % 2 === 0 ? (j % 3 === 0 ? MILK : VIOLET) : j % 3 === 0 ? MILK : AMBER;
        tube(
          m,
          tentColor,
          [
            [x + dx * 0.18, base + scaleH * 0.2, z + dz * 0.18],
            [x + dx * 0.42, base + scaleH * 0.44, z + dz * 0.42],
            [x + dx * 0.58, tipY, z + dz * 0.58],
          ],
          scaleH * 0.042,
          4,
          4,
          (_vx, vy) => Math.pow(Math.max(0, (vy - base) / scaleH), 1.3) * 0.18,
        );
      }
    } else {
      // Koralowiec talerzowy / mózgowiec
      m.ellipsoid('#3d5a58', x, base + h * 0.18, z, h * 0.45, h * 0.24, h * 0.42);
      for (let tier = 0; tier < 2; tier++) {
        m.ellipsoid(
          tier === 0 ? '#658cac' : AMBER,
          x + (tier - 0.5) * h * 0.18,
          base + h * (0.34 + tier * 0.18),
          z,
          h * (0.62 - tier * 0.12),
          h * 0.07,
          h * (0.54 - tier * 0.1),
        );
      }
    }
    const geometry = m.finish(false);
    seatDecoration(geometry, size);
    yield geometry;
  }
}

export function habitatGeometry(...args: Parameters<typeof habitatDecorations>): BufferGeometry {
  const decorations = [...habitatDecorations(...args)];
  if (!decorations.length) return new BufferGeometry().setAttribute('position', new Float32BufferAttribute([], 3));
  const habitat = mergeGeometries(decorations)!;
  decorations.forEach((g) => g.dispose());
  return habitat;
}
