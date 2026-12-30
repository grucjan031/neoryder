// Podziemny czarny rynek (run23): wysoka hala targowa w starej komorze tunelu, wokół niej sklepiki,
// zaplecza, tunel serwisowy i ukryte pomieszczenie za regałem. X na wschód, Z na południe.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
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

import { dressWalls, obstacles } from './_mapWallKit.mjs';

export const START_X = -21,
  EXIT_X = -5;
const HALL_H = 7.5,
  LOW_H = 3.8;
const WET = 'run23_floor',
  PLATE = 'run23_plate',
  TILE = 'run23_tile',
  BRICK = 'run23_brick',
  SCRAP = 'run23_scrap',
  STARS = 'run23_wall',
  ROOF = 'run23_ceiling';

export const ROOMS = {
  market: { r: [-14, 14, -8, 10], h: HALL_H, floor: WET, name: 'Hala targowa' },
  electronics: {
    r: [-28, -14, -12, 0],
    h: LOW_H,
    floor: PLATE,
    name: 'Nielegalna elektronika',
  },
  implants: {
    r: [-28, -14, 0, 12],
    h: LOW_H,
    floor: 'pst_floor_concrete',
    name: 'Warsztat implantów',
  },
  entry: { r: [-28, -14, 12, 22], h: LOW_H, floor: WET, name: 'Zejście' },
  hacker: {
    r: [-28, -14, -22, -12],
    h: LOW_H,
    floor: 'pst_floor_concrete',
    name: 'Pokój hakera',
  },
  storage: {
    r: [-14, 4, -22, -8],
    h: LOW_H,
    floor: PLATE,
    name: 'Magazyn nielegalnych towarów',
  },
  backroom: {
    r: [4, 14, -22, -8],
    h: LOW_H,
    floor: 'pst_floor_wood',
    name: 'Zaplecze handlarzy',
  },
  hidden: {
    r: [14, 28, -22, -12],
    h: LOW_H,
    floor: 'pst_floor_concrete',
    name: 'Ukryte pomieszczenie',
  },
  arms: {
    r: [14, 28, -12, 0],
    h: LOW_H,
    floor: PLATE,
    name: 'Handlarz bronią',
  },
  repair: {
    r: [14, 28, 0, 12],
    h: LOW_H,
    floor: WET,
    name: 'Punkt naprawy sprzętu',
  },
  beds: {
    r: [14, 28, 12, 22],
    h: LOW_H,
    floor: 'pst_floor_concrete',
    name: 'Noclegownia',
  },
  tunnel: { r: [4, 14, 10, 22], h: LOW_H, floor: WET, name: 'Tunel serwisowy' },
  bar: {
    r: [-14, 4, 10, 22],
    h: LOW_H,
    floor: 'pst_floor_wood',
    name: 'Bar przemytników',
  },
};

const O = (axis, at, c, w, y1 = 2.4, y0 = 0) => ({ axis, at, c, w, y0, y1 });
export const OPENINGS = [
  O('z', -14, 16, 2.2),
  O('x', 12, -21, 2.2),
  O('z', -14, 6, 3, 3),
  O('x', 0, -24, 2),
  O('z', -14, -4, 3.2, 2.2, 0.95),
  O('z', -14, -7, 1.4),
  O('x', -12, -18, 1.4),
  O('z', -14, -17, 2),
  O('x', -8, -6, 3.6, 3),
  O('z', 4, -15, 2),
  O('x', -8, 9, 2),
  O('z', 14, -19, 1.6),
  O('x', -12, 24, 2),
  O('z', 14, -4, 2.6, 2.2, 0.95),
  O('z', 14, -9.5, 1.4),
  O('x', 0, 24, 2),
  O('z', 14, 6, 3, 3),
  O('x', 12, 21, 2),
  O('z', 14, 17, 2),
  O('z', 4, 16, 2),
  O('x', 10, 9, 2.4),
  O('x', 10, -6, 4.4, 3),
];
const WALLS = [
  ['x', -8, -14, 14, HALL_H, BRICK],
  ['x', 10, -14, 14, HALL_H, BRICK],
  ['z', -14, -8, 10, HALL_H, TILE],
  ['z', 14, -8, 10, HALL_H, TILE],
  ['z', -14, -22, -8, LOW_H, SCRAP],
  ['z', -14, 10, 22, LOW_H, BRICK],
  ['z', 14, -22, -8, LOW_H, BRICK],
  ['z', 14, 10, 22, LOW_H, SCRAP],
  ['x', -12, -28, -14, LOW_H, SCRAP],
  ['x', 0, -28, -14, LOW_H, STARS],
  ['x', 12, -28, -14, LOW_H, BRICK],
  ['x', -12, 14, 28, LOW_H, STARS],
  ['x', 0, 14, 28, LOW_H, SCRAP],
  ['x', 12, 14, 28, LOW_H, STARS],
  ['z', 4, -22, -8, LOW_H, SCRAP],
  ['z', 4, 10, 22, LOW_H, STARS],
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
}
// Korpus, zaplecze i dach mają inne głębokości. Pociski sprawdza siatka GLB.
const fixtures = {
  // środek lokalny x,y,z i rozmiar x,y,z
  bw_targ_parts_stall: [[0, 0.51, 0, 2.86, 1.02, 1.26], [0, 1.75, -0.43, 2.74, 1.46, 0.38], [0, 2.54, 0, 3, 0.12, 1.4]],
  city_stall: [[0, 0.54, 0, 2.8, 1.08, 1.67], [0, 1.72, -0.8, 2.8, 1.28, 0.12], [0, 2.39, 0, 3, 0.26, 2]],
  bw_targ_noodle_cart: [[0, 0.56, 0, 2.38, 1.12, 1.22], [0, 1.78, -0.43, 2.1, 1.32, 0.16], [0, 2.46, 0, 2.6, 0.08, 1.5]],
  bw_surgical_robot: [[0, 0.68, 0, 0.88, 1.36, 1.06], [0, 1.99, -0.38, 0.54, 1.26, 0.54], ...[-1, 1].map(s => [s * 0.86, 1.91, 0.1, 0.58, 1.21, 0.63])],
};

function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = bounds(model);
  const cx = (min[0] + max[0]) / 2,
    cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0],
    h = max[1] - min[1],
    d = max[2] - min[2];
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  if (fixtures[model]) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    for (const [u, v, t, width, height, depth] of fixtures[model])
      box(k, x + u * c + t * s, y + v, z - u * s + t * c, width, height, depth,
        'metal', { ...hidden, bullets: false, rotation: vec(0, yaw, 0) });
    return;
  }
  box(
    k,
    x + cx * Math.cos(yaw) + cz * Math.sin(yaw),
    y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw),
    odd ? d : w,
    h,
    odd ? w : d,
    'metal',
    hidden,
  );
}
const edge = (room, side) =>
  ({
    w: ROOMS[room].r[0] === -28,
    e: ROOMS[room].r[1] === 28,
    n: ROOMS[room].r[2] === -22,
    s: ROOMS[room].r[3] === 22,
  })[side];
