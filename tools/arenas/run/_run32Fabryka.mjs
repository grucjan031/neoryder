// Fabryka chipów Kurogane Arms (run32), część pierwsza: bryła budynku i linia produkcyjna od walca krzemu
// do ciężarówki. Zaplecze, piętro i mechanizmy: _run32Zaplecze.mjs. Rzut i pomocnicze: _run32Kit.mjs.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, box, placeKit, still } from './_placeKit.mjs';
import {
  COAL,
  COOL,
  EXIT_X,
  HOLES,
  HONEY,
  INGOT_Z,
  LIFT,
  LITHO,
  LITHO_LIGHT,
  LOW,
  MESH,
  NAVY,
  OPENINGS,
  PANEL,
  RAIL,
  RAIL_HI,
  ROOF,
  ROOMS,
  SPIRAL,
  START_X,
  TOP,
  UP,
  WALLS,
  WARM,
  arm,
  belt,
  body,
  collar,
  conveyor,
  feeder,
  glaze,
  hopper,
  lane,
  lamp,
  lit,
  octagon,
  pathLength,
  rail,
  solidParts,
  track,
  voice,
} from './_run32Kit.mjs';
import { backrooms } from './_run32Zaplecze.mjs';

export { EXIT_X, ROOMS, START_X };

export function build(k) {
  const m = placeKit(k, {
    rooms: ROOMS,
    openings: OPENINGS,
    walls: WALLS,
    core: PANEL,
    frame: COAL,
    inlay: HONEY,
    backing: true,
  });
  shell(k, m);
  ingots(k, m);
  pods(k);
  crystal(k, m);
  saw(k, m);
  wet(k, m);
  hall(k, m);
  etch(k, m);
  inspect(k, m);
  mount(k, m);
  pack(k, m);
  backrooms(k, m);
  return m;
}

/* ───────────── bryła ───────────── */

const GALLERY_S = [-17.85, 17.85, 11.6, 13.85],
  GALLERY_N = [-17.85, 17.85, -7.85, -5.6],
  BRIDGE = [4.5, 6.3, -5.6, 11.6];

function shell(k, m) {
  m.slabs({
    holes: {
      hall: [HOLES.west, HOLES.east],
      canteen: [HOLES.canteen],
      laundry: [HOLES.laundry],
      fans: [HOLES.fans],
      'entry^': [HOLES.canteen],
      'etch^': [HOLES.laundry],
      'chem^': [HOLES.fans],
      'drain^': [HOLES.west],
      'vac^': [HOLES.east],
    },
  });
  m.walls();
  for (const [x0, x1, z0, z1] of [GALLERY_S, GALLERY_N]) {
    k.solid(R(x0, x1, z0, z1), UP - 0.38, UP, MESH, { walkable: true });
    m.ceiling([x0 - 0.02, x1 + 0.02, z0 - 0.02, z1 + 0.02], 3.98, PANEL);
  }
  k.solid(R(...BRIDGE), UP - 0.22, UP, MESH, { walkable: true });
  // Czoła galerii i mostu: granat z miodowym pasem i świetlną listwą.
  const lip = (axis, at, a, b, high, s) => {
    const c = (a + b) / 2,
      len = b - a;
    const put = (off, y, d, h, mat) =>
      axis === 'x'
        ? box(k, c, y, at + s * off, len, h, d, mat, still)
        : box(k, at + s * off, y, c, d, h, len, mat, still);
    put(0.03, UP - high / 2, 0.06, high + 0.04, NAVY);
    put(0.065, UP - 0.08, 0.02, 0.08, HONEY);
    put(0.02, UP - high - 0.04, 0.08, 0.04, 'light_white');
  };
  lip('x', 11.6, -16.05, 4.44, 0.38, -1);
  lip('x', 11.6, 6.36, 17.8, 0.38, -1);
  lip('x', -5.6, -17.8, 4.44, 0.38, 1);
  lip('x', -5.6, 6.36, 16.05, 0.38, 1);
  lip('z', 4.5, -5.5, 11.5, 0.22, -1);
  lip('z', 6.3, -5.5, 11.5, 0.22, 1);
  // Dach hali: kratownice i pola filtrów z bursztynowymi rurami.
  k.solid(R(-18.13, 18.13, -8.13, 14.13), ROOF, ROOF + 0.4, 'roof_tar', {
    ceiling: true,
    walkable: false,
  });
  for (const z of [-5.5, -1.5, 2.5, 6.5, 10.5])
    k.deco('run32_truss', 0, 10.36, z, 0);
  for (let x = -16; x <= 16; x += 4)
    for (let z = -5.4; z < 12; z += 4)
      k.deco('run32_ffu', x, ROOF - 0.01, z, 0);
  for (const r of [
    R(-30.13, 4.13, 14.17, 26.13),
    R(-30.13, -18.17, -8.13, 14.13),
    R(18.17, 30.13, -8.13, 14.13),
    R(-14.13, 30.13, -20.13, -8.17),
  ])
    k.solid(r, TOP - 0.08, TOP + 0.3, 'roof_tar', {
      ceiling: true,
      walkable: false,
    });
  for (const r of [
    R(4.17, 30.13, 14.17, 26.13),
    R(-30.13, -14.17, -20.13, -8.17),
  ])
    k.solid(r, UP - 0.38, UP, 'roof_tar', { ceiling: true, walkable: false });
  // Lica: w sali czystej moduły z ekranami i komorami, na zapleczu goły beton z rurami.
  const [
      hatch,
      gauge,
      screen,
      cabinet,
      glove,
      rinse,
      lockers,
      wafers,
      ducts,
      pass,
    ] = [
      'hatch',
      'gauge',
      'screen',
      'cabinet',
      'glove',
      'rinse',
      'lockers',
      'wafers',
      'ducts',
      'pass',
    ].map((n) => `run32_wall_${n}`),
    [pipes, fusebox, vent, shelf, hoses, boards] = [
      'pipes',
      'fusebox',
      'vent',
      'shelf',
      'hoses',
      'boards',
    ].map((n) => `run32_wall_dirty_${n}`),
    mess = ['shelf', 'cork'].map((n) => `run32_mess_${n}`);
  // Każda sala ma własny zestaw modułów; najwyżej dwa wspólne z sąsiadką.
  m.clad('entry', [lockers, screen, hatch]);
  m.clad('crystal', [gauge, ducts, screen], { h: UP });
  m.clad('saw', [rinse, hatch, wafers], { salt: 1 });
  m.clad('wet', [rinse, glove, gauge, pass]);
  m.clad('hall', [hatch, gauge, wafers, screen, ducts, pass], { h: 3.98 });
  m.clad('etch', [ducts, gauge, pass, glove]);
  m.clad('chem', [pipes, hoses, vent, fusebox, boards]);
  m.clad('inspect', [cabinet, wafers, glove, screen]);
  m.clad('mount', [pass, gauge, hatch, lockers], { h: UP });
  m.clad('pack', [screen, hatch, pass], { h: UP });
  m.clad('crystalTop', [ducts, hatch], { h: 3.6 });
  m.clad('mountTop', [hatch, wafers], { h: 3.6 });
  m.clad('packTop', [ducts, screen], { h: 3.6, salt: 1 });
  m.clad('gallery', [hatch, ducts, gauge, wafers, cabinet], {
    h: 3.6,
    salt: 1,
  });
  m.clad('canteen', mess);
  m.clad('laundry', [mess[0], lockers, hoses]);
  // Płaski moduł zostawia miejsce na przejście za piecem linii R.
  m.clad('liner', ['run32_wall_plain', pass, screen]);
  m.clad('fans', [fusebox, vent, boards]);
  m.clad('drain', [pipes, boards, shelf, hoses], { salt: 1 });
  m.clad('vac', [fusebox, pipes, vent, boards], { salt: 1 });
  for (const o of OPENINGS.filter((q) => q.glass)) glaze(k, o);
  for (const o of OPENINGS.filter((q) => q.hatch)) collar(k, o);
  // Elewacja od rampy.
  const face = ['run32_ext_pipes', 'run32_ext_louvre'];
  m.outer('x', -20, -30, 30, -0.02, 4, face, -1);
  m.outer('x', -20, -14, 30, UP - 0.4, 4, face, -1, { salt: 1 });
  k.rainShelters.push(
    { position: vec(0, 5.8, 3), size: vec(60.4, 13, 46.2) },
    { position: vec(0, 3.9, -14), size: vec(60.4, 8.6, 12.3) },
    { position: vec(0, -2.5, 0), size: vec(36.4, 4, 16.4) },
  );
}

