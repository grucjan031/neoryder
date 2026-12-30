// Biosfera Eden-7 (run19): jedna sala w szklanej sferze, jezioro z drzewem, kładka i dżungla.
// Północ = −Z (wyjście), południe = +Z (wejście). Runo na y = 0, kładka na y = 2,9.
import { COLOR, R, vec } from './_runKit.mjs';
import { box } from './_run3Kit.mjs';
import { life, PUMPS } from './_run19Life.mjs';
import { GATE, POND, RINGS, SKY, WALKS } from './_run19Models.mjs';

const PI = Math.PI;
const TAU = PI * 2;
const hidden = { visible: false, walkable: false };
const hash = (a, b = 0) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
const TREE = { x: POND.x, z: POND.z - 0.5 };
const CLIFF = { x: 0, z: -12.3 };
const EDGE = 31.6;

/** Obrót, przy którym przód modelu (+Z) patrzy na punkt. */
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const polar = (deg, r) => [
  Math.sin((deg * PI) / 180) * r,
  Math.cos((deg * PI) / 180) * r,
];

/** Odległość od krawędzi najbliższej ścieżki (ujemna na ścieżce). */
function pathGap(x, z) {
  const d = Math.hypot(x, z);
  let gap = Infinity;
  for (const { r, w } of RINGS) gap = Math.min(gap, Math.abs(d - r) - w / 2);
  for (const [x0, z0, x1, z1, w] of WALKS) {
    const dx = x1 - x0,
      dz = z1 - z0;
    const t = Math.max(
      0,
      Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)),
    );
    gap = Math.min(gap, Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - w / 2);
  }
  return gap;
}
/** Odległość od brzegu jeziora wraz z kamieniami. */
const pondGap = (x, z) => {
  const dx = x - POND.x,
    dz = z - POND.z;
  const n = Math.hypot(dx / (POND.rx + 1.2), dz / (POND.rz + 1.2));
  return (n - 1) * POND.rz;
};
const rectGap = (x, z, x0, x1, z0, z1) =>
  Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
/** Odległość od kładki: pod nią rosną tylko niskie rośliny. */
const skyGap = (x, z) =>
  Math.min(
    rectGap(x, z, -20, 20, SKY.z - SKY.half, SKY.z + SKY.half),
    ...[-1, 1].map((s) =>
      rectGap(x, z, s * SKY.x - SKY.w, s * SKY.x + SKY.w, SKY.north, SKY.south),
    ),
  );
const gateGap = (x, z) =>
  rectGap(Math.abs(x), Math.abs(z), 0, GATE.halfWidth, GATE.z, 36);

