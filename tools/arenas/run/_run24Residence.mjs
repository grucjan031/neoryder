// Luksusowy kompleks mieszkalny (run24): wysoki hol z recepcją, apartamenty za szklanymi fasadami
// z żywym miastem (panorama), siłownia, strefy wspólne, remont, administracja. X na wschód, Z na południe.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';
import { glassFacade } from './_run4Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const DECOR = JSON.parse(readFileSync(new URL('../../../src/world/decorBounds.json', import.meta.url), 'utf8'));
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2, PI = Math.PI;
const still = { walkable: false }, hidden = { visible: false, walkable: false };

export const START_X = 0, EXIT_X = -3;
const H = 3.6, HALL_H = 7.2, LOBBY_H = 4.8;
const CONC = 'res_arch_concrete',
  OAK = 'lux_wood_floor', FABRIC = 'lux_wall_fabric', RUB = 'lux_gym_rubber',
  PANEL = 'bio_wall_panel', PLASTER = 'lux_plaster_warm', MARBLE_L = 'lux_marble_light', OAK_L = 'lux_oak_light', CARPET_W = 'lux_carpet_warm';
const WARM = '#ffd9a8';
const CEIL = 'blk_white';

export const ROOMS = {
  lux: { r: [-30, -8, -20, -6], h: H, floor: OAK_L, name: 'Apartament penthouse' },
  small: { r: [-8, 8, -20, -6], h: H, floor: OAK_L, name: 'Kawalerka' },
  family: { r: [8, 30, -20, -6], h: H, floor: OAK_L, name: 'Mieszkanie rodzinne' },
  gym: { r: [-30, -18, -6, 8], h: H, floor: RUB, name: 'Siłownia mieszkańców' },
  commons: { r: [-18, -8, -6, 8], h: H, floor: CARPET_W, name: 'Strefa wspólna' },
  hall: { r: [-8, 8, -6, 8], h: HALL_H, floor: MARBLE_L, name: 'Hol' },
  corridor: { r: [8, 18, -6, 8], h: H, floor: OAK_L, name: 'Korytarz apartamentów' },
  reno: { r: [18, 30, -6, 8], h: H, floor: 'pst_floor_concrete', name: 'Apartament w remoncie' },
  rec: { r: [-30, -18, 8, 20], h: H, floor: OAK, name: 'Strefa rekreacyjna' },
  tech: { r: [-18, -8, 8, 20], h: H, floor: 'blm_floor_plate', name: 'Pomieszczenie techniczne' },
  lobby: { r: [-8, 18, 8, 20], h: LOBBY_H, floor: MARBLE_L, name: 'Recepcja' },
  admin: { r: [18, 30, 8, 20], h: H, floor: CARPET_W, name: 'Administracja budynku' },
};

const O = (axis, at, c, w, y1 = 2.9, y0 = 0) => ({ axis, at, c, w, y0, y1 });
const OPENINGS = [
  O('x', 8, 0, 6, 4), O('z', -8, 17.5, 1.4), O('z', 18, 14.5, 1.6), O('x', 8, 13, 3, 3),
  O('z', -8, 1, 4, 3), O('z', 8, 1, 3, 3), O('x', -6, 0.5, 1.6), O('z', -18, -2.5, 2),
  O('x', -6, -13.5, 1.8), O('x', 8, -24, 2.4), O('z', -18, 14.5, 1.4), O('x', -6, 13.5, 1.6),
  O('z', 18, 2.5, 1.6), O('x', -6, 26.5, 1.4), O('x', 8, 22.5, 1.4), O('x', -6, -24.5, 1.4),
  O('z', -8, 5.6, 2, 2.4, 0.9), O('z', 8, 4.5, 1.6, 2.4, 0.9),
];
const WALLS = [
  ['x', 8, -30, -8, H, PANEL], ['x', 8, -8, 8, HALL_H, PLASTER], ['x', 8, 8, 18, H, PLASTER], ['x', 8, 18, 30, H, PLASTER],
  ['x', -6, -30, -18, H, PLASTER], ['x', -6, -18, -8, H, PLASTER], ['x', -6, -8, 8, HALL_H, PLASTER], ['x', -6, 8, 18, H, PLASTER], ['x', -6, 18, 30, H, PLASTER],
  ['z', -18, -6, 8, H, PLASTER], ['z', -18, 8, 20, H, PANEL],
  ['z', -8, -20, -6, H, PLASTER], ['z', -8, -6, 8, HALL_H, FABRIC], ['z', -8, 8, 20, LOBBY_H, PLASTER],
  ['z', 8, -20, -6, H, PLASTER], ['z', 8, -6, 8, HALL_H, PLASTER],
  ['z', 18, -6, 8, H, PLASTER], ['z', 18, 8, 20, LOBBY_H, PLASTER],
];

