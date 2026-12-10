// Jedna kondygnacja. Osie ścian i otwory wspólne dla geometrii oraz wystroju.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const Q = Math.PI / 2, PI = Math.PI;
const H = 2.9, DH = 2.3;
const WALL = 'blk_wall_corridor', WOOD = 'blk_floor_wood', TILE = 'blk_bath_tile', WHITE = 'blk_smart_wall';
const still = { walkable: false }, hidden = { visible: false, walkable: false };
export const START_X = -14, EXIT_X = 14;
export const ROOMS = {
  corridor: [-16, 16, -1.5, 1.5], stair: [-16, -12, 1.5, 8.5], exit: [12, 16, -8.5, -1.5],
  gamer: [-12, -4, -8.5, -1.5], elders: [4, 12, -8.5, -1.5],
  family: [-12, -4, 1.5, 8.5], smart: [4, 12, 1.5, 8.5],
};
const APARTMENTS = [
  { id: 'gamer', x: -8, s: -1, color: COLOR.blue, wall: 'dc_acoustic_wall', floor: 'dc_rubber_floor_dark', number: '71' },
  { id: 'elders', x: 8, s: -1, color: COLOR.amber, wall: 'blk_wallpaper', floor: WOOD, number: '72' },
  { id: 'family', x: -8, s: 1, color: COLOR.green, wall: WHITE, floor: 'res_plush_carpet', number: '73' },
  { id: 'smart', x: 8, s: 1, color: COLOR.violet, wall: WHITE, floor: 'met_terrazzo', number: '74' },
];
const D = (axis, at, c, w = 2, h = DH) => ({ axis, at, c, w, h });
export const DOORS = [
  ...APARTMENTS.flatMap(a => [D('x', a.s * 1.5, a.x), D('x', a.s * 5.5, a.x - (a.id === 'smart' ? 1.2 : 2)), D('x', a.s * 5.5, a.x + 2)]),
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
      const { x, s } = apartment;
      deck(k, R(x - 4, x + 4, s < 0 ? -5.5 : 1.5, s < 0 ? -1.5 : 5.5), 0, apartment.floor);
      deck(k, R(x - 4, x, s < 0 ? -8.5 : 5.5, s < 0 ? -5.5 : 8.5), 0, apartment.floor);
      deck(k, R(x, x + 4, s < 0 ? -8.5 : 5.5, s < 0 ? -5.5 : 8.5), 0, TILE);
    }
    k.solid(R(...r), H, H + 0.3, WHITE, { ceiling: true, walkable: false });
  }
  // Niegrywalne szyby instalacyjne zamykają obrys: żadnych dostępnych pustek poza mieszkaniami.
  for (const r of [[-4, 4, -8.5, -1.5], [-4, 4, 1.5, 8.5], [-16, -12, -8.5, -1.5], [12, 16, 1.5, 8.5]])
    k.solid(R(...r), -0.4, H + 0.3, WALL, still);
  for (const z of [-8.5, -1.5, 1.5, 8.5]) wall(k, 'x', z, -16.2, 16.2);
  for (const x of [-16, 16]) wall(k, 'z', x, -8.5, 8.5);
  for (const x of [-12, -4, 4, 12]) for (const s of [-1, 1])
    wall(k, 'z', x, s < 0 ? -8.5 : 1.5, s < 0 ? -1.5 : 8.5);
  for (const a of APARTMENTS) {
    const { x, s } = a;
    wall(k, 'x', s * 5.5, x - 4, x + 4, a.wall);
    wall(k, 'z', x, s < 0 ? -8.5 : 5.5, s < 0 ? -5.5 : 8.5, TILE);
    // Cienkie licówki stykają się z murem. Pozostawiają oryginalne otwory drzwiowe.
    for (const side of ['w', 'e']) {
      const [px, pz] = onWall(a.id, side, s * 3.5, 0.004);
      box(k, px, H / 2, pz, 0.008, H, 3.6, a.wall, still);
    }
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
function number(k, value, x, y, z, yaw = 0) {
  const digits = { '1': [1, 2], '2': [0, 1, 6, 4, 3], '3': [0, 1, 6, 2, 3], '4': [5, 6, 1, 2], '7': [0, 1, 2] };
  const bars = [[0, .13, .12, .02], [.06, .065, .02, .11], [.06, -.065, .02, .11], [0, -.13, .12, .02], [-.06, -.065, .02, .11], [-.06, .065, .02, .11], [0, 0, .12, .02]];
  box(k, x, y, z, value.length * .2 + .08, .38, .025, 'brk_dark', still);
  [...value].forEach((d, j) => { for (const i of digits[d]) {
    const [dx, dy, w, h] = bars[i], px = dx + (j - (value.length - 1) / 2) * .2;
    box(k, x + px * Math.cos(yaw), y + dy, z + Math.cos(yaw) * .02, w, h, .012, 'light_white', still);
  } });
}
function lights(k) {
  for (const x of [-14, -10, -5, 0, 5, 10, 14]) {
    k.deco('blk_led', x, 2.82, 0);
    k.light(x, 2.65, 0, COLOR.warm, 7, 6, { floorY: 0, ...(x === -5 || x === 10 ? { flicker: { pattern: 'buzz', strength: 0.35 } } : {}) });
  }
  for (const a of APARTMENTS) {
    k.deco('blk_led', a.x, 2.82, a.s * 3.7);
    k.light(a.x, 2.5, a.s * 3.7, a.color, 7, 6, { floorY: 0 });
    k.light(a.x - 2, 2.4, a.s * 7, COLOR.warm, 4, 4, { floorY: 0 });
    k.light(a.x + 2, 2.4, a.s * 7, COLOR.warm, 5, 4, { floorY: 0 });
    for (const x of [a.x - 2, a.x + 2]) k.deco('blk_led', x, 2.82, a.s * 7);
  }
  for (const [x, z] of [[-14, 5], [14, -5]]) {
    k.deco('blk_led', x, 2.82, z); k.light(x, 2.5, z, COLOR.warm, 8, 6, { floorY: 0 });
  }
}
function apartments(k) {
  for (const a of APARTMENTS) {
    const { x, s, id } = a, back = s < 0 ? 'n' : 's';
    // Łazienka z umywalką, pralką, toaletą i natryskiem.
    against(k, id, 'e', s * 7.6, 'blk_toilet');
    against(k, id, 'e', s * 6.25, 'blk_bath_sink');
    against(k, id, back, x + 1.0, 'blk_washer');
    // Prysznic: brodzik, rura przy ścianie od baterii do deszczownicy, szklana ścianka.
    box(k, x + 2.6, 0.03, s * 7.85, 0.9, 0.06, 0.9, 'plastic', still);
    box(k, x + 2.6, 1.6, s * 8.27, 0.03, 1.3, 0.03, 'metal', still);
    box(k, x + 2.6, 1.0, s * 8.25, 0.18, 0.08, 0.06, 'metal', still);
    box(k, x + 2.6, 2.24, s * 8.12, 0.03, 0.03, 0.3, 'metal', still);
    box(k, x + 2.6, 2.21, s * 7.98, 0.24, 0.03, 0.24, 'metal', still);
    box(k, x + 2.13, 1.0, s * 7.85, 0.02, 1.9, 0.9, 'glass_clear', still);
    against(k, id, back, x - 2, 'blk_window', 1.1, false);
    against(k, id, 'w', s * 3.2, a.id === 'smart' ? 'blk_smart_kitchen' : 'blk_kitchen');
    against(k, id, 'w', s * 4.9, 'blk_fridge');
    const yaw = [-0.12, 0.27, 1.48, -1.28][APARTMENTS.indexOf(a)];
    // Skrzydła w przedpokojach, podparte na y=0, z dala od muru i tylnego podziału.
    k.deco('blk_door_torn', x + (s < 0 ? 0.15 : -0.2), 0, s * 3.0, yaw);
    put(k, 'blk_chair_fallen', x + (id === 'elders' ? -2 : 2.6), 0, s * 2.4, s < 0 ? 0.3 : PI + .2);
    k.deco('blk_clutter', x + 1.8, 0, s * 4.7, 0.7);
    k.hideSpots.push(vec(x + 2, 0, s * 7), vec(x - 1, 0, s * 7.5));
  }
  // 71: technik/gracz. Biurko przodem do środka, fotel przodem do biurka.
  against(k, 'gamer', 'e', -4.4, 'blk_desk');
  put(k, 'blk_gaming_chair', -5.8, 0, -3.7, Q);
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
  against(k, 'family', 'e', 3.65, 'blk_sofa');
  put(k, 'blk_robot', -8, 0, 4.65, .3);
  k.deco('blk_toys', -9, 0, 7.5, .4);
  k.deco('blk_toys', -9.5, 0, 4.6, 1.5);
  // Lodówka na zachodniej ścianie patrzy w +X.
  decal(k, 'blk_child_drawing', -11.08, 1.05, 4.9, .34, .43, Q);
  // 74: kompaktowe białe moduły pracownika korporacji, rozbity panel sterowania.
  put(k, 'blk_sleep_pod', 5.29, 0, 7.42, Q);
  against(k, 'smart', 'e', 4.3, 'blk_desk');
  against(k, 'smart', 'e', 2.65, 'blk_control_panel', 1.35, false);
  box(k, 6.9, 1.5, 8.27, 1.3, .035, .03, 'neon_violet', still);
}
function residents(k) {
  // 71: dwie ofiary, bez żywych. 72: dwie ofiary i jeden ocalały.
  // 73: trzech ocalałych, bez martwych. 74: dwie ofiary i jeden ocalały.
  for (const [state, x, z, yaw] of [
    ['dead', -7.8, -4.5, .5], ['dead', -6, -7, 1.6],
    ['dead', 9.7, -3.7, 1.5], ['dead', 6.4, -3.2, 0],
    ['dead', 8.6, 4.5, 2.5], ['dead', 10, 7, .4],
    ['cowering', 7.2, -7.7, 2.8],
    ['cowering', -8.8, 6.4, 1.8], ['cowering', -6.3, 7.4, -1.5], ['cowering', -10.5, 2.2, -.8],
    ['cowering', 7.1, 7.5, -2.5],
  ]) k.civilians.push({ id: 'blockResident', position: vec(x, 0, z), yaw, state });
}
export function build(k) {
  shell(k); lights(k); apartments(k); residents(k);
  number(k, '7', -15.77, 1.8, 5.6, Q);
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
