// Jaskinia boss6 (kryjówka Twina): wspólny układ i bryły skał dla generatora pokoju i modeli.
// Rzut: +z = południe (tunel wejściowy), −z = północ (baza Twina). Kąt `th = atan2(x, −z)`: 0 = północ, π/2 = wschód.
// Wszystko deterministyczne (seed), żeby kolizje z boss6.mjs pasowały do brył z _boss6Models.mjs.
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../lib/arena.mjs';

const TAU = Math.PI * 2;

/** Wymiary komory (m). Kolizja ściany biegnie `inset` przed stopą skały (piarg u podnóża jest poza zasięgiem). */
export const CAVE = {
  rx: 21.5,
  rz: 19,
  wallTop: 6.2,
  apex: 12.8,
  talus: 1.9,
  inset: 1.25,
  /** Tunel wejściowy na południu: półszerokość u wylotu (m), długość ponad obrys komory, wysokość stropu. */
  tunnel: { half: 2.6, length: 7, roof: 4.2 },
};

// --- Szum Perlina 3D (seed).
function makePerlin(seed) {
  const rng = createRng(seed);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a, b, t) => a + (b - a) * t;
  const grad = (h, x, y, z) => {
    const u = (h & 15) < 8 ? x : y;
    const v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  };
  return (x, y, z) => {
    const X = Math.floor(x) & 255,
      Y = Math.floor(y) & 255,
      Z = Math.floor(z) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);
    const u = fade(x),
      v = fade(y),
      w = fade(z);
    const A = perm[X] + Y,
      AA = perm[A] + Z,
      AB = perm[A + 1] + Z,
      B = perm[X + 1] + Y,
      BA = perm[B] + Z,
      BB = perm[B + 1] + Z;
    return lerp(
      lerp(
        lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
        lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u),
        v,
      ),
      lerp(
        lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
        lerp(
          grad(perm[AB + 1], x, y - 1, z - 1),
          grad(perm[BB + 1], x - 1, y - 1, z - 1),
          u,
        ),
        v,
      ),
      w,
    );
  };
}
export const noise = makePerlin('boss6-cave');
export function fbm(x, y, z, octaves = 4) {
  let sum = 0,
    amp = 1,
    f = 1,
    norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * f, y * f, z * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

const smooth = (a, b, t) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Udział tunelu (0..1) dla kąta (szerokość stała w metrach przy wylocie). */
export function tunnelWeight(th) {
  const d = Math.abs(wrap(th - Math.PI));
  const w = CAVE.tunnel.half / CAVE.rz;
  return 1 - smooth(w * 0.82, w * 1.32, d);
}

/** Promień stopy ściany komory w rzucie. */
export function planRadius(th) {
  const s = Math.sin(th),
    c = Math.cos(th);
  let r = 1 / Math.sqrt((s / CAVE.rx) ** 2 + (c / CAVE.rz) ** 2);
  const t = tunnelWeight(th);
  r *=
    1 +
    (1 - t) *
      (0.05 * Math.sin(3 * th + 1.3) +
        0.034 * Math.sin(5 * th + 0.4) +
        0.02 * Math.sin(8 * th + 2.1) +
        0.011 * Math.sin(13 * th + 0.7));
  return r + t * CAVE.tunnel.length;
}
/** Szerokość piargu u stopy ściany (w tunelu wąski, żeby przejście zostało szerokie). */
export const talusWidth = (th) => CAVE.talus * (1 - 0.72 * tunnelWeight(th));
/** Promień kolizji ściany (gracz nie wchodzi na piarg). */
export const collisionRadius = (th) =>
  planRadius(th) - talusWidth(th) * (CAVE.inset / CAVE.talus) - 0.1;
const wallTop = (th) =>
  CAVE.wallTop + (CAVE.tunnel.roof - CAVE.wallTop) * tunnelWeight(th);

/** Zagłębienia dna pod kałużami (środek, półosie, głębokość) — generator stawia tam tafle wody. */
export const POOLS = [
  { x: 6.6, z: -7.4, rx: 2.6, rz: 1.9, depth: 0.07, yaw: 0.4 },
  { x: -15.2, z: 6.2, rx: 2.0, rz: 1.5, depth: 0.06, yaw: -0.3 },
  { x: 12.8, z: 11.6, rx: 1.5, rz: 1.1, depth: 0.05, yaw: 0.9 },
  { x: -5.4, z: 13.4, rx: 1.4, rz: 1.0, depth: 0.05, yaw: 0.2 },
];
function poolDip(x, z) {
  let d = 0;
  for (const p of POOLS) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    const u = ((x - p.x) * c - (z - p.z) * s) / p.rx,
      v = ((x - p.x) * s + (z - p.z) * c) / p.rz;
    const q = Math.hypot(u, v);
    d = Math.max(d, p.depth * (1 - smooth(0.55, 1.05, q)));
  }
  return d;
}

