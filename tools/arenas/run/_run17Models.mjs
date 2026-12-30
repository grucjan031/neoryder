// Modele krypty danych Kurogane Arms (run17). Przód i strona użytkownika: +Z.
// node tools/arenas/run/_run17Models.mjs [model…] → public/assets/models/city/vlt_*.glb
import { SphereGeometry, TorusGeometry } from 'three';
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const TAU = Math.PI * 2;
const Q = Math.PI / 2;
const DARK = 'vlt_dark',
  BRASS = 'vlt_brass',
  STEEL = 'vlt_steel_vault',
  STONE = 'vlt_wall_stone';
/** Powtarzalny rozkład bez losowości. */
const hash = (a, b = 0) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

/** Półki z kasetami danych na licu `s` (±1) w polu x0…x1, y0…y1. */
function cartridges(k, s, x0, x1, y0, rows, rowH, face, salt) {
  const tones = [
    'vlt_dark',
    'vlt_leather',
    'mtr_navy',
    'vlt_paper',
    'vlt_dark',
    'mtr_steel',
  ];
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * rowH;
    k.span(
      BRASS,
      x0,
      x1,
      y - 0.05,
      y,
      Math.min(s * face, s * (face - 0.4)),
      Math.max(s * face, s * (face - 0.4)),
    );
    let x = x0 + 0.05,
      i = 0;
    while (x < x1 - 0.3) {
      const n = hash(i + salt * 31, r + salt);
      const w = 0.22 + n * 0.3;
      const end = Math.min(x + w, x1 - 0.05);
      if (n > 0.1) {
        const h = rowH * (0.62 + hash(i, r * 7 + salt) * 0.2);
        const f = face - 0.05;
        k.span(
          tones[Math.floor(n * 97) % tones.length],
          x,
          end - 0.025,
          y,
          y + h,
          Math.min(s * f, s * (f - 0.3)),
          Math.max(s * f, s * (f - 0.3)),
        );
        // Etykieta i dioda stanu na grzbiecie.
        const c = (x + end - 0.025) / 2;
        k.box(
          'vlt_paper',
          c,
          y + h * 0.62,
          s * (f + 0.006),
          (end - x) * 0.5,
          0.07,
          0.014,
        );
        if (n > 0.62)
          k.box(
            n > 0.86 ? 'neon_blue' : 'neon_amber',
            c,
            y + 0.07,
            s * (f + 0.008),
            0.05,
            0.03,
            0.018,
          );
      }
      x = end;
      i++;
    }
  }
}

/** Regał archiwum dwustronny: 4 × 3,6 × 1 m. */
function rack(salt) {
  return () => {
    const k = kit();
    k.span(DARK, -2, 2, 0, 0.16, -0.5, 0.5);
    k.span(DARK, -2, 2, 3.44, 3.6, -0.5, 0.5);
    k.span(DARK, -1.95, 1.95, 0.16, 3.44, -0.04, 0.04);
    for (const x of [-1.95, 0, 1.95])
      k.span(DARK, x - 0.05, x + 0.05, 0.16, 3.44, -0.5, 0.5);
    for (const s of [-1, 1]) {
      cartridges(
        k,
        s,
        -1.9,
        -0.05,
        0.22,
        5,
        0.64,
        0.46,
        salt + (s > 0 ? 1 : 4),
      );
      cartridges(k, s, 0.05, 1.9, 0.22, 5, 0.64, 0.46, salt + (s > 0 ? 2 : 6));
      k.span(
        BRASS,
        -2,
        2,
        3.48,
        3.56,
        Math.min(s * 0.5, s * 0.52),
        Math.max(s * 0.5, s * 0.52),
      );
    }
    for (const s of [-1, 1]) {
      k.box(BRASS, s * 2.012, 2, 0, 0.024, 0.34, 0.5);
      k.box('neon_amber', s * 2.028, 2, 0, 0.012, 0.05, 0.3);
    }
    return k.finish();
  };
}

