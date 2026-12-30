// „Kometa” (run29): zamknięte wesołe miasteczko, w którym nikt nie podpisał odłączenia prądu. Karuzela, młyn i statek
// wciąż się kręcą. Plac z bramą na południu, karuzela pośrodku, alejka bud na zachodzie, autodrom i młyn na wschodzie,
// tunel strachu z tarasem na dachu i peron kolejki nad warsztatem na północy. X na wschód, Z na południe.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, box, hidden, placeKit, still } from './_placeKit.mjs';

export const START_X = 0,
  EXIT_X = 25;
const UP = 4.4,
  SKY = 30,
  DECK = 0.6;
const GROUND = 'run29_ground',
  STRIPES = 'run29_stripes',
  BOARDS = 'run29_boards',
  ROUND = 'run29_rounding',
  SPOOK = 'run29_spook',
  TRACK = 'run29_track',
  OCHRE = 'run29_ochre',
  GOLD = 'run28_gold',
  WALNUT = 'res_dark_walnut',
  PLANK = 'boardwalk_planks',
  CREAM = 'mtr_white';
const WARM = '#ffd9a0';

export const ROOMS = {
  rideS: {
    r: [-31, -17, -15.5, -8],
    y: 0,
    h: 4,
    floor: 'run6_plank',
    ceil: SPOOK,
    wall: SPOOK,
    name: 'Tunel strachu',
  },
  rideN: {
    r: [-31, -17, -23, -15.5],
    y: 0,
    h: 4,
    floor: 'run6_plank',
    ceil: SPOOK,
    wall: SPOOK,
    name: 'Krypta tunelu',
  },
  mirrors: {
    r: [-17, -10, -23, -8],
    y: 0,
    h: 4,
    floor: 'brk_tile',
    ceil: ROUND,
    wall: ROUND,
    name: 'Gabinet luster',
  },
  shop: {
    r: [-5, 13, -29.7, -22],
    y: 0,
    h: 4,
    floor: 'concrete',
    ceil: 'run6_plank',
    wall: 'corrugated',
    name: 'Warsztat pod peronem',
  },
};
const O = (axis, at, c, w, more = {}) => ({
  axis,
  at,
  c,
  w,
  y: 0,
  h: 2.7,
  ...more,
});
const OPENINGS = [
  O('x', -8, -22, 3.2, { h: 3.05, bare: true }),
  O('x', -8, -11.5, 2),
  O('x', -15.5, -28, 2.6),
  O('x', -15.5, -19.5, 2),
  O('z', -17, -11.5, 2),
  O('z', -17, -19.5, 2),
  O('z', -10, -20.5, 2),
  O('x', -23, -25.5, 2),
  O('x', -22, 1.5, 2.4),
  O('z', -5, -26.5, 2),
  O('z', 13, -26.5, 2),
];
const S = [0, 4.02];
const WALLS = [
  ['x', -8, -31, -10, ...S],
  ['x', -23, -31, -10, ...S],
  ['z', -31, -22.85, -8.15, ...S],
  ['z', -10, -22.85, -8.15, ...S],
  ['x', -15.5, -30.85, -17.15, ...S],
  ['z', -17, -22.85, -8.15, ...S],
  ['x', -22, -5, 13, ...S],
  ['x', -29.7, -5, 13, ...S],
  ['z', -5, -29.55, -22.15, ...S],
  ['z', 13, -29.55, -22.15, ...S],
];

/** Strefy widoczności lamp: gracz widzi tylko lampy swojej części parku (pula ośmiu świateł). */
const SEE = {
  gate: { x0: -16, x1: 16, z0: 12, z1: 31 },
  alley: { x0: -32, x1: -6, z0: -9, z1: 31 },
  mid: { x0: -14, x1: 16, z0: -20, z1: 24 },
  east: { x0: 8, x1: 32, z0: 0, z1: 31 },
  wheel: { x0: 9, x1: 32, z0: -31, z1: 3 },
  north: { x0: -32, x1: -4, z0: -31, z1: -21.5 },
  up: { x0: -32, x1: 20, z0: -31, z1: -7, y0: 3.6, y1: 14 },
};

export function build(k) {
  const m = placeKit(k, {
    rooms: ROOMS,
    openings: OPENINGS,
    walls: WALLS,
    core: BOARDS,
    frame: WALNUT,
    inlay: GOLD,
  });
  ground(k);
  buildings(k, m);
  border(k, m);
  entrance(k, m);
  alley(k, m);
  carousel(k, m);
  bumperCars(k, m);
  foodCourt(k, m);
  ship(k, m);
  wheel(k, m);
  tunnel(k, m);
  mirrors(k, m);
  workshop(k, m);
  roofs(k, m);
  yards(k, m);
  mechanisms(k);
  return m;
}

const lit = (k, x, y, z, color, power, range, see, opts = {}) =>
  k.light(x, y, z, color, power, range, {
    floorY: 0,
    visibleFrom: typeof see === 'string' ? SEE[see] : see,
    ...opts,
  });
const near = (id, more = 3) => {
  const [x0, x1, z0, z1] = ROOMS[id].r;
  return {
    x0: x0 - more,
    x1: x1 + more,
    z0: z0 - more,
    z1: z1 + more,
    y0: -1,
    y1: 4.2,
  };
};
/** Latarnia parkowa z trzema kulami. */
function lamp(k, x, z, see, color = WARM, power = 24, range = 13, y = 0) {
  k.deco('run29_lamp', x, y, z, x + z);
  box(k, x, y + 1.9, z, 0.24, 3.8, 0.24, 'metal', hidden);
  lit(k, x, y + 3.3, z, color, power, range, see, { floorY: y });
}
/** Barierka z przęseł 2 m i 1,5 m dobranych do długości, z kolizją na całym odcinku. */
function fenceLow(k, m, axis, at, a, b, y = 0) {
  const len = b - a;
  let best = [0, 1, Infinity];
  for (let two = 0; two * 2 <= len + 0.05; two++)
    for (let one = 0; two * 2 + one * 1.5 <= len + 0.05; one++) {
      const gap =
        (len - two * 2 - one * 1.5) / (two + one || 0.01) + one * 0.01;
      if (gap < best[2]) best = [two, one, gap];
    }
  const [two, one] = best,
    air = Math.max(0, len - two * 2 - one * 1.5) / (two + one);
  let c = a;
  for (let i = 0; i < two + one; i++) {
    const w = i < two ? 2 : 1.5;
    c += (w + air) / 2;
    k.deco(
      i < two ? 'run29_queue_rail' : 'run29_queue_rail_short',
      axis === 'x' ? c : at,
      y,
      axis === 'x' ? at : c,
      axis === 'x' ? 0 : Q,
    );
    c += (w + air) / 2;
  }
  box(
    k,
    axis === 'x' ? (a + b) / 2 : at,
    y + 0.52,
    axis === 'x' ? at : (a + b) / 2,
    axis === 'x' ? len : 0.1,
    1.04,
    axis === 'x' ? 0.1 : len,
    'metal',
    hidden,
  );
}
/** Hologram widoczny z obu stron: dwie płaszczyzny tyłem do siebie; stożek projektora schodzi `h` poniżej środka. */
function holo(k, texture, x, y, z, w, h, yaw) {
  for (const turn of [0, PI]) k.holo(texture, x, y, z, w, h, yaw + turn);
}
/** Dekoracja z własną bryłą ciała: `size` pełnej wysokości, żeby nie dało się na nią wejść. */
const barrier = (k, x0, x1, z0, z1, top) =>
  k.solid(R(x0, x1, z0, z1), 0, top, 'metal', hidden);

/* ───────────── podłoże, budynki, granice ───────────── */

function ground(k) {
  k.p.slab({
    rect: R(-31.5, 31.5, -30, 30),
    y: 0,
    holes: [R(-31, -10, -23, -8), R(-5, 13, -29.7, -22)],
    material: GROUND,
    thickness: 0.4,
  });
}

