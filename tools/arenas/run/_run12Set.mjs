import { box, deco, prop } from './_run3Kit.mjs';
import { COLOR, vec } from './_runKit.mjs';

const Q = Math.PI / 2;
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
    [7.77, 14.4, -1],
  ]) {
    plaque(k, 'live', x, 3.35, z, 5.1, 2.55, turn);
  }
  for (const [x, z, q] of [
    [-14.8, 13.6, 1],
    [4.4, 15.2, 2],
  ])
    prop(k, 'off_lounge_sofa', x, z, 0, q);
  prop(k, 'res_coffee_table_marble', -12.65, 13.6, 0, 1);
  prop(k, 'off_office_planter', 4.5, 12);
  prop(k, 'off_office_planter', -14.8, 7.3);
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
  for (const [x, z, color] of [
    [-9, 5.4, COLOR.amber],
    [-13, 11.3, COLOR.warm],
    [3, 14.25, COLOR.blue],
  ])
    k.light(x, 5.7, z, color, 26, 13);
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
    box(k, ...p(u, y, v), w, h, d, m, { rotation: vec(0, yaw, 0) });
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
  // Stół kotwiczony w osi środkowego ekranu, z dwiema skośnymi burtami.
  box(k, -3, 0.5, -14.5, 4.25, 1, 1.13, 'off_wood_slat_wall');
  box(k, -3, 1.07, -14.5, 4.48, 0.14, 1.28, 'res_nero_marble');
  plaque(k, 'ident', -3, 0.57, -13.8, 2.35, 0.59);
  for (const side of [-1, 1]) {
    const rotation = vec(0, side * 0.34, 0);
    box(k, -3 + side * 2.85, 0.5, -14.78, 1.63, 1, 1, 'off_wood_slat_wall', {
      rotation,
    });
    box(
      k,
      -3 + side * 2.85,
      1.07,
      -14.78,
      1.63,
      0.14,
      1.11,
      'res_nero_marble',
      { rotation },
    );
  }
  box(k, -3, 1.16, -14.5, 0.38, 0.025, 0.27, 'plaster', {
    rotation: vec(0, 0.15, 0),
  });
  camera(k, -9.6, -4.45, -0.48);
  camera(k, 0.65, -6.7, 0.36);
  camera(k, -3, -9.3, 0);
  for (const z of [-14, -6, 1.4]) truss(k, z);
  for (const z of [-15.3, -10.7, -6.1, -1.5]) {
    box(k, -17.79, 2.7, z, 0.36, 5.4, 3.8, 'off_wood_slat_wall');
    box(k, -17.58, 2.7, z - 1.74, 0.045, 5.2, 0.065, 'neon_blue');
  }
  for (const x of [-13.7, 3.8]) prop(k, 'wh_weapon_case_stack', x, -3.3);
  for (const [x, z, col] of [
    [-9, -14, COLOR.blue],
    [3, -14, COLOR.blue],
    [-3, -14, COLOR.warm],
    [-9, -6, COLOR.amber],
    [3, -6, COLOR.warm],
  ])
    k.light(x, 4.35, z, col, 32, 14);
  // Podgląd emisji na tylnej ścianie: tło za operatorem nie znika w czerni.
  plaque(k, 'live', -8, 3.1, 3.7, 4.4, 2.2, 2);
  // Kolumny odsłuchowe po bokach planu i krzesło drugiego prowadzącego.
  for (const [x, yaw] of [[-14.2, 0.45], [7.3, -0.45]]) prop(k, 'dc_speaker', x, -16.5, 0, 0, { rotation: vec(0, yaw, 0) });
  prop(k, 'off_office_chair', -4.7, -15.7, 0, 0);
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
  for (const x of [9.6, 16.4]) prop(k, 'fus_junction_box', x, -18.45);
  k.light(13, 1.4, -17.2, COLOR.green, 16, 6);
  const position = vec(13, 1.86, -18.6);
  frame(k, 13, 1.86, -18.6, 1.65, 0.83);
  k.decal('tv_patch', 13, 1.86, -18.6, 1.65, 0.83, 0, 'wall', 1);
  plaque(k, 'server', 13, 2.97, -18.84, 4.2, 1.05);
  // Reżyserka widzi plan przez długi pas szkła. Konsola ma suwaki i podgląd audio.
  for (const z of [-2.9, -0.37]) prop(k, 'res_recording_console', 9.4, z, 0, 1);
  prop(k, 'off_office_chair', 10.35, -0.6, 0, -1);
  prop(k, 'res_security_console', 16.9, -2.1, 0, -1);
  plaque(k, 'control', 13.05, 2.5, -6.66, 4, 1);
  // Rząd wydawcy pod tylną ścianą i wygłuszenie, które oddziela salę od korytarza.
  prop(k, 'off_executive_desk', 12.1, 2.85, 0, 0);
  prop(k, 'off_office_chair', 12.1, 1.75, 0, 0);
  for (const x of [9.4, 12.1])
    deco(k, 'off_acoustic_wall_panel', x, 0.75, 3.92, Math.PI);
  deco(k, 'off_acoustic_wall_panel', 9.6, 0.75, -6.92);
  deco(k, 'res_cctv_monitor_wall', 17.83, 0.35, -5.55, -Q, 0.7);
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
  deco(k, 'off_acoustic_wall_panel', 17.74, 0.7, 11, -Q);
  prop(k, 'off_executive_desk', 11.3, 5.4);
  plaque(k, 'store', 13, 2.84, 18.84, 4.1, 1.025, 2);
  for (const z of [-14.1, -9.1, -2, 7.2, 14.4]) {
    box(k, 13, 3.8, z, 4.9, 0.18, 0.32, 'machine', overhead);
    box(k, 13, 3.69, z, 4.65, 0.038, 0.23, 'light_panel', overhead);
    k.light(
      13,
      2.9,
      z,
      z < -7 ? COLOR.green : COLOR.warm,
      z < -7 ? 30 : 22,
      11,
    );
  }
  return { position, size: vec(1.75, 0.96, 0.18) };
}
