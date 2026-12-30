// Terminal transportowy Kurogane Arms (run22): hala przeładunkowa z suwnicami, plac kontenerów
// i zaplecze terminalu. X na wschód, Z na południe; wejście od południa, wyjście bramą doku na północy.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { life } from './_run22Life.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);
const DECOR = JSON.parse(
  readFileSync(
    new URL('../../../src/world/decorBounds.json', import.meta.url),
    'utf8',
  ),
);
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2,
  PI = Math.PI;
const still = { walkable: false },
  hidden = { visible: false, walkable: false };

export const START_X = -18,
  EXIT_X = 6;
const HALL_H = 12,
  LOW_H = 4.2,
  MID_H = 6,
  STORE_H = 7.5;

const FLOOR = 'trm_floor_epoxy',
  LANE = 'trm_floor_lane',
  PANEL = 'trm_wall_panel',
  CONC = 'trm_wall_concrete',
  OFFICE = 'trm_office_wall',
  ROOF = 'trm_ceiling';

/** Pomieszczenia: rzut [x0, x1, z0, z1], wysokość, posadzka, ściany. */
export const ROOMS = {
  hall: {
    r: [-12, 24, -24, 10],
    h: HALL_H,
    floor: FLOOR,
    name: 'Hala przeładunkowa',
  },
  yard: {
    r: [24, 36, -24, 10],
    h: HALL_H,
    floor: FLOOR,
    name: 'Strefa kontenerów',
  },
  control: {
    r: [-12, 6, 10, 24],
    h: LOW_H,
    floor: 'brk_floor_epoxy',
    name: 'Kontrola przesyłek',
  },
  storage: {
    r: [6, 24, 10, 24],
    h: STORE_H,
    floor: FLOOR,
    name: 'Magazyn sprzętu',
  },
  secret: {
    r: [24, 36, 10, 24],
    h: STORE_H,
    floor: 'gol_floor',
    name: 'Załadunek tajnych przesyłek',
  },
  checkpoint: {
    r: [-24, -12, 10, 24],
    h: LOW_H,
    floor: 'cmd_floor_graphite',
    name: 'Punkt kontroli bezpieczeństwa',
  },
  operators: {
    r: [-24, -12, -4, 10],
    h: LOW_H,
    floor: 'cmd_carpet',
    name: 'Operatorzy terminalu',
  },
  tech: {
    r: [-24, -12, -24, -4],
    h: LOW_H,
    floor: 'pst_floor_concrete',
    name: 'Pomieszczenie techniczne',
  },
  workshop: {
    r: [-36, -24, -24, -4],
    h: MID_H,
    floor: 'brk_floor_epoxy',
    name: 'Warsztat pojazdów autonomicznych',
  },
  office: {
    r: [-36, -24, -4, 10],
    h: LOW_H,
    floor: 'lux_carpet_warm',
    name: 'Biuro kierownika transportu',
  },
  lockers: {
    r: [-36, -24, 10, 24],
    h: LOW_H,
    floor: 'brk_tile',
    name: 'Szatnia i pokój socjalny',
  },
};

/** Otwory: ściana wzdłuż `axis` na linii `at`, środek `c`, szerokość `w`, od `y0` do `y1`. */
const O = (axis, at, c, w, y1 = 2.4, y0 = 0, glass = false) => ({
  axis,
  at,
  c,
  w,
  y0,
  y1,
  glass,
});
const OPENINGS = [
  O('z', -12, 17, 2.4),
  O('x', 10, -18, 2),
  O('z', -24, 20, 2),
  O('x', 10, -30, 2),
  O('z', -24, 6, 2),
  O('x', -4, -30, 3, 3),
  O('z', -24, -14, 2.4),
  O('x', -4, -14, 2),
  O('z', -12, -1, 2.4),
  O('z', -12, 5.5, 6, 2.7, 1.0, true),
  O('z', -12, -20, 2.4),
  O('x', 10, -3, 4, 3.4),
  O('x', 10, 3, 3.6, 2.8, 1.0, true),
  O('x', 10, 15, 4.4, 4.2),
  O('z', 24, -4, 16, 9),
  O('z', 24, 17, 2),
  O('x', 10, 30, 2.4, 2.6),
  O('z', 6, 20, 2),
];

/** Ściany: [oś, linia, od, do, wysokość, materiał]. */
const WALLS = [
  ['x', 10, -36, -24, LOW_H, OFFICE],
  ['x', 10, -24, -12, LOW_H, OFFICE],
  ['x', 10, -12, 24, HALL_H, CONC],
  ['x', 10, 24, 36, HALL_H, CONC],
  ['x', -4, -36, -24, MID_H, CONC],
  ['x', -4, -24, -12, LOW_H, CONC],
  ['z', -24, -24, -4, MID_H, CONC],
  ['z', -24, -4, 24, LOW_H, OFFICE],
  ['z', -12, -24, 10, HALL_H, CONC],
  ['z', -12, 10, 24, LOW_H, OFFICE],
  ['z', 6, 10, 24, STORE_H, CONC],
  ['z', 24, -24, 10, HALL_H, PANEL],
  ['z', 24, 10, 24, STORE_H, CONC],
];

function wall(k, [axis, at, a, b, h, material]) {
  const cuts = OPENINGS.filter(
    (o) => o.axis === axis && o.at === at && o.c > a && o.c < b,
  );
  segmentedWall(
    k,
    axis,
    at,
    a,
    b,
    0,
    h,
    material,
    cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]),
    0.4,
  );
  for (const o of cuts.filter((o) => o.glass)) {
    const [w, d] = axis === 'x' ? [o.w, 0.06] : [0.06, o.w];
    const [x, z] = axis === 'x' ? [o.c, at] : [at, o.c];
    box(k, x, (o.y0 + o.y1) / 2, z, w, o.y1 - o.y0, d, 'glass_clear', still);
    // Rama okna i parapet.
    box(
      k,
      x,
      o.y0 + 0.03,
      z,
      axis === 'x' ? o.w + 0.1 : 0.5,
      0.06,
      axis === 'x' ? 0.5 : o.w + 0.1,
      'metal',
      still,
    );
  }
}