const half = (room, side) => (edge(room, side) ? 0 : 0.2);
function against(
  k,
  room,
  side,
  along,
  model,
  { y = 0, collide = true, gap = 0.02 } = {},
) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const back = -bounds(model).min[2] + gap + half(room, side);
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
  const folder =
    texture === 'blm_hero_file'
      ? 'screens'
      : /^(blm|trm|run23)_/.test(texture)
        ? 'posters'
        : undefined;
  k.decals.push({
    texture,
    ...(folder ? { textureFolder: folder } : {}),
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity,
  });
}
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r,
    f = half(room, side) + 0.015;
  const [x, z, yaw] = {
    n: [along, z0 + f, 0],
    s: [along, z1 - f, PI],
    w: [x0 + f, along, Q],
    e: [x1 - f, along, -Q],
  }[side];
  decal(k, texture, x, y, z, w, h, yaw);
}
function wallNeon(k, room, side, along, y, texture, w, h, tint, flicker = 0.2) {
  const [x0, x1, z0, z1] = ROOMS[room].r,
    f = half(room, side) + 0.05;
  const [x, z, yaw] = {
    n: [along, z0 + f, 0],
    s: [along, z1 - f, PI],
    w: [x0 + f, along, Q],
    e: [x1 - f, along, -Q],
  }[side];
  k.neon(texture, x, y, z, w, h, yaw, tint, flicker);
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, {
    floorY: 0,
    ...(flicker ? { flicker } : {}),
  });
const npc = (k, id, x, z, yaw, state) =>
  k.civilians.push({
    id,
    position: vec(x, 0, z),
    yaw,
    ...(state ? { state } : {}),
  });
const bulb = (
  k,
  x,
  h,
  z,
  color = COLOR.warm,
  power = 4,
  range = 7,
  flicker,
) => {
  k.deco('pst_bulb', x, h, z, 0);
  light(k, x, h - 1.5, z, color, power, range, flicker);
};
const ceil = { ceiling: true, walkable: false };
const panelMat = (c) => (c === 'warm' ? 'light_panel' : 'neon_' + c);
/** Oprawa sufitowa: ciemna rama i świecący panel (bez światła punktowego; jasność daje hemisfera). */
function strip(k, x, z, h, c = 'warm', w = 2.4, d = 0.45, alongZ = false) {
  const [fw, fd] = alongZ ? [d, w] : [w, d];
  box(k, x, h - 0.03, z, fw + 0.14, 0.06, fd + 0.14, 'metal', ceil);
  box(k, x, h - 0.075, z, fw, 0.03, fd, panelMat(c), ceil);
}
/** Lampa wisząca: przewód, klosz w kolorze akcentu i światło punktowe tuż pod nim. */
function pendant(k, x, z, h, drop, c, power, range, flicker) {
  box(k, x, h - drop / 2, z, 0.03, drop, 0.03, 'metal', ceil);
  box(k, x, h - drop - 0.06, z, 0.55, 0.12, 0.55, panelMat(c), ceil);
  light(
    k,
    x,
    h - drop - 0.35,
    z,
    c === 'warm' ? COLOR.warm : COLOR[c],
    power,
    range,
    flicker,
  );
}
/** Siatka prostokątnych opraw w pokoju: jasny sufit zamiast czarnej płyty. */
function ceilingRow(k, roomId, items) {
  const h = ROOMS[roomId].h;
  for (const [x, z, c = 'warm', w = 2.4, alongZ = false] of items)
    strip(k, x, z, h, c, w, 0.45, alongZ);
}

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0, x1, z0, z1), room.h, room.h + 0.4, ROOF, {
      ceiling: true,
      walkable: false,
    });
  }
  for (const w of WALLS) wall(k, w);
  k.perimeter({ heights: [HALL_H + 0.6], thickness: 1.2, material: BRICK });
}

/* ───────────── hala targowa ───────────── */

