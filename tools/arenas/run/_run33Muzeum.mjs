// Muzeum Dobrej Pamięci (run33): atrium pod szklaną kopułą, po rampie-osi czasu idzie się w górę wokół
// szkieletu Żurawia Portowego. Na zachodzie woda, burza i niebo, na wschodzie dom, roboty i ogród,
// na północy zaplecze, w którym Kurogane trzyma to, o czym na sali mówi bajka.
// X na wschód, Z na południe.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, bounds, box, hidden, placeKit, still } from './_placeKit.mjs';
import { spans } from './_run3Kit.mjs';

export const START_X = 0,
  EXIT_X = -20;
const UP = 4.5,
  TOP = 8.6,
  HALL = 9;
/** Podesty 6 mm nad płytą sal: w drzwiach nie migocze ani podłoga, ani lico ściany. */
const DECK = UP + 0.006;
const T = (name) => `run33_${name}`;
const FLOOR = T('floor'),
  CEIL = T('ceiling'),
  PARQUET = T('parquet'),
  WHITE = T('wall_white'),
  PORC = T('porcelain'),
  NIGHT = T('night'),
  SAND = T('sand'),
  BRASS = 'run31_ochre';
const WARM = '#ffe2b4',
  COOL = '#cfe0ff';

const room = (r, y, h, floor, wall, name, more = {}) => ({
  r,
  y,
  h,
  floor,
  ceil: CEIL,
  wall: T(`wall_${wall}`),
  name,
  ...more,
});
export const ROOMS = {
  foyer: room([-12, 8, 15.5, 26], 0, 4.1, FLOOR, 'hall', 'Kasa i szatnia', {
    ceil: T('ceil_kasetony'),
  }),
  shop: room([8, 22, 15.5, 26], 0, TOP, PARQUET, 'shop', 'Wyjście przez sklep'),
  hall: room([-15.5, 15.5, -15.5, 15.5], 0, HALL, undefined, 'hall', 'Atrium', {
    ceil: undefined,
  }),
  flood: room(
    [-30, -15.5, -4, 15.5],
    0,
    4.1,
    T('depth'),
    'flood',
    'Dzielnice Dolne',
    { ceil: T('ceil_fale') },
  ),
  storm: room(
    [-30, -15.5, -15.5, -4],
    0,
    TOP,
    FLOOR,
    'storm',
    'Burza w szklance',
  ),
  daily: room(
    [15.5, 30, 0, 15.5],
    0,
    4.1,
    T('confetti'),
    'daily',
    'Życie codzienne',
    { ceil: T('ceil_lamele') },
  ),
  robots: room(
    [15.5, 30, -15.5, 0],
    0,
    TOP,
    T('parade'),
    'robot',
    'Galeria robotów',
  ),
  dock: room([-30, -10, -26, -15.5], 0, TOP, 'concrete', 'back', 'Rampa'),
  lab: room([-10, 3, -26, -15.5], 0, 4.1, PARQUET, 'back', 'Pracownia', {
    ceil: T('ceil_ruszt'),
  }),
  store: room([3, 30, -26, -15.5], 0, 4.1, 'concrete', 'back', 'Magazyn', {
    ceil: 'concrete',
  }),
  planet: room(
    [-30, -15.5, -4, 15.5],
    UP,
    4.1,
    T('stars'),
    'planet',
    'Niebo sprzed smogu',
  ),
  garden: room(
    [15.5, 30, 0, 15.5],
    UP,
    4.1,
    T('garden'),
    'garden',
    'Ogród ostatnich roślin',
    { ceil: undefined },
  ),
  temp: room(
    [-10, 19.5, -26, -15.5],
    UP,
    4.1,
    PARQUET,
    'white',
    'Wystawa w montażu',
  ),
  legends: room(
    [-12, 8, 15.5, 26],
    UP,
    4.1,
    T('cloth'),
    'legend',
    'Gabinet Bajek',
  ),
};
const O = (axis, at, c, w, y = 0, more = {}) => ({
  axis,
  at,
  c,
  w,
  y,
  h: 2.7,
  ...more,
});
const PANE = { sill: 0.9, h: 3.1, glass: true };
const OPENINGS = [
  O('x', 26, START_X, 2.4, 0, { h: 3 }),
  O('x', 15.5, 0, 8, 0, { h: 3.8 }),
  O('z', 8, 21, 2.4),
  O('x', 15.5, 19.5, 1.8),
  O('z', -15.5, 6, 2.4),
  O('z', -15.5, -10, 2.4, 0, { h: 3.2 }),
  O('z', 15.5, 7, 2.4),
  O('z', 15.5, -8, 2.4, 0, { h: 3.2 }),
  O('x', -4, -18.5, 1.8),
  O('x', 0, 26.5, 1.8),
  O('x', -15.5, -26, 2.4),
  O('x', -15.5, -2.5, 1.8),
  O('x', -15.5, 8, 2.4),
  O('x', -15.5, 22.5, 1.8),
  O('z', -10, -22.5, 1.8),
  O('z', 3, -21, 2.4),
  O('x', -26, EXIT_X, 2.4, 0, { h: 3 }),
  // Piętro.
  O('z', -15.5, 0, 2.4, UP),
  O('x', -4, -28.9, 1.6, UP),
  O('z', 15.5, 3.8, 1.8, UP),
  O('x', 0, 28.9, 1.6, UP),
  O('x', -15.5, 0, 2.4, UP),
  O('x', -15.5, 17.5, 1.8, UP),
  O('z', -10, -17.5, 1.6, UP),
  O('x', 15.5, 0, 2.4, UP),
  O('z', 8, 16.6, 1.6, UP),
  O('x', 15.5, -6.6, 6, UP, PANE),
  O('x', 15.5, 4.6, 4, UP, PANE),
  O('z', 15.5, -8, 6, UP, PANE),
  O('z', -15.5, -10, 6, UP, PANE),
  O('x', -15.5, 7, 6, UP, PANE),
  O('z', 30, 7.75, 12, UP, PANE),
  O('x', 15.5, 26, 6, UP, PANE),
];
const LO = [0, 4.48],
  HI = [UP, TOP];
const WALLS = [
  ...[LO, HI].flatMap((y) => [
    ['x', 26, -12.15, 22.15, ...y],
    ['x', 15.5, -30.15, 30.15, ...y],
    ['x', -15.5, -30.15, 30.15, ...y],
    ['x', -4, -29.85, -15.65, ...y],
    ['x', 0, 15.65, 29.85, ...y],
    ['z', -30, -25.85, -15.65, ...y],
    ['z', -30, -15.35, 15.35, ...y],
    ['z', 30, -15.35, 15.35, ...y],
    ['z', -15.5, -15.35, 15.35, ...y],
    ['z', 15.5, -15.35, 15.35, ...y],
    ['z', -12, 15.65, 25.85, ...y],
    ['z', 8, 15.65, 25.85, ...y],
    ['z', 22, 15.65, 25.85, ...y],
    ['z', -10, -25.85, -15.65, ...y],
  ]),
  ['x', -26, -30.15, 30.15, ...LO],
  ['x', -26, -30.15, 19.65, ...HI],
  ['z', 30, -25.85, -15.65, ...LO],
  ['z', 3, -25.85, -15.65, 0, 4.08],
  ['z', 19.5, -25.85, -15.65, ...HI],
  ['x', 15.5, -15.65, 15.65, TOP, HALL + 0.4],
  ['x', -15.5, -15.65, 15.65, TOP, HALL + 0.4],
  ['z', 15.5, -15.35, 15.35, TOP, HALL + 0.4],
  ['z', -15.5, -15.35, 15.35, TOP, HALL + 0.4],
];
/** Podesty i mostki sięgają osi ściany, żeby w drzwiach nie było szpary w podłodze. */
const LANDINGS = {
  shop: [8, 10.2, 15.65, 17.6],
  storm: [-29.85, -27.9, -6, -4],
  dock: [-12.1, -10, -18.5, -16.5],
};
const BALCONY = [
  [15.65, 29.85, -15.5, -13.3],
  [27.8, 29.85, -13.3, 0],
];
const SKY = { x: -22.75, z: 5.75 };

export function build(k) {
  const m = placeKit(k, {
    rooms: ROOMS,
    openings: OPENINGS,
    walls: WALLS,
    core: PORC,
    frame: NIGHT,
    inlay: BRASS,
    backing: true,
  });
  shell(k, m);
  hall(k, m);
  foyer(k, m);
  shop(k, m);
  flood(k, m);
  storm(k, m);
  daily(k, m);
  robots(k, m);
  planet(k, m);
  garden(k, m);
  legends(k, m);
  temp(k, m);
  dock(k, m);
  lab(k, m);
  store(k, m);
  mechanisms(k);
  return m;
}

/* ───────────── pomocnicze ───────────── */

