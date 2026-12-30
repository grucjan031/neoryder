// „Para” (run30): łaźnia miejska z 1911 roku. Obowiązuje w niej rozejm wszystkich gangów, bo „w wodzie wszyscy
// jesteśmy goli”. Basen z żurawiami pod sklepieniem dzieli dom na zimne skrzydło (zachód) i gorące (wschód);
// pod basenem kotłownia i pralnia, na górze galeria, herbaciarnia i zaśnieżone dachy z balią.
// X na wschód, Z na południe.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, box, hidden, placeKit, still } from './_placeKit.mjs';

export const START_X = 6,
  EXIT_X = -13;
const UP = 4,
  LOW = -4.4,
  TOP = 8,
  POOL_Y = -1,
  WATER_Y = -0.6,
  SKY = 30,
  WALL_LOW = 3.4;
const TILE = 'run30_tile',
  WARMT = 'run30_tile_warm',
  MOSAIC = 'run30_mosaic',
  POOL = 'run30_pool',
  VAULT = 'run30_vault',
  COPPER = 'run30_copper',
  CREAM = 'run30_cream',
  GOLD = 'run28_gold',
  WALNUT = 'res_dark_walnut',
  PLANK = 'run6_plank',
  PARQUET = 'run24_parquet',
  NERO = 'res_nero_marble',
  SNOW = 'snow_asphalt';
const WARM = '#ffd9a0',
  COOL = '#cfe0ff';

