// Oprawa hali GOLIATA (boss3): nisze zbiorników, moduły ścian i stropu, loże, kanały, cele, odłamki.
// node tools/arenas/run/_boss3Detail.mjs [model…] → public/assets/models/city/gol_*.glb
import { pathToFileURL } from 'node:url';
import {
  BoxGeometry,
  CatmullRomCurve3,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const TAU = Math.PI * 2;
const SHELL = 'gol_shell',
  STEEL = 'gol_steel',
  DARK = 'gol_dark',
  AMBER = 'gol_amber',
  FLUID = 'gol_fluid',
  PAD = 'gol_pad',
  GLASS = 'glass_clear',
  GREEN = 'neon_green',
  WARM = 'neon_amber',
  WHITE = 'light_panel';
const rnd = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

const tube = (k, id, points, r, seg = 16, sides = 8) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
      seg,
      r,
      sides,
    ),
  );
/** Płyta w płaszczyźnie XY ze ściętymi narożami `c` i licem na `z1`. */
function plate(k, id, x0, x1, y0, y1, z0, z1, c = 0.12) {
  return k.prism(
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
}
/** Listwa obrócona w płaszczyźnie XY wokół własnego środka. */
const bar = (k, id, x, y, z, w, h, d, a) =>
  k.add(id, new BoxGeometry(w, h, d), { x, y, z, rz: a });
const bolts = (k, id, points, z, r = 0.05) =>
  points.forEach(([x, y]) => k.cyl(id, x, y, z, r, 0.05, { rx: Q }, 6));
/** Pokrętło zaworu osią w +Z. */
function valve(k, x, y, z, r, id = AMBER) {
  k.add(id, new TorusGeometry(r, r * 0.14, 6, 20), { x, y, z });
  for (const a of [0, TAU / 3, (2 * TAU) / 3])
    bar(
      k,
      id,
      x + (Math.cos(a) * r) / 2,
      y + (Math.sin(a) * r) / 2,
      z,
      r,
      r * 0.16,
      r * 0.12,
      a,
    );
  k.cyl(DARK, x, y, z - 0.08, r * 0.22, 0.22, { rx: Q }, 8);
}
/** Pionowa rura z kołnierzami przy ścianie. */
function pipeV(k, id, x, z, r, y0, y1, flanges) {
  k.cyl(id, x, (y0 + y1) / 2, z, r, y1 - y0, {}, 14);
  for (const y of flanges) k.cyl(DARK, x, y, z, r * 1.35, 0.12, {}, 14);
}

/** Nisza zbiornika: dwa boczne filary instalacji, okap i podświetlona płyta za szkłem. */
function alcove() {
  const k = kit();
  const W = 3.12,
    IN = 1.86,
    H = 9.1;
  k.span(DARK, -IN, IN, 0, 7.9, 0, 0.06);
  for (const x of [-1.5, -0.9, 0.9, 1.5])
    k.span(GREEN, x - 0.03, x + 0.03, 0.9, 7.5, 0.06, 0.1);
  for (const s of [-1, 1]) {
    const a = s * IN,
      b = s * W,
      x0 = Math.min(a, b),
      x1 = Math.max(a, b),
      m = (a + b) / 2;
    k.span(DARK, x0, x1, 0, H, 0, 0.12);
    // Obudowa dolna, środkowa z otwartą instalacją, górna z żaluzją.
    plate(k, SHELL, x0 + 0.04, x1 - 0.04, 0.12, 2.1, 0.12, 0.5, 0.16);
    plate(k, DARK, x0 + 0.24, x1 - 0.24, 0.62, 1.72, 0.5, 0.55, 0.1);
    k.span(s > 0 ? GREEN : WARM, m - 0.22, m + 0.22, 1.42, 1.5, 0.55, 0.57);
    for (let i = 0; i < 3; i++)
      k.span(
        STEEL,
        m - 0.26,
        m + 0.26,
        0.78 + i * 0.17,
        0.84 + i * 0.17,
        0.55,
        0.6,
      );
    pipeV(k, STEEL, m - 0.3, 0.32, 0.15, 2.1, 6.1, [2.2, 4.1, 6]);
    pipeV(k, AMBER, m + 0.08, 0.27, 0.09, 2.1, 6.1, [2.2, 3.2, 5, 6]);
    pipeV(k, FLUID, m + 0.38, 0.3, 0.11, 2.1, 6.1, [2.2, 4.4, 6]);
    valve(k, m - 0.3, 3.1, 0.56, 0.24);
    valve(k, m + 0.38, 5.1, 0.52, 0.18, STEEL);
    k.cyl(SHELL, m + 0.08, 4.1, 0.4, 0.17, 0.1, { rx: Q }, 16);
    k.cyl(DARK, m + 0.08, 4.1, 0.46, 0.13, 0.03, { rx: Q }, 16);
    plate(k, SHELL, x0 + 0.04, x1 - 0.04, 6.1, H, 0.12, 0.5, 0.16);
    for (let i = 0; i < 6; i++)
      k.box(DARK, m, 6.75 + i * 0.26, 0.53, 0.78, 0.13, 0.08, { rx: 0.5 });
    bolts(
      k,
      STEEL,
      [
        [x0 + 0.2, 0.3],
        [x1 - 0.2, 0.3],
        [x0 + 0.2, 1.92],
        [x1 - 0.2, 1.92],
        [x0 + 0.2, H - 0.2],
        [x1 - 0.2, H - 0.2],
      ],
      0.52,
    );
    // Żebro ościeża i przewód odżywki do zbiornika.
    k.span(STEEL, a - 0.07, a + 0.07, 0, 8.2, 0, 0.62);
    tube(
      k,
      DARK,
      [
        [s * 2.1, 6.3, 0.5],
        [s * 1.9, 6.9, 1],
        [s * 1.3, 7.1, 1.3],
      ],
      0.08,
    );
  }
  // Okap ze skosem i lampą nad zbiornikiem.
  plate(k, SHELL, -IN, IN, 7.95, H, 0.06, 0.62, 0.2);
  k.box(DARK, 0, 7.86, 0.5, 3.5, 0.2, 0.9);
  k.box(WHITE, 0, 7.74, 0.62, 2.6, 0.05, 0.3);
  k.box(AMBER, 0, 8.52, 0.64, 2.6, 0.08, 0.05);
  return k.finish('gol_alcove');
}

/** Wentylatornia 6 × 4,6 m: turbina za kratą, kanały i żaluzje. */
function unitVent() {
  const k = kit();
  plate(k, STEEL, -3, 3, 0, 4.6, 0, 0.14, 0.3);
  plate(k, SHELL, -2.9, -0.2 + 0.05, 0.12, 4.48, 0.14, 0.3, 0.3);
  k.add(DARK, new TorusGeometry(1.26, 0.16, 8, 36), {
    x: -1.53,
    y: 2.3,
    z: 0.36,
  });
  k.cyl(DARK, -1.53, 2.3, 0.3, 1.2, 0.1, { rx: Q }, 36);
  for (let i = 0; i < 9; i++) {
    const g = blade(0.42, 0.86);
    g.rotateY(0.5);
    g.translate(0, 0.66, 0);
    g.rotateZ((i / 9) * TAU);
    k.add(STEEL, g, { x: -1.53, y: 2.3, z: 0.42 });
  }
  k.cyl(AMBER, -1.53, 2.3, 0.44, 0.26, 0.2, { rx: Q }, 16);
  for (const r of [0.5, 0.88])
    k.add(DARK, new TorusGeometry(r, 0.025, 5, 32), {
      x: -1.53,
      y: 2.3,
      z: 0.56,
    });
  for (const a of [0, TAU / 6, TAU / 3])
    bar(k, DARK, -1.53, 2.3, 0.56, 2.5, 0.05, 0.05, a);
  // Prawa połowa: kanały i rozdzielnia.
  for (const [x, w] of [
    [0.7, 0.8],
    [1.75, 0.95],
  ]) {
    k.span(STEEL, x - w / 2, x + w / 2, 0.1, 4.5, 0.14, 0.62);
    for (const y of [0.5, 1.9, 3.3, 4.3])
      k.span(
        DARK,
        x - w / 2 - 0.05,
        x + w / 2 + 0.05,
        y - 0.05,
        y + 0.05,
        0.14,
        0.67,
      );
  }
  for (let i = 0; i < 5; i++)
    k.box(DARK, 1.75, 2.24 + i * 0.17, 0.64, 0.7, 0.09, 0.07, { rx: 0.5 });
  plate(k, SHELL, 2.36, 2.92, 1.3, 2.7, 0.14, 0.44, 0.08);
  k.span(GREEN, 2.46, 2.82, 2.42, 2.5, 0.44, 0.46);
  k.span(DARK, 2.46, 2.82, 1.5, 2.3, 0.44, 0.47);
  tube(
    k,
    DARK,
    [
      [2.64, 1.3, 0.3],
      [2.64, 0.8, 0.34],
      [2.3, 0.4, 0.3],
    ],
    0.05,
  );
  tube(
    k,
    DARK,
    [
      [2.64, 2.7, 0.3],
      [2.7, 3.6, 0.3],
      [2.64, 4.5, 0.2],
    ],
    0.05,
  );
  bolts(
    k,
    DARK,
    [
      [-2.7, 0.4],
      [-0.4, 0.4],
      [-2.7, 4.2],
      [-0.4, 4.2],
    ],
    0.31,
    0.07,
  );
  return k.finish('gol_unit_vent');
}
/** Łopatka turbiny jako spłaszczona kula: miękka krawędź bez gołego klocka. */
function blade(w, h) {
  const g = new SphereGeometry(0.5, 10, 6);
  g.scale(w, h, 0.07);
  return g;
}

/** Pompownia odżywki 6 × 4,6 m: poziome kolektory, trzy butle i zawory. */
function unitPumps() {
  const k = kit();
  plate(k, STEEL, -3, 3, 0, 4.6, 0, 0.14, 0.3);
  for (const [i, x] of [-2.1, -0.95, 0.2].entries()) {
    k.cyl(i === 1 ? FLUID : SHELL, x, 1.7, 0.56, 0.42, 1.9, {}, 20);
    for (const [y, r0, r1] of [
      [2.8, 0.2, 0.42],
      [0.6, 0.42, 0.2],
    ])
      k.cyl(STEEL, x, y, 0.56, r0, 0.3, {}, 20, r1);
    for (const y of [1, 2.4]) {
      k.cyl(DARK, x, y, 0.56, 0.45, 0.1, {}, 20);
      k.box(DARK, x, y, 0.2, 0.3, 0.14, 0.4);
    }
    k.cyl(DARK, x, 3.2, 0.56, 0.08, 0.6, {}, 10);
    valve(k, x, 3.32, 0.74, 0.16);
    k.cyl(DARK, x, 0.3, 0.56, 0.08, 0.5, {}, 10);
  }
  for (const [y, r, id] of [
    [3.62, 0.2, STEEL],
    [4.15, 0.13, AMBER],
    [0.14, 0.14, STEEL],
  ]) {
    k.cyl(id, 0, y, 0.5, r, 5.9, { rz: Q }, 16);
    for (const x of [-2.7, -1.5, -0.4, 0.8, 2, 2.8])
      k.cyl(DARK, x, y, 0.5, r * 1.3, 0.12, { rz: Q }, 16);
  }
  plate(k, SHELL, 1.05, 2.85, 0.7, 3.1, 0.14, 0.5, 0.14);
  plate(k, DARK, 1.22, 2.68, 1.9, 2.9, 0.5, 0.54, 0.08);
  for (let i = 0; i < 6; i++)
    k.span(
      i % 3 ? GREEN : WARM,
      1.36 + i * 0.21,
      1.46 + i * 0.21,
      2.05,
      2.15 + ((i * 7) % 5) * 0.12,
      0.54,
      0.56,
    );
  for (const x of [1.45, 1.95, 2.45]) {
    k.cyl(DARK, x, 1.45, 0.52, 0.18, 0.06, { rx: Q }, 18);
    k.cyl(PAD, x, 1.45, 0.56, 0.14, 0.03, { rx: Q }, 18);
    bar(k, DARK, x + 0.03, 1.49, 0.585, 0.03, 0.12, 0.02, x - 2.6);
  }
  k.span(AMBER, 1.3, 2.6, 0.9, 1, 0.5, 0.56);
  return k.finish('gol_unit_pumps');
}

/** Loża obserwacyjna: wykusz z szybą i sylwetkami inwestorów na ciepłym tle. */
function lodge() {
  const k = kit();
  const W = 5.4,
    H = 3.1,
    D = 1.05;
  k.span(WHITE, -W + 0.3, W - 0.3, 0.45, H - 0.5, 0.02, 0.06);
  k.span(DARK, -W, W, 0, 0.36, 0, D);
  k.span(DARK, -W, W, H - 0.4, H, 0, D);
  k.prism(
    SHELL,
    [
      [-W - 0.2, 0],
      [W + 0.2, 0],
      [W - 0.5, -0.5],
      [-W + 0.5, -0.5],
    ],
    0,
    D - 0.15,
  );
  k.prism(
    STEEL,
    [
      [-W + 0.4, H],
      [W - 0.4, H],
      [W - 0.8, H + 0.28],
      [-W + 0.8, H + 0.28],
    ],
    0,
    D - 0.2,
  );
  for (const s of [-1, 1])
    k.span(DARK, s * W - 0.16, s * W + 0.16, -0.05, H + 0.05, 0, D + 0.08);
  for (const x of [-W * 0.6, -W * 0.2, W * 0.2, W * 0.6])
    k.span(DARK, x - 0.07, x + 0.07, 0.3, H - 0.3, D - 0.12, D + 0.05);
  k.span(GLASS, -W, W, 0.36, H - 0.4, D - 0.06, D - 0.02);
  k.span(AMBER, -W, W, 0.3, 0.38, D, D + 0.07);
  k.span(AMBER, -W, W, H - 0.44, H - 0.36, D, D + 0.07);
  // Balustrada z kieliszkami i pięć sylwetek w garniturach.
  k.span(STEEL, -W + 0.3, W - 0.3, 1.02, 1.08, D - 0.3, D - 0.2);
  const people = [
    [-4.1, 1.72, 0.1],
    [-2.5, 1.62, -0.15],
    [-0.6, 1.8, 0],
    [0.25, 1.66, 0.2],
    [3, 1.76, -0.1],
  ];
  for (const [x, h, lean] of people) {
    const y0 = 0.36,
      z = 0.42;
    const body = [
      [0, 0.17, 0.12],
      [0.45, 0.2, 0.13],
      [0.62, 0.17, 0.12],
      [0.8, 0.25, 0.14],
      [0.845, 0.15, 0.1],
      [0.865, 0.055, 0.055],
    ].map(([t, w, d]) =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (-i / 12) * TAU;
        return [
          x + lean * t * 0.5 + Math.cos(a) * w,
          y0 + t * h,
          z + Math.sin(a) * d,
        ];
      }),
    );
    k.loft(DARK, body);
    const head = new SphereGeometry(0.115, 14, 10);
    head.scale(0.85, 1.12, 0.95);
    k.add(DARK, head, { x: x + lean * 0.47, y: y0 + h * 0.935, z });
    tube(
      k,
      DARK,
      [
        [x + lean * 0.4 + 0.22, y0 + h * 0.79, z],
        [x + 0.33, y0 + h * 0.6, z + 0.05],
        [x + 0.2, y0 + h * 0.6, z + 0.24],
      ],
      0.045,
      8,
      7,
    );
  }
  return k.finish('gol_lodge');
}

