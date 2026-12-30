import { box, prop, Q, COLOR, vec } from './_run3Kit.mjs';
import { panel, rooms } from './_run6Kit.mjs';
import { topAt, verticalRange } from '../lib/geometry.mjs';

const drainPositions = {
  1: { 8.1: [-28.7, 9.35], 13.5: [-29.25, 13.5], 18.9: [-29.25, 18.9] },
  3: { '-6.5': [-26.4, -6.5] },
  4: { '-6.5': [11.1, -7.15], 4.3: [11.3, 3.6] },
  5: { '-11.9': [-8.5, -11.9], '-1.1': [-8.7, -3.1], 20.5: [-4.75, 19.9] },
  6: { '-25.1': [-25.1, -25.1], '-19.7': [-25.1, -17.9] },
};

export const eggs = [
  ['zupa', -25.16, 1.6, 8.55, 1.2, 1.8, 1, { baseY: 0 }],
  ['pokaz', 4.2, 1.6, -11.9, 1.2, 1.8, 1, { baseY: 0 }],
  ['list_gonczy', 3.41, 1.95, 33.67, 1.2, 1.8, 2, { depth: 0.15 }],
  ['nadia', 14, 0.55, 25.38, 0.45, 0.45, 2],
  ['cennik', -23.21, 1.6, -10, 1.2, 1.8, 1, { baseY: 0 }],
  ['origami', -17.34, 0.72, -20.2, 0.45, 0.45, null],
  ['herbata', -17, 1.6, -31.42, 0.96, 0.48, 0, { baseY: 0 }],
  ['kamienna', 17.65, 2.1, -37.7, 1.1, 0.55, 0, { depth: 0.13 }],
  ['dyplom', 29.69, 1.6, -4, 1.2, 1.2, -1, { depth: 0.13 }],
  ['ulotka', -7.65, 1.6, 17.79, 1.2, 1.8, 2, { depth: 0.14 }],
  ['kot', -7.8, 1.6, 23.53, 0.94, 0.47, 0, { baseY: 0 }],
  ['parasolki', 2, 1.6, -23.74, 1.16, 0.58, 0, { depth: 0.16 }],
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
      [0, 24, 0, 0, 3.2, 34],
      [2, 31, 0, -7, 1.5, 24],
    ],
    [
      [-20, 32, 0, -25, 1.6, 12],
      [-20, 8, 0, -14, 1.4, 24],
    ],
    [
      [22.8, 9, 0, 20, 0.82, 22],
      [24, 32, 0, 14, 1.5, 15],
    ],
    [
      [-20, 4, 0, -26, 1.8, -10],
      [-21, -12, 0, -15, 1.7, 2],
    ],
    [
      [20, 4, 0, 15, 1.6, -8],
      [22, -12, 0, 25, 1.5, 2],
    ],
    [
      [0, 19, 0, 0, 2.5, -11],
      [-4, -5, 0, 5, 3, 15],
    ],
    [
      [-9.3, -16.7, 0, -17, 0.52, -27.6],
      [-26.5, -31.7, 4.2, -13, 4.9, -35],
    ],
    [
      [12, -27.6, 0, 25.5, 1.7, -31.1],
      [14, -35, 0, 2, 2, -24],
    ],
  ].flatMap((pair, i) =>
    pair.map((a, j) => look('t' + (i + 1) + (j ? 'b' : 'a'), ...a)),
  ),
  look('t1c', 2.4, 32, 0, -5.05, 1.42, 26.85),
  look('t6c', -1.5, 16, 0, -3.8, 1.25, 1.5),
  look('plac-szczelina', -2.65, 10.1, 0, -1.96, 3.1, 19.4),
  look('plac-scena', 0, 0, 0, 0, 2.8, -11),
  look('dok-miasto', 16, -16.5, 4.2, 59, 8, -31),
  look('gora-kladka', 0, 6.6, 4.2, 2.33, 1.4, -10.5),
  look('gora-antresola', -20, -31.1, 4.2, -11, 1.25, -23.5),
  ...eggs.map(([, x, y, z, , , t], i) =>
    look(
      'ee' + String(i + 1).padStart(2, '0'),
      x + (t === null ? 0 : 2 * Math.sin(t * Q)),
      z + (t === null ? 0.035 : 2 * Math.cos(t * Q)),
      y - 1.65 + (t === null ? 2 : 0),
      x,
      y,
      z,
    ),
  ),
];
export function dress(k, p) {
  // Zapasy pozostawione na trasach dostaw oraz pod galeriami.
  for (const [x, z] of [
    [2.25, 3],
    [-1.45, 8.3],
    [2.05, 10.8],
    [-24, -32],
    [-10, -32],
    [-2.25, -7.3],
    [-1.4, 27.2],
    [18.3, -24.7],
    [18.4, -19.6],
    [-20.3, 10.8],
    [-19.7, 16],
    [-20.3, 21],
    [-19.7, 26],
    [0.8, -32],
    [0.8, -19.5],
    [6, -19.5],
    [11, -19.5],
  ])
    chest(k, x, z);
  for (const [x, z] of [
    [-8.7, 25],
    [-5.2, 23.7],
    [-5.0, 31.6], // przed skrzynkami straganów (z 33,05), nie między nimi
    [-8.7, 31],
    [8.7, 24],
    [6.4, 23.8],
    [8.7, 32],
    [21, -9],
    [28, -8],
    [28, -4],
    [28, 0],
    [12, -11],
    [12, -6],
    [12, 1],
    [20, 1],
  ])
    chest(k, x, z);
  prop(k, 'trm_crate_secure', 7.05, 28.45, 0, 0);
  k.deco('bw_targ_crate_stack', 7.05, 1.03, 28.45, 0, 0.7);
  box(k, 7.05, 1.555, 28.45, 0.84, 1.05, 0.63, 'metal', { visible: false });
  for (const [id, x, y, z, w, h, t, mount] of eggs) {
    if (t === null) {
      box(k, x, y - 0.03, z, w + 0.04, 0.05, h + 0.04, 'wood');
      k.decal('targ_ee_' + id, x, y, z, w, h, 0, 'floor', 1);
      for (const [dx, dy, sx, sy, tilt] of [
        [0.42, 0.05, 0.28, 0.1, -0.14],
        [0.53, 0.16, 0.12, 0.16, -0.4],
        [0.61, 0.25, 0.04, 0.14, -0.5],
      ])
        box(k, x + dx, y + dy, z, sx, sy, 0.1, 'light_panel', {
          rotation: vec(0, 0, tilt),
        });
    } else panel(k, x, y, z, w, h, t, 'targ_ee_' + id, mount);
  }
  box(k, 0, 4.96, -12.132, 3.4, 0.62, 0.324, 'rubber');
  k.neon('targ_sign_scena', 0, 4.96, -11.96, 3.2, 0.56, 0, COLOR.violet, 0);
  const surfaces = k.arena.toRoom().blocks.filter((b) => b.walkable);
  const floorBelow = (x, y, z) =>
    Math.max(
      ...surfaces
        .map((b) => topAt(b, x, z))
        .filter((top) => top !== undefined && top < y),
    );
  const lightPower = [46, 60, 68, 47, 51, 85, 105, 85];
  for (const [i, [, , r, h]] of rooms.entries()) {
    const warmHall = [0, 1, 6].includes(i);
    const xs = i === 6 ? 8 : i === 0 ? 2 : warmHall ? 4 : 3,
      zs = i === 6 ? 8 : i === 0 ? 10 : 4;
    // Budżet 64 świateł: barwę stref niosą akcenty, więc z ciepłej bazy świeci co trzecia oprawa
    // (w gabinecie co druga, w wysokiej herbaciarni każda).
    let lit = 0;
    for (let a = 0; a < xs; a++)
      for (let b = 0; b < zs; b++) {
        const x =
            i === 6
              ? a === 3
                ? -18.1
                : -27.5 + a * 3
              : r.minX + ((a + 0.5) * (r.maxX - r.minX)) / xs,
          z = r.minZ + ((b + 0.5) * (r.maxZ - r.minZ)) / zs;
        if (
          (i === 5 && Math.abs(x) > 1 && Math.abs(x) < 3) ||
          (i === 7 && x > 24)
        )
          continue;
        const powered =
          i === 6
            ? [2, 4, 6].includes(a) && [2, 5].includes(b)
            : i === 0
              ? [2, 5, 7].includes(b)
              : (a + b) % 2 === 0;
        const amber = !powered && (a + 2 * b) % 7 === 0;
        // Lampiony antresoli wiszą tuż pod stropem, ponad głowami na pomoście (y=4,2).
        const suspension = [0.5, 3.45, 1.15, 1.15, 1.15, 2.6, 0.2, 2.6][i];
        const mount = h - suspension;
        if (suspension)
          box(k, x, h - suspension / 2, z, 0.055, suspension, 0.055, 'metal', {
            ceiling: true,
          });
        const y = mount - (warmHall ? 0.9 : 0.13);
        if (warmHall) {
          box(k, x, mount - 0.055, z, 0.12, 0.11, 0.12, 'trim', {
            ceiling: true,
          });
          k.deco(
            'bw_targ_paper_lantern' + (amber ? '_amber' : ''),
            x,
            y - 0.1,
            z,
          );
        } else {
          box(k, x, mount - 0.05, z, 1.52, 0.1, 0.36, 'metal', {
            ceiling: true,
          });
          box(k, x, y, z, 1.44, 0.07, 0.28, 'light_panel', { ceiling: true });
        }
        const lightY = y - (warmHall ? 0.16 : 0.36);
        if (powered && lit++ % (i === 6 ? 1 : i === 4 ? 2 : 3) === 0) {
          const floorY = floorBelow(x, lightY, z);
          // Lampion 2 m nad deskami antresoli świeci słabiej niż nad halą, inaczej wypala podłogę i strop.
          const power = i === 6 && floorY > 4 ? 46 : lightPower[i];
          k.light(x, lightY, z, COLOR.warm, power, 16, {
            groundGlow: false,
            floorY,
          });
        }
      }
    // Niskie skrzynie kupieckie z listwami i pokrywą, wzdłuż tylnych ścian.
    const outer = i === 7 ? r.minZ + 0.95 : r.maxZ - 0.95;
    for (let x = r.minX + 1.1; x < r.maxX - 0.7; x += 1.58) {
      if (
        (i === 6 && x < -25.5) ||
        !p.free(x, outer, 0, 0.72) ||
        [
          [0, 34],
          [0, 22],
          [-20, 6],
          [20, 6],
          [-20, -14],
          [-7, -14],
          [5, -14],
          [22, -14],
          [14, -38],
        ].some(([gx, gz]) => Math.abs(x - gx) < 2.9 && Math.abs(outer - gz) < 2)
      )
        continue;
      chest(k, x, outer);
    }
    for (let z = r.minZ + 2.1; z < r.maxZ - 1; z += 5.4) {
      // Numery stanowisk tylko tam, gdzie stoją kramy: w alei garkuchni i na placu.
      if (i === 1 || (i === 5 && z > -8))
        k.decal(
          'targ_floor_stall_marks',
          (r.minX + r.maxX) / 2 + 0.7,
          0.016,
          z,
          2.5,
          0.59,
        );
      const [grateX, grateZ] = drainPositions[i]?.[Number(z.toFixed(1))] ?? [
        r.minX + 1.3,
        z,
      ];
      k.deco('city_vent_grate', grateX, 0, grateZ);
    }
    // W hali środkowej róg jest ciaśniejszy (słup): mniejszy plakat. W gabinecie róg zajmuje ściana szuflad i moduł części.
    const tight = r.minZ === -14;
    if (i !== 7 && r.minX + r.minZ !== -44)
      panel(
        k,
        r.minX + 0.34,
        2.05,
        r.minZ + (tight ? 0.9 : r.minX === -30 && r.minZ === -38 ? 4 : 2),
        tight ? 1.3 : 2.5,
        tight ? 0.63 : 1.22,
        1,
        'targ_poster_wall',
        { depth: 0.16 },
      );
  }
  for (const [x, z, turn = 0] of [
    [-26, 16.5, 1],
    [-14, 23.5, -1],
    [14, 18],
    [20, 22],
    [-16, -3, -1],
    [-24, 3, 1],
    [-17, -32],
  ])
    panel(k, x + turn * 0.89, 1, turn ? z : z + 0.89, 1, 0.4, turn, 'targ_price_tags', { baseY: 0 });
  for (const z of [9.5, 16.5, 23.5, 30.5]) {
    box(k, -22.65, 3.47, z + 1.38, 3.8, 0.065, 0.06, 'trim');
    panel(k, -22.65, 3.28, z + 1.52, 1.55, 0.48, 0, 'targ_tarp_pattern');
  }
  for (const x of [-2, 2])
    for (const z of [-6, 2, 10, 18]) {
      k.decal(z > 5 ? 'puddle1' : 'puddle2', x, 0.013, z, 1.8, 3.4);
      k.fx('drip', x + Math.sign(x) * 0.96, 9.93, z, 0.8);
    }
  for (const z of [-21, -30, -35]) {
    k.fx('drip', 23.97, 9.95, z, 0.65);
    k.decal('puddle2', 26, 0.016, z, 3, 2);
  }
  // Linia opraw poniżej kładki rozświetla mokry bruk, dwie listwy oświetlają witryny części.
  for (const [x, y, z, color] of [
    [-4.8, 2.65, 5.5, 'warm'],
    [-20.5, 2.65, -33, 'warm'],
    [4.8, 2.65, 5.5, 'warm'],
    [-6, 2.2, 30.6, 'amber'],
    [-24.8, 2, 16.5, 'amber'],
    [-15.2, 2, 23.5, 'amber'],
    [26.8, 2.15, 14, 'green'],
    [26.8, 2.15, 23, 'green'],
    [26.7, 1.85, -10.4, 'green'],
    [-24, 2.86, -3, 'violet'],
    [-16, 2.86, 3, 'violet'],
    [-17, 2.52, -32, 'amber'],
  ]) {
    box(k, x, y + 0.06, z, 1.35, 0.12, 0.23, 'metal');
    if (color === 'warm') box(k, x, 3.32, z, 0.06, 1.2, 0.06, 'trim');
    else box(k, x - 0.63, (y + 0.06) / 2, z, 0.07, y + 0.06, 0.09, 'trim');
    box(
      k,
      x,
      y - 0.025,
      z,
      1.25,
      0.055,
      0.19,
      color === 'warm' ? 'light_panel' : 'neon_' + color,
    );
    k.light(
      x,
      y - 0.12,
      z,
      COLOR[color],
      color === 'warm' ? 46 : z === -32 ? 10 : 18,
      color === 'warm' ? 12 : 6,
      {
        groundGlow: false,
        floorY: 0,
      },
    );
  }
  for (const x of [-2.88, 2.88])
    k.light(x, 4.37, -11.6, COLOR.violet, 30, 16, {
      floorY: 1.2,
      groundGlow: false,
    });
  // Rama sceny: świecące listwy na słupach i belce.
  for (const s of [-1, 1])
    box(k, s * 3.72, 3.17, -12.05, 0.07, 3.7, 0.07, 'neon_violet');
  box(k, 0, 5.34, -12.03, 7.4, 0.07, 0.07, 'neon_violet');
  // Ogłoszenia i ekrany na pustych ścianach hali rybnej i gabinetu.
  for (const [texture, x, y, z, w, h, t] of [
    ['targ_poster_wall', 13.6, 2.3, 6.34, 2.5, 1.22, 0],
    ['targ_menu_board', 26.4, 2.2, 6.34, 1.2, 1.7, 0],
    ['targ_screen_show', 10.34, 2.1, 21, 1.6, 2.16, 1],
    ['targ_screen_show', 14, 2.05, -13.66, 1.5, 2.02, 0],
    ['targ_poster_wall', 17.4, 2.3, -13.66, 2.5, 1.22, 0],
    ['targ_screen_show', 27, 2.05, -13.66, 1.5, 2.02, 0],
  ])
    panel(k, x, y, z, w, h, t, texture, { depth: 0.16 });
  // Akcenty osadzone pod najbliższym stropem albo pomostem.
  const mounts = k.arena
    .toRoom()
    .blocks.filter(
      (b) => b.walkable || (b.ceiling && Math.max(b.size.x, b.size.z) >= 4),
    );
  for (const [color, y, power, points] of ACCENTS)
    for (const [x, z] of points) {
      // Pod galeriami placu światło dają oprawy powyżej; akcent przy murze zostawiał białą plamę.
      const shine = Math.abs(x) !== 7.6;
      // Każdy akcent ma widoczne źródło: świetlówkę na lince od stropu albo spodu pomostu.
      const top = Math.min(
        ...mounts
          .map((b) => verticalRange(b, x, z)?.min ?? Infinity)
          .filter((underside) => underside > y + 0.19),
      );
      box(k, x, y + 0.15, z, 0.9, 0.07, 0.07, 'neon_' + color);
      box(k, x, (y + 0.19 + top) / 2, z, 0.03, top - y - 0.19, 0.03, 'trim');
      if (shine)
        k.light(
          x,
          y,
          z,
          COLOR[color],
          power * (z < -20 && x < -4 ? 0.6 : 1),
          12,
          {
            floorY: floorBelow(x, y, z),
            groundGlow: false,
          },
        );
    }
  // Spody pomostów antresoli i strop doku: świecące listwy zamiast czarnej pustki.
  for (const [x, z, w, d] of [
    [-17, -33.4, 24, 0.12],
    [-17, -36.2, 24, 0.12],
    [-5.8, -24, 0.12, 10],
  ])
    box(k, x, 3.84, z, w, 0.05, d, 'neon_amber', { ceiling: true });
  for (const z of [-33.5, -28.5, -23.5, -18.5])
    box(k, 10, 9.76, z, 26, 0.05, 0.12, 'neon_blue', { ceiling: true });
  // Wnętrze wagonu stacji Kamienna: ciepłe i zielone światło zamiast granatowej czerni.
  for (const [z, color, power] of [
    [-34, 'amber', 14],
    [-26, 'green', 8],
    [-18, 'amber', 14],
  ]) {
    box(k, 32.6, 3.375, z, 0.12, 0.05, 0.9, 'neon_' + color);
    k.light(32.6, 3.24, z, COLOR[color], power, 8, {
      floorY: 1.1,
      groundGlow: false,
    });
  }
  for (const z of [-21, -34]) {
    box(k, 24, 0.84, z, 0.36, 1.68, 0.36, 'metal');
    box(k, 24, 1.76, z, 0.38, 0.16, 0.38, 'neon_amber');
    k.light(24, 1.85, z, COLOR.amber, 14, 11, { floorY: 0, groundGlow: false });
  }
}
const ACCENTS = [
  [
    'amber',
    2.7,
    30,
    [
      [-6, 28.6],
      [6, 28.6],
      [-20, 20],
      [-27, 14],
      [-7.6, -9],
      [7.6, -9],
      [-7.6, 5],
      [7.6, 5],
      [-25.5, -24],
      [-21.8, -23.8],
      [-15.2, -23.8],
      [-8.6, -23.8],
    ],
  ],
  [
    'green',
    2.7,
    9,
    [
      [13, 12],
      [13, 26],
    ],
  ],
  [
    'blue',
    2.7,
    22,
    [
      [-20, -4],
      [3, -20],
      [10, -34],
    ],
  ],
  [
    'violet',
    2.7,
    38,
    [
      [-20, 0],
      [-27.5, -11],
      [-12.5, -10],
      [-27.5, 3],
    ],
  ],
  [
    'green',
    2.6,
    8,
    [
      [13, -11],
      [13, 3],
      [27, 3],
      [20, -5],
    ],
  ],
];
/** Skrzynia towaru: prawdziwy model zamiast gołego prostopadłościanu, wariant z pozycji. */
const CHESTS = ['bw_targ_crate_stack', 'city_crates', 'bw_targ_crate_stack'];
export function chest(k, x, z) {
  const i = Math.abs(Math.round(x * 7 + z * 13)) % CHESTS.length;
  prop(k, CHESTS[i], x, z, 0, Math.abs(Math.round(x * 3 + z)) % 2 ? 0 : 2);
}
export function city(k) {
  for (const [i, [x, z, h, w]] of [
    [55, -53, 32, 9],
    [68, -39, 45, 11],
    [52, -26, 23, 8],
    [75, -16, 39, 12],
    [56, -7, 28, 8],
    [47, 5, 14, 7],
  ].entries()) {
    box(k, x, h / 2 - 9, z, w, h, 8, 'facade');
    const texture = [
      'hotel',
      'holo_helixa',
      'implants',
      'holo_drink',
      'iskra_mono',
      'holo_koi',
    ][i];
    k.signs.push({
      kind: i % 2 ? 'holo' : 'neon',
      texture,
      position: vec(x - w / 2 - 0.02, h - 12, z),
      yaw: -Q,
      size: { w: 5.2, h: 3 },
      tint: [COLOR.amber, COLOR.blue, COLOR.violet][i % 3],
      flicker: { pattern: i % 2 ? 'buzz' : 'pulse', periodS: 2 + i * 0.3 },
    });
  }
  box(k, 42, -3.55, -27, 5.4, 1.1, 165, 'metal');
  for (const z of [-95, -73, -50, -28, -5, 18, 41]) box(k, 42, -14, z, 2.4, 20, 2, 'metal');
  k.deco('rail_maglev_car', 42, -3, -26, Q);
}