function wall(k, [axis, at, a, b, h, material]) {
  const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b);
  segmentedWall(k, axis, at, a, b, 0, h, material, cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]), 0.3);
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
  const back = -bounds(model).min[2] + gap + 0.15;
  const [x, z, yaw] = { n: [along, z0 + back, 0], s: [along, z1 - back, PI], w: [x0 + back, along, Q], e: [x1 - back, along, -Q] }[side];
  if (collide) put(k, model, x, y, z, yaw);
  else k.deco(model, x, y, z, yaw);
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1) {
  const folder = /^(lux_(tv|evac|monitoring)|screen_)/.test(texture) ? 'screens' : /^lux_/.test(texture) ? 'posters' : undefined;
  k.decals.push({ texture, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity });
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, { floorY: 0, ...(flicker ? { flicker } : {}) });
const npc = (k, id, x, z, yaw, state) => k.civilians.push({ id, position: vec(x, 0, z), yaw, ...(state ? { state } : {}) });
const fixtures = [];
/** Oprawa sufitowa: ciemna rama i panel `light_panel` (świeci bez bloomu); `yaw` 0 = wzdłuż osi X. */
function fixture(k, x, z, h, w = 1.8, d = 0.5, alongZ = false) {
  const [fw, fd] = alongZ ? [d, w] : [w, d];
  box(k, x, h - 0.025, z, fw + 0.16, 0.05, fd + 0.16, 'metal', { ceiling: true, walkable: false });
  box(k, x, h - 0.066, z, fw, 0.03, fd, 'light_panel', { ceiling: true, walkable: false });
  fixtures.push([x, z]);
}
/** Oprawa sufitowa z lokalnym światłem punktowym pod nią. */
function ceilingLight(k, x, z, h, color = WARM, power = 5, range = 8, flicker) {
  fixture(k, x, z, h);
  light(k, x, h - 0.55, z, color, power * 0.75, range, flicker);
}
/** Siatka opraw bez światła punktowego (jasność daje hemisfera): uzupełnia pokoje, gdzie budżet świateł jest pełny. */
function fixtureGrid(k, room, nx, nz, margin = 3, skip = 3.2) {
  const [x0, x1, z0, z1] = room.r;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = x0 + margin + ((x1 - x0 - 2 * margin) * (nx === 1 ? 0.5 : i / (nx - 1)));
      const z = z0 + margin + ((z1 - z0 - 2 * margin) * (nz === 1 ? 0.5 : j / (nz - 1)));
      if (fixtures.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < skip)) continue;
      fixture(k, Math.round(x * 2) / 2, Math.round(z * 2) / 2, room.h);
    }
}

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0 + 0.02, x1 - 0.02, z0 + 0.02, z1 - 0.02), room.h, room.h + 0.4, CEIL, { ceiling: true, walkable: false });
  }
  for (const w of WALLS) wall(k, w);
  // Szklane fasady na miasto: północ, zachód, wschód. Wyjście ewakuacyjne w północnej.
  glassFacade(k, 'x', -20.1, -30, 30, 0, H, -1, [[EXIT_X - 1.6, EXIT_X + 1.6, 0, H]]);
  glassFacade(k, 'z', -30.1, -20, 20, 0, H, -1);
  glassFacade(k, 'z', 30.1, -20, 20, 0, H, 1);
  box(k, EXIT_X - 1.35, H / 2, -20.1, 0.5, H, 0.4, CONC, still);
  box(k, EXIT_X + 1.35, H / 2, -20.1, 0.5, H, 0.4, CONC, still);
  box(k, EXIT_X, H - 0.3, -20.1, 2.2, 0.6, 0.4, CONC, still);
  for (let x = -27; x <= 27; x += 3) if (Math.abs(x - EXIT_X) > 2) box(k, x, H / 2, -20.02, 0.1, H, 0.18, 'metal', still);
  for (let z = -17; z <= 17; z += 3) for (const x of [-30.02, 30.02]) box(k, x, H / 2, z, 0.18, H, 0.1, 'metal', still);
  for (const [x, z, w, d] of [[0, -20.06, 60, 0.28], [-30.06, 0, 0.28, 40], [30.06, 0, 0.28, 40]]) {
    box(k, x, 0.06, z, w, 0.12, d, 'metal', still);
    box(k, x, H + 0.2, z, w, 0.44, d, CONC, still);
  }
  // Południe: ściana pełna z wejściem.
  segmentedWall(k, 'x', 20.15, -30, 30, 0, LOBBY_H, CONC, [[START_X - 1.1, START_X + 1.1, 0, 3]], 0.3);
  k.neon('res_bunker_exit', EXIT_X, 3.27, -19.85, 1.2, 0.35, 0, COLOR.green, 0); // nad bryłą drzwi (wys. 3 m)
}

/* ───────────── recepcja i hol ───────────── */

