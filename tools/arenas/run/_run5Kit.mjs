import {
  R,
  vec,
  box,
  deck,
  ceilingSlab,
  segmentedWall,
  dims,
  Q,
  COLOR,
  spans,
} from './_run3Kit.mjs';
import { dressWalls, obstacles, wallArt } from './_mapWallKit.mjs';
import { reserveWallPrints } from './_snapWalls.mjs';
export const rooms = [
  ['Rejestracja', 'rejestracja', R(-10, 10, 20, 34), 4.8, 'warm'],
  ['Apteka i chłodnia', 'apteka', R(-28, -10, 20, 34), 4.8, 'green'],
  ['Gabinety zabiegowe', 'zabiegowe', R(10, 28, 6, 34), 4.8, 'warm'],
  ['Diagnostyka obrazowa', 'diagnostyka', R(-28, -10, 6, 20), 4.8, 'blue'],
  ['Blok operacyjny', 'blok_operacyjny', R(-10, 10, -8, 20), 6.4, 'warm'],
  ['Zakład Kalibracji Akordu', 'kalibracja', R(-28, -10, -8, 6), 4.8, 'violet'],
  ['Oddział regeneracji', 'regeneracja', R(10, 28, -8, 6), 4.8, 'green'],
  ['Ogród Helixy', 'atrium', R(-28, 28, -38, -8), 10, 'blue'],
];
const panel = 'run5_wall';
const floor = 'run5_floor';
// Barwa okładziny oddziału (hol i blok zostają kremowe).
const tone = [
  null,
  'run5_wall_mint',
  'run5_wall_honey',
  'run5_wall_night',
  null,
  'run5_wall_violet',
  'run5_wall_mint',
];
// Lamperia w barwie oddziału: każde skrzydło poznać od progu.
const dado = [
  'res_dark_walnut',
  'brk_mint',
  'brk_mint',
  'mtr_navy',
  'brk_mint',
  'bio_petal',
  'bio_leaf_dark',
];
const stone = 'run5_garden';
export function detail(k, x, y, z, w, h, d, material, opts = {}) {
  return box(k, x, y, z, w, h, d, material, opts);
}
export function monitor(k, x, y, z, w, h, t, texture, stand = false) {
  const bx = x - Math.sin(t * Q) * 0.067,
    bz = z - Math.cos(t * Q) * 0.067;
  detail(
    k,
    bx,
    y,
    bz,
    t % 2 ? 0.12 : w + 0.1,
    h + 0.1,
    t % 2 ? w + 0.1 : 0.12,
    'rubber',
  );
  if (stand) {
    const base = y - (h + 0.1) / 2;
    detail(k, bx, base / 2, bz, 0.08, base, 0.08, 'trim');
  }
  k.decal(texture, x, y, z, w, h, t * Q, 'wall', 1);
}
export function outline(k, x, z, w, d, material) {
  for (const s of [-1, 1]) {
    detail(k, x, 0.006, z + (s * d) / 2, w, 0.01, 0.04, material, {
      walkable: true,
    });
    detail(k, x + (s * w) / 2, 0.006, z, 0.04, 0.01, d, material, {
      walkable: true,
    });
  }
}
// Osie pól o module 4 m; niepełne pola rozkładamy symetrycznie na obrzeżach.
function centers(a, b) {
  const n = Math.floor((b - a) / 4);
  return Array.from(
    { length: n },
    (_, i) => (a + b) / 2 + (i - (n - 1) / 2) * 4,
  );
}
// Wymiary spodu i położenie wieszaków z bw_ceiling_panel (bulwar_clinic.py).
// Cztery małe pierścienie i toczone wieszaki pochłaniają większość trójkątów GLB.
function ceilingPanel(k, x, ceilingY, z) {
  const bottom = ceilingY - 0.3;
  const part = (dx, dy, dz, w, h, d, material) =>
    box(k, x + dx, bottom + dy, z + dz, w, h, d, material, {
      walkable: false,
    });
  part(0, 0.074, 0, 2.4, 0.12, 1.2, 'plaster');
  part(0, 0.017, 0, 2.29, 0.022, 1.09, 'trim');
  for (const dx of [-0.56, 0.56])
    part(dx, 0.0075, 0, 1.09, 0.015, 1.04, 'light_panel');
  for (const dx of [-0.92, 0.92])
    for (const dz of [-0.38, 0.38])
      part(dx, 0.217, dz, 0.056, 0.166, 0.056, 'metal');
}
export function interiors(k, p) {
  const glass = k.arena
    .toRoom()
    .blocks.filter((b) => b.material === 'glass_clear');
  for (const [i, [, , r, h]] of rooms.slice(0, 7).entries()) {
    const accent = [
      'amber',
      'green',
      'green',
      'blue',
      'green',
      'violet',
      'green',
    ][i];
    for (const [across, at, side, a, b] of [
      [true, r.minZ, 1, r.minX, r.maxX],
      [true, r.maxZ, -1, r.minX, r.maxX],
      [false, r.minX, 1, r.minZ, r.maxZ],
      [false, r.maxX, -1, r.minZ, r.maxZ],
    ]) {
      const cuts = portals
        .filter(([x, z, t]) =>
          across ? t === 0 && z === at : t === 1 && x === at,
        )
        .map(([x, z]) => (across ? x : z))
        .map((c) => [c - 2.34, c + 2.34]);
      const gaps = [...cuts];
      for (const d of [...k.decals, ...k.signs]) {
        if (
          d.surface === 'floor' ||
          Math.abs((across ? d.position.z : d.position.x) - at) > 0.5
        )
          continue;
        const c = across ? d.position.x : d.position.z;
        gaps.push([c - d.size.w / 2 - 0.1, c + d.size.w / 2 + 0.1]);
      }
      for (const f of p.taken) {
        const edge = across
          ? side > 0
            ? f.minZ
            : f.maxZ
          : side > 0
            ? f.minX
            : f.maxX;
        if (Math.abs(edge - at) < 0.5)
          gaps.push(across ? [f.minX, f.maxX] : [f.minZ, f.maxZ]);
      }
      const strip = (c, y, len, height, depth, mat, offset = 0) => {
        const face = at + side * (0.2 + offset + depth / 2);
        detail(
          k,
          across ? c : face,
          y,
          across ? face : c,
          across ? len : depth,
          height,
          across ? depth : len,
          mat,
        );
      };
      if (tone[i]) {
        for (const [lo, hi] of spans(a + 0.2, b - 0.2, cuts))
          strip((lo + hi) / 2, h / 2, hi - lo, h, 0.006, tone[i]);
        for (const [lo, hi] of cuts.filter(([lo, hi]) => lo > a && hi < b))
          strip(
            (lo + hi) / 2,
            (3.72 + h) / 2,
            hi - lo,
            h - 3.72,
            0.006,
            tone[i],
          );
      }
      for (const [lo, hi] of spans(a + 0.27, b - 0.27, gaps)) {
        const c = (lo + hi) / 2;
        strip(c, 0.05, hi - lo, 0.1, 0.06, 'rubber');
        strip(c, 0.6, hi - lo, 1, 0.04, dado[i]);
        strip(c, 1.14, hi - lo, 0.08, 0.08, 'vlt_brass');
        for (const pc of centers(a, b).filter(
          (v) => v > lo + 0.125 && v < hi - 0.125,
        )) {
          strip(pc, (h + 1.18) / 2, 0.25, h - 1.18, 0.06, 'trim');
          strip(pc, 2.4, 0.03, 0.6, 0.016, 'neon_' + accent, 0.06);
        }
      }
      const middle = (a + b) / 2;
      const corniceLength = b - a - 0.54;
      strip(middle, h - 0.11, corniceLength, 0.2, 0.08, 'trim');
      strip(
        middle,
        h - 0.235,
        corniceLength,
        0.05,
        0.055,
        [3, 5, 6].includes(i) ? 'neon_' + accent : 'light_panel',
      );
    }
    const xs = centers(r.minX, r.maxX),
      zs = centers(r.minZ, r.maxZ);
    for (const x of xs.slice(1))
      detail(
        k,
        x - 2,
        h - 0.075,
        (r.minZ + r.maxZ) / 2,
        0.2,
        0.15,
        r.maxZ - r.minZ - 0.4,
        'trim',
        { ceiling: true },
      );
    for (const z of zs.slice(1))
      detail(
        k,
        (r.minX + r.maxX) / 2,
        h - 0.075,
        z - 2,
        r.maxX - r.minX - 0.4,
        0.15,
        0.2,
        'trim',
        { ceiling: true },
      );
    const candidates = [];
    for (const [ix, x] of xs.entries())
      for (const [iz, z] of zs.entries()) {
        if ((ix + iz) % 2) continue;
        ceilingPanel(k, x, h, z);
        if (
          glass.every(
            (b) =>
              Math.hypot(
                Math.max(0, Math.abs(x - b.position.x) - b.size.x / 2),
                Math.max(0, Math.abs(z - b.position.z) - b.size.z / 2),
              ) >= 1.6,
          )
        )
          candidates.push([x, z]);
      }
    // Rozstaw czynnych opraw tak, by każda następna oświetlała najdalsze wolne pole.
    const lit = [];
    const distance = ([x, z]) =>
      Math.min(...lit.map(([lx, lz]) => Math.hypot(x - lx, z - lz)));
    for (let n = 0; n < [4, 4, 7, 4, 7, 3, 3][i] && candidates.length; n++) {
      if (lit.length) candidates.sort((a, b) => distance(b) - distance(a));
      const spot = candidates.shift();
      lit.push(spot);
      k.light(
        spot[0],
        h - 0.8,
        spot[1],
        COLOR.warm,
        [17, 22, 26, 16, 26, 20, 22][i],
        16,
        { floorY: 0, groundGlow: false, priority: 4 },
      );
    }
  }
}
// Cele widziane od strony dodatniej i ujemnej normalnej (Z lub X).
export const portals = [
  [0, 34, 0, 1, 1],
  [-10, 27, 1, 2, 1],
  [10, 27, 1, 1, 3],
  [0, 20, 0, 5, 1],
  [-19, 20, 0, 4, 2],
  [-10, 13, 1, 4, 5],
  [-19, 6, 0, 6, 4],
  [10, 13, 1, 5, 3],
  [19, 6, 0, 7, 3],
  [-10, -1, 1, 6, 5],
  [10, -1, 1, 5, 7],
  [-19, -8, 0, 8, 6],
  [0, -8, 0, 8, 5],
  [19, -8, 0, 8, 7],
];
function frame(k, model, x, z, turn, opening, head) {
  const { w, h, d } = dims(model);
  k.deco(model, x, 0, z, turn * Q);
  const part = (along, y, width, height) =>
    box(
      k,
      x + (turn ? 0 : along),
      y,
      z + (turn ? along : 0),
      turn ? d : width,
      height,
      turn ? width : d,
      'metal',
      { visible: false, walkable: false },
    );
  for (const side of [-1, 1])
    part((side * (w + opening)) / 4, head / 2, (w - opening) / 2, head);
  part(0, (h + head) / 2, w, h - head);
}
function direction(k, x, z, turn, side, id, y = 4.12) {
  const [, name, , , color] = rooms[id - 1] ?? [
    '',
    'winda',
    null,
    null,
    'warm',
  ];
  const yaw = turn * Q + (side < 0 ? Math.PI : 0);
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw);
  // Pod południową galerią między nadprożem a płytą dostępne jest tylko 0,4 m.
  const underGallery = z === -8 && side < 0;
  const height = underGallery ? 0.23 : 0.8;
  const width = height * 2;
  const centerY = underGallery ? 3.9 : y;
  // SignRenderer dodaje własne halo 1,6×. Grafitowy nośnik obejmuje cały
  // jego rzut, także pod galerią.
  const boardWidth = width * 1.6;
  detail(
    k,
    x + dx * 0.24,
    centerY,
    z + dz * 0.24,
    turn ? 0.1 : boardWidth,
    height * 1.6,
    turn ? boardWidth : 0.1,
    'rubber',
  );
  k.neon(
    'med_sign_' + name,
    x + dx * 0.296,
    centerY,
    z + dz * 0.296,
    width,
    height,
    yaw,
    { warm: '#c6bcab', green: '#80bc60', blue: '#6588cc', violet: '#a088ce' }[
      color
    ],
    0,
  );
}
export function shell(k) {
  for (const [, , r, h] of rooms) {
    deck(k, r, 0, h === 10 ? stone : floor, 1);
    ceilingSlab(k, r, h, 'run5_ceiling');
    k.rainShelters.push({
      position: vec(
        (r.minX + r.maxX) / 2,
        (h - 0.2) / 2,
        (r.minZ + r.maxZ) / 2,
      ),
      size: vec(r.maxX - r.minX, h + 0.2, r.maxZ - r.minZ),
    });
  }
  function wall(axis, at, a, b, h) {
    const cuts = portals
      .filter(([x, z, t]) =>
        axis === 'x' ? t === 0 && z === at : t === 1 && x === at,
      )
      .map(([x, z]) => (axis === 'x' ? x : z))
      .filter((c) => c > a && c < b)
      .map((c) => [c - 2.3, c + 2.3, 0, 3.7]);
    segmentedWall(k, axis, at, a, b, 0, h, panel, cuts);
  }
  wall('x', 34, -28, 28, 4.8);
  for (const side of [-1, 1]) {
    wall('z', 28 * side, -10, -8, 10);
    wall('z', 28 * side, -8, 34, 4.8);
    wall('z', 10 * side, -8, 20, 6.4);
    wall('z', 10 * side, 20, 34, 4.8);
    wall('x', 6, side < 0 ? -28 : 10, side < 0 ? -10 : 28, 4.8);
  }
  wall('x', 20, -28, -10, 4.8);
  wall('x', 20, -10, 10, 6.4);
  wall('x', -8, -28, 28, 10);
  for (const [x, z, t, a, b] of portals) {
    frame(k, 'bw_door_portal', x, z, t, 4, 3.4);
    direction(k, x, z, t, 1, a);
    direction(k, x, z, t, -1, b);
  }
  frame(k, 'bw_entry_scanner', 0, 32, 0, 3, 3);
  for (const side of [-1, 1]) box(k, side * 3.25, 5, -36.5, 1.5, 10, 3, panel);
  frame(k, 'bw_freight_lift_frame', 0, -38, 0, 4, 3);
  box(k, 0, 7.1, -38, 5, 5.8, 0.4, panel);
  direction(k, 0, -38, 0, 1, 9, 4.7);
  direction(k, 0, -38, 0, -1, 8, 4.7);
  for (const [z, mat] of [
    [34.5, floor],
    [-38.5, stone],
  ]) {
    const halfWidth = z < 0 ? 2.5 : 2.015;
    deck(k, R(-halfWidth, halfWidth, z - 0.5, z + 0.5), 0, mat, 1);
    const s = Math.sign(z);
    box(k, 0, 1.8, z + s * 0.65, 2 * halfWidth + 0.52, 3.6, 0.3, panel);
    for (const side of [-1, 1])
      box(k, side * (halfWidth + 0.13), 1.8, z, 0.26, 3.6, 1, panel);
    k.rainShelters.push({ position: vec(0, 1.75, z), size: vec(4, 3.9, 1) });
  }
}
function glass(k, axis, at, a, b) {
  for (const [lo, hi, m] of [
    [0, 0.5, panel],
    [0.5, 10, 'glass_clear'],
  ])
    segmentedWall(k, axis, at, a, b, lo, hi, m, [], 0.18);
  for (let c = a + 2; c < b; c += 4)
    for (const y of [0, 5])
      k.deco(
        'bw_curtain_wall_frame',
        axis === 'x' ? c : at,
        y,
        axis === 'x' ? at : c,
        axis === 'x' ? 0 : Q,
      );
}
function rail(k, p, axis, at, a, b) {
  for (let c = a; c < b - 0.001; c += 4) {
    const len = Math.min(4, b - c),
      mid = c + len / 2;
    const x = axis === 'x' ? mid : at,
      z = axis === 'x' ? at : mid;
    if (len === 4)
      p.prop('bw_glass_balustrade', x, z, 4.4, axis === 'x' ? 0 : 1);
    else
      for (const [y, h, d, m] of [
        [4.9, 1, 0.08, 'glass_clear'],
        [5.45, 0.1, 0.12, 'trim'],
      ])
        box(k, x, y, z, axis === 'x' ? len : d, h, axis === 'x' ? d : len, m);
  }
}
// Zabudowany spód rampy: płyta chodzenia i niechodząca bryła zakopana w posadzce.
function closedRamp(k, from, to, width, material = 'tread_plate') {
  const run = Math.hypot(to.x - from.x, to.z - from.z);
  const ramp = k.p.ramp({ from, to, width, material });
  // Pionowe podpory mieszczą się pod płytą, również na końcu biegu.
  const count = Math.ceil(run / 0.8);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const h = from.y + (to.y - from.y) * i / count - 0.07;
    if (h <= 0) continue;
    box(k, from.x + (to.x - from.x) * t, h / 2, from.z + (to.z - from.z) * t,
      from.x === to.x ? width - 0.02 : run / count, h,
      from.z === to.z ? width - 0.02 : run / count, 'res_dark_walnut', { walkable: false });
  }
  return ramp;
}
// Skośna barierka wzdłuż rampy: poręcz, listwa, drążek i słupki.
function rampRail(k, axis, at, a, b, y, endY) {
  const rise = endY - y;
  const angle = Math.atan2(rise, b - a);
  const length = Math.hypot(b - a, rise);
  const piece = (along, h, span, height, depth, mat) =>
    axis === 'x'
      ? box(k, along, h, at, span, height, depth, mat, {
          rotation: vec(0, 0, angle),
        })
      : box(k, at, h, along, depth, height, span, mat, {
          rotation: vec(-angle, 0, 0),
        });
  const mid = (y + endY) / 2,
    c = (a + b) / 2;
  piece(c, mid + 1.065, length, 0.07, 0.08, 'trim');
  piece(c, mid + 0.98, length, 0.025, 0.03, 'neon_amber');
  piece(c, mid + 0.52, length, 0.88 * Math.cos(angle), 0.025, 'glass_clear');
  const n = Math.ceil((b - a) / 2.5);
  for (let i = 0; i <= n; i++) {
    const t = 0.04 / (b - a) + ((1 - 0.08 / (b - a)) * i) / n;
    piece(a + (b - a) * t, y + rise * t + 0.52, 0.08, 1.04, 0.08, 'trim');
  }
}
export function atrium(k, p) {
  for (const s of [-1, 1]) {
    glass(k, 'x', -38, s < 0 ? -28 : 4, s < 0 ? -4 : 28);
    glass(k, 'z', s * 28, -38, -10);
    closedRamp(k, vec(s * 26, 0, -22), vec(s * 26, 4.4, -12), 3);
    closedRamp(k, vec(s * 22, 0, -33), vec(s * 12, 4.4, -33), 3);
    for (const x of [s * 26 - 1.5, s * 26 + 1.5])
      rampRail(k, 'z', x, -22, -12, 0, 4.4);
    for (const z of [-34.5, -31.5])
      if (s < 0) rampRail(k, 'x', z, -22, -12, 0, 4.4);
      else rampRail(k, 'x', z, 12, 22, 4.4, 0);
    rail(k, p, 'z', s * 1.93, -30.92, -12.08);
    rail(k, p, 'x', -11.93, s < 0 ? -24.5 : 2, s < 0 ? -2 : 24.5);
    rail(k, p, 'x', -11.93, s < 0 ? -27.8 : 27.5, s < 0 ? -27.5 : 27.8);
    rail(k, p, 'x', -31.07, s < 0 ? -12 : 2, s < 0 ? -2 : 12);
    for (const [a, b] of [
      [-34.88, -34.5],
      [-31.5, -31.16],
    ])
      rail(k, p, 'z', s * 11.93, a, b);
    for (const z of [-14, -28, -33])
      box(k, s * (z === -33 ? 9 : 1.5), 2.05, z, 0.4, 4.1, 0.4, 'metal');
  }
  rail(k, p, 'x', -34.94, -12, 12);
  for (const r of [
    R(-28, 28, -12, -8),
    R(-2, 2, -31, -12),
    R(-12, 12, -35, -31),
  ])
    deck(k, r, 4.4, stone, 0.3);
  for (const z of [-11, -18, -24, -32]) {
    box(k, 0, 9.8, z, 55.8, 0.4, 1.4, 'metal', { ceiling: true });
    box(k, 0, 9.58, z + 0.65, 54, 0.05, 0.1, 'neon_blue', { ceiling: true });
  }
  // Wkładki świetlne wzdłuż mostu (bez nowych źródeł światła).
  for (const x of [-1.7, 1.7])
    box(k, x, 4.405, -21.5, 0.06, 0.01, 18.6, 'neon_amber', { walkable: true });
}