export const ROOMS = {
  hall: {
    r: [-11, 11, -10.5, 10.5],
    y: 0,
    h: 3.6,
    floor: MOSAIC,
    wall: CREAM,
    name: 'Basen z żurawiami',
  },
  lobby: {
    r: [-7, 7, 10.5, 18],
    y: 0,
    h: 3.6,
    floor: 'met_checker_floor',
    ceil: VAULT,
    wall: CREAM,
    name: 'Westybul',
  },
  changing: {
    r: [-21, -7, 10.5, 18],
    y: 0,
    h: 3.6,
    floor: 'met_hex_floor',
    ceil: VAULT,
    wall: CREAM,
    name: 'Szatnia',
  },
  barber: {
    r: [7, 21, 10.5, 18],
    y: 0,
    h: 3.6,
    floor: 'met_checker_floor',
    ceil: 'run24_ceiling',
    wall: CREAM,
    name: 'Golibroda',
  },
  cold: {
    r: [-21, -11, -2, 10.5],
    y: 0,
    h: 3.6,
    floor: 'run9_tile_blue',
    ceil: VAULT,
    wall: CREAM,
    name: 'Zimna sala',
  },
  showers: {
    r: [-21, -11, -10.5, -2],
    y: 0,
    h: 3.6,
    floor: 'run9_tile_blue',
    ceil: VAULT,
    wall: CREAM,
    name: 'Natryski',
  },
  hot: {
    r: [11, 21, -2, 10.5],
    y: 0,
    h: 3.6,
    floor: WARMT,
    ceil: VAULT,
    wall: CREAM,
    name: 'Łaźnia parowa',
  },
  sauna: {
    r: [11, 21, -10.5, -2],
    y: 0,
    h: 3.6,
    floor: PLANK,
    ceil: PLANK,
    wall: CREAM,
    name: 'Sauny',
  },
  gallery: {
    r: [-11, 11, -10.5, 10.5],
    y: UP,
    h: 3.6,
    wall: CREAM,
    name: 'Galeria',
  },
  tea: {
    r: [-7, 7, 10.5, 18],
    y: UP,
    h: 3.6,
    floor: PARQUET,
    ceil: 'run24_ceiling',
    wall: CREAM,
    name: 'Herbaciarnia',
  },
  massage: {
    r: [-21, -11, -2, 10.5],
    y: UP,
    h: 3.6,
    floor: PLANK,
    ceil: VAULT,
    wall: CREAM,
    name: 'Sala masażu',
  },
  office: {
    r: [-21, -11, -10.5, -2],
    y: UP,
    h: 3.6,
    floor: PARQUET,
    ceil: 'run24_ceiling',
    wall: CREAM,
    name: 'Gabinet właścicielki',
  },
  laundry: {
    r: [-21, -6, -10.5, 6],
    y: LOW,
    h: 3.6,
    floor: 'brk_tile',
    ceil: 'run8_concrete',
    wall: 'met_wall_tile_cream',
    name: 'Pralnia',
  },
  under: {
    r: [-6, 6, -6, 6],
    y: LOW,
    h: 2.9,
    floor: 'concrete',
    wall: 'run23_brick',
    name: 'Podbasenie',
  },
  boiler: {
    r: [6, 21, -10.5, 6],
    y: LOW,
    h: 4,
    floor: 'blm_floor_plate',
    ceil: 'run8_concrete',
    wall: 'run23_brick',
    name: 'Kotłownia',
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
  O('x', 18, 0, 2.6, 0, { h: 2.8 }),
  O('x', 10.5, 0, 3),
  O('z', -7, 14.5, 1.6),
  O('z', 7, 14.5, 1.6),
  O('x', 10.5, -16.5, 1.6),
  O('x', 10.5, 16.5, 1.6),
  O('z', -11, 4.5, 2.4),
  O('z', 11, 4.5, 2.4),
  O('z', -11, -5.5, 1.6),
  O('z', 11, -5.5, 1.6),
  O('x', -2, -14.5, 2),
  O('x', -2, 13, 1.6),
  O('x', -10.5, 0, 2.4),
  O('z', -21, 16.5, 1.4),
  O('z', -21, -6.5, 1.4),
  O('z', 21, 8.5, 1.4),
  // Kabina sauny.
  O('z', 14.6, -4.5, 1.4, 0, { h: 2.3 }),
  O('x', -6.9, 19.5, 1.4, 0, { h: 2.3 }),
  // Piętro.
  O('x', 10.5, 0, 2.4, UP),
  O('z', -11, 4.5, 1.6, UP),
  O('z', -11, -5.5, 1.4, UP),
  O('x', -2, -14.5, 1.4, UP),
  O('z', 11, 4.5, 2, UP),
  O('z', 11, -5.5, 1.6, UP),
  O('z', -7, 14.5, 1.4, UP),
  O('z', 7, 14.5, 1.4, UP),
  O('x', 10.5, -16.5, 1.4, UP),
  O('x', 18, 0, 7.6, UP, { sill: 0.9, h: 2.9, glass: true }),
  O('z', -21, 3, 5, UP, { sill: 0.9, h: 2.9, glass: true }),
  O('z', -21, -6, 4, UP, { sill: 0.9, h: 2.9, glass: true }),
  // Dół.
  O('z', -6, 0.5, 2.4, LOW, { h: 2.4 }),
  O('z', -6, -4.5, 1.4, LOW, { h: 2.4 }),
  O('z', 6, 0.5, 2.4, LOW, { h: 2.4 }),
  O('z', 6, -4.5, 1.4, LOW, { h: 2.4 }),
];
const LO = [LOW, -0.4],
  MID = [0, 3.98],
  HI = [UP, TOP];
const WALLS = [
  ['x', 18, -21, 21, ...MID],
  ['x', 10.5, -21, 21, ...MID],
  ['x', -10.5, -21, 21, ...MID],
  ['z', -21, -10.35, 17.85, ...MID],
  ['z', 21, -10.35, 17.85, ...MID],
  ['z', -11, -10.35, 10.35, ...MID],
  ['z', 11, -10.35, 10.35, ...MID],
  ['z', -7, 10.65, 17.85, ...MID],
  ['z', 7, 10.65, 17.85, ...MID],
  ['x', -2, -20.85, -11.15, ...MID],
  ['x', -2, 11.15, 20.85, ...MID],
  ['z', 14.6, -6.9, -2.15, 0, 3.58, PLANK],
  ['x', -6.9, 14.45, 20.85, 0, 3.58, PLANK],
  ['x', 10.5, -21, 11.15, ...HI],
  ['x', -10.5, -21, 11.15, ...HI],
  ['z', -21, -10.35, 10.35, ...HI],
  ['z', -11, -10.35, 10.35, ...HI],
  ['z', 11, -10.35, 10.35, ...HI],
  ['x', 18, -7.15, 7.15, ...HI],
  ['z', -7, 10.65, 17.85, ...HI],
  ['z', 7, 10.65, 17.85, ...HI],
  ['x', -2, -20.85, -11.15, ...HI],
  ['x', -10.5, -21, -5.85, ...LO],
  ['x', -10.5, 5.85, 21, ...LO],
  ['x', 6, -21, -5.85, ...LO],
  ['x', 6, 5.85, 21, ...LO],
  ['x', 6, -5.85, 5.85, LOW, -1.47],
  ['x', -6, -5.85, 5.85, LOW, -1.47],
  ['z', -21, -10.35, 5.85, ...LO],
  ['z', 21, -10.35, 5.85, ...LO],
  ['z', -6, -10.35, 5.85, ...LO],
  ['z', 6, -10.35, 5.85, ...LO],
];
const HOLE_W = R(-19.4, -12.4, -10.33, -8.45),
  HOLE_E = R(12.4, 19.4, -10.33, -8.45);
const BASIN = { x: 5, z: 6.5, rim: 0.5 };

export function build(k) {
  const m = placeKit(k, {
    rooms: ROOMS,
    openings: OPENINGS,
    walls: WALLS,
    core: CREAM,
    frame: WALNUT,
    inlay: GOLD,
    backing: true,
    dado: (id) => ({
      low: ['lobby', 'barber', 'hot', 'sauna', 'tea'].includes(id)
        ? WARMT
        : TILE,
      band: MOSAIC,
    }),
  });
  shell(k, m);
  hall(k, m);
  lobby(k, m);
  changing(k, m);
  barber(k, m);
  cold(k, m);
  showers(k, m);
  hot(k, m);
  sauna(k, m);
  gallery(k, m);
  tea(k, m);
  massage(k, m);
  office(k, m);
  roofs(k, m);
  laundry(k, m);
  under(k, m);
  boiler(k, m);
  street(k, m);
  yard(k, m);
  alleys(k, m);
  mechanisms(k);
  return m;
}

/* ───────────── światła według pokoju ───────────── */

const BAND = { [LOW]: [-6, -0.6], 0: [-1.6, 3.9], [UP]: [3.4, 14] };
/** Lampa pokoju `id`: widzi ją gracz w tym pokoju i kilka metrów za przejściem. */
function lit(k, id, x, y, z, color, power, range, opts = {}) {
  const { r, y: base } = ROOMS[id];
  const [x0, x1, z0, z1] = r,
    [y0, y1] = BAND[base];
  k.light(x, base + y, z, color, power, range, {
    floorY: base,
    visibleFrom: {
      x0: x0 - 3.5,
      x1: x1 + 3.5,
      z0: z0 - 3.5,
      z1: z1 + 3.5,
      y0,
      y1,
    },
    ...opts,
  });
}
const OUT = {
  street: { x0: -26, x1: 26, z0: 17, z1: 28, y0: -1, y1: 9 },
  yard: { x0: -26, x1: 26, z0: -22, z1: -9, y0: -1, y1: 9 },
  west: { x0: -26, x1: -20, z0: -22, z1: 24, y0: -1, y1: 5 },
  east: { x0: 20, x1: 26, z0: -22, z1: 24, y0: -1, y1: 9 },
  roofE: { x0: 6.5, x1: 26, z0: -11, z1: 19, y0: 3, y1: 14 },
  roofW: { x0: -22, x1: -6.5, z0: 7, z1: 19, y0: 3, y1: 14 },
};
const out = (k, zone, x, y, z, color, power, range, floorY = 0, opts = {}) =>
  k.light(x, y, z, color, power, range, {
    floorY,
    visibleFrom: OUT[zone],
    ...opts,
  });
function pendant(k, id, x, z, color = WARM, power = 15, range = 9, opts) {
  const { y, h } = ROOMS[id];
  k.deco('run30_pendant', x, y + h - 0.02, z, 0);
  lit(k, id, x, h - 0.9, z, color, power, range, opts);
}
function tube(k, id, x, z, color, power, range, yaw = 0, opts) {
  const { y, h } = ROOMS[id];
  k.deco('brk_tube', x, y + h - 0.02, z, yaw);
  lit(k, id, x, h - 0.9, z, color, power, range, opts);
}
/** Skrzynia z glazury ze złotą opaską i zielenią: osłona do pasa. */
function planter(k, x, z, w, d, y = 0, low = TILE, plants = true) {
  box(k, x, y + 0.42, z, w, 0.84, d, low, still);
  box(k, x, y + 0.06, z, w + 0.06, 0.12, d + 0.06, NERO, still);
  box(k, x, y + 0.88, z, w + 0.1, 0.08, d + 0.1, CREAM, still);
  box(k, x, y + 0.7, z, w + 0.03, 0.06, d + 0.03, GOLD, still);
  if (!plants) return;
  // Hydroponika pod lampami wzrostowymi: moduł 1,2 m skalowany do długości donicy.
  const long = Math.max(w, d),
    n = Math.max(1, Math.floor(long / 1.25)),
    size = Math.min(1.25, long / n / 1.3);
  for (let i = 0; i < n; i++) {
    const u = -long / 2 + (long * (i + 0.5)) / n;
    k.deco(
      'run30_hydro',
      x + (w >= d ? u : 0),
      y + 0.92,
      z + (w >= d ? 0 : u),
      w >= d ? 0 : Q,
      size,
    );
  }
}

/* ───────────── bryła ───────────── */

function shell(k, m) {
  const rim = R(
    -BASIN.x - BASIN.rim,
    BASIN.x + BASIN.rim,
    -BASIN.z - BASIN.rim,
    BASIN.z + BASIN.rim,
  );
  m.slabs({
    holes: {
      hall: [rim],
      showers: [HOLE_W],
      sauna: [HOLE_E],
      'laundry^': [HOLE_W],
      'boiler^': [HOLE_E],
    },
  });
  m.walls();
  // Niecka basenu: kremowy brzeg, mozaikowe ściany, stopnie od północy i południa.
  const { x, z, rim: w } = BASIN;
  for (const r of [
    R(-x - w, x + w, z, z + w),
    R(-x - w, x + w, -z - w, -z),
    R(-x - w, -x, -z, z),
    R(x, x + w, -z, z),
  ])
    k.solid(r, POOL_Y - 0.45, 0, CREAM, { walkable: true });
  k.solid(R(-x, x, -z, z), POOL_Y - 0.45, POOL_Y, POOL, { walkable: true });
  for (const s of [-1, 1]) {
    box(k, s * (x - 0.01), -0.62, 0, 0.02, 0.76, 2 * z, POOL, still);
    box(
      k,
      s * (x - 0.03),
      -0.2,
      0,
      0.06,
      0.06,
      2 * z - 2.1,
      'neon_blue',
      still,
    );
    for (const [i, top] of [-0.33, -0.67].entries()) {
      const depth = 0.5,
        c = s * (z - depth * (i + 0.5));
      box(
        k,
        0,
        (top + POOL_Y) / 2,
        c,
        2 * x - 0.05,
        top - POOL_Y,
        depth,
        POOL,
        {
          walkable: true,
        },
      );
      box(
        k,
        0,
        top - 0.025,
        s * (z - depth * (i + 1) - 0.004),
        2 * x - 0.1,
        0.05,
        0.02,
        'neon_blue',
        { walkable: true },
      );
    }
  }
  // Świetlna krawędź niecki: listwa wpuszczona w kremowy brzeg między mosiężnymi szynami.
  for (const s of [-1, 1])
    for (const [w0, h0, m0] of [
      [0.15, 0.008, GOLD],
      [0.07, 0.014, 'neon_blue'],
    ]) {
      const at = 0.17;
      box(k, s * (x + at), h0 / 2, 0, w0, h0, 2 * (z + at) + w0, m0, {
        walkable: true,
      });
      box(k, 0, h0 / 2, s * (z + at), 2 * (x + at) - w0, h0, w0, m0, {
        walkable: true,
      });
    }
  k.setPieces.push({
    kind: 'waterSurface',
    position: vec(0, WATER_Y, 0),
    size: { x: 2 * x - 0.05, z: 2 * (z - 0.5) },
    drips: [vec(1.4, 0, 1.2), vec(-1.3, 0, 1.4), vec(0.4, 0, -1.9)],
    reflectBox: { min: vec(-11, -1, -10.5), max: vec(11, 10.8, 10.5) },
    tint: '#2f5fd0',
  });
  // Galeria: podkowa domknięta z czterech stron, czoło z mozaiki.
  for (const [x0, x1, z0, z1] of [
    [-11, -8.2, -10.5, 10.5],
    [8.2, 11, -10.5, 10.5],
    [-8.2, 8.2, 7.7, 10.5],
    [-8.2, 8.2, -10.5, -7.7],
  ]) {
    k.solid(R(x0, x1, z0, z1), UP - 0.38, UP, PARQUET, { walkable: true });
    m.ceiling([x0, x1, z0, z1], 3.58, VAULT);
  }
  for (const s of [-1, 1]) {
    box(k, s * 8.17, UP - 0.2, 0, 0.06, 0.42, 15.4, MOSAIC, still);
    box(k, -s, UP - 0.2, s * 7.67, 14.4, 0.42, 0.06, MOSAIC, still);
    box(k, s * 8.15, UP - 0.44, 0, 0.12, 0.07, 15.3, GOLD, still);
    box(k, -s, UP - 0.44, s * 7.65, 14.3, 0.07, 0.12, GOLD, still);
  }
  // Sklepienie i dachy niższych brył.
  k.deco('run30_dome', 0, 7.6, 0, 0, 0.999);
  for (const r of [
    R(-21.15, -11.15, -10.65, 10.65),
    R(-7.15, 7.15, 10.65, 18.15),
  ])
    k.solid(r, TOP - 0.36, TOP, CREAM, { ceiling: true, walkable: false });
  for (const [x0, x1, z0, z1] of [
    [-21.35, -20.95, -10.85, 10.85],
    [-21, -11, 10.45, 10.85],
    [-21, -11, -10.85, -10.45],
    [-7.35, -6.95, 10.7, 18.35],
    [6.95, 7.35, 10.7, 18.35],
    [-7, 7, 17.95, 18.35],
  ])
    k.solid(R(x0, x1, z0, z1), TOP, TOP + 0.3, 'nat_snow', still);
  // Lica wnętrz: zimne po zachodniej stronie, ciepłe po wschodniej.
  const coldW = [
      'run30_wall_cold',
      'run30_wall_cold_arch',
      'run30_wall_cold_lamp',
    ],
    warmW = ['run30_wall_warm', 'run30_wall_warm_arch', 'run30_wall_warm_lamp'];
  m.clad('hall', ['run30_wall_cold_arch', 'run30_wall_cold_lamp']);
  m.clad('gallery', ['run30_wall_cold_lamp', 'run30_wall_cold_arch']);
  m.clad('lobby', ['run30_wall_warm_lamp', 'run30_wall_warm_arch']);
  m.clad('changing', ['run30_wall_cold', 'run30_wall_cold_lamp']);
  m.clad('barber', ['run30_wall_warm', 'run30_wall_warm_lamp']);
  m.clad('cold', coldW, { salt: 1 });
  m.clad('showers', ['run30_wall_cold']);
  m.clad('hot', warmW, { salt: 1 });
  m.clad('sauna', ['run30_wall_warm'], { plain: 'es' });
  m.clad('tea', ['run30_wall_warm_arch', 'run30_wall_warm_lamp']);
  m.clad('massage', ['run30_wall_cold_arch', 'run30_wall_cold_lamp']);
  m.clad('office', ['run30_wall_cold', 'run30_wall_cold_lamp']);
  for (const id of ['laundry', 'under', 'boiler']) {
    m.clad(id);
    trim(k, id, id === 'laundry' ? TILE : COPPER);
  }
  for (const o of OPENINGS.filter((q) => q.glass)) glaze(k, o);
  // Elewacje.
  const face = ['run30_ext_window', 'run30_ext_panel'];
  m.outer('x', 18, -21, 21, -0.02, 4, face, 1);
  m.outer('x', -10.5, -21, 21, -0.02, 4, face, -1, { salt: 1 });
  m.outer('z', -21, -10.35, 17.85, -0.02, 4, face, -1);
  m.outer('z', 21, -10.35, 17.85, -0.02, 4, face, 1);
  m.outer('x', 18, -7, 7, UP, 4, ['run30_ext_panel'], 1);
  m.outer('z', -7, 10.65, 17.85, UP, 4, face, -1);
  m.outer('z', 7, 10.65, 17.85, UP, 4, face, 1);
  // Na odcinku za drzwiami mieści się węższy moduł.
  for (const s of [-1, 1])
    k.deco('run30_ext_panel', s * 7.24, UP, 16.6, s * Q, 0.83);
  m.outer('x', 10.5, -21, -7.15, UP, 4, face, 1);
  m.outer('x', 10.5, 7.15, 11, UP, 4, face, 1);
  m.outer('x', -10.5, -21, 11, UP, 4, face, -1);
  m.outer('z', -21, -10.35, 10.35, UP, 4, face, -1);
  m.outer('z', 11, -10.35, 10.35, UP, 4, face, 1);
  for (const x0 of [-21.15, 21.15])
    for (const z0 of [-10.65, 18.15])
      box(k, x0, 2, z0, 0.36, 4, 0.36, CREAM, still);
  for (const x0 of [-7.15, 7.15])
    box(k, x0, 6, 18.15, 0.36, 4, 0.36, CREAM, still);
  k.rainShelters.push(
    { position: vec(0, 5.8, 0), size: vec(22.3, 12, 21.3) },
    { position: vec(-16, 3.9, 0), size: vec(10.3, 8.4, 21.3) },
    { position: vec(0, 3.9, 14.3), size: vec(14.3, 8.4, 7.6) },
    { position: vec(-14, 1.9, 14.3), size: vec(14.3, 3.8, 7.6) },
    { position: vec(14, 1.9, 14.3), size: vec(14.3, 3.8, 7.6) },
    { position: vec(16, 1.9, 0), size: vec(10.3, 3.8, 21.3) },
    { position: vec(0, -2.5, -2.3), size: vec(42.3, 4, 16.8) },
  );
}

function glaze(k, o) {
  const lo = o.y + o.sill,
    hi = o.y + o.h,
    w = o.w;
  const g = (c, y, len, h, d, mat) =>
    o.axis === 'x'
      ? box(k, c, y, o.at, len, h, d, mat, still)
      : box(k, o.at, y, c, d, h, len, mat, still);
  g(o.c, (lo + hi) / 2, w - 0.04, hi - lo, 0.05, 'glass_clear');
  const bays = Math.round(w / 1.33);
  for (let i = 1; i < bays; i++)
    g(o.c - w / 2 + (w * i) / bays, (lo + hi) / 2, 0.07, hi - lo, 0.14, GOLD);
  g(o.c, lo + (hi - lo) * 0.72, w - 0.07, 0.05, 0.12, GOLD);
}

/** Cokół i pas ochronny w pomieszczeniach bez modułów. */
function trim(k, id, material) {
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
        o.axis === axis && o.at === at && o.y === room.y && o.c > a && o.c < b,
    ).map((o) => [o.c - o.w / 2 - 0.12, o.c + o.w / 2 + 0.12]);
    let from = a + 0.17;
    for (const [u, v] of [...cuts.sort((p, q) => p[0] - q[0]), [b - 0.17, 0]]) {
      if (u - from > 0.1)
        for (const [y, h, d] of [
          [0.12, 0.24, 0.05],
          [1.3, 0.1, 0.04],
        ]) {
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

/* ───────────── parter ───────────── */

function hall(k, m) {
  for (const s of [-1, 1]) {
    const model = s < 0 ? 'run30_column' : 'run30_column_warm';
    for (const z of [-7.55, -s * 4, 0, 7.55]) m.put(model, s * 8.55, z);
    for (const x of [-4.2, 4.2]) m.put(model, x, s * 7.55);
  }
  m.put('run30_fountain', 0, 0, 0, POOL_Y);
  k.fx('steam', 0, 1.2, 0, 0.5);
  for (const [x, z] of [
    [-3.4, 3.6],
    [3.2, -3.4],
  ])
    k.fx('steam', x, WATER_Y, z, 0.7);
  // Dwa biegi na galerię po przekątnej sali.
  const opts = {
    material: MOSAIC,
    side: TILE,
    nose: GOLD,
    base: 0,
    rails: [-1, 1],
    railMaterial: GOLD,
  };
  m.flight(vec(7.2, 0, 0.4), vec(7.2, UP, 7.7), 1.8, opts);
  m.flight(vec(-7.2, 0, -0.4), vec(-7.2, UP, -7.7), 1.8, opts);
  // Prezes Kaczka pływa w koronie; statut go nie obejmuje.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run30_duck',
    position: vec(-3.3, WATER_Y + 0.02, 2.4),
    axis: 'y',
    periodS: 9,
    swingRad: 0.7,
    yaw: 0.5,
  });
  // Robot „Sum” zbiera z wody to, co goście zgubili.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run30_pool_robot',
    position: vec(3.1, WATER_Y + 0.02, 3.3),
    axis: 'y',
    periodS: 13,
    swingRad: 1.1,
    yaw: -0.6,
  });
  // Klucz żurawi origami krąży wokół lewitującego księżyca na wysokości galerii.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run30_moon',
    position: vec(0, 6.5, 0),
    axis: 'y',
    periodS: -24,
    riders: [
      {
        model: 'run30_crane_drone',
        count: 3,
        radiusM: 3.3,
        heightM: -1.3,
        bobM: 0.4,
        bobsPerTurn: 2,
      },
    ],
  });
  k.deco('run30_water_board', 0, 3.57, -7.9, 0);
  for (const [x, z, yaw] of [
    [-5, 3.6, -Q],
    [5, -3.6, Q],
  ])
    k.deco('run30_ladder', x, 0, z, yaw);
  // Osłony na pokładzie basenu.
  planter(k, -6.9, 1.6, 0.8, 2.6);
  planter(k, 6.9, -1.6, 0.8, 2.6);
  planter(k, -6.3, 7.55, 2, 0.7);
  planter(k, 6.3, -7.55, 2, 0.7);
  m.put('run30_bench', -7.6, 5.4, Q);
  m.put('run30_bench', 7.6, -5.2, -Q);
  m.against('hall', 's', 4.4, 'run30_bench');
  m.against('hall', 'n', -4.4, 'run30_bench');
  m.against('hall', 'n', -7.4, 'run30_towels');
  m.against('hall', 's', -8.9, 'run30_towels');
  m.against('hall', 'n', 7.6, 'run30_towels');
  m.put('run30_screen', 4.6, -9.6, -0.2);
  m.put('run30_urn', -10.2, -9.7);
  m.put('run30_urn', 10.2, 9.7);
  m.put('run30_urn', 10.2, -9.7);
  k.deco('run30_pail', -5.9, 0, 6.6, 0.4);
  m.art('hall', 'w', 7.4, 2.05, 'run30_cold', 1.7, 1.7);
  m.art('hall', 'e', 7.4, 2.05, 'run30_hot', 1.7, 1.7);
  m.art('hall', 's', -6, 1.95, 'run30_rules', 0.95, 1.27);
  m.sign(
    'hall',
    'e',
    -5.5,
    3.15,
    'run30_sign_sauna',
    1.5,
    0.75,
    '#ffffff',
    0.05,
  );
  // Żyrandole: jeden da się zrzucić, drugi zostaje.
  k.deco('run30_chandelier', 0, 10.95, 4.4, 0, 1.25);
  const all = { x0: -14, x1: 14, z0: -13, z1: 13, y0: -1.6, y1: 14 };
  for (const z of [-4.4, 4.4])
    k.light(0, 7.9, z, WARM, 74, 17, {
      floorY: 0,
      priority: 6,
      visibleFrom: all,
    });
  for (const [x, z, c, y] of [
    [-3.6, 0, COLOR.blue, 0.4],
    [3.6, 0, COLOR.blue, 0.4],
  ])
    k.light(x, y, z, c, 15, 8, {
      floorY: WATER_Y,
      visibleFrom: all,
      priority: 2,
    });
  k.light(0, 3.2, 3.4, WARM, 20, 8, {
    floorY: WATER_Y,
    visibleFrom: all,
    priority: 3,
  });
  lit(k, 'hall', -9.9, 2.4, 0.9, COOL, 18, 8);
  lit(k, 'hall', 9.9, 2.4, -0.9, COLOR.amber, 20, 8);
  lit(k, 'hall', 0, 2.5, 9.4, WARM, 12, 7);
  lit(k, 'hall', 0, 2.5, -9.4, COLOR.violet, 12, 7);
}

