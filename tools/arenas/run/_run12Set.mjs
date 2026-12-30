import { box, deck, deco, prop } from './_run3Kit.mjs';
import { COLOR, vec } from './_runKit.mjs';

const Q = Math.PI / 2;
/** Niewidoczna bryła kolizji pod dekoracją wolnostojącą lub o złożonym kształcie. */
const hull = (k, x, y0, z, w, h, d, opts = {}) =>
  box(k, x, y0 + h / 2, z, w, h, d, 'metal', {
    visible: false,
    walkable: false,
    ...opts,
  });
/** Plakat programu stacji w ramie. */
function show(k, id, x, y, z, turn, h = 2.1) {
  frame(k, x, y, z, h / 1.5, h, turn);
  k.decal('tv_show_' + id, x, y, z, h / 1.5, h, turn * Q, 'wall', 1);
}
function curtains(k, list) {
  for (const [x, z, turn] of list) {
    k.deco('tv_curtain', x, 0, z, turn * Q);
    const odd = Math.abs(turn) % 2;
    hull(
      k,
      x + (odd ? Math.sign(turn) * 0.13 : 0),
      0,
      z + (odd ? 0 : 0.13),
      odd ? 0.26 : 4,
      5.2,
      odd ? 4 : 0.26,
    );
  }
}
const overhead = { ceiling: true, walkable: false };
function frame(k, x, y, z, w, h, turn = 0) {
  const sideways = Math.abs(turn) % 2;
  box(
    k,
    x - Math.round(Math.sin(turn * Q)) * 0.09,
    y,
    z - Math.round(Math.cos(turn * Q)) * 0.09,
    sideways ? 0.16 : w + 0.12,
    h + 0.12,
    sideways ? w + 0.12 : 0.16,
    'lacquer',
  );
}
export function plaque(k, id, x, y, z, w, h, turn = 0) {
  frame(k, x, y, z, w, h, turn);
  k.decal('tv_' + id, x, y, z, w, h, turn * Q, 'wall', 1);
}

