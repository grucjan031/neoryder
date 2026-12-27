// M07 „Nocny dyżur”: node tools/levels/buildM07.mjs (z katalogu repo); `--data` zapisuje też fale.
// Trasa liniowa wzdłuż +X: Bulwar → kuchnia budki z makaronem → pomost za przychodnią →
// hala i magazyn przychodni → serwerownia → nocny targ i winda towarowa.
import { writeFileSync, readFileSync } from 'node:fs';
import { boundsOf, dresser, groundDecals, LEVEL_ONLY } from './_dress.mjs';

const r = (n) => Math.round(n * 1000) / 1000;
const v = (x, y = 0, z = 0) => ({ x: r(x), y: r(y), z: r(z) });
const AMBER = '#ffae1a';
const GREEN = '#6dff4a';
const VIOLET = '#8a5cff';
const BLUE = '#3d7bff';
const WHITE = '#fff1d6';
const ID = 'm07-nocny-dyzur';

const level = {
  id: ID,
  name: 'Bulwar — przychodnia Helixy',
  type: 'combat',
  theme: 'neonStreet',
  ambience: [
    { kind: 'crowd', position: { x: 33, y: 2, z: 3 }, radiusM: 32 },
    { kind: 'beep', position: { x: 162, y: 2, z: -4 }, radiusM: 26 },
    { kind: 'screens', position: { x: 227, y: 2, z: 3 }, radiusM: 23 },
    { kind: 'crowd', position: { x: 290, y: 2, z: -3 }, radiusM: 26 },
  ],
  playerSpawn: v(5),
  staticBatching: true,
  blocks: [],
  spawnPoints: [],
  signs: [],
  lights: [],
  decor: [],
  decals: [],
  ambientFx: [],
  rainShelters: [],
  hazards: [],
  sections: [],
  checkpoints: [],
  encounters: [],
  gates: [],
  maxAlive: 12,
  allies: [{ id: 'nadia', spawn: v(4, 0, -3) }],
  objectiveOrder: ['krata', 'kapsula', 'serwer', 'exit'],
  objectivePositions: {
    krata: v(63.5),
    kapsula: v(198, 0, -7.6),
    serwer: v(241),
    exit: v(326),
  },
};

const D = dresser(level);
const { box, hull, put, stand, light, decal, against } = D;
const HALF_PI = Math.PI / 2;
/** Bryła z krawędzi zamiast środka i wymiarów; `solid` zostawia samą kolizję dla ciał. */
const span = (x0, x1, y0, y1, z0, z1, material, extra) =>
  box(
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    (z0 + z1) / 2,
    x1 - x0,
    y1 - y0,
    z1 - z0,
    material,
    extra,
  );
const solid = (x0, x1, y0, y1, z0, z1) =>
  span(x0, x1, y0, y1, z0, z1, 'metal', { visible: false, bullets: false });
/** Bariera, której nie widać i nie przestrzeli się przez nią. */
const barrier = (x0, x1, y0, y1, z0, z1) =>
  span(x0, x1, y0, y1, z0, z1, 'concrete', { visible: false });
const floor = (x0, x1, z0, z1, material) => {
  for (let x = x0; x < x1; x += 4)
    span(x, Math.min(x + 4, x1), -1, 0, z0, z1, material);
};
const zone = (x, length, width = 36) => ({
  kind: 'box',
  position: v(x, 2),
  size: v(length, 8, width),
});
const objective = (id) => ({ kind: 'objective', id });
const encounter = (id) => ({ kind: 'encounter', id });
const alarm = (id) => ({ kind: 'alarm', id });
const points = (list) => list.map(([x, z]) => ({ x, z }));
const fx = (kind, x, y, z, rate) =>
  level.ambientFx.push({ kind, position: v(x, y, z), rate });

// ---------- Przęsła.
const FOLDERS = /^(targ_|med_|stn_|off_|kurogane_poster|graffiti_)/;
const poster = (f, name, u, y, h, out = 0.014) =>
  f.poster(name, u, y, h, out, FOLDERS.test(name) ? 'decals' : 'posters');
const lampOver = (f, u, y, color = AMBER, power = 16, out = 0.95) =>
  f.lamp(
    color === AMBER
      ? 'kz_lamp_amber'
      : color === BLUE
        ? 'kz_lamp_blue'
        : color === VIOLET
          ? 'kz_lamp_violet'
          : 'kz_lamp_white',
    u,
    y,
    out,
    color,
    power,
    12,
    { dy: -0.25 },
  );
const module = (model, w, h, extra = {}) => ({
  w: w + 0.02,
  h,
  back: 'metal',
  items: [{ model }],
  ...extra,
});
/** Pełny mur z tym, co na nim wisi. */
const bare = (w, h, on) => ({ w, h, depth: 0.01, items: [], on });
const flush = (model, w, h, extra = {}, scale = 1) => ({
  w,
  h,
  back: 'metal',
  items: [{ model, flush: true, scale }],
  ...extra,
});
const door = (color = AMBER) =>
  flush(
    'city_door',
    1.62,
    2.6,
    { on: (f, u) => lampOver(f, u, 3.05, color) },
    1.04,
  );
const shutter = flush('city_shutter', 3.06, 3.02);
/** Lokal zamknięty na noc: krata, za nią towar w świetle jednej świetlówki, nad nią szyld. */
const shop = (goods, bar, sign, tint, back = 'run6_tile') => ({
  w: 4.04,
  h: 3.6,
  back,
  depth: 1.5,
  items: [
    { model: 'mall_shutter_grille', out: -0.12 },
    ...goods.map(([model, u, y = 0, k = 1]) => ({
      model,
      u,
      y,
      out: -1.46 - boundsOf(model).min[2] * k,
      scale: k,
    })),
  ],
  on(f, u) {
    f.mount(bar, u, 3.4, -0.75, 0.85);
    if (!sign) return;
    f.sign('neon', sign, u, 4.55, 3.4, 1.3, tint, 0.2);
    const [x, y, z] = f.at(u, 3.4, 1.4);
    light(x, y, z, tint, 26, 12);
  },
});
const stallBay = (model, color = AMBER) => ({
  ...module(model, 3, 3.1),
  on: (f, u) => lampOver(f, u, 3.55, color, 15),
});
const NIGHT_POSTERS = [
  'mtr_ad_ramen',
  'med_poster_akord_free',
  'run2_poster_ramen',
  'mtr_ad_puls',
  'met_ad_oslonik',
  'med_poster_helixa_care',
  'poster_iskra_recruit',
  'run29_poster_park',
  'targ_ee_zupa',
  'mtr_ee_cat',
];
const posterWall = (w = 2.8) =>
  bare(w, 4, (f, u) => {
    poster(f, D.next(NIGHT_POSTERS), u - w / 4.4, 1.8, 1.45);
    poster(f, D.next(NIGHT_POSTERS), u + w / 4.2, 1.95, 1.15);
    f.mount('city_ac_unit', u, 3.05, 0);
  });
/** Ściana z przęseł w dawnym licu; nad nią, aż do `high`, gładkie piętra. */
function street(from, to, face, into, bays, options = {}) {
  const { top = 4.4, high = 14, upper = 'facade', ...rest } = options;
  const f = D.wall({
    face,
    into,
    from,
    to,
    top,
    bays,
    collision: false,
    depth: 1.5,
    upper: rest.pier,
    back: rest.pier,
    pierMin: 0.3,
    ...rest,
  });
  const [, , z] = f.at(0, 0, -1);
  hull((from + to) / 2, high / 2, z, to - from, high, 2);
  if (high > top) {
    f.slab(from, to, top, high, 0, -1.9, upper);
    f.slab(from + 0.05, to - 0.05, top - 0.12, top + 0.16, 0.16, 0, 'trim');
  }
  return f;
}
/** Wnętrze: ściany z przęseł, listwy, strop i zadaszenie w dawnych wymiarach. */
function room(
  x0,
  x1,
  half,
  h,
  { north, south, ceiling, inset = [0, 0], ...look },
) {
  const walls = [
    [-1, north],
    [1, south],
  ].map(([s, bays]) => {
    hull((x0 + x1) / 2, h / 2, s * (half + 0.5), x1 - x0, h, 1);
    return D.wall({
      face: s * half,
      into: -s,
      from: x0 + inset[0],
      to: x1 - inset[1],
      top: h,
      bays,
      collision: false,
      depth: 0.75,
      upper: look.pier,
      back: look.pier,
      pierMin: 0.3,
      ...look,
    });
  });
  span(x0 + inset[0], x1 - inset[1], h, h + 0.6, -half - 1, half + 1, ceiling);
  for (const f of walls) {
    f.slab(x0, x1, 0, 0.14, 0.03, 0, 'trim');
    f.slab(x0, x1, h - 0.16, h, 0.12, 0, 'trim');
  }
  level.rainShelters.push({
    position: v((x0 + x1) / 2, h / 2),
    size: v(x1 - x0, h + 2, 2 * half + 2),
  });
  return walls;
}
/**
 * Ściana poprzeczna z przejściem |z| < gap. Kolizja jak dotąd: dwie bryły i nadproże; `faces` to przęsła
 * od strony niższego i wyższego x (`half`: do dokąd sięga widok, `top`: jego wysokość).
 */