function buildings(k, m) {
  m.slabs();
  m.walls();
  for (const id of ['rideS', 'rideN', 'mirrors', 'shop']) m.clad(id);
  // Dachy, po których się chodzi: taras tunelu i peron kolejki.
  k.solid(R(-31.15, -9.85, -23.15, -7.85), 4.02, UP, 'run6_plank', {
    walkable: true,
  });
  k.solid(R(-5.15, 13.15, -29.85, -21.85), 4.02, UP, 'run6_plank', {
    walkable: true,
  });
  const face = ['run29_facade_arch', 'run29_facade_window', 'run29_facade'];
  for (const [axis, at, a, b, out, salt] of [
    ['x', -8, -31, -26.5, 1, 1],
    ['x', -8, -17.5, -10, 1, 0],
    ['x', -23, -31, -21.8, -1, 0],
    ['z', -10, -22.85, -15.3, 1, 1],
    ['x', -22, -5, 13, 1, 1],
    ['z', -5, -29.55, -22.15, -1, 2],
    ['z', 13, -29.55, -24.9, 1, 2],
  ])
    m.outer(axis, at, a, b, 0, 4.2, face, out, { salt, filler: BOARDS });
  // Gzyms domyka dach nad modułami elewacji.
  for (const [x0, x1, z0, z1] of [
    [-31.4, -9.6, -7.9, -7.6],
    [-31.4, -9.6, -23.4, -23.1],
    [-9.9, -9.6, -23.4, -7.6],
    [-5.4, 13.4, -21.9, -21.6],
    [-5.4, -5.1, -29.9, -21.6],
    [13.1, 13.4, -29.9, -24.7],
    [13.1, 13.4, -23.1, -21.6],
  ])
    k.solid(R(x0, x1, z0, z1), 4.2, UP - 0.012, OCHRE, { walkable: true });
  // Listwy wnętrz: cokół i pas na wysokości oczu.
  for (const [id, a, b] of [
    ['rideS', WALNUT, 'blk_violet'],
    ['rideN', WALNUT, 'blk_violet'],
    ['mirrors', WALNUT, GOLD],
    ['shop', 'metal', OCHRE],
  ])
    trim(k, id, a, b);
}

/** Cokół i listwa wzdłuż ścian, z przerwami na przejścia. */
function trim(k, id, low, high) {
  const [x0, x1, z0, z1] = ROOMS[id].r;
  for (const [axis, at, a, b, s] of [
    ['x', z0, x0, x1, 1],
    ['x', z1, x0, x1, -1],
    ['z', x0, z0, z1, 1],
    ['z', x1, z0, z1, -1],
  ]) {
    const cuts = OPENINGS.filter(
      (o) => o.axis === axis && o.at === at && o.c > a && o.c < b,
    )
      .map((o) => [o.c - o.w / 2 - 0.12, o.c + o.w / 2 + 0.12])
      .sort((p, q) => p[0] - q[0]);
    let from = a + 0.17;
    for (const [u, v] of [...cuts, [b - 0.17, 0]]) {
      if (u - from > 0.1)
        for (const [y, h, d, mat] of [
          [0.12, 0.24, 0.06, low],
          [1.3, 0.1, 0.045, high],
          [3.55, 0.14, 0.05, high],
        ]) {
          const c = (from + u) / 2,
            p = at + s * (0.17 + d / 2);
          box(
            k,
            axis === 'x' ? c : p,
            y,
            axis === 'x' ? p : c,
            axis === 'x' ? u - from : d,
            h,
            axis === 'x' ? d : u - from,
            mat,
            still,
          );
        }
      from = v;
    }
  }
}

/** Płot z modułów 3 m (`gap` = indeksy bez modułu) i niewidoczna ściana do nieba. */
function fence(k, m, axis, at, a, b, yaw, { broken = [], sky = true } = {}) {
  const n = Math.round((b - a) / 3),
    step = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const c = a + step * (i + 0.5);
    k.deco(
      broken.includes(i) ? 'run29_fence_broken' : 'run29_fence',
      axis === 'x' ? c : at,
      0,
      axis === 'x' ? at : c,
      yaw,
    );
  }
  if (sky) m.edge(axis, at, a, b, 0, SKY, 0.24);
  else
    k.solid(
      axis === 'x' ? R(a, b, at - 0.1, at + 0.1) : R(at - 0.1, at + 0.1, a, b),
      0,
      3.1,
      'metal',
      hidden,
    );
}

function border(k, m) {
  fence(k, m, 'z', -31.3, -7.8, 29.8, Q, { broken: [4] });
  fence(k, m, 'z', -31.3, -30, -23.4, Q);
  fence(k, m, 'z', 31.3, -30, 30, -Q, { broken: [6, 13] });
  fence(k, m, 'x', 29.8, -31.4, -4.4, PI, { broken: [3] });
  fence(k, m, 'x', 29.8, 4.4, 31.4, PI, { broken: [5] });
  fence(k, m, 'x', -29.8, -31.4, -5.2, 0, { broken: [5] });
  fence(k, m, 'x', -29.8, 13.2, 19.2, 0);
  box(k, 31.05, 1.8, -29.9, 0.54, 3.6, 0.35, WALNUT, still);
  m.edge('z', -31.3, -23.4, -7.8, UP, SKY);
  m.edge('x', -29.95, -5.2, 13.2, UP, SKY);
  // Domy z drzwiami: wejście z zaułka i wyjście na tory.
  for (const [x, z, s, half] of [
    [START_X, 30.02, 1, 4.4],
    [EXIT_X, -30.02, -1, 5.8],
  ]) {
    const deep = 3 * s;
    for (const [a, b, y0] of [
      [x - half, x - 1.25, 0],
      [x + 1.25, x + half, 0],
      [x - 1.25, x + 1.25, 3],
    ])
      k.solid(
        R(a, b, Math.min(z, z + deep), Math.max(z, z + deep)),
        y0,
        5.4,
        BOARDS,
        still,
      );
    box(k, x, 5.5, z + deep / 2, 2 * half + 0.4, 0.24, 3.5, OCHRE, still);
    box(k, x, 4.4, z - s * 0.1, 2 * half, 0.3, 0.2, GOLD, still);
    for (let i = 0; i < 9; i++)
      box(
        k,
        x - 4 + i,
        4.4,
        z - s * 0.23,
        0.14,
        0.14,
        0.08,
        i % 2 ? 'neon_amber' : 'light_white',
        still,
      );
    for (const q of [-1, 1]) {
      box(
        k,
        x + q * (half - 0.1),
        2.7,
        z - s * 0.06,
        0.24,
        5.4,
        0.16,
        WALNUT,
        still,
      );
      box(
        k,
        x + q * (half / 2 + 0.6),
        0.4,
        z - s * 0.05,
        half - 1.7,
        0.8,
        0.12,
        WALNUT,
        still,
      );
    }
    m.edge('x', z, x - half, x + half, 5.6, SKY);
  }
  m.print('run29_poster_park', -2.8, 2.2, 29.98, 1.3, 1.73, PI);
  m.print('run29_notice', 2.8, 2.1, 29.98, 1.1, 1.47, PI);
  m.print('run29_poster_park', EXIT_X - 2.8, 2.2, -29.98, 1.3, 1.73, 0);
  k.neon('arrow', EXIT_X, 3.55, -29.9, 1.5, 0.75, 0, COLOR.green, 0);
  // Wielka drewniana kolejka za płotem zamyka panoramę od północy.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run29_coaster',
    position: vec(6, 0, -36.5),
    axis: 'y',
    periodS: 90,
    swingRad: 0.0001,
  });
  k.setPieces.push({
    kind: 'spinner',
    model: 'run29_coaster',
    position: vec(36, 0, -6.5),
    yaw: Q,
    axis: 'y',
    periodS: 90,
    swingRad: 0.0001,
  });
}

/* ───────────── plac wejściowy ───────────── */

