// Modele jaskini boss6: node tools/arenas/run/_boss6Models.mjs [model…] → public/assets/models/city/cave_*.glb
// Skała (dno, ściany, sklepienie, nacieki, głazy) to jedna powłoka `cave_shell` w układzie świata (yaw 0, pozycja 0):
// siatki indeksowane z gładkimi normalnymi, materiały `cave_*` (rzut trójplanarny w shaderze miasta).
// Sprzęt Twina to modele z prostych brył (`_run16ModelKit.mjs`), przód w +Z.
import { BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Uint8BufferAttribute } from 'three';
import { pathToFileURL } from 'node:url';
import { createRng } from '../lib/arena.mjs';
import {
  CAVE,
  boulder,
  ceilingY,
  column,
  floorGeometry,
  merge,
  planRadius,
  POOLS,
  rimstone,
  channelGeometry,
  shellGeometry,
  stalactite,
  stalagmite,
  talusWidth,
  tunnelWeight,
  wallPoint,
} from './_boss6Cave.mjs';
import { BOULDERS, COLUMNS, CRACK, LED_STRIPS, STALAGMITES, STRINGS } from './_boss6Layout.mjs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { kit, writeModels } from './_run16ModelKit.mjs';

await MeshoptSimplifier.ready;

const TAU = Math.PI * 2;
const mat = (id) => {
  const m = new MeshStandardMaterial({ color: '#8b93a3' });
  m.name = `mat_${id}`;
  return m;
};
const strip = (g) => {
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'color') g.deleteAttribute(n);
  return g;
};
/** Barwy wierzchołków jako RGBA 8 bit (znormalizowane): plik powłoki o ok. 1/4 mniejszy niż z float. */
const bytesColor = (g) => {
  const c = g.attributes.color;
  if (!c || c.array instanceof Uint8Array) return g;
  const out = new Uint8Array(c.count * 4);
  for (let i = 0; i < c.count; i++) {
    out[i * 4] = Math.round(c.getX(i) * 255);
    out[i * 4 + 1] = Math.round(c.getY(i) * 255);
    out[i * 4 + 2] = Math.round(c.getZ(i) * 255);
    out[i * 4 + 3] = 255;
  }
  g.setAttribute('color', new Uint8BufferAttribute(out, 4, true));
  return g;
};

/**
 * Decymacja siatki (meshoptimizer) z zachowaniem sylwetki: błąd bezwzględny w metrach, barwy wierzchołków ważone,
 * brzegi zablokowane. Zwraca zwartą siatkę z indeksami 16-bit, gdy się mieszczą.
 */
function decimate(g, ratio, error) {
  const index = new Uint32Array(g.index.array);
  const pos = new Float32Array(g.attributes.position.array);
  const col = g.attributes.color ? new Float32Array(g.attributes.color.array) : null;
  const target = Math.floor((index.length * ratio) / 3) * 3;
  const [out] = col
    ? MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, col, 3, [0.5, 0.5, 0.5], null, target, error, ['ErrorAbsolute', 'LockBorder'])
    : MeshoptSimplifier.simplify(index, pos, 3, target, error, ['ErrorAbsolute', 'LockBorder']);
  const remap = new Map();
  const next = new (out.length && g.attributes.position.count < 65536 ? Uint16Array : Uint32Array)(out.length);
  out.forEach((v, i) => {
    if (!remap.has(v)) remap.set(v, remap.size);
    next[i] = remap.get(v);
  });
  const r = new BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    const n = attr.itemSize,
      data = new Float32Array(remap.size * n);
    for (const [from, to] of remap) for (let c = 0; c < n; c++) data[to * n + c] = attr.array[from * n + c];
    r.setAttribute(name, new Float32BufferAttribute(data, n));
  }
  r.setIndex(remap.size < 65536 ? Array.from(next) : Array.from(next));
  return r;
}