function crossWall(
  x,
  half,
  h,
  { gap = 3.2, clear = 4.2, t = 0.4, faces, from = -1, mark = true, lintel },
) {
  for (const s of [-1, 1])
    solid(
      x - t,
      x + t,
      0,
      h,
      Math.min(s * half, s * gap),
      Math.max(s * half, s * gap),
    );
  faces.forEach((face, i) => {
    const { bays, half: wide = half, top = h, ...rest } = face;
    for (const s of [-1, 1])
      D.wall({
        axis: 'z',
        face: x + (i ? t : -t),
        into: i ? 1 : -1,
        from: s < 0 ? -wide : gap,
        to: s < 0 ? -gap : wide,
        top,
        depth: 0.25,
        behind: t - 0.25,
        collision: false,
        pierMin: 0.15,
        upper: rest.pier,
        back: rest.pier,
        ...rest,
        bays: s < 0 ? bays : [...bays].reverse(),
      });
  });
  const top = Math.max(...faces.map((f) => f.top ?? h));
  span(x - t, x + t, clear, top, -gap, gap, lintel ?? faces[0].pier);
  const f = D.frame({ axis: 'z', face: x + from * t, into: from });
  if (!mark) return f;
  for (const s of [-1, 1])
    f.slab(
      s * (gap + 0.12) - 0.12,
      s * (gap + 0.12) + 0.12,
      0,
      clear,
      0.07,
      0,
      'hazard_stripes_worn',
    );
  f.slab(-gap - 0.24, gap + 0.24, clear, clear + 0.16, 0.1, 0, 'trim');
  put(
    'trm_led_bar_green',
    x + from * (t + 0.24),
    clear + 0.06,
    0,
    from * HALF_PI,
    1.45,
  );
  light(x + from * (t + 1.3), clear - 0.5, 0, GREEN, 20, 11);
  return f;
}
const gate = (id, x, h, width, after, look, extra) =>
  D.gate(
    id,
    {
      position: v(x, h / 2, 0),
      size: v(0.3, h, width),
      material: 'metal',
    },
    after,
    {
      ...look,
      models: look.models.map(([model, scale, z = 0, back = 0]) => ({
        model,
        position: v(x + back * 0.16, 0, z),
        yaw: back ? HALF_PI : -HALF_PI,
        scale,
      })),
    },
    extra,
  );
const CRATES = [1.212, 1.59, 1.256];
/** Skrzynie w dawnym obrysie: raz stos, raz paleta w folii, raz pojemniki próbek. */
const crates = (x, z, look = 'city_crates') => {
  if (look === 'city_crates') {
    level.blocks.push({
      position: v(x, CRATES[1] / 2, z),
      size: v(...CRATES),
      material: 'metal',
      model: look,
    });
    return;
  }
  hull(x, CRATES[1] / 2, z, ...CRATES);
  if (look === 'bio') {
    put('trm_crate_bio', x, 0, z, 0, 0.92);
    put('trm_crate_bio', x, 0.96, z, 0.06, 0.66);
  } else put(look, x, 0, z, 0, look === 'run32_crate' ? 1.12 : 1.06);
};
const DIMS = {
  city_generator: [1.6, 1.4, 1.005],
  city_barrier: [2, 0.929, 0.51],
  city_highway_barrier: [4, 1.093, 0.808],
  city_dumpster: [1.97, 1.33, 1.08],
  city_wrecked_car: [2.15, 1.58, 3.95],
};
const cover = (model, x, z, turned = false) => {
  const [sx, sy, sz] = DIMS[model];
  if (!turned) {
    level.blocks.push({
      position: v(x, sy / 2, z),
      size: v(sx, sy, sz),
      material: 'metal',
      model,
    });
    return;
  }
  barrier(x - sz / 2, x + sz / 2, 0, sy, z - sx / 2, z + sx / 2);
  put(model, x, 0, z, HALF_PI);
};
/** Lampa pod stropem razem ze światłem. */
const ceilingLamp = (model, x, y, z, color, power, range, yaw = 0, extra) => {
  put(model, x, y - boundsOf(model).max[1], z, yaw);
  light(x, y - 0.55, z, color, power, range, extra);
};

/** Girlanda w poprzek ulicy między z0 i z1; końce na wysokości `y`. */
const garland = (x, z0, z1, y) => {
  const { min, max } = boundsOf('city_lantern_string');
  const k = (z1 - z0) / (max[0] - min[0]);
  put('city_lantern_string', x, y - max[1] * k, z1 + min[0] * k, HALF_PI, k);
};

// ================================================================ 1. Bulwar nocą (0–44)
floor(0, 44, -5.9, 5.9, 'highway_asphalt_worn');
for (const s of [-1, 1]) {
  const z = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
  span(0, 44, -1, 0, ...z(5.9, 6.1), 'trim');
  floor(0, 44, ...z(6.1, 9), 'targ_wet_pavers');
}
const NOODLES = shop(
  [
    ['met_canteen_counter', 0, 0, 0.78],
    ['kz_bottle_shelf', 0, 1.2, 0.85],
  ],
  'trm_led_bar_amber',
  'noodles',
  AMBER,
);
const APTEKA = shop(
  [
    ['bw_pharmacy_dispenser', -0.75, 0, 0.95],
    ['bw_sample_fridge', 1.2],
  ],
  'trm_led_bar_green',
  'pharmacy',
  GREEN,
  'kz_clinic_tile',
);
const KARAOKE = shop(
  [
    ['kz_jukebox', -1.1],
    ['dc_speaker', 1.2, 0, 0.9],
    ['dc_speaker', 0.1, 0, 0.9],
  ],
  'trm_led_bar_violet',
  'karaoke',
  VIOLET,
  'dc_hall_wall',
);
const IMPLANTY = shop(
  [
    ['bw_implant_showcase', -1.1],
    ['bw_implant_showcase', 0.1],
    ['bw_implant_showcase', 1.3],
  ],
  'trm_led_bar_blue',
  'implants',
  BLUE,
  'med_wall_panel',
);
const north = street(
  0,
  44,
  9,
  -1,
  [
    APTEKA,
    door(),
    posterWall(),
    KARAOKE,
    shutter,
    door(WHITE),
    IMPLANTY,
    posterWall(),
    shutter,
  ],
  { pier: 'run10_brick' },
);
const south = street(
  0,
  44,
  -9,
  1,
  [
    posterWall(),
    stallBay('run6_wall_shutter'),
    door(WHITE),
    module('run23_wall_cloth', 3, 3.1),
    NOODLES,
    posterWall(),
    door(),
    stallBay('run6_wall_parts', WHITE),
    shutter,
  ],
  { pier: 'pst_wall_brick', upper: 'facade' },
);
north.sign('neon', 'hotel', 24, 8.6, 6.4, 2.6, VIOLET, 0.12);
south.sign('neon', 'tattoo', 30, 7.4, 4, 1.7, VIOLET, 0.12);
south.sign('neon', 'sake', 12, 7.2, 4.4, 1.9, AMBER, 0.12);
for (const [f, u] of [
  [north, 7],
  [north, 35],
  [south, 22],
  [south, 38],
])
  f.mount('city_fire_escape', u, 5.2, 0);
for (const [f, us] of [
  [north, [13, 19, 29, 41]],
  [south, [5, 17, 27, 34]],
])
  for (const u of us)
    f.mount(
      D.next(['kz_window_amber', 'kz_window_dark', 'kz_window_blue']),
      u,
      6.1,
      0,
      1.3,
    );
// Czoło za plecami: zamknięta winda z Niecki pod wiaduktem.
solid(-1, 0, 0, 9, -9, 9);
{
  const f = D.wall({
    axis: 'z',
    face: 0,
    into: 1,
    from: -9,
    to: 9,
    top: 5.6,
    bays: [
      posterWall(),
      flush('trm_shutter', 4.6, 5.1),
      flush('bw_freight_lift_frame', 5.1, 4.3, {
        on: (g, u) => g.sign('neon', 'metro', u, 4.95, 2.6, 0.95, BLUE, 0.1),
      }),
      posterWall(),
    ],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    collision: false,
    depth: 0.6,
  });
  f.slab(-9, 9, 5.6, 9, 0, -1, 'overpass_concrete');
}
span(0, 14, 8, 9.2, -9, 9, 'overpass_concrete');
span(13.7, 14.2, 7.2, 9.4, -9, 9, 'overpass_concrete');
D.frame({ axis: 'z', face: 14.2, into: 1 }).slab(
  -9,
  9,
  7.2,
  7.5,
  0.04,
  0,
  'hazard_stripes_worn',
);
level.rainShelters.push({ position: v(7, 4), size: v(14, 8, 18) });
for (const x of [3.4, 10])
  ceilingLamp('wh_ceiling_lamp', x, 8, 0, WHITE, 62, 17, HALF_PI);
