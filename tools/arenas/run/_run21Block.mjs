// Jedna kondygnacja. Osie ścian i otwory wspólne dla geometrii oraz wystroju.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const Q = Math.PI / 2, PI = Math.PI;
const H = 2.9, DH = 2.3;
const WALL = 'blk_wall_corridor', WOOD = 'blk_floor_wood', WHITE = 'blk_smart_wall';
const still = { walkable: false }, hidden = { visible: false, walkable: false };
export const START_X = -14, EXIT_X = 14;
export const ROOMS = {
  corridor: [-16, 16, -1.5, 1.5], stair: [-16, -12, 1.5, 8.5], exit: [12, 16, -8.5, -1.5],
  gamer: [-12, -4, -8.5, -1.5], elders: [4, 12, -8.5, -1.5],
  family: [-12, -4, 1.5, 8.5], smart: [4, 12, 1.5, 8.5],
};
const APARTMENTS = [
  { id: 'gamer', x: -8, s: -1, depth: 5.2, divider: 0, color: COLOR.blue, wall: 'dc_acoustic_wall', floor: 'dc_rubber_floor_dark', bath: 'blk_bath_tile', number: '71' },
  { id: 'elders', x: 8, s: -1, depth: 5.7, divider: .15, color: COLOR.amber, wall: 'blk_wallpaper', floor: WOOD, bath: 'met_wall_tile_cream', number: '72' },
  { id: 'family', x: -8, s: 1, depth: 5.4, divider: .5, color: COLOR.green, wall: WHITE, floor: 'res_plush_carpet', bath: 'met_wall_tile_green', number: '73' },
  { id: 'smart', x: 8, s: 1, depth: 5.8, divider: .7, color: COLOR.violet, wall: WHITE, floor: 'met_terrazzo', bath: WHITE, number: '74' },
];
const D = (axis, at, c, w = 2, h = DH) => ({ axis, at, c, w, h });
export const DOORS = [
  ...APARTMENTS.flatMap(a => [D('x', a.s * 1.5, a.x), D('x', a.s * a.depth, a.x - (a.id === 'smart' ? 1.2 : 2)), D('x', a.s * a.depth, a.x + 2)]),
  D('x', 1.5, START_X, 3), D('x', -1.5, EXIT_X, 3),
  D('x', 8.5, START_X, 2, H), D('x', -8.5, EXIT_X, 2, H),
];

