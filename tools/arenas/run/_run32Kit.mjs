// Rzut, stałe i pomocnicze funkcje fabryki chipów (run32). Plik z prefiksem `_` nie jest generatorem.
// X na wschód, Z na południe. Kolejność produkcji i trasy taśm: docs/maps/run32.md.
import { R, vec } from './_runKit.mjs';
import { readFileSync } from 'node:fs';
import { PI, Q, box, hidden, still } from './_placeKit.mjs';

export const START_X = -6,
  EXIT_X = 16;
export const UP = 4.4,
  LOW = -4.4,
  TOP = 8,
  ROOF = 11.8;
/** Styk pojemnika z szyną: w niskich salach i na piętrze hali. */
export const RAIL = 3.85,
  RAIL_HI = 8.9;
/** Oś kolei walców przez szatnię. */
export const INGOT_Z = 19.4;
export const LITHO = { x: -3, z: 3.2 };
export const SPIRAL = { x: 11.5, z: 4.5, r: 2.7, turns: 4 };
export const LIFT = { x: 16.9, z: 11 };

export const CLEAN = 'run32_clean',
  PANEL = 'run32_panel',
  WET = 'run32_wet',
  GRIMY = 'run32_grimy',
  GLAZE = 'run32_glaze',
  TERRAZZO = 'run32_terrazzo',
  CANTEEN = 'run32_canteen',
  FILTER = 'run32_filter',
  MESH = 'run32_mesh',
  CREAM = 'run32_cream',
  HONEY = 'run32_honey',
  NAVY = 'run32_navy',
  MINT = 'run32_mint',
  LILAC = 'run32_lilac',
  COBALT = 'run32_cobalt',
  COAL = 'run32_coal',
  SILVER = 'run32_silver';
export const WARM = '#ffe2b4',
  COOL = '#cfe0ff',
  LITHO_LIGHT = '#ffb63c';

const room = (r, y, h, name, floor, ceil, wall) => ({
  r,
  y,
  h,
  name,
  ...(floor ? { floor } : {}),
  ...(ceil ? { ceil } : {}),
  ...(wall ? { wall } : {}),
});
export const ROOMS = {
  entry: room([-12, 4, 14, 26], 0, 4, 'Szatnia', TERRAZZO, PANEL, PANEL),
  crystal: room(
    [-30, -12, 14, 26],
    0,
    4,
    'Krystalizatornia',
    CLEAN,
    null,
    PANEL,
  ),
  saw: room([4, 16, 14, 26], 0, 4, 'Cięcie', CLEAN, PANEL, PANEL),
  wet: room([16, 30, 14, 26], 0, 4, 'Płukanie', WET, PANEL, GLAZE),
  hall: room([-18, 18, -8, 14], 0, 4, 'Hala światła', CLEAN, null, PANEL),
  etch: room([-30, -18, -8, 14], 0, 4, 'Trawialnia', CLEAN, PANEL, PANEL),
  chem: room([18, 30, -8, 14], 0, 4, 'Media', WET, GRIMY, GRIMY),
  inspect: room([-30, -14, -20, -8], 0, 4, 'Badanie', CLEAN, PANEL, PANEL),
  mount: room([-14, 8, -20, -8], 0, 4, 'Montaż', CLEAN, null, PANEL),
  pack: room([8, 30, -20, -8], 0, 4, 'Testy i pakowanie', WET, null, PANEL),
  // Piętro.
  crystalTop: room(
    [-30, -12, 14, 26],
    UP,
    3.5,
    'Krystalizatornia, góra',
    null,
    FILTER,
    PANEL,
  ),
  mountTop: room(
    [-14, 8, -20, -8],
    UP,
    3.5,
    'Montaż, góra',
    null,
    FILTER,
    PANEL,
  ),
  packTop: room(
    [8, 30, -20, -8],
    UP,
    3.5,
    'Pakowanie, góra',
    null,
    FILTER,
    PANEL,
  ),
  gallery: room([-18, 18, -8, 14], UP, 3.6, 'Galeria hali', null, null, PANEL),
  canteen: room(
    [-12, 4, 14, 26],
    UP,
    3.5,
    'Stołówka',
    TERRAZZO,
    CANTEEN,
    CANTEEN,
  ),
  laundry: room([-30, -18, 4, 14], UP, 3.5, 'Pralnia', TERRAZZO, GLAZE, GLAZE),
  liner: room([-30, -18, -8, 4], UP, 3.5, 'Linia R', CLEAN, FILTER, PANEL),
  fans: room([18, 30, -8, 14], UP, 3.5, 'Wentylatornia', MESH, GRIMY, GRIMY),
  // Dół.
  drain: room([-18, 0, -8, 8], LOW, 4, 'Ścieki', WET, GRIMY, GRIMY),
  vac: room([0, 18, -8, 8], LOW, 4, 'Próżnia', WET, GRIMY, GRIMY),
};
const O = (axis, at, c, w, y = 0, more = {}) => ({
  axis,
  at,
  c,
  w,
  y,
  h: 2.7,
  ...more,
});
/** Przepust kolei w ścianie: tylko pojemnik, nad głowami. */
const hatch = (axis, at, c) =>
  O(axis, at, c, 1, 0, { sill: 2.72, h: 3.96, bare: true, hatch: true });
