// „Złoty Karp” (run28): parowiec-kasyno zacumowany na nocnej rzece. Trzy pokłady: siłownia i skarbiec pod wodą,
// sala gry z wielką ruletką, galeria z salonem VIP i mostkiem. Dług spłaca się o świcie, kiedy statek odbija.
// Statek: x −28…35, z −13…12; nabrzeże na południu, ponton promu na północy. X na wschód, Z na południe.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, box, hidden, placeKit, still } from './_placeKit.mjs';

export const START_X = -14,
  EXIT_X = 12;
// SKY: szczyt niewidocznej granicy, wyżej niż skok z dachu nadbudówki.
const LOW = -3.6,
  UP = 4,
  TOP = 8,
  SKY = 30;
const WALNUT = 'res_dark_walnut',
  GOLD = 'run28_gold',
  HULL = 'run28_hull',
  DECK = 'run28_deck',
  CARPET = 'run28_carpet',
  LACQUER = 'run28_wall',
  TIN = 'run28_ceiling',
  NERO = 'res_nero_marble',
  CREAM = 'mtr_white',
  NAVY = 'mtr_navy',
  PLATE = 'blm_floor_plate';
const WARM = '#ffd9a0';

export const ROOMS = {
  hall: {
    r: [-8, 8, -8.5, 7.5],
    y: 0,
    h: 3.6,
    floor: CARPET,
    wall: LACQUER,
    name: 'Sala gry',
  },
  bar: {
    r: [-22, -8, -1.5, 7.5],
    y: 0,
    h: 3.6,
    floor: 'run24_parquet',
    ceil: TIN,
    wall: LACQUER,
    name: 'Bar „Muł”',
  },
  galley: {
    r: [-22, -8, -8.5, -1.5],
    y: 0,
    h: 3.6,
    floor: 'brk_tile',
    ceil: HULL,
    wall: 'brk_tile',
    name: 'Kambuz',
  },
  slots: {
    r: [8, 16, -1.5, 7.5],
    y: 0,
    h: 3.6,
    floor: CARPET,
    ceil: TIN,
    wall: LACQUER,
    name: 'Aleja automatów',
  },
  cash: {
    r: [8, 16, -8.5, -1.5],
    y: 0,
    h: 3.6,
    floor: 'run24_parquet',
    ceil: TIN,
    wall: 'vlt_wall_tile',
    name: 'Kasa i liczarnia',
  },
  gallery: {
    r: [-8, 8, -8.5, 7.5],
    y: UP,
    h: 3.6,
    wall: LACQUER,
    name: 'Galeria',
  },
  vip: {
    r: [-22, -8, -1.5, 7.5],
    y: UP,
    h: 3.6,
    floor: 'run4_carpet_plum',
    ceil: TIN,
    wall: LACQUER,
    name: 'Salon sumów',
  },
  office: {
    r: [-22, -8, -8.5, -1.5],
    y: UP,
    h: 3.6,
    floor: 'run24_parquet',
    ceil: TIN,
    wall: LACQUER,
    name: 'Gabinet właściciela',
  },
  bridge: {
    r: [8, 16, -8.5, 7.5],
    y: UP,
    h: 3.6,
    floor: DECK,
    ceil: HULL,
    wall: 'run6_mint',
    name: 'Mostek',
  },
  engine: {
    r: [-22, -6, -8.5, 7.5],
    y: LOW,
    h: 3.2,
    floor: PLATE,
    ceil: HULL,
    wall: HULL,
    name: 'Siłownia',
  },
  hold: {
    r: [-6, 4, -8.5, 7.5],
    y: LOW,
    h: 3.2,
    floor: 'run6_plank',
    ceil: HULL,
    wall: HULL,
    name: 'Ładownia',
  },
  vault: {
    r: [4, 16, -8.5, -1.5],
    y: LOW,
    h: 3.2,
    floor: 'vlt_floor_slab',
    ceil: 'vlt_steel_vault',
    wall: 'vlt_wall_tile',
    name: 'Skarbiec',
  },
  crew: {
    r: [4, 16, -1.5, 7.5],
    y: LOW,
    h: 3.2,
    floor: 'run6_plank',
    ceil: HULL,
    wall: 'run6_mint',
    name: 'Kubryk załogi',
  },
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
const OPENINGS = [
  // Pokład główny.
  O('x', 7.5, 0, 3),
  O('x', -8.5, 6.5, 1.4),
  O('z', -8, 2.5, 2.4),
  O('z', -8, -4.5, 1.4),
  O('z', 8, 2.5, 2.4),
  O('z', 8, -5.2, 3.2, 0, { bare: true }),
  O('x', -1.5, 13.5, 1.4),
  O('z', 16, 2.5, 2),
  O('z', -22, 5.5, 2),
  O('x', 7.5, -16, 2),
  O('x', -1.5, -17.5, 1.4),
  O('x', -8.5, -17.5, 1.4),
  O('x', -8.5, 12.5, 1.4),
  O('z', -22, 1.4, 4, 0, { sill: 0.9, h: 2.9, glass: true }),
  // Galeria i górne salony.
  O('z', -8, 2.5, 2, UP),
  O('z', -8, -4.5, 1.4, UP),
  O('z', 8, 2.5, 2, UP),
  O('z', 8, -4.5, 1.4, UP),
  O('x', -1.5, -11.5, 1.4, UP),
  O('z', -22, 4.5, 2, UP),
  O('z', -22, -4.5, 1.4, UP),
  O('z', 16, -5.5, 1.6, UP),
  O('z', -22, 0.8, 3.4, UP, { sill: 0.9, h: 2.9, glass: true }),
  O('z', 16, 1.4, 8, UP, { sill: 1, h: 2.9, glass: true }),
  O('x', 7.5, 0, 5, UP, { sill: 0.9, h: 2.9, glass: true }),
  // Pod pokładem.
  O('z', -6, 3.5, 2, LOW, { h: 2.4 }),
  O('z', -6, -4.5, 1.4, LOW, { h: 2.4 }),
  O('z', 4, 3.5, 2, LOW, { h: 2.4 }),
  O('z', 4, -4.5, 1.6, LOW, { h: 2.4 }),
  O('x', -1.5, 12.5, 1.4, LOW, { h: 2.4 }),
];
const LO = [LOW, -0.4],
  MID = [0, 3.98],
  HI = [4, TOP];
const WALLS = [
  ...[LO, MID, HI].flatMap((s) => [
    ['x', 7.5, -22, 16, ...s],
    ['x', -8.5, -22, 16, ...s],
    ['z', -22, -8.35, 7.35, ...s],
    ['z', 16, -8.35, 7.35, ...s],
  ]),
  ['z', -8, -8.35, 7.35, ...MID],
  ['z', 8, -8.35, 7.35, ...MID],
  ['z', -8, -8.35, 7.35, ...HI],
  ['z', 8, -8.35, 7.35, ...HI],
  ['x', -1.5, -21.85, -8.15, ...MID],
  ['x', -1.5, 8.15, 15.85, ...MID],
  ['x', -1.5, -21.85, -8.15, ...HI],
  ['z', -6, -8.35, 7.35, ...LO],
  ['z', 4, -8.35, 7.35, ...LO],
  ['x', -1.5, 4.15, 15.85, ...LO],
];
const HOLE_A = R(-15.2, -9, -8.25, -6.65),
  HOLE_B = R(8.2, 14.4, 5.7, 7.3);

export function build(k) {
  const m = placeKit(k, {
    rooms: ROOMS,
    openings: OPENINGS,
    walls: WALLS,
    core: HULL,
    frame: WALNUT,
    inlay: GOLD,
  });
  shell(k, m);
  outside(k, m);
  hall(k, m);
  bar(k, m);
  galley(k, m);
  slotAlley(k, m);
  cashier(k, m);
  upper(k, m);
  lower(k, m);
  mechanisms(k);
  return m;
}

/* ───────────── światła według pokładu ───────────── */

/** Lampy wnętrz widzi tylko gracz na tym samym pokładzie, żeby pula ośmiu świateł nie szła na inne piętra. */
const BAND = { low: [-5, 0.4], main: [-1.2, 4.4], up: [3.4, 9] };
/** Widoczność lampy: jej pokój z zapasem na przejścia, dzięki czemu sąsiednie pokoje nie zabierają miejsc w puli. */
function near(zone, x, z, more = 4) {
  const room = Object.values(ROOMS).find(
    ({ r, y }) =>
      y === FLOOR[zone] && x > r[0] && x < r[1] && z > r[2] && z < r[3],
  );
  const [x0, x1, z0, z1] = room ? room.r : [x - 9, x + 9, z - 9, z + 9];
  const [y0, y1] = BAND[zone];
  return { x0: x0 - more, x1: x1 + more, z0: z0 - more, z1: z1 + more, y0, y1 };
}
/** Lampy pokładowe świecą tylko dla gracza po tej samej stronie nadbudówki. */
const OUT = {
  south: { x0: -29, x1: 36, z0: 7, z1: 22 },
  north: { x0: -29, x1: 36, z0: -22, z1: -8 },
  bow: { x0: 15.5, x1: 36, z0: -22, z1: 22 },
  aft: { x0: -29, x1: -21.5, z0: -14, z1: 13 },
};
const FLOOR = { low: LOW, main: 0, up: UP };
const lit = (m, zone, x, y, z, color, power, range, opts = {}) =>
  m.light(x, FLOOR[zone] + y, z, color, power, range, {
    floorY: FLOOR[zone],
    visibleFrom: near(zone, x, z),
    ...opts,
  });

/** Wisząca lampa z kloszem w kształcie łuski. */
function pendant(
  k,
  m,
  zone,
  x,
  z,
  h,
  color = WARM,
  power = 9,
  range = 8,
  opts,
) {
  const y = FLOOR[zone] + h;
  k.deco('dc_vip_lamp', x, y, z, 0);
  lit(m, zone, x, h - 1.15, z, color, power * 1.7, range + 1.5, opts);
}
function tube(k, m, zone, x, z, h, color, power, range, yaw = 0, opts) {
  k.deco('brk_tube', x, FLOOR[zone] + h, z, yaw);
  lit(m, zone, x, h - 1, z, color, power * 1.5, range + 1, opts);
}

/* ───────────── kadłub i ściany ───────────── */

function shell(k, m) {
  m.slabs({
    holes: {
      galley: [HOLE_A],
      slots: [HOLE_B],
      'engine^': [HOLE_A],
      'crew^': [HOLE_B],
    },
  });
  m.walls();
  // Płyty galerii: podkowa wokół dwukondygnacyjnej sali; scena na północy zostaje odkryta do dachu.
  for (const [x0, x1, z0, z1] of [
    [-8, -5.2, -8.5, 7.5],
    [5.2, 8, -8.5, 7.5],
    [-5.2, 5.2, 4.5, 7.5],
  ]) {
    k.solid(R(x0, x1, z0, z1), UP - 0.38, UP, CARPET, { walkable: true });
    m.ceiling([x0, x1, z0, z1], 3.59, TIN);
  }
  m.ceiling([-8, 8, -8.5, 7.5], 7.6, TIN);
  // Stropy pełnej grubości nad pokładem głównym i dach nadbudówki.
  k.solid(R(-22.15, 16.15, -8.65, 7.65), TOP - 0.36, TOP, HULL, {
    ceiling: true,
    walkable: false,
  });
  // Lica wnętrz.
  const wall = ['run28_wall', 'run28_wall_mirror', 'run28_wall'];
  m.clad('hall', wall, { salt: 1 });
  m.clad('gallery', wall);
  m.clad('bar', wall);
  m.clad('slots', ['run28_wall']);
  m.clad('vip', ['run28_wall_mirror', 'run28_wall']);
  m.clad('office', ['run28_wall', 'run28_wall_mirror']);
  for (const id of [
    'galley',
    'cash',
    'bridge',
    'engine',
    'hold',
    'vault',
    'crew',
  ])
    m.clad(id);
  // Fryz między pokładami na północnej ścianie sali.
  box(k, 0, 3.79, -8.28, 10.3, 0.38, 0.14, WALNUT, still);
  // Listwy przypodłogowe i odbojnice pomieszczeń roboczych.
  for (const id of [
    'cash',
    'bridge',
    'crew',
    'vault',
    'engine',
    'hold',
    'galley',
  ])
    trim(
      k,
      m,
      id,
      id === 'vault'
        ? 'vlt_brass'
        : ['engine', 'hold'].includes(id)
          ? 'vlt_emerald'
          : WALNUT,
    );
  // Szyby okien z mosiężnymi szprosami.
  for (const o of OPENINGS.filter((q) => q.glass)) {
    const lo = o.y + o.sill,
      hi = o.y + o.h,
      w = o.w;
    const g = (c, y, len, h, d, mat, opts = still) =>
      o.axis === 'x'
        ? box(k, c, y, o.at, len, h, d, mat, opts)
        : box(k, o.at, y, c, d, h, len, mat, opts);
    g(o.c, (lo + hi) / 2, w - 0.04, hi - lo, 0.05, 'glass_clear');
    const bays = Math.round(w / 1.33);
    for (let i = 1; i < bays; i++)
      g(o.c - w / 2 + (w * i) / bays, (lo + hi) / 2, 0.07, hi - lo, 0.14, GOLD);
    g(o.c, lo + (hi - lo) * 0.72, w - 0.08, 0.05, 0.12, GOLD);
  }
  // Elewacja nadbudówki: kremowe moduły z oknami na obu pokładach.
  const main = ['run28_ext_arch', 'run28_ext_port'],
    up = ['run28_ext_arch', 'run28_ext_arch_dark', 'run28_ext_arch'];
  for (const [axis, at, a, b, out] of [
    ['x', 7.5, -22, 16, 1],
    ['x', -8.5, -22, 16, -1],
    ['z', -22, -8.35, 7.35, -1],
    ['z', 16, -8.35, 7.35, 1],
  ]) {
    m.outer(axis, at, a, b, -0.02, 4, main, out, { salt: out > 0 ? 0 : 1 });
    m.outer(axis, at, a, b, UP, 4, up, out);
  }
  for (const x of [-22.15, 16.15])
    for (const z of [-8.65, 7.65]) box(k, x, 4, z, 0.3, 8, 0.3, CREAM, still);
}

/** Cokół i pas ochronny w pomieszczeniach bez modułów. */
function trim(k, m, id, material) {
  const room = ROOMS[id],
    [x0, x1, z0, z1] = room.r;
  for (const [axis, at, a, b, s] of [
    ['x', z0, x0, x1, 1],
    ['x', z1, x0, x1, -1],
    ['z', x0, z0, z1, 1],
    ['z', x1, z0, z1, -1],
  ]) {
    const cuts = OPENINGS.filter(
      (o) =>
        o.axis === axis &&
        o.at === at &&
        o.y === room.y &&
        o.c > a &&
        o.c < b &&
        !o.sill,
    ).map((o) => [o.c - o.w / 2 - 0.12, o.c + o.w / 2 + 0.12]);
    let from = a + 0.17;
    for (const [u, v] of [...cuts.sort((p, q) => p[0] - q[0]), [b - 0.17, 0]]) {
      if (u - from > 0.1)
        for (const [y, h, d] of [
          [0.09, 0.18, 0.05],
          [1.12, 0.09, 0.04],
        ]) {
          if (
            y > 1 &&
            OPENINGS.some(
              (o) =>
                o.sill &&
                o.axis === axis &&
                o.at === at &&
                o.y === room.y &&
                o.c > from &&
                o.c < u,
            )
          )
            continue;
          const c = (from + u) / 2,
            p = at + s * (0.17 + d / 2);
          box(
            k,
            axis === 'x' ? c : p,
            room.y + y,
            axis === 'x' ? p : c,
            axis === 'x' ? u - from : d,
            h,
            axis === 'x' ? d : u - from,
            material,
            still,
          );
        }
      from = v;
    }
  }
}

/* ───────────── pokłady, nabrzeże, ponton ───────────── */

function outside(k, m) {
  // Pokłady spacerowe, rufa, dziób.
  for (const r of [
    R(-28, 20, 7.5, 12),
    R(-28, 20, -13, -8.5),
    R(-28, -22, -8.5, 7.5),
    R(16, 20, -8.5, 7.5),
  ])
    k.solid(r, -0.38, 0, DECK, { walkable: true });
  // Burty z pasem i odbojnicą.
  for (const [r, axis, at] of [
    [R(-28, 20, 11.75, 12), 'x', 12],
    [R(-28, 20, -13, -12.75), 'x', -13],
    [R(-28, -27.75, -12.75, 11.75), 'z', -28],
  ]) {
    k.solid(r, -3.4, -0.38, HULL, still);
    const c = axis === 'x' ? -4 : -0.5,
      len = axis === 'x' ? 48 : 25,
      out = Math.sign(at);
    const strip = (y, h, d, mat) =>
      axis === 'x'
        ? box(k, c, y, at + (out * d) / 2, len, h, d, mat, still)
        : box(k, at + (out * d) / 2, y, c, d, h, len, mat, still);
    strip(-0.24, 0.2, 0.12, GOLD);
    strip(-1.5, 0.28, 0.05, NAVY);
    strip(-0.62, 0.045, 0.05, 'neon_violet');
  }
  k.deco('run28_bow', 20, 0, -0.5, 0);
  // Dziób pod modelem: wąskie pasy chodliwe i dopełnienie pod nadburciem.
  const half = (x) => 12.5 * Math.max(0, 1 - (x / 15) ** 2) ** 0.8;
  for (let i = 0; i < 15; i++) {
    const inner = Math.max(0.3, half(i + 1) - 0.35),
      outer = half(i) + 0.1;
    k.solid(R(20 + i, 21 + i, -0.5 - inner, -0.5 + inner), -0.4, 0, DECK, {
      walkable: true,
      visible: false,
    });
    for (const s of [-1, 1])
      k.solid(
        R(
          20 + i,
          21 + i,
          Math.min(-0.5 + s * inner, -0.5 + s * outer),
          Math.max(-0.5 + s * inner, -0.5 + s * outer),
        ),
        -0.4,
        0,
        DECK,
        hidden,
      );
  }
  const xs = [0, 3, 6, 9, 12, 13.8, 15];
  for (let i = 0; i + 1 < xs.length; i++)
    for (const s of [-1, 1]) {
      const [x0, x1] = [xs[i], xs[i + 1]],
        [w0, w1] = [half(x0), half(x1)];
      const len = Math.hypot(x1 - x0, w1 - w0),
        yaw = Math.atan2(-s * (w1 - w0), x1 - x0);
      const c = vec(20 + (x0 + x1) / 2, 0, -0.5 + (s * (w0 + w1)) / 2);
      k.arena.block({
        size: vec(len + 0.1, 1.1, 0.2),
        position: vec(c.x, 0.55, c.z),
        rotation: vec(0, yaw, 0),
        material: 'metal',
        ...hidden,
      });
      k.arena.block({
        size: vec(len + 0.1, SKY - 1.1, 0.2),
        position: vec(c.x, (SKY + 1.1) / 2, c.z),
        rotation: vec(0, yaw, 0),
        material: 'metal',
        visible: false,
        walkable: false,
        bullets: false,
      });
    }
  k.deco('run28_carp', 34.6, 0.5, -0.5, Q);
  k.light(33.5, 3.4, -0.5, COLOR.amber, 14, 9, {
    floorY: 0,
    visibleFrom: OUT.bow,
  });
  // Relingi i granica nad nimi.
  const rails = [
    ['x', 11.9, -28, -1.3],
    ['x', 11.9, 1.3, 12.7],
    ['x', 11.9, 15.3, 20.2],
    ['x', -12.9, -28, 10.7],
    ['x', -12.9, 13.3, 20.2],
    ['z', -27.9, -12.8, 11.8],
  ];
  for (const [axis, at, a, b] of rails) {
    m.rail('run28_rail', axis, at, a, b, 0);
    m.edge(axis, at, a, b, 1.1, SKY);
  }
  // Nabrzeże miejskie z trapami.
  k.solid(R(-26, 26, 15, 21), -3, -0.02, 'canal_stone_wall', still);
  for (const r of [
    R(-26, -1.1, 15.4, 21),
    R(1.1, 26, 15.4, 21),
    R(-1.1, 1.1, 19.4, 21),
  ])
    k.solid(r, -0.02, 0, 'targ_wet_pavers', { walkable: true });
  box(k, 0, -0.01, 15.2, 52, 0.02, 0.4, 'hazard_stripes_worn', {
    walkable: true,
  });
  for (const [x, z, w] of [
    [0, 13.5, 3.4],
    [14, 13.5, 3.4],
    [EXIT_X, -14.25, 3],
  ]) {
    k.solid(R(x - 1.2, x + 1.2, z - w / 2, z + w / 2), -0.3, 0, DECK, {
      walkable: true,
      visible: false,
    });
    k.deco('run28_gangway', x, 0.004, z, 0);
    for (const s of [-1, 1]) {
      box(k, x + s * 1.17, 0.52, z, 0.1, 1.04, w, 'metal', hidden);
      m.edge('z', x + s * 1.22, z - w / 2, z + w / 2, 1.04, SKY, 0.2);
    }
  }
  for (const [axis, at, a, b] of [
    ['x', 15, -26, -1.25],
    ['x', 15, 1.25, 12.75],
    ['x', 15, 15.25, 26],
    ['z', -26, 15, 21],
    ['z', 26, 15, 21],
  ]) {
    m.rail('run28_rail', axis, at, a, b, 0, { collide: false });
    m.edge(axis, at, a, b, 0, SKY);
  }
  m.edge('x', 21.15, -26, 26, 9.4, SKY);
  m.edge('x', -21.15, 5, 19, 4.1, SKY);
  quay(k, m);
  pontoon(k, m);
  walkways(k, m);
  // Rzeka: tafle omijają kadłub, żeby woda nie wchodziła pod pokład.
  // Bliska woda odbija miasto i neony statku (sonda), dalsza jest już tylko ciemnym lustrem.
  const water = (x0, x1, z0, z1, city = false) =>
    k.setPieces.push({
      kind: 'waterSurface',
      position: vec((x0 + x1) / 2, -2.2, (z0 + z1) / 2),
      size: { x: x1 - x0, z: z1 - z0 },
      ...(city
        ? { reflectBox: { min: vec(-95, -2.4, -95), max: vec(95, 70, 95) } }
        : {}),
    });
  water(-62, 62, -62, -13, true);
  water(-62, -28, -13, 21, true);
  water(20, 62, -13, 21, true);
  water(-28, 20, 12, 15.2, true);
  water(-190, 190, -190, -62);
  water(-190, -62, -62, 21);
  water(62, 190, -62, 21);
  // Koło łopatkowe na rufie kręci się powoli, bo maszyna stoi pod parą.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_paddle',
    position: vec(-32.6, 0.5, -0.5),
    axis: 'z',
    periodS: 26,
  });
  k.deco('run28_paddle_frame', -32.6, 0.5, -0.5, 0);
  // Dach: kominy, świetlik i neon statku.
  for (const x of [-15, 12]) {
    k.deco('run28_funnel', x, TOP, -2, 0);
    k.fx('smoke', x, TOP + 6.6, -2, 0.7);
  }
  k.neon('run28_sign_karp', -2, TOP + 2.5, 7.2, 9, 4.5, 0, '#ffffff', 0.06);
  // Maszt nawigacyjny z obrotowym radarem; wokół niego krąży karp-hologram, żywy szyld statku.
  k.deco('run28_mast', 7.6, TOP, 5.8, 0.5);
  k.setPieces.push(
    {
      kind: 'spinner',
      model: 'run28_radar',
      position: vec(7.6, TOP + 4.5, 5.8),
      axis: 'y',
      periodS: 6,
    },
    {
      kind: 'spinner',
      model: 'run28_projector',
      scale: 1.5,
      position: vec(7.6, TOP + 3.46, 5.8),
      axis: 'y',
      periodS: 44,
      riders: [
        {
          model: 'run28_holo_carp',
          count: 1,
          radiusM: 2.3,
          heightM: 0.55,
          phaseRad: 1.2,
          bobM: 0.2,
          bobsPerTurn: 4,
        },
      ],
    },
  );
  for (const x of [-5.2, 1.2]) {
    box(k, x, TOP + 1.7, 6.9, 0.16, 3.4, 0.16, WALNUT, still);
    k.arena.block({
      size: vec(0.12, 3.6, 0.12),
      position: vec(x, TOP + 1.5, 5.6),
      rotation: vec(0.72, 0, 0),
      material: WALNUT,
      ...still,
    });
  }
  for (const [axis, at, a, b] of [
    ['x', 7.5, -22, 16],
    ['x', -8.5, -22, 16],
    ['z', -22, -8.4, 7.4],
    ['z', 16, -8.4, 7.4],
  ])
    box(
      k,
      axis === 'x' ? (a + b) / 2 : at,
      TOP + 0.14,
      axis === 'x' ? at : (a + b) / 2,
      axis === 'x' ? b - a + 0.5 : 0.5,
      0.28,
      axis === 'x' ? 0.5 : b - a,
      GOLD,
      still,
    );
  k.rainShelters.push(
    { position: vec(-3, 3.8, -0.5), size: vec(38.4, 8.4, 16.4) },
    { position: vec(-3, 1.9, 8.7), size: vec(44, 3.8, 2.4) },
    { position: vec(-3, -2, -0.5), size: vec(38, 3.4, 16) },
  );
  // Wyposażenie pokładów.
  for (const [x, z, yaw] of [
    [-5, -11.4, PI],
    [-24.6, -11.4, PI],
  ])
    m.put('run28_lifeboat', x, z, yaw);
  for (const [x, z] of [
    [-26.6, 10.4],
    [-9, 10.9],
    [9, 10.9],
    [18.6, 10.9],
    [2.6, -11.9],
    [-14, -12.1],
    [18.6, -11.9],
    [27.4, 5.2],
    [27.4, -6.2],
  ])
    deckLamp(k, x, z);
  m.put('run28_capstan', 29.6, -0.5, 0.4);
  // Pod bomem można przejść. Przy ziemi stoją tylko stopa z wyciągarką i maszt.
  k.deco('run28_derrick', 23.4, 0, -5.2, 0);
  box(k, 23.47, 0.51, -5.2, 1.14, 1.02, 0.96, 'metal', hidden);
  box(k, 23.4, 5.4, -5.2, 0.48, 8.8, 0.48, 'metal', hidden);
  m.put('trm_crate_long', 24.6, 6.4, 0.3);
  m.put('city_crates', 22.2, 7.6, 0);
  m.put('kz_barrels', 26.4, -7.4, 0.8);
  m.put('trm_crate_secure', 22.6, -8.6, -0.2);
  m.put('city_crates', 24.8, 1.8, Q);
  for (const [x, z] of [
    [31.4, 1.9],
    [31.4, -2.9],
  ])
    k.deco('port_bollard', x, 0, z, 0);
  // Rufa: stoliki z widokiem na koło.
  for (const [x, z] of [
    [-24.4, 9.2],
    [-26.4, 4.4],
  ]) {
    m.put('dc_cocktail_table', x, z);
    m.put('dc_bar_stool', x + 0.9, z + 0.3, 0);
  }
  m.put('kz_barrels', -26.8, -8.6, 0.2);
  m.put('mall_bench', -11, 8.35, 0);
  m.put('mall_bench', 6, 8.35, 0);
  m.put('trm_crate_secure', -0.4, -9.6, 0);
  m.put('kz_barrels', 5, -12, 1.2);
  m.put('bw_targ_crate_stack', -11.6, -9.3, 0);
  m.put('city_trash_bags', -15.4, -9.3, 0.6);
  for (const [x, z, yaw] of [
    [-13.4, 11.82, PI],
    [8.9, 11.82, PI],
    [-10.2, -12.82, 0],
    [4.2, -12.82, 0],
    [-27.82, 3, Q],
  ])
    k.deco('run28_lifebuoy', x, 0.62, z, yaw);
  k.fx('steam', -29.5, -1.6, -0.5, 0.8);
}