/** Lampa pokoju `id`: widzi ją gracz w tym pokoju i kilka metrów za przejściem. */
function lit(k, id, x, y, z, color, power, range, opts = {}) {
  const { r, y: base, h } = ROOMS[id];
  const [x0, x1, z0, z1] = r;
  k.light(x, base + y, z, color, power, range, {
    floorY: base,
    visibleFrom: {
      x0: x0 - 2.5,
      x1: x1 + 2.5,
      z0: z0 - 2.5,
      z1: z1 + 2.5,
      y0: base ? 3.4 : -1.6,
      y1: base || h > 5 ? 14 : 3.9,
    },
    ...opts,
  });
}
/** Naklejka na podłodze: `name` z tools/textures/mapTouches.py. */
function floorPrint(k, name, x, y, z, w, h, yaw = 0, opacity = 1) {
  k.decal(T(name), x, y, z, w, h, yaw, 'floor', opacity);
}
/** Szyna z reflektorami pod stropem i ich wspólne światło. */
function spots(k, id, x, z, yaw = 0, color = WARM, power = 22, range = 9, o) {
  const { y, h } = ROOMS[id];
  k.deco(T('spots'), x, y + h - 0.01, z, yaw);
  if (power)
    lit(k, id, x, h - 1.9, z, color, power, range, { priority: 3, ...o });
}
/** Ekran przewodnika audio na ścianie. */
function voice(k, m, id, side, along, y, s = 1) {
  const [x, z] = m.hang(id, side, along, y, T('voice'), {
    gap: 0.08,
    scale: s,
  });
  const yaw = { n: 0, s: PI, w: Q, e: -Q }[side];
  voicePane(k, x, ROOMS[id].y + y, z, yaw, 0.085 * s, 2.56 * s);
}
function voicePane(k, x, y, z, yaw, off, w) {
  k.setPieces.push({
    kind: 'voiceScreen',
    speaker: 'guide',
    position: vec(x + Math.sin(yaw) * off, y, z + Math.cos(yaw) * off),
    yaw,
    size: { w, h: w / 3.2 },
  });
}
/** Balustrada z modułów 2, 1,5 i 1 m bez przerw i zakładek; reszta idzie w skalę do ok. 7%. */
function rail(k, axis, at, a, b, y) {
  const span = b - a;
  let best;
  for (let two = 0; two <= Math.ceil(span / 2); two++)
    for (let mid = 0; mid <= 1; mid++)
      for (let one = 0; one <= 1; one++) {
        const total = two * 2 + mid * 1.5 + one;
        if (!total) continue;
        const off = Math.abs(Math.log(span / total));
        if (!best || off < best.off - 1e-6)
          best = { off, f: span / total, list: [two, mid, one] };
      }
  let c = a;
  const [two, mid, one] = best.list;
  for (const [model, w] of [
    ...Array(two).fill([T('rail'), 2]),
    ...Array(mid).fill([T('rail_15'), 1.5]),
    ...Array(one).fill([T('rail_10'), 1]),
  ]) {
    const len = w * best.f,
      s = c + len / 2;
    k.deco(
      model,
      axis === 'x' ? s : at,
      y,
      axis === 'x' ? at : s,
      axis === 'x' ? 0 : Q,
      Math.abs(best.f - 1) > 0.004 ? +best.f.toFixed(4) : undefined,
    );
    c += len;
  }
  box(
    k,
    axis === 'x' ? (a + b) / 2 : at,
    y + 0.55,
    axis === 'x' ? at : (a + b) / 2,
    axis === 'x' ? span : 0.1,
    1.1,
    axis === 'x' ? 0.1 : span,
    'metal',
    hidden,
  );
}
/** Mebel z ciałem z kilku brył [x0, x1, y0, y1, z0, z1] w układzie modelu, pod dowolnym kątem. */
function solidParts(k, model, x, y, z, yaw, parts, scale) {
  if (model) k.deco(model, x, y, z, yaw, scale);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (const part of parts) {
    const [x0, x1, y0, y1, z0, z1] = part.map((v) => v * (scale ?? 1));
    const dx = (x0 + x1) / 2,
      dz = (z0 + z1) / 2;
    k.arena.block({
      size: vec(x1 - x0, y1 - y0, z1 - z0),
      position: vec(
        x + dx * c + dz * s,
        y + (y0 + y1) / 2,
        z - dx * s + dz * c,
      ),
      rotation: vec(0, yaw, 0),
      material: 'metal',
      ...hidden,
    });
  }
}
/** Model stojący w pustym środku większego: obwiednie się nakładają, siatki nie. */
function ringed(k, model, x, z, reason) {
  for (const rule of ['overlap', 'modelInModel'])
    k.arena.qaIgnore(rule, T(model), { x, z }, reason);
}
/** Ciała kopuły: szesnaście stycznych ścian i płaski wierzch, żeby nikt nie wyszedł na dach. */
function cap(k, x, z, r, y0, y1) {
  for (let i = 0; i < 16; i++) {
    const a = (PI / 8) * i;
    k.arena.block({
      size: vec(2 * r * Math.tan(PI / 16) + 0.12, y1 - y0, 0.3),
      position: vec(
        x + (r + 0.12) * Math.sin(a),
        (y0 + y1) / 2,
        z + (r + 0.12) * Math.cos(a),
      ),
      rotation: vec(0, a, 0),
      material: 'metal',
      ...hidden,
    });
  }
  k.solid(R(x - r, x + r, z - r, z + r), y1 - 0.35, y1, 'metal', hidden);
}
/** Ścianka działowa wystawy, 3 m; na niej obrazy po obu stronach. */
function screenWall(k, y, axis, c, a, b, wall) {
  const r =
    axis === 'x' ? R(a, b, c - 0.14, c + 0.14) : R(c - 0.14, c + 0.14, a, b);
  k.solid(r, y, y + 3, wall, still);
  const g = 0.03;
  k.solid(
    R(r.minX - g, r.maxX + g, r.minZ - g, r.maxZ + g),
    y + 3,
    y + 3.07,
    BRASS,
    still,
  );
  k.solid(
    R(r.minX - g, r.maxX + g, r.minZ - g, r.maxZ + g),
    y,
    y + 0.14,
    NIGHT,
    still,
  );
}
/** Obraz na ściance: `s` wybiera stronę. */
function hangBoth(k, m, y, axis, c, s, along, tex, w, h) {
  const yaw = axis === 'x' ? (s > 0 ? 0 : PI) : s > 0 ? Q : -Q;
  const p = (off) =>
    axis === 'x' ? [along, c + s * off] : [c + s * off, along];
  const [x, z] = p(0.17),
    [px, pz] = p(0.206);
  box(
    k,
    x,
    y + 1.75,
    z,
    axis === 'x' ? w + 0.14 : 0.06,
    h + 0.14,
    axis === 'x' ? 0.06 : w + 0.14,
    BRASS,
    still,
  );
  m.print(tex, px, y + 1.75, pz, w, h, yaw);
}
/** Ośmiokąt ciała z czterech brył. */
function octagon(k, x, z, r, y0, y1) {
  for (let i = 0; i < 4; i++)
    k.arena.block({
      size: vec(2 * r * Math.cos(PI / 8), y1 - y0, 2 * r * Math.sin(PI / 8)),
      position: vec(x, (y0 + y1) / 2, z),
      rotation: vec(0, (PI / 4) * i, 0),
      material: 'metal',
      ...hidden,
    });
}
function glaze(k, o) {
  const lo = o.y + o.sill,
    hi = o.y + o.h,
    w = o.w;
  const g = (c, y, len, h, d, mat) =>
    o.axis === 'x'
      ? box(k, c, y, o.at, len, h, d, mat, still)
      : box(k, o.at, y, c, d, h, len, mat, still);
  g(o.c, (lo + hi) / 2, w - 0.04, hi - lo, 0.05, 'glass_clear');
  const bays = Math.round(w / 2);
  for (let i = 1; i < bays; i++)
    g(o.c - w / 2 + (w * i) / bays, (lo + hi) / 2, 0.07, hi - lo, 0.14, NIGHT);
}
/** Pas wzdłuż ścian pokoju z przerwami na otwory: cokół, gzyms, listwa światła. */
function band(k, id, y0, y1, depth, material, opts = still) {
  const { r, y } = ROOMS[id];
  const [x0, x1, z0, z1] = r;
  const lo = y + y0,
    hi = y + y1;
  for (const [axis, at, a, b, s] of [
    ['x', z0, x0, x1, 1],
    ['x', z1, x0, x1, -1],
    ['z', x0, z0, z1, 1],
    ['z', x1, z0, z1, -1],
  ]) {
    // Balkon zakrywa gzyms na całej północnej i wschodniej ścianie galerii.
    if (
      id === 'robots' &&
      opts === hidden &&
      ((axis === 'x' && at === z0) || (axis === 'z' && at === x1))
    )
      continue;
    const gaps = OPENINGS.filter(
      (o) =>
        o.axis === axis &&
        o.at === at &&
        o.c > a &&
        o.c < b &&
        o.y + (o.sill ? o.sill - 0.08 : 0) < hi - 0.001 &&
        o.y + o.h + 0.12 > lo + 0.001,
    ).map((o) => [o.c - o.w / 2 - 0.1, o.c + o.w / 2 + 0.1]);
    const m = at + s * (0.17 + depth / 2);
    // Pasy ścian X kończą się przed pasami ścian Z, żeby nie migotały w narożach.
    const cut = axis === 'x' ? 0.17 : 0.17 + depth;
    for (const [u, v] of spans(a + cut, b - cut, gaps))
      box(
        k,
        axis === 'x' ? (u + v) / 2 : m,
        (lo + hi) / 2,
        axis === 'x' ? m : (u + v) / 2,
        axis === 'x' ? v - u : depth,
        hi - lo,
        axis === 'x' ? depth : v - u,
        material,
        opts,
      );
  }
}

/* ───────────── bryła ───────────── */