/** Pole stropu 15 × 9,2 m: żebra, kanał wentylacyjny, koryto z wiązkami i zwisy. */
function ceiling() {
  const k = kit();
  const r = rnd(41);
  for (let i = 0; i <= 6; i++) {
    const x = -7.5 + i * 2.5;
    if (i < 6)
      k.span(DARK, x + 1.25 - 0.09, x + 1.25 + 0.09, -0.32, 0, -4.5, 4.5);
  }
  for (const z of [-4.4, 4.4])
    k.span(STEEL, -7.5, 7.5, -0.4, 0, z - 0.1, z + 0.1);
  // Kanał z kołnierzami i nawiewnikami.
  k.span(STEEL, -7.5, 7.5, -0.92, -0.32, -3.7, -2.7);
  for (const x of [-7.2, -4.4, -1.6, 1.2, 4, 6.8])
    k.span(DARK, x - 0.05, x + 0.05, -0.98, -0.26, -3.76, -2.64);
  for (const x of [-5.8, 0, 5.4]) {
    k.span(DARK, x - 0.55, x + 0.55, -1.02, -0.92, -3.55, -2.85);
    for (let j = 0; j < 4; j++)
      k.span(
        SHELL,
        x - 0.48,
        x + 0.48,
        -1.05,
        -1.02,
        -3.48 + j * 0.17,
        -3.4 + j * 0.17,
      );
  }
  // Koryto kablowe.
  k.span(DARK, -7.5, 7.5, -0.72, -0.68, 2.5, 3.5);
  for (const z of [2.5, 3.5])
    k.span(DARK, -7.5, 7.5, -0.72, -0.55, z - 0.02, z + 0.02);
  for (const x of [-6, -2, 2, 6])
    for (const z of [2.5, 3.5])
      k.span(DARK, x - 0.02, x + 0.02, -0.7, 0, z - 0.02, z + 0.02);
  [STEEL, DARK, AMBER, STEEL, FLUID].forEach((id, i) =>
    k.cyl(id, 0, -0.6, 2.66 + i * 0.17, 0.065, 15, { rz: Q }, 8),
  );
  for (let i = 0; i < 4; i++) {
    const x = -5.6 + i * 3 + r(),
      w = 1 + r() * 1.4,
      d = 0.9 + r() * 0.8,
      z = 2.44 - r() * 0.2;
    tube(
      k,
      i % 2 ? DARK : STEEL,
      [
        [x, -0.6, z],
        [x + w * 0.2, -0.6 - d * 0.7, z],
        [x + w * 0.5, -0.6 - d, z],
        [x + w * 0.8, -0.6 - d * 0.7, z],
        [x + w, -0.6, z],
      ],
      0.045,
      16,
      6,
    );
  }
  return k.finish('gol_ceiling');
}

