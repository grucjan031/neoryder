// Modele biosfery Eden-7 (run19). Przód i strona użytkownika: +Z.
// node tools/arenas/run/_run19Models.mjs [model…] → public/assets/models/city/bio_*.glb
import {
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const TAU = Math.PI * 2;
const Q = Math.PI / 2;
const LEAF = 'bio_leaf',
  DEEP = 'bio_leaf_dark',
  LIME = 'bio_leaf_lime',
  BLUE = 'bio_leaf_blue',
  TRUNK = 'bio_trunk',
  BARK = 'bio_bark',
  STONE = 'bio_stone',
  WHITE = 'bio_white',
  FRAME = 'bio_frame';
const hash = (a, b = 0) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

/** Sfera: środek nad ziemią, więc ściany najpierw rozchylają się, a potem domykają. */
export const DOME = { radius: 33.6, centerY: 6, detail: 5 };
/** Fasada śluzy zasłania wycięcie w sferze. */
export const GATE = { halfWidth: 8.4, height: 5.4, z: 31.3 };
export const POND = { x: 0, z: -3.5, rx: 12, rz: 8.5 };
export const RINGS = [
  { r: 17, w: 3 },
  { r: 26, w: 3.2 },
];
/** Proste odcinki ścieżek: [x0, z0, x1, z1, szerokość]. */
export const WALKS = [
  [0, 17, 0, 36, 4],
  [0, -17, 0, -36, 4],
  ...[45, 135, 225, 315].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [
      Math.sin(a) * 17,
      Math.cos(a) * 17,
      Math.sin(a) * 26,
      Math.cos(a) * 26,
      2.4,
    ];
  }),
  ...[-1, 1].flatMap((s) => [
    [s * 21, 10.7, s * 22, 13.8, 2.6],
    [s * 21, -4.7, s * 22.6, -12.6, 2.6],
  ]),
];
/** Kładka nad jeziorem: pomost w osi X, podesty przy x = ±21 i rampy w osi Z. */
export const SKY = {
  y: 2.9,
  z: 3,
  half: 1.2,
  x: 21,
  w: 1.3,
  deck: [1.2, 4.8],
  south: 11,
  north: -5,
};

/** Trójkąty jednego materiału w jednej geometrii; `both` dodaje odwrócone lico. */
function mesh() {
  const parts = new Map();
  const m = {
    tri(id, a, b, c, both = true) {
      if (!parts.has(id)) parts.set(id, []);
      parts.get(id).push(...a, ...b, ...c);
      if (both) parts.get(id).push(...a, ...c, ...b);
      return m;
    },
    quad: (id, a, b, c, d, both = true) =>
      m.tri(id, a, b, c, both).tri(id, a, c, d, both),
    into(k) {
      for (const [id, p] of parts) {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(p, 3));
        g.computeVertexNormals();
        k.add(id, g);
      }
      return k;
    },
  };
  return m;
}

/** Układ liścia: kierunek `a`, punkt startu; (wzdłuż, w bok, w górę) → świat. */
const frame = (a, x0, y0, z0) => (u, v, h) => [
  x0 + Math.sin(a) * u + Math.cos(a) * v,
  y0 + h,
  z0 + Math.cos(a) * u - Math.sin(a) * v,
];

/** Pierzasty liść palmy lub paproci. */
function frond(
  m,
  id,
  at,
  len,
  pairs,
  { rise = 0.5, droop = 0.95, leaflet = 0.3, width = 0.13 } = {},
) {
  const curve = (t) => [
    len * t * (1 - 0.12 * t),
    len * (rise * t - droop * t * t),
  ];
  let prev = null;
  for (let i = 0; i <= 5; i++) {
    const [u, h] = curve(i / 5);
    const w = 0.035 * len * 0.3 * (1.1 - i / 5);
    const now = [at(u, -w, h), at(u, w, h)];
    if (prev) m.quad(id, prev[0], prev[1], now[1], now[0]);
    prev = now;
  }
  for (let i = 0; i < pairs; i++) {
    const t = 0.12 + (0.88 * (i + 0.5)) / pairs;
    const [u, h] = curve(t);
    const l = len * leaflet * Math.sin(Math.PI * (0.16 + 0.8 * t));
    const w = width * len * 0.3;
    for (const s of [-1, 1])
      m.tri(
        id,
        at(u - w, 0, h),
        at(u + w, 0, h),
        at(u + l * 0.55, s * l, h - l * 0.28),
      );
  }
}

/** Szeroki liść złożony wzdłuż nerwu. */
function blade(m, id, at, len, width, { rise = 0.9, droop = 1, n = 4 } = {}) {
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = len * t * 0.9,
      h = len * (rise * t - droop * t * t);
    const w =
      width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.7);
    const now = [at(u, -w, h + w * 0.35), at(u, 0, h), at(u, w, h + w * 0.35)];
    if (prev) {
      m.quad(id, prev[0], prev[1], now[1], now[0]);
      m.quad(id, prev[1], prev[2], now[2], now[1]);
    }
    prev = now;
  }
}

/** Powłoka o gładkich normalnych: bez tuszu na pionowych krawędziach. */
function smoothLoft(k, id, rings) {
  const p = [];
  for (let i = 1; i < rings.length; i++)
    for (let j = 0; j < rings[i].length; j++) {
      const n = (j + 1) % rings[i].length;
      const [a, b, c, d] = [
        rings[i - 1][j],
        rings[i - 1][n],
        rings[i][n],
        rings[i][j],
      ];
      p.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  return k.add(id, smooth(p));
}
function smooth(p) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  return merged.toNonIndexed();
}

/** Pień z pierścieni po krzywej; zwraca wierzchołek. */
function stem(k, id, height, r0, r1, bend, seg = 12, rings = 18) {
  const out = [];
  let top;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const x = bend * t * t,
      y = height * t;
    const r = (r0 + (r1 - r0) * Math.pow(t, 0.6)) * (i % 2 ? 1.08 : 0.94);
    out.push(
      Array.from({ length: seg }, (_, j) => [
        x + Math.cos((-j / seg) * TAU) * r,
        y,
        Math.sin((-j / seg) * TAU) * r,
      ]),
    );
    top = [x, y, 0];
  }
  smoothLoft(k, id, out.map((r) => [...r].reverse()).reverse());
  return top;
}

