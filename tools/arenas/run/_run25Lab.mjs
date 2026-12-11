// Centrum badań biologicznych (run25): sterylne laboratoria Kurogane przejmowane przez eksperymenty.
// Hol pośrodku, na północy szklarnia i sala hodowli, wokół laboratoria. X na wschód, Z na południe.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const DECOR = JSON.parse(readFileSync(new URL('../../../src/world/decorBounds.json', import.meta.url), 'utf8'));
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2, PI = Math.PI;
const still = { walkable: false }, hidden = { visible: false, walkable: false };

export const START_X = 0, EXIT_X = 6;
const H = 3.8, BIG = 6.5;
const FW = 'bio_floor_white', FO = 'bio_floor_overgrown', WP = 'bio_wall_panel', WO = 'bio_wall_overgrown', RES = 'bio_resin';
const ALARM = '#ff9a2e', GREEN = '#7dff7a', BLUE = '#5f8dff';

export const ROOMS = {
  hall: { r: [-8, 8, -6, 20], h: BIG, floor: FW, name: 'Główny hol laboratoryjny' },
  cell: { r: [-28, -16, 8, 20], h: H, floor: FW, name: 'Laboratorium biologii komórkowej' },
  research: { r: [-16, -8, 8, 20], h: H, floor: 'off_carpet_tile', name: 'Pokój badaczy' },
  storage: { r: [8, 16, 8, 20], h: H, floor: 'blm_floor_plate', name: 'Magazyn substancji' },
  quarantine: { r: [16, 28, 8, 20], h: H, floor: FW, name: 'Kwarantanna' },
  tech: { r: [-28, -16, -6, 8], h: H, floor: 'blm_floor_plate', name: 'Zaplecze techniczne' },
  samples: { r: [-16, -8, -6, 8], h: H, floor: FW, name: 'Próbki biologiczne' },
  observation: { r: [8, 16, -6, 8], h: H, floor: 'off_carpet_tile', name: 'Pomieszczenie obserwacyjne' },
  genetics: { r: [16, 28, -6, 8], h: H, floor: FW, name: 'Laboratorium genetyczne' },
  greenhouse: { r: [-28, -4, -20, -6], h: BIG, floor: FO, name: 'Szklarnia eksperymentalna' },
  growth: { r: [-4, 28, -20, -6], h: BIG, floor: FO, name: 'Sala hodowli organizmów' },
};

const O = (axis, at, c, w, y1 = 2.6, y0 = 0) => ({ axis, at, c, w, y0, y1 });
const OPENINGS = [
  O('z', -8, 14.5, 1.6), O('z', -8, 2.5, 2), O('z', 8, 14.5, 1.6), O('z', 8, 2.5, 2),
  O('x', -6, 0, 4, 3.6), O('x', -6, -6.5, 2), O('z', -16, 14.5, 1.6), O('x', 8, -22.5, 1.6),
  O('z', -16, 0.5, 1.6), O('x', -6, -22.5, 2), O('x', -6, -12.5, 1.6), O('z', 16, 14.5, 1.6),
  O('x', 8, 22.5, 1.6), O('z', 16, 0.5, 1.6), O('x', -6, 22.5, 2), O('x', 8, 12.5, 1.6),
  O('x', -6, 12, 6, 2.6, 0.9), O('z', -4, -10.5, 2, 3),
];
const WALLS = [
  ['x', 8, -28, -8, H, WP], ['x', 8, 8, 28, H, WP],
  ['x', -6, -28, -8, BIG, WO], ['x', -6, -8, 8, BIG, WP], ['x', -6, 8, 28, BIG, WO],
  ['z', -16, -6, 20, H, WP], ['z', -8, -6, 20, BIG, WP], ['z', 8, -6, 20, BIG, WP], ['z', 16, -6, 20, H, WP],
  ['z', -4, -20, -6, BIG, 'glass_clear'],
  ['x', -6.01, 9, 15, 0, 'glass_clear'],
];