/** Model z kolizją z obwiedni; kąt wielokrotnością 90° (kolider osiowy). */
function put(k, model, x, y, z, yaw = 0, scale = 1) {
  const { min, max } = bounds(model);
  const cx = ((min[0] + max[0]) / 2) * scale,
    cz = ((min[2] + max[2]) / 2) * scale;
  const w = (max[0] - min[0]) * scale,
    h = (max[1] - min[1]) * scale,
    d = (max[2] - min[2]) * scale;
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw, scale === 1 ? undefined : scale);
  box(
    k,
    x + cx * Math.cos(yaw) + cz * Math.sin(yaw),
    y + (min[1] * scale + max[1] * scale) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw),
    odd ? d : w,
    h,
    odd ? w : d,
    'metal',
    hidden,
  );
}
/** Ściana wewnętrzna ma 0,4 m (lico 0,2 m od linii pokoju); obwód zewnętrzny leży już za linią (lico równo z linią). */
function wallHalf(room, side) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  return { n: z0 === -24, s: z1 === 24, w: x0 === -36, e: x1 === 36 }[side]
    ? 0
    : 0.2;
}
/** Przy ścianie pokoju `room` po stronie n/s/w/e, `along` = x (n, s) albo z (w, e); front do wnętrza. */
function against(
  k,
  room,
  side,
  along,
  model,
  { y = 0, collide = true, gap = 0.02 } = {},
) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const b = bounds(model);
  const back = -b.min[2] + gap + wallHalf(room, side);
  const [x, z, yaw] = {
    n: [along, z0 + back, 0],
    s: [along, z1 - back, PI],
    w: [x0 + back, along, Q],
    e: [x1 - back, along, -Q],
  }[side];
  if (collide) put(k, model, x, y, z, yaw);
  else k.deco(model, x, y, z, yaw);
  return { x, z, yaw };
}
function decal(
  k,
  texture,
  x,
  y,
  z,
  w,
  h,
  yaw = 0,
  surface = 'wall',
  opacity = 1,
) {
  k.decals.push({
    texture,
    textureFolder: texture.includes('_screen_') ? 'screens' : 'posters',
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity,
  });
}
/** Naklejka na ścianie pokoju (przód do wnętrza). */
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const f = wallHalf(room, side) + 0.015;
  const [x, z, yaw] = {
    n: [along, z0 + f, 0],
    s: [along, z1 - f, PI],
    w: [x0 + f, along, Q],
    e: [x1 - f, along, -Q],
  }[side];
  decal(k, texture, x, y, z, w, h, yaw);
}
/** Neon-napis na ścianie pokoju (przód do wnętrza). */
function wallSign(k, room, side, along, y, texture, w, tint, flicker = 0.08) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const f = wallHalf(room, side) + 0.06;
  const [x, z, yaw] = {
    n: [along, z0 + f, 0],
    s: [along, z1 - f, PI],
    w: [x0 + f, along, Q],
    e: [x1 - f, along, -Q],
  }[side];
  k.neon(texture, x, y, z, w, w / 2, yaw, tint, flicker);
}
/** Oprawy sufitowe pokoju `room` (górą do sufitu); `model` z obwiedni. */
function ceiling(k, room, points, model = 'off_ceiling_light_panel', yaw = 0) {
  const y = ROOMS[room].h - bounds(model).max[1];
  for (const [x, z] of points) k.deco(model, x, y, z, yaw);
}
/** Belka LED w kolorze akcentu pokoju pod sufitem i światło punktowe tuż pod nią. */
function accent(k, room, color, x, z, yaw, { power = 5, range = 6 } = {}) {
  const h = ROOMS[room].h;
  k.deco(`trm_led_bar_${color}`, x, h, z, yaw);
  light(k, x, h - 0.55, z, COLOR[color], power, range);
}
const light = (k, x, y, z, color, power, range, floorY = 0, flicker) =>
  k.light(x, y, z, color, power, range, {
    floorY,
    ...(flicker ? { flicker } : {}),
  });
const worker = (k, id, x, z, yaw, state) =>
  k.civilians.push({
    id,
    position: vec(x, 0, z),
    yaw,
    ...(state ? { state } : {}),
  });

/* ───────────── bryła ───────────── */

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, room === ROOMS.hall ? -20.5 : z0, z1), 0, room.floor);
    k.solid(
      R(x0, x1, z0, z1),
      room.h,
      room.h + 0.4,
      room.h === HALL_H ? ROOF : 'mtr_ceiling',
      {
        ceiling: true,
        walkable: false,
      },
    );
  }
  // Pas doków przy północnej ścianie hali: inna posadzka (pas ruchu wózków).
  deck(k, R(-12, 24, -24, -20.5), 0, LANE);
  for (const w of WALLS) wall(k, w);
  // Ściana nad otworem hala → plac i nad bramą magazynu domyka segmentedWall; obrys robi perimeter().
  k.perimeter({
    heights: [HALL_H + 0.6, HALL_H + 0.6, HALL_H + 0.6],
    thickness: 1.2,
    material: CONC,
  });
}

/* ───────────── hala przeładunkowa ───────────── */

