// Pustostan przy Kanałowej (run20): trzy kondygnacje (parter i dwa piętra), klatka schodowa,
// zawaliska stropów jako druga droga w górę, legowiska bezdomnych i kilka niespodzianek.
// Północ = −Z (wyjście), południe = +Z (wejście). Kondygnacje na y = 0; 3,6; 7,2.
import { readFileSync } from 'node:fs';
import { R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';
import { RAMP, breachId, holeId } from './_run20Models.mjs';
import { life, murals, storyRooms } from './_run20Life.mjs';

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

export const Y = [0, 3.6, 7.2];
const TOP = 10.8;
const DOOR_H = 2.3;
const SILL_DROP = 0.02;
const CONC = 'pst_floor_slab',
  TILE = 'pst_floor_tile',
  WOOD = 'pst_floor_oak',
  PLASTER = 'pst_wall_plaster',
  BRICK = 'pst_wall_brick',
  PAPER = 'pst_wallpaper',
  CEIL = 'pst_ceiling';

/** Rzuty pomieszczeń po osiach ścian (x0, x1, z0, z1); te same na każdej kondygnacji. */
const NX = [-24, -16, -8, 0, 8, 16, 24];
const ROOMS = {
  corridor: [-24, 24, -2.4, 2.4],
  stair: [-24, -12, 2.4, 8],
  wc: [-24, -12, 8, 12],
  s1: [-12, -2, 2.4, 12],
  s2: [-2, 8, 2.4, 12],
  s3: [8, 16, 2.4, 12],
  s4: [16, 24, 2.4, 12],
  ...Object.fromEntries(
    NX.slice(1).map((x1, i) => [`n${i + 1}`, [NX[i], x1, -12, -2.4]]),
  ),
};
const STOREY_PLASTER = [PLASTER, 'pst_plaster_blue', 'pst_plaster_ochre'];
const OUTER = { x: 24, z: 12 };
/** Lico ściany pomieszczenia: osie wewnętrzne cofnięte o pół grubości muru, zewnętrzne bez zmian. */
function face(room) {
  const [x0, x1, z0, z1] = ROOMS[room];
  const t = (v, s) =>
    Math.abs(v) === OUTER.x || Math.abs(v) === OUTER.z ? v : v + s * 0.2;
  return [
    Math.abs(x0) === OUTER.x ? x0 : x0 + 0.2,
    Math.abs(x1) === OUTER.x ? x1 : x1 - 0.2,
    Math.abs(z0) === OUTER.z ? z0 : t(z0, 1),
    Math.abs(z1) === OUTER.z ? z1 : t(z1, -1),
  ];
}

/** Posadzki pomieszczeń na kondygnacjach. */
const FLOORS = [
  { corridor: TILE, wc: TILE, s2: TILE },
  { corridor: TILE, wc: TILE, n1: WOOD, n3: WOOD, s1: WOOD, s3: TILE },
  {
    corridor: WOOD,
    wc: TILE,
    n1: WOOD,
    n2: WOOD,
    n4: TILE,
    s1: WOOD,
    s2: WOOD,
    s3: WOOD,
  },
];

/** Zawaliska: dziury w stropie kondygnacji `lv` (rzut). `ramp`: rumowisko prowadzi z dołu na górę. */
const HOLES = [
  {
    lv: 1,
    r: [10, 14.8, -11.55, -3.95],
    ramp: { x: 12.4, z0: -10.95, z1: -3.95 },
  },
  { lv: 1, r: [-13.3, -10.7, -8.5, -5.5] },
  { lv: 2, r: [17.6, 22.4, 3.95, 11.55], ramp: { x: 20, z0: 10.95, z1: 3.95 } },
  { lv: 2, r: [-5.6, -2.4, -9, -6] },
];

/** Otwory: ściana wzdłuż `axis` na linii `at`, środek `c`, szerokość, kondygnacja, wysokość, rodzaj. */
const D = (axis, at, c, w, lv, kind = 'door', h = DOOR_H) => ({
  axis,
  at,
  c,
  w,
  lv,
  kind,
  h,
});
const B = (axis, at, c, lv, w = 2, h = 2.2) =>
  D(axis, at, c, w, lv, 'breach', h);
const DOORS = [
  // Parter: korytarz przy x = 2 zawalony do połowy szerokości.
  ...[-20, -10, -3, 6, 9, 18].map((c) => D('x', -2.4, c, 2, 0)),
  ...[-13, -7, 3, 12, 20].map((c) => D('x', 2.4, c, 2, 0)),
  D('z', -12, 10, 2, 0),
  B('z', -8, -7, 0),
  B('z', 16, -8, 0),
  // Pierwsze piętro.
  ...[-20, -12, -4, 4, 12, 20].map((c) => D('x', -2.4, c, 2, 1)),
  ...[-23, -7, 3, 12, 23].map((c) => D('x', 2.4, c, 2, 1)),
  D('z', -12, 10, 2, 1),
  B('z', 0, -5.5, 1, 3, 2.6),
  B('z', -2, 7, 1),
  B('z', 8, 9, 1),
  // Drugie piętro.
  ...[-20, -12, -2, 4, 12, 20].map((c) => D('x', -2.4, c, 2, 2)),
  ...[-13, -7, 3, 12, 20].map((c) => D('x', 2.4, c, 2, 2)),
  D('z', -12, 10, 2, 2),
  B('z', -8, -5.5, 2, 3, 2.6),
  B('z', 16, 8, 2),
];
/** Wejście od południa i wyjście na północy (bramy drzwi runu). */
export const START_X = -7,
  EXIT_X = 20;
const GATES = [
  D('x', 12, START_X, 2.4, 0, 'gate', 2.9),
  D('x', -12, EXIT_X, 2.4, 0, 'gate', 2.9),
];
const OPENINGS = [...DOORS, ...GATES];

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
const odd = (yaw) => Math.abs(Math.sin(yaw)) > 0.5;

/** Model z kolizją z jego obwiedni. */
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = BOUNDS[model];
  // Drzwiczki komody leżą płasko na ziemi przed korpusem.
  const front = model === 'pst_cabinet' ? 0.32 : max[2];
  const cx = (min[0] + max[0]) / 2,
    cz = (min[2] + front) / 2;
  const w = max[0] - min[0],
    h = max[1] - min[1],
    d = front - min[2];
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

/** Punkt na licu ściany pomieszczenia i obrót przodem do wnętrza. */
function onWall(room, side, along, out = 0.02) {
  const [x0, x1, z0, z1] = face(room);
  if (side === 'n') return [along, z0 + out, 0];
  if (side === 's') return [along, z1 - out, PI];
  if (side === 'w') return [x0 + out, along, Q];
  return [x1 - out, along, -Q];
}
/** Linia ściany danej strony pomieszczenia (oś i współrzędna). */
function sideLine(room, side) {
  const [x0, x1, z0, z1] = ROOMS[room];
  return { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
}
/** Otwory danej kondygnacji w ścianie po stronie `side` pomieszczenia. */
function openingsOn(room, side, lv) {
  const [axis, at] = sideLine(room, side);
  const [x0, x1, z0, z1] = ROOMS[room];
  const [a, b] = axis === 'x' ? [x0, x1] : [z0, z1];
  return OPENINGS.filter(
    (d) =>
      d.lv === lv &&
      d.axis === axis &&
      Math.abs(d.at - at) < 0.05 &&
      d.c > a &&
      d.c < b,
  );
}

function decal(k, texture, x, y, z, w, h, yaw, surface = 'wall', opacity = 1) {
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity,
  });
}