/** Dokładny obrócony kolider, również dla mebli obróconych o dowolny kąt. */
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = BOUNDS[model];
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  // Obrót o wielokrotność 90°: kolider osiowy (nawigacja nie poszerza go jak obróconego).
  const turns = yaw / Q, right = Math.abs(turns - Math.round(turns)) < 1e-6, odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  box(k, x + cx * Math.cos(yaw) + cz * Math.sin(yaw), y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw), ...(right ? [odd ? d : w, h, odd ? w : d] : [w, h, d]), 'metal',
    right ? hidden : { ...hidden, rotation: vec(0, yaw, 0) });
}
function onWall(room, side, along, out = 0.02) {
  const [x0, x1, z0, z1] = ROOMS[room];
  const inset = 0.2;
  if (side === 'n') return [along, z0 + inset + out, 0];
  if (side === 's') return [along, z1 - inset - out, PI];
  if (side === 'w') return [x0 + inset + out, along, Q];
  return [x1 - inset - out, along, -Q];
}
function against(k, room, side, along, model, y = 0, collision = true) {
  const [x, z, yaw] = onWall(room, side, along, 0.025 - BOUNDS[model].min[2]);
  (collision ? put : (k, m, x, y, z, yaw) => k.deco(m, x, y, z, yaw))(k, model, x, y - BOUNDS[model].min[1], z, yaw);
  return { x, y, z, yaw };
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall') {
  k.decals.push({ texture, textureFolder: 'posters', surface, position: vec(x, y, z), yaw, size: { w, h }, opacity: 1 });
}
function wall(k, axis, at, a, b, material = WALL) {
  const cuts = DOORS.filter(d => d.axis === axis && d.at === at && d.c > a && d.c < b)
    .map(d => [d.c - d.w / 2, d.c + d.w / 2, 0, d.h]);
  segmentedWall(k, axis, at, a, b, 0, H, material, cuts, 0.4);
}
function shell(k) {
  for (const [id, r] of Object.entries(ROOMS)) {
    const apartment = APARTMENTS.find(a => a.id === id);
    if (!apartment) deck(k, R(...r), 0, 'blk_floor_terrazzo');
    else {
      const { x, s, depth, divider } = apartment;
      deck(k, R(x - 4, x + 4, s < 0 ? -depth : 1.5, s < 0 ? -1.5 : depth), 0, apartment.floor);
      deck(k, R(x - 4, x + divider, s < 0 ? -8.5 : depth, s < 0 ? -depth : 8.5), 0, apartment.floor);
      deck(k, R(x + divider, x + 4, s < 0 ? -8.5 : depth, s < 0 ? -depth : 8.5), 0, apartment.bath);
    }
    k.solid(R(...r), H, H + 0.3, apartment ? 'blk_fabric' : 'blk_city', { ceiling: true, walkable: false });
  }
  // Niegrywalne szyby instalacyjne zamykają obrys: żadnych dostępnych pustek poza mieszkaniami.
  for (const r of [[-4, 4, -8.5, -1.5], [-4, 4, 1.5, 8.5], [-16, -12, -8.5, -1.5], [12, 16, 1.5, 8.5]])
    k.solid(R(...r), -0.4, H + 0.3, WALL, still);
  for (const z of [-8.5, -1.5, 1.5, 8.5]) wall(k, 'x', z, -16.2, 16.2);
  for (const x of [-16, 16]) wall(k, 'z', x, -8.5, 8.5);
  for (const x of [-12, -4, 4, 12]) for (const s of [-1, 1])
    wall(k, 'z', x, s < 0 ? -8.5 : 1.5, s < 0 ? -1.5 : 8.5);
  for (const a of APARTMENTS) {
    const { x, s, depth, divider } = a;
    wall(k, 'x', s * depth, x - 4, x + 4, a.wall);
    wall(k, 'z', x + divider, s < 0 ? -8.5 : depth, s < 0 ? -depth : 8.5, a.bath);
    // Cienkie licówki stykają się z murem. Pozostawiają oryginalne otwory drzwiowe.
    for (const side of ['w', 'e']) {
      const [px, pz] = onWall(a.id, side, s * (1.7 + depth) / 2, 0.004);
      box(k, px, H / 2, pz, 0.008, H, depth - 1.7, a.wall, still);
      const [bx, bz] = onWall(a.id, side, s * (depth + 8.3) / 2, .008);
      box(k, bx, H / 2, bz, .016, H, 8.3 - depth, side === 'e' ? a.bath : a.wall, still);
    }
    box(k, x + (divider + 3.8) / 2, H / 2, s * 8.285, 3.8 - divider, H, .025, a.bath, still);
    // Futryna z wyrwanymi zawiasami; kolizja nie zawęża otworu 2 m.
    for (const dx of [-1.045, 1.045]) box(k, x + dx, DH / 2, s * 1.5, 0.09, DH, 0.48, 'wood', still);
    box(k, x, DH + 0.045, s * 1.5, 2.18, 0.09, 0.48, 'wood', still);
    for (const y of [0.4, 1.8]) box(k, x - 1.015, y, s * 1.5 - s * 0.25, 0.12, 0.13, 0.09, 'metal', still);
    // Odpryski przy ościeżu: małe zamknięte bryły, poza światłem otworu.
    for (let i = 0; i < 5; i++) box(k, x + 1.13 + i * 0.035, 0.018, s * (1.25 + (i % 3) * 0.06), 0.03, 0.036, 0.21, 'wood', { ...still, rotation: vec(0, i * 0.7, 0) });
    // Numer mieszkania z siedmiosegmentowych kresek, bez nowej tekstury.
    number(k, a.number, x + 1.5, 1.73, s * 1.5 - s * 0.23, s > 0 ? PI : 0);
  }
}
function number(k, value, x, y, z, yaw = 0, glow = 'light_white') {
  const digits = { '1': [1, 2], '2': [0, 1, 6, 4, 3], '3': [0, 1, 6, 2, 3], '4': [5, 6, 1, 2], '5': [0, 5, 6, 2, 3], '6': [0, 5, 6, 4, 2, 3], '7': [0, 1, 2], '8': [0, 1, 2, 3, 4, 5, 6] };
  const bars = [[0, .13, .12, .02], [.06, .065, .02, .11], [.06, -.065, .02, .11], [0, -.13, .12, .02], [-.06, -.065, .02, .11], [-.06, .065, .02, .11], [0, 0, .12, .02]];
  const mounted = { ...still, rotation: vec(0, yaw, 0) };
  box(k, x, y, z, value.length * .2 + .08, .38, .025, 'brk_dark', mounted);
  [...value].forEach((d, j) => { for (const i of digits[d]) {
    const [dx, dy, w, h] = bars[i], px = dx + (j - (value.length - 1) / 2) * .2;
    box(k, x + px * Math.cos(yaw) + .02 * Math.sin(yaw), y + dy,
      z - px * Math.sin(yaw) + .02 * Math.cos(yaw), w, h, .012, glow, mounted);
  } });
}
function lights(k) {
  for (const x of [-14, -7, 0, 7, 14]) {
    k.deco(x === 0 ? 'blk_led_dead' : 'blk_led', x, 2.78, 0);
    if (x !== 0) k.light(x, 2.38, 0, COLOR.warm, x === 7 ? 2.5 : 3.1, 4.5, { floorY: 0,
      ...(x === 7 ? { flicker: { pattern: 'buzz', strength: .4 } } : {}) });
  }
  for (const a of APARTMENTS) {
    k.deco('blk_pendant', a.x + .6, H, a.s * 3.9);
    k.light(a.x + .6, 2.22, a.s * 3.9, COLOR.warm, 2.2, 4, { floorY: 0 });
    k.light(a.x - 2, 2.28, a.s * 7, COLOR.warm, 1.35, 3.4, { floorY: 0 });
    k.light(a.x + 2, 2.28, a.s * 7, COLOR.warm, 1.6, 3.2, { floorY: 0 });
    // Chłodny widok z miasta, wyłącznie przy oknie sypialni.
    k.light(a.x - 2, 1.8, a.s * 7.95, COLOR.blue, .65, 2.7, { floorY: 0 });
    for (const x of [a.x - 2, a.x + 2]) k.deco('blk_led', x, 2.82, a.s * 7);
  }
  for (const [x, z] of [[-14, 5], [14, -5]]) {
    k.deco('blk_led', x, 2.82, z); k.light(x, 2.38, z, COLOR.warm, 2.8, 4.3, { floorY: 0 });
  }
  k.light(-15.15, 1.9, 5.6, COLOR.blue, .8, 2.5, { floorY: 0 });
  k.light(14, 2.25, -7.8, COLOR.green, .65, 2, { floorY: 0 });
  // Akcenty wynikają z urządzeń, nie z barwnego światła sufitowego.
  k.light(-4.95, 1.2, -4.05, COLOR.blue, .95, 2.2, { floorY: 0 });
  k.light(8, 1.25, -4.8, COLOR.blue, .55, 1.7, { floorY: 0 });
  k.light(-9.5, .76, 7.15, COLOR.green, .55, 1.8, { floorY: 0 });
  k.light(11.45, 1.55, 2.65, COLOR.violet, .7, 1.9, { floorY: 0 });
}
function apartments(k) {
  for (const a of APARTMENTS) {
    const { x, s, id } = a, back = s < 0 ? 'n' : 's';
    against(k, id, 'e', s * (a.depth + .55), 'blk_toilet');
    against(k, id, back, x + (id === 'smart' ? 1.3 : .8), 'blk_bath_sink');
    if (id === 'gamer' || id === 'smart') {
      against(k, id, back, x + 3.2, id === 'gamer' ? 'blk_shower_dark' : 'blk_shower_smart');
      put(k, 'blk_washer', x + (id === 'smart' ? 1.25 : .9), 0, s * (a.depth + .75), s < 0 ? 0 : PI);
    } else {
      against(k, id, back, x + 2.5, id === 'elders' ? 'blk_bath_retro' : 'blk_bath_family');
      against(k, id, 'e', s * 7.05, 'blk_washer');
    }
    against(k, id, back, x + .85, 'blk_frame', 1.3, false);
    against(k, id, 'e', s * 7.15, 'blk_towel_rail', 1.1, false);
    against(k, id, back, x - 2, 'blk_window', 1.1, false);
    against(k, id, back, x - 2, id === 'smart' || id === 'gamer' ? 'blk_blind' : 'blk_curtains', 1.02, false);
    against(k, id, 'w', s * (a.depth - 2.25), a.id === 'smart' ? 'blk_smart_kitchen' : 'blk_kitchen');
    against(k, id, 'w', s * (a.depth - .65), 'blk_fridge');
    const yaw = [-0.12, 0.27, 1.48, -1.28][APARTMENTS.indexOf(a)];
    // Skrzydła w przedpokojach, podparte na y=0, z dala od muru i tylnego podziału.
    k.deco('blk_door_torn', x + (s < 0 ? 0.15 : -0.2), 0, s * 3.0, yaw);
    k.deco('blk_chair_fallen', x + (id === 'elders' ? -2 : 2.6), 0, s * 2.4, s < 0 ? 0.3 : PI + .2);
    k.deco('blk_clutter', x + 1.8, 0, s * 4.7, 0.7);
    k.hideSpots.push(vec(x + 2, 0, s * 7), vec(x - 1, 0, s * 7.5));
  }
  // 71: technik/gracz. Biurko przodem do środka, fotel przodem do biurka.
  against(k, 'gamer', 'e', -4.05, 'blk_desk');
  put(k, 'blk_gaming_chair', -5.8, 0, -3.1, Q);
  against(k, 'gamer', 'n', -10.95, 'blk_bed');
  put(k, 'blk_side_table', -10, 0, -2.2);
  k.deco('blk_console', -10.15, .55, -2.06, 0);
  k.deco('blk_game_box', -9.72, .55, -2.45, 0);
  decal(k, 'blk_game_cover', -9.72, .69, -2.426, .19, .26, 0);
  decal(k, 'blk_band_poster', -4.215, 1.9, -3.1, .7, .9, -Q);
  k.deco('blk_clutter', -5.9, 0, -2.35, 1);
  // 72: starsze małżeństwo. Dywan jest cienką powierzchnią, kanapa i meblościanka stoją na posadzce.
  against(k, 'elders', 'e', -3.45, 'blk_sofa');
  put(k, 'blk_wall_unit', 10.4, 0, -1.98, PI);
  k.deco('blk_rug_mat', 9.5, 0, -3.65);
  against(k, 'elders', 'n', 5.05, 'blk_bed');
  put(k, 'blk_plant', 7.2, 0, -8, 0);
  k.deco('pst_gnome', 6.65, 0, -8, 0, .32);
  put(k, 'blk_aquarium', 8, 0, -5.03, 0);
  // Tabliczka akwarium: pojedyncze I, rybka też jedna.
  number(k, '1', 8, .52, -4.79);
  decal(k, 'blk_calendar', 4.215, 1.8, -3.6, .6, .8, Q);
  // 73: pokój dziecka oraz rysunek plasmaBlade na lodówce.
  against(k, 'family', 's', -11, 'blk_bunk');
  against(k, 'family', 'e', 3.35, 'blk_sofa');
  k.deco('blk_robot', -8, 0, 4.65, .3);
  k.deco('blk_toys', -9, 0, 7.5, .4);
  k.deco('blk_toys', -9.5, 0, 4.6, 1.5);
  // Lodówka na zachodniej ścianie patrzy w +X.
  decal(k, 'blk_child_drawing', -11.08, 1.05, 4.75, .34, .43, Q);
  // 74: kompaktowe białe moduły pracownika korporacji, rozbity panel sterowania.
  put(k, 'blk_sleep_pod', 5.29, 0, 7.42, Q);
  against(k, 'smart', 'e', 3.85, 'blk_desk');
  against(k, 'smart', 'e', 2.65, 'blk_control_panel', 1.35, false);
  box(k, 6.9, 1.5, 8.27, 1.3, .035, .03, 'neon_violet', still);
}

