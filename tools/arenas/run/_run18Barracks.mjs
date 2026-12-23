// Koszary Kurogane Arms (run18): bryła, wyposażenie, oprawa i kadry.
// Północ = −Z (wyjście), południe = +Z (wejście). Parter na y = 0, pomost hali na y = 3,6.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, createPlacer, deck, segmentedWall } from './_run3Kit.mjs';
import { life } from './_run18Life.mjs';
import { FLIGHT } from './_run18Models.mjs';

const BOUNDS = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);
const Q = Math.PI / 2;
const PI = Math.PI;
const still = { walkable: false };
const hidden = { visible: false, walkable: false };
const overhead = { ceiling: true, walkable: false };

const LOW = 4.2;
const HALL = 8.4;
const CAT = 3.6;
const FLOOR = 'brk_floor_epoxy',
  WALL = 'brk_wall_block',
  TILE = 'brk_tile',
  OLIVE = 'brk_olive',
  DARK = 'brk_dark',
  PAINT = 'brk_yellow';

/** Pomieszczenia po licach ścian: x0, x1, z0, z1; okładzina [materiał, wysokość] i posadzka. */
const dado = [OLIVE, 1.3];
export const ROOMS = {
  guard: { r: [-5.8, 5.8, 16.2, 30], lining: dado },
  dormB: { r: [-36, -16.2, 16.2, 30], lining: dado },
  showers: { r: [-15.8, -6.2, 16.2, 30], lining: [TILE, 2.9], floor: TILE },
  infirmary: {
    r: [6.2, 19.8, 16.2, 30],
    lining: ['brk_mint', 1.3],
    floor: TILE,
  },
  laundry: { r: [20.2, 36, 16.2, 30], lining: ['brk_sand', 1.3] },
  southCorridor: { r: [-36, 36, 12.2, 15.8], lining: dado },
  dormA: { r: [-36, -14.2, 0.2, 11.8], lining: dado },
  gym: { r: [-36, -14.2, -11.8, -0.2], lining: ['mtr_navy', 1.5] },
  hall: { r: [-13.8, 13.8, -11.8, 11.8], lining: [OLIVE, 1.5] },
  mess: { r: [14.2, 36, -1.8, 11.8], lining: ['brk_sand', 1.3] },
  kitchen: { r: [14.2, 36, -11.8, -2.2], lining: [TILE, 2.9], floor: TILE },
  northCorridor: { r: [-36, 36, -15.8, -12.2], lining: dado },
  range: { r: [-36, -16.2, -30, -16.2], lining: [DARK, 1.3] },
  armory: { r: [-15.8, -6.2, -30, -16.2], lining: [DARK, 1.6] },
  vestibule: { r: [-5.8, 5.8, -30, -16.2], lining: dado },
  briefing: { r: [6.2, 21.8, -30, -16.2], lining: ['mtr_navy', 1.3] },
  office: { r: [22.2, 36, -30, -16.2], lining: ['wood', 1.3], floor: 'wood' },
};

/** Przejścia: ściana wzdłuż `axis` na linii `at`, środek, szerokość, wysokość. */
const D = (axis, at, c, w, h = 2.6) => ({ axis, at, c, w, h });
const DOORS = [
  D('x', 16, 0, 3, 3),
  D('x', 16, -28, 2.4),
  D('x', 16, -19, 2.4),
  D('x', 16, -11, 2.4),
  D('x', 16, 13, 2.4),
  D('x', 16, 28, 2.4),
  D('z', -16, 22, 2),
  D('z', 20, 24, 2),
  D('x', 12, 0, 5, 3.2),
  D('x', -12, 0, 5, 3.2),
  D('x', 12, -25, 2.4),
  D('x', 12, 25, 3),
  D('x', 0, -25, 2.4),
  D('x', -12, -25, 3),
  D('x', -12, 25, 2.4),
  // Drzwi hali przy schodach odsunięte na północ: bieg brk_flight zaczyna się w z = 2,4.
  D('z', -14, 0, 2.4),
  D('z', -14, -6, 3),
  D('z', 14, 0.3, 3),
  D('z', 14, -7, 2.4),
  D('x', -2, 34, 2),
  D('x', -16, 0, 3, 3),
  D('x', -16, -19, 2.4),
  D('x', -16, -11, 2.4),
  D('x', -16, 14, 2.4),
  D('x', -16, 29, 2.4),
  D('z', -16, -26, 2),
  D('z', 22, -26, 2),
];
/** Okno wydawcze między kuchnią a stołówką: lada domyka je od dołu. */
const HATCH = { ...D('x', -2, 24, 8.2, 2.5), hatch: true };
/** Bramy wejścia i wyjścia w ścianach zewnętrznych. */
const GATES = [D('x', 30, 0, 4.4, 3.4), D('x', -30, 0, 4.4, 3.4)];
const OPENINGS = [...DOORS, HATCH, ...GATES];

