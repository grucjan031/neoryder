// Blok przy Kwiatowej: zamknięte bryły. Meble przodem w +Z, tyłem na min Z.
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const W = 'blk_white', D = 'brk_dark', M = 'metal', O = 'wood',
  F = 'blk_fabric', G = 'blk_green', V = 'blk_violet', B = 'neon_blue', A = 'neon_amber';
const make = (name, fn) => { const k = kit(); fn(k); return k.finish(name); };
function legs(k, w, d, h, material = M) {
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2])
    k.box(material, x, h / 2, z, 0.06, h, 0.06);
}
function screen(k, x, y, z, w, h, broken = false) {
  k.box(D, x, y, z, w, h, 0.07);
  k.box(broken ? D : B, x, y, z + 0.039, w - 0.07, h - 0.07, 0.012);
  for (let i = 0; i < 4; i++)
    k.box(broken ? 'trim' : 'light_white', x - w * 0.25 + i * w * 0.12, y + h * 0.12 - i * 0.04, z + 0.049, broken ? 0.025 : w * 0.18, h * 0.34, 0.008, { rz: broken ? 0.4 + i * 0.3 : Math.PI / 2 });
}
function bed(k, material = F) {
  legs(k, 1.25, 1.8, 0.2);
  k.box(O, 0, 0.25, 0, 1.45, 0.16, 2);
  k.box(W, 0, 0.39, 0, 1.38, 0.19, 1.93);
  k.box(material, 0, 0.5, 0.25, 1.39, 0.07, 1.4);
  k.box(W, 0, 0.54, -0.65, 1.03, 0.14, 0.38);
  k.box(O, 0, 0.55, -1.02, 1.5, 0.8, 0.09);
}
function kitchen(k, smart = false) {
  const c = smart ? W : O;
  k.box(D, 0, 0.06, 0, 2.4, 0.12, 0.58);
  k.box(c, 0, 0.47, 0, 2.4, 0.7, 0.6);
  k.box(W, 0, 0.86, 0, 2.46, 0.08, 0.65);
  for (const x of [-0.8, 0, 0.8]) {
    k.box(D, x, 0.46, 0.307, 0.012, 0.64, 0.012);
    k.box(M, x + 0.25, 0.71, 0.33, 0.23, 0.035, 0.04);
  }
  k.box(D, 0.65, 0.906, 0, 0.68, 0.015, 0.46);
  for (const x of [0.48, 0.84]) k.cyl(M, x, 0.918, 0, 0.12, 0.012);
  k.box(M, -0.6, 0.909, 0, 0.64, 0.018, 0.42);
  k.box(D, -0.6, 0.92, 0, 0.51, 0.018, 0.3);
  k.cyl(M, -0.6, 1.04, -0.23, 0.025, 0.3);
  k.box(M, -0.6, 1.18, -0.16, 0.05, 0.05, 0.19);
  k.box(W, -0.97, 0.99, 0.1, 0.19, 0.18, 0.18);
}