/** Moduły na gołych ścianach oddziałów, murale i ławy z lampą-grzybem w ogrodzie. */
export function cladding(k) {
  for (const [x, z] of [
    [13.5, -13.8],
    [21.6, -20.3],
    [-21.6, -20.3],
  ]) {
    k.deco('run5_bench', x, 0, z, x);
  }
  wallArt(k, 'run5_mural', 0, 7.35, -37.78, 4.5, 3, 0);
  const seen = reserveWallPrints(k, obstacles(k));
  // Szerszy zapas przy kryjówkach i spawnach: kapsuła musi się tam zmieścić.
  for (const s of [...k.hideSpots, ...k.arena.toRoom().spawnPoints]) {
    const q = s.position ?? s;
    seen.things.push({
      x0: q.x - 0.75,
      x1: q.x + 0.75,
      z0: q.z - 0.75,
      z1: q.z + 0.75,
      y0: q.y,
      y1: q.y + 2,
    });
  }
  for (const [x, z, t] of portals) {
    const [hx, hz] = t ? [1.6, 2.75] : [2.75, 1.6];
    seen.things.push({
      x0: x - hx,
      x1: x + hx,
      z0: z - hz,
      z1: z + hz,
      y0: 0,
      y1: 3.4,
    });
  }
  const [FISH, HERBS, VIALS, SPINE] = [
    'aquarium',
    'herbarium',
    'capsules',
    'spine',
  ].map((id) => 'run5_mod_' + id);
  for (const [i, modules, limit, y = 0] of [
    [0, [FISH, HERBS], 4],
    [1, [VIALS, HERBS], 5],
    [2, [SPINE, HERBS, VIALS], 6],
    [3, [SPINE, VIALS], 5],
    [4, [VIALS, SPINE], 5],
    [5, [SPINE, FISH], 5],
    [6, [FISH, HERBS], 5],
    [7, [FISH, SPINE, HERBS], 6],
    [7, [HERBS, SPINE], 5, 4.4],
  ]) {
    const r = rooms[i][2];
    dressWalls(
      k,
      { r: [r.minX, r.maxX, r.minZ, r.maxZ], inset: 0.29, y },
      modules,
      {
        height: 3.3,
        pitch: 4,
        limit,
        seen,
        reach: 0.85,
      },
    );
  }
}