/* ───────────── bryła ───────────── */

function subtract(rect, holes) {
  let out = [rect];
  for (const [hx0, hx1, hz0, hz1] of holes)
    out = out.flatMap(([x0, x1, z0, z1]) => {
      if (hx1 <= x0 || hx0 >= x1 || hz1 <= z0 || hz0 >= z1)
        return [[x0, x1, z0, z1]];
      const parts = [];
      if (hx0 > x0) parts.push([x0, hx0, z0, z1]);
      if (hx1 < x1) parts.push([hx1, x1, z0, z1]);
      const a = Math.max(x0, hx0),
        b = Math.min(x1, hx1);
      if (hz0 > z0) parts.push([a, b, z0, hz0]);
      if (hz1 < z1) parts.push([a, b, hz1, z1]);
      return parts;
    });
  return out.filter(([x0, x1, z0, z1]) => x1 - x0 > 0.05 && z1 - z0 > 0.05);
}

/** Płyty klatki schodowej: bieg A (parter → 1) na południu, bieg B (1 → 2) na północy klatki. */
const STAIR_DECKS = [
  [[-24, -12, 2.4, 8]],
  [
    [-24, -21.6, 2.4, 8],
    [-21.6, -14.4, 2.4, 5.2],
  ],
  [
    [-24, -21.6, 2.4, 5.2],
    [-24, -14.4, 5.2, 8],
    [-14.4, -12, 2.4, 8],
  ],
];