/** Kanał odżywki w posadzce, 4 m, prawie na równi z podłogą. */
function channel() {
  const k = kit();
  k.span(FLUID, -2, 2, 0, 0.008, -0.24, 0.24);
  k.span(GREEN, -2, 2, 0.008, 0.012, -0.04, 0.04);
  for (const s of [-1, 1]) {
    k.span(DARK, -2, 2, 0, 0.03, s * 0.3 - 0.06, s * 0.3 + 0.06);
    k.span(AMBER, -2, 2, 0, 0.024, s * 0.4 - 0.025, s * 0.4 + 0.025);
  }
  for (let i = 0; i < 16; i++) {
    const x = -1.875 + i * 0.25;
    k.span(DARK, x - 0.035, x + 0.035, 0.012, 0.026, -0.25, 0.25);
  }
  return k.finish('gol_channel');
}

/** Wiązka zasilania 6 m po posadzce, z klamrami. */
function trunk() {
  const k = kit();
  const r = rnd(7);
  const ids = [DARK, STEEL, AMBER, DARK, FLUID, STEEL];
  ids.forEach((id, i) => {
    const z = -0.38 + i * 0.15,
      q = 0.06 + r() * 0.03;
    tube(
      k,
      id,
      [-3, -2, -1, 0, 1, 2, 3].map((x) => [
        x,
        q + (Math.abs(x) === 3 ? 0 : r() * 0.03),
        z + (Math.abs(x) === 3 ? 0 : (r() - 0.5) * 0.1),
      ]),
      q,
      24,
      8,
    );
  });
  for (const x of [-2, 0, 2]) {
    k.span(DARK, x - 0.12, x + 0.12, 0.17, 0.22, -0.55, 0.55);
    for (const s of [-1, 1])
      k.span(
        DARK,
        x - 0.12,
        x + 0.12,
        0,
        0.22,
        s * 0.52 - 0.04,
        s * 0.52 + 0.04,
      );
  }
  return k.finish('gol_trunk');
}