const FISH_Z = 4.6;
function market(k) {
  // Łukowe żebra starej komory tunelu i filary pośrodku.
  for (const x of [-10, -3.5, 3.5, 10]) {
    box(k, x, HALL_H - 0.4, 1, 0.5, 0.8, 18, 'concrete', still);
  }
  for (const [x, z] of [
    [-3.5, -2.5],
    [3.5, -2.5],
    [-3.5, 4.5],
    [3.5, 4.5],
  ]) {
    box(k, x, HALL_H / 2, z, 0.8, HALL_H, 0.8, 'concrete', still);
    // Filar ma 0,8 m: tag mieści się na jego ścianie.
    decal(k, 'blm_tag_a', x + 0.41, 1.4, z, 0.76, 0.38, Q, 'wall', 0.9);
  }
  // Rząd północny stoisk (front na południe), rząd południowy (front na północ), wysepki pośrodku.
  const north = [
    ['bw_targ_parts_stall', -11.2],
    ['bw_targ_noodle_cart', -1.4],
    ['city_market_stall_canopy', 2.6],
    ['city_market_stall_canopy_violet', 6.2],
    ['bw_targ_parts_stall', 12.2],
  ];
  for (const [m, x] of north) put(k, m, x, 0, -6.4, 0);
  const south = [
    ['city_stall', -11.4],
    ['bw_targ_tea_counter', -0.2],
    ['city_market_stall_canopy', 4.6],
    ['city_stall', 11.6],
  ];
  // Wschodni stragan cofnięty od przejścia w ścianie x = 14 (z 4,5…7,5).
  for (const [m, x] of south) put(k, m, x, 0, x > 11 ? 8.6 : 8.3, PI);
  put(k, 'blm_counter', 0, 0, 1, 0);
  put(k, 'blm_counter_b', 0, 0, 2.2, PI);
  put(k, 'bw_targ_tarp_canopy', 11.4, 0, -1.9, 0);
  put(k, 'bw_targ_crate_stack', 9.9, 0, 1.4, -0.3);
  put(k, 'bw_targ_stool_set', -6.6, 0, 5.4, 0.2);
  put(k, 'blm_bar_table', 5.8, 0, -3.4, 0);
  put(k, 'city_crates', -11.8, 0, -2.6, -0.2); // poza światłem przejścia w ścianie x = −14
  // Towar rozłożony na wysepkach i przy filarach.
  put(k, 'mall_display_table', -1.2, 0, -3.5, 0);
  put(k, 'bw_targ_fish_table', 7.8, 0, 3.0, 0.1);
  put(k, 'mall_clothes_rack_amber', 6.2, 0, 0.6, 0);
  put(k, 'mall_clothes_rack', -5.4, 0, 3.1, 0);
  put(k, 'city_vending', -13.3, 0, 3.3, Q);
  put(k, 'bw_stn_vending', 13.3, 0, 3.3, -Q);
  put(k, 'trm_crate_secure', 13.1, 0, -4.6, -Q);
  put(k, 'ab_shopping_cart', 8.6, 0, -0.8, 0.5);
  put(k, 'mall_promo_stand', -8.2, 0, -3.6, 0.3);
  k.deco('ab_cardboard_scatter', 5.8, 0, 6.4, 0.6);
  k.deco('city_trash_bags', -9.2, 0, 9.0, 0.4);
  k.deco('city_trash_bags', 7.0, 0, 9.0, 2.4); // obok drzwi (x 7,8…10,2), nie w nich
  k.deco('ab_cardboard_scatter', -8.6, 0, 7.2, 2.1);
  k.deco('pst_bottles', -1.2, 0.91, -3.5, 0.3);
  k.deco('pst_bottles_b', 7.8, 0.93, 3.0, 1.1);
  // Sufit: kable, girlandy lampionów i lampy; wszystko mocowane do żeber.
  for (const [x, z, m] of [
    [-6, -1, 'blm_cable_drape'],
    [5, 0.5, 'blm_cable_drape_b'],
    [0, 6, 'blm_cable_drape'],
    [0, -5, 'blm_cable_drape_b'],
    [-7.5, 8.4, 'blm_cable_drape_b'],
    [8, 8.6, 'blm_cable_drape'],
  ])
    k.deco(m, x, x === 0 ? HALL_H : HALL_H - 0.8, z, x === 0 ? Q : 0);
  // Girlandy rozpięte dokładnie między żebrami (długość modelu 10 m, skala dopasowuje rozpiętość).
  for (const z of [-4.6, 2.6, 7.0]) {
    k.deco('city_lantern_string', 0, 6.68, z, 0, 0.7);
    for (const x of [-6.75, 6.75])
      k.deco('city_lantern_string', x, 6.68, z, 0, 0.65);
  }
  for (const x of [-10, 10]) k.deco('city_lantern_string', x, 6.68, 1, Q);
  k.deco('city_cable_span', 0, 6.6, 0.6, Q);
  for (const [x, z] of [
    [-4.4, -3],
    [4.4, -3],
    [-4.4, 5.6],
    [4.4, 5.6],
    [-10, 1],
    [10, 1],
  ])
    k.deco('fus_highbay_light_strip', x, HALL_H - 1.15, z, Q);
  for (const [x, z, amber] of [
    [-8, -3, 1],
    [-5, 3, 0],
    [-1, -2.6, 1],
    [2, 4, 0],
    [6, -1, 1],
    [9, 5, 0],
    [-10, 6, 1],
    [-12, -4.4, 0],
    [11.5, 6.2, 1],
    [0, 8.6, 0],
  ]) {
    box(k, x, (4.5 + HALL_H) / 2, z, 0.035, HALL_H - 4.5, 0.035, 'metal', ceil);
    k.deco(
      amber ? 'bw_targ_paper_lantern_amber' : 'bw_targ_paper_lantern',
      x,
      3.6,
      z,
      0,
    );
  }
  put(k, 'bw_targ_neon_totem', -13.2, 0, 1.95, Q);
  put(k, 'bw_targ_neon_totem', 13.2, 0, 1, -Q);
  // Szyldy: tablica na słupkach nad stoiskiem, neon tuż przed nią (lico zwrócone do alei).
  const sign = (x, zWall, front, tex, w, h, c, flicker, y = 3.25) => {
    const dz = front * 0.06;
    box(k, x, y, zWall, w + 0.2, h + 0.2, 0.06, 'metal', still);
    for (const dx of [-w / 2, w / 2])
      box(k, x + dx, y - 0.7, zWall, 0.06, 1.4, 0.06, 'metal', still);
    k.neon(tex, x, y, zWall + dz, w, h, front > 0 ? 0 : PI, COLOR[c], flicker);
  };
  sign(-11.2, -5.55, 1, 'targ_sign_czesci', 2.2, 0.6, 'green', 0.2);
  sign(-1.4, -5.55, 1, 'noodles', 2.2, 0.7, 'amber', 0.15);
  sign(2.6, -5.55, 1, 'open', 1.4, 0.6, 'violet', 0.4);
  sign(6.2, -5.55, 1, 'beer', 1.2, 0.8, 'green', 0.3);
  sign(12.2, -5.55, 1, 'repair', 2, 0.6, 'blue', 0.3);
  sign(4.6, 7.45, -1, 'tattoo', 1.8, 0.7, 'violet', 0.2);
  sign(-0.2, 7.45, -1, 'sake', 1.6, 0.6, 'amber', 0.25);
  sign(-11.4, 7.45, -1, 'hotel', 1.8, 0.6, 'blue', 0.3);
  sign(12.2, 7.45, -1, 'bar_24h', 1.8, 0.6, 'amber', 0.2);
  k.holo('holo_implant', -3.5, 4.6, -2.05, 1.6, 1.6, 0, COLOR.blue);
  k.holo('holo_android', 3.5, 4.6, 4.05, 1.6, 1.6, PI, COLOR.green);
  wallNeon(k, 'market', 'n', -7.2, 5.6, 'iskra_mono', 2.4, 1, COLOR.green, 0.5);
  wallDecal(k, 'market', 'w', 6.2, 4.6, 'blm_system_lying', 6, 3);
  wallDecal(k, 'market', 'e', -4.5, 5.4, 'blm_no_gods', 7, 3.5);
  wallDecal(k, 'market', 's', 0, 4.8, 'blm_tag_a', 5, 2.5);
  // Światło: kolorowe lampy wiszące (po jednej na strefę) + oprawy bez światła punktowego.
  pendant(k, -9.5, -3.2, HALL_H, 3.7, 'green', 9, 8);
  pendant(k, 0, -4.2, HALL_H, 3.7, 'amber', 10, 8, {
    pattern: 'buzz',
    strength: 0.15,
  });
  pendant(k, 9.5, -3.4, HALL_H, 3.7, 'blue', 8, 8);
  pendant(k, -10.8, 5.2, HALL_H, 3.7, 'amber', 8, 8);
  // Złoty Sum: lampion patrona bazaru wisi w osi hali między filarami.
  k.light(0, 4.3, FISH_Z, COLOR.amber, 30, 14, { floorY: 0, priority: 8 });
  k.light(2.4, 6.4, FISH_Z, COLOR.amber, 14, 9, { priority: 4 });
  pendant(k, 9.0, 5.4, HALL_H, 3.7, 'violet', 9, 8, {
    pattern: 'buzz',
    strength: 0.3,
  });
  for (const [x, z, t, w] of [
    [-8, 2, 'puddle1', 3],
    [6, 5.6, 'puddle2', 2.4],
    [1.6, -3.6, 'oil_stain', 1.6],
    [-12, -6.4, 'puddle2', 2],
  ])
    decal(k, t, x, 0.01, z, w, w * 0.7, x, 'floor', 0.85);
  k.fx('drip', -12, HALL_H - 0.4, -7, 0.4);
  k.fx('drip', 11.5, HALL_H - 0.4, 9, 0.3);
  k.fx('steam', 0, 1.2, -6, 0.5);
  // Ludzie: handlarze za ladami, klienci w alejkach, gracze przy stoliku.
  npc(k, 'blmTrader', -1.4, -5.0, 0.1);
  npc(k, 'blmTrader', -11.2, -5.1, 0);
  npc(k, 'blmTrader', 0.2, 2.9, PI);
  npc(k, 'blmTrader', 12.2, 7.0, PI);
  npc(k, 'blmTrader', 2.6, -5.0, 0);
  npc(k, 'blmTrader', 6.2, -5.0, 0.2);
  npc(k, 'blmTrader', 4.6, 7.0, PI);
  npc(k, 'blmTrader', -11.4, 7.0, PI);
  npc(k, 'blmClient', -7.0, -4.2, PI + 0.3);
  npc(k, 'blmClient', -0.6, -0.2, 0.2);
  npc(k, 'blmClient', 6.5, -2.0, -1.5);
  npc(k, 'blmClient', 5, -4.4, 0.4);
  npc(k, 'blmSmuggler', 11.0, 5.6, -2.3);
  npc(k, 'blmSmuggler', -8.0, 4.0, 0.4);
  npc(k, 'blmClient', -5.6, -1.6, 1.4);
  npc(k, 'blmClient', 8.9, -3.4, -2.6);
  npc(k, 'blmClient', -2.4, 6.0, 0.6);
  npc(k, 'blmClient', 3.4, 6.4, -0.8);
  npc(k, 'blmSmuggler', -10.2, 5.8, 1.1);
  npc(k, 'blmClient', 7.8, 6.2, 2.6);
}

/* ───────────── pomieszczenia boczne ───────────── */