function lobby(k) {
  // Lada licem (+Z) do holu, ekrany (−Z) do recepcjonisty pod ścianą z szyldem HOTEL.
  put(k, 'off_reception_desk', 5, 0, 12.2, 0);
  put(k, 'off_office_chair', 5, 0, 10.6, 0);
  against(k, 'lobby', 'n', -4, 'res_zen_water_wall', { collide: true });
  against(k, 'lobby', 's', 12.5, 'res_winter_garden_planter');
  against(k, 'lobby', 's', -4.8, 'res_winter_garden_planter');
  put(k, 'off_lounge_sofa', 13.5, 0, 12.6, -Q);
  put(k, 'res_coffee_table_marble', 11.6, 0, 12.6, Q);
  put(k, 'res_ficus_planter', 17.0, 0, 19.2, 0);
  put(k, 'res_ficus_planter', -7.05, 0, 9.0, 0);
  // Poczekalnia przy zachodniej ścianie: sofa, stolik, fotele, obraz i lampa podłogowa.
  put(k, 'off_lounge_sofa', -7.2, 0, 13.2, Q);
  put(k, 'res_coffee_table_marble', -5.1, 0, 13.2, Q);
  put(k, 'res_lounge_armchair', -4.6, 0, 10.9, -Q + 0.3);
  put(k, 'res_lounge_armchair', -4.6, 0, 15.6, -Q - 0.3);
  put(k, 'res_side_table', -6.9, 0, 15.9, 0);
  k.deco('res_table_lamp', -6.9, 0.6, 15.9, 0);
  k.deco('res_arc_floor_lamp', -7.0, 0, 11.0, Q);
  k.deco('res_wall_art_triptych', -7.76, 1.5, 13.2, Q);
  k.deco('blk_rug_mat', -5.6, 0.01, 13.2, Q);
  // Konsole przy wejściu, pufy przy stoliku recepcji.
  against(k, 'lobby', 's', 8.4, 'res_foyer_console');
  against(k, 'lobby', 's', 15.2, 'res_foyer_console');
  put(k, 'res_ottoman', 9.0, 0, 12.0, 0.3);
  put(k, 'res_ottoman', 9.2, 0, 13.6, -0.2);
  // Pozostałości po ewakuacji.
  k.deco('lux_suitcase', 8.4, 0, 16.2, 0.7);
  k.deco('lux_suitcase', -1.6, 0, 17.4, 0.5);
  k.deco('lux_suitcase', 2.8, 0, 18.4, 2.0);
  k.deco('lux_suitcase', 14.2, 0, 16.6, 1.0);
  k.deco('blk_papers', 3, 0, 14.8, 0.3);
  k.deco('blk_papers', 11.2, 0, 10.2, 1.1);
  k.deco('blk_shoes', 1.2, 0, 17.4, 1.1);
  k.deco('blk_shoes', 6.4, 0, 16.2, 0.4);
  k.deco('blk_bags', 6.8, 0, 17.4, 0.3);
  k.deco('blk_bags', -2.8, 0, 12.6, 1.9);
  k.deco('blk_groceries', -1.2, 0, 14.6, 0.6);
  k.deco('blk_chair_fallen', 7.9, 0, 9.8, 0.7);
  k.deco('blk_clutter', 14.8, 0, 9.4, 0.2);
  k.neon('hotel', 5, 3.4, 8.19, 3, 0.8, 0, COLOR.amber, 0);
  decal(k, 'lux_tv_prison', 5, 2.4, 8.165, 2.4, 1.35, 0);
  decal(k, 'lux_resident_art', -6.7, 2.2, 8.165, 1.0, 1.4, 0);
  against(k, 'lobby', 'e', 11, 'res_elevator_shaft_door', { collide: true });
  put(k, 'res_elevator_call_panel', 17.75, 0, 8.9, -Q);
  for (const x of [-4, 3, 10]) ceilingLight(k, x, 14, LOBBY_H, WARM, 6, 9);
  fixtureGrid(k, ROOMS.lobby, 5, 2, 2.5);
  box(k, 5, 0.01, 14, 6, 0.02, 3, 'blk_rug', still);
  npc(k, 'luxResident', 5, 10.9, 0);
  npc(k, 'luxResident', 12, 14.6, -2.2);
}

function hall(k) {
  // Dwukondygnacyjny hol: antresola z balustradą, żyrandol, ściana holo.
  box(k, 0, 3.55, -4.5, 16, 0.3, 3, CONC, still);
  for (const x of [-6, -2, 2, 6]) k.deco('res_glass_balustrade', x, 3.7, -3.05, 0);
  k.deco('res_chandelier_linear', 0, HALL_H - 0.5, 2, 0);
  box(k, 0, HALL_H - 0.04, 2, 0.1, 0.08, 0.1, 'metal', { ceiling: true, walkable: false });
  put(k, 'res_luxury_sofa_l', -4, 0, 4.6, 0);
  put(k, 'res_coffee_table_marble', -3.6, 0, 2.6, 0);
  put(k, 'dc_sofa_u', 4, 0, 4.2, PI);
  put(k, 'res_bonsai_pedestal', 6.6, 0, -1.4, 0);
  put(k, 'res_abstract_sculpture', -6.6, 0, -1.6, 0);
  put(k, 'lux_holo_screen', 0, 0, -1.2, 0);
  box(k, 0, 1.6, -1.19, 1.44, 0.84, 0.03, 'brk_dark', still);
  decal(k, 'screen_news', 0, 1.6, -1.17, 1.36, 0.76, 0);
  decal(k, 'screen_news', 0, 1.6, -1.21, 1.36, 0.76, PI);
  against(k, 'hall', 'n', -5.4, 'res_ficus_planter');
  against(k, 'hall', 'n', 5.4, 'res_ficus_planter');
  decal(k, 'lux_resident_art', -7.83, 4.8, 3, 1.4, 1.9, Q);
  decal(k, 'lux_resident_art', 7.83, 4.8, -1, 1.4, 1.9, -Q);
  k.deco('lux_suitcase', 1.8, 0, 6.2, 2.2);
  k.deco('blk_bags', -1, 0, 0.4, 0.4);
  put(k, 'lux_smart_lock', 1.7, 0, -5.85, 0);
  light(k, 0, HALL_H - 1.0, 2, WARM, 10, 13);
  light(k, 0, 1.8, -1, COLOR.blue, 3, 5);
  for (const x of [-5, 5]) ceilingLight(k, x, -4.5, 3.4, WARM, 4, 7);
  fixtures.push([0, 2]);
  fixtureGrid(k, ROOMS.hall, 3, 1, 2.5);
  npc(k, 'luxResident', -3.6, 5.6, PI, 'cowering');
}

