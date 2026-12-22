// Modele uzupełniające magazynu Kurogane (run1): bramy doków, taśmociągi, naczepa, instalacje ścian i stropu.
// node tools/arenas/run/_run1Models.mjs [model…] → public/assets/models/city/wh_*.glb
import { pathToFileURL } from 'node:url';
import {
  BoxGeometry,
  CatmullRomCurve3,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const METAL = 'metal',
  MACHINE = 'machine',
  TRIM = 'trim',
  HIVIS = 'hivis',
  RUBBER = 'rubber',
  DARK = 'container_graphite',
  OLIVE = 'container_olive',
  HAZARD = 'hazard',
  WHITE = 'light_panel',
  GREEN = 'neon_green',
  AMBER = 'neon_amber';

const tube = (k, id, points, r, seg = 14, sides = 7) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
      seg,
      r,
      sides,
    ),
  );
/** Płyta XY ze ściętymi narożami. */
const plate = (k, id, x0, x1, y0, y1, z0, z1, c = 0.08) =>
  k.prism(
    id,
    [
      [x0 + c, y0],
      [x1 - c, y0],
      [x1, y0 + c],
      [x1, y1 - c],
      [x1 - c, y1],
      [x0 + c, y1],
      [x0, y1 - c],
      [x0, y0 + c],
    ],
    z0,
    z1,
  );
const bar = (k, id, x, y, z, w, h, d, a) =>
  k.add(id, new BoxGeometry(w, h, d), { x, y, z, rz: a });
const bolts = (k, id, points, z, r = 0.035) =>
  points.forEach(([x, y]) => k.cyl(id, x, y, z, r, 0.04, { rx: Q }, 6));

