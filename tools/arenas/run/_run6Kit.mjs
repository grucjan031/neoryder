import {
  R,
  vec,
  box,
  deck,
  ceilingSlab,
  segmentedWall,
  spans,
  Q,
  COLOR,
} from './_run3Kit.mjs';
import { dressWalls, obstacles, wallArt } from './_mapWallKit.mjs';
export const rooms = [
  [
    'Brama targu',
    'brama',
    R(-10, 10, 22, 34),
    5.5,
    'amber',
    'run6_wall',
    'interior',
  ],
  [
    'Aleja garkuchni',
    'garkuchnie',
    R(-30, -10, 6, 34),
    9,
    'amber',
    'run6_plank',
    'dense',
  ],
  [
    'Hala rybna',
    'ryby',
    R(10, 30, 6, 34),
    5.2,
    'blue',
    'run6_tile',
    'interior',
  ],
  [
    'Pasaż części',
    'czesci',
    R(-30, -10, -14, 6),
    4.8,
    'violet',
    'run6_tin',
    'dense',
  ],
  [
    'Gabinet bez pytań',
    'gabinet',
    R(10, 30, -14, 6),
    4.2,
    'green',
    'run6_mint',
    'interior',
  ],
  [
    'Plac pod estakadą',
    'scena',
    R(-10, 10, -14, 22),
    10,
    'warm',
    'concrete',
    'open',
  ],
  [
    'Herbaciarnia z antresolą',
    'herbaciarnia',
    R(-30, -4, -38, -14),
    7.6,
    'warm',
    'run6_wall',
    'high',
  ],
  [
    'Dok maglevu',
    'dostawy',
    R(-4, 30, -38, -14),
    10,
    'blue',
    'run6_tin',
    'open',
  ],
];
// Barwa świecącej listwy pod stropem każdej strefy (plac zostaje bez listwy).
const BAND = [
  'amber',
  'amber',
  'green',
  'violet',
  'green',
  null,
  'amber',
  'blue',
];
// Środek, ćwierćobrót, szerokość w świetle i cel widziany od strony + / −.
export const portals = [
  [0, 34, 0, 4, 1, 1],
  [-10, 28, 1, 4, 2, 1],
  [10, 28, 1, 4, 1, 3],
  [0, 22, 0, 10, 6, 1],
  [-10, 14, 1, 4, 2, 6],
  [10, 14, 1, 4, 6, 3],
  [-20, 6, 0, 4, 4, 2],
  [20, 6, 0, 4, 5, 3],
  [-10, -4, 1, 4, 4, 6],
  [10, -4, 1, 4, 6, 5],
  [-20, -14, 0, 4, 7, 4],
  [5, -14, 0, 6, 8, 6],
  [-7, -14, 0, 4, 7, 6],
  [22, -14, 0, 4, 8, 5],
  [-4, -26, 1, 4, 7, 8],
  [14, -38, 0, 4, 9, 8],
];
export function panel(
  k,
  x,
  y,
  z,
  w,
  h,
  turn,
  texture,
  { depth = 0.12, baseY } = {},
) {
  const yaw = turn * Q;
  const offset = depth / 2 + 0.007;
  const cx = x - Math.sin(yaw) * offset;
  const cz = z - Math.cos(yaw) * offset;
  box(
    k,
    cx,
    y,
    cz,
    turn % 2 ? depth : w + 0.1,
    h + 0.1,
    turn % 2 ? w + 0.1 : depth,
    'rubber',
  );
  if (baseY !== undefined) {
    const height = y - (h + 0.1) / 2 - baseY;
    box(k, cx, baseY + height / 2, cz, 0.08, height, 0.08, 'trim');
  }
  k.decal(texture, x, y, z, w, h, yaw, 'wall', 1);
}
// Balustrada wzdłuż osi `axis` (x albo z) na odcinku [a, b]; wysokość y na początku, endY na końcu.
export function rail(k, axis, at, a, b, y, endY = y) {
  const rise = endY - y;
  const angle = Math.atan2(rise, b - a);
  const length = Math.hypot(b - a, rise);
  const mid = (y + endY) / 2;
  const piece = (along, h, span, height, depth, mat, slope = 0) =>
    axis === 'x'
      ? box(k, along, h, at, span, height, depth, mat, {
          walkable: false,
          ...(slope ? { rotation: vec(0, 0, slope) } : {}),
        })
      : box(k, at, h, along, depth, height, span, mat, {
          walkable: false,
          ...(slope ? { rotation: vec(-slope, 0, 0) } : {}),
        });
  piece((a + b) / 2, mid + 0.55, length, 1.1, 0.08, 'metal', angle);
}
// Rampa z balustradami. `closed`: spód zabudowany klinem zakopanym pod posadzką (niechodzalnym);
// inaczej burty i słupy, gdy pod rampą ma zostać przejście.
export function ramp(k, from, to, width, material, opts = {}) {
  const { closed = false, sides = [-1, 1], posts = [] } = opts;
  const alongZ = from.x === to.x;
  const run = Math.hypot(to.x - from.x, to.z - from.z);
  const cosine = run / Math.hypot(run, to.y - from.y);
  const walk = k.p.ramp({ from, to, width, material });
  if (closed) {
    const support = k.p.ramp({
      from: { ...from, y: from.y - 0.4 },
      to: { ...to, y: to.y - 0.4 },
      width,
      material,
      thickness: Math.max(from.y, to.y) / cosine,
    });
    for (const block of support.blocks) block.walkable = false;
  }
  const lo = alongZ ? Math.min(from.z, to.z) : Math.min(from.x, to.x);
  const hi = alongZ ? Math.max(from.z, to.z) : Math.max(from.x, to.x);
  const fromHigh = (alongZ ? from.z : from.x) > lo;
  const yLo = fromHigh ? to.y : from.y,
    yHi = fromHigh ? from.y : to.y;
  const slope = Math.atan2(yHi - yLo, hi - lo);
  const len = Math.hypot(hi - lo, yHi - yLo);
  for (const s of sides) {
    const at = (alongZ ? from.x : from.z) + s * (width / 2 + 0.06);
    rail(k, alongZ ? 'z' : 'x', at, lo, hi, yLo, yHi);
    if (closed) continue;
    const y = (yLo + yHi) / 2 - 0.34;
    if (alongZ)
      box(k, at, y, (lo + hi) / 2, 0.12, 0.5, len, 'metal', {
        walkable: false,
        rotation: vec(-slope, 0, 0),
      });
    else
      box(k, (lo + hi) / 2, y, at, len, 0.5, 0.12, 'metal', {
        walkable: false,
        rotation: vec(0, 0, slope),
      });
    for (const c of posts) {
      const h = yLo + ((yHi - yLo) * (c - lo)) / (hi - lo) - 0.1;
      if (h > 0.3)
        box(k, alongZ ? at : c, h / 2, alongZ ? c : at, 0.14, h, 0.14, 'trim', {
          walkable: false,
        });
    }
  }
  return walk;
}
export function roof(k, r, h, mat) {
  ceilingSlab(k, r, h, mat);
  k.rainShelters.push({
    position: vec((r.minX + r.maxX) / 2, h / 2, (r.minZ + r.maxZ) / 2),
    size: vec(r.maxX - r.minX, h, r.maxZ - r.minZ),
  });
  for (let z = r.minZ + 2; z < r.maxZ; z += 5)
    box(
      k,
      (r.minX + r.maxX) / 2,
      h - 0.09,
      z,
      r.maxX - r.minX,
      0.18,
      0.18,
      mat === 'run6_ceiling' && h > 7 ? 'wood' : 'metal',
      { ceiling: true },
    );
}
export function shell(k) {
  for (const [i, [, , r, h, , mat]] of rooms.entries()) {
    deck(
      k,
      r,
      0,
      i === 6 ? 'run6_plank' : [2, 4].includes(i) ? 'run6_tile' : 'run6_floor',
      1,
    );
    if (i === 5) {
      for (const [a, b] of [
        [-10, -3],
        [-1, 1],
        [3, 10],
      ])
        roof(k, R(a, b, -14, 22), 10, 'run6_ceiling');
      // Świetliki: niebo widać, ale podwójny skok z szyldu nie wynosi gracza na dach.
      for (const x of [-2, 2])
        box(k, x, 10.2, 4, 2, 0.4, 36, 'metal', {
          visible: false,
          walkable: false,
          bullets: false,
        });
    } else if (i === 7) roof(k, R(-4, 24, -38, -14), 10, 'run6_ceiling');
    // Stropy ciemne i matowe: na jasnym oprawy zostawiały białe owalne plamy.
    else roof(k, r, h, 'run6_ceiling');
    for (const [axis, at, a, b, side] of [
      ['x', r.minZ, r.minX, r.maxX, 1],
      ['x', r.maxZ, r.minX, r.maxX, -1],
      ['z', r.minX, r.minZ, r.maxZ, 1],
      ['z', r.maxX, r.minZ, r.maxZ, -1],
    ]) {
      if (i === 7 && at === 30) continue;
      const holes = portals
        .filter(([x, z, t]) =>
          axis === 'x' ? t === 0 && z === at : t === 1 && x === at,
        )
        .map(([x, z, , w]) => [axis === 'x' ? x : z, w])
        .filter(([c]) => c > a && c < b)
        .map(([c, w]) => [c - w / 2 - 0.16, c + w / 2 + 0.16, 0, 3.85]);
      if (axis === 'x' && at === -14)
        for (const [lo, hi] of [
          [-9.6, -5.1],
          [5.8, 9.6],
        ])
          if (lo >= a && hi <= b) holes.push([lo, hi, 3.85, 7.5]);
      if (axis === 'z' && at === -4) holes.push([-18.2, -14, 4.15, 7.5]);
      // Każda strefa ma własne lico mieszczące się po jej stronie granicy.
      const facing = [1, 6].includes(i) && axis === 'x' ? 'run6_plank' : mat;
      segmentedWall(k, axis, at + side * 0.09, a, b, 0, h, facing, holes, 0.18);
      const strip = (c, y, len, height, d, m) =>
        box(
          k,
          axis === 'x' ? c : at + side * (0.18 + d / 2),
          y,
          axis === 'x' ? at + side * (0.18 + d / 2) : c,
          axis === 'x' ? len : d,
          height,
          axis === 'x' ? d : len,
          m,
        );
      for (const [lo, hi] of spans(
        a + 0.21,
        b - 0.21,
        holes.map((o) => o.slice(0, 2)),
      )) {
        strip((lo + hi) / 2, 0.1, hi - lo, 0.2, 0.06, 'metal');
        strip((lo + hi) / 2, 1.07, hi - lo, 0.17, 0.05, 'wood');
        // Świecąca listwa w barwie strefy pod stropem albo pod antresolą.
        if (BAND[i] && hi - lo > 1.2)
          strip(
            (lo + hi) / 2,
            Math.min(h, 4.2) - 0.3,
            hi - lo - 0.3,
            0.07,
            0.05,
            'neon_' + BAND[i],
          );
        for (let c = lo + 0.45; c < hi - 0.15; c += 3.3)
          strip(c, h / 2, 0.14, h, 0.07, 'trim');
      }
    }
  }
  for (const [x, z, t, w, a, b] of portals) {
    const part = (off, y, len, h, d, mat) =>
      box(
        k,
        x + (t ? 0 : off),
        y,
        z + (t ? off : 0),
        t ? d : len,
        h,
        t ? len : d,
        mat,
      );
    for (const s of [-1, 1])
      part(s * (w / 2 + 0.08), 1.7, 0.16, 3.4, 0.48, 'wood');
    part(0, 3.61, w + 0.32, 0.42, 0.52, 'metal');
    for (const [side, id] of [
      [1, a],
      [-1, b],
    ]) {
      // Szyld bramy od strony hali wisi na ścianie: rama stoi za nią, na zewnątrz.
      const inner = z === 34 && side < 0;
      const gate = z === 34 && !inner,
        lift = z === -38;
      const yaw = (t + (side < 0 ? 2 : 0)) * Q,
        offset = gate ? 0.15 : lift ? 0.57 : inner ? 0.225 : 0.27;
      const y = gate ? 4.88 : inner ? 4.5 : lift ? 3.77 : 3.61,
        width = gate ? 4.9 : inner ? 3.2 : 1.56,
        height = gate ? 0.92 : inner ? 0.6 : 0.36;
      const depth = gate ? 0.3 : lift ? 0.28 : 0.09;
      const px =
          x + Math.sin(yaw) * (lift ? offset - (depth - 0.09) / 2 : offset),
        pz =
          z +
          (gate ? 0.51 : 0) +
          Math.cos(yaw) * (lift ? offset - (depth - 0.09) / 2 : offset);
      box(
        k,
        px,
        y,
        pz,
        t ? depth : width + 0.14,
        height + 0.08,
        t ? width + 0.14 : depth,
        'rubber',
      );
      k.neon(
        'targ_sign_' + (rooms[id - 1]?.[1] ?? 'winda'),
        px + (depth / 2 + 0.007) * Math.sin(yaw),
        y,
        pz + (depth / 2 + 0.007) * Math.cos(yaw),
        width,
        height,
        yaw,
        COLOR[rooms[id - 1]?.[4] ?? 'amber'],
        0,
      );
    }
  }
  for (const [x, z, model] of [
    [0, 34, 'bw_targ_gate'],
    [14, -38, 'bw_freight_lift_frame'],
  ]) {
    const entry = z > 0;
    k.deco(model, x, entry ? 0 : 0.004, entry ? z + 0.51 : z);
    const s = Math.sign(z);
    const tunnel = 2.5;
    deck(
      k,
      R(
        x - 2.4,
        x + 2.4,
        Math.min(z, z + s * tunnel),
        Math.max(z, z + s * tunnel),
      ),
      0,
      'run6_floor',
      1,
    );
    const height = entry ? 6.05 : 4.4;
    roof(
      k,
      R(
        x - 2.4,
        x + 2.4,
        Math.min(z, z + s * tunnel),
        Math.max(z, z + s * tunnel),
      ),
      height,
      'run6_ceiling',
    );
    box(k, x, height / 2, z + s * (tunnel + 0.14), 4.8, height, 0.28, 'metal');
    for (const sign of [-1, 1])
      box(
        k,
        x + sign * 2.25,
        height / 2,
        z + (s * tunnel) / 2,
        0.3,
        height,
        tunnel,
        'metal',
      );
    if (entry)
      for (const sign of [-1, 1]) {
        const outerX = x + sign * 4.05;
        const tunnelX = x + sign * 2.4;
        deck(
          k,
          R(Math.min(outerX, tunnelX), Math.max(outerX, tunnelX), z, z + 1.05),
          0,
          'run6_floor',
          1,
          { walkable: false },
        );
        box(k, x + sign * 3.44, 0.11, z + 0.51, 0.82, 0.22, 1, 'metal', {
          visible: false,
        });
        box(k, x + sign * 2.2, 5.34, z + 0.52, 0.07, 0.12, 0.43, 'trim');
      }
  }
}
export function upper(k) {
  const decks = [
    [-30, -4, -38, -30],
    [-30, -26, -30, -26],
    [-7.6, -4, -30, -18],
    [-9.6, 17.5, -18, -14],
    [-9.6, -5.8, -14, 16],
    [5.8, 9.6, -14, 16],
    [-5.8, 5.8, 4, 7],
  ];
  for (const r of decks)
    // Pomosty z desek: na stalowej kracie oprawy placu zostawiały białe odbicia.
    deck(k, R(...r), 4.2, 'run6_plank', 0.28);
  for (const [a, b, w, opts] of [
    [[-28, 0, -16], [-28, 4.2, -26], 3.2, { closed: true }],
    [[27.5, 0, -16], [17.5, 4.2, -16], 3.2, { posts: [18.6, 25.6] }],
    [[4.2, 0, 17], [4.2, 4.2, 7], 3, { posts: [8.2, 10.8, 13.4, 16] }],
  ])
    ramp(k, vec(...a), vec(...b), w, 'tread_plate', opts);
  // Krawędzie zewnętrzne pokładów; rozcięcia przy skrzyżowaniach i rampach.
  for (const [axis, at, a, b] of [
    ['x', -30, -26, -7.6],
    ['z', -26, -30, -26],
    ['z', -7.6, -30, -18],
    ['x', -18, -9.6, -7.6],
    ['x', -18, -4, 17.5],
    ['z', 17.5, -18, -17.66],
    ['z', 17.5, -14.34, -14],
    ['x', -14, -5.8, 5.8],
    ['x', -14, 9.6, 17.5],
    ['z', -9.6, -14, 16],
    ['z', -5.8, -14, 4],
    ['z', -5.8, 7, 16],
    ['x', 16, -9.6, -5.8],
    ['z', 9.6, -14, 16],
    ['z', 5.8, -14, 4],
    ['z', 5.8, 7, 16],
    ['x', 16, 5.8, 9.6],
    ['x', 4, -5.8, 5.8],
    ['x', 7, -5.8, 2.6],
  ]) {
    const beam = (c, y, len, h, d, mat, opts) =>
      box(
        k,
        axis === 'x' ? c : at,
        y,
        axis === 'x' ? at : c,
        axis === 'x' ? len : d,
        h,
        axis === 'x' ? d : len,
        mat,
        opts,
      );
    beam((a + b) / 2, 4.68, b - a, 0.96, 0.09, 'wood');
    beam((a + b) / 2, 5.2, b - a - 0.04, 0.085, 0.12, 'run6_plank');
  }
  for (const x of [-9.25, 9.25])
    for (const z of [-12, 2, 11]) box(k, x, 1.96, z, 0.28, 3.92, 0.28, 'metal');
}