function shell(k, m) {
  m.slabs({ noCeil: ['planet'] });
  // Posadzka atrium z dwóch płyt: na przekątnej kwadratowej bryły gracz stojący w miejscu
  // potrafił przelecieć przez podłogę (przypadek graniczny kontrolera Rapiera).
  for (const [z0, z1] of [
    [-15.5, 1.75],
    [1.75, 15.5],
  ])
    k.solid(R(-15.5, 15.5, z0, z1), -0.38, 0, FLOOR, { walkable: true });
  m.walls();
  // Niebo: otwór pod kopułą planetarium; atrium: pas stropu wokół płyty kopuły.
  m.ceiling(ROOMS.planet.r, TOP, CEIL, [
    R(SKY.x - 6.4, SKY.x + 6.4, SKY.z - 6.4, SKY.z + 6.4),
  ]);
  m.ceiling(ROOMS.hall.r, HALL, CEIL, [R(-10.5, 10.5, -10.5, 10.5)], 0.3);
  for (const s of [-1, 1]) {
    box(k, 0, HALL - 0.02, s * 12.9, 21, 0.04, 0.16, 'light_white', still);
    box(k, s * 12.9, HALL - 0.02, 0, 0.16, 0.04, 21, 'light_white', still);
  }
  k.deco(T('skydome'), SKY.x, TOP + 0.02, SKY.z, 0);
  k.deco(T('dome'), 0, HALL, 0, 0);
  k.deco(T('glasshouse'), 22.75, TOP, 7.75, 0);
  // Szkło kopuł trzyma ciała, pociski liczą się z siatki modeli.
  cap(k, 0, 0, 10.2, HALL + 0.3, 14.3);
  cap(k, SKY.x, SKY.z, 6, TOP, TOP + 3.9);
  for (const [cx, cz, w, d] of [
    [15.5, 7.75, 0.3, 15.9],
    [30, 7.75, 0.3, 15.9],
    [22.75, 0, 14.9, 0.3],
    [22.75, 15.5, 14.9, 0.3],
  ])
    box(k, cx, TOP + 1.35, cz, w, 2.7, d, 'metal', hidden);
  for (const s of [-1, 1])
    k.arena.block({
      size: vec(7.7, 0.3, 15.9),
      position: vec(22.75 + s * 3.65, TOP + 1.4, 7.75),
      rotation: vec(0, 0, -s * Math.atan2(2.1, 7.3)),
      material: 'metal',
      ...hidden,
    });
  // Elewacja sklepu widoczna przez okna ogrodu.
  box(k, 22.19, TOP / 2, 20.75, 0.08, TOP, 10.2, NIGHT, still);
  for (const z of [15.8, 19.1, 22.4, 25.7])
    box(k, 22.29, TOP / 2, z, 0.12, TOP, 0.17, BRASS, still);
  for (const y of [4.1, 8.3])
    box(k, 22.36, y, 20.75, 0.14, 0.08, 10.2, 'light_white', still);
  m.print(T('art_dandelion'), 22.24, 6.2, 17.45, 2.4, 3.11, Q);
  for (const id of Object.keys(ROOMS)) m.clad(id, null);
  for (const id of Object.keys(ROOMS)) {
    const { h } = ROOMS[id];
    band(k, id, 0, 0.16, 0.06, NIGHT);
    band(k, id, 0.16, 0.2, 0.075, BRASS);
    band(k, id, h - 0.16, h, 0.16, NIGHT);
    band(k, id, h - 0.24, h - 0.16, 0.05, 'light_white');
    if (h > 5) {
      band(k, id, 4.12, 4.48, 0.1, PORC);
      band(k, id, 4.06, 4.12, 0.12, BRASS);
      // Nad gzymsem nie ma półki, na której dałoby się stanąć.
      band(k, id, 4.48, h - 0.24, 0.12, 'metal', hidden);
    }
  }
  for (const o of OPENINGS.filter((q) => q.glass)) glaze(k, o);
  for (const [x0, x1, z0, z1] of [...Object.values(LANDINGS), ...BALCONY])
    k.solid(R(x0, x1, z0, z1), UP - 0.38, DECK, PARQUET, { walkable: true });
  // Czoło podestu: granat, mosiądz i świetlna listwa od spodu.
  const lip = (axis, at, a, b, s) => {
    const put = (off, y, d, h, mat) =>
      axis === 'x'
        ? box(k, (a + b) / 2, y, at + s * off, b - a, h, d, mat, still)
        : box(k, at + s * off, y, (a + b) / 2, d, h, b - a, mat, still);
    put(0.03, UP - 0.2, 0.06, 0.42, NIGHT);
    put(0.065, UP - 0.07, 0.02, 0.07, BRASS);
    put(0.02, UP - 0.43, 0.08, 0.04, 'light_white');
  };
  const stairs = (from, to, w, side) =>
    m.flight(from, to, w, {
      material: SAND,
      side,
      nose: BRASS,
      base: 0,
      rails: [-1, 1],
      railMaterial: BRASS,
    });
  // Sklep: podest z drzwi gabinetu i bieg na wschód.
  stairs(vec(17.9, 0, 16.62), vec(10.2, UP, 16.62), 1.86, T('wall_shop'));
  lip('x', 17.6, 8.15, 10.2, 1);
  rail(k, 'x', 17.54, 8.2, 10.2, UP);
  // Burza: podest z planetarium i bieg na północ.
  stairs(vec(-28.92, 0, -13.7), vec(-28.92, UP, -6), 1.84, T('wall_storm'));
  lip('z', -27.9, -6, -4.15, 1);
  rail(k, 'z', -27.96, -6, -4.2, UP);
  // Rampa: podest z wystawy i bieg na zachód.
  stairs(vec(-19.8, 0, -17.5), vec(-12.1, UP, -17.5), 1.86, T('wall_back'));
  lip('x', -18.5, -12.1, -10.15, -1);
  rail(k, 'x', -18.44, -12.1, -10.2, UP);
  rail(k, 'x', -16.56, -12.1, -10.2, UP);
  // Balkon robotów.
  lip('x', -13.3, 15.65, 27.8, 1);
  lip('z', 27.8, -13.24, -0.15, -1);
  rail(k, 'x', -13.36, 15.7, 27.75, UP);
  rail(k, 'z', 27.86, -13.3, -0.2, UP);
  for (const [x, z] of [
    [18.7, -13.75],
    [24.6, -13.75],
    [28.25, -13.75],
    [28.25, -7.4],
    [28.25, -1],
  ])
    m.put(T('column'), x, z);
  k.rainShelters.push(
    { position: vec(0, 4.35, 0), size: vec(60.4, 8.7, 52.4) },
    { position: vec(0, 11.6, 0), size: vec(21, 6, 21) },
    { position: vec(22.75, 9.8, 7.75), size: vec(14.6, 2.4, 15.6) },
    { position: vec(SKY.x, 10.6, SKY.z), size: vec(13, 4, 13) },
  );
}

/* ───────────── atrium ───────────── */

const RAMP = { r0: 8.5, r1: 11.5, start: 160, top: 10, end: 104.6 };
const rampY = (a) => (UP * (RAMP.start - a)) / (RAMP.start - RAMP.top);
const HALL_VIEW = { x0: -18, x1: 18, z0: -18, z1: 27, y0: -1.6, y1: 15 };

/**
 * Nawierzchnia rampy z osiowych brył (nawigacja nie przyjmuje obrotu w osi Y): kratki 0,25 m w pierścieniu,
 * wysokość zaokrąglona do 9 cm, sąsiadujące kratki o tej samej wysokości złączone w prostokąty.
 */
function rampFloor(k) {
  const CELL = 0.25,
    N = 96,
    RISE = 0.09;
  const levels = new Map();
  const put = (key, i, j) => {
    if (!levels.has(key)) levels.set(key, new Set());
    levels.get(key).add(i * N + j);
  };
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = (i + 0.5 - N / 2) * CELL,
        z = (j + 0.5 - N / 2) * CELL,
        r = Math.hypot(x, z);
      if (r < RAMP.r0 + 0.05 || r > RAMP.r1 - 0.05) continue;
      const a = ((Math.atan2(x, -z) * 180) / PI + 360) % 360;
      if (a <= RAMP.top || a >= RAMP.end) put('flat', i, j);
      if (a > RAMP.top && a <= RAMP.start) {
        const y = Math.round(rampY(a) / RISE) * RISE;
        if (y > 0.03) put(`${a >= 70 ? 'full' : 'deck'}:${y.toFixed(3)}`, i, j);
      }
    }
  for (const [key, cells] of levels) {
    const [kind, h] = key.split(':');
    const top = h ? Number(h) : UP,
      bottom = kind === 'full' ? 0 : top - 0.4;
    while (cells.size) {
      const first = Math.min(...cells);
      const i0 = Math.floor(first / N),
        j0 = first % N;
      let j1 = j0,
        i1 = i0;
      while (j1 + 1 < N && cells.has(i0 * N + j1 + 1)) j1++;
      const full = (i) => {
        for (let j = j0; j <= j1; j++) if (!cells.has(i * N + j)) return false;
        return true;
      };
      while (i1 + 1 < N && full(i1 + 1)) i1++;
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) cells.delete(i * N + j);
      k.solid(
        R(
          (i0 - N / 2) * CELL,
          (i1 + 1 - N / 2) * CELL,
          (j0 - N / 2) * CELL,
          (j1 + 1 - N / 2) * CELL,
        ),
        bottom,
        top,
        'metal',
        { visible: false, bullets: false, walkable: true },
      );
    }
  }
  // Ciała balustrad: łuki po 6°, przerwy przy mostkach.
  const arc = (rad, a0, a1, yAt, gaps = []) => {
    const n = Math.max(1, Math.round(Math.abs(a1 - a0) / 6)),
      step = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const a = a0 + step * (i + 0.5);
      if (gaps.some(([u, v]) => a > u && a < v)) continue;
      const t = (a * PI) / 180,
        y = yAt(a);
      k.arena.block({
        size: vec(
          2 * rad * Math.tan((Math.abs(step) * PI) / 360) + 0.04,
          1.2,
          0.1,
        ),
        position: vec(rad * Math.sin(t), y + 0.55, -rad * Math.cos(t)),
        rotation: vec(0, -t, 0),
        material: 'metal',
        ...hidden,
      });
    }
  };
  const flat = () => UP;
  arc(8.58, RAMP.start, RAMP.top, rampY);
  arc(11.42, RAMP.start, RAMP.top, rampY);
  arc(8.58, RAMP.top, RAMP.end - 360, flat);
  for (const [a0, a1] of [
    [10, 6.6],
    [-6.6, -83.4],
    [-96.6, -173.4],
    [-186.6, 114.6 - 360],
  ])
    arc(11.42, a0, a1, flat);
  const e = (RAMP.end * PI) / 180;
  k.arena.block({
    size: vec(3, 1.2, 0.1),
    position: vec(10 * Math.sin(e), UP + 0.55, -10 * Math.cos(e)),
    rotation: vec(0, PI / 2 - e, 0),
    material: 'metal',
    ...hidden,
  });
  for (const deg of [28, 52, 118, 142, 196, 225, 254, 286, 315, 344])
    for (const rad of [RAMP.r0 - 0.24, RAMP.r1 + 0.24]) {
      const t = (deg * PI) / 180,
        high = deg > 60 ? 4.1 : rampY(deg) - 0.3;
      box(
        k,
        rad * Math.sin(t),
        high / 2,
        -rad * Math.cos(t),
        0.28,
        high,
        0.28,
        'metal',
        hidden,
      );
    }
}

