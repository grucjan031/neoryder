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

const beam = (k, id, a, b, r, sides = 8) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3([new Vector3(...a), new Vector3(...b)]),
      1,
      r,
      sides,
    ),
  );

/** Robot paletyzujący PP-4: obrotowa kolumna, dwa ramiona, chwytak ze skrzynią, palety i kojec z tyłu. */
function palletizer() {
  const k = kit();
  plate(k, MACHINE, -1, 1, 0, 0.16, -1, 1, 0.04);
  k.cyl(DARK, 0, 0.34, -0.2, 0.78, 0.36, {}, 24, 0.86);
  k.cyl(HAZARD, 0, 0.54, -0.2, 0.74, 0.06, {}, 24);
  k.cyl(HIVIS, 0, 0.8, -0.2, 0.62, 0.46, {}, 20, 0.7);
  // Jarzmo barku.
  for (const x of [-0.42, 0.42])
    plate(k, HIVIS, x - 0.12, x + 0.12, 0.95, 2.05, -0.62, 0.22, 0.05);
  k.cyl(DARK, 0, 1.72, -0.2, 0.3, 1.2, { rz: Q }, 20);
  for (const x of [-0.62, 0.62])
    k.cyl(TRIM, x, 1.72, -0.2, 0.2, 0.05, { rz: Q }, 14);
  // Ramię dolne: dwie płyty i siłownik.
  const shoulder = [0, 1.72, -0.2],
    elbow = [0, 3.75, -0.75],
    wrist = [0, 3.05, 1.45];
  const link = (from, to, w, h, id) => {
    const dy = to[1] - from[1],
      dz = to[2] - from[2],
      len = Math.hypot(dy, dz);
    k.add(id, new BoxGeometry(w, h, len), {
      x: from[0],
      y: (from[1] + to[1]) / 2,
      z: (from[2] + to[2]) / 2,
      rx: -Math.atan2(dy, dz),
    });
  };
  for (const x of [-0.2, 0.2])
    link(
      [x, shoulder[1], shoulder[2]],
      [x, elbow[1], elbow[2]],
      0.12,
      0.46,
      HIVIS,
    );
  link(shoulder, elbow, 0.3, 0.24, DARK);
  k.cyl(DARK, 0, elbow[1], elbow[2], 0.34, 0.74, { rz: Q }, 20);
  for (const x of [-0.39, 0.39])
    k.cyl(TRIM, x, elbow[1], elbow[2], 0.2, 0.05, { rz: Q }, 14);
  link(
    [0, elbow[1] + 0.05, elbow[2]],
    [0, wrist[1] + 0.05, wrist[2]],
    0.34,
    0.4,
    HIVIS,
  );
  link(
    [0, elbow[1] + 0.32, elbow[2] + 0.1],
    [0, wrist[1] + 0.26, wrist[2] - 0.2],
    0.12,
    0.08,
    METAL,
  );
  k.span(DARK, -0.3, 0.3, 3.5, 4.12, -1.45, -1.02);
  beam(k, TRIM, [0.32, 1.5, 0.1], [0.32, 3.1, -0.42], 0.05);
  beam(k, DARK, [0.32, 1.45, 0.12], [0.32, 2.3, -0.16], 0.08);
  tube(
    k,
    'cable',
    [
      [-0.32, 0.9, -0.7],
      [-0.46, 2.2, -0.9],
      [-0.42, 3.7, -1.2],
      [-0.24, 3.75, 0.2],
      [-0.14, 3.1, 1.3],
    ],
    0.05,
    26,
    7,
  );
  // Nadgarstek, chwytak i skrzynia w powietrzu.
  k.cyl(DARK, 0, wrist[1], wrist[2], 0.24, 0.5, { rz: Q }, 16);
  k.cyl(METAL, 0, 2.72, wrist[2], 0.12, 0.5, {}, 14);
  k.span(MACHINE, -0.72, 0.72, 2.4, 2.5, wrist[2] - 0.36, wrist[2] + 0.36);
  const chest = (x, y, z, w = 1.3, d = 0.66) => {
    plate(
      k,
      OLIVE,
      x - w / 2,
      x + w / 2,
      y,
      y + 0.46,
      z - d / 2,
      z + d / 2,
      0.06,
    );
    for (const dx of [-w * 0.3, w * 0.3])
      k.span(
        DARK,
        x + dx - 0.05,
        x + dx + 0.05,
        y - 0.01,
        y + 0.475,
        z - d / 2 - 0.015,
        z + d / 2 + 0.015,
      );
    k.span(
      HIVIS,
      x - 0.14,
      x + 0.14,
      y + 0.18,
      y + 0.28,
      z + d / 2,
      z + d / 2 + 0.012,
    );
  };
  for (const x of [-0.7, 0.7]) {
    k.span(
      METAL,
      x - 0.03,
      x + 0.03,
      1.9,
      2.42,
      wrist[2] - 0.3,
      wrist[2] + 0.3,
    );
    k.span(
      RUBBER,
      x - Math.sign(x) * 0.05 - 0.02,
      x - Math.sign(x) * 0.05 + 0.02,
      1.92,
      2.2,
      wrist[2] - 0.26,
      wrist[2] + 0.26,
    );
  }
  chest(0, 1.9, wrist[2], 1.24);
  // Paleta docelowa i odkładcza.
  for (const [cx, cz, stack] of [
    [-1.35, 1.35, 3],
    [1.4, 1.35, 1],
  ]) {
    for (const dz of [-0.36, 0, 0.36])
      k.span(
        'wood',
        cx - 0.68,
        cx + 0.68,
        0,
        0.09,
        cz + dz - 0.05,
        cz + dz + 0.05,
      );
    for (let i = 0; i < 5; i++)
      k.span(
        'wood',
        cx - 0.68 + i * 0.285,
        cx - 0.48 + i * 0.285,
        0.09,
        0.13,
        cz - 0.42,
        cz + 0.42,
      );
    for (let i = 0; i < stack; i++)
      chest(cx + (i % 2 ? 0.03 : 0), 0.13 + i * 0.47, cz, 1.24);
  }
  // Kojec: słupki i siatka z tyłu oraz po bokach.
  const post = (x, z) => {
    k.span(HIVIS, x - 0.04, x + 0.04, 0, 1.9, z - 0.04, z + 0.04);
    k.span(DARK, x - 0.09, x + 0.09, 0, 0.03, z - 0.09, z + 0.09);
  };
  for (const x of [-2.2, -0.75, 0.75, 2.2]) post(x, -1.9);
  for (const x of [-2.2, 2.2]) for (const z of [-0.6, 0.6]) post(x, z);
  const panel = (x0, x1, z0, z1) => {
    const alongX = x1 - x0 > z1 - z0;
    for (const y of [0.2, 1.8])
      k.span(METAL, x0, x1, y - 0.02, y + 0.02, z0, z1);
    const n = Math.round((alongX ? x1 - x0 : z1 - z0) / 0.2);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (alongX)
        k.span(
          METAL,
          x0 + (x1 - x0) * t - 0.008,
          x0 + (x1 - x0) * t + 0.008,
          0.2,
          1.8,
          z0,
          z1,
        );
      else
        k.span(
          METAL,
          x0,
          x1,
          0.2,
          1.8,
          z0 + (z1 - z0) * t - 0.008,
          z0 + (z1 - z0) * t + 0.008,
        );
    }
    for (const y of [0.73, 1.26])
      k.span(METAL, x0, x1, y - 0.008, y + 0.008, z0, z1);
  };
  for (const [a, b] of [
    [-2.2, -0.75],
    [-0.75, 0.75],
    [0.75, 2.2],
  ])
    panel(a, b, -1.91, -1.89);
  for (const x of [-2.2, 2.2])
    for (const [a, b] of [
      [-1.9, -0.6],
      [-0.6, 0.6],
    ])
      panel(x - 0.01, x + 0.01, a, b);
  // Pulpit operatora i kolumna sygnałowa.
  plate(k, MACHINE, 1.98, 2.42, 0, 1.05, 0.78, 1.14, 0.05);
  k.box(DARK, 2.2, 1.12, 0.96, 0.5, 0.06, 0.42, { rx: 0.35 });
  k.box(GREEN, 2.12, 1.16, 0.97, 0.22, 0.012, 0.2, { rx: 0.35 });
  k.cyl(HIVIS, 2.35, 1.17, 0.98, 0.045, 0.06, { rx: 0.35 }, 12);
  k.cyl(METAL, -2.2, 2.1, -1.9, 0.025, 0.4, {}, 8);
  k.cyl(AMBER, -2.2, 2.34, -1.9, 0.06, 0.12, {}, 12);
  k.cyl(GREEN, -2.2, 2.47, -1.9, 0.06, 0.12, {}, 12);
  return k.finish();
}