/** Ściana nośników 4 × 5,4 × 0,6 m, plecy w z = 0. */
function archiveWall() {
  const k = kit();
  k.span(DARK, -2, 2, 0, 5.4, 0, 0.08);
  k.span(DARK, -2, 2, 0, 0.2, 0, 0.6);
  k.span(DARK, -2, 2, 5.2, 5.4, 0, 0.6);
  for (const x of [-1.92, 0, 1.92])
    k.span(DARK, x - 0.08, x + 0.08, 0.2, 5.2, 0.08, 0.6);
  cartridges(k, 1, -1.84, -0.08, 0.26, 7, 0.7, 0.54, 3);
  cartridges(k, 1, 0.08, 1.84, 0.26, 7, 0.7, 0.54, 9);
  for (const x of [-1.92, 0, 1.92])
    k.span(BRASS, x - 0.03, x + 0.03, 0.2, 5.2, 0.6, 0.625);
  // Drabina na prowadnicy.
  k.cyl(BRASS, 0, 4.3, 0.74, 0.025, 4, { rz: Q }, 8);
  return k.finish();
}

/** „Sarkofag” danych 2,8 × 1,25 × 1,3 m wzdłuż X; pulpit po +Z. */
function sarcophagus() {
  const k = kit();
  k.span(STONE, -1.4, 1.4, 0, 0.22, -0.65, 0.65);
  k.span(STEEL, -1.28, 1.28, 0.22, 0.95, -0.54, 0.54);
  k.prism(
    STONE,
    [
      [-1.36, 0.95],
      [1.36, 0.95],
      [1.36, 1.08],
      [1.2, 1.22],
      [-1.2, 1.22],
      [-1.36, 1.08],
    ],
    -0.6,
    0.6,
  );
  k.span('glass_clear', -0.95, 0.95, 1.22, 1.25, -0.34, 0.34);
  k.span('neon_blue', -0.9, 0.9, 1.222, 1.23, -0.05, 0.05);
  for (const s of [-1, 1]) {
    k.span(
      'neon_blue',
      -1.2,
      1.2,
      0.3,
      0.34,
      Math.min(s * 0.54, s * 0.555),
      Math.max(s * 0.54, s * 0.555),
    );
    k.span(
      BRASS,
      -0.4,
      0.4,
      0.55,
      0.8,
      Math.min(s * 0.54, s * 0.58),
      Math.max(s * 0.54, s * 0.58),
    );
    for (const x of [-1, 1]) k.box(BRASS, x, 0.62, s * 0.56, 0.12, 0.56, 0.06);
  }
  return k.finish();
}

/** Rdzeń danych zwisający ze stropu: y = 0 to strop, dół na −9,6. */
function core() {
  const k = kit();
  const hex = (id, y, r, h, r2 = r) => k.cyl(id, 0, y, 0, r, h, {}, 8, r2);
  hex(STEEL, -0.3, 3.2, 0.6);
  hex(BRASS, -0.66, 2.9, 0.12);
  hex(DARK, -1.4, 1.3, 1.4);
  for (let i = 0; i < 6; i++) {
    const y = -2.5 - i * 1.02,
      r = 2.1 - Math.abs(i - 2) * 0.16;
    hex(DARK, y, r, 0.7);
    hex(BRASS, y + 0.37, r + 0.06, 0.06);
    hex(BRASS, y - 0.37, r + 0.06, 0.06);
    hex(i % 2 ? 'neon_blue' : 'neon_amber', y - 0.51, r - 0.28, 0.24);
    // Osiem szuflad z nośnikami na każdym pierścieniu.
    for (let j = 0; j < 8; j++) {
      const a = ((j + 0.5) / 8) * TAU;
      const d = r * Math.cos(Math.PI / 8) + 0.02;
      k.box(
        'mtr_navy',
        Math.sin(a) * d,
        y,
        Math.cos(a) * d,
        r * 0.5,
        0.42,
        0.08,
        { ry: a },
      );
      k.box(
        hash(i, j) > 0.5 ? 'neon_blue' : 'neon_amber',
        Math.sin(a) * (d + 0.045),
        y - 0.1,
        Math.cos(a) * (d + 0.045),
        r * 0.3,
        0.05,
        0.02,
        { ry: a },
      );
    }
  }
  hex(BRASS, -8.72, 1.3, 0.3, 0.9);
  hex(DARK, -9.05, 0.9, 0.36, 0.35);
  k.cyl('neon_amber', 0, -9.4, 0, 0.3, 0.34, {}, 8, 0.02);
  // Wiązki kabli od stropu.
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU;
    k.cyl(DARK, Math.sin(a) * 2.1, -1.35, Math.cos(a) * 2.1, 0.1, 1.5, {}, 8);
  }
  return k.finish();
}

