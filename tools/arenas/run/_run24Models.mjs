// Luksusowy kompleks mieszkalny (run24): modele z prostych brył. Przód w +Z.
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const M = 'metal',
  D = 'brk_dark',
  W = 'wood',
  P = 'plastic',
  R = 'rubber',
  T = 'trim',
  F = 'fabric',
  A = 'neon_amber',
  V = 'neon_violet',
  BL = 'neon_blue',
  GR = 'neon_green',
  LW = 'light_white',
  GL = 'glass_clear',
  C = 'pst_cardboard',
  WH = 'blk_white';
const make = (name, fn) => () => {
  const k = kit();
  fn(k);
  return k.finish(name);
};
const PI = Math.PI;

function treadmill(k) {
  k.span(D, -0.4, 0.4, 0, 0.2, -0.9, 0.9);
  k.span(R, -0.32, 0.32, 0.2, 0.23, -0.85, 0.75);
  for (const x of [-0.36, 0.36])
    k.box(M, x, 0.75, -0.85, 0.05, 1.1, 0.05, { rx: -0.15 });
  k.span(D, -0.4, 0.4, 1.25, 1.35, -1.0, -0.75);
  k.box(BL, 0, 1.36, -0.88, 0.3, 0.01, 0.15, { rx: -0.4 });
  for (const x of [-0.36, 0.36])
    k.span(M, x - 0.025, x + 0.025, 1.0, 1.04, -0.85, -0.3);
}
function weightBench(k) {
  k.span(F, -0.15, 0.15, 0.45, 0.55, -0.7, 0.6);
  k.span(M, -0.05, 0.05, 0, 0.45, -0.5, -0.4);
  k.span(M, -0.05, 0.05, 0, 0.45, 0.4, 0.5);
  for (const x of [-0.5, 0.5])
    k.span(M, x - 0.03, x + 0.03, 0, 1.15, -0.75, -0.69);
  k.cyl(M, 0, 1.05, -0.72, 0.015, 1.6, { rz: PI / 2 }, 8);
  for (const x of [-0.7, 0.7])
    k.cyl(D, x, 1.05, -0.72, 0.18, 0.06, { rz: PI / 2 }, 16);
}
function dumbbellRack(k) {
  k.span(M, -0.9, 0.9, 0, 0.05, -0.25, 0.25);
  for (const x of [-0.85, 0.85])
    k.span(M, x - 0.03, x + 0.03, 0, 0.8, -0.2, 0.2);
  for (const [y, z] of [
    [0.45, 0.05],
    [0.75, -0.08],
  ]) {
    k.span(M, -0.88, 0.88, y - 0.02, y, z - 0.12, z + 0.12);
    for (let i = 0; i < 6; i++) {
      const x = -0.7 + i * 0.28,
        r = 0.05 + i * 0.008;
      k.cyl(D, x - 0.06, y + r, z, r, 0.05, { rz: PI / 2 }, 10);
      k.cyl(D, x + 0.06, y + r, z, r, 0.05, { rz: PI / 2 }, 10);
      k.cyl(M, x, y + r, z, 0.015, 0.12, { rz: PI / 2 }, 6);
    }
  }
}
function rower(k) {
  k.span(D, -0.12, 0.12, 0, 0.12, -1.0, 1.0);
  k.cyl(D, 0, 0.35, -0.9, 0.3, 0.12, { rz: PI / 2 }, 18);
  k.span(F, -0.18, 0.18, 0.3, 0.38, -0.1, 0.25);
  k.span(M, -0.28, 0.28, 0.05, 0.1, -0.7, -0.6);
  k.box(GR, 0, 0.75, -0.8, 0.18, 0.12, 0.02, { rx: -0.5 });
  k.box(M, 0, 0.55, -0.82, 0.04, 0.4, 0.04);
}
function ladder(k) {
  for (const x of [-0.25, 0.25])
    k.box(M, x, 0.9, -0.3, 0.05, 1.9, 0.05, { rx: 0.2 });
  for (const x of [-0.25, 0.25])
    k.box(M, x, 0.9, 0.3, 0.05, 1.9, 0.05, { rx: -0.2 });
  for (let i = 0; i < 5; i++)
    k.box(M, 0, 0.3 + i * 0.35, -0.25 + i * 0.065, 0.5, 0.03, 0.1);
  k.span(P, -0.27, 0.27, 1.8, 1.86, -0.15, 0.15);
}
function scaffold(k) {
  for (const x of [-1, 1])
    for (const z of [-0.4, 0.4])
      k.span(M, x - 0.03, x + 0.03, 0, 2.2, z - 0.03, z + 0.03);
  for (const y of [0.1, 1.1, 2.2])
    for (const z of [-0.4, 0.4])
      k.span(M, -1, 1, y - 0.02, y + 0.02, z - 0.02, z + 0.02);
  k.span(W, -1, 1, 1.1, 1.15, -0.42, 0.42);
  k.box(M, 0, 0.6, 0.4, 2, 0.04, 0.04, { rz: 0.5 });
  k.cyl('blk_violet', -0.5, 1.28, 0.1, 0.12, 0.26, {}, 12);
}
function paintCans(k) {
  const spots = [
    [0, 0, 0.14],
    [0.32, 0.05, 0.12],
    [0.1, 0.3, 0.12],
    [-0.25, 0.2, 0.1],
  ];
  for (const [x, z, r] of spots) {
    k.cyl(WH, x, r * 1.25, z, r, r * 2.5, {}, 12);
    k.cyl('blk_violet', x, r * 2.5 + 0.004, z, r * 0.9, 0.008, {}, 12);
  }
  k.box(W, -0.5, 0.01, -0.2, 0.25, 0.02, 0.05, { ry: 0.6 });
}
function plasticSheet(k) {
  k.span(M, -1.5, 1.5, 2.9, 2.95, -0.03, 0.03);
  k.box(GL, 0, 1.45, 0, 3, 2.9, 0.01);
}
function meal(k) {
  for (const [x, z] of [
    [-0.4, 0],
    [0.4, 0.05],
  ]) {
    k.cyl(WH, x, 0.01, z, 0.14, 0.02, {}, 18);
    k.cyl('blk_green', x + 0.02, 0.03, z, 0.08, 0.03, {}, 12);
  }
  k.cyl(GL, -0.2, 0.08, -0.22, 0.035, 0.16, {}, 10);
  k.cyl('pst_glass_green', 0.15, 0.13, -0.25, 0.04, 0.26, {}, 10);
  k.box(M, -0.62, 0.005, 0, 0.02, 0.005, 0.18);
  k.box(M, 0.15, 0.005, 0.18, 0.18, 0.005, 0.02, { ry: 0.9 });
}
function suitcase(k) {
  k.span(D, -0.35, 0.35, 0, 0.12, -0.25, 0.25);
  k.box(D, 0, 0.3, -0.3, 0.7, 0.5, 0.08, { rx: -0.35 });
  for (let i = 0; i < 4; i++)
    k.box(
      i % 2 ? F : 'blk_fabric',
      -0.2 + i * 0.13,
      0.14,
      0.05 - i * 0.04,
      0.2,
      0.06,
      0.3,
      { ry: i * 0.4 },
    );
  k.box(F, 0.6, 0.02, 0.2, 0.45, 0.03, 0.35, { ry: 0.5 });
}
function smartLock(k) {
  k.span(D, -0.09, 0.09, 1.0, 1.4, -0.03, 0);
  k.box(A, 0, 1.3, 0.003, 0.1, 0.06, 0.004);
  k.box(LW, 0, 1.12, 0.003, 0.08, 0.1, 0.004);
}
function windowSeat(k) {
  k.span(W, -1.4, 1.4, 0, 0.45, -0.3, 0.3);
  k.span(F, -1.35, 1.35, 0.45, 0.55, -0.28, 0.28);
  for (let i = 0; i < 3; i++)
    k.box(F, -0.9 + i * 0.9, 0.7, -0.2, 0.4, 0.3, 0.12, { rz: 0.1 * i });
}
function holoScreen(k, glow) {
  k.span(M, -0.04, 0.04, 0, 1.2, -0.04, 0.04);
  k.span(D, -0.5, 0.5, 0, 0.04, -0.3, 0.3);
  k.box(glow, 0, 1.6, 0, 1.4, 0.8, 0.01);
  k.span(M, -0.72, 0.72, 1.19, 1.22, -0.02, 0.02);
}
function billiard(k) {
  k.span(W, -1.3, 1.3, 0.7, 0.85, -0.7, 0.7);
  k.span('blk_green', -1.18, 1.18, 0.85, 0.86, -0.58, 0.58);
  for (const x of [-1.1, 1.1])
    for (const z of [-0.5, 0.5])
      k.span(W, x - 0.08, x + 0.08, 0, 0.7, z - 0.08, z + 0.08);
  const balls = [
    [0.5, 0],
    [0.56, 0.04],
    [0.56, -0.04],
    [0.62, 0.08],
    [0.62, 0],
    [-0.6, 0.1],
  ];
  balls.forEach(([x, z], i) =>
    k.cyl(i === 5 ? WH : [A, V, BL, GR, D][i], x, 0.89, z, 0.028, 0.05, {}, 10),
  );
  k.box(W, -0.2, 0.88, 0.3, 1.4, 0.02, 0.02, { ry: 0.3 });
}
function deskTerminal(k) {
  k.span(T, -0.6, 0.6, 0, 1.05, -0.3, 0.3);
  k.box(D, 0, 1.3, -0.1, 0.5, 0.35, 0.04, { rx: -0.3 });
  k.box(BL, 0, 1.3, -0.075, 0.44, 0.29, 0.005, { rx: -0.3 });
}
function boxes(k) {
  const spots = [
    [0, 0, 0, 0.6, 0.45, 0.45],
    [0.55, 0, 0.1, 0.5, 0.4, 0.4],
    [0.2, 0.45, 0.05, 0.5, 0.35, 0.4],
    [-0.5, 0, -0.1, 0.45, 0.3, 0.35],
  ];
  for (const [x, y, z, w, h, d] of spots)
    k.box(C, x, y + h / 2, z, w, h, d, { ry: x * 0.4 });
}

export const models = {
  lux_treadmill: make('lux_treadmill', treadmill),
  lux_weight_bench: make('lux_weight_bench', weightBench),
  lux_dumbbell_rack: make('lux_dumbbell_rack', dumbbellRack),
  lux_rower: make('lux_rower', rower),
  lux_ladder: make('lux_ladder', ladder),
  lux_scaffold: make('lux_scaffold', scaffold),
  lux_paint_cans: make('lux_paint_cans', paintCans),
  lux_plastic_sheet: make('lux_plastic_sheet', plasticSheet),
  lux_meal: make('lux_meal', meal),
  lux_suitcase: make('lux_suitcase', suitcase),
  lux_smart_lock: make('lux_smart_lock', smartLock),
  lux_window_seat: make('lux_window_seat', windowSeat),
  lux_holo_screen: make('lux_holo_screen', (k) => holoScreen(k, BL)),
  lux_holo_screen_violet: make('lux_holo_screen_violet', (k) =>
    holoScreen(k, V),
  ),
  lux_billiard: make('lux_billiard', billiard),
  lux_desk_terminal: make('lux_desk_terminal', deskTerminal),
  lux_boxes: make('lux_boxes', boxes),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(models);
