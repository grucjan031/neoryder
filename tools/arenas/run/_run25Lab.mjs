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
const HEX = 'bio_floor_white', TILE = 'brk_tile', STONE = 'vlt_floor_stone', CEIL = 'mtr_ceiling', FO = 'bio_floor_overgrown', WP = 'bio_wall_panel', WO = 'bio_wall_overgrown';
const ALARM = '#ff9a2e', GREEN = '#7dff7a', BLUE = '#5f8dff';

export const ROOMS = {
  hall: { r: [-8, 8, -6, 20], h: BIG, floor: TILE, name: 'Główny hol laboratoryjny' },
  cell: { r: [-28, -16, 8, 20], h: H, floor: TILE, name: 'Laboratorium biologii komórkowej' },
  research: { r: [-16, -8, 8, 20], h: H, floor: STONE, name: 'Pokój badaczy' },
  storage: { r: [8, 16, 8, 20], h: H, floor: TILE, name: 'Magazyn substancji' },
  quarantine: { r: [16, 28, 8, 20], h: H, floor: HEX, name: 'Kwarantanna' },
  tech: { r: [-28, -16, -6, 8], h: H, floor: STONE, name: 'Zaplecze techniczne' },
  samples: { r: [-16, -8, -6, 8], h: H, floor: TILE, name: 'Próbki biologiczne' },
  observation: { r: [8, 16, -6, 8], h: H, floor: STONE, name: 'Pomieszczenie obserwacyjne' },
  genetics: { r: [16, 28, -6, 8], h: H, floor: TILE, name: 'Laboratorium genetyczne' },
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
const OUTER = { x0: -28, x1: 28, z0: -20, z1: 20 };
// Grubość powierzchni ściany od krawędzi pokoju: wewnętrzne ściany mają 0,15 m, obwód zaczyna się równo na granicy mapy.
const faceOffset = (room, side) => {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const outer = { w: x0 === OUTER.x0, e: x1 === OUTER.x1, n: z0 === OUTER.z0, s: z1 === OUTER.z1 }[side];
  return outer ? 0 : 0.15;
};
function against(k, room, side, along, model, { collide = true, gap = 0.02 } = {}) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const back = -bounds(model).min[2] + gap + faceOffset(room, side);
  const [x, z, yaw] = { n: [along, z0 + back, 0], s: [along, z1 - back, PI], w: [x0 + back, along, Q], e: [x1 - back, along, -Q] }[side];
  if (collide) put(k, model, x, 0, z, yaw);
  else k.deco(model, x, 0, z, yaw);
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1) {
  const folder = /^bio_(iskra_terminal|growth_monitor)/.test(texture) ? 'screens' : /^bio_/.test(texture) ? 'posters' : undefined;
  k.decals.push({ texture, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity });
}
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r, f = faceOffset(room, side) + 0.015;
  const [x, z, yaw] = { n: [along, z0 + f, 0], s: [along, z1 - f, PI], w: [x0 + f, along, Q], e: [x1 - f, along, -Q] }[side];
  decal(k, texture, x, y, z, w, h, yaw);
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, { floorY: 0, ...(flicker ? { flicker } : {}) });
const npc = (k, id, x, z, yaw, state) => k.civilians.push({ id, position: vec(x, 0, z), yaw, ...(state ? { state } : {}) });
const PANELS = [];
/** Oprawa sufitowa bez źródła światła (czyste świecące płyty); `strip` dodaje do niej światło punktowe. */
function panel(k, x, z, h, along = 'x', len = 2.2) {
  box(k, x, h - 0.03, z, along === 'x' ? len : 0.25, 0.05, along === 'x' ? 0.25 : len, 'light_white', { ceiling: true, walkable: false });
}
function strip(k, x, z, h, along = 'x', color = '#eef4ff', power = 5, range = 8, flicker) {
  PANELS.push([x, z]);
  panel(k, x, z, h, along);
  light(k, x, h - 0.5, z, color, power, range, flicker);
}
const alarm = (k, x, y, z) => {
  box(k, x, y, z, 0.18, 0.18, 0.18, 'neon_amber', still);
  light(k, x, y - 0.2, z, ALARM, 4, 7, { pattern: 'pulse', strength: 0.8 });
};
/** Element na ścianie bez kolizji (pnącza, grzyby) w jej płaszczyźnie. */
// Wysokie pnącza dostają kolider przy podstawie (reguła noCollisionLargeProp), niskie są tylko dekoracją.
const wallDeco = (k, room, side, along, model) => against(k, room, side, along, model, { collide: bounds(model).max[1] > 3.6, gap: 0 });
const hang = (k, x, z, h, yaw = 0, model = 'brc_roots_hang') => k.deco(model, x, h, z, yaw);

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0, x1, z0, z1), room.h, room.h + 0.4, CEIL, { ceiling: true, walkable: false });
  }
  for (const w of WALLS) if (w[4] > 0) wall(k, w);
  box(k, 12, 1.75, -6, 6, 1.7, 0.06, 'glass_clear', still);
  k.perimeter({ heights: [BIG + 0.6], thickness: 1.2, material: WP });
}