/** Świecąca szczelina w sklepieniu: postrzępiona wstęga tuż pod skałą. */
function crackGeometry() {
  const c = Math.cos(CRACK.yaw),
    s = Math.sin(CRACK.yaw);
  const n = 26,
    pos = [];
  const pt = (u, v) => {
    const x = CRACK.x + u * c + v * s,
      z = CRACK.z - u * s + v * c;
    return [x, ceilingY(x, z) - 0.06, z];
  };
  for (let i = 0; i < n; i++) {
    const u0 = (i / n - 0.5) * CRACK.length,
      u1 = ((i + 1) / n - 0.5) * CRACK.length;
    const w = (u) =>
      CRACK.width * (0.35 + 0.65 * Math.sin(Math.PI * (u / CRACK.length + 0.5))) * (0.6 + 0.4 * Math.abs(Math.sin(u * 7.3)));
    const o = (u) => 0.3 * Math.sin(u * 1.1) + 0.05 * Math.sin(u * 4.3);
    const a = pt(u0, o(u0) - w(u0) / 2),
      b = pt(u1, o(u1) - w(u1) / 2),
      cc = pt(u1, o(u1) + w(u1) / 2),
      d = pt(u0, o(u0) + w(u0) / 2);
    pos.push(...a, ...cc, ...b, ...a, ...d, ...cc, ...a, ...b, ...cc, ...a, ...cc, ...d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Kotwa girlandy w świecie (koniec kabla tkwi w trzonie kolumny albo w skale ściany). */
export function stringAnchor(a, toward) {
  if ('column' in a) {
    const [x, z, , rm] = COLUMNS[a.column];
    const dx = toward[0] - x,
      dz = toward[2] - z,
      l = Math.hypot(dx, dz);
    return [x + (dx / l) * rm * 0.75, a.y, z + (dz / l) * rm * 0.75];
  }
  const p = wallPoint(a.wall, a.y);
  return [p[0] + Math.sin(a.wall) * 0.25, a.y, p[2] - Math.cos(a.wall) * 0.25];
}
const anchorGuess = (a) => ('column' in a ? [COLUMNS[a.column][0], a.y, COLUMNS[a.column][1]] : [Math.sin(a.wall) * 20, a.y, -Math.cos(a.wall) * 20]);
/** Punkty girlandy: końce, zwis paraboliczny, pozycje żarówek. */
export function stringPath(def) {
  const [ea, eb, sag, bulbs] = def;
  const a = stringAnchor(ea, anchorGuess(eb)),
    b = stringAnchor(eb, anchorGuess(ea));
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const bulbAt = Array.from({ length: bulbs }, (_, i) => at((i + 0.5) / bulbs));
  return { a, b, at, bulbAt };
}

function lightString(k, def) {
  const { at, bulbAt } = stringPath(def);
  const pts = Array.from({ length: 25 }, (_, i) => at(i / 24));
  tube(k, CB, pts, 0.012, 5);
  for (const [x, y, z] of bulbAt) {
    k.cyl(CB, x, y - 0.06, z, 0.004, 0.12, {}, 4);
    k.cyl(DK, x, y - 0.14, z, 0.03, 0.06, {}, 8);
    k.cyl(NW, x, y - 0.22, z, 0.055, 0.11, {}, 10, 0.035);
  }
}

/** Główne kable na dnie (świat): od grodzi do bazy i od bazy do składu. */
export const MAIN_CABLES = {
  cave_cable_main_a: [[1.4, 23.6], [2.2, 20.5], [4.2, 17.6], [7.4, 14.6], [10.2, 10.8], [12.4, 6.4], [12.6, 1.2], [11.6, -4.2], [9.6, -9.2], [7.2, -12.2], [4.6, -13.6], [3.2, -13.9]],
  cave_cable_main_b: [[-2.9, -14.2], [-4.6, -13.4], [-6.4, -12.6], [-9.4, -11.6], [-12.4, -9.8], [-14.6, -7.6], [-15.4, -4.4], [-15.2, -1.8]],
};
function mainCable(k, path, seed) {
  const r = rngOf(seed);
  // Gładka krzywa (Catmull-Rom) przez punkty, trzy żyły obok siebie.
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) {
    const p0 = path[Math.max(0, i - 1)],
      p1 = path[i],
      p2 = path[i + 1],
      p3 = path[Math.min(path.length - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.2) {
      const t2 = t * t,
        t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(path[path.length - 1]);
  [CB, HV, CB].forEach((m, n) => {
    const off = (n - 1) * 0.05;
    const line = pts.map(([x, z], i) => {
      const [nx, nz] = i < pts.length - 1 ? [pts[i + 1][0] - x, pts[i + 1][1] - z] : [x - pts[i - 1][0], z - pts[i - 1][1]];
      const l = Math.hypot(nx, nz) || 1;
      const w = 0.03 * Math.sin(i * 0.9 + n * 2 + r());
      return [x - (nz / l) * (off + w), 0.025 + (n === 1 ? 0.01 : 0), z + (nx / l) * (off + w)];
    });
    tube(k, m, line, n === 1 ? 0.016 : 0.022, 6);
  });
}

/** Punkty taśmy LED wzdłuż ściany (12 cm od skały), co ok. 0,35 m. */
export function stripPath([a0, a1, y]) {
  const pts = [];
  const n = Math.max(2, Math.round(((a1 - a0) * 20) / 0.35));
  for (let i = 0; i <= n; i++) {
    const th = a0 + ((a1 - a0) * i) / n;
    const p = wallPoint(th, y + 0.18 * Math.sin(i * 0.37));
    if (!p) continue;
    pts.push([p[0] - Math.sin(th) * 0.12, p[1], p[2] + Math.cos(th) * 0.12]);
  }
  return pts;
}
function ledStrip(k, def) {
  const pts = stripPath(def);
  tube(k, def[3], pts, 0.032, 8);
  for (let i = 0; i < pts.length; i += 4) {
    const [x, y, z] = pts[i];
    k.box(MT, x, y, z, 0.05, 0.08, 0.05);
  }
  // Zasilanie: kabel od początku taśmy w dół do dna.
  const [x, y, z] = pts[0];
  tube(k, CB, [[x, y, z], [x * 1.0, y * 0.5, z], [x * 0.985, 0.03, z * 0.985]], 0.014, 5);
}

/** Czy punkt leży w pasie szczeliny (bez stalaktytów). */
function nearCrack(x, z, pad) {
  const c = Math.cos(CRACK.yaw),
    s = Math.sin(CRACK.yaw);
  const u = (x - CRACK.x) * c - (z - CRACK.z) * s,
    v = (x - CRACK.x) * s + (z - CRACK.z) * c;
  return Math.abs(u) < CRACK.length / 2 + pad && Math.abs(v) < pad;
}

function shell() {
  const rng = createRng('boss6-shell');
  const rand = (a, b) => a + rng() * (b - a);
  const drip = [];
  // Stalaktyty: skupiska pod niższym sklepieniem przy ścianach i kilka nad środkiem.
  const clusters = [];
  for (let i = 0; i < 26; i++) {
    const th = (i / 26) * TAU + rand(-0.1, 0.1);
    if (tunnelWeight(th) > 0.05) continue;
    const f = i % 3 === 0 ? rand(0.25, 0.55) : rand(0.62, 0.86);
    const r = planRadius(th) * f;
    clusters.push([Math.sin(th) * r, -Math.cos(th) * r, i % 3 === 0 ? 5 : 8]);
  }
  for (const [cx, cz, n] of clusters) {
    for (let k = 0; k < n; k++) {
      const x = cx + rand(-2.2, 2.2),
        z = cz + rand(-2.2, 2.2);
      if (nearCrack(x, z, 1.4)) continue;
      const top = ceilingY(x, z);
      const room = top - 5.4;
      if (room < 0.4) continue;
      const big = rng() < 0.3;
      const len = Math.min(room, big ? rand(1.6, 3.2) : rand(0.35, 1.3));
      const r0 = big ? rand(0.22, 0.42) : rand(0.06, 0.16);
      drip.push(stalactite(x, z, top, len, r0, rand(0, 50)));
    }
  }
  // Kolumny.
  const flow = [];
  for (const [x, z, rb, rm] of COLUMNS) flow.push(column(x, z, rb, rm, x * 3.1 + z));
  for (const [x, z, h, r, lx, lz] of STALAGMITES) flow.push(stalagmite(x, z, h, r, x + z * 2.7, [lx, lz]));
  POOLS.forEach((p, i) => flow.push(rimstone(p, i * 3.7)));
  // Drobne stalagmity przy podnóżu ścian (poza pasem kolizji).
  for (let i = 0; i < 70; i++) {
    const th = rand(0, TAU);
    if (tunnelWeight(th) > 0.2) continue;
    const R = planRadius(th);
    const r = R - talusWidth(th) * rand(0.05, 0.55);
    const x = Math.sin(th) * r,
      z = -Math.cos(th) * r;
    const h = rng() < 0.25 ? rand(1.4, 2.8) : rand(0.3, 1.1);
    flow.push(stalagmite(x, z, h, h * rand(0.28, 0.4), rand(0, 40), [rand(-0.2, 0.2), rand(-0.2, 0.2)]));
  }
  // Głazy w polu walki i rumosz u ścian.
  const rocks = [];
  for (const [x, z, sx, sy, sz, yaw] of BOULDERS) rocks.push(boulder(x, z, sx, sy, sz, yaw, x * 1.7 + z));
  for (let i = 0; i < 64; i++) {
    const th = rand(0, TAU);
    if (tunnelWeight(th) > 0.35) continue;
    const R = planRadius(th);
    const r = R - talusWidth(th) * rand(0.1, 0.75);
    const s = rng() < 0.3 ? rand(0.6, 1.2) : rand(0.18, 0.5);
    rocks.push(
      boulder(Math.sin(th) * r, -Math.cos(th) * r, s * rand(0.9, 1.4), s * rand(0.5, 0.8), s, rand(0, TAU), rand(0, 90)),
    );
  }
  // Drobny gruz na dnie (materiał dna): skupiska przy kolumnach, stalagmitach i u stóp ścian.
  const gravel = [];
  const seeds = [...COLUMNS.map(([x, z, rb]) => [x, z, rb + 0.4, 12]), ...STALAGMITES.map(([x, z, , r]) => [x, z, r + 0.3, 5])];
  for (let i = 0; i < 52; i++) {
    const th = rand(0, TAU);
    if (tunnelWeight(th) > 0.3) continue;
    const r = planRadius(th) - talusWidth(th) - rand(0.0, 1.2);
    seeds.push([Math.sin(th) * r, -Math.cos(th) * r, 0.5, 12]);
  }
  // Rumosz wzdłuż ścian tunelu wejściowego.
  for (let z = 17.6; z < 24.6; z += 0.55)
    for (const sx of [-1, 1]) {
      const s = rand(0.25, 0.6);
      rocks.push(boulder(sx * rand(3.35, 3.75), z + rand(-0.2, 0.2), s * rand(1, 1.5), s * rand(0.6, 0.9), s, rand(0, TAU), rand(0, 99), 8, 12));
    }
  for (const [cx, cz, spread, n] of seeds)
    for (let k = 0; k < n; k++) {
      const a = rand(0, TAU),
        d = spread + rand(0, 0.9);
      const s = rand(0.07, 0.26);
      gravel.push(boulder(cx + Math.cos(a) * d, cz + Math.sin(a) * d, s * rand(1, 1.6), s * 0.55, s, rand(0, TAU), rand(0, 99), 6, 9));
    }
  const root = new Group();
  root.name = 'cave_shell';
  root.add(new Mesh(crackGeometry(), mat('brk_dark')));
  root.add(new Mesh(bytesColor(decimate(strip(merge([floorGeometry(), ...gravel].map(strip))), 0.45, 0.008)), mat('cave_floor')));
  root.add(new Mesh(bytesColor(decimate(strip(shellGeometry()), 0.5, 0.03)), mat('cave_rock')));
  root.add(new Mesh(bytesColor(decimate(strip(merge([...drip, ...flow].map(strip))), 0.5, 0.012)), mat('cave_flowstone')));
  root.add(new Mesh(bytesColor(decimate(strip(merge([...rocks.map(strip), strip(channelGeometry())])), 0.5, 0.012)), mat('cave_rock_wet')));
  return root;
}


// --- Sprzęt Twina (kit z prostych brył). Przód w +Z, podstawa na y = 0.
const MT = 'metal', DK = 'brk_dark', GD = 'gol_dark', PL = 'plastic', RB = 'rubber', CB = 'cable', FB = 'fabric',
  WD = 'wood', HV = 'hivis', TR = 'trim', RU = 'rust', PA = 'paint', GRN = 'neon_green', AMB = 'neon_amber',
  NW = 'neon_white', TARP = 'cave_tarp', GRATE = 'cave_grate', CBL = 'cave_cables', BLK = 'gol_dark';
const make = (name, fn) => () => {
  const k = kit();
  fn(k);
  return k.finish(name);
};
function rngOf(seed) {
  return createRng(`boss6-${seed}`);
}
/** Rura/kabel z cylindrów między punktami. */
function tube(k, m, pts, r, seg = 6) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, z0] = pts[i],
      [x1, y1, z1] = pts[i + 1];
    const dx = x1 - x0,
      dy = y1 - y0,
      dz = z1 - z0,
      len = Math.hypot(dx, dy, dz);
    const ry = Math.atan2(dx, dz),
      rx = Math.acos(Math.max(-1, Math.min(1, dy / len)));
    k.cyl(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r, len + r * 0.9, { rx, ry }, seg);
  }
}
/** Kabel zwisający łukiem między dwoma punktami (`sag` m w dół). */
function droop(k, m, a, b, sag, r = 0.012, n = 8) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  tube(k, m, pts, r, 5);
}

/** Ekrany modeli (środek tafli, rozmiar, obrót wokół Y) — generator kładzie na nich naklejki z `screens/`. */
export const SCREENS = {
  cave_desk_rig: [
    { x: -0.74, y: 1.24, z: -0.06, w: 0.7, h: 0.42, ry: 0.32 },
    { x: 0.04, y: 1.3, z: -0.2, w: 0.95, h: 0.54, ry: 0 },
    { x: 0.82, y: 1.24, z: -0.08, w: 0.7, h: 0.42, ry: -0.32 },
    { x: -0.12, y: 0.9, z: 0.12, w: 0.3, h: 0.18, ry: 0, tilt: true },
  ],
  cave_monitor_wall: [
    { x: -0.98, y: 2.12, z: 0.06, w: 0.92, h: 0.54, ry: 0 },
    { x: 0, y: 2.12, z: 0.06, w: 0.92, h: 0.54, ry: 0 },
    { x: 0.98, y: 2.12, z: 0.06, w: 0.92, h: 0.54, ry: 0 },
    { x: -0.98, y: 1.52, z: 0.06, w: 0.92, h: 0.54, ry: 0 },
    { x: 0, y: 1.52, z: 0.06, w: 0.92, h: 0.54, ry: 0 },
    { x: 0.98, y: 1.52, z: 0.06, w: 0.92, h: 0.54, ry: 0 },
  ],
  cave_comms_desk: [
    { x: -0.35, y: 1.08, z: -0.12, w: 0.56, h: 0.34, ry: 0.12 },
    { x: 0.36, y: 1.08, z: -0.12, w: 0.56, h: 0.34, ry: -0.12 },
  ],
};

/** Monitor na stopce: obudowa za taflą `s` (tafla = naklejka z generatora). */
function monitor(k, s, stand = true) {
  const c = Math.cos(s.ry),
    sn = Math.sin(s.ry);
  const back = 0.035;
  k.box(DK, s.x - sn * back, s.y, s.z - c * back, s.w + 0.04, s.h + 0.04, 0.05, { ry: s.ry });
  k.box(PL, s.x - sn * (back + 0.05), s.y - 0.02, s.z - c * (back + 0.05), s.w * 0.4, s.h * 0.4, 0.05, { ry: s.ry });
  if (stand) {
    k.box(MT, s.x - sn * 0.1, (s.y - s.h / 2 + 0.78) / 2, s.z - c * 0.1, 0.04, s.y - s.h / 2 - 0.78, 0.04);
    k.box(DK, s.x - sn * 0.1, 0.79, s.z - c * 0.1, 0.24, 0.015, 0.18, { ry: s.ry });
  }
}
/** Stół składany: blat, nogi z rurek, poprzeczki. */
function table(k, w, d, h = 0.76, top = WD) {
  k.span(top, -w / 2, w / 2, h - 0.03, h, -d / 2, d / 2);
  k.span(MT, -w / 2 + 0.02, w / 2 - 0.02, h - 0.08, h - 0.03, -d / 2 + 0.03, -d / 2 + 0.06);
  k.span(MT, -w / 2 + 0.02, w / 2 - 0.02, h - 0.08, h - 0.03, d / 2 - 0.06, d / 2 - 0.03);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.cyl(MT, sx * (w / 2 - 0.08), (h - 0.03) / 2, sz * (d / 2 - 0.08), 0.018, h - 0.03, {}, 8);
  for (const sx of [-1, 1]) k.cyl(MT, sx * (w / 2 - 0.08), 0.18, 0, 0.012, d - 0.16, { rx: Math.PI / 2 }, 6);
}

function deskRig(k) {
  table(k, 2.3, 0.9);
  for (const s of SCREENS.cave_desk_rig.slice(0, 3)) monitor(k, s);
  // Laptop otwarty (ekran = naklejka), klawiatury, kubek, dysk, notatki.
  const lap = SCREENS.cave_desk_rig[3];
  k.box(DK, lap.x, 0.775, 0.22, 0.34, 0.02, 0.24);
  k.box(DK, lap.x, 0.9, 0.105, 0.34, 0.22, 0.015, { rx: -0.18 });
  k.box(DK, 0.04, 0.77, 0.2, 0.46, 0.02, 0.15);
  k.box(PL, 0.42, 0.77, 0.24, 0.07, 0.02, 0.11);
  k.cyl(WD === 'wood' ? 'hivis' : PL, 0.85, 0.82, 0.25, 0.04, 0.1, {}, 10);
  k.box(PL, -0.95, 0.79, 0.22, 0.2, 0.05, 0.14, { ry: 0.3 });
  k.box('trim', 0.55, 0.765, -0.05, 0.21, 0.006, 0.29, { ry: -0.4 });
  k.box(GRN, -0.95, 0.82, 0.295, 0.03, 0.01, 0.004, { ry: 0.3 });
  // Skrzynka komputera pod blatem i kable do ziemi.
  k.span(DK, 0.55, 0.78, 0, 0.48, -0.32, 0.18);
  k.box(GRN, 0.665, 0.42, 0.185, 0.12, 0.008, 0.004);
  for (let i = 0; i < 5; i++) droop(k, CB, [-0.6 + i * 0.32, 0.76, -0.38], [-0.4 + i * 0.25, 0.02, -0.8 - i * 0.05], 0.05, 0.01);
}

function commsDesk(k) {
  table(k, 1.6, 0.8);
  for (const s of SCREENS.cave_comms_desk) monitor(k, s);
  // Radiostacja z anteną i słuchawki.
  k.span(GD, -0.75, -0.25, 0.76, 0.98, 0.0, 0.32);
  for (let i = 0; i < 4; i++) k.cyl(TR, -0.68 + i * 0.1, 0.89, 0.325, 0.018, 0.02, { rx: Math.PI / 2 }, 8);
  k.box(AMB, -0.38, 0.92, 0.322, 0.1, 0.03, 0.004);
  k.cyl(MT, -0.32, 1.3, 0.05, 0.006, 0.9, { rz: 0.12 }, 4);
  k.box(DK, 0.5, 0.79, 0.22, 0.18, 0.05, 0.16, { ry: 0.5 });
  k.box(DK, 0.1, 0.775, 0.2, 0.42, 0.02, 0.14);
  for (let i = 0; i < 3; i++) droop(k, CB, [-0.3 + i * 0.3, 0.76, -0.34], [-0.2 + i * 0.4, 0.02, -0.75], 0.05, 0.01);
}

function monitorWall(k) {
  // Rama na kółkach z sześcioma monitorami.
  for (const sx of [-1, 1]) {
    k.box(MT, sx * 1.52, 1.25, -0.05, 0.06, 2.5, 0.06);
    k.box(MT, sx * 1.52, 0.08, -0.05, 0.08, 0.06, 0.8);
    for (const sz of [-0.38, 0.28]) k.cyl(RB, sx * 1.52, 0.05, sz, 0.05, 0.04, { rz: Math.PI / 2 }, 10);
  }
  for (const y of [1.2, 2.45]) k.box(MT, 0, y, -0.05, 3.1, 0.05, 0.05);
  // Listwa LED pod ekranami i na szczycie ramy: poświata widoczna z drugiego końca jaskini.
  k.box(NW, 0, 1.17, 0.0, 2.9, 0.025, 0.02);
  k.box(GRN, 0, 2.48, 0.0, 2.9, 0.025, 0.02);
  for (const s of SCREENS.cave_monitor_wall) {
    k.box(DK, s.x, s.y, s.z - 0.04, s.w + 0.05, s.h + 0.05, 0.06);
    k.box(PL, s.x, s.y, s.z - 0.1, s.w * 0.35, s.h * 0.35, 0.06);
  }
  // Wiązka kabli z tyłu do ziemi.
  for (let i = 0; i < 6; i++) droop(k, CB, [-0.9 + i * 0.36, 1.2, -0.14], [-0.5 + i * 0.12, 0.02, -0.9], 0.1, 0.012);
  k.span(DK, -0.4, 0.4, 0.12, 0.5, -0.3, 0.1);
  k.box(GRN, -0.2, 0.36, 0.105, 0.2, 0.01, 0.004);
}

function serverRack(k, seed) {
  const r = rngOf(seed);
  const W = 0.64, H = 2.02, D = 1.0;
  k.span(BLK, -W / 2, W / 2, 0.06, H, -D / 2, D / 2 - 0.06);
  for (const sx of [-1, 1]) k.span(MT, sx * W / 2 - 0.03, sx * W / 2 + 0.03, 0, H + 0.02, D / 2 - 0.07, D / 2);
  k.span(MT, -W / 2, W / 2, H, H + 0.04, -D / 2, D / 2);
  k.span(MT, -W / 2, W / 2, 0, 0.08, -D / 2, D / 2);
  let y = 0.14;
  while (y < H - 0.1) {
    const u = r() < 0.6 ? 0.045 : r() < 0.7 ? 0.09 : 0.18;
    k.span(r() < 0.5 ? DK : GD, -W / 2 + 0.04, W / 2 - 0.04, y, y + u - 0.006, D / 2 - 0.1, D / 2 - 0.065);
    const leds = 1 + Math.floor(r() * 5);
    for (let i = 0; i < leds; i++)
      k.box(r() < 0.8 ? GRN : AMB, -0.22 + i * 0.05 + r() * 0.02, y + u / 2, D / 2 - 0.062, 0.022, 0.012, 0.004);
    if (r() < 0.45) k.box(NW, 0.16, y + u / 2, D / 2 - 0.062, 0.12, 0.01, 0.004);
    y += u;
  }
  // Pionowe listwy LED po krawędziach frontu i świecący daszek.
  for (const sx of [-1, 1]) k.box(GRN, sx * (W / 2 - 0.045), H / 2 + 0.05, D / 2 - 0.058, 0.018, H - 0.2, 0.006);
  k.box(NW, 0, H - 0.04, D / 2 - 0.058, W - 0.14, 0.02, 0.006);
  // Kable z tyłu i wiązka do ziemi.
  for (let i = 0; i < 4; i++)
    droop(k, CB, [-0.2 + i * 0.13, H - 0.2 - r() * 0.6, -D / 2 - 0.01], [-0.3 + i * 0.2, 0.02, -D / 2 - 0.5 - r() * 0.4], 0.12, 0.014);
}

function crateBox(k, x, y, z, w, h, d, m, ry = 0) {
  k.box(m, x, y + h / 2, z, w, h, d, { ry });
  // Okucia i listwy.
  const c = Math.cos(ry),
    s = Math.sin(ry);
  for (const t of [-1, 1]) {
    k.box(MT, x + c * t * (w / 2 - 0.05), y + h / 2, z - s * t * (w / 2 - 0.05), 0.05, h + 0.01, d + 0.01, { ry });
  }
}

function crateTarp(k, seed) {
  const r = rngOf(seed);
  const crates = [
    [-0.45, 0, 0, 0.9, 0.62, 0.8, PA, 0],
    [0.48, 0, 0.02, 0.9, 0.62, 0.8, WD, 0.04],
    [-0.1, 0.62, 0, 0.9, 0.55, 0.78, PA, 0.08],
  ];
  for (const [x, y, z, w, h, d, m, ry] of crates) crateBox(k, x, y, z, w, h, d, m, ry);
  // Plandeka: pole wysokości nad stosem rozmyte stożkiem (zwis materiału), fałdy z szumu, poszarpany brzeg.
  const support = (x, z) => {
    let h = 0;
    for (const [cx, cy, cz, w, hh, d] of crates)
      if (Math.abs(x - cx) < w / 2 + 0.02 && Math.abs(z - cz) < d / 2 + 0.02) h = Math.max(h, cy + hh + 0.025);
    return h;
  };
  const NX = 40,
    NZ = 26,
    X0 = -1.25,
    X1 = 1.05,
    Z0 = -0.72,
    Z1 = 0.72;
  const sx = (X1 - X0) / NX,
    sz = (Z1 - Z0) / NZ;
  const base = [];
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) base.push(support(X0 + i * sx, Z0 + j * sz));
  const height = [];
  const ph = r() * 10;
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const x = X0 + i * sx,
        z = Z0 + j * sz;
      let h = 0;
      for (let jj = 0; jj <= NZ; jj++)
        for (let ii = 0; ii <= NX; ii++) {
          const b = base[jj * (NX + 1) + ii];
          if (!b) continue;
          h = Math.max(h, b - 2.1 * Math.hypot((ii - i) * sx, (jj - j) * sz));
        }
      const hang = 1 - Math.min(1, h / 1.2);
      const fold = 0.045 * Math.sin(x * 13 + ph + Math.sin(z * 5) * 2) * hang + 0.02 * Math.sin(z * 17 + x * 3);
      height.push(h > 0.02 ? Math.max(0.025, h + fold) : 0);
    }
  const row = (j) =>
    Array.from({ length: NX + 1 }, (_, i) => [X0 + i * sx, height[j * (NX + 1) + i] || 0.02, Z0 + j * sz]);
  // Tylko pola pokryte materiałem: komórki, gdzie wszystkie narożniki leżą nad dnem.
  for (let j = 0; j < NZ; j++) {
    const a = row(j),
      b = row(j + 1);
    for (let i = 0; i < NX; i++) {
      const hs = [height[j * (NX + 1) + i], height[j * (NX + 1) + i + 1], height[(j + 1) * (NX + 1) + i], height[(j + 1) * (NX + 1) + i + 1]];
      if (hs.some((h) => !h)) continue;
      k.quad(TARP, a[i], b[i], b[i + 1], a[i + 1]);
      k.quad(TARP, a[i + 1], b[i + 1], b[i], a[i]);
    }
  }
  // Linki mocujące do szpilek w żwirze.
  for (const x of [-0.75, 0.55]) {
    droop(k, TR, [x, 0.75, 0.62], [x + 0.15, 0.02, 1.3], 0.04, 0.007);
    droop(k, TR, [x, 0.75, -0.62], [x - 0.15, 0.02, -1.3], 0.04, 0.007);
    for (const sz of [-1, 1]) k.cyl(MT, x + sz * 0.15, 0.06, sz * 1.3, 0.012, 0.14, {}, 5);
  }
}