function entrance(k, m) {
  // Brama z neonem; wieże mają bryły, prześwit 8,4 m.
  k.deco('run29_gate', 0, 0, 21, 0);
  for (const s of [-1, 1]) {
    box(k, s * 5.6, 2.7, 21, 2.6, 5.4, 1.7, 'metal', hidden);
    box(k, s * 5.6, 6.9, 21, 1.8, 3, 1.8, 'metal', hidden);
  }
  box(k, 0, 6.1, 21, 8.8, 1.9, 0.9, 'metal', hidden);
  k.neon('run29_sign_kometa', 0, 6.02, 21.5, 4.3, 2.15, 0, '#ffffff', 0.08);
  holo(k, 'run29_holo_comet', 0, 8.7, 21, 4, 4, 0);
  // Bramka: niska granica powyżej łuku, żeby nie chodzić po konstrukcji.
  m.edge('x', 21, -7, 7, 7.2, SKY);
  fence(k, m, 'x', 21, -13, -7, 0, { sky: false });
  fence(k, m, 'x', 21, 7, 13, 0, { sky: false, broken: [1] });
  for (const s of [-1, 1]) {
    fence(k, m, 'z', s * 13, 21, 24, -s * Q, { sky: false });
    fence(k, m, 'z', s * 13, 26.7, 29.7, -s * Q, { sky: false });
  }
  for (const [x, z, yaw] of [
    [-5.6, 25.6, 0.5],
    [6, 25.4, -0.5],
  ])
    m.put('run29_ticket', x, z, yaw);
  for (const [x, a, b] of [
    [-2.4, 22.3, 26.3],
    [2.4, 22.3, 26.3],
  ])
    fenceLow(k, m, 'z', x, a, b, 0);
  // Bilety zastąpiły opaski: czytniki na końcach kolejki, dalej przy każdej atrakcji.
  for (const x of [-2.4, 2.4]) m.put('run29_reader', x, 26.62, 0);
  // Kometek macha do gości za bramą; drugi, zepsuty, siedzi w strefie jedzenia.
  m.put('run29_mascot', -3.2, 18.3, 0.25);
  m.put('run29_bin', -9.8, 22.1, 0.2);
  m.put('run29_bin', 4.4, 28.6, PI);
  m.put('mall_bench', -10.6, 28.9, PI);
  m.put('kz_barrels', 11.6, 28.98, 0.4);
  m.put('trm_pallet_wrapped', 9.8, 29.05, 0.2);
  m.put('trm_crate_long', -5.4, 28.7, 0.1);
  // Tablica z planem parku i przejęciem terenu.
  board(k, m, 10.2, 22.0, 'run29_map', 2.4, 1.8, 0);
  board(k, m, -11.4, 25.4, 'run29_notice', 1.2, 1.6, 0.9);
  lamp(k, -9.6, 26.6, 'gate');
  lamp(k, 10.4, 25.4, 'gate', COLOR.amber);
  lit(k, 0, 4.4, 22.6, COLOR.amber, 26, 11, 'gate', { priority: 5 });
  lit(k, 0, 3.6, 28.2, COLOR.violet, 14, 9, 'gate');
  k.deco('run24_debris', 1.2, 0.012, 25.2, 0.6);
  k.deco('run24_debris', -4.8, 0.012, 22.6, 2.4);
  k.deco('city_lantern_string', -8, 4.1, 28, 0);
  for (const x of [-13, -3]) post(k, x, 28);
}
function post(k, x, z, h = 4.05, y = 0) {
  box(k, x, y + h / 2, z, 0.12, h, 0.12, WALNUT, still);
  box(k, x, y + 0.14, z, 0.34, 0.28, 0.34, OCHRE, still);
}
/** Wolno stojąca tablica na dwóch słupach. */
function board(k, m, x, z, texture, w, h, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const at = (u, y, v, sx, sy, sz, mat, opts = still) =>
    k.arena.block({
      size: vec(sx, sy, sz),
      position: vec(x + u * c + v * s, y, z - u * s + v * c),
      ...(yaw ? { rotation: vec(0, yaw, 0) } : {}),
      material: mat,
      ...opts,
    });
  const mid = 0.55 + h / 2;
  at(0, mid, 0, w + 0.18, h + 0.18, 0.09, OCHRE);
  for (const q of [-1, 1])
    at(q * (w / 2 + 0.12), (h + 0.9) / 2, 0, 0.12, h + 0.9, 0.14, WALNUT);
  at(0, h + 0.86, 0, w + 0.5, 0.12, 0.4, WALNUT);
  m.print(texture, x + 0.051 * s, mid, z + 0.051 * c, w, h, yaw);
}

/* ───────────── alejka bud ───────────── */

function alley(k, m) {
  for (const [model, x, z, yaw] of [
    ['run29_stall_shoot', -29.2, 24.4, Q],
    ['run29_stall_rings', -29.2, 17.8, Q],
    ['run29_stall_rings', -12.6, 17.6, -Q],
    ['run29_stall_shoot', -12.6, 11.9, -Q],
  ])
    stall(k, m, model, x, z, yaw);
  m.print('run29_targets', -30.44, 2.0, 24.4, 3.4, 1.35, Q);
  m.print('run29_targets', -11.36, 2.0, 11.9, 3.4, 1.35, -Q);
  k.neon(
    'run29_sign_strzelnica',
    -28.2,
    4.05,
    24.4,
    3.6,
    1.2,
    Q,
    '#ffffff',
    0.12,
  );
  k.neon(
    'run29_sign_strzelnica',
    -13.6,
    4.05,
    11.9,
    3.6,
    1.2,
    -Q,
    '#ffffff',
    0.3,
  );
  for (const [x, z] of [
    [-28.25, 23.2],
    [-28.25, 25.6],
    [-13.55, 10.7],
    [-13.55, 13.1],
  ])
    box(k, x, 3.4, z, 0.08, 1.1, 0.08, WALNUT, still);
  // Holograficzne cele nad projektorami, przed kaczkami z blachy.
  for (const [x, z, yaw] of [
    [-29.5, 24.4, Q],
    [-12.3, 11.9, -Q],
  ])
    for (const u of [-1.15, 1.15])
      k.holo('run29_holo_duck', x, 1.96, z + u, 0.95, 0.95, yaw);
  // Wóz Zenobii: wróżka od dawna wiedziała, że park zamkną.
  m.put('run29_wagon', -19.4, 28.27, PI);
  box(k, -18.6, 0.77, 27.02, 1.5, 1.54, 0.54, 'metal', hidden);
  board(k, m, -23.2, 27.6, 'run29_fortune', 1.2, 1.6, PI - 0.3);
  // Namiot cyrkowy, siłomierz, tablica do zdjęć, wata cukrowa.
  k.deco('run29_tent', -24.8, 0, 7, Q + 0.35);
  for (const [w, d] of [
    [9.3, 3.8],
    [8.2, 6],
    [6, 8.2],
    [3.8, 9.3],
  ])
    box(k, -24.8, 2.2, 7, w, 4.4, d, 'metal', hidden);
  box(k, -24.8, 5.4, 7, 3, 2, 3, 'metal', hidden);
  m.put('run29_striker', -14.6, 6.8, -Q);
  m.put('run29_photo', -18.4, 1.2, 0.35);
  m.print(
    'run29_mural',
    -18.4 + 0.05 * Math.sin(0.35),
    0.78,
    1.2 + 0.05 * Math.cos(0.35),
    2.2,
    1.2,
    0.35,
  );
  m.put('run29_cotton', -19.6, 14.4, 0.4);
  k.neon('run29_sign_wata', -19.55, 3.15, 14.5, 1.6, 0.8, 0.4, '#ffffff', 0.05);
  for (const q of [-0.6, 0.6])
    box(
      k,
      -19.6 + q * Math.cos(0.4),
      2.75,
      14.4 - q * Math.sin(0.4),
      0.05,
      0.5,
      0.05,
      WALNUT,
      still,
    );
  m.put('run29_bin', -16.4, 20.6, 1);
  m.put('run29_bin', -28.6, 13.4, Q);
  m.put('mall_bench', -21.2, 20.6, PI / 2);
  m.put('kz_barrels', -28.6, -0.4, 0.3);
  m.put('trm_crate_long', -23.4, 15.6, 1.1);
  m.put('city_crates', -29.6, 1.6, 0.2);
  m.put('bw_targ_crate_stack', -10.6, 3.4, 0.4);
  // Kolejka do tunelu strachu.
  for (const x of [-24.4, -19.6]) fenceLow(k, m, 'z', x, -5.6, -1.6, 0);
  m.put('run29_spook_car', -27.8, -5, 0.7);
  m.put('run29_tree', -29.6, -5.6, 0.4);
  m.put('run29_tree', -16.4, -6, -0.2);
  for (const [x, z] of [
    [-25.6, 20.8],
    [-17.4, 9.6],
    [-26.6, -2],
    [-14, -2.6],
  ])
    lamp(k, x, z, 'alley');
  lit(k, -27.2, 2.4, 24.4, COLOR.amber, 13, 7, 'alley');
  lit(k, -27.2, 2.4, 17.8, COLOR.green, 11, 7, 'alley');
  lit(k, -14.6, 2.4, 14.8, COLOR.amber, 14, 8, 'alley');
  lit(k, -20.2, 2.4, 25.6, COLOR.violet, 13, 7, 'alley');
  lit(k, -22, 4.4, -5.6, COLOR.violet, 20, 9, 'alley', { priority: 3 });
  for (const [z, x] of [
    [22.4, -21.2],
    [13, -21.2],
  ]) {
    k.deco('city_lantern_string', x, 4.1, z, 0);
    for (const s of [-5, 5]) post(k, x + s, z);
  }
  k.deco('run24_debris', -22, 0.012, 18.2, 0.4);
  k.deco('run24_debris', -16.6, 0.012, 23.6, 1.4);
  k.deco('run24_debris', -20.6, 0.012, -0.8, 2.2);
  m.put('city_trash_bags', -30.4, 21, 0.4);
}
/** Buda: ściany, lada i daszek jako osobne bryły, żeby dało się strzelać nad ladą. */
function stall(k, m, model, x, z, yaw) {
  // Tył budy od strony karuzeli: plakaty i listwy zamiast gołych desek.
  if (yaw < 0) {
    box(k, x + 1.4, 0.3, z, 0.06, 0.6, 5, WALNUT, still);
    box(k, x + 1.4, 2.62, z, 0.08, 0.12, 5, GOLD, still);
    for (const [u, w, h, texture] of [
      [-1.75, 1.05, 1.4, 'run29_poster_park'],
      [0, 2.1, 1.4, 'run29_mural'],
      [1.75, 1.05, 1.4, 'run29_fortune'],
    ]) {
      box(k, x + 1.4, 1.6, z + u, 0.06, h + 0.14, w + 0.14, OCHRE, still);
      m.print(texture, x + 1.436, 1.6, z + u, w, h, Q);
    }
  }
  k.deco(model, x, 0, z, yaw);
  const s = Math.sign(Math.sin(yaw));
  const at = (u, y, v, w, h, d) =>
    box(k, x + s * v, y, z + u, d, h, w, 'metal', hidden);
  at(0, 1.35, -1.32, 5, 2.7, 0.12);
  at(0, 0.53, 1.18, 5, 1.06, 0.56);
  for (const q of [-1, 1]) at(q * 2.45, 1.35, -0.1, 0.12, 2.7, 2.4);
  at(0, 3.0, 0.2, 5.4, 0.9, 3.8);
  // Wnętrze budy zajmują nagrody i tor; gracz nie wchodzi za ladę.
  at(0, 0.5, -0.2, 4.8, 1, 2.2);
}