/** Karabin w uchwycie, leżący wzdłuż X; długość ok. 1,1 m. */
function rifle(k, x, y, z, flip) {
  const s = flip ? -1 : 1;
  const sx = (a, b) => [x + Math.min(a * s, b * s), x + Math.max(a * s, b * s)];
  const part = (id, a, b, y0, y1, d) => {
    const [x0, x1] = sx(a, b);
    k.span(id, x0, x1, y + y0, y + y1, z - d, z + d);
  };
  part(DARK, -0.2, 0.22, -0.05, 0.06, 0.035);
  part(METAL, 0.22, 0.6, 0, 0.035, 0.018);
  part(OLIVE, 0.2, 0.42, -0.035, 0.045, 0.032);
  part(OLIVE, -0.52, -0.2, -0.08, 0.05, 0.028);
  part(DARK, -0.04, 0.05, -0.2, -0.05, 0.024);
  part(METAL, -0.08, 0.14, 0.08, 0.12, 0.022);
}

/** Pionowy magazyn karuzelowy 3,2 × 7,6 × 1,8 m; tył płaski w z = −0,9. */
function carousel() {
  const k = kit();
  for (const s of [-1, 1]) {
    k.span(MACHINE, s * 1.36 - 0.24, s * 1.36 + 0.24, 0, 7, -0.9, 0.72);
    k.span(HIVIS, s * 1.36 - 0.06, s * 1.36 + 0.06, 0.2, 6.8, 0.72, 0.76);
    for (const y of [1.9, 3.6, 5.3])
      k.span(
        METAL,
        s * 1.36 - 0.26,
        s * 1.36 + 0.26,
        y - 0.04,
        y + 0.04,
        -0.9,
        0.78,
      );
  }
  k.span(DARK, -1.12, 1.12, 0, 7, -0.9, -0.7);
  // Okno wydawcze i lada.
  plate(k, MACHINE, -1.12, 1.12, 0, 0.88, -0.7, 0.72, 0.03);
  k.span(TRIM, -1.24, 1.24, 0.88, 0.95, -0.4, 0.9);
  k.span(WHITE, -1.02, 1.02, 1.92, 1.96, 0.1, 0.6);
  k.span(MACHINE, -1.12, 1.12, 1.96, 2.24, -0.7, 0.72);
  for (let i = 0; i < 9; i++)
    k.span(
      i % 2 ? HAZARD : DARK,
      -1.08 + i * 0.24,
      -0.86 + i * 0.24,
      0.7,
      0.82,
      0.72,
      0.735,
    );
  rifle(k, 0, 1.12, 0.2, false);
  k.span(RUBBER, -0.7, 0.7, 0.95, 0.99, -0.05, 0.45);
  // Łańcuch półek za szybą: osiem poziomów, światło za krawędzią.
  for (let i = 0; i < 7; i++) {
    const y = 2.62 + i * 0.6;
    k.span(METAL, -1.08, 1.08, y - 0.18, y - 0.14, -0.62, 0.38);
    k.span(
      i === 3 ? GREEN : AMBER,
      -1.08,
      1.08,
      y - 0.18,
      y - 0.155,
      0.38,
      0.4,
    );
    rifle(k, -0.02, y + 0.08, 0.12, i % 2 === 1);
    for (const x of [-0.42, 0.42])
      k.span(DARK, x - 0.03, x + 0.03, y - 0.14, y + 0.02, 0.06, 0.18);
    k.span(WHITE, -1.06, 1.06, y + 0.36, y + 0.375, -0.64, -0.6);
  }
  for (const x of [-1.02, 1.02]) {
    k.span(DARK, x - 0.035, x + 0.035, 2.3, 6.7, 0.24, 0.32);
    for (let i = 0; i < 22; i++)
      k.span(
        METAL,
        x - 0.05,
        x + 0.05,
        2.36 + i * 0.2,
        2.44 + i * 0.2,
        0.31,
        0.34,
      );
  }
  // Szprosy frontu.
  for (const y of [2.26, 4.4, 6.72])
    k.span(METAL, -1.12, 1.12, y - 0.05, y + 0.05, 0.6, 0.72);
  k.span(METAL, -0.03, 0.03, 2.26, 6.72, 0.62, 0.68);
  // Zwieńczenie: przekładnia i silnik.
  plate(k, MACHINE, -1.6, 1.6, 6.78, 7.1, -0.9, 0.78, 0.06);
  k.cyl(DARK, -0.4, 7.36, -0.1, 0.24, 0.9, { rz: Q }, 18);
  for (let i = 0; i < 6; i++)
    k.cyl(METAL, -0.7 + i * 0.12, 7.36, -0.1, 0.26, 0.03, { rz: Q }, 18);
  plate(k, HIVIS, 0.1, 0.62, 7.1, 7.6, -0.4, 0.2, 0.06);
  k.cyl(AMBER, 1.2, 7.2, 0.3, 0.09, 0.18, {}, 14);
  // Tablica stanu, drabinka i kanał kablowy.
  plate(k, DARK, 1.14, 1.58, 1.15, 1.75, 0.76, 0.84, 0.04);
  k.span(GREEN, 1.2, 1.52, 1.5, 1.68, 0.84, 0.85);
  for (let i = 0; i < 4; i++)
    k.span(
      i ? GREEN : AMBER,
      1.21 + i * 0.09,
      1.26 + i * 0.09,
      1.3,
      1.35,
      0.84,
      0.85,
    );
  for (const z of [-0.45, 0.05])
    k.span(METAL, -1.72, -1.68, 0.4, 7.05, z - 0.02, z + 0.02);
  for (let i = 0; i < 20; i++)
    k.span(
      METAL,
      -1.715,
      -1.685,
      0.55 + i * 0.33,
      0.58 + i * 0.33,
      -0.45,
      0.05,
    );
  for (const y of [1, 3.6, 6.4])
    for (const z of [-0.45, 0.05])
      k.span(METAL, -1.7, -1.58, y - 0.02, y + 0.02, z - 0.02, z + 0.02);
  k.span('cable', 1.6, 1.7, 0, 7, -0.6, -0.3);
  return k.finish();
}

const MODELS = {
  wh_palletizer: palletizer,
  wh_carousel: carousel,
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