/** Strop z płyt: listwy co ~3 m wzdłuż osi Z i rzędy świecących płyt między nimi (pokoje przejęte mają je rzadziej). */
function ceilings(k) {
  const sparse = new Set(['greenhouse', 'growth']);
  for (const [name, room] of Object.entries(ROOMS)) {
    const [x0, x1, z0, z1] = room.r, w = x1 - x0, d = z1 - z0, h = room.h;
    const n = Math.max(2, Math.round(w / 3)), m = Math.max(1, Math.round(d / 5));
    const beam = h === BIG ? [0.2, 0.22, 'bio_frame'] : [0.12, 0.09, 'bio_white'];
    for (let i = 1; i < n; i++)
      box(k, x0 + (w * i) / n, h - beam[1] / 2, (z0 + z1) / 2, beam[0], beam[1], d - 0.3, beam[2], { ceiling: true, walkable: false });
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        if ((i + j) % 2 && !sparse.has(name)) continue;
        if (sparse.has(name) && (i * 3 + j * 5) % 4) continue;
        const x = x0 + (w * (i + 0.5)) / n, z = z0 + (d * (j + 0.5)) / m;
        if (PANELS.some(([px, pz]) => Math.abs(px - x) < 2 && Math.abs(pz - z) < 1.2)) continue;
        panel(k, x, z, h, 'x', Math.min(2.2, w / n - 0.5));
      }
  }
}

/* ───────────── hol ───────────── */