for (const [x, s] of [
  [17, 1],
  [24, -1],
  [31.5, 1],
  [38.5, -1],
]) {
  put('city_street_lamp', x, 0, s * 7.6, s > 0 ? Math.PI : 0);
  light(x, 4.4, s * 6.2, AMBER, 56, 17);
}
// Girlandy nad jezdnią: pierwszy znak, że targ jeszcze nie śpi.
for (const x of [18, 27, 36]) {
  box(x, 6.05, 0, 0.05, 0.05, 18, 'metal');
  garland(x, -9, 0, 6.08);
  garland(x, 0, 9, 6.08);
  light(x, 4.8, 0, AMBER, 34, 14, { groundGlow: false });
}
cover('city_dumpster', 11, -7.4);
crates(20, 7.3);
crates(21.4, 7.1);
cover('city_wrecked_car', 25, -6.2, true);
cover('city_barrier', 31, 3.2, true);
cover('city_generator', 35, -7.6);
{
  const n = { face: 9, into: -1 },
    s = { face: -9, into: 1 };
  against('city_vending', n, 9.8);
  against('kz_bike', s, 15.4);
  against('mtr_citylight', n, 26.2, { gap: 0.5 });
  against('kz_cargo_bike', s, 28.8);
  against('kz_barrels', n, 40.2);
  against('mtr_bin', s, 20.4);
  against('city_trash_bags', n, 36.4, { solid: false });
  against('city_trash_bags', s, 13.3, { solid: false });
  against('dol_bulbs', n, 30, { y: 4.7, solid: false, scale: 0.6 });
}
put('city_traffic_cone', 28, 0, 4.4);
put('city_traffic_cone', 29.4, 0, 4.9);
decal('manhole', 8, -2, 1.5, 1.5);
decal('floor_arrow', 18, 0, 2.6, 2.6, -HALF_PI, 0.9);
decal('floor_arrow', 38, 0, 2.6, 2.6, -HALF_PI, 0.9);
decal('oil_stain', 33, 1, 2.5, 2.5);
decal('tire_marks', 24, -1.6, 9, 3, 0.05, 0.8);
for (let x = 3; x < 38; x += 5)
  decal('floor_lane_line', x, 0.4, 3, 0.5, 0, 0.7);
put('trm_crosswalk', 41, 0.006, 2.2, HALF_PI);
put('trm_crosswalk', 41, 0.006, -2.2, HALF_PI);
for (const [x, z] of [
  [12, 2.6],
  [22, -3],
  [30, 2],
  [37, -2.6],
]) {
  decal(D.next(['puddle2', 'puddle1']), x, z, 4.6, 2.5, x % 3, 0.85);
  decal('crack_floor', x + 3, z * -1.2, 2.2, 2.2, x % 5, 0.6);
}
fx('steam', 24, 0, -2.6, 3);
put('city_vent_grate', 24, 0, -2.6);
fx('drip', 12, 7.6, 3, 4);
fx('drip', 31, 7, -5, 3);

// ================================================================ 2. Kuchnia budki z makaronem (44–66)
floor(44, 66, -6, 6, 'targ_fish_tiles');
const kitchen = (model, w, h, extra) =>
  flush(model, w, h, { back: 'run6_tile', ...extra });
const [, kNorth] = room(44, 66, 6, 4.2, {
  north: [
    {
      w: 5.4,
      h: 3.4,
      back: 'run6_tile',
      depth: 0.01,
      items: [],
      on(f, u) {
        f.mount('kz_duct', u, 3.1, 0);
        poster(f, 'targ_menu_board', u + 2, 2.1, 1);
      },
    },
    stallBay('run6_wall_shutter'),
    stallBay('run6_wall_tea'),
    kitchen('kz_parts_shelf', 2.44, 2.5),
    kitchen('kz_lockers', 2.66, 2.6),
  ],
  south: [
    kitchen('kz_bottle_shelf', 4.04, 2.5),
    stallBay('run6_wall_lantern'),
    stallBay('run6_wall_fish'),
    kitchen('kz_washbasins', 1.9, 2),
    door(WHITE),
  ],
  ceiling: 'run6_tin',
  inset: [0.8, 0.8],
  pier: 'run6_mint',
});
crossWall(44.4, 9, 7, {
  faces: [
    {
      pier: 'run6_wall',
      bays: [
        stallBay('run6_wall_lantern'),
        bare(2, 4, (f, u) => {
          poster(f, 'run2_poster_ramen', u, 1.8, 1.7);
          lampOver(f, u, 3.2, AMBER, 14);
        }),
      ],
    },
    {
      pier: 'run6_mint',
      half: 6,
      top: 4.2,
      bays: [bare(2, 3, (f, u) => poster(f, 'targ_ee_cennik', u, 1.9, 1.3))],
    },
  ],
  mark: false,
});
{
  const f = D.frame({ axis: 'z', face: 44, into: -1 });
  f.sign('neon', 'ramen', 0, 5.6, 5.4, 2.1, AMBER, 0.12);
  f.sign('neon', 'open', -6.2, 5.2, 2.6, 1.05, GREEN, 0.12);
  f.sign('neon', 'noodles', 6.2, 5.4, 3.4, 1.4, VIOLET, 0.12);
  for (const s of [-1, 1]) {
    f.mount('city_awning', s * 5.9, 3.7, 0, 1.3);
    f.mount('kz_lantern_amber', s * 3.5, 2.9, 0.1);
  }
  light(42.2, 3.6, 0, AMBER, 46, 14);
}
// Lada z barem, piec z wyciągiem i chłodnia: kolizja w dawnych obrysach.
solid(46, 58, 0, 1.05, 4.1, 5.7);
for (const x of [49, 55]) put('met_canteen_counter', x, 0, 5, Math.PI, 1.12);
solid(48, 55, 0, 1.2, -5.6, -4.3);
solid(49, 52, 1.2, 2.4, -5.6, -4.8);
put('met_canteen_range', 50.6, 0, -5.02, 0, 1.02);
put('brk_prep_table', 54, 0, -5, 0, 0.98);
solid(56.4, 58, 0, 3.4, -1.2, 1.2);
for (const z of [-0.8, 0, 0.8]) put('run31_fridge', 56.82, 0, z, -HALF_PI);
put('kz_parts_shelf', 57.62, 0, 0, HALF_PI);
span(56.4, 58, 2.45, 3.4, -1.2, 1.2, 'run6_tin');
crates(60.5, -4.9, 'trm_pallet_wrapped');
crates(61.8, -4.7, 'trm_pallet_wrapped');
crates(60.7, -3.6);
cover('city_generator', 63, 5);
for (const x of [47.4, 50, 52.6, 55.2]) put('kz_bar_stool', x, 0, 3.4);
for (const x of [47.8, 55.4]) garland(x, -6, 6, 4.19);
put('kz_duct', 50.6, 3.25, -4.4);
put('kz_duct', 54.6, 3.25, -4.4);
put('kz_cable_tray', 61, 3.45, 3);
for (const [x, z, color, power] of [
  [48, 1.4, AMBER, 34],
  [54, 1.4, AMBER, 34],
  [51, -3, WHITE, 30],
  [61.5, 0, AMBER, 32],
])
  light(x, 3, z, color, power, 12);
light(51, 2.8, 0, WHITE, 20, 10, { pattern: 'buzz', strength: 0.5 });
put('city_vent_grate', 52, 0, 0.5);
put('city_trash_bags', 64.4, 0, -5);
decal('dc_floor_spill', 54, -1, 3, 3, 0.4, 0.8);
decal('puddle1', 47, 0, 3, 2, 0.4, 0.8);
decal('floor_arrow', 60.4, 1.6, 2.2, 2.2, -HALF_PI, 0.85);
fx('sparks', 52, 3.7, -2, 2);
fx('steam', 51, 1.3, -4.8, 3);
fx('steam', 61, 0, 5, 2);
kNorth.sign('neon', 'sake', 62.6, 3.3, 1.7, 0.7, AMBER, 0.1);
// Krata na zapleczu (cel „krata”).
const bars = (scale) => ({
  models: [
    ['res_holding_cage_bars', scale],
    ['res_holding_cage_bars', scale, 0, 1],
  ],
  open: 'lift',
});
crossWall(65.6, 9, 7, {
  faces: [
    {
      pier: 'run6_mint',
      half: 6,
      top: 4.2,
      bays: [
        bare(2.2, 3, (f, u) => {
          f.mount('kz_breaker', u - 0.5, 0.9, 0.02, 0.8);
          poster(f, 'mtr_ee_cat', u + 0.6, 1.9, 0.8);
        }),
      ],
    },
    {
      pier: 'run10_brick',
      bays: [
        bare(3, 4, (f, u) => {
          poster(f, D.next(NIGHT_POSTERS), u, 1.8, 1.5);
          f.mount('city_ac_unit', u, 3.4, 0);
        }),
      ],
    },
  ],
  mark: false,
});
{
  const f = D.frame({ axis: 'z', face: 65.2, into: -1 });
  for (const s of [-1, 1])
    f.slab(
      s * 3.32 - 0.12,
      s * 3.32 + 0.12,
      0,
      4.2,
      0.07,
      0,
      'hazard_stripes_worn',
    );
  light(63.9, 3.6, 0, GREEN, 20, 10);
  put('trm_led_bar_green', 64.9, 3.98, 0, -HALF_PI, 1.4);
}
gate('gate-krata', 65.6, 4.2, 6.4, objective('krata'), bars(1.6));

