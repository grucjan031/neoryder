// Modele laboratorium GOLIAT (boss3). Przód i strona użytkownika: +Z.
// node tools/arenas/run/_boss3Models.mjs [model…] → public/assets/models/city/gol_*.glb
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { kit, writeModels } from './_run16ModelKit.mjs';

const TAU = Math.PI * 2;
const Q = Math.PI / 2;
const SHELL = 'gol_shell',
  STEEL = 'gol_steel',
  DARK = 'gol_dark',
  AMBER = 'gol_amber',
  GLASS = 'glass_clear',
  GREEN = 'neon_green',
  WARM = 'neon_amber',
  WHITE = 'light_panel';
const hash = (a, b = 0) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

/** Wysokość hali i pomostu; schody z pomostu na parter. */
export const HALL = 12;
export const GALLERY = 4.6;
export const STAIR = { run: 8.4, rise: GALLERY, width: 2.4, steps: 25 };
export const CHAMBER = { r: 4.6, plinth: 0.45 };

const ring = (k, id, r, tube, x, y, z, rot = {}, seg = 40, arc = TAU) =>
  k.add(id, new TorusGeometry(r, tube, 8, seg, arc), {
    rx: Q,
    x,
    y,
    z,
    ...rot,
  });
const cable = (k, id, points, r, seg = 18) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
      seg,
      r,
      7,
    ),
  );
/** Pręt między dwoma punktami. */
const rod = (k, id, a, b, r) => cable(k, id, [a, b], r, 1);
/** Trójkątny odłamek szkła o grubości, widoczny z obu stron. */
function shard(k, id, a, b, c, t = 0.035) {
  const n = new Vector3()
    .subVectors(new Vector3(...b), new Vector3(...a))
    .cross(new Vector3().subVectors(new Vector3(...c), new Vector3(...a)))
    .normalize()
    .multiplyScalar(t / 2);
  const up = [a, b, c].map((p) => [p[0] + n.x, p[1] + n.y, p[2] + n.z]);
  const dn = [a, b, c].map((p) => [p[0] - n.x, p[1] - n.y, p[2] - n.z]);
  const tri = [...up, dn[0], dn[2], dn[1]];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    tri.push(up[i], dn[i], dn[j], up[i], dn[j], up[j]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(tri.flat(), 3));
  g.computeVertexNormals();
  k.add(id, g);
}

const CLONE_MATERIAL = {
  skin: 'gol_clone',
  burnt: 'gol_clone',
  cloth: DARK,
  eye: GREEN,
  tooth: SHELL,
};
/** Uśpiony klon: skulona poza z rzadszej siatki GOLIATA, bez pancerza i kajdan. */
async function clone(
  k,
  { x = 0, y, z = 0, scale, curl = 1, turn = 0, over = {}, fit = Infinity },
) {
  const file = readFileSync(
    new URL('../../models/goliatLow.glb', import.meta.url),
  );
  const { scene } = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
    '',
  );
  const pose = {
    spine: [0.25, 0, 0],
    chest: [0.3, 0, 0],
    head: [0.35, 0, 0],
    armL: [-0.75, 0, 0.1],
    armR: [-0.75, 0, -0.1],
    foreL: [-1.15, -0.35, 0],
    foreR: [-1.15, 0.35, 0],
    legL: [-1.0, 0.1, 0.1],
    legR: [-0.75, -0.1, -0.1],
    shinL: [1.3, 0, 0],
    shinR: [1.1, 0, 0],
    footL: [0.5, 0, 0],
    footR: [0.5, 0, 0],
    ...over,
  };
  scene.traverse((o) => {
    const p = o.isBone && pose[o.name];
    if (p) o.rotation.set(...p.map((v) => v * curl));
  });
  scene.updateMatrixWorld(true);
  const v = new Vector3();
  // Klon mieści się w promieniu `fit` szkła razem z rękami.
  let reach = 0;
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || !CLONE_MATERIAL[o.material.name]) return;
    o.skeleton.update();
    for (let i = 0; i < o.geometry.attributes.position.count; i++) {
      o.getVertexPosition(i, v);
      reach = Math.max(reach, Math.hypot(v.x, v.z));
    }
  });
  scale = Math.min(scale, fit / reach);
  scene.traverse((o) => {
    const id = o.isSkinnedMesh && CLONE_MATERIAL[o.material.name];
    if (!id) return;
    o.skeleton.update();
    const src = o.geometry.attributes.position;
    const out = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) {
      o.getVertexPosition(i, v);
      out.set([v.x * scale, (v.y - 2) * scale, v.z * scale], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(out, 3));
    g.setIndex(o.geometry.index);
    g.computeVertexNormals();
    k.add(id, g, { ry: turn, x, y, z });
  });
}