function lobby(k, m) {
  m.put('run30_reception', -4.55, 12.6, 0);
  m.against('lobby', 'n', -4.6, 'run30_keyboard', { y: 1.0, collide: false });
  m.put('off_office_chair', -5.4, 11.55, 0.3);
  // Bramka ze skanerem: kieruje do skrytek każdego, kto wszedł z bronią.
  m.put('run30_turnstile', 0, 12.6, 0);
  m.against('lobby', 's', 4.6, 'run30_bench');
  m.against('lobby', 'n', 4.7, 'run30_towels');
  m.put('run30_urn', 6.2, 11.4);
  m.against('lobby', 's', -4, 'run30_divan');
  planter(k, 3.6, 14.6, 1.9, 0.7, 0, WARMT);
  m.art('lobby', 'n', 2.9, 1.9, 'run30_truce', 1.6, 1.2);
  m.art('lobby', 's', 2.7, 1.95, 'run30_price', 1.0, 1.34);
  m.art('lobby', 'w', 12.1, 1.95, 'run30_rules', 0.95, 1.27);
  m.hang('lobby', 'n', 0, 3.15, 'run30_clock', { gap: 0.16, scale: 0.42 });
  m.sign(
    'lobby',
    'w',
    14.5,
    3.15,
    'run30_sign_szatnia',
    1.4,
    0.7,
    '#ffffff',
    0.05,
  );
  m.print('run24_rug', 0, 0.012, 15.4, 2.4, 3.6, 0, { surface: 'floor' });
  pendant(k, 'lobby', -4, 14.2, WARM, 17, 8.5);
  pendant(k, 'lobby', 3.6, 14.6, COLOR.amber, 16, 8.5);
  lit(k, 'lobby', -4.6, 2.2, 11.4, COLOR.green, 7, 5);
  m.npc('luxResident', -6.1, 11.5, 0.5, 'cowering');
}

