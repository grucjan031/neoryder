// Podziemny czarny rynek (run23): wysoka hala targowa w starej komorze tunelu, wokół niej sklepiki,
// zaplecza, tunel serwisowy i ukryte pomieszczenie za regałem. X na wschód, Z na południe.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const DECOR = JSON.parse(readFileSync(new URL('../../../src/world/decorBounds.json', import.meta.url), 'utf8'));
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2, PI = Math.PI;
const still = { walkable: false }, hidden = { visible: false, walkable: false };

export const START_X = -21, EXIT_X = -5;
const HALL_H = 7.5, LOW_H = 3.8;
const WET = 'blm_floor_wet', PLATE = 'blm_floor_plate', TILE = 'blm_wall_tile', BRICK = 'blm_wall_brick',
  SCRAP = 'blm_wall_scrap', ROOF = 'blm_ceiling';

export const ROOMS = {
  market: { r: [-14, 14, -8, 10], h: HALL_H, floor: WET, name: 'Hala targowa' },
  electronics: { r: [-28, -14, -12, 0], h: LOW_H, floor: PLATE, name: 'Nielegalna elektronika' },
  implants: { r: [-28, -14, 0, 12], h: LOW_H, floor: 'med_resin_floor', name: 'Warsztat implantów' },
  entry: { r: [-28, -14, 12, 22], h: LOW_H, floor: WET, name: 'Zejście' },
  hacker: { r: [-28, -14, -22, -12], h: LOW_H, floor: 'dc_rubber_floor_dark', name: 'Pokój hakera' },
  storage: { r: [-14, 4, -22, -8], h: LOW_H, floor: PLATE, name: 'Magazyn nielegalnych towarów' },
  backroom: { r: [4, 14, -22, -8], h: LOW_H, floor: 'pst_floor_wood', name: 'Zaplecze handlarzy' },
  hidden: { r: [14, 28, -22, -12], h: LOW_H, floor: 'pst_floor_concrete', name: 'Ukryte pomieszczenie' },
  arms: { r: [14, 28, -12, 0], h: LOW_H, floor: PLATE, name: 'Handlarz bronią' },
  repair: { r: [14, 28, 0, 12], h: LOW_H, floor: WET, name: 'Punkt naprawy sprzętu' },
  beds: { r: [14, 28, 12, 22], h: LOW_H, floor: 'pst_floor_concrete', name: 'Noclegownia' },
  tunnel: { r: [4, 14, 10, 22], h: LOW_H, floor: WET, name: 'Tunel serwisowy' },
  bar: { r: [-14, 4, 10, 22], h: LOW_H, floor: 'pst_floor_wood', name: 'Bar przemytników' },
};

const O = (axis, at, c, w, y1 = 2.4, y0 = 0) => ({ axis, at, c, w, y0, y1 });
const OPENINGS = [
  O('z', -14, 16, 2.2), O('x', 12, -21, 2.2), O('z', -14, 6, 3, 3), O('x', 0, -24, 2),
  O('z', -14, -4, 3.2, 2.2, 0.95), O('z', -14, -7, 1.4), O('x', -12, -18, 1.4), O('z', -14, -17, 2),
  O('x', -8, -6, 3.6, 3), O('z', 4, -15, 2), O('x', -8, 9, 2), O('z', 14, -19, 1.6),
  O('x', -12, 24, 2), O('z', 14, -4, 2.6, 2.2, 0.95), O('z', 14, -9.5, 1.4), O('x', 0, 24, 2),
  O('z', 14, 6, 3, 3), O('x', 12, 21, 2), O('z', 14, 17, 2), O('z', 4, 16, 2),
  O('x', 10, 9, 2.4), O('x', 10, -6, 4.4, 3),
];
const WALLS = [
  ['x', -8, -14, 14, HALL_H, BRICK], ['x', 10, -14, 14, HALL_H, BRICK],
  ['z', -14, -8, 10, HALL_H, TILE], ['z', 14, -8, 10, HALL_H, TILE],
  ['z', -14, -22, -8, LOW_H, SCRAP], ['z', -14, 10, 22, LOW_H, BRICK],
  ['z', 14, -22, -8, LOW_H, BRICK], ['z', 14, 10, 22, LOW_H, SCRAP],
  ['x', -12, -28, -14, LOW_H, SCRAP], ['x', 0, -28, -14, LOW_H, TILE], ['x', 12, -28, -14, LOW_H, BRICK],
  ['x', -12, 14, 28, LOW_H, BRICK], ['x', 0, 14, 28, LOW_H, SCRAP], ['x', 12, 14, 28, LOW_H, TILE],
  ['z', 4, -22, -8, LOW_H, SCRAP], ['z', 4, 10, 22, LOW_H, TILE],
];