/** Ręce przy ciele, żeby duży klon zmieścił się w szkle. */
const TUCKED = {
  armL: [-0.35, 0, -0.32],
  armR: [-0.3, 0, 0.32],
  foreL: [-1.5, -0.75, 0],
  foreR: [-1.7, 0.75, 0],
};

/** Zbiornik hodowlany: cokół, szkło na obręczach, jasny płyn za klonem, głowica z rurami. */
const tank = (curl, scale, turn, light) => async () => {
  const k = kit();
  k.cyl(DARK, 0, 0.12, 0, 1.75, 0.24, {}, 28);
  k.cyl(STEEL, 0, 0.5, 0, 1.6, 0.52, {}, 28, 1.7);
  ring(k, AMBER, 1.62, 0.05, 0, 0.74, 0);
  k.cyl(DARK, 0, 0.83, 0, 1.5, 0.14, {}, 28);
  ring(k, light, 1.36, 0.045, 0, 0.92, 0);
  // Tylna powłoka świeci płynem, klon rysuje się na niej sylwetką.
  const back = [0.9, 4.9].map((y) =>
    Array.from({ length: 15 }, (_, i) => {
      const a = Math.PI * (0.42 + (i / 14) * 1.16);
      return [Math.sin(a) * 1.3, y, Math.cos(a) * 1.3];
    }),
  );
  k.loft('gol_fluid', back, false);
  k.cyl(GLASS, 0, 2.9, 0, 1.42, 4, {}, 28);
  for (const s of [-1, 1])
    for (const a of [0.62, 2.4])
      k.cyl(STEEL, Math.sin(a) * 1.5 * s, 2.9, Math.cos(a) * 1.5, 0.07, 4.1);
  ring(k, STEEL, 1.46, 0.06, 0, 2.0, 0);
  ring(k, STEEL, 1.46, 0.06, 0, 3.9, 0);
  k.cyl(DARK, 0, 4.97, 0, 1.5, 0.14, {}, 28);
  ring(k, light, 1.36, 0.045, 0, 4.88, 0);
  k.cyl(STEEL, 0, 5.3, 0, 1.15, 0.54, {}, 28, 1.6);
  k.cyl(SHELL, 0, 5.72, 0, 0.7, 0.3, {}, 20, 0.9);
  cable(
    k,
    STEEL,
    [
      [0, 5.8, 0],
      [0, 6.7, 0],
      [0, 7.2, -0.6],
      [0, 7.3, -2.1],
    ],
    0.2,
  );
  for (const s of [-1, 1])
    cable(
      k,
      DARK,
      [
        [s * 0.9, 5.5, 0],
        [s * 1.3, 6.2, -0.2],
        [s * 1.5, 5.6, -1.2],
        [s * 1.5, 4.8, -2.1],
      ],
      0.08,
    );
  // Przewody do pleców i maski klona oraz bąble.
  await clone(k, { y: 2.85, scale, curl, turn, fit: 1.25, over: TUCKED });
  for (const s of [-1, 0, 1])
    cable(
      k,
      DARK,
      [
        [s * 0.35, 4.9, -0.4],
        [s * 0.5, 4.3, -0.75],
        [s * 0.2, 3.5, -0.55 * scale],
      ],
      0.035,
    );
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      r = 0.7 + hash(i, 3) * 0.5;
    k.add(light, new SphereGeometry(0.02 + hash(i) * 0.03, 8, 6), {
      x: Math.sin(a) * r,
      y: 1.1 + hash(i, 7) * 3.5,
      z: Math.abs(Math.cos(a) * r),
    });
  }
  // Pulpit przy szkle: lico do użytkownika.
  k.box(SHELL, 0, 1.05, 1.66, 0.9, 0.5, 0.16, { rx: -0.35 });
  k.box('screen_status', 0, 1.09, 1.755, 0.74, 0.34, 0.02, { rx: -0.35 });
  k.span(DARK, -0.3, 0.3, 0, 0.9, 1.5, 1.7);
  return k.finish();
};