function deckLamp(k, x, z, power = 14) {
  const side = x > 20 ? 'bow' : x < -22 ? 'aft' : z > 0 ? 'south' : 'north';
  k.deco('run28_lamp_cam', x, 0, z, 0);
  box(k, x, 1.3, z, 0.3, 2.6, 0.3, 'metal', hidden);
  k.light(x, 2.2, z, WARM, power, 10, { floorY: 0, visibleFrom: OUT[side] });
}

function quay(k, m) {
  // Ściana magazynów za nabrzeżem z wejściem z zaułka.
  k.solid(R(-36, 36, 21, 25), -3, 0, 'canal_stone_wall', still);
  const heights = [
    [-36, -20, 13],
    [-20, START_X - 1.3, 9.5],
    [START_X + 1.3, 2, 9.5],
    [2, 14, 15],
    [14, 36, 11],
  ];
  for (const [a, b, h] of heights)
    k.solid(R(a, b, 21.02, 25), 0, h, 'facade', still);
  k.solid(R(START_X - 1.3, START_X + 1.3, 21.02, 25), 3, 9.5, 'facade', still);
  for (const [a, b, h] of heights) {
    box(k, (a + b) / 2, h + 0.15, 22.9, b - a + 0.1, 0.3, 4.1, 'trim', still);
    box(
      k,
      (a + b) / 2,
      0.35,
      20.98,
      b - a,
      0.7,
      0.1,
      'canal_stone_wall',
      still,
    );
  }
  k.deco('mall_storefront', 5.4, 0, 20.98, PI);
  k.deco('mall_shutter_grille', -4.2, 0, 20.9, PI);
  k.neon('sake', 5.4, 5.3, 20.85, 2.4, 1.2, PI, COLOR.amber, 0.2);
  k.neon('hotel', -21, 5.6, 20.85, 1.6, 3.2, PI, COLOR.violet, 0.3);
  k.neon('noodles', 17.6, 4.4, 20.85, 2.6, 1.3, PI, COLOR.green, 0.2);
  for (const [x, y] of [
    [-18.4, 3.6],
    [-8, 4.2],
    [11.5, 3.4],
    [21, 5],
  ])
    k.deco('city_ac_unit', x, y, 20.98, PI);
  for (const x of [-11.15, 1.4, 13]) k.deco('city_pipe_run', x, 0, 20.98, PI);
  m.print('run28_show', -10, 1.8, 20.96, 1.05, 1.4, PI);
  m.print('run28_show', -8.8, 1.75, 20.96, 1.05, 1.4, PI);
  k.decal('kurogane_poster', 9.4, 1.8, 20.96, 1.1, 1.5, PI, 'wall', 0.95);
  m.put('mtr_kiosk_food', 19, 19.55, PI);
  m.print('run28_show', 21.03, 1.55, 19.55, 1.28, 1.7, Q);
  m.put('city_vending', -6.4, 20.4, PI);
  m.put('city_dumpster', 10.4, 20.2, PI);
  m.put('city_trash_bags', 12, 20.2, 0.4);
  m.put('port_container_20_ochre', -22.75, 19.55, 0);
  m.put('trm_pallet_wrapped', -18.7, 19.9, 0.2);
  m.put('trm_pallet_wrapped', -18.4, 16.4, 1.2);
  m.put('trm_crate_long', 7.4, 17, 0.4);
  m.put('kz_barrels', -8.4, 16.6, 0.5);
  m.put('trm_crate_secure', 23.6, 16.4, 0.1);
  for (const x of [-22, -9.6, 6, 20]) k.deco('port_bollard', x, 0, 15.7, PI);
  // Stojaki z afiszem i regulaminem przy trapie.
  for (const [x, texture] of [
    [-2.9, 'run28_show'],
    [2.9, 'run28_rules'],
  ]) {
    box(k, x, 1.12, 15.95, 1.26, 1.66, 0.08, WALNUT, still);
    box(k, x, 1.98, 15.95, 1.36, 0.08, 0.14, GOLD, still);
    for (const s of [-1, 1])
      box(k, x + s * 0.6, 0.15, 15.95, 0.1, 0.3, 0.5, GOLD, still);
    m.print(texture, x, 1.12, 16.0, 1.12, 1.49, 0);
  }
  // Bramka przed trapem: kasyno sprawdza dług, zanim ktoś wejdzie na pokład.
  k.deco('run28_gate', 0, 0, 15.55, 0);
  for (const s of [-1, 1])
    box(k, s * 1.5, 1.3, 15.55, 0.46, 2.6, 0.6, 'metal', hidden);
  // Kolejka do trapu: aksamitne liny i dywan.
  for (const s of [-1, 1]) m.put('dc_velvet_rope', s * 1.75, 16.7, Q);
  box(k, 0, -0.01, 17.4, 2.2, 0.02, 4, 'dc_foyer_carpet', { walkable: true });
  for (const [x, c] of [
    [-12, COLOR.amber],
    [4.6, COLOR.amber],
    [16.6, COLOR.amber],
  ]) {
    k.deco('city_street_lamp', x, 0, 20.2, PI);
    box(k, x, 2, 20.62, 0.2, 4, 0.2, 'metal', hidden);
    k.light(x, 4.1, 19.4, c, 26, 14, { floorY: 0, visibleFrom: OUT.south });
  }
  k.deco('city_lantern_string', 0, 4.4, 16.7, 0);
  for (const x of [-5, 5]) {
    box(k, x, 2.15, 16.78, 0.12, 4.3, 0.12, CREAM, still);
    box(k, x, 0.15, 16.78, 0.4, 0.3, 0.4, NERO, still);
  }
}