/** Mostek z pierścienia do ściany atrium. */
function bridge(k, axis, sign, c, half, inner) {
  const lo = Math.min(sign * inner, sign * 15.5),
    hi = Math.max(sign * inner, sign * 15.5);
  const rect = (a, b) => (axis === 'x' ? R(lo, hi, a, b) : R(a, b, lo, hi));
  k.solid(rect(c - half, c + half), UP - 0.36, DECK, PARQUET, {
    walkable: true,
  });
  const a = Math.min(sign * 11.55, sign * 15.3),
    b = Math.max(sign * 11.55, sign * 15.3);
  for (const s of [-1, 1]) {
    const at = c + s * (half - 0.04);
    rail(k, axis, at, a, b, UP);
    box(
      k,
      axis === 'x' ? (a + b) / 2 : c + s * (half + 0.02),
      UP - 0.17,
      axis === 'x' ? c + s * (half + 0.02) : (a + b) / 2,
      axis === 'x' ? b - a : 0.05,
      0.36,
      axis === 'x' ? 0.05 : b - a,
      BRASS,
      still,
    );
  }
  box(
    k,
    axis === 'x' ? (a + b) / 2 : c,
    UP - 0.385,
    axis === 'x' ? c : (a + b) / 2,
    axis === 'x' ? b - a - 0.4 : 0.12,
    0.05,
    axis === 'x' ? 0.12 : b - a - 0.4,
    'light_white',
    still,
  );
}

const RISERS = [
  [-5.2, 3.4],
  [5.2, 3.4],
  [5.4, -3.2],
  [0, -6.2],
];
const FEED = { x: -4.7, z: -4.4 };

function hall(k, m) {
  m.print(T('medalion'), 0, 0.012, 0, 17, 17, 0, {
    surface: 'floor',
    folder: null,
  });
  k.deco(T('ramp'), 0, 0, 0, 0);
  rampFloor(k);
  bridge(k, 'z', 1, 0, 1.2, 11.42);
  bridge(k, 'z', -1, 0, 1.2, 11.42);
  bridge(k, 'x', -1, 0, 1.2, 11.42);
  bridge(k, 'x', 1, 3.8, 0.9, 10.45);
  // Eksponat 101: szkielet Żurawia nad gniazdem z odpadków budowlanych, w gnieździe boja.
  k.setPieces.push({
    kind: 'spinner',
    model: T('crane'),
    position: vec(0, 7.4, 0),
    axis: 'y',
    periodS: 26,
    swingRad: 0.09,
    blocksBullets: true,
    blockerTurns: true,
  });
  k.deco(T('nest'), 0, 0, 0, 0);
  for (let i = 0; i < 16; i++) {
    const a = (2 * PI * (i + 0.5)) / 16;
    k.arena.block({
      size: vec(1.3, 1.2, 0.8),
      position: vec(3.02 * Math.sin(a), 0.6, 3.02 * Math.cos(a)),
      rotation: vec(0, a, 0),
      material: 'metal',
      ...hidden,
    });
  }
  m.put(T('buoy'), 0.3, -0.2, 0.4, 0.08);
  m.put(T('tab_crane'), -1.7, 4.7, 0);
  m.put(T('tab_nest'), 1.7, 4.7, 0);
  m.put(T('tab_ticket'), -1.6, -4.4, PI);
  for (const [x, z] of RISERS) k.deco(T('hatch'), x, 0, z, 0);
  for (const [model, x, z] of [
    ['nest', 0, 0],
    ['trails', 0, 0],
    ['buoy', 0.3, -0.2],
    ['tab_crane', -1.7, 4.7],
    ['tab_nest', 1.7, 4.7],
    ['tab_ticket', -1.6, -4.4],
    ...RISERS.map((at) => ['hatch', ...at]),
  ])
    ringed(
      k,
      model,
      x,
      z,
      'rampa jest pierścieniem, ten model stoi w jej pustym środku',
    );
  // Ścieżki zwiedzania w posadzce: kolor prowadzi od kasy do sali, fiolet na rampę.
  k.deco(T('trails'), 0, 0, 0, 0);
  // Przewodnik audio wita na osi wejścia.
  pylon(k, m, 6.2, 12.9, 0);
  pylon(k, m, -6.4, -12.9, 0);
  // Naroża: gabloty osi czasu i ławki.
  for (const [model, x, z, yaw] of [
    ['case_remote', -13.4, 9.9, Q],
    ['case_keys', -10.6, 13.6, PI],
    ['case_phones', 13.4, 10.2, -Q],
    ['case_ducks', 10.6, 13.6, PI],
    ['case_umbrella', -13.4, -13.2, Q],
    ['case_circle', 13.3, -13.2, -Q],
  ])
    m.put(T(model), x, z, yaw);
  for (const [x, z, yaw] of [
    [-13, 13.2, 0.78],
    [13, 13.2, -0.78],
    [-11, -12.4, -0.78],
    [11.4, -11.6, 0.78],
    [-13.6, 2.6, Q],
    [13.6, -2.4, Q],
  ])
    solidParts(k, T('bench'), x, 0, z, yaw, [[-1, 1, 0, 0.54, -0.31, 0.31]]);
  for (const [key, x, z, yaw] of [
    ['crane', -13.2, 11.6, Q],
    ['sky', -13.2, -5.2, Q],
    ['basia', 13.2, -3.2, -Q],
    ['tale', 13.2, 11.8, -Q],
    ['knot', 8.4, 13.3, PI],
    ['crane', -8.4, -13.3, 0],
  ])
    k.deco(T(`banner_${key}`), x, HALL - 4.3, z, yaw);
  // Ściany: fryz pochodu, fotografie, plansze sal.
  m.art('hall', 'w', -2, 2.4, T('frieze'), 7.6, 1.9);
  m.art('hall', 'e', -0.6, 2.3, T('photos'), 5.6, 2.1);
  m.art('hall', 's', -9, 2, T('intro_hall'), 1.05, 1.4);
  m.art('hall', 's', 9, 1.95, T('plan'), 1.9, 1.42);
  m.art('hall', 'n', -9.4, 1.95, T('map_r'), 1.9, 1.42);
  m.art('hall', 'w', 12.6, 1.95, T('intro_flood'), 1.05, 1.4);
  m.art('hall', 'w', -13.2, 1.95, T('intro_storm'), 1.05, 1.4);
  m.art('hall', 'e', 12, 1.95, T('intro_daily'), 1.05, 1.4);
  m.art('hall', 'e', -12.4, 1.95, T('intro_robots'), 1.05, 1.4);
  m.art('hall', 'n', 3, 1.95, T('rules'), 1.05, 1.4);
  const door = (side, along, y, name, tint) =>
    m.sign('hall', side, along, y, T(`sign_${name}`), 2.3, 0.72, tint, 0.03);
  door('w', 6, 3.4, 'dolne', '#ffffff');
  door('w', -10, 3.75, 'burza', '#ffffff');
  door('e', 7, 3.4, 'zycie', '#ffffff');
  door('e', -8, 3.75, 'roboty', '#ffffff');
  door('n', 8, 3.4, 'zaplecze', '#ffffff');
  door('w', 0, UP + 3.3, 'niebo', '#ffffff');
  door('e', 3.8, UP + 3.3, 'ogrod', '#ffffff');
  door('s', 0, UP + 3.3, 'bajki', '#ffffff');
  m.sign('hall', 'n', 0, 8.1, T('sign_muzeum'), 5.2, 1.3, '#ffffff', 0.02);
  // Światło: ciepłe snopy na eksponat, chłodny księżyc w kopule, bursztyn pod podestem.
  const key = (x, y, z, c, p, range, priority) =>
    k.light(x, y, z, c, p, range, {
      floorY: 0,
      visibleFrom: HALL_VIEW,
      priority,
    });
  key(0, 11.6, 6.2, WARM, 120, 22, 7);
  key(0, 11.2, -6, COOL, 90, 22, 6);
  key(0, 2.6, 0, COLOR.amber, 30, 9, 5);
  key(-12.4, 3.4, 10.6, WARM, 34, 11, 3);
  key(12.4, 3.4, 10.6, WARM, 34, 11, 3);
  key(-12.4, 3.4, -11, COLOR.blue, 40, 11, 3);
  key(12.4, 3.4, -11, COLOR.violet, 40, 11, 3);
  for (const s of [-1, 1])
    k.setPieces.push({
      kind: 'lightShaft',
      position: vec(s * 3.4, 6.6, -s * 1.6),
      size: vec(3.4, 12, 3.4),
      color: '#fff1d6',
      intensity: 0.16,
    });
}
function pylon(k, m, x, z, y) {
  m.put(T('pylon'), x, z, 0, y);
  for (const yaw of [0, PI]) voicePane(k, x, y + 1.75, z, yaw, 0.082, 2.5);
}

/* ───────────── kasa i szatnia ───────────── */