const JARS = 'run6_wall_tea',
  STALL = 'run6_wall_shutter',
  LAMPS = 'run6_wall_lantern',
  PARTS = 'run6_wall_parts',
  FISH = 'run6_wall_fish';
/** Zabudowa gołych ścian straganami; wywołaj po meblach, planszach i spawnach. */
export function cladding(k) {
  const seen = obstacles(k);
  for (const [x, z, t, w] of portals) {
    const u = w / 2 + 0.3;
    const [hx, hz] = t ? [1.6, u] : [u, 1.6];
    seen.things.push({
      x0: x - hx,
      x1: x + hx,
      z0: z - hz,
      z1: z + hz,
      y0: 0,
      y1: 3.4,
    });
  }
  for (const [i, modules, limit, y = 0] of [
    [0, [LAMPS, STALL], 6],
    [1, [STALL, LAMPS, JARS], 12],
    [2, [FISH], 9],
    [3, [PARTS, STALL], 9],
    [4, [PARTS, JARS], 8],
    [5, [STALL, LAMPS], 9],
    [6, [LAMPS, JARS], 10],
    [7, [STALL, FISH], 7],
    // Galerie nad placem i antresola herbaciarni.
    [5, [LAMPS, STALL, JARS], 12, 4.2],
    [6, [JARS, LAMPS], 6, 4.2],
  ]) {
    const r = rooms[i][2];
    dressWalls(
      k,
      { r: [r.minX, r.maxX, r.minZ, r.maxZ], inset: 0.25, y },
      modules,
      { height: 3.12, pitch: 3.3, limit, seen },
    );
  }
}