export function lobby(k) {
  prop(k, 'off_reception_desk', -4.8, 7.5);
  // Front lady z magazynu broni nosi cudzy znak; stacja przykrywa go własnym.
  plaque(k, 'ident', -4.8, 0.62, 8.42, 3.3, 0.82);
  plaque(k, 'ident', -5, 3.55, 4.35, 10.8, 2.7);
  for (const [x, z, turn] of [
    [-17.82, 9, 1],
    [7.77, 15.2, -1],
  ]) {
    plaque(k, 'live', x, 3.35, z, 5.1, 2.55, turn);
  }
  // Wieża ekranów w osi wejścia: znak stacji i pierwsza osłona.
  const tower = { x: -5, z: 12.4 };
  k.deco('tv_screen_tower', tower.x, 0, tower.z);
  hull(k, tower.x, 0, tower.z, 3.4, 0.38, 3.4);
  hull(k, tower.x, 0.38, tower.z, 2.5, 4.4, 2.5);
  ['live', 'programme_quiz', 'live', 'programme_weather'].forEach((id, side) => {
    const yaw = side * Q;
    box(k, tower.x + Math.sin(yaw) * 1.1, 2.21, tower.z + Math.cos(yaw) * 1.1,
      1.88, 1.04, 0.1, 'machine', { rotation: vec(0, yaw, 0), walkable: false });
    k.decal(
      'tv_' + id,
      tower.x + Math.sin(side * Q) * 1.16,
      2.21,
      tower.z + Math.cos(side * Q) * 1.16,
      1.78,
      0.95,
      side * Q,
      'wall',
      1,
    );
  });
  // Poczekalnia gości na dywanie i bar przy magazynie.
  deck(
    k,
    { minX: -17.2, maxX: -10.4, minZ: 10.6, maxZ: 16.4 },
    0.02,
    'tv_carpet',
    0.02,
  );
  prop(k, 'res_luxury_sofa_l', -15.9, 13.6, 0.02, 1);
  prop(k, 'res_coffee_table_marble', -13.3, 13.6, 0.02, 1);
  prop(k, 'res_lounge_armchair', -11.6, 12.7, 0.02, 3);
  prop(k, 'res_lounge_armchair', -11.6, 14.6, 0.02, 3);
  prop(k, 'res_arc_floor_lamp', -16.4, 16, 0.02);
  prop(k, 'res_whisky_bar_counter', 4.6, 16.4, 0, 2);
  prop(k, 'off_coffee_machine', 5.6, 18.5, 0, 2);
  prop(k, 'res_decor_shelf', 3.4, 18.6, 0, 2);
  for (const x of [3.7, 4.7, 5.6]) prop(k, 'res_bar_stool', x, 15.3, 0, 2);
  prop(k, 'bw_stn_bar_table', 5.4, 12.2);
  prop(k, 'off_office_planter', -14.4, 5.4);
  prop(k, 'off_office_planter', 6.6, 6);
  for (const x of [-9.4, -0.2]) prop(k, 'bw_stn_queue_post_set', x, 8.4, 0, 1);
  // Gablota nagród, które stacja przyznała sobie sama.
  prop(k, 'res_trophy_case_tall', -10.2, 18.45, 0, 2);
  prop(k, 'res_trophy_case_tall', 0.4, 18.45, 0, 2);
  show(k, 'morning', -13.6, 2.5, 18.72, 2);
  show(k, 'president', -16, 2.5, 18.72, 2);
  show(k, 'quiz', 7.77, 2.5, 11.4, -1);
  show(k, 'weather', -17.72, 2.4, 5.8, 1);
  for (const x of [-10.8, 0.8]) {
    box(k, x, 2.9, 4.34, 0.34, 5.8, 0.27, 'res_nero_marble');
    box(k, x, 2.9, 4.495, 0.065, 5.65, 0.035, 'neon_amber');
  }
  // Żebra podsufitki prowadzą od drzwi do znaku za recepcją.
  for (const z of [5.4, 8.35, 11.3, 14.25, 17.2]) {
    box(k, -5, 6.11, z, 25.9, 0.36, 0.42, 'off_wood_slat_wall', overhead);
    for (const x of [-12, 2])
      box(k, x, 5.91, z, 6.3, 0.045, 0.16, 'light_panel', overhead);
  }
  for (const x of [-14, 4]) plaque(k, 'studio', x, 4.54, 4.34, 3.75, 0.94);
  k.light(-4.8, 3.4, 6.1, COLOR.amber, 34, 9, { groundGlow: false });
  k.light(-13.6, 3.9, 13.4, COLOR.warm, 60, 13, { priority: 3 });
  k.light(2.6, 4, 14.4, COLOR.warm, 64, 14, { priority: 3 });
  k.light(-5, 2.6, 15.2, COLOR.blue, 26, 8, { groundGlow: false });
  k.light(-5, 3.9, 9.6, COLOR.warm, 36, 10, { groundGlow: false });
}

function rod(k, a, b, thickness, material, opts = {}) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  box(
    k,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    thickness,
    length,
    thickness,
    material,
    { ...opts, rotation: vec(Math.atan2(dz, dy), 0, -Math.asin(dx / length)) },
  );
}

// Zespół kamery: wózek, trzy rozpórki, głowica, osłona obiektywu,
// boczny wizjer i podwójny uchwyt dla operatora. Obiektyw skierowany w -Z.
function camera(k, x, z, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const p = (u, y, v) => [x + c * u + s * v, y, z - s * u + c * v];
  const part = (u, y, v, w, h, d, m) =>
    box(k, ...p(u, y, v), w, h, d, m, { rotation: vec(0, yaw, 0), walkable: false });
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
    const u = 0.56 * Math.cos(a),
      v = 0.56 * Math.sin(a);
    part(u, 0.085, v, 0.18, 0.17, 0.22, 'rubber');
    rod(k, p(u, 0.16, v), p(u * 0.17, 1.26, v * 0.17), 0.065, 'trim');
    rod(k, p(u, 0.23, v), p(0, 0.38, 0), 0.04, 'metal');
  }
  part(0, 1.35, 0, 0.24, 0.2, 0.29, 'machine');
  part(0, 1.63, 0, 0.48, 0.37, 0.77, 'container_graphite');
  part(0, 1.64, -0.47, 0.31, 0.24, 0.2, 'metal');
  part(0, 1.65, -0.62, 0.44, 0.28, 0.13, 'rubber');
  part(0, 1.66, -0.695, 0.23, 0.16, 0.018, 'glass');
  part(0, 1.89, -0.17, 0.1, 0.1, 0.1, 'neon_amber');
  part(0.33, 1.79, 0.16, 0.26, 0.21, 0.07, 'machine');
  part(0.33, 1.79, 0.204, 0.22, 0.16, 0.018, 'light_panel');
  for (const side of [-1, 1])
    rod(
      k,
      p(side * 0.2, 1.55, 0.33),
      p(side * 0.32, 1.35, 0.72),
      0.055,
      'rubber',
    );
}