/* ───────────── kolej walców i pojemników ───────────── */

/** Dach nad szyną: strop niskich sal albo pas kratownicy; `hall` z galerią południową. */
const under = () => 4;

function ingots(k) {
  k.deco('run32_ingotbox', -17.5, 0, INGOT_Z, 0);
  body(k, -18.5, -16.5, 0, 2.4, INGOT_Z - 0.9, INGOT_Z + 0.9);
  solidLoader(k, 10.35, INGOT_Z, 0);
  track(
    k,
    [
      [-16.5, RAIL, INGOT_Z],
      [-11.9, RAIL, INGOT_Z],
    ],
    () => TOP - 0.1,
  );
  track(
    k,
    [
      [-11.9, RAIL, INGOT_Z],
      [9.6, RAIL, INGOT_Z],
    ],
    under,
  );
  conveyor(
    k,
    'run32_ingot',
    [
      [-17.5, RAIL - 0.02, INGOT_Z],
      [10.3, RAIL - 0.02, INGOT_Z],
    ],
    { count: 7, beatS: 5.4, holdShare: 0.25, drive: 'krzem' },
  );
}
function solidLoader(k, x, z, yaw) {
  k.deco('run32_loader', x, 0, z, yaw);
  body(k, x - 0.8, x + 0.8, 0, 2.75, z - 0.8, z + 0.8);
}

/** Trasa pojemników: cięcie → płukanie → podnośnik → spirala → naświetlanie → trawienie → badanie. */
const POD_LOW = [
  [12.55, RAIL, 23.5],
  [27.5, RAIL, 23.5],
  [27.5, RAIL, 17],
  [LIFT.x, RAIL, 17],
  [LIFT.x, RAIL, LIFT.z],
];
const POD_HIGH = [
  [LIFT.x, RAIL_HI, LIFT.z],
  [LIFT.x, RAIL_HI, SPIRAL.z + SPIRAL.r],
  [SPIRAL.x, RAIL_HI, SPIRAL.z + SPIRAL.r],
];
const POD_OUT = [
  [SPIRAL.x, RAIL, SPIRAL.z + SPIRAL.r],
  [6.95, RAIL, SPIRAL.z + SPIRAL.r],
  [6.95, RAIL, LITHO.z - 1.2],
  [-13, RAIL, LITHO.z - 1.2],
  [-13, RAIL, -1],
  [-24, RAIL, -1],
  [-24, RAIL, -14],
  [-15.8, RAIL, -14],
];
function helix() {
  const { x, z, r, turns } = SPIRAL,
    n = turns * 16,
    out = [];
  for (let i = 1; i < n; i++) {
    const a = (-2 * PI * turns * i) / n;
    out.push([
      x + r * Math.sin(a),
      RAIL_HI + ((RAIL - RAIL_HI) * i) / n,
      z + r * Math.cos(a),
    ]);
  }
  return out;
}
export const POD_ROUTE = [...POD_LOW, ...POD_HIGH, ...helix(), ...POD_OUT];

