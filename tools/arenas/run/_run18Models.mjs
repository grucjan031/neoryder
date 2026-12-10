// Modele koszar Kurogane Arms (run18). Przód i strona użytkownika: +Z; plecy mebli ściennych w −Z.
// node tools/arenas/run/_run18Models.mjs [model…] → public/assets/models/city/brk_*.glb
import { SphereGeometry, TorusGeometry } from 'three';
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const TAU = Math.PI * 2;
const OLIVE = 'brk_olive',
  SAND = 'brk_sand',
  DARK = 'brk_dark',
  CLOTH = 'brk_blanket',
  PAINT = 'brk_yellow',
  STEEL = 'mtr_steel',
  BLACK = 'mtr_black',
  WHITE = 'mtr_white',
  TILE = 'brk_tile';
const hash = (a, b = 0) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

/** Prycza piętrowa 1 × 1,95 × 2,1; wezgłowie przy −Z. `messy` rozrzuca górny koc. */
function bunk(messy) {
  return () => {
    const k = kit();
    for (const x of [-0.46, 0.46])
      for (const z of [-1, 1])
        k.span(DARK, x - 0.04, x + 0.04, 0, 1.95, z - 0.04, z + 0.04);
    for (const z of [-1, 1])
      for (const y of [0.62, 1.55, 1.85])
        k.span(DARK, -0.42, 0.42, y - 0.03, y + 0.03, z - 0.03, z + 0.03);
    for (const [i, y] of [0.36, 1.3].entries()) {
      for (const x of [-0.46, 0.46])
        k.span(DARK, x - 0.03, x + 0.03, y - 0.06, y + 0.04, -0.96, 0.96);
      k.span(SAND, -0.43, 0.43, y, y + 0.16, -0.95, 0.95);
      const z0 = messy && i ? 0.1 : -0.42;
      k.span(CLOTH, -0.47, 0.47, y + 0.05, y + 0.21, z0, 0.93);
      k.span(WHITE, -0.47, 0.47, y + 0.14, y + 0.225, z0 - 0.16, z0);
      k.box(WHITE, messy && i ? 0.06 : 0, y + 0.22, -0.74, 0.6, 0.13, 0.32, {
        ry: messy && i ? 0.35 : 0,
      });
    }
    // Drabinka z boku od strony nóg.
    for (const z of [0.5, 0.82])
      k.span(DARK, 0.5, 0.54, 0, 1.7, z - 0.02, z + 0.02);
    for (let i = 0; i < 5; i++)
      k.span(DARK, 0.5, 0.54, 0.28 + i * 0.3, 0.32 + i * 0.3, 0.5, 0.82);
    k.box(PAINT, 0, 1.7, 1.036, 0.3, 0.12, 0.012);
    return k.finish();
  };
}

/** Szafki żołnierskie 1,5 × 2 × 0,55; `open` pokazuje środkową z mundurem. */
function lockers(open) {
  return () => {
    const k = kit();
    k.span(DARK, -0.75, 0.75, 0, 0.1, -0.24, 0.22);
    k.span(OLIVE, -0.75, 0.75, 0.1, 2, -0.275, -0.23);
    for (const y of [0.1, 1.95])
      k.span(OLIVE, -0.75, 0.75, y, y + 0.05, -0.23, 0.22);
    for (const x of [-0.75, -0.265, 0.235, 0.72])
      k.span(OLIVE, x, x + 0.03, 0.15, 1.95, -0.23, 0.22);
    for (let i = 0; i < 3; i++) {
      const x = -0.49 + i * 0.49;
      if (open && i === 1) {
        k.box(OLIVE, x + 0.24, 1.05, 0.45, 0.03, 1.78, 0.46);
        k.box('vlt_paper', x + 0.22, 1.5, 0.42, 0.012, 0.22, 0.16);
        k.span(STEEL, x - 0.22, x + 0.22, 1.6, 1.63, -0.23, 0.2);
        k.box(CLOTH, x - 0.02, 1.2, -0.02, 0.34, 0.7, 0.2);
        k.box(SAND, x + 0.02, 1.7, -0.02, 0.3, 0.14, 0.24);
        for (const s of [-0.09, 0.09])
          k.box(BLACK, x + s, 0.24, 0.04, 0.11, 0.18, 0.28);
        continue;
      }
      k.span(OLIVE, x - 0.22, x + 0.22, 0.17, 1.93, 0.2, 0.25);
      for (let j = 0; j < 4; j++)
        k.box(BLACK, x, 1.62 + j * 0.06, 0.252, 0.26, 0.022, 0.012);
      k.box(STEEL, x + 0.16, 1.05, 0.265, 0.035, 0.16, 0.035);
      k.box('vlt_paper', x, 1.45, 0.254, 0.16, 0.07, 0.012);
    }
    return k.finish();
  };
}

/** Skrzynia żołnierska 0,9 × 0,48 × 0,46; zamek na +Z. */
function footlocker() {
  const k = kit();
  k.span(OLIVE, -0.45, 0.45, 0.02, 0.34, -0.23, 0.22);
  k.span(OLIVE, -0.47, 0.47, 0.36, 0.48, -0.24, 0.24);
  k.span(BLACK, -0.44, 0.44, 0.34, 0.36, -0.22, 0.21);
  for (const x of [-0.3, 0.3]) k.box(STEEL, x, 0.35, 0.235, 0.07, 0.12, 0.03);
  k.box(PAINT, 0, 0.2, 0.226, 0.3, 0.1, 0.012);
  return k.finish();
}