function palm(height, bend, fronds, len, id, salt) {
  return () => {
    const k = kit();
    const [x, y] = stem(k, TRUNK, height, 0.3, 0.17, bend);
    k.add(TRUNK, new SphereGeometry(0.28, 10, 8), { x, y });
    for (let i = 0; i < 4; i++)
      k.add('bio_petal_gold', new SphereGeometry(0.13, 8, 6), {
        x: x + Math.cos(i * 1.7) * 0.28,
        y: y - 0.22,
        z: Math.sin(i * 1.7) * 0.28,
      });
    const m = mesh();
    for (let i = 0; i < fronds; i++) {
      const a = (TAU * (i + hash(i, salt) * 0.5)) / fronds;
      const upper = i % 3 === 0;
      frond(
        m,
        i % 3 === 1 ? DEEP : id,
        frame(a, x, y + 0.12, 0),
        len * (0.85 + hash(salt, i) * 0.3),
        13,
        { rise: upper ? 1 : 0.5, droop: upper ? 1.15 : 0.95 },
      );
    }
    return m.into(k).finish();
  };
}

function fern(id, n, len) {
  return () => {
    const k = kit();
    const m = mesh();
    for (let i = 0; i < n; i++)
      frond(
        m,
        i % 2 ? id : DEEP,
        frame((TAU * (i + hash(i, 5) * 0.6)) / n, 0, 0.04, 0),
        len * (0.75 + hash(i, 2) * 0.4),
        8,
        { rise: 1.75, droop: 1.45, leaflet: 0.34, width: 0.24 },
      );
    return m.into(k).finish();
  };
}

/** Bananowiec: szerokie liście z krótkiej kłodziny. */
function banana(id, n, len, height) {
  return () => {
    const k = kit();
    const [x, y] = stem(k, LIME, height, 0.17, 0.1, 0.1, 8, 4);
    const m = mesh();
    for (let i = 0; i < n; i++)
      blade(
        m,
        i % 3 ? id : LIME,
        frame((TAU * (i + hash(i, 8) * 0.5)) / n, x, y, 0),
        len * (0.8 + hash(i, 4) * 0.35),
        len * 0.17,
        { rise: 1.2 - (i % 2) * 0.4, droop: 1.05 },
      );
    return m.into(k).finish();
  };
}

/** Krzew wielkolistny przy ziemi. */
function bush(id, alt, n, len) {
  return () => {
    const k = kit();
    const m = mesh();
    for (let i = 0; i < n; i++) {
      const ring = i % 3;
      blade(
        m,
        i % 2 ? id : alt,
        frame(i * 2.39996, 0, 0.05 + ring * 0.12, 0),
        len * (0.7 + 0.2 * ring),
        len * 0.24,
        { rise: 0.7 + ring * 0.5, droop: 0.75 },
      );
    }
    return m.into(k).finish();
  };
}

/** Kwiaty o świecących sercach: płatki nad kępą liści. */
function flowers(petal, glow) {
  return () => {
    const k = kit();
    const m = mesh();
    for (let i = 0; i < 9; i++)
      blade(
        m,
        i % 2 ? LEAF : BLUE,
        frame(i * 2.39996, 0, 0.03, 0),
        0.55,
        0.09,
        { rise: 1.1, droop: 0.9, n: 3 },
      );
    for (let i = 0; i < 5; i++) {
      const a = i * 2.39996,
        r = 0.12 + i * 0.07,
        h = 0.95 - i * 0.1;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      k.cyl(DEEP, x, h / 2, z, 0.014, h, {}, 5);
      for (let p = 0; p < 6; p++)
        blade(m, petal, frame((p / 6) * TAU, x, h, z), 0.2, 0.055, {
          rise: 0.8,
          droop: 0.7,
          n: 2,
        });
      k.add(glow, new SphereGeometry(0.045, 5, 3), { x, y: h + 0.05, z });
    }
    return m.into(k).finish();
  };
}

/** Kępa bambusa 6 m. */
function bamboo() {
  const k = kit();
  const m = mesh();
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39996,
      r = 0.16 * Math.sqrt(i) + 0.05,
      h = 4.4 + hash(i, 1) * 2;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    k.cyl(i % 3 ? LIME : LEAF, x, h / 2, z, 0.045, h, {}, 7, 0.055);
    for (let j = 1; j < 5; j++)
      k.cyl(DEEP, x, (j * h) / 5, z, 0.06, 0.05, {}, 6);
    for (let j = 0; j < 9; j++)
      blade(
        m,
        j % 2 ? LEAF : LIME,
        frame(a + j * 2.1, x, h * (0.45 + j * 0.065), z),
        0.75,
        0.06,
        { rise: 0.35, droop: 0.8, n: 2 },
      );
  }
  return m.into(k).finish();
}

/** Bryła z ikosaedru zniekształcona hashem kierunku; szwy pozostają szczelne. */
function lump(r, sx, sy, sz, salt, rough, detail = 1) {
  const g = new IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const n = hash(
      Math.round((x / r) * 50) + salt,
      Math.round((y / r) * 50) * 3 + Math.round((z / r) * 50) * 7,
    );
    const f = 1 - rough * n;
    p.setXYZ(i, x * sx * f, y * sy * f, z * sz * f);
  }
  g.computeVertexNormals();
  return g;
}

function rock(sx, sy, sz, salt) {
  return () => {
    const k = kit();
    k.add(STONE, lump(1, sx, sy, sz, salt, 0.16, 2), { y: sy * 0.45 });
    k.add(LEAF, lump(1, sx * 0.62, sy * 0.22, sz * 0.6, salt + 4, 0.3), {
      y: sy * 1.12,
    });
    k.add(STONE, lump(0.42, sx, sy, sz, salt + 9, 0.3), {
      x: sx * 0.95,
      y: sy * 0.16,
      z: sz * 0.5,
    });
    return k.finish();
  };
}