function shell(k) {
  for (let lv = 0; lv < 3; lv++) {
    const y = Y[lv];
    const holes = HOLES.filter((h) => h.lv === lv).map((h) => h.r);
    for (const [name, r] of Object.entries(ROOMS)) {
      const parts = name === 'stair' ? STAIR_DECKS[lv] : subtract(r, holes);
      const m = FLOORS[lv][name] ?? CONC;
      for (const p of parts) {
        deck(k, R(...p), y, m, 0.4);
        // Spód płyty: sufit niższej kondygnacji.
        if (lv > 0)
          k.solid(R(...p), y - 0.43, y - 0.4, CEIL, {
            ceiling: true,
            walkable: false,
          });
      }
    }
  }
  // Strop nad drugim piętrem.
  k.solid(R(-24.6, 24.6, -12.6, 12.6), TOP, TOP + 0.4, CEIL, {
    ceiling: true,
    walkable: false,
  });

  const wall = (axis, at, a, b, m = PLASTER, t = 0.4, extra = []) => {
    const cuts = OPENINGS.filter(
      (d) =>
        d.axis === axis &&
        d.at ===
          Math.sign(at) * Math.min(Math.abs(at), axis === 'x' ? 12 : 24) &&
        d.c > a &&
        d.c < b,
    ).map((d) => [
      d.c - d.w / 2,
      d.c + d.w / 2,
      // Próg 2 cm pod posadzką: współpłaszczyznowa góra progu walczyła z płytą (z-fighting).
      Y[d.lv] - SILL_DROP,
      Y[d.lv] + d.h,
    ]);
    // Tynk innego koloru na każdej kondygnacji: od razu widać, na którym piętrze się stoi.
    const all = [...cuts, ...extra];
    if (m !== PLASTER)
      return void segmentedWall(k, axis, at, a, b, 0, TOP, m, all, t);
    const edges = [0, Y[1] - 0.2, Y[2] - 0.2, TOP];
    STOREY_PLASTER.forEach((mat, lv) => {
      const [y0, y1] = [edges[lv], edges[lv + 1]];
      const band = all
        .filter((c) => c[2] < y1 && c[3] > y0)
        .map((c) => [c[0], c[1], Math.max(c[2], y0), Math.min(c[3], y1)]);
      segmentedWall(k, axis, at, a, b, y0, y1, mat, band, t);
    });
  };
  for (const s of [-1, 1]) {
    wall('x', s * 12.3, -24.6, 24.6, PLASTER, 0.6);
    wall('z', s * 24.3, -12, 12, PLASTER, 0.6);
    wall('x', s * 2.4, -24, 24);
  }
  for (const x of NX.slice(1, -1)) wall('z', x, -12, -2.4);
  for (const x of [-12, -2, 8, 16]) wall('z', x, 2.4, 12);
  wall('x', 8, -24, -12, BRICK);
  // Ściana między biegami; przy podeście pierwszego piętra przerwa łącząca biegi.
  wall('x', 5.2, -21.6, -14.39, BRICK);
  wall('x', 5.2, -24, -21.6, BRICK, 0.4, [
    [-24, -21.6, Y[1] - SILL_DROP, Y[2] - 0.4],
  ]);
  // Pustka pod podestem parteru i pod biegami.
  box(k, -22.8, 1.6, 6.6, 2.4, 3.2, 2.4, 'metal', {
    ...hidden,
    reason: 'pustka pod podestem i biegiem schodów',
  });
  fill(k, 'x', -14.4, -21.6, 6.6, 0);
  fill(k, 'x', -21.6, -14.4, 3.8, Y[1]);

  // Ościeża, nadproża i progi drzwi; poszarpane obrysy wyłomów.
  for (const d of OPENINGS) {
    const y = Y[d.lv];
    const b = (along, yy, sAlong, sy, depth, m) =>
      d.axis === 'x'
        ? box(k, along, yy, d.at, sAlong, sy, depth, m, still)
        : box(k, d.at, yy, along, depth, sy, sAlong, m, still);
    const depth = d.kind === 'gate' ? 0.7 : 0.5;
    if (d.kind === 'breach') {
      k.deco(
        breachId(d.w, d.h),
        d.axis === 'x' ? d.c : d.at,
        y,
        d.axis === 'x' ? d.at : d.c,
        d.axis === 'x' ? 0 : Q,
      );
      continue;
    }
    // Ościeża i nadproże 1 cm w głąb muru: lica nie leżą w płaszczyźnie licy muru (z-fighting),
    // a światło otworu zostaje pełne (siatka dojść 1 m).
    for (const s of [-1, 1])
      b(d.c + s * (d.w / 2 + 0.07), y + d.h / 2, 0.12, d.h, depth, 'wood');
    b(d.c, y + d.h + 0.07, d.w + 0.28, 0.12, depth, 'wood');
  }

  // Bieg A: parter → 1 (dół na wschodzie), bieg B: 1 → 2 (dół na zachodzie).
  k.deco('pst_flight', -21.6, 0, 6.6, 0);
  k.p.ramp({
    from: vec(-14.4, 0, 6.6),
    to: vec(-21.6, Y[1], 6.6),
    width: 2.4,
    material: CONC,
    visible: false,
  });
  k.deco('pst_flight', -14.4, Y[1], 3.8, PI);
  k.p.ramp({
    from: vec(-21.6, Y[1], 3.8),
    to: vec(-14.4, Y[2], 3.8),
    width: 2.4,
    material: CONC,
    visible: false,
  });

  // Zawaliska: obrys dziury, rumowisko-pochylnia albo kupa gruzu niżej.
  for (const h of HOLES) {
    const [x0, x1, z0, z1] = h.r;
    const w = +(x1 - x0).toFixed(1),
      dd = +(z1 - z0).toFixed(1);
    k.deco(holeId(w, dd), (x0 + x1) / 2, Y[h.lv], (z0 + z1) / 2, 0);
    const below = Y[h.lv - 1];
    if (h.ramp) {
      const { x, z0: zb, z1: zt } = h.ramp;
      k.deco('pst_rubble_ramp', x, below, (zb + zt) / 2, zb < zt ? PI : 0);
      k.p.ramp({
        from: vec(x, below, zb),
        to: vec(x, Y[h.lv], zt),
        width: RAMP.width,
        material: CONC,
        visible: false,
      });
      fill(k, 'z', zb, zt, x, below, RAMP.width);
    } else {
      const cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      k.deco('pst_rubble_heap', cx, below, cz, h.lv);
      // Rdzeń rumowiska pod dziurą: niska osłona, nie przechodzi się przez nią na wylot.
      box(k, cx, below + 0.3, cz, 1.6, 0.6, 1.5, CONC, {
        ...hidden,
        reason: 'rdzeń rumowiska pod dziurą w stropie',
      });
    }
  }

  // Zawalony korytarz parteru: gruz i graty zostawiają przejście przy południowej ścianie.
  box(k, 2, 0.4, -1.2, 2.4, 0.8, 1.6, 'metal', hidden);
  k.deco('pst_rubble_heap_b', 1.6, 0, -1.3, 1);
  k.deco('pst_rubble_heap', 2.8, 0, -1.1, 2);
  k.deco('pst_door_leaf', 2.2, 0.75, -1.2, 0.4);
  put(k, 'ab_crate_broken', 0.2, 0, -1.6, 0.3);
}

/** Wypełnienie pod biegiem lub rumowiskiem (kolizja), by nic nie wchodziło pod skos. */
function fill(k, axis, from, to, at, y0, width = 2.4) {
  const n = Math.round(Math.abs(to - from));
  const rise = 3.6;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    const h = rise * (i / n) - 0.25;
    if (h < 0.3) continue;
    const c = from + (to - from) * ((i + 0.5) / n);
    if (axis === 'x') box(k, c, y0 + h / 2, at, 1, h, width, 'metal', hidden);
    else box(k, at, y0 + h / 2, c, width, h, 1, 'metal', hidden);
    void t;
  }
}

/* ───────────── wyposażenie ───────────── */