const odd = (yaw) => Math.abs(Math.sin(yaw)) > 0.5;

/** Model z kolizją z jego obwiedni, także niesymetrycznej. */
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = BOUNDS[model];
  const cx = (min[0] + max[0]) / 2,
    cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0],
    h = max[1] - min[1],
    d = max[2] - min[2];
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  k.deco(model, x, y, z, yaw);
  box(
    k,
    x + cx * cos + cz * sin,
    y + (min[1] + max[1]) / 2,
    z - cx * sin + cz * cos,
    odd(yaw) ? d : w,
    h,
    odd(yaw) ? w : d,
    'metal',
    hidden,
  );
}

/** Punkt na licu ściany pomieszczenia (z okładziną) i obrót przodem do wnętrza. */
function onWall(room, side, along, out = 0.07) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  if (side === 'n') return [along, z0 + out, 0];
  if (side === 's') return [along, z1 - out, PI];
  if (side === 'w') return [x0 + out, along, Q];
  return [x1 - out, along, -Q];
}
/** Mebel plecami do ściany. */
function against(k, model, room, side, ...alongs) {
  for (const along of alongs) {
    const [x, z, yaw] = onWall(room, side, along, 0.07 - BOUNDS[model].min[2]);
    put(k, model, x, 0, z, yaw);
  }
}
function poster(k, texture, x, y, z, w, h, yaw, surface = 'wall') {
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}
/** Tablica w ramie na ścianie pomieszczenia. */
function framed(k, texture, room, side, along, y, w, h, frame = DARK) {
  const [x, z, yaw] = onWall(room, side, along, 0.07);
  box(
    k,
    x,
    y,
    z,
    odd(yaw) ? 0.14 : w + 0.14,
    h + 0.14,
    odd(yaw) ? w + 0.14 : 0.14,
    frame,
    still,
  );
  const f = 0.078;
  poster(
    k,
    texture,
    x + Math.sin(yaw) * f,
    y,
    z + Math.cos(yaw) * f,
    w,
    h,
    yaw,
  );
}
/** Szyld nad przejściem, czytany z pomieszczenia `room`. */
const sign = (k, texture, room, side, along, y = 3.2, w = 2) =>
  framed(k, texture, room, side, along, y, w, w / 4, PAINT);
const light = (k, x, y, z, color, power, range, floorY = 0) =>
  k.light(x, y, z, color, power, range, { floorY });