function truss(k, z) {
  for (const y of [5.04, 5.55])
    for (const dz of [-0.19, 0.19])
      box(k, -4.8, y, z + dz, 24, 0.085, 0.085, 'trim', overhead);
  for (let i = 0; i < 16; i++) {
    const x = -16.8 + i * 1.5;
    for (const dz of [-0.19, 0.19])
      rod(
        k,
        [x, i % 2 ? 5.55 : 5.04, z + dz],
        [x + 1.5, i % 2 ? 5.04 : 5.55, z + dz],
        0.06,
        'metal',
        overhead,
      );
  }
  for (const x of [-15.6, -9, -3, 3, 6.3]) {
    box(k, x, 5.9, z, 0.08, 0.72, 0.08, 'metal', overhead);
    box(k, x, 5.26, z, 0.075, 0.54, 0.44, 'metal', overhead);
    box(k, x, 4.81, z, 0.62, 0.4, 0.43, 'container_graphite', overhead);
    box(k, x, 4.57, z - 0.09, 0.51, 0.075, 0.44, 'light_white', {
      ...overhead,
      rotation: vec(0.32, 0, 0),
    });
  }
}

/** Trybuna widowni: cztery stopnie z fotelami i dwa podejścia; szczyt daje linię ognia na cały plan. */
export const STANDS = {
  x0: -10.5,
  x1: 0.5,
  z0: -0.6,
  tier: 1.05,
  rise: 0.45,
  aisle: 1.5,
};
function bleachers(k) {
  const { x0, x1, z0, tier, rise, aisle } = STANDS;
  for (let i = 0; i < 4; i++) {
    const y = rise * (i + 1),
      // Krawędzie zgrane z siatką nawigacji 0,5 m: na drugim stopniu mieści się kapsuła wroga.
      a = z0 + tier * i - (i === 1 ? 0.1 : 0),
      b = i === 3 ? 3.75 : z0 + tier * (i + 1) - (i === 0 ? 0.1 : 0);
    k.solid(
      // Drugi stopień biegnie przez całą szerokość: spocznik ramp, z którego wróg wchodzi między rzędy.
      {
        minX: i === 1 ? x0 : x0 + aisle,
        maxX: i === 1 ? x1 : x1 - aisle,
        minZ: a,
        maxZ: b,
      },
      0,
      y,
      'tv_studio_floor',
      { walkable: true },
    );
    box(
      k,
      (x0 + x1) / 2,
      y - 0.035,
      a - 0.012,
      x1 - x0 - 2 * aisle,
      0.05,
      0.03,
      i % 2 ? 'neon_blue' : 'neon_amber',
      { walkable: false },
    );
    // Środkowy stopień bez siedzisk: przejście ≥ 1 m między rzędami.
    if (i === 0 || i === 2)
      for (const x of [-6.7, -3.3]) {
        const z = a + (i ? 0.66 : 0.35);
        k.deco('tv_seat_row', x, y, z, Math.PI);
        hull(k, x, y, z, 3.28, 0.63, 0.58, { bullets: false });
        hull(k, x, y + 0.63, z + 0.21, 3.12, 0.48, 0.22, { bullets: false });
      }
    // Schodkowa obudowa boków.
    for (const x of [x0 - 0.06, x1 + 0.06])
      box(
        k,
        x,
        (y + 0.75) / 2,
        (a + b) / 2,
        0.12,
        y + 0.75,
        b - a,
        'off_wood_slat_wall',
        { walkable: false },
      );
  }
  const landing = [z0 + tier - 0.1, z0 + tier * 2];
  const top = z0 + tier * 3 + 0.3;
  for (const x of [x0 + aisle / 2, x1 - aisle / 2]) {
    k.ramp(vec(x, 0, -1.9), vec(x, rise * 2, landing[0]), aisle, 'tv_carpet');
    k.ramp(
      vec(x, rise * 2, landing[1]),
      vec(x, rise * 4, top),
      aisle,
      'tv_carpet',
    );
    k.solid(
      { minX: x - aisle / 2, maxX: x + aisle / 2, minZ: top, maxZ: 3.75 },
      0,
      rise * 4,
      'tv_studio_floor',
      { walkable: true },
    );
  }
}