function wall(k, [axis, at, a, b, h, material]) {
  const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b);
  segmentedWall(k, axis, at, a, b, 0, h, material, cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]), 0.4);
}
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = bounds(model);
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  box(k, x + cx * Math.cos(yaw) + cz * Math.sin(yaw), y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw), odd ? d : w, h, odd ? w : d, 'metal', hidden);
}
function against(k, room, side, along, model, { y = 0, collide = true, gap = 0.02 } = {}) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const back = -bounds(model).min[2] + gap + 0.2;
  const [x, z, yaw] = { n: [along, z0 + back, 0], s: [along, z1 - back, PI], w: [x0 + back, along, Q], e: [x1 - back, along, -Q] }[side];
  if (collide) put(k, model, x, y, z, yaw);
  else k.deco(model, x, y, z, yaw);
  return { x, z, yaw };
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1) {
  const folder = texture === 'blm_hero_file' ? 'screens' : /^(blm|trm)_/.test(texture) ? 'posters' : undefined;
  k.decals.push({ texture, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity });
}
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r, f = 0.215;
  const [x, z, yaw] = { n: [along, z0 + f, 0], s: [along, z1 - f, PI], w: [x0 + f, along, Q], e: [x1 - f, along, -Q] }[side];
  decal(k, texture, x, y, z, w, h, yaw);
}
function wallNeon(k, room, side, along, y, texture, w, h, tint, flicker = 0.2) {
  const [x0, x1, z0, z1] = ROOMS[room].r, f = 0.25;
  const [x, z, yaw] = { n: [along, z0 + f, 0], s: [along, z1 - f, PI], w: [x0 + f, along, Q], e: [x1 - f, along, -Q] }[side];
  k.neon(texture, x, y, z, w, h, yaw, tint, flicker);
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, { floorY: 0, ...(flicker ? { flicker } : {}) });
const npc = (k, id, x, z, yaw, state) => k.civilians.push({ id, position: vec(x, 0, z), yaw, ...(state ? { state } : {}) });
const bulb = (k, x, h, z, color = COLOR.warm, power = 4, range = 7, flicker) => {
  k.deco('pst_bulb', x, h, z, 0);
  light(k, x, h - 1.5, z, color, power, range, flicker);
};

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0, x1, z0, z1), room.h, room.h + 0.4, ROOF, { ceiling: true, walkable: false });
  }
  for (const w of WALLS) wall(k, w);
  k.perimeter({ heights: [HALL_H + 0.6], thickness: 1.2, material: BRICK });
}

/* ───────────── hala targowa ───────────── */