function shell(k) {
  // Posadzki sięgają osi ścian; styki kryją ściany i progi.
  for (const { r, floor } of Object.values(ROOMS))
    deck(k, R(...r.map(Math.round)), 0, floor ?? FLOOR, 0.4);

  const wall = (axis, at, a, b, y1 = LOW, t = 0.4, m = WALL) => {
    const line = Math.abs(at) > 30 && axis === 'x' ? Math.sign(at) * 30 : at;
    const cuts = OPENINGS.filter(
      (d) => d.axis === axis && d.at === line && d.c > a && d.c < b,
    ).map((d) => [d.c - d.w / 2, d.c + d.w / 2, 0, d.h]);
    segmentedWall(k, axis, at, a, b, 0, y1, m, cuts, t);
  };
  for (const s of [-1, 1]) {
    wall('x', s * 30.3, -36.6, 36.6, LOW + 0.4, 0.6);
    wall('z', s * 36.3, -30, 30, LOW + 0.4, 0.6);
    wall('x', s * 16, -36, 36);
    wall('x', s * 12, -36, -14.2);
    wall('x', s * 12, -14.2, 14.2, HALL);
    wall('x', s * 12, 14.2, 36);
    wall('z', s * 14, -11.8, 11.8, HALL);
    for (const x of s > 0 ? [-16, -6, 6, 20] : [-16, -6, 6, 22])
      wall('z', x, Math.min(s * 16.2, s * 30), Math.max(s * 16.2, s * 30));
    // Filary kryją zmianę wysokości ściany od strony korytarza.
    for (const e of [-1, 1])
      box(k, e * 14.2, LOW / 2, s * 12.3, 0.7, LOW, 0.3, DARK, still);
  }
  wall('x', 0, -36, -14.2);
  wall('x', -2, 14.2, 36);

  // Okładziny po obwodzie pomieszczeń z wycięciami na przejścia.
  for (const { r, lining } of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = r;
    const [m, h] = lining;
    const T = 0.08;
    for (const [axis, face, n, a, b] of [
      ['x', z0, 1, x0, x1],
      ['x', z1, -1, x0, x1],
      ['z', x0, 1, z0 + T, z1 - T],
      ['z', x1, -1, z0 + T, z1 - T],
    ]) {
      const cuts = OPENINGS.filter(
        (d) =>
          d.axis === axis && Math.abs(d.at - face) < 0.3 && d.c > a && d.c < b,
      )
        .map((d) => [d.c - d.w / 2 - 0.2, d.c + d.w / 2 + 0.2])
        .sort((p, q) => p[0] - q[0]);
      let from = a;
      for (const [c0, c1] of [...cuts, [b, b]]) {
        if (c0 - from > 0.05) {
          const c = (from + c0) / 2,
            l = c0 - from;
          const at = face + (n * T) / 2;
          // Ciemna listwa na górze: obrys krawędzi nie rozpada się z daleka na kropki.
          const cap = face + n * 0.055;
          if (axis === 'x') {
            box(k, c, h / 2, at, l, h, T, m, still);
            box(k, c, h + 0.045, cap, l, 0.09, 0.11, DARK, still);
          } else {
            box(k, at, h / 2, c, T, h, l, m, still);
            box(k, cap, h + 0.045, c, 0.11, 0.09, l, DARK, still);
          }
        }
        from = c1;
      }
    }
  }

  // Ościeża i progi.
  for (const d of [...DOORS, HATCH]) {
    const b = (along, y, sAlong, sy, depth, m) =>
      d.axis === 'x'
        ? box(k, along, y, d.at, sAlong, sy, depth, m, still)
        : box(k, d.at, y, along, depth, sy, sAlong, m, still);
    // Słupy do stropu kryją pionowe styki nadproża ze ścianą.
    const inHall =
      (d.axis === 'x' && Math.abs(d.at) === 12 && d.c === 0) ||
      (d.axis === 'z' && Math.abs(d.at) === 14);
    for (const s of [-1, 1]) {
      const along = d.c + s * (d.w / 2 + 0.08);
      b(along, LOW / 2, 0.28, LOW, 0.8, DARK);
      if (!inHall) continue;
      const at = d.at - Math.sign(d.at) * 0.3;
      if (d.axis === 'x')
        box(k, along, (LOW + HALL) / 2, at, 0.28, HALL - LOW, 0.2, DARK, still);
      else
        box(k, at, (LOW + HALL) / 2, along, 0.2, HALL - LOW, 0.28, DARK, still);
    }
    b(d.c, d.h + 0.1, d.w + 0.44, 0.28, 0.8, DARK);
    if (!d.hatch)
      k.deco(
        `brk_sill_${String(d.w).replace('.', '_')}`,
        d.c * (d.axis === 'x') + d.at * (d.axis === 'z'),
        0,
        d.axis === 'x' ? d.at : d.c,
        d.axis === 'x' ? 0 : Q,
      );
  }

  for (const g of GATES)
    for (const s of [-1, 1])
      box(
        k,
        s * (g.w / 2 + 0.08),
        LOW / 2,
        g.at - Math.sign(g.at) * 0.1,
        0.28,
        LOW,
        0.2,
        DARK,
        still,
      );

  // Stropy: cztery połacie niskie i hala.
  const roof = (rect, y, m) => k.solid(rect, y, y + 0.4, m, overhead);
  roof(R(-36, 36, 12, 30), LOW, 'mtr_concrete');
  roof(R(-36, 36, -30, -12), LOW, 'mtr_concrete');
  roof(R(-36, -14, -12, 12), LOW, 'mtr_concrete');
  roof(R(14, 36, -12, 12), LOW, 'mtr_concrete');
  roof(R(-14.2, 14.2, -12.2, 12.2), HALL, 'mtr_concrete');
  k.rainShelters.push({ position: vec(0, 2, 0), size: vec(76, 18, 66) });
}

function rails(k, axis, at, from, to, y) {
  const n = Math.round((to - from) / 2);
  for (let i = 0; i < n; i++) {
    const c = from + 1 + i * 2;
    if (axis === 'x') k.deco('brk_rail', c, y, at, 0);
    else k.deco('brk_rail', at, y, c, Q);
  }
  const c = (from + to) / 2,
    l = to - from;
  if (axis === 'x') box(k, c, y + 0.54, at, l, 1.08, 0.1, 'metal', hidden);
  else box(k, at, y + 0.54, c, 0.1, 1.08, l, 'metal', hidden);
}