function shell(k) {
  box(k, 0, -0.2, 0, 72, 0.4, 72, 'bio_moss', {
    visible: false,
    walkable: true,
  });
  for (const m of ['bio_ground', 'bio_paths', 'bio_dome', 'bio_plinth'])
    k.deco(m, 0, 0, 0);
  // Krąg kolizji przed cokołem sfery: wyżej, niż sięga podwójny skok ze zrywem z kładki, słupów i koron.
  const top = 14;
  // Krótkie odcinki: nawigacja liczy obrócone bryły obwiednią, więc przy długich gracz oparty
  // o skośną ścianę był poza zasięgiem wrogów.
  const n = 144;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    const [x, z] = [Math.sin(a) * (EDGE + 0.2), Math.cos(a) * (EDGE + 0.2)];
    if (Math.abs(x) < GATE.halfWidth - 0.75) continue;
    box(k, x, top / 2, z, 1.5, top, 0.4, 'metal', {
      ...hidden,
      rotation: vec(0, a, 0),
    });
  }
  for (const s of [-1, 1]) {
    k.deco('bio_gate', 0, 0, s * GATE.z, s > 0 ? PI : 0);
    const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    for (const e of [-1, 1]) {
      const x = (a, b) => (e > 0 ? [a, b] : [-b, -a]);
      k.solid(
        R(...x(2.2, GATE.halfWidth), ...z(GATE.z, 36)),
        0,
        GATE.height,
        'metal',
        hidden,
      );
      k.solid(R(...x(3.3, 7.5), ...z(GATE.z - 0.4, GATE.z)), 0.75, 0.9, 'metal', hidden);
      k.solid(R(...x(2, 2.2), ...z(35.4, 36)), 0, 3.4, 'metal', hidden);
    }
    k.solid(R(-2.2, 2.2, ...z(GATE.z, 36)), 3.4, GATE.height, 'metal', hidden);
    // Szyba kopuły nad śluzą: bez niej gracz wychodził dachem śluzy poza sferę.
    k.solid(
      R(-GATE.halfWidth, GATE.halfWidth, ...z(GATE.z, GATE.z + 0.4)),
      GATE.height,
      top,
      'metal',
      hidden,
    );
    k.decals.push({
      texture: s > 0 ? 'bio_sign_eden' : 'bio_sign_exit',
      textureFolder: 'posters',
      surface: 'wall',
      position: vec(0, 4.6, s * (GATE.z - 0.03)),
      yaw: s > 0 ? PI : 0,
      size: { w: 4.6, h: 1.15 },
      opacity: 1,
    });
    k.light(0, 2.1, s * 33.4, COLOR.warm, 4, 8);
    // Akta projektu i ostrzeżenia na ścianach tunelu.
    for (const [texture, e, w, h] of s > 0
      ? [
          ['bio_project_eden', 1, 0.76, 1.07],
          ['bio_hazard_sign', -1, 1.1, 0.62],
        ]
      : [
          ['bio_never_life', 1, 0.75, 0.75],
          ['bio_hazard_sign', -1, 1.1, 0.62],
        ])
      k.decals.push({
        texture,
        textureFolder: 'posters',
        surface: 'wall',
        position: vec(e * 2.17, 1.72, s * 33.4),
        yaw: e > 0 ? -PI / 2 : PI / 2,
        size: { w, h },
        opacity: 1,
      });
  }
}

function lake(k) {
  k.deco('bio_pond', POND.x, 0, POND.z);
  k.deco('bio_giant_tree', TREE.x, 0.3, TREE.z);
  // Ośmiokąt z czterech pasów: obwiednia obróconej bryły nie wystaje poza donicę (nawigacja wrogów).
  for (const a of [0, PI / 4, PI / 2, (3 * PI) / 4])
    box(k, TREE.x, 0.3, TREE.z, 5.4, 0.6, 2.24, 'metal', {
      ...hidden,
      ...(a ? { rotation: vec(0, a, 0) } : {}),
    });
  box(k, TREE.x, 7, TREE.z, 3, 14, 3, 'metal', hidden);
  k.deco('bio_cliff', CLIFF.x, 0, CLIFF.z);
  box(k, 0, 3.8, CLIFF.z - 0.94, 3.5, 7.6, 2.5, 'metal', hidden);
  for (const s of [-1, 1]) {
    box(k, s * 2.7, 1.4, CLIFF.z, 3, 2.8, 3.25, 'metal', hidden);
    box(k, s * 2.5, 5, CLIFF.z - 0.35, 2.7, 4.8, 2.55, 'metal', hidden);
    box(k, s * 4.65, 1.8, CLIFF.z - 0.35, 2.5, 3.6, 2.55, 'metal', hidden);
    box(k, s * 6.1, 0.72, CLIFF.z - 0.4, 1.75, 1.44, 1.82, 'metal', hidden);
  }
  k.light(0, 2.4, CLIFF.z + 4, COLOR.blue, 26, 12);
  k.light(0, 9.5, CLIFF.z + 4, COLOR.warm, 30, 14);
  for (const s of [-1, 1]) {
    k.light(s * 5, 8, TREE.z + 3, COLOR.amber, 30, 14);
    k.light(s * 7.6, 1.8, -2, COLOR.violet, 14, 10);
  }
}