function pods(k) {
  solidLoader(k, 13, 23.5, PI);
  const roof = () => 10.4,
    [, b, c, d, e] = POD_LOW;
  track(k, [[13.6, RAIL, 23.5], b, c, d, [e[0], e[1], e[2] - 0.2]], (_, z) =>
    z > 11.6 ? 4 : undefined,
  );
  track(k, [[LIFT.x, RAIL_HI, LIFT.z + 0.2], POD_HIGH[1], POD_HIGH[2]], roof);
  track(k, POD_OUT.slice(0, 5), (x, z) =>
    // Nad maszyną niesie ją korpus, pod kładką jej spód: cięgna nie przebijają pomostu.
    (x < 2.6 && x > -8.6 && z < 6) || (x > 4.3 && x < 6.5) ? undefined : roof(),
  );
  track(
    k,
    [
      [-13, RAIL, -1],
      [-18, RAIL, -1],
    ],
    roof,
  );
  track(
    k,
    [[-18, RAIL, -1], ...POD_OUT.slice(5, 7), [-16.9, RAIL, -14]],
    under,
  );
  k.deco('run32_lift', LIFT.x, RAIL, LIFT.z, 0);
  body(k, LIFT.x + 0.4, LIFT.x + 0.74, 0, TOP, LIFT.z - 0.52, LIFT.z + 0.52);
  k.deco('run32_spiral', SPIRAL.x, 0, SPIRAL.z, 0);
  octagon(k, SPIRAL.x, SPIRAL.z, 1.72, 0, 0.45);
  octagon(k, SPIRAL.x, SPIRAL.z, 1.15, 0.45, 1.6);
  octagon(k, SPIRAL.x, SPIRAL.z, 0.62, 1.6, 10);
  const count = Math.round(pathLength(POD_ROUTE) / 4.6);
  conveyor(k, 'run32_pod', POD_ROUTE, {
    cornerM: 0.55,
    count,
    beatS: 4.4,
    drive: 'pojemniki',
  });
}

/* ───────────── 1. krzem ───────────── */

function crystal(k, m) {
  for (const [i, x] of [-27.4, -23.3, -19.2].entries()) {
    k.deco('run32_puller', x, 0, 23.6, PI);
    octagon(k, x, 23.6, 1.02, 0, 2.3);
    octagon(k, x, 23.6, 0.55, 2.3, 6.4);
    k.setPieces.push({
      kind: 'shuttle',
      model: 'run32_crystal',
      position: vec(x, 4.55, 23.6),
      to: vec(x, 5.45, 23.6),
      periodS: 22 + i * 3,
      holdShare: 0.12,
      phase: i * 0.31,
      drive: 'krzem',
    });
    k.fx('steam', x + 0.4, 2.5, 23.2, 0.35);
    lit(k, 'crystal', x, 1.5, 21.4, COLOR.amber, 16, 6.5, { priority: 2 + i });
  }
  hopper(k, -28.2, 17, Q);
  hopper(k, -28.2, 19.4, Q);
  solidParts(k, 'run32_rejects', -14.2, 0, 17.4, 0.3, [
    [-0.62, 0.62, 0, 1, -0.5, 0.5],
  ]);
  m.put('run32_pallet', -24.2, 18.4, 0);
  m.put('run32_metro', -14, 25.05, PI);
  m.against('crystal', 'n', -16, 'run32_gascab');
  m.against('crystal', 'n', -17.7, 'run32_gascab');
  m.art('crystal', 'e', 16.4, 2, 'run32_robot', 1.05, 1.4);
  m.sign(
    'crystal',
    's',
    -23.3,
    7.1,
    'run32_sign_1',
    3.3,
    1.24,
    '#ffffff',
    0.04,
    0.24,
  );
  for (const x of [-27, -21, -15]) k.deco('run32_duct', x, 7.3, 18.6, 0);
  const tall = { tall: true, priority: 5 };
  lit(k, 'crystal', -21.6, 5.2, 19, WARM, 60, 15, tall);
  lit(k, 'crystal', -15, 3.2, 21.6, COOL, 20, 9, { priority: 3 });
}

/* ───────────── 2. cięcie ───────────── */

function saw(k, m) {
  solidParts(k, 'run32_wiresaw', 7.4, 0, 23.4, PI, [
    [-1.6, 1.6, 0, 1, -0.95, 0.95],
    [-1.6, 1.6, 1, 3.4, -0.95, -0.62],
    [-1.6, -1.1, 1, 3.4, -0.9, 0.9],
    [1.1, 1.6, 1, 3.4, -0.9, 0.9],
  ]);
  k.setPieces.push({
    kind: 'shuttle',
    model: 'run32_sawload',
    position: vec(7.4, 2.56, 23.4),
    to: vec(7.4, 2.16, 23.4),
    periodS: 9,
    holdShare: 0.15,
    drive: 'krzem',
    cue: 'steam',
  });
  k.fx('steam', 7.4, 1.4, 22.9, 0.7);
  k.fx('sparks', 7.9, 2, 22.8, 0.3);
  // Ramię przenosi kasety z piły do pojemników.
  feeder(k, 9.75, 22, 0.95);
  arm(k, 11, 22.1, 0, [-1.25, 1.05, -0.1], [1.0, 1.55, 0.7], {
    periodS: 5,
    drive: 'krzem',
  });
  m.put('run32_metro', 7, 18.2, 0);
  m.put('run32_stocker', 14.9, 16.9, -Q);
  m.against('saw', 's', 11, 'run32_gascab');
  m.against('saw', 'n', 13, 'run32_reels');
  m.sign('saw', 'n', 5.2, 3.2, 'run32_sign_2', 1.5, 0.56, '#ffffff', 0.05);
  m.art('saw', 'e', 21.95, 2, 'run32_dust', 1.05, 1.4);
  lamp(k, 'saw', 7.4, 20.9, 0, WARM, 26, 9);
  lamp(k, 'saw', 12.4, 20.6, Q, COOL, 24, 9);
  lamp(k, 'saw', 10, 16, 0, WARM, 20, 8);
  lit(k, 'saw', 7.4, 2.3, 22, COLOR.blue, 10, 5.5);
}