/** Wysokość wizualnego dna (kolizja jest płaska, y = 0): drobne nierówności i niecki kałuż. */
export function floorY(x, z) {
  const ch = 0.035 * (1 - smooth(0.2, 0.9, channelDistance(x, z)));
  return 0.018 * fbm(x * 0.9, 0.3, z * 0.9, 3) - Math.max(poolDip(x, z), ch) + 0.004;
}

/** Strużka spływająca od kałuży pod szczeliną na zachód (płytkie, mokre koryto w dnie). */
export const CHANNEL = [
  [6.6, -7.4],
  [4.2, -5.6],
  [1.4, -2.2],
  [-1.6, 0.6],
  [-4.6, 2.4],
  [-8.2, 3.2],
  [-11.6, 5.0],
  [-15.2, 6.2],
];
/** Ubity szlak od tunelu do bazy (jaśniejszy żwir). */
export const TRAIL = [
  [0.4, 20],
  [1.6, 14],
  [2.8, 8],
  [2.6, 2],
  [1.2, -4],
  [0.4, -9],
  [0, -13.6],
];
function polylineDistance(line, x, z) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[i + 1];
    const dx = bx - ax,
      dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
/** Zacieki ku kałużom: wąskie, promieniste smugi wilgoci do ok. 4 m od brzegu niecki. */
function poolStreaks(x, z) {
  let best = 0;
  POOLS.forEach((p, i) => {
    const dx = x - p.x,
      dz = z - p.z;
    const d = Math.hypot(dx, dz);
    const edge = d - (p.rx + p.rz) / 2;
    if (edge > 4.5) return;
    const ang = Math.atan2(dz, dx);
    const streak = smooth(0.05, 0.3, fbm(Math.cos(ang) * 4 + i * 13, d * 0.18, Math.sin(ang) * 4, 3));
    best = Math.max(best, streak * (1 - smooth(0.5, 4.5, edge)));
  });
  return best;
}