// ================================================================ 3. Pomost za przychodnią (66–118)
floor(66, 118, -4, 3, 'steel_grating');
floor(66, 118, 3, 4, 'overpass_concrete');
span(66, 118, -1.6, -1, -4.4, 4, 'overpass_concrete');
span(66, 118, -0.5, 0.06, -4.42, -4, 'trim');
const flute = module('run31_ext_flute', 3, 4);
const louvre = module('run31_ext_louvre', 3, 4);
/** Okno gabinetu: za szybą lampa, parawan i sprzęt. */
const surgery = (goods, back = 'run5_wall_mint') => ({
  w: 4.04,
  h: 3.7,
  back,
  depth: 1.6,
  items: [
    { model: 'off_glass_partition_wall', out: -0.14 },
    ...goods.map(([model, u, k = 1]) => ({
      model,
      u,
      y: 0.08,
      out: -1.56 - boundsOf(model).min[2] * k,
      scale: k,
    })),
  ],
  on(f, u) {
    f.slab(u - 2, u + 2, 0, 0.08, -0.05, -1.58, 'trim');
    f.mount('off_ceiling_light_panel', u, 3.3, -0.8, 0.9);
    const [x, y, z] = f.at(u, 2.7, 0.7);
    light(x, y, z, WHITE, 26, 11);
  },
});
const clinicBack = street(
  66,
  118,
  4,
  -1,
  [
    flute,
    surgery([
      ['bw_regen_pod', -1.1],
      ['bw_med_cart', 0.2],
      ['brk_med_cabinet', 1.25],
    ]),
    louvre,
    flute,
    door(),
    surgery([
      ['bw_lab_analyzer_bench', -0.5],
      ['bw_sample_fridge', 1.3],
    ]),
    flute,
    louvre,
    surgery([['brk_sinks', -0.2]]),
    flute,
    door(WHITE),
  ],
  { pier: 'run31_ivory', high: 11, top: 4.6, depth: 1.6 },
);
span(66, 118, 11, 11.6, 3.8, 10.2, 'trim');
clinicBack.sign('neon', 'holo_helixa', 92, 7.8, 7, 3.2, '#ffffff', 0.12);
for (const x of [74, 82, 102, 110])
  clinicBack.mount('run5_mod_capsules', x, 5.7, 0);
for (const x of [70, 86, 98, 114])
  clinicBack.mount('city_ac_unit', x, 5.3, 0, 1.2);
clinicBack.mount('kz_pipe_manifold', 106, 5.2, 0);
barrier(66, 118, 0, 8, -4.6, -4.3);
for (let x = 68; x < 118; x += 4) put('fus_catwalk_railing', x, 0, -4.2);
// Przepaść i dalsza zabudowa Bulwaru (tylko widok).
span(64, 120, -12.4, -12, -34, -4.6, 'asphalt');
for (const [x0, x1, z, top, roof, sign, tint, w] of [
  [58, 74, -13, 9, 'city_roof_water_tank', 'hotel', VIOLET, 6],
  [76, 90, -16, 5.5, 'city_roof_hvac_unit', 'kebab', AMBER, 5],
  [92, 106, -12.6, 12, 'city_satellite_cluster', 'bar_24h', AMBER, 6],
  [108, 124, -15, 7, 'city_roof_water_tank', 'cat_cafe', BLUE, 5.4],
]) {
  span(x0, x1, -12, top, z - 10, z, 'facade');
  span(x0 - 0.15, x1 + 0.15, top, top + 0.4, z - 10.15, z + 0.15, 'trim');
  put(roof, x0 + 4, top + 0.4, z - 4);
  put('city_antenna', x1 - 2, top + 0.4, z - 2);
  const f = D.frame({ face: z, into: 1 });
  f.sign('neon', sign, (x0 + x1) / 2, top - 2.2, w, w * 0.4, tint, 0.12);
  f.mount('city_fire_escape', x0 + 2.6, top - 7, 0);
}
for (const x of [71, 88, 105]) {
  span(x - 0.8, x + 0.8, -12, -1.6, -3.6, -2, 'overpass_concrete');
  span(x - 0.8, x + 0.8, -12, -1.6, 2, 3.6, 'overpass_concrete');
}
crates(74, -2.4);
crates(75.3, -2.2);
cover('city_generator', 84, 2.5);
cover('city_dumpster', 91, -2.3);
cover('city_highway_barrier', 100, 2.2);
crates(107, -2.5, 'bio');
crates(108.3, -2.7, 'bio');
put('city_trash_bags', 86, 0, -3.4);
put('city_traffic_cone', 114, 0, -3.2);
put('city_vent_grate', 116, 0, 0);
for (const x of [72, 81, 90, 99, 108]) lampOver(clinicBack, x, 4.35, AMBER, 26);
for (const x of [77, 95, 112]) {
  stand('rail_catenary_mast', x, -5.1, HALF_PI, { y: -1, scale: 0.7 });
  light(x, 3.9, -3, WHITE, 34, 14);
}
decal('puddle2', 78, 0.5, 4.5, 2.5, 0.2, 0.85);
decal('puddle1', 97, -1, 4, 2, 0.6, 0.85);
decal('puddle2', 111, 1, 3.6, 2, 0.6, 0.8);
decal('floor_arrow', 70, 0, 2.6, 2.6, -HALF_PI, 0.9);
decal('floor_arrow', 88, 0, 2.6, 2.6, -HALF_PI, 0.9);
decal('floor_arrow', 112, 0, 2.6, 2.6, -HALF_PI, 0.9);
fx('steam', 116, 0, 0, 3);
fx('drip', 85, 5.5, 0, 3);
fx('drip', 103, 5.5, -3, 3);
fx('sparks', 87, 3.6, 3.4, 1);

// ================================================================ 4. Hala przychodni (118–172)
const HH = 5;
floor(118, 127.9, -12, 12, 'med_atrium_terrazzo');
floor(127.9, 172, -12, -3.4, 'run5_floor');
floor(127.9, 172, -3.4, 3.4, 'med_resin_floor');
floor(127.9, 172, 3.4, 12, 'run5_floor');
const mod = (model) => module(`run5_mod_${model}`, 3, 3.24);
const clean = (model) => module(`run32_wall_${model}`, 3, 3.62);
const roomDoor = (sign, tint = WHITE) =>
  flush('bw_door_portal', 4.7, 3.75, {
    on: (f, u) => f.sign('neon', sign, u, 4.28, 2.2, 0.7, tint, 0.1),
  });
const CLINIC = {
  pier: 'run5_wall_mint',
  ceiling: 'mall_acoustic_ceiling',
};
const [hallSouth] = room(118, 172, 12, HH, {
  north: [
    mod('herbarium'),
    roomDoor('med_sign_rejestracja'),
    clean('screen'),
    mod('aquarium'),
    clean('cabinet'),
    roomDoor('med_sign_diagnostyka'),
    mod('spine'),
    clean('screen'),
    mod('herbarium'),
    roomDoor('med_sign_zabiegowe'),
    mod('capsules'),
    clean('cabinet'),
    clean('wafers'),
  ],
  south: [
    clean('screen'),
    mod('aquarium'),
    roomDoor('med_sign_regeneracja'),
    mod('capsules'),
    clean('cabinet'),
    mod('herbarium'),
    roomDoor('med_sign_blok_operacyjny', GREEN),
    clean('screen'),
    mod('spine'),
    clean('cabinet'),
    roomDoor('med_sign_kalibracja'),
    mod('aquarium'),
    clean('screen'),
  ],
  ...CLINIC,
  inset: [0.8, 0.8],
});
const HELIX_FACE = {
  pier: 'run31_ivory',
  half: 9,
  top: 5,
  bays: [
    flute,
    bare(2.4, 4, (f, u) => poster(f, 'med_poster_helixa_care', u, 1.9, 2)),
  ],
};
{
  const f = crossWall(118.4, 12, HH, {
    faces: [
      HELIX_FACE,
      {
        pier: 'run5_wall_mint',
        bays: [
          bare(2.4, 4, (g, u) => poster(g, 'med_poster_pills', u, 1.9, 1.7)),
          mod('herbarium'),
        ],
      },
    ],
  });
  f.slab(-9, 9, 5, 11, -0.02, -0.8, 'facade');
  f.sign('neon', 'med_sign_apteka', 0, 5.9, 4.4, 1.6, GREEN, 0.12);
}
crossWall(171.6, 12, HH, {
  faces: [
    {
      pier: 'run5_wall_mint',
      bays: [mod('capsules'), clean('pass'), clean('gauge')],
    },
    {
      pier: 'run31_ivory',
      half: 10,
      top: 5.5,
      bays: [clean('plain'), clean('cabinet')],
    },
  ],
}).sign('neon', 'arrow', 5.4, 4.25, 2, 0.8, GREEN, 0.1);
// Lobby: rejestracja, ławki i kwiaty; w nocy świeci tylko lada i automat.
solid(122, 124, 0, 1.2, 5.2, 9.4);
put('bw_reception_counter', 122.46, 0, 7.3, -HALF_PI, 1.04);
put('fus_director_desk', 123.4, 0, 7.3, HALF_PI, 0.96);
crates(123, -9.4, 'bio');
{
  const west = { axis: 'z', face: 118.8, into: 1 };
  against('city_vending', west, -4.8);
  against('kz_vending', west, -5.9);
  against('run5_planter_a', west, -10.4);
  against('mtr_bench', { face: 12, into: -1 }, 120.4, { gap: 0.5 });
  against('bw_info_totem', west, 4.6);
}
for (const [x, z] of [
  [121.4, 0],
  [124.6, -8],
  [123.4, 8],
])
  ceilingLamp('off_ceiling_light_panel', x, HH, z, WHITE, z ? 26 : 34, 13);