function pontoon(k, m) {
  // Ponton promu: ucieczka z długiem albo bez niego.
  k.solid(R(5, 19, -21, -15.5), -1.4, 0, 'boardwalk_planks', {
    walkable: true,
  });
  for (const x of [5.4, 12, 18.6])
    box(k, x, -1.6, -18.2, 1.2, 1.2, 5.2, 'rubber', still);
  m.edge('x', -15.5, 5, EXIT_X - 1.25, 0, SKY);
  m.edge('x', -15.5, EXIT_X + 1.25, 19, 0, SKY);
  for (const [a, b] of [
    [5, EXIT_X - 1.3],
    [EXIT_X + 1.3, 19],
  ])
    m.rail('run28_rail', 'x', -15.6, a, b, 0);
  for (const x of [5.1, 18.9]) m.rail('run28_rail', 'z', x, -21, -15.6, 0);
  m.edge('z', 5, -21, -15.5, 0, SKY);
  m.edge('z', 19, -21, -15.5, 0, SKY);
  for (const [a, b, y0] of [
    [5, EXIT_X - 1.3, 0],
    [EXIT_X + 1.3, 19, 0],
    [EXIT_X - 1.3, EXIT_X + 1.3, 3],
  ])
    k.solid(R(a, b, -24, -21.02), y0, 4.2, HULL, still);
  box(k, 12, 4.3, -22.3, 14.6, 0.2, 4, NAVY, still);
  box(k, 12, 4.12, -20.95, 14.2, 0.12, 0.14, GOLD, still);
  for (const x of [7.2, 9.4, 15, 17.2])
    k.deco('run28_porthole', x, 1.9, -21, 0);
  k.neon('arrow', EXIT_X, 3.6, -20.85, 1.6, 0.8, 0, COLOR.green, 0);
  m.put('kz_barrels', 6.4, -19.6, 0);
  m.put('mall_bench', 16.6, -20.3, 0);
  m.put('trm_crate_secure', 7, -16.6, 0.2);
  deckLamp(k, 15.6, -16.4, 13);
}