function caseStack(k, seed) {
  const r = rngOf(seed);
  // Twarde walizki sprzętowe i skrzynki amunicyjne.
  const items = [
    [-0.5, 0, 0, 1.0, 0.42, 0.6, BLK],
    [0.55, 0, 0.05, 0.8, 0.5, 0.55, PA],
    [-0.45, 0.42, 0.02, 0.85, 0.36, 0.55, BLK],
    [0.5, 0.5, 0.0, 0.6, 0.3, 0.42, GD],
    [-0.5, 0.78, 0.05, 0.55, 0.3, 0.4, PA],
  ];
  for (const [x, y, z, w, h, d, m] of items) {
    const ry = (r() - 0.5) * 0.2;
    k.box(m, x, y + h / 2, z, w, h, d, { ry });
    k.box(MT, x, y + h * 0.8, z + d / 2 + 0.006, w * 0.9, 0.03, 0.012, { ry });
    for (const t of [-0.3, 0.3]) k.box(HV, x + t * w, y + h * 0.62, z + d / 2 + 0.012, 0.06, 0.08, 0.02, { ry });
  }
  k.cyl(HV, 0.95, 0.3, 0.6, 0.18, 0.6, {}, 12);
  k.cyl(MT, 0.95, 0.61, 0.6, 0.05, 0.04, {}, 8);
}