const LIGHT = {
  warm: '#ffcf8a',
  bulb: '#fff1d6',
  fire: '#ffae1a',
  green: '#6dff4a',
  violet: '#8a5cff',
  blue: '#3d7bff',
};
const ACCENTS = [LIGHT.violet, LIGHT.green, LIGHT.fire];
/** Lampy innych pięter nie zajmują puli świateł; wyjątek: klatka schodowa i okolice dziur w stropie. */
const light = (k, x, y, z, color, power, range, floorY, flicker) => {
  const open =
    (x < -12 && z > 2.4) ||
    HOLES.some(
      ({ lv, r: [x0, x1, z0, z1] }) =>
        (Y[lv] === floorY || Y[lv - 1] === floorY) &&
        x > x0 - 4 &&
        x < x1 + 4 &&
        z > z0 - 4 &&
        z < z1 + 4,
    );
  k.light(x, y, z, color, power, range, {
    floorY,
    ...(open
      ? {}
      : {
          visibleFrom: {
            x0: -60,
            x1: 60,
            z0: -60,
            z1: 60,
            y0: floorY - 0.2,
            y1: floorY + 3.8,
          },
        }),
    ...(Math.abs(z) < 2.4 ? { priority: 2 } : {}),
    ...(flicker ? { flicker } : {}),
  });
};

/** Strefy, których nie wolno zastawić: przed drzwiami i wyłomami, nad zawaliskami. */
function keepOut(room, lv) {
  const out = [];
  for (const side of ['n', 's', 'w', 'e'])
    for (const d of openingsOn(room, side, lv)) {
      const [axis, at] = sideLine(room, side);
      const half = d.w / 2 + 0.7;
      if (axis === 'x') out.push([d.c - half, d.c + half, at - 2, at + 2]);
      else out.push([at - 2, at + 2, d.c - half, d.c + half]);
    }
  for (const h of HOLES)
    if (h.lv === lv || h.lv === lv + 1) {
      const [x0, x1, z0, z1] = h.r;
      out.push([x0 - 1.2, x1 + 1.2, z0 - 1.2, z1 + 1.2]);
    }
  return out;
}
const hits = (rects, x, z, rx, rz) =>
  rects.some(
    ([x0, x1, z0, z1]) =>
      x + rx > x0 && x - rx < x1 && z + rz > z0 && z - rz < z1,
  );

/** Graty pod ścianami i śmieci na podłodze; deterministycznie z ziarna pomieszczenia. */
function scatter(
  k,
  room,
  lv,
  seed,
  { big = 2, small = 5, windows = true, graffiti = 2, taken = [] } = {},
) {
  const r = rng(seed);
  // Gęściej niż w pierwszej wersji: pokoje wyglądały na puste.
  big += 1;
  small += 3;
  const y = Y[lv];
  const [x0, x1, z0, z1] = face(room);
  const blocked = [
    ...keepOut(room, lv),
    ...taken,
    ...storyRooms(k, room, lv, { put, onWall, keepOut, light, y, BOUNDS }),
  ];
  const sides = ['n', 's', 'w', 'e'];
  const along = (side) => (side === 'n' || side === 's' ? [x0, x1] : [z0, z1]);
  const tryWall = (model, side) => {
    const [a, b] = along(side);
    const { min, max } = BOUNDS[model];
    const half = (max[0] - min[0]) / 2 + 0.1;
    for (let i = 0; i < 12; i++) {
      const c = a + half + r() * (b - a - 2 * half);
      const [x, z, yaw] = onWall(room, side, c, 0.03 - min[2]);
      const depth = (max[2] - min[2]) / 2 + 0.1;
      const [rx, rz] = odd(yaw) ? [depth, half] : [half, depth];
      if (hits(blocked, x, z, rx, rz)) continue;
      blocked.push([x - rx, x + rx, z - rz, z + rz]);
      return [x, z, yaw];
    }
    return null;
  };
  // Pasy ściany zajęte przez okna i murale: graffiti nie może wchodzić na deski.
  const covered = murals(room, lv).map((m) => [m.side, m.at, m.w / 2]);
  // Okna zabite deskami na ścianach zewnętrznych, kaloryfer pod jednym z nich.
  let accent = !windows;
  if (windows)
    for (const side of sides) {
      const [axis, at] = sideLine(room, side);
      if (!(axis === 'x' ? Math.abs(at) === OUTER.z : Math.abs(at) === OUTER.x))
        continue;
      const [a, b] = along(side);
      const n = Math.max(1, Math.floor((b - a) / 4));
      for (let i = 0; i < n; i++) {
        const c = a + ((i + 0.5) * (b - a)) / n;
        const [x, z, yaw] = onWall(room, side, c, 0.003);
        if (hits(keepOut(room, lv), x, z, 1, 1)) continue;
        k.deco(r() < 0.5 ? 'pst_window' : 'pst_window_b', x, y + 1, z, yaw);
        covered.push([side, c, 1]);
        const [rx, rz] = axis === 'x' ? [1, 0.45] : [0.45, 1];
        blocked.push([x - rx, x + rx, z - rz, z + rz]);
        if (i === 0) k.deco('pst_radiator', x, y, z, yaw);
        // Neon z ulicy sączy się przez deski: jeden akcent na pokój, barwy na przemian.
        if (accent) continue;
        accent = true;
        const tone = ACCENTS[(Object.keys(ROOMS).indexOf(room) + lv) % 3];
        light(
          k,
          x + Math.sin(yaw) * 0.8,
          y + 1.8,
          z + Math.cos(yaw) * 0.8,
          tone,
          11,
          7,
          y,
        );
      }
    }
  const BIG = [
    'pst_sofa',
    'pst_cabinet',
    'off_filing_cabinet',
    'ab_crate_broken',
    'pst_table_flipped',
    'brk_fridge',
    'res_lounge_armchair',
    'mall_trash_bin',
    'ab_shopping_cart',
    'junk_tire_pile',
    'brk_chair',
  ];
  for (let i = 0; i < big; i++) {
    const model = BIG[Math.floor(r() * BIG.length)];
    const p = tryWall(model, sides[Math.floor(r() * 4)]);
    if (p) put(k, model, p[0], y, p[1], p[2]);
  }
  const SMALL = [
    'pst_rubble_heap',
    'pst_rubble_heap',
    'pst_bottles',
    'pst_bottles_b',
    'ab_cardboard_scatter',
    'city_trash_bags',
    'pst_door_leaf',
    'ab_cardboard_scatter',
    'pst_debris_pile',
    'pr_tipped_stool',
    'blk_chair_fallen',
    'pst_bottles',
    'ab_cardboard_scatter',
  ];
  for (let i = 0; i < small; i++) {
    const model = SMALL[Math.floor(r() * SMALL.length)];
    for (let t = 0; t < 10; t++) {
      const x = x0 + 0.8 + r() * (x1 - x0 - 1.6),
        z = z0 + 0.8 + r() * (z1 - z0 - 1.6);
      if (hits(blocked, x, z, 0.8, 0.8)) continue;
      blocked.push([x - 0.8, x + 0.8, z - 0.8, z + 0.8]);
      // Niski gruz i worki bez kolizji: pudło z obwiedni było niewidzialną ścianą.
      // Kupy gruzu w pokojach pomniejszone do ~0,4 m, by przejście przez nie nie raziło.
      k.deco(
        model,
        x,
        y,
        z,
        r() * 6,
        model.startsWith('pst_rubble')
          ? 0.55
          : model === 'pst_debris_pile'
            ? 0.92
            : undefined,
      );
      break;
    }
  }
  for (let i = 0; i < graffiti; i++) {
    const free = (side, c) =>
      !covered.some(
        ([s, at, half]) => s === side && Math.abs(at - c) < half + 1.6,
      ) &&
      !hits(
        keepOut(room, lv),
        ...onWall(room, side, c, 0.03).slice(0, 2),
        1.2,
        1.2,
      );
    let side = null,
      c = 0;
    for (let t = 0; t < 8 && !side; t++) {
      const s = sides[Math.floor(r() * 4)];
      const [a, b] = along(s);
      c = a + 1.5 + r() * Math.max(0, b - a - 3);
      if (free(s, c)) side = s;
    }
    if (!side) continue;
    covered.push([side, c, 1.4]);
    const [x, z, yaw] = onWall(room, side, c, 0.03);
    const tex = [
      'pst_graffiti_a',
      'pst_graffiti_b',
      'pst_graffiti_c',
      'pst_poster_torn',
    ][Math.floor(r() * 4)];
    const poster = tex === 'pst_poster_torn';
    decal(
      k,
      tex,
      x,
      y + (poster ? 1.6 : 1.5 + r() * 0.5),
      z,
      poster ? 0.75 : 2.2 + r() * 0.8,
      poster ? 1 : 1.1 + r() * 0.3,
      yaw,
    );
  }
  grime(k, room, lv, r);
  return blocked;
}