const glass = { sill: 0.9, h: 2.9, glass: true };
export const OPENINGS = [
  O('x', 26, START_X, 2.4, 0, { h: 3 }),
  O('x', 14, -3, 7.6, 0, { h: 3.88 }),
  O('x', 14, -10.25, 2.2, 0, { h: 2.5 }),
  O('z', -12, 23, 2.2),
  hatch('z', -12, INGOT_Z),
  O('z', 4, 16.4, 2.2),
  hatch('z', 4, INGOT_Z),
  O('x', 14, 8, 2.2),
  O('z', 16, 20, 2),
  hatch('z', 16, 23.5),
  O('x', 14, 23.8, 2),
  hatch('x', 14, LIFT.x),
  O('x', 14, -21.4, 2.2),
  O('z', -18, -4.2, 2.6, 0, { h: 3 }),
  hatch('z', -18, -1),
  O('z', 18, 5, 2.2),
  O('x', -8, -21, 2.4),
  hatch('x', -8, -24),
  O('x', -8, -3, 3, 0, { h: 3 }),
  O('x', -8, 4.2, 2.2),
  O('x', -8, 21.6, 2.2),
  O('x', -8, 27.5, 2.2),
  O('z', -14, -10.3, 1.8),
  O('z', -14, -17.8, 2),
  O('z', -14, -14, 1.1, 0, { sill: 0.5, h: 1.6, bare: true, hatch: true }),
  O('z', 8, -10.2, 2),
  O('z', 8, -17.8, 2),
  O('x', -20, -22, 2),
  O('x', -20, 13.4, 3.2, 0, { h: 3.2 }),
  O('x', -20, 26.5, 2.5, 0, { h: 3.4 }),
  // Piętro.
  O('x', 14, -5, 8, UP, glass),
  O('z', -12, 19.6, 6, UP, glass),
  O('x', -8, -3, 8, UP, glass),
  O('x', 14, 2.3, 1.8, UP),
  O('z', -18, 12.7, 1.8, UP),
  O('z', -18, -6.8, 1.8, UP),
  O('z', 18, 12.7, 1.8, UP),
  O('z', 18, -6.8, 1.8, UP),
  O('x', 4, -20.6, 1.8, UP),
  // Dół.
  O('z', 0, -3.6, 2, LOW),
  O('z', 0, 4.4, 2, LOW),
];
const LO = [LOW, -0.4],
  MID = [0, UP - 0.02],
  HI = [UP, TOP],
  GABLE = [TOP, ROOF];