function corridor(k) {
  // Licówki lamperii i listwy mają te same przerwy drzwiowe co mur.
  for (const s of [-1, 1]) {
    const cuts = DOORS.filter(d => d.at === s * 1.5).map(d => [d.c - d.w / 2, d.c + d.w / 2, 0, d.h]);
    segmentedWall(k, 'x', s * 1.285, -15.8, 15.8, 0, 1.12, 'blk_city', cuts, .025);
    segmentedWall(k, 'x', s * 1.26, -15.8, 15.8, .03, .12, 'brk_dark', cuts, .025);
    segmentedWall(k, 'x', s * 1.26, -15.8, 15.8, 1.1, 1.15, 'metal', cuts, .025);
  }
  for (const x of [-14, -10, -6, -2, 2, 6, 10, 14]) k.deco('blk_cable_tray', x, 2.7, -.92);
  // Rury wracające przy suficie i obejmy instalacyjne.
  for (const z of [.94, 1.08]) box(k, 0, 2.67, z, 31.5, .045, .045, 'metal', still);
  for (const x of [-13, -3, 3, 13]) {
    k.deco('blk_detector', x, H, .4);
    box(k, x, 2.72, 1.01, .06, .25, .26, 'metal', still);
  }
  for (const a of APARTMENTS) {
    k.deco('blk_doorbell', a.x - 1.3, 1.28, a.s * 1.24, a.s > 0 ? PI : 0);
    k.deco('blk_mat', a.x, 0, a.s * .96);
    k.deco('blk_shoes', a.x + 1.6, 0, a.s * 1.03, .4);
    k.deco('blk_casings', a.x + .7, 0, a.s * .4, .6);
  }
  // Cztery zamknięte mieszkania w niegrywalnych pionach; bez nowych otworów.
  for (const [label, x, s] of [['75', -14, -1], ['76', 14, 1], ['77', -2, -1], ['78', 2, 1]]) {
    k.deco('blk_closed_door', x, 0, s * 1.235, s > 0 ? PI : 0);
    number(k, label, x + .8, 1.74, s * 1.23, s > 0 ? PI : 0);
    k.deco('blk_mat', x, 0, s * .94);
  }
  k.deco('blk_meter', -.2, 1.32, -1.205);
  k.deco('blk_fire_cabinet', 3.3, .7, 1.1, PI);
  k.deco('blk_radiator', -5.6, .18, 1.14, PI);
  k.deco('blk_noticeboard', 5.5, 1.35, -1.2);
  decal(k, 'blk_calendar', 5.5, 1.75, -1.125, .32, .43);
  // Oparte o ścianę; meble zostawiają ponad 1,6 m szerokości korytarza.
  put(k, 'blk_bicycle', 11.6, .0325, -1.04);
  k.deco('blk_bags', -11.2, -.01, -1.08, .3);
  k.deco('blk_groceries', 9.6, 0, 1.08, -.4);
  put(k, 'blk_plant', -3.1, 0, -1.0);
  k.deco('blk_papers', 1.4, 0, -.5, .8);
  k.deco('blk_stain', -7.5, 0, .35, 1);
  k.deco('blk_stain', 7.3, 0, -.4, .2);
  // Graffiti i ślady trafień jako ciemne bryły przy tynku, bez nowych tekstur.
  for (let i = 0; i < 7; i++) box(k, -4.9 + i * .12, 1.65 + (i % 3) * .06, -1.278,
    .035, .35, .012, 'blk_green', { ...still, rotation: vec(0, 0, (i % 2 ? .6 : -.5)) });
  for (let i = 0; i < 9; i++) box(k, 9.25 + (i % 3) * .18, 1.2 + Math.floor(i / 3) * .24, -1.272,
    .055, .045, .014, 'brk_dark', still);
  k.neon('res_bunker_exit', 13.95, 2.48, -1.25, 1.25, .3, 0, COLOR.green, 0);
}