/** Okrągły portal skarbca: płyta 5 × 3,55 m, otwór r = 1,75 ścięty podłogą, skrzydło odchylone o 90°. */
function roundDoor() {
  const k = kit();
  const cy = 1.4,
    r = 1.75,
    a0 = Math.asin(-cy / r);
  const arc = (rr, n = 36) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((Math.PI - 2 * a0) * i) / n;
      return [Math.cos(a) * rr, Math.max(0, cy + Math.sin(a) * rr)];
    });
  k.prism(
    STEEL,
    [[-2.5, 0], [-2.5, 3.55], [2.5, 3.55], [2.5, 0], ...arc(r)],
    -0.35,
    0.35,
  );
  for (const s of [-1, 1]) {
    const inner = arc(r + 0.02),
      outer = arc(r + 0.24);
    const z = s * 0.35,
      f = s * 0.43;
    for (let i = 1; i < inner.length; i++) {
      const p = (q, zz) => [q[0], q[1], zz];
      const q = [
        p(inner[i - 1], f),
        p(outer[i - 1], f),
        p(outer[i], f),
        p(inner[i], f),
      ];
      k.quad(BRASS, ...(s > 0 ? q : q.reverse()));
      const o = [
        p(outer[i - 1], f),
        p(outer[i - 1], z),
        p(outer[i], z),
        p(outer[i], f),
      ];
      k.quad(BRASS, ...(s > 0 ? o : o.reverse()));
      const n = [
        p(inner[i - 1], z),
        p(inner[i - 1], f),
        p(inner[i], f),
        p(inner[i], z),
      ];
      k.quad(BRASS, ...(s > 0 ? n : n.reverse()));
    }
  }
  // Skrzydło: dysk o osi X obok otworu, od strony krypty.
  const x = 2.72,
    y = 1.76,
    z = 2.25;
  k.cyl(STEEL, x, y, z, 1.72, 0.4, { rz: Q }, 40);
  k.cyl(BRASS, x, y, z, 1.5, 0.48, { rz: Q }, 40);
  k.cyl(DARK, x, y, z, 1.34, 0.54, { rz: Q }, 40);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    k.cyl(
      'mtr_steel',
      x,
      y + Math.sin(a) * 1.6,
      z + Math.cos(a) * 1.6,
      0.07,
      0.56,
      { rz: Q },
      10,
    );
  }
  for (const s of [-1, 1]) {
    const wheel = new TorusGeometry(0.52, 0.05, 10, 28);
    k.add(BRASS, wheel, { x: x + s * 0.42, y, z, ry: Q });
    k.cyl(BRASS, x + s * 0.34, y, z, 0.1, 0.22, { rz: Q }, 14);
    for (let i = 0; i < 3; i++)
      k.box(BRASS, x + s * 0.42, y, z, 0.05, 1.02, 0.06, {
        rx: (Math.PI * i) / 3,
      });
  }
  // Zawias łączący skrzydło z płytą.
  for (const h of [0.95, 2.55])
    k.box('mtr_steel', x - 0.1, h, 0.6, 0.34, 0.26, 0.62);
  return k.finish();
}