function hall(k) {
  put(k, 'lab_bio_scanner_gate', 0, 0, 15, 0);
  // Monitory biurka są po stronie lokalnego +Z: patrzą na strażnika pod ścianą, ten patrzy na hol.
  put(k, 'lab_security_desk', -5, 0, 11, -Q);
  put(k, 'off_office_chair', -6.2, 0, 11, Q);
  put(k, 'brc_tank_blue', 5.4, 0, 6, 0);
  put(k, 'brc_tank', -5.4, 0, 2, 0);
  put(k, 'brc_plant_tall', 6, 0, 17.6, 0);
  put(k, 'brc_plant_low', -6, 0, 17.4, 1);
  put(k, 'brc_robot_broken', 2.6, 0, -2.4, 0.6);
  k.deco('brc_roots', -3, 0, -4.2, 0.2);
  against(k, 'hall', 'e', 9.6, 'off_lounge_sofa');
  against(k, 'hall', 'e', 11.8, 'blk_plant');
  against(k, 'hall', 'w', 6.4, 'bw_info_totem');
  put(k, 'bw_planter_bio', -5, 0, 8, 0);
  wallDeco(k, 'hall', 'n', 5.4, 'brc_vine_wall_tall');
  wallDeco(k, 'hall', 'n', -3.7, 'brc_fungus_wall'); // poza drzwiami do próbek (x -7.5..-5.5)
  for (const z of [4, 12]) box(k, 0, BIG - 0.5, z, 15.6, 0.3, 0.3, 'bio_frame', { ceiling: true, walkable: false });
  wallDecal(k, 'hall', 'e', 6, 2.4, 'bio_hazard_sign', 1.2, 0.8);
  wallDecal(k, 'hall', 'w', 9.6, 3.6, 'bio_nature_way', 5, 2.5);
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
  against(k, 'cell', 'w', 11.4, 'brc_sample_rack_b');
  against(k, 'cell', 's', -26.4, 'brc_sample_fridge');
  against(k, 'cell', 's', -18.4, 'lab_centrifuge_bench');
  against(k, 'cell', 's', -22.4, 'lab_classified_cabinet');
  put(k, 'off_office_chair', -22.4, 0, 13.6, 0.4);
  k.deco('brc_fungus', -24, 0, 12.4, 0.3);
  put(k, 'bw_med_cart', -18, 0, 11, 0.4);
  k.deco('brc_roots_b', -26, 0, 18.2, 0.2);
  wallDeco(k, 'cell', 'w', 19.2, 'brc_fungus_wall');
  wallDecal(k, 'cell', 'w', 12.8, 2.4, 'bio_hazard_sign', 0.9, 0.6);
  wallDecal(k, 'cell', 'n', -17.8, 1.9, 'bio_growth_monitor', 0.8, 0.45);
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
  against(k, 'research', 's', -14.6, 'off_filing_cabinet');
  put(k, 'blk_plant', -15.2, 0, 8.9, 0);
  k.deco('blk_papers', -11.4, 0, 13, 0.4);
  wallDecal(k, 'research', 's', -12.6, 2, 'bio_never_life', 0.35, 0.35);
  wallDecal(k, 'research', 'e', 17.6, 1.7, 'bio_never_life', 0.5, 0.5);
  wallDecal(k, 'research', 'w', 13, 1.6, 'bio_run3_memo', 0.45, 0.45);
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
  against(k, 'storage', 'w', 18, 'trm_parcel_shelf');
  against(k, 'storage', 'w', 10.6, 'trm_parcel_shelf_b');
  against(k, 'storage', 'e', 18, 'trm_parcel_shelf_b');
  put(k, 'trm_crate_bio', 10.4, 0, 12.6, 0.2);
  put(k, 'trm_crate_bio', 13.6, 0, 11.6, -0.3);
  put(k, 'trm_crate_secure', 13.4, 0, 16.4, 0.5);
  k.deco('brc_fungus_b', 12, 0, 14.6, 0.6);
  wallDeco(k, 'storage', 'e', 10.4, 'brc_vine_wall');
  wallDecal(k, 'storage', 'e', 12.6, 1.9, 'bio_hazard_sign', 0.9, 0.6);
  wallDecal(k, 'storage', 'n', 10.4, 1.6, 'bio_project_eden', 0.36, 0.48);
  alarm(k, 12, H - 0.3, 9);
  strip(k, 12, 15, H, 'x', '#eef4ff', 3, 6, { pattern: 'buzz', strength: 0.3 });
}

function quarantine(k) {
  put(k, 'lab_decon_shower', 22.5, 0, 9.6, 0);
  for (let x = 20.2; x <= 23.81; x += 0.3) box(k, x, 1.7, 16.4, 0.05, 3.4, 0.05, 'metal', still);
  box(k, 22, 3.45, 16.4, 3.8, 0.1, 0.1, 'metal', still);
  put(k, 'pr_bunk', 19.4, 0, 18.6, Q);
  put(k, 'pr_bunk_broken', 25, 0, 18.6, Q);
  put(k, 'bw_treatment_bed', 19.2, 0, 11.4, 0);
  against(k, 'quarantine', 'e', 12, 'lab_hazmat_suit_rack');
  against(k, 'quarantine', 'n', 26.2, 'bw_sample_fridge');
  k.deco('brc_roots_b', 22, 0, 18.4, 0);
  k.deco('brc_fungus', 26, 0, 13, 0.8);
  wallDeco(k, 'quarantine', 'e', 17.6, 'brc_vine_wall');
  hang(k, 20, 13, H, 0.5);
  for (const x of [18.6, 25.4]) alarm(k, x, H - 0.3, 14);
  alarm(k, 22, H - 0.3, 18);
  npc(k, 'scientist', 19.4, 18.6, Q, 'dead');
  npc(k, 'scientist', 26.6, 10.4, -2.4, 'cowering');
}