/** Stół stołówkowy z ławami 3 × 0,78 × 1,9; ławy po ±Z. */
function messTable() {
  const k = kit();
  k.span(SAND, -1.5, 1.5, 0.72, 0.78, -0.4, 0.4);
  k.span(STEEL, -1.52, 1.52, 0.69, 0.74, -0.42, 0.42);
  for (const s of [-1, 1])
    k.span(SAND, -1.5, 1.5, 0.42, 0.48, s * 0.78 - 0.16, s * 0.78 + 0.16);
  for (const x of [-1.1, 1.1]) {
    k.span(DARK, x - 0.05, x + 0.05, 0, 0.69, -0.06, 0.06);
    k.span(DARK, x - 0.04, x + 0.04, 0.34, 0.42, -0.9, 0.9);
    k.span(DARK, x - 0.04, x + 0.04, 0, 0.08, -0.85, 0.85);
    for (const s of [-1, 1])
      k.span(
        DARK,
        x - 0.03,
        x + 0.03,
        0.08,
        0.34,
        s * 0.78 - 0.04,
        s * 0.78 + 0.04,
      );
  }
  for (const [x, z] of [
    [-0.9, 0.2],
    [0.35, -0.2],
    [1.05, 0.2],
  ]) {
    k.box(STEEL, x, 0.795, z, 0.42, 0.03, 0.3);
    k.box(PAINT, x - 0.1, 0.82, z, 0.13, 0.03, 0.18);
    k.box(OLIVE, x + 0.08, 0.82, z + 0.05, 0.15, 0.03, 0.12);
    k.cyl(WHITE, x + 0.3, 0.83, z, 0.04, 0.1, {}, 12);
  }
  return k.finish();
}

/** Lada wydawcza 4 × 1,9 × 1,1: goście po +Z, obsługa po −Z. */
function servery() {
  const k = kit();
  k.span(TILE, -2, 2, 0.08, 0.88, -0.4, 0.3);
  k.span(DARK, -1.95, 1.95, 0, 0.08, -0.35, 0.25);
  k.span(STEEL, -2, 2, 0.88, 0.94, -0.5, 0.36);
  for (let i = 0; i < 4; i++) {
    const x = -1.5 + i;
    k.span(BLACK, x - 0.4, x + 0.4, 0.93, 0.96, -0.36, 0.14);
    k.span(
      [PAINT, OLIVE, 'vlt_paper', SAND][i],
      x - 0.35,
      x + 0.35,
      0.94,
      0.985,
      -0.31,
      0.09,
    );
  }
  for (const z of [0.42, 0.5, 0.58])
    k.cyl(STEEL, 0, 0.84, z, 0.018, 4, { rz: Q }, 8);
  for (const x of [-1.8, 0, 1.8])
    k.span(STEEL, x - 0.03, x + 0.03, 0.79, 0.825, 0.3, 0.6);
  for (const x of [-1.96, 0, 1.96])
    k.span(STEEL, x - 0.025, x + 0.025, 0.94, 1.86, -0.3, -0.25);
  k.span(STEEL, -2, 2, 1.82, 1.9, -0.42, 0.14);
  k.span('light_panel', -1.9, 1.9, 1.8, 1.82, -0.2, -0.08);
  return k.finish();
}

/** Kuchnia polowa 2,4 × 2,5 × 0,9 z garnkami i okapem. */
function range() {
  const k = kit();
  k.span(STEEL, -1.2, 1.2, 0.1, 0.92, -0.45, 0.42);
  k.span(DARK, -1.15, 1.15, 0, 0.1, -0.4, 0.36);
  for (const x of [-0.6, 0.6]) {
    k.span(BLACK, x - 0.5, x + 0.5, 0.2, 0.68, 0.42, 0.45);
    k.box(STEEL, x, 0.64, 0.49, 0.8, 0.035, 0.035);
    for (let i = 0; i < 3; i++)
      k.cyl(BLACK, x - 0.3 + i * 0.3, 0.8, 0.44, 0.04, 0.05, { rx: Q }, 12);
    for (const z of [-0.2, 0.2]) k.cyl(BLACK, x, 0.935, z, 0.19, 0.03, {}, 20);
  }
  k.cyl(STEEL, -0.6, 1.16, -0.18, 0.24, 0.42, {}, 20);
  k.cyl(DARK, -0.6, 1.38, -0.18, 0.25, 0.03, {}, 20);
  k.cyl(STEEL, 0.6, 1.08, 0.16, 0.2, 0.26, {}, 20);
  k.prism(
    STEEL,
    [
      [-1.3, 1.95],
      [1.3, 1.95],
      [1.3, 2.1],
      [0.5, 2.5],
      [-0.5, 2.5],
      [-1.3, 2.1],
    ],
    -0.45,
    0.45,
  );
  k.span('light_panel', -0.9, 0.9, 1.93, 1.95, -0.1, 0.1);
  return k.finish();
}

/** Stół roboczy 2,4 × 1,2 × 0,8 z deską i skrzynkami. */
function prepTable() {
  const k = kit();
  k.span(STEEL, -1.2, 1.2, 0.86, 0.92, -0.4, 0.4);
  k.span(STEEL, -1.14, 1.14, 0.22, 0.26, -0.36, 0.36);
  for (const x of [-1.12, 1.12])
    for (const z of [-0.34, 0.34])
      k.span(STEEL, x - 0.03, x + 0.03, 0, 0.86, z - 0.03, z + 0.03);
  k.box('wood', -0.4, 0.94, 0.05, 0.6, 0.05, 0.36);
  for (let i = 0; i < 4; i++)
    k.cyl(PAINT, -0.55 + i * 0.1, 0.99, 0.05, 0.035, 0.05, {}, 10);
  k.box(OLIVE, 0.6, 1.02, -0.08, 0.5, 0.2, 0.36);
  for (let i = 0; i < 5; i++)
    k.add(SAND, new SphereGeometry(0.075, 10, 8), {
      x: 0.42 + i * 0.09,
      y: 1.13,
      z: -0.08 + (i % 2) * 0.1 - 0.05,
    });
  for (const x of [-0.7, 0, 0.7])
    k.box(x ? OLIVE : SAND, x, 0.42, 0, 0.5, 0.32, 0.5);
  return k.finish();
}

/** Chłodziarka 1,4 × 2,1 × 0,8. */
function fridge() {
  const k = kit();
  k.span(STEEL, -0.7, 0.7, 0.08, 2.1, -0.4, 0.34);
  k.span(DARK, -0.66, 0.66, 0, 0.08, -0.36, 0.3);
  for (const s of [-1, 1]) {
    k.box(STEEL, s * 0.345, 0.98, 0.37, 0.66, 1.72, 0.06);
    k.box(DARK, s * 0.07, 1.05, 0.43, 0.035, 0.6, 0.05);
  }
  k.box(BLACK, 0, 1.97, 0.35, 0.5, 0.12, 0.03);
  k.box('neon_green', 0.1, 1.97, 0.368, 0.16, 0.05, 0.01);
  return k.finish();
}