function hall(k) {
  // Pomost w kształcie U i dwa biegi schodów na południe.
  const top = 2.4;
  deck(k, R(-11, 11, -11.8, -9.6), CAT, 'brk_tread', 0.24);
  rails(k, 'x', -9.64, -11, 11, CAT);
  for (const s of [-1, 1]) {
    deck(
      k,
      R(Math.min(s * 11, s * 13.8), Math.max(s * 11, s * 13.8), -11.8, top),
      CAT,
      'brk_tread',
      0.24,
    );
    k.deco('brk_sill_2_4', s * 11, CAT, -10.75, Q);
    rails(k, 'z', s * 11.04, -9.6, top, CAT);
    const x = s * 12.55;
    k.deco('brk_flight', x, 0, top, -Q);
    k.p.ramp({
      from: vec(x, 0, top + FLIGHT.run),
      to: vec(x, CAT, top),
      width: 2.2,
      material: 'brk_tread',
      visible: false,
    });
    box(k, s * 11.17, CAT + 0.54, top - 0.05, 0.36, 1.08, 0.1, DARK, still);
    const len = Math.hypot(FLIGHT.run, CAT),
      tilt = Math.atan2(CAT, FLIGHT.run);
    for (const e of [-1, 1])
      box(
        k,
        x + e * 1.15,
        CAT / 2 + 0.55,
        top + FLIGHT.run / 2,
        0.1,
        1.05,
        len,
        'metal',
        { rotation: vec(tilt, 0, 0), ...hidden },
      );
    for (let i = 2; i < 7; i++) {
      const h = CAT * (1 - (i + 1) / FLIGHT.run) - 0.35;
      if (h > 0.2) box(k, x, h / 2, top + i + 0.5, 2.3, h, 1, 'metal', hidden);
    }
    for (const z of [-9.8, -3.6, 2.2])
      box(
        k,
        s * 11.15,
        (CAT - 0.24) / 2,
        z,
        0.22,
        CAT - 0.24,
        0.22,
        DARK,
        still,
      );
    box(
      k,
      s * 4.6,
      (CAT - 0.24) / 2,
      -9.75,
      0.22,
      CAT - 0.24,
      0.22,
      DARK,
      still,
    );

    // Tor przeszkód i osłony.
    put(k, 'brk_climb_wall', s * 6.6, 0, -6.2, 0);
    put(k, 'met_sandbag_wall', s * 7.2, 0, 4.4, 0);
    put(k, 'brk_ammo_3', s * 9.2, 0, 4.4, 0);
    put(k, 'brk_ammo_2', s * 9.4, 0, -1.6, Q);
    put(k, 'wh_weapon_case_stack', s * 5, 0, 10.6, 0);
    put(k, 'brk_ammo_3', s * 6.6, 0, 10.9, 0);
    put(k, 'met_sandbag_wall', s * 4.2, 0, 2.4, 0);
    put(k, 'brk_ammo_2', s * 2.6, 0, -7.4, 0);
    // Pole postojowe transportera i neon pod krawędzią pomostu.
    for (const z of [-4, 0.8]) k.deco('brk_lane', s * 2.4, 0, z, 0);
    for (const z of [-2.7, -0.5]) k.deco('brk_lane', s * 4.4, 0, z, Q);
    for (const z of [5, 8]) k.deco('brk_lane', s * 4.2, 0, z, Q);
    box(k, s * 10.95, CAT - 0.12, -3.6, 0.1, 0.1, 12, 'neon_amber', still);
    light(k, s * 10, 2.5, -3.6, COLOR.amber, 12, 9);
    // Sztandary nad pomostem.
    for (const z of [-9.6, -2.7])
      framed(k, 'brk_banner', 'hall', s < 0 ? 'w' : 'e', z, 6.2, 1.5, 3, OLIVE);
    framed(k, 'brk_banner', 'hall', 's', s * 6, 5.9, 1.7, 3.4, OLIVE);
    framed(k, 'brk_poster_serve', 'hall', 's', s * 5.2, 2.2, 0.9, 1.35);
    for (const z of [-6, 6]) {
      k.deco('brk_highbay', s * 6.5, HALL, z);
      light(k, s * 6.5, 5.6, z, COLOR.warm, 34, 13);
    }
  }
  put(k, 'brk_apc', 0, 0, -1.6, 0);
  k.deco('brk_highbay', 0, HALL, 0);
  light(k, 0, 5.6, 3, COLOR.warm, 30, 13);
  k.decals.push({
    texture: 'brk_emblem_round',
    surface: 'floor',
    position: vec(0, 0.012, 6.4),
    yaw: 0,
    size: { w: 6.4, h: 6.4 },
    opacity: 1,
  });
  for (const z of [-8, -4, 4, 8])
    box(k, 0, HALL - 0.3, z, 27.6, 0.6, 0.36, DARK, overhead);
  sign(k, 'brk_sign_hall', 'southCorridor', 'n', 0, 3.7, 2.2);
  sign(k, 'brk_sign_exit', 'hall', 'n', 0, 5.4, 3.6);
}

function tubes(k, xs, zs, model = 'brk_tube') {
  for (const x of xs) for (const z of zs) k.deco(model, x, LOW, z);
}