function market(k) {
  // Łukowe żebra starej komory tunelu i filary pośrodku.
  for (const x of [-10, -3.5, 3.5, 10]) {
    box(k, x, HALL_H - 0.4, 1, 0.5, 0.8, 18, 'concrete', still);
  }
  for (const [x, z] of [[-3.5, -2.5], [3.5, -2.5], [-3.5, 4.5], [3.5, 4.5]]) {
    box(k, x, HALL_H / 2, z, 0.8, HALL_H, 0.8, 'concrete', still);
    decal(k, 'blm_tag_a', x + 0.41, 1.4, z, 1.6, 0.8, Q, 'wall', 0.9);
  }
  // Rząd północny stoisk (front na południe), rząd południowy (front na północ), wysepka pośrodku.
  const north = [
    ['bw_targ_parts_stall', -11.2, 0], ['bw_targ_noodle_cart', -1.4, 0], ['city_market_stall_canopy', 2.6, 0],
    ['city_market_stall_canopy_violet', 6.2, 0], ['bw_targ_parts_stall', 12.2, 0],
  ];
  for (const [m, x] of north) put(k, m, x, 0, -6.4, 0);
  const south = [
    ['city_stall', -11.4, 0], ['bw_targ_tea_counter', -0.2, 0], ['city_market_stall_canopy', 4.6, 0], ['city_stall', 12.2, 0],
  ];
  for (const [m, x] of south) put(k, m, x, 0, 8.3, PI);
  put(k, 'blm_counter', 0, 0, 1, 0);
  put(k, 'blm_counter_b', 0, 0, 2.2, PI);
  put(k, 'blm_crt_stack', -9.6, 0, 1.4, Q * 0.5);
  put(k, 'bw_targ_crate_stack', 9.8, 0, 1.2, -0.3);
  put(k, 'bw_targ_stool_set', -6.6, 0, 5.4, 0.2);
  put(k, 'blm_bar_table', 5.8, 0, -3.4, 0);
  put(k, 'city_crates', 12.6, 0, 4, 0.4);
  put(k, 'city_crates', -12.6, 0, -2.6, -0.2);
  k.deco('ab_cardboard_scatter', 2.6, 0, 5.8, 0.6);
  k.deco('city_trash_bags', -12.8, 0, 8.6, 0.4);
  k.deco('city_trash_bags', 12.9, 0, -7, 2.4);
  // Sufit: zwisające kable, lampiony, neonowe totemy.
  for (const [x, z, m] of [[-6, -1, 'blm_cable_drape'], [5, 0.5, 'blm_cable_drape_b'], [0, 6, 'blm_cable_drape'], [0, -5, 'blm_cable_drape_b']])
    k.deco(m, x, x === 0 ? HALL_H : HALL_H - 0.8, z, x === 0 ? Q : 0);
  for (const [x, z, amber] of [[-8, -3, 1], [-5, 3, 0], [-1, -2.6, 1], [2, 4, 0], [6, -1, 1], [9, 5, 0], [-10, 6, 1]])
  {
    box(k, x, (4.5 + HALL_H) / 2, z, 0.035, HALL_H - 4.5, 0.035, 'metal', { ceiling: true, walkable: false });
    k.deco(amber ? 'bw_targ_paper_lantern_amber' : 'bw_targ_paper_lantern', x, 3.6, z, 0);
  }
  put(k, 'bw_targ_neon_totem', -13.2, 0, 1, Q);
  put(k, 'bw_targ_neon_totem', 13.2, 0, 1, -Q);
  // Szyldy i holo nad stoiskami.
  for (const [x, z] of [[-11.2, -5.52], [12.2, -5.52], [-1.4, -5.52], [2.6, -5.52]]) box(k, x, 3.2, z - 0.06, 2.3, 0.9, 0.06, 'metal', still);
  for (const [x, z] of [[-0.2, 7.32], [4.6, 7.32]]) box(k, x, 3.2, z + 0.06, 2, 0.9, 0.06, 'metal', still);
  k.neon('noodles', -1.4, 3.1, -5.6, 2.2, 0.7, 0, COLOR.amber, 0.15);
  k.neon('targ_sign_czesci', -11.2, 3.3, -5.6, 2.2, 0.6, 0, COLOR.green, 0.2);
  k.neon('repair', 12.2, 3.3, -5.6, 2, 0.6, 0, COLOR.blue, 0.3);
  k.neon('open', 2.6, 3.1, -5.6, 1.4, 0.6, 0, COLOR.violet, 0.4);
  k.neon('tattoo', 4.6, 3.2, 7.4, 1.8, 0.7, PI, COLOR.violet, 0.2);
  k.neon('sake', -0.2, 3.2, 7.4, 1.6, 0.6, PI, COLOR.amber, 0.25);
  k.holo('holo_implant', -3.5, 4.6, -2.05, 1.6, 1.6, 0, COLOR.blue);
  k.holo('holo_android', 3.5, 4.6, 4.05, 1.6, 1.6, PI, COLOR.green);
  wallNeon(k, 'market', 'n', -1, 5.6, 'iskra', 2.4, 1, COLOR.violet, 0.5);
  wallDecal(k, 'market', 'w', 6.2, 4.6, 'blm_system_lying', 6, 3);
  wallDecal(k, 'market', 'e', -4.5, 5.4, 'blm_no_gods', 7, 3.5);
  wallDecal(k, 'market', 's', 0, 4.8, 'blm_tag_a', 5, 2.5);
  // Światło: kolorowe plamy, ciemne zakamarki przy ścianach.
  light(k, -10, 3.4, -4.6, COLOR.green, 9, 8);
  light(k, 0, 3.2, -4.4, COLOR.amber, 10, 8, { pattern: 'buzz', strength: 0.15 });
  light(k, 10, 3.4, -4.6, COLOR.blue, 8, 8);
  light(k, -0.2, 3.2, 6.8, COLOR.amber, 8, 8);
  light(k, 6, 3.2, 6.8, COLOR.violet, 9, 8, { pattern: 'buzz', strength: 0.3 });
  light(k, 0, 4.2, 1.6, COLOR.warm, 8, 9);
  light(k, -3.5, 4.4, -1.6, COLOR.blue, 4, 5);
  light(k, 3.5, 4.4, 3.6, COLOR.green, 4, 5);
  for (const [x, z, t, w] of [[-8, 2, 'puddle1', 3], [6, 5.6, 'puddle2', 2.4], [1.6, -3.6, 'oil_stain', 1.6], [-12, -6.4, 'puddle2', 2]])
    decal(k, t, x, 0.01, z, w, w * 0.7, x, 'floor', 0.85);
  k.fx('drip', -12, HALL_H - 0.4, -7, 0.4);
  k.fx('drip', 11.5, HALL_H - 0.4, 9, 0.3);
  k.fx('steam', 0, 1.2, -6, 0.5);
  // Ludzie: handlarze za ladami, klienci w alejce, gracze przy stoliku.
  npc(k, 'blmTrader', -1.4, -5.0, 0.1);
  npc(k, 'blmTrader', -11.2, -5.1, 0);
  npc(k, 'blmTrader', 0.2, 2.9, PI);
  npc(k, 'blmTrader', 12.2, 7.0, PI);
  npc(k, 'blmClient', -7.4, -3.6, PI + 0.3);
  npc(k, 'blmClient', -0.6, -0.2, 0.2);
  npc(k, 'blmClient', 6.5, -2.6, -1.5);
  npc(k, 'blmClient', 5, -4.2, 0.4);
  npc(k, 'blmSmuggler', 10.8, 2.6, -2.3);
  npc(k, 'blmSmuggler', -7.6, 4.4, 0.4);
}