/** Plan „Wieczoru z prezesem”: makieta panoramy, kanapa i barek z zapasem. */
function talkShow(k) {
  k.deco('tv_skyline_flat', -17.35, 0, -7, Q);
  hull(k, -17.3, 0, -7, 0.5, 3.84, 6.7);
  deck(
    k,
    { minX: -16.7, maxX: -11.4, minZ: -9.9, maxZ: -4.1 },
    0.02,
    'tv_carpet',
    0.02,
  );
  prop(k, 'res_luxury_sofa_l', -15.3, -7.9, 0.02, 1);
  prop(k, 'res_lounge_armchair', -14.6, -4.9, 0.02, 2);
  prop(k, 'res_coffee_table_marble', -12.9, -7.6, 0.02, 1);
  prop(k, 'res_arc_floor_lamp', -16, -4.6, 0.02);
  prop(k, 'res_foyer_console', -14.2, -10.3, 0, 0);
  box(k, -14.2, 0.42, -10.06, 1.7, 0.05, 0.05, 'light_panel', {
    walkable: false,
  });
}

export function studio(k) {
  const screens = [];
  for (const [id, x, w, h] of [
    ['west', -9.75, 5.5, 2.75],
    ['centre', -3, 7.3, 3.65],
    ['east', 3.75, 5.5, 2.75],
  ]) {
    frame(k, x, 3.28, -18.8, w, h);
    screens.push({ id, position: vec(x, 3.28, -18.8), size: { w, h }, yaw: 0 });
    box(k, x, 0.68, -18.84, w, 0.18, 0.17, 'neon_amber');
    for (const side of [-1, 1])
      box(k, x + side * w * 0.41, 0.57, -18.68, 0.14, 1.14, 0.15, 'metal');
  }
  // Krąg planu, łukowy stół i pierścień lamp w osi środkowego ekranu.
  k.deco('tv_stage_disc', -3, 0, -13.6);
  k.deco('tv_anchor_desk', -3, 0.03, -14.2, Math.PI);
  k.deco('tv_halo', -3, 4.55, -13.2);
  for (const dx of [-2.26, 2.26])
    for (const dz of [-2.26, 2.26])
      box(k, -3 + dx, 6.09, -13.2 + dz, 0.12, 0.44, 0.12, 'metal', overhead);
  bleachers(k);
  talkShow(k);
  // Zielony horyzont pogody i żuraw nad widownią.
  k.deco('tv_green_screen', 7.72, 0, -8, -Q, 0.74);
  hull(k, 7.7, 0, -8, 0.16, 2.46, 2.7);
  for (const [x, z, yaw] of [
    [4.7, -9.6, 1.1],
    [4.9, -6.2, 2],
    [-7.9, -9.7, 2.4],
    [2.1, -10, -2.5],
  ]) {
    k.deco('tv_spotlight', x, 0, z, yaw);
    hull(k, x, 0, z, 0.6, 2.4, 0.6);
  }
  k.deco('tv_crane', 4.3, 0, -3.4, -2.4);
  prop(k, 'tv_monitor_cart', -6.2, -8.6, 0, 2);
  curtains(k, [
    [-17.74, -15.2, 1],
    [-17.74, -0.6, 1],
    [7.74, -15.6, -1],
  ]);
  camera(k, -9.6, -4.45, -0.48);
  camera(k, 0.65, -6.7, 0.36);
  camera(k, -3, -9.3, 0);
  for (const z of [-7.4, -2.6, 1.6]) truss(k, z);
  for (const [x, z] of [
    [-12.4, -1.2],
    [2.7, 1.9],
  ])
    prop(k, 'wh_weapon_case_stack', x, z);
  k.light(-3, 3.7, -12, COLOR.warm, 78, 13, { priority: 7, groundGlow: false });
  k.light(-12.8, 3.4, -15.2, COLOR.blue, 46, 11, { groundGlow: false });
  k.light(4.6, 3.4, -15.2, COLOR.violet, 54, 11, { groundGlow: false });
  k.light(-14, 2.9, -6.2, COLOR.amber, 44, 9, { priority: 2 });
  k.light(-5, 4.2, -2.6, COLOR.warm, 62, 14, {
    priority: 3,
    groundGlow: false,
  });
  k.light(5, 2.9, -8, COLOR.warm, 44, 8, { groundGlow: false, priority: 2 });
  // Podgląd emisji na tylnej ścianie: tło za operatorem nie znika w czerni.
  plaque(k, 'live', -4.4, 3.4, 3.7, 4.4, 2.2, 2);
  for (const [x, yaw] of [
    [-6.85, 0.2],
    [0.85, -0.2],
  ])
    prop(k, 'dc_speaker', x, -18, 0, 0, { rotation: vec(0, yaw, 0), walkable: false });
  for (const x of [-4.6, -1.4]) prop(k, 'off_office_chair', x, -15.9);
  return screens;
}