function workLamp(k, seed, twin = true) {
  // Statyw, maszt, poprzeczka z naświetlaczami skierowanymi w +Z i lekko w dół.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    tube(k, HV, [[Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55], [0, 0.75, 0]], 0.02);
    k.cyl(RB, Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55, 0.04, 0.04, {}, 8);
  }
  k.cyl(MT, 0, 1.35, 0, 0.03, 1.3, {}, 8);
  k.cyl(MT, 0, 1.0, 0, 0.04, 0.12, {}, 8);
  const heads = twin ? [-0.32, 0.32] : [0];
  k.box(MT, 0, 2.0, 0, twin ? 0.9 : 0.2, 0.04, 0.04);
  for (const x of heads) {
    k.box(DK, x, 2.0, 0.02, 0.34, 0.26, 0.14, { rx: 0.35 });
    for (let f = 0; f < 4; f++) k.box(DK, x - 0.12 + f * 0.08, 2.03, -0.06, 0.012, 0.22, 0.06, { rx: 0.35 });
    k.box(NW, x, 1.975, 0.095, 0.29, 0.21, 0.01, { rx: 0.35 });
    k.box(MT, x, 1.83, 0.0, 0.02, 0.3, 0.02);
  }
  droop(k, CB, [0, 1.95, -0.06], [0.1, 0.03, -0.9], 0.4, 0.014);
  tube(k, CB, [[0.1, 0.03, -0.9], [0.4, 0.02, -1.6], [0.3, 0.02, -2.3]], 0.014);
}