/** Stanowisko prysznicowe 1,2 × 2,1 × 1,2; plecy na ścianie w z = 0. */
function shower() {
  const k = kit();
  for (const x of [-0.6, 0.6]) k.span(TILE, x - 0.05, x + 0.05, 0, 2, 0, 1.2);
  for (const x of [-0.6, 0.6])
    k.span(STEEL, x - 0.06, x + 0.06, 2, 2.06, 0, 1.22);
  k.cyl(STEEL, 0, 1.6, 0.05, 0.018, 1.1, {}, 8);
  k.cyl(STEEL, 0, 2.14, 0.16, 0.018, 0.26, { rx: Q }, 8);
  k.cyl(STEEL, 0, 2.09, 0.28, 0.03, 0.08, {}, 14, 0.11);
  k.cyl(STEEL, 0, 1.08, 0.07, 0.06, 0.07, { rx: Q }, 14);
  k.box(WHITE, 0.4, 1.2, 0.06, 0.2, 0.03, 0.12);
  k.cyl(DARK, 0, 0.012, 0.6, 0.09, 0.02, {}, 16);
  return k.finish();
}

/** Umywalki 3 × 2,1 × 0,5 z lustrami; plecy w z = 0. */
function sinks() {
  const k = kit();
  k.span(STEEL, -1.5, 1.5, 0.74, 0.8, 0, 0.5);
  k.span(WHITE, -1.5, 1.5, 0.8, 0.9, 0.44, 0.5);
  k.span(WHITE, -1.5, 1.5, 0.8, 0.98, 0, 0.06);
  for (let i = 0; i <= 4; i++)
    k.span(
      WHITE,
      i === 4 ? 1.44 : -1.5 + i * 0.735,
      i === 4 ? 1.5 : -1.44 + i * 0.735,
      0.8,
      0.9,
      0.06,
      0.44,
    );
  for (let i = 0; i < 4; i++) {
    const x = -1.1 + i * 0.735;
    k.cyl(STEEL, x, 1.08, 0.1, 0.018, 0.22, {}, 8);
    k.cyl(STEEL, x, 1.18, 0.17, 0.018, 0.16, { rx: Q }, 8);
    k.span(DARK, x - 0.29, x + 0.29, 1.26, 1.96, 0, 0.04);
    k.span('brk_mirror', x - 0.26, x + 0.26, 1.29, 1.93, 0.04, 0.05);
  }
  for (const x of [-1.3, 1.3])
    k.span(STEEL, x - 0.03, x + 0.03, 0, 0.74, 0.1, 0.16);
  k.span('light_panel', -1.4, 1.4, 2.04, 2.1, 0.02, 0.12);
  return k.finish();
}

/** Kabina WC 1 × 2 × 1,4; plecy w z = 0, drzwi na +Z. */
function stall(ajar) {
  return () => {
    const k = kit();
    for (const x of [-0.47, 0.47])
      k.span(OLIVE, x - 0.025, x + 0.025, 0.15, 2, 0, 1.36);
    for (const x of [-0.43, 0.43])
      k.span(OLIVE, x - 0.06, x + 0.06, 0, 2, 1.36, 1.4);
    if (ajar) k.box(OLIVE, -0.37, 1.1, 1.74, 0.03, 1.8, 0.72);
    else k.span(OLIVE, -0.37, 0.37, 0.2, 1.97, 1.365, 1.395);
    k.span(WHITE, -0.2, 0.2, 0.4, 0.8, 0.02, 0.2);
    k.cyl(WHITE, 0, 0.2, 0.46, 0.2, 0.4, {}, 20, 0.13);
    k.cyl(BLACK, 0, 0.415, 0.46, 0.21, 0.03, {}, 20);
    k.cyl(WHITE, 0.4, 0.75, 0.5, 0.06, 0.1, { rz: Q }, 14);
    return k.finish();
  };
}

/** Ławka ze sztangą 1,95 × 1,37 × 1,5; głowa ćwiczącego przy −Z. */
function benchPress() {
  const k = kit();
  k.span(BLACK, -0.16, 0.16, 0.42, 0.52, -0.65, 0.6);
  for (const z of [-0.5, 0.5]) {
    k.span(STEEL, -0.04, 0.04, 0.06, 0.42, z - 0.04, z + 0.04);
    k.span(STEEL, -0.3, 0.3, 0, 0.06, z - 0.05, z + 0.05);
  }
  for (const s of [-1, 1]) {
    k.span(PAINT, s * 0.55 - 0.04, s * 0.55 + 0.04, 0, 1.15, -0.62, -0.54);
    k.span(PAINT, s * 0.55 - 0.05, s * 0.55 + 0.05, 0, 0.07, -0.85, -0.25);
    k.box(PAINT, s * 0.55, 1.07, -0.48, 0.08, 0.06, 0.12);
    k.cyl(BLACK, s * 0.78, 1.14, -0.48, 0.23, 0.05, { rz: Q }, 24);
    k.cyl(BLACK, s * 0.85, 1.14, -0.48, 0.19, 0.05, { rz: Q }, 24);
    k.cyl(PAINT, s * 0.9, 1.14, -0.48, 0.06, 0.03, { rz: Q }, 14);
  }
  k.cyl(STEEL, 0, 1.14, -0.48, 0.02, 1.95, { rz: Q }, 10);
  return k.finish();
}

/** Stojak hantli 2,2 × 1 × 0,6; dostęp z +Z. */
function dumbbells() {
  const k = kit();
  for (const x of [-1.05, 1.05])
    k.span(DARK, x - 0.04, x + 0.04, 0, 1, -0.28, 0.24);
  for (const [y, z] of [
    [0.3, 0.06],
    [0.82, -0.08],
  ]) {
    k.span(STEEL, -1.01, 1.01, y - 0.04, y, z - 0.16, z + 0.16);
    for (let i = 0; i < 6; i++) {
      const x = -0.84 + i * 0.336,
        r = 0.07 + i * 0.008;
      k.cyl(STEEL, x, y + r, z, 0.018, 0.3, { rx: Q }, 8);
      for (const s of [-1, 1])
        k.cyl(
          i % 2 ? BLACK : PAINT,
          x,
          y + r,
          z + s * 0.12,
          r,
          0.1,
          { rx: Q },
          6,
        );
    }
  }
  return k.finish();
}

