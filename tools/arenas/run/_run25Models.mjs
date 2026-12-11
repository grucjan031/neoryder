// Centrum badań biologicznych (run25): modele z prostych brył. Przód w +Z.
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const M = 'metal', D = 'brk_dark', WH = 'bio_white', T = 'trim', GL = 'glass_clear', WA = 'bio_water',
  MOSS = 'bio_moss', BARK = 'bio_bark', LEAF = 'bio_leaf_dark', LIME = 'bio_leaf_lime', BLUE = 'bio_leaf_blue',
  GR = 'neon_green', A = 'neon_amber', BL = 'neon_blue', V = 'neon_violet', LW = 'light_white';
const make = (name, fn) => () => { const k = kit(); fn(k); return k.finish(name); };
const PI = Math.PI;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Kręta rura z cylindrów między punktami. */
function tube(k, m, pts, r0, r1 = r0) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, z0] = pts[i], [x1, y1, z1] = pts[i + 1];
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz);
    const r = r0 + ((r1 - r0) * i) / (pts.length - 1);
    // Cylinder wzdłuż Y obrócony do kierunku odcinka.
    const ry = Math.atan2(dx, dz), rx = Math.acos(Math.max(-1, Math.min(1, dy / len)));
    k.cyl(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r, len + r, { rx, ry }, 7);
  }
}
/** Korzenie pełzające po podłodze (i podnoszące się na ścianę na końcu, przy z = −0,1): grube, z naroślami. */
function roots(k, seed, climb) {
  const r = rng(seed);
  for (let n = 0; n < 5; n++) {
    const pts = [];
    let x = -2 + r() * 0.6, z = (r() - 0.5) * 1.2;
    for (let i = 0; i < 7; i++) { pts.push([x, 0.1 + r() * 0.08, z]); x += 0.55 + r() * 0.3; z += (r() - 0.5) * 0.6; }
    if (climb) for (let i = 0; i < 4; i++) pts.push([x + (r() - 0.5) * 0.3, 0.5 + i * 0.6, -0.1]);
    tube(k, n % 3 === 1 ? MOSS : BARK, pts, 0.17 - n * 0.016, 0.05);
    const [bx, by, bz] = pts[1];
    k.cyl(BARK, bx, by - 0.02, bz, 0.2 - n * 0.015, 0.16, {}, 8, 0.28 - n * 0.02);
  }
  for (let i = 0; i < 3; i++) k.cyl(GR, -1.2 + r() * 3, 0.17, (r() - 0.5) * 1.2, 0.07, 0.09, {}, 7);
}
/** Pnącza i mech wspinające się po ścianie (tył na z = 0); `tall` sięga ok. 6 m (hole i szklarnie), inaczej ok. 3,4 m. */
function vineWall(k, seed, wide, tall = false) {
  const r = rng(seed);
  const span = wide ? 3.6 : 2.4, steps = tall ? 15 : 8;
  for (let n = 0; n < (wide ? 7 : 5); n++) {
    const x0 = (r() - 0.5) * span, ph = r() * 6;
    const pts = [];
    for (let i = 0; i <= steps; i++) pts.push([x0 + Math.sin(i * 0.9 + ph) * 0.22, 0.05 + i * 0.4, 0.08 + r() * 0.07]);
    tube(k, n % 3 === 1 ? MOSS : BARK, pts, 0.12 - n * 0.006, 0.04);
    for (let i = 1; i <= steps; i += 1) {
      const [px, py, pz] = pts[i];
      const side = i % 2 ? 1 : -1;
      k.box(i % 3 ? LEAF : LIME, px + side * 0.22, py, pz + 0.07, 0.48, 0.03, 0.3, { rz: side * 0.5, ry: side * 0.4 });
      if (i % 4 === 0) k.cyl(i % 8 ? GR : BL, px - side * 0.1, py + 0.08, pz + 0.08, 0.06, 0.1, {}, 7);
    }
  }
  const top = steps * 0.4;
  for (let i = 0; i < (wide ? 6 : 4) * (tall ? 2 : 1); i++)
    k.cyl(MOSS, (r() - 0.5) * span, 0.4 + r() * (top - 0.4), 0.02, 0.45 + r() * 0.5, 0.05, { rx: PI / 2 }, 12);
}
/** Półki grzybów i narośle na ścianie (tył na z = 0). */
function wallFungus(k, seed) {
  const r = rng(seed);
  k.cyl(MOSS, 0, 1.2, 0.02, 0.9, 0.04, { rx: PI / 2 }, 14);
  for (let i = 0; i < 7; i++) {
    const x = (r() - 0.5) * 1.8, y = 0.4 + r() * 2.1, w = 0.16 + r() * 0.2;
    k.cyl(i % 3 ? LIME : BLUE, x, y, 0.05 + w * 0.5, w, 0.07, {}, 10);
    k.cyl(MOSS, x, y - 0.04, 0.03, w * 0.4, 0.1, { rx: PI / 2 }, 8);
  }
}
/** Korzenie zwisające ze stropu (początek na y = 0, wiszą w dół do −1,6): jeden splątany pęk, bez pojedynczych "palców". */
function hangingRoots(k, seed) {
  const r = rng(seed);
  for (let n = 0; n < 4; n++) {
    const len = 0.9 + r() * 0.7, a = n * 1.7 + r();
    const pts = [];
    for (let i = 0; i <= 5; i++) pts.push([Math.cos(a) * 0.12 * i / 5 + Math.sin(i * 1.3 + n) * 0.06, -(i / 5) * len, Math.sin(a) * 0.12 * i / 5 + Math.cos(i * 1.1 + n) * 0.06]);
    tube(k, n % 2 ? BARK : MOSS, pts, 0.14 - n * 0.015, 0.035);
  }
  k.cyl(BARK, 0, -0.08, 0, 0.3, 0.2, {}, 10, 0.18);
  k.cyl(MOSS, 0, -0.02, 0, 0.45, 0.05, {}, 12);
}
/** Korzenie oplatające pion rur (instalacja na ścianie, tył na z = 0). */
function rootPipes(k, seed) {
  const r = rng(seed);
  for (const x of [-0.5, 0, 0.5]) k.cyl(M, x, 1.6, 0.15, 0.08, 3.2, {}, 10);
  for (let n = 0; n < 4; n++) {
    const pts = [];
    for (let i = 0; i < 9; i++) { const a = i * 0.9 + n * 1.6; pts.push([Math.sin(a) * 0.55, 0.1 + i * 0.38, 0.15 + Math.cos(a) * 0.2 + 0.1]); }
    tube(k, n % 2 ? BARK : MOSS, pts, 0.06, 0.025);
  }
  for (let i = 0; i < 5; i++) k.cyl(LIME, (r() - 0.5) * 1.2, 0.4 + r() * 2.6, 0.35, 0.09, 0.06, { rx: PI / 2 }, 8);
}
/** Szklany zbiornik hodowlany z organizmem (`kind`: org | humanoid | empty). */
function tank(k, kind, glow) {
  k.cyl(D, 0, 0.2, 0, 0.75, 0.4, {}, 20);
  k.cyl(D, 0, 2.75, 0, 0.75, 0.3, {}, 20);
  k.cyl(glow, 0, 0.41, 0, 0.62, 0.02, {}, 20);
  if (kind !== 'broken') {
    k.cyl(WA, 0, 1.5, 0, 0.6, 2.1, {}, 20);
    k.cyl(GL, 0, 1.5, 0, 0.66, 2.2, {}, 20);
  } else {
    k.cyl(GL, 0, 0.6, 0, 0.66, 0.4, {}, 20);
    for (let i = 0; i < 6; i++) k.box(GL, Math.cos(i) * 0.62, 0.95 + (i % 3) * 0.12, Math.sin(i) * 0.62, 0.25, 0.3 + (i % 2) * 0.25, 0.02, { ry: -i, rz: 0.2 * (i % 2) });
  }
  for (let i = 0; i < 4; i++) k.cyl(M, Math.cos(i * PI / 2 + 0.4) * 0.7, 1.5, Math.sin(i * PI / 2 + 0.4) * 0.7, 0.03, 2.2, {}, 6);
  k.cyl('cable', 0.3, 3.2, -0.2, 0.05, 0.6, { rx: 0.4 }, 6);
  if (kind === 'org') {
    k.cyl(LEAF, 0, 1.6, 0, 0.22, 0.5, { rz: 0.3 }, 10);
    tube(k, LIME, [[0, 1.4, 0], [0.25, 1.1, 0.1], [0.35, 0.8, -0.1]], 0.05, 0.02);
    tube(k, LIME, [[0, 1.4, 0], [-0.3, 1.2, -0.1], [-0.25, 0.85, 0.15]], 0.05, 0.02);
    k.cyl(GR, 0.05, 1.75, 0.18, 0.05, 0.05, {}, 6);
  } else if (kind === 'humanoid') {
    k.cyl(LEAF, 0, 1.45, 0, 0.17, 0.7, {}, 10);
    k.cyl(LEAF, 0, 1.98, 0.02, 0.12, 0.25, {}, 10);
    for (const x of [-0.24, 0.24]) k.cyl(LEAF, x, 1.42, 0.02, 0.05, 0.6, { rz: x * 0.6 }, 6);
    for (const x of [-0.08, 0.08]) k.cyl(LEAF, x, 0.85, 0, 0.06, 0.6, {}, 6);
    tube(k, 'cable', [[0, 2.1, 0], [0.1, 2.4, 0], [0.2, 2.6, 0]], 0.02);
    k.box(A, 0.05, 2.0, 0.13, 0.04, 0.02, 0.01);
    k.box(A, -0.05, 2.0, 0.13, 0.04, 0.02, 0.01);
  }
  k.box(glow, 0, 0.3, 0.76, 0.3, 0.08, 0.01);
}
/** Stanowisko z mikroskopem, statywami i terminalem. */
function microscopeBench(k) {
  k.span(WH, -1.2, 1.2, 0.85, 0.92, -0.4, 0.4);
  k.span(D, -1.15, 1.15, 0, 0.85, -0.35, 0.3);
  k.span(D, -0.5, -0.2, 0.92, 0.96, -0.2, 0.1);
  k.box(D, -0.35, 1.2, -0.12, 0.08, 0.5, 0.08, { rx: 0.25 });
  k.cyl(D, -0.35, 1.4, -0.02, 0.05, 0.18, { rx: 0.6 }, 8);
  k.span(D, 0.4, 1.0, 1.2, 1.55, -0.35, -0.3);
  k.box(GR, 0.7, 1.375, -0.297, 0.54, 0.3, 0.005);
  for (let i = 0; i < 6; i++) k.cyl(i % 2 ? GL : 'neon_green', -0.95 + i * 0.07, 1.0, 0.2, 0.012, 0.12, {}, 6);
  k.span(M, -1.0, -0.55, 0.92, 0.95, 0.12, 0.28);
}
/** Lodówka laboratoryjna z przeszklonymi drzwiami i próbkami. */
function sampleFridge(k) {
  k.span(WH, -0.45, 0.45, 0, 2.0, -0.35, 0.35);
  k.span(GL, -0.38, 0.38, 0.15, 1.85, 0.351, 0.36);
  for (const y of [0.5, 0.9, 1.3, 1.7]) {
    k.span(M, -0.38, 0.38, y - 0.01, y, -0.3, 0.3);
    for (let i = 0; i < 6; i++) k.cyl(i % 3 ? BL : GR, -0.3 + i * 0.12, y + 0.07, 0.15, 0.025, 0.14, {}, 6);
  }
  k.box(LW, 0, 1.93, 0.36, 0.5, 0.03, 0.005);
  k.box(A, 0.35, 1.93, 0.362, 0.04, 0.04, 0.005);
}
/** Stojak na pojemniki z próbkami (kriokontenery). */
function sampleRack(k, seed) {
  const r = rng(seed);
  for (const x of [-0.9, 0.9]) k.span(M, x - 0.03, x + 0.03, 0, 1.8, -0.3, 0.3);
  for (const y of [0.05, 0.6, 1.2, 1.78]) k.span(M, -0.92, 0.92, y - 0.02, y + 0.02, -0.3, 0.3);
  for (const y of [0.07, 0.62, 1.22]) for (let i = 0; i < 5; i++) {
    const x = -0.7 + i * 0.35;
    if (r() < 0.2) continue;
    k.cyl(i % 2 ? WH : T, x, y + 0.22, 0, 0.13, 0.42, {}, 12);
    k.cyl(r() < 0.5 ? GR : BL, x, y + 0.45, 0, 0.08, 0.03, {}, 10);
  }
}
/** Uszkodzony robot laboratoryjny (ramię na wózku, przewrócony). */
function brokenRobot(k) {
  k.span(D, -0.5, 0.5, 0, 0.35, -0.4, 0.4);
  k.cyl(M, 0.1, 0.5, 0, 0.18, 0.3, {}, 12);
  k.box(WH, 0.55, 0.42, 0.1, 0.9, 0.16, 0.16, { rz: -0.5, ry: 0.3 });
  k.box(WH, 1.1, 0.18, 0.35, 0.7, 0.13, 0.13, { ry: 1.1 });
  k.box(M, 1.35, 0.1, 0.7, 0.18, 0.12, 0.08, { ry: 0.6 });
  k.box(A, -0.2, 0.36, 0.41, 0.12, 0.04, 0.005);
  tube(k, 'cable', [[0, 0.3, -0.4], [-0.4, 0.05, -0.7], [-0.9, 0.03, -0.6]], 0.025);
}
/** Dziwna roślina: mięsiste łodygi z świecącymi pąkami (`hue` zielone lub niebieskie). */
function tendrilPlant(k, seed, tall, leaf) {
  const r = rng(seed);
  k.cyl(D, 0, 0.25, 0, 0.5, 0.5, {}, 14);
  k.cyl(MOSS, 0, 0.5, 0, 0.45, 0.04, {}, 14);
  const n = tall ? 7 : 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + r(), h = (tall ? 2.2 : 1.2) * (0.6 + r() * 0.5);
    const pts = [[0, 0.5, 0]];
    for (let j = 1; j <= 5; j++) {
      const t = j / 5;
      pts.push([Math.cos(a) * t * 0.6 + Math.sin(t * 5 + i) * 0.1, 0.5 + h * t, Math.sin(a) * t * 0.6]);
    }
    tube(k, i % 2 ? leaf : LEAF, pts, 0.07, 0.025);
    const [ex, ey, ez] = pts[pts.length - 1];
    k.cyl(i % 3 ? GR : A, ex, ey + 0.05, ez, 0.08, 0.12, {}, 8);
  }
}
/** Gniazdo grzybów i pęcherzy (biologiczne skażenie). */
function fungus(k, seed) {
  const r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const x = (r() - 0.5) * 1.4, z = (r() - 0.5) * 1.0, h = 0.1 + r() * 0.45;
    k.cyl(i % 3 ? LIME : BLUE, x, h / 2, z, 0.03, h, {}, 6);
    k.cyl(i % 2 ? MOSS : LEAF, x, h, z, 0.08 + r() * 0.12, 0.06, {}, 10);
  }
  k.cyl(MOSS, 0, 0.01, 0, 0.8, 0.02, {}, 14);
}