function foyer(k, m) {
  for (const x of [-3.7, -2.55, 1.75, 2.9]) m.put(T('gate'), x, 17.2);
  m.put(T('desk'), -7.8, 20.4, Q);
  m.npc('terminalGuard', -9.6, 20.8, Q, 'cowering');
  m.against('foyer', 's', -5.4, T('coats'));
  m.against('foyer', 's', -8.7, T('coats'));
  for (const z of [19.9, 21.6]) m.put(T('rope'), -5.4, z, 0);
  m.put(T('headsets'), -11.2, 16.2, 0);
  m.against('foyer', 'n', 5.5, T('kiosk'));
  m.against('foyer', 'n', 6.9, T('kiosk'));
  for (const [x, z] of [
    [-4.6, 19],
    [-4.6, 23.2],
    [4.2, 19],
    [4.2, 23.2],
  ])
    m.put(T('column'), x, z);
  m.put(T('bench'), 6.9, 24.4, Q);
  m.put(T('bench'), 3, 25.2, 0);
  voice(k, m, 'foyer', 'n', -7.4, 2.4, 0.9);
  m.art('foyer', 's', 3.4, 2.1, T('plan'), 1.7, 1.28);
  m.art('foyer', 'e', 17.6, 2, T('rules'), 1.05, 1.4);
  m.art('foyer', 'e', 24.4, 2, T('intro_hall'), 1.05, 1.4);
  m.sign('foyer', 'w', 20.4, 3, T('sign_kasa'), 2.6, 0.81, '#ffffff', 0.03);
  m.sign('foyer', 'e', 21, 3.35, T('sign_sklep'), 2.1, 0.66, '#ffffff', 0.03);
  spots(k, 'foyer', -7.6, 19, Q, WARM, 30, 9);
  spots(k, 'foyer', 0, 20.6, 0, WARM, 30, 10);
  spots(k, 'foyer', 6, 20.6, Q, WARM, 24, 8);
  lit(k, 'foyer', -8.6, 2.4, 24, COLOR.violet, 12, 6);
}

/* ───────────── sklep ───────────── */

function shop(k, m) {
  m.put(T('snowglobe'), 16.9, 21.4, 0.2);
  for (const [x, z, yaw] of [
    [12.4, 19.6, 0],
    [12.4, 22, 0],
    [21.22, 19.2, Q],
    [21.22, 23, Q],
  ])
    m.put(T('shopshelf'), x, z, yaw);
  m.put(T('till'), 12.6, 24.2, PI);
  m.npc('cmdClerk', 12.2, 25.2, PI, 'cowering');
  m.put(T('plush'), 17.6, 24.6, 0.3);
  m.put(T('postcards'), 9.8, 24.6, 0);
  m.put(T('postcards'), 15.3, 19.2, 0.5);
  m.hang('shop', 's', 18.8, 0, T('shirts'), { gap: 0.05 });
  for (const [key, x, z, yaw] of [
    ['tale', 14.6, 25.4, PI],
    ['basia', 21.4, 21, -Q],
    ['knot', 11, 25.4, PI],
  ])
    k.deco(T(`banner_${key}`), x, TOP - 4.35, z, yaw);
  m.art('shop', 'w', 24.2, 2, T('exit'), 1.05, 1.4);
  m.art('shop', 'e', 24.8, 2, T('intro_tales'), 1.05, 1.4);
  m.sign('shop', 'n', 14.6, 6.6, T('sign_sklep'), 3.8, 1.19, '#ffffff', 0.03);
  spots(k, 'shop', 13, 21, 0, WARM, 0);
  spots(k, 'shop', 18, 21, 0, WARM, 0);
  lit(k, 'shop', 16.6, 4.6, 21.6, WARM, 60, 13, { priority: 3 });
  lit(k, 'shop', 11.4, 3.4, 23, COLOR.amber, 22, 8);
  lit(k, 'shop', 20.4, 3.2, 17.6, WARM, 14, 7);
}

/* ───────────── Dzielnice Dolne ───────────── */

function flood(k, m) {
  // Tramwaj wynurza się ze ściany po zachodniej stronie.
  const tx = -29.84,
    tz = 10.6;
  k.deco(T('tram'), tx, 0, tz, Q);
  box(k, tx + 2.45, 1.95, tz, 5.0, 3.9, 2.7, 'metal', hidden);
  // Makieta: niecka po pas i dwa pasy domów po bokach kanału.
  solidParts(k, T('city'), -22.6, 0, 1.3, 0, [
    [-3.62, 3.62, 0, 0.8, -2.12, 2.12],
    [-3.3, 3.4, 0.8, 1.5, -1.85, -0.25],
    [-3.3, 3.4, 0.8, 1.5, 0.25, 1.85],
  ]);
  k.setPieces.push(
    {
      kind: 'waterSurface',
      position: vec(-22.6, 0.66, 1.3),
      size: { x: 7, z: 4 },
      tint: '#2f5fd0',
      reflectBox: { min: vec(-30, 0, -4), max: vec(-15.5, 4.1, 15.5) },
    },
    {
      kind: 'shuttle',
      model: T('ferry'),
      position: vec(-25.2, 0.67, 3.0),
      to: vec(-20.6, 0.67, 3.0),
      periodS: 36,
      holdShare: 0.3,
    },
  );
  m.against('flood', 's', -19.4, T('doors'), { gap: 0.06 });
  m.put('kz_rowboat', -20.4, 9.6, 0.35);
  m.put(T('tab_city'), -22.6, 4.3, 0);
  m.put(T('tab_tram'), -23.4, 13.1, 0.5);
  m.put(T('tab_doors'), -17.0, 13.3, PI);
  m.put(T('bench'), -17, 1.4, Q);
  m.put(T('bench'), -23.6, 6.9, 0);
  m.art('flood', 'n', -24.4, 2.1, T('art_flood'), 3.2, 1.8);
  m.art('flood', 'e', 11.4, 1.95, T('intro_flood'), 1.05, 1.4);
  m.art('flood', 'w', 2.4, 2.1, T('art_tram'), 3.2, 1.8);
  k.deco(T('banner_knot'), -29.5, 0.06, 6.6, Q, 0.93);
  for (const [x, z] of [
    [-16.36, 9],
    [-16.36, 3.95],
  ])
    m.put(T('column'), x, z);
  spots(k, 'flood', -24.6, 10.6, 0, WARM, 40, 9);
  spots(k, 'flood', -22.6, 1.6, 0, COOL, 38, 9);
  lit(k, 'flood', -18.4, 2.6, 8, COLOR.blue, 24, 8);
  lit(k, 'flood', -28.2, 1, 7.6, COLOR.green, 12, 6);
  k.fx('drip', -25.4, 3.4, 12.2, 0.5);
  k.fx('drip', -24.6, 3.4, 9.3, 0.4);
}

/* ───────────── Burza w szklance ───────────── */

const GLASS = { x: -21.8, z: -9.8 };
function storm(k, m) {
  const { x, z } = GLASS;
  k.deco(T('glass'), x, 0, z, PI);
  // Spodek jest niski: wchodzi się na niego jak na próg.
  for (const [a, b, w] of [
    [-3, -2.2, 1.9],
    [-2.2, 2.2, 2.75],
    [2.2, 3, 1.9],
  ])
    k.solid(R(x - w, x + w, z + a, z + b), 0, 0.2, 'metal', {
      visible: false,
      bullets: false,
      walkable: true,
    });
  octagon(k, x, z, 2.2, 0.22, 5.5);
  box(k, x - 3.36, 1.85, z, 0.42, 1.5, 0.38, 'metal', hidden);
  for (const y of [0.98, 2.72])
    box(k, x - 2.66, y, z, 1.32, 0.4, 0.38, 'metal', hidden);
  k.setPieces.push({
    kind: 'spinner',
    model: T('spoon'),
    position: vec(x, 0, z),
    axis: 'y',
    periodS: 15,
    blocksBullets: true,
    blockerTurns: true,
  });
  m.put(T('sugar'), -16.9, -14.1, 0.1);
  solidParts(k, T('sugar_bitten'), -19.2, 0, -14.3, -0.08, [
    [-0.92, 0.85, 0, 0.86, -0.94, 0.95],
    [-0.75, 0.3, 0.86, 1.36, -0.75, 0.3],
  ]);
  m.put(T('teabag'), -17.1, -5.7, 0, 0, 0.6);
  m.put(T('lemon'), -22.2, -4.6, PI);
  m.put(T('tab_glass'), -17.4, -7.2, Q);
  m.put(T('tab_sugar'), -16.6, -12.3, Q);
  m.art('storm', 'e', -13, 2, T('intro_storm'), 1.05, 1.4);
  m.art('storm', 'e', -6.2, 2.1, T('art_teastorm'), 1.8, 1.8);
  m.sign(
    'storm',
    'n',
    -20.4,
    6.5,
    T('sign_burza'),
    4.4,
    1.375,
    '#ffffff',
    0.05,
  );
  k.deco(T('banner_sky'), -25, TOP - 4.35, -4.5, PI);
  k.fx('sparks', x + 0.6, 5.2, z + 0.3, 0.5);
  k.fx('steam', x - 0.4, 5.6, z, 0.9);
  lit(k, 'storm', x, 4.1, z, COLOR.violet, 60, 10, { priority: 5 });
  lit(k, 'storm', -17.4, 5.2, -9.6, WARM, 55, 13, { priority: 4 });
  lit(k, 'storm', -26.6, 4.4, -12.4, COLOR.blue, 38, 10, { priority: 3 });
  spots(k, 'storm', -21.8, -9.8, 0, WARM, 0);
}

/* ───────────── Życie codzienne ───────────── */

