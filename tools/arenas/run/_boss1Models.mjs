// Kotwice, rdzenie danych i brama Wnętrza symulacji (boss1).
// node tools/arenas/run/_boss1Models.mjs [model…] → public/assets/models/city/sim_*.glb
import { pathToFileURL } from 'node:url';
import { OctahedronGeometry, TorusGeometry } from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const DARK = 'container_graphite',
  SHELL = 'machine',
  TRIM = 'trim',
  VIOLET = 'neon_violet',
  BLUE = 'neon_blue',
  WHITE = 'light_panel';

const hex = (k, id, x, y, z, r, h, ry = 0, r2 = r) =>
  k.cyl(id, x, y, z, r, h, { ry }, 6, r2);

/** Płyta-odłamek: sześciokątna łuska z podświetloną krawędzią, środek w punkcie. */
function shard(k, x, y, z, w, h, d, rz, ry, glow) {
  k.box(SHELL, x, y, z, w, h, d, { rz, ry });
  k.box(DARK, x, y, z, w * 0.7, h * 0.86, d * 1.35, { rz, ry });
  k.box(glow, x, y, z, w * 0.06, h * 0.7, d * 1.5, { rz, ry });
}

/** Kotwica symulacji: cokół, klatka na rdzeń i lewitujący obelisk; Ø 2,2 m, 6,1 m. */
function anchor() {
  const k = kit();
  hex(k, DARK, 0, 0.12, 0, 1.1, 0.24);
  hex(k, SHELL, 0, 0.36, 0, 0.92, 0.24, 0.12, 1.0);
  hex(k, VIOLET, 0, 0.5, 0, 0.84, 0.04, 0.12);
  hex(k, DARK, 0, 0.68, 0, 0.62, 0.32, 0.12, 0.8);
  // Klatka: sześć żeber wygiętych wokół rdzenia.
  for (let i = 0; i < 6; i++) {
    const c = kit();
    c.prism(
      SHELL,
      [
        [0.52, 0.8],
        [0.68, 0.8],
        [0.92, 1.55],
        [0.6, 2.36],
        [0.42, 2.36],
        [0.74, 1.55],
      ],
      -0.06,
      0.06,
    );
    c.span(BLUE, 0.5, 0.56, 2.2, 2.3, -0.075, 0.075);
    c.prism(
      VIOLET,
      [
        [0.67, 0.86],
        [0.7, 0.86],
        [0.94, 1.55],
        [0.91, 1.55],
      ],
      -0.02,
      0.02,
    );
    k.merge(c, (i * Math.PI) / 3 + 0.12);
  }
  hex(k, SHELL, 0, 2.44, 0, 0.6, 0.18, 0.12, 0.5);
  hex(k, BLUE, 0, 2.55, 0, 0.44, 0.04, 0.12);
  // Obelisk z rozsuniętych segmentów, każdy obrócony o kawałek.
  let y = 2.78;
  for (const [i, [r, h]] of [
    [0.5, 0.62],
    [0.44, 0.5],
    [0.37, 0.72],
    [0.28, 0.44],
  ].entries()) {
    const ry = 0.12 + i * 0.3;
    hex(k, i % 2 ? DARK : SHELL, 0, y + h / 2, 0, r * 0.86, h, ry, r);
    hex(k, i % 2 ? VIOLET : BLUE, 0, y + h + 0.03, 0, r * 0.6, 0.06, ry);
    for (let s = 0; s < 6; s += 2) {
      const a = ry + ((s + 0.5) * Math.PI) / 3;
      k.box(
        VIOLET,
        Math.sin(a) * r * 0.82,
        y + h / 2,
        Math.cos(a) * r * 0.82,
        0.03,
        h * 0.6,
        0.03,
        { ry: a },
      );
    }
    y += h + 0.14;
  }
  k.add(WHITE, new OctahedronGeometry(0.17), { y: y + 0.24 });
  k.add(TRIM, new TorusGeometry(0.82, 0.025, 4, 6), {
    rx: Q,
    y: 3.55,
    rz: 0.16,
  });
  k.add(VIOLET, new TorusGeometry(0.98, 0.014, 4, 6), {
    rx: Q,
    y: 4.3,
    rz: -0.12,
  });
  return k.finish();
}

/** Rdzeń danych do zestrzelenia: kryształ w skorupie; Ø 1 m. */
function core() {
  const k = kit();
  // Gra stawia model celu na dolnej ścianie bryły, więc środek leży 0,75 m wyżej.
  const y = 0.75;
  k.add(WHITE, new OctahedronGeometry(0.33), { y });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      up = i % 2 ? 1 : -1;
    k.box(
      i % 2 ? VIOLET : BLUE,
      Math.cos(a) * 0.4,
      y + up * 0.22,
      Math.sin(a) * 0.4,
      0.17,
      0.22,
      0.04,
      { ry: Q - a },
    );
  }
  k.add(TRIM, new TorusGeometry(0.5, 0.028, 4, 6), { rx: Q, y });
  return k.finish();
}

/** Brama wejścia: dwa stosy odłamków schodzące się w łuk nad portalem; 6 × 5,2 m. */
function gate() {
  const k = kit();
  const pts = [
    [1.75, 0.55, 0.08, 1.0],
    [2.0, 1.55, 0.02, 0.92],
    [2.02, 2.5, -0.1, 0.86],
    [1.78, 3.38, -0.34, 0.82],
    [1.22, 4.08, -0.8, 0.78],
    [0.46, 4.42, -1.3, 0.72],
  ];
  for (const s of [-1, 1])
    pts.forEach(([x, y, rz, h], i) => {
      shard(
        k,
        s * x,
        y,
        (i % 2) * 0.07 - 0.03,
        0.62 - i * 0.045,
        h * 0.9,
        0.34,
        -s * rz,
        0,
        i % 2 ? BLUE : VIOLET,
      );
      // Drobne okruchy odrywające się na zewnątrz.
      const o = 0.62 + ((i * 7) % 4) * 0.13;
      k.box(
        i % 2 ? DARK : SHELL,
        s * (x + o),
        y + 0.3,
        ((i * 5) % 3) * 0.16 - 0.16,
        0.16,
        0.2,
        0.16,
        { ry: i, rz: s * 0.5 },
      );
      if (i % 2)
        k.box(BLUE, s * (x + o + 0.24), y + 0.62, 0.05, 0.06, 0.08, 0.06, {
          ry: i,
        });
    });
  for (const s of [-1, 1]) {
    hex(k, DARK, s * 1.78, 0.08, 0, 0.6, 0.16);
    hex(k, VIOLET, s * 1.78, 0.17, 0, 0.5, 0.02);
  }
  k.add(WHITE, new OctahedronGeometry(0.2), { y: 4.95 });
  return k.finish();
}

export const MODELS = { sim_anchor: anchor, sim_core: core, sim_gate: gate };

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
