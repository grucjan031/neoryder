// Blok przy Kwiatowej: zamknięte bryły. Meble przodem w +Z, tyłem na min Z.
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const W = 'blk_white',
  D = 'brk_dark',
  M = 'metal',
  O = 'wood',
  F = 'blk_fabric',
  G = 'blk_green',
  V = 'blk_violet',
  B = 'neon_blue',
  A = 'neon_amber';
const make = (name, fn) => {
  const k = kit();
  fn(k);
  return k.finish(name);
};
function legs(k, w, d, h, material = M) {
  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2])
      k.box(material, x, h / 2, z, 0.06, h, 0.06);
}
function screen(k, x, y, z, w, h, broken = false) {
  k.box(D, x, y, z, w, h, 0.07);
  k.box(broken ? D : B, x, y, z + 0.039, w - 0.07, h - 0.07, 0.012);
  for (let i = 0; i < 4; i++)
    k.box(
      broken ? 'trim' : 'light_white',
      x - w * 0.25 + i * w * 0.12,
      y + h * 0.12 - i * 0.04,
      z + 0.049,
      broken ? 0.025 : w * 0.18,
      h * 0.34,
      0.008,
      { rz: broken ? 0.4 + i * 0.3 : Math.PI / 2 },
    );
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

function shower(k, smart = false) {
  const c = smart ? W : 'tiles_wall';
  k.box(c, 0, 0.065, 0, 1.08, 0.13, 1.04);
  k.box(W, 0, 0.14, 0, 0.88, 0.025, 0.84);
  k.cyl(M, 0, 0.158, 0, 0.065, 0.012);
  k.box(c, 0, 1.25, -0.49, 1.08, 2.24, 0.06);
  // Bateria, szyna i słuchawka są przytwierdzone do pełnego panelu tylnego.
  k.box(M, 0.13, 1.5, -0.442, 0.035, 1.25, 0.035);
  k.box(M, 0.13, 1.95, -0.395, 0.11, 0.2, 0.08, { rx: -0.25 });
  k.box(M, 0.13, 1.02, -0.4, 0.34, 0.075, 0.12);
  for (const x of [-0.51, 0.51]) {
    k.box(M, x, 1.23, 0.48, 0.035, 2.2, 0.035);
    k.box('glass_clear', x, 1.23, 0, 0.018, 2.16, 0.95);
  }
  k.box(M, 0, 2.32, 0.48, 1.05, 0.035, 0.035);
  k.box('glass_clear', -0.24, 1.23, 0.48, 0.49, 2.16, 0.018);
  k.box(M, -0.06, 1.18, 0.51, 0.025, 0.3, 0.035);
  if (smart) k.box('neon_violet', 0.33, 1.42, -0.449, 0.15, 0.22, 0.015);
}
function bath(k, toys = false) {
  legs(k, 1.4, 0.55, 0.16);
  k.box(W, 0, 0.2, 0, 1.65, 0.15, 0.75);
  for (const z of [-0.39, 0.39])
    k.box(toys ? W : 'met_wall_tile_cream', 0, 0.4, z, 1.76, 0.4, 0.1);
  for (const x of [-0.84, 0.84]) k.box(W, x, 0.4, 0, 0.1, 0.4, 0.85);
  k.box('glass_clear', 0, 0.3, 0, 1.53, 0.018, 0.63);
  for (const x of [-0.35, -0.15]) k.cyl(M, x, 0.65, -0.37, 0.035, 0.18);
  k.box(M, -0.25, 0.72, -0.28, 0.23, 0.045, 0.22);
  if (toys)
    for (const x of [-0.45, 0.35]) {
      k.cyl('brk_sand', x, 0.38, 0.08, 0.085, 0.09, {}, 10);
      k.box('brk_sand', x + 0.05, 0.45, 0.08, 0.09, 0.09, 0.08);
      k.box(O, x + 0.11, 0.45, 0.08, 0.06, 0.025, 0.045);
    }
}

export const models = {
  blk_shower_dark: () => make('blk_shower_dark', (k) => shower(k)),
  blk_shower_smart: () => make('blk_shower_smart', (k) => shower(k, true)),
  blk_bath_retro: () => make('blk_bath_retro', (k) => bath(k)),
  blk_bath_family: () => make('blk_bath_family', (k) => bath(k, true)),
  blk_pendant: () =>
    make('blk_pendant', (k) => {
      k.cyl(M, 0, -0.025, 0, 0.12, 0.05);
      k.cyl(D, 0, -0.22, 0, 0.012, 0.4);
      k.cyl('brk_sand', 0, -0.48, 0, 0.16, 0.22, {}, 20, 0.32);
      k.cyl('light_white', 0, -0.585, 0, 0.28, 0.012, {}, 20);
    }),
  blk_floor_lamp: () =>
    make('blk_floor_lamp', (k) => {
      k.cyl(D, 0, 0.025, 0, 0.22, 0.05);
      k.cyl(M, 0, 0.71, 0, 0.018, 1.4);
      k.cyl(F, 0, 1.48, 0, 0.19, 0.32, {}, 16, 0.29);
      k.cyl('light_white', 0, 1.325, 0, 0.24, 0.012);
    }),
  blk_table_lamp: () =>
    make('blk_table_lamp', (k) => {
      k.cyl(M, 0, 0.02, 0, 0.1, 0.04);
      k.cyl(M, 0, 0.18, 0, 0.012, 0.32);
      k.cyl('brk_sand', 0, 0.36, 0, 0.13, 0.2, {}, 16, 0.17);
      k.cyl('light_white', 0, 0.265, 0, 0.14, 0.012);
    }),
  blk_curtains: () =>
    make('blk_curtains', (k) => {
      k.box(M, 0, 1.62, 0, 2.85, 0.035, 0.035);
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++)
          k.box(
            F,
            side * (1.04 + i * 0.06),
            0.76,
            0.04 + (i % 2) * 0.045,
            0.085,
            1.68,
            0.065,
          );
      for (const x of [-1.22, 1.22])
        k.box('brk_sand', x, 0.6, 0.1, 0.36, 0.05, 0.03);
    }),
  blk_blind: () =>
    make('blk_blind', (k) => {
      k.box(W, 0, 1.51, 0, 2.5, 0.12, 0.15);
      for (let i = 0; i < 7; i++)
        k.box(F, 0, 1.39 - i * 0.07, 0.03, 2.3, 0.055, 0.045, { rx: 0.3 });
      for (const x of [-1.02, 1.02])
        k.box(M, x, 0.8, 0.045, 0.009, 1.35, 0.009);
    }),
  blk_bookshelf: () =>
    make('blk_bookshelf', (k) => {
      k.box(O, 0, 0.78, -0.13, 0.92, 1.56, 0.055);
      for (const x of [-0.46, 0.46]) k.box(O, x, 0.78, 0, 0.055, 1.56, 0.34);
      for (const y of [0.08, 0.54, 1.02, 1.55]) {
        k.box(O, 0, y, 0, 0.94, 0.055, 0.34);
        if (y < 1.5)
          for (let i = 0; i < 7; i++)
            k.box(
              [F, G, 'brk_sand', V][i % 4],
              -0.34 + i * 0.1,
              y + 0.17,
              0.01,
              0.065,
              0.28 - (i % 3) * 0.04,
              0.23,
            );
      }
    }),
  blk_wall_shelf: () =>
    make('blk_wall_shelf', (k) => {
      for (const y of [0, 0.4]) {
        k.box(O, 0, y, 0, 1.18, 0.05, 0.25);
        for (const x of [-0.42, 0.42])
          k.box(M, x, y - 0.11, -0.08, 0.025, 0.2, 0.12);
        for (let i = 0; i < 6; i++)
          k.box(i % 2 ? F : G, -0.46 + i * 0.12, y + 0.16, 0, 0.07, 0.27, 0.16);
      }
    }),
  blk_dining_table: () =>
    make('blk_dining_table', (k) => {
      legs(k, 0.85, 0.58, 0.72, O);
      k.box(O, 0, 0.75, 0, 1.04, 0.06, 0.78);
    }),
  blk_dining_chair: () =>
    make('blk_dining_chair', (k) => {
      legs(k, 0.36, 0.36, 0.44, O);
      k.box(F, 0, 0.46, 0, 0.46, 0.07, 0.46);
      k.box(O, 0, 0.73, -0.2, 0.46, 0.52, 0.06);
      k.box(F, 0, 0.78, -0.16, 0.37, 0.28, 0.025);
    }),
  blk_tv: () =>
    make('blk_tv', (k) => {
      screen(k, 0, 0.4, 0, 1.18, 0.7, true);
      k.box(M, 0, 0.02, 0, 0.55, 0.04, 0.22);
      k.box(M, 0, 0.1, 0, 0.06, 0.2, 0.06);
    }),
  blk_tv_wall: () =>
    make('blk_tv_wall', (k) => {
      k.box(M, 0, 0.35, -0.07, 0.3, 0.3, 0.08);
      screen(k, 0, 0.35, 0, 1.18, 0.7, true);
    }),
  blk_coat_rack: () =>
    make('blk_coat_rack', (k) => {
      k.box(O, 0, 0.15, 0, 0.78, 0.3, 0.33);
      k.box(O, 0, 1.17, -0.12, 0.82, 1.74, 0.05);
      for (const x of [-0.25, 0.25]) {
        k.box(M, x, 1.86, 0, 0.05, 0.05, 0.2);
        k.box(F, x, 1.3, 0.065, 0.32, 0.88, 0.13);
        for (const s of [-1, 1])
          k.box(F, x + s * 0.18, 1.48, 0.065, 0.1, 0.48, 0.12, {
            rz: s * 0.18,
          });
      }
    }),
  blk_shoes: () =>
    make('blk_shoes', (k) => {
      for (const x of [-0.09, 0.09]) {
        k.box(D, x, 0.05, 0, 0.13, 0.1, 0.31);
        k.box(F, x, 0.13, -0.09, 0.12, 0.12, 0.12);
      }
    }),
  blk_laundry: () =>
    make('blk_laundry', (k) => {
      for (let i = 0; i < 6; i++)
        k.box(
          i % 2 ? F : W,
          Math.sin(i * 3) * 0.16,
          0.025 + i * 0.009,
          Math.cos(i * 4) * 0.13,
          0.36,
          0.035,
          0.26,
          { ry: i * 0.8 },
        );
    }),
  blk_wastebasket: () =>
    make('blk_wastebasket', (k) => {
      k.cyl(M, 0, 0.18, 0, 0.15, 0.36, {}, 12, 0.12);
      k.cyl(D, 0, 0.365, 0, 0.13, 0.012);
      for (let i = 0; i < 3; i++)
        k.box(
          W,
          Math.sin(i * 2) * 0.07,
          0.38,
          Math.cos(i * 2) * 0.06,
          0.1,
          0.06,
          0.1,
          { ry: i },
        );
    }),
  blk_mug: () =>
    make('blk_mug', (k) => {
      k.cyl(W, 0, 0.055, 0, 0.047, 0.11);
      k.cyl(D, 0, 0.112, 0, 0.037, 0.005);
      k.box(W, 0.06, 0.06, 0, 0.06, 0.065, 0.018);
    }),
  blk_pot: () =>
    make('blk_pot', (k) => {
      k.cyl(M, 0, 0.08, 0, 0.14, 0.16);
      k.cyl(D, 0, 0.165, 0, 0.125, 0.012);
      for (const x of [-0.17, 0.17]) k.box(M, x, 0.11, 0, 0.12, 0.035, 0.04);
    }),
  blk_papers: () =>
    make('blk_papers', (k) => {
      for (let i = 0; i < 8; i++) {
        const x = Math.sin(i * 4) * 0.43,
          z = Math.cos(i * 3) * 0.35;
        k.box(W, x, 0.006 + i * 0.002, z, 0.21, 0.003, 0.29, { ry: i * 0.6 });
        k.box(F, x, 0.009 + i * 0.002, z, 0.12, 0.002, 0.018, { ry: i * 0.6 });
      }
    }),
  blk_shards: () =>
    make('blk_shards', (k) => {
      for (let i = 0; i < 9; i++)
        k.cyl(
          i % 2 ? 'glass_clear' : W,
          Math.sin(i * 4) * 0.32,
          0.008,
          Math.cos(i * 4) * 0.25,
          0.035 + (i % 3) * 0.015,
          0.015,
          { ry: i },
          3,
        );
    }),
  blk_mat: () =>
    make('blk_mat', (k) => {
      k.box(D, 0, 0.008, 0, 1.1, 0.016, 0.57);
      for (let i = 0; i < 9; i++)
        k.box(F, -0.45 + i * 0.11, 0.018, 0, 0.065, 0.006, 0.46);
    }),
  blk_bags: () =>
    make('blk_bags', (k) => {
      for (const x of [-0.16, 0.17]) {
        k.cyl(D, x, 0.19, 0, 0.18, 0.36, {}, 7, 0.14);
        k.cyl(D, x, 0.39, 0, 0.07, 0.09, {}, 7, 0.14);
        k.box(F, x, 0.45, 0, 0.045, 0.04, 0.07);
      }
    }),
  blk_groceries: () =>
    make('blk_groceries', (k) => {
      k.box('brk_sand', 0, 0.17, 0, 0.3, 0.34, 0.23);
      for (const x of [-0.09, 0.09]) k.box(O, x, 0.38, 0, 0.018, 0.15, 0.018);
      k.box(O, 0, 0.45, 0, 0.2, 0.018, 0.018);
      k.cyl(G, 0.07, 0.37, -0.03, 0.04, 0.17);
      k.box(W, -0.07, 0.34, 0.03, 0.09, 0.16, 0.09);
    }),
  blk_casings: () =>
    make('blk_casings', (k) => {
      for (let i = 0; i < 9; i++)
        k.cyl(
          'brk_sand',
          Math.sin(i * 7) * 0.48,
          0.014,
          Math.cos(i * 3) * 0.3,
          0.012,
          0.045,
          { rz: Math.PI / 2, ry: i },
          8,
        );
    }),
  blk_stain: () =>
    make('blk_stain', (k) => {
      for (let i = 0; i < 5; i++)
        k.cyl(
          'brk_dark',
          Math.sin(i * 4) * 0.16,
          0.002,
          Math.cos(i * 3) * 0.1,
          0.12 + i * 0.025,
          0.003,
          {},
          9,
        );
    }),
  blk_meter: () =>
    make('blk_meter', (k) => {
      k.box(M, 0, 0.4, 0, 1.05, 0.8, 0.14);
      for (const x of [-0.33, 0, 0.33]) {
        k.box(D, x, 0.47, 0.08, 0.27, 0.49, 0.025);
        k.box(W, x, 0.58, 0.098, 0.18, 0.12, 0.014);
        for (let i = 0; i < 4; i++)
          k.box(D, x - 0.06 + i * 0.04, 0.58, 0.108, 0.018, 0.06, 0.008);
        k.box(G, x, 0.32, 0.1, 0.04, 0.025, 0.015);
      }
    }),
  blk_doorbell: () =>
    make('blk_doorbell', (k) => {
      k.box(M, 0, 0.12, 0, 0.1, 0.24, 0.055);
      k.box(W, 0, 0.18, 0.032, 0.065, 0.045, 0.012);
      k.cyl('brk_sand', 0, 0.07, 0.034, 0.024, 0.012, { rx: Math.PI / 2 }, 12);
    }),
  blk_fire_cabinet: () =>
    make('blk_fire_cabinet', (k) => {
      k.box(M, 0, 0.45, -0.12, 0.5, 0.9, 0.06);
      for (const x of [-0.25, 0.25]) k.box(M, x, 0.45, 0, 0.04, 0.9, 0.3);
      for (const y of [0.02, 0.88]) k.box(M, 0, y, 0, 0.5, 0.04, 0.3);
      k.cyl('brk_sand', 0, 0.35, 0, 0.105, 0.52);
      k.box(D, 0, 0.66, 0, 0.21, 0.06, 0.08);
      k.box(D, 0.12, 0.49, 0.03, 0.025, 0.3, 0.035);
      k.box('glass_clear', 0, 0.45, 0.16, 0.46, 0.84, 0.015);
      k.box('light_white', 0, 0.77, 0.18, 0.2, 0.04, 0.015);
    }),
  blk_radiator: () =>
    make('blk_radiator', (k) => {
      for (let i = 0; i < 11; i++)
        k.box(F, -0.5 + i * 0.1, 0.4, 0, 0.065, 0.65, 0.14);
      for (const y of [0.1, 0.68]) k.box(M, 0, y, -0.04, 1.2, 0.04, 0.04);
      k.cyl(M, 0.61, 0.65, 0, 0.045, 0.1);
    }),
  blk_noticeboard: () =>
    make('blk_noticeboard', (k) => {
      k.box(O, 0, 0.4, 0, 1.3, 0.8, 0.06);
      k.box('brk_sand', 0, 0.4, 0.035, 1.2, 0.7, 0.025);
      for (let i = 0; i < 5; i++) {
        const x = -0.45 + i * 0.22,
          y = 0.4 + (i % 2) * 0.12;
        k.box(W, x, y, 0.056, 0.18, 0.26, 0.008, { rz: (i - 2) * 0.04 });
        for (let j = 0; j < 4; j++)
          k.box(F, x, y + 0.06 - j * 0.035, 0.063, 0.12, 0.012, 0.003);
      }
    }),
  blk_closed_door: () =>
    make('blk_closed_door', (k) => {
      for (const x of [-0.48, 0.48]) k.box(M, x, 1.16, 0, 0.08, 2.32, 0.08);
      k.box(M, 0, 2.3, 0, 1.04, 0.08, 0.08);
      k.box(O, 0, 1.13, -0.01, 0.88, 2.26, 0.045);
      for (const y of [0.53, 1.57]) k.box(D, 0, y, 0.02, 0.68, 0.7, 0.012);
      k.box(M, 0.3, 1.03, 0.07, 0.18, 0.04, 0.06);
      k.cyl(M, 0, 1.64, 0.035, 0.015, 0.014, { rx: Math.PI / 2 }, 10);
    }),
  blk_cable_tray: () =>
    make('blk_cable_tray', (k) => {
      for (const z of [-0.16, 0.16]) k.box(M, 0, -0.05, z, 3.8, 0.1, 0.03);
      for (let i = 0; i < 12; i++)
        k.box(M, -1.78 + i * 0.32, -0.1, 0, 0.025, 0.025, 0.35);
      for (const z of [-0.1, 0, 0.1]) k.box(D, 0, -0.045, z, 3.8, 0.04, 0.045);
      for (const x of [-1.5, 1.5]) k.box(M, x, 0.06, 0, 0.03, 0.22, 0.35);
    }),
  blk_detector: () =>
    make('blk_detector', (k) => {
      k.cyl(W, 0, -0.04, 0, 0.095, 0.08);
      k.cyl(D, 0, -0.083, 0, 0.065, 0.01);
      k.box(G, 0.055, -0.085, 0, 0.015, 0.008, 0.015);
    }),
  blk_bicycle: () =>
    make('blk_bicycle', (k) => {
      for (const x of [-0.55, 0.55]) {
        // Szprychy i obręcz z otwartym środkiem.
        for (let i = 0; i < 20; i++) {
          const a = (i * Math.PI) / 10;
          k.box(
            D,
            x + Math.sin(a) * 0.3,
            0.32 + Math.cos(a) * 0.3,
            0,
            0.035,
            0.105,
            0.04,
            { rz: -a },
          );
        }
        for (let i = 0; i < 8; i++)
          k.box(M, x, 0.32, 0, 0.012, 0.59, 0.014, { rz: (i * Math.PI) / 4 });
      }
      k.box(G, 0, 0.43, 0, 1.1, 0.035, 0.05, { rz: 0.2 });
      k.box(G, -0.16, 0.53, 0, 0.035, 0.58, 0.05, { rz: -0.4 });
      k.box(G, 0.17, 0.58, 0, 0.67, 0.035, 0.05, { rz: 0.5 });
      k.box(M, 0.5, 0.65, 0, 0.035, 0.68, 0.04, { rz: 0.2 });
      k.box(M, 0.43, 0.97, 0.04, 0.06, 0.035, 0.4);
      k.box(D, -0.22, 0.83, 0, 0.3, 0.055, 0.17);
    }),
  blk_frame: () =>
    make('blk_frame', (k) => {
      k.box(O, 0, 0.33, 0, 0.65, 0.66, 0.045);
      k.box('blk_city', 0, 0.33, 0.026, 0.56, 0.57, 0.012);
      k.cyl('brk_sand', 0.1, 0.46, 0.037, 0.09, 0.006, { rx: Math.PI / 2 }, 20);
      for (let i = 0; i < 5; i++)
        k.box(
          F,
          -0.22 + i * 0.1,
          0.2,
          0.037,
          0.065,
          0.18 + (i % 3) * 0.05,
          0.008,
        );
    }),
  blk_towel_rail: () =>
    make('blk_towel_rail', (k) => {
      k.box(M, 0, 0.36, 0.08, 0.6, 0.025, 0.025);
      for (const x of [-0.29, 0.29]) k.box(M, x, 0.36, 0, 0.025, 0.025, 0.18);
      k.box(F, 0, 0.17, 0.08, 0.4, 0.36, 0.035);
    }),
  blk_led_dead: () =>
    make('blk_led_dead', (k) => {
      k.box(M, 0, 0.04, 0, 1.25, 0.08, 0.2);
      k.box(F, 0, 0.008, 0, 1.13, 0.016, 0.14);
    }),
  blk_side_table: () =>
    make('blk_side_table', (k) => {
      legs(k, 0.72, 0.52, 0.48);
      k.box(O, 0, 0.515, 0, 0.9, 0.07, 0.7);
    }),
  blk_rug_mat: () =>
    make('blk_rug_mat', (k) => k.box('blk_rug', 0, 0.006, 0, 2.4, 0.012, 1.9)),
  blk_door_torn: () =>
    make('blk_door_torn', (k) => {
      k.box(O, 0, 0.042, 0, 1.78, 0.084, 2.18);
      k.box(D, 0, 0.088, 0, 1.55, 0.012, 1.92);
      k.box(O, 0, 0.098, 0, 1.49, 0.012, 1.86);
      k.box(M, 0.61, 0.13, 0.24, 0.24, 0.05, 0.05);
      for (const z of [-0.72, 0.68]) k.box(M, -0.9, 0.065, z, 0.12, 0.07, 0.18);
      for (let i = 0; i < 8; i++)
        k.box(
          O,
          -0.89 + i * 0.1,
          0.04,
          -1.1 - (i % 3) * 0.04,
          0.065,
          0.065,
          0.2,
        );
    }),
  blk_desk: () =>
    make('blk_desk', (k) => {
      legs(k, 1.5, 0.55, 0.72);
      k.box(O, 0, 0.76, 0, 1.7, 0.08, 0.75);
      for (const x of [-0.42, 0.42]) {
        k.box(M, x, 0.94, -0.18, 0.05, 0.3, 0.05);
        screen(k, x, 1.19, -0.24, 0.77, 0.45, x > 0);
      }
      k.box(D, -0.15, 0.817, 0.17, 0.62, 0.035, 0.23);
      for (let i = 0; i < 10; i++)
        k.box(B, -0.4 + i * 0.052, 0.84, 0.17, 0.033, 0.008, 0.13);
      k.box(D, 0.62, 0.36, -0.08, 0.29, 0.72, 0.51);
      k.box(B, 0.62, 0.38, 0.181, 0.2, 0.5, 0.012);
      k.box(D, 0.3, 0.841, 0.2, 0.12, 0.04, 0.16);
    }),
  blk_gaming_chair: () =>
    make('blk_gaming_chair', (k) => {
      k.cyl(M, 0, 0.25, 0, 0.055, 0.4);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        k.box(
          D,
          Math.sin(a) * 0.17,
          0.085,
          Math.cos(a) * 0.17,
          0.08,
          0.07,
          0.37,
          { ry: a },
        );
        k.cyl(
          D,
          Math.sin(a) * 0.31,
          0.055,
          Math.cos(a) * 0.31,
          0.055,
          0.06,
          { rx: Math.PI / 2 },
          8,
        );
      }
      k.box(D, 0, 0.5, 0, 0.6, 0.14, 0.6);
      k.box(F, 0, 0.56, 0, 0.48, 0.08, 0.48);
      k.box(D, 0, 0.97, -0.24, 0.6, 0.93, 0.16);
      k.box(B, 0, 1.08, -0.149, 0.42, 0.56, 0.025);
      for (const x of [-0.34, 0.34]) {
        k.box(M, x, 0.65, 0, 0.035, 0.25, 0.04);
        k.box(D, x, 0.77, 0, 0.1, 0.07, 0.42);
      }
    }),
  blk_sofa: () =>
    make('blk_sofa', (k) => {
      legs(k, 1.8, 0.62, 0.18, O);
      k.box(F, 0, 0.36, 0, 2.1, 0.38, 0.83);
      k.box(F, 0, 0.76, -0.36, 2.1, 0.65, 0.22);
      for (const x of [-0.98, 0.98]) k.box(F, x, 0.62, 0, 0.22, 0.44, 0.85);
      for (const x of [-0.47, 0.47]) k.box(W, x, 0.57, 0.02, 0.83, 0.13, 0.65);
      k.box('blk_rug', 0.35, 0.65, 0.05, 0.72, 0.035, 0.7);
      k.box('blk_rug', 0.35, 0.48, 0.395, 0.72, 0.35, 0.025);
    }),
  blk_wall_unit: () =>
    make('blk_wall_unit', (k) => {
      k.box(O, 0, 0.09, 0, 2.5, 0.18, 0.5);
      k.box(O, 0, 1.08, -0.23, 2.5, 1.98, 0.08);
      for (const x of [-1.22, -0.45, 0.45, 1.22])
        k.box(O, x, 1.1, 0, 0.07, 1.98, 0.52);
      for (const y of [0.35, 0.95, 1.5, 2.06])
        k.box(O, 0, y, 0, 2.5, 0.06, 0.52);
      screen(k, 0, 1.2, 0.04, 0.8, 0.45, true);
      for (let i = 0; i < 7; i++)
        k.box(
          i % 2 ? G : V,
          -1.1 + i * 0.08,
          0.6,
          0.05,
          0.055,
          0.42 - (i % 3) * 0.04,
          0.23,
        );
      k.cyl(W, 0.83, 1.68, 0.06, 0.12, 0.3, {}, 12, 0.07);
      k.box(A, 0, 2.02, 0.275, 1.6, 0.014, 0.014);
    }),
  blk_bed: () => make('blk_bed', (k) => bed(k)),
  blk_bunk: () =>
    make('blk_bunk', (k) => {
      for (const x of [-0.55, 0.55])
        for (const z of [-1, 1]) k.box(W, x, 1.05, z, 0.075, 2.1, 0.075);
      for (const y of [0.35, 1.5]) {
        k.box(W, 0, y, 0, 1.16, 0.12, 2.1);
        k.box(V, 0, y + 0.13, 0, 1.04, 0.16, 1.94);
        k.box(G, 0, y + 0.26, -0.66, 0.66, 0.1, 0.37);
      }
      for (const x of [-0.55, 0.55]) k.box(W, x, 1.89, -0.12, 0.06, 0.07, 1.72);
      for (const x of [0.06, 0.5]) k.box(W, x, 0.85, 1.06, 0.045, 1.7, 0.045);
      for (let i = 0; i < 5; i++)
        k.box(M, 0.28, 0.22 + i * 0.3, 1.06, 0.45, 0.04, 0.06);
    }),
  blk_sleep_pod: () =>
    make('blk_sleep_pod', (k) => {
      bed(k, V);
      for (const x of [-0.79, 0.79]) k.box(W, x, 0.85, -0.48, 0.12, 1.7, 1.16);
      k.box(W, 0, 1.72, -0.48, 1.7, 0.12, 1.16);
      k.box('neon_violet', 0, 1.65, 0.09, 1.4, 0.025, 0.02);
    }),
  blk_kitchen: () => make('blk_kitchen', (k) => kitchen(k)),
  blk_smart_kitchen: () => make('blk_smart_kitchen', (k) => kitchen(k, true)),
  blk_fridge: () =>
    make('blk_fridge', (k) => {
      k.box(W, 0, 0.91, 0, 0.7, 1.82, 0.68);
      k.box(D, 0, 1.3, 0.344, 0.67, 0.018, 0.012);
      for (const y of [0.95, 1.52]) k.box(M, -0.26, y, 0.37, 0.04, 0.29, 0.05);
      for (const [x, y, c] of [
        [-0.18, 1.7, G],
        [0.2, 1.56, V],
        [0.12, 1.16, A],
      ])
        k.cyl(c, x, y, 0.355, 0.045, 0.02, { rx: Math.PI / 2 }, 6);
    }),
  blk_bath_sink: () =>
    make('blk_bath_sink', (k) => {
      k.box(W, 0, 0.4, 0, 0.72, 0.8, 0.48);
      k.box(M, 0, 0.82, 0, 0.78, 0.04, 0.55);
      k.box(D, 0, 0.845, 0.03, 0.46, 0.014, 0.31);
      k.cyl(M, 0, 0.94, -0.18, 0.025, 0.22);
      k.box(M, 0, 1.05, -0.12, 0.05, 0.04, 0.16);
    }),
  blk_toilet: () =>
    make('blk_toilet', (k) => {
      k.cyl(W, 0, 0.18, 0.05, 0.16, 0.36, {}, 16, 0.2);
      k.box(W, 0, 0.42, 0.04, 0.42, 0.14, 0.56);
      k.box(D, 0, 0.494, 0.09, 0.26, 0.012, 0.31);
      k.box(W, 0, 0.57, -0.23, 0.44, 0.62, 0.2);
      k.box(M, 0, 0.89, -0.23, 0.12, 0.02, 0.05);
    }),
  blk_washer: () =>
    make('blk_washer', (k) => {
      k.box(W, 0, 0.42, 0, 0.67, 0.84, 0.61);
      k.cyl(M, 0, 0.39, 0.316, 0.24, 0.028, { rx: Math.PI / 2 });
      k.cyl(D, 0, 0.39, 0.336, 0.19, 0.02, { rx: Math.PI / 2 });
      k.box(G, 0.18, 0.73, 0.314, 0.15, 0.055, 0.014);
      k.box(F, 0, 0.88, 0.04, 0.53, 0.08, 0.44);
    }),
  blk_plant: () =>
    make('blk_plant', (k) => {
      k.cyl(O, 0, 0.2, 0, 0.22, 0.4, {}, 12, 0.16);
      k.cyl(D, 0, 0.405, 0, 0.195, 0.01);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        k.box(
          G,
          Math.sin(a) * 0.16,
          0.62 + (i % 3) * 0.12,
          Math.cos(a) * 0.16,
          0.14,
          0.53,
          0.06,
          { rz: Math.sin(a) * 0.45, rx: Math.cos(a) * 0.45 },
        );
      }
    }),
  blk_chair_fallen: () =>
    make('blk_chair_fallen', (k) => {
      // Oparcie leży na podłodze, nogi biegną poziomo; nic nie przenika posadzki.
      k.box(O, 0, 0.035, -0.2, 0.46, 0.07, 0.52);
      k.box(O, 0, 0.33, 0.05, 0.46, 0.6, 0.07);
      for (const x of [-0.19, 0.19])
        for (const y of [0.1, 0.54]) k.box(M, x, y, 0.29, 0.04, 0.04, 0.49);
    }),
  blk_clutter: () =>
    make('blk_clutter', (k) => {
      for (let i = 0; i < 5; i++)
        k.box(
          i % 2 ? W : O,
          -0.32 + i * 0.16,
          0.025 + (i % 2) * 0.025,
          Math.sin(i * 3) * 0.21,
          0.18,
          0.05 + (i % 2) * 0.05,
          0.16,
          { ry: i * 0.7 },
        );
      k.box(D, 0.15, 0.012, -0.3, 0.7, 0.024, 0.018, { ry: 0.3 });
    }),
  blk_toys: () =>
    make('blk_toys', (k) => {
      for (let i = 0; i < 7; i++)
        k.box(
          i % 2 ? G : V,
          Math.sin(i * 4) * 0.34,
          0.05,
          Math.cos(i * 4) * 0.25,
          0.1,
          0.1,
          0.1,
          { ry: i },
        );
      k.box(W, 0, 0.11, 0, 0.24, 0.22, 0.17);
      k.box(G, 0, 0.29, 0, 0.22, 0.16, 0.18);
      for (const x of [-0.06, 0.06])
        k.box(D, x, 0.31, 0.095, 0.035, 0.04, 0.018);
    }),
  blk_robot: () =>
    make('blk_robot', (k) => {
      k.cyl(D, 0, 0.06, 0, 0.22, 0.12, {}, 24);
      k.cyl(W, 0, 0.13, 0, 0.21, 0.05, {}, 24);
      k.cyl(G, 0, 0.16, 0, 0.06, 0.015);
      k.box(D, 0, 0.09, 0.22, 0.16, 0.04, 0.02);
    }),
  blk_console: () =>
    make('blk_console', (k) => {
      k.box(D, 0, 0.065, 0, 0.42, 0.13, 0.28);
      k.box(B, 0, 0.11, 0.145, 0.28, 0.02, 0.01);
      k.box(W, 0.3, 0.025, 0.06, 0.17, 0.05, 0.11);
    }),
  blk_game_box: () =>
    make('blk_game_box', (k) => {
      k.box(V, 0, 0.14, 0, 0.21, 0.28, 0.04);
    }),
  blk_control_panel: () =>
    make('blk_control_panel', (k) => {
      screen(k, 0, 0.18, 0, 0.48, 0.36, true);
    }),
  blk_aquarium: () =>
    make('blk_aquarium', (k) => {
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
      for (let i = 0; i < 3; i++)
        k.box(G, -0.3 + i * 0.09, 0.95, -0.08, 0.025, 0.29, 0.03, {
          rz: i * 0.15,
        });
    }),
  blk_window: () =>
    make('blk_window', (k) => {
      // Prawdziwe okno: za szybą otwór w murze i panorama miasta (run21.mjs przebija ścianę).
      k.box('glass_clear', 0, 0.7, 0.04, 2.25, 1.4, 0.012);
      for (const x of [-1.15, 0, 1.15])
        k.box(W, x, 0.7, 0.075, 0.07, 1.48, 0.13);
      for (const y of [0, 1.43]) k.box(W, 0, y, 0.075, 2.37, 0.07, 0.13);
      k.box(W, 0, -0.045, 0.13, 2.45, 0.06, 0.3);
    }),
  blk_led: () =>
    make('blk_led', (k) => {
      k.box(M, 0, 0.04, 0, 1.25, 0.08, 0.2);
      k.box('light_white', 0, 0.008, 0, 1.13, 0.016, 0.14);
    }),
};