/** Kępa korony: ciemne jądro obłożone liśćmi skierowanymi na zewnątrz. */
function crown(k, m, id, r, x, y, z, salt) {
  k.add(DEEP, lump(r * 0.86, 1.1, 0.5, 1.1, salt, 0.2, 2), { x, y, z });
  const n = Math.round(r * 62);
  for (let i = 0; i < n; i++) {
    const v = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.39996,
      q = Math.sqrt(1 - v * v);
    const at = frame(
      a,
      x + Math.sin(a) * q * r * 0.9,
      y + v * r * 0.45,
      z + Math.cos(a) * q * r * 0.9,
    );
    const l = 0.75 + hash(i, salt) * 0.5;
    const tone = [id, LEAF, id, LIME, DEEP][i % 5];
    m.tri(
      tone,
      at(-0.2, 0, 0.1),
      at(l * 0.45, -l * 0.34, 0.12),
      at(l, 0, -0.35),
    );
    m.tri(
      tone,
      at(-0.2, 0, 0.1),
      at(l, 0, -0.35),
      at(l * 0.45, l * 0.34, 0.12),
    );
  }
}

/** Olbrzymie drzewo na wyspie: pień z przyporami, konary, korona i pnącza z pąkami. */
function giantTree() {
  const k = kit();
  const n = 20;
  const rings = [];
  for (const [y, r, flare] of [
    [0, 2.1, 0.75],
    [0.7, 1.75, 0.5],
    [1.8, 1.45, 0.28],
    [4, 1.2, 0.12],
    [8, 1.05, 0.08],
    [12, 0.95, 0.1],
    [14.5, 1.15, 0.15],
  ])
    rings.push(
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * TAU;
        const rr = r * (1 + flare * Math.cos(a * 5));
        return [
          Math.cos(a) * rr + Math.sin(y * 0.3) * 0.3,
          y,
          Math.sin(a) * rr + Math.sin(y * 0.22) * 0.35,
        ];
      }),
    );
  smoothLoft(k, BARK, [...rings].reverse());
  const crownLeaves = mesh();
  // Konary od pnia do kęp korony.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2,
      len = 5.4 + hash(i, 3) * 2.2,
      y0 = 11.8 + (i % 3) * 0.9,
      lift = 3 + hash(i, 6) * 2;
    const at = (t) => [
      Math.cos(a) * len * t,
      y0 + lift * t * (1.3 - 0.3 * t),
      Math.sin(a) * len * t,
    ];
    const limb = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const [x, y, z] = at(t);
      const r = 0.55 * (1 - 0.65 * t);
      limb.push(
        Array.from({ length: 7 }, (_, j) => {
          const b = (j / 7) * TAU;
          return [
            x - Math.sin(a) * Math.cos(b) * r,
            y + Math.sin(b) * r,
            z + Math.cos(a) * Math.cos(b) * r,
          ];
        }),
      );
    }
    smoothLoft(k, BARK, limb);
    const [x, y, z] = at(1);
    crown(
      k,
      crownLeaves,
      [LEAF, DEEP, LIME][i % 3],
      3.5 + hash(i, 1) * 0.9,
      x,
      y + 0.7,
      z,
      i,
    );
    crown(k, crownLeaves, LEAF, 2.8, x * 0.55, y + 2, z * 0.55, i + 20);
    for (let v = 0; v < 3; v++) {
      const vx = x * (0.75 + v * 0.16) + hash(i, v) - 0.5,
        vz = z * (0.75 + v * 0.16) + hash(v, i) - 0.5,
        l = 3.5 + hash(i, v + 9) * 4;
      k.cyl(DEEP, vx, y - l / 2, vz, 0.025, l, {}, 5);
      for (let b = 0; b < 4; b++)
        k.add(
          b === 3 ? (i % 2 ? 'neon_amber' : 'neon_violet') : LIME,
          new SphereGeometry(b === 3 ? 0.11 : 0.09, 8, 6),
          { x: vx, y: y - l * (0.4 + b * 0.2), z: vz },
        );
    }
  }
  crown(k, crownLeaves, LIME, 4.6, 0, 18.6, 0, 41);
  crownLeaves.into(k);
  // Obręcz pomiarowa biosfery.
  k.add(FRAME, new TorusGeometry(1.5, 0.12, 8, 36), {
    x: 0.28,
    y: 5.2,
    z: 0.32,
    rx: Q,
  });
  k.add('neon_green', new TorusGeometry(1.6, 0.04, 8, 36), {
    x: 0.28,
    y: 5.2,
    z: 0.32,
    rx: Q,
  });
  for (let i = 0; i < 4; i++)
    k.box(
      WHITE,
      0.28 + Math.cos(i * Q) * 1.56,
      5.2,
      0.32 + Math.sin(i * Q) * 1.56,
      0.34,
      0.5,
      0.34,
      { ry: -i * Q },
    );
  return k.finish();
}