function corridors(k) {
  for (const [room, z, s] of [
    ['southCorridor', 14, 1],
    ['northCorridor', -14, -1],
  ]) {
    tubes(k, [-31, -22, -13, -4.5, 4.5, 13, 22, 31], [z]);
    for (const x of [-31, -20, -9, 9, 20, 31])
      light(k, x, 2.2, z, COLOR.warm, 8, 9);
    for (let x = -34; x <= 34; x += 4) k.deco('brk_duct', x, LOW, z + s * 1.3);
    const outer = s > 0 ? 's' : 'n',
      inner = s > 0 ? 'n' : 's';
    for (const x of [-25, 25])
      light(k, x, 2.9, z, s > 0 ? COLOR.amber : COLOR.blue, 9, 8);
    light(k, 0, 2.6, z, s > 0 ? COLOR.amber : COLOR.green, 8, 8);
    for (const x of [-25, 0, 25])
      box(
        k,
        x,
        LOW - 0.08,
        z - s * 1.7,
        18,
        0.16,
        0.12,
        s > 0 ? 'neon_amber' : 'neon_blue',
        overhead,
      );
    against(k, 'mtr_bench', room, inner, -18, 18);
    against(k, 'brk_ammo_2', room, inner, -8.4, 9.4);
    against(k, 'brk_lockers', room, 'w', z);
    against(k, 'brk_lockers', room, 'e', z);
    framed(k, 'brk_poster_boots', room, inner, -20.4, 2.2, 0.8, 1.2);
    framed(k, 'brk_poster_serve', room, inner, 20.4, 2.2, 0.8, 1.2);
    framed(
      k,
      s > 0 ? 'brk_roster' : 'brk_rules',
      room,
      outer,
      s > 0 ? 6.4 : -5.6,
      2.1,
      1,
      1,
    );
  }
  for (const [t, x] of [
    ['dorm_b', -28],
    ['showers', -11],
    ['medical', 13],
    ['laundry', 28],
    ['guard', 0],
  ])
    sign(
      k,
      `brk_sign_${t}`,
      'southCorridor',
      's',
      x,
      t === 'guard' ? 3.5 : 3.1,
      1.9,
    );
  for (const [t, x] of [
    ['dorm_a', -25],
    ['mess', 25],
  ])
    sign(k, `brk_sign_${t}`, 'southCorridor', 'n', x, 3.1, 1.9);
  for (const [t, x] of [
    ['range', -19],
    ['armory', -11],
    ['exit', 0],
    ['briefing', 14],
    ['office', 29],
  ])
    sign(
      k,
      `brk_sign_${t}`,
      'northCorridor',
      'n',
      x,
      t === 'exit' ? 3.5 : 3.1,
      1.9,
    );
  for (const [t, x] of [
    ['gym', -25],
    ['kitchen', 25],
  ])
    sign(k, `brk_sign_${t}`, 'northCorridor', 's', x, 3.1, 1.9);
  for (const [t, side, z] of [
    ['dorm_a', 'w', 2],
    ['gym', 'w', -6],
    ['mess', 'e', 1.6],
    ['kitchen', 'e', -7],
  ])
    sign(k, `brk_sign_${t}`, 'hall', side, z, 3.05, 1.6);
}

/** Moduł sypialny: prycza, szafki po jej prawej i skrzynia w nogach. */
function berth(k, room, side, x, i, locker = true) {
  const s = side === 'n' ? 1 : -1;
  against(k, i % 3 === 1 ? 'brk_bunk_messy' : 'brk_bunk', room, side, x);
  const z = onWall(room, side, x, 0.07 + 1.04 + 1.04 + 0.32)[1];
  put(k, 'brk_footlocker', x, 0, z, s > 0 ? 0 : PI);
  if (locker)
    against(
      k,
      i % 4 === 2 ? 'brk_lockers_open' : 'brk_lockers',
      room,
      side,
      x + 1.32,
    );
}