decal('med_floor_helix_logo', 122.4, 0, 4.6, 4.6, -HALF_PI, 0.85);
decal('med_floor_wayline', 124.6, -5.2, 5, 2.2, HALF_PI, 0.8);
// Przegrody korytarza (|z| ≈ 3,4) i boksów: cokół, szkło w ramach, nadproże.
const AZ0 = 128;
const AZ1 = 164;
for (const s of [-1, 1]) {
  span(AZ0, AZ1, 0, 1, s * 3.4 - 0.2, s * 3.4 + 0.2, 'run5_wall_mint');
  span(AZ0 - 0.03, AZ1 + 0.03, 1, 1.07, s * 3.4 - 0.24, s * 3.4 + 0.24, 'trim');
  span(AZ0, AZ1, 1, 3.8, s * 3.4 - 0.1, s * 3.4 + 0.1, 'glass_clear');
  span(AZ0, AZ1, 3.8, HH, s * 3.4 - 0.2, s * 3.4 + 0.2, 'run5_wall_mint');
  span(
    AZ0 - 0.03,
    AZ1 + 0.03,
    3.74,
    3.84,
    s * 3.4 - 0.24,
    s * 3.4 + 0.24,
    'trim',
  );
  for (let x = AZ0; x <= AZ1; x += 4)
    span(
      Math.min(x, AZ1 - 0.12) - (x === AZ0 ? 0.02 : 0),
      Math.min(x, AZ1 - 0.12) + 0.14,
      1,
      3.8,
      s * 3.4 - 0.14,
      s * 3.4 + 0.14,
      'metal',
    );
  const [near, far] = s < 0 ? [-7.8, -3.6] : [3.6, 7.8];
  for (const x of [134, 146, 158]) {
    span(x - 0.1, x + 0.1, 1, 3.8, near, far, 'glass_clear');
    span(x - 0.15, x + 0.15, 0, 1, near, far, 'run5_wall_mint');
    span(x - 0.19, x + 0.19, 1, 1.07, near - 0.03, far + 0.03, 'trim');
    span(x - 0.16, x + 0.16, 3.74, 3.86, near - 0.02, far + 0.02, 'metal');
    const edge = s * 7.74;
    span(x - 0.13, x + 0.13, 1, 3.8, edge - 0.08, edge + 0.08, 'metal');
  }
  for (const [i, x] of [128, 140, 152].entries()) {
    // Łóżko zabiegowe w dawnym obrysie; lampa nad nim i aparatura przy przegrodzie.
    solid(x + 2.2, x + 4.6, 0, 1, s * 5.1 - 0.6, s * 5.1 + 0.6);
    put(
      ['brk_med_bed', 'bw_operating_table', 'run5_gurney'][(i + (s > 0)) % 3],
      x + 3.4,
      0,
      s * 5.1,
      HALF_PI,
    );
    put('kz_clinic_curtain', x + 5.72, 0, s * 5.6, HALF_PI, 1);
    const wall = { face: s * 3.6, into: s };
    against(
      ['bw_med_cart', 'brk_med_cabinet', 'bw_med_cart'][i],
      wall,
      x + 1.1,
    );
    ceilingLamp(
      'off_ceiling_light_panel',
      x + 3.4,
      HH,
      s * 5.4,
      s < 0 ? WHITE : BLUE,
      26,
      11,
    );
  }
  const out = { face: s * 12, into: -s };
  crates(137, s * 11.2, 'bio');
  crates(138.3, s * 11.1, 'bio');
  hull(151, 0.4645, s * 11, 0.51, 0.929, 2);
  put('run32_barrier', 151, 0, s * 11, HALF_PI, 0.92);
  hull(161, 0.7, s * 11, 1.6, 1.4, 1.005);
  put('bw_lab_analyzer_bench', 161, 0, s * 11.04, s > 0 ? Math.PI : 0, 0.68);
  solid(
    141,
    143.5,
    0,
    0.8,
    Math.min(s * 11.3, s * 11.9),
    Math.max(s * 11.3, s * 11.9),
  );
  put('mtr_bench', 142.25, 0, s * 11.6, s > 0 ? Math.PI : 0, 1.1);
  against('blk_wastebasket', out, 144.2, { solid: false });
  for (const x of [131, 143, 155, 167])
    ceilingLamp('off_ceiling_light_panel', x, HH, s * 9.8, WHITE, 42, 14);
  for (const x of [133, 149, 165])
    decal('med_floor_wayline', x, s * 9.8, 5, 2.2, 0, 0.75);
}
// Korytarz środkowy: czujniki ruchu na wysokości pasa, bursztynowa listwa i ostrzeżenia na posadzce.
for (const [id, x, off] of [
  ['czujnik-1', 132, 0],
  ['czujnik-2', 146, 1.2],
  ['czujnik-3', 158, 0.4],
]) {
  level.hazards.push({
    id,
    kind: 'laser_gate',
    from: v(x, 1, -3.1),
    to: v(x, 1, 3.1),
    cycle: { onS: 1.8, offS: 2.4, offsetS: off },
  });
  for (const s of [-1, 1]) {
    solid(x - 0.15, x + 0.15, 0, 1.6, s < 0 ? -3.3 : 3, s < 0 ? -3 : 3.3);
    box(x, 0.8, s * 3.15, 0.26, 1.6, 0.26, 'run31_graphite');
    box(x, 1, s * 3.0, 0.16, 0.34, 0.06, 'neon_amber');
    box(x, 1.62, s * 3.15, 0.3, 0.06, 0.3, 'hazard');
  }
  decal('floor_hazard', x, 0, 1.2, 6, 0, 0.8);
}
for (let x = 130; x <= 162; x += 8) {
  put('trm_led_bar_amber', x, 4.78, 0, 0);
  light(x, 4.1, 0, AMBER, 36, 12);
}
span(AZ0, AZ1, 4.86, 5, -0.2, 0.2, 'metal');
decal('med_floor_cross', 139, 0, 2.6, 2.6, -HALF_PI, 0.7);
decal('med_floor_cross', 152, 0, 2.6, 2.6, -HALF_PI, 0.7);
for (const z of [0, 7, -7])
  ceilingLamp('off_ceiling_light_panel', 167.6, HH, z, WHITE, z ? 16 : 26, 12);
decal('floor_stop', 168.6, 0, 3, 1.4, -HALF_PI, 0.85);
decal('puddle1', 126.6, 3, 2.4, 1.6, 0.3, 0.7);
decal('crack_floor', 150, 8.6, 2.4, 2.4, 0.4, 0.6);
fx('steam', 168, 0, -9, 2);
fx('sparks', 144, 4.6, 0, 1);
hallSouth.paint('leak_streak', 128, 3.4, 1.2, 2.4, 0.4);

// ================================================================ 5. Magazyn implantów (172–206)
const MH = 5.5;
floor(172, 206, -10, 10, 'lab_epoxy_floor');
room(172, 206, 10, MH, {
  north: [
    clean('cabinet'),
    clean('ducts'),
    clean('plain'),
    clean('gauge'),
    clean('wafers'),
  ],
  south: [clean('ducts'), clean('plain'), clean('cabinet'), clean('gauge')],
  pier: 'run31_ivory',
  ceiling: 'run31_graphite',
  inset: [0, 0.8],
});
// Regały w dawnym obrysie: aleja środkowa i boczne co najmniej 3 m.
for (const s of [-1, 1])
  for (const [x0, x1] of [
    [177, 187],
    [191, 201],
  ]) {
    solid(x0, x1, 0, 2.4, s * 5 - 0.5, s * 5 + 0.5);
    for (let i = 0; i < 6; i++) {
      const x = x0 + 0.85 + i * 1.66;
      for (const side of [-1, 1])
        put(
          (i + (side > 0)) % 3 === 1 ? 'run31_rcase' : 'run31_shelf',
          x,
          0,
          s * 5 + side * 0.26,
          side > 0 ? 0 : Math.PI,
          0.98,
        );
    }
    span(x0, x1, 2.14, 2.4, s * 5 - 0.42, s * 5 + 0.42, 'run31_graphite');
    put(
      'trm_led_bar_blue',
      (x0 + x1) / 2,
      2.3,
      s * 5 - s * 0.58,
      s > 0 ? Math.PI : 0,
      1.2,
    );
    for (const e of [x0 - 0.02, x1 + 0.02])
      box(e, 1.2, s * 5, 0.08, 2.44, 1.02, 'run31_graphite');
  }
// Chłodziarki wzdłuż ścian; ta z próbką Akordu świeci na zielono.
const fridges = (x, s, w) => {
  solid(x - w / 2, x + w / 2, 0, 2.5, s < 0 ? -10 : 9, s < 0 ? -9 : 10);
  const n = Math.round(w / 0.93);
  for (let i = 0; i < n; i++)
    put(
      i % 3 === 1 ? 'brc_sample_fridge' : 'bw_sample_fridge',
      x + (i - (n - 1) / 2) * (w / n),
      0,
      s * 9.5,
      s > 0 ? Math.PI : 0,
      0.86,
    );
};
for (const x of [180, 184, 188, 192]) fridges(x, 1, 2.8);
for (const x of [178, 183, 188, 202]) fridges(x, -1, 2.4);
solid(196.4, 199.6, 0, 2.6, -10, -8.8);
put('bw_pharmacy_dispenser', 198, 0, -9.42, 0, 1.08);
for (const e of [-1, 1])
  box(198 + e * 1.48, 1.3, -9.4, 0.2, 2.6, 1.2, 'run31_graphite');