/** Skalna ściana wodospadu 13 × 8 m; woda spada po +Z. */
function cliff() {
  const k = kit();
  k.span(STONE, -1.75, 1.75, 0, 7.3, -1.6, 0.2);
  let i = 0;
  for (const s of [-1, 1])
    for (const [x, y, z, r, sx, sy, sz] of [
      [2.7, 1.2, 0, 1.9, 1, 1.3, 0.95],
      [2.5, 3.9, -0.2, 1.7, 0.95, 1.3, 0.9],
      [2.4, 6.4, -0.4, 1.5, 1, 1.05, 0.95],
      [4.6, 0.9, -0.3, 1.7, 1, 1.2, 0.9],
      [4.4, 3, -0.6, 1.4, 1, 1.15, 0.9],
      [6, 0.5, -0.4, 1.2, 1, 1, 0.9],
    ]) {
      k.add(STONE, lump(r, sx, sy, sz, i * 3 + (s > 0 ? 50 : 0), 0.25, 1), {
        x: s * x,
        y,
        z,
      });
      if (y > 2.5 || x > 4)
        k.add(
          i % 2 ? LEAF : DEEP,
          lump(r * 0.62, 1.15, 0.35, 1, i + 70, 0.3, 1),
          { x: s * x, y: y + r * sy * 0.86, z },
        );
      i++;
    }
  for (const [x, y, r] of [
    [-1.6, 1.1, 1.7],
    [1.5, 1, 1.8],
    [0, 2.6, 1.8],
    [-1.5, 4.4, 1.6],
    [1.4, 4.6, 1.6],
    [0, 6, 1.5],
  ])
    k.add(STONE, lump(r, 1.15, 1.1, 0.7, 60 + y * 7, 0.2, 1), {
      x,
      y,
      z: -1.3,
    });
  k.add(STONE, lump(1.5, 1.6, 0.5, 1, 91, 0.2, 1), { y: 7.2, z: -0.9 });
  const m = mesh();
  // Tafla wody: próg, spad i pienista podstawa.
  const pts = [
    [7.62, -0.6],
    [7.6, 0.35],
    [7.2, 0.62],
    [5, 0.72],
    [2.5, 0.8],
    [0.1, 0.86],
  ];
  for (let j = 1; j < pts.length; j++) {
    const [y0, z0] = pts[j - 1],
      [y1, z1] = pts[j];
    m.quad(
      'bio_water',
      [-1.45, y1, z1],
      [1.45, y1, z1],
      [1.45, y0, z0],
      [-1.45, y0, z0],
    );
  }
  m.into(k);
  for (let j = 0; j < 9; j++)
    k.add('bio_foam', new SphereGeometry(0.26 + hash(j) * 0.16, 9, 6), {
      x: -1.4 + j * 0.35,
      y: 0.12,
      z: 0.95 + hash(j, 2) * 0.3,
    });
  return k.finish();
}

/** Jezioro: tafla na 0,14 m i kamienny brzeg zachodzący na runo. */
function pond() {
  const k = kit();
  const n = 72;
  const shore = (a, e) => {
    const wob = 1 + 0.035 * Math.sin(a * 5 + 1) + 0.025 * Math.sin(a * 9);
    return [
      Math.cos(a) * (POND.rx * wob + e),
      Math.sin(a) * (POND.rz * wob + e),
    ];
  };
  const m = mesh();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU;
    const [ax, az] = shore(a, 0.05),
      [bx, bz] = shore(b, 0.05);
    m.tri('bio_water', [0, 0.14, 0], [bx, 0.14, bz], [ax, 0.14, az], false);
  }
  m.into(k);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    const [x, z] = shore(a, 0.2);
    k.add(
      STONE,
      lump(0.62, 1 + hash(i) * 0.3, 0.42 + hash(i, 1) * 0.18, 0.95, i, 0.2, 1),
      { x, y: 0.08, z },
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996,
      r = 0.45 + hash(i, 7) * 0.4;
    const x = Math.cos(a) * POND.rx * r,
      z = Math.sin(a) * POND.rz * r;
    if (Math.hypot(x, z + 0.5) < 4 || z < -6) continue;
    k.cyl(
      i % 3 ? LEAF : LIME,
      x,
      0.155,
      z,
      0.42 + hash(i) * 0.22,
      0.03,
      {},
      14,
    );
    if (i % 3 === 0)
      for (let p = 0; p < 6; p++)
        k.add('bio_petal', new SphereGeometry(0.1, 7, 5), {
          x: x + Math.cos(p) * 0.1,
          y: 0.24,
          z: z + Math.sin(p) * 0.1,
        });
  }
  // Wyspa drzewa.
  k.add('bio_moss', lump(3.9, 1, 0.14, 1, 3, 0.1, 3), { y: 0.1, z: -0.5 });
  return k.finish();
}

/** Ścieżki w jednej siatce: ciemny skraj niżej, płyty wyżej, więc skrzyżowania są czyste. */
function paths() {
  const k = kit();
  const m = mesh();
  for (const [id, y, e] of [
    [FRAME, 0.008, 0.16],
    ['bio_path', 0.018, 0],
  ]) {
    for (const { r, w } of RINGS) {
      const n = 96;
      const p = (a, q) => [Math.sin(a) * q, y, Math.cos(a) * q];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          b = ((i + 1) / n) * TAU;
        m.quad(
          id,
          p(a, r - w / 2 - e),
          p(a, r + w / 2 + e),
          p(b, r + w / 2 + e),
          p(b, r - w / 2 - e),
          false,
        );
      }
    }
    for (const [x0, z0, x1, z1, w] of WALKS) {
      const l = Math.hypot(x1 - x0, z1 - z0);
      const nx = (-(z1 - z0) / l) * (w / 2 + e),
        nz = ((x1 - x0) / l) * (w / 2 + e);
      m.quad(
        id,
        [x0 + nx, y, z0 + nz],
        [x1 + nx, y, z1 + nz],
        [x1 - nx, y, z1 - nz],
        [x0 - nx, y, z0 - nz],
        false,
      );
    }
  }
  return m.into(k).finish();
}