/* ───────────── 3. płukanie ───────────── */

function wet(k, m) {
  for (const [i, z] of [21.3, 18.7].entries()) {
    solidParts(k, 'run32_wetbench', 21.8, 0, z, i ? PI : 0, [
      [-2.6, 2.6, 0, 1.02, -0.62, 0.62],
      ...[-2.72, 2.72].flatMap((x) => [
        [x - 0.05, x + 0.05, 0, 2.9, -0.67, -0.57],
        [x - 0.05, x + 0.05, 0, 2.9, 0.57, 0.67],
        [x - 0.05, x + 0.05, 2.83, 2.93, -0.65, 0.65],
      ]),
    ]);
    k.setPieces.push({
      kind: 'shuttle',
      model: 'run32_dipper',
      position: vec(19.7, 2.96, z),
      to: vec(23.9, 2.96, z),
      periodS: 19 + i * 4,
      stops: 4,
      holdShare: 0.45,
      phase: i * 0.4,
      drive: 'pojemniki',
    });
    k.fx('steam', 20.8, 1, z, 0.6);
    k.fx('steam', 23, 1, z, 0.5);
  }
  k.deco('run32_drums', 28.6, 0, 20.6, 0.2);
  body(k, 27.95, 29.3, 0, 1.1, 19.9, 21.3);
  m.against('wet', 's', 20, 'run32_lockers');
  m.put('run32_metro', 26.4, 20.2, Q);
  m.against('wet', 'n', 19.6, 'run32_gascab');
  m.against('wet', 'e', 16.4, 'run32_gascab');
  k.deco('run32_shoebench', 23.6, 0, 25.2, PI);
  body(k, 22.6, 24.6, 0, 0.5, 25, 25.41);
  m.sign('wet', 'w', 17.6, 3.2, 'run32_sign_3', 1.5, 0.56, '#ffffff', 0.05);
  m.art('wet', 's', 26.6, 2, 'run32_gown', 1.05, 1.4);
  lamp(k, 'wet', 21.6, 20, 0, WARM, 26, 9.5);
  lamp(k, 'wet', 25.4, 22.4, Q, COOL, 22, 9);
  lamp(k, 'wet', 18, 24.6, 0, WARM, 20, 8);
  lamp(k, 'wet', 23, 15.8, 0, COOL, 20, 9);
  lit(k, 'wet', 21.6, 1.5, 20, COLOR.green, 14, 6, { priority: 2 });
}

/* ───────────── 4. światło ───────────── */

const HALL_VIEW = { x0: -20, x1: 20, z0: -11, z1: 27, y0: -1.6, y1: 12 };