function southRooms(k, placer) {
  // Sale sypialne.
  [-34.8, -32.1, -29.4, -21, -18.3].forEach((x, i) =>
    berth(k, 'dormA', 'n', x, i),
  );
  [-34.8, -32.1, -29.4, -21.6, -18.9].forEach((x, i) =>
    berth(k, 'dormA', 's', x, i + 2),
  );
  for (const x of [-31.4, -19.4]) put(k, 'brk_mess_table', x, 0, 6, 0);
  tubes(k, [-31.4, -25, -18.6], [6]);
  for (const x of [-31, -19]) light(k, x, 2.2, 5, COLOR.warm, 9, 10);
  framed(k, 'brk_rules', 'dormA', 'e', 8.5, 2.1, 1.1, 1.1);

  [-34.8, -32.1, -29.4, -26.7, -24, -21.3, -18.6].forEach((x, i) =>
    berth(k, 'dormB', 's', x, i),
  );
  [-34.8, -32.1, -25, -22.2].forEach((x, i) =>
    berth(k, 'dormB', 'n', x, i + 1, i % 2 === 0),
  );
  for (const x of [-31.5, -30, -28.5, -27, -25.5]) {
    put(k, 'brk_lockers', x, 0, 23.1, 0);
    put(k, 'brk_lockers', x, 0, 22.5, PI);
  }
  tubes(k, [-32, -25.5, -19.5], [20.4, 25.4]);
  for (const [x, z] of [
    [-31, 20.2],
    [-31, 25.6],
    [-20.5, 22.8],
  ])
    light(k, x, 2.2, z, COLOR.warm, 9, 10);
  framed(k, 'brk_poster_serve', 'dormB', 'w', 22.8, 2.3, 1.1, 1.65);
  framed(k, 'brk_poster_boots', 'dormB', 'e', 26, 2.3, 1, 1.5);

  // Łaźnia: prysznice na południu, umywalki na zachodzie, kabiny na wschodzie.
  against(
    k,
    'brk_shower',
    'showers',
    's',
    ...Array.from({ length: 7 }, (_, i) => -15 + i * 1.333),
  );
  against(k, 'brk_sinks', 'showers', 'w', 18.7, 25.3);
  against(k, 'brk_stall', 'showers', 'e', 17.4, 18.4, 20.4, 21.4, 22.4);
  against(k, 'brk_stall_ajar', 'showers', 'e', 19.4);
  for (const z of [20.4, 24.6]) placer.prop('lab_locker_bench', -11, z, 0, 1);
  tubes(k, [-12.4], [18.6, 22.6, 26.6]);
  for (const z of [19.4, 25.6]) light(k, -11.4, 2.2, z, COLOR.warm, 8, 9);

  // Ambulatorium.
  against(k, 'brk_med_bed', 'infirmary', 's', 8.2, 11.4, 14.6, 17.8);
  for (const x of [9.6, 12.8, 16]) put(k, 'brk_curtain', x + 0.3, 0, 28.7, Q);
  against(k, 'brk_med_cabinet', 'infirmary', 'w', 18.6, 20, 21.4);
  placer.prop('bw_operating_table', 13, 22, 0, 1);
  against(k, 'vlt_reading_desk', 'infirmary', 'n', 17.4);
  k.deco('vlt_chair', 17.4, 0, 18.2, PI);
  tubes(k, [9.6, 16.4], [20, 25.4]);
  k.deco('brk_tube_low', 13, LOW, 22);
  for (const [x, z] of [
    [9.6, 22],
    [16.4, 22],
    [13, 26.4],
  ])
    light(k, x, 2.2, z, COLOR.warm, 8, 9);
  framed(k, 'brk_med_note', 'infirmary', 'e', 20.6, 2.1, 1, 1);

  // Pralnia i magazyn mundurowy.
  against(
    k,
    'brk_washer',
    'laundry',
    'e',
    17.6,
    18.6,
    19.6,
    20.6,
    21.6,
    22.6,
    23.6,
  );
  against(k, 'brk_uniform_shelf', 'laundry', 's', 22, 24.6, 27.2, 29.8, 32.4);
  for (const x of [25, 27.5]) {
    put(k, 'brk_uniform_shelf', x, 0, 22.9, 0);
    put(k, 'brk_uniform_shelf', x, 0, 22.3, PI);
  }
  for (const [x, z, yaw] of [
    [32.6, 20, 0.2],
    [31.4, 23.4, 1.4],
    [23, 18.4, 0.1],
  ])
    put(k, 'brk_laundry_cart', x, 0, z, yaw > 1 ? Q : 0);
  tubes(k, [24, 31], [19.6, 26]);
  for (const [x, z] of [
    [24.6, 19.4],
    [31.6, 21],
    [27, 26],
  ])
    light(k, x, 2.2, z, COLOR.warm, 8, 9);
  framed(k, 'brk_laundry_note', 'laundry', 'n', 32, 2.1, 1, 1);

  // Wartownia.
  put(k, 'mtr_control_desk', -3.9, 0, 24.6, -Q);
  placer.prop('off_office_chair', -5, 24.6, 0, 1);
  against(k, 'brk_rifle_rack', 'guard', 'e', 26.4);
  against(k, 'brk_lockers', 'guard', 'e', 23.8, 22.2);
  for (const s of [-1, 1]) {
    box(k, s * 1.9, 1.3, 20, 0.3, 2.6, 0.9, OLIVE, still);
    box(k, s * 1.72, 1.3, 20, 0.06, 2.3, 0.2, 'neon_amber', still);
    against(k, 'brk_ammo_3', 'guard', 'n', s * 4.4);
    framed(
      k,
      'brk_banner',
      'guard',
      s < 0 ? 'w' : 'e',
      19.4,
      2.6,
      1.1,
      2.2,
      OLIVE,
    );
  }
  box(k, 0, 2.72, 20, 4.1, 0.24, 0.9, OLIVE, still);
  framed(k, 'brk_roster', 'guard', 'w', 27.4, 2, 1.2, 1.2);
  tubes(k, [0], [18, 22.4, 26.8]);
  for (const z of [19, 26]) light(k, 0, 2.5, z, COLOR.warm, 8, 9);
  sign(k, 'brk_sign_garrison', 'guard', 'n', 0, 3.7, 2.8);
}