export const WALLS = [
  ...[26, 14, -8, -20].map((z) => ['x', z, -30.15, 30.15, ...MID]),
  ['z', -30, -19.85, 25.85, ...MID],
  ['z', 30, -19.85, 25.85, ...MID],
  ...[-18, 18].map((x) => ['z', x, -7.85, 13.85, ...MID]),
  ...[-12, 4, 16].map((x) => ['z', x, 14.15, 25.85, ...MID]),
  ...[-14, 8].map((x) => ['z', x, -19.85, -8.15, ...MID]),
  ['x', 26, -30.15, 4.15, ...HI],
  ['x', 14, -30.15, 30.15, ...HI],
  ['x', 4, -29.85, -18.15, ...HI],
  ['x', -8, -30.15, 30.15, ...HI],
  ['x', -20, -14.15, 30.15, ...HI],
  ['z', -30, -7.85, 25.85, ...HI],
  ['z', 30, -19.85, 13.85, ...HI],
  ...[-18, 18].map((x) => ['z', x, -7.85, 13.85, ...HI]),
  ...[-12, 4].map((x) => ['z', x, 14.15, 25.85, ...HI]),
  ...[-14, 8].map((x) => ['z', x, -19.85, -8.15, ...HI]),
  ['x', 14, -18.15, 18.15, ...GABLE],
  ['x', -8, -18.15, 18.15, ...GABLE],
  ...[-18, 18].map((x) => ['z', x, -7.85, 13.85, ...GABLE]),
  ['x', -8, -18.15, 18.15, ...LO],
  ['x', 8, -18.15, 18.15, ...LO],
  ...[-18, 0, 18].map((x) => ['z', x, -7.85, 7.85, ...LO]),
];
/** Otwory schodów: długość biegu 5,94 m, szerokość 1,75 m. */
export const HOLES = {
  canteen: R(-3.2, 2.74, 24.1, 25.83),
  laundry: R(-29.83, -28.1, 4.6, 10.54),
  fans: R(28.1, 29.83, 6.06, 12),
  west: R(-16.2, -10.26, -7.83, -6.1),
  east: R(10.26, 16.2, -7.83, -6.1),
};