/** Ściany nad galeriami placu: deskowanie w ramie, listwa światła i plakaty zamiast gołego betonu. */
export function galleryWalls(k) {
  // Bez plansz `targ_ee_*`: każda z nich jest jednym ukrytym smaczkiem w hali.
  const art = {
    '-1': [
      ['targ_poster_wall', -10, 6.75, 4.6, 2.24],
      ['cloth', -4, 6.75, 2.8, 2.3],
      ['targ_menu_board', 0, 6.75, 1.5, 2.25],
      ['targ_tarp_pattern', 3.6, 6.9, 2.7, 2.7],
      ['targ_screen_show', 7, 6.75, 1.5, 2.25],
      ['cloth', 12, 6.75, 4, 2.3],
    ],
    1: [
      ['cloth', -10, 6.75, 4, 2.3],
      ['targ_poster_wall', -4, 6.75, 4.6, 2.24],
      ['targ_screen_show', 0.4, 6.75, 1.5, 2.25],
      ['targ_menu_board', 3.6, 6.75, 1.5, 2.25],
      ['targ_tarp_pattern', 7, 6.9, 2.7, 2.7],
      ['targ_poster_wall', 12, 6.75, 4.6, 2.24],
    ],
  };
  for (const s of [-1, 1]) {
    // Jeden ciąg: pas nad przejściem w dole też był goły.
    for (const [a, b] of [[-13.7, 15.9]]) {
      const mid = (a + b) / 2,
        len = b - a;
      box(k, s * 9.77, 6.8, mid, 0.1, 3.1, len, 'run6_wall');
      for (const y of [5.28, 8.4])
        box(k, s * 9.75, y, mid, 0.16, 0.16, len, 'wood');
      for (const z of [a, b])
        box(k, s * 9.75, 6.84, z, 0.16, 3.28, 0.16, 'wood');
      box(k, s * 9.655, 8.4, mid, 0.03, 0.05, len - 0.3, 'neon_amber');
    }
    for (const [texture, z, y, w, h] of art[s])
      if (texture === 'cloth')
        box(k, s * 9.68, y, z, 0.05, h, w, 'run6_awning');
      else panel(k, s * 9.58, y, z, w, h, s > 0 ? 3 : 1, texture);
  }
}