box(198, 2.7, -9.4, 3.2, 0.2, 1.24, 'run31_graphite');
put('trm_led_bar_green', 198, 2.86, -8.86, 0, 0.75);
box(198, 1.3, -8.76, 1.4, 0.5, 0.06, 'neon_green');
light(198, 2.4, -6.8, GREEN, 44, 10);
D.outline(198, -7.4, 3.4, 2.4);
// Uchwyt wieżyczki nad wejściem i zielony panel drzwi.
span(172.2, 174.2, 4.1, 5.5, -1.2, 1.2, 'run31_graphite');
span(172.18, 174.24, 4.04, 4.14, -1.24, 1.24, 'hazard');
box(172.1, 1.7, 4, 0.2, 1, 0.6, 'neon_green');
crates(180.4, -2.8, 'bio');
crates(181.7, -2.6, 'bio');
crates(195, 2.7, 'trm_pallet_wrapped');
crates(196.3, 2.5, 'trm_pallet_wrapped');
solid(188, 190.4, 0, 1, 2, 4);
put('trm_crate_secure', 189.2, 0, 2.5, 0, 0.98);
put('trm_crate_secure', 189.2, 0, 3.5, 0, 0.98);
for (let x = 178; x <= 202; x += 8) {
  put('run32_ffu', x, MH - 0.12, 0);
  light(x, 4.6, 0, x % 16 === 2 ? BLUE : WHITE, 34, 14);
  for (const s of [-1, 1]) {
    put('off_ceiling_light_panel', x, MH - 0.32, s * 7.4);
    light(x, 4.4, s * 7.4, WHITE, 26, 12);
  }
}
light(184, 3.8, 0, WHITE, 24, 11, { pattern: 'fail', strength: 0.4 });
for (const x of [182, 194])
  put('wh_ceiling_run', x, MH - boundsOf('wh_ceiling_run').max[1], -2.4, 0);
decal('floor_sector_k09', 187.6, 0, 3, 3, -HALF_PI, 0.7);
decal('floor_arrow', 176, 0, 2.4, 2.4, -HALF_PI, 0.85);
decal('floor_arrow', 202, 0, 2.4, 2.4, -HALF_PI, 0.85);
decal('floor_pallet_bay', 181, -2.7, 3.6, 2.2, 0, 0.8);
decal('floor_pallet_bay', 195.7, 2.6, 3.6, 2.2, 0, 0.8);
decal('puddle1', 193, -2, 3, 2, 0.5, 0.7);
for (const s of [-1, 1]) D.line(175, s * 1.9, 203, s * 1.9);
fx('steam', 192, 0, 8.6, 3);
fx('drip', 186, 5.3, 0, 3);

// ================================================================ 6. Serwerownia rejestrów (206–248)
floor(206, 232, -4.5, 4.5, 'run31_floor');
const rack = {
  w: 3,
  h: 2.62,
  back: 'metal',
  items: [
    {
      model: 'fus_quantum_server_rack',
      scale: 1.05,
      out: 0.8 - boundsOf('fus_quantum_server_rack').max[2] * 1.05,
    },
  ],
  on(f, u) {
    f.mount('trm_led_bar_blue', u, 2.95, 0.1, 0.7);
  },
};
const tech = (model) => module(`run31_wall_${model}`, 3, 3.62);
const RACKS = [
  rack,
  tech('duct'),
  rack,
  tech('screen'),
  rack,
  tech('panel'),
  rack,
  tech('duct'),
];
room(206, 232, 4.5, 4.2, {
  north: RACKS,
  south: RACKS,
  pier: 'run31_graphite',
  ceiling: 'run31_graphite',
  inset: [0, 0.2],
  pierMin: 0,
});
for (const s of [-1, 1])
  for (let x = 209; x <= 227; x += 6)
    solid(x - 1.5, x + 1.5, 0, 2.6, s < 0 ? -4.5 : 3.7, s < 0 ? -3.7 : 4.5);
crossWall(205.6, 10, MH, {
  faces: [
    {
      pier: 'run31_ivory',
      bays: [clean('cabinet'), clean('gauge')],
    },
    { pier: 'run31_graphite', half: 4.5, top: 4.2, bays: [] },
  ],
}).sign('neon', 'run31_sign_wieszcz', 0, 4.95, 3, 0.8, WHITE, 0.1);
const roller = (model, scale, zs = [0]) => ({
  models: zs.map((z) => [model, scale, z]),
  open: 'roll',
});
gate(
  'gate-serwerownia',
  205.6,
  4.2,
  6.4,
  objective('kapsula'),
  roller('trm_shutter', 1.43),
);
for (let x = 210; x <= 228; x += 6) {
  put('off_linear_baffle_light', x, 3.9, 0, 0, 0.9);
  light(x, 3.2, 0, x % 12 === 6 ? WHITE : BLUE, 32, 11);
}
for (const s of [-1, 1]) put('run31_tray', 219, 3.3, s * 2.6, 0, 1);
decal('run31_trasa', 219, 0, 4, 4, -HALF_PI, 0.7);
decal('floor_arrow', 213, 0, 2.4, 2.4, -HALF_PI, 0.85);
decal('floor_arrow', 228, 0, 2.4, 2.4, -HALF_PI, 0.85);
fx('steam', 229, 0, 0, 2);
// Pokój administratora za szkłem: szafa z rejestrem pacjentów w osi.
floor(232, 248, -8, 8, 'run31_floor');
room(232, 248, 8, 4.8, {
  north: [
    tech('office_shelf'),
    tech('office_cork'),
    tech('screen'),
    tech('office_shelf'),
  ],
  south: [
    tech('screen'),
    tech('office_shelf'),
    door(WHITE),
    tech('office_cork'),
  ],
  pier: 'run31_ivory',
  ceiling: 'mall_acoustic_ceiling',
  inset: [0.2, 0.8],
});
for (const s of [-1, 1]) {
  const [a, b] = s < 0 ? [-8, -3.2] : [3.2, 8];
  span(231.8, 232.2, 0, 1, a, b, 'run31_graphite');
  span(231.76, 232.24, 1, 1.07, a - 0.03, b + 0.03, 'trim');
  span(231.9, 232.1, 1, 4, a, b, 'glass_clear');
  solid(231.8, 232.2, 1, 4, a, b);
  for (const z of [3.24, 5.6, 7.96])
    box(232, 2.5, s * z, 0.3, 3, 0.12, 'metal');
}
span(231.8, 232.2, 4, 4.8, -8, 8, 'run31_graphite');
put('trm_led_bar_blue', 231.6, 3.9, 0, -HALF_PI, 1.3);
solid(244, 246.4, 0, 2.9, -1.5, 1.5);
put('met_server_core', 245.2, 0, 0, -HALF_PI, 0.82);
put('trm_led_bar_green', 243.7, 2.9, 0, -HALF_PI, 0.7);
light(242.6, 2.6, 0, GREEN, 46, 11);
D.outline(241.4, 0, 3.4, 3.6);
crates(240, -6.2, 'run32_crate');
crates(241.3, -6.4, 'run32_crate');
solid(236, 239, 0, 1, 5.8, 7.2);
put('fus_director_desk', 237.5, 0, 6.5, Math.PI);
solid(240, 242.5, 0, 0.9, 5.8, 7.2);
put('run31_opsdesk', 241.25, 0, 6.6);
solid(235, 236.4, 0, 0.5, -5.4, -4.2);
for (const z of [-5.1, -4.5]) put('brk_footlocker', 235.7, 0, z, 0, 1.15);
stand('off_office_chair', 237.4, 5.2, 0.4);
stand('off_office_chair', 241.4, 5.1, -0.5);
for (const [x, z, power] of [
  [236.4, 0, 30],
  [240, 5, 28],
  [240, -5, 28],
])
  ceilingLamp('off_ceiling_light_panel', x, 4.8, z, WHITE, power, 12);
light(234.6, 3.4, -4.6, BLUE, 26, 10);
// Wyjście technicznym szybem na targ: brama zamknięta do końca transferu.
{
  const f = crossWall(247.6, 8, 4.8, {
    faces: [
      {
        pier: 'run31_ivory',
        bays: [
          tech('screen'),
          bare(1, 3, (g, u) => poster(g, 'run31_rules', u, 1.9, 0.9)),
        ],
      },
      {
        pier: 'run10_brick',
        bays: [
          bare(2.2, 3.4, (g, u) =>
            poster(g, D.next(NIGHT_POSTERS), u, 1.9, 1.5),
          ),
          door(),
        ],
      },
    ],
  });
  f.sign('neon', 'arrow', 5.4, 4.1, 2, 0.8, GREEN, 0.1);
}
for (const s of [-1, 1])
  span(247.2, 247.98, 0, 14, s < 0 ? -16 : 8, s < 0 ? -8 : 16, 'run10_brick');
span(247.2, 247.98, 4.8, 14, -8, 8, 'facade');
gate(
  'gate-targ',
  247.6,
  4.2,
  6.4,
  objective('serwer'),
  roller('kz_gate_shutter', 1.43),
);
decal('floor_stop', 244.6, 3.4, 2.4, 1.2, -HALF_PI, 0.8);
fx('sparks', 245, 3, 0, 1);

