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
import { dressWalls, obstacles } from './_mapWallKit.mjs';
import { reserveWallPrints } from './_snapWalls.mjs';

// Barwa glazury każdej strefy: jasna hala i kasy, ochra pasażu, kobalt bagażu i peronów, mech, śliwka.
const WALL = {
  kasy: 'run9_tile',
  hala: 'run9_tile',
  pasaz: 'run9_tile_ochre',
  bagaz: 'run9_tile_blue',
  kontrola: 'run9_tile_moss',
  poczekalnia: 'run9_tile_plum',
  peron1: 'run9_tile_blue',
  peron2: 'run9_tile_blue',
};

export const rooms = [
  ['Hala biletowa', 'kasy', R(-10, 10, 22, 34), 6, 'amber', 'interior'],
  ['Pasaż „Peron Zero”', 'pasaz', R(-30, -10, 6, 34), 4.8, 'amber', 'dense'],
  ['Przechowalnia bagażu', 'bagaz', R(10, 30, 6, 34), 4.8, 'blue', 'dense'],
  ['Hala główna z zegarem', 'hala', R(-10, 10, -14, 22), 12, 'amber', 'open'],
  [
    'Punkt przesiewowy Helixy',
    'kontrola',
    R(10, 30, -14, 6),
    4.2,
    'green',
    'dense',
  ],
  [
    'Poczekalnia nocna',
    'poczekalnia',
    R(-30, -10, -14, 6),
    4.8,
    'violet',
    'interior',
  ],
  ['Peron 1', 'peron1', R(-30, 30, -24, -14), 7, 'blue', 'high'],
  [
    'Tor z pociągiem i peron 2',
    'peron2',
    R(-30, 30, -38, -24),
    7,
    'amber',
    'open',
  ],
];
// Kierunki docelowe dla obserwatora stojącego po dodatniej i ujemnej stronie.
const portals = [
  [0, 34, 0, 4, 'kasy', 'stacja'],
  [-10, 28, 1, 4, 'pasaz', 'kasy'],
  [10, 28, 1, 4, 'kasy', 'bagaz'],
  [0, 22, 0, 10, 'hala', 'kasy'],
  [-10, 14, 1, 4, 'pasaz', 'hala'],
  [10, 14, 1, 4, 'hala', 'bagaz'],
  [-20, 6, 0, 4, 'poczekalnia', 'pasaz'],
  [20, 6, 0, 4, 'kontrola', 'bagaz'],
  [-10, -4, 1, 4, 'poczekalnia', 'hala'],
  [10, -4, 1, 4, 'hala', 'kontrola'],
  ...[-5, 5].map((x) => [x, -14, 0, 4, 'peron1', 'hala']),
  [-20, -14, 0, 4, 'peron1', 'poczekalnia'],
  [20, -14, 0, 4, 'peron1', 'kontrola'],
  [14, -38, 0, 4, 'winda', 'peron2'],
];
// Plakaty, przed którymi stoją meble: przesunięcie wzdłuż ściany. Klucz: płaszczyzna, strona, środek odcinka.
const POSTER_SHIFT = {
  '34,-1,-6': -2.35,
  '6,-1,-26': -2,
  '6,-1,-14': 2,
  '-14,-1,-26': 2.4,
  '-14,-1,26': -2.4,
  '-30,1,-19': -2.2,
  '-38,1,-9': 2.5,
  '34,-1,20': -3,
  '30,-1,-4': 1.5,
  '-14,1,-26': -1.94,
  '-30,1,-4': -3.5,
};
export function roof(k, r, h, mat = 'run9_ceiling') {
  ceilingSlab(k, r, h, mat, 0.2);
  k.rainShelters.push({
    position: vec((r.minX + r.maxX) / 2, h / 2, (r.minZ + r.maxZ) / 2),
    size: vec(r.maxX - r.minX, h, r.maxZ - r.minZ),
  });
}
function walls(k, key, r, h, color) {
  for (const [turn, at, a, b, side] of [
    [0, r.minZ, r.minX, r.maxX, 1],
    [0, r.maxZ, r.minX, r.maxX, -1],
    [1, r.minX, r.minZ, r.maxZ, 1],
    [1, r.maxX, r.minZ, r.maxZ, -1],
  ]) {
    const edge = !turn && [-24, -30].includes(at);
    const holes = portals
      .filter(
        ([x, z, t]) =>
          t === turn &&
          (turn ? x : z) === at &&
          (turn ? z : x) > a &&
          (turn ? z : x) < b,
      )
      .map(([x, z, , w]) => [
        (turn ? z : x) - w / 2 - 0.16,
        (turn ? z : x) + w / 2 + 0.16,
        0,
        3.85,
      ]);
    if (!turn && at === -14 && a <= -2 && b >= 2)
      holes.push([-2.15, 2.15, 4.5, 8.1]);
    const axis = turn ? 'z' : 'x';
    if (!edge)
      segmentedWall(
        k,
        axis,
        at + side * 0.09,
        a,
        b,
        0,
        key === 'hala' ? 4.5 : h,
        WALL[key],
        holes.filter((o) => key !== 'hala' || o[2] < 4.5),
        0.18,
      );
    if (key === 'hala')
      segmentedWall(
        k,
        axis,
        at + side * 0.09,
        a,
        b,
        4.5,
        h,
        'run9_plaster',
        holes.filter((o) => o[3] > 4.5),
        0.18,
      );
    for (const [lo, hi] of spans(
      a + 0.24,
      b - 0.24,
      holes.filter((o) => o[2] === 0).map((o) => o.slice(0, 2)),
    )) {
      const strip = (c, y, len, height, depth, mat, offset = 0.18) =>
        box(
          k,
          turn ? at + side * (offset + depth / 2) : c,
          y,
          turn ? c : at + side * (offset + depth / 2),
          turn ? depth : len,
          height,
          turn ? len : depth,
          mat,
        );
      if (key === 'hala' && turn && at === 10 && lo >= 16) continue; // Lico szybu zastępuje lamperię.
      const mid = (lo + hi) / 2;
      if (key === 'hala') {
        const trimLo = turn ? lo : Math.max(lo, r.minX + 0.34);
        const trimHi = turn ? hi : Math.min(hi, r.maxX - 0.34);
        strip(
          (trimLo + trimHi) / 2,
          8.6,
          trimHi - trimLo,
          0.22,
          0.16,
          'mtr_navy',
        );
      }
      if (key !== 'hala' && !edge) {
        const trimLo = turn ? lo : Math.max(lo, r.minX + 0.25);
        const trimHi = turn ? hi : Math.min(hi, r.maxX - 0.25);
        strip(
          (trimLo + trimHi) / 2,
          h > 6 ? 3.9 : h - 0.3,
          trimHi - trimLo,
          0.05,
          0.07,
          key === 'kasy' ? 'light_panel' : 'neon_' + color,
        );
      }
      if (edge) continue;
      if (key === 'hala') {
        strip(mid, 0.7, hi - lo, 1.4, 0.06, 'mtr_navy');
        strip(mid, 1.43, hi - lo, 0.06, 0.08, 'vlt_brass');
      } else if (key === 'kasy') {
        strip(mid, 1.27, hi - lo, 0.08, 0.065, 'metal');
      } else {
        strip(mid, 0.12, hi - lo, 0.24, 0.06, 'metal');
        strip(mid, 0.74, hi - lo, 1, 0.04, 'mtr_navy');
        strip(mid, 1.27, hi - lo, 0.08, 0.065, 'vlt_brass');
      }
      for (let c = lo + 0.3; c < hi - 0.1; c += 4)
        if (
          !holes.some(
            ([left, right, bottom]) => bottom > 0 && c >= left && c <= right,
          )
        )
          if (key === 'hala')
            strip(c, (4.5 + h) / 2, 0.16, h - 4.5, 0.12, 'mtr_navy');
          else strip(c, h / 2, 0.13, h, 0.08, 'trim');
      if (
        hi - lo > 6 &&
        (key !== 'hala' || (turn && mid > 0)) &&
        (key !== 'kasy' || mid < 0)
      ) {
        const yaw = (turn + (side < 0 ? 2 : 0)) * Q;
        const spot =
          mid + (POSTER_SHIFT[`${at},${side},${Math.round(mid)}`] ?? 0);
        strip(spot, 1.99, 1.7, 0.94, 0.08, 'metal', 0.28);
        k.decal(
          'stn_poster_wall',
          turn ? at + side * 0.37 : spot,
          1.99,
          turn ? spot : at + side * 0.37,
          1.58,
          0.82,
          yaw,
          'wall',
          1,
        );
      }
    }
  }
}
export function shell(k) {
  for (const [, key, zone, h, color] of rooms) {
    const r = key === 'peron2' ? R(-30, 30, -38, -30) : zone;
    const floor = key.startsWith('peron') ? 'run9_platform' : 'run9_floor';
    if (key === 'hala') {
      for (const slab of [
        [-10, 10, -14, 17.7],
        [-10, 7.2, 17.7, 20.3],
        [9.8, 10, 17.7, 20.3],
        [-10, 10, 20.3, 22],
      ])
        deck(k, R(...slab), 0, floor, 1);
      for (const [a, b, c, d, glass] of [
        [-10, -3, -14, 22],
        [3, 10, -14, 22],
        [-3, 3, -14, -10],
        [-3, 3, 18, 22],
        [-3, 3, -10, 2, 1],
        [-3, 3, 6, 18, 1],
        [-3, -1, 2, 6, 1],
        [1, 3, 2, 6, 1],
      ])
        roof(k, R(a, b, c, d), h, glass ? 'glass_clear' : 'run9_ceiling');
      for (const z of [-10, 2, 6, 18])
        for (const [lo, hi] of spans(-2.94, 2.94, [
          [-1.06, -0.94],
          [0.94, 1.06],
        ]))
          box(k, (lo + hi) / 2, h - 0.08, z, hi - lo, 0.16, 0.12, 'metal', {
            ceiling: true,
          });
      for (const x of [-3, -1, 1, 3])
        box(k, x, h - 0.08, 4, 0.12, 0.16, 28, 'metal', { ceiling: true });
    } else {
      deck(k, r, 0, floor, 1);
      if (key.startsWith('peron')) {
        // Nad biegiem i kładką wiata ma wyniesioną nawę z prześwitem.
        for (const [a, b, top] of [
          [-30, -13, h],
          [-13, 13, 8],
          [13, 30, h],
        ])
          roof(k, R(a, b, r.minZ, r.maxZ), top);
      } else roof(k, r, h);
    }
    for (let z = r.minZ + 2; z < r.maxZ; z += 4) {
      if (key === 'hala' && z > 2 && z < 6) continue;
      const spans = key.startsWith('peron')
        ? [
            [-30, -13, 7],
            [-13, 13, 8],
            [13, 30, 7],
          ]
        : key === 'hala'
          ? [[r.minX + 0.18, r.maxX - 0.18, h]]
          : [[r.minX, r.maxX, h]];
      for (const [lo, hi, top] of spans)
        box(k, (lo + hi) / 2, top - 0.09, z, hi - lo, 0.18, 0.14, 'metal', {
          ceiling: true,
        });
    }
    walls(k, key, r, h, color);
  }
  for (const [x, z, t, w, plus, minus] of portals) {
    for (const side of [-1, 1]) {
      box(
        k,
        x + (t ? 0 : side * (w / 2 + 0.08)),
        1.7,
        z + (t ? side * (w / 2 + 0.08) : 0),
        t ? 0.52 : 0.16,
        3.4,
        t ? 0.16 : 0.52,
        'trim',
      );
      const yaw = (t + (side < 0 ? 2 : 0)) * Q;
      // Z parteru oba równoległe przejścia wskazuje jeden szyld między nimi.
      if (side > 0 && plus === 'peron1' && minus === 'hala') continue;
      k.neon(
        'stn_sign_' + (side > 0 ? plus : minus),
        x + Math.sin(yaw) * 0.29,
        // Rama windy zasłania belkę, więc jej szyld wisi na licu ramy.
        plus === 'winda' && side > 0 ? 3.77 : 3.62,
        z + Math.cos(yaw) * (plus === 'winda' && side > 0 ? 1.462 : 0.29),
        side < 0 && minus === 'stacja' ? 1.8 : 1,
        side < 0 && minus === 'stacja' ? 0.45 : 0.5,
        yaw,
        COLOR.warm,
        0,
      );
    }
    box(k, x, 3.62, z, t ? 0.56 : w + 0.32, 0.6, t ? w + 0.32 : 0.56, 'metal');
  }
  k.neon('stn_sign_peron1', 0, 3.6, -13.8, 1.3, 0.65, 0, COLOR.warm, 0);
  for (const [x, z, dir] of [
    [0, 34, 1],
    [14, -38, -1],
  ]) {
    deck(
      k,
      R(x - 2.4, x + 2.4, Math.min(z, z + dir), Math.max(z, z + dir)),
      0,
      'stn_terrazzo',
      1,
    );
    box(k, x, 1.7, z + dir * 1.14, 4.8, 3.4, 0.28, 'metal');
    for (const s of [-1, 1])
      box(k, x + s * 2.25, 1.7, z + dir * 0.5, 0.3, 3.4, 1, 'metal');
  }
  for (const s of [-1, 1]) {
    box(k, s * 2.08, 6.35, -14, 0.16, 3.1, 0.48, 'trim');
    k.neon(
      'stn_sign_' + (s > 0 ? 'peron1' : 'hala'),
      0,
      8.24,
      -14 + s * 0.27,
      0.8,
      0.4,
      s > 0 ? 0 : Math.PI,
      COLOR.warm,
      0,
    );
  }
  box(k, 0, 8.24, -14, 4.3, 0.45, 0.52, 'metal');
  k.deco('bw_freight_lift_frame', 14, 0, -37.16);
  // Płyta szyldu windy przykręcona do lica ramy.
  box(k, 14, 3.77, -36.61, 1.06, 0.56, 0.12, 'metal');
}
export function upper(k) {
  for (const r of [
    [-10, -7, -11, 16],
    [-7, -4, 5, 8],
    [-10, 10, -14, -11],
    [7, 10, -11, 17.7],
    [-2, 2, -36, -14],
  ])
    deck(k, R(...r), 4.8, 'run9_floor', 0.28);
  // Listwy tuż pod licem, poprzeczne oprawy na spodzie trzech skrzydeł galerii.
  for (const [alongZ, edge, start, end] of [
    [true, -7, -11, 16],
    [false, -11, -7, 7],
    [true, 7, -11, 17.7],
  ]) {
    const trimStart = alongZ ? start + 0.045 : start;
    const mid = (trimStart + end) / 2;
    box(
      k,
      alongZ ? edge : mid,
      4.495,
      alongZ ? mid : edge,
      alongZ ? 0.09 : end - start,
      0.09,
      alongZ ? end - trimStart : 0.09,
      'neon_amber',
    );
    for (let at = start + 2; at < end; at += 4) {
      const center = edge + Math.sign(edge) * 1.5;
      box(
        k,
        alongZ ? center : at,
        4.49,
        alongZ ? at : center,
        alongZ ? 2.6 : 0.3,
        0.06,
        alongZ ? 0.3 : 2.6,
        'light_panel',
      );
    }
  }
  for (const [a, b] of [
    [
      [-5.5, 0, 18],
      [-5.5, 4.8, 8],
    ],
    [
      [-12, 0, -19],
      [-2, 4.8, -19],
    ],
    [
      [12, 0, -34.5],
      [2, 4.8, -34.5],
    ],
  ]) {
    const from = vec(...a),
      to = vec(...b);
    k.p.ramp({ from, to, width: 3, material: 'run9_floor' });
    const alongZ = from.x === to.x,
      angle = Math.atan2(4.8, 10);
    for (const s of [-1, 1])
      for (const [dy, h, mat] of [
        [0.53, 1, alongZ ? 'mtr_navy' : 'glass_clear'],
        [1.06, 0.09, 'trim'],
      ]) {
        box(
          k,
          (from.x + to.x) / 2 + (alongZ ? s * 1.47 : 0),
          2.4 + dy,
          (from.z + to.z) / 2 + (alongZ ? 0 : s * 1.47),
          alongZ ? 0.09 : Math.hypot(10, 4.8),
          h,
          alongZ ? Math.hypot(10, 4.8) : 0.09,
          mat,
          {
            rotation: vec(
              alongZ ? angle : 0,
              0,
              alongZ ? 0 : Math.sign(to.x - from.x) * angle,
            ),
          },
        );
      }
  }
  for (const [t, at, a, b] of [
    [1, -7, -11, 5],
    [1, -7, 8, 16],
    [0, 16, -10, -7],
    [0, 5, -6.955, -4.045],
    [1, -4, 5, 8],
    [1, 7, -11, 17.7],
    [0, -11, -6.955, 6.955],
    [1, -2, -36, -20.5],
    [1, -2, -17.5, -14],
    [1, 2, -33, -14],
    [0, -36, -1.955, 1.955],
  ]) {
    const segments =
      t && Math.abs(at) === 2
        ? spans(a, Math.min(b, -14.3), [[-24.14, -23.86]])
        : [[a, b]];
    for (const [from, to] of segments)
      for (const [y, h, mat] of [
        [5.33, 1.06, (t ? a : at) < -14 ? 'glass_clear' : 'mtr_navy'],
        [5.88, 0.1, 'trim'],
      ])
        box(
          k,
          t ? at : (from + to) / 2,
          y,
          t ? (from + to) / 2 : at,
          t ? 0.09 : to - from,
          h,
          t ? to - from : 0.09,
          mat,
        );
  }
  // Szkło nad poręczą zamyka możliwość przeskoczenia na dach wagonu.
  for (const x of [-2, 2])
    for (const [lo, hi] of spans(-33, -20.5, [[-24.14, -23.86]]))
      box(k, x, 6.275, (lo + hi) / 2, 0.09, 0.69, hi - lo, 'glass_clear');
  // Nad torem kładka jest szklanym tunelem: przez niższą szybę dało się wyskoczyć na dachy.
  for (const x of [-2, 2]) box(k, x, 7.36, -27, 0.09, 1.48, 6, 'glass_clear');
  box(k, 0, 8.12, -27, 4.3, 0.08, 6, 'glass_clear');
  // Dwustronna bramownica na granicy peronów, nad odkrytym przęsłem.
  for (const side of [-1, 1]) {
    box(k, side * 2.08, 6.42, -24, 0.16, 3.24, 0.28, 'trim');
    k.neon(
      'stn_sign_' + (side > 0 ? 'peron2' : 'peron1'),
      0,
      8.21,
      -24 + side * 0.16,
      0.72,
      0.36,
      side > 0 ? 0 : Math.PI,
      COLOR.warm,
      0,
    );
  }
  box(k, 0, 8.21, -24, 4.32, 0.38, 0.3, 'metal');
  // Trzy ściany obudowy stoją poza obrysem ruchomej kabiny.
  k.solid(R(7.2, 9.8, 17.7, 20.3), -1, -0.1, 'concrete');
  box(k, 7.11, 3.88, 19, 0.18, 7.76, 2.96, 'metal');
  box(k, 8.5, 3.88, 20.4, 2.6, 7.76, 0.18, 'metal');
  box(k, 9.875, 3.88, 19, 0.15, 7.76, 2.96, 'metal');
}