const BAND = { [LOW]: [-6, -0.6], 0: [-1.6, 4.3], [UP]: [3.8, 14] };
/** Lampa pokoju `id`: widzi ją gracz w tym pokoju i kilka metrów za przejściem; `tall` = także z piętra. */
export function lit(
  k,
  id,
  x,
  y,
  z,
  color,
  power,
  range,
  { tall, ...opts } = {},
) {
  const { r, y: base } = ROOMS[id];
  const [x0, x1, z0, z1] = r,
    [y0, y1] = tall ? [-1.6, 9] : BAND[base];
  // Kremowe panele łatwo prześwietlić: biel świeci słabiej od neonów.
  const soft = color === WARM || color === COOL ? 0.6 : 0.85;
  k.light(x, base + y, z, color, Math.round(power * soft), range, {
    floorY: base,
    visibleFrom: {
      x0: x0 - 2.5,
      x1: x1 + 2.5,
      z0: z0 - 2.5,
      z1: z1 + 2.5,
      y0,
      y1,
    },
    ...opts,
  });
}
/** Belka świetlna pod stropem pokoju i jej światło. */
export function lamp(
  k,
  id,
  x,
  z,
  yaw = 0,
  color = WARM,
  power = 20,
  range = 9,
  opts,
) {
  const { y, h } = ROOMS[id];
  k.deco('run32_lamp', x, y + h, z, yaw);
  if (power)
    lit(k, id, x, h - 1.9, z, color, power, range, { priority: 3, ...opts });
}
/** Ekran mówiącego modelu na ścianie: rama i płótno `voiceScreen` w proporcji 3,2 : 1. */
export function voice(k, m, id, side, along, y, s = 1) {
  const [x, z] = m.hang(id, side, along, y, 'run31_voice', {
    gap: 0.16,
    scale: s,
  });
  const yaw = { n: 0, s: PI, w: Q, e: -Q }[side],
    out = 0.075 * s;
  k.setPieces.push({
    kind: 'voiceScreen',
    position: vec(
      x + Math.sin(yaw) * out,
      ROOMS[id].y + y,
      z + Math.cos(yaw) * out,
    ),
    yaw,
    size: { w: 2.56 * s, h: (2.56 * s) / 3.2 },
  });
}
/** Balustrada z modułów 2, 1,5 i 1 m bez przerw i zakładek; reszta idzie w skalę do ok. 7%. */
export function rail(k, axis, at, a, b, y) {
  const span = b - a;
  let best;
  for (let two = 0; two <= Math.ceil(span / 2); two++)
    for (let mid = 0; mid <= 1; mid++)
      for (let one = 0; one <= 1; one++) {
        const total = two * 2 + mid * 1.5 + one;
        if (!total) continue;
        const off = Math.abs(Math.log(span / total));
        if (!best || off < best.off - 1e-6)
          best = { off, f: span / total, list: [two, mid, one] };
      }
  let c = a;
  const [two, mid, one] = best.list;
  for (const [model, w] of [
    ...Array(two).fill(['run32_rail', 2]),
    ...Array(mid).fill(['run32_rail_15', 1.5]),
    ...Array(one).fill(['run32_rail_10', 1]),
  ]) {
    const len = w * best.f,
      s = c + len / 2;
    k.deco(
      model,
      axis === 'x' ? s : at,
      y,
      axis === 'x' ? at : s,
      axis === 'x' ? 0 : Q,
      Math.abs(best.f - 1) > 0.004 ? +best.f.toFixed(4) : undefined,
    );
    c += len;
  }
  const mid_ = (a + b) / 2;
  box(
    k,
    axis === 'x' ? mid_ : at,
    y + 0.55,
    axis === 'x' ? at : mid_,
    axis === 'x' ? span : 0.1,
    1.1,
    axis === 'x' ? 0.1 : span,
    'metal',
    hidden,
  );
}
/** Mebel z ciałem z kilku brył [x0, x1, y0, y1, z0, z1] w układzie modelu. */
export function solidParts(k, model, x, y, z, yaw, parts, scale) {
  k.deco(model, x, y, z, yaw, scale);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (const part of parts) {
    const [x0, x1, y0, y1, z0, z1] = part.map((v) => v * (scale ?? 1));
    const dx = (x0 + x1) / 2,
      dz = (z0 + z1) / 2;
    k.arena.block({
      size: vec(x1 - x0, y1 - y0, z1 - z0),
      position: vec(
        x + dx * c + dz * s,
        y + (y0 + y1) / 2,
        z - dx * s + dz * c,
      ),
      rotation: vec(0, yaw, 0),
      material: 'metal',
      ...hidden,
    });
  }
}
/** Lej stoi na czterech nogach. Pod wylotem zostaje rynna zasypowa. */
export function hopper(k, x, z, yaw) {
  const parts = [
    [-0.8, 0.8, 1.55, 2.36, -0.8, 0.8],
    [-0.55, 0.55, 1.1, 1.55, -0.55, 0.55],
    [-0.34, 0.34, 0.62, 1.1, -0.34, 0.34],
    [-0.2, 0.2, 0.28, 0.64, 0.1, 0.95],
  ];
  for (const a of [-0.7, 0.7])
    for (const b of [-0.7, 0.7])
      parts.push([a - 0.09, a + 0.09, 0, 1.55, b - 0.09, b + 0.09]);
  solidParts(k, 'run32_hopper', x, 0, z, yaw, parts);
}
/** Bryła o ośmiokątnym rzucie (dwa skrzyżowane prostopadłościany na oś). */
export function octagon(k, x, z, r, y0, y1) {
  for (let i = 0; i < 4; i++)
    k.arena.block({
      size: vec(2 * r * Math.cos(PI / 8), y1 - y0, 2 * r * Math.sin(PI / 8)),
      position: vec(x, (y0 + y1) / 2, z),
      rotation: vec(0, (PI / 4) * i, 0),
      material: 'metal',
      ...hidden,
    });
}
/** Szyna podwieszana wzdłuż łamanej (punkty [x, y, z], tylko odcinki poziome); `top(x, z)` = wysokość zawieszenia. */
export function track(k, points, top) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y, z0] = points[i - 1],
      [x1, y1, z1] = points[i];
    if (Math.abs(y1 - y) > 0.01) continue;
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0),
      len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0),
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    const bar = (off, dy, w, h, extra, mat) =>
      box(
        k,
        alongX ? cx : cx + off,
        y + dy,
        alongX ? cz + off : cz,
        alongX ? len + extra : w,
        h,
        alongX ? w : len + extra,
        mat,
        still,
      );
    bar(-0.09, 0.03, 0.05, 0.08, 0.18, SILVER);
    bar(0.09, 0.03, 0.05, 0.08, 0.18, SILVER);
    bar(0, 0.095, 0.3, 0.05, 0.3, COAL);
    bar(0, 0.062, 0.05, 0.016, 0, 'neon_amber');
    if (!top) continue;
    const n = Math.max(1, Math.round(len / 3.2));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        x = x0 + (x1 - x0) * t,
        z = z0 + (z1 - z0) * t,
        hi = top(x, z);
      if (hi === undefined || hi - y < 0.16) continue;
      box(k, x, y + 0.14, z, 0.44, 0.05, 0.44, HONEY, still);
      for (const s of [-1, 1])
        box(
          k,
          alongX ? x : x + s * 0.17,
          (y + 0.16 + hi) / 2,
          alongX ? z + s * 0.17 : z,
          0.035,
          hi - y - 0.16,
          0.035,
          SILVER,
          still,
        );
    }
  }
}
/** Pełna podłużna bryła ciała wzdłuż taśmy. */
export function body(k, x0, x1, y0, y1, z0, z1) {
  k.solid(R(x0, x1, z0, z1), y0, y1, 'metal', hidden);
}
/** Taśma z modułów 2 m od `a` do `b` (wielokrotność 2 m) z jedną bryłą ciała. */
export function belt(
  k,
  model,
  axis,
  at,
  a,
  b,
  y = 0,
  half = 0.47,
  high = 0.94,
) {
  const n = Math.round((b - a) / 2);
  for (let i = 0; i < n; i++) {
    const c = a + ((b - a) * (i + 0.5)) / n;
    k.deco(
      model,
      axis === 'x' ? c : at,
      y,
      axis === 'x' ? at : c,
      axis === 'x' ? Q : 0,
    );
  }
  if (high)
    body(
      k,
      ...(axis === 'x' ? [a, b] : [at - half, at + half]),
      y,
      y + high,
      ...(axis === 'x' ? [at - half, at + half] : [a, b]),
    );
}
/** Przenośnik: `points` w świecie [x, y, z]. */
export function conveyor(k, model, points, opts) {
  const [x, y, z] = points[0];
  k.setPieces.push({
    kind: 'conveyor',
    model,
    position: vec(x, y, z),
    path: points.map((p) =>
      vec(...p.map((v, i) => +(v - [x, y, z][i]).toFixed(4))),
    ),
    ...opts,
  });
}
export const pathLength = (points) =>
  points
    .slice(1)
    .reduce(
      (sum, p, i) => sum + Math.hypot(...p.map((v, j) => v - points[i][j])),
      0,
    );