/** Worek treningowy zwisający ze stropu: y = 0 to strop, dół na −3,3. */
function punchBag() {
  const k = kit();
  k.cyl(STEEL, 0, -0.03, 0, 0.12, 0.06, {}, 12);
  k.cyl(STEEL, 0, -0.85, 0, 0.015, 1.64, {}, 6);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4;
    k.box(
      STEEL,
      Math.cos(a) * 0.09,
      -1.82,
      Math.sin(a) * 0.09,
      0.02,
      0.34,
      0.02,
    );
  }
  k.cyl(BLACK, 0, -2.62, 0, 0.2, 1.3, {}, 20);
  for (const y of [-2.1, -2.62, -3.14])
    k.cyl(PAINT, 0, y, 0, 0.206, 0.06, {}, 20);
  return k.finish();
}

/** Bieżnia 0,86 × 1,4 × 1,9; biegnący patrzy na −Z. */
function treadmill() {
  const k = kit();
  k.span(DARK, -0.42, 0.42, 0, 0.16, -0.95, 0.95);
  k.span(BLACK, -0.27, 0.27, 0.15, 0.18, -0.8, 0.93);
  for (const s of [-1, 1]) {
    k.span(STEEL, s * 0.39 - 0.03, s * 0.39 + 0.03, 0.16, 1.2, -0.82, -0.74);
    k.span(STEEL, s * 0.39 - 0.025, s * 0.39 + 0.025, 0.95, 1, -0.74, 0);
  }
  k.box(DARK, 0, 1.28, -0.78, 0.86, 0.32, 0.1, { rx: -0.4 });
  k.box('neon_green', 0, 1.3, -0.715, 0.4, 0.12, 0.012, { rx: -0.4 });
  return k.finish();
}

/** Stanowisko strzeleckie 1,9 × 2,3 × 1,1; strzelec po +Z, tor po −Z. */
function rangeBooth() {
  const k = kit();
  for (const s of [-1, 1]) {
    k.span(DARK, s * 0.9 - 0.05, s * 0.9 + 0.05, 0, 2.3, -0.55, 0.55);
    k.span(PAINT, s * 0.9 - 0.06, s * 0.9 + 0.06, 1.2, 1.3, -0.56, 0.56);
  }
  k.span(STEEL, -0.85, 0.85, 0.92, 0.98, -0.5, 0.1);
  k.span(DARK, -0.85, 0.85, 0, 0.92, -0.44, -0.36);
  k.span(DARK, -0.85, 0.85, 2.18, 2.3, -0.55, 0.55);
  k.span('light_panel', -0.6, 0.6, 2.16, 2.18, -0.1, 0.1);
  k.box(OLIVE, 0.5, 1.04, -0.2, 0.3, 0.12, 0.2);
  for (let i = 0; i < 5; i++)
    k.cyl('vlt_brass', 0.4 + i * 0.05, 1.12, -0.2, 0.014, 0.05, {}, 8);
  // Ochronniki słuchu na blacie.
  k.add(PAINT, new TorusGeometry(0.1, 0.014, 8, 18, Math.PI), {
    x: -0.5,
    y: 1.04,
    z: -0.15,
  });
  for (const s of [-1, 1])
    k.cyl(BLACK, -0.5 + s * 0.1, 1.03, -0.15, 0.05, 0.05, { rz: Q }, 14);
  return k.finish();
}

/** Tarcza na wózku szynowym: y = 0 to strop, lico na +Z. */
function target() {
  const k = kit();
  k.box(DARK, 0, -0.1, 0, 0.3, 0.16, 0.3);
  for (const x of [-0.11, 0.11]) k.cyl(STEEL, x, -0.95, 0, 0.012, 1.6, {}, 6);
  k.box('vlt_paper', 0, -2.2, 0, 0.6, 1, 0.02);
  k.cyl(BLACK, 0, -1.9, 0.014, 0.11, 0.01, { rx: Q }, 20);
  k.prism(
    BLACK,
    [
      [-0.22, -2.6],
      [0.22, -2.6],
      [0.24, -2.15],
      [0.08, -2.03],
      [-0.08, -2.03],
      [-0.24, -2.15],
    ],
    0.01,
    0.018,
  );
  for (const [r, z] of [
    [0.13, 0.022],
    [0.09, 0.026],
  ])
    k.cyl(r > 0.1 ? WHITE : PAINT, 0, -2.34, z, r, 0.006, { rx: Q }, 20);
  for (let i = 0; i < 6; i++)
    k.cyl(
      WHITE,
      (hash(i) - 0.5) * 0.36,
      -2.3 + (hash(i, 3) - 0.5) * 0.5,
      0.032,
      0.012,
      0.004,
      { rx: Q },
      8,
    );
  return k.finish();
}

/** Karabin ustawiony pionowo, lufa w górę, przód ku +Z. */
function rifle(k, x, y, z, m = BLACK) {
  k.box(m, x, y + 0.42, z, 0.05, 0.36, 0.1);
  k.box(m, x, y + 0.14, z - 0.02, 0.045, 0.26, 0.13);
  k.cyl(STEEL, x, y + 0.7, z + 0.01, 0.014, 0.3, {}, 8);
  k.box(DARK, x, y + 0.62, z, 0.06, 0.18, 0.07);
  k.box(DARK, x, y + 0.36, z + 0.1, 0.035, 0.09, 0.16);
  k.box(DARK, x, y + 0.5, z - 0.08, 0.035, 0.16, 0.05);
}