/* ───────────── pomieszczenia boczne ───────────── */

function electronics(k) {
  for (const x of [-26, -23.5, -21]) against(k, 'electronics', 'n', x, x === -23.5 ? 'blm_tech_shelf_b' : 'blm_tech_shelf');
  against(k, 'electronics', 'w', -6, 'blm_crt_stack');
  against(k, 'electronics', 'w', -2.6, 'blm_crt_stack_b');
  put(k, 'blm_counter', -16.4, 0, -4, Q);
  put(k, 'blm_counter_b', -19.5, 0, -1.2, PI);
  against(k, 'electronics', 's', -26.4, 'mall_electronics_shelf');
  k.deco('pr_drone', -19.6, 1.18, -1.2, 0.4);
  put(k, 'city_crates', -26.6, 0, -8.2, 0.2);
  put(k, 'bw_targ_crate_stack', -16, 0, -10.8, -0.3);
  k.deco('blm_cable_drape_b', -21, LOW_H, -6, Q);
  k.deco('ab_cardboard_scatter', -21.4, 0, -8.6, 0.5);
  wallDecal(k, 'electronics', 'e', -9.5, 2.1, 'blm_tag_a', 2.6, 1.3);
  wallNeon(k, 'electronics', 's', -22, 2.7, 'mall_electronics', 2.4, 0.6, COLOR.blue, 0.2);
  bulb(k, -21, LOW_H, -6, COLOR.warm, 4, 7);
  light(k, -26.4, 1.4, -4.4, COLOR.green, 3, 4);
  light(k, -16.6, 1.6, -4, COLOR.blue, 3, 4);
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
  k.holo('holo_implant', -27.6, 2.2, 6, 1.2, 1.2, Q, COLOR.blue);
  wallNeon(k, 'implants', 'e', 9, 2.8, 'implants', 2, 0.6, COLOR.green, 0.3);
  light(k, -24, 2.6, 5.2, COLOR.warm, 6, 6);
  light(k, -20, 1.6, 1.2, COLOR.blue, 3, 4, { pattern: 'buzz', strength: 0.4 });
  light(k, -24, 2.4, 9.5, COLOR.green, 3, 5);
  npc(k, 'blmMechanic', -22.8, 5.6, -Q);
  npc(k, 'blmClient', -18.8, 9.4, 2.4, 'cowering');
}

function entry(k) {
  k.deco('pst_flight', -24.4, 0, 18.6, Q);
  box(k, -24.4, 1.9, 18.6, 2.6, 3.8, 7.4, 'metal', hidden);
  put(k, 'pst_can_fire', -17, 0, 20.6, 0);
  light(k, -17, 1.6, 20.6, '#ffae1a', 6, 6, { pattern: 'fire', strength: 0.35 });
  k.fx('fire', -17, 1.05, 20.6, 0.6);
  wallDecal(k, 'entry', 'n', -18, 2.2, 'blm_tag_a', 3.4, 1.7);
  wallDecal(k, 'entry', 'e', 19.4, 1.8, 'blm_iskra_lives', 1.2, 0.6);
  bulb(k, -21, LOW_H, 15, COLOR.warm, 3, 6, { pattern: 'fail', strength: 0.5 });
  npc(k, 'blmSmuggler', -15.6, 14.6, -2.3);
}