function middleRooms(k) {
  // Siłownia.
  against(k, 'brk_bench_press', 'gym', 'n', -34.2, -31.6, -29);
  against(k, 'brk_dumbbells', 'gym', 'n', -21.4, -18.8);
  against(k, 'brk_treadmill', 'gym', 's', -34.9, -33.5, -32.1, -30.7, -29.3);
  for (const x of [-21.4, -19.2, -17]) put(k, 'brk_punch_bag', x, LOW, -2.6);
  put(k, 'brk_ring', -31, 0, -5.9, 0);
  k.deco('brk_tube_low', -31, LOW, -5.9);
  for (const x of [-21.6, -19.2, -16.8]) k.deco('brk_mat', x, 0, -7, 0);
  light(k, -21, 2.3, -2.4, COLOR.amber, 8, 7);
  box(k, -35.9, 1.75, -5.8, 0.2, 2.3, 6, DARK, still);
  box(k, -35.86, 1.75, -5.8, 0.2, 2.1, 5.8, 'brk_mirror', still);
  framed(k, 'brk_gym_note', 'gym', 'n', -16, 2.3, 1, 1);
  framed(k, 'brk_poster_serve', 'gym', 's', -22.6, 2.3, 1, 1.5);
  tubes(k, [-25, -18], [-6]);
  for (const x of [-31.4, -18.6]) light(k, x, 2.2, -6, COLOR.warm, 9, 10);

  // Stołówka: kolejka przy ladzie na północy, stoły na południu.
  for (const x of [17.8, 21.4, 29, 32.6])
    for (const z of [5, 8.6]) put(k, 'brk_mess_table', x, 0, z, 0);
  for (const x of [22, 26]) put(k, 'brk_servery', x, 0, -2, 0);
  sign(k, 'brk_sign_servery', 'mess', 'n', 24, 3.3, 3.2);
  framed(k, 'brk_menu', 'mess', 'n', 30.4, 2, 1.4, 1.4);
  framed(k, 'brk_banner', 'mess', 'e', 4.6, 2.6, 1.2, 2.4, OLIVE);
  framed(k, 'brk_poster_boots', 'mess', 's', 20, 2.3, 1, 1.5);
  framed(k, 'brk_poster_serve', 'mess', 's', 30, 2.3, 1, 1.5);
  tubes(k, [18.4, 25, 31.6], [1.6, 6.8], 'brk_tube_low');
  for (const [x, z] of [
    [18.6, 5],
    [31.4, 5],
    [24.6, 1.4],
  ])
    light(k, x, 2.4, z, COLOR.warm, 9, 10);

  // Kuchnia.
  against(k, 'brk_range', 'kitchen', 'n', 17.2, 20.2, 29.2, 32.2);
  against(k, 'brk_fridge', 'kitchen', 'e', -10.2, -8.7, -7.2);
  for (const x of [19.6, 22.2, 28, 30.6])
    put(k, 'brk_prep_table', x, 0, -6.7, 0);
  against(k, 'brk_sinks', 'kitchen', 's', 17);
  tubes(k, [18.6, 25, 31.4], [-8]);
  for (const x of [19.4, 30.6]) light(k, x, 2.5, -8.4, COLOR.warm, 8, 9);
}

