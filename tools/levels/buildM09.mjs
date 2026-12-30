// M09 „Brat”: node tools/levels/buildM09.mjs (z katalogu repo); `--data` zapisuje też fale.
import { readFileSync, writeFileSync } from 'node:fs';
import {
  boundsOf,
  dresser,
  groundDecals,
  LEVEL_ONLY,
  pile,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';

const v = (x, y = 0, z = 0) => ({ x, y, z });
const zone = (x, length, width = 36) => ({
  kind: 'box',
  position: v(x, 2),
  size: v(length, 8, width),
});
const encounter = (id) => ({ kind: 'encounter', id });
const objective = (id) => ({ kind: 'objective', id });
const level = {
  id: 'm09-brat',
  name: 'Bulwar — pokaz Akordu',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'bulwarBackstreets',
  ambience: [
    { kind: 'wind', position: { x: 24, y: 2, z: 2 }, radiusM: 25 },
    { kind: 'radio', position: { x: 72, y: 2, z: -3 }, radiusM: 20 },
    { kind: 'crowd', position: { x: 118, y: 2, z: 4 }, radiusM: 32 },
  ],
  playerSpawn: v(5),
  maxAlive: 12,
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
  encounters: [],
  gates: [],
  checkpoints: [],
  allies: [{ id: 'nadia', spawn: v(4, 0, -2) }],
  objectiveOrder: ['tymon', 'opaska', 'brama', 'exit'],
  objectivePositions: {
    tymon: v(166),
    opaska: v(166),
    brama: v(216),
    exit: v(238),
  },
};
const D = dresser(level);
const { box, hull, put, light, decal, against } = D;
const GREEN = '#6dff4a',
  WHITE = '#fff1d6',
  AMBER = '#ffae1a',
  BLUE = '#3d7bff',
  VIOLET = '#8a5cff';
const HALF_PI = Math.PI / 2;
const TOP = 12;

// ---------- Układ: pięć odcinków, kolizja ścian bez zmian (12 m, na kładkach 1,3 m i niewidzialna osłona).
const SECTIONS = [
  ['kladki', 'Zabezpieczone kładki Bulwaru', 0, 48, 5, 'paving'],
  ['kontrola', 'Kontrola dostępu', 48, 96, 9, 'mall_stone_floor'],
  ['pokaz', 'Plac z hologramami', 96, 140, 14, 'med_atrium_terrazzo'],
  ['pojedynek', 'Tymon — pole demonstracyjne', 140, 192, 16, 'trm_floor_epoxy'],
  ['rampa', 'Północna brama załadunkowa', 192, 248, 12, 'brk_floor_epoxy'],
];
for (const [id, name, from, to, half, floor] of SECTIONS) {
  level.sections.push({
    id,
    name,
    zone: zone((from + to) / 2, to - from, half * 2),
  });
  for (let x = from; x < to; x += 4)
    if (id === 'kladki') {
      box(x + 2, -0.5, 0, 4, 1, 7.2, floor);
      for (const s of [-1, 1])
        box(x + 2, -0.5, s * 4.3, 4, 1, 1.4, 'steel_grating');
    } else box(x + 2, -0.5, 0, 4, 1, half * 2, floor);
}
const halfAt = (x) => SECTIONS.find(([, , , to]) => x < to)?.[4] ?? 12;

// ---------- Przęsła parteru: salony i apteki zamknięte na czas pokazu.
const ADS = [
  'targ_ee_pokaz',
  'mtr_ad_helixa',
  'med_poster_akord_free',
  'mtr_ad_puls',
  'med_poster_helixa_care',
  'targ_screen_show',
];
const adFolder = (name) =>
  /^(targ_|med_poster)/.test(name) ? 'decals' : 'posters';
const poster = (f, name, u, y, h) =>
  f.poster(name, u, y, h, 0.014, adFolder(name));
const lampOver = (f, u, y, color = WHITE, power = 16) =>
  f.lamp(
    color === AMBER ? 'kz_lamp_amber' : 'kz_lamp_white',
    u,
    y,
    0.95,
    color,
    power,
    12,
    { dy: -0.25 },
  );
const module = (model, w = 3, h = 3.6) => ({
  w: w + 0.02,
  h,
  back: 'metal',
  items: [{ model }],
});
/** Pełny mur z tym, co na nim wisi. */
const bare = (w, h, on) => ({ w, h, depth: 0.01, items: [], on });
/** Salon za witryną: rama, w głębi towar i świetlówka. */
const salon = (goods, sign, tint, back = 'off_wood_slat_wall') => ({
  w: 6.04,
  h: 4.6,
  back,
  depth: 1.5,
  items: [
    { model: 'mall_storefront', out: -0.3 },
    ...goods.map(([model, u, y = 0, k = 1]) => ({
      model,
      u,
      y,
      out: -1.47 - boundsOf(model).min[2] * k,
      scale: k,
    })),
  ],
  on(f, u) {
    f.slab(u - 2, u + 2, 0.02, 0.12, -0.35, -1.45, 'trim');
    f.mount('trm_led_bar_amber', u, 3.05, -0.75, 0.9);
    const [x, y, z] = f.at(u, 2.7, 0.5);
    light(x, y, z, WHITE, 20, 11);
    if (sign) f.sign('neon', sign, u, 4.08, 2.6, 0.86, tint, 0.27);
  },
});
const KUROGANE = salon(
  [
    ['mall_kurogane_display', -0.9],
    ['mall_mannequin', 1.5],
  ],
  'mall_kurogane',
  '#ffffff',
);
const HELIXA = salon(
  [
    ['bw_implant_showcase', -1.4],
    ['bw_regen_pod', 0.1],
    ['bw_implant_showcase', 1.5],
  ],
  'implants',
  BLUE,
  'med_wall_panel',
);
const APTEKA = salon(
  [
    ['bw_pharmacy_dispenser', -0.9],
    ['bw_sample_fridge', 1.1],
  ],
  'med_sign_apteka',
  GREEN,
  'med_wall_panel',
);
const entry = (color = WHITE) => ({
  w: 1.7,
  h: 2.6,
  back: 'metal',
  items: [{ model: 'city_door', scale: 1.04, flush: true }],
  on: (f, u) => lampOver(f, u, 3.1, color),
});
const flute = module('run31_ext_flute', 3, 4);
const louvre = module('run31_ext_louvre', 3, 4);
const garden = {
  ...module('run4_wall_green', 3.1, 3.2),
  on: (f, u) => lampOver(f, u, 3.6, WHITE, 12),
};
const adWall = (w = 3.4) =>
  bare(w, 4, (f, u) => {
    poster(f, D.next(ADS), u - w / 4.2, 1.95, 1.9);
    poster(f, D.next(ADS), u + w / 4.2, 1.95, 1.9);
    lampOver(f, u, 3.35, WHITE, 14);
  });
const shutter = (model, color = AMBER) => ({
  w: 4.6,
  h: 5.1,
  back: 'metal',
  items: [{ model, flush: true }],
  on(f, u) {
    lampOver(f, u, 5.45, color, 17);
    f.paint('leak_streak', u + 1.7, 6.7, 0.9, 2.2, 0.5);
  },
});
/** Parter z przęseł, gzyms i piętra z oknami do 12 m. */
const street = (from, to, half, s, bays, options = {}) => {
  const { top = 4.75, pier = 'run31_ivory', upper = 'facade' } = options;
  const f = D.wall({
    face: s * half,
    into: -s,
    from,
    to,
    top,
    bays,
    pier,
    upper: pier,
    back: 'metal',
    depth: 1.5,
    collision: false,
    group: 1,
    pierMin: 0.3,
    ...options.wall,
  });
  hull((from + to) / 2, TOP / 2, s * (half + 1), to - from, TOP, 2);
  f.slab(from, to, top, TOP, 0, -1.9, upper);
  f.slab(from + 0.05, to - 0.05, top - 0.1, top + 0.18, 0.18, 0, 'trim');
  return f;
};
/** Podświetlany baner reklamowy na piętrze elewacji. */
const billboard = (f, texture, u, y, h, w = h * 2) => {
  f.slab(
    u - w / 2 - 0.12,
    u + w / 2 + 0.12,
    y - h / 2 - 0.12,
    y + h / 2 + 0.12,
    0.14,
    0,
    'metal',
  );
  f.poster(texture, u, y, h, 0.16);
  const [x, ly, z] = f.at(u, y - h / 2 + 0.3, 1.6);
  light(x, ly, z, WHITE, 18, 9, { groundGlow: false });
};

// ---------- 1. Kładki: szklane balustrady, rynna z zielenią i reklamami, pod spodem trasa kolejki.
for (const s of [-1, 1]) {
  hull(24, 0.65, s * 6, 48, 1.3, 2);
  hull(24, 5.65, s * 6, 48, 8.7, 2);
  box(24, -0.62, s * 6, 48, 0.76, 2, 'overpass_concrete');
  box(24, -0.18, s * 6.93, 48, 0.36, 0.14, 'trim');
  for (let x = 2; x < 48; x += 4) put('bw_glass_balustrade', x, 0, s * 5.1);
  const f = D.frame({ face: s * 5.3, into: -s });
  for (const x of s < 0 ? [6, 22, 36] : [4, 14, 34, 44])
    put('mall_planter', x, -0.24, s * 6.05);
  for (const x of s < 0 ? [11.5, 29.5, 42.5] : [9, 19.5, 39.5]) {
    f.slab(x - 1.05, x + 1.05, -0.24, 3.75, -0.95, -1.15, 'metal');
    const ad = D.next(ADS);
    f.poster(ad, x, 2.35, 2.5, -0.93, adFolder(ad));
    f.slab(x - 1.05, x + 1.05, 3.75, 3.87, -0.6, -1.2, 'light_white');
    const [lx, ly, lz] = f.at(x, 3, 0.3);
    light(lx, ly, lz, WHITE, 15, 9);
  }
  for (const x of [8, 24, 40]) {
    put(
      'city_street_lamp',
      x + (s > 0 ? 7 : 0),
      -0.24,
      s * 5.75,
      s > 0 ? Math.PI : 0,
    );
    light(x + (s > 0 ? 7 : 0), 4.3, s * 4.6, WHITE, 42, 19);
  }
}
for (const x of [8, 40]) {
  for (const s of [-1, 1])
    box(x, -4.9, s * 4, 1.2, 7.8, 1.2, 'overpass_concrete');
  box(x, -1.35, 0, 1.4, 0.7, 12.6, 'overpass_concrete');
}
box(24, -9.2, 0, 96, 0.4, 120, 'asphalt');
// Trasa kolejki przecina bulwar pod kładką; skład stoi, bo strefę zamknięto.
box(19, -6.6, 0, 5.4, 0.8, 110, 'overpass_concrete');
for (const z of [-42, -20, 20, 42])
  box(19, -8.2, z, 1.8, 2.6, 1.8, 'overpass_concrete');
for (let z = -48; z <= 48; z += 12)
  put('rail_track_straight', 19, -6.2, z, HALF_PI);
put('rail_maglev_car', 19, -5.6, 23, HALF_PI);
put('rail_maglev_head', 19, -5.6, -24, HALF_PI);
for (const z of [-15, 15])
  light(16, -2.6, z, WHITE, 20, 14, { groundGlow: false });
// Kamienice niższego miasta: dachy na wysokości kładki, szyldy i życie za oknami.
for (const [x, z, w, d, top, roof, sign, tint] of [
  [6, -17, 14, 9, 5.4, 'city_roof_water_tank', 'hotel', AMBER],
  [34, -19, 18, 11, 8.6, 'city_roof_hvac_unit', 'karaoke', VIOLET],
  [5, 18, 13, 9, 8, 'city_satellite_cluster', 'noodles', AMBER],
  [35, 19, 19, 11, 6, 'city_roof_hvac_unit', 'cat_cafe', BLUE],
  [58, -22, 16, 14, 15, 'city_roof_water_tank'],
  [58, 22, 16, 14, 13, 'city_roof_hvac_unit'],
]) {
  const s = Math.sign(z);
  box(x, (top - 9) / 2, z, w, top + 9, d, 'facade');
  box(x, top + 0.2, z, w + 0.3, 0.4, d + 0.3, 'trim');
  put(roof, x - 2, top + 0.4, z);
  put('city_antenna', x + w / 2 - 1.4, top + 0.4, z - s * 2);
  if (sign) {
    const f = D.frame({ face: z - (s * d) / 2, into: -s });
    f.sign('neon', sign, x + 1, top - 1.5, 5, 2, tint, 0.12);
    f.mount('city_fire_escape', x - w / 2 + 2.4, top - 5.4, 0);
  }
}
// Bramownica z napisem pokazu: pierwszy znak, dokąd idziemy.
put('city_highway_sign_gantry', 31, 0, 0, -HALF_PI);
{
  const f = D.frame({ axis: 'z', face: 30.9, into: -1 });
  f.sign('neon', 'targ_sign_scena', 0, 8.25, 5.6, 2.8, WHITE);
}
decal('floor_stop', 45, 0, 2.6, 1.3, -HALF_PI, 0.9);
D.cover(
  24,
  3,
  6,
  2.591,
  2.438,
  pile(
    ['dc_flight_case', -1.6, -0.62],
    ['dc_flight_case', 1.02, -0.62],
    ['dc_flight_case', -1.6, 0.52, Math.PI],
    ['dc_flight_case', 1.02, 0.52, Math.PI],
    ['dc_flight_case', -1.5, -0.55, 0, 1.3],
    ['dc_flight_case', 1.1, -0.5, 0.03, 1.3],
    ['dc_flight_case', -1.45, 0.5, Math.PI, 1.3],
    ['trm_crate_bio', 1.3, 0.55, 0.05, 1.3],
    ['trm_crate_bio', 2.62, -0.1, HALF_PI],
  ),
);

// ---------- 2. Kontrola dostępu: salony po obu stronach, posterunek przy ścianach.
{
  const north = street(48, 96, 9, -1, [
    adWall(),
    KUROGANE,
    entry(),
    flute,
    garden,
    HELIXA,
    louvre,
    entry(AMBER),
    flute,
    KUROGANE,
  ]);
  const south = street(48, 96, 9, 1, [
    louvre,
    entry(AMBER),
    APTEKA,
    flute,
    adWall(),
    KUROGANE,
    garden,
    entry(),
    HELIXA,
    flute,
  ]);
  billboard(north, 'mtr_ad_kurogane', 62, 7.9, 3.6);
  billboard(south, 'mtr_ad_kurogane', 84, 7.9, 3.6);
  billboard(south, 'mtr_ad_atrium', 64, 7.9, 3.2);
}

// ---------- 3. Plac pokazu: scena z kamertonem, gabloty implantów, dwa maszty hologramów.
{
  const north = street(96, 140, 14, -1, [
    HELIXA,
    flute,
    entry(),
    KUROGANE,
    garden,
    flute,
    louvre,
    flute,
    adWall(),
  ]);
  const south = street(96, 140, 14, 1, [
    flute,
    KUROGANE,
    garden,
    entry(),
    flute,
    HELIXA,
    louvre,
    KUROGANE,
    entry(AMBER),
    flute,
  ]);
  billboard(north, 'mtr_ad_kurogane', 106, 8.3, 4.4);
  billboard(south, 'mtr_ad_kurogane', 131, 8.3, 4.4);
  billboard(south, 'mtr_ad_nereida', 104, 8.3, 4.6, 3.2);
}

// ---------- 4. Pole demonstracyjne: pancerne płyty i okna sterowni, nad południem galeria nabywców.
const plate = { ...module('fus_shield_wall_panel', 4, 4.8) };
const control = {
  w: 5.04,
  h: 4.45,
  back: 'metal',
  items: [{ model: 'fus_control_window_wall', flush: true }],
  on(f, u) {
    f.mount('fus_telemetry_screen_wall', u, 1.5, -0.62, 0.8);
  },
};
const rack = {
  w: 2.5,
  h: 2.4,
  back: 'metal',
  items: [{ model: 'lab_prototype_weapon_rack', flush: true }],
  on: (f, u) => lampOver(f, u, 3, WHITE, 14),
};
const RANGE = { top: 5, pier: 'run31_graphite', wall: { depth: 0.9 } };
{
  const north = street(
    140,
    192,
    16,
    -1,
    [
      plate,
      control,
      plate,
      rack,
      plate,
      entry(AMBER),
      control,
      plate,
      rack,
      control,
      plate,
    ],
    RANGE,
  );
  street(
    140,
    192,
    16,
    1,
    [
      plate,
      rack,
      shutter('trm_shutter'),
      plate,
      entry(),
      plate,
      rack,
      shutter('kz_gate_shutter'),
      plate,
      plate,
    ],
    { ...RANGE, top: 5.6 },
  );
  billboard(north, 'mtr_ad_kurogane', 166, 8.7, 5);
  north.sign('neon', 'targ_sign_scena', 150, 8.4, 6, 3, WHITE);
  north.sign('neon', 'targ_sign_scena', 182, 8.4, 6, 3, WHITE);
  north.sign('neon', 'arrow', 187, 3.6, 2.6, 1.05, GREEN);
}

// ---------- 5. Rampa: doki przeładunkowe pod wiatą.
{
  const pipes = {
    ...module('fus_wall_pipe_manifold', 4, 3.65),
  };
  const DOCK = { top: 6.6, pier: 'overpass_concrete' };
  street(
    192,
    248,
    12,
    -1,
    [
      shutter('trm_shutter'),
      pipes,
      shutter('kz_gate_shutter', WHITE),
      entry(AMBER),
      shutter('trm_shutter'),
      adWall(),
    ],
    DOCK,
  );
  street(
    192,
    248,
    12,
    1,
    [
      entry(WHITE),
      shutter('kz_gate_shutter'),
      adWall(),
      shutter('trm_shutter', WHITE),
      pipes,
      shutter('kz_gate_shutter'),
    ],
    DOCK,
  );
}

// ---------- Czoła: za plecami zamknięte zejście z estakady, na końcu brama serwisowa.
hull(-0.5, 5, 0, 1, 10, 14);
{
  const f = D.wall({
    axis: 'z',
    face: 0,
    into: 1,
    from: -7,
    to: 7,
    top: 5.2,
    bays: [
      flute,
      {
        w: 5.02,
        h: 5,
        back: 'metal',
        items: [{ model: 'ab_shutter_door_closed', flush: true }],
      },
      louvre,
    ],
    pier: 'run31_ivory',
    upper: 'run31_ivory',
    collision: false,
    depth: 0.6,
  });
  f.slab(-7, 7, 5.2, 10, 0, -1, 'facade');
  f.slab(-7, 7, 5.05, 5.35, 0.16, 0, 'trim');
}
hull(248.5, 5, 0, 1, 10, 28);
{
  const f = D.wall({
    axis: 'z',
    face: 248,
    into: -1,
    from: -12,
    to: 12,
    top: 6.6,
    bays: [
      shutter('trm_shutter'),
      {
        w: 6.1,
        h: 6.4,
        back: 'metal',
        items: [{ model: 'trm_shutter_open', scale: 1.33, flush: true }],
      },
      shutter('trm_shutter'),
    ],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    collision: false,
    depth: 0.9,
  });
  f.slab(-14, 14, 6.6, 10, 0, -1.2, 'facade');
}

// ---------- Przegrody między odcinkami. Kolizja jak dotąd: 12 m, przejazd 6 × 5 m.
const PLATES = { pier: 'run31_graphite', upper: 'run31_graphite', top: 7.4 };
const IVORY = { pier: 'run31_ivory', upper: 'run31_ivory', top: 7.4 };
const CONCRETE = {
  pier: 'overpass_concrete',
  upper: 'overpass_concrete',
  top: 8.4,
};
const roller = (model, scale) => ({ models: [[model, scale]], open: 'roll' });
// Krata ma skrzydło tylko w jednej połowie, więc drugą zamyka ta sama krata odwrócona.
const bars = {
  models: [
    ['res_holding_cage_bars', 1.5],
    ['res_holding_cage_bars', 1.5, 0, 1],
  ],
  open: 'lift',
};
function gate(id, x, after, { front, back, look, sign, tint = WHITE, extra }) {
  const f = D.bulkhead({
    x,
    halves: [halfAt(x - 1), halfAt(x)],
    faces: [front, back],
  });
  if (sign) f.sign('neon', sign[0], 0, 6.35, sign[1], sign[2], tint, 0.08);
  D.gate(
    `gate-${id}`,
    {
      position: v(x, 2.5, 0),
      size: v(1, 5, 6),
      material: 'hazard',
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
}
const wide = (texture, h = 1.9) =>
  bare(2.6, 4, (f, u) => {
    poster(f, texture, u, 2, h);
    lampOver(f, u, 3.4, WHITE, 12);
  });
gate('kladki', 48, encounter('kordon'), {
  front: { ...IVORY, bays: [] },
  back: { ...IVORY, bays: [flute, wide('mtr_ad_helixa')] },
  look: bars,
  sign: ['stn_sign_kontrola', 4.6, 2.2],
  tint: '#ffffff',
});
gate('kontrola', 96, encounter('kontrola'), {
  front: { ...IVORY, bays: [wide('targ_ee_pokaz', 2.2), flute] },
  back: { ...IVORY, bays: [flute, garden, flute] },
  look: roller('trm_shutter', 1.33),
  sign: ['targ_sign_scena', 4.4, 2.2],
});
gate('arena', 140, encounter('oslona'), {
  front: { ...PLATES, bays: [plate, wide('targ_screen_show', 2.2), plate] },
  back: { ...PLATES, bays: [plate, plate, plate] },
  look: roller('kz_gate_shutter', 1.33),
  sign: ['off_kurogane_hq', 4.4, 2.2],
  tint: '#ffffff',
  extra: { closedDuring: 'tymon' },
});
gate('rampa', 192, objective('opaska'), {
  front: { ...CONCRETE, bays: [plate, plate, plate] },
  back: { ...CONCRETE, bays: [wide('mtr_ad_puls'), adWall()] },
  look: roller('ab_shutter_door_closed', 1.2),
  sign: ['targ_sign_dostawy', 4.4, 2.2],
});
gate('transport', 234, objective('brama'), {
  front: { ...CONCRETE, top: 6.98, bays: [wide('mtr_ad_helixa'), adWall()] },
  back: { ...CONCRETE, top: 6.98, bays: [adWall()] },
  look: bars,
});

// ---------- Osłony: kontenery stoją tam, gdzie stały, obok nich te same skrzynie.
const container = (x, z, color) =>
  level.blocks.push({
    position: v(x, 1.2955, z),
    size: v(6, 2.591, 2.438),
    material: `container_${color}`,
    model: `port_container_20_${color}`,
  });
for (const [x, z, color] of [
  [66, -5],
  [80, 5, 'navy'],
  [110, -7, 'graphite'],
  [126, 7, 'navy'],
  [153, -7, 'ochre'],
  [177, 7, 'graphite'],
  [207, -8, 'navy'],
  [228, 8, 'ochre'],
  [24, 3],
]) {
  if (color) {
    container(x, z, color);
    // Makiety osłon testowych: obrys na posadzce i znak wystawcy na boku.
    const f = D.frame({ face: z - Math.sign(z) * 1.219, into: -Math.sign(z) });
    f.poster('trm_kurogane_stencil', x + 0.4, 1.35, 1.1, 0.06);
    if (x < 192) D.outline(x, z, 7, 3.4);
  } else if (x === 66)
    D.cover(x, z, 6, 2.591, 2.438, pile(['build_site_office']));
  level.blocks.push({
    position: v(x + 4, 0.795, z),
    size: v(1.212, 1.59, 1.256),
    material: 'metal',
    model: 'city_crates',
  });
}

// ---------- Kontrola: budki oświetleniowców za szkłem, posterunek i kolejka gości.
for (const s of [-1, 1]) {
  hull(88.5, 1.5, s * 7, 7, 3, 3);
  box(88.5, 0.5, s * 7, 7, 1, 3, 'run31_graphite');
  box(88.5, 1.04, s * 7, 7.06, 0.08, 3.06, 'trim');
  box(88.5, 1.75, s * 5.54, 6.8, 1.34, 0.06, 'glass_clear');
  for (const x of [85.06, 88.5, 91.94])
    box(x, 1.75, s * 5.54, 0.12, 1.4, 0.1, 'metal');
  for (const x of [85.05, 91.95]) box(x, 1.75, s * 7.1, 0.1, 1.4, 2.8, 'metal');
  box(88.5, 1.75, s * 8.4, 6.78, 1.4, 0.2, 'run31_sage');
  box(88.5, 2.72, s * 7, 7.2, 0.5, 3.2, 'run31_graphite');
  put(
    'fus_telemetry_screen_wall',
    88.5,
    1.12,
    s * 8.2,
    s > 0 ? Math.PI : 0,
    0.55,
  );
  put('trm_led_bar_amber', 88.5, 2.36, s * 7, 0);
  light(88.5, 2.2, s * 4.6, AMBER, 20, 11);
  const f = D.frame({ face: s * 5.4, into: -s });
  f.sign('neon', 'stn_sign_kontrola', 88.5, 2.72, 1.6, 0.42, '#ffffff', 0.04);
}
{
  const north = { face: -9, into: 1 },
    south = { face: 9, into: -1 };
  against('bw_stn_screening_booth', south, 55.6);
  against('lab_security_desk', north, 54.6, { gap: 0.9 });
  against('bw_stn_scanner_arch', south, 59.4, { gap: 0.5 });
  against('bw_info_totem', north, 61.4);
  against('mall_planter', south, 66);
  against('mall_promo_stand', north, 73.4);
  against('bw_info_totem', south, 78);
  against('mall_planter', north, 78.6);
}
for (const x of [52.5, 60, 72, 94]) D.line(x, -8.6, x, 8.6);
decal('off_kurogane_floor_crest', 73, 0, 4.6, 4.6, -HALF_PI, 0.9);
decal('floor_stop', 93, 0, 3, 1.5, -HALF_PI, 0.9);

// ---------- Plac: maszty projekcji (kolizja 1 × 1 × 7 m), scena, wystawa, bufet.
for (const s of [-1, 1]) {
  hull(119, 3.5, s * 11, 1, 7, 1);
  box(119, 0.35, s * 11, 1, 0.7, 1, 'run31_ivory');
  box(119, 3.7, s * 11, 0.62, 6, 0.62, 'run31_graphite');
  for (const y of [1.1, 3, 4.9, 6.75])
    box(119, y, s * 11, 0.98, 0.16, 0.98, 'trim');
  for (const c of [-0.4, 0.4])
    for (const d of [-0.4, 0.4])
      box(119 + c, 3.9, s * 11 + d, 0.07, 5.7, 0.07, 'light_white');
  put('city_holo_projector', 119, 6.83, s * 11, 0, 1.5);
  const f = D.frame({ face: s * 11, into: -s });
  f.sign(
    'holo',
    s < 0 ? 'holo_android' : 'holo_implant',
    119,
    10.4,
    3.5,
    7,
    '#ffffff',
    0,
  );
  light(119, 7.4, s * 9.6, s < 0 ? VIOLET : BLUE, 60, 20);
  decal('light_pool', 119, s * 11, 5, 5, 0, 0.5);
}
{
  const north = { face: -14, into: 1 },
    south = { face: 14, into: -1 };
  against('bw_targ_stage', north, 129.4, { solid: false });
  hull(129.4, 0.6, -11.47, 8, 1.2, 5);
  hull(129.4, 3.2, -13.4, 8, 4, 1.1);
  D.stand('bw_kamerton_cradle', 129.4, -11, 0, { y: 1.2 });
  D.frame(north).sign('holo', 'holo_helixa', 129.4, 6.6, 6, 3, '#ffffff', 1.4);
  light(129.4, 4.2, -9.2, VIOLET, 40, 15);
  light(126, 4.6, -8.4, WHITE, 34, 15);
  for (const x of [100, 102.6])
    against('bw_implant_showcase', south, x, { gap: 1 });
  against('bw_targ_implant_chair', south, 105.4, { gap: 0.8 });
  against('bw_resonance_scanner', north, 100.6, { gap: 0.4 });
  against('mall_kiosk', south, 136.2, { gap: 0.1 });
  against('bw_stn_bar_table', south, 132.8, { gap: 0.4 });
  against('bw_info_totem', north, 104.4);
  against('mall_planter', north, 114.6);
  against('mall_planter', south, 114.2);
  against('mall_planter', south, 123.6);
  against('bw_info_totem', south, 128.4);
}
decal('med_floor_helix_logo', 118, 0, 9, 9, -HALF_PI, 0.85);
decal('dc_floor_confetti', 128, -5.4, 4, 3, 0.4, 0.8);
for (const [x, z] of [
  [102, -3],
  [106, 4],
  [134, -4],
])
  decal('puddle2', x, z, 4.6, 2.6, x % 3, 0.8);

// ---------- Pole demonstracyjne: tarcza, reflektory i galeria nabywców (kolizja bez zmian).
D.put('tv_stage_disc', 166, 0.01, 0);
decal('pr_floor_eye', 166, 0, 8.4, 8.4, -HALF_PI, 0.85, { y: 0.05 });
for (const x of [143.5, 188.5]) decal('floor_hazard', x, 0, 1.4, 26, 0, 0.7);
hull(166, 6.25, 14, 44, 0.5, 4);
hull(166, 7.75, 12.1, 44, 2.5, 0.2);
box(166, 6.25, 14, 44, 0.5, 4, 'run31_graphite');
box(166, 6.25, 11.96, 44.1, 0.56, 0.12, 'trim');
box(166, 7.68, 12.1, 43.8, 2.1, 0.06, 'glass_clear');
box(166, 9, 13.9, 44.4, 0.3, 4.4, 'trim');
for (let x = 144; x <= 188; x += 4) box(x, 7.7, 12.1, 0.12, 2.4, 0.18, 'metal');
for (let x = 146; x <= 186; x += 8) {
  box(x, 5.8, 14, 0.4, 0.4, 3.9, 'metal');
  if (x === 186) continue;
  put('wh_ceiling_lamp', x + 4, 5.47, 13.6, 0);
  light(x + 4, 5.2, 13, WHITE, 24, 12);
}
for (const x of [146, 154, 162, 170, 178, 186]) {
  box(x, 3, 12.35, 0.36, 6, 0.36, 'run31_graphite');
  if (x < 186) {
    put('tv_seat_row', x + 4, 6.5, 13.4, Math.PI);
    put('mall_mannequin', x + 2, 6.5, 14.4, Math.PI);
    put('trm_led_bar_violet', x + 4, 8.7, 13.4);
  }
}
for (const x of [154, 166, 178])
  light(x, 7.9, 11.2, VIOLET, 26, 14, { groundGlow: false });
{
  const north = { face: -16, into: 1 },
    south = { face: 16, into: -1 };
  for (const [x, z, yaw] of [
    [145.4, -13.6, 0.8],
    [186.6, -13.6, -0.8],
    [145.6, 10.4, 2.4],
    [186.4, 10.4, -2.4],
  ]) {
    D.stand('tv_spotlight', x, z, yaw);
    light(x + Math.sin(yaw) * 2.4, 3.2, z + Math.cos(yaw) * 2.4, WHITE, 34, 16);
  }
  against('dc_flight_case', south, 149);
  against('dc_flight_case', south, 152);
  against('city_generator', south, 172.4);
  against('trm_control_cabinet', south, 174.8);
  against('kz_target', north, 160);
  against('tv_crane', north, 166.6, { gap: 1.3, turn: HALF_PI });
  against('tv_monitor_cart', north, 171.6, { gap: 0.4 });
  against('dc_flight_case', north, 173.4);
  against('lab_mainframe_console', north, 152.8);
}
// Bursztynowe listwy nad stanowiskami i ślady po poprzednich seriach pokazu.
for (const [x, s] of [
  [148, -1],
  [157, -1],
  [174, -1],
  [184, -1],
  [142.5, 1],
]) {
  D.frame({ face: s * 16, into: -s }).mount('trm_led_bar_amber', x, 5.36, 0.1);
  light(x, 5, s * 14.4, AMBER, 34, 13, { groundGlow: false });
}
for (const [x, z, size] of [
  [156.6, -3.4, 4.4],
  [173.2, 4.6, 5],
  [181, -6.4, 3.8],
  [150.4, 6.6, 3.6],
])
  decal('ab_soot_scorch', x, z, size, size, x, 0.75);
for (const [x, z] of [
  [159.5, 5.4],
  [176, -4.6],
])
  decal('kz_echo_scar', x, z, 3.4, 3.4, x, 0.8);
// Reflektory na przewieszkach: jasne pole, ciemne brzegi.
for (const x of [150, 166, 182]) {
  box(x, 8.06, 0, 0.06, 0.06, 32, 'metal');
  for (const z of [-5, 5]) {
    put('wh_ceiling_lamp', x, 7.55, z, HALF_PI);
    light(x, 7.2, z, WHITE, 76, 21);
  }
}

// ---------- Rampa: wiata na kratownicach, regały palet, furgonetka Miry za szlabanem.
box(224, 7.25, 0, 44, 0.5, 24, 'overpass_concrete');
level.rainShelters.push({ position: v(224, 4), size: v(44, 8, 24) });
for (const x of [204, 212, 220, 230, 244])
  for (const s of [-1, 1]) put('trm_truss', x, 5.42, s * 6.02, HALF_PI, 0.985);
for (const [x, z] of [
  [206, 0],
  [214, -3],
  [214, 4],
  [224, 0],
  [231.5, 0],
  [240.5, 4.6],
  [240.5, -4.6],
]) {
  put('wh_ceiling_lamp', x, 6.47, z, HALF_PI);
  light(x, 6.2, z, WHITE, 54, 18);
}
for (const s of [-1, 1]) put('wh_ceiling_run', 215, 6.3, s * 8.4);
{
  const north = { face: -12, into: 1 },
    south = { face: 12, into: -1 };
  against('city_generator', north, 220, { gap: 0.6 });
  against('trm_control_cabinet', north, 222.4);
  against('run32_pallet', north, 200.2);
  against('trm_crate_secure', south, 198.6);
  against('trm_crate_bio', south, 200.4);
  against('run32_pallet', south, 212.4);
  against('wh_forklift', south, 218.6, { gap: 0.5 });
  against('run32_drums', north, 230.4);
  against('trm_crate_bio', north, 213.6);
  against('run32_pallet', south, 240.4);
  against('run32_pallet', north, 238.6);
}
D.stand('city_barrier', 235.6, 4.4, HALF_PI);
for (const z of [-6.6, 6.6]) D.stand('city_barrier', 236.2, z, HALF_PI);
for (const x of [201, 213])
  for (const s of [-1, 1])
    decal('floor_pallet_bay', x, s * 9.6, 4.4, 3, 0, 0.85);
D.outline(216, 0, 15, 11);
decal('floor_hazard', 216, 0, 6, 6, 0, 0.5);
decal('tire_marks', 200, 2.6, 9, 3, 0.1, 0.8);
decal('tire_marks', 226, -2.6, 9, 3, -0.08, 0.8);
decal('tire_marks', 239, 0.6, 7, 3, 0, 0.8);
decal('oil_stain', 220, 5.4, 3, 3, 0.7, 0.8);
decal('puddle1', 197, -4, 5, 2.8, 0.4, 0.85);
// Furgonetka stoi tyłem do celu wyjścia, z otwartymi drzwiami skrzyni.
put('run32_truck', 241.9, 0, 0, -HALF_PI);
hull(244.9, 1.93, 0, 6, 3.86, 3);
for (const s of [-1, 1]) hull(241.82, 2.2, s * 2.08, 0.2, 3, 1.14);
light(238.6, 2.8, 0, WHITE, 30, 12);
light(237, 3.2, 3.4, AMBER, 16, 9);
D.frame({ axis: 'z', face: 248, into: -1 }).sign(
  'neon',
  'arrow',
  5.6,
  6,
  2.4,
  0.95,
  GREEN,
  0.1,
);

// ---------- Światło ulicy: oprawy na przewieszkach, przy ścianach ciepłe witryny.
for (const [xs, half, power] of [
  [[54, 64, 74, 84, 92], 9, 40],
  [[101, 111, 126, 136], 14, 66],
  [[196], 16, 60],
])
  for (const x of xs) {
    box(x, 7.06, 0, 0.05, 0.05, half * 2, 'metal');
    put('wh_ceiling_lamp', x, 6.55, 0, HALF_PI);
    light(x, 6.3, 0, WHITE, power, half > 9 ? 22 : 18);
  }
// Okablowanie pokazu, progi kablowe i ramki stanowisk: leżą na posadzce, nie zmieniają przejść.
for (const [model, x, z, yaw] of [
  ['kz_floor_cables', 122.6, -10.6, 0.05],
  ['kz_floor_cables', 119.2, -6.6, HALF_PI],
  ['kz_floor_cables', 119.2, 6.4, HALF_PI],
  ['kz_floor_cables', 106.4, 2.8, 0.5],
  ['kz_floor_cables', 131.4, -5.4, 2.2],
  ['kz_floor_cables', 160.4, -9.4, 1.1],
  ['kz_floor_cables', 171.8, -9.2, 2],
  ['kz_floor_cables', 147.6, 5.4, 0.7],
  ['kz_floor_cables', 178.6, -2, 2.6],
  ['trm_floor_frame', 148.6, -3.6, 0],
  ['trm_floor_frame', 148.6, 3.6, 0],
  ['trm_floor_frame', 183.4, -3.6, 0],
  ['trm_floor_frame', 183.4, 3.6, 0],
  ['trm_floor_frame', 197, -8.6, 0],
  ['trm_floor_frame', 200.6, 3.6, 0],
  ['trm_floor_frame', 203, 3.6, 0],
  ['blk_papers', 135.2, 1.6, 0.6],
  ['blk_papers', 57.4, 3.2, 1.2],
  ['trm_floor_frame', 231, -4.6, 0],
])
  put(model, x, 0.004, z, yaw);
for (const [x, z] of [
  [101.2, 10.9],
  [104, 10.9],
  [126.7, -8],
  [132.1, -8],
])
  D.stand('bw_stn_queue_post_set', x, z);
for (const [x, z] of [
  [194.6, 3.6],
  [198.2, 3.7],
  [202, -3.6],
  [210, -3.8],
  [222.6, 3.8],
  [226.4, 3.9],
  [236.8, 3],
  [239.8, 3.4],
  [236.8, -3],
  [239.8, -3.4],
])
  put('city_traffic_cone', x, 0, z, x);
// Przebieg trasy: strzałki w osi i ślady po montażu.
for (const x of [12, 38, 58, 70, 98.5, 146, 198, 224])
  decal('floor_arrow', x, 0, 2.6, 2.6, -HALF_PI, 0.9);
for (const [x, z] of [
  [13, -2],
  [36, 2.4],
  [55, -3],
  [70, 3],
  [86, -1.6],
  [148, 6],
  [172, -9],
  [184, -4],
]) {
  decal(D.next(['puddle1', 'puddle2']), x, z, 4.2, 2.4, x % 3, 0.85);
  decal('crack_floor', x + 3, -z, 2.2, 2.2, x % 5, 0.6);
}
for (const [x, z, y, kind] of [
  [26, -3.7, 0.06, 'steam'],
  [88, -8.8, 3, 'drip'],
  [119, 11, 6, 'sparks'],
  [151, 12.3, 6, 'drip'],
  [182, 12.3, 6, 'drip'],
  [220, -10, 1.4, 'sparks'],
  [229, 11.4, 7, 'drip'],
])
  level.ambientFx.push({ kind, position: v(x, y, z), rate: 1 });
put('city_vent_grate', 26, 0, -3.7);

for (const [id, x, wave, after, points] of [
  [
    'kordon',
    16,
    'm09Kordon',
    undefined,
    [
      [32, -2],
      [38, 2],
    ],
  ],
  [
    'kontrola',
    58,
    'm09Kontrola',
    encounter('kordon'),
    [
      [74, -3],
      [80, 0],
    ],
  ],
  [
    'oslona',
    104,
    'm09Oslona',
    encounter('kontrola'),
    [
      [124, -3],
      [130, 3],
    ],
  ],
  ['tymon', 148, 'm09Tymon', encounter('oslona'), [[166, 0]]],
  [
    'poscig',
    202,
    'm09Poscig',
    objective('opaska'),
    [
      [198, -7],
      [198, 7],
    ],
  ],
])
  level.encounters.push({
    id,
    zone: zone(x, 12),
    wave,
    spawnPoints: points.map(([x, z]) => ({ x, z })),
    ...(after ? { after } : {}),
    ...(id === 'tymon' ? { bossFor: 'tymon' } : {}),
  });
for (let i = 0; i < 3; i++)
  level.encounters.push({
    id: `obrona-${i + 1}`,
    zone: zone(216, 48),
    wave: i === 1 ? 'missionDockShields' : 'm09Poscig',
    reinforcementFor: `brama:${i}`,
    spawnPoints: [
      { x: 198, z: -7 },
      { x: 228, z: -6 },
    ],
  });
for (const item of level.encounters)
  level.spawnPoints.push(...item.spawnPoints);
for (const [id, x, after] of [
  ['start', 5],
  ['kontrola', 52, encounter('kordon')],
  ['pokaz', 100, encounter('kontrola')],
  ['przed-tymonem', 136, encounter('oslona')],
  ['rampa', 198, objective('opaska')],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: -90,
    zone: zone(x, 5),
    ...(after ? { after } : {}),
  });
groundDecals(level);
{
  const F = finisher(level);
  F.avoid(221.43, -11.63);
  F.repaint(
    191,
    249,
    { metal: 'run1_wall_sheet' },
    (b) => b.size.y > 3 && Math.max(b.size.x, b.size.z) > 2,
  );
  const CHECK = [
    'met_switchgear',
    'city_vending',
    'met_bench_station',
    'trm_control_cabinet',
    'city_crates',
  ];
  const SHOW = [
    'city_vending',
    'trm_crate_long',
    'met_booth_table',
    'wh_weapon_case_stack',
    'city_generator',
  ];
  const DOCK = [
    'wh_pallet_rack',
    'trm_pallet_wrapped',
    'trm_parcel_shelf',
    'met_switchgear',
    'trm_pallet_wrapped_b',
    'trm_tool_cart',
  ];
  F.hug(3, 47, ['city_vending', 'met_bench_station', 'city_trash_bags'], {
    lane: 2.4,
    space: 2.6,
  });
  F.hug(49, 95, CHECK);
  F.hug(97, 139, SHOW);
  F.hug(141, 191, SHOW);
  F.hug(193, 247, DOCK);
  const PLAZA = [
    [
      ['met_booth_table', 0, 0, 0.2],
      ['met_crate_seat', 1.6, 0.6, 0.9],
    ],
    [
      ['city_barrier', 0, 0, 0.1],
      ['city_barrier', 0.3, 1.5, 0],
    ],
    [
      ['wh_weapon_case_stack', 0, 0, 0.2],
      ['trm_crate_secure', 1.9, 0.3, -0.3],
    ],
    [
      ['trm_crate_long', 0, 0, 0.1],
      ['city_generator', 0.4, 2, 0],
    ],
  ];
  F.scatter(98, 138, -13, 13, PLAZA, { step: 8.5, lane: 2 });
  F.scatter(142, 190, -15, 15, PLAZA, { step: 9, lane: 2 });
  F.scatter(
    194,
    246,
    -11,
    11,
    [
      [
        ['trm_pallet_wrapped', 0, 0, 0.1],
        ['trm_pallet_wrapped_b', 1.8, 0.2, -0.1],
      ],
      [['wh_forklift', 0, 0, 0.7]],
      [['trm_agv_loaded', 0, 0, 0]],
      [
        ['trm_crate_long', 0, 0, 0.2],
        ['trm_crate_bio', 0.4, 1.7, 0],
      ],
    ],
    { step: 8.5, lane: 2 },
  );
  F.brighten(97, 247, [-9, 9], { step: 13, near: 9 });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    30,
    246,
    [
      'mtr_citylight',
      'blk_noticeboard',
      'brk_pipe_wall',
      'off_whiteboard_wall',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
writeFileSync(
  'src/data/levels/m09-brat.json',
  JSON.stringify(level, null, 2) + '\n',
);
if (!LEVEL_ONLY)
  for (const [id, groups] of Object.entries({
    m09Kordon: [
      ['assaulter', 2],
      ['gunner', 1],
    ],
    m09Kontrola: [
      ['shielder', 1],
      ['gunner', 2],
      ['drone', 1],
    ],
    m09Oslona: [
      ['assaulter', 3],
      ['hacker', 1],
    ],
    m09Tymon: [['securityChief', 1]],
    m09Poscig: [
      ['assaulter', 2],
      ['gunner', 2],
    ],
  })) {
    const wave = JSON.parse(
      readFileSync('src/data/waves/missionPatrol.json', 'utf8'),
    );
    Object.assign(wave, {
      id,
      firstBreakS: 1,
      maxAlive: 8,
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
  `M09: ${level.sections.length} sekcji, ${level.encounters.length} spotkań`,
);