/** Górny obchód: balkony na rufie i dziobie, pomost nad południowym pokładem, dwa zewnętrzne biegi. */
function walkways(k, m) {
  const slab = (x0, x1, z0, z1) => {
    k.solid(R(x0, x1, z0, z1), UP - 0.3, UP, DECK, { walkable: true });
    box(
      k,
      (x0 + x1) / 2,
      UP - 0.32,
      (z0 + z1) / 2,
      x1 - x0 - 0.06,
      0.04,
      z1 - z0 - 0.06,
      CREAM,
      { ceiling: true, walkable: false },
    );
  };
  slab(-25, -22, -8.6, 9.8);
  slab(16, 19, -8.6, 9.8);
  slab(-22, 16, 7.5, 9.8);
  slab(-26.7, -25, 0, 2.2);
  slab(19, 20.7, -1.9, 0.3);
  const opts = {
    material: DECK,
    side: HULL,
    nose: GOLD,
    base: 0,
    rails: [-1, 1],
    railMaterial: CREAM,
  };
  m.flight(vec(-25.85, 0, -7.2), vec(-25.85, UP, 0), 1.6, opts);
  m.flight(vec(19.85, 0, 7.5), vec(19.85, UP, 0.3), 1.6, opts);
  const rail = (axis, at, a, b) => m.rail('run28_rail', axis, at, a, b, UP);
  rail('x', 9.72, -25, 19);
  rail('z', -24.92, -8.5, 0);
  rail('z', -24.92, 2.2, 9.7);
  rail('x', -8.55, -25, -22.2);
  rail('z', 18.92, -8.5, -1.9);
  rail('z', 18.92, 0.3, 9.7);
  rail('x', -8.55, 16.2, 19);
  rail('x', 2.14, -26.7, -25);
  rail('z', -26.62, 0, 2.2);
  rail('x', -1.84, 19, 20.7);
  rail('z', 20.62, -1.9, 0.3);
  for (let x = -24.6; x <= 18.7; x += 4.33) {
    box(k, x, 1.85, 9.6, 0.14, 3.7, 0.14, CREAM, still);
    box(k, x, 3.5, 9.6, 0.34, 0.2, 0.3, GOLD, still);
  }
  for (const x of [-24.8, 18.8])
    for (const z of [-8.3, -3.4])
      box(k, x, 1.85, z, 0.14, 3.7, 0.14, CREAM, still);
  // Markiza wejścia: neon nad trapem i rząd żarówek pod pomostem.
  k.neon('run28_sign_karp', 0, 5.2, 9.98, 4.4, 2.2, 0, '#ffffff', 0.04);
  for (let x = -21; x <= 15; x += 3)
    box(k, x, 3.62, 9.3, 0.16, 0.08, 0.16, 'light_white', still);
  k.light(0, 3.1, 9.4, COLOR.amber, 18, 9, {
    floorY: 0,
    priority: 3,
    visibleFrom: OUT.south,
  });
  k.light(-16, 3.1, 9.2, WARM, 12, 8, { floorY: 0, visibleFrom: OUT.south });
  k.light(17.5, 3.1, 6, WARM, 11, 8, { floorY: 0, visibleFrom: OUT.bow });
  m.put('kz_barrels', -23.4, -7.6, 0, UP);
  m.put('dc_cocktail_table', -23.6, 7.6, 0, UP);
  m.put('mall_bench', 9.6, 8.2, 0, UP);
  m.put('trm_crate_secure', 17.4, 8.6, 0, UP);
  k.light(-23.6, UP + 2.4, 4.6, COLOR.violet, 10, 8, {
    floorY: UP,
    visibleFrom: { ...OUT.aft, y0: 3.4, y1: 12 },
  });
  k.light(17.6, UP + 2.4, -4.4, WARM, 9, 8, {
    floorY: UP,
    visibleFrom: { ...OUT.bow, y0: 3.4, y1: 12 },
  });
  for (const [x, z, yaw] of [
    [-22.2, 2.9, -Q],
    [16.2, -4.4, Q],
    [-13, 7.72, 0],
    [8.4, 7.72, 0],
  ])
    k.deco('run24_sconce', x, UP + 1.8, z, yaw);
}