/**
 * Zaniedbanie pustostanu: zacieki spod stropu, rdza i okopcenia na ścianach
 * wewnętrznych (z dala od otworów), pęknięcia i plamy na podłodze.
 */
function grime(k, room, lv, r) {
  const y = Y[lv];
  const [x0, x1, z0, z1] = face(room);
  const stains = [
    'leak_streak',
    'leak_streak',
    'met_rust_drips',
    'ab_soot_scorch',
  ];
  for (const side of ['n', 's', 'w', 'e']) {
    const [axis, at] = sideLine(room, side);
    if (axis === 'x' ? Math.abs(at) === OUTER.z : Math.abs(at) === OUTER.x)
      continue;
    const [a, b] = axis === 'x' ? [x0, x1] : [z0, z1];
    const cuts = openingsOn(room, side, lv).map((d) => [
      d.c - d.w / 2 - 0.9,
      d.c + d.w / 2 + 0.9,
    ]);
    const n = Math.max(1, Math.round((b - a) / 3.5));
    for (let i = 0; i < n; i++) {
      if (r() < 0.35) continue;
      const w = 0.9 + r() * 0.8;
      const c = a + ((i + 0.2 + r() * 0.6) / n) * (b - a);
      if (c - w / 2 < a + 0.15 || c + w / 2 > b - 0.15) continue;
      if (cuts.some(([c0, c1]) => c + w / 2 > c0 && c - w / 2 < c1)) continue;
      const [x, z, yaw] = onWall(room, side, c, 0.012 + i * 0.001);
      const h = 1.1 + r() * 0.5;
      k.decals.push({
        texture: stains[Math.floor(r() * stains.length)],
        surface: 'wall',
        position: vec(x, y + 3.05 - h / 2, z),
        yaw,
        size: { w, h },
        opacity: 0.7 + r() * 0.25,
      });
    }
  }
  const floor = ['crack_floor', 'oil_stain'];
  const spots = Math.max(1, Math.round(((x1 - x0) * (z1 - z0)) / 28));
  for (let i = 0; i < spots; i++) {
    const s = 0.9 + r() * 1.3;
    const fx = x0 + s / 2 + 0.3 + r() * (x1 - x0 - s - 0.6),
      fz = z0 + s / 2 + 0.3 + r() * (z1 - z0 - s - 0.6);
    if (hits(keepOut(room, lv), fx, fz, s / 2, s / 2)) continue;
    k.decals.push({
      texture: floor[Math.floor(r() * floor.length)],
      surface: 'floor',
      position: vec(fx, y + 0.012 + i * 0.001, fz),
      yaw: r() * 6.28,
      size: { w: s, h: s },
      opacity: 0.55 + r() * 0.3,
    });
  }
}