function electronics(k) {
  for (const x of [-26, -23.5, -21])
    against(
      k,
      'electronics',
      'n',
      x,
      x === -23.5 ? 'blm_tech_shelf_b' : 'blm_tech_shelf',
    );
  against(k, 'electronics', 'w', -6, 'blm_crt_stack');
  against(k, 'electronics', 'w', -2.6, 'blm_crt_stack_b');
  put(k, 'blm_counter', -16.4, 0, -4, Q);
  put(k, 'blm_counter_b', -19.5, 0, -1.2, PI);
  against(k, 'electronics', 's', -26.4, 'mall_electronics_shelf');
  k.deco('pr_drone', -19.62, 1.344, -1.2, 0, 0.55);
  put(k, 'city_crates', -26.6, 0, -8.2, 0.2);
  put(k, 'bw_targ_crate_stack', -16, 0, -10.8, -0.3);
  k.deco('blm_cable_drape_b', -21, LOW_H, -6, Q);
  k.deco('ab_cardboard_scatter', -21.4, 0, -8.6, 0.5);
  // Dodatkowe stoisko ze sprzętem: gablota, wózek z częściami, półka przy drzwiach, narzędzia.
  against(k, 'electronics', 'e', -10.4, 'blm_tech_shelf_b');
  put(k, 'mall_display_table', -22.4, 0, -9.4, 0);
  put(k, 'ab_shopping_cart', -24.6, 0, -4.4, 0.3);
  put(k, 'trm_tool_cart', -21.8, 0, -0.8, 0.2);
  k.deco('pst_bottles', -16.4, 1.06, -3.2, Q);
  wallDecal(k, 'electronics', 'e', -9.5, 3.07, 'blm_tag_a', 2.4, 1.2);
  wallNeon(
    k,
    'electronics',
    's',
    -21.5,
    2.7,
    'mall_electronics',
    2.4,
    0.6,
    COLOR.blue,
    0.2,
  );
  k.holo('holo_android', -27.6, 2.2, -8.2, 1.2, 1.2, Q, COLOR.blue);
  ceilingRow(k, 'electronics', [
    [-23, -9.5, 'blue', 3],
    [-17.5, -8.2, 'warm', 2.4, true],
    [-22, -3.4, 'warm', 2.6],
    [-17.5, -2.4, 'blue', 2.4, true],
  ]);
  bulb(k, -21, LOW_H, -6, COLOR.warm, 4, 7);
  pendant(k, -16.8, -4, LOW_H, 0.9, 'blue', 3.5, 5);
  npc(k, 'blmTrader', -17.6, -4.4, -Q);
  npc(k, 'blmClient', -22, -3.6, 0.6);
}

function implants(k) {
  put(k, 'bw_targ_implant_chair', -24.5, 0, 5.2, Q);
  put(k, 'bw_calibration_chair', -24.5, 0, 9.2, Q);
  put(k, 'bw_surgical_robot', -21.2, 0, 4.4, -0.4);
  against(k, 'implants', 'n', -20, 'blm_implant_bench');
  against(k, 'implants', 's', -18.6, 'bw_med_cart');
  against(k, 'implants', 'e', 2.4, 'lab_centrifuge_bench');
  k.deco('bw_targ_curtain_screen', -21.4, 0, 7.4, Q);
  against(k, 'implants', 'w', 1.6, 'blm_neon_tube_green', { collide: false });
  against(k, 'implants', 'w', 11, 'blm_neon_tube_green', { collide: false });
  against(k, 'implants', 's', -26, 'lab_hazmat_suit_rack');
  put(k, 'res_instrument_trolley', -22.6, 0, 10.6, 0.3);
  against(k, 'implants', 'n', -26.4, 'blm_tech_shelf_b');
  // Poczekalnia i zaplecze: łóżko zabiegowe, lodówka na próbki, szafa z narzędziami, wózki.
  put(k, 'bw_treatment_bed', -17.2, 0, 8.4, Q);
  against(k, 'implants', 'e', 10.2, 'bw_sample_fridge');
  against(k, 'implants', 'w', 8.0, 'lab_cryo_server_rack');
  against(k, 'implants', 's', -23.4, 'brk_med_cabinet');
  put(k, 'bw_med_cart', -26.6, 0, 4.4, 0.2);
  put(k, 'brk_footlocker', -16.2, 0, 10.4, 0.1);
  k.holo('holo_implant', -27.6, 2.2, 6, 1.2, 1.2, Q, COLOR.blue);
  wallNeon(k, 'implants', 'e', 9, 2.8, 'implants', 2, 0.6, COLOR.green, 0.3);
  ceilingRow(k, 'implants', [
    [-22, 2.2, 'green', 3],
    [-17.5, 5.2, 'warm', 2.4, true],
    [-23.5, 7.4, 'warm', 2.6],
    [-18, 9.6, 'green', 2.4],
  ]);
  pendant(k, -24, 5.2, LOW_H, 0.9, 'warm', 9, 8);
  pendant(k, -19.5, 4.2, LOW_H, 0.9, 'green', 5, 6, {
    pattern: 'buzz',
    strength: 0.4,
  });
  npc(k, 'blmMechanic', -22.9, 6.1, -Q);
  npc(k, 'blmClient', -18.8, 9.4, 2.4, 'cowering');
}

function entry(k) {
  // Zamknięte zejście z ulicy. Skala obejmuje także poręcz i kolizję stopni.
  const scale = 0.75;
  k.deco('pst_flight', -24.4, 0, 12.25, -Q, scale);
  for (let i = 0; i < 20; i++) {
    const top = 0.18 * (20 - i) * scale;
    const z = 12.25 + 0.36 * (i + 0.5) * scale;
    const h = Math.min(top, 0.4 * scale);
    box(k, -24.4, top - h / 2, z, 2.4 * scale, h, 0.36 * scale, 'metal', {
      visible: false, walkable: true, bullets: false,
    });
    for (const side of [-1, 1])
      box(k, -24.4 + side * 1.13 * scale, top + 0.4, z, 0.08, 0.88, 0.36 * scale,
        'metal', { ...hidden, bullets: false });
  }
  box(k, -24.4, LOW_H - 0.04, 13.2, 2.5, 0.08, 1.9, 'metal', still);
  for (const s of [-1, 1]) box(k, -24.4 + s * 1.2, LOW_H - 0.1, 13.2, 0.12, 0.12, 1.9, 'neon_amber', still);
  put(k, 'pst_can_fire', -17, 0, 20.6, 0);
  light(k, -17, 1.6, 20.6, '#ffae1a', 6, 6, {
    pattern: 'fire',
    strength: 0.35,
  });
  k.fx('fire', -17, 1.05, 20.6, 0.6);
  // Punkt kontrolny przy wejściu: automaty, półka z paczkami, ławka, skrzynie, kapliczka.
  against(k, 'entry', 'n', -16.5, 'city_vending');
  against(k, 'entry', 'n', -15.3, 'bw_stn_vending');
  against(k, 'entry', 'n', -18.6, 'trm_parcel_shelf');
  against(k, 'entry', 'e', 19.6, 'mall_bench');
  against(k, 'entry', 's', -18.4, 'bw_targ_shrine');
  k.deco('city_trash_bags', -15.6, 0, 21.2, 0.8);
  k.deco('ab_cardboard_scatter', -22.4, 0, 21.0, 0.2);
  wallDecal(k, 'entry', 'w', 16.4, 2.2, 'blm_tag_a', 2.6, 1.7);
  wallDecal(k, 'entry', 'e', 19.6, 1.8, 'blm_iskra_lives', 1.2, 0.6);
  wallNeon(k, 'entry', 'n', -18.6, 3.0, 'open', 1.6, 0.6, COLOR.amber, 0.25);
  ceilingRow(k, 'entry', [
    [-18.5, 15.2, 'amber', 3],
    [-19, 19.2, 'warm', 2.4],
    [-16, 17.6, 'amber', 2.4, true],
  ]);
  bulb(k, -21, LOW_H, 15, COLOR.warm, 3, 6, { pattern: 'fail', strength: 0.5 });
  npc(k, 'blmSmuggler', -15.6, 14.6, -2.3);
}