/* ───────────── sala gry ───────────── */

const WHEEL = { x: 0.9, z: -0.2 };
function hall(k, m) {
  // Wielka ruletka: osłona i serce sali.
  k.deco('run28_roulette_bowl', WHEEL.x, 0, WHEEL.z, 0);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_roulette_rotor',
    position: vec(WHEEL.x, 0.55, WHEEL.z),
    axis: 'y',
    periodS: -9,
  });
  // Hologram wyniku krąży przeciwnie do wirnika; ramię krupiera sięga nad pola.
  k.setPieces.push(
    {
      kind: 'spinner',
      model: 'run28_holo_wheel',
      position: vec(WHEEL.x, 2.8, WHEEL.z),
      axis: 'y',
      periodS: 34,
    },
    {
      kind: 'spinner',
      model: 'run28_croupier_arm',
      position: vec(WHEEL.x - 2.3, 1.2, WHEEL.z - 0.76),
      yaw: Math.atan2(2.3, 0.76),
      axis: 'y',
      periodS: 11,
      swingRad: 0.42,
    },
  );
  for (const [w, d] of [
    [5.2, 2.1],
    [4.5, 3.4],
    [3.4, 4.5],
    [2.1, 5.2],
  ])
    box(k, WHEEL.x, 0.53, WHEEL.z, w, 1.06, d, 'metal', hidden);
  // Nad misą jest piasta wirnika (promień ok. 0,28 m), a nad nią wolne miejsce.
  box(k, WHEEL.x, 1.53, WHEEL.z, 0.56, 1.1, 0.56, 'metal', hidden);
  k.deco('run28_chandelier', WHEEL.x, 4.6, WHEEL.z, 0);
  k.light(WHEEL.x, 4.3, WHEEL.z, WARM, 34, 12, { floorY: 0, priority: 9 });
  // Bieg na galerię wzdłuż zachodniej krawędzi.
  m.flight(vec(-4.3, 0, -2.7), vec(-4.3, UP, 4.5), 1.7, {
    material: CARPET,
    side: LACQUER,
    nose: GOLD,
    base: 0,
    rails: [1],
    railMaterial: GOLD,
  });
  const rail = (axis, at, a, b) => m.rail('run28_rail', axis, at, a, b, UP);
  rail('z', -5.24, -8.3, 4.5);
  rail('z', 5.24, -8.3, 4.6);
  rail('x', 4.54, -3.4, 5.2);
  // Boki schodów: boazeria i obrazy zamiast gładkiej ściany.
  for (const [x, yaw] of [
    [-5.14, -Q],
    [-3.46, Q],
  ]) {
    const s = Math.sign(x + 4.3);
    box(k, x + s * 0.02, 0.12, 1.4, 0.06, 0.24, 6.2, WALNUT, still);
    box(k, x + s * 0.02, 0.95, 2.9, 0.05, 0.08, 3.2, GOLD, still);
    box(k, x + s * 0.03, 1.75, 3.3, 0.05, 1.24, 1.8, GOLD, still);
    m.print('run28_carp_mural', x + s * 0.062, 1.75, 3.3, 1.68, 1.12, yaw);
  }
  // Filary galerii z podświetlonymi głowicami.
  for (const [x, z] of [
    [5.35, -3.2],
    [5.35, 0.6],
    [5.35, 4.65],
    [2.7, 4.65],
    [-2.6, 4.65],
    [-5.35, -4],
  ]) {
    box(k, x, 1.79, z, 0.34, 3.58, 0.34, WALNUT, still);
    box(k, x, 0.2, z, 0.46, 0.4, 0.46, NERO, still);
    box(k, x, 3.28, z, 0.44, 0.08, 0.44, 'neon_amber', still);
    box(k, x, 3.42, z, 0.5, 0.18, 0.5, GOLD, still);
  }
  // Scena: podest, portal, mural z karpiem, koło fortuny.
  k.solid(R(-4.7, 4.7, -8.35, -4.9), 0, 0.8, 'boardwalk_planks', {
    walkable: true,
  });
  box(k, 0, 0.4, -4.88, 9.4, 0.72, 0.05, LACQUER, still);
  box(k, 0, 0.79, -4.86, 9.4, 0.06, 0.08, GOLD, { walkable: true });
  for (let i = 0; i < 9; i++)
    box(
      k,
      -4.2 + i * 1.05,
      0.62,
      -4.84,
      0.16,
      0.12,
      0.04,
      i % 2 ? 'neon_amber' : 'light_white',
      still,
    );
  m.flight(vec(6.3, 0, -6.5), vec(4.7, 0.8, -6.5), 1.4, {
    material: WALNUT,
    side: WALNUT,
    nose: GOLD,
  });
  k.deco('run28_stage_arch', 0, 0.8, -5.55, 0, 0.98);
  for (const s of [-1, 1])
    box(k, s * 3.72, 2.4, -5.35, 1.86, 3.2, 0.45, 'metal', hidden);
  m.print('run28_carp_mural', 0, 4.15, -8.17, 8.6, 5.7, 0);
  k.deco('run28_fortune_stand', -1.4, 0.8, -6.9, 0);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_fortune',
    position: vec(-1.4, 2.75, -6.88),
    axis: 'z',
    periodS: 14,
  });
  box(k, -1.4, 1.5, -6.95, 2.3, 1.4, 0.9, 'metal', hidden);
  box(k, -1.4, 2.75, -6.8, 2.4, 2.4, 0.3, 'metal', {
    ...hidden,
    bullets: false,
  });
  m.put('pst_piano', 2.9, -7.4, -0.35, 0.8);
  m.put('dc_speaker', -4, -7.4, 0.35, 0.8);
  // Lola Sum z afisza śpiewa co noc; od lat jako hologram.
  k.deco('run28_projector', 1.35, 0.8, -6, 0);
  k.holo('run28_holo_lola', 1.35, 2.42, -6, 1.6, 3.2, 0, '#c4b2ee');
  k.light(0, 4.6, -6.4, COLOR.violet, 20, 9, { floorY: 0.8, priority: 3 });
  k.light(-1.4, 5.4, -4.6, COLOR.amber, 12, 8, { floorY: 0.8 });
  // Stoły pod galerią.
  gameTable(k, m, 4.6, 6.05, 0);
  gameTable(k, m, 6.5, -0.9, Q);
  dealer(k, 7.46, -0.7, -Q);
  k.arena.qaIgnore(
    'modelInPassage',
    'run28_dealer',
    { x: 7.46, z: -0.7 },
    'pole ściany między pilastrami, nie drzwi',
  );
  cardTable(k, m, -6.7, -6.75, Q);
  m.put('run28_chip_tower', -7, 6.4, 0.4);
  m.against('hall', 's', -4.4, 'dc_cloak_rack');
  m.art('hall', 'w', 0.2, 1.9, 'run28_rules', 0.95, 1.27);
  m.sign('hall', 'e', -5.2, 3.2, 'run28_sign_kasa', 2, 1, COLOR.warm);
  m.sign('hall', 'w', 2.5, 3.24, 'sign_bar', 1.5, 0.75, COLOR.violet, 0.1);
  m.sign('hall', 'e', 2.5, 3.24, 'arcade', 1.6, 0.8, COLOR.green, 0.1);
  k.deco('run24_debris', 2.6, 0.014, 2.9, 0.4);
  k.deco('run24_debris', -1.8, 0.014, -3.9, 2.1);
  for (const [x, z] of [
    [6.6, 2.5],
    [-6.6, 2.4],
    [0, 6],
  ])
    pendant(k, m, 'main', x, z, 3.58, WARM, 8, 7.5);
  m.npc('luxResident', 6.9, 5.4, -Q, 'cowering');
  m.npc('luxResident', -5.8, 6.7, 2.6);
}
function gameTable(k, m, x, z, yaw, y = 0) {
  m.put('run28_roulette_table', x, z, yaw, y);
}
/** Krupier-automat: słup za stołem, dłonie nad suknem (przód ku graczom). */
function dealer(k, x, z, yaw, y = 0) {
  k.deco('run28_dealer', x, y, z, yaw);
  const side = Math.abs(Math.sin(yaw)) > 0.5;
  box(k, x, y + 0.98, z, side ? 0.44 : 0.7, 1.96, side ? 0.7 : 0.44, 'metal', {
    ...hidden,
  });
}
function cardTable(k, m, x, z, yaw, y = 0) {
  m.put('run28_poker_table', x, z, yaw, y);
  m.print('run28_card_cloth', x, y + 0.7765, z, 1.9, 1.27, yaw, {
    surface: 'floor',
  });
}