function wall(k, [axis, at, a, b, h, material]) {
  const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b && o.w > 0.1);
  segmentedWall(k, axis, at, a, b, 0, h, material, cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]), material === 'glass_clear' ? 0.12 : 0.3);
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
function against(k, room, side, along, model, { collide = true, gap = 0.02 } = {}) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const back = -bounds(model).min[2] + gap + 0.15;
  const [x, z, yaw] = { n: [along, z0 + back, 0], s: [along, z1 - back, PI], w: [x0 + back, along, Q], e: [x1 - back, along, -Q] }[side];
  if (collide) put(k, model, x, 0, z, yaw);
  else k.deco(model, x, 0, z, yaw);
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1) {
  const folder = /^bio_(iskra_terminal|growth_monitor)/.test(texture) ? 'screens' : /^bio_/.test(texture) ? 'posters' : undefined;
  k.decals.push({ texture, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity });
}
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r, f = 0.165;
  const [x, z, yaw] = { n: [along, z0 + f, 0], s: [along, z1 - f, PI], w: [x0 + f, along, Q], e: [x1 - f, along, -Q] }[side];
  decal(k, texture, x, y, z, w, h, yaw);
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, { floorY: 0, ...(flicker ? { flicker } : {}) });
const npc = (k, id, x, z, yaw, state) => k.civilians.push({ id, position: vec(x, 0, z), yaw, ...(state ? { state } : {}) });
function strip(k, x, z, h, along = 'x', color = '#eef4ff', power = 5, range = 8, flicker) {
  box(k, x, h - 0.03, z, along === 'x' ? 2.2 : 0.25, 0.05, along === 'x' ? 0.25 : 2.2, 'light_white', { ceiling: true, walkable: false });
  light(k, x, h - 0.5, z, color, power, range, flicker);
}
const alarm = (k, x, y, z) => {
  box(k, x, y, z, 0.18, 0.18, 0.18, 'neon_amber', still);
  light(k, x, y - 0.2, z, ALARM, 4, 7, { pattern: 'pulse', strength: 0.8 });
};

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0, x1, z0, z1), room.h, room.h + 0.4, room.h === BIG ? 'bio_frame' : 'mall_acoustic_ceiling', { ceiling: true, walkable: false });
  }
  for (const w of WALLS) if (w[4] > 0) wall(k, w);
  box(k, 12, 1.75, -6, 6, 1.7, 0.06, 'glass_clear', still);
  k.perimeter({ heights: [BIG + 0.6], thickness: 1.2, material: WP });
}

/* ───────────── hol ───────────── */

function hall(k) {
  put(k, 'lab_bio_scanner_gate', 0, 0, 15, 0);
  put(k, 'lab_security_desk', -5, 0, 11, Q);
  put(k, 'off_office_chair', -6.2, 0, 11, -Q);
  put(k, 'brc_tank_blue', 5.4, 0, 6, 0);
  put(k, 'brc_tank', -5.4, 0, 2, 0);
  put(k, 'brc_plant_tall', 6, 0, 17.6, 0);
  put(k, 'brc_plant_low', -6, 0, 17.4, 1);
  put(k, 'brc_robot_broken', 2.6, 0, -2.4, 0.6);
  k.deco('brc_roots', -3, 0, -4.2, 0.2);
  put(k, 'brc_roots_climb', 5.4, 0, -5.6, -0.1);
  for (const z of [4, 12]) box(k, 0, BIG - 0.5, z, 15.6, 0.3, 0.3, 'bio_frame', { ceiling: true, walkable: false });
  wallDecal(k, 'hall', 'e', 11, 2.4, 'bio_hazard_sign', 1.2, 0.8);
  wallDecal(k, 'hall', 'w', 7, 3.6, 'bio_nature_way', 5, 2.5);
  k.neon('bio_sign_eden', 0, 4.2, -5.82, 3.4, 1, 0, COLOR.green, 0.1);
  for (const z of [16, 8, 0]) strip(k, 0, z, BIG, 'x', '#eef4ff', 7, 11, z === 0 ? { pattern: 'fail', strength: 0.45 } : undefined);
  light(k, 5.4, 1.2, 6, BLUE, 3, 5);
  light(k, -5.4, 1.2, 2, GREEN, 3, 5);
  alarm(k, -7.7, 4.6, -3);
  npc(k, 'scientist', -6.4, 9.6, Q, 'cowering');
  npc(k, 'scientist', 3.4, -0.6, 2.2, 'dead');
}

/* ───────────── laboratoria ───────────── */