function hacker(k) {
  against(k, 'hacker', 'n', -24, 'blm_hacker_desk');
  put(k, 'off_office_chair', -24, 0, -19.6, PI);
  against(k, 'hacker', 'w', -15, 'vlt_server');
  against(k, 'hacker', 'w', -16.4, 'vlt_server');
  against(k, 'hacker', 'w', -18.2, 'vlt_server');
  against(k, 'hacker', 'e', -20, 'blm_crt_stack_b');
  against(k, 'hacker', 's', -26.4, 'blm_cot');
  k.deco('pst_bottles', -16.7, 0, -12.8, 0.4);
  against(k, 'hacker', 'n', -17, 'blm_tech_shelf');
  // Drugie stanowisko pracy, rack z chłodzeniem, wózek ze sprzętem i śmietnik.
  put(k, 'blm_plan_table', -22, 0, -14.6, 0);
  put(k, 'blk_gaming_chair', -22, 0, -13.2, PI);
  against(k, 'hacker', 's', -23.6, 'lab_cryo_server_rack');
  put(k, 'ab_shopping_cart', -26.6, 0, -17.2, 0.5);
  put(k, 'mall_trash_bin', -15.6, 0, -13.4, -0.4);
  k.deco('pst_crt', -21.4, 0.82, -14.6, 0.2);
  wallDecal(k, 'hacker', 'n', -20.4, 1.5, 'blm_hero_file', 1.4, 0.88);
  wallDecal(k, 'hacker', 'e', -19.6, 2.4, 'blm_iskra_lives', 1.4, 0.7);
  wallNeon(k, 'hacker', 'w', -20.6, 2.9, 'iskra_mono', 1.8, 0.7, COLOR.violet, 0.3);
  k.deco('blm_cable_drape_b', -21, LOW_H, -17, 0);
  for (const [x, z] of [
    [-22.4, -16.4],
    [-25.6, -15.6],
  ])
    k.deco('pst_bottles', x, 0, z, x);
  k.deco('ab_cardboard_scatter', -19.4, 0, -15.4, 0.4);
  ceilingRow(k, 'hacker', [
    [-24, -17.6, 'violet', 3],
    [-18, -19.4, 'warm', 2.4, true],
    [-22, -13.6, 'warm', 2.6],
    [-17.5, -15, 'violet', 2.4, true],
  ]);
  pendant(k, -21, -17.4, LOW_H, 0.9, 'violet', 4, 6);
  pendant(k, -26, -14.4, LOW_H, 0.9, 'green', 3, 5);
  npc(k, 'blmHacker', -24, -18.9, PI);
}

function storage(k) {
  for (const x of [-12.2, -9.6, 1.6])
    against(k, 'storage', 'n', x, 'trm_parcel_shelf');
  against(k, 'storage', 'n', -1.2, 'trm_parcel_shelf_b');
  against(k, 'storage', 'e', -19.8, 'trm_parcel_shelf_b');
  for (const [x, z, m, yaw] of [
    [-11, -12, 'city_crates', 0.2],
    [-9.6, -12.4, 'bw_targ_crate_stack', 0],
    [-2, -13.6, 'trm_crate_secure', 0.1],
    [1.6, -18.6, 'trm_pallet_wrapped', 0],
    [1.6, -16.6, 'trm_pallet_wrapped_b', 0],
    [-10.6, -15.9, 'junk_tire_pile', 0],
    [2, -10, 'ab_crate_broken', 0.6],
  ])
    put(k, m, x, 0, z, yaw);
  put(k, 'trm_crate_secure', -2, 1, -13.6, 0.25);
  for (const [x, z, m, yaw] of [
    [-10.8, -19.6, 'trm_pallet_wrapped_b', 0.1],
    [-8.2, -19.6, 'city_crates', 0],
    [-4.4, -10.4, 'trm_crate_long', 0],
    [-11.6, -9.6, 'trm_pallet_wrapped', 0.2],
    [-6.6, -13.2, 'bw_targ_crate_stack', 0.4],
    [-0.4, -17.6, 'junk_bale_a', 0.2],
    [-1.6, -9.8, 'trm_crate_bio', 0.1],
    [-13.0, -18.6, 'trm_crate_bio', 0],
  ])
    put(k, m, x, 0, z, yaw);
  k.deco('trm_agv', -4, 0, -16.4, 0.6);
  k.deco('blk_bags', -9.4, 0, -14.2, 0.8);
  k.deco('ab_cardboard_scatter', -8.4, 0, -16.4, 0.2);
  wallDecal(k, 'storage', 's', -2.7, 2.1, 'blm_tag_a', 3, 1.5);
  wallNeon(
    k,
    'storage',
    's',
    -10.4,
    2.8,
    'warsztat',
    1.8,
    0.5,
    COLOR.amber,
    0.2,
  );
  decal(k, 'trm_kurogane_stencil', -2, 0.55, -13.08, 1.1, 0.55, 0.1);
  ceilingRow(k, 'storage', [
    [-9, -17, 'amber', 3],
    [-2.5, -16, 'warm', 2.4, true],
    [-9, -11.6, 'warm', 3],
    [-2, -11.4, 'amber', 2.6],
  ]);
  bulb(k, -8, LOW_H, -15, COLOR.warm, 4, 7);
  bulb(k, 0, LOW_H, -12, COLOR.warm, 3, 6, { pattern: 'buzz', strength: 0.3 });
  npc(k, 'blmSmuggler', -5.7, -14.9, 2.8);
}

function backroom(k) {
  put(k, 'blm_plan_table', 8.6, 0, -15.4, 0);
  put(k, 'res_dining_chair', 8.6, 0, -16.8, 0);
  put(k, 'res_dining_chair', 10.4, 0, -15.4, -Q);
  put(k, 'pst_sofa', 6.2, 0, -10.2, PI);
  against(k, 'backroom', 'n', 5.8, 'brk_lockers');
  against(k, 'backroom', 'n', 12.4, 'brk_lockers_open');
  // Tajne przejście: regał odsunięty od szpary w ścianie (zielona listwa).
  k.deco('blm_secret_shelf', 13.0, 0, -17.2, -Q - 0.35);
  box(k, 13.15, 1.1, -17.2, 0.5, 2.2, 1.2, 'metal', hidden);
  wallDecal(k, 'backroom', 'n', 8.8, 2.5, 'blm_price_board', 1, 1);
  put(k, 'trm_crate_secure', 10.7, 0, -20.1, 0);
  against(k, 'backroom', 'w', -19.2, 'off_filing_cabinet');
  k.deco('pst_bottles', 8.4, 0.81, -15, 0.2);
  against(k, 'backroom', 'n', 8.8, 'off_filing_cabinet');
  // Zaplecze handlarzy: stolik do kart, lodówka, regał z butelkami, stołki.
  put(k, 'blm_bar_table_b', 11.6, 0, -11.8, 0);
  for (const [x, z] of [
    [10.6, -12.8],
    [12.6, -12.8],
    [11.6, -10.6],
  ])
    put(k, 'dc_bar_stool', x, 0, z, 0);
  against(k, 'backroom', 'e', -12.6, 'blk_fridge');
  against(k, 'backroom', 'w', -9.6, 'dc_bottle_shelf');
  put(k, 'brk_footlocker', 5.6, 0, -12.4, 0.2);
  k.deco('blk_table_lamp', 9.2, 0.81, -15.8, 0);
  ceilingRow(k, 'backroom', [
    [8.6, -18.4, 'amber', 3],
    [9.4, -11.6, 'warm', 2.6],
    [6, -14, 'warm', 2.4, true],
    [12.6, -14.8, 'amber', 2.4, true],
  ]);
  bulb(k, 8.6, LOW_H, -15.4, COLOR.warm, 5, 7);
  npc(k, 'blmTrader', 7.2, -14.4, 2.3);
  npc(k, 'blmSmuggler', 10, -13.6, -2.6);
}