// Rekwizyty mieszkańców (charakter lokali) i winda piętra.
const can = (k, x, y, z, c) => {
  k.cyl(c, x, y + 0.06, z, 0.033, 0.12, {}, 10);
  k.cyl(M, x, y + 0.122, z, 0.028, 0.006, {}, 10);
};
export const extraModels = {
  blk_cans: () =>
    make('blk_cans', (k) => {
      can(k, -0.1, 0, 0.05, 'neon_green');
      can(k, 0.02, 0, -0.06, A);
      can(k, 0.1, 0, 0.06, 'neon_green');
      k.cyl(A, 0.1, 0.06, -0.08, 0.033, 0.12, { rz: 1.5 }, 10);
      can(k, -0.05, 0, -0.1, A);
    }),
  blk_pizza: () =>
    make('blk_pizza', (k) => {
      for (let i = 0; i < 3; i++)
        k.box('brk_sand', 0, 0.02 + i * 0.04, 0, 0.36, 0.038, 0.36, {
          ry: i * 0.15,
        });
      k.box(W, 0.03, 0.125, 0, 0.3, 0.01, 0.3, { ry: 0.2 });
    }),
  blk_cables: () =>
    make('blk_cables', (k) => {
      for (let i = 0; i < 9; i++)
        k.box(
          i % 3 ? D : B,
          Math.sin(i * 1.7) * 0.45,
          0.012,
          -0.4 + i * 0.1,
          0.5 + (i % 3) * 0.2,
          0.02,
          0.024,
          { ry: Math.sin(i * 2) * 0.5 },
        );
    }),
  blk_parts_chest: () =>
    make('blk_parts_chest', (k) => {
      k.box(M, 0, 0.45, 0, 0.8, 0.9, 0.4);
      for (let r = 0; r < 4; r++)
        for (const x of [-0.2, 0.2]) {
          k.box(D, x, 0.17 + r * 0.2, 0.205, 0.36, 0.16, 0.012);
          k.box(A, x, 0.22 + r * 0.2, 0.215, 0.08, 0.02, 0.01);
        }
      k.box(O, 0, 0.92, 0, 0.86, 0.04, 0.44);
      k.box(M, -0.2, 0.96, 0, 0.05, 0.06, 0.3, { rz: 0.3 });
    }),
  blk_headset: () =>
    make('blk_headset', (k) => {
      k.box(D, 0, 0.09, 0, 0.2, 0.12, 0.14);
      k.box(B, 0, 0.09, 0.075, 0.16, 0.07, 0.012);
      k.box(M, 0, 0.13, -0.07, 0.22, 0.02, 0.02);
    }),
  blk_dumbbell: () =>
    make('blk_dumbbell', (k) => {
      for (const z of [-0.15, 0.15]) {
        k.cyl(M, 0, 0.06, z, 0.015, 0.3, { rz: Math.PI / 2 }, 8);
        for (const x of [-0.13, 0.13])
          k.cyl(D, x, 0.06, z, 0.06, 0.06, { rz: Math.PI / 2 }, 10);
      }
    }),
  blk_armchair: () =>
    make('blk_armchair', (k) => {
      legs(k, 0.65, 0.6, 0.16, O);
      k.box(F, 0, 0.3, 0, 0.82, 0.28, 0.78);
      k.box(F, 0, 0.66, -0.3, 0.82, 0.6, 0.2);
      for (const x of [-0.36, 0.36]) k.box(F, x, 0.46, 0, 0.14, 0.38, 0.78);
      k.box(W, 0, 0.47, 0.06, 0.54, 0.1, 0.52);
      k.box('brk_sand', 0, 0.75, -0.18, 0.6, 0.22, 0.05);
    }),
  blk_radio: () =>
    make('blk_radio', (k) => {
      k.box(O, 0, 0.12, 0, 0.38, 0.24, 0.16);
      k.box(D, -0.08, 0.12, 0.082, 0.2, 0.15, 0.01);
      k.box(A, 0.12, 0.12, 0.085, 0.08, 0.08, 0.008);
      k.cyl(M, 0.12, 0.12, 0.09, 0.02, 0.02, { rx: Math.PI / 2 }, 8);
      k.box(M, 0.15, 0.27, -0.04, 0.01, 0.22, 0.01, { rz: -0.4 });
    }),
  blk_wall_clock: () =>
    make('blk_wall_clock', (k) => {
      k.cyl(O, 0, 0.2, 0, 0.21, 0.05, { rx: Math.PI / 2 }, 24);
      k.cyl(W, 0, 0.2, 0.028, 0.17, 0.012, { rx: Math.PI / 2 }, 24);
      k.box(D, 0, 0.24, 0.04, 0.012, 0.09, 0.006);
      k.box(D, 0.04, 0.2, 0.04, 0.08, 0.012, 0.006);
      for (let i = 0; i < 4; i++)
        k.box(
          D,
          Math.sin(i * 1.571) * 0.14,
          0.2 + Math.cos(i * 1.571) * 0.14,
          0.04,
          0.012,
          0.03,
          0.004,
          { rz: -i * 1.571 },
        );
    }),
  blk_basket: () =>
    make('blk_basket', (k) => {
      k.cyl(O, 0, 0.15, 0, 0.22, 0.3, {}, 14, 0.19);
      for (const [x, z, c] of [
        [-0.07, 0.03, V],
        [0.08, -0.04, 'brk_sand'],
        [0, 0.09, G],
      ])
        k.cyl(c, x, 0.34, z, 0.09, 0.12, {}, 10);
      k.box(M, 0.12, 0.5, 0, 0.012, 0.3, 0.012, { rz: 0.5 });
    }),
  blk_walker: () =>
    make('blk_walker', (k) => {
      for (const x of [-0.27, 0.27])
        for (const z of [-0.2, 0.2]) k.box(M, x, 0.42, z, 0.025, 0.84, 0.025);
      for (const x of [-0.27, 0.27]) k.box(M, x, 0.84, 0, 0.04, 0.04, 0.46);
      k.box(M, 0, 0.84, 0.2, 0.58, 0.03, 0.03);
      k.box(M, 0, 0.45, -0.2, 0.58, 0.025, 0.025);
      for (const x of [-0.27, 0.27]) k.box(D, x, 0.84, 0, 0.07, 0.05, 0.2);
    }),
  blk_tea_tray: () =>
    make('blk_tea_tray', (k) => {
      k.box(O, 0, 0.012, 0, 0.42, 0.024, 0.28);
      k.cyl(W, -0.08, 0.1, 0, 0.06, 0.13, {}, 12, 0.05);
      k.box(W, -0.08, 0.17, 0, 0.1, 0.02, 0.02);
      k.box(W, -0.14, 0.1, 0, 0.05, 0.02, 0.02, { rz: 0.5 });
      for (const x of [0.08, 0.16]) {
        k.cyl(W, x, 0.05, 0.06, 0.035, 0.05, {}, 10);
        k.cyl(W, x, 0.05, -0.06, 0.035, 0.05, {}, 10);
      }
    }),
  blk_highchair: () =>
    make('blk_highchair', (k) => {
      for (const x of [-0.22, 0.22])
        for (const z of [-0.2, 0.2])
          k.box(O, x, 0.32, z, 0.04, 0.64, 0.04, { rx: z > 0 ? 0.1 : -0.1 });
      k.box(W, 0, 0.62, 0, 0.4, 0.05, 0.38);
      k.box(W, 0, 0.85, -0.18, 0.4, 0.5, 0.04);
      k.box(G, 0, 0.72, 0.22, 0.44, 0.03, 0.22);
      for (const x of [-0.2, 0.2]) k.box(W, x, 0.7, 0, 0.03, 0.14, 0.36);
    }),
  blk_kids_table: () =>
    make('blk_kids_table', (k) => {
      legs(k, 0.5, 0.5, 0.38, O);
      k.box(V, 0, 0.4, 0, 0.66, 0.04, 0.66);
      for (const x of [-0.5, 0.5]) {
        legs(k, 0.2, 0.2, 0.22, O);
        k.box(G, x, 0.24, 0, 0.26, 0.04, 0.26);
      }
      k.box(W, 0.1, 0.43, 0.05, 0.18, 0.015, 0.24, { ry: 0.3 });
      k.box(G, -0.15, 0.44, -0.1, 0.04, 0.04, 0.04);
      k.box(A, -0.1, 0.44, -0.15, 0.04, 0.04, 0.04);
    }),
  blk_schoolbag: () =>
    make('blk_schoolbag', (k) => {
      k.box(V, 0, 0.21, 0, 0.3, 0.42, 0.15);
      k.box(G, 0, 0.12, 0.085, 0.26, 0.17, 0.03);
      k.box(D, 0, 0.36, 0.08, 0.1, 0.02, 0.02);
      for (const x of [-0.1, 0.1]) k.box(D, x, 0.26, -0.09, 0.03, 0.26, 0.02);
    }),
  blk_drying_rack: () =>
    make('blk_drying_rack', (k) => {
      for (const z of [-0.2, 0.2]) {
        k.box(M, -0.4, 0.5, z, 0.025, 1, 0.025, { rz: 0.08 });
        k.box(M, 0.4, 0.5, z, 0.025, 1, 0.025, { rz: -0.08 });
      }
      for (const y of [0.35, 0.65, 0.95])
        for (const z of [-0.2, 0.2])
          k.box(M, 0, y, z, 0.85 - y * 0.1, 0.02, 0.02);
      for (let i = 0; i < 6; i++)
        k.box(
          [W, F, G, 'brk_sand', V, W][i],
          -0.3 + i * 0.12,
          0.75 - (i % 2) * 0.22,
          0,
          0.1,
          0.42 - (i % 3) * 0.08,
          0.3,
        );
    }),
  blk_toy_chest: () =>
    make('blk_toy_chest', (k) => {
      k.box(V, 0, 0.2, 0, 0.72, 0.4, 0.42);
      k.box(W, 0, 0.42, -0.02, 0.74, 0.05, 0.44);
      k.box(G, -0.2, 0.5, 0.02, 0.12, 0.1, 0.12);
      k.box(A, 0.1, 0.49, 0, 0.14, 0.08, 0.1, { ry: 0.5 });
    }),
  blk_stroller: () =>
    make('blk_stroller', (k) => {
      for (const z of [-0.3, 0.35])
        for (const x of [-0.27, 0.27])
          k.cyl(D, x, 0.12, z, 0.12, 0.04, { rz: Math.PI / 2 }, 12);
      k.box(M, 0, 0.28, 0, 0.5, 0.03, 0.9);
      k.box(F, 0, 0.46, 0.1, 0.5, 0.24, 0.6);
      k.box(F, 0, 0.66, -0.15, 0.5, 0.3, 0.05, { rx: -0.5 });
      k.box(M, 0, 0.96, -0.4, 0.5, 0.03, 0.03);
      for (const x of [-0.24, 0.24])
        k.box(M, x, 0.66, -0.4, 0.025, 0.62, 0.025, { rx: -0.3 });
    }),
  blk_uniform_stand: () =>
    make('blk_uniform_stand', (k) => {
      k.cyl(D, 0, 0.02, 0, 0.22, 0.04);
      k.cyl(M, 0, 0.9, 0, 0.02, 1.8);
      k.box(M, 0, 1.74, 0, 0.4, 0.03, 0.03);
      k.box(D, 0, 1.28, 0, 0.46, 0.75, 0.16);
      for (const s of [-1, 1])
        k.box(D, s * 0.27, 1.3, 0, 0.1, 0.6, 0.13, { rz: s * 0.1 });
      k.box('neon_violet', 0.13, 1.5, 0.085, 0.1, 0.035, 0.008);
      k.box(M, 0, 1.58, 0.085, 0.12, 0.02, 0.008);
      k.box(D, 0, 0.6, 0, 0.3, 0.62, 0.12);
    }),
  blk_suitcase: () =>
    make('blk_suitcase', (k) => {
      k.box(M, 0, 0.36, 0, 0.46, 0.72, 0.26);
      for (const x of [-0.12, 0.12]) k.box(D, x, 0.36, 0.135, 0.03, 0.7, 0.012);
      k.box(D, 0, 0.76, 0, 0.26, 0.05, 0.04);
      k.box('neon_violet', 0.17, 0.6, 0.135, 0.06, 0.02, 0.008);
      for (const x of [-0.17, 0.17])
        k.cyl(D, x, 0.02, 0, 0.03, 0.04, { rz: Math.PI / 2 }, 8);
    }),
  blk_purifier: () =>
    make('blk_purifier', (k) => {
      k.cyl(W, 0, 0.5, 0, 0.17, 1, {}, 16, 0.15);
      k.box('neon_violet', 0, 0.85, 0.16, 0.09, 0.02, 0.01);
      k.box(D, 0, 0.6, 0.15, 0.2, 0.3, 0.02);
      k.cyl(D, 0, 1.01, 0, 0.13, 0.02, {}, 16);
    }),
  blk_coffee_machine: () =>
    make('blk_coffee_machine', (k) => {
      k.box(W, 0, 0.17, -0.04, 0.26, 0.34, 0.24);
      k.box(D, 0, 0.3, 0.09, 0.22, 0.1, 0.04);
      k.box(D, 0, 0.06, 0.06, 0.16, 0.02, 0.14);
      k.cyl(W, 0, 0.1, 0.08, 0.03, 0.05, {}, 10);
      k.box('neon_violet', 0.09, 0.22, 0.085, 0.03, 0.03, 0.008);
    }),
  blk_dock: () =>
    make('blk_dock', (k) => {
      k.cyl(W, 0, 0.025, 0, 0.22, 0.05, {}, 20);
      k.cyl('neon_violet', 0, 0.054, 0, 0.18, 0.008, {}, 20);
      k.cyl(W, 0, 0.06, 0, 0.13, 0.012, {}, 20);
      k.box(D, 0, 0.1, 0, 0.14, 0.06, 0.14);
      for (const a of [0, 1.57, 3.14, 4.71])
        k.box(
          M,
          Math.sin(a) * 0.13,
          0.12,
          Math.cos(a) * 0.13,
          0.1,
          0.01,
          0.02,
          { ry: a },
        );
    }),
  blk_badge: () =>
    make('blk_badge', (k) => {
      k.box(D, 0, 0.15, 0, 0.34, 0.3, 0.025);
      k.box(W, 0, 0.19, 0.015, 0.26, 0.14, 0.008);
      k.box('neon_violet', 0, 0.06, 0.015, 0.26, 0.03, 0.008);
    }),
  blk_elevator: () =>
    make('blk_elevator', (k) => {
      for (const x of [-0.86, 0.86]) k.box(M, x, 1.2, 0, 0.1, 2.4, 0.2);
      k.box(M, 0, 2.38, 0, 1.82, 0.1, 0.2);
      for (const x of [-0.4, 0.4]) {
        k.box('trim', x, 1.1, -0.02, 0.78, 2.18, 0.08);
        k.box(D, x, 1.1, 0.03, 0.62, 2.0, 0.01);
      }
      k.box(D, 0, 1.1, 0.03, 0.03, 2.18, 0.03);
      k.box(D, 1.2, 1.1, 0, 0.16, 0.34, 0.05);
      k.box(A, 1.2, 1.17, 0.03, 0.06, 0.06, 0.01);
      k.box(A, 1.2, 1.03, 0.03, 0.06, 0.06, 0.01);
      k.box(D, 0, 2.66, 0.02, 0.7, 0.26, 0.05);
      k.box(A, 0, 2.66, 0.05, 0.46, 0.04, 0.01);
      for (const x of [-0.18, 0.18]) k.box(A, x, 2.7, 0.05, 0.05, 0.04, 0.01);
    }),
};

Object.assign(models, extraModels);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(models);