function skywalk(k) {
  const { y, z, half, x: X, w, deck, south, north } = SKY;
  const open = { visible: false, walkable: true };
  const rail = (x0, x1, z0, z1, y0 = y) =>
    k.solid(R(x0, x1, z0, z1), y0 - 0.2, y0 + 1.1, 'metal', hidden);
  k.deco('bio_skywalk', 0, 0, 0);
  k.solid(R(-X + w, X - w, z - half, z + half), y - 0.3, y, 'wood', open);
  for (const e of [-1, 1])
    rail(-X + w, X - w, z + e * half - 0.06, z + e * half + 0.06);
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    k.solid(R(...x(X - w, X + w), ...deck), y - 0.3, y, 'wood', open);
    rail(...x(X + w - 0.08, X + w + 0.04), ...deck);
    rail(...x(X - w - 0.04, X - w + 0.08), deck[0], z - half);
    rail(...x(X - w - 0.04, X - w + 0.08), z + half, deck[1]);
    for (const [z0, z1] of [
      [deck[1], south],
      [deck[0], north],
    ]) {
      k.p.ramp({
        from: vec(s * X, 0, z1),
        to: vec(s * X, y, z0),
        width: w * 2,
        material: 'wood',
        visible: false,
      });
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = z0 + ((z1 - z0) * i) / n,
          b = z0 + ((z1 - z0) * (i + 1)) / n;
        for (const e of [-1, 1]) {
          const c = s * X + e * (w + 0.02);
          rail(
            c - 0.06,
            c + 0.06,
            Math.min(a, b),
            Math.max(a, b),
            y * (1 - (i + 0.5) / n),
          );
        }
      }
    }
    for (const e of [-1, 1])
      for (const dz of [deck[0] + 0.2, deck[1] - 0.2])
        box(k, s * X + e * (w - 0.2), (y - 0.3) / 2, dz, 0.24, y - 0.3, 0.24, 'metal', hidden);
    for (const sx of [6.5, 13.5])
      box(k, s * sx, y / 2 - 0.15, z, 0.45, y - 0.3, 0.45, 'metal', hidden);
    k.light(s * 12, 4.6, z, COLOR.warm, 14, 10);
  }
}