/** Gołe ściany zabudowują nisze, budki, saloniki, tablice i skrytki; portale zostają wolne. */
export function cladding(k) {
  const seen = reserveWallPrints(k, obstacles(k));
  for (const [x, z, t, w] of portals) {
    const u = w / 2 + 0.35;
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
  const [NICHE, PHONES, NEWS, BOARD, LOCKERS] = [
    'alcove',
    'phones',
    'news',
    'board',
    'lockers',
  ].map((id) => 'run9_wall_' + id);
  for (const [key, modules, limit, y = 0] of [
    ['kasy', [BOARD, NEWS, PHONES], 6],
    ['pasaz', [NEWS, NICHE, PHONES], 9],
    ['bagaz', [LOCKERS, LOCKERS, NICHE], 9],
    ['hala', [NICHE, BOARD, PHONES], 8],
    ['kontrola', [NICHE, LOCKERS], 6],
    ['poczekalnia', [NICHE, PHONES, NEWS], 7],
    ['peron1', [NICHE, NEWS, BOARD, PHONES], 10],
    ['peron2', [NICHE, BOARD, LOCKERS], 9],
    ['hala', [NICHE, BOARD], 8, 4.8],
  ]) {
    const r = rooms.find((room) => room[1] === key)[2];
    dressWalls(
      k,
      { r: [r.minX, r.maxX, r.minZ, r.maxZ], inset: 0.27, y },
      modules,
      { height: 3.5, pitch: 3.6, limit, seen, reach: 0.14 },
    );
  }
}