function hall(k) {
  // Słupy pod torami suwnic (x = −8 i 8), co 8 m.
  for (const x of [-8, 8])
    for (const z of [-18, -10, -2, 6]) {
      box(k, x, 4.8, z, 0.6, 9.6, 0.6, 'mtr_yellow', still);
      box(k, x, 0.6, z, 0.9, 1.2, 0.9, 'concrete', still);
    }
  // Tory suwnic na słupach i na wschodniej ścianie.
  for (const x of [-8, 8, 23.55])
    box(k, x, 9.85, -7, 0.5, 0.5, 34, 'metal', still);
  k.deco('wh_overhead_crane', 0, 9.9, -11, 0);
  k.deco('wh_overhead_crane', 16, 9.9, -2, 0);
  // Kontener na haku suwnicy: zawieszony nad głowami, liny do mostu.
  // Zrzucany przez mechanizm `crane-drop` (_run22Life.mjs).
  // Kratownice dachu i lampy hali.
  for (const z of [-21, -15, -9, -3, 3, 9])
    for (const x of [-6, 6, 18]) k.deco('trm_truss', x, HALL_H - 0.05, z, 0);
  // Rytm świateł: kolor oprawy zmienia się po przekątnej siatki; światło punktowe ma tylko sześć opraw (limit budżetu).
  const hb = {
    warm: 'trm_highbay',
    amber: 'trm_highbay_amber',
    blue: 'trm_highbay_blue',
  };
  for (const [x, z, c, power, flicker] of [
    [-6, -15, 'warm', 26],
    [6, -15, 'amber', 0],
    [18, -15, 'blue', 22],
    [-6, -3, 'amber', 22],
    [6, -3, 'warm', 15, { pattern: 'fail', strength: 0.6 }],
    [18, -3, 'blue', 0],
    [-6, 9, 'amber', 0],
    [6, 9, 'blue', 22],
    [18, 9, 'warm', 24, { pattern: 'buzz', strength: 0.2 }],
  ]) {
    k.deco(hb[c], x, HALL_H - 1.45, z, 0);
    if (power) light(k, x, 7.6, z, COLOR[c], power, 18, 0, flicker);
  }
  // Świetlówki liniowe w suficie między kratownicami (bez światła punktowego).
  for (const z of [-18, -6, 6])
    for (const x of [-6, 6, 18])
      k.deco('fus_highbay_light_strip', x, HALL_H - 0.35, z, 0);
  // Belki LED pod torami suwnic: bursztyn przy zachodnim i wschodnim torze, błękit przy środkowym.
  for (const [x, c] of [
    [-8, 'amber'],
    [8, 'blue'],
    [23.55, 'amber'],
  ])
    for (const z of [-22, -14, -6, 2]) k.deco(`trm_led_bar_${c}`, x, 9.6, z, Q);
  // Oznaczenia na posadzce: ramki wokół słupów, linia pasa pieszego, linia pasa doków i przejścia do pomieszczeń.
  for (const x of [-8, 8])
    for (const z of [-18, -10, -2, 6]) k.deco('trm_floor_frame', x, 0, z, 0);
  for (const z of [-18, -14, -10, -6, -2, 2, 6])
    k.deco('trm_floor_line', -10, 0, z, Q);
  for (const x of [-10, -6, -2, 2, 6, 10, 14, 18, 22])
    k.deco('trm_floor_line', x, 0, -20.2, 0);
  k.deco('trm_crosswalk', -3, 0, 8.8, 0);
  k.deco('trm_crosswalk', 15, 0, 8.8, 0);
  // Kanały wentylacyjne pod dachem wzdłuż zachodniej ściany.
  for (const x of [-10, -6, -2, 2])
    k.deco('trm_duct', x, HALL_H - 1.6, -23.1, 0);
  for (const z of [-19, -15, -11])
    k.deco('trm_duct', -11.1, HALL_H - 2.8, z, Q);

  // Doki: dwie zamknięte bramy i otwarta brama wyjazdowa (wyjście z mapy).
  for (const x of [-4, 16]) {
    k.deco('trm_shutter', x, 0, -23.78, 0);
    box(k, x, 2.4, -23.8, 4.6, 4.8, 0.3, 'metal', hidden);
    for (const dx of [-1.6, 1.6])
      k.deco('trm_dock_bumper', x + dx, 0.4, -23.78, 0);
    k.deco('met_signal_lamp', x + 2.6, 4.4, -23.7, 0);
    light(k, x + 2.2, 4.6, -23.2, COLOR.amber, 4, 6, 0, {
      pattern: 'pulse',
      strength: 0.7,
    });
    wallSign(
      k,
      'hall',
      'n',
      x,
      6.35,
      'targ_sign_dostawy',
      3.2,
      COLOR.amber,
      0.05,
    );
  }
  k.deco('trm_shutter_open', EXIT_X, 0, -23.75, 0);
  decal(k, 'brk_sign_exit', EXIT_X, 3.75, -23.99, 2.4, 0.6);
  decal(k, 'trm_bay_numbers', EXIT_X, 5.6, -23.985, 2.4, 1.2, 0);
  light(k, EXIT_X, 3.6, -23.4, COLOR.green, 5, 7, 0);
  decal(k, 'trm_kurogane_stencil', -4, 9.4, -23.985, 7, 3.5, 0);
  decal(k, 'trm_kurogane_stencil', 16, 9.4, -23.985, 7, 3.5, 0);
  for (const x of [-8.5, 0.5, 10.5, 20.5])
    put(k, 'trm_bollard', x, 0, -20.9, 0);

  // Ładunek w hali: kontenery jako osłony, palety i roboty na pasie.
  put(k, 'port_container_40_olive', 14, 0, -12.5, 0);
  put(k, 'port_container_40_ochre', 14, 2.59, -12.5, 0);
  decal(k, 'trm_we_deliver', 14, 1.4, -11.27, 6, 1.5, 0);
  put(k, 'port_container_20_olive', 1, 0, 2.5, Q);
  put(k, 'port_container_20_ochre', -3.5, 0, -15, 0);
  decal(k, 'trm_kurogane_stencil', -3.5, 1.4, -13.77, 3, 1.5, 0);
  put(k, 'port_container_20_navy', 18.5, 0, 4.5, 0);
  put(k, 'trm_crate_secure', 18, 2.59, 4.5, 0);
  for (const [x, z, m, yaw] of [
    [-5.6, -6, 'trm_pallet_wrapped', 0],
    [-4.2, -6, 'trm_pallet_wrapped_b', 0],
    [-5.6, -4.8, 'trm_pallet_wrapped_b', 0],
    [4.6, -6.2, 'city_crates', 0.3],
    [5.8, -5.6, 'bw_targ_crate_stack', -0.4],
    [11, 2, 'trm_crate_long', 0],
    [11, 3.1, 'trm_crate_long', 0],
    [20, -5.5, 'trm_pallet_wrapped', Q],
    [21.2, -5.5, 'trm_pallet_wrapped', Q],
  ])
    put(k, m, x, 0, z, yaw);
  put(k, 'trm_crate_secure', 11, 0.8, 2.55, 0);
  put(k, 'wh_forklift', 3.2, 0, -17.5, Q * 0.8);
  put(k, 'trm_agv_loaded', -1, 0, -19, Q);
  put(k, 'trm_agv', 9.5, 0, -19.2, -Q);
  put(k, 'trm_agv_loaded', 20, 0, -0.5, 0.4);
  put(k, 'wh_conveyor_scanner', 12.5, 0, -19.6, 0);
  put(k, 'trm_parcel_shelf', 22.4, 0, -14, -Q);
  put(k, 'trm_parcel_shelf_b', 22.4, 0, -10.4, -Q);
  for (const z of [-7, -5]) put(k, 'trm_railing', 23.2, 0, z, Q);
  put(k, 'wh_wall_terminal', -11.47, 1.0, -8, Q);
  decal(k, 'trm_screen_manifest', -11.25, 1.55, -8, 0.95, 0.6, Q);
  decal(k, 'trm_hazard_sign', -11.79, 3.2, -11, 3, 1.5, Q);
  decal(k, 'trm_hazard_sign', 23.79, 3.4, -16, 3, 1.5, -Q);
  // Linie bezpieczeństwa wokół słupów i pas pieszy przy oknie operatorów.
  k.fx('steam', 22.6, 0.4, -22.6, 0.4);
  k.fx('sparks', 0, 9.2, -11, 0.2);
}

