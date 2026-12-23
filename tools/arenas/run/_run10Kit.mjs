// Mapa run10 „Skład 7”: powłoka hali (posadzka, ściany, dach z dziurami, słupy, kratownice) i pomocniki konstrukcji.
// Plik z prefiksem `_` nie jest generatorem.
import {
  R,
  vec,
  box,
  deck,
  ceilingSlab,
  segmentedWall,
  Q,
  dims,
} from './_run3Kit.mjs';

export const X0 = -30;
export const X1 = 30;
export const Z0 = -42;
export const Z1 = 42;
export const ROOF_Y = 12.8; // spód płyty dachu; nad nim leży płyta 0,25 m
export const WALL_T = 0.3;
/** Wnętrze ścian: lico leży w ±(30 − 0,3) i ±(42 − 0,3). */
export const FX = X1 - WALL_T;
export const FZ = Z1 - WALL_T;

export const COLUMN_X = [-20, -10, 0, 10, 20];
export const COLUMN_Z = [-36, -24, -12, 0, 12, 24, 36];

/** Dziury w dachu: środek i bok kwadratu (m). Pod nimi leżą snopy zimnego światła. */
export const HOLES = [
  { x: -14, z: -5, s: 4 },
  { x: 16, z: -13, s: 4 },
  { x: 0.5, z: 26, s: 4 },
];

/** Prosty deterministyczny generator pseudolosowy (mulberry32). */
export function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let v = Math.imul(t ^ (t >>> 15), 1 | t);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/** Prostopadłościan o podanych granicach (min/max), zamiast środka i wymiarów. */
export function span(k, x0, x1, y0, y1, z0, z1, material, opts = {}) {
  return box(
    k,
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    (z0 + z1) / 2,
    x1 - x0,
    y1 - y0,
    z1 - z0,
    material,
    opts,
  );
}

/** Odcinki [a, b] z wycięciem przerw. */
function cut(a, b, gaps) {
  let out = [[a, b]];
  for (const [g0, g1] of gaps)
    out = out.flatMap(([s0, s1]) => {
      if (g1 <= s0 || g0 >= s1) return [[s0, s1]];
      const parts = [];
      if (g0 > s0) parts.push([s0, g0]);
      if (g1 < s1) parts.push([g1, s1]);
      return parts;
    });
  return out.filter(([s0, s1]) => s1 - s0 > 0.05);
}

/**
 * Jedna ściana hali. `axis` = 'x' (biegnie wzdłuż X na z = at) albo 'z'.
 * `side`: kierunek do wnętrza hali (+1 / −1). `holes`: [od, do, wysokość] przejść od posadzki.
 * Dolne 2,2 m to malowana cegła, wyżej naprzemiennie cegła i blacha falista w modułach 6 m, żebra co 6 m.
 */
export function hallWall(
  k,
  axis,
  at,
  side,
  holes = [],
  { skipRibs = [], trimGaps = [] } = {},
) {
  const a = axis === 'x' ? X0 : Z0,
    b = axis === 'x' ? X1 : Z1;
  const put = (lo, hi, y0, y1, material, depth = WALL_T, off = 0) => {
    const c = at + side * (depth / 2 + off);
    if (axis === 'x')
      span(k, lo, hi, y0, y1, c - depth / 2, c + depth / 2, material);
    else span(k, c - depth / 2, c + depth / 2, y0, y1, lo, hi, material);
  };
  const door = holes.map(([lo, hi]) => [lo, hi]);
  // Pas dolny (beton) i górny (rdza / blacha falista) w modułach 6 m między żebrami: naklejki mieszczą się na jednej bryle.
  const n = Math.round((b - a) / 6);
  for (let i = 0; i < n; i++) {
    const lo = a + i * 6,
      hi = lo + 6;
    const material =
      (i + (Math.round(at) > 0 ? 1 : 0)) % 2 ? 'run10_lime' : 'corrugated';
    for (const [s0, s1] of cut(lo, hi, door)) {
      put(s0, s1, 0, 2.2, 'run10_green');
      put(s0, s1, 2.2, 13, material);
    }
    for (const [g0, g1, h] of holes)
      if (g1 > lo && g0 < hi) {
        const s0 = Math.max(g0, lo),
          s1 = Math.min(g1, hi);
        if (h < 2.2) put(s0, s1, h, 2.2, 'run10_green');
        put(s0, s1, Math.max(h, 2.2), 13, material);
      }
  }
  // Żebra co 6 m wystają 0,22 m do wnętrza; w otworach przejść i za rolecikami ich brak.
  for (let c = a + 6; c < b - 1; c += 6) {
    if (door.some(([g0, g1]) => c > g0 - 0.4 && c < g1 + 0.4)) continue;
    if (skipRibs.some((x) => Math.abs(x - c) < 3)) continue;
    put(c - 0.2, c + 0.2, 0, 12.9, 'metal', 0.22, WALL_T);
  }
  for (const y of [4.6, 8.4]) {
    for (const [s0, s1] of cut(
      axis === 'x' ? a + 0.42 : a,
      axis === 'x' ? b - 0.42 : b,
      y === 4.6 ? [...door, ...trimGaps] : door,
    ))
      put(s0, s1, y - 0.16, y + 0.16, 'trim', 0.12, WALL_T);
  }
}

/** Posadzka: jedna duża płyta i bryła „lustra” pod nią tylko dla głębokości. */
export function floor(k) {
  return deck(k, R(X0, X1, Z0, Z1), 0, 'concrete_raw_cast', 1);
}