/** Komora Zero: rozerwana od środka, wyrwa na południe (+Z), głowica pod stropem. */
function chamber() {
  const k = kit();
  const { r, plinth } = CHAMBER;
  k.cyl(DARK, 0, plinth / 2, 0, r + 0.7, plinth, {}, 56);
  ring(k, AMBER, r + 0.66, 0.05, 0, plinth, 0, {}, 72);
  k.cyl(STEEL, 0, plinth + 0.02, 0, r - 0.25, 0.04, {}, 48);
  for (const q of [1.5, 2.6, 3.7])
    ring(k, q === 2.6 ? GREEN : DARK, q, 0.035, 0, plinth + 0.05, 0, {}, 56);
  const top = HALL - 2.6;
  const at = (a, q = r) => [Math.sin(a) * q, Math.cos(a) * q];
  const gap = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU,
      a1 = ((i + 1) / n) * TAU,
      mid = (a0 + a1) / 2,
      open = gap(mid);
    const [x0, z0] = at(a0),
      [x1, z1] = at(a1);
    // Dolna obręcz z ząbkami szkła; w wyrwie wygięta i pusta.
    if (open > 0.62) {
      k.quad(
        STEEL,
        [x0, 1.05, z0],
        [x1, 1.05, z1],
        [x1, plinth, z1],
        [x0, plinth, z0],
      );
      k.quad(
        STEEL,
        [x1, 1.05, z1],
        [x0, 1.05, z0],
        [x0, plinth, z0],
        [x1, plinth, z1],
      );
      const full = open > 1.5;
      const h = full ? top : 1.4 + hash(i, 5) * 2.2 * open;
      const tip = full ? 0.5 : hash(i, 2);
      const m = at(a0 + (a1 - a0) * tip);
      if (full) {
        shard(k, GLASS, [x0, 1.05, z0], [x1, 1.05, z1], [x1, h, z1]);
        shard(k, GLASS, [x0, 1.05, z0], [x1, h, z1], [x0, h, z0]);
      } else shard(k, GLASS, [x0, 1.05, z0], [x1, 1.05, z1], [m[0], h, m[1]]);
    }
    if (open <= 1.5) {
      const m = at(a0 + (a1 - a0) * hash(i, 9));
      const drop = top - 0.5 - hash(i, 4) * 2.4;
      shard(k, GLASS, [x0, top, z0], [x1, top, z1], [m[0], drop, m[1]]);
    }
  }
  for (const a of [0.75, 1.5, 2.3, Math.PI, -2.3, -1.5, -0.75]) {
    const [x, z] = at(a, r + 0.12);
    const bent = gap(a) < 1;
    if (!bent)
      k.cyl(STEEL, x, (top + plinth) / 2, z, 0.16, top - plinth, {}, 10);
    else {
      // Słupy przy wyrwie wygięte na zewnątrz.
      const [bx, bz] = at(a * 0.92, r + 1.5);
      cable(
        k,
        STEEL,
        [
          [x, plinth, z],
          [x, 1.8, z + 0.1],
          [bx, 3.6, bz],
          [bx * 1.1, 4.5, bz + 0.9],
        ],
        0.15,
      );
      cable(
        k,
        STEEL,
        [
          [x, top, z],
          [x, top - 1.6, z + 0.1],
          [x * 1.1, top - 2.7, z + 0.9],
        ],
        0.15,
      );
    }
  }
  for (const y of [3.4, 6.2])
    k.add(STEEL, new TorusGeometry(r + 0.05, 0.09, 8, 40, TAU - 3), {
      rx: Q,
      ry: Math.PI + (TAU - 3) / 2 - Q + Math.PI,
      y,
    });
  // Głowica od szkła do stropu.
  k.cyl(DARK, 0, top + 0.2, 0, r + 0.35, 0.4, {}, 56);
  ring(k, WARM, r + 0.37, 0.06, 0, top + 0.2, 0, {}, 72);
  k.cyl(STEEL, 0, top + 0.95, 0, r - 0.7, 1.1, {}, 56, r + 0.2);
  k.cyl(SHELL, 0, (top + 1.5 + HALL) / 2, 0, r - 1.3, HALL - top - 1.5, {}, 48);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2,
      [x, z] = at(a, 1 + hash(i) * 2.2),
      len = 2 + hash(i, 6) * 3.4;
    cable(
      k,
      i % 3 ? DARK : AMBER,
      [
        [x, top, z],
        [x * 1.05, top - len * 0.5, z + 0.1],
        [x * 1.2 + 0.2, top - len * 0.85, z + 0.35],
        [x * 1.1 + 0.5, top - len, z + 0.2],
      ],
      0.06 + hash(i, 3) * 0.05,
    );
  }
  // Uprząż, z której się wyrwał: pierścień i pęknięte łańcuchy.
  ring(k, STEEL, 1.3, 0.12, 0, top - 1.1, 0);
  for (const s of [-1, 1]) {
    rod(k, STEEL, [s * 1.3, top - 1.1, 0], [s * 1.6, top, 0], 0.06);
    for (let i = 0; i < 9; i++)
      k.add(STEEL, new TorusGeometry(0.13, 0.035, 6, 12), {
        ry: i % 2 ? Q : 0,
        x: s * 1.3,
        y: top - 1.35 - i * 0.2,
      });
  }
  return k.finish();
}