/* ───────────── bar, kambuz, automaty, kasa ───────────── */

function bar(k, m) {
  for (const x of [-14.6, -10.6])
    m.against('bar', 'n', x, 'dc_back_bar', { gap: 0.13 });
  for (const x of [-14.4, -11.1]) m.put('res_whisky_bar_counter', x, 1, 0);
  for (const x of [-15.4, -13.9, -12.4, -10.7])
    m.put('res_bar_stool', x, 2.25, PI + (x % 1));
  k.deco('dc_bar_clutter', -13.2, 1.05, 1, 0);
  // Barman jeździ po szynie nad ladą.
  k.deco('run28_bar_rail', -12.75, 3.58, 0.7, 0);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_barman',
    position: vec(-12.6, 3.6, 0.7),
    axis: 'y',
    periodS: 9,
    swingRad: 0.4,
  });
  box(k, -12.6, 2, 0.7, 0.6, 1.25, 0.44, 'metal', hidden);
  for (const [x, y, z] of [
    [-16.95, 0.42, 0.8],
    [-14.4, 1.05, 4.7],
  ])
    k.setPieces.push({
      kind: 'spinner',
      model: 'run28_holo_drink',
      position: vec(x, y, z),
      axis: 'y',
      periodS: 13,
    });
  m.sign('bar', 'n', -18, 3.2, 'cocktail', 1.3, 0.65, COLOR.green, 0.1);
  k.neon('bar_24h', -12.6, 3.25, -0.95, 2.6, 0.55, 0, COLOR.violet, 0.1);
  m.put('dc_sofa_u', -19.6, 0.8, Q);
  m.put('dc_lounge_table', -16.95, 0.8, Q);
  m.put('dc_sofa_u', -10.7, 6.1, PI);
  m.put('dc_lounge_table', -10.7, 3.45, 0);
  m.put('kz_jukebox', -20.9, -0.7, 0.5);
  for (const [x, z] of [
    [-18.4, 5],
    [-14.4, 4.7],
  ]) {
    m.put('dc_cocktail_table', x, z);
    m.put('dc_bar_stool', x - 0.8, z + 0.3);
    m.put('dc_bar_stool', x + 0.75, z - 0.45);
  }
  k.deco('dc_champagne', -10.7, 0.42, 3.45, 0.4);
  m.art('bar', 'e', 5.9, 1.95, 'run28_show', 0.95, 1.27);
  m.art('bar', 's', -19.6, 1.95, 'run28_carp_mural', 2.1, 1.4);
  pendant(k, m, 'main', -12.8, 2.2, 3.58, COLOR.amber, 13, 8.5, {
    priority: 2,
  });
  pendant(k, m, 'main', -18.8, 3.8, 3.58, WARM, 10, 8);
  lit(m, 'main', -12.6, 2.3, -0.4, COLOR.violet, 9, 6);
  k.deco('run24_debris', -16.4, 0.012, 3, 1.2);
  m.npc('luxResident', -20.6, 6.4, 2.2, 'cowering');
}

function galley(k, m) {
  // Zejście do siłowni przy północnej ścianie.
  m.flight(vec(-9, LOW, -7.45), vec(-15.2, 0, -7.45), 1.56, {
    material: 'steel_grating',
    side: 'metal',
    nose: GOLD,
    base: LOW,
    rails: [],
    railMaterial: CREAM,
  });
  m.rail('run28_rail', 'x', -6.58, -15.2, -9, 0);
  m.rail('run28_rail', 'z', -8.94, -8.3, -6.6, 0, { unit: 1.7 });
  m.against('galley', 's', -13, 'kz_canteen_range');
  m.against('galley', 's', -20.5, 'brk_fridge');
  m.against('galley', 'w', -6.2, 'brk_sinks');
  m.put('brk_prep_table', -13.4, -4.4, 0);
  m.put('bw_targ_fish_table', -17.4, -4.6, Q);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_cook_arm',
    scale: 1.1,
    position: vec(-16.75, 3.58, -4.5),
    yaw: -Q,
    axis: 'y',
    periodS: 8,
    swingRad: 0.35,
  });
  m.put('kz_produce_crates', -15.6, -5.6, 0);
  m.against('galley', 'n', -12, 'brk_pipe_wall', { y: 1.7, gap: 0.02 });
  for (const x of [-19.6, -11.4]) k.deco('trm_duct', x, 3.6, -3.3, 0);
  m.hang('galley', 'n', -19.9, 1.35, 'blk_wall_shelf');
  m.hang('galley', 'e', -2.9, 1.3, 'blk_wall_shelf');
  m.against('galley', 'e', -6.4, 'blk_fire_cabinet', { y: 1.1 });
  m.put('city_trash_bags', -9.4, -2.3, 0.3);
  m.print('run28_rules', -19.4, 1.8, -8.33, 0.85, 1.13, 0);
  tube(k, m, 'main', -13, -4.2, 3.58, COLOR.warm, 12, 8.5);
  tube(k, m, 'main', -18.6, -5, 3.58, COLOR.warm, 9, 7.5, 0, {
    flicker: { pattern: 'buzz', strength: 0.3 },
  });
  lit(m, 'main', -13, 1.6, -2.7, COLOR.amber, 6, 5);
  k.fx('steam', -13.6, 1.4, -2.2, 0.5);
}