/* ───────────── karuzela ───────────── */

const HUB = { x: 0, z: 6.5 };
function carousel(k, m) {
  const { x, z } = HUB;
  k.deco('run29_carousel_base', x, 0, z, 0);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run29_carousel_top',
    position: vec(x, 0, z),
    axis: 'y',
    periodS: -24,
    riders: [
      // Co drugi koń po wymianie: rumaki-szkielety, a wewnątrz konie w połowie modernizacji.
      ['run29_horse_mech', 6, 4.75, 0],
      ['run29_horse_b', 3, 4.75, 0.5236],
      ['run29_horse_a', 3, 4.75, 1.5708],
      ['run29_horse_c', 4, 3.1, 0.3],
      ['run29_horse_half', 4, 3.1, 1.0854],
    ].map(([model, count, radiusM, phaseRad]) => ({
      model,
      count,
      radiusM,
      phaseRad,
      heightM: 0.72,
      bobM: 0.17,
      bobsPerTurn: 5,
    })),
  });
  // Bryła: ośmiokąt po obwód podestu. Pociski przechodzą między końmi, słup środkowy je zatrzymuje.
  for (const [w, d] of [
    [11.4, 4.7],
    [9.8, 7.6],
    [7.6, 9.8],
    [4.7, 11.4],
  ])
    box(k, x, 3.6, z, w, 7.2, d, 'metal', hidden);
  // Płotek wokół podestu z bramką od południa.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 2 * PI + PI / 20,
      q = 6.45;
    k.deco('run29_queue_rail', x + q * Math.sin(a), 0, z + q * Math.cos(a), a);
  }
  for (const [w, d] of [
    [13, 5.4],
    [11.2, 8.6],
    [8.6, 11.2],
    [5.4, 13],
  ])
    box(k, x, 0.52, z, w, 1.04, d, 'metal', hidden);
  for (const s of [-1, 1])
    lit(k, x + s * 1.8, 4.0, z + s * 3.9, WARM, 30, 11, 'mid', { priority: 7 });
  lit(k, x, 3.4, z + 8.6, COLOR.amber, 26, 12, 'mid', { priority: 5 });
  lit(k, x - 7.4, 3.4, z - 2, COLOR.violet, 22, 12, 'mid');
  lit(k, x + 7.4, 3.4, z - 2, WARM, 22, 12, 'mid');
  m.put('run29_reader', 1.5, 13.9, 0);
  m.put('run29_control', 9.6, 14.6, -2.2);
  m.put('mall_bench', -9.2, 6.6, Q);
  m.put('mall_bench', 9.6, 5, -Q);
  m.put('trm_crate_long', -5.6, 16.6, 0.3);
  m.put('city_crates', 5, 17.4, 0.2);
  m.put('kz_barrels', -8.6, 19.2, 0.4);
  m.put('run29_bin', 9.4, 9.6, -Q);
  m.put('trm_crate_secure', -8.6, -1.6, 0.4);
  m.put('run29_bin', 4, -3.2, 0.3);
  m.put('trm_crate_long', -3.4, -4.6, -0.2);
  lamp(k, -8.2, 14.6, 'mid');
  lamp(k, 11.6, -2.4, 'mid');
  k.deco('run24_debris', 2.4, 0.012, 16, 1);
  k.deco('run24_debris', -7.4, 0.012, 1.2, 2);
}

/* ───────────── autodrom i strefa jedzenia ───────────── */

function bumperCars(k, m) {
  const [x0, x1, z0, z1] = [14, 31.1, 2, 19];
  k.solid(R(x0, x1, z0, z1), 0, DECK, TRACK, { walkable: true });
  for (const [c, z, w, d, mat] of [
    [22.55, z0 - 0.03, 17.1, 0.06, STRIPES],
    [22.55, z1 + 0.03, 17.1, 0.06, STRIPES],
  ])
    box(k, c, 0.29, z, w, 0.5, d, mat, still);
  box(k, x0 - 0.03, 0.29, 10.5, 0.06, 0.5, 17, STRIPES, still);
  // Stopnie z trzech stron i gumowy krawężnik areny.
  const opts = { material: PLANK, side: WALNUT, nose: GOLD };
  m.flight(vec(13.1, 0, 10.5), vec(x0, DECK, 10.5), 3, opts);
  m.flight(vec(18.5, 0, z1 + 0.9), vec(18.5, DECK, z1), 3, opts);
  m.flight(vec(24.5, 0, z0 - 0.9), vec(24.5, DECK, z0), 3, opts);
  for (const [a, b, c, d] of [
    [x0, x0 + 0.3, z0, 9],
    [x0, x0 + 0.3, 12, z1],
    [x0 + 0.3, 17, z1 - 0.3, z1],
    [20, x1, z1 - 0.3, z1],
    [x0 + 0.3, 23, z0, z0 + 0.3],
    [26, x1, z0, z0 + 0.3],
  ]) {
    k.solid(R(a, b, c, d), DECK, DECK + 0.34, 'rubber', still);
    k.solid(
      R(a - 0.01, b + 0.01, c - 0.01, d + 0.01),
      DECK + 0.2,
      DECK + 0.27,
      OCHRE,
      still,
    );
  }
  for (const x of [14.55, 22.5, 30.4])
    for (const z of [2.55, 7.6, 13.4, 18.45]) {
      if (x === 22.5 && z !== 2.55 && z !== 18.45) continue;
      k.deco('run29_column', x, DECK, z, 0);
      box(k, x, DECK + 2.3, z, 0.3, 4.6, 0.3, 'metal', hidden);
    }
  // Dach z siatką pod napięciem, pasiasta attyka i żarówki.
  const top = DECK + 4.6;
  k.solid(R(13.3, 31.1, 1.3, 19.7), top + 0.02, top + 0.3, BOARDS, {
    ceiling: true,
    walkable: false,
  });
  k.solid(R(13.5, 31, 1.5, 19.5), top, top + 0.02, 'steel_grating', {
    ceiling: true,
    walkable: false,
  });
  for (const x of [17.6, 20.8, 24, 27.2])
    box(k, x, top - 0.06, 10.5, 0.12, 0.12, 17.6, WALNUT, still);
  for (const z of [4.6, 8.4, 12.2, 16])
    box(k, 22.2, top - 0.05, z, 17.4, 0.08, 0.1, OCHRE, still);
  for (const [c, z, w, d, n, ax] of [
    [22.2, 19.75, 17.9, 0.12, 24, 'x'],
    [22.2, 1.25, 17.9, 0.12, 24, 'x'],
    [13.25, 10.5, 0.12, 18.6, 25, 'z'],
  ]) {
    box(k, c, top + 0.15, z, w, 0.9, d, STRIPES, still);
    box(k, c, top + 0.62, z, w + 0.1, 0.1, d + 0.1, GOLD, still);
    box(k, c, top - 0.32, z, w + 0.1, 0.08, d + 0.1, GOLD, still);
    const out = z === 1.25 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      if (ax === 'x')
        box(
          k,
          c + t * w,
          top + 0.62,
          z + out * 0.13,
          0.13,
          0.13,
          0.08,
          i % 2 ? 'neon_amber' : 'light_white',
          still,
        );
      else
        box(
          k,
          c - 0.13,
          top + 0.62,
          z + t * d,
          0.08,
          0.13,
          0.13,
          i % 2 ? 'neon_amber' : 'light_white',
          still,
        );
    }
  }
  k.neon(
    'run29_sign_autodrom',
    13.1,
    top + 1.5,
    10.5,
    5.4,
    1.8,
    -Q,
    '#ffffff',
    0.06,
  );
  box(k, 13.2, top + 1.5, 10.5, 0.16, 1.82, 5.42, WALNUT, still);
  for (const z of [8.4, 12.6])
    box(k, 13.35, top + 1.2, z, 0.12, 1.6, 0.12, WALNUT, still);
  k.neon(
    'run29_sign_autodrom',
    22.2,
    top + 1.35,
    19.95,
    4.2,
    1.4,
    0,
    '#ffffff',
    0.2,
  );
  box(k, 22.2, top + 1.35, 19.86, 4.22, 1.42, 0.14, WALNUT, still);
  for (const x of [20.6, 23.8])
    box(k, x, top + 1.1, 19.84, 0.12, 1.4, 0.12, WALNUT, still);
  k.rainShelters.push({
    position: vec(22.2, 2.6, 10.5),
    size: vec(17.8, 5.2, 18.4),
  });
  for (const [c, x, z, yaw] of [
    ['a', 17.4, 6, 0.6],
    ['b', 18.4, 7.4, -1.9],
    ['c', 20.6, 13.6, 2.2],
    ['a', 25.4, 15.4, -0.8],
    ['b', 26.8, 9.4, 1.2],
    ['c', 23, 8.6, 3],
    ['a', 28.6, 5.2, -2.4],
    ['b', 16.6, 14.8, 0.2],
    ['c', 28.8, 13, 2.8],
  ])
    m.put(`run29_bumper_${c}`, x, z, yaw, DECK);
  m.print('run29_mural', 31.02, 2.5, 5, 3.6, 2.4, -Q);
  m.print('run29_mural', 31.02, 2.5, 16, 3.6, 2.4, -Q);
  box(k, 31.12, 2.4, 10.5, 0.12, 4, 17, NAVY, still);
  box(k, 31.04, 0.95, 10.5, 0.08, 0.5, 17, STRIPES, still);
  k.deco('run29_scoreboard', 31.04, 1.3, 10.5, -Q);
  m.put('run29_reader', 12.7, 8.7, -Q);
  for (const [x, z, c, p] of [
    [18.4, 6.4, COLOR.violet, 24],
    [26.6, 6.4, COLOR.amber, 24],
    [18.4, 14.6, COLOR.amber, 24],
    [26.6, 14.6, COLOR.blue, 26],
  ]) {
    k.deco('brk_tube', x, top - 0.08, z, 0);
    lit(k, x, top - 1.1, z, c, p, 10, 'east', { floorY: DECK });
  }
}
const NAVY = 'mtr_navy';