function daily(k, m) {
  k.deco(T('throne'), 24.6, 0, 7, -Q);
  octagon(k, 24.6, 7, 1.7, 0, 0.42);
  box(k, 24.6, 0.73, 7, 1.25, 0.64, 1.38, 'metal', hidden);
  box(k, 25.2, 2.05, 7, 0.24, 2, 0.9, 'metal', hidden);
  box(k, 25.26, 3.4, 7, 0.18, 0.8, 1.8, 'metal', hidden);
  m.against('daily', 'n', 20.6, T('altar'), { gap: 0.06 });
  m.put(T('cart'), 18.4, 12.4, 0.5);
  m.put(T('ritual'), 27.6, 12.9, 0);
  m.put(T('case_keys'), 28.9, 4.2, -Q);
  m.put(T('tab_throne'), 22.6, 9.1, -Q);
  m.put(T('tab_washer'), 18.2, 1.4, 0);
  m.put(T('tab_chariot'), 16.6, 10.6, Q);
  m.put(T('tab_ritual'), 25.2, 11.2, -Q);
  m.put(T('rope'), 22.3, 6.2, Q);
  m.put(T('bench'), 25, 14.8, 0);
  m.put(T('bench'), 20, 7, Q);
  m.put(T('rope'), 20.6, 3.1, 0);
  screenWall(k, 0, 'z', 22.6, 11.6, 15.3, T('wall_daily'));
  hangBoth(k, m, 0, 'z', 22.6, -1, 13.4, T('art_sock'), 1.3, 1.69);
  hangBoth(k, m, 0, 'z', 22.6, 1, 13.4, T('art_cook'), 1.3, 1.69);
  m.art('daily', 'w', 11.4, 2.05, T('art_radio'), 1.5, 1.95);
  m.art('daily', 's', 24.6, 2, T('art_rain'), 1.25, 1.62);
  m.art('daily', 's', 17.2, 2, T('intro_daily'), 1.05, 1.4);
  m.art('daily', 'e', 7.4, 2.1, T('art_laundry'), 3, 1.69);
  for (const [x, z] of [
    [16.36, 9.1],
    [16.36, 4.9],
  ])
    m.put(T('column'), x, z);
  spots(k, 'daily', 23, 7, Q, WARM, 30, 9);
  spots(k, 'daily', 20.4, 2.6, 0, COLOR.amber, 18, 7);
  spots(k, 'daily', 27.6, 12.8, 0, WARM, 30, 8);
  spots(k, 'daily', 18.6, 12.2, Q, WARM, 26, 8);
  // Środek sali: dywan pod punktem B, jadalnia „jak u ludzi”, klasy z kredy i ślady od wejścia.
  floorPrint(k, 'dywan', 20.9, 0.012, 9.9, 4.2, 4.2, 0.35);
  m.put('blk_dining_table', 18.5, 4.7, 0.35);
  m.put('blk_dining_chair', 17.4, 5.1, Q + 0.35);
  m.put('blk_dining_chair', 19.6, 4.3, -Q + 0.35);
  k.deco('blk_pot', 18.5, 0.78, 4.7, 0.9);
  floorPrint(k, 'klasy', 25.8, 0.014, 2.9, 1.25, 3.75, Q + 0.12, 0.9);
  floorPrint(k, 'slady', 18.2, 0.016, 7.7, 3.4, 0.85, 0.12, 0.85);
  m.put('kz_bike', 29, 6.7, Q);
  m.npc('bioVisitor', 28.6, 1.6, -0.6, 'cowering');
}

/* ───────────── roboty ───────────── */

const BASIA = { x: 22.2, z: -7 };
function robots(k, m) {
  const { x, z } = BASIA;
  k.deco(T('basia'), x, 0, z, -Q);
  octagon(k, x, z, 2.05, 0, 0.42);
  octagon(k, x, z, 1.35, 0.42, 4.4);
  k.setPieces.push(
    {
      kind: 'spinner',
      model: T('ladle'),
      position: vec(x, 3.72, z + 1.18),
      yaw: -Q,
      axis: 'x',
      periodS: 5.2,
      swingRad: 0.3,
      blocksBullets: true,
      blockerTurns: true,
    },
    ...[0, 1, 2, 3].map((i) => ({
      kind: 'shuttle',
      model: T(i ? 'vacuum' : 'vacuum_alpha'),
      position: vec(17 + i * 1.15, 0, -11.3 + (i % 2) * 0.5),
      to: vec(23.6 + i * 1.15, 0, -11.3 + (i % 2) * 0.5),
      yaw: Q,
      periodS: 22,
      holdShare: 0.35,
      phase: 0.02 * (4 - i),
    })),
  );
  m.put(T('ticketbot'), 16.9, -4.2, 0.9);
  m.put(T('doorman'), 16.7, -10.7, Q);
  m.put(T('ironer'), 18.6, -1.6, PI);
  m.put(T('nanny'), 23, -1.5, PI);
  m.put(T('tab_basia'), 19, -5, -Q);
  m.put(T('tab_herd'), 20.4, -12.8, 0);
  m.put(T('rope'), 19.3, -8.8, Q);
  m.put(T('bench'), 26.4, -5.2, Q);
  m.put(T('crate_b'), 26.2, -10.9, 0.3);
  m.art('robots', 'n', 26, 2, T('intro_robots'), 1.05, 1.4);
  m.art('robots', 'e', -9.6, 2.1, T('art_strike'), 2.6, 1.46);
  m.art('robots', 's', 21.6, 6.2, T('art_dance'), 4.4, 2.475);
  m.art('robots', 'n', 23.4, UP + 2, T('exit'), 1.05, 1.4);
  m.art('robots', 'e', -7, UP + 2, T('intro_robots'), 1.05, 1.4);
  m.sign(
    'robots',
    'e',
    -11.2,
    UP + 2.6,
    T('sign_roboty'),
    2.8,
    0.875,
    '#ffffff',
    0.03,
  );
  k.solid(R(18.9, 20.7, -15.3, -14.75), UP, UP + 0.95, NIGHT, still);
  box(k, 19.8, UP + 0.98, -15.02, 1.9, 0.06, 0.62, BRASS, still);
  lit(k, 'robots', 18.6, 6, -7, WARM, 90, 14, { priority: 5 });
  lit(k, 'robots', 25.4, 5.4, -3.4, WARM, 44, 11, { priority: 3 });
  lit(k, 'robots', 24, 2.8, -13, COLOR.green, 10, 8);
  lit(k, 'robots', 28.8, 2.8, -5, COLOR.amber, 22, 8);
  spots(k, 'robots', 21, -7, Q, WARM, 0);
}

/* ───────────── niebo ───────────── */

function planet(k, m) {
  const { x, z } = SKY,
    y = 7.85;
  m.put(T('projector'), x, z, 0.4, UP);
  k.deco(T('sun'), x, y, z, 0);
  ringed(k, 'sun', x, z, 'oś planetarium wchodzi w pustą czaszę kopuły');
  box(k, x, y + 3.75, z, 0.09, 0.8, 0.09, BRASS, still);
  for (const [name, periodS, yaw] of [
    ['a', 14, 0.4],
    ['b', 23, 2.2],
    ['c', 37, 4],
    ['d', 55, 5.4],
    ['e', -80, 1.2],
  ])
    k.setPieces.push({
      kind: 'spinner',
      model: T(`planet_${name}`),
      position: vec(x, y, z),
      yaw,
      axis: 'y',
      periodS,
    });
  // Fotele w dwóch łukach, przejścia w osiach drzwi.
  for (const [deg, r] of [
    [20, 3.6],
    [72, 3.6],
    [150, 3.6],
    [205, 3.6],
    [268, 3.6],
    [322, 3.6],
    [48, 6],
    [128, 6.2],
    [182, 6.2],
    [232, 5.6],
  ]) {
    const a = (deg * PI) / 180;
    solidParts(
      k,
      T('seats'),
      x + r * Math.sin(a),
      UP,
      z + r * Math.cos(a),
      a + PI,
      [
        [-0.88, 0.88, 0, 0.55, -0.75, 0.38],
        [-0.88, 0.88, 0.55, 1.05, -0.85, -0.25],
      ],
    );
  }
  m.put(T('tab_orrery'), -17.4, -2.4, Q, UP);
  m.art('planet', 'e', 5.6, 2, T('intro_planet'), 1.05, 1.4);
  m.art('planet', 's', -22.7, 2.05, T('art_moon'), 3.4, 1.9);
  m.art('planet', 'w', 5.7, 2.05, T('art_smoke'), 2.8, 1.575);
  m.art('planet', 'n', -20.4, 2.05, T('map_r'), 2, 1.5);
  voice(k, m, 'planet', 'e', 10.6, 2.4, 0.9);
  lit(k, 'planet', x, 3.2, z, COLOR.amber, 60, 11, { priority: 5 });
  lit(k, 'planet', -18, 2.7, 0.2, COLOR.blue, 34, 9);
  lit(k, 'planet', -27.6, 2.7, 11.6, COLOR.violet, 34, 9);
  lit(k, 'planet', -27.4, 2.7, -0.6, COLOR.blue, 28, 9);
  lit(k, 'planet', -18.4, 2.7, 12, WARM, 24, 8);
}

/* ───────────── ogród ───────────── */