/** Bieg schodów 12 × 6 × 3 m: góra w x = 0, dół w x = 12; pełne policzki z mosiężną poręczą. */
export const FLIGHT = { run: 12, rise: 6, width: 3, steps: 34 };
function flight() {
  const k = kit();
  const { run, rise, steps } = FLIGHT;
  const dx = run / steps,
    dy = rise / steps;
  for (let i = 0; i < steps - 1; i++) {
    const x = i * dx,
      top = rise - (i + 1) * dy;
    k.span(
      'vlt_floor_stone',
      x,
      x + dx,
      Math.max(0, top - 0.5),
      top,
      -1.4,
      1.4,
    );
    k.span(
      BRASS,
      x + dx - 0.05,
      x + dx + 0.004,
      top - 0.04,
      top + 0.004,
      -1.4,
      1.4,
    );
  }
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [1.34, 1.5] : [-1.5, -1.34];
    k.prism(
      STONE,
      [
        [0, 0],
        [run, 0],
        [run, 0.96],
        [0, rise + 0.96],
      ],
      a,
      b,
    );
    k.prism(
      BRASS,
      [
        [0, rise + 0.94],
        [run, 0.94],
        [run, 1.04],
        [0, rise + 1.04],
      ],
      a - 0.03,
      b + 0.03,
    );
  }
  k.span(STONE, 0, 0.1, 0, rise - 0.3, -1.4, 1.4);
  return k.finish();
}

/** Stół czytelni 2,6 × 1,1 m z dwiema zielonymi lampami; czytelnik po +Z. */
function readingDesk() {
  const k = kit();
  k.span('wood', -1.3, 1.3, 0.72, 0.8, -0.55, 0.55);
  k.span('vlt_leather', -1.18, 1.18, 0.8, 0.806, -0.4, 0.45);
  for (const x of [-1.15, 1.15])
    k.span('wood', x - 0.07, x + 0.07, 0, 0.72, -0.48, 0.48);
  k.span('wood', -1.15, 1.15, 0.4, 0.72, -0.48, -0.43);
  for (const x of [-0.65, 0.65]) {
    k.cyl(BRASS, x, 0.82, -0.32, 0.11, 0.03, {}, 16);
    k.cyl(BRASS, x, 1.0, -0.32, 0.018, 0.36, {}, 8);
    k.cyl('neon_green', x, 1.19, -0.28, 0.085, 0.4, { rz: Q }, 12);
    k.cyl(BRASS, x, 1.19, -0.28, 0.09, 0.03, { rz: Q }, 12);
    k.box('vlt_paper', x, 0.815, 0.12, 0.44, 0.018, 0.32, { ry: x * 0.2 });
    k.box('vlt_dark', x + 0.36, 0.84, 0.05, 0.18, 0.07, 0.26);
  }
  return k.finish();
}

/** Krzesło, siedzi się przodem do +Z. */
function chair() {
  const k = kit();
  for (const x of [-0.2, 0.2]) {
    k.span('wood', x - 0.025, x + 0.025, 0, 0.44, 0.15, 0.2);
    k.span('wood', x - 0.025, x + 0.025, 0, 0.98, -0.22, -0.17);
  }
  k.span('wood', -0.24, 0.24, 0.42, 0.46, -0.22, 0.22);
  k.span('vlt_leather', -0.21, 0.21, 0.46, 0.5, -0.17, 0.2);
  k.span('vlt_leather', -0.18, 0.18, 0.62, 0.92, -0.2, -0.15);
  return k.finish();
}

/** Szafa katalogowa 2 × 1,3 × 0,55: 6 × 5 szufladek na +Z. */
function cardCatalog() {
  const k = kit();
  k.span('wood', -1, 1, 0.1, 1.3, -0.27, 0.24);
  k.span(DARK, -0.96, 0.96, 0, 0.1, -0.24, 0.2);
  k.span('wood', -1.04, 1.04, 1.3, 1.35, -0.28, 0.3);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 5; j++) {
      const open = i === 4 && j === 3 ? 0.22 : 0;
      const x = -0.83 + i * 0.332,
        y = 0.24 + j * 0.23;
      k.box('wood', x, y, 0.25 + open / 2, 0.29, 0.19, 0.04 + open);
      k.box('vlt_paper', x, y + 0.03, 0.275 + open, 0.15, 0.06, 0.02);
      k.box(BRASS, x, y - 0.05, 0.285 + open, 0.07, 0.025, 0.04);
    }
  return k.finish();
}