/** Wyposażenie celi: pogięta prycza, łańcuchy z kajdanami, miska i wydrapane kreski. */
function cell() {
  const k = kit();
  // Prycza przy ścianie x = −1,3, tył celi z = 0.
  k.prism(
    STEEL,
    [
      [-1.8, 0.62],
      [-0.65, 0.5],
      [-0.62, 0.6],
      [-1.8, 0.74],
    ],
    0.35,
    3,
  );
  k.prism(
    PAD,
    [
      [-1.78, 0.74],
      [-0.72, 0.62],
      [-0.74, 0.76],
      [-1.78, 0.9],
    ],
    0.5,
    2.8,
  );
  for (const z of [0.6, 2.7])
    tube(
      k,
      DARK,
      [
        [-0.75, 0.52, z],
        [-1.2, 0.95, z],
        [-1.85, 1.5, z],
      ],
      0.03,
      8,
      6,
    );
  // Zaczepy i łańcuchy na tylnej ścianie.
  for (const [x, len] of [
    [0.1, 1.5],
    [1.1, 0.9],
  ]) {
    plate(k, DARK, x - 0.2, x + 0.2, 2.5, 2.9, 0, 0.1, 0.06);
    k.add(STEEL, new TorusGeometry(0.12, 0.035, 6, 16), {
      x,
      y: 2.62,
      z: 0.16,
    });
    const n = Math.round(len / 0.16);
    for (let i = 0; i < n; i++)
      k.add(STEEL, new TorusGeometry(0.08, 0.024, 5, 10), {
        ry: i % 2 ? Q : 0,
        x: x + Math.sin(i * 0.5) * 0.03,
        y: 2.44 - i * 0.13,
        z: 0.2,
      });
    k.add(DARK, new TorusGeometry(0.24, 0.07, 6, 18, TAU * 0.8), {
      ry: 0.5,
      x,
      y: 2.24 - n * 0.13,
      z: 0.24,
    });
  }
  // Miska i odpływ.
  k.cyl(STEEL, 0.9, 0.09, 2.7, 0.34, 0.16, {}, 20, 0.22);
  k.cyl(FLUID, 0.9, 0.165, 2.7, 0.29, 0.02, {}, 20);
  k.cyl(DARK, 0.2, 0.012, 1.6, 0.36, 0.02, {}, 20);
  for (let i = -2; i <= 2; i++)
    k.box(STEEL, 0.2 + i * 0.12, 0.026, 1.6, 0.04, 0.012, 0.56);
  // Dni odliczane pazurem: kreski po pięć.
  for (let g = 0; g < 4; g++)
    for (let i = 0; i < 5; i++)
      bar(
        k,
        PAD,
        i < 4 ? 0.25 + g * 0.42 + i * 0.07 : 0.355 + g * 0.42,
        1.35,
        0.012,
        0.022,
        i < 4 ? 0.34 : 0.42,
        0.02,
        i < 4 ? (i - 1.5) * 0.04 : 1.05,
      );
  return k.finish('gol_cell');
}