function slotAlley(k, m) {
  // Nowa generacja z wygiętym ekranem („PRAWIE!”); stare maszyny z dźwignią trafiły do ładowni.
  const kinds = ['run28_slot_holo_a', 'run28_slot_holo_b', 'run28_slot_holo_c'];
  [9, 9.95, 10.9, 11.85].forEach((x, i) => m.put(kinds[i % 3], x, -0.98, 0));
  [1, 1.95, 2.9, 3.85].forEach((z, i) => {
    m.put(kinds[(i + 1) % 3], 11.6, z, -Q);
    m.put(kinds[(i + 2) % 3], 12.35, z, Q);
  });
  // Szyld stoi na słupkach nad rzędem, żeby hologramy nagród miały ciemne tło.
  box(k, 11.975, 2.88, 2.42, 0.5, 0.5, 3.9, WALNUT, still);
  for (const z of [0.52, 4.32])
    box(k, 11.975, 1.32, z, 0.1, 2.64, 0.1, GOLD, still);
  k.neon('arcade', 11.7, 2.88, 2.42, 2.2, 0.44, -Q, COLOR.amber, 0.1);
  k.neon('arcade', 12.25, 2.88, 2.42, 2.2, 0.44, Q, COLOR.violet, 0.1);
  for (const [x, z] of [
    [9.05, 0.1],
    [10.9, 0.2],
    [10.5, 1.9],
    [10.6, 3.85],
    [13.4, 1],
    [13.45, 2.9],
  ])
    m.put('dc_bar_stool', x, z);
  // Zejście do kubryku.
  m.flight(vec(8.2, LOW, 6.5), vec(14.4, 0, 6.5), 1.56, {
    material: 'run6_plank',
    side: HULL,
    nose: GOLD,
    base: LOW,
  });
  m.rail('run28_rail', 'x', 5.64, 8.2, 14.4, 0);
  m.art('slots', 'e', 5.6, 1.9, 'run28_show', 0.9, 1.2);
  m.art('slots', 's', 11.4, 2.15, 'run28_carp_mural', 2.1, 1.4);
  pendant(k, m, 'main', 9.8, 2.6, 3.58, COLOR.green, 10, 7);
  pendant(k, m, 'main', 14.2, 2.6, 3.58, COLOR.amber, 11, 7.5);
  lit(m, 'main', 11, 1.8, 0.4, COLOR.violet, 8, 6);
  k.deco('run24_debris', 9.6, 0.014, 4.6, 0.8);
}

function cashier(k, m) {
  m.put('run28_cage', 8, -5.2, -Q);
  box(k, 8, 2.72, -5.2, 0.34, 0.06, 3.2, WALNUT, still);
  m.put('brk_prep_table', 11.6, -4.8, Q);
  m.put('run28_money', 10.6, -2.5, 0);
  m.put('run28_money', 11.9, -2.5, 0);
  m.against('cash', 'n', 9.6, 'vlt_deposit', { gap: 0.03 });
  m.against('cash', 'e', -6.6, 'vlt_card_catalog', { gap: 0.03 });
  m.put('off_office_chair', 12.8, -4.6, Q);
  m.against('cash', 's', 15, 'run28_sorter', { gap: 0.03, scale: 0.94 });
  k.deco('kz_station_clock', 11.7, 2.75, -8.1, 0);
  m.art('cash', 'e', -3.6, 1.95, 'run28_debtors_live', 2.2, 1.65, {
    frame: 'vlt_dark',
    folder: 'screens',
  });
  m.art('cash', 's', 11.7, 1.9, 'run28_rules', 0.9, 1.2);
  tube(k, m, 'main', 12, -5, 3.58, COLOR.warm, 13, 8);
  lit(m, 'main', 14.6, 1.9, -3.6, COLOR.amber, 7, 5);
  k.deco('blk_papers', 13.4, 0.012, -6.4, 0.6);
  k.deco('blk_wastebasket', 12.9, 0, -6.2, 0);
}

/* ───────────── górny pokład ───────────── */

function upper(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  // Galeria: stoliki gapiów i portret karpia-właściciela.
  at('dc_cocktail_table', 6.9, -3);
  at('dc_bar_stool', 6.4, -2.2);
  at('dc_cocktail_table', 2.6, 6.5);
  at('dc_bar_stool', 3.5, 6.2);
  at('res_ficus_planter', 7.35, 6.85);
  at('res_ficus_planter', -7.35, 6.85);
  at('dc_velvet_rope', -7.3, 0.9, 0);
  at('res_ottoman', -7.3, -3.25, 0);
  at('dc_flight_case', 6.8, -7.6, 0);
  at('tv_spotlight', -6.4, -7.4, 0.9);
  at('tv_spotlight', 5.9, -6, -0.9);
  m.sign(
    'gallery',
    'w',
    2.5,
    3.2,
    'dc_sign_vip',
    1.5,
    0.75,
    COLOR.violet,
    0.05,
  );
  m.sign('gallery', 'w', -5, 3.2, 'dc_sign_staff', 1.4, 0.7, COLOR.amber, 0.05);
  m.art('gallery', 's', -4.6, 1.9, 'run28_deed', 0.9, 1.2);
  for (const [x, z] of [
    [-6.6, -1],
    [6.6, 0.4],
    [0, 6],
  ]) {
    k.deco('dc_vip_lamp', x, 7.58, z, 0);
    lit(m, 'up', x, 2.7, z, x > 3 ? COLOR.violet : WARM, 8, 7.5);
  }
  // Salon sumów: stoły karciane dla dłużników o najdłuższej wędce.
  cardTable(k, m, -18, 1.6, 0, UP);
  cardTable(k, m, -12.4, 2.4, Q, UP);
  for (const [x, z, yaw] of [
    [-18.8, 0.2, 0],
    [-17.2, 3.1, PI],
    [-19.9, 1.8, Q],
    [-11, 1.6, -Q],
    [-13.8, 3.2, Q],
    [-12.6, 4.5, PI],
  ])
    at('res_bar_stool', x, z, yaw);
  dealer(k, -12.4, 0.62, 0, UP);
  at('dc_sofa_u', -18.4, 6.1, PI);
  k.deco('dc_champagne', -12, UP + 0.775, 1.6, 0.3);
  m.against('vip', 'n', -16.6, 'dc_back_bar', { gap: 0.13 });
  m.against('vip', 's', -13.4, 'res_foyer_console');
  at('res_ficus_planter', -9, 6.6);
  at('run28_chip_tower', -21, 6.6, 1.1);
  m.against('vip', 'n', -20.2, 'dc_aquarium', { gap: 0.13 });
  m.art('vip', 's', -10.9, 1.95, 'run28_show', 0.9, 1.2);
  pendant(k, m, 'up', -18, 1.6, 3.58, COLOR.amber, 13, 7.5);
  pendant(k, m, 'up', -12.4, 2.4, 3.58, WARM, 12, 7.5);
  lit(m, 'up', -16.6, 2.3, -0.4, COLOR.violet, 8, 6);
  m.npc('luxResident', -20.8, 4, Q, 'cowering', UP);
  // Gabinet: karp w akwarium jest właścicielem statku na papierze.
  at('res_colonel_desk', -17, -5.2, -Q);
  at('off_office_chair', -18.4, -5.2, Q);
  m.against('office', 'n', -13.4, 'run28_tank', { gap: 0.1 });
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_carp',
    scale: 0.19,
    position: vec(-13.4, UP + 0.93, -7.75),
    yaw: Q,
    axis: 'y',
    periodS: 7,
    swingRad: 0.35,
  });
  m.art('office', 'n', -16.6, 1.95, 'run28_deed', 1.05, 1.4);
  m.against('office', 'n', -19.2, 'res_bookshelf_wall');
  m.against('office', 'w', -7, 'res_trophy_case_tall');
  m.against('office', 's', -16.6, 'res_wine_rack_wall');
  m.against('office', 's', -20.2, 'res_foyer_console');
  at('res_holo_globe_stand', -10.2, -7.4);
  at('res_lounge_armchair', -14, -4.6, -Q);
  at('run28_money', -13.4, -2.4);
  m.print('run24_rug', -15.4, UP + 0.012, -5.2, 4.8, 3.2, 0, {
    surface: 'floor',
  });
  pendant(k, m, 'up', -15.4, -5, 3.58, WARM, 13, 8.5);
  lit(m, 'up', -13.4, 1.9, -6.9, COLOR.blue, 10, 6);
  // Mostek: koło sterowe, telegraf, ekrany „dom widzi”.
  at('run28_helm', 13.6, 1.6, Q);
  m.against('bridge', 'w', -1.6, 'res_cctv_monitor_wall', {
    gap: 0.02,
    y: 0.4,
  });
  at('res_security_console', 9.9, -1.6, Q);
  at('off_office_chair', 11.3, -1.6, -Q);
  m.against('bridge', 'n', 10.6, 'kz_radio_rack', { gap: 0.03 });
  m.against('bridge', 's', 13.4, 'kz_drafting_table', { gap: 0.03 });
  m.against('bridge', 's', 9.8, 'run10_wall_lockers', { gap: 0.02 });
  at('mall_bench', 15.2, -3.4, -Q);
  at('trm_crate_secure', 14.6, -8, 0);
  k.deco('run28_lifebuoy', 8.2, UP + 1.7, 5.4, Q);
  m.art('bridge', 'n', 13.6, 1.85, 'run28_rules', 0.85, 1.13);
  at('run28_river_table', 11.6, 4.1, Q);
  at('blk_uniform_stand', 15.4, 6.6, -2.4);
  k.deco('kz_station_clock', 12.2, UP + 2.6, 7.1, PI);
  for (const x of [10, 14]) k.deco('kz_pipe_run', x, UP + 2.92, -0.4, Q);
  tube(k, m, 'up', 12, -4.4, 3.58, COLOR.warm, 9, 8);
  lit(m, 'up', 8.9, 1.7, -1.6, COLOR.green, 8, 5);
  tube(k, m, 'up', 12, 3.6, 3.58, COLOR.warm, 11, 8.5);
}

/* ───────────── pod pokładem ───────────── */