const SEGMENTS = {
  0: 'abcdef',
  1: 'bc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};
/** Cyfra siedmiosegmentowa o środku (x, y). */
function digit(k, id, value, x, y, s, z0, z1) {
  const t = 0.12 * s,
    w = 0.5 * s,
    h = 0.5 * s;
  const rects = {
    a: [-w + t, w - t, 2 * h - t, 2 * h + t],
    g: [-w + t, w - t, -t, t],
    d: [-w + t, w - t, -2 * h - t, -2 * h + t],
    b: [w - t, w + t, t, 2 * h - t],
    c: [w - t, w + t, -2 * h + t, -t],
    f: [-w - t, -w + t, t, 2 * h - t],
    e: [-w - t, -w + t, -2 * h + t, -t],
  };
  for (const seg of SEGMENTS[value]) {
    const [x0, x1, y0, y1] = rects[seg];
    k.span(id, x + x0, x + x1, y + y0, y + y1, z0, z1);
  }
}

/** Brama doku 5,6 × 7,4 m: segmentowa roleta, prowadnice, odboje, numer i sygnalizator. */
const gate = (number, open) => () => {
  const k = kit();
  const W = 2.2,
    H = 4.6;
  for (let i = 0; i < 8; i++) {
    const y0 = 0.05 + i * (H / 8),
      y1 = y0 + H / 8 - 0.05;
    plate(k, i % 2 ? MACHINE : METAL, -W, W, y0, y1, 0.02, 0.16, 0.03);
    k.span(TRIM, -W + 0.1, W - 0.1, y0 + 0.22, y0 + 0.27, 0.16, 0.19);
  }
  k.span(HAZARD, -W, W, 0.05, 0.3, 0.16, 0.2);
  // Wizjery w piątym segmencie.
  for (const x of [-1.2, 0, 1.2]) {
    plate(k, METAL, x - 0.36, x + 0.36, 2.98, 3.36, 0.16, 0.22, 0.06);
    k.span(open ? WHITE : DARK, x - 0.28, x + 0.28, 3.05, 3.29, 0.22, 0.235);
  }
  for (const s of [-1, 1]) {
    k.span(HIVIS, s * 2.46 - 0.22, s * 2.46 + 0.22, 0, H + 0.5, 0, 0.34);
    k.span(METAL, s * 2.2 - 0.06, s * 2.2 + 0.06, 0, H, 0.16, 0.42);
    for (let i = 0; i < 4; i++)
      bar(k, DARK, s * 2.46, 0.35 + i * 0.42, 0.345, 0.5, 0.12, 0.02, s * 0.6);
    // Gumowe odboje i słupek ochronny.
    plate(
      k,
      RUBBER,
      s * 2.46 - 0.2,
      s * 2.46 + 0.2,
      0.2,
      1.05,
      0.34,
      0.62,
      0.06,
    );
    k.cyl(HIVIS, s * 2.95, 0.5, 0.75, 0.12, 1, {}, 14);
    k.cyl(DARK, s * 2.95, 0.72, 0.75, 0.125, 0.16, {}, 14);
  }
  k.span(HIVIS, -2.68, 2.68, H, H + 0.5, 0, 0.38);
  k.cyl(MACHINE, 0, H + 0.78, 0.34, 0.32, 5, { rz: Q }, 18);
  for (const x of [-2.5, 2.5])
    k.cyl(METAL, x, H + 0.78, 0.34, 0.4, 0.14, { rz: Q }, 18);
  plate(k, MACHINE, 2.62, 3.12, H + 0.45, H + 1.1, 0, 0.55, 0.08);
  // Tablica numeru.
  plate(k, DARK, -1.5, 1.5, H + 1.3, H + 2.75, 0, 0.16, 0.14);
  plate(k, METAL, -1.6, 1.6, H + 1.2, H + 1.3, 0, 0.24, 0.02);
  const text = String(number).padStart(2, '0');
  digit(k, open ? GREEN : AMBER, text[0], -0.5, H + 2.04, 0.62, 0.16, 0.2);
  digit(k, open ? GREEN : AMBER, text[1], 0.5, H + 2.04, 0.62, 0.16, 0.2);
  // Sygnalizator i skrzynka sterująca.
  plate(k, MACHINE, -3.3, -2.9, 2.2, 3.2, 0, 0.2, 0.06);
  k.cyl(open ? DARK : AMBER, -3.1, 2.95, 0.22, 0.12, 0.08, { rx: Q }, 16);
  k.cyl(open ? GREEN : DARK, -3.1, 2.55, 0.22, 0.12, 0.08, { rx: Q }, 16);
  plate(k, METAL, 2.95, 3.45, 1.1, 1.8, 0, 0.22, 0.05);
  k.cyl(GREEN, 3.1, 1.55, 0.23, 0.05, 0.04, { rx: Q }, 12);
  k.cyl(HIVIS, 3.3, 1.55, 0.23, 0.05, 0.04, { rx: Q }, 12);
  tube(
    k,
    'cable',
    [
      [3.2, 1.8, 0.1],
      [3.2, 3.4, 0.1],
      [2.9, 4.6, 0.12],
    ],
    0.035,
  );
  return k.finish();
};

/** Taśmociąg rolkowy o długości `len`; blat na y = 0,85. */
const belt = (len) => () => {
  const k = kit();
  for (const s of [-1, 1]) {
    k.span(
      HIVIS,
      -len / 2,
      len / 2,
      0.64,
      0.86,
      s * 0.5 - 0.04,
      s * 0.5 + 0.04,
    );
    k.span(TRIM, -len / 2, len / 2, 0.86, 0.89, s * 0.5 - 0.06, s * 0.5 + 0.06);
  }
  const n = Math.round(len / 0.19);
  for (let i = 0; i < n; i++)
    k.cyl(
      METAL,
      -len / 2 + (i + 0.5) * (len / n),
      0.8,
      0,
      0.055,
      0.92,
      { rx: Q },
      8,
    );
  k.span(DARK, -len / 2 + 0.05, len / 2 - 0.05, 0.6, 0.66, -0.42, 0.42);
  const legs =
    len > 3
      ? [-len / 2 + 0.3, 0, len / 2 - 0.3]
      : [-len / 2 + 0.3, len / 2 - 0.3];
  for (const x of legs) {
    for (const s of [-1, 1]) {
      k.span(
        MACHINE,
        x - 0.05,
        x + 0.05,
        0.04,
        0.64,
        s * 0.44 - 0.05,
        s * 0.44 + 0.05,
      );
      k.cyl(RUBBER, x, 0.03, s * 0.44, 0.1, 0.06, {}, 10);
    }
    k.span(MACHINE, x - 0.03, x + 0.03, 0.2, 0.26, -0.44, 0.44);
  }
  plate(k, MACHINE, -0.36, 0.36, 0.24, 0.58, 0.42, 0.62, 0.06);
  k.cyl(DARK, 0, 0.41, 0.63, 0.12, 0.06, { rx: Q }, 14);
  k.cyl(HIVIS, len / 2 - 0.25, 0.74, 0.57, 0.06, 0.06, { rx: Q }, 12);
  return k.finish();
};

/** Bok naczepy 10,6 × 3,5 m, lico +Z: panele, listwa, koła i osłony. */
function trailerSide() {
  const k = kit();
  for (let i = 0; i < 9; i++) {
    const x0 = -5.3 + i * (10.6 / 9);
    plate(k, OLIVE, x0 + 0.03, x0 + 10.6 / 9 - 0.03, 1.32, 3.36, 0, 0.05, 0.05);
    k.span(METAL, x0 - 0.03, x0 + 0.03, 1.2, 3.5, 0, 0.08);
  }
  k.span(HIVIS, -5.3, 5.3, 1.16, 1.3, 0, 0.1);
  k.span(METAL, -5.3, 5.3, 3.38, 3.52, 0, 0.1);
  for (let i = 0; i < 6; i++)
    k.span(
      AMBER,
      -4.6 + i * 1.84 - 0.12,
      -4.6 + i * 1.84 + 0.12,
      1.2,
      1.26,
      0.1,
      0.12,
    );
  plate(k, DARK, -4.6, 2, 0.35, 1.1, 0, 0.08, 0.08);
  for (const x of [-3.6, -2, -0.4, 1.2])
    k.span(MACHINE, x - 0.04, x + 0.04, 0.35, 1.1, 0.08, 0.12);
  for (const x of [2.9, 4.1]) {
    k.cyl(RUBBER, x, 0.52, 0.02, 0.52, 0.34, { rx: Q }, 24);
    k.cyl(TRIM, x, 0.52, 0.2, 0.28, 0.04, { rx: Q }, 16);
    k.cyl(DARK, x, 0.52, 0.23, 0.12, 0.05, { rx: Q }, 10);
    k.add(METAL, new TorusGeometry(0.62, 0.04, 6, 14, Math.PI), {
      x,
      y: 0.54,
      z: 0.1,
    });
  }
  // Biały pas z numerem taborowym.
  plate(k, TRIM, -3.6, 0.6, 1.95, 2.75, 0.05, 0.07, 0.05);
  digit(k, DARK, 9, 0.05, 2.35, 0.55, 0.07, 0.085);
  digit(k, DARK, 0, -0.75, 2.35, 0.55, 0.07, 0.085);
  for (const y of [2.12, 2.35, 2.58])
    k.span(HIVIS, -3.35, -1.5, y - 0.05, y + 0.05, 0.07, 0.085);
  return k.finish();
}

/** Instalacja ścienna 8 × 4 m: koryto, rury ze złączkami, skrzynki, rura spustowa i hydrant. */
function wallRun() {
  const k = kit();
  k.span(METAL, -4, 4, 3.5, 3.55, 0.05, 0.5);
  for (const z of [0.05, 0.48]) k.span(METAL, -4, 4, 3.5, 3.68, z, z + 0.03);
  ['cable', RUBBER, HIVIS, 'cable'].forEach((id, i) =>
    k.cyl(id, 0, 3.6, 0.13 + i * 0.1, 0.045, 8, { rz: Q }, 7),
  );
  for (const x of [-3, -1, 1, 3]) {
    k.span(MACHINE, x - 0.04, x + 0.04, 3.05, 3.5, 0, 0.08);
    bar(k, MACHINE, x, 3.42, 0.25, 0.07, 0.07, 0.5, 0);
  }
  for (const [y, r, id] of [
    [2.8, 0.14, TRIM],
    [2.42, 0.09, HIVIS],
  ]) {
    k.cyl(id, 0, y, 0.24, r, 8, { rz: Q }, 12);
    for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) {
      k.cyl(MACHINE, x, y, 0.24, r * 1.35, 0.12, { rz: Q }, 12);
      k.span(MACHINE, x - 0.04, x + 0.04, y - 0.05, y + 0.05, 0, 0.24);
    }
  }
  plate(k, MACHINE, -2.9, -1.9, 0.7, 2.05, 0, 0.3, 0.07);
  plate(k, METAL, -2.8, -2, 0.8, 1.95, 0.3, 0.34, 0.05);
  k.span(HIVIS, -2.5, -2.3, 1.55, 1.75, 0.34, 0.36);
  k.span(GREEN, -2.75, -2.62, 1.82, 1.87, 0.34, 0.36);
  plate(k, MACHINE, -1.7, -1.1, 1.05, 1.8, 0, 0.22, 0.05);
  k.cyl(DARK, -1.4, 1.5, 0.23, 0.16, 0.05, { rx: Q }, 16);
  tube(
    k,
    'cable',
    [
      [-2.4, 2.05, 0.15],
      [-2.4, 2.7, 0.12],
      [-2.2, 3.5, 0.2],
    ],
    0.04,
  );
  tube(
    k,
    'cable',
    [
      [-1.4, 1.8, 0.12],
      [-1.4, 2.6, 0.1],
      [-1.2, 3.5, 0.2],
    ],
    0.035,
  );
  k.cyl(MACHINE, 3.3, 1.4, 0.2, 0.13, 2.8, {}, 12);
  k.cyl(HIVIS, 3.3, 1, 0.2, 0.18, 0.12, {}, 12);
  // Zwijadło węża.
  plate(k, OLIVE, 0.7, 2, 0.75, 2.05, 0, 0.26, 0.1);
  for (const r of [0.44, 0.34, 0.24])
    k.add(HIVIS, new TorusGeometry(r, 0.05, 7, 26), {
      x: 1.35,
      y: 1.4,
      z: 0.3,
    });
  k.cyl(METAL, 1.35, 1.4, 0.3, 0.13, 0.14, { rx: Q }, 14);
  bolts(
    k,
    TRIM,
    [
      [0.85, 0.9],
      [1.85, 0.9],
      [0.85, 1.9],
      [1.85, 1.9],
    ],
    0.27,
  );
  return k.finish();
}