function changing(k, m) {
  for (const x of [-18.6, -13.8])
    for (const z of [13.3, 15.5]) {
      const open = x === -13.8 && z === 15.5;
      m.put(open ? 'run30_lockers_open' : 'run30_lockers', x + 0.31, z, Q);
      m.put('run30_lockers', x - 0.31, z, -Q);
    }
  for (const x of [-16.2, -11.6]) m.put('run30_bench', x, 14.4, Q);
  // Lustra nad umywalkami przy wschodniej ścianie.
  m.against('changing', 'n', -9.6, 'run30_vanity');
  m.against('changing', 'n', -11.9, 'run30_vanity');
  k.setPieces.push({
    kind: 'mirror',
    position: vec(-12.4, 1.6, 13.4),
    reflectBox: { min: vec(-20.8, 0, 10.7), max: vec(-7.2, 3.6, 17.8) },
    panes: [-9.6, -11.9].map((x) => ({
      position: vec(x, 1.65, 10.5 + 0.17 + 0.13 + 0.09),
      yaw: 0,
      w: 1.2,
      h: 1.1,
    })),
  });
  m.against('changing', 's', -9.2, 'run30_towels');
  m.against('changing', 's', -16.2, 'run30_bench');
  m.put('run30_cart', -9.2, 12.9, 0.3);
  m.put('run30_urn', -20.2, 11.4);
  m.art('changing', 's', -11.6, 1.9, 'run30_rules', 0.95, 1.27);
  m.art('changing', 'w', 13.4, 1.9, 'run30_cold', 1.4, 1.4);
  k.deco('kz_boots', -16.9, 0, 12.4, 0.5);
  k.deco('blk_laundry', -12.3, 0, 16.2, 0.3);
  tube(k, 'changing', -16.2, 14.4, COOL, 13, 9, Q);
  tube(k, 'changing', -10.6, 14.4, COOL, 14, 8.5, Q);
  lit(k, 'changing', -10.7, 2.3, 11.8, COLOR.warm, 9, 5);
}

function barber(k, m) {
  const seats = [9.4, 12, 18.8];
  for (const x of seats) {
    m.against('barber', 's', x, 'run30_vanity');
    m.put('run30_barber_chair', x, 16.1, 0);
  }
  k.setPieces.push({
    kind: 'mirror',
    position: vec(13, 1.6, 15),
    reflectBox: { min: vec(7.2, 0, 10.7), max: vec(20.8, 3.6, 17.8) },
    panes: seats.map((x) => ({
      position: vec(x, 1.65, 18 - 0.17 - 0.13 - 0.09),
      yaw: PI,
      w: 1.2,
      h: 1.1,
    })),
  });
  for (const [x, z] of [
    [15.4, 17.4],
    [7.75, 16.9],
  ])
    k.setPieces.push({
      kind: 'spinner',
      model: 'run30_barber_pole',
      position: vec(x, 1.5, z),
      axis: 'y',
      periodS: 5,
    });
  for (const [x, z] of [
    [15.4, 17.4],
    [7.75, 16.9],
  ])
    box(k, x, 0.75, z, 0.24, 1.5, 0.24, WALNUT, still);
  // Ramiona golibrody pod sufitem: jedno pracuje, drugie czeka nad fotelem pod ścianą.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run30_barber_arm',
    position: vec(12, 3.58, 15.4),
    axis: 'y',
    periodS: 8,
    swingRad: 0.4,
  });
  k.deco('run30_barber_arm', 18.8, 3.58, 15.4, 0);
  m.against('barber', 'n', 10.4, 'run30_divan');
  m.against('barber', 'n', 12.9, 'run30_towels');
  m.put('run30_samovar', 12.4, 13.3);
  planter(k, 16, 14.2, 2.4, 0.7, 0, WARMT);
  m.put('run30_screen', 19, 13.4, 0.2);
  m.against('barber', 'e', 12.2, 'run30_basin');
  m.put('run30_urn', 20.1, 17);
  m.art('barber', 'n', 19, 1.95, 'run30_price', 1.0, 1.34);
  m.art('barber', 'e', 14.6, 1.95, 'run30_hot', 1.5, 1.5);
  k.deco('blk_papers', 11.2, 0.012, 14.9, 0.6);
  pendant(k, 'barber', 10.6, 14.6, WARM, 17, 9);
  pendant(k, 'barber', 17.4, 15, COLOR.amber, 16, 9);
  lit(k, 'barber', 12, 2.3, 16.7, COLOR.warm, 9, 5.5);
  m.npc('luxResident', 9.4, 13.2, 2.6, 'cowering');
}

function cold(k, m) {
  for (const z of [0.9, 6.4]) m.put('run30_plunge', -17.4, z, Q);
  m.put('run30_bucket', -12.3, 9.2, PI);
  m.against('cold', 'w', 3.6, 'run30_basin');
  m.against('cold', 'e', 1.2, 'run30_basin');
  m.against('cold', 'e', -0.6, 'run30_basin');
  m.put('run30_bench', -13.4, 1.6, Q);
  planter(k, -13.4, 6.8, 0.7, 2);
  m.against('cold', 's', -19.4, 'run30_towels');
  m.put('run30_urn', -20.1, -1.2);
  m.art('cold', 's', -14, 1.95, 'run30_cold', 1.7, 1.7);
  k.deco('run30_pail', -15.6, 0, 2.9, 0.8);
  // Zimna mgła przy lodowatej wodzie.
  for (const z of [0.9, 6.4]) k.fx('steam', -17.4, 0.6, z, 0.5);
  k.fx('drip', -12.3, 1.9, 9.1, 0.6);
  pendant(k, 'cold', -14.4, 3.6, COOL, 25, 11);
  for (const z of [0.9, 6.4]) {
    k.deco('blm_neon_tube_violet', -20.75, 0.88, z, Q);
    lit(k, 'cold', -18.4, 1.9, z, COLOR.blue, 15, 7);
  }
  m.npc('luxResident', -20.2, 8.4, 1.4, 'cowering');
}

function showers(k, m) {
  m.flight(vec(-12.4, LOW, -9.4), vec(-19.4, 0, -9.4), 1.7, {
    material: 'run8_tile',
    side: TILE,
    nose: GOLD,
    base: LOW,
  });
  m.rail('run30_rail', 'x', -8.38, -19.4, -12.4, 0);
  m.rail('run30_rail', 'z', -12.32, -10.3, -8.4, 0);
  m.against('showers', 's', -18.4, 'run30_showers');
  for (const [z, yaw] of [
    [-5.35, 0],
    [-5.35, PI],
  ])
    m.put('run30_showers', -16.2, z, yaw);
  m.against('showers', 'e', -8.4, 'run30_basin');
  m.against('showers', 's', -12.2, 'run30_bench');
  m.put('run30_cart', -19.9, -4.9, 0.2);
  m.art('showers', 'e', -3.4, 1.9, 'run30_rules', 0.95, 1.27);
  m.sign(
    'showers',
    'n',
    -16,
    2.9,
    'dc_sign_staff',
    1.4,
    0.7,
    COLOR.amber,
    0.05,
  );
  k.fx('steam', -16.2, 0.4, -4.4, 0.8);
  k.fx('steam', -16.2, 0.4, -6.4, 0.6);
  k.fx('drip', -18.4, 2.1, -3, 0.7);
  tube(k, 'showers', -14, -3.9, COOL, 14, 8.5);
  tube(k, 'showers', -16.4, -7.4, COOL, 13, 8.5);
}

const TUB = { x: 16.1, z: 4.3 };
function hot(k, m) {
  m.put('run30_hotpool', TUB.x, TUB.z);
  k.setPieces.push({
    kind: 'waterSurface',
    position: vec(TUB.x, 0.645, TUB.z),
    size: { x: 4.16, z: 4.16 },
    round: true,
    tint: '#3f8f3a',
    drips: [vec(TUB.x + 0.8, 0, TUB.z - 0.6), vec(TUB.x - 0.9, 0, TUB.z + 0.7)],
    reflectBox: { min: vec(11, 0, -2), max: vec(21, 3.6, 10.5) },
  });
  // Kolektor pary z ziołami nad misą.
  k.deco('run30_steam_ring', TUB.x, 3.58, TUB.z, PI / 8);
  for (const z of [0.6, 7.6]) m.against('hot', 'e', z - 1, 'run30_basin');
  m.against('hot', 'e', 2.6, 'run30_basin');
  m.against('hot', 'w', 0.4, 'run30_bench');
  m.against('hot', 'n', 17.4, 'run30_bench');
  m.against('hot', 's', 19, 'run30_bench');
  m.against('hot', 'w', 8.6, 'run30_towels');
  m.put('run30_screen', 15.6, 0.3, 0.1);
  planter(k, 18, 8.2, 1.9, 0.7, 0, WARMT);
  m.art('hot', 'n', 15.4, 1.95, 'run30_hot', 1.6, 1.6);
  k.deco('run30_pail', 18.9, 0, 6.8, 0.5);
  for (const [x, z] of [
    [16.4, 4.3],
    [15.4, 5.2],
    [17.3, 3.3],
  ])
    k.fx('steam', x, 0.7, z, 1);
  lit(k, 'hot', TUB.x, 1.7, TUB.z, COLOR.green, 13, 6);
  for (const [x, z] of [
    [13.2, 5.4],
    [18.8, 0.6],
    [18.6, 8.4],
  ])
    pendant(k, 'hot', x, z, COLOR.amber, 21, 9.5);
}