/* ───────────── mieszkania ───────────── */

function luxApartment(k) {
  // Penthouse: salon z widokiem, wyspa kuchenna, sypialnia za szklaną ścianką, łazienka z wanną.
  put(k, 'res_luxury_sofa_l', -22, 0, -15.6, PI);
  put(k, 'res_coffee_table_marble', -22, 0, -13.4, 0);
  against(k, 'lux', 's', -22.4, 'res_tv_acoustic_wall', { collide: true });
  put(k, 'res_grand_piano_holo', -27, 0, -17.2, 0.4);
  put(k, 'res_kitchen_island', -14, 0, -12.6, 0);
  against(k, 'lux', 'e', -16.6, 'res_kitchen_cabinet_bank');
  put(k, 'res_smart_fridge', -9.1, 0, -10.4, -Q);
  for (const x of [-15.2, -12.8]) put(k, 'res_bar_stool', x, 0, -11.4, PI);
  k.deco('lux_meal', -14, 1.1, -12.6, 0.2);
  put(k, 'res_master_bed_king', -27.4, 0, -9.6, Q);
  put(k, 'res_nightstand', -28.8, 0, -11.6, Q);
  box(k, -24.4, 1.8, -11.2, 0.08, 3.6, 4, 'glass_clear', still);
  box(k, -24.4, 1.8, -9.2, 0.1, 3.6, 0.1, 'metal', still);
  box(k, -24.4, 1.8, -13.2, 0.1, 3.6, 0.1, 'metal', still);
  put(k, 'res_freestanding_tub', -11, 0, -18.6, 0);
  put(k, 'res_wardrobe_glass', -19.6, 0, -6.55, PI);
  k.deco('res_arc_floor_lamp', -25, 0, -15.8, 0.4);
  k.deco('blk_rug_mat', -22, 0.01, -13.4, 0);
  decal(k, 'lux_tv_prison', -22.4, 1.7, -6.73, 2.6, 1.46, PI);
  // Kolekcja Iskry: kolaż na ścianie + gablota.
  decal(k, 'lux_iskra_collage', -10.8, 1.8, -6.17, 2.6, 1.3, PI);
  put(k, 'res_trophy_case_tall', -29.2, 0, -13, Q);
  put(k, 'res_dining_table_long', -18.6, 0, -16.6, Q);
  for (const x of [-20.4, -18.6, -16.8]) put(k, 'res_dining_chair', x, 0, -17.8, 0);
  k.deco('lux_meal', -18.6, 1.1, -16.6, 1.4);
  put(k, 'res_bookshelf_wall', -28.2, 0, -6.55, PI);
  put(k, 'res_ficus_planter', -29, 0, -19, 0);
  put(k, 'res_ficus_planter', -9.4, 0, -14.6, 0);
  put(k, 'res_lounge_armchair', -25.4, 0, -13.6, Q + 0.4);
  k.deco('blk_rug_mat', -18.6, 0.01, -16.6, Q);
  k.deco('lux_suitcase', -20, 0, -9.4, 0.4);
  k.deco('blk_papers', -16, 0, -15, 2);
  decal(k, 'lux_resident_art', -14.95, 1.9, -6.17, 1.1, 1.5, PI);
  against(k, 'lux', 'e', -7.9, 'res_wine_rack_wall');
  against(k, 'lux', 's', -16.6, 'res_decor_shelf');
  put(k, 'res_ottoman', -23.4, 0, -10.8, 0.4);
  put(k, 'res_ottoman', -23.4, 0, -12.2, -0.3);
  k.deco('res_table_lamp', -28.8, 0.6, -11.6, 0);
  ceilingLight(k, -22, -13, H, WARM, 5, 8);
  ceilingLight(k, -18.6, -17, H, WARM, 3.5, 6);
  ceilingLight(k, -14, -12, H, WARM, 4, 7);
  light(k, -27, 1.6, -9.6, COLOR.violet, 3, 5);
  fixtureGrid(k, ROOMS.lux, 4, 2, 3);
  npc(k, 'luxResident', -24.6, -17.6, 0.3); // przy oknie
}