function hiddenRoom(k) {
  put(k, 'blk_bunk', 27.3, 0, -19.9, 0);
  put(k, 'blm_plan_table', 20, 0, -17, 0);
  put(k, 'ab_candle_shrine', 26.8, 0, -13.6, -Q);
  against(k, 'hidden', 'n', 22.8, 'bw_targ_drawer_wall');
  against(k, 'hidden', 's', 22, 'res_investigation_board_iskra', {
    collide: false,
  });
  put(k, 'blm_hacker_desk', 16.2, 0, -14.6, Q);
  put(k, 'off_office_chair', 17.4, 0, -14.6, -Q);
  against(k, 'hidden', 'n', 25.6, 'blm_tech_shelf');
  put(k, 'city_generator', 26.8, 0, -16.8, -Q);
  // Kryjówka Iskry: szafa z aktami, zapasy, kufer, lampa, mapa na stole.
  against(k, 'hidden', 'n', 19.0, 'lab_classified_cabinet');
  put(k, 'trm_crate_secure', 16.6, 0, -17.9, 0.1);
  put(k, 'blm_cot', 22.6, 0, -19.6, Q);
  against(k, 'hidden', 's', 17.9, 'blm_tech_shelf_b');
  against(k, 'hidden', 's', 26.4, 'trm_parcel_shelf');
  against(k, 'hidden', 'w', -21.2, 'blm_neon_tube_violet', { collide: false });
  k.deco('blk_table_lamp', 20, 0.82, -17, 0);
  put(k, 'brk_footlocker', 25.2, 0, -19.6, 0);
  put(k, 'blk_floor_lamp', 18.2, 0, -20.4, 0);
  put(k, 'trm_pallet_wrapped', 16.0, 0, -20.2, 0.1);
  wallDecal(k, 'hidden', 'n', 17.6, 1.8, 'blm_wanted', 1.2, 1.6);
  wallNeon(k, 'hidden', 'e', -17, 2.6, 'iskra_mono', 1.6, 0.7, COLOR.violet, 0.1);
  wallDecal(k, 'hidden', 'w', -14.8, 1.6, 'blm_iskra_lives', 1.4, 0.7);
  ceilingRow(k, 'hidden', [
    [20, -19.4, 'violet', 3],
    [24, -17.4, 'warm', 2.4, true],
    [19, -13.8, 'warm', 2.6],
    [25.4, -13, 'violet', 2.2],
  ]);
  pendant(k, 20, -17, LOW_H, 0.9, 'violet', 4, 6);
  light(k, 26.6, 1.2, -13.6, '#ffae1a', 3, 4, {
    pattern: 'fire',
    strength: 0.3,
  });
  npc(k, 'blmHacker', 21.4, -18.2, 0.4);
}

function arms(k) {
  const wallRack = against(k, 'arms', 'e', -8, 'blm_weapon_wall', {
    collide: false,
  });
  box(k, wallRack.x, 1.2, -8, 0.5, 2.4, 3, 'metal', hidden);
  against(k, 'arms', 'n', 20.6, 'brk_rifle_rack');
  against(k, 'arms', 'n', 17.9, 'lab_prototype_weapon_rack');
  put(k, 'blm_counter_b', 16.4, 0, -4, -Q);
  for (const x of [20, 22]) put(k, 'met_sandbag_wall', x, 0, -1.2, 0);
  // Przedmiot z oznaczeniem Kurogane Arms u handlarza.
  put(k, 'trm_crate_secure', 22.6, 0, -6.4, 0.3);
  decal(k, 'trm_kurogane_stencil', 22.75, 0.6, -5.93, 1.1, 0.55, 0.3);
  put(k, 'trm_iskra_case', 25, 0, -2.2, PI);
  wallNeon(k, 'arms', 'w', -9.5, 2.9, 'warsztat', 1.8, 0.5, COLOR.amber, 0.2);
  against(k, 'arms', 'n', 26.6, 'res_tactical_gun_cabinet');
  put(k, 'city_crates', 26.6, 0, -4.6, 0);
  against(k, 'arms', 'e', -3.6, 'blm_neon_tube_amber', { collide: false });
  against(k, 'arms', 'e', -11.8, 'blm_neon_tube_amber', { collide: false });
  // Wystawa towaru: stojak z pancerzem, piedestał, stół warsztatowy, skrzynie amunicji.
  put(k, 'res_armor_display_stand', 26.0, 0, -9.0, -Q);
  put(k, 'res_blade_display_pedestal', 22.8, 0, -9.8, 0);
  against(k, 'arms', 's', 16.8, 'wh_workbench_weapons');
  put(k, 'brk_footlocker', 18.6, 0, -7.4, 0.3);
  put(k, 'trm_crate_secure', 16.4, 0, -6.6, -Q);
  k.deco('blk_bags', 24.8, 0, -5.4, 0.6);
  put(k, 'trm_crate_long', 26.4, 0, -0.8, 0);
  put(k, 'trm_tool_cart', 20.2, 0, -3.0, 0.4);
  ceilingRow(k, 'arms', [
    [19, -9.4, 'amber', 3],
    [24.6, -7, 'warm', 2.4, true],
    [18.6, -2.4, 'warm', 2.6],
    [24.4, -1.6, 'amber', 2.4],
  ]);
  bulb(k, 21, LOW_H, -6, COLOR.warm, 4, 7);
  npc(k, 'blmTrader', 17.8, -4.2, Q);
  npc(k, 'blmSmuggler', 24, -4.6, -1.2);
}

function repair(k) {
  const toolWall = against(k, 'repair', 'e', 6, 'res_garage_tool_wall', {
    collide: false,
  });
  box(k, toolWall.x, 1.1, 6, 0.5, 2.2, 3.4, 'metal', hidden);
  against(k, 'repair', 's', 24.4, 'bw_targ_parts_stall');
  put(k, 'trm_tool_cart', 22, 0, 4, 0.4);
  put(k, 'city_generator', 17.4, 0, 11.25, 0);
  put(k, 'blm_crt_stack', 27.5, 0, 3.4, -Q);
  put(k, 'junk_tire_pile', 16.7, 0, 2.05, 0);
  k.deco('blk_robot', 20, 0, 7.4, 0.6);
  against(k, 'repair', 'n', 19.4, 'blm_tech_shelf_b');
  against(k, 'repair', 'w', 10.4, 'blm_implant_bench');
  put(k, 'trm_pallet_wrapped', 26.4, 0, 7.8, 0.2);
  k.deco('blm_cable_drape', 21, LOW_H, 3, 0);
  // Warsztat: stacja ładowania dronów, drugi wózek, wiązka opon, stół z narzędziami.
  against(k, 'repair', 'n', 26.4, 'res_drone_charging_dock');
  put(k, 'ab_shopping_cart', 15.8, 0, 8.6, 0.2);
  put(k, 'trm_tool_cart', 19.2, 0, 4.0, -0.3);
  k.deco('blk_bags', 24.0, 0, 8.2, 0.7);
  wallDecal(k, 'repair', 'e', 9.8, 2, 'blm_tag_a', 2.4, 1.2);
  wallNeon(k, 'repair', 's', 18.4, 2.8, 'repair', 1.8, 0.55, COLOR.blue, 0.3);
  ceilingRow(k, 'repair', [
    [19.5, 2.4, 'blue', 3],
    [24.6, 5.4, 'warm', 2.4, true],
    [18.6, 8.2, 'warm', 2.6],
    [24.2, 9.6, 'blue', 2.4],
  ]);
  bulb(k, 21, LOW_H, 6, COLOR.warm, 5, 7, { pattern: 'buzz', strength: 0.25 });
  k.fx('sparks', 22, 1, 4, 0.5);
  npc(k, 'blmMechanic', 23.4, 4.4, -2.2);
  npc(k, 'blmMechanic', 18.6, 9, 0.6);
}