function foodCourt(k, m) {
  m.put('mtr_kiosk_food', 28.4, 28, PI);
  k.neon('sign_bar', 28.4, 3.3, 26.7, 1.6, 0.8, PI, COLOR.green, 0.1);
  m.put('city_vending', 24.8, 29.2, PI);
  for (const [x, z] of [
    [17, 24.6],
    [22.4, 25.4],
    [27.2, 23.4],
  ])
    parasol(k, m, x, z);
  // Główna nagroda loterii, której nikt nie wygrał.
  k.solid(R(14.4, 17.2, 27.2, 29.2), 0, 0.5, ROUND, still);
  k.solid(R(14.3, 17.3, 27.1, 29.3), 0.5, 0.58, OCHRE, still);
  k.deco('run29_duck_big', 15.8, 0.58, 28.2, PI - 0.3);
  box(k, 15.8, 1.6, 28.2, 1.6, 2, 1.7, 'metal', hidden);
  lit(k, 15.8, 3.2, 26.4, COLOR.amber, 14, 7, 'east');
  k.deco('city_lantern_string', 20, 4.1, 27.2, 0);
  for (const x of [15, 25]) post(k, x, 27.2 + (x === 15 ? 0 : 0));
  m.put('run29_bin', 20.4, 29, PI);
  m.put('run29_mascot_broken', 22.15, 28.9, PI + 0.25);
  m.put('trm_crate_long', 20.4, 21.6, 0.2);
  m.put('kz_barrels', 14.6, 21.6, 0.5);
  m.put('city_dumpster', 30.2, 21.8, -Q);
  lamp(k, 24.6, 21.8, 'east');
  lit(k, 28, 2.6, 25.4, WARM, 16, 8, 'east');
  k.deco('run24_debris', 19.6, 0.012, 24.4, 1.4);
}
/** Stolik pod parasolem ze świetlną obręczą i trzema stołkami. */
function parasol(k, m, x, z) {
  m.put('dc_cocktail_table', x, z);
  k.deco('run29_parasol', x, 0, z, x);
  box(k, x, 2.6, z, 2.3, 0.5, 2.3, 'metal', hidden);
  for (const a of [0.4, 2.2, 4.1])
    m.put('dc_bar_stool', x + Math.cos(a), z + Math.sin(a), a);
}

/* ───────────── statek i młyn ───────────── */

function ship(k, m) {
  const x = 4,
    z = -12.4;
  k.deco('run29_ship_frame', x, 7.9, z, 0);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run29_ship',
    position: vec(x, 7.9, z),
    axis: 'z',
    periodS: 7.5,
    swingRad: 0.5,
  });
  // Wygrodzenie toru: statek zamiata środek, więc nikt tam nie wchodzi.
  barrier(k, x - 7.4, x + 7.4, z - 1.7, z + 1.7, 9);
  barrier(k, x - 4.2, x + 4.2, z - 3.1, z + 3.1, 1.1);
  for (const s of [-1, 1]) {
    fenceLow(k, m, 'x', z + s * 3.2, x - 8, x + 8, 0);
    fenceLow(k, m, 'z', x + s * 8, z - 3.2, z + 3.2, 0);
  }
  m.put('run29_control', 9.2, -6.8, 0.2);
  lit(k, x, 3.6, z + 4.6, COLOR.amber, 24, 12, 'mid', { priority: 3 });
  lit(k, x, 3.4, z - 5, COLOR.violet, 18, 11, 'mid');
  m.put('kz_barrels', -2.6, -19.4, 0.4);
  m.put('trm_crate_secure', 7.6, -19.6, 0.2);
}

export const WHEEL = { x: 22, y: 11.6, z: -12 };
function wheel(k, m) {
  const { x, y, z } = WHEEL;
  k.deco('run29_wheel_frame', x, y, z, PI);
  const at = (model, count, phaseRad) => ({
    model,
    count,
    radiusM: 9,
    phaseRad,
    upright: true,
  });
  // Szesnaste miejsce jest puste: gondolę nr 13 zdjęto z koła i nikt nie mówi dlaczego.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run29_wheel',
    position: vec(x, y, z),
    axis: 'z',
    periodS: 80,
    riders: [
      at('run29_gondola_a', 8, 0),
      at('run29_gondola_b', 4, PI / 8),
      at('run29_gondola_c', 1, (3 * PI) / 8),
      at('run29_gondola_c', 1, (7 * PI) / 8),
      at('run29_gondola_c', 1, (11 * PI) / 8),
    ],
  });
  barrier(k, x - 7, x + 7, z - 1.35, z + 1.35, 7);
  for (const s of [-1, 1]) {
    fenceLow(k, m, 'x', z + s * 1.5, x - 7, x + 7, 0);
    fenceLow(k, m, 'z', x + s * 7, z - 1.5, z + 1.5, 0);
    // Przy stopniach zachowujemy ciągłość podpory i drogę wejścia na podest.
    box(k, x + s * 5.2, 1.6, z + 2.6, 0.9, 3.2, 1, 'metal', hidden);
    box(k, x + s * 5.2, 1.1, z - 2.6, 0.9, 2.2, 1, 'metal', hidden);
    box(k, x + s * 4.25, 2.7, z - 2.6, 0.68, 1, 0.48, 'metal', hidden);
  }
  box(k, x, 0.6, z - 2.9, 2.2, 1.2, 1.1, 'metal', hidden);
  // Podest wsiadania ze stopniami po bokach.
  k.solid(R(x - 3.6, x + 3.6, -10.4, -7.6), 0, DECK, PLANK, { walkable: true });
  box(k, x, 0.29, -7.57, 7.2, 0.5, 0.06, STRIPES, still);
  const opts = { material: PLANK, side: WALNUT, nose: GOLD };
  for (const s of [-1, 1])
    m.flight(
      vec(x + s * 4.5, 0, -8.9),
      vec(x + s * 3.6, DECK, -8.9),
      1.8,
      opts,
    );
  fenceLow(k, m, 'x', -7.7, x - 3.6, x + 3.6, DECK);
  m.put('run29_control', x + 2.2, -9.3, -Q, DECK);
  m.put('run29_reader', x - 4.6, -7.4, 0);
  lit(k, x, 3.8, z + 3.4, COLOR.amber, 28, 12, 'wheel', { priority: 4 });
  lit(k, x - 7, 3.4, z - 4, COLOR.violet, 20, 11, 'wheel');
  lit(k, x + 6, 3.4, z - 5, COLOR.blue, 18, 11, 'wheel');
  lamp(k, 29.6, -4.4, 'wheel');
  lamp(k, 14, -18.6, 'wheel');
  m.put('trm_crate_long', 14, -5.4, 1.2);
  m.put('kz_barrels', 28.2, -2.4, 0.3);
  m.put('run29_mascot_broken', 19, -4, 0.4);
  m.put('mall_bench', 30.2, -14, -Q);
  m.put('run29_bin', 17, -3.2, 0.3);
  k.deco('run24_debris', 21.8, 0.012, -4.8, 0.7);
}