function smallFlat(k) {
  put(k, 'blk_bed', -6, 0, -17.6, Q);
  put(k, 'blk_desk', 4.6, 0, -19.2, 0);
  put(k, 'blk_gaming_chair', 4.6, 0, -18.2, PI);
  against(k, 'small', 'e', -13, 'blk_smart_kitchen');
  put(k, 'blk_fridge', 7.4, 0, -9.8, -Q);
  put(k, 'blk_sofa', -1, 0, -10.4, PI);
  put(k, 'blk_side_table', -1, 0, -12.2, 0);
  k.deco('blk_tv_wall', -1, 1.4, -6.18, PI);
  k.deco('blk_laundry', -3.6, 0, -15.6, 0.5);
  k.deco('blk_clutter', 2, 0, -14, 1.2);
  put(k, 'blk_plant', -7.4, 0, -10.8, 0);
  put(k, 'lux_window_seat', 1.6, 0, -19.4, 0);
  k.deco('blk_rug_mat', -1, 0.01, -12.6, 0.1);
  put(k, 'blk_wall_unit', -4.4, 0, -6.5, PI);
  put(k, 'blk_coat_rack', 6, 0, -6.4, PI);
  put(k, 'lux_boxes', -6.6, 0, -13.6, 0.4);
  k.deco('blk_bags', 2.6, 0, -16.6, 2.4);
  put(k, 'blk_floor_lamp', -7.4, 0, -19.2, 0);
  decal(k, 'lux_resident_art', 7.83, 1.8, -16.4, 1, 1.35, -Q);
  decal(k, 'lux_watch_sleep', -7.83, 1.7, -17.8, 2.2, 1.1, Q);
  // Zagęszczenie: jadalnia, regał, pozostałości po spakowaniu.
  put(k, 'blk_dining_table', 3.6, 0, -13.6);
  put(k, 'blk_dining_chair', 3.6, 0, -14.6, 0);
  put(k, 'blk_dining_chair', 3.6, 0, -12.6, PI);
  put(k, 'blk_dining_chair', 4.7, 0, -13.6, -Q);
  k.deco('lux_meal', 3.6, 0.8, -13.6, 0.4);
  against(k, 'small', 'w', -8.6, 'res_decor_shelf');
  put(k, 'res_lounge_armchair', -3.6, 0, -9.6, PI - 0.5);
  put(k, 'res_side_table', -5.6, 0, -8.4, 0);
  k.deco('res_table_lamp', -5.6, 0.6, -8.4, 0);
  put(k, 'res_arc_floor_lamp', 2.6, 0, -8.1, PI);
  against(k, 'small', 'e', -18.3, 'blk_bookshelf');
  k.deco('lux_suitcase', -2.9, 0, -7.9, 0.8);
  k.deco('lux_suitcase', 5.8, 0, -8.0, 2.4);
  k.deco('blk_groceries', 4.0, 0, -9.6, 0.3);
  k.deco('blk_shoes', -2.0, 0, -8.2, 0.9);
  k.deco('blk_papers', 0.4, 0, -16.6, 1.2);
  k.deco('blk_chair_fallen', 5.4, 0, -15.8, 1.0);
  k.deco('blk_pot', 6.4, 0, -12.9, 0);
  k.deco('blk_mug', 4.0, 0.8, -13.3, 0);
  ceilingLight(k, 0, -13, H, '#ffe6c2', 3.5, 7, { pattern: 'buzz', strength: 0.25 });
  fixtureGrid(k, ROOMS.small, 3, 2, 3);
  light(k, 4.6, 1.2, -19, COLOR.blue, 2, 4);
  npc(k, 'luxResident', 1.6, -19.5, PI); // siedzi przy oknie
}

function familyFlat(k) {
  put(k, 'res_dining_table_long', 14, 0, -13.4, Q);
  for (const x of [12, 14, 16]) { put(k, 'res_dining_chair', x, 0, -14.6, 0); put(k, 'res_dining_chair', x + 0.6, 0, -12.2, PI); }
  k.deco('lux_meal', 13.2, 1.1, -13.4, 0);
  k.deco('lux_meal', 15.4, 1.1, -13.3, 2.9);
  k.deco('blk_chair_fallen', 17.8, 0, -11.2, 0.8);
  against(k, 'family', 'n', 25.5, 'res_kitchen_cabinet_bank');
  put(k, 'res_smart_fridge', 28.9, 0, -15.2, -Q);
  put(k, 'blk_bunk', 26.6, 0, -8.4, Q);
  k.deco('blk_toys', 23.4, 0, -10, 0.6);
  k.deco('blk_robot', 22.4, 0, -9.4, 2.1);
  put(k, 'blk_sofa', 20, 0, -18.4, 0);
  put(k, 'blk_aquarium', 9.2, 0, -16, Q);
  against(k, 'family', 's', 11.4, 'blk_bookshelf');
  k.deco('blk_rug_mat', 21, 0.01, -12, 0.2);
  k.deco('blk_shoes', 11.4, 0, -7.2, 0.3);
  k.deco('lux_suitcase', 18.8, 0, -8, 3.1);
  decal(k, 'lux_evac_alert', 12.05, 1.5, -6.18, 1.3, 0.73, PI);
  against(k, 'family', 's', 20.6, 'res_tv_acoustic_wall', { collide: true });
  put(k, 'res_coffee_table_marble', 20.5, 0, -15.2, 0);
  against(k, 'family', 'n', 13.2, 'res_dining_credenza');
  put(k, 'res_ottoman', 18.0, 0, -16.2, 0.3);
  put(k, 'res_ottoman', 23.0, 0, -15.6, -0.2);
  put(k, 'res_arc_floor_lamp', 22.4, 0, -18.8, 0);
  put(k, 'blk_plant', 9.6, 0, -19.2, 0);
  k.deco('blk_toys', 25.0, 0, -9.8, 1.0);
  k.deco('blk_bags', 16.6, 0, -9.0, 0.5);
  put(k, 'res_ficus_planter', 29.3, 0, -11.6, 0);
  put(k, 'lux_desk_terminal', 9.2, 0, -8.6, Q);
  decal(k, 'lux_evac_alert', 9.52, 1.35, -8.6, 0.42, 0.24, Q);
  ceilingLight(k, 14, -13.4, H, WARM, 5, 8);
  ceilingLight(k, 24, -11, H, WARM, 3.5, 7, { pattern: 'fail', strength: 0.4 });
  ceilingLight(k, 25.5, -16.5, H, WARM, 3.5, 7);
  fixtureGrid(k, ROOMS.family, 4, 2, 3);
  npc(k, 'luxResident', 10.4, -8.6, -Q); // próbuje skorzystać z terminalu
  npc(k, 'luxResident', 27.8, -8.6, -Q, 'cowering'); // ukrywa się przy pryczy dzieci
}