function beds(k) {
  for (const [x, z, m, yaw] of [
    [16.2, 15, 'blm_cot', 0],
    [18.4, 15, 'blm_cot_b', 0],
    [26.4, 19.2, 'blm_cot', Q],
    [26.4, 16.8, 'blm_cot_b', Q],
  ])
    put(k, m, x, 0, z, yaw);
  put(k, 'pst_can_fire', 22.8, 0, 14.8, 0);
  k.fx('fire', 22.8, 1.05, 14.8, 0.5);
  light(k, 22.8, 1.6, 14.8, '#ffae1a', 5, 6, {
    pattern: 'fire',
    strength: 0.35,
  });
  k.deco('pst_bottles_b', 19.6, 0, 16.4, 0.3);
  for (const [x, z, m, yaw] of [
    [16.2, 17.6, 'blm_cot', 0],
    [23.9, 13.2, 'blm_cot_b', Q],
  ])
    put(k, m, x, 0, z, yaw);
  k.deco('blm_cable_drape', 21, LOW_H, 17, 0);
  // Noclegownia: kufry, suszarka, wózek z dobytkiem, lampa.
  put(k, 'brk_footlocker', 17.2, 0, 13.4, 0.1);
  put(k, 'brk_laundry_cart', 25.2, 0, 14.2, 0.3);
  against(k, 'beds', 'w', 20.4, 'mall_clothes_rack');
  put(k, 'blk_floor_lamp', 19.4, 0, 13.9, 0);
  k.deco('blk_bags', 24.4, 0, 18.2, 0.5);
  wallDecal(k, 'beds', 'w', 14.7, 1.8, 'blm_tag_a', 2.6, 1.3);
  wallNeon(k, 'beds', 'n', 25.2, 2.8, 'hotel', 1.8, 0.6, COLOR.amber, 0.3);
  ceilingRow(k, 'beds', [
    [18.5, 16.6, 'amber', 3],
    [24.6, 18.4, 'warm', 2.4, true],
    [18.5, 13.4, 'warm', 2.6],
    [24.6, 13.2, 'amber', 2.4],
  ]);
  bulb(k, 18, LOW_H, 17, COLOR.warm, 3, 6, { pattern: 'buzz', strength: 0.3 });
  npc(k, 'blmClient', 18.4, 16.6, 0.8, 'cowering');
  k.deco('ab_mattress_camp', 16.6, 0, 20.75, 0.2);
  npc(k, 'squatterSleeper', 16.6, 20.75, 0.2);
  npc(k, 'squatterSlumped', 27.0, 14.1, -Q);
}

function tunnel(k) {
  for (const z of [12.4, 16, 19.6]) k.deco('city_pipe_run', 13.4, 2.6, z, -Q);
  decal(k, 'blm_tag_a', 4.215, 1.5, 19.5, 3, 1.5, Q, 'wall', 0.9);
  k.deco('city_trash_bags', 6, 0, 21, 0.8);
  k.deco('ab_cardboard_scatter', 10, 0, 14, 1.2);
  for (const z of [11.6, 21.4])
    box(k, 9, LOW_H - 0.3, z, 10, 0.25, 0.25, 'rust', still);
  // Rura kończy się przy przejściu do koczowiska (z 16–18): wcześniej zagradzała je w poprzek.
  box(k, 13.5, 0.6, 12.9, 0.5, 0.5, 5.4, 'rust', still);
  box(k, 13.5, 0.6, 20.1, 0.5, 0.5, 3.4, 'rust', still);
  put(k, 'city_dumpster', 5.4, 0, 12.4, Q);
  put(k, 'ab_burn_barrel', 11, 0, 19.4, 0);
  k.fx('fire', 11, 1, 19.4, 0.5);
  light(k, 11, 1.4, 19.4, '#ffae1a', 4, 5, { pattern: 'fire', strength: 0.35 });
  // Serwisowy zakątek: generator, skrzynie, wózek, opony.
  against(k, 'tunnel', 's', 12.6, 'city_generator');
  put(k, 'city_crates', 12.8, 0, 13.6, 0.2);
  put(k, 'junk_tire_pile', 12.0, 0, 11.5, 0.3);
  put(k, 'brk_laundry_cart', 5.9, 0, 18.6, 0.4);
  against(k, 'tunnel', 'w', 13.2, 'blm_neon_tube_green', { collide: false });
  against(k, 'tunnel', 'w', 21.4, 'blm_neon_tube_green', { collide: false });
  put(k, 'trm_tool_cart', 11.4, 0, 14.6, 0.6);
  put(k, 'ab_shopping_cart', 6.4, 0, 14.4, 0.9);
  put(k, 'mall_trash_bin', 12.6, 0, 20.2, 0.1);
  npc(k, 'squatterTalker', 10.4, 18.4, 2.4);
  npc(k, 'blmSmuggler', 6, 16.6, -1);
  decal(k, 'puddle1', 8, 0.01, 16, 2.6, 1.8, 0.4, 'floor', 0.85);
  decal(k, 'puddle2', 11, 0.01, 13, 1.8, 1.4, 1.2, 'floor', 0.8);
  ceilingRow(k, 'tunnel', [
    [9, 13.2, 'green', 3],
    [9, 16.6, 'warm', 3.4, true],
    [9, 20.2, 'green', 3],
  ]);
  for (const z of [13, 20])
    bulb(
      k,
      9,
      LOW_H,
      z,
      COLOR.green,
      3,
      6,
      z === 13 ? { pattern: 'fail', strength: 0.6 } : undefined,
    );
  k.fx('drip', 8, LOW_H - 0.2, 18, 0.6);
  k.fx('steam', 13, 0.6, 12, 0.4);
}

function bar(k) {
  against(k, 'bar', 's', -6, 'blm_bar', { gap: 1.3 });
  against(k, 'bar', 's', -6, 'dc_bottle_shelf', { collide: false, gap: 0 });
  for (const x of [-8.4, -6.8, -5.2, -3.6])
    put(k, 'dc_bar_stool', x, 0, 19.2, 0);
  for (const [x, z, m] of [
    [-10.6, 14, 'blm_bar_table'],
    [-6, 13.6, 'blm_bar_table_b'],
    [0.6, 14.6, 'blm_bar_table'],
    [0.8, 19, 'blm_bar_table_b'],
  ])
    put(k, m, x, 0, z, 0);
  put(k, 'pst_arcade', -13, 0, 20.8, Q);
  put(k, 'pst_arcade', -13, 0, 19.6, Q);
  against(k, 'bar', 'n', 1.6, 'dc_speaker');
  against(k, 'bar', 'n', -13, 'dc_speaker');
  put(k, 'pst_sofa', 2.6, 0, 11.4 + 0.6, PI);
  put(k, 'city_crates', -1.6, 0, 21, 0.2);
  for (const [x, z] of [
    [-11.6, 14],
    [-9.6, 14],
    [-6, 12.4],
    [-6, 14.8],
    [1.8, 15.6],
    [0.6, 20.2],
  ])
    put(k, 'dc_bar_stool', x, 0, z, 0);
  k.deco('blm_cable_drape_b', -5, LOW_H, 16, 0);
  wallDecal(k, 'bar', 'w', 18.4, 2.0, 'blm_iskra_lives', 1.2, 0.6);
  wallNeon(k, 'bar', 'n', -11, 2.8, 'bar_24h', 2, 0.6, COLOR.amber, 0.2);
  wallNeon(k, 'bar', 'e', 18, 2.6, 'beer', 1.2, 0.8, COLOR.green, 0.3);
  wallDecal(k, 'bar', 'w', 14, 1.8, 'blm_price_board', 1, 1);
  ceilingRow(k, 'bar', [
    [-8, 17, 'amber', 3, true],
    [-1, 17.6, 'violet', 3, true],
    [-6, 12.4, 'warm', 3],
    [1, 12, 'warm', 2.4],
  ]);
  pendant(k, -6, 20, LOW_H, 0.9, 'violet', 6, 7);
  pendant(k, -10.6, 14, LOW_H, 0.9, 'amber', 4, 5);
  pendant(k, 0.6, 16.6, LOW_H, 0.9, 'amber', 4, 6, {
    pattern: 'buzz',
    strength: 0.2,
  });
  npc(k, 'blmTrader', -6, 21.14, PI);
  npc(k, 'blmSmuggler', -6.8, 18.4, 0, undefined);
  npc(k, 'blmClient', -10.6, 13.0, 0.2);
  npc(k, 'blmClient', -10.6, 15.0, PI);
  npc(k, 'blmSmuggler', 1.6, 14.6, -Q);
  npc(k, 'blmHacker', -0.72, 19, Q);
}