function cellLab(k) {
  for (const x of [-25.5, -20.5]) against(k, 'cell', 'n', x, 'brc_microscope_bench');
  put(k, 'brc_microscope_bench', -22, 0, 15, PI);
  against(k, 'cell', 'w', 16, 'lab_chem_fume_hood');
  against(k, 'cell', 's', -26.4, 'brc_sample_fridge');
  against(k, 'cell', 's', -18.4, 'lab_centrifuge_bench');
  k.deco('brc_fungus', -24, 0, 12.4, 0.3);
  put(k, 'bw_med_cart', -18, 0, 11, 0.4);
  k.deco('brc_roots_b', -26, 0, 18.2, 0.2);
  decal(k, 'bio_hazard_sign', -27.83, 2.2, 12, 0.9, 0.6, Q);
  decal(k, 'bio_growth_monitor', -20.5, 1.4, 8.47, 0.55, 0.31, 0);
  strip(k, -22, 13, H);
  light(k, -25.5, 1.4, 9, GREEN, 2.5, 4, { pattern: 'buzz', strength: 0.3 });
  npc(k, 'scientist', -20.5, 10, PI);
}

function research(k) {
  put(k, 'blk_desk', -12, 0, 18.8, PI);
  put(k, 'off_office_chair', -12, 0, 17.6, 0.3);
  put(k, 'blk_sofa', -14.6, 0, 11, Q);
  put(k, 'off_coffee_machine', -9, 0, 9, -Q);
  against(k, 'research', 'w', 17, 'blk_bookshelf');
  k.deco('blk_papers', -11.4, 0, 13, 0.4);
  decal(k, 'bio_never_life', -12.6, 0.785, 18.7, 0.3, 0.3, 0.3, 'floor');
  decal(k, 'bio_never_life', -8.17, 1.7, 17.6, 0.5, 0.5, -Q);
  decal(k, 'bio_run3_memo', -15.83, 1.6, 13, 0.45, 0.45, Q);
  against(k, 'research', 'n', -12, 'off_whiteboard_wall', { collide: false });
  against(k, 'research', 'e', 11.5, 'lab_locker_bank');
  put(k, 'blk_dining_table', -12.6, 0, 14.4, 0.2);
  for (const [x, z, yaw] of [[-13.4, 14.4, Q], [-11.8, 14.4, -Q]]) put(k, 'blk_dining_chair', x, 0, z, yaw);
  k.deco('blk_chair_fallen', -10.4, 0, 16.4, 1.2);
  k.deco('blk_bags', -9.2, 0, 19.2, 0.3);
  strip(k, -12, 14, H, 'z', '#fff1d6', 4, 7);
  npc(k, 'scientist', -14.4, 12.4, Q, 'dead');
}

function storage(k) {
  for (const x of [9.8, 12, 14.2]) against(k, 'storage', 's', x, 'brc_sample_rack' + (x === 12 ? '_b' : ''));
  against(k, 'storage', 'n', 14, 'lab_classified_cabinet');
  put(k, 'trm_crate_bio', 10.4, 0, 12.6, 0.2);
  put(k, 'trm_crate_bio', 13.6, 0, 11.6, -0.3);
  k.deco('brc_fungus_b', 12, 0, 14.6, 0.6);
  decal(k, 'bio_hazard_sign', 15.83, 1.7, 12, 0.9, 0.6, -Q);
  decal(k, 'bio_project_eden', 13.4, 1.2, 8.47, 0.36, 0.48, 0);
  alarm(k, 12, H - 0.3, 9);
  strip(k, 12, 15, H, 'x', '#eef4ff', 3, 6, { pattern: 'buzz', strength: 0.3 });
}

function quarantine(k) {
  put(k, 'lab_decon_shower', 22.5, 0, 9.6, 0);
  for (let x = 20.2; x <= 23.81; x += 0.3) box(k, x, 1.7, 16.4, 0.05, 3.4, 0.05, 'metal', still);
  box(k, 22, 3.45, 16.4, 3.8, 0.1, 0.1, 'metal', still);
  put(k, 'pr_bunk', 19.4, 0, 18.6, Q);
  put(k, 'pr_bunk_broken', 25, 0, 18.6, Q);
  against(k, 'quarantine', 'e', 12, 'lab_hazmat_suit_rack');
  k.deco('brc_roots_b', 22, 0, 18.4, 0);
  k.deco('brc_fungus', 26, 0, 13, 0.8);
  for (const x of [18.6, 25.4]) alarm(k, x, H - 0.3, 14);
  light(k, 22, 2.6, 18, ALARM, 4, 7, { pattern: 'pulse', strength: 0.7 });
  npc(k, 'scientist', 19.4, 18.6, Q, 'dead');
  npc(k, 'scientist', 26.6, 10.4, -2.4, 'cowering');
}