/** Stojak na karabiny 2,4 × 1,9 × 0,5; plecy w −Z. */
function rifleRack() {
  const k = kit();
  k.span(OLIVE, -1.2, 1.2, 0, 1.9, -0.25, -0.2);
  for (const x of [-1.2, 1.14]) k.span(OLIVE, x, x + 0.06, 0, 1.9, -0.2, 0.22);
  for (const y of [0, 0.94]) {
    k.span(OLIVE, -1.14, 1.14, y, y + 0.06, -0.2, 0.22);
    k.span(STEEL, -1.14, 1.14, y + 0.64, y + 0.68, -0.14, -0.1);
  }
  k.span(OLIVE, -1.14, 1.14, 1.86, 1.9, -0.2, 0.22);
  for (let i = 0; i < 8; i++) {
    if (i !== 5) rifle(k, -0.98 + i * 0.28, 0.06, 0.02, i % 3 ? BLACK : DARK);
    // Górna półka: hełmy.
    if (i % 2 === 0) {
      const x = -0.84 + i * 0.28;
      k.add(CLOTH, new SphereGeometry(0.14, 16, 8, 0, TAU, 0, Q), {
        x,
        y: 1.06,
        z: 0,
      });
      k.cyl(CLOTH, x, 1.03, 0, 0.14, 0.06, {}, 16);
      k.box(BLACK, x, 1.1, 0.12, 0.2, 0.06, 0.06);
    }
  }
  k.span(PAINT, -1.2, 1.2, 1.78, 1.84, 0.2, 0.235);
  return k.finish();
}

/** Stos skrzyń amunicyjnych 1,1 × 0,46·n × 0,58. */
function ammo(n) {
  return () => {
    const k = kit();
    for (let i = 0; i < n; i++) {
      const y = i * 0.46,
        dx = (hash(i, 4) - 0.5) * 0.12;
      k.span(
        i % 2 ? SAND : OLIVE,
        -0.5 + dx,
        0.5 + dx,
        y + 0.03,
        y + 0.45,
        -0.27,
        0.27,
      );
      for (const x of [-0.36, 0.36])
        k.span(DARK, x - 0.05 + dx, x + 0.05 + dx, y, y + 0.46, -0.29, 0.29);
      k.box(PAINT, dx, y + 0.24, 0.274, 0.3, 0.1, 0.012);
    }
    return k.finish();
  };
}

/** Pralka z suszarką 0,9 × 2 × 0,85; bęben na +Z. */
function washer() {
  const k = kit();
  for (const [i, y] of [0, 1].entries()) {
    k.span(WHITE, -0.45, 0.45, y + 0.02, y + 0.98, -0.42, 0.38);
    k.add(STEEL, new TorusGeometry(0.27, 0.045, 10, 28), {
      y: y + 0.45,
      z: 0.39,
    });
    k.cyl(BLACK, 0, y + 0.45, 0.375, 0.26, 0.03, { rx: Q }, 28);
    k.box(DARK, 0, y + 0.88, 0.39, 0.8, 0.12, 0.03);
    k.box(
      i ? 'neon_amber' : 'neon_green',
      0.2,
      y + 0.88,
      0.41,
      0.16,
      0.05,
      0.012,
    );
    k.cyl(STEEL, -0.28, y + 0.88, 0.42, 0.035, 0.04, { rx: Q }, 12);
  }
  return k.finish();
}

/** Regał z mundurami 2,4 × 2,1 × 0,6. */
function uniformShelf() {
  const k = kit();
  for (const x of [-1.17, 0, 1.17])
    for (const z of [-0.26, 0.26])
      k.span(DARK, x - 0.03, x + 0.03, 0, 2.1, z - 0.03, z + 0.03);
  for (let r = 0; r < 4; r++) {
    const y = 0.14 + r * 0.6;
    k.span(STEEL, -1.18, 1.18, y - 0.04, y, -0.28, 0.28);
    if (r === 3) continue;
    for (let i = 0; i < 5; i++) {
      const x = -0.92 + i * 0.46,
        n = 2 + Math.floor(hash(i, r) * 4);
      if (r === 0) {
        for (const s of [-0.08, 0.08]) {
          k.box(BLACK, x + s, y + 0.13, -0.04, 0.11, 0.26, 0.13);
          k.box(BLACK, x + s, y + 0.05, 0.08, 0.11, 0.1, 0.16);
        }
      } else
        for (let j = 0; j < n; j++)
          k.box(
            [CLOTH, OLIVE, SAND, WHITE][(i + r) % 4],
            x,
            y + 0.04 + j * 0.08,
            0,
            0.36,
            0.07,
            0.4,
          );
    }
  }
  return k.finish();
}

/** Wózek na pranie 1,06 × 1 × 0,76. */
function laundryCart() {
  const k = kit();
  k.span(SAND, -0.5, 0.5, 0.2, 0.8, -0.35, 0.35);
  for (const x of [-0.5, 0.5])
    k.span(STEEL, x - 0.03, x + 0.03, 0.14, 0.86, -0.38, 0.38);
  for (const z of [-0.36, 0.36])
    k.span(STEEL, -0.47, 0.47, 0.78, 0.85, z - 0.03, z + 0.03);
  for (const x of [-0.42, 0.42])
    for (const z of [-0.28, 0.28])
      k.cyl(BLACK, x, 0.07, z, 0.07, 0.05, { rz: Q }, 14);
  for (let i = 0; i < 4; i++)
    k.box(
      [CLOTH, WHITE, OLIVE, CLOTH][i],
      -0.3 + i * 0.2,
      0.84,
      (i % 2) * 0.14 - 0.07,
      0.34,
      0.16,
      0.34,
      { ry: i, rz: 0.2 },
    );
  return k.finish();
}