function hacker(k) {
  against(k, 'hacker', 'n', -24, 'blm_hacker_desk');
  put(k, 'off_office_chair', -24, 0, -19.6, PI);
  against(k, 'hacker', 'w', -15, 'vlt_server');
  against(k, 'hacker', 'w', -16.4, 'vlt_server');
  against(k, 'hacker', 'e', -20, 'blm_crt_stack_b');
  against(k, 'hacker', 's', -26.4, 'blm_cot');
  k.deco('pst_bottles', -16.2, 0, -13.2, 0.4);
  wallDecal(k, 'hacker', 'n', -20.4, 1.5, 'blm_hero_file', 1.4, 0.88);
  wallDecal(k, 'hacker', 'e', -16, 2.4, 'blm_iskra_lives', 1.4, 0.7);
  against(k, 'hacker', 'n', -17, 'blm_tech_shelf');
  k.deco('blm_cable_drape_b', -21, LOW_H, -17, 0);
  for (const [x, z] of [[-22.4, -15.4], [-25.6, -16.4]]) k.deco('pst_bottles', x, 0, z, x);
  k.deco('ab_cardboard_scatter', -21, 0, -14.4, 0.4);
  light(k, -21, 3.2, -16, COLOR.warm, 3, 6);
  light(k, -24, 1.6, -20.2, COLOR.green, 4, 5);
  light(k, -20.6, 1.8, -19.8, COLOR.blue, 2.5, 4, { pattern: 'buzz', strength: 0.3 });
  light(k, -26.4, 1.2, -13.8, COLOR.violet, 2, 4);
  npc(k, 'blmHacker', -24, -19.4, PI);
}

function storage(k) {
  for (const x of [-12.2, -9.6, 1.6]) {
    against(k, 'storage', 'n', x, 'trm_parcel_shelf');
  }
  for (const [x, z, m, yaw] of [
    [-11, -12, 'city_crates', 0.2], [-9.6, -12.4, 'bw_targ_crate_stack', 0], [-2, -13.6, 'trm_crate_secure', 0.1],
    [-2, -13.6, 'trm_crate_secure', 0], [1.6, -18.6, 'trm_pallet_wrapped', 0], [1.6, -16.6, 'trm_pallet_wrapped_b', 0],
    [-12.4, -15.8, 'junk_tire_pile', 0], [2, -10, 'ab_crate_broken', 0.6],
  ].filter((e, i) => i !== 3)) put(k, m, x, 0, z, yaw);
  put(k, 'trm_crate_secure', -2, 1, -13.6, 0.25);
  for (const [x, z, m, yaw] of [
    [-6, -19.6, 'trm_pallet_wrapped_b', 0.1], [-8.2, -19.6, 'city_crates', 0], [-4.4, -10.4, 'trm_crate_long', 0],
    [-11.6, -9.6, 'trm_pallet_wrapped', 0.2], [-6.6, -13.2, 'bw_targ_crate_stack', 0.4], [-0.4, -17.6, 'junk_bale_a', 0.2],
  ]) put(k, m, x, 0, z, yaw);
  k.deco('trm_agv', -4, 0, -16.4, 0.6);
  wallDecal(k, 'storage', 's', -3, 2.1, 'blm_tag_a', 3, 1.5);
  decal(k, 'trm_kurogane_stencil', -2, 0.55, -13.08, 1.1, 0.55, 0.1);
  bulb(k, -8, LOW_H, -15, COLOR.warm, 4, 7);
  bulb(k, 0, LOW_H, -12, COLOR.warm, 3, 6, { pattern: 'buzz', strength: 0.3 });
  light(k, -5, 2.8, -21, COLOR.green, 3, 5);
  npc(k, 'blmSmuggler', -6, -14, 2.8);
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
  wallDecal(k, 'backroom', 'w', -12, 1.8, 'blm_price_board', 1, 1);
  put(k, 'trm_crate_secure', 11, 0, -20.6, 0.1);
  put(k, 'city_crates', 5.2, 0, -12.2, 0.3);
  against(k, 'backroom', 'w', -19.2, 'off_filing_cabinet');
  k.deco('pst_bottles', 8.4, 0.8, -15, 0.2);
  put(k, 'res_tv_acoustic_wall', 9, 0, -21.6, 0);
  bulb(k, 8.6, LOW_H, -15.4, COLOR.warm, 5, 7);
  light(k, 12.6, 1.2, -19, COLOR.green, 2, 3);
  npc(k, 'blmTrader', 7.2, -14.4, 2.3);
  npc(k, 'blmSmuggler', 10, -13.6, -2.6);
}