/* ───────────── plac kontenerów ───────────── */

function yard(k) {
  // Dwie kolumny kontenerów 40' wzdłuż Z, alejka x 28,2…31,8 wolna; przerwa przy otworze z hali.
  const tint = ['olive', 'ochre', 'navy', 'ochre'];
  for (const [x, z, n, len, c] of [
    [27, -17, 3, 40, 1],
    [27, 4, 2, 20, 2],
    [33, -6, 2, 40, 3],
    [33, -20, 3, 20, 0],
    [33, 5.7, 1, 20, 1],
  ])
    for (let j = 0; j < n; j++)
      put(k, `port_container_${len}_${tint[(c + j) % 4]}`, x, j * 2.59, z, Q);
  decal(k, 'trm_we_deliver', 28.24, 3.9, -17, 8, 2, Q);
  decal(k, 'trm_kurogane_stencil', 31.76, 1.4, -6, 5, 2.5, -Q);
  decal(k, 'trm_bay_numbers', 31.76, 1.4, -20, 2.4, 1.2, -Q);
  // Oznaczenia tras serwisowych pod torami suwnicy. Zachowujemy oba obejścia.
  for (const [x, yaw] of [[24.215, Q], [35.985, -Q]])
    decal(k, 'trm_hazard_sign', x, 1.65, -17, 2.8, 1.4, yaw);
  decal(k, 'trm_biological', 28.24, 1.35, 4, 2.4, 1.2, Q);
  decal(k, 'trm_top_secret', 31.76, 1.35, 5.7, 2.4, 1.2, -Q);
  k.deco('wh_overhead_crane', 30, 9.9, -10, Q, 0.74);
  for (const x of [24.45, 35.55])
    box(k, x, 9.85, -7, 0.5, 0.5, 34, 'metal', still);
  for (const z of [-21, -15, -9, -3, 3, 9])
    k.deco('trm_truss', 30, HALL_H - 0.05, z, 0);
  for (const [z, c, power, flicker] of [
    [-15, 'warm', 14],
    [-3, 'amber', 0],
    [9, 'blue', 13, { pattern: 'buzz', strength: 0.3 }],
  ]) {
    k.deco(
      c === 'warm' ? 'trm_highbay' : `trm_highbay_${c}`,
      30,
      HALL_H - 1.45,
      z,
      0,
    );
    if (power) light(k, 30, 7.6, z, COLOR[c], power, 14, 0, flicker);
  }
  for (const z of [-18, -6, 6])
    k.deco('fus_highbay_light_strip', 30, HALL_H - 0.35, z, Q);
  // Belki LED pod torami suwnic nad alejką placu.
  for (const [x, c] of [
    [24.45, 'blue'],
    [35.55, 'amber'],
  ])
    for (const z of [-22, -18, -14, -10, -6, -2, 2, 6])
      k.deco(`trm_led_bar_${c}`, x, 9.6, z, Q);
  // Ostrzegawcze światła obrotowe przy alejce.
  for (const z of [-7, 1]) {
    k.deco('met_signal_lamp', 35.7, 3.5, z, -Q);
    light(k, 35, 3.5, z, COLOR.amber, 4, 7, 0, {
      pattern: 'pulse',
      strength: 0.8,
    });
  }
  put(k, 'trm_agv_loaded', 30, 0, -1.5, 0.1);
  put(k, 'trm_pallet_wrapped', 30.4, 0, -22.4, 0);
  // Słupki po bokach bramy (x 28,8…31,2), nie w jej świetle.
  put(k, 'trm_bollard', 28.5, 0, 9, 0);
  put(k, 'trm_bollard', 31.5, 0, 9, 0);
}

/* ───────────── kontrola przesyłek ───────────── */

function control(k) {
  put(k, 'trm_sort_table', -5, 0, 14.4, 0);
  put(k, 'trm_sort_table', -5, 0, 19, 0);
  put(k, 'wh_conveyor_scanner', 0.8, 0, 14.4, 0);
  for (const x of [-9.8, -7.4])
    against(k, 'control', 's', x, 'trm_parcel_shelf');
  against(k, 'control', 's', 2.6, 'trm_parcel_shelf_b');
  against(k, 'control', 'e', 15, 'off_desk_pod');
  put(k, 'off_office_chair', 3.4, 0, 15, Q);
  against(k, 'control', 'e', 22.6, 'lab_locker_bank');
  // Między z 15,8 a 18,2 są drzwi: drugi terminal na pełnej ścianie za nimi.
  for (const z of [13.2, 19.6]) {
    against(k, 'control', 'w', z, 'wh_wall_terminal', {
      y: 1.0,
      collide: false,
    });
    // Obraz na ekranie terminala, nie na ścianie za jego obudową.
    decal(k, z === 13.2 ? 'trm_screen_manifest' : 'trm_screen_alert', -11.56, 1.55, z, 0.95, 0.6, Q);
  }
  wallDecal(k, 'control', 's', -3, 2.7, 'trm_kurogane_stencil', 3.2, 1.6);
  wallDecal(k, 'control', 's', -8.6, 3.05, 'trm_screen_manifest', 1.7, 1.06);
  k.deco('trm_notice_board', -5, 1.2, 10.22, 0);
  decal(k, 'trm_manifest', -5.2, 1.65, 10.24, 0.36, 0.48, 0);
  for (const [x, z, m] of [
    [-1.5, 21.6, 'trm_pallet_wrapped'],
    [0.5, 12.6, 'trm_agv'],
    [-9.6, 12.8, 'trm_pallet_wrapped_b'],
  ])
    put(k, m, x, 0, z, 0);
  for (const x of [-8, -2, 4]) k.deco('trm_highbay_short', x, LOW_H, 17, 0);
  for (const [x, p, f] of [
    [-8, 6, undefined],
    [4, 6, undefined],
  ])
    light(k, x, 3.3, 17, COLOR.warm, p, 8, 0, f);
  ceiling(k, 'control', [
    [-8, 12.2],
    [-2, 12.2],
    [4, 11.6],
    [-8, 21.8],
    [-2, 21.8],
    [4, 21.6],
  ]);
  accent(k, 'control', 'green', -5, 16.7, 0);
  worker(k, 'terminalWorker', -5, 13.1, 0.1);
  worker(k, 'terminalWorker', -6.5, 20.4, PI);
  worker(k, 'terminalWorker', 3.4, 16.2, 2.5);
}