/** Geodezyjna sfera: szkło licem do środka, kratownica i panele słoneczne pod szczytem. */
function dome() {
  const k = kit();
  const { radius, centerY, detail } = DOME;
  const p = new IcosahedronGeometry(radius, detail).attributes.position;
  const m = mesh();
  const edges = new Map();
  const nodes = new Map();
  const key = (v) => v.map((c) => Math.round(c * 20)).join();
  // Śluza przecina kopułę: szkło ma otwór na przejście, pręty kończą się na jej obudowie.
  const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2);
  const inGate = (v) =>
    Math.abs(v[0]) < GATE.halfWidth - 0.1 && v[1] < GATE.height - 0.1;
  const inPassage = (t) =>
    Math.max(...t.map((v) => v[2])) * Math.min(...t.map((v) => v[2])) > 0 &&
    Math.min(...t.map((v) => Math.abs(v[2]))) > GATE.z - 1 &&
    Math.min(...t.map((v) => v[0])) < 2.2 &&
    Math.max(...t.map((v) => v[0])) > -2.2 &&
    Math.min(...t.map((v) => v[1])) < 3.4;
  const glass = (a, b, c, level) => {
    if (!inPassage([a, b, c])) return m.tri('glass_clear', a, b, c, false);
    if (level === 0) return;
    const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
    for (const t of [
      [a, ab, ca],
      [ab, b, bc],
      [ca, bc, c],
      [ab, bc, ca],
    ])
      glass(...t, level - 1);
  };
  const clip = (a, b) => {
    if (Math.abs(a[2]) < GATE.z - 1 && Math.abs(b[2]) < GATE.z - 1)
      return [a, b];
    if (inGate(a) && inGate(b)) return undefined;
    if (inGate(b)) return clip(b, a);
    if (!inGate(a)) return [a, b];
    let [inside, outside] = [a, b];
    for (let i = 0; i < 12; i++) {
      const c = mid(inside, outside);
      if (inGate(c)) inside = c;
      else outside = c;
    }
    return [inside, b];
  };
  for (let i = 0; i < p.count; i += 3) {
    const t = [0, 1, 2].map((j) => [
      p.getX(i + j),
      p.getY(i + j) + centerY,
      p.getZ(i + j),
    ]);
    if (t.every((v) => v[1] < 0.2)) continue;
    if (
      t.every(
        (v) =>
          Math.abs(v[0]) < GATE.halfWidth - 0.4 && v[1] < GATE.height - 0.2,
      )
    )
      continue;
    const c = [0, 1, 2].map((a) => (t[0][a] + t[1][a] + t[2][a]) / 3);
    const lamp =
      c[1] > 26 && hash(Math.round(c[0] * 3), Math.round(c[2] * 3)) > 0.62;
    const inset = (v, f, o) =>
      v.map(
        (x, a) =>
          c[a] +
          (x - c[a]) * f -
          ((a === 1 ? c[1] - centerY : c[a]) / radius) * o,
      );
    glass(t[0], t[2], t[1], 4);
    if (lamp)
      m.tri(
        'light_panel',
        ...[t[0], t[2], t[1]].map((v) => inset(v, 0.72, 0.18)),
        false,
      );
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ])
      edges.set([key(t[a]), key(t[b])].sort().join('|'), [t[a], t[b]]);
    for (const v of t) nodes.set(key(v), v);
  }
  // Pręty: skrzynkowy przekrój wzdłuż krawędzi, szerszy do środka sfery.
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norm = (a) => a.map((x) => x / Math.hypot(...a));
  for (const edge of edges.values()) {
    const cut = clip(...edge);
    if (!cut) continue;
    const [a, b] = cut;
    const along = norm(sub(b, a));
    const out = norm([
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2 - centerY,
      (a[2] + b[2]) / 2,
    ]);
    const side = cross(along, out);
    const q = (v, s, o) => v.map((x, i) => x + side[i] * s * 0.13 - out[i] * o);
    m.quad(WHITE, q(a, -1, 0.22), q(a, 1, 0.22), q(b, 1, 0.22), q(b, -1, 0.22));
    for (const s of [-1, 1])
      m.quad(
        FRAME,
        q(a, s, 0.22),
        q(b, s, 0.22),
        q(b, s, -0.05),
        q(a, s, -0.05),
      );
  }
  m.into(k);
  for (const v of nodes.values())
    if (v[1] > 0.3 && !(Math.abs(v[2]) > GATE.z - 1 && inGate(v)))
      k.add(FRAME, new IcosahedronGeometry(0.3, 1), {
        x: v[0],
        y: v[1],
        z: v[2],
      });
  return k.finish();
}

/** Cokół sfery z rabatą i zielonym neonem; przerwa na śluzy. */
function plinth() {
  const k = kit();
  const m = mesh();
  const n = 120;
  const r0 = 31.7,
    r1 = 33.05;
  // Punkty w świetle śluzy dosunięte do jej boku, więc cokół kończy się równo na ścianie.
  const end = GATE.halfWidth + 0.08;
  const p = (a, r, y) => {
    const x = Math.sin(a) * r;
    if (Math.abs(x) >= end) return [x, y, Math.cos(a) * r];
    return [
      Math.sign(x) * end,
      y,
      Math.sign(Math.cos(a)) * Math.sqrt(r * r - end * end),
    ];
  };
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [z0, z1] = [r0, r1].map((r) => sz * Math.sqrt(r * r - end * end));
      m.quad(
        WHITE,
        [sx * end, 0, z0],
        [sx * end, 0, z1],
        [sx * end, 1, z1],
        [sx * end, 1, z0],
      );
    }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU;
    if (Math.max(Math.abs(Math.sin(a)), Math.abs(Math.sin(b))) * r1 <= end)
      continue;
    const strip = (id, ra, ya, rb, yb) =>
      m.quad(id, p(a, ra, ya), p(b, ra, ya), p(b, rb, yb), p(a, rb, yb));
    strip(WHITE, r0, 0, r0, 0.62);
    strip('neon_green', r0, 0.62, r0, 0.7);
    strip(WHITE, r0, 0.7, r0, 1);
    strip(WHITE, r0, 1, r0 + 0.25, 1);
    strip('bio_moss', r0 + 0.25, 0.96, r1, 0.96);
    strip(FRAME, r1, 0.96, r1, -0.5);
    // Przeszklenie oddziela rabatę od alejki przy wewnętrznej krawędzi cokołu.
    strip('glass_clear', r0, 1, r0, 3.2);
    strip(FRAME, r0, 3.2, r0, 3.25);
    strip(FRAME, r0, 3.25, r0 + 0.08, 3.25);
  }
  return m.into(k).finish();
}

/** Okrągłe runo pod całą sferą; dysk z pierścieni, żeby światło liczyło się gęsto. */
function ground() {
  const k = kit();
  const m = mesh();
  const n = 72;
  const p = (i, r) => [
    Math.sin((i / n) * TAU) * r,
    0,
    Math.cos((i / n) * TAU) * r,
  ];
  for (let r = 0; r < 6; r++)
    for (let i = 0; i < n; i++)
      m.quad(
        'bio_moss',
        p(i, r * 5.5),
        p(i, (r + 1) * 5.5),
        p(i + 1, (r + 1) * 5.5),
        p(i + 1, r * 5.5),
        false,
      );
  return m.into(k).finish();
}