/** Odłamki szkła na posadzce. */
const debris = (seed, count, spread) => () => {
  const k = kit();
  for (let i = 0; i < count; i++) {
    const a = hash(i, seed) * TAU,
      q = Math.sqrt(hash(i, seed + 3)) * spread,
      s = 0.18 + hash(i, seed + 5) * 0.5,
      x = Math.sin(a) * q,
      z = Math.cos(a) * q,
      t = hash(i, seed + 8) * TAU;
    const p = (da, l, y) => [
      x + Math.sin(t + da) * l,
      y,
      z + Math.cos(t + da) * l,
    ];
    shard(
      k,
      i % 5 ? 'gol_shell' : 'gol_fluid',
      p(0, s, 0.03),
      p(2.2, s * 0.5, 0.03),
      p(4, s * 0.7, 0.03 + hash(i, 1) * 0.14),
    );
  }
  return k.finish();
};

/** Ramię chirurgiczne pod stropem: szyna pierścieniowa i sześć narzędzi; y = 0 to strop. */
function surgeon() {
  const k = kit();
  k.cyl(DARK, 0, -0.3, 0, 1.5, 0.6, {}, 32);
  k.cyl(STEEL, 0, -1.1, 0, 0.7, 1.2, {}, 24, 1.1);
  for (const r of [4.6, 5.2]) ring(k, STEEL, r, 0.11, 0, -1.5, 0, {}, 64);
  ring(k, WHITE, 4.9, 0.07, 0, -1.58, 0, {}, 64);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU,
      dir = [Math.sin(a), Math.cos(a)];
    rod(
      k,
      STEEL,
      [dir[0] * 0.9, -0.9, dir[1] * 0.9],
      [dir[0] * 4.9, -1.45, dir[1] * 4.9],
      0.1,
    );
    rod(
      k,
      DARK,
      [dir[0] * 4.9, -1.4, dir[1] * 4.9],
      [dir[0] * 4.9, 0, dir[1] * 4.9],
      0.06,
    );
    const p = (r, y, s = 0) => [
      dir[0] * r + dir[1] * s,
      y,
      dir[1] * r - dir[0] * s,
    ];
    const lift = i % 2 ? 0.9 : 0;
    const j = [
      p(4.9, -1.7),
      p(4.3, -2.9 + lift, 0.3),
      p(2.7, -3.5 + lift, 0.1),
      p(1.9, -4.7 + lift),
    ];
    for (const [m, t] of [
      [0, 0.17],
      [1, 0.14],
      [2, 0.11],
    ]) {
      rod(k, SHELL, j[m], j[m + 1], t);
      k.add(STEEL, new SphereGeometry(t + 0.09, 12, 10), {
        x: j[m][0],
        y: j[m][1],
        z: j[m][2],
      });
    }
    const [x, y, z] = j[3];
    k.cyl(DARK, x, y - 0.1, z, 0.14, 0.34);
    if (i % 3 === 0) {
      // Piła tarczowa.
      k.cyl(STEEL, x, y - 0.42, z, 0.42, 0.04, { rx: Q }, 20);
      k.cyl(AMBER, x, y - 0.42, z, 0.14, 0.1, { rx: Q });
    } else if (i % 3 === 1) {
      k.cyl(GREEN, x, y - 0.45, z, 0.07, 0.36);
      k.cyl(STEEL, x, y - 0.85, z, 0.035, 0.5, {}, 8, 0.004);
    } else
      for (const s of [-0.1, 0.1])
        k.box(STEEL, x + s, y - 0.45, z, 0.04, 0.5, 0.1, { rz: -s });
  }
  // Lampa operacyjna w osi.
  k.cyl(SHELL, 0, -2, 0, 1, 0.3, {}, 32, 1.3);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * TAU,
      r = i < 6 ? 0.8 : 0;
    k.cyl(WHITE, Math.sin(a) * r, -2.17, Math.cos(a) * r, 0.25, 0.05);
  }
  return k.finish();
}