/* ───────────── magazyn sprzętu ───────────── */

function storage(k) {
  for (const z of [13.6, 17.8])
    for (const x of [10.5, 14.5, 18.5]) {
      k.deco('wh_pallet_rack', x, 0, z);
      // Lewa wnęka jest pusta aż do dolnej belki półki. Po prawej stoi paleta.
      const body = { ...hidden, bullets: false };
      for (const dx of [-1.92, 0, 1.92])
        box(k, x + dx, 3, z, 0.14, 6, 1.17, 'metal', body);
      box(k, x + 0.96, 0.445, z, 1.6, 0.89, 0.96, 'metal', body);
      for (const y of [1.65, 3.65, 5.65])
        box(k, x, y + 0.125, z, 3.9, 0.25, 1.14, 'metal', body);
      box(k, x, 2.37, z, 3.48, 0.96, 0.92, 'metal', body);
      box(k, x - 0.96, 4.17, z, 1.56, 0.56, 0.92, 'metal', body);
    }
  against(k, 'storage', 's', 9, 'lab_prototype_weapon_rack');
  against(k, 'storage', 's', 12, 'lab_prototype_weapon_rack');
  against(k, 'storage', 's', 16, 'wh_workbench_weapons');
  against(k, 'storage', 'e', 20.8, 'trm_parcel_shelf');
  put(k, 'trm_crate_secure', 21.4, 0, 12.2, 0);
  put(k, 'trm_crate_secure', 21.4, 1.0, 12.2, 0.2);
  decal(k, 'trm_top_secret', 21.4, 0.55, 12.71, 1, 0.5, 0);
  put(k, 'trm_crate_secure', 7.8, 0, 22.4, Q);
  decal(k, 'trm_top_secret', 8.31, 0.55, 22.4, 1, 0.5, Q);
  put(k, 'wh_forklift', 13, 0, 21.55, PI);
  put(k, 'trm_crate_long', 20.2, 0, 19.8, Q);
  for (const x of [9, 15, 21]) {
    k.deco(x === 15 ? 'trm_highbay_amber' : 'trm_highbay', x, STORE_H, 15.7, 0);
    if (x !== 15)
      light(
        k,
        x,
        5.0,
        15.7,
        COLOR.warm,
        9,
        10,
        0,
        x === 21 ? { pattern: 'fail', strength: 0.5 } : undefined,
      );
  }
  for (const x of [12, 18]) k.deco('trm_led_bar_amber', x, STORE_H, 12, 0);
  light(k, 14, 7.0, 12, COLOR.amber, 4, 8);
  wallDecal(k, 'storage', 'w', 17, 4.2, 'trm_kurogane_stencil', 4, 2);
  wallDecal(k, 'storage', 's', 15, 4.9, 'trm_top_secret', 3.2, 1.6);
  worker(k, 'terminalWorker', 16, 21.6, -2.4);
}

/* ───────────── załadunek tajnych przesyłek ───────────── */

function secret(k) {
  // Przejście od placu pilnuje bramka-skaner; strażnik przy biurku.
  k.deco('bw_stn_scanner_arch', 30, 0, 10.6, 0);
  against(k, 'secret', 'w', 13, 'lab_security_desk');
  worker(k, 'terminalGuard', 26.4, 14.2, -Q);
  put(k, 'trm_iskra_case', 30, 0, 21.4, PI);
  decal(k, 'trm_iskra_label', 30, 0.88, 21.12, 0.42, 0.28, PI);
  light(k, 30, 1.5, 20.8, COLOR.violet, 4, 5);
  wallDecal(k, 'secret', 's', 30, 2.2, 'trm_iskra_label', 1.5, 1);
  for (const [x, z] of [
    [33.6, 21.2],
    [33.6, 19.8],
  ])
    put(k, 'trm_crate_bio', x, 0, z, PI);
  decal(k, 'trm_biological', 33.6, 0.55, 19.27, 1, 0.5, PI);
  put(k, 'trm_crate_secure', 34.2, 0, 15, -Q);
  put(k, 'trm_crate_secure', 34.2, 1.0, 15, -Q);
  decal(k, 'trm_top_secret', 33.69, 0.55, 15, 1, 0.5, -Q);
  put(k, 'lab_anomaly_containment_pod', 26.6, 0, 21.2, 0);
  light(k, 26.6, 3.4, 21.2, COLOR.green, 3, 5, 0, {
    pattern: 'pulse',
    strength: 0.4,
  });
  put(k, 'trm_agv_loaded', 30.5, 0, 16.5, -0.3);
  k.deco('trm_highbay', 27, STORE_H, 16, 0);
  k.deco('trm_highbay_amber', 33, STORE_H, 16, 0);
  light(k, 27, 5, 16, COLOR.warm, 6, 9, 0, { pattern: 'buzz', strength: 0.25 });
  light(k, 33, 5, 16, COLOR.amber, 4, 8);
  ceiling(k, 'secret', [[30, 12.5]], 'fus_highbay_light_strip');
  decal(k, 'trm_manifest', 25.5, 0.95, 13.1, 0.3, 0.4, -Q, 'floor', 1);
  // Zabezpieczone szafy i skrzynie z bronią przy ścianach; fioletowy pas LED nad stanowiskiem ISKRA.
  for (const x of [26, 35])
    against(k, 'secret', 'n', x, 'lab_classified_cabinet');
  against(k, 'secret', 'e', 11.9, 'wh_weapon_case_stack');
  k.deco('trm_led_bar_violet', 30, STORE_H, 21, 0);
  ceiling(k, 'secret', [[26, 18]], 'fus_highbay_light_strip', Q);
}

/* ───────────── punkt kontroli bezpieczeństwa ───────────── */