function tech(k) {
  for (const z of [-4, -1.4, 1.2]) against(k, 'tech', 'w', z, 'lab_cryo_server_rack');
  put(k, 'city_generator', -18.4, 0, 6.2, 0);
  against(k, 'tech', 'n', -19, 'trm_control_cabinet');
  against(k, 'tech', 's', -24, 'brc_root_pipes');
  k.deco('brc_roots_climb', -22, 0, -5.6, 0);
  decal(k, 'bio_hazard_sign', -16.17, 2, -3, 0.9, 0.6, -Q);
  strip(k, -22, 1, H, 'z', '#cfe0ff', 4, 7, { pattern: 'buzz', strength: 0.35 });
  k.fx('sparks', -18.4, 1.4, 6.2, 0.4);
  against(k, 'tech', 'e', -3, 'lab_hazmat_suit_rack');
  for (const x of [-26, -20]) k.deco('city_pipe_run', x, H - 0.3, -5.6, Q);
  put(k, 'trm_tool_cart', -22, 0, 4.4, 0.5);
  put(k, 'brc_robot_broken', -24.6, 0, 3, 1.8);
  k.fx('steam', -24, 0.6, 7.4, 0.4);
}

function samples(k) {
  for (const z of [-3.5, 0.5, 4.5]) against(k, 'samples', 'w', z, 'brc_sample_fridge');
  against(k, 'samples', 'e', 6, 'brc_sample_rack');
  put(k, 'brc_tank_broken', -11.4, 0, -2.6, 0.3);
  put(k, 'brc_microscope_bench', -12.6, 0, 3.4, 0);
  decal(k, 'oil_stain', -11.4, 0.01, -1.2, 1.8, 1.4, 0.7, 'floor', 0.8);
  k.deco('brc_fungus_b', -10.2, 0, -4.4, 0.2);
  k.deco('blk_shards', -10.6, 0.01, -1.4, 0.5);
  strip(k, -12, 1, H, 'z', '#eef4ff', 4, 7);
  light(k, -11.4, 1.2, -2.6, '#8a5cff', 3, 5);
}

function observation(k) {
  put(k, 'lab_mainframe_console', 12, 0, -4.4, 0);
  put(k, 'off_office_chair', 11, 0, -3, PI);
  put(k, 'off_office_chair', 13.4, 0, -2.6, PI + 0.5);
  against(k, 'observation', 'e', 4, 'lab_corkboard_evidence', { collide: false });
  decal(k, 'bio_iskra_terminal', 12, 1.7, -5.81, 1.6, 0.9, 0);
  decal(k, 'bio_growth_monitor', 9.2, 1.6, -5.81, 1, 0.56, 0);
  strip(k, 12, 2, H, 'x', '#dfe6ff', 3.5, 7);
  light(k, 12, 1.4, -4, BLUE, 3, 5);
  npc(k, 'scientist', 14.6, 5.6, -2.4, 'cowering');
  against(k, 'observation', 's', 10, 'lab_classified_cabinet');
  against(k, 'observation', 'w', 5.5, 'brc_sample_fridge');
  k.deco('blk_papers', 12, 0, 1, 0.6);
}

function genetics(k) {
  put(k, 'lab_briefing_holotable', 22, 0, 1, 0);
  k.holo('holo_helixa', 22, 2.4, 1, 1.6, 1.6, 0, COLOR.green);
  for (const x of [18.5, 25.5]) against(k, 'genetics', 'n', x, 'brc_microscope_bench');
  against(k, 'genetics', 'e', 4.6, 'lab_chem_fume_hood');
  put(k, 'brc_tank_empty', 18, 0, 6, 0);
  put(k, 'brc_plant_low_b', 26.4, 0, -3.6, 0.4);
  put(k, 'brc_sample_rack_b', 26.6, 0, 6.4, -Q);
  k.deco('brc_roots', 25, 0, -4.4, 2.2);
  put(k, 'bw_med_cart', 18.4, 0, -3.4, 0.6);
  decal(k, 'bio_project_eden', 27.83, 1.6, -0.6, 0.6, 0.8, -Q);
  strip(k, 22, 4, H);
  light(k, 22, 2, 1, GREEN, 4, 6);
  npc(k, 'scientist', 20.4, 2.4, 2, undefined);
}