function renovation(k) {
  put(k, 'lux_scaffold', 25.3, 0, 6.8, 0); // obok drzwi (x 21.8..23.2), nie przed nimi
  put(k, 'lux_ladder', 20, 0, -2, 0.4);
  k.deco('lux_paint_cans', 22.6, 0, 1, 0.3);
  k.deco('lux_plastic_sheet', 26.5, 0, -0.4, Q);
  put(k, 'lux_boxes', 28.6, 0, 6.6, -Q);
  put(k, 'lux_boxes', 19.6, 0, 6.4, 0.2);
  put(k, 'res_kitchen_island', 25.6, 0, -3.6, 0);
  box(k, 25.6, 1.2, -3.6, 3.8, 0.02, 1.6, 'glass_clear', still);
  k.deco('pst_rubble_heap', 26, 0, -6.2, 0.4);
  k.deco('blk_cable_tray', 24, H - 0.4, 1, 0);
  k.deco('blm_cable_drape', 24, H, 3, 0);
  decal(k, 'lux_surveillance_doc', 18.165, 1.3, 5.6, 0.36, 0.48, Q);
  ceilingLight(k, 24, 2, H, '#fff1d6', 6, 8, { pattern: 'buzz', strength: 0.2 });
  fixtureGrid(k, ROOMS.reno, 3, 2, 3);
  k.fx('drip', 21, H - 0.2, 4, 0.3);
  put(k, 'lux_ladder', 28.6, 0, 0.8, Q);
  put(k, 'lux_boxes', 21.0, 0, -4.6, 0.3);
  k.deco('lux_paint_cans', 19.6, 0, -4.2, 1.1);
  k.deco('lux_paint_cans', 28.0, 0, 3.0, 0.2);
  k.deco('lux_plastic_sheet', 21.6, 0, 5.2, 0);
  k.deco('blk_bags', 20.4, 0, 2.2, 0.8);
  k.deco('blk_bags', 22.0, 0, 3.4, 2.1);
  k.deco('blk_wastebasket', 27.6, 0, 6.6, 0);
}

function gym(k) {
  for (const z of [-4, -1.4, 1.2]) put(k, 'lux_treadmill', -28.4, 0, z, Q);
  put(k, 'lux_weight_bench', -22.6, 0, -2.4, 0);
  put(k, 'lux_weight_bench', -22.6, 0, 1.6, 0);
  against(k, 'gym', 'e', 4.4, 'lux_dumbbell_rack');
  put(k, 'lux_rower', -24.4, 0, 6, Q);
  k.deco('blk_mat', -26.6, 0, 5, 0.2);
  k.deco('blk_bags', -19.2, 0, -5, 0.4);
  k.deco('blm_neon_tube_green', -18.17, 0, -4, -Q);
  k.deco('blm_neon_tube_green', -18.17, 0, 6.2, -Q);
  decal(k, 'lux_monitoring', -18.17, 2.4, 1, 1.6, 0.9, -Q);
  ceilingLight(k, -24, -1, H, '#e8f0ff', 5, 8);
  box(k, -28, 1.5, -5.83, 3, 2.2, 0.03, 'mtr_white', still);
  box(k, -21, 1.5, -5.83, 3.2, 2.2, 0.03, 'mtr_white', still);
  put(k, 'lux_rower', -21.4, 0, 6, Q);
  put(k, 'lux_weight_bench', -22.6, 0, 5.0, 0);
  against(k, 'gym', 's', -27, 'lux_dumbbell_rack');
  put(k, 'res_ottoman', -19.6, 0, 3.6, 0.2);
  put(k, 'blk_fridge', -18.8, 0, 7.455, PI); // drzwiami do pokoju, nie do ściany
  k.deco('blk_mat', -25.6, 0, -2.4, 0.1);
  k.deco('blk_mat', -21, 0, 3.6, 1.5);
  k.deco('blk_wastebasket', -18.0, 0, 7.55, 0); // obok lodówki, nie w niej
  k.deco('blk_mug', -19.7, 0.44, 3.6, 0);
  fixtureGrid(k, ROOMS.gym, 2, 3, 3);
}