/** Łóżko ambulatorium 0,92 × 2,16 z kroplówką; wezgłowie przy −Z. */
function medBed() {
  const k = kit();
  for (const x of [-0.42, 0.42])
    for (const z of [-0.9, 0.9]) {
      k.span(STEEL, x - 0.025, x + 0.025, 0.1, 0.5, z - 0.025, z + 0.025);
      k.cyl(BLACK, x, 0.06, z, 0.06, 0.04, { rz: Q }, 12);
    }
  k.span(STEEL, -0.46, 0.46, 0.46, 0.54, -1.02, 1.02);
  k.span(WHITE, -0.43, 0.43, 0.54, 0.68, -1, 1);
  k.span('brk_mint', -0.48, 0.48, 0.5, 0.71, -0.2, 0.98);
  k.box(WHITE, 0, 0.74, -0.72, 0.6, 0.12, 0.34);
  for (const [z, h] of [
    [-1.05, 1.1],
    [1.05, 0.82],
  ])
    k.span(STEEL, -0.46, 0.46, 0.4, h, z - 0.03, z + 0.03);
  k.cyl(STEEL, 0.66, 0.95, -0.8, 0.015, 1.9, {}, 8);
  k.cyl(STEEL, 0.66, 0.03, -0.8, 0.2, 0.05, {}, 5);
  k.box('brk_mint', 0.66, 1.74, -0.74, 0.14, 0.24, 0.05);
  return k.finish();
}

/** Parawan 2,1 × 2,1 na stojaku, sfałdowany wzdłuż X. */
function curtain() {
  const k = kit();
  for (let i = 0; i < 20; i++)
    k.box(
      'brk_mint',
      -0.95 + i * 0.1,
      1.1,
      i % 2 ? 0.03 : -0.03,
      0.12,
      1.8,
      0.03,
      { ry: i % 2 ? 0.5 : -0.5 },
    );
  k.cyl(STEEL, 0, 2.06, 0, 0.02, 2.1, { rz: Q }, 8);
  for (const x of [-1.04, 1.04]) {
    k.cyl(STEEL, x, 1.03, 0, 0.022, 2.06, {}, 8);
    k.box(STEEL, x, 0.02, 0, 0.06, 0.04, 0.5);
  }
  return k.finish();
}

/** Szafka leków 1,2 × 2,2 × 0,45 z przeszklonymi półkami. */
function medCabinet() {
  const k = kit();
  k.span(WHITE, -0.6, 0.6, 0, 0.8, -0.22, 0.2);
  for (const s of [-1, 1]) {
    k.box(WHITE, s * 0.295, 0.42, 0.215, 0.56, 0.7, 0.03);
    k.box(STEEL, s * 0.06, 0.5, 0.24, 0.025, 0.16, 0.03);
    k.span(WHITE, s * 0.57 - 0.03, s * 0.57 + 0.03, 0.8, 2, -0.22, 0.2);
  }
  k.span(WHITE, -0.54, 0.54, 0.8, 2, -0.22, -0.18);
  for (const y of [0.8, 1.18, 1.56, 1.96])
    k.span(WHITE, -0.54, 0.54, y, y + 0.04, -0.18, 0.16);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 6; i++) {
      const h = 0.1 + hash(i, r) * 0.14;
      k.cyl(
        [PAINT, 'brk_mint', SAND, 'mtr_navy'][(i + r) % 4],
        -0.43 + i * 0.17,
        0.84 + r * 0.38 + h / 2,
        0,
        0.05,
        h,
        {},
        10,
      );
    }
  k.span('glass_clear', -0.54, 0.54, 0.84, 1.96, 0.17, 0.185);
  // Zielony krzyż.
  k.box('neon_green', 0, 2.1, 0, 0.2, 0.07, 0.03);
  k.box('neon_green', 0, 2.1, 0, 0.07, 0.2, 0.034);
  return k.finish();
}

/** Krzesło sali odpraw; siedzi się przodem do +Z. */
function chair() {
  const k = kit();
  for (const x of [-0.22, 0.22]) {
    k.span(STEEL, x - 0.015, x + 0.015, 0, 0.44, 0.17, 0.2);
    k.span(STEEL, x - 0.015, x + 0.015, 0, 0.9, -0.22, -0.19);
  }
  k.span(OLIVE, -0.24, 0.24, 0.43, 0.48, -0.2, 0.22);
  k.span(OLIVE, -0.25, 0.25, 0.62, 0.92, -0.2, -0.16);
  return k.finish();
}

/** Mównica 0,8 × 1,4 × 0,6; mówca po −Z, publiczność po +Z. */
function lectern() {
  const k = kit();
  k.span(OLIVE, -0.34, 0.34, 0.06, 1.02, -0.2, 0.22);
  k.span(DARK, -0.4, 0.4, 0, 0.06, -0.28, 0.28);
  k.box(DARK, 0, 1.06, 0, 0.8, 0.05, 0.56, { rx: -0.2 });
  k.box(PAINT, 0, 0.62, 0.226, 0.34, 0.34, 0.012, { rz: Math.PI / 4 });
  k.cyl(BLACK, 0.2, 1.24, 0.1, 0.01, 0.34, { rx: -0.3 }, 6);
  k.add(BLACK, new SphereGeometry(0.035, 10, 8), { x: 0.2, y: 1.41, z: 0.05 });
  return k.finish();
}

