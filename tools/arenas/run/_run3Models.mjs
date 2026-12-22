// Sektor X-51 (run3): zawieszony wrak obiektu, kasety stropowe, moduły ścian i cewka anomalii.
// node tools/arenas/run/_run3Models.mjs [model…] → public/assets/models/city/lab_x51_*.glb
import { pathToFileURL } from 'node:url';
import {
  CatmullRomCurve3,
  IcosahedronGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const TAU = Math.PI * 2;
const HULL = 'gol_shell',
  PANEL = 'plastic',
  TRIM = 'trim',
  DARK = 'container_graphite',
  RUBBER = 'rubber',
  BLUE = 'neon_blue',
  GREEN = 'neon_green',
  VIOLET = 'neon_violet',
  AMBER = 'neon_amber',
  WHITE = 'light_panel';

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
const lathe = (k, id, profile, seg = 36, at = {}, from = 0, len = TAU) =>
  k.add(
    id,
    new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      seg,
      from,
      len,
    ),
    at,
  );

/** Obiekt X-51: rozdarty dysk w stalowej uprzęży; Ø 4 m, podstawa na y = 0. */
function craft() {
  const k = kit();
  // Kadłub z dwóch talerzy, przerwany wyrwą od południa (przód +Z).
  const open = 0.42;
  const from = open / 2,
    len = TAU - open;
  lathe(
    k,
    HULL,
    [
      [0.55, 0.32],
      [1.2, 0.36],
      [1.78, 0.62],
      [2, 0.86],
    ],
    40,
    {},
    from,
    len,
  );
  lathe(
    k,
    HULL,
    [
      [2, 0.94],
      [1.72, 1.12],
      [1.2, 1.3],
      [0.78, 1.36],
    ],
    40,
    {},
    from,
    len,
  );
  lathe(
    k,
    DARK,
    [
      [1.9, 0.84],
      [2.02, 0.86],
      [2.02, 0.94],
      [1.9, 0.96],
    ],
    40,
    {},
    from,
    len,
  );
  lathe(
    k,
    DARK,
    [
      [1.7, 0.7],
      [1.7, 1.08],
    ],
    40,
  );
  lathe(
    k,
    BLUE,
    [
      [1.71, 0.82],
      [1.75, 0.9],
      [1.71, 0.98],
    ],
    40,
    {},
    0,
    open,
  );
  // Kopuła z pękniętą szybą i pilotem, którego już tam nie ma.
  lathe(
    k,
    DARK,
    [
      [0.8, 1.34],
      [0.8, 1.46],
      [0.7, 1.48],
    ],
    32,
  );
  lathe(
    k,
    'glass_clear',
    [
      [0.7, 1.46],
      [0.62, 1.72],
      [0.4, 1.94],
      [0, 2.02],
    ],
    24,
    {},
    0.7,
    TAU - 1.1,
  );
  k.span(PANEL, -0.18, 0.18, 1.36, 1.72, -0.34, -0.22);
  k.span(PANEL, -0.18, 0.18, 1.36, 1.46, -0.3, 0.08);
  // Podział poszycia i gniazda silników.
  for (let i = 0; i < 12; i++) {
    const a = from + ((i + 0.5) / 12) * len;
    const c = kit();
    c.box(DARK, 0, 1.225, 1.46, 0.025, 0.03, 0.66, { rx: 0.31 });
    if (i % 3 === 1) {
      c.box(PANEL, 0.26, 1.24, 1.44, 0.34, 0.03, 0.34, { rx: 0.31 });
      c.box(i % 2 ? BLUE : VIOLET, 0.26, 1.265, 1.44, 0.2, 0.02, 0.05, {
        rx: 0.31,
      });
    }
    c.box(TRIM, 0, 0.9, 2.02, 0.1, 0.16, 0.05);
    k.merge(c, a);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    k.cyl(
      DARK,
      Math.cos(a) * 1.22,
      0.36,
      Math.sin(a) * 1.22,
      0.22,
      0.12,
      {},
      16,
    );
    k.cyl(
      i === 4 ? DARK : BLUE,
      Math.cos(a) * 1.22,
      0.3,
      Math.sin(a) * 1.22,
      0.15,
      0.04,
      {},
      16,
    );
  }
  k.cyl(DARK, 0, 0.28, 0, 0.62, 0.16, {}, 24);
  k.cyl(VIOLET, 0, 0.19, 0, 0.4, 0.04, {}, 24);
  // Wyrwa: wygięte żebra, kable i odłamki poszycia.
  for (const s of [-1, 1]) {
    tube(
      k,
      HULL,
      [
        [s * 0.28, 0.5, 1.6],
        [s * 0.42, 0.62, 1.95],
        [s * 0.62, 0.5, 2.2],
      ],
      0.045,
    );
    tube(
      k,
      RUBBER,
      [
        [s * 0.15, 0.85, 1.65],
        [s * 0.2, 0.7, 1.95],
        [s * 0.05, 0.4, 2.02],
        [s * 0.12, 0.12, 1.98],
      ],
      0.028,
    );
  }
  // Uprząż: dwie obręcze, płozy i ucha.
  for (const x of [-1.15, 1.15]) {
    k.span('hivis', x - 0.09, x + 0.09, 0, 0.14, -1.9, 1.9);
    k.span(DARK, x - 0.14, x + 0.14, 0.14, 0.22, -1.72, 1.72);
    tube(
      k,
      'hivis',
      [
        [x, 0.18, -1.72],
        [x, 0.95, -1.95],
        [x, 1.55, -1.2],
        [x, 1.72, 0],
        [x, 1.55, 1.2],
        [x, 0.95, 1.95],
        [x, 0.18, 1.72],
      ],
      0.05,
      40,
    );
    k.add(DARK, new TorusGeometry(0.11, 0.035, 6, 14), { x, y: 1.84, ry: Q });
  }
  k.span(DARK, -1.15, 1.15, 1.98, 2.1, -0.08, 0.08);
  return k.finish();
}

