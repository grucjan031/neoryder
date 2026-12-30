// „Wieszcz” (run31): centrum danych modelu językowego Kurogane Arms. Rdzeń stoi w studni na trzech
// poziomach i mówi bez przerwy; wokół cztery kwartały szaf nazwane częściami mowy. Na zachodzie ludzie
// (Dział Ocen, serwis, taśmy, socjalny), na wschodzie maszyny (kąpiel olejowa, zasilanie, wieże chłodu).
// X na wschód, Z na południe.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, bounds, box, hidden, placeKit, still } from './_placeKit.mjs';

export const START_X = 0,
  EXIT_X = -10;
const UP = 4,
  LOW = -4.4,
  TOP = 8,
  GABLE = 11.6,
  SKY = 30;
/** Oś rdzenia i promienie studni. */
const CORE = { x: 0, z: 1, body: 3.45, well: 5, rail: 5.5, pool: 4.7 };
const FLOOR = 'run31_floor',
  CONC = 'run31_concrete',
  WALL = 'run31_wall',
  OFFICE = 'run31_office',
  CARPET = 'run31_carpet',
  LINO = 'run31_lino',
  CEIL = 'run31_ceiling',
  DECK = 'run31_deck',
  SAGE = 'run31_sage',
  GRAPH = 'run31_graphite',
  IVORY = 'run31_ivory',
  OCHRE = 'run31_ochre';
const WARM = '#ffe2b4',
  COOL = '#cfe0ff';