/** Tapeta do wysokości `h` na licach pomieszczenia, z wycięciami na otwory. */
function wallpaper(k, room, lv, h = 2.9) {
  const [x0, x1, z0, z1] = face(room);
  const y = Y[lv],
    T = 0.03;
  for (const side of ['n', 's', 'w', 'e']) {
    const [axis] = sideLine(room, side);
    const [a, b] = axis === 'x' ? [x0, x1] : [z0 + T, z1 - T];
    const cuts = openingsOn(room, side, lv)
      .map((d) => [d.c - d.w / 2 - 0.08, d.c + d.w / 2 + 0.08])
      .sort((p, q) => p[0] - q[0]);
    let from = a;
    for (const [c0, c1] of [...cuts, [b, b]]) {
      if (c0 - from > 0.05) {
        const c = (from + c0) / 2,
          l = c0 - from;
        const f = {
          n: z0 + T / 2,
          s: z1 - T / 2,
          w: x0 + T / 2,
          e: x1 - T / 2,
        }[side];
        if (axis === 'x') box(k, c, y + h / 2, f, l, h, T, PAPER, still);
        else box(k, f, y + h / 2, c, T, h, l, PAPER, still);
      }
      from = c1;
    }
  }
}

/** Bezdomny: legowisko i postać. `pose`: sleep (leży), slump (skulony pod ścianą), talk (przy ogniu). */
function squatter(k, pose, x, y, z, yaw, bed = 'pst_mattress') {
  const id = {
    sleep: 'squatterSleeper',
    slump: 'squatterSlumped',
    talk: 'squatterTalker',
  }[pose];
  if (pose === 'sleep' && bed) k.deco(bed, x, y, z, yaw);
  if (pose === 'slump' && bed) k.deco('pst_cardboard_bed', x, y, z, yaw);
  k.civilians.push({ id, position: vec(x, y, z), yaw });
  return [x - 1.2, x + 1.2, z - 1.2, z + 1.2];
}

function camp(k, x, y, z, seed) {
  k.deco('pst_can_fire', x, y, z, seed);
  box(k, x, y + 0.45, z, 0.6, 0.9, 0.6, 'metal', hidden);
  k.fx('fire', x, y + 0.95, z, 0.8);
  light(k, x, y + 1.6, z, LIGHT.fire, 14, 9, y, {
    pattern: 'fire',
    strength: 0.35,
  });
  return [x - 1, x + 1, z - 1, z + 1];
}

/** Kapliczka ze świeczkami pod ścianą: ciepły punkt światła w ciemnym pokoju. */
function shrine(k, x, y, z, yaw) {
  put(k, 'ab_candle_shrine', x, y, z, yaw);
  light(k, x, y + 0.9, z, LIGHT.fire, 3.5, 4.5, y, {
    pattern: 'fire',
    strength: 0.25,
  });
  return [x - 1, x + 1, z - 1, z + 1];
}

/** Spód stropu nad kondygnacją `lv`: płyta wyższego piętra (−0,43 m) albo dach. */
const ceilingY = (lv) => (lv === 2 ? TOP : Y[lv + 1] - 0.43);
/** Żarówka na kablu zawieszona pod realnym stropem wraz ze światłem w oprawie. */
function hangBulb(k, x, lv, z, color, power, range, flicker) {
  const top = ceilingY(lv);
  k.deco('pst_bulb', x, top, z, 0);
  light(k, x, top - 1.27, z, color, power, range, Y[lv], flicker);
}

function corridors(k) {
  for (let lv = 0; lv < 3; lv++) {
    for (const x of [-18, -6, 8, 20]) {
      if (lv === 0 && x === 8) continue;
      const broken = (lv * 12 + x) % 5 === 0;
      hangBulb(
        k,
        x,
        lv,
        0,
        LIGHT.bulb,
        broken ? 6 : 11,
        9,
        broken
          ? { pattern: 'fail', strength: 0.7 }
          : { pattern: 'buzz', strength: 0.15 },
      );
    }
    scatter(k, 'corridor', lv, 100 + lv, {
      big: 1,
      small: 4,
      windows: false,
      graffiti: 4,
    });
  }
}