// ================================================================ 7. Nocny targ i winda (248–332)
const TH = 9;
floor(248, 316, -6.9, 6.9, 'run6_floor');
for (const s of [-1, 1]) {
  const z = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
  span(248, 316, -1, 0, ...z(6.9, 7.1), 'trim');
  floor(248, 316, ...z(7.1, 14), 'targ_wet_pavers');
}
for (const s of [-1, 1]) {
  span(
    248,
    316,
    TH,
    TH + 1.2,
    s < 0 ? -15 : 8.6,
    s < 0 ? -8.6 : 15,
    'overpass_concrete',
  );
  span(
    248,
    316,
    TH - 0.5,
    TH,
    s * 8.9 - 0.3,
    s * 8.9 + 0.3,
    'overpass_concrete',
  );
  level.rainShelters.push({
    position: v(282, 4, s * 11.8),
    size: v(68, 10, 6.4),
  });
}
// Za filarami estakady zostaje pełny mur, więc żaden lokal nie chowa się za słupem.
const MARKET = {
  pier: 'run6_wall',
  clear: [256, 270, 284, 298, 312].map((x) => [x - 1, x + 1]),
};
const HERBATA = shop(
  [
    ['kz_bottle_shelf', 0, 1.1, 0.9],
    ['kz_bar_counter', 0, 0, 0.9],
  ],
  'trm_led_bar_green',
  'targ_sign_herbaciarnia',
  GREEN,
);
const RYBY = shop(
  [
    ['kz_produce_crates', -0.95],
    ['kz_produce_crates', 0.95],
    ['kz_bottle_shelf', 0, 1.3, 0.85],
  ],
  'trm_led_bar_blue',
  'targ_sign_ryby',
  BLUE,
);
const CZESCI = shop(
  [
    ['blm_tech_shelf', -0.7, 0, 1],
    ['kz_parts_shelf', 1.1, 0, 0.85],
  ],
  'trm_led_bar_violet',
  'targ_sign_czesci',
  VIOLET,
  'blm_wall_scrap',
);
const marketNorth = street(
  248,
  316,
  14,
  -1,
  [
    stallBay('run6_wall_lantern'),
    KARAOKE,
    stallBay('run6_wall_tea', WHITE),
    door(),
    HERBATA,
    stallBay('run6_wall_fish', BLUE),
    posterWall(),
    CZESCI,
    stallBay('run6_wall_shutter'),
    door(WHITE),
  ],
  MARKET,
);
const marketSouth = street(
  248,
  316,
  -14,
  1,
  [
    CZESCI,
    door(WHITE),
    stallBay('run6_wall_parts', VIOLET),
    RYBY,
    stallBay('run6_wall_lantern'),
    posterWall(),
    stallBay('run6_wall_shutter', WHITE),
    HERBATA,
    door(),
    stallBay('run6_wall_tea'),
  ],
  { ...MARKET, pier: 'run10_brick' },
);
marketNorth.sign('neon', 'beer', 276, 6.6, 4, 1.7, BLUE, 0.12);
marketNorth.sign('neon', 'cocktail', 300, 6.8, 4, 1.7, VIOLET, 0.12);
marketSouth.sign('neon', 'arcade', 262, 6.8, 4.5, 1.8, BLUE, 0.12);
marketSouth.sign('neon', 'iskra', 283, 6.6, 3.5, 1.5, GREEN, 0.12);
marketSouth.sign('neon', 'cat_cafe', 304, 6.8, 4.5, 1.8, VIOLET, 0.12);
for (let x = 256; x <= 312; x += 14)
  for (const s of [-1, 1]) {
    box(x, TH / 2, s * 13, 1.8, TH, 1.8, 'overpass_concrete');
    box(x, 0.18, s * 13, 1.9, 0.35, 1.9, 'hazard_stripes_worn');
    box(x, TH - 0.35, s * 13, 2.3, 0.7, 2.3, 'overpass_concrete');
    const f = D.frame({ face: s * 12.1, into: -s });
    f.poster(
      D.next([
        'trm_bay_numbers',
        'run6_mural',
        'met_market_chalk_prices',
        'mtr_ad_ramen',
      ]),
      x,
      2.1,
      1.2,
    );
    f.mount('kz_lantern_amber', x, 3.4, 0.04);
  }
// Stragany: kolizja w rzędach po obu stronach, szeroka aleja środkowa.
for (const [i, [x, z]] of [
  [258, -7.2],
  [268, 7.4],
  [274, -7.2],
  [284, 7.4],
  [290, -7.2],
  [299, 7.4],
  [304, -7.2],
].entries()) {
  solid(x - 1.5, x + 1.5, 0, 2.4, z - 0.9, z + 0.9);
  put(
    [
      'met_stall_food',
      'kz_stall_cloth',
      'city_market_stall_canopy',
      'met_stall_parts',
      'city_market_stall_canopy_violet',
    ][i % 5],
    x,
    0,
    z,
    z > 0 ? Math.PI : 0,
    i % 5 === 2 || i % 5 === 4 ? 1 : 0.86,
  );
  const color = [AMBER, VIOLET, WHITE, BLUE, VIOLET][i % 5];
  light(x, 2.8, z + (z > 0 ? -1.8 : 1.8), color, 40, 11);
  decal(
    'targ_floor_stall_marks',
    x,
    z + (z > 0 ? -1.7 : 1.7),
    3.6,
    1.8,
    0,
    0.7,
  );
}
crates(263, 6.4);
crates(264.3, 6.1);
cover('city_dumpster', 279, 11.5);
cover('city_generator', 287, -11.6);
cover('city_highway_barrier', 296, -2.4);
cover('city_barrier', 270, 2.2, true);
crates(306, 2.8, 'trm_pallet_wrapped');
crates(307.3, 2.6, 'trm_pallet_wrapped');
{
  const n = { face: 14, into: -1 },
    s = { face: -14, into: 1 };
  against('city_vending', n, 251.6);
  against('kz_vending', n, 252.8);
  against('mtr_kiosk_food', s, 279.6);
  against('kz_barrels', s, 266);
  against('kz_produce_crates', n, 262.4);
  against('kz_produce_crates', s, 293);
  against('kz_cargo_bike', n, 289.4);
  against('pst_arcade', s, 251.4);
  against('pst_arcade', s, 252.4);
  against('city_trash_bags', n, 294, { solid: false });
}
for (const [x, z, yaw] of [
  [264.4, -9.8, 0.3],
  [281, 9.6, -0.2],
  [295.4, 10.4, 0.5],
]) {
  stand('kz_bar_table', x, z, yaw);
  for (const a of [0.4, 2.5, 4.6])
    put('kz_crate_seat', x + Math.cos(a) * 0.95, 0, z + Math.sin(a) * 0.95, a);
}
put('city_traffic_cone', 252, 0, 3.2);
put('city_traffic_cone', 252, 0, -3.2);
for (let x = 256; x <= 312; x += 8) {
  box(x, 8.56, 0, 0.05, 0.05, 17.3, 'metal');
  garland(x, -8.6, 0, 8.58);
  garland(x, 0, 8.6, 8.58);
  light(x, 6.6, 0, x % 16 === 0 ? AMBER : WHITE, 96, 19);
}
for (const x of [263, 277, 291, 305])
  for (const s of [-1, 1]) {
    put('wh_ceiling_lamp', x, TH - 0.52, s * 11);
    light(x, 6.6, s * 10.6, (x + s) % 4 === 0 ? VIOLET : BLUE, 60, 17);
  }
for (const [x, z] of [
  [256, 1],
  [272, -2],
  [288, 2],
  [302, 0.4],
])
  decal(D.next(['puddle2', 'puddle1']), x, z, 5, 2.5, x % 3, 0.85);
decal('oil_stain', 302, -4, 2.5, 2.5);
decal('tire_marks', 278, 1, 6, 2.5, 0, 0.8);
for (const x of [262, 280, 299, 311])
  decal('floor_arrow', x, 0, 2.6, 2.6, -HALF_PI, 0.9);
decal('crack_floor', 284, -3, 3, 3, 0, 0.7);
for (const [x, z] of [
  [266.4, 9],
  [292, -9.6],
])
  put('kz_floor_cables', x, 0.004, z, x % 3);