export function technical(k) {
  // Dwa szeregi szaf tworzą podejście do matrycy transmisyjnej.
  for (const x of [9.6, 16.9])
    for (const z of [-17, -14.9, -11.8, -9.7])
      prop(k, 'off_office_server_rack', x, z, 0, x < 13 ? 1 : -1);
  prop(k, 'lab_mainframe_console', 13, -18.12);
  // Koryta kabli nad szeregami szaf i skrzynki zasilania przy matrycy.
  for (const x of [9.6, 16.9])
    deco(k, 'fus_overhead_cable_tray', x, 2.95, -13.35, Q);
  for (const x of [9.6, 17]) prop(k, 'fus_junction_box', x, -18.45);
  k.light(13, 1.4, -17.2, COLOR.green, 16, 6);
  // Panele techniczne zamiast tynku i zielone listwy statusu między szafami.
  for (const [x, z, w, d] of [
    [17.96, -13, 0.08, 11.7],
    [8.24, -15.65, 0.08, 6.4],
    [8.24, -8.4, 0.08, 2.3],
    [13.1, -18.96, 9.6, 0.08],
  ])
    box(k, x, 1.94, z, w, 3.86, d, 'x51_wall', { walkable: false });
  for (const x of [8.31, 17.89])
    for (const z of [-16, -13.35])
      box(k, x, 1.5, z, 0.05, 2.6, 0.07, 'neon_green', { walkable: false });
  box(k, 17.89, 1.5, -10.75, 0.05, 2.6, 0.07, 'neon_green', {
    walkable: false,
  });
  deco(k, 'trm_notice_board', 17.9, 1.3, -8, -Q);
  const position = vec(13, 1.86, -18.6);
  frame(k, 13, 1.86, -18.6, 1.65, 0.83);
  k.decal('tv_patch', 13, 1.86, -18.6, 1.65, 0.83, 0, 'wall', 1);
  plaque(k, 'server', 13, 2.97, -18.84, 4.2, 1.05);
  // Reżyserka widzi plan przez długi pas szkła. Konsola ma suwaki i podgląd audio.
  for (const z of [-2.9, -0.37]) prop(k, 'res_recording_console', 8.86, z, 0, 1);
  prop(k, 'off_office_chair', 10.35, -0.6, 0, -1);
  prop(k, 'res_security_console', 16.9, -2.1, 0, -1);
  plaque(k, 'control', 13.05, 2.5, -6.66, 4, 1);
  // Rząd wydawcy pod tylną ścianą i wygłuszenie, które oddziela salę od korytarza.
  prop(k, 'mtr_control_desk', 12.1, 2.85, 0, 2);
  prop(k, 'off_office_chair', 12.1, 1.75, 0, 0);
  for (const x of [9.4, 12.1])
    deco(k, 'off_acoustic_wall_panel', x, 0.75, 3.92, Math.PI);
  deco(k, 'off_acoustic_wall_panel', 9.6, 0.75, -6.92);
  // Podgląd programu nad konsolami i pasy wygłuszenia przy wejściu wydawcy.
  deco(k, 'res_cctv_monitor_wall', 17.83, 1.25, 1.88, -Q, 0.75);
  deco(k, 'off_acoustic_wall_panel', 16.25, 0.75, -6.92);
  deco(k, 'res_cctv_monitor_wall', 17.83, 1.25, -5.55, -Q, 0.7);
  prop(k, 'res_cctv_monitor_wall', 17.83, -2.1, 1.43, -1);
  // Stosy waliz transportowych, otwarte regały i stanowisko wydania.
  for (const [x, z, q] of [
    [10.2, 17.55, 0],
    [12.15, 17.55, 0],
    [16.8, 13, 1],
    [16.8, 14.75, 1],
    [10.45, 11.25, 1],
  ])
    prop(k, 'wh_weapon_case_stack', x, z, 0, q);
  for (const x of [14.2, 16.4]) prop(k, 'res_decor_shelf', x, 18.7, 0, 2);
  // Garderoba programu: wieszaki z kostiumami, szafki ekipy i wózek sprzętowy.
  prop(k, 'mall_clothes_rack', 8.58, 13.3, 0, 1);
  prop(k, 'mall_clothes_rack_amber', 8.58, 17.0, 0, 1);
  prop(k, 'lab_locker_bank', 17.64, 8.1, 0, -1);
  prop(k, 'bw_stn_luggage_cart', 14, 15.6, 0, 0.5);
  prop(k, 'blk_desk', 11.3, 4.85);
  // Plakaty nad stanowiskiem wydania oraz kuframi ekipy.
  show(k, 'quiz', 10.35, 2.42, 4.4, 0, 1.8);
  show(k, 'morning', 12.2, 2.42, 4.4, 0, 1.8);
  show(k, 'weather', 17.77, 2.42, 13.9, -1, 1.8);
  plaque(k, 'store', 13, 2.84, 18.84, 4.1, 1.025, 2);
  // Skład dekoracji: regał z rekwizytami na środku, sprzęt z planu, lamperia i pola odkładcze.
  prop(k, 'trm_parcel_shelf', 12.9, 13.15);
  prop(k, 'trm_parcel_shelf_b', 12.9, 12.5, 0, 2);
  prop(k, 'trm_parcel_shelf', 17.66, 10.75, 0, -1);
  prop(k, 'tv_monitor_cart', 8.8, 11.2, 0, 1);
  prop(k, 'tv_spotlight', 9.05, 6.35);
  prop(k, 'dc_flight_case', 16.9, 16.75, 0, 1);
  deco(k, 'lux_paint_cans', 11.1, 0, 12.9, 0.3);
  deco(k, 'trm_floor_frame', 14, 0.004, 15.6);
  deco(k, 'trm_floor_frame', 14.6, 0.004, 8.4);
  k.deco('lux_scaffold', 14.6, 0, 8.4);
  for (const x of [13.61, 15.59])
    hull(k, x, 0, 8.4, 0.08, 2.22, 0.86, { bullets: false });
  hull(k, 14.6, 1.12, 8.4, 2, 0.12, 0.86, { bullets: false });
  for (const [x, z, w, d] of [
    [17.965, 11.6, 0.07, 14.7],
    [8.235, 5.6, 0.07, 2.7],
    [8.235, 14.45, 0.07, 8.8],
    [13.1, 18.965, 9.6, 0.07],
  ]) {
    box(k, x, 0.62, z, w, 1.24, d, 'tv_backstage_wall', { walkable: false });
    box(k, x, 1.27, z, w + 0.03, 0.06, d + (d < 1 ? 0.03 : 0), 'hivis', {
      walkable: false,
    });
  }
  for (const z of [-14.1, -9.1, -2, 7.2, 14.4]) {
    box(k, 13, 3.8, z, 4.9, 0.18, 0.32, 'machine', overhead);
    box(k, 13, 3.69, z, 4.65, 0.038, 0.23, 'light_panel', overhead);
    k.light(13, 2.5, z, COLOR.warm, z < -7 ? 30 : z > 4 ? 38 : 52, 11);
  }
  return { position, size: vec(1.75, 0.96, 0.18) };
}