function rooms(k) {
  const W = [];
  // ── Parter ──
  W.push(...scatter(k, 's1', 0, 1, { big: 2, small: 3, graffiti: 2 }));
  scatter(k, 's2', 0, 2, { big: 2, small: 4 });
  scatter(k, 's3', 0, 3, { big: 3, small: 5 });
  scatter(k, 's4', 0, 4, { big: 1, small: 3 });
  // N1: obóz przy beczce, dwóch gada, jeden śpi.
  {
    const t = [camp(k, -20, 0, -7, 1)];
    t.push(squatter(k, 'talk', -21.4, 0, -6.2, 2.2, null));
    t.push(squatter(k, 'talk', -18.6, 0, -7.6, -1.2, null));
    t.push(squatter(k, 'sleep', -22.4, 0, -10.6, Q));
    k.deco('pst_bottles', -19, 0, -10.6, 0.4);
    scatter(k, 'n1', 0, 5, { big: 2, small: 2, taken: t });
  }
  scatter(k, 'n2', 0, 6, {
    big: 1,
    small: 3,
    taken: [squatter(k, 'sleep', -14.6, 0, -10.6, Q)],
  });
  scatter(k, 'n3', 0, 7, {
    big: 2,
    small: 4,
    taken: [shrine(k, -1.6, 0, -11, 0)],
  });
  scatter(k, 'n4', 0, 8, {
    big: 1,
    small: 3,
    taken: [squatter(k, 'slump', 6.9, 0, -11.2, PI)],
  });
  scatter(k, 'n5', 0, 9, { big: 1, small: 2, taken: [[10, 16, -12, -2.4]] });
  scatter(k, 'n6', 0, 10, { big: 3, small: 3, taken: [[18, 22, -12, -9]] });
  // Nisza pod biegiem B: legowisko na końcu.
  squatter(k, 'slump', -23.3, 0, 3.8, Q);
  k.deco('pst_bottles_b', -21.6, 0, 4.5, 1); // obok legowiska, nie na kartonie
  // Łaźnia: muszle, umywalki, gumowa kaczka.
  wc(k, 0, true);

  // ── Pierwsze piętro ──
  {
    const t = [];
    t.push(squatter(k, 'sleep', -22.6, Y[1], -10.4, Q));
    t.push(squatter(k, 'sleep', -19.4, Y[1], -10.4, Q, 'pst_mattress_b'));
    t.push(squatter(k, 'slump', -17.0, Y[1], -11.2, PI));
    k.deco('pst_bottles', -21, Y[1], -8.4, 2);
    t.push([-21.8, -20.2, -9.2, -7.6]); // losowe graty omijają butelki
    scatter(k, 'n1', 1, 11, { big: 2, small: 2, taken: t });
  }
  scatter(k, 'n2', 1, 12, { big: 1, small: 2 });
  scatter(k, 'n3', 1, 13, { big: 2, small: 4 });
  scatter(k, 'n4', 1, 14, {
    big: 1,
    small: 3,
    taken: [squatter(k, 'sleep', 6.4, Y[1], -10.6, -Q)],
  });
  scatter(k, 'n5', 1, 15, { big: 0, small: 1, windows: true });
  // N6: automat z grą i zapatrzony w niego bezdomny.
  {
    const t = [];
    put(k, 'pst_arcade', 22.6, Y[1], -11.4, 0);
    t.push([21.6, 23.8, -11.8, -9]);
    t.push(squatter(k, 'slump', 22.6, Y[1], -9.6, PI));
    scatter(k, 'n6', 1, 16, { big: 2, small: 2, taken: t });
  }
  {
    const t = [camp(k, -7, Y[1], 8, 2)];
    t.push(squatter(k, 'talk', -8.4, Y[1], 7.0, 2.3, null));
    t.push(squatter(k, 'talk', -5.6, Y[1], 9.2, -0.7, null));
    t.push(squatter(k, 'sleep', -10.6, Y[1], 10.6, 0));
    scatter(k, 's1', 1, 17, { big: 2, small: 2, taken: t });
  }
  scatter(k, 's2', 1, 18, {
    big: 2,
    small: 4,
    taken: [shrine(k, -0.8, Y[1], 11, PI)],
  });
  scatter(k, 's3', 1, 19, {
    big: 1,
    small: 3,
    taken: [squatter(k, 'sleep', 14.6, Y[1], 10.4, 0)],
  });
  scatter(k, 's4', 1, 20, { big: 0, small: 1, taken: [[16, 24, 2.4, 12]] });
  squatter(k, 'slump', 14, Y[1], -1.6, 0, null);
  wc(k, 1, false);

  // ── Drugie piętro ──
  // N1: mieszkanie pani Haliny — jedyne posprzątane wnętrze w budynku.
  halina(k);
  scatter(k, 'n2', 2, 21, {
    big: 1,
    small: 3,
    taken: [
      squatter(k, 'sleep', -10, Y[2], -10.6, Q),
      squatter(k, 'sleep', -14.4, Y[2], -7, PI / 2),
    ],
  });
  scatter(k, 'n3', 2, 22, { big: 1, small: 2 });
  scatter(k, 'n4', 2, 23, {
    big: 2,
    small: 4,
    taken: [shrine(k, 1.6, Y[2], -11, 0), [0, 3, -12, -8.5]],
  });
  scatter(k, 'n5', 2, 24, {
    big: 1,
    small: 3,
    taken: [squatter(k, 'slump', 15.2, Y[2], -11.2, PI), [8, 11, -12, -9]],
  });
  scatter(k, 'n6', 2, 25, { big: 3, small: 3 });
  for (const room of ['n2', 's1']) wallpaper(k, room, 2);
  scatter(k, 's1', 2, 26, { big: 2, small: 3 });
  scatter(k, 's2', 2, 27, {
    big: 2,
    small: 4,
    taken: [squatter(k, 'sleep', 6.4, Y[2], 10.4, -Q)],
  });
  scatter(k, 's3', 2, 28, { big: 2, small: 3 });
  scatter(k, 's4', 2, 29, {
    windows: false,
    big: 0,
    small: 1,
    taken: [[16, 24, 2.4, 12]],
  });
  wc(k, 2, false);
  // Dziupla nad biegiem A: tron z kartonów, piramida z butelek i król, który śpi.
  {
    const y = Y[2];
    put(k, 'pst_throne', -23.3, y, 6.6, Q);
    squatter(k, 'slump', -22.4, y, 6.6, Q, null);
    put(k, 'pst_bottle_pyramid', -19.6, y, 7.3, 0);
    put(k, 'pst_crt', -17.6, y, 7.3, PI);
    k.deco('pst_mattress_b', -15.6, y, 6.6, Q);
    light(k, -17.6, y + 1, 6.8, LIGHT.bulb, 3, 4, y, {
      pattern: 'buzz',
      strength: 0.6,
    });
    hangBulb(k, -21.5, 2, 6.6, LIGHT.warm, 4, 5);
    decal(k, 'pst_graffiti_c', -19, y + 1.9, 5.43, 2.6, 1.3, 0);
  }
  // Krasnal na niedostępnym występie: patrzy z góry na klatkę.
  k.deco('pst_gnome', -23, Y[2], 3.8, Q);
  // Klatka: żarówki pod stropami podestów (parter: pod płytą pierwszego piętra, nad niszą).
  for (const [x, lv, z] of [
    [-17, 0, 3.6],
    [-22.8, 1, 5],
    [-13.2, 2, 5],
  ])
    hangBulb(k, x, lv, z, LIGHT.bulb, 5, 6, { pattern: 'buzz', strength: 0.2 });
  void W;
}