/** Płyta dachu z otworami; każdy otwór to prostokąt [x0,x1,z0,z1]. */
export function roof(k) {
  const holes = HOLES.map((h) => [
    h.x - h.s / 2,
    h.x + h.s / 2,
    h.z - h.s / 2,
    h.z + h.s / 2,
  ]);
  // Podział na pasy wzdłuż Z: każdy pas przecięty otworami w X.
  const zs = [...new Set([Z0, Z1, ...holes.flatMap((h) => [h[2], h[3]])])].sort(
    (u, v) => u - v,
  );
  for (let i = 1; i < zs.length; i++) {
    const zlo = zs[i - 1],
      zhi = zs[i],
      mid = (zlo + zhi) / 2;
    const gaps = holes
      .filter((h) => h[2] < mid && h[3] > mid)
      .map((h) => [h[0], h[1]]);
    for (const [lo, hi] of cut(X0, X1, gaps))
      ceilingSlab(k, R(lo, hi, zlo, zhi), ROOF_Y, 'roof_tar', 0.25);
  }
  // Krawędzie otworów: zgięta blacha i obrzeże.
  for (const [x0, x1, z0, z1] of holes) {
    span(
      k,
      x0 - 0.15,
      x1 + 0.15,
      ROOF_Y - 0.12,
      ROOF_Y,
      z0 - 0.15,
      z0,
      'rust',
      { ceiling: true },
    );
    span(
      k,
      x0 - 0.15,
      x1 + 0.15,
      ROOF_Y - 0.12,
      ROOF_Y,
      z1,
      z1 + 0.15,
      'rust',
      { ceiling: true },
    );
    span(k, x0 - 0.15, x0, ROOF_Y - 0.12, ROOF_Y, z0, z1, 'rust', {
      ceiling: true,
    });
    span(k, x1, x1 + 0.15, ROOF_Y - 0.12, ROOF_Y, z0, z1, 'rust', {
      ceiling: true,
    });
  }
}

/** Kratownica nad całą szerokością hali na z: pas dolny i górny oraz zastrzały co 3 m. */
export function truss(k, z, opts = {}) {
  const lo = 11.0,
    hi = 12.65;
  const w = X1 - X0;
  box(k, 0, lo, z, w, 0.18, 0.3, 'machine', { ceiling: true });
  box(k, 0, hi, z, w, 0.16, 0.3, 'metal', { ceiling: true });
  const step = 3;
  const n = Math.round(w / step);
  for (let i = 0; i < n; i++) {
    const x = X0 + step * (i + 0.5);
    const dy = hi - lo;
    const up = i % 2 === 0;
    box(k, x, (hi + lo) / 2, z, Math.hypot(step, dy), 0.11, 0.14, 'trim', {
      ceiling: true,
      rotation: vec(0, 0, (up ? 1 : -1) * Math.atan2(dy, step)),
    });
  }
  void opts;
}

/**
 * Schody pełne (każdy stopień od posadzki do wierzchu). (x, z) to początek biegu przy posadzce,
 * (dx, dz) kierunek wznoszenia (jedna oś), `width` szerokość biegu.
 */
export function stairsSolid(
  k,
  {
    x,
    z,
    dx = 0,
    dz = 0,
    width,
    top,
    material = 'tread_plate',
    rise = 0.21,
    guards = [],
  },
) {
  const count = Math.ceil(top / rise);
  const stepH = top / count;
  const depth = 0.32;
  const blocks = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) * depth;
    const alongX = dx !== 0;
    const h = stepH * (i + 1);
    blocks.push(
      box(
        k,
        x + dx * t,
        h / 2,
        z + dz * t,
        alongX ? depth : width,
        h,
        alongX ? width : depth,
        material,
        { walkable: true },
      ),
    );
  }
  const run = count * depth;
  for (const side of guards) {
    const edgeX = x + dz * (width / 2 - 0.06) * side;
    const edgeZ = z + dx * (width / 2 - 0.06) * side;
    const angle = Math.atan2(top, run);
    const railLength = Math.hypot(run, top);
    for (const [height, thickness] of [
      [1.03, 0.07],
      [0.48, 0.24],
    ])
      box(
        k,
        edgeX + (dx * run) / 2,
        top / 2 + height,
        edgeZ + (dz * run) / 2,
        dx ? railLength : 0.07,
        thickness,
        dz ? railLength : 0.07,
        'trim',
        { rotation: vec(-dz * angle, 0, dx * angle) },
      );
    for (let i = 0; i < count; i += 4) {
      const t = (i + 0.5) * depth;
      box(
        k,
        edgeX + dx * t,
        (i + 1) * stepH + 0.48,
        edgeZ + dz * t,
        0.08,
        0.96,
        0.08,
        'metal',
      );
    }
  }
  return { run, blocks, count };
}

/** Balustrada: słupki co 2 m, poręcz i pas pośredni; kolizja pełna (cienkie bryły). */
export function railing(k, axis, at, a, b, y, opts = {}) {
  const { material = 'metal', skipStart = false, skipEnd = false } = opts;
  const len = b - a;
  if (len < 0.1) return;
  const mid = (a + b) / 2;
  const at2 = (c, w, h, yy, m, depth = 0.05) =>
    axis === 'x'
      ? box(k, c, yy, at, w, h, depth, m)
      : box(k, at, yy, c, depth, h, w, m);
  at2(mid, len, 0.06, y + 1.05, 'trim');
  at2(mid, len, 0.05, y + 0.55, material);
  at2(mid, len, 0.12, y + 0.06, material);
  const n = Math.max(1, Math.round(len / 2));
  for (let i = skipStart ? 1 : 0; i <= (skipEnd ? n - 1 : n); i++)
    at2(a + (len * i) / n, 0.1, 0.98, y + 0.61, material, 0.1);
}

export { R, vec, box, deck, ceilingSlab, segmentedWall, Q, dims };