function hall(k, m) {
  const { x, z } = LITHO;
  k.deco('run32_litho', x, 0, z, 0);
  for (const s of [-1, 1]) {
    const a = x + (s < 0 ? -5.5 : 2.42);
    body(k, a, a + 3.08, 0, 2.8, z - 2.65, z + 2.65);
    body(k, a, a + 3.08, 2.8, 5, z - 0.55, z + 2.55);
    body(k, a, a + 3.08, 2.8, 5, z - 2.65, z - 2.05);
    body(k, a, a + 3.08, 4.1, 5.5, z - 2.65, z + 2.5);
  }
  body(k, x - 2.45, x + 2.45, 0, 1, z - 0.2, z + 2.76);
  body(k, x - 2.45, x + 2.45, 1, 4.6, z - 2.65, z - 0.15);
  octagon(k, x, z + 1.2, 1, 1.7, 6.4);
  body(k, x + 0.5, x + 5.4, 5.1, 6.3, z + 0.7, z + 1.7);
  k.setPieces.push({
    kind: 'shuttle',
    model: 'run32_stage',
    position: vec(x - 1.5, 0.985, z + 1.2),
    to: vec(x + 1.5, 0.985, z + 1.2),
    periodS: 10,
    stops: 5,
    holdShare: 0.4,
    drive: 'pojemniki',
  });
  k.light(x, 2.3, z + 3.4, LITHO_LIGHT, 34, 10, {
    floorY: 0,
    priority: 7,
    visibleFrom: HALL_VIEW,
  });
  // Bursztynowe światło całej hali.
  for (const [lx, lz, p] of [
    [-3, 8.8, 130],
    [11.5, 0, 110],
    [-12, -1.5, 110],
  ])
    k.light(lx, 7.4, lz, LITHO_LIGHT, p * 0.72, 24, {
      floorY: 0,
      priority: 6,
      visibleFrom: HALL_VIEW,
    });
  // Wyspy: lakierowanie, pomiar i bufor; każda osłania przejście z innej strony.
  m.put('run32_coater', -13.4, 6.2, Q);
  m.put('run32_coater', 1, -3.4, 0);
  m.put('run32_coater', 14.2, -0.6, -Q);
  m.put('run32_metro', -7.4, 9.4, 0.0);
  m.put('run32_metro', 1.6, 9.2, 0);
  m.put('run32_stocker', -7.6, -3.4, 0);
  m.put('run32_stocker', 8.7, -1.6, Q);
  m.put('run32_stocker', 9.2, 10.2, 0);
  m.put('run32_rejects', -14.8, -3.2, Q);
  m.put('run32_metro', 5.4, 1.4, Q);
  // Strefa światła przed maszyną, wózki międzyoperacyjne i warsztat przy ramieniu.
  for (const bx of [-7, 1]) m.put('run32_barrier', bx, 7.3, 0);
  m.put('run32_cart', -4.6, 9.9, 0.35);
  m.put('run32_cart', -11.6, -2.4, -0.25);
  m.put('run32_cart', 15.4, 5.6, Q);
  m.put('run32_cart', 3.2, 11.4, PI + 0.2);
  m.put('run32_toolbox', -9.2, 3.2, Q);
  m.put('run32_toolbox', 12.8, -4.6, PI);
  lane(
    k,
    [
      [4.4, 16.4],
      [8, 16.4],
      [8, 7.9],
      [-9.8, 7.9],
      [-9.8, -4.3],
      [-21, -4.3],
      [-21, -10.3],
      [-10.6, -10.3],
      [-10.6, -11.2],
      [6, -11.2],
      [6, -10.2],
      [18.4, -10.2],
      [18.4, -18.4],
      [13.4, -18.4],
      [13.4, -23.6],
      [EXIT_X, -23.6],
      [EXIT_X, -27.4],
    ],
    [
      [2, 5.6, 17.9],
      [4, -3, 11.6],
      [5, -19.6, -5.9, Q],
      [6, -19.4, -10.3, Q],
      [7, -12.6, -10.3, Q],
      [9, 9.8, -10.2, Q],
      [10, 13.4, -21.6],
    ],
  );
  lane(
    k,
    [
      [-27.4, 22.6],
      [-12.2, 22.6],
    ],
    [[1, -13.6, 21]],
  );
  // Na jasnym lastryku ta sama farba ciemniejsza.
  lane(
    k,
    [
      [-11.8, 22.6],
      [-6.4, 22.6],
      [-6.4, 16.4],
      [3.8, 16.4],
    ],
    [],
    { tint: '#6a5a78' },
  );
  lane(
    k,
    [
      [10, 16.4],
      [14.6, 16.4],
      [14.6, 20],
      [21, 20],
      [21, 15.6],
    ],
    [[3, 17.6, 20, Q]],
  );
  // Ramię podaje płytki z lakierowania do maszyny.
  feeder(k, -10.6, 5.6, 0.95);
  arm(k, -10.6, 4.2, 0, [0, 1.05, 1.3], [1.3, 1.6, -0.3], {
    periodS: 6,
    drive: 'pojemniki',
  });
  // Mostek nad halą i schody na obie galerie.
  for (const [cx, cz] of [
    [4.7, 8.6],
    [6.1, 4.6],
    [4.7, -1.4],
  ])
    m.put('run32_column', cx, cz);
  for (const cx of [-14.6, -8.2, 11.6]) m.put('run32_column', cx, 11.9);
  for (const cx of [-6, 0.6, 7.6]) m.put('run32_column', cx, -5.7);
  // Stopnie 15 cm, nachylenie 31°: podwozie wieżyczki rusza z każdego stopnia (na 20 cm i 37° stawało w połowie).
  const steps = {
    stepRise: 0.15,
    material: MESH,
    side: PANEL,
    nose: HONEY,
    railMaterial: HONEY,
    base: 0,
  };
  m.flight(vec(-16.95, 0, 4.2), vec(-16.95, UP, 11.6), 1.7, {
    ...steps,
    rails: [1],
  });
  m.flight(vec(16.95, 0, 1.8), vec(16.95, UP, -5.6), 1.7, {
    ...steps,
    rails: [-1],
  });
  rail(k, 'x', 11.65, -16.08, 4.5, UP);
  rail(k, 'x', 11.65, 6.3, 17.82, UP);
  rail(k, 'x', -5.65, -17.82, 4.5, UP);
  rail(k, 'x', -5.65, 6.3, 16.08, UP);
  rail(k, 'z', 4.55, -5.6, 11.6, UP);
  rail(k, 'z', 6.25, -5.6, 11.6, UP);
  // Zejścia pod podłogę.
  const down = { material: MESH, side: 'run32_grimy', nose: HONEY, base: LOW };
  m.flight(vec(-10.26, LOW, -6.98), vec(-16.2, 0, -6.98), 1.7, down);
  m.flight(vec(16.2, LOW, -6.98), vec(10.26, 0, -6.98), 1.7, down);
  rail(k, 'x', -6.05, -16.2, -10.2, 0);
  rail(k, 'z', -10.2, -7.8, -6.05, 0);
  rail(k, 'x', -6.05, 10.2, 16.2, 0);
  rail(k, 'z', 16.26, -7.8, -6.05, 0);
  // Napisy i plansze.
  k.neon('run32_sign_krzem', -3, 9.4, -7.72, 9, 3, 0, '#ffffff', 0.03);
  k.neon('run32_sign_krzem', 0, 9.4, 13.72, 9, 3, PI, '#ffffff', 0.03);
  m.sign('hall', 'n', -9, 3.2, 'run32_sign_4', 1.5, 0.56, '#ffffff', 0.05);
  m.sign('hall', 'w', -6.6, 3.25, 'run32_sign_5', 1.5, 0.56, '#ffffff', 0.05);
  m.sign('hall', 'n', 0.4, 3.3, 'run32_sign_7', 1.5, 0.56, '#ffffff', 0.05);
  m.sign('hall', 's', 10.6, 3.3, 'run32_sign_2', 1.5, 0.56, '#ffffff', 0.05);
  m.sign('hall', 'e', 7.4, 3.3, 'run32_sign_media', 1.6, 0.6, '#ffffff', 0.05);
  voice(k, m, 'gallery', 'e', 3.4, 2.4, 1.5);
  voice(k, m, 'hall', 's', 3, 2.5, 0.8);
  m.art('hall', 'w', 2.4, 2, 'run32_plan', 1.6, 1.2);
  m.art('hall', 'e', 2.4, 2, 'run32_gown', 1.05, 1.4);
  m.art('gallery', 's', -12, 2, 'run32_ideas', 2.4, 1.2);
  m.art('gallery', 'w', 3, 2.1, 'run32_dust', 1.5, 2);
  // Pod galeriami własne lampy.
  for (const [lx, lz] of [
    [-13, 12.6],
    [-6, 12.6],
    [1.4, 12.6],
    [12.4, 12.6],
    [-14, -6.8],
    [-3, -6.8],
    [4.6, -6.8],
    [13, -6.8],
  ])
    k.deco('run32_lamp', lx, 3.96, lz, 0);
  const near = (lx, lz, x0, x1, z0, z1, c = WARM, p = 17) =>
    lit(k, 'hall', lx, 2.2, lz, c, p, 9, {
      priority: 4.5,
      visibleFrom: { x0, x1, z0, z1, y0: -1.6, y1: 4.2 },
    });
  near(-13, 12.2, -20, -4, 6, 18);
  near(4, 12.6, -4, 14, 7, 18);
  near(13.4, 12.2, 8, 20, 6, 18);
  near(-13, -6.4, -20, -5, -12, 0);
  near(-1, -6.4, -8, 8, -12, 0);
  near(13, -6.4, 7, 20, -12, 0);
}