function tech(k) {
  for (const z of [-4, -1.4, 1.2]) against(k, 'tech', 'w', z, 'lab_cryo_server_rack');
  put(k, 'city_generator', -18.4, 0, 6.2, 0);
  against(k, 'tech', 'n', -19, 'trm_control_cabinet');
  against(k, 'tech', 's', -24.6, 'brc_root_pipes');
  wallDeco(k, 'tech', 'n', -26, 'brc_vine_wall');
  wallDeco(k, 'tech', 'w', 5, 'brc_fungus_wall');
  wallDeco(k, 'tech', 's', -26.8, 'brc_fungus_wall');
  hang(k, -24, -1, H, 0.3);
  hang(k, -19, 3, H, 1.2);
  wallDecal(k, 'tech', 'e', -3, 2, 'bio_hazard_sign', 0.9, 0.6);
  strip(k, -22, 1, H, 'z', '#cfe0ff', 4, 7, { pattern: 'buzz', strength: 0.35 });
  k.fx('sparks', -18.4, 1.4, 6.2, 0.4);
  against(k, 'tech', 'e', -3, 'lab_hazmat_suit_rack');
  for (const x of [-26, -20]) k.deco('city_pipe_run', x, H - 0.3, 7.6, Q);
  put(k, 'trm_tool_cart', -22, 0, 4.4, 0.5);
  put(k, 'brc_robot_broken', -24.6, 0, 3, 1.8);
  k.fx('steam', -24, 0.6, 7.4, 0.4);
}

function samples(k) {
  for (const z of [-4, -1.8, 3.4, 5.4]) against(k, 'samples', 'w', z, 'brc_sample_fridge');
  against(k, 'samples', 'e', 6, 'brc_sample_rack');
  against(k, 'samples', 'e', -1.5, 'brc_sample_rack_b');
  put(k, 'brc_tank_broken', -11.4, 0, -2.6, 0.3);
  put(k, 'brc_microscope_bench', -12.6, 0, 3.4, 0);
  decal(k, 'oil_stain', -11.4, 0.01, -1.2, 1.8, 1.4, 0.7, 'floor', 0.8);
  k.deco('brc_fungus_b', -10.2, 0, -4.4, 0.2);
  k.deco('blk_shards', -10.6, 0.01, -1.4, 0.5);
  against(k, 'samples', 'n', -14.7, 'brc_root_pipes', { collide: true, gap: 0 }); // pnącze 3,7 m zachodziło na drzwi
  wallDeco(k, 'samples', 'n', -10.4, 'brc_fungus_wall');
  wallDeco(k, 'samples', 's', -10.4, 'brc_vine_wall');
  hang(k, -12.4, 0.4, H, 0.8);
  hang(k, -10, 5.8, H, 2.2);
  strip(k, -12, 1, H, 'z', '#eef4ff', 4, 7);
  light(k, -11.4, 1.2, -2.6, '#8a5cff', 3, 5);
}