/** Wyposażenie ścieżek; zwraca zajęte koła, które omija roślinność. */
function furniture(k) {
  const taken = [];
  const put = (model, x, z, yaw, r, size) => {
    k.deco(model, x, 0, z, yaw);
    taken.push([x, z, r]);
    if (size)
      box(k, x, size[1] / 2, z, ...size, 'metal', {
        ...hidden,
        rotation: vec(0, yaw, 0),
      });
  };
  // Ławki na poboczu, przodem do ścieżki.
  for (const [deg, r, look] of [
    [24, 14.9, 17],
    [-24, 14.9, 17],
    [68, 19.1, 17],
    [-68, 19.1, 17],
    [158, 19.1, 17],
    [-158, 19.1, 17],
    [22, 23.8, 26],
    [-22, 23.8, 26],
    [100, 28.2, 26],
    [-100, 28.2, 26],
    [150, 28.2, 26],
    [-150, 28.2, 26],
  ]) {
    const [x, z] = polar(deg, r);
    put(
      'bio_bench',
      x,
      z,
      face(x, z, ...polar(deg, look)),
      1.5,
      [2.4, 0.9, 0.62],
    );
  }
  // Tablice: lico do ścieżki.
  for (const [board, deg, r, look, back] of [
    ['bio_board_rules', 10, 23.7, 26, 'bio_board_butterfly'],
    ['bio_board_map', -10, 23.7, 26, 'bio_board_tree'],
    ['bio_board_tree', 12, 14.9, 17, 'bio_nature_way'],
    ['bio_board_snake', 78, 28.2, 26, 'bio_nature_way'],
    ['bio_board_spider', -118, 28.2, 26, 'bio_nature_way'],
    ['bio_board_butterfly', -35, 19.1, 17, 'bio_board_rules'],
  ]) {
    const [x, z] = polar(deg, r);
    const yaw = face(x, z, ...polar(deg, look));
    put('bio_totem', x, z, yaw, 1.3, [1.34, 2.25, 0.12]);
    k.decals.push({
      texture: board,
      textureFolder: 'posters',
      surface: 'wall',
      position: vec(x + Math.sin(yaw) * 0.06, 1.5, z + Math.cos(yaw) * 0.06),
      yaw,
      size: { w: 1.14, h: 1.14 },
      opacity: 1,
    });
    // Rewers tablicy widać z wewnętrznego kręgu.
    k.decals.push({
      texture: back,
      textureFolder: 'posters',
      surface: 'wall',
      position: vec(x - Math.sin(yaw) * 0.06, 1.5, z - Math.cos(yaw) * 0.06),
      yaw: yaw + PI,
      size: { w: 1.14, h: back === 'bio_nature_way' ? 0.57 : 1.14 },
      opacity: 1,
    });
  }
  for (const [deg, r] of [
    [38, 23.6],
    [-52, 23.6],
    [119, 23.6],
    [-128, 23.6],
    [172, 23.4],
    [-172, 23.4],
  ]) {
    const [x, z] = polar(deg, r);
    if (skyGap(x, z) <= 1.5)
      throw new Error(`Kapsuła przy ${deg}° wchodzi na kładkę lub rampę.`);
    put('bio_pod', x, z, 0, 1.3, [1.3, 2, 1.3]);
  }
  // Szafki techniczne z mechanizmami (_run19Life.mjs).
  for (const { x, z, yaw } of PUMPS)
    put('bio_pump', x, z, yaw, 1.5, [1.5, 1.56, 0.5]);
  // Wysokie lampy wzrostowe dają główne światło sali.
  for (let i = 0; i < 10; i++) {
    const [x, z] = polar(18 + i * 36, i % 2 ? 23.4 : 28.5);
    if (skyGap(x, z) < 2) continue;
    put('bio_grow_lamp', x, z, 0, 1.2, [0.4, 5, 0.4]);
    k.light(x, 4, z, i % 3 === 2 ? COLOR.amber : COLOR.warm, 26, 14);
  }
  // Słupki wzdłuż obu kręgów i alej.
  let n = 0;
  const post = (x, z) => {
    if (pathGap(x, z) < 0.15 || skyGap(x, z) < 0.5 || gateGap(x, z) < 0.6)
      return;
    if (taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + 0.3))
      return;
    put(n++ % 2 ? 'bio_lamp_green' : 'bio_lamp_amber', x, z, 0, 0.5);
  };
  for (let i = 0; i < 16; i++) post(...polar(i * 22.5 + 5, 18.9));
  for (let i = 0; i < 24; i++) post(...polar(i * 15 + 4, 24.1));
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      for (const z of [20.4, 22.8, 29.4]) post(e * 2.4, s * z);
  return taken;
}