function checkpoint(k) {
  // Bramki obrotowe z przejściem 2 m środkiem; skaner, kolejka i stanowisko ochrony. Akcent: błękit.
  put(k, 'off_security_turnstile', -21.6, 0, 16.5, 0, 0.75);
  put(k, 'off_security_turnstile', -14.4, 0, 16.5, 0, 0.75);
  k.deco('bw_stn_scanner_arch', -18, 0, 16.5, 0);
  wallDecal(k, 'checkpoint', 's', -18, 3.55, 'trm_kurogane_stencil', 2, 1); // nad bryłą drzwi (wys. 3 m)
  for (const dx of [-0.7, 0.7])
    box(k, -18 + dx, 1.25, 16.5, 0.12, 2.5, 0.9, 'metal', hidden);
  against(k, 'checkpoint', 'e', 13, 'lab_security_desk');
  against(k, 'checkpoint', 'w', 13.2, 'res_cctv_monitor_wall', {
    y: 0.2,
    collide: false,
  });
  put(k, 'off_office_chair', -14.4, 0, 12, 0.4);
  against(k, 'checkpoint', 'e', 21.6, 'lab_locker_bank');
  wallDecal(k, 'checkpoint', 'n', -18, 3.3, 'trm_kurogane_stencil', 3.6, 1.8);
  // Kolejka do bramek i ładunek oczekujący na kontrolę.
  for (const x of [-20.6, -15.4]) {
    k.deco('bw_stn_queue_post_set', x, 0, 22.4, Q);
    const body = { ...hidden, bullets: false };
    for (const z of [21.45, 23.35]) {
      box(k, x, 0.06, z, 0.36, 0.12, 0.36, 'metal', body);
      box(k, x, 0.56, z, 0.1, 0.88, 0.1, 'metal', body);
    }
    box(k, x, 0.91, 22.4, 0.04, 0.14, 1.9, 'metal', body);
  }
  against(k, 'checkpoint', 'w', 16.85, 'bw_stn_waiting_seats'); // pod ścianą zachodnią, między monitorami a przejściem (z 19…21)
  put(k, 'trm_crate_secure', -13.7, 0, 23.25, PI);
  put(k, 'mall_trash_bin', -22.9, 0, 10.8, 0);
  against(k, 'checkpoint', 'e', 16.3, 'met_station_clock', {
    y: 2.7,
    collide: false,
  });
  wallDecal(k, 'checkpoint', 'e', 18.9, 3.1, 'trm_screen_manifest', 2, 1.25);
  for (const z of [13, 20]) k.deco('wh_ceiling_lamp', -18, LOW_H - 0.45, z, 0);
  light(k, -18, 3.3, 20, COLOR.warm, 6, 8);
  ceiling(k, 'checkpoint', [
    [-22, 12.4],
    [-14.2, 12.4],
    [-22, 21.8],
    [-14.2, 19.2],
  ]);
  accent(k, 'checkpoint', 'blue', -18, 16.5, 0);
  worker(k, 'terminalGuard', -14.3, 13.2, -Q);
  worker(k, 'terminalGuard', -19.6, 17.6, 0.6);
}

/* ───────────── operatorzy terminalu ───────────── */

function operators(k) {
  // Pulpity przodem do okna na halę (wschód). Akcent: zieleń monitorów.
  put(k, 'fus_main_control_desk', -14.4, 0, 5.5, -Q);
  put(k, 'fus_diagnostic_console', -14.4, 0, 1.2, -Q);
  put(k, 'off_office_chair', -15.7, 0, 5.2, Q);
  put(k, 'off_office_chair', -15.7, 0, 1.6, Q - 0.4);
  against(k, 'operators', 'w', 3, 'res_cctv_monitor_wall', {
    y: 0.3,
    collide: false,
  });
  against(k, 'operators', 'w', -1.2, 'off_office_server_rack');
  against(k, 'operators', 'n', -20, 'trm_control_cabinet');
  against(k, 'operators', 's', -21.5, 'city_vending', { collide: true });
  put(k, 'off_desk_pod', -19.5, 0, 6.6, PI);
  // Zaplecze zmiany: kawa, drukarka, tablica grafików, segregator, kosz i zegar.
  against(k, 'operators', 'n', -22.4, 'off_coffee_machine');
  against(k, 'operators', 'n', -17, 'off_office_printer');
  against(k, 'operators', 'w', 8, 'off_whiteboard_wall', {
    y: 1.0,
    collide: false,
  });
  against(k, 'operators', 's', -14.5, 'off_filing_cabinet');
  against(k, 'operators', 's', -14.5, 'met_station_clock', {
    y: 2.7,
    collide: false,
  });
  put(k, 'mall_trash_bin', -23.1, 0, 9.3, PI);
  wallDecal(k, 'operators', 'n', -16.5, 1.8, 'trm_screen_alert', 1.6, 1.0);
  wallDecal(k, 'operators', 'n', -18.6, 3.2, 'mtr_sign_control', 2.8, 0.7);
  for (const z of [0, 6.5]) k.deco('wh_ceiling_lamp', -18, LOW_H - 0.45, z, 0);
  light(k, -18, 3.3, 6.5, COLOR.warm, 4, 7);
  ceiling(k, 'operators', [
    [-21.4, 0.6],
    [-21.4, 7.4],
    [-14.6, 8.6],
  ]);
  accent(k, 'operators', 'green', -14.4, 3.4, Q);
  worker(k, 'terminalWorker', -15.6, 4.0, -Q);
  worker(k, 'terminalWorker', -20.2, 2, 1.2);
}

/* ───────────── techniczne ───────────── */