function grateDeck(k) {
  // Pomost 6 × 3 m, wys. 0,32: rama z ceowników, krata, nóżki na stopkach, stopień od przodu.
  const W = 6,
    D = 3,
    H = 0.32;
  k.span(GRATE, -W / 2, W / 2, H - 0.03, H, -D / 2, D / 2);
  for (const z of [-D / 2, D / 2]) k.span(MT, -W / 2, W / 2, H - 0.12, H - 0.008, z - 0.04, z + 0.04);
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) k.span(MT, x - 0.04, x + 0.04, H - 0.12, H - 0.008, -D / 2, D / 2);
  for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1])
    for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) {
      k.span(MT, x - 0.04, x + 0.04, 0, H - 0.12, z - 0.04, z + 0.04);
      k.span(DK, x - 0.1, x + 0.1, 0, 0.02, z - 0.1, z + 0.1);
    }
  k.span(GRATE, -0.8, 0.8, 0.13, 0.16, D / 2, D / 2 + 0.35);
  for (const x of [-0.8, 0.8]) k.span(MT, x - 0.03, x + 0.03, 0, 0.16, D / 2, D / 2 + 0.35);
  k.span(HV, -W / 2, W / 2, H - 0.005, H + 0.006, D / 2 - 0.06, D / 2 - 0.02);
  // Taśma LED pod krawędzią pomostu (front i boki).
  k.span(AMB, -W / 2, W / 2, H - 0.11, H - 0.08, D / 2 + 0.04, D / 2 + 0.055);
  for (const sx of [-1, 1]) k.span(AMB, sx * (W / 2 + 0.04) - 0.0075, sx * (W / 2 + 0.04) + 0.0075, H - 0.11, H - 0.08, -D / 2, D / 2);
}

/** Paleta 1,2 × 1,0 m (wys. 0,144): trzy płozy z klocków, deski na wierzchu. */
function pallet(k, seed) {
  const r = rngOf(seed);
  for (const z of [-0.42, 0, 0.42]) {
    k.span(WD, -0.6, 0.6, 0.0, 0.022, z - 0.05, z + 0.05);
    for (const x of [-0.52, 0, 0.52]) k.span(WD, x - 0.06, x + 0.06, 0.022, 0.12, z - 0.05, z + 0.05);
  }
  for (let i = 0; i < 7; i++) {
    const x = -0.53 + i * 0.177;
    k.box(r() < 0.25 ? RU : WD, x, 0.132, 0, 0.13, 0.022, 1.0, { ry: (r() - 0.5) * 0.02 });
  }
}

/** Kładka z desek na żwirze 2,4 × 0,7 m: dwie legary, deski z przerwami, jedna pęknięta. */
function duckboard(k, seed) {
  const r = rngOf(seed);
  for (const z of [-0.26, 0.26]) k.span(WD, -1.2, 1.2, 0, 0.04, z - 0.04, z + 0.04);
  for (let i = 0; i < 14; i++) {
    const x = -1.12 + i * 0.172;
    if (r() < 0.06) continue;
    k.box(WD, x, 0.052, (r() - 0.5) * 0.03, 0.158, 0.024, 0.7, { ry: (r() - 0.5) * 0.03 });
  }
}