export const ROOMS = {
  gate: {
    r: [-8, 8, 16, 24],
    y: 0,
    h: 3.6,
    floor: FLOOR,
    ceil: CEIL,
    wall: WALL,
    name: 'Bramka',
  },
  hall: {
    r: [-16, 16, -14, 16],
    y: 0,
    h: 3.6,
    floor: FLOOR,
    wall: WALL,
    name: 'Hala Wieszcza',
  },
  label: {
    r: [-28, -16, 2, 16],
    y: 0,
    h: 3.6,
    floor: CARPET,
    ceil: CEIL,
    wall: OFFICE,
    name: 'Dział Ocen',
  },
  service: {
    r: [-28, -16, -14, 2],
    y: 0,
    h: 3.6,
    floor: DECK,
    ceil: CEIL,
    wall: WALL,
    name: 'Serwis',
  },
  cool: {
    r: [16, 28, 0, 16],
    y: 0,
    h: 3.6,
    floor: FLOOR,
    wall: WALL,
    name: 'Kąpiel olejowa',
  },
  power: {
    r: [16, 28, -14, 0],
    y: 0,
    h: 3.6,
    floor: DECK,
    ceil: CEIL,
    wall: WALL,
    name: 'Zasilanie',
  },
  gallery: {
    r: [-16, 16, -14, 16],
    y: UP,
    h: 3.6,
    wall: WALL,
    name: 'Galeria',
  },
  coolTop: {
    r: [16, 28, 0, 16],
    y: UP,
    h: 3.6,
    ceil: CEIL,
    wall: WALL,
    name: 'Pomost chłodni',
  },
  ops: {
    r: [-8, 8, 16, 24],
    y: UP,
    h: 3.6,
    floor: CARPET,
    ceil: CEIL,
    wall: OFFICE,
    name: 'Sterownia',
  },
  tapes: {
    r: [-28, -16, 2, 16],
    y: UP,
    h: 3.6,
    floor: CARPET,
    ceil: CEIL,
    wall: OFFICE,
    name: 'Taśmoteka',
  },
  social: {
    r: [-28, -16, -14, 2],
    y: UP,
    h: 3.6,
    floor: LINO,
    ceil: CEIL,
    wall: OFFICE,
    name: 'Pokój socjalny',
  },
  pit: {
    r: [-8, 8, -7, 9],
    y: LOW,
    h: 4,
    floor: DECK,
    ceil: CONC,
    wall: CONC,
    name: 'Studnia rdzenia',
  },
  cables: {
    r: [-28, -8, -14, 2],
    y: LOW,
    h: 4,
    floor: 'concrete',
    ceil: CONC,
    wall: CONC,
    name: 'Kablownia',
  },
  chill: {
    r: [8, 28, 2, 16],
    y: LOW,
    h: 4,
    floor: 'concrete',
    ceil: CONC,
    wall: CONC,
    name: 'Pompownia',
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
  O('x', 24, START_X, 2.4, 0, { h: 3 }),
  O('x', 16, 0, 7.6, 0, { h: 3.4 }),
  O('z', -16, 9.5, 2.4),
  O('z', -16, -4.5, 1.8),
  O('z', 16, 9, 2.4),
  O('z', 16, -8.5, 1.8),
  O('x', -14, 0, 3, 0, { h: 3 }),
  O('x', 2, -22.5, 1.8),
  O('x', 0, 22.5, 1.8),
  O('x', -14, -17.5, 1.6),
  O('x', -14, 24.5, 1.8),
  // Piętro.
  O('x', 16, 0, 8.4, UP, { sill: 0.9, h: 2.9, glass: true }),
  O('x', 16, -6.2, 1.8, UP),
  O('x', 16, 6.2, 1.8, UP),
  O('z', -16, 9, 1.8, UP),
  O('z', -16, -4.5, 1.8, UP),
  O('z', 16, 9, 1.8, UP),
  O('z', 16, -6, 1.8, UP),
  O('x', 2, -22.5, 1.8, UP),
  O('x', 0, 22.5, 1.8, UP),
  O('x', -14, -22, 6, UP, { sill: 0.9, h: 2.9, glass: true }),
  // Dół.
  O('z', -8, -4.4, 1.8, LOW),
  O('z', -8, 0.4, 1.8, LOW),
  O('z', 8, 3.6, 1.8, LOW),
  O('z', 8, 7.4, 1.8, LOW),
];
const LO = [LOW, -0.4],
  MID = [0, 3.98],
  HI = [UP, TOP];
const WALLS = [
  ['x', 24, -8.15, 8.15, ...MID],
  ['x', 16, -28.15, 28.15, ...MID],
  ['x', -14, -28.15, 28.15, ...MID],
  ['x', 2, -27.85, -16.15, ...MID],
  ['x', 0, 16.15, 27.85, ...MID],
  ['z', -28, -13.85, 15.85, ...MID],
  ['z', 28, -13.85, 15.85, ...MID],
  ['z', -16, -13.85, 15.85, ...MID],
  ['z', 16, -13.85, 15.85, ...MID],
  ['z', -8, 16.15, 23.85, ...MID],
  ['z', 8, 16.15, 23.85, ...MID],
  ['x', 24, -8.15, 8.15, ...HI],
  ['x', 16, -28.15, 28.15, ...HI],
  ['x', -14, -28.15, 16.15, ...HI],
  ['x', 2, -27.85, -16.15, ...HI],
  ['x', 0, 16.15, 28.15, ...HI],
  ['z', -28, -13.85, 15.85, ...HI],
  ['z', 28, 0.15, 15.85, ...HI],
  ['z', -16, -13.85, 15.85, ...HI],
  ['z', 16, -13.85, 15.85, ...HI],
  ['z', -8, 16.15, 23.85, ...HI],
  ['z', 8, 16.15, 23.85, ...HI],
  ['x', 16, -16.15, 16.15, TOP, GABLE],
  ['x', -14, -16.15, 16.15, TOP, GABLE],
  ['z', -28, -13.85, 1.85, ...LO],
  ['x', -14, -28.15, -7.85, ...LO],
  ['x', 2, -28.15, -8.15, ...LO],
  ['z', -8, -13.85, 9.15, ...LO],
  ['x', -7, -7.85, 7.85, ...LO],
  ['x', 9, -7.85, 7.85, ...LO],
  ['z', 8, -7.15, 15.85, ...LO],
  ['x', 2, 8.15, 28.15, ...LO],
  ['x', 16, 7.85, 28.15, ...LO],
  ['z', 28, 2.15, 15.85, ...LO],
];
const HOLE_W = R(-26.2, -19.3, -13.83, -12),
  HOLE_E = R(18, 24.9, 14, 15.83);
/** Otwór studni: pasy mieszczące się między krawędzią a cembrowiną modelu run31_kerb. */
const WELL = [
  [0, 1.4, 5.2],
  [1.4, 2.6, 4.95],
  [2.6, 3.5, 4.4],
  [3.5, 4.2, 3.75],
  [4.2, 4.7, 3],
  [4.7, 5.05, 2.2],
].flatMap(([a, b, w]) =>
  a === 0
    ? [R(-w, w, CORE.z - b, CORE.z + b)]
    : [R(-w, w, CORE.z + a, CORE.z + b), R(-w, w, CORE.z - b, CORE.z - a)],
);

export function build(k) {
  const m = placeKit(k, {
    rooms: ROOMS,
    openings: OPENINGS,
    walls: WALLS,
    core: CONC,
    frame: GRAPH,
    inlay: OCHRE,
    backing: true,
  });
  shell(k, m);
  core(k);
  gate(k, m);
  hall(k, m);
  label(k, m);
  service(k, m);
  cool(k, m);
  power(k, m);
  gallery(k, m);
  ops(k, m);
  tapes(k, m);
  social(k, m);
  pit(k, m);
  cables(k, m);
  chill(k, m);
  terrace(k, m);
  yard(k, m);
  mechanisms(k);
  return m;
}

/* ───────────── pomocnicze ───────────── */

const BAND = { [LOW]: [-6, -0.6], 0: [-1.6, 3.9], [UP]: [3.4, 14] };
/** Lampa pokoju `id`: widzi ją gracz w tym pokoju i kilka metrów za przejściem. */
function lit(k, id, x, y, z, color, power, range, opts = {}) {
  const { r, y: base } = ROOMS[id];
  const [x0, x1, z0, z1] = r,
    [y0, y1] = BAND[base];
  k.light(x, base + y, z, color, power, range, {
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
const OUT = {
  yard: { x0: -29, x1: 29, z0: -27, z1: -12, y0: -1, y1: 9 },
  terrace: { x0: 14, x1: 29, z0: -17, z1: 2, y0: 3, y1: 14 },
};
const out = (k, zone, x, y, z, color, power, range, floorY = 0, opts = {}) =>
  k.light(x, y, z, color, power, range, {
    floorY,
    visibleFrom: OUT[zone],
    ...opts,
  });
/** Belka świetlna pod stropem pokoju i jej światło. */
function lamp(k, id, x, z, yaw = 0, color = WARM, power = 15, range = 9, opts) {
  const { y, h } = ROOMS[id];
  k.deco('run31_lamp', x, y + h - 0.02, z, yaw);
  if (power)
    lit(k, id, x, h - 1.55, z, color, power, range, { priority: 3, ...opts });
}
/** Naklejka na posadzce poziomu `y` (tools/textures/mapTouches.py). */
function floorPrint(k, name, x, y, z, w, h, yaw = 0, opacity = 1) {
  k.decal(`run31_${name}`, x, y + 0.012, z, w, h, yaw, 'floor', opacity);
}
/** Oprawa z namalowaną plamą światła: rozjaśnia dalekie kąty bez miejsca w puli ośmiu świateł kadru. */
function glow(k, id, x, z, yaw = 0, size = 4.6, opacity = 0.3, fixture = true) {
  const { y, h } = ROOMS[id];
  if (fixture) k.deco('run31_lamp', x, y + h - 0.02, z, yaw);
  k.decals.push({
    texture: 'light_pool',
    surface: 'floor',
    position: vec(x, y + 0.02, z),
    yaw,
    size: { w: size * 1.35, h: size },
    tint: '#ffe0ad',
    opacity,
    grounded: true,
  });
}
/** Ekran mówiącego modelu na ścianie: rama i płótno `voiceScreen` w proporcji 3,2 : 1. */
function voice(k, m, id, side, along, y, s = 1) {
  const [x, z] = m.hang(id, side, along, y, 'run31_voice', {
    gap: 0.14,
    scale: s,
  });
  const yaw = { n: 0, s: PI, w: Q, e: -Q }[side];
  voicePane(k, x, ROOMS[id].y + y, z, yaw, 0.075 * s, 2.56 * s);
}
function voicePane(k, x, y, z, yaw, out_, w) {
  k.setPieces.push({
    kind: 'voiceScreen',
    position: vec(x + Math.sin(yaw) * out_, y, z + Math.cos(yaw) * out_),
    yaw,
    size: { w, h: w / 3.2 },
  });
}
/** Balustrada z modułów 2, 1,5 i 1 m bez przerw i zakładek; reszta idzie w skalę do ok. 7%. */
function rail(k, axis, at, a, b, y) {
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
  const parts = [
    ...Array(two).fill(['run31_rail', 2]),
    ...Array(mid).fill(['run31_rail_15', 1.5]),
    ...Array(one).fill(['run31_rail_10', 1]),
  ];
  for (const [model, w] of parts) {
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
  box(
    k,
    axis === 'x' ? (a + b) / 2 : at,
    y + 0.55,
    axis === 'x' ? at : (a + b) / 2,
    axis === 'x' ? span : 0.1,
    1.1,
    axis === 'x' ? 0.1 : span,
    'metal',
    hidden,
  );
}
/** Pierścień obróconych brył wokół rdzenia. */
function around(k, n, radius, y0, y1, thick, material, opts) {
  for (let i = 0; i < n; i++) {
    const a = (2 * PI * (i + 0.5)) / n;
    k.arena.block({
      size: vec(2 * radius * Math.tan(PI / n) + 0.02, y1 - y0, thick),
      position: vec(
        CORE.x + radius * Math.sin(a),
        (y0 + y1) / 2,
        CORE.z + radius * Math.cos(a),
      ),
      rotation: vec(0, a, 0),
      material,
      ...opts,
    });
  }
}
/** Skręcony mebel z ciałem z kilku brył [x0, x1, y0, y1, z0, z1] w układzie modelu. */
function solidParts(k, model, x, y, z, yaw, parts, scale) {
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
/** Pęk przewodów promieniście od rdzenia: `deg` od południa ku wschodowi, `r` odległość środka. */
function trunk(k, m, deg, r, y = 0) {
  const a = (deg * PI) / 180;
  m.put(
    'run31_trunk',
    CORE.x + r * Math.sin(a),
    CORE.z + r * Math.cos(a),
    a - Q,
    y,
  );
}
function glaze(k, o) {
  const lo = o.y + o.sill,
    hi = o.y + o.h,
    w = o.w;
  const g = (c, y, len, h, d, mat) => box(k, c, y, o.at, len, h, d, mat, still);
  g(o.c, (lo + hi) / 2, w - 0.04, hi - lo, 0.05, 'glass_clear');
  const bays = Math.round(w / 2);
  for (let i = 1; i < bays; i++)
    g(o.c - w / 2 + (w * i) / bays, (lo + hi) / 2, 0.07, hi - lo, 0.14, GRAPH);
}

/* ───────────── bryła ───────────── */

const GALLERY = [
  [-15.85, -13.6, -13.85, 15.85],
  [13.6, 15.85, -13.85, 15.85],
  [-13.6, 13.6, 13.6, 15.85],
  [-13.6, 13.6, -13.85, -11.6],
];
/** Pomost wokół rdzenia, otwarty od południa: wejście widzi cały rdzeń. */
const CATWALK = [
  [-7.4, -5.6, -6.4, 3],
  [5.6, 7.4, -6.4, 3],
  [-5.6, 5.6, -6.4, -4.6],
  [-13.6, -7.4, 0.1, 1.9],
  [7.4, 13.6, 0.1, 1.9],
  [-0.9, 0.9, -11.6, -6.4],
];

function shell(k, m) {
  m.slabs({
    holes: {
      hall: WELL,
      service: [HOLE_W],
      cool: [HOLE_E],
      'cables^': [HOLE_W],
      'chill^': [HOLE_E],
      'pit^': WELL,
    },
  });
  m.walls();
  for (const [x0, x1, z0, z1] of GALLERY) {
    k.solid(R(x0, x1, z0, z1), UP - 0.38, UP, DECK, { walkable: true });
    m.ceiling([x0 - 0.02, x1 + 0.02, z0 - 0.02, z1 + 0.02], 3.58, CEIL);
  }
  for (const [x0, x1, z0, z1] of CATWALK)
    k.solid(R(x0, x1, z0, z1), UP - 0.24, UP, DECK, { walkable: true });
  // Czoła galerii i pomostów: grafitowa belka z ochrowym pasem i świetlną listwą od spodu.
  const lip = (axis, at, a, b, high, s) => {
    const c = (a + b) / 2,
      len = b - a;
    const put = (off, y, d, h, mat) =>
      axis === 'x'
        ? box(k, c, y, at + s * off, len, h, d, mat, still)
        : box(k, at + s * off, y, c, d, h, len, mat, still);
    put(0.03, UP - high / 2, 0.06, high + 0.06, GRAPH);
    put(0.065, UP - 0.07, 0.02, 0.07, OCHRE);
    put(0.02, UP - high - 0.05, 0.08, 0.04, 'light_white');
  };
  // Przerwy na ostatni stopień schodów.
  lip('z', -13.6, -11.54, 3.68, 0.38, 1);
  lip('z', -13.6, 5.52, 13.54, 0.38, 1);
  lip('z', 13.6, -11.54, -3.62, 0.38, -1);
  lip('z', 13.6, -1.78, 13.54, 0.38, -1);
  lip('x', 13.6, -13.6, 13.6, 0.38, -1);
  lip('x', -11.6, -13.6, 13.6, 0.38, 1);
  lip('z', -5.6, -4.6, 3, 0.24, 1);
  lip('z', 5.6, -4.6, 3, 0.24, -1);
  lip('x', -4.6, -5.6, 5.6, 0.24, 1);
  k.deco('run31_roof', 0, TOP, 1, 0);
  // Połacie i strop świetlika zatrzymują też gracza skaczącego z galerii.
  const pitch = Math.atan2(3, 7),
    run = Math.hypot(3, 7);
  for (const side of [-1, 1])
    k.arena.block({
      size: vec(run, 0.5, 30.3),
      position: vec(
        side * (12.5 + 0.25 * Math.sin(pitch)),
        TOP + 1.5 + 0.25 * Math.cos(pitch),
        1,
      ),
      rotation: vec(0, 0, -side * pitch),
      material: 'metal',
      ...hidden,
    });
  k.solid(R(-9.1, 9.1, -14.15, 16.15), TOP + 3.05, TOP + 3.6, 'metal', hidden);
  for (const r of [
    R(-28.15, -16.15, -14.13, 16.13),
    R(-8.13, 8.13, 16.15, 24.13),
    R(16.15, 28.13, -0.13, 16.13),
  ])
    k.solid(r, TOP - 0.36, TOP, 'roof_tar', { ceiling: true, walkable: false });
  for (const [x0, x1, z0, z1] of [
    [16.1, 28.2, -0.2, 0.2],
    [27.8, 28.2, 0.2, 16.2],
  ])
    k.solid(R(x0, x1, z0, z1), TOP, TOP + 0.35, IVORY, still);
  // Lica wnętrz.
  const tech = [
      'run31_wall_panel',
      'run31_wall_duct',
      'run31_wall_rib',
      'run31_wall_screen',
      'run31_wall_rib',
    ],
    people = ['run31_wall_office_shelf', 'run31_wall_office_cork'];
  m.clad('gate', ['run31_wall_rib', 'run31_wall_panel']);
  m.clad('hall', tech);
  m.clad('gallery', ['run31_wall_rib', 'run31_wall_duct', 'run31_wall_panel'], {
    h: 4,
    depth: 0.29,
  });
  m.clad('label', people, { depth: 0.32 });
  m.clad('service', ['run31_wall_duct', 'run31_wall_panel'], {
    salt: 1,
    depth: 0.29,
  });
  m.clad('cool', ['run31_wall_panel', 'run31_wall_duct', 'run31_wall_rib'], {
    h: 4,
  });
  m.clad('coolTop', ['run31_wall_rib', 'run31_wall_panel']);
  m.clad('power', ['run31_wall_duct', 'run31_wall_rib'], { depth: 0.29 });
  m.clad('ops', ['run31_wall_office_cork', 'run31_wall_office_shelf'], {
    plain: 's',
    depth: 0.32,
  });
  m.clad('tapes', people, { salt: 1, depth: 0.32 });
  m.clad('social', people, { depth: 0.32 });
  const BASE = 'run31_wall_base';
  for (const id of ['pit', 'cables', 'chill'])
    m.clad(id, [BASE, BASE, `${BASE}_sign`, BASE], { h: 4 });
  for (const o of OPENINGS.filter((q) => q.glass)) glaze(k, o);
  // Elewacje widoczne z podwórza i z tarasu.
  const face = ['run31_ext_flute', 'run31_ext_louvre'];
  m.outer('x', -14, -28, 28, -0.02, 4, face, -1);
  m.outer('x', -14, -28, 16, UP, 4, face, -1, { salt: 1 });
  m.outer('z', 16, -13.85, -0.15, UP, 4, face, 1);
  m.outer('x', 0, 16.15, 28, UP, 4, face, -1);
  k.rainShelters.push(
    { position: vec(0, 5.8, 1), size: vec(32.4, 11.9, 30.4) },
    { position: vec(-22, 3.9, 1), size: vec(12.4, 8.4, 30.4) },
    { position: vec(0, 3.9, 20), size: vec(16.4, 8.4, 8.4) },
    { position: vec(22, 3.9, 8), size: vec(12.4, 8.4, 16.4) },
    { position: vec(22, 1.9, -7), size: vec(12.4, 3.8, 14.4) },
    { position: vec(0, -2.5, 1), size: vec(56.4, 4, 30.4) },
  );
}

/* ───────────── rdzeń ───────────── */

const HALL_VIEW = { x0: -19, x1: 19, z0: -17, z1: 26, y0: -1.6, y1: 14 };

function core(k) {
  k.deco('run31_core', CORE.x, 0, CORE.z, 0);
  // Ciało: ośmiokąty z czterech brył, w studni węższe jak żebra; pociski liczą się z siatki modelu.
  for (const [r, y0, y1] of [
    [3.3, LOW, LOW + 0.5],
    [2.6, LOW + 0.5, -0.5],
    [CORE.body, -0.5, 5.12],
    [2.78, 5.12, 10],
    [CORE.body, 10, 11],
  ])
    for (let i = 0; i < 4; i++)
      k.arena.block({
        size: vec(2 * r * Math.cos(PI / 8), y1 - y0, 2 * r * Math.sin(PI / 8)),
        position: vec(CORE.x, (y0 + y1) / 2, CORE.z),
        rotation: vec(0, (PI / 4) * i, 0),
        material: 'metal',
        ...hidden,
      });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      box(
        k,
        CORE.x + sx * 2.33,
        LOW + 2.2,
        CORE.z + sz * 2.33,
        0.3,
        3.4,
        0.3,
        'metal',
        hidden,
      );
  k.deco('run31_kerb', CORE.x, 0, CORE.z, 0);
  k.arena.qaIgnore(
    'overlap',
    'run31_kerb',
    { x: CORE.x, z: CORE.z },
    'cembrowina to pierścień, rdzeń stoi w jej pustym środku',
  );
  around(k, 16, CORE.rail, 0, 1.15, 0.5, 'metal', hidden);
  // Pierścienie słów: na dole wolno, na górze szybciej; tekst płynie jak na pasku informacyjnym.
  for (const [model, y, periodS] of [
    ['run31_ring_c', -1.02, -64],
    ['run31_ring_a', 1.95, -46],
    ['run31_ring_b', 8.18, -58],
    ['run31_ring_d', 9.9, -38],
  ])
    k.setPieces.push({
      kind: 'spinner',
      blocksBullets: true,
      model,
      position: vec(CORE.x, y, CORE.z),
      axis: 'y',
      periodS,
    });
  // Twarz na cztery strony.
  for (const yaw of [0, Q, PI, -Q])
    voicePane(k, CORE.x, 5.78, CORE.z, yaw, 2.385, 3.9);
  for (const [x, z, c] of [
    [0, 6.4, COLOR.violet],
    [0, -3.4, COLOR.violet],
    [-5.3, 1, COLOR.amber],
    [5.3, 1, COLOR.amber],
  ])
    k.light(x, z < 0 ? 1.3 : 2.1, z, c, 26, 10, {
      floorY: 0,
      visibleFrom: HALL_VIEW,
      priority: z === 1 ? 1.5 : 3.5,
    });
  for (const s of [-1, 1])
    k.light(0, 7.6, CORE.z + s * 8.2, WARM, 88, 20, {
      floorY: 0,
      priority: 6,
      visibleFrom: HALL_VIEW,
    });
}

/* ───────────── wejście ───────────── */

function gate(k, m) {
  for (const x of [-0.5, 1.5]) m.put('run31_scanner', x, 16.9, 0);
  // Lewe przejście zamyka donica, prawe jest wolne dla wózków.
  m.put('off_office_planter', -2.9, 16.9, 0);
  m.put('run31_desk', 5.1, 19.6, 0);
  m.put('off_office_chair', 5.3, 18.5, -0.3);
  solidParts(k, 'run31_kiosk', -4.6, 0, 19.2, 0.5, [
    [-0.62, 0.62, 0, 1.15, -0.5, 0.5],
    [-0.5, 0.5, 1.15, 2.36, -0.5, 0.1],
  ]);
  m.against('gate', 'w', 21.8, 'run31_seats');
  m.against('gate', 'e', 22.6, 'off_office_planter');
  voice(k, m, 'gate', 'w', 18.6, 2.35, 0.9);
  m.art('gate', 'e', 21.2, 2, 'run31_welcome', 1.05, 1.4);
  m.art('gate', 's', -3.4, 2, 'run31_plan', 1.6, 1.2);
  m.art('gate', 's', 3.4, 2, 'run31_rules', 1.05, 1.4);
  lamp(k, 'gate', -4, 20.4, Q, WARM, 24, 10);
  lamp(k, 'gate', 4, 20.4, Q, WARM, 24, 10);
  lit(k, 'gate', 0, 2.2, 17.4, COLOR.green, 9, 6);
  m.npc('terminalGuard', 6.7, 18.2, 2.4, 'cowering');
}

/* ───────────── hala ───────────── */

/** Rząd szaf: `list` = [położenie wzdłuż osi, model]; `yaw` kierunek czoła. */
function row(k, m, axis, at, yaw, list) {
  for (const [c, kind] of list)
    m.put(
      `run31_rack_${kind}`,
      axis === 'x' ? c : at,
      axis === 'x' ? at : c,
      yaw,
    );
}

function hall(k, m) {
  const flight = {
    material: DECK,
    side: WALL,
    nose: OCHRE,
    base: 0,
    rails: [-1, 1],
    railMaterial: OCHRE,
  };
  m.flight(vec(-7, 0, 4.6), vec(-13.6, UP, 4.6), 1.8, flight);
  m.flight(vec(7, 0, -2.7), vec(13.6, UP, -2.7), 1.8, flight);
  // Filary galerii.
  for (const [x, z] of [
    [-13.85, 13.85],
    [-13.85, 7.2],
    [-13.85, -2.4],
    [-13.85, -11.85],
    [13.85, 13.85],
    [13.85, 6],
    [13.85, 0.6],
    [13.85, -11.85],
    [-9.4, 13.85],
    [-4.7, 13.85],
    [4.7, 13.85],
    [9.4, 13.85],
    [-9, -11.85],
    [-3.6, -11.85],
    [3.6, -11.85],
    [9, -11.85],
  ])
    m.put('run31_column', x, z);
  // Słupy pomostu przy rdzeniu.
  for (const [x, z] of [
    [-7.25, 2.75],
    [7.25, 2.75],
    [-7.25, -5],
    [7.25, -6.2],
  ]) {
    box(k, x, 1.88, z, 0.22, 3.76, 0.22, IVORY, still);
    box(k, x, 0.1, z, 0.44, 0.2, 0.44, GRAPH, still);
  }

  // 1 · RZECZOWNIKI (południowy wschód): zabudowany gorący korytarz między plecami szaf.
  row(k, m, 'z', 8.7, -Q, [
    [6.1, 'blade'],
    [7.3, 'memory'],
    [9.9, 'tall'],
    [11.1, 'blade'],
    [12.3, 'net'],
  ]);
  row(k, m, 'z', 11.9, Q, [
    [6.1, 'memory'],
    [7.3, 'tall'],
    [9.9, 'blade'],
    [11.1, 'memory'],
    [12.3, 'blade'],
  ]);
  k.deco('run31_aisle_1', 10.3, 0, 13.04, 0);
  k.deco('run31_aisle_1', 10.3, 0, 5.36, 0);
  for (const z of [6.1, 7.3, 9.9, 11.1, 12.3])
    k.deco('run31_aisle_roof', 10.3, 2.34, z, 0);
  k.fx('steam', 10.3, 0.1, 6.8, 0.6);
  k.fx('steam', 10.3, 0.1, 11.6, 0.6);

  // 2 · CZASOWNIKI (północny wschód): wysokie szafy, zimny korytarz między czołami.
  row(k, m, 'x', -5.9, PI, [
    [4.9, 'tall'],
    [6.1, 'blade'],
    [8.7, 'net'],
    [9.9, 'tall'],
    [11.1, 'memory'],
  ]);
  row(k, m, 'x', -9.1, 0, [
    [4.9, 'memory'],
    [6.1, 'tall'],
    [8.7, 'tall'],
    [9.9, 'blade'],
    [11.1, 'tall'],
  ]);
  k.deco('run31_aisle_2', 4.16, 0, -7.5, -Q);
  k.deco('run31_aisle_2', 11.84, 0, -7.5, Q);

  // 3 · PRZYMIOTNIKI (północny zachód): regały dysków i robot, który je wymienia.
  for (const [z, yaw] of [
    [-5.9, PI],
    [-9.1, 0],
  ])
    row(
      k,
      m,
      'x',
      z,
      yaw,
      [-11.8, -10.6, -9.4, -7, -5.8, -4.6].map((x) => [x, 'disk']),
    );
  k.deco('run31_robot_rail', -8.2, 0, -7.5, 0);
  k.setPieces.push({
    kind: 'shuttle',
    model: 'run31_robot',
    position: vec(-11.6, 2.81, -7.5),
    to: vec(-4.8, 2.81, -7.5),
    periodS: 26,
    stops: 4,
    holdShare: 0.45,
  });
  k.deco('run31_aisle_3', -3.86, 0, -7.5, Q);
  k.deco('run31_aisle_3', -12.54, 0, -7.5, -Q);

  // 4 · WYKRZYKNIKI (południowy zachód): kwartał w serwisie, dziury po szafach, zdjęte płyty.
  row(k, m, 'z', -8.7, Q, [
    [7.4, 'open'],
    [11.2, 'net'],
    [12.4, 'empty'],
  ]);
  row(k, m, 'z', -11.9, Q, [
    [7.2, 'empty'],
    [8.4, 'blade'],
    [12.3, 'dead'],
  ]);
  k.deco('run31_aisle_4', -10.3, 0, 13.16, 0);
  k.deco('run31_tile_lift', -10.4, 0.004, 9.9, 0.3);
  m.put('run31_cart', -8.6, 9.4, Q + 0.3);
  m.put('run31_crate', -12.1, 10.4, 0.2);
  k.fx('sparks', -8.2, 1.2, 7.4, 0.25);

  // Korzenie rdzenia: osłony do pasa na placu i w przejściach.
  trunk(k, m, 26, 8.9);
  trunk(k, m, -26, 8.9);
  trunk(k, m, 84, 9.2);
  trunk(k, m, -96, 9.4);
  trunk(k, m, 174, 9.6);
  // Plakaty na ślepych bokach schodów pod podestami.
  m.print('run31_welcome', 13.64, 1.95, -2.7, 1.05, 1.4, Q, {
    folder: 'posters',
    opacity: 1,
  });
  m.print('run31_employee', -13.64, 1.95, 4.6, 1.05, 1.4, -Q, {
    folder: 'posters',
    opacity: 1,
  });
  m.put('run31_cart', 2.6, 13, 0.2);
  m.put('run31_crate', -5.4, 12.6, 0.1);
  m.put('run31_crate', 13.2, 3.2, Q);
  m.put('trm_crate_secure', -2.6, -12.8, 0);
  m.against('hall', 's', 13, 'run31_ups');
  m.against('hall', 's', 11.2, 'run31_ups');
  m.against('hall', 'n', 12.6, 'run31_switchgear');
  m.against('hall', 'n', -12.8, 'run31_battery');
  m.against('hall', 'w', -11, 'run31_shelf');
  // Koryta wzdłuż zewnętrznych boków rzędów, poza wysokimi szafami.
  const tray = (x, z, yaw) =>
    solidParts(k, 'run31_tray', x, 3.12, z, yaw, [
      [-1.5, 1.5, 0, 0.16, -0.3, 0.3],
    ]);
  for (const x of [5.55, 8.56, 11.57]) tray(x, -10.3, 0);
  for (const z of [6.25, 9.26, 12.27]) tray(13, z, Q);
  m.sign('hall', 'w', 9.5, 3.16, 'run31_sign_ocen', 1.6, 0.6, '#ffffff', 0.05);
  m.sign(
    'hall',
    'w',
    -4.5,
    3.16,
    'run31_sign_serwis',
    1.6,
    0.6,
    '#ffffff',
    0.05,
  );
  m.sign('hall', 'e', 9, 3.16, 'run31_sign_olej', 1.6, 0.6, '#ffffff', 0.05);
  m.sign('hall', 'e', -8.5, 3.16, 'run31_sign_prad', 1.6, 0.6, '#ffffff', 0.05);
  // Barwne światło każdego kwartału: ważne tylko dla gracza, który stoi w nim albo tuż obok.
  const quarter = (x, z, color, power, x0, x1, z0, z1) =>
    lit(k, 'hall', x, 2.2, z, color, power, 8, {
      priority: 5.5,
      visibleFrom: { x0, x1, z0, z1, y0: -1.6, y1: 3.9 },
    });
  quarter(10.3, 9.2, COLOR.amber, 16, 6, 16, 3, 18);
  quarter(7.8, -7.5, COLOR.blue, 24, 0, 16, -12, -3);
  quarter(-8.2, -7.5, COLOR.violet, 20, -16, 0, -12, -3);
  quarter(-10.3, 9.6, WARM, 18, -16, -5, 3, 18);
  // Pod galerią świecą lampy pobliskiego pasa; z drugiego końca hali nie zabierają miejsca w puli.
  const under = (x, z, area, power = 26) =>
    lit(k, 'hall', x, 2.1, z, WARM, power, 9, {
      priority: 5,
      visibleFrom: { ...area, y0: -1.6, y1: 3.9 },
    });
  const west = { x0: -19, x1: -8, z0: -16, z1: 18 },
    east = { x0: 8, x1: 19, z0: -16, z1: 18 };
  under(0, 14.4, { x0: -12, x1: 12, z0: 9, z1: 26 });
  under(0, -12.6, { x0: -12, x1: 12, z0: -24, z1: -7 });
  under(14.6, 4, east);
  under(14.6, -9, east);
  under(-14.6, 0, west);
  under(-14.6, -9.6, west);
  under(-14.6, 9.4, west);
  for (const [x, z] of [
    [0, 14.8],
    [0, -12.8],
    [-14.8, 0],
    [14.8, 4],
    [14.8, -9],
    [-14.8, -9.6],
    [-14.8, 9.4],
  ])
    k.deco('run31_lamp', x, 3.56, z, Math.abs(x) > 10 ? Q : 0);
  // Pasy pod galerią, gdzie światła puli nie sięgają z drugiego końca hali.
  for (const [x, z] of [
    [-7, 14.8],
    [7, 14.8],
    [-6.4, -12.9],
    [6.4, -12.9],
    [-11.2, -13],
    [11, -13],
    [14.8, 11],
    [14.8, -3.4],
    [-14.8, 5],
    [-14.8, -5],
    [14.8, 14.4],
    [-14.8, 14.4],
  ]) {
    const side = Math.abs(x) > 12;
    k.deco('run31_lamp', x, 3.56, z, side ? Q : 0);
    glow(k, 'hall', x, z, side ? Q : 0, 4.2, 0.24, false);
  }
}

/* ───────────── Dział Ocen ───────────── */

function label(k, m) {
  const kinds = ['a', 'b', 'c'];
  let n = 0;
  for (const [z, yaw] of [
    [5.4, 0],
    [12.6, PI],
  ])
    for (const x of [-26.2, -24.5, -19.6, -17.9]) {
      m.put(`run31_askdesk_${kinds[n % 3]}`, x, z, yaw);
      const side = yaw ? -1 : 1;
      if (n !== 2 && n !== 5)
        m.put(
          'off_office_chair',
          x + 0.1,
          z + side * 1.05,
          yaw + PI + 0.3 * (n % 3),
        );
      n++;
    }
  k.deco('run31_norm', -22, 3.58, 9, Q);
  m.put('off_office_printer', -22, 14.9, PI);
  m.against('label', 'w', 14.86, 'run31_shelf');
  m.against('label', 'w', 9, 'run31_seats');
  m.art('label', 'n', -26.2, 2.05, 'run31_employee', 1.05, 1.4);
  m.art('label', 's', -18.4, 2.05, 'run31_welcome', 1.05, 1.4);
  voice(k, m, 'label', 'w', 9, 2.5, 0.8);
  for (const x of [-25.4, -18.8])
    for (const z of [6.4, 11.4]) lamp(k, 'label', x, z, 0, WARM, 20, 9);
  lit(k, 'label', -22, 2.2, 9, COLOR.amber, 10, 6);
  m.npc('cmdClerk', -23.3, 7.1, -2.5, undefined);
  m.npc('cmdClerk', -20.8, 10.7, 0.7, undefined);
}

/* ───────────── serwis ───────────── */

/** Schody do piwnicy: otwór z poręczami, `up` strona dolnego końca. */
function stairwell(k, m, hole, from, to, sides) {
  m.flight(from, to, 1.7, {
    material: DECK,
    side: CONC,
    nose: OCHRE,
    base: LOW,
  });
  for (const [axis, at, a, b] of sides) rail(k, axis, at, a, b, 0);
}

function service(k, m) {
  stairwell(k, m, HOLE_W, vec(-19.5, LOW, -12.92), vec(-26.2, 0, -12.92), [
    ['x', -11.95, -26.2, -19.25],
    ['z', -19.25, -13.8, -11.95],
  ]);
  m.against('service', 'w', -8.6, 'run31_workbench');
  m.against('service', 'w', -5, 'run31_workbench');
  m.against('service', 's', -26, 'run31_shelf');
  m.against('service', 's', -24.2, 'run31_shelf');
  m.against('service', 's', -18.4, 'run31_shredder');
  m.against('service', 'e', -1.4, 'run31_shelf');
  m.against('service', 'e', -9, 'kz_tool_wall', { y: 0.4, collide: false });
  // Szafa na stole operacyjnym pośrodku i rusztowanie części.
  m.put('run31_rack_open', -22.6, -5.4, 0);
  m.put('run31_cart', -21, -3.6, 0.7);
  m.put('run31_rack_empty', -23.9, -5.5, 0);
  // Wyspa regałów z częściami i skrzynie na wymianę.
  m.put('run31_shelf', -20.4, -8.55, 0);
  m.put('run31_shelf', -20.4, -9.05, PI);
  m.put('run31_crate', -17.4, -10.4, 0.1);
  m.put('run31_rack_dead', -25.4, 0.2, Q);
  m.put('kz_ladder', -16.6, -11.6, -Q);
  m.put('off_office_chair', -26, -8.4, 0.9);
  k.deco('kz_floor_cables', -21.4, 0.004, -7.6, 0.2);
  // Podłoga warsztatu: mata pod szafą, rozebrany serwer na płachcie, obrys po wyjętej szafie, wciągnik.
  floorPrint(k, 'mata', -23, 0, -4.4, 4.4, 3.3);
  floorPrint(k, 'czesci', -18.6, 0, -1.9, 3, 2.1, 0.12);
  floorPrint(k, 'obrys', -17.6, 0, -8.2, 1.5, 1.5);
  floorPrint(k, 'obrys', -26.4, 0, -11, 1.4, 1.4, Q);
  m.put('run31_hoist', -18.4, -6.5, 0.2);
  m.put('trm_tool_cart', -20.5, -1.4, 0.5);
  glow(k, 'service', -25.4, -10.6, 0, 4.6, 0.32);
  glow(k, 'service', -17.7, -9.4, Q, 4.2, 0.3);
  glow(k, 'service', -25.4, 0.4, 0, 4, 0.22, false);
  voice(k, m, 'service', 'n', -23, 2.5, 0.8);
  lamp(k, 'service', -25.8, -6.4, Q, WARM, 27, 10);
  lamp(k, 'service', -19.2, -4.2, Q, WARM, 24, 10);
  lamp(k, 'service', -20.8, 0, 0, COOL, 13, 8.5);
  lit(k, 'service', -23, 1.4, -12.6, COLOR.violet, 12, 6);
  m.npc('blmMechanic', -25.9, -4.8, Q, 'cowering');
  m.npc('cmdOperator', -17.2, -0.2, -2.2, 'dead');
}

/* ───────────── chłodzenie ───────────── */

function cool(k, m) {
  stairwell(k, m, HOLE_E, vec(24.7, LOW, 14.92), vec(18, 0, 14.92), [
    ['x', 13.95, 18, 24.95],
    ['z', 24.95, 13.95, 15.8],
  ]);
  m.put('run31_tank_open', 20.4, 4.4, -Q);
  m.put('run31_tank', 24.4, 4.4, Q);
  m.put('run31_tank', 20.4, 7, -Q);
  m.put('run31_tank_open', 24.4, 7, Q);
  m.put('run31_tank_open', 21, 11.8, PI);
  m.put('run31_exchanger', 24.6, 11.6, 0);
  m.put('run31_pump', 27, 13.4, Q);
  m.against('cool', 'w', 4, 'run31_exchanger');
  // Pomost: podkowa od galerii do tarasu.
  k.solid(R(16.15, 18.3, 0.15, 15.85), UP - 0.24, UP, DECK, { walkable: true });
  k.solid(R(18.3, 27.85, 0.15, 2.3), UP - 0.24, UP, DECK, { walkable: true });
  m.flight(vec(26.9, 0, 9.3), vec(26.9, UP, 2.3), 1.7, {
    material: DECK,
    side: WALL,
    nose: OCHRE,
    base: 0,
    rails: [-1],
    railMaterial: OCHRE,
  });
  rail(k, 'z', 18.25, 2.3, 15.8, UP);
  rail(k, 'x', 2.25, 18.3, 26, UP);
  for (const [x, z] of [
    [18.1, 7.6],
    [18.1, 2.1],
    [25.8, 2.1],
  ])
    box(k, x, 1.88, z, 0.2, 3.76, 0.2, IVORY, still);
  m.art('coolTop', 'w', 13.4, 1.9, 'run31_plan', 1.6, 1.2);
  m.sign('coolTop', 'e', 9, 2.6, 'run31_sign_olej', 2.6, 0.98, '#ffffff', 0.05);
  voice(k, m, 'cool', 'e', 11.8, 2.6, 0.8);
  // Magistrala pod stropem.
  for (const x of [20, 24]) k.deco('trm_duct', x, 7.58, 8, 0);
  const view = { x0: 13, x1: 31, z0: -1.5, z1: 19, y0: -1.6, y1: 14 };
  const L = (x, y, z, c, p, r, o) =>
    k.light(x, y, z, c, p, r, { floorY: 0, visibleFrom: view, ...o });
  L(22.4, 6.4, 6, COOL, 46, 14, { priority: 3 });
  L(22.4, 1.6, 5.7, COLOR.green, 13, 7, { priority: 2 });
  L(21, 1.7, 10.4, COLOR.green, 16, 6.5);
  L(26, 2.6, 12.4, WARM, 16, 7.5);
  L(17.2, 2.6, 9, WARM, 12, 6);
  for (const x of [20, 24]) k.deco('run31_lamp', x, 7.58, 5, 0);
  for (const [x, z] of [
    [20.4, 4.4],
    [24.4, 7],
    [21, 11.8],
  ])
    k.fx('steam', x, 1.1, z, 0.5);
}

/* ───────────── zasilanie ───────────── */

function power(k, m) {
  for (const x of [17.4, 18.62, 19.84]) m.against('power', 'n', x, 'run31_ups');
  m.against('power', 'w', -3.6, 'run31_switchgear');
  m.put('run31_transformer', 26.2, -4, -Q);
  m.put('run31_transformer', 26.2, -8.2, -Q);
  // Dwie wyspy baterii, każda z czterech regałów plecami do siebie.
  for (const z of [-3.3, -4.95, -8.4, -10.05]) {
    m.put('run31_battery', 21, z, -Q);
    m.put('run31_battery', 21.72, z, Q);
  }
  m.put('run31_crate', 24.4, -1.6, 0.2);
  m.put('run31_cart', 23.6, -6.6, 1.1);
  m.put('run31_crate', 18.4, -6.2, 0.2);
  m.against('power', 'e', -11.8, 'run31_shelf');
  // Pola napięcia wokół baterii i transformatorów z ostrzeżeniem od strony obu wejść.
  for (const z of [-4.12, -9.22]) floorPrint(k, 'wolty', 21.36, 0, z, 2.7, 4.6);
  for (const z of [-4, -8.2]) floorPrint(k, 'wolty', 26.2, 0, z, 2.1, 3.1);
  floorPrint(k, 'wolty_napis', 18.7, 0, -2.6, 2.6, 0.65);
  floorPrint(k, 'wolty_napis', 24.1, 0, -9.4, 2.6, 0.65, Q);
  floorPrint(k, 'wolty_napis', 18.4, 0, -9, 2.6, 0.65, -Q);
  k.deco('kz_floor_cables', 24, 0.004, -10.7, 0.06, 0.55);
  m.put('trm_tool_cart', 18.2, -11.4, 0.7);
  glow(k, 'power', 18.8, -7.4, Q, 4.4, 0.22, false);
  glow(k, 'power', 26.6, -11, Q, 4.2, 0.28);
  glow(k, 'power', 26.6, -1.6, 0, 3.8, 0.24, false);
  for (const z of [-3, -6, -9]) k.deco('run31_busbar', 23.8, 3, z, Q);
  for (const x of [18, 21]) k.deco('run31_busbar', x, 3, -11.6, 0);
  voice(k, m, 'power', 's', 18.8, 2.4, 0.8);
  lamp(k, 'power', 18.8, -4.6, Q, WARM, 25, 9.5);
  lamp(k, 'power', 18.8, -10.4, Q, WARM, 25, 9.5);
  lamp(k, 'power', 24.2, -11.4, 0, WARM, 22, 9);
  lit(k, 'power', 24.4, 2, -6, COLOR.amber, 20, 8.5, { priority: 4 });
  k.fx('sparks', 26.2, 2.2, -4, 0.25);
}

/* ───────────── galeria ───────────── */

function gallery(k, m) {
  // Poręcze: wewnętrzna krawędź galerii z przerwami na schody i mostki.
  const y = UP;
  rail(k, 'z', -13.55, 5.55, 13.6, y);
  rail(k, 'z', -13.55, 1.9, 3.65, y);
  rail(k, 'z', -13.55, -11.6, 0.1, y);
  rail(k, 'z', 13.55, 1.9, 13.6, y);
  rail(k, 'z', 13.55, -1.75, 0.1, y);
  rail(k, 'z', 13.55, -11.6, -3.65, y);
  rail(k, 'x', 13.55, -13.55, 13.55, y);
  rail(k, 'x', -11.55, -13.55, -0.9, y);
  rail(k, 'x', -11.55, 0.9, 13.55, y);
  for (const s of [-1, 1]) {
    // Mostki boczne i końcówki pomostu.
    rail(k, 'x', 0.15, ...(s < 0 ? [-13.5, -7.4] : [7.4, 13.5]), y);
    rail(k, 'x', 1.85, ...(s < 0 ? [-13.5, -7.4] : [7.4, 13.5]), y);
    rail(k, 'z', s * 7.35, 1.85, 3, y);
    rail(k, 'z', s * 7.35, -6.4, 0.15, y);
    rail(k, 'z', s * 5.65, -4.6, 3, y);
    rail(k, 'x', 2.95, ...(s < 0 ? [-7.35, -5.65] : [5.65, 7.35]), y);
    rail(k, 'x', -6.35, ...(s < 0 ? [-7.35, -0.9] : [0.9, 7.35]), y);
    rail(k, 'z', s * 0.85, -11.5, -6.35, y);
  }
  rail(k, 'x', -4.65, -5.65, 5.65, y);
  m.against('gallery', 'w', 12.6, 'run31_shelf');
  m.against('gallery', 'w', -10.6, 'run31_seats');
  m.against('gallery', 's', -11.6, 'run31_seats');
  m.against('gallery', 's', 11.6, 'run31_battery');
  m.against('gallery', 'n', 8, 'run31_ups');
  m.against('gallery', 'n', 6.7, 'run31_ups');
  m.against('gallery', 'n', -7, 'run31_shelf');
  m.against('gallery', 'e', 4, 'run31_shelf');
  m.put('run31_cart', -14.9, 1, 0.2, UP);
  m.put('run31_crate', 14.7, -9.6, Q, UP);
  m.put('run31_crate', -4, -13, 0, UP);
  // Wielki neon nad oknami sterowni i na szczycie północnym.
  k.neon('run31_sign_wieszcz', 0, 9.5, 15.78, 7.8, 2.6, PI, '#ffffff', 0.04);
  k.neon('run31_sign_wieszcz', 0, 9.5, -13.78, 7.8, 2.6, 0, '#ffffff', 0.04);
  m.sign(
    'gallery',
    's',
    6.2,
    3.18,
    'run31_sign_sterownia',
    1.7,
    0.64,
    '#ffffff',
    0.05,
  );
  m.sign(
    'gallery',
    'w',
    9,
    3.18,
    'run31_sign_tasmy',
    1.7,
    0.64,
    '#ffffff',
    0.05,
  );
  m.sign(
    'gallery',
    'w',
    -4.5,
    3.18,
    'run31_sign_kawa',
    1.7,
    0.64,
    '#ffffff',
    0.05,
  );
  m.art('gallery', 'e', -10.2, 1.95, 'run31_rules', 1.05, 1.4);
  m.art('gallery', 'n', 3, 1.95, 'run31_welcome', 1.05, 1.4);
  const G = (x, z, c, p) => lit(k, 'gallery', x, 2.7, z, c, p, 8.5);
  G(-14.6, 6, WARM, 15);
  G(-14.6, -8, COLOR.violet, 16);
  G(14.6, 6, WARM, 15);
  G(14.6, -8, COLOR.blue, 9);
  G(0, 14.6, WARM, 15);
  G(-6, -12.6, WARM, 14);
  G(7, -12.6, COLOR.green, 14);
}

/* ───────────── sterownia ───────────── */

function ops(k, m) {
  // Dwa pulpity patrzą na rdzeń, dwa na ścianę ekranów.
  for (const [x, z, yaw] of [
    [-2.3, 18, PI],
    [2.3, 18, PI],
    [-2.6, 21.2, 0],
    [2.6, 21.2, 0],
  ]) {
    m.put('run31_opsdesk', x, z, yaw, UP);
    const s = yaw ? 1 : -1;
    m.put('off_office_chair', x + 0.3, z + s * 0.95, yaw + 0.2, UP);
  }
  m.against('ops', 's', 0, 'run31_wallscreen', { y: 0.35, gap: 0.03 });
  box(k, 0, UP + 0.17, 23.7, 6.6, 0.34, 0.3, GRAPH, still);
  m.against('ops', 'w', 20.6, 'run31_reader');
  m.against('ops', 'e', 20.6, 'run31_rack_net');
  m.against('ops', 'e', 22.86, 'run31_shelf');
  m.against('ops', 'w', 22.8, 'kz_plant');
  m.art('ops', 's', -5.4, 2, 'run31_rules', 1.05, 1.4);
  m.art('ops', 's', 5.4, 2, 'run31_plan', 1.6, 1.2);
  voice(k, m, 'ops', 'n', 0, 3.28, 0.62);
  lamp(k, 'ops', -4, 19.8, Q, COOL, 24, 9.5, {
    priority: 7,
  });
  lamp(k, 'ops', 4, 19.8, Q, COOL, 24, 9.5, {
    priority: 7,
  });
  lit(k, 'ops', 0, 1.9, 22.4, COLOR.violet, 14, 6.5);
  m.npc('cmdOperator', -0.4, 20, 2.6, undefined, UP);
}

/* ───────────── taśmoteka ───────────── */

const NICHE = { x: -25.9, z: 13.4 };

function tapes(k, m) {
  const y = UP;
  const shelf = (x, z, yaw) => m.put('run31_tapes', x, z, yaw, y);
  for (const x of [-26, -24, -20, -18])
    for (const z of [4.6, 5.82, 7.04]) if (x < -21 || z < 7) shelf(x, z, Q);
  // Nisza Zbioru R za przesuwnym regałem: ściana z regałów i przesuwny fragment.
  for (const x of [-27.2, -23.4]) shelf(x, NICHE.z, 0);
  box(k, -24.35, y + 1.79, NICHE.z, 0.68, 3.58, 0.5, OFFICE, still);
  box(k, -22.62, y + 1.79, NICHE.z, 0.34, 3.58, 0.6, OFFICE, still);
  box(k, -25.17, y + 2.98, NICHE.z, 5.24, 1.16, 0.5, OFFICE, still);
  box(k, -22.62, y + 1.79, 14.78, 0.34, 3.58, 2.14, OFFICE, still);
  // Od strony taśmoteki ściana niszy wygląda jak zwykła zabudowa.
  m.print('run31_welcome', -22.43, y + 1.9, 14.9, 1.05, 1.4, Q, {
    folder: 'posters',
    opacity: 1,
  });
  m.against('tapes', 's', -26, 'run31_rcase', { gap: 0.1 });
  m.art('tapes', 's', -23.8, 1.9, 'run31_resonants', 1.6, 1.2, { gap: 0.05 });
  lit(k, 'tapes', -25.8, 2.4, 14.4, WARM, 9, 5);
  m.against('tapes', 's', -19.4, 'run31_reader');
  m.against('tapes', 's', -17.4, 'run31_shelf');
  m.put('run31_cart', -21.4, 10.6, 0.4, y);
  m.put('kz_armchair', -18, 11.6, -Q, y);
  m.put('kz_side_table', -18.2, 12.8, 0, y);
  m.put('run31_crate', -26.8, 9.6, 0.1, y);
  voice(k, m, 'tapes', 'n', -18.4, 2.45, 0.8);
  lamp(k, 'tapes', -22, 5.8, Q, WARM, 23, 9);
  lamp(k, 'tapes', -25, 10.6, 0, WARM, 21, 9);
  lamp(k, 'tapes', -19, 10.6, 0, WARM, 23, 9);
}

/* ───────────── socjalny ───────────── */

function social(k, m) {
  const y = UP;
  m.against('social', 'w', -9.6, 'run31_coffee');
  m.against('social', 'w', -7.4, 'run31_fridge');
  m.put('off_conference_table', -21.4, -8.6, Q, y);
  for (const [x, z, a] of [
    [-22.9, -9.8, -Q],
    [-22.9, -7.4, -Q],
    [-19.9, -9.4, Q],
    [-19.9, -7.2, Q],
  ])
    m.put('off_office_chair', x, z, a + 0.15, y);
  m.put('off_lounge_sofa', -26.9, -2, Q, y);
  m.put('off_lounge_sofa', -25.4, 0.94, PI, y);
  m.put('kz_side_table', -25.2, -1.2, 0.2, y);
  m.against('social', 'e', -11.4, 'kz_vending');
  m.against('social', 'e', -9.9, 'kz_vending');
  m.put('kz_billiard', -20.2, -1, 0.05, y);
  m.put('kz_net_arcade', -16.9, 1.2, -Q, y);
  // Środek sali: dywan pod kanapami, stół stołówkowy, zieleń i wózek z kawą.
  k.deco('kz_rug', -24.9, y, -0.9, 0);
  m.put('res_lounge_armchair', -22.9, -1.4, -Q - 0.3, y);
  m.put('brk_mess_table', -24.4, -5.2, 0.06, y);
  m.put('res_ficus_planter', -21.2, -4.5, 0.3, y);
  m.put('run31_cart', -18.6, -5.6, 0.5, y);
  m.put('off_office_planter', -17.4, -1.4, Q, y);
  m.art('social', 'e', -0.8, 2, 'run31_board', 2.6, 1.3, { frame: STEEL });
  m.art('social', 'w', -4.6, 2, 'run31_employee', 1.05, 1.4);
  voice(k, m, 'social', 's', -18.6, 2.6, 0.7);
  lamp(k, 'social', -21.4, -8.6, Q, WARM, 26, 10);
  lamp(k, 'social', -25.4, -2.2, 0, WARM, 22, 9);
  lamp(k, 'social', -18.6, -2.4, 0, WARM, 20, 9);
}
const STEEL = 'metal';

/* ───────────── studnia ───────────── */

function pit(k, m) {
  // Basen chłodziwa wokół stopy rdzenia.
  k.deco('run31_basin', CORE.x, LOW, CORE.z, 0);
  for (const rule of ['overlap', 'modelInModel'])
    k.arena.qaIgnore(
      rule,
      'run31_basin',
      { x: CORE.x, z: CORE.z },
      'niecka to pierścień, rdzeń stoi w jej pustym środku',
    );
  around(k, 16, CORE.pool, LOW, LOW + 0.5, 0.45, GRAPH, hidden);
  k.setPieces.push({
    kind: 'waterSurface',
    position: vec(CORE.x, LOW + 0.3, CORE.z),
    size: { x: 9, z: 9 },
    round: true,
    tint: '#6a3fe0',
    reflectBox: { min: vec(-8, LOW, -7), max: vec(8, 10, 9) },
  });
  for (const [x, z, yaw, model] of [
    [-5.7, 6.9, 0.8, 'run31_pump'],
    [6.4, -5.6, 0.75, 'run31_pump'],
    [6.3, 7.7, -0.8, 'run31_crate'],
    [-6.6, -5.6, 0.7, 'run31_crate'],
  ])
    m.put(model, x, z, yaw, LOW);
  m.put('run31_trunk', 0, -5.85, 0, LOW);
  for (const s of [-1, 1]) k.fx('steam', s * 4.1, LOW + 0.4, 3.4, 0.7);
  k.fx('steam', 0, LOW + 0.4, 5.2, 0.6);
  voice(k, m, 'pit', 's', 0, 2, 1);
  m.sign(
    'pit',
    'n',
    0,
    2.1,
    'run31_sign_studnia',
    2.4,
    0.9,
    '#ffffff',
    0.05,
    0.39,
  );
  for (const [x, z, c, p] of [
    [-6, 1, COLOR.violet, 20],
    [6, 1, COLOR.violet, 20],
    [0, 7, WARM, 18],
    [0, -5.4, WARM, 16],
  ])
    lit(k, 'pit', x, 2.4, z, c, p, 8);
}

/* ───────────── piwnice ───────────── */

function cables(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, LOW);
  for (const [x, z] of [
    [-24, -6],
    [-18, -6],
    [-12.4, -6],
    [-18, -1.4],
    [-12.4, -10.6],
  ]) {
    box(k, x, LOW + 2, z, 0.7, 4, 0.7, CONC, still);
    box(k, x, LOW + 0.6, z, 0.8, 1.2, 0.8, SAGE, still);
    box(k, x, LOW + 1.24, z, 0.84, 0.1, 0.84, OCHRE, still);
  }
  at('run31_trunk', -21, -5.2, 0);
  at('run31_trunk', -15.2, -6.9, 0);
  at('run31_trunk', -10.6, -8.2, Q);
  at('run31_trunk', -24.6, -2, Q);
  at('run31_trunk', -14.6, -2, 0.2);
  at('run31_rack_dead', -27.1, -8.4, Q);
  at('run31_rack_empty', -27.1, -7, Q);
  at('run31_battery', -20.6, 1.3, PI);
  at('run31_battery', -18.8, 1.3, PI);
  at('run31_crate', -16.4, -12.6, 0.1);
  at('run31_crate', -14.8, -12.4, -0.2);
  at('run31_ups', -22.6, -11.48, 0);
  at('run31_ups', -21.3, -11.48, 0);
  at('run31_cart', -20.9, -9.4, 0.7);
  at('run31_crate', -24.4, -10.4, 0.5);
  at('run31_rack_dead', -15.6, -9.8, 0.35);
  at('run31_tapes', -9, -12.9, 0);
  at('run31_tapes', -10.3, -12.9, 0);
  for (const x of [-25, -22, -19, -16, -13, -10])
    k.deco('run31_tray', x, LOW + 3.08, -3.8, 0);
  for (const x of [-16, -13, -10]) k.deco('run31_tray', x, LOW + 3.08, -9, 0);
  m.art('cables', 's', -11.6, 1.9, 'run31_rules', 0.9, 1.2);
  for (const [x, z, c, p] of [
    [-22, -9.6, WARM, 18],
    [-15.4, -4.2, WARM, 17],
    [-10.4, -3, COLOR.violet, 16],
    [-25.6, -3, COLOR.amber, 14],
    [-13, -12, WARM, 13],
  ])
    lampLow(k, 'cables', x, z, c, p);
  // Pas do studni rdzenia, ślady pracy i lampy w kątach.
  floorPrint(k, 'trasa', -17.4, LOW, -11.2, 4.2, 0.78);
  floorPrint(k, 'trasa', -10.4, LOW, -4.4, 4.2, 0.78);
  floorPrint(k, 'obrys', -24.8, LOW, -12.2, 1.5, 1.5);
  floorPrint(k, 'czesci', -22, LOW, -7.7, 2.8, 1.96, 0.25);
  k.decal('oil_stain', -19.4, LOW + 0.01, -3, 2.4, 1.6, 0.5, 'floor', 0.6);
  k.decal('crack_floor', -11.4, LOW + 0.01, -0.6, 3, 3, 1.1, 'floor', 0.5);
  for (const [x, z, yaw] of [
    [-26, -11.8, 0],
    [-9.4, -11, Q],
    [-9.6, 0.6, Q],
    [-20.4, 0.2, 0],
    [-26.4, -6.4, Q],
    [-16.6, -8.4, 0],
  ])
    glow(k, 'cables', x, z, yaw, 5, 0.26);
  k.fx('sparks', -21, LOW + 1, -5.2, 0.3);
}
function lampLow(k, id, x, z, c, p, yaw = 0) {
  k.deco('run31_lamp', x, LOW + 3.98, z, yaw);
  lit(k, id, x, 2.1, z, c, p * (c === WARM ? 1.7 : 1.25), 9);
}

function chill(k, m) {
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, LOW);
  at('run31_pump', 12.2, 5, 0);
  at('run31_pump', 12.2, 7, 0);
  at('run31_pump', 12.2, 12.6, 0);
  at('run31_exchanger', 17.4, 4.6, 0);
  at('run31_exchanger', 17.4, 7, 0);
  at('run31_pipes', 21.8, 5.4, 0);
  at('run31_pipes', 21.8, 9.6, 0);
  at('run31_pipes', 16.6, 11, Q);
  at('run31_exchanger', 26.6, 5.2, -Q);
  at('run31_exchanger', 26.6, 8, -Q);
  at('run31_crate', 9.6, 14.8, 0.1);
  m.against('chill', 'n', 25, 'run31_switchgear', { gap: 0.42 });
  for (const [x, z] of [
    [14.8, 9],
    [20, 7.4],
    [24.4, 10.6],
  ]) {
    box(k, x, LOW + 2, z, 0.7, 4, 0.7, CONC, still);
    box(k, x, LOW + 0.6, z, 0.8, 1.2, 0.8, SAGE, still);
    box(k, x, LOW + 1.24, z, 0.84, 0.1, 0.84, OCHRE, still);
  }
  k.setPieces.push({
    kind: 'waterSurface',
    position: vec(12.6, LOW + 0.012, 9.6),
    size: { x: 3, z: 2.2 },
    shoreM: 0.5,
    drips: [vec(12.3, 0, 9.6), vec(13.1, 0, 9.9)],
  });
  k.fx('drip', 12.3, LOW + 3.6, 9.6, 0.6);
  k.fx('steam', 17.4, LOW + 1.9, 7, 0.6);
  for (const [x, z, c, p] of [
    [12, 9, COLOR.green, 12],
    [17.6, 9.2, WARM, 18],
    [23.4, 7.4, COLOR.blue, 15],
    [21, 13, WARM, 15],
    [12, 14, WARM, 12],
  ])
    lampLow(k, 'chill', x, z, c, p);
  floorPrint(k, 'trasa', 20.4, LOW, 14.9, 4.2, 0.78, PI);
  floorPrint(k, 'trasa', 10.6, LOW, 3.6, 4.2, 0.78, PI);
  floorPrint(k, 'obrys', 23.8, LOW, 12.8, 1.5, 1.5, 0.1);
  k.decal('oil_stain', 19.4, LOW + 0.01, 10.6, 2.8, 1.9, 2.2, 'floor', 0.6);
  k.decal('oil_stain', 11, LOW + 0.01, 11.2, 2, 1.4, 0.4, 'floor', 0.5);
  k.decal('crack_floor', 14.6, LOW + 0.01, 3.4, 3, 3, 0.3, 'floor', 0.5);
  for (const [x, z, yaw] of [
    [9.6, 12, Q],
    [9.8, 5.6, Q],
    [16, 14.6, 0],
    [26.6, 11.4, Q],
    [20, 3.4, 0],
    [26.4, 3.4, 0],
  ])
    glow(k, 'chill', x, z, yaw, 5, 0.26);
}

/* ───────────── taras wież chłodu ───────────── */

function terrace(k, m) {
  k.solid(R(16.15, 28.13, -14.13, -0.15), UP - 0.38, UP, DECK, {
    walkable: true,
  });
  const parapet = (axis, at, a, b) => {
    const c = (a + b) / 2,
      len = b - a;
    const put = (y, h, d, mat) =>
      axis === 'x'
        ? box(k, c, y, at, len, h, d, mat, still)
        : box(k, at, y, c, d, h, len, mat, still);
    put(UP + 0.45, 0.9, 0.3, IVORY);
    put(UP + 0.94, 0.08, 0.38, OCHRE);
    m.edge(axis, at, a, b, UP + 0.98, SKY);
  };
  // Z wież i poręczy nie wchodzi się na dachy.
  m.edge('z', 16, -14.15, 0, TOP - 0.05, SKY);
  m.edge('x', 0, 16, 28.15, TOP - 0.05, SKY);
  parapet('z', 28, -14.15, -0.2);
  parapet('x', -14, 18.4, 27.84);
  const at = (model, x, z, yaw = 0) => m.put(model, x, z, yaw, UP);
  for (const [x, z, t] of [
    [24.6, -4, 2.2],
    [24.6, -9.6, 2.7],
  ]) {
    at('run31_tower', x, z);
    k.setPieces.push({
      kind: 'spinner',
      blocksBullets: true,
      model: 'run31_fan',
      position: vec(x, UP + 2.52, z),
      axis: 'y',
      periodS: t,
    });
    k.fx('steam', x, UP + 2.9, z, 1);
  }
  at('run31_exchanger', 19.6, -1.9, 0);
  at('run31_pipes', 20, -7, 0);
  at('run31_crate', 18, -10.4, 0.2);
  at('run31_pump', 21, -12.4, 0);
  for (const x of [17.4, 27]) {
    box(k, x, UP + 1.75, -13.5, 0.12, 3.5, 0.12, GRAPH, still);
    box(k, x, UP + 3.56, -12.5, 0.16, 0.12, 2.16, GRAPH, still);
    k.deco('run31_lamp', x, UP + 3.5, -12.4, Q);
  }
  out(k, 'terrace', 18.6, UP + 2.8, -11, WARM, 28, 11, UP);
  out(k, 'terrace', 21.4, UP + 2.4, -4.6, COLOR.violet, 26, 11, UP);
  out(k, 'terrace', 26.6, UP + 2.4, -12, COLOR.amber, 22, 9, UP);
  k.holo('run31_holo_oczy', 22, TOP + 3.4, 4, 9, 4.5, PI, '#ffffff');
  for (const x of [19.4, 24.6])
    box(k, x, TOP + 0.9, 4, 0.16, 1.8, 0.16, GRAPH, still);
}

/* ───────────── podwórze ───────────── */

function yard(k, m) {
  for (const [z0, z1, mat] of [
    [-26, -23.4, 'concrete'],
    [-23.4, -17, 'asphalt'],
    [-17, -14, 'concrete'],
  ])
    k.solid(R(-28, 28, z0, z1), -0.4, 0, mat, { walkable: true });
  // Zabudowa za murem: drzwi wyjścia w niższym skrzydle.
  const D = 1.3;
  for (const [a, b, h, y0 = 0] of [
    [-32, EXIT_X - D, 10],
    [EXIT_X - D, EXIT_X + D, 10, 3],
    [EXIT_X + D, 5, 7],
    [5, 18, 11],
    [18, 32, 6],
  ]) {
    k.solid(R(a, b, -30, -26.02), y0, h, 'facade', still);
    box(k, (a + b) / 2, h + 0.12, -27.9, b - a, 0.24, 4.3, GRAPH, still);
    if (!y0) box(k, (a + b) / 2, 0.4, -25.97, b - a, 0.8, 0.1, CONC, still);
  }
  m.edge('x', -25.6, -28, 28, 6, SKY);
  m.edge('x', -14.1, -28.15, 16, TOP - 0.05, SKY);
  for (const s of [-1, 1]) {
    k.solid(
      R(Math.min(s * 28, s * 32), Math.max(s * 28, s * 32), -26, -14.16),
      0,
      s < 0 ? 9 : 5,
      'facade',
      still,
    );
    m.edge('z', s * 28.1, -26, -14.16, s < 0 ? 9 : 5, SKY);
  }
  k.solid(R(28.3, 42, -14.1, 20), 0, 2.4, 'roof_tar', still);
  // Zewnętrzny bieg na taras.
  m.flight(vec(7.4, 0, -15.3), vec(15.2, UP, -15.3), 1.7, {
    material: 'steel_grating',
    side: 'metal',
    nose: OCHRE,
    base: 0,
    rails: [-1],
    railMaterial: OCHRE,
  });
  k.solid(R(15.2, 18.4, -16.15, -14.15), UP - 0.3, UP, 'steel_grating', {
    walkable: true,
  });
  rail(k, 'x', -16.1, 15.2, 18.4, UP);
  rail(k, 'z', 18.35, -16.1, -14.2, UP);
  for (const x of [15.4, 18.2])
    box(k, x, 1.85, -16, 0.14, 3.7, 0.14, 'metal', still);
  m.put('run31_genset', 9.6, -21.4, 0);
  m.put('run31_genset', 16.6, -21.4, 0);
  m.put('run31_fuel', 22.6, -23.8, 0);
  m.put('run31_crate', 3.2, -17.4, 0.2);
  m.put('run31_crate', 4.6, -16.9, -0.1);
  m.put('run31_crate', 3.9, -23.6, 0.1);
  m.put('trm_crate_long', -4.4, -19, Q);
  m.put('wh_forklift', -5.4, -23.4, 0);
  m.put('city_highway_barrier', -15.4, -20.6, 0.1);
  m.put('city_highway_barrier', -21.6, -18, Q);
  m.put('run31_rack_empty', -25.6, -15.2, 0);
  m.put('run31_rack_dead', -24.2, -15.2, 0);
  m.put('city_dumpster', -26.4, -22, Q);
  m.put('trm_crate_secure', -18.6, -24.4, 0.1);
  m.put('kz_barrels', 26.4, -18.4, 0.4);
  k.neon('arrow', EXIT_X, 3.75, -25.85, 1.6, 0.8, 0, COLOR.green, 0);
  k.neon('run31_sign_wieszcz', 0, 9.8, -14.3, 9, 3, PI, '#ffffff', 0.04);
  k.neon('warsztat', 11.4, 5.4, -25.85, 3, 1, 0, COLOR.amber, 0.2);
  for (const x of [-22, -2, 14, 24]) k.deco('city_pipe_run', x, 0, -25.98, 0);
  for (const [x, y] of [
    [-16, 4.4],
    [1.6, 3.6],
    [9, 6.4],
  ])
    k.deco('city_ac_unit', x, y, -25.98, 0);
  k.deco('mall_shutter_grille', -4.4, 0, -25.92, 0);
  for (const [x, z, c] of [
    [-20.4, -23, WARM],
    [-6.6, -16.4, WARM],
    [1.2, -23.2, COLOR.amber],
    [13.1, -18, WARM],
    [24.6, -20.6, COLOR.violet],
  ]) {
    solidParts(
      k,
      'city_street_lamp',
      x,
      0,
      z,
      z < -20 ? 0 : PI,
      [[-0.12, 0.12, 0, 4, -0.54, -0.3]],
      0.85,
    );
    out(k, 'yard', x, 3.4, z, c, 28, 12);
  }
  k.fx('steam', 8, 2.9, -21.4, 0.8);
  k.fx('steam', 15, 2.9, -21.4, 0.8);
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  const hoist = bounds('run31_hoist').max[1];
  const shelf = vec(1.24, 2.4, 0.66);
  k.arena.roomMeta({
    mechanisms: [
      {
        // Azot z magistrali: mróz w zimnym korytarzu Czasowników i w gorącym Rzeczowników.
        id: 'aisle-frost',
        prompt: 'coolant',
        mode: 'repeat',
        cooldownS: 18,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(15.53, 1.3, -5.4),
            yaw: -Q,
          },
          {
            kind: 'switch',
            look: 'valve',
            position: vec(15.53, 1.3, 13.4),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'frost',
            position: vec(8, 1.2, -7.5),
            size: vec(7.6, 2.4, 2.2),
            durationS: 5,
          },
          {
            kind: 'zone',
            element: 'frost',
            position: vec(10.3, 1.2, 9.2),
            size: vec(2.2, 2.4, 7.6),
            durationS: 5,
          },
        ],
      },
      {
        // Pytanie bez odpowiedzi: model się zawiesza, studnia dostaje przepięcia.
        id: 'core-question',
        prompt: 'askUnanswerable',
        mode: 'repeat',
        holdS: 5,
        delayS: 1.2,
        cooldownS: 30,
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(-5.4, UP + 1.35, 16.28),
            yaw: 0,
          },
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(7.45, LOW + 1.35, -1),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(CORE.x, LOW + 1, CORE.z),
            size: vec(13, 2, 13),
            durationS: 4,
          },
          {
            kind: 'lights',
            area: { x0: -16, x1: 16, z0: -14, z1: 16 },
            y0: -5,
            y1: 12,
            stun: true,
          },
          { kind: 'message', text: 'wieszczSilent' },
        ],
      },
      {
        // Szafa zawieszona nad kwartałem w serwisie.
        id: 'rack-drop',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(-15.76, UP + 1.35, 7.2),
            yaw: Q,
          },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(-15.76, 1.35, 7.2),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(-6.6, 5.4 + hoist / 2, 11.2),
            to: vec(-6.6, hoist / 2, 11.2),
            size: vec(1.36, hoist, 1.16),
            model: 'run31_hoist',
            ropeTopY: 11,
            shockM: 3.2,
          },
        ],
      },
      {
        id: 'tape-niche',
        prompt: 'moveTapes',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(-22.4, UP + 1.35, 13.4),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            from: vec(-25.35, UP + shelf.y / 2, NICHE.z),
            to: vec(-26.75, UP + shelf.y / 2, NICHE.z - 0.72),
            size: shelf,
            model: 'run31_tapes',
            moveS: 1.6,
          },
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'collectionR' },
        ],
      },
      {
        id: 'ask-kiosk',
        prompt: 'askWieszcz',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(-4.45, 1.2, 19.48),
            yaw: 0.5,
          },
        ],
        effects: [
          { kind: 'supply', energy: true },
          { kind: 'message', text: 'wieszczAnswer' },
        ],
      },
    ],
  });
}