function tech(k) {
  for (const x of [-22.6, -21.2, -19.8])
    against(k, 'tech', 'n', x, 'trm_control_cabinet');
  against(k, 'tech', 'w', -9, 'fus_wall_pipe_manifold', { collide: false });
  box(k, -23.57, 1.8, -9, 0.42, 3.6, 3.2, 'metal', hidden);
  put(k, 'city_generator', -16, 0, -21.6, 0);
  // Szafy sieciowe przy ścianie, przodem do pomieszczenia (bez widocznych tyłów od drzwi).
  for (const x of [-23.2, -22])
    against(k, 'tech', 's', x, 'off_office_server_rack');
  for (const z of [-20, -16, -12, -8])
    k.deco('met_pipe_run_ceiling', -15.8, LOW_H - 0.75, z, Q);
  // Dwa rzędy szaf serwerowych z korytkiem kablowym nad nimi.
  for (const x of [-20.4, -19.2, -18, -16.8]) {
    put(k, 'wh_server_rack', x, 0, -16.6, 0);
    put(k, 'wh_server_rack', x, 0, -11.4, PI);
  }
  for (const z of [-16.6, -11.4]) k.deco('vlt_cable_tray', -18.6, LOW_H, z, 0);
  against(k, 'tech', 'e', -9, 'met_cable_bundle_wall', {
    y: 2.6,
    collide: false,
  });
  against(k, 'tech', 's', -20.5, 'mall_trash_bin');
  // Zaplecze techników: transformator, skrzynki rozdzielcze, stół serwisowy, tablica, wózek, klimatyzator.
  against(k, 'tech', 'n', -13.5, 'fus_pulse_transformer');
  against(k, 'tech', 'w', -18.2, 'fus_junction_box');
  against(k, 'tech', 'w', -21, 'fus_junction_box');
  against(k, 'tech', 'n', -17.6, 'met_bench_station');
  against(k, 'tech', 'n', -17.6, 'off_whiteboard_wall', {
    y: 1.15,
    collide: false,
  });
  k.deco('trm_notice_board', -12.215, 1.1, -14, -Q);
  against(k, 'tech', 'e', -16.5, 'city_ac_unit', { y: 2.5, collide: false });
  put(k, 'trm_tool_cart', -14, 0, -14.6, -0.3);
  wallSign(k, 'tech', 'n', -17.6, 3.45, 'off_it_repro', 2.0, COLOR.blue);
  // Ukryta wiadomość nisko przy rogu, widoczna dla uważnego gracza.
  decal(k, 'trm_evil_corp', -22.4, 2.75, -23.985, 0.9, 0.34, 0);
  light(k, -15, 3.75, -14, COLOR.warm, 6, 8, 0, {
    pattern: 'fail',
    strength: 0.5,
  });
  ceiling(k, 'tech', [
    [-21, -20.6],
    [-15, -19.4],
    [-21, -14.4],
    [-15, -8.6],
    [-21, -8.6],
  ]);
  accent(k, 'tech', 'blue', -13.0, -14, Q);
  k.fx('steam', -23.2, 2.6, -9, 0.3);
}

/* ───────────── warsztat pojazdów autonomicznych ───────────── */

function workshop(k) {
  put(k, 'trm_agv_lift', -32, 0, -18, 0);
  put(k, 'trm_agv_lift', -32, 0, -10, 0);
  against(k, 'workshop', 'w', -21, 'res_garage_tool_wall', { collide: false });
  against(k, 'workshop', 'w', -14, 'res_garage_tool_wall', { collide: false });
  for (const z of [-21, -14]) {
    box(k, -35.755, 0.48, z, 0.45, 0.96, 3.4, 'metal', hidden);
    box(k, -35.91, 1.58, z, 0.14, 1.24, 3.4, 'metal', hidden);
  }
  against(k, 'workshop', 'n', -27, 'res_drone_charging_dock');
  against(k, 'workshop', 'n', -29, 'res_drone_charging_dock');
  put(k, 'trm_tool_cart', -29.6, 0, -16.8, 0.3);
  put(k, 'trm_tool_cart', -29.8, 0, -8.2, -0.5);
  put(k, 'trm_agv', -26.6, 0, -14, 0.6);
  put(k, 'trm_agv', -26.4, 0, -6.4, -1.2);
  k.deco('pr_drone', -27, 1.9, -23.18, 0);
  against(k, 'workshop', 'e', -20, 'trm_control_cabinet');
  wallDecal(k, 'workshop', 'e', -9, 2.6, 'trm_hazard_sign', 2.6, 1.3);
  wallDecal(k, 'workshop', 's', -26.5, 3.0, 'trm_kurogane_stencil', 3.2, 1.6);
  k.deco('trm_notice_board', -24.215, 1.3, -16.5, -Q);
  for (const z of [-18, -10]) {
    k.deco('trm_highbay', -32, MID_H, z, 0);
    light(
      k,
      -32,
      3.6,
      z,
      COLOR.warm,
      7,
      9,
      0,
      z === -10 ? { pattern: 'buzz', strength: 0.3 } : undefined,
    );
  }
  accent(k, 'workshop', 'amber', -27, -12, Q, { power: 6, range: 8 });
  k.fx('sparks', -32, 1.5, -17.4, 0.6);
  against(k, 'workshop', 'e', -21.4, 'bw_lab_analyzer_bench');
  against(k, 'workshop', 'n', -33.7, 'trm_parcel_shelf_b');
  against(k, 'workshop', 'w', -6.2, 'trm_crate_long');
  put(k, 'brk_footlocker', -34.6, 0, -8.2, Q);
  put(k, 'ab_crate_broken', -27.2, 0, -20.6, 0.4);
  put(k, 'trm_agv_loaded', -28.4, 0, -11.6, 1.9);
  k.deco('city_trash_bags', -25.6, 0, -23.1, 0.3);
  put(k, 'res_instrument_trolley', -34.2, 0, -16.8, 0);
  against(k, 'workshop', 'n', -31.2, 'fus_junction_box');
  wallSign(k, 'workshop', 'w', -17.5, 3.6, 'warsztat', 2.4, COLOR.amber);
  worker(k, 'terminalWorker', -30.8, -17.2, -2.2);
  worker(k, 'terminalWorker', -33.2, -9.2, 0.8);
}

/* ───────────── biuro kierownika ───────────── */