function observation(k) {
  put(k, 'lab_mainframe_console', 12, 0, -4.4, 0);
  put(k, 'off_office_chair', 11, 0, -3, PI);
  put(k, 'off_office_chair', 13.4, 0, -2.6, PI + 0.5);
  against(k, 'observation', 'e', 4, 'lab_corkboard_evidence', { collide: false });
  against(k, 'observation', 'w', -1, 'off_office_server_rack');
  against(k, 'observation', 'w', -2.3, 'off_office_server_rack');
  put(k, 'blk_plant', 15, 0, 6.8, 0);
  wallDecal(k, 'observation', 'e', -3, 1.7, 'bio_iskra_terminal', 1.6, 0.9);
  wallDecal(k, 'observation', 'w', -4.3, 1.6, 'bio_growth_monitor', 1, 0.56);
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
  against(k, 'genetics', 's', 18.8, 'lab_centrifuge_bench');
  against(k, 'genetics', 's', 26, 'bw_sample_fridge');
  put(k, 'brc_tank_empty', 18, 0, 6, 0);
  put(k, 'brc_plant_low_b', 26.4, 0, -3.6, 0.4);
  put(k, 'brc_sample_rack_b', 27.5, 0, 6.85, -Q);
  put(k, 'bw_med_cart', 18.4, 0, -3.4, 0.6);
  wallDecal(k, 'genetics', 'e', -0.6, 1.6, 'bio_project_eden', 0.6, 0.8);
  strip(k, 22, 4, H);
  light(k, 22, 2, 1, GREEN, 4, 6);
  npc(k, 'scientist', 20.4, 2.4, 2, undefined);
}

function greenhouse(k) {
  // Szklarnia: rośliny nietypowych kształtów rozsadzają donice, pnącza i korzenie wchodzą na białe ściany.
  for (const [m, x, z, yaw] of [
    ['bio_banana', -24, -16, 0.4], ['bio_palm_low', -9, -17.05, 1.2], ['bio_bamboo', -26.4, -8.6, 0], ['bio_bush_blue', -14, -8.6, 0.6],
  ]) put(k, m, x, 0, z, yaw);
  for (const [m, x, z] of [
    ['brc_plant_tall', -19, -12], ['brc_plant_tall_b', -12.6, -14.6], ['brc_plant_low', -22.6, -9], ['brc_plant_low_b', -6.6, -9.4], ['brc_plant_tall', -16, -17.8],
  ]) put(k, m, x, 0, z, x);
  for (const [m, x, z, yaw] of [
    ['bio_fern', -20.6, -15, 0], ['bio_fern_lime', -10.6, -11.6, 1], ['brc_roots', -15, -12.4, 0.3], ['brc_roots_b', -23, -18.4, 1.6], ['brc_fungus', -13.4, -18.4, 0],
    ['brc_roots', -7, -14, 2.4], ['brc_fungus', -17.6, -7.4, 2],
  ]) k.deco(m, x, 0, z, yaw);
  for (const [m, x, z] of [['bio_mushrooms', -17, -9.6], ['bio_flowers_violet', -25.6, -12.4], ['bio_flowers_gold', -8, -12.8]]) put(k, m, x, 0, z, 0);
  for (const x of [-22, -13]) {
    k.deco('bio_grow_lamp', x, 0, -13.6, 0);
    box(k, x, 2.5, -13.6, 0.3, 5, 0.3, 'metal', hidden);
  }
  // Pnącza i grzyby na ścianach.
  for (const [side, along, m] of [
    ['n', -26, 'brc_vine_wall_tall'], ['n', -21.2, 'brc_fungus_wall'], ['n', -11.6, 'brc_vine_wall_tall'], ['n', -8.6, 'brc_fungus_wall'], ['n', -5.6, 'brc_vine_wall_tall'],
    ['w', -17.2, 'brc_vine_wall_tall'], ['w', -10.4, 'brc_vine_wall_tall'],
    ['s', -26.2, 'brc_vine_wall_tall'], ['s', -17.6, 'brc_vine_wall_tall'], ['s', -9.8, 'brc_fungus_wall'], ['s', -15.6, 'brc_fungus_wall'],
  ]) wallDeco(k, 'greenhouse', side, along, m);
  for (const [x, z, yaw] of [[-24, -9, 0.3], [-18, -15, 1.1], [-14, -10, 2], [-9, -16, 0.7], [-26, -17, 2.4], [-21, -12, 1.6], [-6, -12, 0.2]]) hang(k, x, z, BIG, yaw);
  wallDecal(k, 'greenhouse', 'n', -16, 3.4, 'bio_nature_way', 6, 3);
  light(k, -22, 4.4, -13.6, '#b9ff8a', 8, 11);
  light(k, -13, 4.4, -13.6, '#b9ff8a', 8, 11);
  light(k, -8, 2.6, -18, '#ffae1a', 3, 6, { pattern: 'buzz', strength: 0.2 });
  k.fx('drip', -18, BIG - 0.3, -10, 0.5);
  k.fx('steam', -24, 0.4, -18.6, 0.5);
  npc(k, 'scientist', -27, -18.6, 0.7, 'dead');
}