/** Stół dla olbrzyma z zerwanymi pasami, długość wzdłuż Z. */
function table() {
  const k = kit();
  k.span(DARK, -0.9, 0.9, 0, 0.2, -1.9, 1.9);
  k.span(STEEL, -0.6, 0.6, 0.2, 0.85, -1.5, 1.5);
  k.span(STEEL, -1.25, 1.25, 0.85, 1.02, -2.4, 2.4);
  k.span('gol_pad', -1.12, 1.12, 1.02, 1.16, -2.28, 1.2);
  k.span('gol_pad', -1.12, -0.1, 1.02, 1.16, 1.3, 2.28);
  k.span('gol_pad', 0.1, 1.12, 1.02, 1.16, 1.3, 2.28);
  k.box('gol_pad', 0, 1.22, -1.9, 0.9, 0.14, 0.6, { rx: 0.12 });
  for (const z of [-1.1, 0.2, 1.6])
    for (const s of [-1, 1]) {
      k.box(AMBER, s * 1.29, 0.94, z, 0.1, 0.24, 0.34);
      k.add(STEEL, new TorusGeometry(0.24, 0.06, 8, 16, 4.2), {
        rz: s * 0.5,
        x: s * 0.95,
        y: 1.38,
        z,
      });
    }
  for (const s of [-1, 1])
    k.span(GREEN, s * 0.62 - 0.02, s * 0.62 + 0.02, 0.45, 0.5, -1.4, 1.4);
  return k.finish();
}

/** Kołnierze filara 2,4 × 2,4 m: cokół z pasem ostrzegawczym, opaski i głowica. */
function pillar() {
  const k = kit();
  const w = 1.2;
  const belt = (id, y0, y1, out) => {
    for (const s of [-1, 1]) {
      const a = w - 0.02,
        b = w + out;
      k.span(id, -b, b, y0, y1, Math.min(s * a, s * b), Math.max(s * a, s * b));
      k.span(id, Math.min(s * a, s * b), Math.max(s * a, s * b), y0, y1, -a, a);
    }
  };
  belt(DARK, 0, 0.3, 0.14);
  belt(STEEL, 0.3, 1.1, 0.07);
  belt('hazard', 1.1, 1.45, 0.08);
  belt(STEEL, 4.6, 4.9, 0.07);
  belt(WARM, 4.72, 4.78, 0.085);
  belt(STEEL, HALL - 1.4, HALL - 0.6, 0.1);
  belt(DARK, HALL - 0.6, HALL, 0.3);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      k.box(STEEL, sx * w, HALL / 2, sz * w, 0.2, HALL, 0.2);
  return k.finish();
}