/* ───────────── 5. trawienie ───────────── */

function etch(k, m) {
  for (const [i, [x, z]] of [
    [-22.4, 9.6],
    [-26.4, 1.6],
    [-20.8, 2.6],
    [-27, -5.4],
  ].entries()) {
    k.deco('run32_etcher', x, 0, z, i * 0.35);
    octagon(k, x, z, 1.72, 0, 1.75);
    k.setPieces.push({
      kind: 'spinner',
      model: 'run32_platen',
      position: vec(x, 1.1, z),
      axis: 'y',
      periodS: (i % 2 ? -1 : 1) * (9 + i * 2),
      drive: 'pojemniki',
    });
  }
  m.flight(vec(-28.97, 0, 4.6), vec(-28.97, UP, 10.54), 1.7, {
    material: MESH,
    side: PANEL,
    nose: HONEY,
    base: 0,
    rails: [1],
    railMaterial: HONEY,
  });
  m.against('etch', 'e', 6.2, 'run32_gascab');
  m.against('etch', 'e', 7.9, 'run32_gascab');
  m.against('etch', 'w', -1.8, 'run32_gascab');
  m.put('run32_stocker', -25.6, 6.3, 0);
  m.put('run32_metro', -19.6, -6.4, 0);
  m.against('etch', 's', -27.4, 'run32_reels');
  m.sign('etch', 's', -23.6, 3.2, 'run32_sign_1', 1.5, 0.56, '#ffffff', 0.05);
  m.sign('etch', 'n', -21, 3.25, 'run32_sign_6', 1.5, 0.56, '#ffffff', 0.05);
  m.art('etch', 'e', 11.6, 2, 'run32_robot', 1.05, 1.4);
  lamp(k, 'etch', -24.6, 12, 0, WARM, 17, 9);
  lamp(k, 'etch', -22.4, 6, 0, COOL, 11, 9);
  lamp(k, 'etch', -23.4, -4.6, Q, WARM, 17, 9);
  lit(k, 'etch', -24.4, 1.1, 9.2, COLOR.violet, 9, 6, { priority: 4 });
  lit(k, 'etch', -23.6, 1.1, 2, COLOR.violet, 11, 6.5, { priority: 4 });
  lit(k, 'etch', -24.8, 1.1, -4.6, COLOR.violet, 9, 6);
}

/* ───────────── 6. badanie i cięcie na układy ───────────── */

function inspect(k, m) {
  solidParts(k, 'run32_dicer', -15.7, 0, -14, 0, [
    [-1.3, 1.3, 0, 0.92, -0.9, 0.9],
    [-1.3, 1.3, 0.9, 2.6, -0.9, -0.54],
    [-1.3, 1.3, 2.5, 4, -0.9, 0.9],
  ]);
  for (const s of [0, 1])
    k.setPieces.push({
      kind: 'shuttle',
      model: 'run32_blade',
      position: vec(-16.35 + s * 0.6, 1.23, -14.05 + s * 0.35),
      to: vec(-15.95 + s * 0.6, 1.23, -14.05 + s * 0.35),
      periodS: 2.6 + s,
      holdShare: 0.1,
      drive: 'montaz',
    });
  k.fx('sparks', -15.9, 1, -13.7, 0.5);
  for (const [x, z, yaw] of [
    [-27.4, -17.6, 0],
    [-23, -17.6, 0],
    [-27.4, -11.4, PI],
  ])
    solidParts(k, 'run32_scope', x, 0, z, yaw, [
      [-1, 1, 0, 1.05, -0.75, 0.75],
      [-0.5, 0.5, 1, 1.65, -0.56, 0.36],
      [-0.34, 0.34, 1.65, 3.4, -0.44, 0.24],
    ]);
  m.put('run32_metro', -19.6, -11.4, PI);
  m.put('run32_metro', -19.4, -16.4, 0);
  m.put('run32_rejects', -16.6, -11.2, Q);
  for (const [x, z, a] of [
    [-27, -16, 0.2],
    [-23.3, -16, -0.3],
    [-19.4, -14.95, 0.1],
  ])
    m.put('off_office_chair', x, z, PI + a);
  m.against('inspect', 'w', -14.4, 'run32_gascab');
  m.sign(
    'inspect',
    'e',
    -12.4,
    3.2,
    'run32_sign_7',
    1.5,
    0.56,
    '#ffffff',
    0.05,
  );
  m.sign('inspect', 's', -18, 3.2, 'run32_sign_5', 1.5, 0.56, '#ffffff', 0.05);
  m.art('inspect', 'n', -26, 2, 'run32_dust', 1.05, 1.4);
  voice(k, m, 'inspect', 'n', -18, 2.5, 0.8);
  lamp(k, 'inspect', -26.4, -14.4, 0, WARM, 26, 9.5);
  lamp(k, 'inspect', -20.4, -12.6, 0, COOL, 24, 9.5);
  lamp(k, 'inspect', -18, -17.8, 0, WARM, 20, 8);
  lit(k, 'inspect', -25, 1.8, -17.4, COLOR.blue, 12, 6);
}