function hiddenRoom(k) {
  put(k, 'blk_bunk', 26.6, 0, -20.4, -Q);
  put(k, 'blm_plan_table', 20, 0, -17, 0);
  put(k, 'ab_candle_shrine', 26.8, 0, -13.6, -Q);
  against(k, 'hidden', 'n', 22, 'bw_targ_drawer_wall');
  against(k, 'hidden', 's', 22, 'res_investigation_board_iskra', { collide: false });
  put(k, 'blm_hacker_desk', 16.2, 0, -14.6, Q);
  put(k, 'off_office_chair', 17.4, 0, -14.6, -Q);
  against(k, 'hidden', 'n', 25.6, 'blm_tech_shelf');
  put(k, 'city_generator', 26.8, 0, -16.8, -Q);
  wallDecal(k, 'hidden', 'n', 17.6, 1.8, 'blm_wanted', 1.2, 1.6);
  wallNeon(k, 'hidden', 'e', -17, 2.6, 'iskra', 1.6, 0.7, COLOR.violet, 0.1);
  wallDecal(k, 'hidden', 'w', -14.8, 1.6, 'blm_iskra_lives', 1.4, 0.7);
  light(k, 20, 2.2, -17, COLOR.violet, 4, 6);
  light(k, 26.6, 1.2, -13.6, '#ffae1a', 3, 4, { pattern: 'fire', strength: 0.3 });
  npc(k, 'blmHacker', 21.4, -18.2, 0.4);
}

function arms(k) {
  against(k, 'arms', 'e', -8, 'blm_weapon_wall', { collide: false });
  box(k, 27.6, 1.2, -8, 0.4, 2.4, 3, 'metal', hidden);
  against(k, 'arms', 'n', 20.6, 'brk_rifle_rack');
  against(k, 'arms', 'n', 18.4, 'lab_prototype_weapon_rack');
  put(k, 'blm_counter_b', 16.4, 0, -4, -Q);
  for (const x of [20, 22]) put(k, 'met_sandbag_wall', x, 0, -1.2, 0);
  // Przedmiot z oznaczeniem Kurogane Arms u handlarza.
  put(k, 'trm_crate_secure', 22.6, 0, -6.4, 0.3);
  decal(k, 'trm_kurogane_stencil', 22.75, 0.6, -5.93, 1.1, 0.55, 0.3);
  put(k, 'trm_iskra_case', 25, 0, -2.2, PI);
  wallNeon(k, 'arms', 'w', -9.5, 2.9, 'warsztat', 1.8, 0.5, COLOR.amber, 0.2);
  against(k, 'arms', 'n', 26.6, 'res_tactical_gun_cabinet');
  put(k, 'city_crates', 26.6, 0, -4.6, 0);
  put(k, 'trm_crate_long', 17.4, 0, -10.8, 0);
  against(k, 'arms', 'e', -3.6, 'blm_neon_tube_amber', { collide: false });
  against(k, 'arms', 'e', -12.4 + 0.6, 'blm_neon_tube_amber', { collide: false });
  bulb(k, 21, LOW_H, -6, COLOR.warm, 4, 7);
  light(k, 27, 2, -8, COLOR.amber, 3, 4);
  npc(k, 'blmTrader', 17.8, -4.2, Q);
  npc(k, 'blmSmuggler', 24, -4.6, -1.2);
}