/**
 * Ramię robota przy taśmie: `pick` i `place` = [x, y, z] w układzie ramienia, przód +Z.
 * Chwyta w pierwszej ćwiartce okresu, odkłada w postoju taśmy (druga połowa taktu).
 */
export function arm(k, x, z, yaw, pick, place, opts = {}) {
  const { y = 0, item = 'run32_chip', ...rest } = opts;
  k.deco('run32_arm_base', x, y, z, yaw);
  body(k, x - 0.36, x + 0.36, y, y + 1.5, z - 0.36, z + 0.36);
  const at = ([px, py, pz], t, lift = 0, hold = false) => ({
    t,
    x: px,
    y: py + lift,
    z: pz,
    ...(hold ? { hold } : {}),
  });
  k.setPieces.push({
    kind: 'arm',
    position: vec(x, y, z),
    yaw,
    models: {
      turn: 'run32_arm_turn',
      upper: 'run32_arm_upper',
      fore: 'run32_arm_fore',
      hand: 'run32_arm_hand',
    },
    shoulderM: 0.78,
    upperM: 1,
    foreM: 0.95,
    handM: 0.42,
    keys: [
      at(pick, 0.06, 0, true),
      at(pick, 0.2, 0.45, true),
      at(place, 0.48, 0.45, true),
      at(place, 0.64, 0, true),
      at(place, 0.72),
      at(place, 0.84, 0.45),
      at(pick, 0.97, 0.3),
    ],
    ...(item ? { item } : {}),
    ...rest,
  });
}
/** Podstawka z częściami, z której bierze ramię; wierzch na `h`. */
export function feeder(k, x, z, h = 0.9, y = 0, mat = MINT) {
  k.solid(R(x - 0.3, x + 0.3, z - 0.3, z + 0.3), y, y + h - 0.06, NAVY, still);
  k.solid(
    R(x - 0.34, x + 0.34, z - 0.34, z + 0.34),
    y + h - 0.06,
    y + h,
    mat,
    still,
  );
  for (const [i, j] of [
    [0, 1],
    [1, 0],
    [1, 1],
  ])
    k.deco(
      'run32_chip',
      x - 0.13 + i * 0.26,
      y + h + 0.045,
      z - 0.13 + j * 0.26,
      (i + 2 * j) * Q,
    );
}
export function glaze(k, o) {
  const lo = o.y + o.sill,
    hi = o.y + o.h,
    w = o.w;
  const g = (c, len, d, mat) =>
    o.axis === 'x'
      ? box(k, c, (lo + hi) / 2, o.at, len, hi - lo, d, mat, still)
      : box(k, o.at, (lo + hi) / 2, c, d, hi - lo, len, mat, still);
  g(o.c, w - 0.04, 0.05, 'glass_clear');
  const bays = Math.round(w / 2);
  for (let i = 1; i < bays; i++)
    g(o.c - w / 2 + (w * i) / bays, 0.07, 0.14, COAL);
}
/** Kołnierz przepustu w ścianie: wąska rama wystająca z obu lic. */
export function collar(k, o) {
  const lo = o.y + (o.sill ?? 0),
    hi = o.y + o.h,
    mid = (lo + hi) / 2;
  const put = (c, y, w, h) =>
    o.axis === 'x'
      ? box(k, c, y, o.at, w, h, 0.62, HONEY, still)
      : box(k, o.at, y, c, 0.62, h, w, HONEY, still);
  for (const s of [-1, 1])
    put(o.c + s * (o.w / 2 - 0.03), mid, 0.1, hi - lo + 0.1);
  put(o.c, lo + 0.02, o.w, 0.1);
  put(o.c, hi - 0.02, o.w, 0.1);
}
/** Światło podwórza. */
export const outside = (k, x, y, z, color, power, range, opts = {}) =>
  k.light(x, y, z, color, power, range, {
    floorY: 0,
    visibleFrom: { x0: -31, x1: 31, z0: -29, z1: -17, y0: -1, y1: 9 },
    ...opts,
  });