/** Drzewa z pniem kolizyjnym, potem podszyt coraz niższych roślin; układ z hashu, bez losowości. */
function jungle(k, taken) {
  const grow = (salt, tries, models, opts) => {
    const { space, path, edge = 0.5, sky = 0, trunk = 0, soft = false, scale = [0.85, 1.2], max } = opts;
    let count = 0;
    for (let i = 0; i < tries && count < max; i++) {
      const r = Math.sqrt(hash(i, salt)) * (EDGE - 0.5);
      const a = hash(i + 0.5, salt + 3) * TAU;
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      if (r > EDGE - edge || (edge > 1 && Math.abs(x) < 7.5 && Math.abs(z) > 26)) continue;
      if (pathGap(x, z) < path || pondGap(x, z) < Math.min(path, 0.5)) continue;
      if (skyGap(x, z) < sky || gateGap(x, z) < path + 0.2) continue;
      if (rectGap(x, z, -7, 7, -15, -10) < 0.4) continue;
      if (taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + space))
        continue;
      const size = scale[0] + hash(i, salt + 7) * (scale[1] - scale[0]);
      k.deco(
        models[count % models.length],
        +x.toFixed(2),
        0,
        +z.toFixed(2),
        +(hash(i, salt + 11) * TAU).toFixed(2),
        +size.toFixed(2),
      );
      if (trunk) box(k, x, 2, z, trunk, 4, trunk, 'metal', {
          ...hidden,
          ...(soft ? { bullets: false } : {}),
        });
      taken.push([x, z, space]);
      count++;
    }
  };
  grow(1, 900, ['bio_palm_a', 'bio_palm_c', 'bio_palm_b', 'bio_palm_a'], {
    space: 1.7,
    edge: 5.5,
    path: 0.8,
    sky: 4,
    trunk: 0.5,
    max: 38,
  });
  grow(2, 500, ['bio_bamboo'], {
    space: 1.1,
    path: 1,
    sky: 1.6,
    edge: 1.6,
    trunk: 0.36,
    soft: true,
    max: 9,
  });
  grow(3, 500, ['bio_rock_a', 'bio_rock_b'], {
    space: 1.1,
    path: 1.5,
    sky: 1.6,
    edge: 2.6,
    scale: [0.6, 1],
    max: 14,
  });
  grow(4, 900, ['bio_banana', 'bio_palm_low', 'bio_banana_low'], {
    space: 0.9,
    path: 1.5,
    edge: 2.9,
    sky: 1.8,
    max: 46,
  });
  grow(5, 1500, ['bio_bush', 'bio_bush_blue', 'bio_fern'], {
    space: 0.6,
    path: 0.75,
    sky: 0.7,
    max: 110,
  });
  grow(6, 1500, ['bio_flowers_violet', 'bio_flowers_gold', 'bio_mushrooms'], {
    space: 0.34,
    path: 0.3,
    sky: 0.2,
    scale: [0.8, 1.1],
    max: 60,
  });
  grow(7, 2500, ['bio_fern_lime', 'bio_fern'], {
    space: 0.4,
    path: 0.6,
    scale: [0.5, 0.8],
    max: 110,
  });
  // Zieleń w rabacie cokołu i na wyspie.
  for (let i = 0; i < 64; i++) {
    const [x, z] = polar(i * 5.625 + 2, 32.32);
    if (gateGap(x, z) < 0.9) continue;
    const model = ['bio_fern', 'bio_bush_blue', 'bio_fern_lime', 'bio_bush'][
      i % 4
    ];
    k.deco(model, x, 0.96, z, i * 2.4, 0.44);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698;
    k.deco(
      ['bio_fern', 'bio_flowers_violet', 'bio_bush_blue'][i % 3],
      TREE.x + Math.sin(a) * 2.9,
      0.38,
      TREE.z + Math.cos(a) * 2.9,
      a,
      0.65,
    );
  }
}

/** Zwierzęta: trasy zaczynają i kończą się w zaroślach, w poprzek ścieżek. */
function wildlife(k) {
  const fauna = [];
  const trail = (...pts) =>
    pts.map(([deg, r]) => {
      const [x, z] = polar(deg, r);
      return vec(+x.toFixed(2), 0.02, +z.toFixed(2));
    });
  const crawl = (kind, speedMps, pauseS, offsetS, scale, color, ...pts) =>
    fauna.push({
      kind,
      path: trail(...pts),
      speedMps,
      pauseS,
      offsetS,
      scale,
      color,
    });
  crawl(
    'snake',
    0.7,
    9,
    3,
    1.3,
    '#6fa04a',
    [14, 29.6],
    [11, 26.5],
    [17, 24],
    [13, 21],
    [18, 18.4],
  );
  crawl(
    'snake',
    0.6,
    14,
    8,
    1.1,
    '#b98a2c',
    [-74, 30],
    [-70, 26],
    [-78, 22.6],
    [-74, 19.4],
    [-80, 16],
  );
  crawl(
    'snake',
    0.8,
    12,
    0,
    1.5,
    '#6fa04a',
    [140, 29.6],
    [147, 26],
    [138, 22],
    [146, 18],
    [141, 15],
  );
  crawl(
    'snake',
    0.65,
    18,
    20,
    1.2,
    '#8a5cff',
    [-152, 20],
    [-146, 17.4],
    [-138, 16.6],
    [-130, 17.4],
    [-126, 20],
  );
  for (const [i, deg] of [32, 62, 116, 164, -14, -44, -96, -140].entries())
    crawl(
      'spider',
      0.9 + (i % 3) * 0.25,
      5 + i * 2,
      i * 3.7,
      1 + (i % 3) * 0.35,
      ['#4a3b2c', '#2b3038', '#b98a2c'][i % 3],
      [deg, i % 2 ? 19.6 : 28.6],
      [deg + 4, i % 2 ? 17 : 26],
      [deg - 3, i % 2 ? 14.6 : 23.4],
    );
  for (const [i, deg] of [
    6, 40, 84, 108, 152, 176, -30, -60, -88, -112, -164,
  ].entries())
    crawl(
      'beetle',
      0.35 + (i % 4) * 0.08,
      4 + i,
      i * 5.1,
      0.9 + (i % 3) * 0.3,
      ['#3d7bff', '#ffae1a', '#6fa04a', '#8a5cff'][i % 4],
      [deg, i % 2 ? 28.2 : 19],
      [deg + 2, i % 2 ? 26.4 : 17.2],
      [deg + 8, i % 2 ? 25.6 : 16.4],
      [deg + 10, i % 2 ? 23.8 : 14.8],
    );
  for (const [x, y, z, rx, rz, count, color] of [
    [0, 2, 12.5, 7, 2.4, 9, '#8a5cff'],
    [0, 4.6, 0, 6, 4, 10, '#ffae1a'],
    [-16, 2.2, 16, 5, 5, 9, '#3d7bff'],
    [16, 2.2, 16, 5, 5, 9, '#fff1d6'],
    [-22, 2.4, -14, 4, 5, 9, '#8a5cff'],
    [22, 2.4, -14, 4, 5, 9, '#ffae1a'],
    [0, 2.2, -23, 8, 3, 10, '#3d7bff'],
  ])
    fauna.push({
      kind: 'butterfly',
      center: vec(x, y, z),
      range: vec(rx, 1.1, rz),
      count,
      speed: 0.45,
      scale: 1.15,
      color,
    });
  fauna.push({
    kind: 'waterfall',
    position: vec(CLIFF.x, 7.3, CLIFF.z + 0.75),
    widthM: 2.8,
    heightM: 7.1,
    count: 90,
  });
  k.arena.roomMeta({ fauna });
}