function commons(k) {
  put(k, 'off_lounge_sofa', -13, 0, 6.4, PI);
  put(k, 'res_lounge_armchair', -16, 0, 3.4, Q);
  put(k, 'res_side_table', -13, 0, 4, 0);
  put(k, 'off_coffee_machine', -17.3, 0, -4.8, Q);
  put(k, 'res_decor_shelf', -10, 0, -5.6, 0);
  k.deco('blk_mug', -13, 0.6, 4, 0);
  k.deco('blk_papers', -11, 0, 0, 0.5);
  put(k, 'lux_holo_screen_violet', -10.6, 0, -3, -Q);
  box(k, -10.61, 1.6, -3, 0.03, 0.84, 1.44, 'brk_dark', still);
  decal(k, 'lux_monitoring', -10.63, 1.6, -3, 1.36, 0.77, -Q);
  decal(k, 'lux_monitoring', -10.59, 1.6, -3, 1.36, 0.77, Q);
  against(k, 'commons', 's', -14.6, 'res_bookshelf_wall');
  put(k, 'blk_aquarium', -17.4, 0, 1.2 + 0.4, Q);
  put(k, 'res_ficus_planter', -9.2, 0, 7, 0);
  put(k, 'res_lounge_armchair', -13.6, 0, 2, 0.5);
  k.deco('blk_rug_mat', -13.4, 0.01, 4, 0);
  ceilingLight(k, -13, 1, H, WARM, 4, 7);
  light(k, -11.4, 1.8, -3, COLOR.violet, 2, 4);
  fixtureGrid(k, ROOMS.commons, 2, 2, 3);
}

function recreation(k) {
  put(k, 'lux_billiard', -24, 0, 14, 0);
  put(k, 'res_whisky_bar_counter', -27.6, 0, 18.6, PI);
  put(k, 'res_sauna_cabin', -20.2, 0, 18.4, PI);
  put(k, 'res_pool_lounger', -28.6, 0, 10.4, 0.1);
  for (const x of [-27, -25.5]) put(k, 'res_bar_stool', x, 0, 17.4, 0);
  k.deco('pst_bottles', -24.6, 0.88, 14.4, 0.3);
  decal(k, 'lux_resistance_note', -18.17, 1.25, 11.2, 0.28, 0.28, -Q);
  put(k, 'res_luxury_sofa_l', -21, 0, 10.4, 0);
  against(k, 'rec', 'e', 12, 'res_tv_acoustic_wall', { collide: true });
  put(k, 'res_ficus_planter', -29, 0, 19, 0);
  put(k, 'res_winter_garden_planter', -29.2, 0, 13.6, Q);
  ceilingLight(k, -24, 14, H, WARM, 5, 8);
  light(k, -27.6, 1.4, 18, COLOR.amber, 3, 4);
  put(k, 'res_wine_barrel_rack', -28.9, 0, 16.4, Q);
  put(k, 'dc_cocktail_table', -20.0, 0, 12.6, 0);
  put(k, 'res_ottoman', -22.4, 0, 12.6, 0.3);
  put(k, 'blk_floor_lamp', -18.55, 0, 9.85, 0);
  put(k, 'res_arc_floor_lamp', -23.0, 0, 19.3, 0);
  k.deco('res_wall_art_triptych', -28, 1.5, 8.25, 0);
  fixtureGrid(k, ROOMS.rec, 3, 2, 3);
  npc(k, 'luxResident', -23, 15.4, 0, 'dead');
}

function tech(k) {
  for (const z of [10, 11.6, 13.2]) against(k, 'tech', 'w', z, 'off_office_server_rack');
  put(k, 'city_generator', -11, 0, 18.6, 0);
  put(k, 'trm_control_cabinet', -9, 0, 10, -Q);
  k.deco('city_pipe_run', -14, 0, 19.7, PI);
  k.deco('blk_cable_tray', -11.2, H - 0.4, 14, Q);
  k.deco('blk_meter', -8.3, 1.2, 15, -Q);
  decal(k, 'lux_surveillance_doc', -17.83, 1.4, 16.4, 0.45, 0.6, Q);
  ceilingLight(k, -13, 14, H, '#cfe0ff', 4, 7, { pattern: 'buzz', strength: 0.3 });
  light(k, -17, 1.4, 11.6, COLOR.green, 2.5, 4);
  k.fx('steam', -14, 0.6, 19.4, 0.4);
  against(k, 'tech', 'n', -16.4, 'off_office_server_rack');
  against(k, 'tech', 'n', -15.1, 'off_office_server_rack');
  against(k, 'tech', 'e', 13.0, 'res_garage_tool_wall', { collide: false });
  put(k, 'res_drone_charging_dock', -16.4, 0, 17.0, 0);
  k.deco('city_pipe_run', -16.6, 0, 19.7, PI);
  k.deco('blk_fire_cabinet', -17.7, 1.2, 9.0, Q);
  k.deco('blk_wastebasket', -9.0, 0, 15.0, 0);
  fixtureGrid(k, ROOMS.tech, 2, 3, 3);
}