/**
 * Marszruta na podłodze: pas ze strzałkami w odcinkach do 4 m wzdłuż łamanej `points` = [x, z] i numery
 * etapów `marks` = [numer, x, z, obrót]. Gracz idzie po niej za pojemnikami od wlewka do ciężarówki.
 */
export function lane(k, points, marks = [], { y = 0, tint } = {}) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1],
      [bx, bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.round(len / 4));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      k.decals.push({
        texture: 'run32_lane',
        surface: 'floor',
        position: vec(ax + (bx - ax) * t, y + 0.012, az + (bz - az) * t),
        yaw: Math.atan2(az - bz, bx - ax),
        size: { w: len / n, h: 0.9 },
        opacity: 1,
        ...(tint ? { tint } : {}),
        lit: true,
        grounded: true,
      });
    }
  }
  for (const [no, x, z, yaw = 0] of marks)
    k.decals.push({
      texture: 'run32_steps',
      textureBand: [(no - 1) / 10, no / 10],
      surface: 'floor',
      position: vec(x, y + 0.016, z),
      yaw,
      size: { w: 1.5, h: 1.5 },
      opacity: 1,
      lit: true,
      grounded: true,
    });
}

const BOUNDS = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
  ),
);
const CALM = [
  [/^run32_wall_dirty_/, 'run32_wall_dirty_plain'],
  [/^run32_wall_/, 'run32_wall_plain'],
  [/^run32_mess_/, 'run32_mess_cork'],
];
/** Za biegiem schodów zostaje sama ściana konstrukcyjna. */
function behindStairs(d, steps) {
  if (!d.model.startsWith('run32_wall_')) return false;
  const { x, y, z } = d.position;
  const { max } = BOUNDS[d.model];
  const acrossX = Math.abs(Math.cos(d.yaw ?? 0)) > 0.5;
  return steps.some(
    ({ position: p, size: s }) =>
      p.y > y &&
      p.y < y + max[1] &&
      Math.abs(x - p.x) < s.x / 2 + (acrossX ? max[0] : max[2]) &&
      Math.abs(z - p.z) < s.z / 2 + (acrossX ? max[2] : max[0]),
  );
}