/** Odłamki laminowanego szkła komory: grube, wygięte płyty z jasnym przełomem na krawędzi. */
const glassBurst = (seed, count, spread, big) => () => {
  const k = kit();
  const r = rnd(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * spread,
      s = i < big ? 0.7 + r() * 0.5 : 0.1 + r() * 0.24,
      t = i < big ? 0.07 : 0.03,
      cx = Math.cos(a) * d,
      cz = Math.sin(a) * d,
      turn = r() * TAU,
      lift = i < big ? 0.12 + r() * 0.2 : 0.02;
    const n = i < big ? 6 : 4;
    const ringPts = Array.from({ length: n }, (_, j) => {
      const q = (j / n) * TAU + (r() - 0.5) * 0.7,
        m = s * (0.55 + r() * 0.6);
      return [Math.cos(q) * m, Math.sin(q) * m * 0.7];
    });
    const at = ([u, v], h) => {
      const x = u * Math.cos(turn) - v * Math.sin(turn),
        z = u * Math.sin(turn) + v * Math.cos(turn);
      return [cx + x, h + lift * Math.max(0, (u + s) / (2 * s)), cz + z];
    };
    const low = ringPts.map((p) => at(p, 0.004)).reverse(),
      high = ringPts.map((p) => at(p, t)).reverse();
    // Jasny przełom na bokach, ciemniejsze lico: czytelne grube szkło bez białych plam.
    k.loft(SHELL, [low, high]);
    for (let j = 1; j < n - 1; j++)
      k.quad(i % 4 ? PAD : FLUID, high[0], high[j], high[j + 1], high[0]);
  }
  return k.finish();
};