function office(k) {
  // Gabinet kierownika transportu: biurko przodem do drzwi z warsztatu, kącik wypoczynkowy, regały i trofea. Akcent: fiolet.
  put(k, 'res_colonel_desk', -31, 0, 5, 0);
  put(k, 'off_office_chair', -31, 0, 6.6, PI);
  decal(k, 'trm_manifest', -31, 0.844, 5.27, 0.3, 0.4, 0.2, 'floor', 1);
  k.deco('res_table_lamp', -32.17, 0.84, 4.82, 0.4);
  against(k, 'office', 's', -34, 'res_decor_shelf');
  against(k, 'office', 's', -26.9, 'res_bookshelf_wall');
  against(k, 'office', 'n', -30, 'mall_kurogane_display');
  against(k, 'office', 'w', -0.5, 'res_lounge_armchair');
  against(k, 'office', 'w', 2.2, 'res_lounge_armchair');
  put(k, 'res_side_table', -34.6, 0, 0.8, 0);
  k.deco('res_arc_floor_lamp', -35.64, 0, 4.4, Q);
  box(k, -35.64, 0.05, 4.98, 0.58, 0.1, 0.58, 'metal', hidden);
  box(k, -35.64, 0.96, 4.98, 0.1, 1.72, 0.1, 'metal', hidden);
  box(k, -35.64, 1.71, 3.8, 0.55, 0.36, 0.55, 'metal', hidden);
  against(k, 'office', 'w', 7.4, 'res_wall_art_triptych', {
    y: 1.0,
    collide: false,
  });
  k.deco('trm_notice_board', -24.22, 1.1, 2.5, -Q);
  against(k, 'office', 'e', -1.2, 'res_wall_art_triptych', {
    y: 1.0,
    collide: false,
  });
  put(k, 'blk_plant', -24.9, 0, -3.0, 0);
  against(k, 'office', 'e', 8.6, 'res_trophy_case_tall');
  wallDecal(k, 'office', 's', -26.5, 3.4, 'trm_kurogane_stencil', 2.4, 1.2);
  wallDecal(k, 'office', 'n', -30, 3.4, 'trm_kurogane_stencil', 2.4, 1.2);
  against(k, 'office', 'n', -34.4, 'off_filing_cabinet');
  against(k, 'office', 'n', -26, 'off_filing_cabinet');
  put(k, 'off_office_chair', -32.0, 0, 3.42, 0.3);
  put(k, 'off_office_chair', -30.0, 0, 3.42, -0.3);
  for (const x of [-32.0, -30.0])
    k.arena.qaIgnore(
      'seatWrongSide',
      'off_office_chair',
      { x, z: 3.42 },
      'Krzesło dla interesanta po stronie gości biurka dyrektora, przodem do blatu; fotel dyrektora stoi po stronie użytkownika (z 6,6).',
    );
  put(k, 'blk_plant', -35.4, 0, 9.3, 0);
  against(k, 'office', 'w', 0.8, 'blk_tv_wall', { y: 1.3, collide: false });
  put(k, 'mall_trash_bin', -33.4, 0, 6.7, PI);
  k.deco('off_linear_baffle_light', -31, LOW_H - 0.35, 5, Q);
  light(k, -31, 3.7, 5, COLOR.warm, 5, 8);
  ceiling(k, 'office', [
    [-33.4, 1],
    [-27.2, 1],
    [-27.2, 6.4],
    [-34, 8],
  ]);
  accent(k, 'office', 'violet', -35.2, 2, Q, { power: 4, range: 6 });
  worker(k, 'terminalWorker', -32.4, 4.2, 0.7);
}

/* ───────────── szatnia i pokój socjalny ───────────── */

function lockers(k) {
  // Szatnia (zachód), ławki i pranie, kącik socjalny (kuchnia, lodówka, stół). Akcent: bursztyn.
  for (const z of [13.2, 15.8])
    against(k, 'lockers', 'w', z, 'lab_locker_bank');
  against(k, 'lockers', 'n', -34, 'lab_locker_bench', { collide: true });
  against(k, 'lockers', 's', -33, 'city_vending');
  against(k, 'lockers', 's', -31.6, 'city_vending');
  put(k, 'res_coffee_table_marble', -28.5, 0, 19.5, 0);
  put(k, 'res_dining_chair', -28.5, 0, 18.4, 0);
  put(k, 'res_dining_chair', -27.2, 0, 19.6, -Q);
  put(k, 'res_dining_chair', -29.8, 0, 20.6, PI * 0.8);
  k.deco('trm_notice_board', -29, 1.1, 10.22, 0);
  for (const z of [18.6, 20.2, 21.8])
    against(k, 'lockers', 'w', z, 'brk_lockers');
  against(k, 'lockers', 'n', -26.4, 'dc_coat_rack');
  against(k, 'lockers', 'e', 13, 'brk_lockers');
  put(k, 'blk_plant', -35.3, 0, 10.8, 0);
  against(k, 'lockers', 's', -26.4, 'off_kitchenette_counter');
  against(k, 'lockers', 's', -29.6, 'brk_fridge');
  against(k, 'lockers', 'e', 16.3, 'brk_sinks');
  for (const z of [14.6, 20]) put(k, 'mall_bench', -33.6, 0, z, Q);
  put(k, 'brk_laundry_cart', -33.2, 0, 17.3, 0.4);
  against(k, 'lockers', 'n', -29.6, 'met_station_clock', {
    y: 2.8,
    collide: false,
  });
  wallSign(
    k,
    'lockers',
    'e',
    22.4,
    2.9,
    'run30_sign_szatnia',
    2.0,
    COLOR.amber,
  );
  for (const z of [14, 20]) k.deco('wh_ceiling_lamp', -30, LOW_H - 0.45, z, 0);
  light(k, -30, 3.3, 14, COLOR.warm, 5, 8, 0, {
    pattern: 'fail',
    strength: 0.4,
  });
  ceiling(k, 'lockers', [
    [-34, 12.4],
    [-34, 22],
    [-25.8, 12.2],
    [-25.8, 21.2],
  ]);
  accent(k, 'lockers', 'amber', -28.5, 19.5, 0, { power: 4, range: 6 });
  worker(k, 'terminalWorker', -27.4, 18.6, -2.3);
  worker(k, 'terminalGuard', -33, 18.5, 1.9);
}

export function build(k) {
  shell(k);
  hall(k);
  yard(k);
  control(k);
  storage(k);
  secret(k);
  checkpoint(k);
  operators(k);
  tech(k);
  workshop(k);
  office(k);
  lockers(k);
  life(k, { ROOMS, OPENINGS, wallHalf });
  for (const [x, z] of [
    [-22.6, 22.6],
    [-34.6, 22.6],
    [-34.6, -2.6],
    [-34.6, -22.6],
    [-22.6, -22.6],
    [-22.6, -2.6],
    [-10.6, 22.6],
    [22.6, 22.6],
    [34.6, 22.6],
    [34.6, -22.6],
    [-10.6, -22.6],
  ])
    k.hideSpots.push(vec(x, 0, z));
}

function view(name, x, z, tx, ty, tz, timeS = 3) {
  const deg = 180 / PI;
  return {
    name,
    x,
    z,
    floorY: 0,
    timeS,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - 1.65, Math.hypot(tx - x, tz - z)) * deg,
  };
}
export const shots = [
  view('wejscie', -18, 22, -18, 1.4, 12),
  view('hala', -10, 8, 18, 4, -18),
  view('hala-doki', 12, 2, 4, 3, -24),
  view('plac', 30, 8, 30, 2.5, -22),
  view('kontrola', 4, 22, -10, 1.3, 12),
  view('magazyn', 8, 11, 22, 2.5, 22),
  view('tajne', 30, 11.6, 30, 1, 22),
  view('operatorzy', -22.5, -2.5, -12, 1.6, 6),
  view('techniczne', -13, -6, -22, 1.2, -22),
  view('warsztat', -25, -5, -34, 1.2, -20),
  view('biuro', -25, -3, -33, 1.2, 6),
  view('szatnia', -25, 11, -34, 1.2, 20),
];