/** Pod plakatami, ekranami i oprawami wentylatorów potrzeba płaskiego panelu. */
export function clearPosters(k) {
  const flat = [
    ...k.decals.filter((d) => d.surface === 'wall').map((d) => [d, d.size.w]),
    ...k.setPieces
      .filter((d) => d.kind === 'voiceScreen')
      .map((d) => [d, d.size.x ?? d.size.w]),
  ];
  k.arena.mapGeometry((blocks, decor) => {
    const steps = blocks.filter(
      (b) =>
        b.walkable &&
        Math.min(b.size.x, b.size.z) < 0.4 &&
        Math.max(b.size.x, b.size.z) > 1.5,
    );
    for (const fan of decor.filter((d) => d.model === 'run32_fanframe')) {
      const { min, max } = BOUNDS[fan.model];
      const position = {
        ...fan.position,
        y: fan.position.y + (min[1] + max[1]) / 2,
      };
      flat.push([{ ...fan, position }, max[0] - min[0]]);
    }
    for (const d of decor) {
      const calm = CALM.find(([name]) => name.test(d.model))?.[1];
      if (!calm) continue;
      const { min, max } = BOUNDS[d.model];
      const yaw = d.yaw ?? 0;
      for (const [art, w] of flat) {
        const dx = art.position.x - d.position.x,
          dz = art.position.z - d.position.z;
        const depth = dx * Math.sin(yaw) + dz * Math.cos(yaw),
          along = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const y = art.position.y - d.position.y;
        if (
          Math.cos((art.yaw ?? 0) - yaw) > 0.99 &&
          Math.abs(along) < w / 2 + (max[0] - min[0]) / 2 - 0.1 &&
          y > 0 &&
          y < max[1] &&
          depth > 0 &&
          depth < max[2]
        )
          d.model = calm;
      }
    }
    return { blocks, decor: decor.filter((d) => !behindStairs(d, steps)) };
  });
}