function domesticDetails(k) {
  for (const a of APARTMENTS) {
    const { x, s, id } = a, back = s < 0 ? 'n' : 's';
    if (id === 'family') k.deco('blk_coat_rack', -5.3, 0, 1.89);
    else against(k, id, 'e', s * 2.1, 'blk_coat_rack');
    k.deco('blk_shoes', x + 3.3, 0, s * 2.6, Q);
    against(k, id, 'w', s * (a.depth - 2.25), 'blk_wall_shelf', 1.68, false);
    against(k, id, 'e', s * 4.4, 'blk_frame', 1.85, false);
    against(k, id, back, x - .9, 'blk_wall_shelf', 1.8, false);
    k.deco('blk_laundry', x - .9, 0, s * 7.85, .7);
    k.deco('blk_wastebasket', x + 2.6, 0, s * 4.85);
    k.deco('blk_pot', x - 3.43, .924, s * (a.depth - 2.25) - .65);
    k.deco('blk_papers', x + .6, 0, s * 4.35, -.6);
    k.deco('blk_shards', x + 1.3, 0, s * 3.1, .2);
    k.deco('blk_stain', x + 1.6, 0, s * 4.65, .3);
    k.deco('blk_casings', x - .5, 0, s * 2.1, .8);
    k.deco('blk_detector', x + .9, H, s * 2.25);
    // Mała jadalnia przy kuchni, z dala od osi wejścia i drzwi sypialni.
    put(k, 'blk_dining_table', x - 2.15, 0, s * 3.45);
    put(k, 'blk_dining_chair', x - 1.35, 0, s * 3.45, -Q);
    k.deco('blk_mug', x - 2.3, .78, s * 3.4);
    k.deco('blk_mug', x - 1.9, .78, s * 3.65);
    against(k, id, back, x - .8, 'blk_bookshelf');
    against(k, id, 'w', s * 6.0, 'blk_frame', 1.48, false);
    against(k, id, 'e', s * (a.depth + .6), 'blk_wall_shelf', 1.45, false);
  }
  // 71: warsztat i sprzęt gracza, żaluzje, luźne kartki i ubrania.
  k.deco('blk_rug_mat', -6.7, 0, -3.55, Q);
  against(k, 'gamer', 'e', -4.05, 'blk_wall_shelf', 1.95, false);
  k.deco('blk_mug', -4.9, .8, -4.05);
  k.deco('blk_table_lamp', -10.25, .55, -2.35);
  k.light(-10.25, .86, -2.35, COLOR.warm, .65, 1.8, { floorY: 0 });
  against(k, 'gamer', 'w', -5.85, 'blk_floor_lamp');
  k.light(-11.45, 1.35, -5.85, COLOR.warm, .7, 2.2, { floorY: 0 });
  k.deco('blk_tv', -9.9, .55, -2.08, PI);
  k.deco('blk_papers', -9, 0, -7.5, .4);
  // 72: ciepły kącik herbaciany, obrazy, książki i lampa stojąca.
  put(k, 'blk_side_table', 9.65, 0, -2.95);
  k.deco('blk_mug', 9.5, .55, -2.95);
  k.deco('blk_mug', 9.85, .55, -2.8);
  against(k, 'elders', 'e', -5, 'blk_floor_lamp');
  k.light(11.45, 1.35, -5, COLOR.warm, .85, 2.5, { floorY: 0 });
  against(k, 'elders', 'e', -3.1, 'blk_frame', 1.7, false);
  against(k, 'elders', 'w', -2.05, 'blk_frame', 1.7, false);
  k.deco('blk_groceries', 4.65, 0, -5.25);
  // 73: zabawki w wannie, czytelnicza lampka przy łóżku i rodzinny telewizor.
  k.deco('blk_rug_mat', -8.15, 0, 3.8, .1);
  put(k, 'blk_side_table', -9.75, 0, 7.15);
  k.deco('blk_table_lamp', -9.95, .55, 7.15);
  k.light(-9.95, .86, 7.15, COLOR.warm, .8, 2.1, { floorY: 0 });
  k.deco('blk_toys', -5.3, 0, 6.25, .8);
  k.deco('blk_tv_wall', -6.4, 1.55, 1.82);
  against(k, 'family', 'e', 4.85, 'blk_floor_lamp');
  k.light(-4.65, 1.35, 4.85, COLOR.warm, .7, 2.1, { floorY: 0 });
  // Zielony akcent to lampka-robot, nie zalanie całego pokoju kolorem.
  k.deco('blk_robot', -9.5, .55, 7.15);
  // 74: spokojniejsza geometria, rolety i uporządkowane urządzenia smart.
  k.deco('blk_rug_mat', 8, 0, 4.1, Q);
  k.deco('blk_tv_wall', 9.9, 1.5, 1.82);
  against(k, 'smart', 'e', 5.1, 'blk_floor_lamp');
  k.light(11.45, 1.35, 5.1, COLOR.warm, .6, 2.1, { floorY: 0 });
  k.deco('blk_table_lamp', 11.15, .8, 4.45);
  k.light(11.15, 1.1, 4.45, COLOR.warm, .55, 1.8, { floorY: 0 });
  k.deco('blk_papers', 9, 0, 5.2, 1.1);
}
function residents(k) {
  // 71: dwie ofiary, bez żywych. 72: dwie ofiary i jeden ocalały.
  // 73: trzech ocalałych, bez martwych. 74: dwie ofiary i jeden ocalały.
  for (const [state, x, z, yaw] of [
    ['dead', -7.6, -4.1, .5], ['dead', -6.3, -6.9, 1.6],
    ['dead', 9.7, -3.7, 1.5], ['dead', 7.1, -4.25, 0],
    ['dead', 8.6, 4.5, 2.5], ['dead', 10.15, 7.05, .4],
    ['cowering', 6.8, -6.9, 2.8],
    ['cowering', -8.8, 6.4, 1.8], ['cowering', -6.6, 6.5, -1.5], ['cowering', -10.5, 2.2, -.8],
    ['cowering', 7.1, 7.5, -2.5],
  ]) k.civilians.push({ id: 'blockResident', position: vec(x, 0, z), yaw, state });
}
export function build(k) {
  shell(k); lights(k); apartments(k); corridor(k); domesticDetails(k); residents(k);
  number(k, '7', -15.77, 1.8, 5.6, Q, 'neon_blue');
  // Schody za bramą wejściową pozostają zamknięte; grywalny jest wyłącznie podest piętra.
  for (const z of [2.4, 3.4, 4.4, 5.4, 6.4]) box(k, -15.6, 1.05, z, .05, .06, .95, 'metal', still);
  for (const z of [2.4, 4.4, 6.4]) box(k, -15.6, .55, z, .05, 1.1, .05, 'metal', still);
  k.neon('res_bunker_exit', 14, 2.53, -8.26, 1.25, .3, 0, COLOR.green, 0);
}

export const shots = [
  { name: 'korytarz', x: -14, z: 0, floorY: 0, yaw: -90, pitch: -4, timeS: 1 },
  { name: 'gracz', x: -8, z: -2, floorY: 0, yaw: -50, pitch: -12, timeS: 1 },
  { name: 'seniorzy', x: 8, z: -2, floorY: 0, yaw: -40, pitch: -12, timeS: 1 },
  { name: 'rodzina', x: -8, z: 2, floorY: 0, yaw: 150, pitch: -10, timeS: 1 },
  { name: 'smart', x: 8, z: 2, floorY: 0, yaw: -150, pitch: -10, timeS: 1 },
];