/** Pasiaste płachty rozpięte pod wysokimi stropami i smok nad sceną oraz nad garkuchniami. */
export function canopies(k) {
  const sail = (x, y, z, w, d, along, drop) => {
    const slope = Math.atan2(drop, w / 2);
    const half = Math.hypot(w / 2, drop);
    for (const s of [-1, 1])
      box(
        k,
        along ? x : x + (s * w) / 4,
        y - drop / 2,
        along ? z + (s * w) / 4 : z,
        along ? d : half,
        0.03,
        along ? half : d,
        'run6_awning',
        {
          ceiling: true,
          walkable: false,
          rotation: along ? vec(s * slope, 0, 0) : vec(0, 0, -s * slope),
        },
      );
    for (const s of [-1, 1])
      box(
        k,
        along ? x : x + (s * w) / 2,
        y - drop,
        along ? z + (s * w) / 2 : z,
        along ? d + 0.3 : 0.06,
        0.06,
        along ? 0.06 : d + 0.3,
        'wood',
        { ceiling: true, walkable: false },
      );
  };
  for (const [z, y] of [
    [10.5, 8],
    [17.5, 7.6],
    [24.5, 8],
    [31, 7.6],
  ])
    for (const x of [-25, -15]) sail(x, y, z, 4.6, 6.8, true, 0.8);
  for (const z of [-9, 5, 17])
    for (const s of [-1, 1]) sail(s * 6.6, 9.4, z, 4.4, 6, false, 0.9);
  // Murale wiszą na ramach przed pilastrami.
  box(k, 0.3, 7.1, -13.74, 7.4, 5, 0.16, 'wood', { walkable: false });
  wallArt(k, 'run6_mural', 0.3, 7.1, -13.65, 7.2, 4.8, 0);
  box(k, -29.74, 6.4, 20, 0.16, 5, 7.4, 'wood', { walkable: false });
  wallArt(k, 'run6_mural', -29.65, 6.4, 20, 7.2, 4.8, Q);
}