fx('steam', 270, 0, -11, 3);
fx('steam', 294, 0, 11, 3);
fx('drip', 262, 8.8, 4, 4);
fx('drip', 290, 8.8, -4, 4);
fx('sparks', 304, 3, -11, 1);
// Winda towarowa: peron, szyb i brama zjazdowa (blokada ochrony przed nią).
floor(316, 332, -8, 8, 'steel_grating');
const pipes = flush('fus_wall_pipe_manifold', 4.05, 3.7);
for (const s of [-1, 1]) {
  street(
    316,
    332,
    s * 8,
    -s,
    [
      flush('trm_control_cabinet', 1.26, 2.6),
      pipes,
      flush('brk_kit_wall', 3.24, 2.4),
      flush('trm_control_cabinet', 1.26, 2.6),
    ],
    {
      pier: 'overpass_concrete',
      upper: 'overpass_concrete',
      top: 5,
      high: 7,
      depth: 0.75,
    },
  );
  span(315.2, 316, 0, 14, s < 0 ? -16 : 9, s < 0 ? -9 : 16, 'run10_brick');
}
solid(332, 333, 0, 11, -9, 9);
{
  const f = D.wall({
    axis: 'z',
    face: 332,
    into: -1,
    from: -8,
    to: 8,
    top: 7,
    bays: [pipes, flush('bw_freight_lift_frame', 6.1, 5.1, {}, 1.2), pipes],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    collision: false,
    depth: 0.75,
  });
  f.sign('neon', 'arrow', 0, 5.7, 2.8, 1.1, GREEN, 0.1);
  f.sign('neon', 'targ_sign_winda', -5.4, 5.2, 3.2, 1.1, BLUE, 0.1);
}
span(316, 332, 7, 8, -8, 8, 'overpass_concrete');
{
  const f = crossWall(316.4, 9, 11, {
    gap: 5,
    clear: 4.6,
    faces: [
      {
        pier: 'overpass_concrete',
        bays: [bare(3, 4, (g, u) => poster(g, 'trm_hazard_sign', u, 2.2, 1.5))],
      },
      { pier: 'overpass_concrete', half: 8, top: 7, bays: [] },
    ],
  });
  f.sign('neon', 'targ_sign_winda', 0, 6.4, 5.6, 2, WHITE, 0.12);
}
gate(
  'gate-winda',
  316.4,
  4.6,
  10.4,
  encounter('blokada-windy'),
  roller('trm_shutter', 1.16, [-2.6, 2.6]),
);
for (const s of [-1, 1]) {
  solid(324, 326, 0, 7, s < 0 ? -4.4 : 3.8, s < 0 ? -3.8 : 4.4);
  box(325, 0.2, s * 4, 2, 0.4, 0.8, 'hazard_stripes_worn');
  box(325, 3.5, s * 4, 1.2, 7, 0.4, 'run31_graphite');
  box(324.36, 3.6, s * 4, 0.06, 6, 0.12, 'light_white');
}
span(324, 326, 6.6, 7, -4, 4, 'run31_graphite');
put('trm_led_bar_green', 323.8, 6.6, 0, -HALF_PI, 1.7);
for (const [x, z, color, power] of [
  [320, 0, WHITE, 60],
  [329, 0, WHITE, 60],
]) {
  put('wh_ceiling_lamp', x, 6.48, z, HALF_PI);
  light(x, 6, z, color, power, 16);
}
light(325, 2.6, 0, GREEN, 34, 10);
for (const s of [-1, 1]) {
  light(319, 4.4, s * 5.5, AMBER, 34, 11, { pattern: 'pulse', periodS: 1.4 });
  light(313, 3.6, s * 5.4, AMBER, 44, 13);
}
crates(320, 6.6, 'run32_crate');
crates(321.3, 6.4, 'run32_crate');
cover('city_generator', 321, -6.6);
decal('floor_hazard', 325, 0, 2, 7.4, 0, 0.7);
decal('floor_arrow', 320, 0, 2.6, 2.6, -HALF_PI, 0.9);
level.rainShelters.push({ position: v(324, 5), size: v(16, 10, 18) });

// ================================================================ logika poziomu
level.sections.push(
  {
    id: 'bulwar',
    name: 'Bulwar i zaplecze budki z makaronem',
    zone: zone(33, 66, 30),
  },
  { id: 'estakada', name: 'Pomost za przychodnią', zone: zone(92, 52, 14) },
  { id: 'przychodnia', name: 'Przychodnia Helixy', zone: zone(162, 88, 28) },
  { id: 'serwerownia', name: 'Serwerownia rejestrów', zone: zone(227, 42, 20) },
  { id: 'targ', name: 'Nocny targ i winda towarowa', zone: zone(290, 84, 32) },
);
// Hala i magazyn: ciche patrole do pierwszego wykrycia, potem wspólny alarm przychodni.
const patrol = (enemy, ...at) => ({
  enemy,
  points: at.map(([x, z]) => v(x, 0, z)),
  mode: 'pingpong',
  waitS: 0.8,
});
level.encounters.push(
  {
    id: 'cisza-hala',
    zone: zone(145, 54, 28),
    wave: 'm07CiszaHala',
    spawnPoints: points([
      [166, 4],
      [160, 8.8],
      [165.5, 4.8],
    ]),
    stealth: {
      alarmGroup: 'przychodnia',
      patrols: [
        patrol('assaulter', [166, 4], [166, 1], [136, 1]),
        patrol('gunner', [160, 8.8], [136, 8.8]),
        patrol('drone', [165.5, 4.8]),
      ],
    },
  },
  {
    id: 'cisza-magazyn',
    zone: zone(187, 38, 28),
    wave: 'm07CiszaMagazyn',
    spawnPoints: points([
      [193, 7.2],
      [201, -7.2],
    ]),
    stealth: {
      alarmGroup: 'przychodnia',
      patrols: [
        patrol('gunner', [193, 7.2], [178, 7.2]),
        patrol('assaulter', [201, -7.2]),
      ],
    },
  },
  {
    id: 'alarm-hala',
    zone: zone(183, 130, 28),
    wave: 'm07Hala',
    spawnPoints: points([
      [163, -9],
      [163, 9],
      [167, -5],
      [167, 5],
    ]),
    after: alarm('przychodnia'),
  },
  {
    id: 'wieza-magazynu',
    zone: zone(210, 76, 28),
    wave: 'm07Magazyn',
    spawnPoints: points([
      [184, 7.8],
      [196, -3.2],
      [184, -7.2],
    ]),
    after: alarm('przychodnia'),
  },
  {
    id: 'czujnik-serwera',
    zone: zone(241, 14, 18),
    wave: 'm07Serwer',
    spawnPoints: points([
      [224, -1.5],
      [224, 1.5],
      [218, 0],
    ]),
    reinforcementFor: 'serwer:0',
  },
  {
    id: 'alarm-serwerownia',
    zone: { kind: 'box', position: v(240, 2), size: v(16, 8, 16) },
    wave: 'm07Alarm',
    spawnPoints: points([
      [222, -1.5],
      [222, 1.5],
      [227, 0],
    ]),
    after: objective('serwer'),
  },
  {
    id: 'poscig-targ-1',
    zone: { kind: 'box', position: v(264, 2), size: v(18, 8, 30) },
    wave: 'm07Poscig1',
    spawnPoints: points([
      [279, -2],
      [281, 3],
      [284, 0],
      [277, -9],
    ]),
    after: objective('serwer'),
  },
  {
    id: 'poscig-targ-2',
    zone: { kind: 'box', position: v(288, 2), size: v(20, 8, 30) },
    wave: 'm07Poscig2',
    spawnPoints: points([
      [302, -2],
      [303, 3],
      [305, -10.5],
      [298, 9],
    ]),
    after: encounter('poscig-targ-1'),
  },
  {
    id: 'blokada-windy',
    zone: { kind: 'box', position: v(307, 2), size: v(18, 8, 30) },
    wave: 'm07Blokada',
    spawnPoints: points([
      [312, -6],
      [312, 6],
      [314, 0],
      [311, 11],
    ]),
    after: encounter('poscig-targ-2'),
  },
);
for (const item of level.encounters)
  level.spawnPoints.push(...item.spawnPoints);
// Rolety przy wejściu do hali opadają na czas alarmu: wycofanie jest niemożliwe.
gate(
  'gate-rolety',
  126.2,
  5,
  24,
  objective('krata'),
  roller('trm_shutter', 1.07, [-9.6, -4.8, 0, 4.8, 9.6]),
  { closedDuring: 'alarm-hala' },
);
span(125.8, 126.6, 4.6, 5, -12, 12, 'run31_graphite');
span(125.78, 126.62, 4.54, 4.62, -12, 12, 'hazard');

for (const [id, x, after, width = 28] of [
  ['start', 5],
  ['ulica', 22],
  ['kuchnia', 50, undefined, 14],
  ['pomost', 72, objective('krata'), 8],
  ['hala', 122],
  ['magazyn', 176],
  ['serwerownia', 210, objective('kapsula'), 8],
  ['targ', 254, objective('serwer')],
  ['winda', 322, encounter('blokada-windy'), 16],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: -90,
    zone: zone(x, 6, width),
    ...(after ? { after } : {}),
  });

groundDecals(level);
writeFileSync(
  `src/data/levels/${ID}.json`,
  JSON.stringify(level, null, 2) + '\n',
);
if (!LEVEL_ONLY)
  for (const [id, groups, maxAlive] of [
    [
      'm07Hala',
      [
        ['shielder', 1],
        ['gunner', 2],
      ],
      6,
    ],
    [
      'm07Magazyn',
      [
        ['turret', 1],
        ['drone', 1],
      ],
      4,
    ],
    [
      'm07Serwer',
      [
        ['assaulter', 2],
        ['gunner', 1],
      ],
      5,
    ],
    [
      'm07Alarm',
      [
        ['shielder', 1],
        ['assaulter', 2],
        ['gunner', 1],
      ],
      6,
    ],
    [
      'm07Poscig1',
      [
        ['assaulter', 2],
        ['drone', 2],
      ],
      6,
    ],
    [
      'm07Poscig2',
      [
        ['shielder', 1],
        ['gunner', 2],
        ['hacker', 1],
      ],
      6,
    ],
    [
      'm07Blokada',
      [
        ['shielder', 2],
        ['gunner', 1],
        ['turret', 1],
      ],
      6,
    ],
  ]) {
    const wave = JSON.parse(
      readFileSync('src/data/waves/missionPatrol.json', 'utf8'),
    );
    Object.assign(wave, {
      id,
      maxAlive,
      waves: [
        {
          spawnIntervalS: 0.5,
          groups: groups.map(([enemy, count]) => ({ enemy, count })),
        },
      ],
    });
    writeFileSync(
      `src/data/waves/${id}.json`,
      JSON.stringify(wave, null, 2) + '\n',
    );
  }
console.log(
  'bloki',
  level.blocks.length,
  'dekor',
  level.decor.length,
  'światła',
  level.lights.length,
);