/** Szafa serwerowa 1,2 × 2,4 × 1 m; drzwi i diody na +Z. */
function server() {
  const k = kit();
  k.span(DARK, -0.6, 0.6, 0, 2.4, -0.5, 0.44);
  for (const x of [-0.56, 0.56])
    k.span('mtr_steel', x - 0.04, x + 0.04, 0.06, 2.34, 0.44, 0.5);
  for (let r = 0; r < 11; r++) {
    const y = 0.2 + r * 0.195;
    k.span('mtr_black', -0.5, 0.5, y, y + 0.15, 0.44, 0.475);
    for (let i = 0; i < 6; i++)
      if (hash(i, r) > 0.35)
        k.box(
          hash(r, i) > 0.75 ? 'neon_amber' : 'neon_blue',
          -0.4 + i * 0.07,
          y + 0.075,
          0.48,
          0.03,
          0.03,
          0.014,
        );
    k.box('mtr_steel', 0.26, y + 0.075, 0.48, 0.36, 0.05, 0.014);
  }
  return k.finish();
}

/** Skrytki depozytowe 3 × 2,4 × 0,5: 6 × 5; nr 19 uchylona z poświatą i kotem. */
function deposit(special) {
  return () => {
    const k = kit();
    const w = 0.5,
      h = 0.46;
    k.span(DARK, -1.5, 1.5, 0, 2.4, -0.25, -0.2);
    k.span(DARK, -1.5, 1.5, 0, 0.06, -0.2, 0.22);
    k.span(DARK, -1.5, 1.5, 2.36, 2.4, -0.2, 0.22);
    for (let i = 0; i <= 6; i++)
      k.box(
        DARK,
        -1.5 + i * w + (i === 0 ? 0.015 : i === 6 ? -0.015 : 0),
        1.2,
        0.01,
        0.03,
        2.4,
        0.42,
      );
    for (let j = 1; j < 5; j++)
      k.span(DARK, -1.5, 1.5, 0.05 + j * h, 0.08 + j * h, -0.2, 0.22);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 6; i++) {
        const x = -1.25 + i * w,
          y = 0.3 + j * h;
        if (special && i === 0 && j === 3) {
          // Skrytka 19: drzwiczki otwarte, w środku śpi kot.
          k.box('neon_amber', x, y + 0.19, -0.1, 0.4, 0.015, 0.1);
          k.box(STEEL, x + 0.24, y, 0.43, 0.03, 0.4, 0.42);
          const part = (g, px, py, pz, o = {}) =>
            k.add('mtr_black', g, { x: x + px, y: y - 0.2 + py, z: pz, ...o });
          const body = new SphereGeometry(0.13, 16, 10);
          body.scale(1.25, 0.72, 0.95);
          part(body, -0.02, 0.1, 0.04);
          part(new SphereGeometry(0.068, 14, 10), 0.12, 0.11, 0.13);
          for (const e of [-1, 1])
            k.cyl(
              'mtr_black',
              x + 0.12 + e * 0.038,
              y - 0.2 + 0.185,
              0.12,
              0.001,
              0.055,
              {},
              4,
              0.026,
            );
          part(
            new TorusGeometry(0.13, 0.02, 8, 18, Math.PI),
            -0.02,
            0.04,
            0.08,
            { rx: -Q },
          );
          continue;
        }
        k.box(STEEL, x, y, 0.2, w - 0.05, h - 0.06, 0.06);
        k.box(BRASS, x, y + 0.08, 0.236, 0.16, 0.07, 0.014);
        k.cyl(BRASS, x + 0.1, y - 0.06, 0.245, 0.028, 0.04, { rx: Q }, 10);
      }
    return k.finish();
  };
}