function wc(k, lv, duck) {
  const y = Y[lv];
  for (let i = 0; i < 4; i++) {
    const x = -22.8 + i * 1.6;
    k.deco(duck && i === 2 ? 'pst_toilet_duck' : 'pst_toilet', x, y, 11.96, PI);
    box(k, x, y + 0.4, 11.65, 0.45, 0.8, 0.6, 'metal', hidden);
    if (i > 0) box(k, x - 0.8, y + 1, 11.2, 0.05, 2, 1.6, 'wood', still);
  }
  for (const x of [-22.4, -20.6, -18.8]) k.deco('pst_sink', x, y, 8.22, 0);
  box(k, -20.6, y + 0.8, 8.45, 4.4, 0.25, 0.45, 'metal', hidden);
  hangBulb(k, -18, lv, 10, LIGHT.green, 3.5, 6, {
    pattern: 'fail',
    strength: 0.5,
  });
  decal(k, 'pst_graffiti_b', -17.2, y + 1.6, 8.23, 2.4, 1.2, 0);
  for (const x of [-22.4, -14.2]) hangBulb(k, x, lv, 10, LIGHT.warm, 4.5, 6);
}

function halina(k) {
  const y = Y[2];
  wallpaper(k, 'n1', 2);
  put(k, 'res_lounge_armchair', -19.6, y, -9.6, 0.3);
  put(k, 'res_side_table', -18.2, y, -10.6, 0);
  k.deco(
    'res_table_lamp',
    -18.2,
    y + (BOUNDS.res_side_table?.max[1] ?? 0.6),
    -10.6,
    0,
  );
  put(k, 'pst_crt', -20.4, y, -4.6, PI);
  put(k, 'off_lounge_sofa', -23.2, y, -7.6, Q);
  put(k, 'res_coffee_table_marble', -21.6, y, -7.6, Q);
  put(k, 'res_dining_chair', -21.6, y, -5.6, PI);
  light(k, -18.2, y + 1.2, -10.4, LIGHT.warm, 9, 7, y);
  decal(k, 'pst_poster_torn', -23.95, y + 1.7, -8, 0.75, 1, Q);
}

/** Słaba ciepła lampa pod stropem w każdym pokoju (poza otworami zawalisk w stropie). */
function roomLamps(k) {
  const tones = [LIGHT.warm, LIGHT.fire, LIGHT.warm];
  const rooms = Object.keys(ROOMS).filter((r) => /^[ns]\d$/.test(r));
  const offsets = [
    [0, 0],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
    [2, 2],
    [-2, -2],
    [2, -2],
    [-2, 2],
  ];
  for (let lv = 0; lv < 3; lv++) {
    const gaps = HOLES.filter((h) => h.lv === lv + 1).map((h) => h.r);
    // Pod belką z pianinem (n3, drugie piętro) nie ma miejsca na żarówkę.
    if (lv === 2) gaps.push([-5.4, -2.6, -8.8, -6.2]);
    rooms.forEach((room, i) => {
      const [x0, x1, z0, z1] = face(room);
      const cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      const spot = offsets
        .map(([dx, dz]) => [cx + dx, cz + dz])
        .find(
          ([x, z]) =>
            x > x0 + 1 &&
            x < x1 - 1 &&
            z > z0 + 1 &&
            z < z1 - 1 &&
            !hits(gaps, x, z, 0.7, 0.7),
        );
      // Dziura w stropie zajmuje środek: żarówka wisi przy ścianie, żeby pokój za rampą nie był czarny.
      if (!spot) {
        const x = [x0 + 0.72, x1 - 0.72].find(
          (v) => !hits(gaps, v, cz, 0.5, 0.5),
        );
        if (x !== undefined) hangBulb(k, x, lv, cz, LIGHT.warm, 7, 8);
        return;
      }
      hangBulb(k, spot[0], lv, spot[1], tones[(i + lv) % 3], 5.5, 7);
    });
  }
}

/* ───────────── całość ───────────── */

export function build(k) {
  shell(k);
  corridors(k);
  rooms(k);
  roomLamps(k);
  life(k, { onWall, decal, Y, TOP });
  // Kryjówki dla przytomnych: kąty pomieszczeń bez przejść.
  for (const [x, lv, z] of [
    [-23, 0, -11],
    [-9, 0, -11],
    [-11, 0, 11],
    [-1, 0, 11],
    [9, 0, 11],
    [23, 0, 11],
    [15, 0, -11],
    [-23, 1, -6],
    [-9, 1, -11],
    [-1, 1, 11],
    [-11, 1, 3.4],
    [7, 1, 3.4],
    [15, 1, 3.4],
    [1, 1, -11],
    [-9, 2, -3.4],
    [1, 2, -11],
    [9, 2, 11],
    [-1, 2, 3.4],
  ])
    k.hideSpots.push(vec(x, Y[lv], z));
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
  view('wejscie', -7, 0, 10.8, -7, 1.2, 2),
  view('korytarz', -20, 0, 0, 10, 1.2, 0),
  view('oboz', -16.8, 0, -4, -21, 0.8, -8),
  view('klatka', -13, 0, 5.6, -21, 2.4, 6.6),
  view('pietro1', 20, Y[1], 0, -20, Y[1] + 1.2, 0),
  view('rumowisko', 12, Y[1], -3, 12, 0.5, -10),
  view('dziupla', -14.8, Y[2], 6.6, -23, Y[2] + 1, 6.6),
  view('halina', -16.6, Y[2], -3.4, -21, Y[2] + 0.9, -9),
];
