// Naloty wirusa boss4: wybuchowe zarodniki i kolczasta brama wejścia.
// node tools/arenas/run/_boss4Models.mjs [model…] → public/assets/models/city/inf_*.glb
import { pathToFileURL } from 'node:url';
import {
  CatmullRomCurve3,
  ConeGeometry,
  IcosahedronGeometry,
  Quaternion,
  TubeGeometry,
  Vector3,
} from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const ROCK = 'cav_rock',
  DARK = 'container_graphite',
  EMBER = 'neon_amber';
const hash = (a, b = 0) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
const UP = new Vector3(0, 1, 0);

/** Stożek z podstawą w `at`, skierowany wzdłuż `dir`. */
function spike(k, id, at, dir, r, h, seg = 6) {
  const d = new Vector3(...dir).normalize();
  const g = new ConeGeometry(r, h, seg);
  g.translate(0, h / 2, 0);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, d));
  k.add(id, g, { x: at[0], y: at[1], z: at[2] });
}
const root = (k, id, points, r) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
      10,
      r,
      6,
    ),
  );

/** Zarodnik: pękająca skorupa z żarem w środku, kolce i korzenie; Ø 1,8 m, 2 m. */
function spore() {
  const k = kit();
  const cy = 1.05,
    R = 0.72;
  k.add(EMBER, new IcosahedronGeometry(R * 0.93, 1), { y: cy });
  // Skorupa z osobnych łusek; przerwy między nimi pokazują żar.
  const shell = new IcosahedronGeometry(R, 1).toNonIndexed();
  const p = shell.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, i + j));
    const c = v[0].clone().add(v[1]).add(v[2]).divideScalar(3);
    const n = c.clone().normalize();
    const s = 0.8,
      out = 1.02 + hash(i) * 0.08;
    const w = v.map((q) =>
      q.clone().sub(c).multiplyScalar(s).add(c.clone().multiplyScalar(out)),
    );
    const inner = w.map((q) => q.clone().multiplyScalar(0.9));
    const a = (q) => [q.x, q.y + cy, q.z];
    k.quad(ROCK, a(w[0]), a(w[1]), a(w[2]), a(w[2]));
    for (let j = 0; j < 3; j++) {
      const m = (j + 1) % 3;
      k.quad(DARK, a(w[m]), a(w[j]), a(inner[j]), a(inner[m]));
    }
    if (hash(i, 3) > 0.62)
      spike(
        k,
        DARK,
        [n.x * R * 1.03, cy + n.y * R * 1.03, n.z * R * 1.03],
        [n.x, n.y + 0.2, n.z],
        0.1,
        0.3 + hash(i, 5) * 0.32,
      );
  }
  for (let i = 0; i < 7; i++) {
    const t = (i / 7) * Math.PI * 2 + 0.2;
    const c = Math.cos(t),
      s = Math.sin(t);
    root(
      k,
      i % 3 ? DARK : ROCK,
      [
        [c * 0.4, 0.6, s * 0.4],
        [c * 0.75, 0.32, s * 0.75],
        [c * 1.0, 0.06, s * 1.0],
        [c * 1.25, 0.02, s * 1.25 + 0.1],
      ],
      0.075,
    );
  }
  for (let i = 0; i < 5; i++) {
    const t = i * 1.3;
    k.add(EMBER, new IcosahedronGeometry(0.07 + 0.04 * hash(i), 0), {
      x: Math.cos(t) * 0.95,
      y: 0.08,
      z: Math.sin(t) * 0.95,
    });
  }
  return k.finish();
}

/** Brama wejścia: skalne żebra wyrastające z platformy, schodzące się nad portalem; 6 × 5 m. */
function gate() {
  const k = kit();
  for (const s of [-1, 1]) {
    for (const [i, off] of [0, 0.42, -0.42].entries()) {
      const w = 1.75 + i * 0.32;
      const pts = [
        [s * w, 0, off],
        [s * (w + 0.35), 1.6, off * 1.2],
        [s * (w + 0.1), 3.1, off],
        [s * (w * 0.45), 4.3 + i * 0.25, off * 0.5],
      ];
      root(k, i ? ROCK : DARK, pts, i ? 0.2 : 0.27);
      spike(
        k,
        i ? ROCK : DARK,
        pts[3],
        [-s * 1.1, 0.45, 0],
        i ? 0.2 : 0.27,
        0.9,
      );
      if (!i) {
        const g = pts.map(([x, y, z]) => [x - s * 0.17, y, z + 0.2]);
        root(k, EMBER, g, 0.05);
        root(
          k,
          EMBER,
          pts.map(([x, y, z]) => [x - s * 0.17, y, z - 0.2]),
          0.05,
        );
      }
    }
    for (let i = 0; i < 9; i++) {
      const y = 0.5 + i * 0.36;
      spike(
        k,
        DARK,
        [s * (2.05 + Math.sin(y * 0.9) * 0.2), y, (hash(i) - 0.5) * 0.7],
        [s, 0.5 + hash(i, 2), (hash(i, 4) - 0.5) * 1.4],
        0.11,
        0.45 + hash(i, 7) * 0.5,
      );
    }
    for (let i = 0; i < 6; i++)
      k.add(
        i % 3 ? ROCK : EMBER,
        new IcosahedronGeometry(0.2 + hash(i, 9) * 0.22, 0),
        {
          x: s * (1.7 + hash(i, 1) * 1.1),
          y: 0.1,
          z: (hash(i, 6) - 0.5) * 1.5,
        },
      );
  }
  return k.finish();
}

export const MODELS = { inf_spore: spore, inf_gate: gate };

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