/** Cokół z gablotą 0,9 × 1,7; eksponat: dyskietka albo kaseta wideo. */
function pedestal(kind) {
  return () => {
    const k = kit();
    k.span(STONE, -0.45, 0.45, 0, 0.12, -0.45, 0.45);
    k.span(STONE, -0.36, 0.36, 0.12, 1, -0.36, 0.36);
    k.span(BRASS, -0.4, 0.4, 1, 1.05, -0.4, 0.4);
    k.span('glass_clear', -0.34, 0.34, 1.05, 1.65, -0.34, 0.34);
    for (const x of [-0.34, 0.34])
      for (const z of [-0.34, 0.34])
        k.box(BRASS, x, 1.35, z, 0.025, 0.6, 0.025);
    k.span(BRASS, -0.36, 0.36, 1.65, 1.69, -0.36, 0.36);
    k.box('light_panel', 0, 1.64, 0, 0.4, 0.015, 0.4);
    if (kind === 'floppy') {
      k.box('mtr_navy', 0, 1.32, 0, 0.34, 0.34, 0.03, { rx: -0.2 });
      k.box('vlt_paper', 0, 1.255, 0.032, 0.24, 0.15, 0.008, { rx: -0.2 });
      k.box('mtr_steel', 0.02, 1.43, -0.004, 0.17, 0.1, 0.04, { rx: -0.2 });
    } else {
      k.box('mtr_black', 0, 1.25, 0, 0.42, 0.24, 0.06, { rx: -0.2 });
      k.box('vlt_paper', 0, 1.25, 0.034, 0.22, 0.09, 0.008, { rx: -0.2 });
      for (const x of [-0.14, 0.14])
        k.cyl('mtr_white', x, 1.25, 0.034, 0.035, 0.012, { rx: Q - 0.2 }, 14);
    }
    k.cyl(BRASS, 0, 1.09, 0, 0.12, 0.08, {}, 16);
    return k.finish();
  };
}

/** Kinkiet 0,3 × 0,9, plecy w z = 0. */
function sconce() {
  const k = kit();
  k.span(BRASS, -0.09, 0.09, -0.45, 0.45, 0, 0.04);
  k.span('light_panel', -0.06, 0.06, -0.36, 0.36, 0.08, 0.16);
  for (const y of [-0.39, 0.39])
    k.span(BRASS, -0.1, 0.1, y - 0.03, y + 0.03, 0.04, 0.2);
  return k.finish();
}

/** Pierścień świetlny na cięgnach; y = 0 to strop. */
function ringLamp(drop, r) {
  return () => {
    const k = kit();
    k.add(BRASS, new TorusGeometry(r, 0.07, 10, 48), { y: -drop, rx: Q });
    k.add('light_panel', new TorusGeometry(r, 0.05, 8, 48), {
      y: -drop - 0.05,
      rx: Q,
    });
    for (let i = 0; i < 4; i++) {
      const a = (TAU * i) / 4;
      k.cyl(
        BRASS,
        Math.cos(a) * r,
        -drop / 2,
        Math.sin(a) * r,
        0.015,
        drop,
        {},
        6,
      );
    }
    return k.finish();
  };
}

/** Stanowisko skanera 2,4 × 2,2 × 1: operator po +Z. */
function scanner() {
  const k = kit();
  k.span('mtr_steel', -1.2, 1.2, 0, 0.82, -0.5, 0.5);
  k.span(DARK, -1.24, 1.24, 0.82, 0.88, -0.54, 0.54);
  k.span('glass_clear', -0.7, 0.4, 0.88, 0.9, -0.36, 0.36);
  k.span('neon_green', -0.2, -0.14, 0.885, 0.905, -0.36, 0.36);
  for (const x of [-0.85, 0.55])
    k.span('mtr_steel', x - 0.05, x + 0.05, 0.88, 1.9, -0.45, -0.35);
  k.span(DARK, -0.95, 0.65, 1.8, 2.1, -0.5, 0.1);
  k.span('light_panel', -0.7, 0.4, 1.785, 1.8, -0.3, 0);
  k.box('mtr_black', 0.92, 1.2, -0.2, 0.5, 0.42, 0.05, { ry: -0.2 });
  for (const [i, w] of [0.36, 0.24, 0.3].entries())
    k.box('neon_green', 0.9, 1.3 - i * 0.09, -0.165, w, 0.03, 0.01, {
      ry: -0.2,
    });
  k.box('vlt_paper', -0.1, 0.91, 0.08, 0.3, 0.012, 0.4, { ry: 0.15 });
  return k.finish();
}