/* ───────────── 7. montaż ───────────── */

/** Takt taśmy płyt: postoje co 1,4286 m od środka pieca. */
const BOARD = {
  z: -14,
  y: 0.905,
  high: 2.905,
  pitch: 20 / 14,
  beatS: 3.2,
  hold: 0.45,
};

function mount(k, m) {
  const { z, y, high, pitch, beatS, hold } = BOARD,
    opts = { beatS, holdShare: hold, drive: 'montaz' };
  const oven = -9.4,
    up = -6.1,
    down = -0.96,
    press = oven + pitch;
  belt(k, 'run32_belt', 'x', z, -14.67, -6.67);
  belt(k, 'run32_belt', 'x', z, -0.39, 5.61);
  for (const x of [-4.53, -2.53]) k.deco('run32_bridge', x, 2.9, z, Q);
  for (const x of [up, down]) {
    k.deco('run32_boardlift', x, 0, z, Q);
    body(k, x - 0.62, x + 0.62, 0, 4.1, z - 0.62, z + 0.62);
  }
  body(k, up + 0.6, down - 0.6, 2.66, 3.2, z - 0.46, z + 0.46);
  conveyor(
    k,
    'run32_blank',
    [
      [oven - 4 * pitch, y, z],
      [oven, y, z],
    ],
    { ...opts, count: 4 },
  );
  const lead = [
    [oven, y, z],
    [up, y, z],
    [up, high, z],
    [down, high, z],
    [down, y, z],
  ];
  const rest = 20 - pathLength(lead);
  conveyor(k, 'run32_tray', [...lead, [down + rest, y, z]], {
    ...opts,
    count: 14,
  });
  k.deco('run32_oven', -9.7, 0, z, Q);
  for (const [model, x] of [
    ['run32_oven', -9.7],
    ['run32_press', press],
    ['run32_belt', -11.67],
    ['run32_belt', -9.67],
    ['run32_belt', -7.67],
  ])
    for (const rule of ['modelInModel', 'modelOverlap'])
      k.arena.qaIgnore(
        rule,
        model,
        { x, z },
        'taśma przechodzi przez tunel tej maszyny',
      );
  body(k, -10.95, -8.45, 0, 2, z - 0.8, z + 0.8);
  k.fx('smoke', -10.3, 2.7, z, 0.4);
  k.fx('smoke', -9.1, 2.7, z, 0.4);
  // Prasa radiatorów bije w postoju taśmy.
  k.deco('run32_press', press, 0, z, Q);
  body(k, press - 0.5, press + 0.5, 0, 3.6, z - 0.95, z + 0.95);
  k.setPieces.push({
    kind: 'shuttle',
    model: 'run32_presshead',
    position: vec(press, 1.75, z),
    to: vec(press, 1.09, z),
    yaw: Q,
    periodS: beatS,
    holdShare: 0.72,
    phase: 0.54,
    drive: 'montaz',
    cue: 'impact',
  });
  // Ramiona po obu stronach taśmy, zawsze naprzeciw postoju.
  const stop = (n) => oven + n * pitch;
  for (const [x, side, phase] of [
    [stop(-2), 1, 0.805],
    [stop(-2), -1, 0.305],
  ]) {
    arm(
      k,
      x,
      z + side * 1.05,
      side > 0 ? PI : 0,
      [side * 1.05, 0.98, -0.1],
      [side * 0.12, 1.06, 1.0],
      {
        periodS: beatS * 2,
        phase,
        drive: 'montaz',
      },
    );
    feeder(k, x - 1.05, z + side * 1.15);
  }
  for (const [n, side] of [
    [10, 1],
    [11, -1],
    [12, 1],
  ]) {
    const x = down + n * pitch - pathLength(lead);
    arm(
      k,
      x,
      z + side * 1.05,
      side > 0 ? PI : 0,
      [side * 1.05, 0.98, -0.1],
      [0, 1.06, 1.0],
      {
        periodS: beatS,
        drive: 'montaz',
      },
    );
    feeder(k, x - 1.05, z + side * 1.15);
  }
  // Tester w ścianie: płyty znikają w nim i wracają szufladami.
  k.deco('run32_tester', 6.4, 0, z, 0);
  body(k, 5.16, 7.66, 0, 3.6, z - 1.18, z + 1.18);
  for (const [i, [x, yy]] of [
    [6.57, 1.24],
    [7.19, 0.82],
    [5.95, 1.66],
  ].entries())
    k.setPieces.push({
      kind: 'shuttle',
      model: 'run32_drawer',
      position: vec(x, yy, z + 1.22),
      to: vec(x, yy, z + 1.72),
      periodS: 7 + i * 1.7,
      holdShare: 0.6,
      phase: i * 0.37,
      drive: 'montaz',
    });
  // Wyspy po obu stronach taśmy.
  m.put('run32_reels', -10.4, -17.6, 0);
  m.put('run32_reels', -8.2, -17.6, 0);
  m.put('run32_stocker', -1.6, -17.7, 0);
  m.put('run32_reels', 3, -17.4, 0);
  m.put('run32_metro', -5.2, -10.4, PI);
  m.put('run32_rejects', 1.6, -10.4, 0);
  m.put('run32_reels', -11.4, -10.6, 0);
  for (const [x, zz] of [
    [-10.2, -15.9],
    [2.4, -15.9],
  ]) {
    k.deco('run32_fence', x, 0, zz, 0);
    body(k, x - 1, x + 1, 0, 2.04, zz - 0.05, zz + 0.05);
  }
  m.against('mount', 'n', -11.6, 'run32_gascab');
  m.against('mount', 'n', 6.2, 'run32_lockers');
  m.sign('mount', 'e', -10.2, 3.2, 'run32_sign_8', 1.5, 0.56, '#ffffff', 0.05);
  m.sign('mountTop', 'n', -3, 1.6, 'run32_sign_7', 4, 1.5, '#ffffff', 0.04);
  m.art('mount', 'n', -5, 2.1, 'run32_robot', 1.35, 1.8);
  m.art('mount', 'w', -12.3, 2.2, 'run32_dust', 0.9, 1.2);
  for (const x of [-9.5, 3.5]) k.deco('run32_duct', x, 7.2, -14, Q);
  const tall = { tall: true, priority: 5 };
  lit(k, 'mount', -8.6, 5, -14.6, WARM, 52, 13, tall);
  lit(k, 'mount', 2.8, 5, -14.6, WARM, 52, 13, tall);
  lit(k, 'mount', -3.4, 2, -14, COLOR.amber, 12, 6, { priority: 3 });
  m.npc('cmdOperator', -5.1, -11.6, 0.2);
}