function sauna(k, m) {
  m.flight(vec(12.4, LOW, -9.4), vec(19.4, 0, -9.4), 1.7, {
    material: 'steel_grating',
    side: 'run23_brick',
    nose: COPPER,
    base: LOW,
  });
  m.rail('run30_rail', 'x', -8.38, 12.4, 19.4, 0);
  m.rail('run30_rail', 'z', 12.32, -10.3, -8.4, 0);
  // Kabina: belki na ścianach, ława w narożniku, piec przy przejściu.
  box(k, 17.8, 1.79, -2.18, 6.1, 3.56, 0.03, PLANK, still);
  box(k, 20.82, 1.79, -4.5, 0.03, 3.56, 4.6, PLANK, still);
  for (const y of [0.5, 1.1, 1.7, 2.3, 2.9]) {
    box(k, 17.8, y, -2.225, 6.1, 0.05, 0.06, WALNUT, still);
    box(k, 20.775, y, -4.5, 0.06, 0.05, 4.6, WALNUT, still);
  }
  // Listwy podczerwieni nad ławami i panel z biometrią obok pieca.
  box(k, 17.8, 2.02, -2.215, 6, 0.045, 0.04, 'neon_amber', still);
  box(k, 20.785, 2.02, -4.5, 0.04, 0.045, 4.5, 'neon_amber', still);
  k.deco('run30_ir_panel', 17.9, 0.8, -6.735, 0);
  m.put('run30_sauna_bench', 19.9, -4.05, -Q);
  m.put('run30_sauna_bench', 17.15, -3.2, PI);
  m.put('run30_stove', 16.3, -6.05, 0);
  k.deco('run30_pail', 17.3, 0, -5.9, 0.7);
  k.fx('steam', 16.3, 1.1, -6, 0.9);
  lit(k, 'sauna', 16.4, 1.5, -5.2, COLOR.amber, 13, 6, {
    flicker: { pattern: 'fire', strength: 0.3 },
  });
  pendant(k, 'sauna', 18.2, -5.2, WARM, 11, 7);
  pendant(k, 'sauna', 12.8, -4.4, COLOR.amber, 13, 8);
  pendant(k, 'sauna', 17, -7.7, WARM, 10, 7);
  m.sign(
    'sauna',
    'n',
    15.4,
    2.9,
    'run30_sign_kotlownia',
    1.7,
    0.85,
    '#ffffff',
    0.05,
  );
  m.against('sauna', 'w', -8.7, 'run30_basin');
  // Zewnętrzne lico kabiny.
  m.print('run30_price', 14.42, 1.85, -5.95, 0.8, 1.07, -Q);
}

/* ───────────── piętro ───────────── */

function gallery(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  const rail = (axis, p, a, b) => m.rail('run30_rail', axis, p, a, b, UP);
  rail('z', -8.24, -7.7, 7.7);
  rail('z', 8.24, -7.7, 7.7);
  rail('x', 7.74, -8.2, 6.3);
  rail('x', -7.74, -6.3, 8.2);
  m.art('gallery', 'n', 0, 2.05, 'run30_hero', 3.9, 2.6, { border: 0.12 });
  m.art('gallery', 'w', 0, 2, 'run30_truce', 1.6, 1.2);
  at('run30_bench', -9.95, -1.8, Q);
  at('run30_bench', 9.95, 0.2, -Q);
  at('run30_divan', 4.6, -9.9, 0);
  at('run30_divan', -4.6, -9.9, 0);
  at('run30_samovar', 7, -9.2);
  at('run30_urn', -10.1, 9.6);
  at('run30_urn', 10.1, -9.6);
  at('run30_towels', -4.6, 10.1, PI);
  at('run30_screen', -9.8, 7.6, 0.4);
  at('run30_screen', 9.7, -4.2, -0.3);
  planter(k, 4.4, 9.8, 2, 0.6, UP);
  m.sign(
    'gallery',
    's',
    0,
    3.2,
    'targ_sign_herbaciarnia',
    1.8,
    0.9,
    COLOR.amber,
    0.05,
  );
  lit(k, 'gallery', -9.9, 2.4, 1.6, COOL, 12, 7);
  lit(k, 'gallery', 9.9, 2.4, -1.6, COLOR.amber, 12, 7);
  lit(k, 'gallery', 0, 2.8, -9.3, WARM, 14, 7);
  lit(k, 'gallery', 0, 2.8, 9.3, COLOR.violet, 11, 7);
}

function tea(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  for (const [x, z, yaw] of [
    [-4.6, 17.1, PI],
    [4.6, 17.1, PI],
    [-4.6, 11.5, 0],
    [4.6, 11.5, 0],
  ])
    at('run30_divan', x, z, yaw);
  at('run30_samovar', -4.4, 15.6);
  at('run30_samovar', 4.4, 13);
  at('dc_lounge_table', 4.5, 15.6, 0.1);
  k.deco('dc_bar_clutter', 4.5, UP + 0.43, 15.6, 0.1);
  at('run30_screen', -2.2, 13, 1.3);
  at('run30_urn', 2.2, 11.5);
  // Karta herbat z projektora na tle ciemnego okna, przodem do sali.
  at('city_holo_projector', -1.2, 17.2);
  k.holo('run30_holo_herbata', -1.2, UP + 2.05, 17.2, 0.95, 1.9, PI, '#ffffff');
  at('res_ottoman', -3, 16);
  at('res_ottoman', 2.9, 14.6);
  m.print('run24_rug', -4.4, UP + 0.012, 14.6, 3.4, 2.4, Q, {
    surface: 'floor',
  });
  m.print('run24_rug', 4.4, UP + 0.012, 14.4, 3.4, 2.4, Q, {
    surface: 'floor',
  });
  m.art('tea', 'e', 11.9, 1.9, 'run30_truce', 1.5, 1.12);
  m.art('tea', 'w', 16.7, 1.95, 'run30_price', 0.9, 1.2);
  k.fx('steam', -4.4, UP + 1.45, 15.6, 0.3);
  pendant(k, 'tea', -4.4, 14.2, COLOR.amber, 16, 8.5);
  pendant(k, 'tea', 4.4, 14.2, WARM, 16, 8.5);
  m.npc('luxResident', -4.6, 13.4, 1.2, 'cowering', UP);
}

function massage(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  for (const [x, z] of [
    [-18.4, 0.6],
    [-18.4, 5],
  ])
    at('run30_massage', x, z, 0);
  at('run30_masseur', -14, 1.5, 0);
  at('run30_screen', -18.4, 2.8, 0);
  at('run30_screen', -13.8, 3.4, 0.2);
  at('res_freestanding_tub', -14, 7.4, Q);
  m.against('massage', 's', -19.4, 'run30_towels');
  m.against('massage', 'n', -18.6, 'run30_basin');
  m.against('massage', 'e', 8.2, 'run30_towels');
  at('run30_samovar', -16.2, 3);
  at('run30_urn', -12, -1.1);
  m.art('massage', 's', -14, 1.95, 'run30_cold', 1.5, 1.5);
  k.fx('steam', -14, UP + 0.8, 7.4, 0.5);
  pendant(k, 'massage', -18.4, 3.6, COOL, 15, 9);
  pendant(k, 'massage', -13.6, 5.6, COLOR.violet, 13, 8);
  pendant(k, 'massage', -13.8, 0.4, WARM, 13, 8);
}

function office(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  at('res_colonel_desk', -17.2, -6.4, -Q);
  at('off_office_chair', -18.8, -6.4, Q);
  m.against('office', 'n', -18, 'res_bookshelf_wall');
  m.against('office', 'n', -12.6, 'res_trophy_case_tall');
  m.against('office', 's', -18.4, 'run30_divan');
  m.against('office', 'n', -15.2, 'off_filing_cabinet');
  at('run30_samovar', -16.2, -3.4);
  at('res_lounge_armchair', -14.2, -5.4, -Q);
  at('run30_urn', -20, -9.6);
  m.art('office', 'e', -8.4, 1.95, 'run30_truce', 1.6, 1.2);
  m.art('office', 's', -12.4, 1.95, 'run30_price', 0.9, 1.2);
  m.print('run24_rug', -16, UP + 0.012, -6.2, 4.6, 3, 0, { surface: 'floor' });
  k.deco('run30_duck', -16.8, UP + 1.02, -5.5, 1.3, 0.45);
  pendant(k, 'office', -16, -6.2, WARM, 17, 9);
  lit(k, 'office', -14.2, 2.2, -9, COLOR.green, 8, 5);
}

/* ───────────── dachy ───────────── */