export const models = {
  blk_side_table: () => make('blk_side_table', k => { legs(k, .72, .52, .48); k.box(O, 0, .515, 0, .9, .07, .7); }),
  blk_rug_mat: () => make('blk_rug_mat', k => k.box('blk_rug', 0, .006, 0, 2.4, .012, 1.9)),
  blk_door_torn: () => make('blk_door_torn', k => {
    k.box(O, 0, 0.042, 0, 1.78, 0.084, 2.18);
    k.box(D, 0, 0.088, 0, 1.55, 0.012, 1.92);
    k.box(O, 0, 0.098, 0, 1.49, 0.012, 1.86);
    k.box(M, 0.61, 0.13, 0.24, 0.24, 0.05, 0.05);
    for (const z of [-0.72, 0.68]) k.box(M, -0.9, 0.065, z, 0.12, 0.07, 0.18);
    for (let i = 0; i < 8; i++) k.box(O, -0.89 + i * 0.1, 0.04, -1.1 - (i % 3) * 0.04, 0.065, 0.065, 0.2);
  }),
  blk_desk: () => make('blk_desk', k => {
    legs(k, 1.5, 0.55, 0.72); k.box(O, 0, 0.76, 0, 1.7, 0.08, 0.75);
    for (const x of [-0.42, 0.42]) { k.box(M, x, 0.94, -0.18, 0.05, 0.3, 0.05); screen(k, x, 1.19, -0.24, 0.77, 0.45, x > 0); }
    k.box(D, -0.15, 0.817, 0.17, 0.62, 0.035, 0.23);
    for (let i = 0; i < 10; i++) k.box(B, -0.4 + i * 0.052, 0.84, 0.17, 0.033, 0.008, 0.13);
    k.box(D, 0.62, 0.36, -0.08, 0.29, 0.72, 0.51);
    k.box(B, 0.62, 0.38, 0.181, 0.2, 0.5, 0.012);
    k.box(D, 0.3, 0.841, 0.2, 0.12, 0.04, 0.16);
  }),
  blk_gaming_chair: () => make('blk_gaming_chair', k => {
    k.cyl(M, 0, 0.25, 0, 0.055, 0.4);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      k.box(D, Math.sin(a) * 0.17, 0.085, Math.cos(a) * 0.17, 0.08, 0.07, 0.37, { ry: a });
      k.cyl(D, Math.sin(a) * 0.31, 0.055, Math.cos(a) * 0.31, 0.055, 0.06, { rx: Math.PI / 2 }, 8);
    }
    k.box(D, 0, 0.5, 0, 0.6, 0.14, 0.6);
    k.box(F, 0, 0.56, 0, 0.48, 0.08, 0.48);
    k.box(D, 0, 0.97, -0.24, 0.6, 0.93, 0.16);
    k.box(B, 0, 1.08, -0.149, 0.42, 0.56, 0.025);
    for (const x of [-0.34, 0.34]) { k.box(M, x, 0.65, 0, 0.035, 0.25, 0.04); k.box(D, x, 0.77, 0, 0.1, 0.07, 0.42); }
  }),
  blk_sofa: () => make('blk_sofa', k => {
    legs(k, 1.8, 0.62, 0.18, O);
    k.box(F, 0, 0.36, 0, 2.1, 0.38, 0.83);
    k.box(F, 0, 0.76, -0.36, 2.1, 0.65, 0.22);
    for (const x of [-0.98, 0.98]) k.box(F, x, 0.62, 0, 0.22, 0.44, 0.85);
    for (const x of [-0.47, 0.47]) k.box(W, x, 0.57, 0.02, 0.83, 0.13, 0.65);
    k.box('blk_rug', 0.35, 0.65, 0.05, 0.72, 0.035, 0.7);
    k.box('blk_rug', 0.35, 0.48, 0.395, 0.72, 0.35, 0.025);
  }),
  blk_wall_unit: () => make('blk_wall_unit', k => {
    k.box(O, 0, 0.09, 0, 2.5, 0.18, 0.5);
    k.box(O, 0, 1.08, -0.23, 2.5, 1.98, 0.08);
    for (const x of [-1.22, -0.45, 0.45, 1.22]) k.box(O, x, 1.1, 0, 0.07, 1.98, 0.52);
    for (const y of [0.35, 0.95, 1.5, 2.06]) k.box(O, 0, y, 0, 2.5, 0.06, 0.52);
    screen(k, 0, 1.2, 0.04, 0.8, 0.45, true);
    for (let i = 0; i < 7; i++) k.box(i % 2 ? G : V, -1.1 + i * 0.08, 0.6, 0.05, 0.055, 0.42 - (i % 3) * 0.04, 0.23);
    k.cyl(W, 0.83, 1.68, 0.06, 0.12, 0.3, {}, 12, 0.07);
    k.box(A, 0, 2.02, 0.275, 1.6, 0.014, 0.014);
  }),
  blk_bed: () => make('blk_bed', k => bed(k)),
  blk_bunk: () => make('blk_bunk', k => {
    for (const x of [-0.55, 0.55]) for (const z of [-1, 1]) k.box(W, x, 1.05, z, 0.075, 2.1, 0.075);
    for (const y of [0.35, 1.5]) {
      k.box(W, 0, y, 0, 1.16, 0.12, 2.1); k.box(V, 0, y + 0.13, 0, 1.04, 0.16, 1.94);
      k.box(G, 0, y + 0.26, -0.66, 0.66, 0.1, 0.37);
    }
    for (const x of [-0.55, 0.55]) k.box(W, x, 1.89, -0.12, 0.06, 0.07, 1.72);
    for (const x of [0.06, 0.5]) k.box(W, x, 0.85, 1.06, 0.045, 1.7, 0.045);
    for (let i = 0; i < 5; i++) k.box(M, 0.28, 0.22 + i * 0.3, 1.06, 0.45, 0.04, 0.06);
  }),
  blk_sleep_pod: () => make('blk_sleep_pod', k => {
    bed(k, V);
    for (const x of [-0.79, 0.79]) k.box(W, x, 0.85, -0.48, 0.12, 1.7, 1.16);
    k.box(W, 0, 1.72, -0.48, 1.7, 0.12, 1.16);
    k.box('neon_violet', 0, 1.65, 0.09, 1.4, 0.025, 0.02);
  }),
  blk_kitchen: () => make('blk_kitchen', k => kitchen(k)),
  blk_smart_kitchen: () => make('blk_smart_kitchen', k => kitchen(k, true)),
  blk_fridge: () => make('blk_fridge', k => {
    k.box(W, 0, 0.91, 0, 0.7, 1.82, 0.68);
    k.box(D, 0, 1.3, 0.344, 0.67, 0.018, 0.012);
    for (const y of [0.95, 1.52]) k.box(M, -0.26, y, 0.37, 0.04, 0.29, 0.05);
    for (const [x, y, c] of [[-0.18, 1.7, G], [0.2, 1.56, V], [0.12, 1.16, A]]) k.cyl(c, x, y, 0.355, 0.045, 0.02, { rx: Math.PI / 2 }, 6);
  }),
  blk_bath_sink: () => make('blk_bath_sink', k => {
    k.box(W, 0, 0.4, 0, 0.72, 0.8, 0.48);
    k.box(M, 0, 0.82, 0, 0.78, 0.04, 0.55);
    k.box(D, 0, 0.845, 0.03, 0.46, 0.014, 0.31);
    k.cyl(M, 0, 0.94, -0.18, 0.025, 0.22); k.box(M, 0, 1.05, -0.12, 0.05, 0.04, 0.16);
  }),
  blk_toilet: () => make('blk_toilet', k => {
    k.cyl(W, 0, 0.18, 0.05, 0.16, 0.36, {}, 16, 0.2);
    k.box(W, 0, 0.42, 0.04, 0.42, 0.14, 0.56);
    k.box(D, 0, 0.494, 0.09, 0.26, 0.012, 0.31);
    k.box(W, 0, 0.57, -0.23, 0.44, 0.62, 0.2);
    k.box(M, 0, 0.89, -0.23, 0.12, 0.02, 0.05);
  }),
  blk_washer: () => make('blk_washer', k => {
    k.box(W, 0, 0.42, 0, 0.67, 0.84, 0.61);
    k.cyl(M, 0, 0.39, 0.316, 0.24, 0.028, { rx: Math.PI / 2 });
    k.cyl(D, 0, 0.39, 0.336, 0.19, 0.02, { rx: Math.PI / 2 });
    k.box(G, 0.18, 0.73, 0.314, 0.15, 0.055, 0.014);
    k.box(F, 0, 0.88, 0.04, 0.53, 0.08, 0.44);
  }),
  blk_plant: () => make('blk_plant', k => {
    k.cyl(O, 0, 0.2, 0, 0.22, 0.4, {}, 12, 0.16);
    k.cyl(D, 0, 0.405, 0, 0.195, 0.01);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4; k.box(G, Math.sin(a) * 0.16, 0.62 + (i % 3) * 0.12, Math.cos(a) * 0.16, 0.14, 0.53, 0.06, { rz: Math.sin(a) * 0.45, rx: Math.cos(a) * 0.45 });
    }
  }),
  blk_chair_fallen: () => make('blk_chair_fallen', k => {
    // Oparcie leży na podłodze, nogi biegną poziomo; nic nie przenika posadzki.
    k.box(O, 0, 0.035, -0.2, 0.46, 0.07, 0.52);
    k.box(O, 0, 0.33, 0.05, 0.46, 0.6, 0.07);
    for (const x of [-0.19, 0.19]) for (const y of [0.1, 0.54]) k.box(M, x, y, 0.29, 0.04, 0.04, 0.49);
  }),
  blk_clutter: () => make('blk_clutter', k => {
    for (let i = 0; i < 5; i++) k.box(i % 2 ? W : O, -0.32 + i * 0.16, 0.025 + (i % 2) * 0.025, Math.sin(i * 3) * 0.21, 0.18, 0.05 + (i % 2) * 0.05, 0.16, { ry: i * 0.7 });
    k.box(D, 0.15, 0.012, -0.3, 0.7, 0.024, 0.018, { ry: 0.3 });
  }),
  blk_toys: () => make('blk_toys', k => {
    for (let i = 0; i < 7; i++) k.box(i % 2 ? G : V, Math.sin(i * 4) * 0.34, 0.05, Math.cos(i * 4) * 0.25, 0.1, 0.1, 0.1, { ry: i });
    k.box(W, 0, 0.11, 0, 0.24, 0.22, 0.17);
    k.box(G, 0, 0.29, 0, 0.22, 0.16, 0.18);
    for (const x of [-0.06, 0.06]) k.box(D, x, 0.31, 0.095, 0.035, 0.04, 0.018);
  }),
  blk_robot: () => make('blk_robot', k => {
    k.cyl(D, 0, 0.06, 0, 0.22, 0.12, {}, 24); k.cyl(W, 0, 0.13, 0, 0.21, 0.05, {}, 24);
    k.cyl(G, 0, 0.16, 0, 0.06, 0.015); k.box(D, 0, 0.09, 0.22, 0.16, 0.04, 0.02);
  }),
  blk_console: () => make('blk_console', k => {
    k.box(D, 0, 0.065, 0, 0.42, 0.13, 0.28); k.box(B, 0, 0.11, 0.145, 0.28, 0.02, 0.01);
    k.box(W, 0.3, 0.025, 0.06, 0.17, 0.05, 0.11);
  }),
  blk_game_box: () => make('blk_game_box', k => { k.box(V, 0, 0.14, 0, 0.21, 0.28, 0.04); }),
  blk_control_panel: () => make('blk_control_panel', k => { screen(k, 0, 0.18, 0, 0.48, 0.36, true); }),
  blk_aquarium: () => make('blk_aquarium', k => {
    k.box(O, 0, 0.34, 0, 0.94, 0.68, 0.45);
    k.box(D, 0, 0.73, 0, 1, 0.1, 0.49);
    k.box(D, 0, 1.04, -0.2, 1, 0.55, 0.06);
    for (const x of [-0.47, 0.47]) k.box(M, x, 1.03, 0, 0.04, 0.54, 0.45);
    k.box(W, 0, 0.8, 0, 0.91, 0.04, 0.4);
    k.box(D, 0, 1.32, 0, 1, 0.08, 0.49);
    k.box('neon_blue', 0, 1.27, -0.18, 0.85, 0.02, 0.02);
    // Jedna rybka za otwartym optycznie frontem: bez nieprzezroczystej tafli zasłaniającej wnętrze.
    k.cyl(A, 0.08, 1.04, 0.01, 0.07, 0.18, { rz: Math.PI / 2 }, 8, 0.045);
    k.box(A, -0.06, 1.04, 0.01, 0.06, 0.13, 0.025, { rz: 0.3 });
    k.box(D, 0.15, 1.06, 0.06, 0.018, 0.018, 0.015);
    for (let i = 0; i < 3; i++) k.box(G, -0.3 + i * 0.09, 0.95, -0.08, 0.025, 0.29, 0.03, { rz: i * 0.15 });
  }),
  blk_window: () => make('blk_window', k => {
    k.box(D, 0, 0.7, -0.025, 2.25, 1.4, 0.05);
    for (let i = 0; i < 11; i++) {
      const x = -0.98 + i * 0.195, h = 0.3 + ((i * 7) % 5) * 0.13;
      k.box('blk_city', x, h / 2 + 0.05, 0.015, 0.17, h, 0.025);
      for (let j = 0; j < 5; j++) if (j * 0.12 < h - 0.06)
        k.box((i + j) % 3 ? 'light_white' : A, x, 0.13 + j * 0.12, 0.032, 0.065, 0.035, 0.008);
    }
    for (const x of [-1.15, 0, 1.15]) k.box(W, x, 0.7, 0.075, 0.07, 1.48, 0.13);
    for (const y of [0, 1.43]) k.box(W, 0, y, 0.075, 2.37, 0.07, 0.13);
    k.box(W, 0, -0.045, 0.13, 2.45, 0.06, 0.3);
    // Wąskie refleksy deszczu na szybie, reszta widoku pozostaje czytelna.
    for (let i = 0; i < 5; i++) k.box('blk_city', -0.9 + i * 0.42, 0.9, 0.07, 0.012, 0.47, 0.008, { rz: -0.08 });
  }),
  blk_led: () => make('blk_led', k => { k.box(M, 0, 0.04, 0, 1.25, 0.08, 0.2); k.box('light_white', 0, 0.008, 0, 1.13, 0.016, 0.14); }),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(models);