/** Bieg schodów: góra w x = 0, zejście ku +X. */
function stairs() {
  const k = kit();
  const { run, rise, steps } = STAIR;
  const dx = run / steps,
    dy = rise / steps;
  for (let i = 0; i < steps - 1; i++) {
    const x = i * dx,
      top = rise - (i + 1) * dy;
    k.span(STEEL, x, x + dx, Math.max(0, top - 0.34), top, -1.1, 1.1);
    k.span(
      AMBER,
      x + dx - 0.05,
      x + dx + 0.004,
      top - 0.04,
      top + 0.004,
      -1.1,
      1.1,
    );
  }
  for (const a of [-1.15, 1.15]) {
    k.prism(
      DARK,
      [
        [0, rise - 0.55],
        [run - 1, 0],
        [run, 0],
        [run, 0.16],
        [0, rise + 0.16],
      ],
      a - 0.05,
      a + 0.05,
    );
    for (let i = 0; i <= 7; i++) {
      const x = 0.1 + (i * (run - 0.2)) / 7,
        y = rise * (1 - x / run);
      k.span(DARK, x - 0.025, x + 0.025, y, y + 1.05, a - 0.025, a + 0.025);
    }
    for (const h of [0.55, 1])
      k.prism(
        h > 0.9 ? AMBER : DARK,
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
  k.span(AMBER, -1, 1, 1, 1.08, -0.04, 0.04);
  for (const y of [0.35, 0.68])
    k.span(STEEL, -1, 1, y, y + 0.04, -0.015, 0.015);
  k.span(STEEL, -1, 1, 0, 0.12, -0.02, 0.02);
  return k.finish();
}

/** Osłona 3 m: stalowa bariera na betonowym bloku. */
function barrier() {
  const k = kit();
  k.prism(
    STEEL,
    [
      [-0.42, 0],
      [0.42, 0],
      [0.42, 0.3],
      [0.2, 0.55],
      [0.2, 1.15],
      [-0.2, 1.15],
      [-0.2, 0.55],
      [-0.42, 0.3],
    ],
    -1.5,
    1.5,
  );
  k.span('hazard', -0.215, 0.215, 0.8, 1.02, -1.505, 1.505);
  for (const z of [-1.2, 1.2])
    k.span(DARK, -0.25, 0.25, 0.55, 1.2, z - 0.1, z + 0.1);
  for (const z of [-0.6, 0.6])
    k.span(WARM, -0.09, 0.09, 1.15, 1.19, z - 0.3, z + 0.3);
  const g = k.finish();
  g.children.forEach((m) => m.geometry.rotateY(Q));
  return g;
}

/** Rama ekranu; obraz (plakat) kładzie generator w z = 0,13. */
const screen = (w, h) => () => {
  const k = kit();
  const b = 0.16;
  k.span(DARK, -w / 2 - b, w / 2 + b, -h / 2 - b, h / 2 + b, 0, 0.1);
  for (const s of [-1, 1]) {
    k.span(
      STEEL,
      s * (w / 2 + b / 2) - b / 2,
      s * (w / 2 + b / 2) + b / 2,
      -h / 2 - b,
      h / 2 + b,
      0.1,
      0.2,
    );
    k.span(
      STEEL,
      -w / 2,
      w / 2,
      s * (h / 2 + b / 2) - b / 2,
      s * (h / 2 + b / 2) + b / 2,
      0.1,
      0.2,
    );
    k.box(AMBER, s * (w / 2 - 0.3), -h / 2 - b / 2, 0.205, 0.4, 0.05, 0.02);
  }
  return k.finish();
};

/** Oprawa 3,2 × 1,2 m na zwieszakach; y = 0 to strop. */
function lamp() {
  const k = kit();
  for (const x of [-1.2, 1.2]) k.cyl(DARK, x, -0.4, 0, 0.03, 0.8, {}, 8);
  k.span(STEEL, -1.6, 1.6, -0.98, -0.8, -0.6, 0.6);
  for (const z of [-0.3, 0.3])
    k.span(WHITE, -1.5, 1.5, -1.0, -0.975, z - 0.2, z + 0.2);
  return k.finish();
}

/** Kratownica stropu 60 m wzdłuż X; y = 0 to strop. */
function truss() {
  const k = kit();
  for (const z of [-0.35, 0.35])
    k.span(DARK, -30, 30, -0.2, 0, z - 0.1, z + 0.1);
  k.span(STEEL, -30, 30, -1.1, -0.9, -0.12, 0.12);
  for (let x = -30; x < 30; x += 2)
    for (const z of [-0.35, 0.35]) {
      rod(k, DARK, [x, -0.1, z], [x + 1, -1, 0], 0.05);
      rod(k, DARK, [x + 1, -1, 0], [x + 2, -0.1, z], 0.05);
    }
  return k.finish();
}

/** Trzy rury 10 m wzdłuż X przy ścianie (tył w z = 0). */
function pipes() {
  const k = kit();
  for (const [y, r, id] of [
    [0, 0.22, STEEL],
    [0.55, 0.14, AMBER],
    [0.92, 0.1, SHELL],
  ]) {
    k.cyl(id, 0, y, 0.36, r, 10, { rz: Q }, 14);
    for (const x of [-4, 0, 4])
      k.cyl(DARK, x, y, 0.36, r + 0.04, 0.16, { rz: Q }, 14);
  }
  for (const x of [-3.4, 3.4])
    k.span(DARK, x - 0.06, x + 0.06, -0.35, 1.1, 0, 0.2);
  return k.finish();
}

/** Krata klatki: front 4 × 4,2 m, pręty rozgięte pośrodku. */
function cage() {
  const k = kit();
  k.span(DARK, -2, 2, 0, 0.2, -0.15, 0.15);
  k.span(DARK, -2, 2, 4, 4.3, -0.15, 0.15);
  for (const s of [-1, 1])
    k.span(DARK, s * 1.9 - 0.12, s * 1.9 + 0.12, 0, 4.3, -0.15, 0.15);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.32,
      push = Math.sign(i || 1) * Math.max(0, 0.62 - Math.abs(i) * 0.16);
    cable(
      k,
      STEEL,
      [
        [x, 0.1, 0],
        [x + push * 0.5, 1.2, 0.05],
        [x + push, 2.1, 0.16],
        [x + push * 0.5, 3, 0.05],
        [x, 4.1, 0],
      ],
      0.06,
      12,
    );
  }
  k.box(AMBER, 1.9, 1.5, 0.18, 0.2, 0.36, 0.08);
  return k.finish();
}

/** Wcześniejszy obiekt: siedzi pod ścianą celi z głową w kolanach. */
async function captive() {
  const k = kit();
  await clone(k, {
    y: 0.5,
    scale: 0.72,
    over: {
      legL: [-1.9, 0.15, 0.2],
      legR: [-1.75, -0.15, -0.2],
      shinL: [1.9, 0, 0],
      shinR: [1.75, 0, 0],
      footL: [0, 0, 0],
      footR: [0, 0, 0],
      armL: [-1, 0, -0.05],
      armR: [-1, 0, 0.05],
      foreL: [-0.7, -0.5, 0],
      foreR: [-0.7, 0.5, 0],
      head: [0.5, 0, 0],
    },
  });
  const g = k.finish();
  let low = Infinity;
  g.children.forEach((m) => {
    m.geometry.computeBoundingBox();
    low = Math.min(low, m.geometry.boundingBox.min.y);
  });
  g.children.forEach((m) => m.geometry.translate(0, -low, 0));
  return g;
}

const MODELS = {
  gol_captive: captive,
  gol_tank_a: tank(1, 0.78, 0.25, GREEN),
  gol_tank_b: tank(0.55, 0.86, -0.2, GREEN),
  gol_tank_c: tank(1.25, 0.62, 0.6, WARM),
  gol_chamber: chamber,
  gol_debris_a: debris(3, 34, 3.4),
  gol_debris_b: debris(11, 16, 1.8),
  gol_surgeon: surgeon,
  gol_table: table,
  gol_pillar: pillar,
  gol_stairs: stairs,
  gol_rail: rail,
  gol_barrier: barrier,
  gol_screen_xray: screen(4.4, 4.4),
  gol_screen_vitals: screen(6.4, 3.2),
  gol_lamp: lamp,
  gol_truss: truss,
  gol_pipes: pipes,
  gol_cage: cage,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