function roofs(k, m) {
  // Dach nad gorącym skrzydłem: taras z balią; nad szatnią: techniczny, zaśnieżony.
  const deck = (r, mat) => {
    k.solid(r, UP - 0.38, UP, mat, { walkable: true });
  };
  deck(R(11, 19.6, -10.5, 10.5), 'run28_deck');
  deck(R(19.6, 21, -10.5, 10.5), 'nat_snow');
  deck(R(7, 21, 10.5, 13.6), 'snow_concrete');
  deck(R(7, 21, 13.6, 15.4), 'boardwalk_planks');
  deck(R(7, 21, 15.4, 18), 'nat_snow');
  deck(R(-21, -7, 10.5, 12.2), 'snow_concrete');
  deck(R(-21, -7, 12.2, 13.8), 'nat_snow');
  deck(R(-21, -7, 13.8, 15.3), 'boardwalk_planks');
  deck(R(-21, -7, 15.3, 18), 'nat_snow');
  const parapet = (axis, at, a, b) => {
    const c = (a + b) / 2,
      len = b - a;
    const put = (y, h, d, mat) =>
      axis === 'x'
        ? box(k, c, y, at, len, h, d, mat, still)
        : box(k, at, y, c, d, h, len, mat, still);
    put(UP + 0.4, 0.8, 0.3, CREAM);
    put(UP + 0.84, 0.08, 0.38, TILE);
    put(UP + 0.92, 0.08, 0.32, 'nat_snow');
  };
  parapet('z', 21, -10.65, -4.2);
  parapet('z', 21, -2.4, 18.15);
  parapet('x', -10.5, 11.15, 21);
  parapet('x', 18, 7.2, 21);
  parapet('x', 18, -21, -7.2);
  parapet('z', -21, 10.7, 18.15);
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  at('run30_tub', 16.6, 3.6, -Q);
  k.setPieces.push({
    kind: 'waterSurface',
    position: vec(16.6, UP + 0.835, 3.6),
    size: { x: 2.84, z: 2.84 },
    round: true,
    tint: '#3f8f3a',
    reflectBox: { min: vec(-60, UP, -60), max: vec(90, 60, 90) },
  });
  k.fx('steam', 16.6, UP + 0.9, 3.6, 1);
  k.fx('steam', 17.2, UP + 0.9, 4.2, 0.8);
  at('res_pool_lounger', 19.8, 7, 0.1);
  at('res_pool_lounger', 18.4, 7.2, -0.1);
  at('run30_chimney', 18.6, -8.2);
  k.fx('smoke', 18.6, UP + 5.1, -8.2, 0.8);
  at('run30_exchanger', 14, -8.4, 0);
  // Dron z ręcznikami i herbatą czeka na gości balii.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run30_towel_drone',
    position: vec(16.4, UP + 2.95, 6.2),
    axis: 'y',
    periodS: 7,
    swingRad: 0.5,
    yaw: -0.6,
  });
  planter(k, 13.2, 0.6, 0.8, 2.6, UP, TILE, false);
  k.deco('rail_snow_drift_patch', 13.2, UP + 0.004, 2.6, 0.2, 0.6);
  planter(k, 14.2, 7.8, 2.6, 0.8, UP, TILE, false);
  at('run30_towels', 12.1, 8.6, Q);
  at('run30_bench', 19.9, 0.4, -Q);
  // Świetlik nad sauną.
  at('run30_skylight', 16, -4.6, 0);
  k.fx('steam', 15.1, UP + 1.1, -3.9, 0.5);
  out(k, 'roofE', 16, UP + 1.6, -4.6, COLOR.amber, 22, 9.5, UP);
  // Lampiony nad tarasem na słupkach.
  for (const [x, z] of [
    [11.8, 1.6],
    [20.6, 6.4],
  ])
    box(k, x, UP + 1.65, z, 0.1, 3.3, 0.1, WALNUT, still);
  k.deco('city_lantern_string', 16.2, UP + 3.4, 4, -Math.atan2(4.8, 8.8));
  out(k, 'roofE', 14.2, UP + 2.4, 2.8, WARM, 27, 10.5, UP);
  out(k, 'roofE', 18.6, UP + 2.4, 5.2, COLOR.amber, 27, 10.5, UP);
  out(k, 'roofE', 16.6, UP + 1.3, 3.6, COLOR.green, 15, 6.5, UP);
  // Część nad golibrodą.
  at('run30_exchanger', 12.4, 16.6, PI);
  at('run30_urn', 18.6, 13, 0.3);
  at('run30_bench', 19.8, 16.6, PI);
  k.deco('run28_deck_lamp', 7.7, UP, 17.3, 0);
  out(k, 'roofE', 9.4, UP + 2.2, 17, WARM, 20, 10.5, UP);
  k.deco('run28_deck_lamp', 16.4, UP, 12.4, 0);
  out(k, 'roofE', 16.4, UP + 2.2, 12.4, COLOR.violet, 22, 10.5, UP);
  for (const [model, x, z, yaw, s] of [
    ['rail_snow_drift', 19.4, 11.2, 0.3, 0.7],
    ['rail_snow_drift_patch', 9.2, 12.6, 0.8, 1],
    ['rail_snow_drift_patch', 15.6, 16.6, 2.2, 1],
    ['rail_snow_drift', -8.6, 16.8, 0.6, 0.7],
    ['rail_snow_drift_patch', -16, 12.6, 1.1, 1],
    ['rail_snow_drift', -19.4, 11.9, 2.4, 0.7],
  ])
    k.deco(model, x, UP + 0.004, z, yaw, s);
  // Dach nad szatnią: zbiornik, wentylacja, pranie na mrozie.
  k.deco('city_roof_water_tank', -18.6, UP, 15.8, 0);
  box(k, -18.6, UP + 0.96, 15.8, 2.3, 1.92, 2.3, 'metal', hidden);
  for (const [w, d] of [
    [2.94, 1.4],
    [2.4, 2.4],
    [1.4, 2.94],
  ])
    box(k, -18.6, UP + 3.15, 15.8, w, 2.5, d, 'metal', hidden);
  at('run30_exchanger', -12, 16.6, PI);
  at('run30_sheets', -12.4, 12.2, 0.05);
  at('trm_crate_secure', -8.6, 11.8, 0.1);
  k.deco('run28_deck_lamp', -15.2, UP, 17.3, 0);
  out(k, 'roofW', -15.2, UP + 2.2, 17.1, COOL, 24, 11.5, UP);
  out(k, 'roofW', -8.4, UP + 2.4, 14.5, WARM, 16, 8.5, UP);
  k.fx('steam', -12, UP + 2, 16.6, 0.7);
  k.fx('steam', 14, UP + 2, -8.4, 0.7);
}

/* ───────────── dół ───────────── */

function laundry(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, LOW);
  for (const [i, x] of [-19.6, -17.6, -15.6, -13.6].entries()) {
    const z = 6 - 0.17 - 0.7;
    at('run30_washer', x, z, PI);
    if (i) k.deco(`run30_wash_${'abcd'[i]}`, x, LOW, z, PI);
    k.setPieces.push({
      kind: 'spinner',
      model: 'run30_drum',
      position: vec(x, LOW + 0.95, z - 0.62),
      yaw: PI,
      axis: 'z',
      periodS: 2.6 + i * 0.7,
    });
    lit(k, 'laundry', x, 1, z - 1.4, i % 2 ? COLOR.blue : COLOR.green, 4, 3);
  }
  // Składarka na szynie odbiera pranie z bębnów i odwozi gotowe kostki.
  k.deco('run30_fold_robot', -16.6, LOW + 3.58, 3.8, 0);
  at('run30_mangle', -17.4, -1.4, 0);
  at('run30_sheets', -10.6, 1.6, 0);
  at('run30_sheets', -10.6, -2, 0);
  at('run30_cart', -14, 1.6, 0.4);
  at('run30_cart', -8.4, -0.4, 1.2);
  at('run30_cart', -19.8, 1.6, 1.5);
  at('brk_prep_table', -13.8, -4.6, 0);
  m.against('laundry', 'w', -5.4, 'kz_parts_shelf');
  m.against('laundry', 'e', -8.6, 'run30_towels', { gap: 0.03 });
  m.against('laundry', 'n', -9.2, 'run30_manifold', { gap: 0.05 });
  m.against('laundry', 's', -9.6, 'kz_washbasins', { gap: 0.03 });
  m.put('trm_pallet_wrapped', -20, -2.4, 0.1, LOW);
  k.deco('blk_laundry', -15.4, LOW, -3.4, 0.4);
  k.deco('blk_laundry', -12, LOW, 3.4, 1.9);
  k.deco('run30_towels', -8.2, LOW, 5.3, PI);
  m.art('laundry', 'e', 3.4, 2.12, 'run30_laundry', 0.9, 1.2);
  for (const x of [-18, -12]) k.deco('trm_duct', x, LOW + 3.58, -5.4, 0);
  for (const z of [-0.4, 1.8]) k.deco('kz_pipe_run', -16, LOW + 2.92, z, 0);
  tube(k, 'laundry', -17.4, -1.4, COLOR.warm, 20, 10.5);
  tube(k, 'laundry', -10.6, 0, COLOR.warm, 20, 10.5);
  tube(k, 'laundry', -10, -6.8, COLOR.warm, 12, 8, 0, {
    flicker: { pattern: 'buzz', strength: 0.3 },
  });
  k.fx('steam', -17.4, LOW + 1.2, -1.2, 0.7);
  k.fx('steam', -13.6, LOW + 1.9, 4.6, 0.6);
}

function under(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, LOW);
  // Spód niecki z iluminatorami, filary i filtry.
  for (const x of [-3, 3])
    for (const z of [-3, 3.6]) {
      box(k, x, LOW + 1.47, z, 0.9, 2.94, 0.9, TILE, still);
      box(k, x, LOW + 0.15, z, 1.02, 0.3, 1.02, COPPER, still);
      box(k, x, LOW + 2.75, z, 1.02, 0.2, 1.02, COPPER, still);
    }
  k.solid(R(-5.84, 5.84, -5.84, 5.84), LOW + 2.88, LOW + 2.94, POOL, {
    ceiling: true,
    walkable: false,
  });
  for (const [x, z] of [
    [0, -3],
    [0, 0.5],
    [0, 4],
    [-4.7, 0.5],
    [4.7, 0.5],
  ]) {
    box(k, x, LOW + 2.85, z, 1.3, 0.07, 1.3, COPPER, {
      ceiling: true,
      walkable: false,
    });
    box(k, x, LOW + 2.82, z, 1, 0.05, 1, 'neon_blue', {
      ceiling: true,
      walkable: false,
    });
    lit(k, 'under', x, 2.2, z, COLOR.blue, 11, 5.5);
  }
  at('kz_barrels', -4.7, 4.9, 1);
  at('kz_generator', 0, 5.2, 0);
  at('run28_boiler', 4.36, -3.4, 0);
  at('trm_crate_long', -3.6, 0.6, Q);
  m.against('under', 's', 3.2, 'run30_manifold', { gap: 0.03, scale: 0.94 });
  m.against('under', 's', -2.6, 'kz_parts_shelf', { gap: 0.03 });
  for (const x of [-1.6, 1.6]) k.deco('kz_pipe_run', x, LOW + 2.2, 0.5, Q);
  m.against('under', 'n', -1.6, 'run30_manifold', { gap: 0.03, scale: 0.94 });
  m.against('under', 'n', 1.6, 'run30_manifold', { gap: 0.03, scale: 0.94 });
  at('trm_crate_secure', 0.2, -1.4, 0.2);
  k.setPieces.push({
    kind: 'waterSurface',
    position: vec(0.2, LOW + 0.012, 1.9),
    size: { x: 3.4, z: 2.4 },
    shoreM: 0.5,
    drips: [vec(0.6, 0, 1.8), vec(-0.6, 0, 2.3)],
  });
  k.fx('drip', 0.6, LOW + 2.8, 1.8, 0.7);
  k.fx('drip', -0.6, LOW + 2.8, 2.3, 0.5);
}