/* ───────────── 8–10. test, pakowanie, wysyłka ───────────── */

function pack(k, m) {
  const z = -14,
    y = 0.61,
    high = 3.01,
    up = 15.5,
    down = 21.06,
    turn = 26.51;
  k.solid(R(8.38, 8.9, z - 0.75, z + 0.75), 0.2, 1.7, COAL, still);
  k.solid(R(8.38, 8.9, z - 0.82, z + 0.82), 1.7, 1.86, HONEY, still);
  k.deco('run32_packer', 10.34, 0, z, 0);
  body(k, 8.84, 11.7, 0, 3.2, z - 1.32, z + 1.32);
  belt(k, 'run32_belt_low', 'x', z, 10.72, 14.72, 0, 0.67, 0.6);
  belt(k, 'run32_belt_low', 'x', z, 21.84, 25.84, 0, 0.67, 0.6);
  belt(k, 'run32_belt_low', 'z', turn, -20.67, -14.67, 0, 0.67, 0.6);
  k.arena.qaIgnore(
    'modelInPassage',
    'run32_belt_low',
    { x: turn, z: -19.67 },
    'otwór towarowy: taśma ze skrzyniami, obok jest osobne wyjście na rampę',
  );
  // Narożnik z obrotnicą.
  k.solid(R(25.84, 27.18, -14.67, -13.33), 0, 0.56, HONEY, still);
  k.solid(R(25.9, 27.12, -14.61, -13.39), 0.56, 0.598, 'run32_silver', still);
  for (const x of [17.28, 19.28]) k.deco('run32_bridge_wide', x, 3, z, Q);
  body(k, up + 0.8, down - 0.8, 2.76, 3.1, z - 0.66, z + 0.66);
  for (const x of [up, down]) {
    k.deco('run32_cratelift', x, 0, z, Q);
    for (const dx of [-0.78, 0.78]) {
      for (const dz of [-0.78, 0.78])
        body(
          k,
          x + dx - 0.05,
          x + dx + 0.05,
          0,
          4.7,
          z + dz - 0.05,
          z + dz + 0.05,
        );
      body(k, x + dx - 0.04, x + dx + 0.04, 0.6, 4.7, z - 0.06, z + 0.06);
    }
    body(k, x - 0.83, x + 0.83, 4.6, 4.7, z - 0.83, z + 0.83);
    body(k, x - 0.78, x + 0.78, 0, 0.6, z - 0.72, z + 0.72);
  }
  const route = [
    [9.5, y, z],
    [up, y, z],
    [up, high, z],
    [down, high, z],
    [down, y, z],
    [turn, y, z],
    [turn, y, -26],
  ];
  conveyor(k, 'run32_crate', route, {
    cornerM: 0.35,
    count: 10,
    beatS: 6.4,
    holdShare: 0.2,
    drive: 'skrzynie',
    solid: vec(1.12, 1.27, 1.12),
  });
  // Wyspy i ładunki.
  m.put('run32_pallet', 11.2, -17.7, Q);
  m.put('run32_pallet', 22.8, -17.6, 0);
  m.put('run32_pallet', 13.4, -10.2, 0);
  m.put('run32_pallet', 24.4, -10.6, 0);
  m.put('run32_rejects', 18.8, -10.8, 0.0);
  m.put('run32_reels', 17.2, -18.6, 0);
  m.put('run32_stocker', 20.6, -17.6, Q);
  m.put('run32_metro', 10.4, -10.6, 0);
  // Ramię układa skrzynki obok pakowarki.
  feeder(k, 12.1, -12.1);
  arm(k, 13.4, -12.1, 0, [-1.3, 0.98, 0], [0.5, 1.4, 1.5], {
    periodS: 5.2,
    drive: 'skrzynie',
  });
  m.against('pack', 'e', -10.4, 'run32_gascab');
  m.sign('packTop', 'n', 18, 1.6, 'run32_sign_9', 4, 1.5, '#ffffff', 0.04);
  m.sign('pack', 'n', 23.4, 3.3, 'run32_sign_10', 1.6, 0.6, '#ffffff', 0.05);
  m.sign('pack', 'w', -11.9, 3.2, 'run32_sign_8', 1.5, 0.56, '#ffffff', 0.05);
  m.art('pack', 'n', 9.7, 2.1, 'run32_gown', 1.05, 1.4);
  m.art('pack', 's', 12.4, 2.1, 'run32_plan', 1.6, 1.2);
  voice(k, m, 'pack', 's', 17.6, 2.6, 0.9);
  for (const x of [13, 23]) k.deco('run32_duct', x, 7.2, -14, Q);
  const tall = { tall: true, priority: 5 };
  lit(k, 'pack', 13, 5, -14.4, WARM, 56, 14, tall);
  lit(k, 'pack', 24, 5, -14.4, WARM, 56, 14, tall);
  lit(k, 'pack', 18.3, 2, -14, COLOR.amber, 14, 6.5, { priority: 3 });
}