function garden(k, m) {
  k.deco(T('dandelion'), 22.6, UP, 7.6, 0);
  octagon(k, 22.6, 7.6, 1.85, UP, UP + 0.4);
  octagon(k, 22.6, 7.6, 1.12, UP + 0.4, UP + 2.7);
  for (const [x, z] of [
    [19.2, 4.4],
    [26.2, 3.8],
    [19.2, 11.2],
    [26.2, 11.4],
  ])
    k.deco(T('puff'), x, UP + 3.45, z, x, 0.6);
  m.put(T('lawn'), 18.2, 8.2, 0.2, UP);
  m.put(T('tab_lawn'), 18.2, 9.6, 0, UP);
  m.put(T('tab_dandelion'), 21, 5.1, PI, UP);
  // Koryto zatrzymuje gracza, łodygi i paprocie ustępują.
  for (const [model, x, z, yaw] of [
    ['bed_nettle', 21.4, 12.2, 0],
    ['bed_thistle', 26.8, 9.2, Q],
    ['bed_plantain', 25, 13.4, 0],
    ['bed_nettle', 23.4, 1.4, 0],
  ])
    solidParts(k, T(model), x, UP, z, yaw, [
      [-1.23, 1.23, 0, 0.62, -0.45, 0.45],
    ]);
  m.put(T('bench'), 26.8, 5.6, Q, UP);
  m.put(T('bench'), 21.6, 14.4, 0, UP);
  for (const [x, z, yaw] of [
    [16.9, 13.9, 0.4],
    [16.9, 1.4, 2],
  ]) {
    k.deco('bio_fern', x, UP, z, yaw);
  }
  k.deco('bio_fern_lime', 28.8, UP, 14.2, 1);
  m.art('garden', 'w', 7.2, 2, T('intro_garden'), 1.05, 1.4);
  m.art('garden', 'w', 10.6, 2, T('art_dandelion'), 1.25, 1.62);
  m.art('garden', 'n', 19.4, 2, T('art_nettle'), 1.25, 1.62);
  m.art('garden', 'n', 25.4, 2, T('art_thistle'), 1.25, 1.62);
  m.art('garden', 'w', 3.6, 2, T('art_plantain'), 1.25, 1.62);
  // Między korytami: grządki w posadzce, opadłe liście i kwiaty; kępy zatrzymują tylko środkiem.
  floorPrint(k, 'grzadka', 17.5, UP + 0.012, 5.2, 3, 1.5, Q);
  floorPrint(k, 'grzadka', 24.2, UP + 0.012, 4.4, 3, 1.5, 0.3);
  k.deco('pst_gnome', 17.3, UP, 4.2, 1.2);
  k.deco('pst_gnome', 25, UP, 4.3, -0.4);
  floorPrint(k, 'liscie', 23.6, UP + 0.014, 9.6, 5.4, 5.4, 0.7, 0.95);
  floorPrint(k, 'liscie', 19, UP + 0.014, 12.6, 4, 4, 2.4, 0.95);
  floorPrint(k, 'liscie', 28, UP + 0.014, 7, 3.6, 3.6, 4, 0.95);
  for (const [tone, x, z] of [
    ['violet', 17.4, 6],
    ['gold', 23.5, 4.4],
    ['violet', 25.2, 10.7],
    ['gold', 19.2, 13.8],
    ['gold', 28.9, 10.8],
  ]) {
    k.deco(`bio_flowers_${tone}`, x, UP, z, x * z);
    box(k, x, UP + 0.2, z, 0.6, 0.4, 0.6, 'metal', hidden);
  }
  k.fx('drip', 24.6, UP + 3.6, 9.4, 0.3);
  lit(k, 'garden', 22.6, 3.6, 7.6, WARM, 55, 10, { priority: 5 });
  lit(k, 'garden', 19.2, 2.6, 12, COLOR.green, 13, 9);
  lit(k, 'garden', 27, 2.6, 3, COLOR.amber, 28, 9);
  lit(k, 'garden', 27.4, 2.6, 12.4, COOL, 22, 8);
  m.npc('scientist', 28.4, 12.8, -2.2, 'cowering', UP);
}

/* ───────────── gabinet bajek ───────────── */

function legends(k, m) {
  solidParts(k, T('book'), -1.6, UP, 22.6, PI, [
    [-2.6, 2.6, 0, 0.55, -1.6, 1.6],
    [-2.3, 2.3, 0.55, 3, -1.35, -0.5],
  ]);
  m.put(T('shadow_base'), -8.6, 18.6, 0, UP);
  k.setPieces.push({
    kind: 'spinner',
    model: T('shadow'),
    position: vec(-8.6, UP + 1, 18.6),
    axis: 'y',
    periodS: 18,
    blocksBullets: true,
    blockerTurns: true,
  });
  box(k, -8.6, UP + 1.6, 18.6, 1.2, 1.2, 1.2, 'metal', hidden);
  m.put(T('planetnik'), 4.6, 21.6, 0.35, UP);
  m.put(T('case_circle'), -9.8, 23.8, 0.6, UP);
  m.put(T('tab_book'), 1.8, 20.4, PI, UP);
  m.put(T('tab_circle'), -8.3, 24.4, 0.6 + PI, UP);
  m.put(T('tab_shadow'), -7, 17.6, 0.5, UP);
  m.put(T('bench'), -2.6, 18.9, 0, UP);
  m.put(T('bench'), 5.6, 24.6, 0, UP);
  m.put(T('bench'), -10.9, 21, Q, UP);
  m.art('legends', 's', -8.6, 2.05, T('art_wander'), 1.35, 1.75);
  m.art('legends', 's', -5.6, 2.05, T('art_geese'), 1.35, 1.75);
  m.art('legends', 's', 3.4, 2.05, T('art_bell'), 1.35, 1.75);
  m.art('legends', 'e', 21.8, 2.05, T('art_cave'), 3, 1.69);
  m.art('legends', 'w', 17.4, 2, T('intro_tales'), 1.05, 1.4);
  m.art('legends', 'w', 23.8, 2.05, T('art_cradle'), 1.35, 1.75);
  voice(k, m, 'legends', 'e', 24.6, 2.5, 0.7);
  screenWall(k, UP, 'z', -4.6, 22.2, 25.8, T('wall_legend'));
  hangBoth(k, m, UP, 'z', -4.6, -1, 23.9, T('art_well'), 1.35, 1.75);
  spots(k, 'legends', -1.6, 20.2, 0, WARM, 30, 9);
  spots(k, 'legends', 4.6, 20.6, 0, WARM, 20, 8);
  lit(k, 'legends', -8.6, 2.5, 19.2, COLOR.amber, 30, 8, { priority: 3 });
  lit(k, 'legends', -9.4, 2.4, 24, COLOR.violet, 22, 7);
}

/* ───────────── wystawa w montażu ───────────── */

function temp(k, m) {
  const at = (model, x, z, yaw = 0, scale) =>
    m.put(model, x, z, yaw, UP, scale);
  const stand = (axis, c, a, b) => screenWall(k, UP, axis, c, a, b, WHITE);
  const hangOn = (axis, c, s, along, tex, w, h) =>
    hangBoth(k, m, UP, axis, c, s, along, tex, w, h);
  stand('z', -4.2, -23.4, -18.4);
  hangOn('z', -4.2, 1, -21.6, T('art_strike'), 2.6, 1.46);
  hangOn('z', -4.2, -1, -20.9, T('photos'), 3.6, 1.35);
  stand('x', -21.6, 5.4, 10.6);
  hangOn('x', -21.6, 1, 8, T('frieze'), 4.6, 1.15);
  hangOn('x', -21.6, -1, 8, T('art_cook'), 1.15, 1.5);
  stand('z', 14.4, -24, -19.6);
  hangOn('z', 14.4, 1, -21.8, T('art_moon'), 2.4, 1.35);
  // Taśma na podłodze czeka na resztę Prezesa.
  for (const [x, z, yaw] of [
    [0.6, -21.8, 0],
    [8, -23.8, 0],
    [16.8, -21.6, Q],
    [-7.2, -21.6, Q],
  ])
    k.deco(T('tape'), x, UP, z, yaw);
  at(T('hand'), 0.6, -21.8, 0);
  at('lux_scaffold', 0.6, -24.2, 0);
  at(T('crate_a'), -7.6, -24.6, 0.2);
  at(T('crate_c'), -7.4, -19.4, 1.3);
  at(T('crate_b'), 3.9, -24.7, 0);
  at(T('crate_c'), 11.6, -24.8, 0);
  at(T('crate_a'), 12.4, -18, 0.35);
  at(T('crate_r'), 18.2, -24.6, 0.2);
  at('trm_tool_cart', -1.8, -24.6, 0.4);
  at('trm_pallet_wrapped', 16.6, -18.9, 0.1);
  at(T('bench'), 8, -18.6, 0);
  at(T('tab_head'), 2.4, -20.4, 0.4);
  m.art('temp', 'n', 7.6, 2.05, T('art_cranes'), 3.2, 1.8);
  m.art('temp', 'w', -22.6, 2, T('intro_temp'), 1.05, 1.4);
  m.art('temp', 'e', -21, 2.05, T('art_chair'), 1.5, 2);
  m.art('temp', 's', -6.4, 2, T('art_teastorm'), 1.4, 1.4);
  m.sign('temp', 'n', 0.6, 3.2, T('sign_prezes'), 3.2, 1, '#ffffff', 0.08);
  spots(k, 'temp', 0.6, -20.6, 0, WARM, 30, 10);
  spots(k, 'temp', -7, -21, Q, WARM, 26, 8);
  spots(k, 'temp', 8, -19.6, 0, WARM, 34, 9);
  spots(k, 'temp', 16.6, -21.6, Q, WARM, 28, 8);
  lit(k, 'temp', 11.2, 2.4, -23.6, COLOR.blue, 18, 7);
}

/* ───────────── rampa dostaw ───────────── */

function dock(k, m) {
  solidParts(k, T('truck'), -25.4, 0, -22.4, Q, [
    [-1.25, 1.25, 0.5, 3.4, -1.7, 3.75],
    [-1.25, 1.25, 0.3, 2.8, -3.68, -1.7],
    [-1.2, 1.2, 0, 0.5, -3.1, -2.1],
    [-1.2, 1.2, 0, 0.5, 1.4, 3.45],
  ]);
  m.put(T('head'), -14.4, -21.4, -Q + 0.15);
  m.put(T('hand'), -11.2, -20.2, 0.2, 0, 0.8);
  m.put(T('tab_head'), -17, -22.4, -Q);
  m.put(T('crate_a'), -23.6, -17, 0.15);
  m.put(T('crate_b'), -29.05, -16.7, 0);
  m.put(T('crate_c'), -29, -19, Q);
  m.put(T('crate_r'), -18, -19.6, 0.3);
  m.put('trm_pallet_wrapped', -10.9, -25.2, 0);
  k.setPieces.push({
    kind: 'shuttle',
    model: T('lift'),
    position: vec(-27.4, 8.05, -20),
    to: vec(-13.4, 8.05, -20),
    periodS: 44,
    holdShare: 0.4,
    blocksBullets: true,
  });
  for (const z of [-20.35, -19.65])
    box(k, -20, 8.12, z, 19.6, 0.14, 0.1, BRASS, still);
  for (const x of [-27, -20, -13])
    box(k, x, 8.32, -20, 0.2, 0.3, 1.1, NIGHT, still);
  for (const z of [-23.65, -19.85])
    k.deco('trm_shutter', -29.55, 0, z, Q, 0.78);
  m.art('dock', 'n', -13.4, 2, T('deliveries'), 1.05, 1.4);
  m.art('dock', 's', -23, 2, T('rules'), 1.05, 1.4);
  m.sign('dock', 'n', -25, 6.2, T('sign_zaplecze'), 3.8, 1.19, '#ffffff', 0.03);
  k.neon('arrow', EXIT_X, 3.7, -25.72, 1.5, 0.75, 0, COLOR.green, 0);
  for (const x of [-24.5, -19.4, -14.3])
    k.deco('trm_highbay_short', x, TOP, -23, 0);
  for (const x of [-22.4, -17.6]) k.deco('trm_floor_line', x, 0.004, -24.6, Q);
  lit(k, 'dock', -15.6, 5.6, -21.6, WARM, 70, 13, { priority: 5 });
  lit(k, 'dock', -23.8, 5.4, -22.8, WARM, 60, 13, { priority: 4 });
  lit(k, 'dock', -20, 2.8, -24.6, COLOR.green, 12, 7);
  lit(k, 'dock', -27.8, 3, -18, COLOR.amber, 26, 8);
  m.npc('blmMechanic', -28.6, -24.6, 0.6, 'cowering');
}