function boiler(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, LOW);
  at('run30_boiler', 14.4, 1.8, PI);
  lit(k, 'boiler', 15, 1, -0.9, COLOR.amber, 18, 7, {
    priority: 4,
    flicker: { pattern: 'fire', strength: 0.35 },
  });
  // Palacz „Zenek”: to on dorzuca do Bożeny.
  at('run30_stoker', 13.4, -1.9, 0);
  at('run28_boiler', 19.3, 3.48, PI);
  m.against('boiler', 'e', -4.4, 'run30_manifold', { gap: 0.03 });
  m.against('boiler', 'e', -1, 'run30_manifold', { gap: 0.03 });
  m.against('boiler', 'w', -7.8, 'run30_manifold', { gap: 0.03 });
  m.against('boiler', 'w', 3.9, 'kz_tool_wall', { gap: 0.03 });
  at('run30_coal', 10, -3.4, 0);
  at('run30_coal', 10.4, -1.6, 0);
  at('run30_coal', 18.8, -6.8, 0.05);
  at('kz_tool_cart', 13.4, -5.4, 0.5);
  at('kz_barrels', 7.3, -6.2, 0.4);
  at('run30_cart', 16.6, -6.2, 0.9);
  // Kot Zawór śpi tam, gdzie najcieplej.
  at('trm_crate_long', 9, 4.8, 0);
  k.deco('kz_cat_bed', 9.2, LOW + 0.855, 4.8, 0);
  k.arena.qaIgnore(
    'modelOverlap',
    'run30_cat',
    { x: 9.2, z: 4.8 },
    'kot śpi w legowisku',
  );
  k.deco('run30_cat', 9.2, LOW + 0.92, 4.8, 0.4);
  for (const z of [-6, -1.6])
    k.deco('met_pipe_run_ceiling', 11, LOW + 3.32, z, 0);
  k.deco('met_pipe_run_ceiling', 17, LOW + 3.32, -6, 0);
  tube(k, 'boiler', 10, -4.8, COLOR.warm, 13, 9);
  tube(k, 'boiler', 17.6, -4, COLOR.warm, 12, 8.5);
  tube(k, 'boiler', 9.4, 2, COLOR.warm, 11, 8, Q, {
    flicker: { pattern: 'fail', strength: 0.4 },
  });
  k.fx('steam', 12.4, LOW + 3, 1, 0.8);
  k.fx('sparks', 15, LOW + 1, -0.1, 0.3);
}

/* ───────────── zewnątrz ───────────── */

/** Zamykająca ściana kamienic wzdłuż ulicy z cokołem i zaśnieżonym gzymsem. */
function terrace(k, at, s, parts, door) {
  for (const [a, b, h] of parts) {
    const y0 = a === door - 1.3 && b === door + 1.3 ? 3 : 0;
    k.solid(
      R(a, b, Math.min(at, at + s * 4), Math.max(at, at + s * 4)),
      y0,
      h,
      'facade',
      still,
    );
    box(
      k,
      (a + b) / 2,
      h + 0.12,
      at + s * 1.9,
      b - a,
      0.24,
      4.2,
      'nat_snow',
      still,
    );
    if (!y0)
      box(
        k,
        (a + b) / 2,
        0.35,
        at - s * 0.05,
        b - a,
        0.7,
        0.1,
        'canal_stone_wall',
        still,
      );
  }
}
const lamp = (k, zone, x, z, color = WARM, power = 24, yaw = 0) => {
  k.deco('run30_lamp', x, 0, z, yaw);
  box(k, x, 1.9, z, 0.24, 3.8, 0.24, 'metal', hidden);
  out(k, zone, x, 3.3, z, color, power, 13);
};
const drift = (k, x, z, yaw = 0, s = 1, model = 'rail_snow_drift') =>
  k.deco(model, x, 0.004, z, yaw, s);

function street(k, m) {
  for (const [x0, x1, mat] of [
    [-25, -1.6, SNOW],
    [-1.6, 1.6, 'targ_wet_pavers'],
    [1.6, 25, SNOW],
  ]) {
    const drifted = mat === SNOW;
    k.solid(R(x0, x1, drifted ? 19.7 : 18, drifted ? 25.4 : 27), -0.4, 0, mat, {
      walkable: true,
    });
    if (drifted)
      for (const [z0, z1] of [
        [18, 19.7],
        [25.4, 27],
      ])
        k.solid(R(x0, x1, z0, z1), -0.4, 0, 'nat_snow', { walkable: true });
  }
  terrace(
    k,
    27.02,
    1,
    [
      [-29, -13, 12],
      [-13, START_X - 1.3, 9],
      [START_X - 1.3, START_X + 1.3, 9],
      [START_X + 1.3, 18, 14],
      [18, 29, 10],
    ],
    START_X,
  );
  m.edge('x', 27.15, -25, 25, 9, SKY);
  for (const s of [-1, 1]) {
    k.solid(
      R(Math.min(s * 25, s * 29), Math.max(s * 25, s * 29), 18.4, 27),
      WALL_LOW,
      9.5,
      'facade',
      still,
    );
    m.edge('z', s * 25.1, 18.4, 27, 9.5, SKY);
  }
  // Portal, szyld na dachu i afisze.
  k.deco('run30_portal', 0, 0, 18.17, 0);
  for (const s of [-1, 1])
    box(k, s * 1.65, 1.6, 18.5, 0.6, 3.2, 0.7, 'metal', hidden);
  // Dwa żurawie z projektorów na dachach skrzydeł: na tle nieba, prawy na wprost miejsca startu.
  for (const [x, z, yaw] of [
    [12.4, 12, -0.47],
    [-10.2, 13.2, 0.29],
  ]) {
    m.put('city_holo_projector', x, z, yaw, UP);
    k.holo('run30_holo_zuraw', x, UP + 5.8, z, 7.2, 5.4, yaw, '#ffffff');
  }
  k.neon('run30_sign_para', 0, TOP + 2.1, 17.4, 7, 3.5, 0, '#ffffff', 0.05);
  box(k, 0, TOP + 2.1, 17.27, 7.04, 3.54, 0.22, WALNUT, still);
  for (const x of [-2.4, 2.4]) {
    box(k, x, TOP + 1.2, 17.1, 0.16, 2.4, 0.16, WALNUT, still);
    k.arena.block({
      size: vec(0.12, 2.6, 0.12),
      position: vec(x, TOP + 1.05, 16.2),
      rotation: vec(0.76, 0, 0),
      material: WALNUT,
      ...still,
    });
  }
  // Regulamin po staremu na papierze, cennik na ekranie.
  box(k, -3.1, 1.12, 19.6, 1.16, 1.5, 0.08, WALNUT, still);
  box(k, -3.1, 1.9, 19.6, 1.26, 0.08, 0.16, 'nat_snow', still);
  for (const s of [-1, 1])
    box(k, -3.1 + s * 0.55, 0.19, 19.6, 0.1, 0.38, 0.5, GOLD, still);
  m.print('run30_rules', -3.1, 1.12, 19.655, 1.0, 1.34, 0);
  m.put('run30_price_board', 3.1, 19.6, 0);
  k.neon('hotel', -18.4, 5.2, 26.85, 1.6, 3.2, PI, COLOR.violet, 0.3);
  k.neon('ramen', 13, 4.6, 26.85, 2.6, 1.3, PI, COLOR.green, 0.2);
  k.deco('mall_storefront', 12.4, 0, 26.98, PI);
  k.deco('mall_shutter_grille', -3.6, 0, 26.9, PI);
  k.deco('mall_storefront', -17.4, 0, 26.98, PI);
  for (const x of [-9.6, 1.4, 19]) k.deco('city_pipe_run', x, 0, 26.98, PI);
  for (const [x, y] of [
    [-11.6, 4],
    [2.6, 5.2],
    [17, 5],
  ])
    k.deco('city_ac_unit', x, y, 26.98, PI);
  m.put('city_vending', -7.4, 26.4, PI);
  m.put('kz_cargo_bike', -5.25, 18.88, 0);
  m.put('kz_bike', 4.96, 18.86, 0);
  for (const x of [-7.35, 6.75]) m.put('run30_bike_charger', x, 18.72, 0);
  // Dron dostawczy schodzi z towarem nad ulicę.
  k.setPieces.push({
    kind: 'spinner',
    model: 'run30_towel_drone',
    position: vec(13.5, 5.3, 19),
    axis: 'y',
    periodS: 9,
    swingRad: 0.6,
    yaw: -2.2,
  });
  // Podgrzewana wiata z rozkładem dla wracających z łaźni.
  m.put('run30_shelter', 9.4, 19.2, 0);
  m.put('mall_bench', -8.6, 19.6, 0);
  m.put('city_highway_barrier', -9.6, 23.4, Q);
  m.put('city_highway_barrier', 10.6, 22.8, Q);
  m.put('trm_pallet_wrapped', -13, 21.4, 0.3);
  m.put('trm_crate_long', 14.6, 23.6, 0.2);
  m.put('mtr_kiosk_food', 20, 25.2, PI);
  m.put('city_dumpster', -21.6, 26, PI);
  m.put('city_crates', -19.4, 20.4, 0.2);
  for (const [x, z, c] of [
    [-4.6, 20.8, WARM],
    [7.7, 20.8, WARM],
    [-15.4, 23.6, COLOR.violet],
    [16.6, 20.8, COLOR.amber],
  ])
    lamp(k, 'street', x, z, c, 26, PI);
  for (const [x, z, yaw, s, model] of [
    [-12, 25.8, 0.05, 1, 'rail_snow_drift_long'],
    [18.6, 19.4, 0.04, 0.8, 'rail_snow_drift_long'],
    [-16.4, 19.3, PI, 0.8, 'rail_snow_drift_long'],
    [9.4, 25.4, 0.3, 1],
    [-23.4, 22.8, 1.4, 1],
    [23.2, 22.6, 0.9, 1],
    [-6.6, 23.2, 0.2, 1, 'rail_snow_drift_patch'],
    [13, 20.6, 1.2, 1, 'rail_snow_drift_patch'],
  ])
    drift(k, x, z, yaw, s, model);
  k.fx('steam', -7.4, 0.1, 22.4, 1);
  k.deco('res_floor_drain_grate', -7.4, 0.004, 22.4, 0);
}