/* ───────────── tunel strachu i gabinet luster ───────────── */

function tunnel(k, m) {
  k.deco('run29_face', -22, 0, -7.85, 0);
  for (const s of [-1, 1])
    box(k, -22 + s * 3.05, 2.6, -7.55, 2.9, 5.2, 0.6, 'metal', hidden);
  box(k, -22, 4.5, -7.5, 3.4, 2.7, 0.7, 'metal', hidden);
  box(k, -22, 5.6, -7.45, 8.6, 0.9, 0.85, 'metal', hidden);
  box(k, -22, 6.35, -7.4, 5.4, 0.6, 0.72, 'metal', hidden);
  box(k, -22, 7.3, -7.4, 0.84, 1.3, 0.44, 'metal', hidden);
  // Tor: od paszczy na zachód, przez kryptę i do odbojnicy.
  const rail = (axis, at, a, b) => {
    for (let c = a + 0.5; c < b; c += 1) {
      const [x, z] = axis === 'x' ? [c, at] : [at, c];
      k.deco('run29_rail', x, 0, z, axis === 'x' ? 0 : Q);
      k.arena.qaIgnore(
        'modelOverlap',
        'run29_rail',
        { x, z },
        'Wagonik stoi na torze',
      );
    }
  };
  rail('z', -22, -11.6, -5.6);
  rail('x', -12.2, -27.4, -21.4);
  rail('z', -28, -19.1, -12.8);
  rail('x', -19.7, -27.4, -18.4);
  m.put('run29_spook_car', -24.8, -12.2, -Q);
  m.put('run29_spook_car', -21.2, -19.7, Q);
  // Strachy: trumny, duchy, dyktowy las, nagrobki.
  for (const [id, side, along] of [
    ['rideS', 'w', -10.2],
    ['rideS', 's', -29.2],
    ['rideN', 'n', -29.4],
    ['rideN', 'n', -22.6],
    ['rideN', 'w', -18],
  ])
    m.against(id, side, along, 'run29_coffin', { gap: 0.06 });
  for (const [x, z, yaw] of [
    [-25.8, -9.3, PI],
    [-19.2, -21.6, -0.8],
  ]) {
    m.put('run29_ghost_rig', x, z, yaw);
    k.holo('run29_holo_ghost', x, 1.62, z, 1.35, 1.8, yaw);
  }
  // Ostatni duch na sprężynie, którego jeszcze nie wymienili.
  m.put('run29_ghost', -30.1, -12.9, 1.2);
  for (const [x, z, yaw] of [
    [-24, -14.4, 0.1],
    [-23.6, -16.6, 0],
    [-18.6, -9.4, 2.6],
  ])
    m.put('run29_tree', x, z, yaw);
  for (const [x, z, yaw, h] of [
    [-22.6, -14.1, 0.1, 1.15],
    [-20.4, -17.4, -0.2, 1],
    [-24.4, -17.8, 0.15, 1.2],
    [-30, -21.8, 0.4, 0.95],
    [-19.4, -11, 0.3, 1.05],
  ])
    tomb(k, x, z, yaw, h);
  m.print('run29_mural', -22.4, 2.45, -22.79, 4, 1.7, 0, {});
  box(k, -14, 5.9, -7.68, 4.22, 1.42, 0.12, WALNUT, still);
  k.neon('run29_sign_strach', -14, 5.9, -7.6, 4.2, 1.4, 0, '#ffffff', 0.25);
  for (const x of [-15.4, -12.6])
    box(k, x, 5.0, -7.75, 0.12, 1.3, 0.12, WALNUT, still);
  for (const [x, z, c, id, p] of [
    [-22.5, -10.8, COLOR.green, 'rideS', 18],
    [-28.6, -10.6, COLOR.violet, 'rideS', 18],
    [-19.4, -13.4, COLOR.violet, 'rideS', 14],
    [-28, -18, COLOR.green, 'rideN', 17],
    [-22, -20.4, COLOR.violet, 'rideN', 20],
    [-18.6, -17.4, COLOR.amber, 'rideN', 11],
  ]) {
    k.deco('brk_tube', x, 3.98, z, 0);
    lit(k, x, 2.8, z, c, p * 1.3, 9, near(id));
  }
  k.deco('kz_cable_tray', -25.4, 3.2, -13.6, 0);
  k.deco('trm_duct', -23, 4, -17, 0);
  k.fx('steam', -29.6, 0.2, -12, 0.6);
  k.fx('steam', -19, 0.2, -22, 0.5);
}
function tomb(k, x, z, yaw, h) {
  for (const [w, y0, y1, d, mat] of [
    [1.0, 0, 0.16, 0.5, WALNUT],
    [0.8, 0.16, h - 0.2, 0.2, 'canal_stone_wall'],
    [0.6, h - 0.2, h - 0.06, 0.2, 'canal_stone_wall'],
    [0.34, h - 0.06, h, 0.2, 'canal_stone_wall'],
  ])
    k.arena.block({
      size: vec(w, y1 - y0, d),
      position: vec(x, (y0 + y1) / 2, z),
      rotation: vec(0, yaw, 0),
      material: mat,
      ...still,
    });
}

function mirrors(k, m) {
  // Labirynt: tafle w złotych ramach, krawędzie świecą, żeby było widać przejścia.
  // Lustra dzielą trzy sondy odbić (południe, środek, północ gabinetu).
  const groups = [-11, -15.6, -20.2].map((z) => ({
    kind: 'mirror',
    position: vec(-13.6, 1.7, z),
    reflectBox: { min: vec(-16.8, 0, -22.8), max: vec(-10.2, 4, -8.2) },
    panes: [],
  }));
  const glass = (x, y, z, yaw, w, h) =>
    groups
      .reduce((p, q) =>
        Math.abs(q.position.z - z) < Math.abs(p.position.z - z) ? q : p,
      )
      .panes.push({ position: vec(x, y, z), yaw, w, h });
  const pane = (axis, at, c, len, glow) => {
    const put = (u, y, w, h, d, mat) =>
      axis === 'x'
        ? box(k, c + u, y, at, w, h, d, mat, still)
        : box(k, at, y, c + u, d, h, w, mat, still);
    put(0, 1.45, len, 2.5, 0.1, ROUND);
    put(0, 0.1, len + 0.14, 0.2, 0.2, WALNUT);
    put(0, 2.76, len + 0.14, 0.12, 0.2, GOLD);
    for (const s of [-1, 1]) {
      put(s * (len / 2 + 0.03), 1.45, 0.08, 2.5, 0.18, GOLD);
      put(s * (len / 2 + 0.085), 1.45, 0.03, 2.4, 0.06, glow);
      if (axis === 'x')
        glass(c, 1.45, at + s * 0.056, s > 0 ? 0 : PI, len, 2.5);
      else glass(at + s * 0.056, 1.45, c, s * Q, len, 2.5);
    }
  };
  for (const [axis, at, c, len, glow] of [
    ['x', -10.6, -15.4, 2, 'neon_violet'],
    ['z', -13, -10.6, 2.2, 'neon_amber'],
    ['x', -13.4, -13.6, 2.6, 'neon_blue'],
    ['z', -12, -14.9, 2, 'neon_violet'],
    ['x', -16.4, -15.2, 2, 'neon_green'],
    ['x', -17.6, -11.6, 1.8, 'neon_amber'],
    ['z', -14.2, -18.7, 2.2, 'neon_blue'],
    ['x', -21.4, -14.6, 2, 'neon_violet'],
  ])
    pane(axis, at, c, len, glow);
  // Wysokie lustra na ścianach między plakatami wróżki.
  for (const [side, along] of [
    ['w', -14.6],
    ['e', -16.6],
  ])
    m.art('mirrors', side, along, 1.9, 'run29_fortune', 1.05, 1.4, {
      frame: GOLD,
    });
  for (const [side, along] of [
    ['w', -9.4],
    ['w', -16.6],
    ['w', -21.6],
    ['e', -13.4],
    ['e', -10.6],
    ['e', -18.4],
    ['n', -15.4],
    ['n', -11.4],
  ]) {
    const flat = side === 'n';
    const [x, z] = m.spot('mirrors', side, along, 0.05);
    box(k, x, 1.75, z, flat ? 1.3 : 0.1, 2.5, flat ? 0.1 : 1.3, GOLD, still);
    const [px, pz, yaw] = m.spot('mirrors', side, along, 0.106);
    glass(px, 1.75, pz, yaw, 1.12, 2.32);
  }
  k.setPieces.push(...groups);
  // Szafka Zenobii nad przyciskiem wróżby.
  k.deco('run29_zenobia', -13.4, 1.24, -22.82, 0);
  box(k, -13.4, 2.1, -22.58, 1.2, 1.7, 0.5, 'metal', hidden);
  for (const [x, z, c, p] of [
    [-13.6, -11.8, COLOR.violet, 20],
    [-12, -16.2, COLOR.blue, 20],
    [-15, -18.4, COLOR.amber, 16],
    [-12.2, -20.6, COLOR.green, 14],
  ]) {
    k.deco('brk_tube', x, 3.98, z, Q);
    lit(k, x, 2.9, z, c, p * 1.3, 8.5, near('mirrors'));
  }
  m.put('run29_horse_b', -15.6, -21.9, 0.6, 0, 0.8);
  k.deco('run24_debris', -13, 0.012, -9.2, 0.4);
}