/** Kaseta stropowa 4 × 4 m: rama, siatka i świecący dyfuzor; wierzch na y = 0. */
function coffer() {
  const k = kit();
  for (const s of [-1, 1]) {
    k.span(HULL, s > 0 ? 1.86 : -2, s > 0 ? 2 : -1.86, -0.24, 0, -2, 2);
    k.span(HULL, -1.86, 1.86, -0.24, 0, s > 0 ? 1.86 : -2, s > 0 ? 2 : -1.86);
    k.span(DARK, -1.86, 1.86, -0.1, -0.02, s * 0.93 - 0.05, s * 0.93 + 0.05);
    k.span(DARK, s * 0.93 - 0.05, s * 0.93 + 0.05, -0.1, -0.02, -1.86, 1.86);
  }
  for (const x of [-1.4, 0, 1.4])
    for (const z of [-1.4, 0, 1.4]) {
      if (x === 0 && z === 0) {
        k.span(TRIM, -0.8, 0.8, -0.14, -0.06, -0.8, 0.8);
        k.span(WHITE, -0.7, 0.7, -0.16, -0.14, -0.7, 0.7);
      } else if (Math.abs(x) + Math.abs(z) < 2)
        for (let i = 0; i < 5; i++)
          k.span(
            TRIM,
            x - 0.36,
            x + 0.36,
            -0.08,
            -0.04,
            z - 0.32 + i * 0.16,
            z - 0.27 + i * 0.16,
          );
      else k.span(PANEL, x - 0.4, x + 0.4, -0.07, -0.03, z - 0.4, z + 0.4);
    }
  return k.finish();
}

/** Ściana próbek 4 × 2,6 × 0,3 m: podświetlone nisze ze słojami; lico +Z. */
function specimenWall() {
  const k = kit();
  k.span(DARK, -2, 2, 0, 2.6, 0, 0.04);
  for (const x of [-2, -0.68, 0.6, 1.92])
    k.span(HULL, x, x + 0.08, 0, 2.6, 0.04, 0.3);
  for (const y of [0, 0.62, 1.26, 1.9, 2.52])
    k.span(HULL, -2, 2, y, y + 0.08, 0.04, 0.3);
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 4; r++) {
      const x0 = -1.92 + c * 1.29,
        y0 = 0.08 + r * 0.635;
      const kind = (c * 2 + r * 3) % 5;
      if (kind === 4) {
        k.span(PANEL, x0 + 0.03, x0 + 1.18, y0 + 0.03, y0 + 0.5, 0.04, 0.24);
        k.span(TRIM, x0 + 0.45, x0 + 0.75, y0 + 0.24, y0 + 0.28, 0.24, 0.28);
        k.span(AMBER, x0 + 1.02, x0 + 1.1, y0 + 0.4, y0 + 0.43, 0.24, 0.25);
        continue;
      }
      k.span(WHITE, x0 + 0.05, x0 + 1.16, y0 + 0.505, y0 + 0.53, 0.06, 0.12);
      for (let i = 0; i < 4; i++) {
        const x = x0 + 0.17 + i * 0.29,
          h = 0.24 + ((i * 7 + r * 3 + c) % 4) * 0.045;
        k.cyl(TRIM, x, y0 + 0.015, 0.17, 0.1, 0.03, {}, 12);
        k.cyl(
          (i + r) % 3 ? GREEN : AMBER,
          x,
          y0 + 0.03 + h * 0.35,
          0.16,
          0.075,
          h * 0.7,
          {},
          12,
        );
        k.cyl(DARK, x, y0 + 0.03 + h, 0.17, 0.095, 0.04, {}, 12);
        // Cień okazu przed płynem.
        k.add(DARK, new IcosahedronGeometry(0.045, 1), {
          x,
          y: y0 + 0.08 + h * 0.3,
          z: 0.225,
        });
        tube(
          k,
          DARK,
          [
            [x, y0 + 0.08 + h * 0.25, 0.23],
            [x + 0.03, y0 + 0.09, 0.235],
            [x - 0.02, y0 + 0.05, 0.235],
          ],
          0.014,
          6,
          5,
        );
      }
    }
  return k.finish();
}