function yard(k, m) {
  for (const [z0, z1, mat] of [
    [-21, -18.6, 'nat_snow'],
    [-18.6, -12.4, SNOW],
    [-12.4, -10.5, 'nat_snow'],
  ])
    k.solid(R(-25, 25, z0, z1), -0.4, 0, mat, { walkable: true });
  terrace(
    k,
    -21.02,
    -1,
    [
      [-29, EXIT_X - 1.3, 10],
      [EXIT_X - 1.3, EXIT_X + 1.3, 10],
      [EXIT_X + 1.3, 4, 8],
      [4, 16, 12.5],
      [16, 29, 9],
    ],
    EXIT_X,
  );
  m.edge('x', -21.15, -25, 25, 8, SKY);
  for (const s of [-1, 1]) {
    k.solid(
      R(Math.min(s * 25, s * 29), Math.max(s * 25, s * 29), -21, -10.9),
      WALL_LOW,
      9,
      'facade',
      still,
    );
    m.edge('z', s * 25.1, -21, -10.9, 9, SKY);
  }
  k.neon('arrow', EXIT_X, 3.7, -20.85, 1.6, 0.8, 0, COLOR.green, 0);
  k.neon('warsztat', 9.6, 4.6, -20.85, 3, 1, 0, COLOR.amber, 0.2);
  m.put('port_container_20_ochre', 14.6, -18.8, 0);
  m.put('run30_coal', 4.6, -12.4, 0);
  m.put('run30_coal', 6.6, -12.5, 0.1);
  m.put('run30_coal', 5.6, -14, 0.2);
  m.put('run30_sheets', -5.6, -15.4, 0.1);
  m.put('run30_sheets', -5.2, -18, -0.1);
  m.put('run30_cart', -2.4, -16.6, 0.5);
  m.put('run30_cart', -8.6, -13, 1.3);
  m.put('city_dumpster', 1.4, -20.2, 0);
  m.put('trm_pallet_wrapped', -17.4, -13.2, 0.2);
  m.put('trm_crate_long', -16.6, -17.6, Q);
  m.put('city_highway_barrier', 8.6, -18.4, 0.1);
  m.put('kz_barrels', -21.6, -19.6, 0.5);
  m.put('city_crates', 20.6, -13, 0.1);
  m.put('kz_generator', -20.4, -12, 0);
  for (const x of [-22, -7.4, 6.4, 19.4])
    k.deco('city_pipe_run', x, 0, -20.98, 0);
  for (const [x, y] of [
    [-17.8, 4.4],
    [-2.4, 3.8],
    [12.8, 5],
  ])
    k.deco('city_ac_unit', x, y, -20.98, 0);
  k.deco('mall_shutter_grille', -4.6, 0, -20.9, 0);
  lamp(k, 'yard', -10, -15.6, WARM, 24, 1);
  lamp(k, 'yard', 1.6, -15.4, COLOR.amber, 24, 2);
  lamp(k, 'yard', 18.4, -14.8, COLOR.violet, 24, 3);
  lamp(k, 'yard', -20.6, -16, WARM, 22, 4);
  for (const [x, z, yaw, s, model] of [
    [-12, -11.8, 0.05, 0.8, 'rail_snow_drift_long'],
    [9, -11.7, 0.04, 0.7, 'rail_snow_drift_long'],
    [21.8, -19, 0.9, 1],
    [-23.4, -13, 1.4, 0.9],
    [-1.6, -13, 0.4, 1, 'rail_snow_drift_patch'],
    [-13.6, -15.4, 1, 1, 'rail_snow_drift_patch'],
    [10.6, -14, 2, 1, 'rail_snow_drift_patch'],
  ])
    drift(k, x, z, yaw, s, model);
  k.fx('steam', 3, 0.1, -17.2, 0.9);
}

function alleys(k, m) {
  for (const [x0, x1, mat] of [
    [-25, -23.5, 'nat_snow'],
    [-23.5, -21, SNOW],
    [21, 23.5, SNOW],
    [23.5, 25, 'nat_snow'],
  ])
    k.solid(R(x0, x1, -10.5, 18), -0.4, 0, mat, { walkable: true });
  // Zachód: wysoka kamienica; wschód: niski garaż, za którym widać miasto.
  // Dolny pas murów jest jedną bryłą na całej długości: na styku dwóch zryw potrafił wcisnąć gracza w ścianę.
  k.solid(R(-29, -25, -21, 27), 0, WALL_LOW, 'facade', still);
  k.solid(R(25, 33, -21, 27), 0, WALL_LOW, 'facade', still);
  k.solid(R(-29, -25, -10.9, 18.4), WALL_LOW, 13, 'facade', still);
  m.edge('z', -25.1, -10.9, 18.4, 13, SKY);
  k.solid(R(24.9, 33, -10.9, 18.4), WALL_LOW, 3.6, 'nat_snow', still);
  m.edge('z', 25.1, -10.9, 18.4, 3.6, SKY);
  for (const s of [-1, 1])
    box(k, s * 24.95, 0.35, 3.75, 0.1, 0.7, 29.2, 'canal_stone_wall', still);
  for (const z of [-6, 3.4, 12]) k.deco('city_pipe_run', -24.98, 0, z, Q);
  for (const [y, z] of [
    [3.2, -2.4],
    [4.4, 7.4],
    [3, 15],
  ])
    k.deco('city_ac_unit', -24.98, y, z, Q);
  k.neon('sake', -24.8, 6.2, 2.6, 2.6, 1.3, Q, COLOR.green, 0.2);
  k.neon('tattoo', -24.8, 5.8, -6, 2.2, 1.1, Q, COLOR.violet, 0.2);
  m.put('city_dumpster', -24.3, 5.6, Q);
  m.put('city_trash_bags', -24.2, 9.2, 0.4);
  m.put('trm_crate_secure', -22, 1.6, 0.1);
  m.put('kz_barrels', -24.2, -4.2, 0.3);
  m.put('city_crates', -22, -9.4, 0.1);
  for (const z of [-2, 10]) {
    k.deco('kz_lamp_white', -21.95, 2.38, z, -Q);
    out(k, 'west', -22.4, 2.6, z, WARM, 16, 9);
  }
  k.fx('steam', -21.8, 2.4, 4.6, 0.8);
  // Wschód: bieg z podwórka na taras.
  m.flight(vec(22.16, 0, 4.4), vec(22.16, UP, -2.4), 1.32, {
    material: 'steel_grating',
    side: 'metal',
    nose: GOLD,
    base: 0,
    rails: [1],
    railMaterial: GOLD,
  });
  k.solid(R(21, 22.9, -4.2, -2.4), UP - 0.3, UP, 'steel_grating', {
    walkable: true,
  });
  for (const z of [-4.1, -2.5])
    box(k, 22.8, 1.85, z, 0.12, 3.7, 0.12, 'metal', still);
  m.rail('run30_rail', 'z', 22.86, -4.2, -2.4, UP);
  m.rail('run30_rail', 'x', -4.16, 21.1, 22.9, UP);
  m.put('city_dumpster', 24.3, 9.6, -Q);
  m.put('trm_crate_long', 24.2, 14.4, Q);
  m.put('kz_barrels', 22, -8.4, 0.6);
  m.put('city_trash_bags', 24.2, -8, 0.4);
  for (const z of [6.4, -7]) {
    k.deco('kz_lamp_amber', 21.95, 2.38, z, Q);
    out(k, 'east', 22.4, 2.6, z, COLOR.amber, 16, 9);
  }
  k.fx('steam', 21.9, 0.4, 12.4, 0.8);
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  const tall = 2.2 * 1.25;
  k.arena.roomMeta({
    mechanisms: [
      {
        // Zawór Bożeny: para z kotła idzie rurami do gorącej sali.
        id: 'steam-hall',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 16,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(11.24, 1.3, 2.4),
            yaw: Q,
          },
          {
            kind: 'switch',
            look: 'valve',
            position: vec(20.8, LOW + 1.3, 1.2),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(TUB.x, 1.2, TUB.z),
            size: vec(7, 2.4, 7),
            durationS: 5,
          },
        ],
      },
      {
        // Stara rozdzielnica na galerii podaje napięcie na lampy podwodne.
        id: 'pool-current',
        prompt: 'poolCurrent',
        mode: 'repeat',
        delayS: 1.1,
        cooldownS: 24,
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(-10.75, UP + 1.35, -8.6),
            yaw: Q,
          },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(10.76, 1.35, -8.4),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, 0, 0),
            size: vec(9.8, 2, 11.6),
            durationS: 4,
          },
        ],
      },
      {
        id: 'pool-chandelier',
        prompt: 'chandelier',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(10.76, UP + 1.35, 2.2),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(0, 10.95 - tall / 2, -4.4),
            to: vec(0, POOL_Y + tall / 2, -4.4),
            size: vec(3, tall, 3),
            model: 'run30_chandelier',
            ropeTopY: 11,
            shockM: 3.4,
          },
        ],
      },
      {
        // Skrytka 13: depozyt, po który nikt nie wrócił.
        id: 'locker-13',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(-20.72, 1.35, 11.9),
            yaw: Q,
          },
        ],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'locker13' },
        ],
      },
    ],
  });
}