/* ───────────── pracownia i magazyn ───────────── */

function lab(k, m) {
  m.against('lab', 'n', -6.8, T('retouch'));
  m.against('lab', 'n', -0.6, T('retouch'));
  m.put('off_office_chair', -6.8, -24, 0.3);
  m.put('off_office_chair', -0.9, -24, -0.4);
  m.put(T('worktable'), -6.6, -19.4, 0);
  m.put(T('worktable'), 0.4, -18.9, 0);
  m.put(T('worktable'), -3, -20.6, Q);
  m.against('lab', 's', 1.2, T('guard'));
  m.against('lab', 's', -7.4, T('rack_a'));
  m.put(T('crate_r'), 2, -24.8, 0);
  m.art('lab', 'n', -3.7, 2, T('art_strike'), 1.6, 0.9);
  m.art('lab', 'w', -18.6, 2, T('art_chair'), 1.05, 1.4);
  m.art('lab', 'e', -24, 2, T('map_r'), 1.8, 1.35);
  spots(k, 'lab', -6.4, -20.6, 0, WARM, 34, 9);
  spots(k, 'lab', -0.4, -20.6, 0, WARM, 34, 9);
  lit(k, 'lab', -3.6, 2.6, -24, COLOR.violet, 14, 6);
}

const ZERO = { x: 28.9, z: -20.6 };
function store(k, m) {
  for (const x of [9.6, 12.7, 17.2, 20.3]) {
    m.put(T(x % 2 > 1 ? 'rack_a' : 'rack_b'), x, -18.3, 0);
    m.put(T(x % 2 > 1 ? 'rack_b' : 'rack_a'), x, -23.4, 0);
  }
  k.deco(T('zero'), ZERO.x, 0, ZERO.z, -Q);
  box(k, ZERO.x, 1.3, ZERO.z, 0.94, 2.6, 1.54, 'metal', hidden);
  box(k, ZERO.x, 1.3, ZERO.z + 1.6, 0.12, 2.6, 1.5, 'metal', hidden);
  // Siatka laserowa w poprzek magazynu; słupki przy ścianach.
  LASERS.forEach((id, i) =>
    k.hazards.push({
      id,
      kind: 'laser_gate',
      from: vec(26, 0.5 + 0.6 * i, -25.7),
      to: vec(26, 0.5 + 0.6 * i, -15.8),
      cycle: { onS: 5, offS: 1.4 },
    }),
  );
  for (const z of [-25.7, -15.8]) {
    box(k, 26, 1.05, z, 0.22, 2.1, 0.2, NIGHT, still);
    box(k, 26, 2.13, z, 0.28, 0.08, 0.24, BRASS, still);
  }
  box(k, 26, 0.006, -20.75, 0.3, 0.012, 9.6, 'hazard', still);
  m.put(T('tab_zero'), 27.2, -23.2, -Q);
  m.put(T('crate_r'), 28.9, -24.9, 0);
  m.put(T('crate_r'), 28.8, -16.8, 0.2);
  m.put(T('crate_c'), 5, -24.9, 0);
  m.put(T('crate_a'), 4.6, -17, 0.2);
  m.put(T('crate_b'), 15, -20.4, 0.25);
  m.put(T('crate_a'), 23.6, -24.8, -0.2);
  m.put(T('cart'), 6.4, -23, 0.7, 0, 0.8);
  m.art('store', 's', 28.6, 2.6, T('art_dance'), 1.6, 0.9);
  m.art('store', 'n', 26.2, 2.05, T('art_cave'), 2.4, 1.35);
  m.art('store', 'e', -24.9, 2, T('deliveries'), 1.05, 1.4);
  spots(k, 'store', 7, -20.8, 0, WARM, 28, 9);
  spots(k, 'store', 15, -20.8, 0, WARM, 30, 9);
  spots(k, 'store', 22.6, -20.8, 0, WARM, 26, 9);
  // Koniec za siatką laserową: ciepła lampa nad robotem zero, chłodny tylko refleks z boku.
  spots(k, 'store', 27.9, -20.6, Q, WARM, 40, 9, { priority: 6 });
  lit(k, 'store', 28.4, 2.2, -17, COLOR.blue, 10, 6, { priority: 4 });
  for (const x of [11.1, 18.8, 25.2])
    box(k, x, 3.97, -20.75, 0.22, 0.26, 10.4, NIGHT, {
      ...still,
      ceiling: true,
    });
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  const riser = vec(1.52, 1.46, 0.72);
  const feeder = bounds(T('feeder')).max[1];
  const sw = (look, x, y, z, yaw, size) => ({
    kind: 'switch',
    look,
    position: vec(x, y, z),
    yaw,
    ...(size ? { size: vec(...size) } : {}),
  });
  k.arena.roomMeta({
    mechanisms: [
      {
        // Alarm: gabloty pancerne wyjeżdżają z posadzki atrium i dają osłonę.
        id: 'museum-alarm',
        prompt: 'museumAlarm',
        mode: 'repeat',
        holdS: 14,
        cooldownS: 10,
        delayS: 0.8,
        triggers: [
          sw('breaker', 4.7, 1.35, 15.28, PI),
          sw('breaker', -5.2, 1.35, -15.28, 0),
        ],
        effects: [
          ...RISERS.map(([x, z]) => ({
            kind: 'mover',
            from: vec(x, -0.76, z),
            to: vec(x, 0.72, z),
            size: riser,
            model: T('riser'),
            moveS: 0.9,
          })),
          { kind: 'cue', cue: 'bell', position: vec(0, 3, 0) },
        ],
      },
      {
        // Łyżka przyspiesza, burza wychodzi ze szklanki.
        id: 'tea-storm',
        prompt: 'stirStorm',
        mode: 'repeat',
        delayS: 1.4,
        cooldownS: 22,
        triggers: [
          sw('button', -15.72, 1.35, -7.9, -Q),
          sw('button', -24.2, 1.35, -15.28, 0),
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(GLASS.x, 1.1, GLASS.z),
            size: vec(9.6, 2.2, 9),
            durationS: 4,
          },
          { kind: 'message', text: 'teaStorm' },
        ],
      },
      {
        // Kontener dla Żurawia: spada na dziedziniec.
        id: 'crane-feed',
        prompt: 'feedCrane',
        mode: 'once',
        delayS: 0.5,
        triggers: [
          sw('lever', -15.28, 1.35, -7.6, Q),
          {
            kind: 'target',
            position: vec(FEED.x, 6.1 + feeder + 0.2, FEED.z),
            size: vec(0.5, 0.5, 0.5),
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(FEED.x, 6.1 + feeder / 2, FEED.z),
            to: vec(FEED.x, feeder / 2, FEED.z),
            size: vec(2.4, feeder, 1.32),
            model: T('feeder'),
            ropeTopY: 12.6,
            shockM: 3.4,
          },
          { kind: 'message', text: 'craneFed' },
        ],
      },
      {
        // Seans: gasną światła, publiczność traci orientację.
        id: 'night-show',
        prompt: 'nightShow',
        mode: 'repeat',
        holdS: 6,
        cooldownS: 26,
        triggers: [
          sw('button', -15.72, UP + 1.35, 2.1, -Q),
          sw('button', -27.4, UP + 1.35, -3.78, 0),
        ],
        effects: [
          {
            kind: 'lights',
            area: { x0: -30, x1: -15.5, z0: -4, z1: 15.5 },
            y0: 4.6,
            y1: 12,
            stun: true,
          },
          { kind: 'message', text: 'nightShow' },
        ],
      },
      {
        // Siatka laserowa przed Eksponatem 0; wyłącza ją pulpit ochrony w pracowni.
        id: 'zero-lasers',
        prompt: 'lasersOff',
        mode: 'once',
        triggers: [sw('none', 1.2, 1.2, -16.5, PI, [1.6, 1, 0.8])],
        effects: [
          { kind: 'hazards', ids: LASERS, action: 'off' },
          { kind: 'message', text: 'zeroOpen' },
        ],
      },
      {
        id: 'exhibit-zero',
        prompt: 'searchZero',
        mode: 'once',
        triggers: [sw('none', 28.3, 1.3, -20.6, -Q, [0.6, 1.8, 1.2])],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'exhibitZero' },
        ],
      },
      {
        id: 'throne',
        prompt: 'sitThrone',
        mode: 'once',
        triggers: [sw('none', 24, 1.1, 7, -Q, [1, 1.2, 1.2])],
        effects: [
          { kind: 'supply', heal: true },
          { kind: 'message', text: 'throne' },
        ],
      },
      {
        id: 'snow-globe',
        prompt: 'shakeGlobe',
        mode: 'once',
        triggers: [sw('none', 16.9, 1.5, 21.4, 0, [1.9, 1.7, 1.9])],
        effects: [
          { kind: 'supply', energy: true },
          { kind: 'message', text: 'snowGlobe' },
        ],
      },
    ],
  });
}
export const LASERS = ['zero-a', 'zero-b', 'zero-c'];