function visitors(k) {
  const stand = (id, x, z, yaw, y = 0) =>
    k.civilians.push({ id, position: vec(x, y, z), yaw });
  const pair = (x, z, turn) => {
    const dx = Math.sin(turn) * 0.55,
      dz = Math.cos(turn) * 0.55;
    stand('bioTalker', x - dx, z - dz, turn);
    stand('bioTalker', x + dx, z + dz, turn + PI);
  };
  pair(...polar(40, 17), 0.6);
  pair(...polar(-112, 26), 2);
  pair(...polar(163, 26), 1.2);
  // Widzowie patrzą na wodospad i drzewo, czytają tablice.
  stand('bioVisitor', -3, SKY.z - 0.5, face(-3, SKY.z, 0, CLIFF.z), SKY.y);
  stand('bioVisitor', 3.4, SKY.z - 0.5, face(3.4, SKY.z, 0, CLIFF.z), SKY.y);
  for (const [deg, r, at] of [
    [4, 16, 5],
    [-14, 16, 5],
    [-52, 16.2, 5],
    [96, 16.2, 5],
    [10, 25.4, 23.7],
    [78, 26.4, 28.2],
    [-118, 26.4, 28.2],
    [-35, 17.4, 19.1],
  ]) {
    const [x, z] = polar(deg, r);
    stand('bioVisitor', x, z, face(x, z, ...polar(deg, at)));
  }
  for (const [deg, r] of [
    [30, 19.4],
    [-30, 24],
    [60, 24.2],
    [-84, 24.2],
    [112, 24.2],
    [-132, 19.4],
    [160, 24],
    [-160, 28],
  ]) {
    const [x, z] = polar(deg, r);
    k.hideSpots.push(vec(x, 0, z));
  }
}

export function build(k) {
  shell(k);
  lake(k);
  skywalk(k);
  jungle(k, furniture(k));
  wildlife(k);
  visitors(k);
  life(k);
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
  view('wejscie', 0, 0, 29, 0, 6, -4),
  view('jezioro', 5, 0, 16, 0, 3, -8),
  view('kladka', -19, 2.9, 3, 4, 3, -4),
  view('krag', 24, 0, 10, 20, 1.5, 18),
  view('polnoc', 0, 0, -19, 0, 2, -32),
];