/** Belka prostokątna między punktami; pionowe boki, więc działa też na rampie. */
function bar(m, id, a, b, w, h) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const nx = (-(b[2] - a[2]) / l) * (w / 2),
    nz = ((b[0] - a[0]) / l) * (w / 2);
  const c = (p, s, y) => [p[0] + nx * s, p[1] + y, p[2] + nz * s];
  const ring = (p) => [c(p, -1, 0), c(p, 1, 0), c(p, 1, h), c(p, -1, h)];
  const A = ring(a),
    B = ring(b);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad(id, A[i], B[i], B[j], A[j], false);
  }
  m.quad(id, A[0], A[1], A[2], A[3], false).quad(
    id,
    B[3],
    B[2],
    B[1],
    B[0],
    false,
  );
}

/** Balustrada: słupki, pochwyt, szyba i zielona listwa. */
function railing(k, m, a, b) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.9));
  const at = (t, y) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t + y,
    a[2] + (b[2] - a[2]) * t,
  ];
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = at(i / n, 0);
    k.span(FRAME, x - 0.04, x + 0.04, y - 0.2, y + 1.04, z - 0.04, z + 0.04);
  }
  bar(m, WHITE, at(0, 1.02), at(1, 1.02), 0.11, 0.08);
  bar(m, 'neon_green', at(0, 0.1), at(1, 0.1), 0.05, 0.05);
  m.quad('glass_clear', at(0, 0.2), at(1, 0.2), at(1, 0.98), at(0, 0.98));
}

/** Kładka z podestami i czterema rampami (współrzędne świata). */
function skywalk() {
  const k = kit();
  const m = mesh();
  const { y, z, half, x: X, w, deck, south, north } = SKY;
  const inner = X - w;
  const T = 0.14;
  k.span('wood', -inner, inner, y - T, y, z - half, z + half);
  for (const e of [-1, 1]) {
    k.span(
      WHITE,
      -inner,
      inner,
      y - 0.3,
      y - 0.02,
      z + e * half - 0.07 + e * 0.07,
      z + e * half + 0.07 + e * 0.07,
    );
    railing(
      k,
      m,
      [-inner, y, z + e * (half - 0.02)],
      [inner, y, z + e * (half - 0.02)],
    );
  }
  for (const s of [-1, 1]) {
    k.span(
      'wood',
      Math.min(s * inner, s * (X + w)),
      Math.max(s * inner, s * (X + w)),
      y - T,
      y,
      deck[0],
      deck[1],
    );
    railing(
      k,
      m,
      [s * (X + w - 0.02), y, deck[0]],
      [s * (X + w - 0.02), y, deck[1]],
    );
    railing(
      k,
      m,
      [s * (inner + 0.02), y, deck[0]],
      [s * (inner + 0.02), y, z - half],
    );
    railing(
      k,
      m,
      [s * (inner + 0.02), y, z + half],
      [s * (inner + 0.02), y, deck[1]],
    );
    for (const [z0, z1] of [
      [deck[1], south],
      [deck[0], north],
    ]) {
      bar(m, 'wood', [s * X, y - T, z0], [s * X, -T, z1], w * 2, T);
      for (const e of [-1, 1]) {
        bar(
          m,
          WHITE,
          [s * X + e * (w + 0.06), y - 0.3, z0],
          [s * X + e * (w + 0.06), -0.3, z1],
          0.12,
          0.31,
        );
        railing(
          k,
          m,
          [s * X + e * (w - 0.02), y, z0],
          [s * X + e * (w - 0.02), 0.02, z1],
        );
      }
    }
    for (const sx of [6.5, 13.5]) {
      k.cyl(WHITE, s * sx, (y - T) / 2, z, 0.16, y - T, {}, 14, 0.24);
      k.span(
        FRAME,
        s * sx - 0.12,
        s * sx + 0.12,
        y - 0.34,
        y - T - 0.005,
        z - half,
        z + half,
      );
    }
    for (const e of [-1, 1])
      for (const dz of deck)
        k.cyl(
          WHITE,
          s * X + e * (w - 0.2),
          (y - T) / 2,
          dz + (dz === deck[0] ? 0.2 : -0.2),
          0.12,
          y - T,
          {},
          12,
        );
  }
  return m.into(k).finish();
}