export function build(k) {
  shell(k);
  market(k);
  electronics(k);
  implants(k);
  entry(k);
  hacker(k);
  storage(k);
  backroom(k);
  hiddenRoom(k);
  arms(k);
  repair(k);
  beds(k);
  tunnel(k);
  bar(k);
  // Sum patrona nad halą i dywany przemytników w suchych pokojach.
  decal(k, 'run23_mural', 0.6, 5.4, -7.785, 4.8, 3.2);
  for (const [x, z, yaw] of [
    [21, -17, 0],
    [21, 17, Q],
    [-21, 6, Q],
    [-21, -17, 0],
  ])
    decal(k, 'run23_rug', x, 0.012, z, 4.5, 3, yaw, 'floor', 1);
  mechanisms(k);
  // Brud podziemia: zacieki, tagi i oleiste plamy (każdy w innym pokoju, poza otworami drzwiowymi).
  const grime = [
    ['electronics', 'oil_stain'],
    ['implants', 'ab_graffiti_eyes', 'e', 2.6, 2.3],
    ['hacker', 'ab_graffiti_spiral', 'w', -19.6, 1.2],
    ['storage', 'ab_graffiti_tally', 'e', -12, 1.2],
    ['backroom', 'ab_soot_scorch', 'e', -13, 2.96],
    ['hidden', 'ab_graffiti_hands', 'e', -18.7, 1.4],
    ['arms', 'ab_graffiti_eyes', 'e', -2.4, 1.2],
    ['repair', 'ab_soot_scorch', 'w', 2, 1.1],
    ['beds', 'ab_graffiti_hands', 'e', 14.6, 1.4],
    ['tunnel', 'ab_graffiti_spiral', 'e', 13.6, 2.65],
    ['bar', 'ab_graffiti_tally', 's', 2.2, 1.1],
  ];
  for (const [id, t, side, along, y] of grime) {
    const [x0, x1, z0, z1] = ROOMS[id].r;
    if (t === 'oil_stain')
      decal(
        k,
        t,
        (x0 + x1) / 2 + 1.3,
        0.01,
        (z0 + z1) / 2 - 1,
        1.8,
        1.3,
        2,
        'floor',
        0.8,
      );
    else wallDecal(k, id, side, along, y, t, 1.4, 1.4);
  }
  // Rury i listwy pod sufitem małych pomieszczeń.
  for (const [id, room] of Object.entries(ROOMS)) {
    if (id === 'market') continue;
    const [x0, x1, z0] = room.r;
    const n = Object.keys(ROOMS).indexOf(id);
    const zz = z0 + 0.35;
    box(
      k,
      (x0 + x1) / 2,
      LOW_H - 0.25,
      zz,
      x1 - x0 - 0.8,
      0.14,
      0.14,
      n % 2 ? 'rust' : 'metal',
      still,
    );
    box(
      k,
      (x0 + x1) / 2,
      LOW_H - 0.45,
      zz - 0.03,
      x1 - x0 - 0.8,
      0.08,
      0.08,
      'metal',
      still,
    );
  }
  for (const [x, z] of [
    [-26.6, -10.35],
    [-26.6, 1.65],
    [-15.9, -20.35],
    [-12.6, -20.6],
    [5.9, -20.6],
    [15, -14.2],
    [26.6, -2.15],
    [15, 2.6],
    [26.85, 10.6],
    [5.4, 20.6],
    [-11.85, 20.6],
    [-26.6, 20.6],
  ])
    k.hideSpots.push(vec(x, 0, z));
}

/** Zabudowa ścian; po wstawieniu spawnów i zagrożeń, żeby moduły ich nie zasłoniły. */
export function cladding(k) {
  // Gołe ściany zabudowują stoiska: zielarz, kobierce, radiowiec, kapliczka Sum.
  const JARS = 'run23_wall_jars',
    CLOTH = 'run23_wall_cloth',
    RADIO = 'run23_wall_radio',
    SHRINE = 'run23_wall_shrine';
  const seen = obstacles(k);
  // Wolne pole przed każdym przejściem (moduł w narożniku nie zwęża drzwi).
  for (const { axis, at, c, w } of OPENINGS) {
    const u = w / 2 + 0.1;
    seen.things.push(
      axis === 'x'
        ? { x0: c - u, x1: c + u, z0: at - 1.3, z1: at + 1.3, y0: 0, y1: 3 }
        : { x0: at - 1.3, x1: at + 1.3, z0: c - u, z1: c + u, y0: 0, y1: 3 },
    );
  }
  for (const [id, modules, limit] of [
    ['market', [CLOTH, JARS, RADIO, SHRINE], 6],
    ['electronics', [RADIO], 3],
    ['implants', [JARS], 3],
    ['hacker', [RADIO], 3],
    ['storage', [CLOTH, RADIO, JARS], 5],
    ['backroom', [JARS, CLOTH], 3],
    ['hidden', [RADIO, JARS], 3],
    ['arms', [CLOTH, RADIO], 3],
    ['repair', [RADIO, JARS], 3],
    ['beds', [CLOTH], 1],
    ['tunnel', [SHRINE, CLOTH], 2],
  ])
    dressWalls(
      k,
      {
        r: ROOMS[id].r,
        inset: Object.fromEntries([...'nswe'].map((e) => [e, half(id, e)])),
      },
      modules,
      { height: 3.12, pitch: 3.6, limit, seen },
    );
}

function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        // Kołowrót przy straganie z herbatą zwalnia lampion patrona.
        id: 'golden-catfish',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(3.5, 1.4, 4.93),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(0, 5.3, FISH_Z),
            to: vec(0, 0.98, FISH_Z),
            size: vec(5.8, 1.92, 1.6),
            model: 'run23_catfish',
            ropeTopY: HALL_H,
            shockM: 3.4,
          },
        ],
      },
      {
        // Zawór w tunelu serwisowym: para zalewa przejście do hali.
        id: 'tunnel-steam',
        prompt: 'steam',
        mode: 'repeat',
        holdS: 5,
        cooldownS: 24,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(13.8, 1.4, 15.1),
            yaw: -Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(9, 1, 14.5),
            size: vec(8, 2, 7),
            durationS: 5,
          },
        ],
      },
      {
        // Skrytka przemytników: klapa w ukrytym pomieszczeniu.
        id: 'smuggler-stash',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(20.6, 1.35, -21.98),
            yaw: 0,
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}