function northRooms(k, placer) {
  // Strzelnica: strzelcy po wschodniej stronie, tarcze i kulochwyt na zachodzie.
  for (let i = 0; i < 6; i++) {
    const z = -28.9 + i * 1.94;
    put(k, 'brk_range_booth', -21.6, 0, z, Q);
    for (const x of [-24.6, -28.6, -32.6])
      k.deco('brk_lane', x, 0, z + 0.97, 0);
    k.deco(
      'brk_target',
      [-33.4, -29.6, -33.4, -31.4, -27.8, -33.4][i],
      LOW,
      z,
      Q,
    );
    box(k, -28, LOW - 0.05, z, 13, 0.1, 0.14, DARK, overhead);
  }
  for (let i = 0; i < 6; i++)
    box(
      k,
      -35.6 + (i % 2) * 0.1,
      0.35 + i * 0.7,
      -23.1,
      0.8,
      0.7,
      13.5,
      i % 2 ? DARK : 'mtr_rubber',
      still,
    );
  against(k, 'mtr_bench', 'range', 'e', -22.4);
  against(k, 'brk_ammo_3', 'range', 'e', -20.2, -29);
  against(k, 'brk_ammo_2', 'range', 'n', -18.6);
  framed(k, 'brk_range_note', 'range', 'e', -23.8, 2.3, 1.1, 1.1);
  tubes(k, [-18.6], [-19, -26]);
  for (const [x, z, p] of [
    [-18.8, -20, 8],
    [-18.8, -26.6, 7],
    [-26.6, -23, 8],
    [-32, -23, 11],
  ])
    light(k, x, 2.2, z, COLOR.warm, p, 9);

  // Zbrojownia.
  against(k, 'brk_rifle_rack', 'armory', 'e', -27, -24.4, -21.8, -19.2);
  against(k, 'brk_rifle_rack', 'armory', 'w', -22.4, -19.8);
  against(k, 'brk_rifle_rack', 'armory', 'n', -13.4, -10.8);
  placer.prop('wh_workbench_weapons', -11, -21, 0, 0);
  put(k, 'brk_ammo_3', -11.6, 0, -24.4, 0);
  put(k, 'brk_ammo_2', -10.4, 0, -24.4, 0);
  tubes(k, [-11], [-19, -23, -27]);
  for (const z of [-19.4, -26])
    light(k, -11, 2.2, z, z < -20 ? COLOR.amber : COLOR.warm, 8, 9);

  // Przedsionek wyjścia.
  for (const s of [-1, 1]) {
    against(k, 'brk_lockers', 'vestibule', s < 0 ? 'w' : 'e', -19, -20.6);
    against(k, 'mtr_bench', 'vestibule', s < 0 ? 'w' : 'e', -23.6);
    against(k, 'brk_ammo_3', 'vestibule', 'n', s * 4.6);
    framed(
      k,
      'brk_banner',
      'vestibule',
      s < 0 ? 'w' : 'e',
      -26.8,
      2.3,
      1.2,
      2.4,
      OLIVE,
    );
  }
  tubes(k, [0], [-18.6, -23, -27.4]);
  for (const z of [-19.4, -26.4]) light(k, 0, 2.5, z, COLOR.warm, 8, 9);
  sign(k, 'brk_sign_exit', 'vestibule', 'n', 0, 3.82, 2.2);

  // Sala odpraw: mapa na północy, rzędy krzeseł przodem do niej.
  framed(k, 'brk_tactical_map', 'briefing', 'n', 14, 2.35, 6, 3);
  light(k, 14, 2, -27.4, COLOR.blue, 10, 8);
  put(k, 'brk_lectern', 9, 0, -27.8, 0);
  placer.prop('lab_briefing_holotable', 14, -26.6, 0, 0);
  for (const z of [-23.4, -21.9, -20.4])
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        k.deco('brk_chair', 14 + s * (2 + i * 0.85), 0, z, PI);
      box(k, 14 + s * 3.7, 0.46, z, 3.9, 0.92, 0.46, 'metal', hidden);
    }
  framed(k, 'brk_banner', 'briefing', 'w', -22, 2.5, 1.2, 2.4, OLIVE);
  framed(k, 'brk_rules', 'briefing', 'e', -21, 2.1, 1.1, 1.1);
  tubes(k, [10.4, 17.6], [-19.6, -24]);
  for (const [x, z] of [
    [10, -21.6],
    [18, -21.6],
    [14, -25.4],
  ])
    light(k, x, 2.2, z, COLOR.warm, 8, 9);

  // Gabinet dowódcy: biurko przodem do drzwi sali odpraw.
  k.deco('vlt_rug', 30, 0, -23, Q);
  // Monitory biurka (lokalne +Z) patrzą na fotel dowódcy pod ścianą.
  placer.prop('res_colonel_desk', 31.6, -23, 0, 1);
  placer.prop('off_office_chair', 33.4, -23, 0, -1);
  for (const z of [-24.1, -21.9])
    placer.prop('res_lounge_armchair', 28.6, z, 0, 1);
  for (const [m, x] of [
    ['res_trophy_case_tall', 25.6],
    ['res_tactical_gun_cabinet', 28.6],
    ['res_bookshelf_wall', 32],
  ]) {
    const depth = BOUNDS[m].max[2] - BOUNDS[m].min[2];
    placer.prop(m, x, -29.92 + depth / 2 + 0.02, 0, 0);
  }
  framed(k, 'brk_emblem', 'office', 'e', -23, 2.4, 1.8, 1.8, PAINT);
  for (const z of [-26, -20])
    framed(k, 'brk_banner', 'office', 'e', z, 2.4, 1.2, 2.4, OLIVE);
  framed(k, 'brk_office_note', 'office', 's', 33, 2.1, 1, 1);
  k.deco('vlt_ring_low', 29.4, LOW, -23);
  light(k, 34, 2.6, -23, COLOR.amber, 7, 7);
  light(k, 29, 2.4, -22, COLOR.warm, 11, 10);
  light(k, 25, 2.5, -26.6, COLOR.warm, 6, 8);
}

export function build(k) {
  const placer = createPlacer(k);
  shell(k);
  hall(k);
  corridors(k);
  southRooms(k, placer);
  middleRooms(k);
  northRooms(k, placer);
  life(k, { ROOMS, against, onWall });
}

function view(name, x, y, z, tx, ty, tz, timeS = 8, fov = 75) {
  const deg = 180 / PI;
  return {
    name,
    x,
    z,
    floorY: y,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - y - 1.65, Math.hypot(tx - x, tz - z)) * deg,
    timeS,
    fov,
  };
}
export const shots = [
  view('hala', 8, 0, 10.6, -2, 1.6, -4),
  view('sypialnia', -17, 0, 6, -34, 1.2, 6),
  view('stolowka', 34.4, 0, 2, 18, 1.2, 5),
  view('strzelnica', -17.4, 0, -18, -30, 1.4, -25),
  view('odprawa', 14, 0, -17.4, 14, 1.8, -29),
];