function lower(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, LOW);
  // Siłownia: maszyna, dwa kotły, koło zamachowe.
  at('run28_engine', -16.4, -2, 0);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_flywheel',
    position: vec(-18.6, LOW + 1.35, -2),
    axis: 'x',
    yaw: Q,
    periodS: 5,
  });
  // Rdzeń hybrydowy w środku maszyny: uzwojenie wiruje wokół kolumny plazmy.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run28_core_ring',
    position: vec(-16.38, LOW + 1.36, -2),
    axis: 'y',
    periodS: 3.2,
  });
  for (const x of [-19.9, -16.6]) {
    at('run28_boiler', x, 5.1, PI);
    lit(m, 'low', x, 1, 2.5, COLOR.amber, 11, 6, {
      flicker: { pattern: 'buzz', strength: 0.35 },
    });
  }
  m.against('engine', 's', -11.6, 'kz_pipe_manifold', {
    gap: 0.03,
    scale: 0.86,
  });
  m.against('engine', 'w', -6, 'kz_tool_wall', { gap: 0.03 });
  m.against('engine', 'n', -17.9, 'kz_parts_shelf', { gap: 0.03 });
  at('kz_generator', -8.2, 0.4, Q);
  at('kz_tool_cart', -12.2, -4.6, 0.5);
  at('kz_barrels', -7.2, 6.6, 0);
  at('kz_barrels', -13.6, 6.7, 1.4);
  at('trm_crate_secure', -11.2, 2.8, 0.2);
  for (const x of [-20, -15, -10])
    k.deco('met_pipe_run_ceiling', x, LOW + 2.52, 2.2, 0);
  k.deco('kz_cable_tray', -12, LOW + 2.38, -5, 0);
  tube(k, m, 'low', -11.4, -4.2, 3.18, COLOR.warm, 10, 8);
  tube(k, m, 'low', -11, 4.4, 3.18, COLOR.warm, 9, 7.5, Q);
  m.against('engine', 'e', -1.6, 'kz_switchgear', { gap: 0.03 });
  m.against('engine', 'w', 2.2, 'run10_wall_pipes', { gap: 0.02 });
  m.against('engine', 'n', -20.7, 'kz_breaker', { gap: 0.03 });
  m.art('engine', 'e', 6, 1.7, 'run28_rules', 0.8, 1.07);
  tube(k, m, 'low', -18, -5.4, 3.18, COLOR.warm, 9, 7, 0, {
    flicker: { pattern: 'fail', strength: 0.4 },
  });
  for (const z of [-3, -0.6]) k.deco('run28_porthole', -21.83, LOW + 2.1, z, Q);
  k.fx('steam', -16.6, LOW + 2.7, 3.2, 0.8);
  k.fx('drip', -9, LOW + 3, -2, 0.4);
  // Ładownia: wycofane automaty, towar i skrzynie z żetonami.
  for (const [mo, x, z, yaw] of [
    ['run28_slot_a', -5.3, -1.4, Q],
    ['run28_slot_c', -5.3, -0.4, Q],
    ['run28_slot_b', -4.7, 0.7, 1.9],
  ])
    at(mo, x, z, yaw);
  m.against('hold', 'n', -1, 'res_wine_barrel_rack', { gap: 0.03 });
  m.against('hold', 's', -1.6, 'kz_parts_shelf', { gap: 0.03 });
  at('trm_agv_loaded', 0.4, -1.6, 0.1);
  at('city_crates', 1.8, 0.6, 0);
  at('trm_crate_long', -1.4, 2, Q);
  at('bw_targ_crate_stack', 3, 6.6, 0);
  at('run28_chip_tower', -1.2, -4.6, 0.5);
  at('kz_barrels', -5, 6.8, 0.3);
  at('run28_crate', -3.4, -6.9, 0.2);
  tube(k, m, 'low', -1, -3.6, 3.18, COLOR.warm, 10, 8);
  tube(k, m, 'low', -1, 4.2, 3.18, COLOR.warm, 9, 8);
  m.against('hold', 'n', 1.9, 'res_wine_barrel_rack', { gap: 0.03 });
  m.against('hold', 'e', -0.9, 'run10_wall_pallets', { gap: 0.02 });
  at('bw_stn_suitcase_pile', 2.9, 4.95, 1.9);
  for (const z of [-3, 3]) k.deco('kz_pipe_run', -1, LOW + 2.52, z, 0);
  for (const x of [-3.6, 1.6]) k.deco('run28_porthole', x, LOW + 2.1, 7.32, PI);
  // Skarbiec.
  for (const x of [6, 9, 12])
    m.against('vault', 'n', x, 'vlt_deposit', { gap: 0.03 });
  for (const x of [6.2, 9.4])
    m.against('vault', 's', x, 'vlt_deposit', { gap: 0.03 });
  at('run28_money', 7, -5.2, 0);
  // Wózek jeździ z żetonami sam; tablica wie, ile ich brakuje.
  at('trm_agv', 8.6, -5.2, 0);
  k.deco('run28_money', 8.6, LOW + 0.46, -5.2, 0);
  k.solid(R(8, 9.2, -5.65, -4.75), LOW, LOW + 1.15, 'metal', hidden);
  m.art('vault', 'w', -6.6, 1.95, 'screen_run28_sorter', 1.5, 0.96, {
    frame: 'vlt_dark',
    folder: 'screens',
  });
  at('run28_money', 11.4, -4.2, Q);
  at('vlt_card_catalog', 11.2, -6.2, 0);
  for (const x of [5.4, 10.2])
    box(k, x, LOW + 3.12, -5, 0.1, 0.06, 5.6, 'neon_amber', {
      ceiling: true,
      walkable: false,
    });
  lit(m, 'low', 6.4, 2.6, -5, COLOR.amber, 13, 7.5);
  lit(m, 'low', 11, 2.6, -5, WARM, 11, 7);
  // Kubryk załogi.
  for (const x of [5, 6.3]) at('brk_bunk', x, 0.2, 0);
  m.against('crew', 'n', 9.6, 'brk_lockers', { gap: 0.03 });
  m.against('crew', 'n', 11.2, 'brk_lockers', { gap: 0.03 });
  at('kz_billiard', 11.4, 2.2, 0);
  // Krupier po zmianie: przegrywa w bilard z resztą załogi.
  dealer(k, 13.25, 1.95, -Q, LOW);
  at('kz_crate_seat', 9, 3.6);
  at('kz_crate_seat', 13.8, 3.7);
  m.against('crew', 'e', 2, 'kz_kitchenette', { gap: 0.03 });
  at('kz_hammock', 6.2, 6.6, 0);
  k.deco('blk_laundry', 7.4, LOW, 1.8, 0.4);
  m.art('crew', 'w', 0.6, 1.8, 'run28_show', 0.8, 1.07);
  tube(k, m, 'low', 11.4, 2.2, 3.18, COLOR.warm, 11, 8);
  tube(k, m, 'low', 6, 3.6, 3.18, COLOR.warm, 8, 7);
  m.hang('crew', 'e', 0, 1.25, 'dc_mirror_row', { gap: 0.03 });
  at('mall_clothes_rack_amber', 15.1, 4.4, Q);
  m.art('crew', 'n', 7.9, 1.8, 'run28_rules', 0.8, 1.07);
  k.deco('kz_boots', 7.5, LOW, 0.6, 0.5);
  k.deco('blk_radio', 9, LOW + 0.5, 3.6, 0.4);
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        // Bom ładunkowy na dziobie trzyma skrzynię żetonów; dźwignia przy masztowej wciągarce.
        id: 'chip-crate',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(16.24, 1.35, -1.6),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(27, 6.4, -5.2),
            to: vec(27, 0.83, -5.2),
            size: vec(1.92, 1.66, 1.66),
            model: 'run28_crate',
            ropeTopY: 8.5,
            shockM: 3.2,
          },
        ],
      },
      {
        // Zawór bezpieczeństwa: kotły wydmuchują parę na środek siłowni.
        id: 'boiler-vent',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 14,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(-6.18, LOW + 1.3, 1.6),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-15.4, LOW + 1.2, 1.4),
            size: vec(9, 2.4, 2.6),
            durationS: 5,
          },
        ],
      },
      {
        // Skrytka skarbca: krata odsłania napiwek zostawiony dla karpia.
        id: 'carp-tip',
        prompt: 'vaultGrille',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(13.6, LOW + 1.35, -1.68),
            yaw: PI,
          },
        ],
        effects: [
          {
            kind: 'mover',
            from: vec(13.98, LOW + 1.25, -7),
            to: vec(13.98, LOW + 1.25, -4.4),
            size: vec(0.16, 2.5, 2.6),
            material: 'vlt_steel_vault',
            moveS: 1.4,
          },
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'carpTip' },
        ],
      },
    ],
  });
  // Wnęka skrytki: ścianka z przerwą, którą zasłania krata.
  k.solid(R(14.1, 15.85, -5.7, -5.5), LOW, LOW + 3.2, 'vlt_steel_vault', still);
  k.deco('run28_money', 15.1, LOW, -7.4, 0);
  k.solid(R(14.5, 15.7, -7.9, -6.9), LOW, LOW + 0.72, 'metal', hidden);
}