/* ───────────── warsztat i peron ───────────── */

function workshop(k, m) {
  m.against('shop', 'n', -2.6, 'cave_workbench', { gap: 0.05 });
  m.against('shop', 'n', 0.2, 'kz_parts_shelf', { gap: 0.05 });
  m.against('shop', 'n', 3, 'cave_workbench', { gap: 0.05 });
  m.against('shop', 'n', 10.6, 'kz_parts_shelf', { gap: 0.05 });
  m.against('shop', 's', 9.4, 'brk_lockers', { gap: 0.05 });
  m.against('shop', 's', 6.4, 'kz_parts_shelf', { gap: 0.05 });
  m.hang('shop', 'n', 6.6, 1, 'kz_tool_wall', { gap: 0.03 });
  // Konie w serwisie stoją na ładowarkach: jeden w połowie wymieniony, drugi już cały mechaniczny.
  for (const [model, x, z, yaw] of [
    ['run29_horse_half', 4.4, -25.2, 0.7],
    ['run29_horse_mech', 6.4, -26.4, -0.5],
  ]) {
    m.put(model, x, z, yaw, 0.2, 0.8);
    m.put('run29_charger', x, z, yaw + Q);
  }
  m.put('run29_bumper_c', -1.6, -25.4, 0.8);
  m.put('trm_tool_cart', 0.4, -26.6, 0.3);
  m.put('run29_coaster_car', 9.6, -25, 1.1);
  m.put('trm_crate_long', 11.4, -23.2, 0);
  m.put('trm_crate_secure', 3.9, -22.75, 0);
  m.art('shop', 'w', -23.6, 1.95, 'run29_notice', 0.9, 1.2, { gap: 0 });
  m.art('shop', 'e', -28.4, 1.95, 'run29_poster_park', 0.95, 1.27, { gap: 0 });
  m.art('shop', 's', -2.4, 2, 'run29_map', 1.7, 1.27, { gap: 0 });
  for (const [x, z, c, p] of [
    [-1.6, -25.8, WARM, 22],
    [5.2, -24.4, WARM, 22],
    [10.4, -27, COLOR.amber, 20],
  ]) {
    k.deco('brk_tube', x, 3.98, z, 0);
    lit(k, x, 2.9, z, c, p, 9.5, near('shop'));
  }
  // Nocny stróż: kierownik nie zadzwonił, więc dyżur trwa.
  m.put('pst_mattress', 11.6, -28.5, 0);
  m.npc('squatterSleeper', 11.6, -28.5, 0);
  k.deco('trm_duct', 1.4, 4, -28.4, 0);
  k.deco('trm_duct', 5.4, 4, -28.4, 0);
  k.deco('kz_cable_tray', 8.6, 3.2, -23.4, 0);
  k.deco('run24_debris', 3, 0.012, -27, 1);
}