/** Namiot polowy (przód +Z, otwarty): plandeka na stelażu, w środku materac i latarnia, odciągi do szpilek. */
function tent(k) {
  const W = 1.15,
    L = 1.3,
    H = 1.65;
  const ridge = (z) => [0, H, z],
    left = (z) => [-W, 0.02, z],
    right = (z) => [W, 0.02, z];
  // Połacie z lekkim zwisem (dwa pasy na stronę), obie strony widoczne.
  const sag = (a, b, t) => [a[0] + (b[0] - a[0]) * t + (a[0] < 0 || b[0] < 0 ? 0.05 : -0.05) * Math.sin(Math.PI * t), a[1] + (b[1] - a[1]) * t - 0.04 * Math.sin(Math.PI * t), a[2]];
  for (const side of [left, right])
    for (let i = 0; i < 6; i++) {
      const z0 = -L + (2 * L * i) / 6,
        z1 = -L + (2 * L * (i + 1)) / 6;
      for (let j = 0; j < 3; j++) {
        const a = sag(ridge(z0), side(z0), j / 3),
          b = sag(ridge(z0), side(z0), (j + 1) / 3),
          c = sag(ridge(z1), side(z1), (j + 1) / 3),
          d = sag(ridge(z1), side(z1), j / 3);
        k.quad(TARP, a, b, c, d);
        k.quad(TARP, d, c, b, a);
      }
    }
  // Tył zamknięty, przód: dwie odchylone poły.
  k.quad(TARP, ridge(-L), left(-L), [0, 0.02, -L], ridge(-L));
  k.quad(TARP, ridge(-L), [0, 0.02, -L], right(-L), ridge(-L));
  k.quad(TARP, ridge(-L), right(-L), [0, 0.02, -L], ridge(-L));
  k.quad(TARP, ridge(-L), [0, 0.02, -L], left(-L), ridge(-L));
  for (const sx of [-1, 1]) {
    const a = ridge(L),
      b = [sx * W, 0.02, L],
      c = [sx * (W + 0.15), 0.02, L + 0.35];
    k.quad(TARP, a, b, c, [sx * 0.25, H * 0.8, L + 0.1]);
    k.quad(TARP, [sx * 0.25, H * 0.8, L + 0.1], c, b, a);
  }
  // Stelaż: kalenica i maszty.
  k.cyl(MT, 0, H + 0.01, 0, 0.018, 2 * L + 0.2, { rx: Math.PI / 2 }, 6);
  for (const z of [-L, L]) k.cyl(MT, 0, H / 2, z, 0.02, H, {}, 6);
  // Wnętrze: podłoga, materac, śpiwór, skrzynka, latarnia pod kalenicą (świeci przez otwarte poły).
  k.span(PA, -W + 0.15, W - 0.15, 0.01, 0.025, -L + 0.05, L - 0.05);
  k.span(FB, -0.85, 0.15, 0.025, 0.12, -1.1, 0.8);
  k.box(PA, -0.4, 0.15, -0.2, 0.75, 0.07, 1.3, { ry: 0.05 });
  crateBox(k, 0.62, 0.025, -0.6, 0.45, 0.38, 0.4, WD);
  k.cyl(CB, 0, H - 0.15, 0.3, 0.005, 0.3, {}, 4);
  k.cyl(MT, 0, H - 0.32, 0.3, 0.07, 0.04, {}, 10);
  k.cyl(AMB, 0, H - 0.44, 0.3, 0.065, 0.2, {}, 12);
  k.cyl(NW, 0, H - 0.44, 0.3, 0.035, 0.12, {}, 8);
  k.cyl(MT, 0, H - 0.56, 0.3, 0.07, 0.04, {}, 10);
  k.cyl(AMB, 0.62, 0.48, -0.6, 0.04, 0.12, {}, 8);
  // Odciągi.
  for (const sx of [-1, 1])
    for (const z of [-L + 0.2, L - 0.2]) {
      droop(k, TR, [sx * W * 0.55, H * 0.55, z], [sx * (W + 0.7), 0.02, z], 0.05, 0.006);
      k.cyl(MT, sx * (W + 0.7), 0.06, z, 0.012, 0.14, {}, 5);
    }
}

/** Wiązki kabli z agregatu (świat): do pomostu i za szafy serwerowe. */
export const BUNDLES = {
  cave_cable_bundle_a: [[5.75, 0, -15.05], [5.0, 0, -14.7], [4.2, 0, -14.45], [3.4, 0, -14.4], [3.08, 0.1, -14.45], [3.0, 0.33, -14.5], [2.5, 0.34, -14.6]],
  cave_cable_bundle_b: [[5.95, 0, -15.95], [5.3, 0, -16.7], [4.6, 0, -17.6], [3.3, 0, -18.05], [2.0, 0, -18.05], [0.6, 0, -18.0], [-1.6, 0, -18.0]],
};
function cableBundle(k, path, seed) {
  const r = rngOf(seed);
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay, az] = path[i],
      [bx, by, bz] = path[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az, by - ay) / 0.35));
    for (let t = 0; t < n; t++) pts.push([ax + ((bx - ax) * t) / n, ay + ((by - ay) * t) / n, az + ((bz - az) * t) / n]);
  }
  pts.push(path[path.length - 1]);
  const offsets = [[-0.07, 0.035, 0.034], [0, 0.035, 0.034], [0.07, 0.035, 0.034], [-0.035, 0.09, 0.026], [0.035, 0.09, 0.026]];
  offsets.forEach(([o, y, rr], n) => {
    const ph = r() * 6;
    const line = pts.map(([x, py, z], i) => {
      const [nx, , nz] = pts[Math.min(pts.length - 1, i + 1)],
        [px, , pz] = pts[Math.max(0, i - 1)];
      const tx = nx - px,
        tz = nz - pz,
        tl = Math.hypot(tx, tz) || 1;
      const off = o + 0.01 * Math.sin(i * 0.9 + ph);
      return [x - (tz / tl) * off, py + y - 0.012, z + (tx / tl) * off];
    });
    tube(k, n === 4 ? HV : CBL, line, rr, 6);
  });
  // Opaski co ok. 1,2 m.
  for (let i = 2; i < pts.length - 1; i += 4) {
    const [x, y, z] = pts[i],
      [nx, , nz] = pts[i + 1];
    k.box(DK, x, y + 0.06, z, 0.22, 0.13, 0.04, { ry: Math.atan2(nx - x, nz - z) });
  }
}

/** Wiązka kabli leżąca na dnie wzdłuż łuku (długość `len`, od x = −len/2 do len/2). */
function cableRun(k, seed, len) {
  const r = rngOf(seed);
  const colors = [CB, CB, CB, HV, RB];
  for (let n = 0; n < 5; n++) {
    const pts = [];
    const off = (n - 2) * 0.045;
    const ph = r() * 6;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const x = (t - 0.5) * len;
      const z = Math.sin(t * Math.PI * 1.4 + ph * 0.1) * 0.35 + off + Math.sin(t * 9 + ph) * 0.04;
      pts.push([x, 0.02 + (n % 2) * 0.012, z]);
    }
    tube(k, colors[n], pts, n === 0 ? 0.022 : 0.012);
  }
  // Osłona przejazdowa (mostek kablowy) na środku.
  k.prism(HV, [[-0.3, 0], [0.3, 0], [0.22, 0.07], [-0.22, 0.07]], -0.25 + Math.sin(0.7 * Math.PI + 0) * 0.35, 0.25 + Math.sin(0.7 * Math.PI) * 0.35);
}

function generator(k) {
  // Agregat na płozach: obudowa, kratki, panel, wydech w górę.
  k.span(MT, -1.0, 1.0, 0, 0.1, -0.5, 0.5);
  k.span(PA, -0.95, 0.95, 0.1, 1.05, -0.45, 0.45);
  for (let i = 0; i < 6; i++) k.span(DK, -0.85 + i * 0.12, -0.78 + i * 0.12, 0.35, 0.85, 0.451, 0.46);
  k.span(DK, 0.35, 0.85, 0.45, 0.85, 0.45, 0.47);
  k.box(AMB, 0.5, 0.75, 0.472, 0.08, 0.04, 0.004);
  k.box(GRN, 0.66, 0.75, 0.472, 0.04, 0.04, 0.004);
  k.span(HV, -0.956, 0.956, 1.0, 1.056, -0.456, 0.456);
  tube(k, RU, [[0.7, 1.05, -0.2], [0.7, 1.6, -0.2], [0.75, 1.9, -0.55]], 0.06, 10);
  for (const x of [-0.3, 0.1]) k.span(RB, x, x + 0.25, 1.05, 1.1, -0.1, 0.1);
  // Kanistry.
  for (const [x, z] of [[-1.35, 0.1], [-1.35, -0.32]]) {
    k.span(HV, x - 0.1, x + 0.1, 0, 0.45, z - 0.17, z + 0.17);
    k.span(DK, x - 0.03, x + 0.03, 0.45, 0.5, z - 0.08, z + 0.08);
  }
}