const joint =
  (w, d = 0.7) =>
  () => {
    const k = kit();
    const strip = (id, z0, z1, y) =>
      k.quad(
        id,
        [-w / 2, y, z1],
        [w / 2, y, z1],
        [w / 2, y, z0],
        [-w / 2, y, z0],
      );
    strip('vlt_dark', -d / 2, d / 2, 0.006);
    for (const s of [-1, 1])
      strip(BRASS, s * d * 0.38 - 0.03, s * d * 0.38 + 0.03, 0.01);
    return k.finish();
  };
/** Dywan 6 × 4,4 m z mosiężną bordiurą, bez bocznych ścianek. */
function rug() {
  const k = kit();
  const flat = (id, w, d, y) =>
    k.quad(id, [-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d]);
  flat(DARK, 3, 2.2, 0.006);
  flat(BRASS, 2.8, 2, 0.009);
  flat('mtr_navy', 2.72, 1.92, 0.012);
  flat(BRASS, 2.2, 1.4, 0.015);
  flat('vlt_leather', 2.15, 1.35, 0.018);
  return k.finish();
}

/** Koryto kablowe 4 m pod stropem (y = 0), wzdłuż X. */
function cableTray() {
  const k = kit();
  for (const z of [-0.3, 0.3])
    k.span('mtr_steel', -2, 2, -0.5, -0.36, z - 0.02, z + 0.02);
  for (let i = 0; i < 5; i++)
    k.span(
      'mtr_steel',
      -1.8 + i * 0.9 - 0.03,
      -1.8 + i * 0.9 + 0.03,
      -0.5,
      -0.47,
      -0.3,
      0.3,
    );
  for (const [z, r, m] of [
    [-0.2, 0.06, DARK],
    [-0.06, 0.05, 'mtr_navy'],
    [0.06, 0.06, DARK],
    [0.2, 0.05, 'vlt_leather'],
  ])
    k.cyl(m, 0, -0.47 + r, z, r, 4, { rz: Q }, 10);
  for (const x of [-1.5, 1.5])
    for (const z of [-0.3, 0.3])
      k.cyl('mtr_steel', x, -0.2, z, 0.012, 0.4, {}, 6);
  return k.finish();
}
export const JOINTS = [2, 2.5, 3, 3.5, 4, 6];

export const MODELS = {
  vlt_rack_a: rack(1),
  vlt_rack_b: rack(12),
  vlt_archive_wall: archiveWall,
  vlt_sarcophagus: sarcophagus,
  vlt_core: core,
  vlt_round_door: roundDoor,
  vlt_flight: flight,
  vlt_reading_desk: readingDesk,
  vlt_chair: chair,
  vlt_card_catalog: cardCatalog,
  vlt_server: server,
  vlt_deposit: deposit(false),
  vlt_deposit_19: deposit(true),
  vlt_pedestal_floppy: pedestal('floppy'),
  vlt_pedestal_tape: pedestal('tape'),
  vlt_sconce: sconce,
  vlt_ring_lamp: ringLamp(2.2, 1.3),
  vlt_ring_core: ringLamp(0.8, 5.2),
  vlt_ring_low: ringLamp(0.6, 0.8),
  vlt_scanner: scanner,
  vlt_rug: rug,
  vlt_cable_tray: cableTray,
  ...Object.fromEntries(
    JOINTS.map((w) => [`vlt_joint_${String(w).replace('.', '_')}`, joint(w)]),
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