function greenhouse(k) {
  // Szklarnia: rośliny nietypowych kształtów rozsadzają donice, korzenie i grzyby na posadzce.
  for (const [m, x, z, yaw] of [
    ['bio_banana', -24, -16, 0.4], ['bio_palm_low', -9, -16.4, 1.2], ['bio_bamboo', -26.4, -8.6, 0], ['bio_bush_blue', -14, -8.6, 0.6],
  ]) put(k, m, x, 0, z, yaw);
  for (const [m, x, z] of [
    ['brc_plant_tall', -19, -12], ['brc_plant_tall_b', -12.6, -14.6], ['brc_plant_low', -22.6, -9], ['brc_plant_low_b', -6.6, -9.4], ['brc_plant_tall', -16, -17.8],
  ]) put(k, m, x, 0, z, x);
  for (const [m, x, z, yaw] of [
    ['bio_fern', -20.6, -15, 0], ['bio_fern_lime', -10.6, -11.6, 1], ['brc_roots', -15, -12.4, 0.3], ['brc_roots_b', -23, -18.4, 1.6], ['brc_fungus', -11, -18, 0],
  ]) k.deco(m, x, 0, z, yaw);
  for (const [m, x, z] of [['bio_mushrooms', -17, -9.6], ['bio_flowers_violet', -25.6, -12.4], ['bio_flowers_gold', -8, -12.8]]) put(k, m, x, 0, z, 0);
  for (const x of [-22, -13]) {
    k.deco('bio_grow_lamp', x, 0, -13.6, 0);
    box(k, x, 2.5, -13.6, 0.3, 5, 0.3, 'metal', hidden);
  }
  wallDecal(k, 'greenhouse', 'n', -16, 3.4, 'bio_nature_way', 6, 3);
  light(k, -22, 4.4, -13.6, '#b9ff8a', 8, 11);
  light(k, -13, 4.4, -13.6, '#b9ff8a', 8, 11);
  light(k, -8, 2.6, -18, '#ffae1a', 3, 6, { pattern: 'buzz', strength: 0.2 });
  k.fx('drip', -18, BIG - 0.3, -10, 0.5);
  k.fx('steam', -24, 0.4, -18.6, 0.5);
  npc(k, 'scientist', -27, -18.6, 0.7, 'dead');
}

function growth(k) {
  // Sala hodowli: rzędy kapsuł, zbiornik z pływającymi organizmami, kapsuła z humanoidem, pęknięta kapsuła.
  for (const [m, x, z] of [
    ['lab_cocoon_tall', 1, -17.6], ['lab_cocoon_tall_cryo', 4.6, -17.6], ['lab_cocoon_breached', 9.8, -17.4], ['lab_cocoon_tall', 14.2, -17.6],
    ['lab_cocoon_incubator', 18.4, -18.4], ['lab_cocoon_incubator', 20.2, -18.4],
  ]) put(k, m, x, 0, z, 0);
  put(k, 'brc_tank_humanoid', 25.6, 0, -15.6, -0.5);
  put(k, 'brc_tank', 25.6, 0, -9, 0);
  put(k, 'brc_tank_blue', 1.6, 0, -8.4, 0);
  put(k, 'lab_anomaly_containment_pod', 15, 0, -10.6, 0.3);
  put(k, 'brc_robot_broken', 6.6, 0, -11, 2.1);
  k.deco('brc_roots_b', 10, 0, -14.4, 0.4);
  k.deco('brc_roots', 20, 0, -8.6, 2.6);
  k.deco('brc_fungus_b', 12.6, 0, -8, 1.2);
  k.deco('lab_ceiling_manifold', 9.8, BIG - 5.2, -17, 0);
  put(k, 'brc_root_pipes', 27.6, 0, -12.4, -Q);
  // Zbiornik z dryfującymi organizmami (system akwarium).
  box(k, 21, 1.8, -12.6, 3.2, 3.6, 2.2, 'glass_clear', hidden);
  k.arena.roomMeta({
    aquariums: [{
      id: 'growth-culture', seed: 2501, position: vec(21, 1.8, -12.6), size: { x: 3, y: 3.4, z: 2 },
      waterColor: '#28634e', sandColor: '#243451', habitatCount: 18, bubbleCount: 60, shafts: 2,
      shoals: [
        { species: 'jelly', count: 9, scale: 0.35, speed: 0.12, color: '#a8bdd0', center: { x: 0, y: 0.2, z: 0 }, range: { x: 0.9, y: 1.0, z: 0.5 }, schoolSpread: 1, tailBeatHz: 0.6, tailAmplitude: 0.1 },
        { species: 'school', count: 40, scale: 0.12, speed: 0.3, color: '#789b70', center: { x: 0, y: -0.4, z: 0 }, range: { x: 1.1, y: 0.6, z: 0.6 }, schoolSpread: 0.6, tailBeatHz: 3, tailAmplitude: 0.15 },
      ],
    }],
  });
  for (const [x, z] of [[2, -13], [12, -13], [22, -17]]) strip(k, x, z, BIG, 'x', '#dff7e6', 6, 10);
  for (const x of [5, 18]) alarm(k, x, BIG - 0.6, -6.4);
  light(k, 25.6, 1.4, -15.6, COLOR.amber, 3, 5, { pattern: 'pulse', strength: 0.3 });
  light(k, 21, 1.2, -11, GREEN, 4, 6);
  light(k, 9.8, 1.4, -16, '#8a5cff', 4, 6, { pattern: 'fail', strength: 0.5 });
  decal(k, 'bio_hazard_sign', 27.83, 2.2, -6.8 - 1, 0.9, 0.6, -Q);
  npc(k, 'scientist', 8, -8.4, 2.6, 'dead');
}