function corridor(k) {
  for (const x of [10, 16]) put(k, 'lux_smart_lock', x + 1.2, 0, -5.85, 0);
  put(k, 'lux_smart_lock', 17.85, 0, 3.4, -Q);
  against(k, 'corridor', 'w', -3, 'res_ficus_planter');
  against(k, 'corridor', 'w', 4.5, 'mall_bench'); // pod ścianą między przejściami do holu (z −0,5…2,5) i recepcji
  for (const [x, z, yaw] of [[8.17, -3, Q], [8.17, 5.75, Q]]) decal(k, 'lux_resident_art', x, 1.8, z, 0.9, 1.2, yaw);
  against(k, 'corridor', 'e', -4.3, 'res_decor_shelf');
  against(k, 'corridor', 'e', 5.0, 'res_foyer_console');
  decal(k, 'lux_resident_art', 17.835, 2.3, 5.0, 0.9, 1.0, -Q);
  put(k, 'res_lounge_armchair', 11.9, 0, -4.5, 0.3);
  k.deco('blk_rug_mat', 13, 0.01, 1, 0);
  k.deco('blk_rug_mat', 13, 0.01, 3.4, 0);
  k.deco('lux_suitcase', 10.6, 0, 6.2, 2.4);
  k.deco('blk_chair_fallen', 15.8, 0, 3.6, 2.0);
  k.deco('blk_papers', 14, 0, 4.6, 1.4);
  k.deco('blk_bags', 11, 0, 2, 0.8);
  k.deco('lux_suitcase', 15.4, 0, -1.6, 1.2);
  decal(k, 'lux_watch_sleep', 17.83, 1.9, -1.8, 1.6, 0.8, -Q);
  for (const x of [10.5, 15.5]) ceilingLight(k, x, 1, H, WARM, 3.5, 7, x > 13 ? { pattern: 'fail', strength: 0.5 } : undefined);
  fixtureGrid(k, ROOMS.corridor, 2, 3, 2.5);
  npc(k, 'luxResident', 13.2, 3, -0.5); // ucieka na widok zagrożenia
}

function admin(k) {
  put(k, 'res_security_console', 24, 0, 11.6, 0);
  against(k, 'admin', 'n', 24, 'res_cctv_monitor_wall', { collide: false });
  put(k, 'off_office_chair', 24, 0, 12.8, PI);
  put(k, 'off_filing_cabinet', 29, 0, 17, -Q);
  put(k, 'blk_desk', 21, 0, 18.6, PI);
  against(k, 'admin', 'e', 12.5, 'off_filing_cabinet');
  put(k, 'off_office_planter', 26.4, 0, 19.2, 0);
  put(k, 'off_office_chair', 21, 0, 17.4, 0.4);
  decal(k, 'lux_monitoring', 24.3, 2.4, 8.33, 2.2, 1.24, 0);
  decal(k, 'lux_surveillance_doc', 18.165, 1.4, 17.6, 0.36, 0.48, Q);
  against(k, 'admin', 's', 23.6, 'off_office_printer');
  against(k, 'admin', 's', 28.6, 'off_coffee_machine');
  put(k, 'blk_desk', 27.4, 0, 14.6, PI);
  put(k, 'off_office_chair', 27.4, 0, 13.4, 0.3);
  against(k, 'admin', 'e', 15.6, 'off_whiteboard_wall', { collide: false, y: 0.9 });
  k.deco('blk_wastebasket', 25.4, 0, 13.0, 0);
  k.deco('blk_papers', 22.0, 0, 12.4, 0.9);
  k.deco('blk_papers', 26, 0, 15, 0.7);
  ceilingLight(k, 24, 15, H, '#e8f0ff', 4, 7);
  light(k, 24, 1.8, 8.7, COLOR.blue, 3, 5);
  fixtureGrid(k, ROOMS.admin, 2, 2, 3);
  npc(k, 'luxResident', 27.6, 18.6, PI + 0.5, 'cowering');
}

export function build(k) {
  fixtures.length = 0;
  shell(k);
  lobby(k);
  hall(k);
  luxApartment(k);
  smallFlat(k);
  familyFlat(k);
  renovation(k);
  gym(k);
  commons(k);
  recreation(k);
  tech(k);
  corridor(k);
  admin(k);
  // Subtelne neony: listwy LED w fugach sufitu wzdłuż ścian wewnętrznych (różne barwy mieszkań).
  const accents = { lux: 'neon_amber', small: 'neon_violet', family: 'neon_amber', gym: 'neon_green', commons: 'neon_violet',
    corridor: 'neon_amber', reno: null, rec: 'neon_violet', tech: 'neon_green', lobby: 'neon_amber', admin: 'neon_blue', hall: 'neon_violet' };
  for (const [id, room] of Object.entries(ROOMS)) {
    const m = accents[id];
    if (!m) continue;
    const [x0, x1, z0, z1] = room.r;
    if (z1 < 20 || id === 'lobby') box(k, (x0 + x1) / 2, room.h - 0.06, z1 - 0.2, x1 - x0 - 0.6, 0.04, 0.05, m, { ceiling: true, walkable: false });
    if (x1 < 30) box(k, x1 - 0.2, room.h - 0.06, (z0 + z1) / 2, 0.05, 0.04, z1 - z0 - 0.6, m, { ceiling: true, walkable: false });
  }
  for (const [x, z, c] of [[26, -7.6, COLOR.amber], [-26, 18.6, COLOR.violet], [14, 7.4, COLOR.amber]])
    light(k, x, H - 0.4, z, c, 2.5, 5);
  for (const [x, z] of [
    [-28.6, -7.4], [-9.4, -18.6], [28.6, -18.6], [-28.6, 6.6], [-9.4, 6.6], [16.6, 6.6],
    [28.6, 6.6], [-28.6, 9.6], [-9.4, 18.6], [28.6, 9.6], [-6.6, 18.6], [9.4, -4.6],
  ])
    k.hideSpots.push(vec(x, 0, z));
}