/** Wstęga mokrego koryta strużki (osobna siatka nad dnem; materiał błyszczący). */
export function channelGeometry() {
  const pts = [];
  for (let i = 0; i < CHANNEL.length - 1; i++) {
    const [ax, az] = CHANNEL[i],
      [bx, bz] = CHANNEL[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
    for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  pts.push(CHANNEL[CHANNEL.length - 1]);
  const pos = [],
    col = [],
    idx = [];
  const ACROSS = 5;
  pts.forEach(([x, z], i) => {
    const [nx, nz] = pts[Math.min(pts.length - 1, i + 1)],
      [px, pz] = pts[Math.max(0, i - 1)];
    const tx = nx - px,
      tz = nz - pz,
      tl = Math.hypot(tx, tz) || 1;
    const ox = -tz / tl,
      oz = tx / tl;
    const t = i / (pts.length - 1);
    const w = (0.22 + 0.16 * fbm(x * 0.5, 4.4, z * 0.5, 2)) * Math.min(1, t * 8, (1 - t) * 8 + 0.3);
    const wob = 0.18 * fbm(x * 0.3, 6.1, z * 0.3, 2);
    for (let j = 0; j < ACROSS; j++) {
      const u = (j / (ACROSS - 1)) * 2 - 1;
      const px2 = x + ox * (u * w + wob),
        pz2 = z + oz * (u * w + wob);
      pos.push(px2, floorY(px2, pz2) + 0.006, pz2);
      const core = 1 - Math.abs(u);
      col.push(...mix3([0.42, 0.42, 0.44], [0.16, 0.17, 0.2], core));
    }
  });
  for (let i = 0; i < pts.length - 1; i++)
    for (let j = 0; j < ACROSS - 1; j++) {
      const a = i * ACROSS + j,
        b = a + 1,
        c = a + ACROSS,
        d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Normalne do góry: odwróć nawinięcie, jeśli wyszły w dół.
  if (g.attributes.normal.getY(0) < 0) return flip(g);
  return g;
}

const channelDistance = (x, z) => polylineDistance(CHANNEL, x, z) + 0.35 * fbm(x * 0.6, 9.1, z * 0.6, 2);

// --- Geometria: siatki indeksowane z gładkimi normalnymi.
function gridGeometry(points, cols, rows, closed = true, colors = null) {
  const pos = new Float32Array(points.length * 3);
  points.forEach((p, i) => pos.set(p, i * 3));
  const index = [];
  const nc = closed ? cols : cols - 1;
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < nc; c++) {
      const c2 = (c + 1) % cols;
      const a = r * cols + c,
        b = r * cols + c2,
        d = (r + 1) * cols + c,
        e = (r + 1) * cols + c2;
      index.push(a, d, b, b, d, e);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  if (colors) {
    const col = new Float32Array(colors.length * 3);
    colors.forEach((c, i) => col.set(c.map((x) => Math.min(1, Math.max(0, x))), i * 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
  }
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const flip = (g) => {
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.computeVertexNormals();
  return g;
};

const NTH = 420;
/** Pierścienie profilu ściany: [przesunięcie do środka od stopy (m), wysokość względna 0..1 ściany]. */
const WALL_PROFILE = [
  [-0.0, 0.0],
  [-0.1, 0.06],
  [-0.14, 0.13],
  [-0.08, 0.2],
  [0.0, 0.27],
  [0.06, 0.34],
  [0.04, 0.41],
  [0.0, 0.48],
  [0.05, 0.55],
  [0.14, 0.62],
  [0.26, 0.69],
  [0.42, 0.76],
  [0.62, 0.83],
  [0.88, 0.9],
  [1.18, 0.95],
  [1.5, 1.0],
];
const VAULT_RINGS = 34;

const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul3 = (a, k) => a.map((v) => v * k);
/** Barwy skały (mnożą kafel tekstury i `tint` materiału). */
const LIME = [0.86, 0.8, 0.72];
const COOL = [0.5, 0.54, 0.6];
const IRON = [0.86, 0.62, 0.44];
const CREAM = [1, 0.95, 0.84];
const WET = [0.36, 0.39, 0.43];

/** Barwa ściany w punkcie: wnęki ciemne, wypukłości jasne, zacieki, plamy żelaza, wilgoć przy dnie. */
function rockColor(x, y, z, cavity) {
  let c = mix3(LIME, COOL, smooth(-0.2, 0.5, fbm(x * 0.07, y * 0.1 + 4, z * 0.07, 2) + 0.15));
  const streak = smooth(0.12, 0.42, fbm(x * 0.9, y * 0.06, z * 0.9, 3));
  c = mix3(c, CREAM, streak * 0.55);
  const iron = smooth(0.18, 0.45, fbm(x * 0.21 + 9, y * 0.12, z * 0.21, 3));
  c = mix3(c, IRON, iron * 0.5);
  const damp = 1 - smooth(0.0, 2.2, y);
  c = mix3(c, WET, damp * 0.55);
  const ao = Math.min(1.05, Math.max(0.28, 0.86 - cavity * 0.95));
  return mul3(c, ao);
}

/** Dno: siatka biegunowa od środka do początku piargu, potem piarg do stopy ściany. */
export function floorGeometry() {
  const rings = [0, 0.02, 0.05, 0.09, 0.14, 0.19, 0.25, 0.31, 0.37, 0.43, 0.49, 0.55, 0.61, 0.67, 0.72, 0.77, 0.81, 0.85, 0.89, 0.92, 0.95, 0.975, 1];
  const talus = [0.08, 0.2, 0.34, 0.5, 0.66, 0.82, 1];
  const pts = [],
    cols = [];
  const floorColor = (x, z, y, edge) => {
    let c = mix3([0.78, 0.74, 0.68], [0.5, 0.5, 0.52], smooth(-0.25, 0.35, fbm(x * 0.16, 7.7, z * 0.16, 3)));
    c = mix3(c, [0.92, 0.86, 0.74], smooth(0.2, 0.45, fbm(x * 0.5, 3.3, z * 0.5, 2)) * 0.4);
    // Ubity szlak: jaśniejszy, równiejszy żwir.
    const trail = 1 - smooth(0.6, 1.6, polylineDistance(TRAIL, x, z) + 0.5 * fbm(x * 0.4, 2.2, z * 0.4, 2));
    c = mix3(c, [0.86, 0.8, 0.7], trail * 0.45);
    // Wilgoć: ciemne plamy, niecki kałuż, koryto strużki i pas przy ścianie.
    const channel = 1 - smooth(0.35, 1.8, channelDistance(x, z));
    const patches = smooth(0.0, 0.3, fbm(x * 0.11 + 5, 1.1, z * 0.11, 3));
    const wet = Math.max(patches, smooth(-0.01, -0.05, y), edge, channel, poolStreaks(x, z));
    c = mix3(c, [0.24, 0.25, 0.28], wet * 0.82);
    // Mokre plamy mają jaśniejszy osad na brzegu (zaschnięte obwódki).
    const rim = smooth(0.0, 0.08, fbm(x * 0.11 + 5, 1.1, z * 0.11, 3)) * (1 - patches);
    return mix3(c, [0.9, 0.85, 0.76], rim * 0.25);
  };
  for (const f of rings)
    for (let i = 0; i < NTH; i++) {
      const th = (i / NTH) * TAU;
      const r = (planRadius(th) - talusWidth(th)) * f;
      const x = Math.sin(th) * r,
        z = -Math.cos(th) * r;
      const y = floorY(x, z);
      pts.push([x, y, z]);
      cols.push(floorColor(x, z, y, smooth(0.8, 1, f) * 0.6));
    }
  for (const f of talus)
    for (let i = 0; i < NTH; i++) {
      const th = (i / NTH) * TAU;
      const R = planRadius(th),
        tw = talusWidth(th);
      const r = R - tw * (1 - f);
      const x = Math.sin(th) * r,
        z = -Math.cos(th) * r;
      // Piarg: wznosi się ku ścianie, grudkowaty.
      const lump = 0.3 * Math.max(0, fbm(x * 0.8, 1.7, z * 0.8, 3) + 0.25);
      const y = floorY(x, z) + (0.85 * f * f + lump * f) * (tw / CAVE.talus) - (f === 1 ? 0.3 : 0);
      pts.push([x, y, z]);
      const c = floorColor(x, z, 0, 0.6);
      cols.push(mul3(mix3(c, rockColor(x, y, z, 0.2), f), 0.85 - lump * 0.6));
    }
  return flip(gridGeometry(pts, NTH, rings.length + talus.length, true, cols));
}

/** Ściany i sklepienie: profil stopy → ściana → kopuła; przesunięcie wzdłuż normalnej szumem, żebrami i półkami. */
export function shellGeometry(withColors = true) {
  const pts = [],
    cols = [];
  const rows = [];
  for (const [inward, h] of WALL_PROFILE) rows.push({ kind: 'wall', inward, h });
  for (let j = 1; j <= VAULT_RINGS; j++) rows.push({ kind: 'vault', u: j / VAULT_RINGS });
  const topInward = WALL_PROFILE[WALL_PROFILE.length - 1][0];
  for (const row of rows)
    for (let i = 0; i < NTH; i++) {
      const th = (i / NTH) * TAU;
      const R = planRadius(th),
        top = wallTop(th);
      let r, y, phi;
      if (row.kind === 'wall') {
        r = R - row.inward;
        y = row.h * top - (row.h === 0 ? 0.35 : 0);
        phi = row.h > 0.62 ? ((row.h - 0.62) / 0.38) * 0.55 : 0;
      } else {
        const u = row.u;
        r = (R - topInward) * (1 - u);
        y = top + (CAVE.apex - top) * Math.pow(Math.sin((u * Math.PI) / 2), 0.78);
        phi = 0.55 + u * (Math.PI / 2 - 0.55);
      }
      const dx = Math.sin(th),
        dz = -Math.cos(th);
      let x = dx * r,
        z = dz * r;
      // Normalna na zewnątrz komory: pozioma w ścianie, pionowa w szczycie sklepienia.
      const nx = dx * Math.cos(phi),
        ny = Math.sin(phi),
        nz = dz * Math.cos(phi);
      const big = fbm(x * 0.09, y * 0.11, z * 0.09, 3);
      const mid = fbm(x * 0.3, y * 0.36, z * 0.3, 3);
      const fine = fbm(x * 1.3, y * 1.4, z * 1.3, 2);
      // Żebra i krawędzie spękań (szum grzbietowy) oraz półki warstw w ścianie.
      const ridge = Math.pow(1 - Math.abs(noise(x * 0.42 + 3, y * 0.3, z * 0.42)), 4);
      const wall = row.kind === 'wall' ? 1 - Math.min(1, phi * 1.6) : 0;
      const layer = y * 1.15 + 1.4 * fbm(x * 0.12, 5.5, z * 0.12, 2);
      const shelf = wall * 0.32 * (smooth(0.55, 0.9, layer - Math.floor(layer)) - 0.5);
      const flute = wall * 0.12 * Math.sin(th * 95 + 3 * fbm(x * 0.2, y * 0.15, z * 0.2, 2));
      let d = 1.7 * big + 0.6 * mid + 0.16 * fine - 0.45 * ridge + shelf + flute;
      // Przy dnie ściana nie wchodzi w pas kolizji; w tunelu skała gładsza.
      const tw = tunnelWeight(th);
      d *= 1 - 0.3 * tw;
      if (y < 3.5) d = Math.max(d, -0.3 - (y / 3.5) * 0.4);
      if (row.kind === 'vault' && row.u > 0.92) d *= (1 - row.u) / 0.08;
      x += nx * d;
      y += ny * d;
      z += nz * d;
      pts.push([x, y, z]);
      if (withColors) cols.push(rockColor(x, y, z, 0.9 * mid + 0.35 * big + 0.25 * fine - 0.35 * ridge));
    }
  return flip(gridGeometry(pts, NTH, rows.length, true, withColors ? cols : null));
}

const _ray = new Raycaster();
let _vault;
/** Wysokość sklepienia nad punktem (promień w górę na siatce ściany i kopuły). */
export function ceilingY(x, z) {
  if (!_vault) _vault = new Mesh(shellGeometry(false), new MeshBasicMaterial({ side: DoubleSide }));
  _ray.set(new Vector3(x, 0.5, z), new Vector3(0, 1, 0));
  _ray.far = 40;
  const hit = _ray.intersectObject(_vault, false)[0];
  return hit ? hit.point.y : CAVE.apex;
}

/** Punkt ściany na wysokości `y` w kierunku `th` od środka komory (promień poziomy). */
export function wallPoint(th, y) {
  ceilingY(0, 0);
  _ray.set(new Vector3(0, y, 0), new Vector3(Math.sin(th), 0, -Math.cos(th)));
  _ray.far = 60;
  const hit = _ray.intersectObject(_vault, false)[0];
  return hit ? [hit.point.x, y, hit.point.z] : null;
}

// --- Nacieki i głazy (siatki obrotowe z szumem).
/**
 * Bryła obrotowa: `profile(u)` → promień dla u ∈ [0, 1] od y0 do y1; szum zaburza przekrój.
 * `shade(u, a)` → barwa wierzchołka.
 */
export function lathe({ x, z, y0, y1, profile, sides = 10, rows = 14, seed = 0, wobble = 0.18, lean = [0, 0], shade }) {
  const pts = [],
    cols = [];
  for (let r = 0; r <= rows; r++) {
    const u = r / rows;
    const y = y0 + (y1 - y0) * u;
    const base = profile(u);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      const w = noise(Math.cos(a) * 1.3 + seed, y * 0.9, Math.sin(a) * 1.3 + seed * 1.7);
      const n = 1 + wobble * w;
      const rr = Math.max(0.004, base * n);
      pts.push([x + Math.cos(a) * rr + lean[0] * u * u, y, z + Math.sin(a) * rr + lean[1] * u * u]);
      cols.push(shade ? shade(u, a, w, y) : [1, 1, 1]);
    }
  }
  return gridGeometry(pts, sides, rows + 1, true, cols);
}

const flowShade = (seed, wetTip) => (u, a, w, y) => {
  const band = 0.5 + 0.5 * Math.sin(y * 7 + seed);
  let c = mix3([0.95, 0.9, 0.8], [0.72, 0.66, 0.58], band * 0.5 + 0.2 * w);
  const tip = wetTip ? smooth(0.7, 0.0, u) : smooth(0.4, 1, u);
  c = mix3(c, [1, 0.98, 0.92], tip * 0.35);
  // Stopa przy dnie ciemniejsza i mokra.
  c = mix3(c, WET, (1 - smooth(0, 0.8, y)) * 0.6);
  return mul3(c, 0.82 + 0.18 * w);
};

/** Stalaktyt zwisający z `top` w dół o `len`. */
export function stalactite(x, z, top, len, r0, seed) {
  return lathe({
    x,
    z,
    y0: top - len,
    y1: top + 0.6,
    rows: 10,
    sides: 8,
    seed,
    wobble: 0.22,
    shade: (u, a, w, y) => mix3(flowShade(seed, true)(u, a, w, y), rockColor(x, y, z, 0.3), smooth(0.6, 1, u)),
    profile: (u) => {
      const t = Math.min(1, u * ((len + 0.6) / len));
      return r0 * (0.05 + 0.95 * Math.pow(t, 1.55)) * (1 + 0.1 * Math.sin(u * 17 + seed));
    },
  });
}

/** Stalagmit od dna (y = −0.25) do wysokości `h`. */
export function stalagmite(x, z, h, r0, seed, lean = [0, 0]) {
  return lathe({
    x,
    z,
    y0: -0.25,
    y1: h,
    rows: Math.max(10, Math.round(h * 7)),
    sides: 14,
    seed,
    wobble: 0.2,
    lean,
    shade: flowShade(seed, false),
    profile: (u) =>
      r0 * (0.06 + 0.94 * Math.pow(1 - u, 1.25)) * (1 + 0.13 * Math.sin(u * 22 + seed) + 0.35 * Math.exp(-u * 9)),
  });
}

/** Kolumna od dna do sklepienia: szeroka stopa, przewężenie, rozlany kołnierz pod stropem. */
export function column(x, z, rBase, rMid, seed) {
  const top = ceilingY(x, z) + 1.2;
  return lathe({
    x,
    z,
    y0: -0.3,
    y1: top,
    rows: 48,
    sides: 20,
    seed,
    wobble: 0.2,
    shade: (u, a, w, y) => {
      const c = flowShade(seed, false)(u, a, w, y);
      // Pionowe zacieki na trzonie.
      const drip = smooth(0.1, 0.5, noise(Math.cos(a) * 3 + seed, y * 0.15, Math.sin(a) * 3));
      return mix3(c, [0.6, 0.55, 0.5], drip * 0.45);
    },
    profile: (u) => {
      const yy = -0.3 + (top + 0.3) * u;
      const foot = (rBase - rMid) * Math.exp(-yy * 1.1);
      const head = rBase * 1.25 * Math.exp(-(top - yy) * 0.75);
      return rMid + foot + head + 0.12 * rMid * Math.sin(yy * 3.3 + seed) + 0.08 * Math.sin(yy * 9 + seed * 2);
    },
  });
}

/** Głaz: zdeformowana kula, spłaszczona, zatopiona w dnie. */
export function boulder(x, z, sx, sy, sz, yaw, seed, rows = 14, sides = 22) {
  const pts = [],
    cols = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const phi = -Math.PI / 2 + v * Math.PI;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      let px = Math.cos(phi) * Math.cos(a),
        py = Math.sin(phi),
        pz = Math.cos(phi) * Math.sin(a);
      const m = fbm(px * 1.1 + seed, py * 1.1, pz * 1.1 - seed, 3);
      const n = 1 + 0.32 * m;
      // Płaskie ścięcia (spękany wapień).
      const cut = Math.min(1, 0.86 / Math.max(0.01, Math.abs(px * 0.7 + pz * 0.5 + py * 0.3)));
      const k = n * (0.82 + 0.18 * cut);
      px *= sx * k;
      py *= sy * k;
      pz *= sz * k;
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const wx = x + px * c + pz * s,
        wy = Math.max(-0.4, py + sy * 0.55),
        wz = z - px * s + pz * c;
      pts.push([wx, wy, wz]);
      cols.push(mul3(rockColor(wx, wy + 1.8, wz, -m * 0.5), 0.72 + 0.4 * smooth(-0.1, sy * 1.2, wy)));
    }
  }
  // Pierścienie od bieguna dolnego: kolejność wierzchołków daje już normalne na zewnątrz.
  return gridGeometry(pts, sides, rows + 1, true, cols);
}

/** Obrzeże kałuży (próg naciekowy): niski wał wokół niecki, do scalenia z naciekami. */
export function rimstone(p, seed) {
  const n = 56,
    pts = [],
    cols = [];
  const ring = [
    [0.9, 0],
    [0.98, 0.07],
    [1.06, 0.09],
    [1.16, 0.02],
    [1.24, -0.03],
  ];
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  for (const [q, h] of ring)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const wob = 1 + 0.08 * noise(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5, seed);
      const u = Math.cos(a) * p.rx * q * wob,
        v = Math.sin(a) * p.rz * q * wob;
      const x = p.x + u * c + v * s,
        z = p.z - u * s + v * c;
      const lip = h * (0.7 + 0.6 * Math.max(0, noise(Math.cos(a) * 2.2 - seed, 0.5, Math.sin(a) * 2.2)));
      pts.push([x, floorY(x, z) + lip, z]);
      cols.push(mix3([0.95, 0.9, 0.8], WET, 0.25 + 0.2 * Math.sin(a * 5 + seed)));
    }
  return flip(gridGeometry(pts, n, ring.length, true, cols));
}

export const merge = (list) => mergeGeometries(list.filter(Boolean), false);

/** Kąt i odległość do środka (rzut). */
export const polar = (x, z) => ({ th: Math.atan2(x, -z), r: Math.hypot(x, z) });