function fauna(k) {
  // Owady i drobne stworzenia: wychodzą z roślin i korzeni, znikają w nich.
  const f = [];
  const crawl = (kind, path, speed, pause, off, scale, color) =>
    f.push({ kind, path: path.map(([x, z, y = 0.02]) => vec(x, y, z)), speedMps: speed, pauseS: pause, offsetS: off, scale, color });
  crawl('beetle', [[-15, -12.4], [-17, -10.6], [-19, -12]], 0.35, 6, 0, 0.8, '#4a3b2c');
  crawl('beetle', [[-23, -18.4], [-20.6, -16.4], [-20.6, -15]], 0.3, 9, 3, 0.7, '#6fa04a');
  crawl('spider', [[10, -14.4], [12, -12.6], [12.6, -8]], 0.6, 8, 2, 0.9, '#2b3038');
  crawl('spider', [[-22, -5.6], [-22, -3], [-24, -1]], 0.5, 12, 5, 0.7, '#4a3b2c');
  crawl('beetle', [[-3, -4.2], [-1, -3], [1.4, -4.4]], 0.3, 10, 1, 0.6, '#b98a2c');
  crawl('snake', [[20, -8.6], [17, -9.4], [14.6, -8.6]], 0.5, 14, 4, 0.7, '#6fa04a');
  crawl('beetle', [[22, 18.4], [24, 16.6], [26, 13]], 0.3, 7, 2, 0.6, '#4a3b2c');
  f.push({ kind: 'butterfly', center: vec(-17, 2.6, -13), range: vec(5, 1.2, 3), count: 14, speed: 0.6, scale: 0.6, color: '#ffae1a' });
  f.push({ kind: 'butterfly', center: vec(-9, 2.2, -15), range: vec(2.4, 0.8, 2), count: 8, speed: 0.5, scale: 0.5, color: '#8a5cff' });
  f.push({ kind: 'butterfly', center: vec(12, 3.2, -13), range: vec(3, 1, 2), count: 6, speed: 0.4, scale: 0.4, color: '#fff1d6' });
  k.arena.roomMeta({ fauna: f });
}

export function build(k) {
  shell(k);
  hall(k);
  cellLab(k);
  research(k);
  storage(k);
  quarantine(k);
  tech(k);
  samples(k);
  observation(k);
  genetics(k);
  greenhouse(k);
  growth(k);
  fauna(k);
  for (const [x, z] of [
    [-26.5, 18.5], [-9.5, 9.5], [14.5, 18.5], [26.5, 16.5], [-26.5, 6.5], [-9.5, 6.5],
    [9.5, 6.5], [26.5, 6.5], [-26.5, -18.5], [-5.5, -18.5], [26.5, -7.5], [-6.5, 18.5],
  ])
    k.hideSpots.push(vec(x, 0, z));
}