function repair(k) {
  against(k, 'repair', 'e', 6, 'res_garage_tool_wall', { collide: false });
  box(k, 27.6, 1.1, 6, 0.4, 2.2, 3.4, 'metal', hidden);
  against(k, 'repair', 's', 24.4, 'bw_targ_parts_stall');
  put(k, 'trm_tool_cart', 22, 0, 4, 0.4);
  put(k, 'city_generator', 17.4, 0, 10.4, 0);
  put(k, 'blm_crt_stack', 26.4, 0, 3.4, -Q);
  put(k, 'junk_tire_pile', 16.8, 0, 1.6, 0.3);
  k.deco('blk_robot', 20, 0, 7.4, 0.6);
  against(k, 'repair', 'n', 19.4, 'blm_tech_shelf_b');
  against(k, 'repair', 'w', 10.4, 'blm_implant_bench');
  put(k, 'trm_pallet_wrapped', 26.4, 0, 7.8, 0.2);
  k.deco('blm_cable_drape', 21, LOW_H, 3, 0);
  wallDecal(k, 'repair', 'e', 9.6, 2, 'blm_tag_a', 2.4, 1.2);
  wallNeon(k, 'repair', 's', 18.4, 2.8, 'repair', 1.8, 0.55, COLOR.blue, 0.3);
  bulb(k, 21, LOW_H, 6, COLOR.warm, 5, 7, { pattern: 'buzz', strength: 0.25 });
  light(k, 24.4, 1.6, 2.6, COLOR.green, 3, 4);
  k.fx('sparks', 22, 1, 4, 0.5);
  npc(k, 'blmMechanic', 23.4, 4.4, -2.2);
  npc(k, 'blmMechanic', 18.6, 9, 0.6);
}

function beds(k) {
  for (const [x, z, m, yaw] of [[16.2, 15, 'blm_cot', 0], [18.4, 15, 'blm_cot_b', 0], [26.4, 20.2, 'blm_cot', Q], [26.4, 16.8, 'blm_cot_b', Q]])
    put(k, m, x, 0, z, yaw);
  put(k, 'ab_tarp_shelter', 21.6, 0, 19.6, 0);
  put(k, 'pst_can_fire', 22.8, 0, 14.8, 0);
  k.fx('fire', 22.8, 1.05, 14.8, 0.5);
  light(k, 22.8, 1.6, 14.8, '#ffae1a', 5, 6, { pattern: 'fire', strength: 0.35 });
  k.deco('pst_bottles_b', 19.6, 0, 16.4, 0.3);
  for (const [x, z, m, yaw] of [[16.2, 18.6, 'blm_cot', 0], [26.4, 13.6 + 0.2, 'city_crates', 0.3], [19.8, 21, 'pst_cardboard_bed', Q], [24.6, 21, 'blm_cot_b', Q]])
    put(k, m, x, 0, z, yaw);
  k.deco('blm_cable_drape', 21, LOW_H, 17, 0);
  wallDecal(k, 'beds', 'w', 15, 1.8, 'blm_tag_a', 2.6, 1.3);
  bulb(k, 18, LOW_H, 17, COLOR.warm, 3, 6, { pattern: 'buzz', strength: 0.3 });
  npc(k, 'blmClient', 18.4, 16.6, 0.8, 'cowering');
  k.deco('ab_mattress_camp', 16.6, 0, 20.4, 0.2);
  npc(k, 'squatterSleeper', 16.6, 20.4, 0.2);
  npc(k, 'squatterSlumped', 26.9, 13.4, -Q);
}

function tunnel(k) {
  for (const z of [12.4, 16, 19.6]) k.deco('city_pipe_run', 13.4, 2.6, z, -Q);
  decal(k, 'blm_tag_a', 4.22, 1.5, 19.5, 3, 1.5, Q, 'wall', 0.9);
  k.deco('city_trash_bags', 6, 0, 21, 0.8);
  k.deco('ab_cardboard_scatter', 10, 0, 14, 1.2);
  for (const z of [11.6, 21.4]) box(k, 9, LOW_H - 0.3, z, 10, 0.25, 0.25, 'rust', still);
  box(k, 13.5, 0.6, 16, 0.5, 0.5, 11.6, 'rust', still);
  put(k, 'city_dumpster', 5.4, 0, 12.4, Q);
  put(k, 'ab_burn_barrel', 11, 0, 19.4, 0);
  k.fx('fire', 11, 1, 19.4, 0.5);
  light(k, 11, 1.4, 19.4, '#ffae1a', 4, 5, { pattern: 'fire', strength: 0.35 });
  put(k, 'ab_tarp_shelter', 8, 0, 20.4, PI);
  npc(k, 'squatterTalker', 10.4, 18.4, 2.4);
  npc(k, 'blmSmuggler', 6, 15.6, -1);
  decal(k, 'puddle1', 8, 0.01, 16, 2.6, 1.8, 0.4, 'floor', 0.85);
  decal(k, 'puddle2', 11, 0.01, 13, 1.8, 1.4, 1.2, 'floor', 0.8);
  for (const z of [13, 20]) bulb(k, 9, LOW_H, z, COLOR.green, 3, 6, z === 13 ? { pattern: 'fail', strength: 0.6 } : undefined);
  k.fx('drip', 8, LOW_H - 0.2, 18, 0.6);
  k.fx('steam', 13, 0.6, 12, 0.4);
}