/** Pas instalacji stropu 8 × 1,6 m, wisi 0,75 m: kanał, koryto, rura i linka z oprawą. */
function ceilingRun() {
  const k = kit();
  k.span(TRIM, -4, 4, -0.72, -0.18, -0.75, 0.05);
  for (const x of [-3.95, -2, 0, 2, 3.95])
    k.span(MACHINE, x - 0.05, x + 0.05, -0.77, -0.13, -0.8, 0.1);
  for (const x of [-3, 1]) {
    k.span(DARK, x - 0.4, x + 0.4, -0.78, -0.72, -0.6, -0.1);
    for (let i = 0; i < 4; i++)
      k.span(
        METAL,
        x - 0.36,
        x + 0.36,
        -0.8,
        -0.78,
        -0.55 + i * 0.12,
        -0.49 + i * 0.12,
      );
  }
  k.span(METAL, -4, 4, -0.4, -0.36, 0.3, 0.75);
  ['cable', HIVIS, 'cable'].forEach((id, i) =>
    k.cyl(id, 0, -0.31, 0.38 + i * 0.13, 0.05, 8, { rz: Q }, 7),
  );
  for (const x of [-3, 0, 3])
    for (const z of [0.3, 0.75])
      k.span(METAL, x - 0.02, x + 0.02, -0.4, 0, z - 0.02, z + 0.02);
  k.cyl(HIVIS, 0, -0.2, -0.95, 0.09, 8, { rz: Q }, 12);
  for (const x of [-3.2, -0.8, 1.6, 3.8])
    k.cyl(MACHINE, x, -0.2, -0.95, 0.13, 0.12, { rz: Q }, 12);
  for (const x of [-2.4, 0.4]) {
    k.cyl(METAL, x, -0.42, -0.95, 0.03, 0.4, {}, 8);
    k.cyl(TRIM, x, -0.63, -0.95, 0.1, 0.03, {}, 12);
  }
  return k.finish();
}