/** Panel techniczny 4 × 3 × 0,25 m: kratki, ekrany, wiązki i przyrządy; lico +Z. */
function techWall() {
  const k = kit();
  k.span(PANEL, -2, 2, 0, 3, 0, 0.08);
  for (const x of [-2, -0.7, 0.66, 1.94])
    k.span(HULL, x, x + 0.06, 0, 3, 0.08, 0.2);
  k.span(HULL, -2, 2, 2.9, 3, 0.08, 0.22);
  k.span(DARK, -2, 2, 0, 0.16, 0.08, 0.14);
  k.span(BLUE, -1.94, 1.94, 2.86, 2.89, 0.08, 0.2);
  // Lewe pole: kratka i zawory.
  for (let i = 0; i < 9; i++)
    k.span(TRIM, -1.86, -0.78, 0.3 + i * 0.11, 0.35 + i * 0.11, 0.08, 0.13);
  for (const [i, x] of [-1.65, -1.32, -0.99].entries()) {
    k.cyl(TRIM, x, 2.0, 0.17, 0.045, 1.6, {}, 10);
    k.add(i === 1 ? 'hivis' : DARK, new TorusGeometry(0.1, 0.022, 6, 16), {
      x,
      y: 1.75,
      z: 0.26,
    });
    k.cyl(HULL, x, 2.35, 0.17, 0.07, 0.1, {}, 10);
  }
  // Środek: ekrany z przebiegami.
  k.span(DARK, -0.58, 0.6, 1.3, 2.7, 0.08, 0.16);
  for (let i = 0; i < 14; i++) {
    const h = 0.05 + 0.3 * Math.abs(Math.sin(i * 1.3) * Math.cos(i * 0.6));
    k.span(
      GREEN,
      -0.5 + i * 0.075,
      -0.46 + i * 0.075,
      2.3 - h,
      2.3 + h,
      0.16,
      0.17,
    );
  }
  for (let i = 0; i < 6; i++)
    k.span(
      i % 4 === 1 ? AMBER : BLUE,
      -0.5,
      -0.1 + ((i * 5) % 4) * 0.17,
      1.42 + i * 0.075,
      1.45 + i * 0.075,
      0.16,
      0.17,
    );
  k.span(HULL, -0.58, 0.6, 0.85, 1.2, 0.08, 0.24);
  for (let i = 0; i < 10; i++)
    k.span(
      i % 3 ? TRIM : AMBER,
      -0.5 + i * 0.105,
      -0.44 + i * 0.105,
      1.0,
      1.06,
      0.24,
      0.26,
    );
  // Prawe pole: przewody i skrzynka.
  for (let i = 0; i < 5; i++)
    tube(
      k,
      i % 2 ? RUBBER : DARK,
      [
        [0.86 + i * 0.09, 2.86, 0.13],
        [0.86 + i * 0.09, 1.9, 0.15],
        [1.2 + i * 0.06, 1.45, 0.17],
        [1.2 + i * 0.06, 1.1, 0.15],
      ],
      0.028,
      12,
      6,
    );
  k.span(HULL, 0.84, 1.8, 0.3, 1.1, 0.08, 0.22);
  k.span(TRIM, 1.62, 1.7, 0.6, 0.8, 0.22, 0.26);
  k.span(GREEN, 0.95, 1.05, 0.95, 0.99, 0.22, 0.23);
  return k.finish();
}

/** Cewka nad klatką anomalii: trzy pierścienie i emitery; Ø 4,4 m, zaczep na y = 0. */
function coil() {
  const k = kit();
  for (const [r, y, t, id] of [
    [2.05, -0.55, 0.12, HULL],
    [1.65, -0.8, 0.09, TRIM],
    [1.25, -1.05, 0.08, HULL],
  ]) {
    k.add(id, new TorusGeometry(r, t, 8, 44), { rx: Q, y });
    k.add(VIOLET, new TorusGeometry(r - t * 0.7, 0.025, 6, 44), {
      rx: Q,
      y: y - t * 0.7,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU,
      c = Math.cos(a),
      s = Math.sin(a);
    tube(
      k,
      DARK,
      [
        [c * 1.9, 0, s * 1.9],
        [c * 2.05, -0.5, s * 2.05],
        [c * 1.65, -0.8, s * 1.65],
        [c * 1.25, -1.05, s * 1.25],
      ],
      0.045,
    );
    k.cyl(TRIM, c * 2.05, -0.55, s * 2.05, 0.2, 0.34, {}, 12);
    k.cyl(VIOLET, c * 2.05, -0.55, s * 2.05, 0.205, 0.05, {}, 12);
    k.add(WHITE, new SphereGeometry(0.06, 8, 6), {
      x: c * 1.25,
      y: -1.18,
      z: s * 1.25,
    });
  }
  return k.finish();
}

export const MODELS = {
  lab_x51_craft: craft,
  lab_x51_coffer: coffer,
  lab_x51_specimens: specimenWall,
  lab_x51_tech_wall: techWall,
  lab_x51_coil: coil,
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const only = process.argv.slice(2);
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(([n]) => !only.length || only.includes(n)),
    ),
  );
}