function roofs(k, m) {
  const rail = (axis, at, a, b) => fenceLow(k, m, axis, at, a, b, UP);
  // Taras tunelu: biegi od alejki przy statku i od podwórza.
  const opts = {
    material: PLANK,
    side: BOARDS,
    nose: GOLD,
    base: 0,
    railMaterial: OCHRE,
  };
  m.flight(vec(-8.95, 0, -8.6), vec(-8.95, UP, -15.2), 1.6, {
    ...opts,
    rails: [1],
  });
  const slab = (x0, x1, z0, z1) => {
    k.solid(R(x0, x1, z0, z1), UP - 0.26, UP, 'run6_plank', { walkable: true });
    box(
      k,
      (x0 + x1) / 2,
      UP - 0.28,
      (z0 + z1) / 2,
      x1 - x0 - 0.05,
      0.04,
      z1 - z0 - 0.05,
      WALNUT,
      { ceiling: true, walkable: false },
    );
  };
  slab(-9.6, -8.15, -23.4, -15.2);
  slab(-8.15, -5.4, -23.4, -21.4);
  rail('z', -8.2, -21.4, -15.2);
  rail('x', -21.45, -8.2, -5.4);
  rail('x', -23.35, -9.6, -5.4);
  m.flight(vec(-13.4, 0, -24.2), vec(-20, UP, -24.2), 1.6, {
    ...opts,
    rails: [-1],
  });
  slab(-21.7, -20, -25, -23.4);
  rail('x', -24.95, -21.7, -20);
  rail('z', -21.65, -25, -23.4);
  for (const x of [-21.5, -8.4])
    for (const z of x < -20 ? [-24.85] : [-23.2, -18.4])
      box(k, x, 2.05, z, 0.16, 4.1, 0.16, WALNUT, still);
  box(k, -5.6, 2.05, -21.6, 0.16, 4.1, 0.16, WALNUT, still);
  // Poręcze tarasu z przerwami na zejścia.
  rail('x', -7.75, -31, -26.5);
  rail('x', -7.75, -17.5, -9.7);
  rail('z', -9.7, -15.2, -7.8);
  rail('x', -23.25, -31, -21.7);
  rail('x', -23.25, -20, -9.7);
  rail('z', -31, -23.2, -7.8);
  // Wyposażenie tarasu: klimatyzacja, świetliki, skrzynie, leżak wartownika.
  for (const [x, z, w, d] of [
    [-27, -12, 2.4, 1.4],
    [-19.5, -18.6, 1.4, 2.4],
  ]) {
    k.solid(
      R(x - w / 2, x + w / 2, z - d / 2, z + d / 2),
      UP,
      UP + 0.9,
      'corrugated',
      still,
    );
    k.solid(
      R(x - w / 2 - 0.06, x + w / 2 + 0.06, z - d / 2 - 0.06, z + d / 2 + 0.06),
      UP + 0.9,
      UP + 1,
      OCHRE,
      still,
    );
    box(k, x, UP + 0.45, z + d / 2 + 0.02, w * 0.7, 0.5, 0.04, 'rubber', still);
  }
  for (const [x, z] of [
    [-23.6, -18.4],
    [-14.4, -12],
  ]) {
    k.solid(R(x - 1.2, x + 1.2, z - 0.8, z + 0.8), UP, UP + 0.4, WALNUT, still);
    k.solid(
      R(x - 1.1, x + 1.1, z - 0.7, z + 0.7),
      UP + 0.4,
      UP + 0.46,
      'neon_violet',
      still,
    );
  }
  m.put('trm_crate_long', -13, -17.6, 0.2, UP);
  m.put('kz_barrels', -28.8, -20.6, 0.4, UP);
  m.put('city_crates', -29.6, -14.8, 0.1, UP);
  m.put('trm_crate_secure', -20.6, -10.4, 0.1, UP);
  m.put('run29_tree', -17.4, -21.6, 0.1, UP);
  lamp(k, -24.8, -21.8, 'up', COLOR.amber, 22, 12, UP);
  lamp(k, -12, -9.6, 'up', WARM, 20, 12, UP);
  lamp(k, -30, -9.6, 'up', COLOR.violet, 18, 11, UP);
  // Girlandy między słupkami tarasu i kącik strażników: stół, skrzynki, stara tarcza.
  for (const [x, z] of [
    [-25.4, -14.8],
    [-15.4, -19.6],
  ]) {
    k.deco('city_lantern_string', x, UP + 3.4, z, 0);
    for (const s of [-5, 5]) post(k, x + s, z, 3.35, UP);
  }
  m.put('bw_targ_tea_table', -16.4, -15.6, 0.3, UP);
  m.put('dc_bar_stool', -17.5, -15.2, 0.4, UP);
  m.put('dc_bar_stool', -15.5, -16.3, 2.4, UP);
  m.put('bw_targ_crate_stack', -11.4, -14, 0.2, UP);
  m.put('run29_photo', -23.6, -22.3, 0.15, UP);
  m.print('run29_mural', -23.6 + 0.0075, UP + 0.78, -22.25, 2.2, 1.2, 0.15);
  // Dron nadzoru Kurogane wisi nad stacją ładowania pożyczoną z warsztatu koni.
  m.put('run29_charger', -16.6, -18.9, 0.35, UP);
  m.put('pr_drone', -16.6, -18.9, 0.35, UP + 2);
  // Peron kolejki: tor, wagon, pasiasty dach na kolumnach.
  for (let x = -3.6; x < 12; x += 1) {
    k.deco('run29_rail', x, UP, -26.5, 0);
    k.arena.qaIgnore(
      'modelOverlap',
      'run29_rail',
      { x, z: -26.5 },
      'Wagon stoi na torze',
    );
  }
  m.put('run29_coaster_car', 1.2, -26.5, Q, UP + 0.07);
  m.put('run29_coaster_car', 4, -26.5, Q, UP + 0.07);
  for (const x of [-4.4, 12.4]) {
    k.solid(R(x - 0.2, x + 0.2, -27.4, -25.6), UP, UP + 1, 'metal', still);
    k.solid(
      R(x - 0.24, x + 0.24, -27.2, -25.8),
      UP + 0.5,
      UP + 0.74,
      'hazard_stripes_worn',
      still,
    );
  }
  rail('x', -21.75, -5.2, 13.2);
  rail('x', -29.8, -5.2, 13.2);
  rail('z', -5.25, -29.8, -23.4);
  rail('z', 13.25, -29.8, -24.9);
  m.flight(vec(19.9, 0, -23.9), vec(13.3, UP, -23.9), 1.6, {
    ...opts,
    rails: [1, -1],
  });
  k.solid(R(13.1, 13.4, -24.7, -23.1), UP - 0.2, UP, PLANK, { walkable: true });
  rail('z', 13.25, -23.15, -21.64);
  for (const x of [-2.6, 4, 10.6])
    for (const z of [-29.2, -22.6]) {
      k.deco('run29_column', x, UP, z, 0, 0.72);
      box(k, x, UP + 1.65, z, 0.22, 3.3, 0.22, 'metal', hidden);
    }
  const roof = UP + 3.32;
  for (let i = 0; i < 12; i++)
    k.solid(
      R(-4 + i * 1.35, -2.65 + i * 1.35, -29.7, -22.1),
      roof,
      roof + 0.16,
      i % 2 ? CREAM : 'blk_violet',
      { ceiling: true, walkable: false },
    );
  for (const z of [-29.75, -22.05]) {
    box(k, 4.1, roof + 0.05, z, 16.4, 0.5, 0.1, STRIPES, still);
    for (let i = 0; i < 16; i++)
      box(
        k,
        -3.5 + i,
        roof - 0.12,
        z + 0.09 * Math.sign(z + 26),
        0.13,
        0.13,
        0.08,
        i % 2 ? 'neon_amber' : 'light_white',
        still,
      );
  }
  k.neon(
    'run29_sign_kometa',
    4.1,
    roof + 1.25,
    -21.86,
    3.6,
    1.8,
    0,
    '#ffffff',
    0.15,
  );
  box(k, 4.1, roof + 1.25, -21.96, 3.64, 1.84, 0.16, WALNUT, still);
  for (const x of [2.8, 5.4])
    box(k, x, roof + 0.6, -22.0, 0.12, 1.2, 0.12, WALNUT, still);
  k.rainShelters.push(
    { position: vec(-20.5, 2.1, -15.5), size: vec(21, 4.2, 15) },
    { position: vec(4, 2.1, -25.8), size: vec(18, 4.2, 7.7) },
    { position: vec(4.1, 6.1, -25.9), size: vec(16.2, 3.3, 7.6) },
  );
  m.put('mall_bench', 8.6, -22.65, PI, UP);
  m.put('trm_crate_long', -1.8, -23.4, 0.1, UP);
  k.deco('brk_tube', 0.8, roof - 0.02, -24.4, 0);
  k.deco('brk_tube', 7.6, roof - 0.02, -24.4, 0);
  lit(k, 0.8, UP + 2.3, -24.4, WARM, 20, 10, 'up', { floorY: UP });
  lit(k, 7.6, UP + 2.3, -24.4, COLOR.amber, 20, 10, 'up', { floorY: UP });
}

function yards(k, m) {
  // Podwórze techniczne: agregat, kontener i gondola nr 13.
  m.put('run29_gondola_13', -11, -27.4, 0.5);
  board(k, m, -8.7, -28.9, 'run29_notice', 0.9, 1.2, -0.4);
  m.put('cave_generator', -16.4, -28.8, 0);
  m.put('run29_battery', -19.2, -28.9, 0);
  m.put('port_container_20_ochre', -27.8, -28.2, 0);
  m.put('kz_barrels', -23.4, -28.8, 0.3);
  m.put('trm_pallet_wrapped', -30, -25, 0.2);
  m.put('run29_ghost', -30.2, -26.4, 1.6);
  lamp(k, -22, -26.6, 'north');
  lamp(k, -9, -25.2, 'north', COLOR.amber);
  lit(k, -17, 2.4, -27.2, COLOR.green, 14, 8, 'north');
  k.fx('smoke', -16.4, 2.1, -28.8, 0.5);
  k.deco('run24_debris', -13.6, 0.012, -26.4, 0.4);
  security(k, m);
  // Zaplecze młyna przed wyjściem.
  m.put('trm_crate_long', 16.4, -28.6, 0.1);
  m.put('city_dumpster', 19.6, -29, 0);
  // Wciągarka przy ogrodzeniu, nad osią opadającej gondoli.
  box(k, 30.6, 4.3, -21, 0.42, 8.6, 0.42, 'metal', still);
  box(k, 28.5, 8.8, -21, 4.6, 0.4, 0.38, OCHRE, still);
  box(k, 26.6, 8.65, -21, 0.66, 0.4, 0.52, STRIPES, still);
  m.put('trm_pallet_wrapped', 29.4, -20.4, 0.3);
  m.put('trm_crate_secure', 22.4, -21.4, 0.4);
  m.put('kz_barrels', 29.6, -28.2, 0.2);
  lit(k, EXIT_X, 3.4, -27.6, COLOR.green, 18, 9, 'wheel');
  lamp(k, 21, -26.4, 'wheel');
}

/** Nadzór przejętego terenu: słupki czujników przy płocie i dron rozglądający się między karuzelą a budami. */
function security(k, m) {
  for (const [x, z, yaw] of [
    [-30.94, 11.2, Q],
    [-30.94, 4.2, Q],
    [-14.4, 29.44, PI],
    [18.9, 29.44, PI],
    [30.94, 0.2, -Q],
    [30.94, -17.2, -Q],
  ])
    m.put('run29_sentry', x, z, yaw);
  k.setPieces.push({
    kind: 'spinner',
    model: 'pr_drone',
    position: vec(-8.4, 6.3, 13.4),
    axis: 'y',
    periodS: 26,
  });
}

/* ───────────── mechanizmy ───────────── */

function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        // Zapasowa gondola wisi na dźwigu przy podeście młyna.
        id: 'spare-gondola',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(13.25, 1.35, -28.55),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(26.6, 7, -21),
            to: vec(26.6, 1.045, -21),
            size: vec(1.97, 2.09, 1.762),
            model: 'run29_gondola_a',
            ropeTopY: 8.6,
            shockM: 3.2,
          },
        ],
      },
      {
        // Wytwornica mgły: gorąca para zalewa pierwszy zakręt tunelu.
        id: 'fog-machine',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 14,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(-17.2, 1.55, -14),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-26.6, 1.2, -11.6),
            size: vec(6, 2.4, 4),
            durationS: 5,
          },
        ],
      },
      {
        // Automat Zenobii w gabinecie luster wydaje wróżbę i zapas.
        id: 'zenobia',
        prompt: 'fortune',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(-13.4, 0.95, -22.72),
            yaw: 0,
          },
        ],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'zenobia' },
        ],
      },
    ],
  });
}