/** Transporter opancerzony 7,2 × 3 × 3; przód na +X. */
function apc() {
  const k = kit();
  // Kadłub: przekroje o ściętych burtach od tyłu do dziobu.
  const ring = (x, w0, y0, w1, y1, w2, y2) => [
    [x, y0, -w0],
    [x, y0, w0],
    [x, y1, w1],
    [x, y2, w2],
    [x, y2, -w2],
    [x, y1, -w1],
  ];
  const hull = [
    ring(-3.5, 0.85, 0.75, 1.2, 1.35, 0.95, 2.1),
    ring(-3.3, 0.95, 0.55, 1.3, 1.35, 1, 2.2),
    ring(1.6, 0.95, 0.55, 1.3, 1.35, 1, 2.2),
    ring(2.7, 0.95, 0.6, 1.28, 1.3, 0.95, 1.62),
    ring(3.55, 0.8, 0.95, 1.05, 1.2, 0.85, 1.36),
  ];
  // Obwód przekrojów idzie zgodnie z ruchem wskazówek patrząc od dziobu, a `loft` oczekuje odwrotnie:
  // bez odwrócenia ściany kadłuba patrzyły do środka i z bliska był przezroczysty.
  k.loft(
    OLIVE,
    hull.map((r) => [...r].reverse()),
  );
  for (const [r, front] of [
    [hull[0], false],
    [hull.at(-1), true],
  ]) {
    const face = (...p) => k.quad(OLIVE, ...(front ? p.reverse() : p));
    face(r[0], r[1], r[2], r[5]);
    face(r[5], r[2], r[3], r[4]);
  }
  for (const x of [-2.55, -0.95, 0.65, 2.25])
    for (const s of [-1, 1]) {
      k.cyl(BLACK, x, 0.56, s * 1.22, 0.56, 0.42, { rx: Q }, 28);
      k.cyl(SAND, x, 0.56, s * 1.3, 0.3, 0.3, { rx: Q }, 12);
      k.cyl(DARK, x, 0.56, s * 1.4, 0.12, 0.14, { rx: Q }, 8);
    }
  // Błotniki i skrzynki na burtach, reflektory na dziobie.
  for (const s of [-1, 1]) {
    k.box(DARK, -0.2, 1.22, s * 1.36, 6.2, 0.1, 0.36);
    for (const x of [-2.4, -1.1]) k.box(SAND, x, 1.78, s * 1.2, 1, 0.42, 0.3);
    k.box(DARK, 0.5, 1.78, s * 1.16, 0.8, 0.5, 0.08);
    k.box(PAINT, 3.05, 1.5, s * 0.72, 0.2, 0.14, 0.24);
    k.box('light_panel', 3.16, 1.5, s * 0.72, 0.03, 0.1, 0.18);
  }
  // Wieża z działkiem, właz i wizjery.
  k.cyl(OLIVE, -0.4, 2.46, 0, 0.72, 0.56, {}, 8, 0.95);
  k.box(OLIVE, 0.4, 2.46, 0, 0.5, 0.34, 0.5);
  k.cyl(BLACK, 1.55, 2.46, 0, 0.07, 2, { rz: Q }, 14);
  k.cyl(BLACK, 2.6, 2.46, 0, 0.11, 0.3, { rz: Q }, 14);
  k.cyl(DARK, -0.6, 2.77, -0.2, 0.32, 0.08, {}, 16);
  k.box(SAND, -1.15, 2.5, 0, 0.5, 0.4, 1.1);
  for (const z of [-0.5, 0, 0.5])
    k.box(BLACK, 2.16, 1.97, z, 0.3, 0.1, 0.36, { rz: -0.48 });
  k.cyl(DARK, -2.6, 2.95, 0.7, 0.012, 1.5, {}, 6);
  // Tylna rampa.
  k.box(DARK, -3.52, 1.42, 0, 0.1, 1.1, 1.5);
  for (const s of [-1, 1]) k.box(PAINT, -3.52, 1.2, s * 0.92, 0.08, 0.12, 0.2);
  return k.finish();
}

/** Ścianka wspinaczkowa 4 × 2,4 × 0,5 z linami po +Z. */
function climbWall() {
  const k = kit();
  k.span('wood', -2, 2, 0, 2.3, -0.1, 0.1);
  for (const y of [0.45, 0.9, 1.35, 1.8])
    for (const s of [-1, 1]) k.box(DARK, 0, y, s * 0.11, 3.7, 0.05, 0.06);
  k.span(PAINT, -2.04, 2.04, 2.3, 2.4, -0.15, 0.15);
  for (const x of [-1.94, 1.94])
    for (const s of [-1, 1]) k.box(DARK, x, 0.75, s * 0.17, 0.12, 1.5, 0.16);
  for (const x of [-1, 0, 1]) {
    k.cyl(SAND, x, 1.35, 0.17, 0.025, 1.9, {}, 8);
    for (let i = 0; i < 4; i++)
      k.add(SAND, new SphereGeometry(0.05, 8, 6), {
        x,
        y: 0.6 + i * 0.45,
        z: 0.17,
      });
  }
  return k.finish();
}

/** Bieg schodów 7,2 × 3,6 × 2,4 m: góra w x = 0, dół w x = 7,2. */
export const FLIGHT = { run: 7.2, rise: 3.6, width: 2.4, steps: 20 };
function flight() {
  const k = kit();
  const { run, rise, steps } = FLIGHT;
  const dx = run / steps,
    dy = rise / steps;
  for (let i = 0; i < steps - 1; i++) {
    const x = i * dx,
      top = rise - (i + 1) * dy;
    k.span('brk_tread', x, x + dx, Math.max(0, top - 0.3), top, -1.1, 1.1);
    k.span(
      PAINT,
      x + dx - 0.05,
      x + dx + 0.004,
      top - 0.04,
      top + 0.004,
      -1.1,
      1.1,
    );
  }
  for (const s of [-1, 1]) {
    const a = s * 1.15;
    k.prism(
      OLIVE,
      [
        [0, rise - 0.5],
        [run - 0.9, 0],
        [run, 0],
        [run, 0.16],
        [0, rise + 0.16],
      ],
      a - 0.05,
      a + 0.05,
    );
    for (let i = 0; i <= 6; i++) {
      const x = 0.1 + (i * (run - 0.2)) / 6,
        y = rise * (1 - x / run);
      k.span(DARK, x - 0.025, x + 0.025, y, y + 1.05, a - 0.025, a + 0.025);
    }
    for (const h of [0.55, 1])
      k.prism(
        h > 0.9 ? PAINT : DARK,
        [
          [0, rise + h],
          [run, h],
          [run, h + 0.07],
          [0, rise + h + 0.07],
        ],
        a - 0.035,
        a + 0.035,
      );
  }
  return k.finish();
}

/** Barierka 2 m wzdłuż X. */
function rail() {
  const k = kit();
  for (const x of [-0.97, 0, 0.97])
    k.span(DARK, x - 0.03, x + 0.03, 0, 1.04, -0.03, 0.03);
  k.span(PAINT, -1, 1, 1, 1.08, -0.04, 0.04);
  k.span(DARK, -1, 1, 0.52, 0.58, -0.02, 0.02);
  k.span(DARK, -1, 1, 0, 0.14, -0.04, 0.04);
  return k.finish();
}

/** Świetlówka 2,4 m; y = 0 to strop. */
function tube(drop) {
  return () => {
    const k = kit();
    if (drop > 0.2)
      for (const x of [-0.9, 0.9])
        k.cyl(DARK, x, -drop / 2, 0, 0.012, drop, {}, 6);
    k.span(OLIVE, -1.2, 1.2, -drop - 0.1, drop > 0.2 ? -drop : 0, -0.16, 0.16);
    for (const z of [-0.07, 0.07])
      k.cyl('light_panel', 0, -drop - 0.12, z, 0.035, 2.25, { rz: Q }, 10);
    return k.finish();
  };
}