/** Śluza: fasada z tunelem 4,4 × 3,4 m w głąb −Z i ościeżnicą drzwi 4 × 3 m. */
function gate() {
  const k = kit();
  const W = GATE.halfWidth,
    H = GATE.height,
    D = 4.7;
  for (const s of [-1, 1]) {
    const x = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    k.span(WHITE, ...x(2.2, W), 0, H, -D, 0);
    k.span(FRAME, ...x(2, 2.2), 0, 3.4, -D, -4.1);
    k.span(FRAME, ...x(2.2, 2.62), 0, 3.82, 0, 0.14);
    k.span('neon_green', ...x(2.34, 2.42), 0.2, 3.6, 0.14, 0.17);
    k.span(FRAME, ...x(2.62, W + 0.06), 0, 0.5, 0, 0.1);
    k.span(FRAME, ...x(W - 0.35, W + 0.1), 0.5, H, -0.4, 0.3);
    k.span(DEEP, ...x(3.3, 7.5), 0.9, 4.6, 0, 0.05);
    const m = mesh();
    for (let i = 0; i < 150; i++) {
      const lx = s * (3.5 + hash(i, s + 3) * 3.8),
        ly = 1.7 + hash(i, 8) * 2.8;
      blade(
        m,
        [LEAF, LIME, BLUE][i % 3],
        (u, v, h) => [lx + v, ly - u * 0.9, 0.06 + h * 0.6 + u * 0.15],
        0.85,
        0.2,
        { rise: 1.1, droop: 1, n: 3 },
      );
    }
    m.into(k);
    k.span(FRAME, ...x(3.15, 3.3), 0.75, 4.75, 0, 0.16);
    k.span(FRAME, ...x(7.5, 7.65), 0.75, 4.75, 0, 0.16);
    k.span(FRAME, ...x(3.3, 7.5), 0.75, 0.9, 0, 0.4);
    k.span(FRAME, ...x(3.3, 7.5), 4.6, 4.75, 0, 0.16);
    // Wnętrze tunelu: ciemna lamperia, wręgi i dysze odkażania zamiast gładkiej białej płyty.
    k.span(FRAME, ...x(2.14, 2.2), 0, 1.05, -4.1, 0);
    k.span('neon_green', ...x(2.12, 2.16), 1.05, 1.1, -4.05, -0.05);
    k.span(FRAME, ...x(2.15, 2.2), 2.32, 2.44, -4.1, 0);
    k.span('light_panel', ...x(2.16, 2.2), 2.5, 2.58, -3.9, -0.3);
    for (const z of [-4.05, -2.75, -1.45, -0.15]) {
      k.span(FRAME, ...x(2.08, 2.2), 0, 3.4, z - 0.05, z + 0.05);
      k.cyl(WHITE, s * 2.06, 2.38, z, 0.05, 0.1, { rz: Q }, 10);
    }
  }
  k.span(WHITE, -2.2, 2.2, 3.4, H, -D, 0);
  k.span(FRAME, -2, 2, 3, 3.4, -D, -4.1);
  k.span(FRAME, -2.2, 2.2, 3.4, 3.82, 0, 0.14);
  for (const z of [-4.05, -2.75, -1.45, -0.15])
    k.span(FRAME, -2.2, 2.2, 3.3, 3.4, z - 0.05, z + 0.05);
  k.span(FRAME, -0.5, 0.5, 3.36, 3.4, -4, -0.1);
  k.span('light_panel', -0.12, 0.12, 3.33, 3.36, -3.8, -0.3);
  k.span(FRAME, -W - 0.15, W + 0.15, H, H + 0.22, -D, 0.25);
  k.span('neon_green', -W + 0.5, W - 0.5, H + 0.06, H + 0.14, 0.25, 0.28);
  return k.finish();
}

/** Słupek oświetlenia ścieżki 1,1 m. */
function lamp(glow) {
  return () => {
    const k = kit();
    k.cyl(FRAME, 0, 0.04, 0, 0.16, 0.08, {}, 14);
    k.cyl(WHITE, 0, 0.48, 0, 0.07, 0.84, {}, 12);
    k.cyl(glow, 0, 0.98, 0, 0.1, 0.2, {}, 14);
    k.cyl(WHITE, 0, 1.12, 0, 0.05, 0.1, {}, 14, 0.17);
    return k.finish();
  };
}

/** Wysoka lampa wzrostowa 5 m z pierścieniem. */
function growLamp() {
  const k = kit();
  k.cyl(FRAME, 0, 0.08, 0, 0.32, 0.16, {}, 16);
  k.cyl(WHITE, 0, 2.5, 0, 0.07, 5, {}, 12, 0.12);
  k.add(WHITE, new TorusGeometry(0.75, 0.08, 10, 32), { y: 4.9, rx: Q });
  k.add('light_panel', new TorusGeometry(0.75, 0.05, 8, 32), {
    y: 4.82,
    rx: Q,
  });
  for (let i = 0; i < 3; i++)
    k.box(
      WHITE,
      Math.cos((i * TAU) / 3) * 0.37,
      4.9,
      Math.sin((i * TAU) / 3) * 0.37,
      0.75,
      0.05,
      0.05,
      { ry: (-i * TAU) / 3 },
    );
  return k.finish();
}

/** Ławka o opływowym kształcie 2,4 × 0,9; siada się przodem do +Z. */
function bench() {
  const k = kit();
  for (const x of [-0.9, 0.9])
    k.span(FRAME, x - 0.06, x + 0.06, 0, 0.4, -0.22, 0.22);
  k.span(WHITE, -1.2, 1.2, 0.38, 0.47, -0.28, 0.26);
  k.span(WHITE, -1.2, 1.2, 0.58, 0.9, -0.35, -0.28);
  for (const x of [-0.9, 0.9]) k.box(FRAME, x, 0.64, -0.33, 0.06, 0.52, 0.05);
  k.span('neon_green', -1.1, 1.1, 0.33, 0.38, 0.1, 0.16);
  return k.finish();
}

/** Tablica informacyjna: pole 1,2 × 1,2 m na wysokości 1,5 m, lico na +Z. */
function totem() {
  const k = kit();
  for (const x of [-0.62, 0.62])
    k.span(FRAME, x - 0.05, x + 0.05, 0, 2.2, -0.05, 0.05);
  k.span(WHITE, -0.62, 0.62, 0.85, 2.15, -0.04, 0.04);
  k.span('neon_green', -0.57, 0.57, 2.2, 2.25, -0.03, 0.03);
  return k.finish();
}

/** Kapsuła terrarium 1,2 × 2 m ze spiralą korzeni. */
function pod() {
  const k = kit();
  k.cyl(WHITE, 0, 0.3, 0, 0.6, 0.6, {}, 24, 0.7);
  k.cyl('neon_green', 0, 0.62, 0, 0.61, 0.05, {}, 24);
  k.cyl('glass_clear', 0, 1.2, 0, 0.55, 1.1, {}, 24);
  k.cyl(WHITE, 0, 1.85, 0, 0.45, 0.22, {}, 24, 0.6);
  k.cyl('bio_moss', 0, 0.68, 0, 0.52, 0.08, {}, 20);
  const m = mesh();
  for (let i = 0; i < 9; i++)
    blade(m, i % 2 ? LIME : BLUE, frame(i * 2.4, 0, 0.72, 0), 0.5, 0.09, {
      rise: 1.6,
      droop: 1.2,
    });
  return m.into(k).finish();
}