function bar(k) {
  against(k, 'bar', 's', -6, 'blm_bar', { gap: 1.0 });
  against(k, 'bar', 's', -6, 'dc_bottle_shelf', { collide: false, gap: 0 });
  for (const x of [-8.4, -6.8, -5.2, -3.6]) put(k, 'dc_bar_stool', x, 0, 19.2, 0);
  for (const [x, z, m] of [[-10.6, 14, 'blm_bar_table'], [-6, 13.6, 'blm_bar_table_b'], [0.6, 14.6, 'blm_bar_table'], [0.8, 19, 'blm_bar_table_b']])
    put(k, m, x, 0, z, 0);
  put(k, 'pst_arcade', -13, 0, 20.8, Q);
  put(k, 'pst_arcade', -13, 0, 19.6, Q);
  against(k, 'bar', 'n', 1.6, 'dc_speaker');
  against(k, 'bar', 'n', -13, 'dc_speaker');
  put(k, 'pst_sofa', 2.6, 0, 11.4 + 0.6, PI);
  put(k, 'city_crates', -1.6, 0, 21, 0.2);
  for (const [x, z] of [[-11.6, 14], [-9.6, 14], [-6, 12.4], [-6, 14.8], [1.8, 15.6], [0.6, 20.2]]) put(k, 'dc_bar_stool', x, 0, z, 0);
  k.deco('blm_cable_drape_b', -5, LOW_H, 16, 0);
  wallDecal(k, 'bar', 'w', 18.4, 2.0, 'blm_iskra_lives', 1.2, 0.6);
  wallNeon(k, 'bar', 'n', -11, 2.8, 'bar_24h', 2, 0.6, COLOR.amber, 0.2);
  wallNeon(k, 'bar', 'e', 18, 2.6, 'beer', 1.2, 0.8, COLOR.green, 0.3);
  wallDecal(k, 'bar', 'w', 14, 1.8, 'blm_price_board', 1, 1);
  light(k, -6, 2.6, 20, COLOR.violet, 6, 7);
  light(k, -10.6, 2.4, 14, COLOR.amber, 4, 5);
  light(k, 0.6, 2.4, 16.6, COLOR.amber, 4, 6, { pattern: 'buzz', strength: 0.2 });
  npc(k, 'blmTrader', -6, 21.1, PI);
  npc(k, 'blmSmuggler', -6.8, 18.4, 0, undefined);
  npc(k, 'blmClient', -10.6, 13.0, 0.2);
  npc(k, 'blmClient', -10.6, 15.0, PI);
  npc(k, 'blmSmuggler', 1.6, 14.6, -Q);
  npc(k, 'blmHacker', -0.4, 19, Q);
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
  // Brud podziemia: zacieki, tagi i rury wzdłuż ścian małych pomieszczeń.
  const tags = ['ab_graffiti_eyes', 'ab_graffiti_spiral', 'ab_graffiti_tally', 'ab_graffiti_hands', 'ab_soot_scorch', 'oil_stain'];
  let n = 0;
  for (const [id, room] of Object.entries(ROOMS)) {
    if (id === 'market') continue;
    const [x0, x1, z0, z1] = room.r;
    const t = tags[n++ % tags.length];
    if (t === 'oil_stain') decal(k, t, (x0 + x1) / 2 + 1.3, 0.01, (z0 + z1) / 2 - 1, 1.8, 1.3, n, 'floor', 0.8);
    else decal(k, t, x1 - 0.215, 1.1 + (n % 3) * 0.3, (z0 + z1) / 2 + 2, 1.4, 1.4, -Q, 'wall', 0.75);
    box(k, (x0 + x1) / 2, LOW_H - 0.25, z0 + 0.35, x1 - x0 - 0.8, 0.14, 0.14, n % 2 ? 'rust' : 'metal', still);
    box(k, (x0 + x1) / 2, LOW_H - 0.45, z0 + 0.32, x1 - x0 - 0.8, 0.08, 0.08, 'metal', still);
  }
  for (const [x, z] of [
    [-26.6, -10.6], [-26.6, 1.4], [-15.4, -20.6], [-12.6, -20.6], [5.4, -20.6], [15.4, -13.4],
    [26.6, -1.4], [15.4, 1.4], [26.6, 10.6], [5.4, 20.6], [-12.6, 20.6], [-26.6, 20.6],
  ])
    k.hideSpots.push(vec(x, 0, z));
}