/** Belki, kanał i rury pod pomostem, 10 × 6 m, wiszą do 0,34 m poniżej spodu. */
function underdeck() {
  const k = kit();
  for (const x of [-5, -2.5, 0, 2.5]) {
    k.span(DARK, x + 1.17, x + 1.33, -0.24, 0, -3, 3);
    k.span(DARK, x + 1.08, x + 1.42, -0.28, -0.24, -3, 3);
  }
  for (const [z, q, id] of [
    [2.5, 0.12, STEEL],
    [2.16, 0.08, AMBER],
    [1.94, 0.06, FLUID],
  ]) {
    k.cyl(id, 0, -0.2, z, q, 10, { rz: Q }, 12);
    for (const x of [-4, 0, 4])
      k.cyl(DARK, x, -0.2, z, q * 1.35, 0.14, { rz: Q }, 12);
  }
  k.span(STEEL, -5, 5, -0.32, 0, -2.6, -1.8);
  for (const x of [-3.75, 0, 3.75])
    k.span(DARK, x - 0.05, x + 0.05, -0.35, 0, -2.65, -1.75);
  return k.finish('gol_underdeck');
}

/**
 * Zabudowa boku schodów 8,4 × 4,6 m: rama, żaluzje i drzwiczki rewizyjne; bieg rośnie w +X.
 * `f` = 1: lico na +Z, `f` = −1: lustrzana na −Z.
 */