function cot(k) {
  // Polowe łóżko, śpiwór, poduszka, skrzynka z lampką i kubkiem.
  for (const sx of [-1, 1]) {
    k.box(MT, sx * 0.92, 0.38, 0, 0.03, 0.03, 0.72);
    for (const sz of [-0.33, 0.33]) tube(k, MT, [[sx * 0.85, 0.02, sz], [sx * 0.95, 0.38, sz]], 0.012);
  }
  for (const sz of [-1, 1]) k.box(MT, 0, 0.38, sz * 0.35, 1.9, 0.03, 0.03);
  k.box(FB, 0, 0.4, 0, 1.86, 0.02, 0.66);
  k.box(PA, 0.15, 0.47, 0.02, 1.45, 0.12, 0.6, { rz: 0.02 });
  k.box(FB, -0.75, 0.48, 0, 0.32, 0.1, 0.48, { ry: 0.1 });
  crateBox(k, 1.35, 0, 0.1, 0.5, 0.45, 0.42, WD);
  k.cyl(MT, 1.35, 0.5, 0.1, 0.06, 0.03, {}, 10);
  k.cyl(AMB, 1.35, 0.6, 0.1, 0.045, 0.16, {}, 10);
  k.cyl(MT, 1.35, 0.7, 0.1, 0.05, 0.03, {}, 10);
  k.cyl(PL, 1.22, 0.5, 0.0, 0.035, 0.09, {}, 8);
}

function workbench(k, seed) {
  const r = rngOf(seed);
  // Ciężki stół warsztatowy: blat, półka dolna, imadło, narzędzia, rozebrany dron.
  k.span(WD, -1.0, 1.0, 0.86, 0.92, -0.4, 0.4);
  k.span(MT, -0.98, 0.98, 0.2, 0.24, -0.38, 0.38);
  for (const sx of [-0.95, 0.95]) for (const sz of [-0.35, 0.35]) k.span(MT, sx - 0.03, sx + 0.03, 0, 0.86, sz - 0.03, sz + 0.03);
  k.span(DK, 0.6, 0.85, 0.92, 1.0, -0.1, 0.12);
  k.span(MT, 0.62, 0.83, 1.0, 1.06, -0.05, 0.08);
  for (let i = 0; i < 7; i++) k.box(r() < 0.5 ? HV : MT, -0.8 + r() * 1.2, 0.93, -0.3 + r() * 0.6, 0.18 + r() * 0.12, 0.02, 0.03, { ry: r() * 3 });
  // Dron: korpus i ramiona.
  k.span(DK, -0.2, 0.15, 0.92, 1.0, -0.12, 0.14);
  for (const a of [0.7, 2.4, 3.9, 5.5]) tube(k, MT, [[-0.02, 0.96, 0.01], [-0.02 + Math.cos(a) * 0.3, 0.97, 0.01 + Math.sin(a) * 0.3]], 0.012);
  k.box(GRN, -0.02, 1.0, 0.145, 0.06, 0.012, 0.004);
  // Skrzynki z częściami na półce.
  for (let i = 0; i < 4; i++) k.span(i % 2 ? PL : HV, -0.9 + i * 0.45, -0.55 + i * 0.45, 0.24, 0.44, -0.3, 0.2);
  // Lampka warsztatowa na wysięgniku.
  tube(k, MT, [[-0.85, 0.92, -0.3], [-0.85, 1.4, -0.25], [-0.55, 1.55, -0.05]], 0.012);
  k.cyl(DK, -0.52, 1.5, 0.0, 0.06, 0.1, { rx: 0.7 }, 10);
  k.cyl(NW, -0.5, 1.46, 0.03, 0.05, 0.01, { rx: 0.7 }, 10);
}

function powerBox(k) {
  // Rozdzielnica na stojaku z kablami w trzech kierunkach.
  k.span(MT, -0.04, 0.04, 0, 1.0, -0.04, 0.04);
  k.span(DK, -0.35, 0.35, 0.0, 0.04, -0.3, 0.3);
  k.span(GD, -0.3, 0.3, 0.7, 1.3, -0.12, 0.12);
  k.span(HV, -0.306, 0.306, 1.26, 1.306, -0.126, 0.126);
  k.box(AMB, -0.15, 1.18, 0.125, 0.04, 0.04, 0.004);
  k.box(GRN, -0.05, 1.18, 0.125, 0.04, 0.04, 0.004);
  for (const [dx, dz] of [[-1.3, 0.3], [1.2, -0.6], [0.2, 1.4]]) droop(k, CB, [dx * 0.1, 0.72, 0], [dx, 0.02, dz], 0.15, 0.016);
}

function hatchFrame(k) {
  // Rama grodzi w tunelu i stalowe skrzydło przed drzwiami pokoju (otwór 3,4 × 3,2). Przód (+Z) patrzy do komory.
  for (const sx of [-1, 1]) {
    k.span(MT, sx * 1.72, sx * 2.1, 0, 3.6, -0.35, 0.35);
    k.span(HV, sx * 1.72, sx * 1.8, 0.2, 3.2, 0.35, 0.37);
    for (let i = 0; i < 4; i++) k.cyl(TR, sx * 1.95, 0.5 + i * 0.85, 0.36, 0.04, 0.04, { rx: Math.PI / 2 }, 8);
    k.span(DK, sx * 2.1, sx * 2.6, 0.2, 3.2, -0.2, 0.2);
  }
  k.span(MT, -2.1, 2.1, 3.2, 3.75, -0.35, 0.35);
  k.span(HV, -1.72, 1.72, 3.2, 3.26, 0.35, 0.37);
  // Skrzydło: blacha z żebrami, pas ostrzegawczy, koło zamka, zawiasy.
  k.span(GD, -1.72, 1.72, 0, 3.2, 0.3, 0.36);
  for (const y of [0.55, 1.6, 2.65]) k.span(MT, -1.6, 1.6, y - 0.07, y + 0.07, 0.36, 0.42);
  for (const x of [-1.1, 1.1]) k.span(MT, x - 0.06, x + 0.06, 0.1, 3.1, 0.36, 0.41);
  k.span(HV, -1.72, 1.72, 0.05, 0.22, 0.36, 0.38);
  k.cyl(MT, 0, 1.6, 0.47, 0.32, 0.04, { rx: Math.PI / 2 }, 18);
  k.cyl(DK, 0, 1.6, 0.45, 0.08, 0.1, { rx: Math.PI / 2 }, 10);
  for (let i = 0; i < 4; i++) k.box(MT, 0, 1.6, 0.47, 0.6, 0.035, 0.035, { rz: (i * Math.PI) / 4 });
  for (const y of [0.6, 2.6]) k.cyl(DK, 1.66, y, 0.42, 0.06, 0.4, {}, 10);
  k.box(AMB, 0, 3.5, 0.37, 0.5, 0.1, 0.01);
  for (let i = 0; i < 3; i++) droop(k, CB, [-1.6 + i * 0.2, 3.6, 0.36], [-1.0 + i * 0.25, 3.6, 0.36], 0.25, 0.015);
}

/** Słup treningowy szermierza: pień owinięty liną, poprzeczki „ramion”, nacięcia, opona u podstawy. */
function trainingPost(k, seed) {
  const r = rngOf(seed);
  k.cyl(RB, 0, 0.12, 0, 0.42, 0.24, {}, 16);
  k.cyl(DK, 0, 0.12, 0, 0.22, 0.25, {}, 12);
  k.cyl(WD, 0, 1.0, 0, 0.13, 2.0, {}, 10);
  for (let i = 0; i < 9; i++) k.cyl(TR, 0, 0.7 + i * 0.09, 0, 0.142, 0.05, { rz: (r() - 0.5) * 0.15 }, 10);
  for (const [y, a] of [[1.45, 0.3], [1.15, 1.9]]) k.box(WD, 0, y, 0, 0.9, 0.08, 0.08, { ry: a });
  // Nacięcia po ostrzu: jasne szramy na pniu.
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2,
      y = 1.25 + r() * 0.6;
    k.box(NW === 'neon_white' ? 'trim' : TR, Math.cos(a) * 0.13, y, Math.sin(a) * 0.13, 0.012, 0.18, 0.05, { ry: -a, rz: 0.6 + r() * 0.4 });
  }
  k.cyl(MT, 0, 2.02, 0, 0.15, 0.04, {}, 10);
}