/** Lampa hali; y = 0 to strop. */
function highbay() {
  const k = kit();
  k.cyl(DARK, 0, -0.5, 0, 0.02, 1, {}, 6);
  k.cyl(OLIVE, 0, -1.2, 0, 0.16, 0.4, {}, 20, 0.5);
  k.cyl('light_panel', 0, -1.42, 0, 0.44, 0.05, {}, 20);
  k.cyl(PAINT, 0, -1.37, 0, 0.53, 0.06, {}, 20);
  return k.finish();
}

/** Kanał wentylacyjny 4 m pod stropem, wzdłuż X. */
function duct() {
  const k = kit();
  k.span(STEEL, -2, 2, -0.62, -0.12, -0.3, 0.3);
  for (const x of [-1.96, 0])
    k.span(DARK, x - 0.04, x + 0.04, -0.68, -0.06, -0.36, 0.36);
  for (const x of [-1, 1]) {
    k.span(BLACK, x - 0.3, x + 0.3, -0.655, -0.62, -0.18, 0.18);
    for (const z of [-0.32, 0.32]) k.cyl(DARK, x, -0.2, z, 0.014, 0.4, {}, 6);
  }
  return k.finish();
}

/** Ring bokserski 5,2 × 5,2: mata na 0,5 m, trzy liny. */
function ring() {
  const k = kit();
  k.span(DARK, -2.6, 2.6, 0, 0.42, -2.6, 2.6);
  k.span(SAND, -2.62, 2.62, 0.42, 0.5, -2.62, 2.62);
  k.quad(
    'mtr_navy',
    [-2.1, 0.506, 2.1],
    [2.1, 0.506, 2.1],
    [2.1, 0.506, -2.1],
    [-2.1, 0.506, -2.1],
  );
  for (const x of [-2.35, 2.35])
    for (const z of [-2.35, 2.35]) {
      k.cyl(STEEL, x, 1.15, z, 0.06, 1.3, {}, 12);
      k.box(
        x * z > 0 ? PAINT : 'mtr_navy',
        x - Math.sign(x) * 0.1,
        1.2,
        z - Math.sign(z) * 0.1,
        0.16,
        1,
        0.16,
        { ry: Q / 2 },
      );
    }
  for (const y of [0.85, 1.2, 1.55])
    for (const s of [-2.35, 2.35]) {
      k.cyl(y === 1.2 ? PAINT : WHITE, 0, y, s, 0.025, 4.6, { rz: Q }, 8);
      k.cyl(y === 1.2 ? PAINT : WHITE, s, y, 0, 0.025, 4.6, { rx: Q }, 8);
    }
  for (const s of [-1, 1])
    k.span(
      STEEL,
      s * 1.6 - 0.4,
      s * 1.6 + 0.4,
      0,
      0.24,
      s * 2.85 - 0.25,
      s * 2.85 + 0.25,
    );
  return k.finish();
}

/** Mata treningowa 2 × 4 m bez bocznych ścianek. */
function mat() {
  const k = kit();
  const flat = (id, w, d, y) =>
    k.quad(id, [-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d]);
  flat(DARK, 1, 2, 0.006);
  flat('mtr_navy', 0.94, 1.94, 0.01);
  flat(PAINT, 0.94, 0.05, 0.014);
  return k.finish();
}

/** Żółty pas na posadzce 4 × 0,14 m. */
function lane() {
  const k = kit();
  k.quad(
    PAINT,
    [-2, 0.008, 0.07],
    [2, 0.008, 0.07],
    [2, 0.008, -0.07],
    [-2, 0.008, -0.07],
  );
  return k.finish();
}

/** Próg drzwi bez bocznych ścianek. */
const sill = (w) => () => {
  const k = kit();
  const strip = (id, z0, z1, y) =>
    k.quad(
      id,
      [-w / 2, y, z1],
      [w / 2, y, z1],
      [w / 2, y, z0],
      [-w / 2, y, z0],
    );
  strip(DARK, -0.35, 0.35, 0.006);
  for (const s of [-1, 1]) strip(PAINT, s * 0.27 - 0.04, s * 0.27 + 0.04, 0.01);
  return k.finish();
};
export const SILLS = [2, 2.4, 3, 5];

export const MODELS = {
  brk_bunk: bunk(false),
  brk_bunk_messy: bunk(true),
  brk_lockers: lockers(false),
  brk_lockers_open: lockers(true),
  brk_footlocker: footlocker,
  brk_mess_table: messTable,
  brk_servery: servery,
  brk_range: range,
  brk_prep_table: prepTable,
  brk_fridge: fridge,
  brk_shower: shower,
  brk_sinks: sinks,
  brk_stall: stall(false),
  brk_stall_ajar: stall(true),
  brk_bench_press: benchPress,
  brk_dumbbells: dumbbells,
  brk_punch_bag: punchBag,
  brk_treadmill: treadmill,
  brk_range_booth: rangeBooth,
  brk_target: target,
  brk_rifle_rack: rifleRack,
  brk_ammo_2: ammo(2),
  brk_ammo_3: ammo(3),
  brk_washer: washer,
  brk_uniform_shelf: uniformShelf,
  brk_laundry_cart: laundryCart,
  brk_med_bed: medBed,
  brk_curtain: curtain,
  brk_med_cabinet: medCabinet,
  brk_chair: chair,
  brk_lectern: lectern,
  brk_apc: apc,
  brk_climb_wall: climbWall,
  brk_flight: flight,
  brk_rail: rail,
  brk_tube: tube(0.1),
  brk_tube_low: tube(0.8),
  brk_highbay: highbay,
  brk_duct: duct,
  brk_ring: ring,
  brk_mat: mat,
  brk_lane: lane,
  ...Object.fromEntries(
    SILLS.map((w) => [`brk_sill_${String(w).replace('.', '_')}`, sill(w)]),
  ),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