const stairSide = (f) => () => {
  const k = kit();
  const at = (x) => (x / 8.4) * 4.6 - 0.42;
  const depth = (z0, z1) => (f > 0 ? [z0, z1] : [-z1, -z0]);
  const slab = (id, points, z0, z1) => k.prism(id, points, ...depth(z0, z1));
  const wedge = (id, x0, x1, lift, z0, z1) =>
    slab(
      id,
      [
        [x0, lift],
        [x1, lift],
        [x1, at(x1) - lift * 1.9],
        [x0, at(x0) - lift * 1.9],
      ],
      z0,
      z1,
    );
  const strip = (id, x0, y0, y1, z0, z1) =>
    slab(
      id,
      [
        [x0, at(x0) + y0],
        [8.4, at(8.4) + y0],
        [8.4, at(8.4) + y1],
        [x0, at(x0) + y1],
      ],
      z0,
      z1,
    );
  wedge(DARK, 0.95, 8.4, 0, 0, 0.05);
  wedge(STEEL, 2.3, 4.05, 0.16, 0.05, 0.13);
  wedge(SHELL, 4.2, 6.15, 0.16, 0.05, 0.13);
  wedge(SHELL, 6.3, 8.25, 0.16, 0.05, 0.13);
  // Policzek biegu z bursztynowym pasem.
  strip(STEEL, 0.7, -0.02, 0.24, 0, 0.16);
  strip(AMBER, 0.9, 0.06, 0.12, 0.16, 0.18);
  for (const [x, y0, n] of [
    [5.18, 0.45, 5],
    [7.28, 1.9, 6],
  ])
    for (let i = 0; i < n; i++)
      k.box(DARK, x, y0 + i * 0.2, f * 0.15, 1.3, 0.11, 0.06, { rx: f * 0.5 });
  k.span(DARK, 6.62, 7.94, 0.3, 1.6, ...depth(0.13, 0.16));
  k.span(GREEN, 6.8, 7.2, 1.36, 1.44, ...depth(0.16, 0.18));
  k.cyl(AMBER, 7.7, 0.95, f * 0.18, 0.09, 0.08, { rx: Q }, 12);
  const row = [2.5, 3.85, 4.4, 5.95, 6.45, 8.1].map((x) => [x, 0.32]);
  bolts(k, DARK, row, f * 0.15, 0.05);
  return k.finish();
};

export const MODELS = {
  gol_stair_side: stairSide(1),
  gol_stair_side_b: stairSide(-1),
  gol_alcove: alcove,
  gol_unit_vent: unitVent,
  gol_unit_pumps: unitPumps,
  gol_lodge: lodge,
  gol_ceiling: ceiling,
  gol_channel: channel,
  gol_trunk: trunk,
  gol_cell: cell,
  gol_burst_a: glassBurst(17, 46, 3.6, 7),
  gol_burst_b: glassBurst(29, 26, 1.9, 4),
  gol_underdeck: underdeck,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
