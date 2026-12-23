import { box, prop, Q, COLOR, vec } from './_run3Kit.mjs';
import { rooms } from './_run9Kit.mjs';

const eggs = [
  ['kamienna', -7.72, -13.6, 0, 0.98, 0.49],
  ['reka', 24, 30.4, 2, 1.2, 1.8],
  ['bar', -28.1, 11, 1, 1.2, 1.8],
  ['skan', 13.45, -7.43, 0, 1.2, 1.8],
  ['kapsuly', -26.65, -7.5, 1, 1.2, 1.8],
  ['peron', 9, -22.8, 0, 1, 0.5],
  ['nadia', 20, 20.46, 0, 0.45, 0.45],
  ['iskra', -5, 25.02, 0, 0.9, 0.45],
  ['automat', -23, 3.44, 2, 0.9, 0.45],
  ['miejsce', 0, -29.04, 0, 1, 0.5],
  ['opoznienie', 18.15, -16.6, 2, 1, 0.5],
  ['bagaz', 20, -35.8, 0, 1, 0.5],
];
function look(name, x, z, floorY, tx, ty, tz) {
  return {
    name,
    x,
    z,
    floorY,
    yaw: (Math.atan2(x - tx, z - tz) * 180) / Math.PI,
    pitch:
      (Math.atan2(ty - floorY - 1.65, Math.hypot(x - tx, z - tz)) * 180) /
      Math.PI,
  };
}
export const shots = [
  ...[
    [
      [0, 31, 0, 0, 0.9, 22.85],
      [4, 27, 0, 9, 1.6, 24],
    ],
    [
      [-21, 13, 0, -28.9, 1.3, 12],
      [-20, 32, 0, -26, 1.6, 22],
    ],
    [
      [17, 10, 0, 20, 1.5, 20],
      [23, 23, 0, 24, 1.8, 32],
    ],
    [
      [1, 17, 0, 0, 6.5, 0],
      [0, -12, 4.8, 0, 6, 2],
    ],
    [
      [20, 3, 0, 15, 1.7, -8],
      [12, -10, 0, 28.4, 1.6, -5],
    ],
    [
      [-20, 3, 0, -28, 1.6, -5],
      [-20, -10, 0, -16, 1.5, -12],
    ],
    [
      [23, -18.5, 0, 8, 2, -16],
      [-18, -18.5, 0, -24, 2, -25],
    ],
    [
      [20, -34, 0, 20, 1.6, -27],
      [14, -32, 0, 14, 2.5, -38],
    ],
  ].flatMap((pair, i) =>
    pair.map((a, j) => look('s' + (i + 1) + (j ? 'b' : 'a'), ...a)),
  ),
  look('hala-swietlik', 1, 13, 0, 0, 11.8, 4),
  look('hala-galeria', 8.4, 9, 4.8, -8, 5, -6),
  look('peron-pociag', 12, -17.7, 0, 21, 1.7, -27),
  look('wagon-srodek', -5, -27, 0, 7, 1.2, -27),
  look('kladka-tor', 0, -23, 4.8, 17, 3, -27),
  look('tor-miasto', 25.7, -22.65, 0, 48, 10, -37),
  look('winda-dol', 6, 14, 0, 8.5, 1.5, 17.7),
  look('winda-gora', 8.5, 12, 4.8, 8.5, 6.3, 17.7),
  ...eggs.map(([, x, z, t], i) =>
    look(
      'ee' + String(i + 1).padStart(2, '0'),
      x + 2 * Math.sin(t * Q),
      z + 2 * Math.cos(t * Q),
      0,
      x,
      1.6,
      z,
    ),
  ),
];
const accents = [
  [
    [-6, 26],
    [6, 25],
    [-5, 30],
    [6, 30],
  ],
  [
    [-25, 12],
    [-16, 13],
    [-24, 25],
    [-16, 30],
  ],
  [
    [15, 14],
    [25, 14],
    [15, 26],
    [24, 30],
  ],
  [
    [-4, -7],
    [4, -7],
    [-3, 13],
    [4, 13],
  ],
  [
    [14, -9],
    [23, -10],
    [14, 2],
    [24, 2],
  ],
  [
    [-24, -9],
    [-14, -9],
    [-24, 1],
    [-16, 2],
  ],
  [
    [-23, -19],
    [-16, -20],
    [15, -19],
    [24, -19],
  ],
  [
    [-24, -34],
    [-16, -35],
    [16, -34],
    [25, -35],
  ],
];
const WARM_TINT = '#ffd3a0';
function lighting(k) {
  for (const [i, [, key, r, h, color]] of rooms.entries()) {
    const platform = key.startsWith('peron');
    const roofHeight = (x) => (platform && Math.abs(x) < 13 ? 8 : h);
    const baseZ = key === 'peron2' ? -34 : (r.minZ + r.maxZ) / 2;
    for (const [x, z] of accents[i]) {
      const top = roofHeight(x);
      const y = top - (key === 'hala' ? 3 : 1.55);
      const accent =
        key === 'peron2' && (x === -16 || x === 16) ? 'blue' : color;
      box(k, x, (top + y) / 2, z, 0.035, top - y, 0.035, 'trim');
      box(
        k,
        x,
        y,
        z,
        0.9,
        0.09,
        0.12,
        key === 'kasy' ? 'light_panel' : 'neon_' + accent,
      );
      k.light(
        x,
        y - 0.12,
        z,
        COLOR[accent],
        key === 'kontrola' ? 16 : key === 'hala' ? 42 : 28,
        10,
        {
          groundGlow: false,
          floorY: 0,
        },
      );
    }
    if (key === 'hala') {
      const lampBottom = 6.9;
      const rodBottom = lampBottom + 1.4;
      const options = { groundGlow: false, floorY: 0 };
      // Druga lampa wisi za zegarem, poza jego obrysem.
      for (const z of [-8, 18]) {
        prop(k, 'bw_stn_pendant_lamp', 0, z, lampBottom);
        box(k, 0, (rodBottom + h) / 2, z, 0.045, h - rodBottom, 0.045, 'metal');
        k.light(0, lampBottom - 0.12, z, WARM_TINT, 115, 26, options);
      }
      for (const x of [-8.2, 8.2]) {
        box(k, x, 4.06, 2, 0.05, 0.92, 0.05, 'metal');
        box(k, x, 3.57, 2, 0.36, 0.06, 2.4, 'light_panel');
        k.light(x, 3.3, 2, COLOR.amber, 46, 14, options);
      }
      continue;
    }
    const basePower = platform ? 24 : 22;
    for (let j = 0; j < 6; j++) {
      const columnX = r.minX + ((r.maxX - r.minX) * ((j % 3) + 1)) / 4;
      // Środkowa kolumna omija kładkę i bieg rampy na danym peronie.
      const x =
        platform && columnX === 0 ? (key === 'peron1' ? 5 : -5) : columnX;
      const z =
        baseZ +
        (j < 3 ? -1 : 1) *
          (key === 'peron2' ? 1 : platform ? 1.65 : (r.maxZ - r.minZ) / 4);
      const top = roofHeight(x);
      const lit =
        key === 'kontrola' ? [1, 2, 4].includes(j) : j === 0 || j === 5;
      const y = top - 1.4;
      prop(k, 'bw_stn_pendant_lamp', x, z, y);
      if (lit)
        k.light(x, y - 0.12, z, WARM_TINT, basePower, 13, {
          groundGlow: false,
          floorY: 0,
        });
    }
  }
  for (const x of [-5, 5]) {
    box(k, x, 7.6, -12.52, 0.12, 0.08, 1.5, 'metal');
    box(k, x, 7.54, -11.8, 1.4, 0.08, 0.12, 'light_panel');
    k.light(x, 7.39, -11.8, COLOR.amber, 19, 10, {
      groundGlow: false,
      floorY: 4.8,
    });
  }
  // Kule zegara i obręcz żurawi: dwa główne światła hali.
  k.light(0, 3.5, 1.9, WARM_TINT, 60, 16, {
    groundGlow: false,
    floorY: 0,
    priority: 4,
  });
  k.light(0, 10.7, 11.5, WARM_TINT, 130, 22, {
    groundGlow: false,
    floorY: 0,
    priority: 4,
  });
}
function screen(k, x, y, z, w, h, t, texture, stand = false) {
  const yaw = t * Q;
  const bx = x - Math.sin(yaw) * 0.067;
  const bz = z - Math.cos(yaw) * 0.067;
  box(
    k,
    bx,
    y,
    bz,
    t % 2 ? 0.12 : w + 0.1,
    h + 0.1,
    t % 2 ? w + 0.1 : 0.12,
    'metal',
  );
  if (stand) {
    const height = y - (h + 0.1) / 2;
    box(k, bx, height / 2, bz, 0.08, height, 0.08, 'metal');
  }
  k.decal(texture, x, y, z, w, h, yaw, 'wall', 1);
}
export function dress(k) {
  lighting(k);
  for (const [texture, x, z, w, h, yaw] of [
    ['floor_arrow', 0, 27, 2, 2, 0],
    ['floor_stop', -21, 12, 1.8, 1.8, Q],
    ['floor_pallet_bay', 23, 15, 2, 2, 0],
    ['off_elevator_floor_zone', 8.4, 16.2, 2.1, 1.05, 0],
    ['med_floor_wayline', 18, -4, 5, 0.625, Q],
    ['floor_lane_line', -20, -8, 5, 1.094, Q],
  ])
    k.decal(texture, x, 0.014, z, w, h, yaw);
  for (const [x, z] of [
    [0.5, 4.6],
    [-26, -34.7],
  ])
    k.decal('floor_hazard', x, 0.018, z, 2, 2);
  for (const [id, x, z, t, w, h] of eggs)
    screen(k, x, 1.6, z, w, h, t, 'stn_ee_' + id, id !== 'opoznienie');
  for (const [x, z] of [
    [-3, 28],
    [-3, 15],
  ]) {
    box(k, x, 1.55, z + 0.151, 0.7, 1.04, 0.072, 'metal');
    k.decal('stn_map_network', x, 1.55, z + 0.194, 0.68, 1.02, 0, 'wall', 1);
  }
  screen(k, -29.72, 2.75, 14, 1.2, 1.8, 1, 'stn_menu_bar');
  for (const z of [-10, 0])
    screen(k, 26.99, 1.75, z, 1.05, 1.52, -1, 'stn_screen_helixa', true);
  // Płyta z numerami stoi na górnym pokładzie kapsuł, nad żaluzjami.
  for (const x of [-25, -16, -12]) {
    box(k, x, 2.8, -11.02, 1.8, 0.4, 0.12, 'metal');
    k.decals.push({
      texture: 'stn_pod_numbers',
      surface: 'wall',
      position: vec(x, 2.8, -10.953),
      size: { w: 1.7, h: 0.34 },
      yaw: 0,
      opacity: 1,
      textureBand: [0.3, 0.7],
    });
  }
  box(k, 18.15, 1.6, -16.385, 0.14, 0.16, 0.08, 'metal');
  for (const [x, z] of [
    [0.1, 3.4],
    [-0.3, 5.1],
  ]) {
    k.decal(
      x > 0 ? 'puddle1' : 'puddle2',
      x,
      x > 0 ? 0.015 : 0.021,
      z,
      2.6,
      2.4,
    );
    k.fx('drip', x, 11.95, z, 0.85);
  }
  for (const side of [-1, 1]) {
    box(k, side * 55, -1.9, -27, 50, 1.4, 6, 'concrete');
    for (const x of [39, 56, 73])
      box(k, side * x, -13, -27, 2, 21, 3, 'concrete');
  }
  for (const [i, [x, z, h, w]] of [
    [-48, -42, 25, 8],
    [-60, -17, 37, 11],
    [-75, -30, 50, 10],
    [52, -41, 34, 9],
    [65, -18, 39, 10],
    [79, -33, 48, 10],
  ].entries()) {
    box(k, x, h / 2 - 13, z, w, h, 8, 'facade');
    k.signs.push({
      kind: i % 2 ? 'holo' : 'neon',
      texture: [
        'hotel',
        'holo_helixa',
        'implants',
        'holo_drink',
        'iskra_mono',
        'holo_koi',
      ][i],
      position: vec(x - Math.sign(x) * (w / 2 + 0.02), h - 16, z),
      size: { w: 5.2, h: i % 2 ? 3 : 2.6 },
      yaw: -Math.sign(x) * Q,
      tint: [COLOR.amber, COLOR.blue, COLOR.violet][i % 3],
      flicker: { pattern: i % 2 ? 'buzz' : 'pulse', periodS: 2 + i * 0.3 },
    });
  }
}