/** Zbiornik hodowlany: szklana bryła na cokole, w ramie, z organizmami systemu akwarium w środku. */
function cultureTank(k) {
  const X = 21, Z = -12.6, W = 3.4, D = 2.2, Hh = 3.2, Y0 = 0.45;
  const cy = Y0 + Hh / 2;
  box(k, X, Y0 / 2, Z, W + 0.5, Y0, D + 0.5, 'bio_frame', still);
  box(k, X, Y0 + Hh / 2, Z, W, Hh, D, 'glass_clear', still);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    box(k, X + sx * (W / 2 + 0.07), Y0 + Hh / 2, Z + sz * (D / 2 + 0.07), 0.14, Hh, 0.14, 'metal', still);
  box(k, X, Y0 + Hh + 0.15, Z, W + 0.5, 0.3, D + 0.5, 'bio_frame', { walkable: false });
  for (const sx of [-1, 1]) box(k, X + sx * (W / 2 - 0.1), Y0 + Hh - 0.04, Z, 0.12, 0.05, D - 0.2, 'light_white', still);
  for (const sx of [-1, 1]) box(k, X + sx * 0.8, Y0 + Hh + 0.32, Z, 0.5, 0.06, 0.2, 'neon_green', still);
  box(k, X, 0.2, Z + D / 2 + 0.26, 0.7, 0.16, 0.02, 'neon_green', still);
  light(k, X, Y0 + Hh + 0.55, Z, BLUE, 3, 6);
  decal(k, 'bio_growth_monitor', X - W / 2 - 0.26, 0.26, Z, 0.6, 0.34, -Q);
  k.arena.roomMeta({
    aquariums: [{
      id: 'growth-culture', seed: 2501, position: vec(X, cy, Z), size: { x: W - 0.1, y: Hh - 0.1, z: D - 0.1 },
      waterColor: '#42546c', sandColor: '#243451', habitatCount: 6, bubbleCount: 70, shafts: 2,
      shoals: [
        { species: 'jelly', count: 16, scale: 0.4, speed: 0.12, color: '#a8bdd0', center: { x: 0, y: 0.25, z: 0 }, range: { x: 1.1, y: 0.85, z: 0.4 }, schoolSpread: 1, tailBeatHz: 0.6, tailAmplitude: 0.1 },
        { species: 'jelly', count: 7, scale: 0.55, speed: 0.1, color: '#8a79ba', center: { x: 0, y: 0.3, z: 0 }, range: { x: 0.95, y: 0.55, z: 0.35 }, schoolSpread: 1, tailBeatHz: 0.5, tailAmplitude: 0.12 },
        { species: 'school', count: 60, scale: 0.12, speed: 0.3, color: '#789b70', center: { x: 0, y: -0.5, z: 0 }, range: { x: 1.2, y: 0.5, z: 0.5 }, schoolSpread: 0.6, tailBeatHz: 3, tailAmplitude: 0.15 },
      ],
    }],
  });
}