/** Lampa stanowiskowa na ciężkiej podstawie; oprawa na y ≈ 3,3. */
function taskLamp() {
  const k = kit();
  k.cyl(MACHINE, 0, 0.07, 0, 0.34, 0.14, {}, 18, 0.38);
  k.cyl(HIVIS, 0, 0.16, 0, 0.16, 0.06, {}, 14);
  k.cyl(METAL, 0, 1.6, 0, 0.055, 3.1, {}, 10);
  k.cyl(MACHINE, 0, 1.1, 0, 0.09, 0.5, {}, 10);
  tube(
    k,
    METAL,
    [
      [0, 3.1, 0],
      [0.1, 3.42, 0],
      [0.45, 3.5, 0],
      [0.75, 3.42, 0],
    ],
    0.045,
  );
  k.loft(
    MACHINE,
    [
      [
        [0.6, 3.46, 0.06],
        [0.9, 3.46, 0.06],
        [0.9, 3.46, -0.06],
        [0.6, 3.46, -0.06],
      ],
      [
        [0.3, 3.24, 0.24],
        [1.2, 3.24, 0.24],
        [1.2, 3.24, -0.24],
        [0.3, 3.24, -0.24],
      ],
    ].map((r) => r.reverse()),
  );
  k.span(WHITE, 0.36, 1.14, 3.215, 3.24, -0.19, 0.19);
  tube(
    k,
    'cable',
    [
      [0.06, 0.3, 0],
      [0.12, 1.2, 0.02],
      [0.07, 2.4, 0],
      [0.05, 3, 0],
    ],
    0.02,
    14,
    5,
  );
  return k.finish();
}

const MODELS = {
  wh_gate_08: gate(8, false),
  wh_gate_10: gate(10, true),
  wh_gate_07: gate(7, false),
  wh_belt_long: belt(3.4),
  wh_belt: belt(2.8),
  wh_belt_short: belt(2),
  wh_trailer_side: trailerSide,
  wh_wall_run: wallRun,
  wh_ceiling_run: ceilingRun,
  wh_task_lamp: taskLamp,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