export const models = {
  brc_roots: make('brc_roots', (k) => roots(k, 3, false)),
  brc_roots_b: make('brc_roots_b', (k) => roots(k, 9, false)),
  brc_roots_climb: make('brc_roots_climb', (k) => roots(k, 14, true)),
  brc_vine_wall: make('brc_vine_wall', (k) => vineWall(k, 5, false)),
  brc_vine_wall_b: make('brc_vine_wall_b', (k) => vineWall(k, 12, true)),
  brc_vine_wall_tall: make('brc_vine_wall_tall', (k) => vineWall(k, 21, true, true)),
  brc_fungus_wall: make('brc_fungus_wall', (k) => wallFungus(k, 7)),
  brc_roots_hang: make('brc_roots_hang', (k) => hangingRoots(k, 4)),
  brc_root_pipes: make('brc_root_pipes', (k) => rootPipes(k, 2)),
  brc_tank: make('brc_tank', (k) => tank(k, 'org', GR)),
  brc_tank_blue: make('brc_tank_blue', (k) => tank(k, 'org', BL)),
  brc_tank_humanoid: make('brc_tank_humanoid', (k) => tank(k, 'humanoid', A)),
  brc_tank_empty: make('brc_tank_empty', (k) => tank(k, 'empty', BL)),
  brc_tank_broken: make('brc_tank_broken', (k) => tank(k, 'broken', V)),
  brc_microscope_bench: make('brc_microscope_bench', microscopeBench),
  brc_sample_fridge: make('brc_sample_fridge', sampleFridge),
  brc_sample_rack: make('brc_sample_rack', (k) => sampleRack(k, 5)),
  brc_sample_rack_b: make('brc_sample_rack_b', (k) => sampleRack(k, 11)),
  brc_robot_broken: make('brc_robot_broken', brokenRobot),
  brc_plant_tall: make('brc_plant_tall', (k) => tendrilPlant(k, 4, true, LIME)),
  brc_plant_tall_b: make('brc_plant_tall_b', (k) => tendrilPlant(k, 21, true, BLUE)),
  brc_plant_low: make('brc_plant_low', (k) => tendrilPlant(k, 8, false, LIME)),
  brc_plant_low_b: make('brc_plant_low_b', (k) => tendrilPlant(k, 17, false, BLUE)),
  brc_fungus: make('brc_fungus', (k) => fungus(k, 6)),
  brc_fungus_b: make('brc_fungus_b', (k) => fungus(k, 13)),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(models);