function growth(k) {
  // Sala hodowli: rząd kapsuł pod północną ścianą, szklane zbiorniki, zbiornik z organizmami, pęknięta kapsuła, ściany obrastają pnącza.
  const row = [
    ['lab_cocoon_tall', -1.4], ['lab_cocoon_tall_cryo', 1.1], ['lab_cocoon_tall', 3.4], ['lab_cocoon_tall_cryo', 8.8],
    ['lab_cocoon_breached', 11.4], ['lab_cocoon_tall', 13.8], ['lab_cocoon_tall_cryo', 16.3],
  ];
  for (const [m, x] of row) put(k, m, x, 0, -17.8, 0);
  for (const x of [18.8, 20.2]) put(k, 'lab_cocoon_incubator', x, 0, -18.6, 0);
  for (const [m, x] of [['lab_cocoon_tall', 23], ['lab_cocoon_tall_cryo', 25.4]]) put(k, m, x, 0, -17.8, 0);
  put(k, 'brc_tank_humanoid', 25.6, 0, -15.6, -0.5);
  put(k, 'brc_tank', 25.6, 0, -9, 0);
  put(k, 'brc_tank_blue', 1.6, 0, -8.4, 0);
  put(k, 'brc_tank_empty', 4.8, 0, -8.4, 0);
  put(k, 'brc_tank_broken', 17.4, 0, -8.4, 0.4);
  put(k, 'lab_anomaly_containment_pod', 15, 0, -11.6, 0.3);
  put(k, 'brc_robot_broken', 6.6, 0, -11, 2.1);
  put(k, 'bw_lab_analyzer_bench', 8.4, 0, -8.2, 0);
  k.deco('brc_roots_b', 10, 0, -14.4, 0.4);
  k.deco('brc_roots', 20, 0, -8.6, 2.6);
  k.deco('brc_fungus_b', 12.6, 0, -8, 1.2);
  k.deco('brc_fungus', 3, 0, -13.6, 0.4);
  k.deco('lab_ceiling_manifold', 9.8, BIG - 5.2, -17, 0);
  put(k, 'brc_root_pipes', 27.6, 0, -12.4, -Q);
  for (const [side, along, m] of [
    ['s', 4.6, 'brc_vine_wall_tall'], ['s', 18.6, 'brc_vine_wall_tall'], ['s', 26, 'brc_vine_wall_tall'], ['s', 7.4, 'brc_fungus_wall'], ['s', 1, 'brc_fungus_wall'],
    ['e', -17.6, 'brc_vine_wall_tall'], ['e', -9, 'brc_fungus_wall'],
  ]) wallDeco(k, 'growth', side, along, m);
  for (const [x, z, yaw] of [[3, -13, 0.4], [9, -12, 1.3], [15, -14, 2.1], [23, -11, 0.6], [-1, -9, 1.8], [27, -7, 2.7]]) hang(k, x, z, BIG, yaw);
  cultureTank(k);
  for (const [x, z] of [[2, -13], [12, -13]]) strip(k, x, z, BIG, 'x', '#dff7e6', 6, 10);
  strip(k, 25, -13, BIG, 'x', '#dff7e6', 6, 10);
  for (const x of [5, 18]) alarm(k, x, BIG - 0.6, -6.4);
  light(k, 25.6, 1.4, -15.6, COLOR.amber, 3, 5, { pattern: 'pulse', strength: 0.3 });
  light(k, 9.8, 1.4, -16, '#8a5cff', 4, 6, { pattern: 'fail', strength: 0.5 });
  wallDecal(k, 'growth', 'e', -7.6, 2.4, 'bio_hazard_sign', 0.9, 0.6);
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
  crawl('beetle', [[-14, -5.4], [-12, -3.6], [-10.6, -4.4]], 0.3, 8, 2, 0.6, '#6fa04a');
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
  ceilings(k);
  fauna(k);
  for (const [x, z] of [
    [-26.5, 18.5], [-9.5, 9.5], [14.5, 18.5], [26.5, 16.5], [-26.5, 6.5], [-9.5, 6.5],
    [9.5, 6.5], [26.5, 6.5], [-26.5, -18.5], [-5.5, -18.5], [26.5, -7.5], [-6.5, 18.5],
  ])
    k.hideSpots.push(vec(x, 0, z));
}