/** Stalowa odrzwia tunelu (wzmocnienie stropu): słupy z dwuteowników, zastrzały, belka, klatkowa lampa. */
function tunnelArch(k) {
  const H = 3.7,
    X = 3.2;
  for (const sx of [-1, 1]) {
    const x = sx * X;
    k.span(MT, x - 0.11, x + 0.11, 0, H, -0.02, 0.02);
    for (const dz of [-0.09, 0.09]) k.span(MT, x - 0.11, x + 0.11, 0, H, dz - 0.012, dz + 0.012);
    k.span(DK, x - 0.2, x + 0.2, 0, 0.04, -0.15, 0.15);
    tube(k, MT, [[x - sx * 0.05, H - 0.9, 0], [x - sx * 0.9, H - 0.08, 0]], 0.045, 6);
    k.span(HV, x - 0.115, x + 0.115, 0.9, 1.3, -0.1, 0.1);
  }
  k.span(MT, -X - 0.12, X + 0.12, H - 0.02, H + 0.22, -0.1, 0.1);
  for (let i = 0; i < 6; i++) k.span(i % 2 ? HV : DK, -1.5 + i * 0.5, -1.0 + i * 0.5, H - 0.04, H + 0.0, 0.1, 0.11);
  // Lampa w koszu pod belką.
  k.cyl(DK, 0.6, H - 0.12, 0, 0.1, 0.14, {}, 10);
  k.cyl(AMB, 0.6, H - 0.24, 0, 0.07, 0.12, {}, 10);
  for (let i = 0; i < 4; i++) k.box(MT, 0.6 + Math.cos((i * Math.PI) / 2) * 0.085, H - 0.25, Math.sin((i * Math.PI) / 2) * 0.085, 0.012, 0.16, 0.012);
  droop(k, CB, [0.5, H - 0.05, 0.11], [X - 0.2, H - 0.3, 0.12], 0.25, 0.012);
}

function barrels(k) {
  for (const [x, z, m] of [[0, 0, GD], [0.62, 0.1, RU], [0.3, -0.52, PA]]) {
    k.cyl(m, x, 0.45, z, 0.29, 0.9, {}, 16);
    for (const y of [0.2, 0.7]) k.cyl(MT, x, y, z, 0.3, 0.04, {}, 16);
    k.cyl(MT, x + 0.12, 0.91, z, 0.04, 0.02, {}, 8);
  }
  k.span(HV, -0.29, 0.29, 0.42, 0.5, 0.25, 0.3);
}

/** Kępa stalaktytów z kryształami, którą zrzuca trafienie (mechanizm): czubek na y = 0, podstawa na y = 4,2. */
function stalactiteDrop() {
  const TOP = 3.6;
  const fangs = [[0, 0, TOP, 0.85]];
  [[0.72, 2.6, 0.5], [0.78, 2.0, 0.45], [0.7, 2.9, 0.5], [0.8, 1.7, 0.42], [0.74, 2.3, 0.48]].forEach(([d, len, r], i) => {
    const a = (i / 5) * TAU + 0.3;
    fangs.push([Math.cos(a) * d, Math.sin(a) * d, len, r]);
  });
  const root = new Group();
  root.name = 'cave_stalactite_drop';
  const rock = merge(
    fangs.flatMap(([x, z, len, r], i) => {
      // Zaślepka przełomu: po upadku kępę widać też z góry.
      const cap = strip(new CircleGeometry(r * 1.06, 8).rotateX(-Math.PI / 2).translate(x, TOP + 0.58 + i * 0.003, z));
      cap.setAttribute(
        'color',
        new Float32BufferAttribute(new Float32Array(cap.attributes.position.count * 3).fill(0.62), 3),
      );
      return [strip(stalactite(x, z, TOP, len, r, 3.1 + i * 2.7)), cap];
    }),
  );
  root.add(new Mesh(bytesColor(rock), mat('cave_flowstone')));
  // Kryształy w szczelinach: znak, że kępa jest inna niż reszta sklepienia.
  for (const [id, shift] of [['neon_amber', 0], ['neon_violet', 1]]) {
    const parts = [];
    for (let i = shift; i < 6; i += 2) {
      const a = (i / 6) * TAU + 0.65;
      const g = new CylinderGeometry(0.004, 0.09, 0.8, 5).toNonIndexed();
      g.rotateX(Math.PI / 2 + 0.7);
      g.rotateY(Math.PI / 2 - a);
      g.translate(Math.cos(a) * 0.8, 2.3 + 0.16 * i, Math.sin(a) * 0.8);
      parts.push(strip(g));
    }
    root.add(new Mesh(merge(parts), mat(id)));
  }
  return root;
}

export const MODELS = {
  cave_shell: shell,
  cave_stalactite_drop: stalactiteDrop,
  cave_desk_rig: make('cave_desk_rig', deskRig),
  cave_comms_desk: make('cave_comms_desk', commsDesk),
  cave_monitor_wall: make('cave_monitor_wall', monitorWall),
  cave_server_rack_a: make('cave_server_rack_a', (k) => serverRack(k, 'rack-a')),
  cave_server_rack_b: make('cave_server_rack_b', (k) => serverRack(k, 'rack-b')),
  cave_crate_tarp: make('cave_crate_tarp', (k) => crateTarp(k, 'tarp')),
  cave_case_stack: make('cave_case_stack', (k) => caseStack(k, 'cases')),
  cave_work_lamp: make('cave_work_lamp', (k) => workLamp(k, 'lamp', true)),
  cave_work_lamp_single: make('cave_work_lamp_single', (k) => workLamp(k, 'lamp1', false)),
  cave_grate_deck: make('cave_grate_deck', grateDeck),
  cave_cable_run_a: make('cave_cable_run_a', (k) => cableRun(k, 'run-a', 7)),
  cave_cable_run_b: make('cave_cable_run_b', (k) => cableRun(k, 'run-b', 4.5)),
  cave_generator: make('cave_generator', generator),
  cave_pallet: make('cave_pallet', (k) => pallet(k, 'pallet')),
  cave_duckboard: make('cave_duckboard', (k) => duckboard(k, 'duck')),
  cave_tent: make('cave_tent', tent),
  ...Object.fromEntries(Object.entries(BUNDLES).map(([name, path]) => [name, make(name, (k) => cableBundle(k, path, name))])),
  cave_cot: make('cave_cot', cot),
  cave_workbench: make('cave_workbench', (k) => workbench(k, 'bench')),
  cave_power_box: make('cave_power_box', powerBox),
  cave_hatch_frame: make('cave_hatch_frame', hatchFrame),
  cave_barrels: make('cave_barrels', barrels),
  cave_training_post: make('cave_training_post', (k) => trainingPost(k, 'post')),
  cave_tunnel_arch: make('cave_tunnel_arch', tunnelArch),
  ...Object.fromEntries(Object.entries(MAIN_CABLES).map(([name, path]) => [name, make(name, (k) => mainCable(k, path, name))])),
  ...Object.fromEntries(
    LED_STRIPS.map((def, i) => {
      const name = `cave_led_strip_${'abc'[i]}`;
      return [name, make(name, (k) => ledStrip(k, def))];
    }),
  ),
  ...Object.fromEntries(
    STRINGS.map((def, i) => {
      const name = `cave_light_string_${'abcd'[i]}`;
      return [name, make(name, (k) => lightString(k, def))];
    }),
  ),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = process.argv.slice(2);
  await writeModels(
    Object.fromEntries(Object.entries(MODELS).filter(([n]) => !only.length || only.includes(n))),
  );
}
export { CAVE, kit };