/** Wisząca wyspa ogrodu 3 m: misa z paprociami i pnączami; bryła 3 × 2 × 3 m. */
function hangingGarden() {
  const k = kit();
  k.cyl(WHITE, 0, -0.35, 0, 1.45, 0.5, {}, 28, 1.05);
  k.cyl(FRAME, 0, -0.78, 0, 1.05, 0.36, {}, 24, 0.5);
  k.cyl('neon_green', 0, -0.62, 0, 1.08, 0.06, {}, 28);
  k.add(FRAME, new TorusGeometry(1.45, 0.07, 8, 32), { y: -0.1, rx: Q });
  k.cyl('bio_moss', 0, -0.08, 0, 1.4, 0.1, {}, 24);
  k.cyl(FRAME, 0, 0.95, 0, 0.16, 0.1, {}, 12);
  const m = mesh();
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    const [x, z] = [Math.cos(a) * 1.4, Math.sin(a) * 1.4];
    const [sx, sz] = [-Math.sin(a) * 0.03, Math.cos(a) * 0.03];
    m.quad(
      FRAME,
      [x - sx, -0.08, z - sz],
      [x + sx, -0.08, z + sz],
      [sx, 0.95, sz],
      [-sx, 0.95, -sz],
    );
  }
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996,
      r = 0.2 + (i / 26) * 1.0;
    blade(
      m,
      [LEAF, LIME, BLUE][i % 3],
      frame(a, Math.sin(a) * r, -0.05, Math.cos(a) * r),
      0.8,
      0.13,
      { rise: 1.3, droop: 1.1 },
    );
  }
  // Pnącza przewieszone przez krawędź.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const at = frame(a, Math.sin(a) * 1.4, -0.05, Math.cos(a) * 1.4);
    blade(
      m,
      i % 2 ? LIME : LEAF,
      (u, v, h) => at(u * 0.22, v, -u * (0.9 + hash(i) * 0.5) + h * 0.05),
      0.75,
      0.1,
      { rise: 0.4, droop: 0.4 },
    );
  }
  m.into(k);
  for (let i = 0; i < 6; i++)
    k.add(
      i % 2 ? 'bio_petal' : 'bio_petal_gold',
      new IcosahedronGeometry(0.09, 0),
      {
        x: Math.cos(i * 1.05) * 0.8,
        y: 0.35 + hash(i) * 0.3,
        z: Math.sin(i * 1.05) * 0.8,
      },
    );
  const root = k.finish();
  // Część ruchoma mechanizmu stoi na y = 0.
  root.traverse((o) => o.geometry?.translate(0, 0.96, 0));
  return root;
}

/** Szafka techniczna ogrodu 1,2 × 1,55 × 0,5 m z rurami; panel na +Z w płaszczyźnie z = 0,25. */
function pumpBox() {
  const k = kit();
  k.span(FRAME, -0.6, 0.6, 0, 0.14, -0.25, 0.25);
  k.span(WHITE, -0.56, 0.56, 0.14, 1.5, -0.22, 0.22);
  k.span(FRAME, -0.6, 0.6, 1.5, 1.56, -0.25, 0.25);
  k.span(FRAME, -0.34, 0.34, 0.75, 1.42, 0.22, 0.25);
  k.span('neon_amber', -0.5, 0.5, 0.62, 0.66, 0.22, 0.235);
  for (let i = 0; i < 4; i++)
    k.span(FRAME, -0.46, 0.46, 0.22 + i * 0.09, 0.26 + i * 0.09, 0.22, 0.235);
  for (const s of [-1, 1]) {
    k.cyl('bio_stone', s * 0.72, 0.55, -0.05, 0.07, 1.1, {}, 12);
    k.cyl('bio_stone', s * 0.62, 1.1, -0.05, 0.07, 0.24, { rz: Q }, 12);
    k.cyl(FRAME, s * 0.72, 0.5, -0.05, 0.11, 0.06, {}, 12);
  }
  return k.finish();
}

/** Grzyby świecące w runie. */
function mushrooms() {
  const k = kit();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996,
      r = 0.1 + i * 0.065,
      h = 0.2 + hash(i, 2) * 0.32;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    k.cyl(WHITE, x, h / 2, z, 0.025, h, {}, 7, 0.035);
    const cap = new SphereGeometry(0.08 + hash(i) * 0.07, 9, 4, 0, TAU, 0, Q);
    k.add(i % 2 ? 'neon_blue' : 'bio_petal', cap, { x, y: h - 0.02, z });
  }
  return k.finish();
}

export const MODELS = {
  bio_palm_a: palm(8.4, 1.4, 14, 3.7, LEAF, 1),
  bio_palm_b: palm(6.2, -0.9, 13, 3.2, LIME, 5),
  bio_palm_c: palm(11, 1.9, 15, 4.2, LEAF, 9),
  bio_palm_low: palm(1.5, 0.15, 12, 2.4, BLUE, 12),
  bio_fern: fern(LEAF, 13, 1.25),
  bio_fern_lime: fern(LIME, 11, 0.95),
  bio_banana: banana(LEAF, 9, 2.7, 1.9),
  bio_banana_low: banana(BLUE, 8, 1.9, 0.7),
  bio_bush: bush(LEAF, DEEP, 22, 1.15),
  bio_bush_blue: bush(BLUE, LEAF, 20, 0.95),
  bio_flowers_violet: flowers('bio_petal', 'neon_amber'),
  bio_flowers_gold: flowers('bio_petal_gold', 'neon_white'),
  bio_bamboo: bamboo,
  bio_rock_a: rock(1.5, 1.15, 1.2, 2),
  bio_rock_b: rock(0.95, 0.8, 1.05, 8),
  bio_giant_tree: giantTree,
  bio_cliff: cliff,
  bio_pond: pond,
  bio_paths: paths,
  bio_dome: dome,
  bio_plinth: plinth,
  bio_ground: ground,
  bio_skywalk: skywalk,
  bio_gate: gate,
  bio_lamp_amber: lamp('neon_amber'),
  bio_lamp_green: lamp('neon_green'),
  bio_grow_lamp: growLamp,
  bio_bench: bench,
  bio_totem: totem,
  bio_pod: pod,
  bio_mushrooms: mushrooms,
  bio_hanging_garden: hangingGarden,
  bio_pump: pumpBox,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
