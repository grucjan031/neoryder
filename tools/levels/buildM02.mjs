// M02 „Punkt kontrolny”: node tools/levels/buildM02.mjs (z katalogu repo); `--data` zapisuje też fale.
import { readFileSync, writeFileSync } from 'node:fs';
import {
  boundsOf,
  dresser,
  MAST_BASE,
  groundDecals,
  LEVEL_ONLY,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';

const v = (x, y = 0, z = 0) => ({ x, y, z });
const zone = (x, length, width = 28) => ({
  kind: 'box',
  position: v(x, 2),
  size: v(length, 8, width),
});
const objective = (id) => ({ kind: 'objective', id });
const encounter = (id) => ({ kind: 'encounter', id });
const block = (x, y, z, sx, sy, sz, material = 'concrete', model) => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
  ...(model ? { model } : {}),
});
const AMBER = '#ffae1a',
  GREEN = '#6dff4a',
  WHITE = '#fff1d6';
const BLUE = '#3d7bff',
  VIOLET = '#8a5cff';
const level = {
  id: 'm02-punkt-kontrolny',
  name: 'Niecka — Punkt kontrolny',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'nieckaRain',
  ambience: [
    { kind: 'radio', position: { x: 195, y: 2, z: -3 }, radiusM: 20 },
    { kind: 'rumble', position: { x: 150, y: 1, z: 4 }, radiusM: 25 },
    { kind: 'hum', position: { x: 105, y: 2, z: -3 }, radiusM: 20 },
  ],
  playerSpawn: v(215),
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
  checkpoints: [],
  encounters: [],
  gates: [],
  objectiveOrder: ['cell-1', 'cell-2', 'cell-3', 'executor', 'exit'],
  objectivePositions: {
    'cell-1': v(116, 0, -7),
    'cell-2': v(94, 0, 7),
    'cell-3': v(61, 0, -7),
    executor: v(48),
    exit: v(8),
  },
  allies: [{ id: 'nadia', spawn: v(92, 0, 7), joinAfter: objective('cell-2') }],
};
const D = dresser(level);
const { box, hull, put, light, decal, against } = D;
const HALF_PI = Math.PI / 2;
const TOP = 10;
const container = (x, z, color = 'graphite') =>
  level.blocks.push(
    block(
      x,
      1.2955,
      z,
      6.058,
      2.591,
      2.438,
      `container_${color}`,
      `port_container_20_${color}`,
    ),
  );
const crate = (x, z) =>
  level.blocks.push(
    block(x, 0.795, z, 1.212, 1.59, 1.256, 'metal', 'city_crates'),
  );

// ---------- Układ. Zachód to -X: gracz przechodzi od nasypu przez rampę i place do kanału.
const SECTIONS = [
  ['kordon', 'Kordon pod nasypem', 170, 220, 8],
  ['bocznica', 'Bocznica — rampa selekcji', 130, 170, 12],
  ['cele', 'Plac kontenerów — skaner Helixa', 80, 130, 14],
  ['dowodztwo', 'Suwnica — punkt dowodzenia', 30, 80, 14],
  ['ewakuacja', 'Brama zachodnia — kanał powrotny', 0, 30, 8],
];
/** Pasy posadzki odcinka: [z od, z do, materiał]. */
const FLOORS = {
  kordon: [
    [-8, -5.4, 'kz_platform_paver'],
    [-5.4, 5.4, 'highway_asphalt_worn'],
    [5.4, 8, 'kz_platform_paver'],
  ],
  bocznica: [
    [-12, -5.8, 'rail_ballast'],
    [-5.8, 5.8, 'kz_platform_paver'],
    [5.8, 12, 'rail_ballast'],
  ],
  cele: [
    [-14, -4.4, 'quay_concrete'],
    [-4.4, -3.9, 'steel_grating'],
    [-3.9, 3.9, 'highway_asphalt_worn'],
    [3.9, 4.4, 'steel_grating'],
    [4.4, 14, 'quay_concrete'],
  ],
  dowodztwo: [
    [-14, -9.4, 'quay_concrete'],
    [-9.4, -8.9, 'steel_grating'],
    [-8.9, 8.9, 'highway_asphalt_worn'],
    [8.9, 9.4, 'steel_grating'],
    [9.4, 14, 'quay_concrete'],
  ],
  ewakuacja: [
    [-8, -4.6, 'canal_stone_wall'],
    [-4.6, 4.6, 'overpass_street'],
    [4.6, 8, 'canal_stone_wall'],
  ],
};
for (const [id, name, from, to, half] of SECTIONS) {
  level.sections.push({
    id,
    name,
    zone: zone((from + to) / 2, to - from, half * 2),
  });
  for (let x = from; x < to; x += 4) {
    const w = Math.min(4, to - x);
    for (const [z0, z1, material] of FLOORS[id])
      box(x + w / 2, -0.5, (z0 + z1) / 2, w, 1, z1 - z0, material);
  }
  for (const s of [-1, 1])
    hull((from + to) / 2, TOP / 2, s * (half + 0.5), to - from, TOP, 1);
}
const halfAt = (x) => SECTIONS.find(([, , from]) => x >= from)[4];
const sideAt = (x, s) => ({ face: s * halfAt(x), into: -s });

// ---------- Przęsła: ceglane arkady nasypu, magazyny bocznicy, stare hale za placem.
const POSTERS = [
  'mtr_ad_ramen',
  'poster_iskra_recruit',
  'met_ad_bryzolyk',
  'poster_koalicja_defaced',
  'mtr_ad_kurogane',
  'dol_leaflet',
  'met_ad_dalejtor',
  'run29_poster_park',
];
const lampOver = (f, u, y, color = AMBER, power = 16, out = 0.95) =>
  f.lamp(
    color === AMBER ? 'kz_lamp_amber' : 'kz_lamp_white',
    u,
    y,
    out,
    color,
    power,
    12,
    { dy: -0.25 },
  );
const bare = (w, h, on) => ({ w, h, depth: 0.01, items: [], on });
/** Arkada nasypu: łuk z przodu, w głębi to, co ludzie w niej trzymają. */
const arcade = (inside, color = AMBER) => ({
  w: 8.02,
  h: 5.02,
  back: 'pst_wall_brick',
  depth: 1.9,
  items: [
    { model: 'kz_arcade', out: -0.03 - boundsOf('kz_arcade').max[2] },
    ...inside.map(([model, u, k = 1, y = 0]) => ({
      model,
      u,
      y,
      scale: k,
      out: -1.86 - boundsOf(model).min[2] * k,
    })),
  ],
  on: (f, u) => {
    f.mount('trm_led_bar_amber', u, 3.72, -1.55, 0.6);
    const [x, y, z] = f.at(u, 3.1, -0.2);
    light(x, y, z, color, 30, 11, { groundGlow: false });
  },
});
const entry = (color = AMBER) => ({
  w: 1.7,
  h: 2.6,
  back: 'metal',
  items: [{ model: 'city_door', scale: 1.04, flush: true }],
  on: (f, u) => lampOver(f, u, 3.1, color),
});
const dock = (model, color = AMBER) => ({
  w: 4.6,
  h: 5.1,
  back: 'metal',
  items: [{ model, flush: true }],
  on(f, u, n) {
    lampOver(f, u, 5.45, color, 17);
    f.paint('leak_streak', u + (n % 2 ? 1.7 : -1.6), 6.8, 0.9, 2.2, 0.6);
  },
});
const module = (model, w = 3, h = 4) => ({
  w: w + 0.02,
  h,
  back: 'metal',
  items: [{ model }],
});
const pipes = module('fus_wall_pipe_manifold', 4, 3.65);
const louvre = module('run32_ext_louvre');
const extPipes = module('run32_ext_pipes');
const posters = (w = 3) =>
  bare(w, 4, (f, u) => {
    f.poster(D.next(POSTERS), u - w / 4.4, 1.85, 1.5);
    f.poster(D.next(POSTERS), u + w / 3.8, 2, 1.15);
  });
const dirty = (a, b) => ({
  w: 6.1,
  h: 3.7,
  back: 'mtr_tunnel_lining',
  items: [
    { model: a, u: -1.52, proud: 0.25 },
    { model: b, u: 1.52, proud: 0.25 },
  ],
});
/** Blaszana ściana starego magazynu na całą wysokość. */
const shell = {
  w: 6.02,
  h: 9.95,
  back: 'corrugated',
  items: [{ model: 'port_warehouse_shell_panel' }],
};
const street = (from, to, half, s, bays, options = {}) => {
  const { top = 5.4, pier, upper = pier, height = TOP, ...rest } = options;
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
    depth: 2,
    collision: false,
    group: 1,
    pierMin: 0.35,
    ...rest,
  });
  if (top < height) {
    f.slab(from, to, top, height, 0, -2.4, upper);
    f.slab(from + 0.05, to - 0.05, top - 0.1, top + 0.16, 0.16, 0, 'trim');
  }
  return f;
};

// Kordon: nasyp kolejowy, w arkadach graty kurierów, których tu zatrzymano.
const BRICK = { pier: 'pst_wall_brick', top: 5.4 };
street(
  170,
  220,
  8,
  -1,
  [
    arcade([
      ['kz_mail_rack', -1.4],
      ['kz_loot_crates', 0.7],
    ]),
    entry(),
    arcade([['ab_shutter_door_closed', 0, 0.76]]),
    posters(),
    arcade([
      ['trm_parcel_shelf', -0.8],
      ['kz_bike', 1.4],
    ]),
    entry(WHITE),
  ],
  BRICK,
);
street(
  170,
  220,
  8,
  1,
  [
    posters(),
    arcade([
      ['kz_courier_wall', -1.1, 1, 0.4],
      ['kz_scooter_stand', 1.5],
    ]),
    entry(WHITE),
    arcade([
      ['ab_mattress_camp', -0.6, 0.8],
      ['trm_parcel_shelf', 1],
    ]),
    posters(),
    arcade([['ab_shutter_door_closed', 0, 0.76]]),
  ],
  BRICK,
);

// Nasyp nad arkadami: przypory, gzyms, ściągi i stare napisy przewoźników.
for (const s of [-1, 1]) {
  const f = D.frame({ face: s * 8, into: -s });
  f.slab(170, 220, 9.55, 10.3, 0.3, -1, 'overpass_concrete');
  f.slab(170, 194, 7.55, 7.75, 0.12, 0, 'overpass_concrete');
  for (let x = 171.5; x < 194; x += 5.5) {
    f.slab(x - 0.45, x + 0.45, 5.56, 9.55, 0.26, 0, 'overpass_concrete');
    f.slab(x + 2.45, x + 3.05, 8.35, 8.95, 0.07, 0, 'metal');
  }
  f.slab(170, 194, 6.15, 6.23, 0.2, 0.12, 'metal');
  f.slab(170, 194, 6.4, 6.46, 0.18, 0.12, 'rubber');
}
D.frame({ face: 8, into: -1 }).paint(
  'graffiti_iskra',
  185.2,
  6.9,
  2.6,
  1.1,
  0.8,
);
D.frame({ face: -8, into: 1 }).paint(
  'graffiti_resist',
  179.8,
  6.95,
  2.8,
  1.1,
  0.8,
);

// Bocznica: rampy magazynów po obu stronach torów.
const SIDING = { pier: 'corrugated', upper: 'facade', top: 6.4 };
street(
  130,
  170,
  12,
  -1,
  [
    dock('trm_shutter'),
    pipes,
    dock('kz_gate_shutter', WHITE),
    louvre,
    posters(),
    extPipes,
  ],
  SIDING,
);
street(
  130,
  170,
  12,
  1,
  [
    extPipes,
    dock('kz_gate_shutter'),
    louvre,
    entry(),
    dock('trm_shutter', WHITE),
    pipes,
  ],
  SIDING,
);

// Plac cel: puste hale przeładunkowe, między nimi bramy i rury.
const HALLS = {
  pier: 'corrugated',
  upper: 'corrugated',
  top: 9.98,
  height: 9.98,
};
street(
  80,
  130,
  14,
  -1,
  [shell, dock('trm_shutter'), shell, entry(WHITE), shell, pipes, shell],
  HALLS,
);
street(
  80,
  130,
  14,
  1,
  [shell, louvre, shell, dock('kz_gate_shutter', WHITE), shell, extPipes],
  HALLS,
);

// Punkt dowodzenia: ta sama hala od zachodu, na parterze zaplecze Kurogane.
const YARD = { pier: 'overpass_concrete', upper: 'facade', top: 6.4 };
street(
  30,
  80,
  14,
  -1,
  [
    pipes,
    dock('trm_shutter'),
    posters(3.4),
    entry(),
    dock('kz_gate_shutter', WHITE),
    louvre,
    extPipes,
    dock('trm_shutter'),
  ],
  YARD,
);
street(
  30,
  80,
  14,
  1,
  [
    dock('trm_shutter', WHITE),
    extPipes,
    entry(WHITE),
    louvre,
    dock('kz_gate_shutter'),
    pipes,
    posters(3.4),
    dock('trm_shutter'),
  ],
  YARD,
);

// Kanał: mokra cegła, rury i skrzynki Iskry.
const CANAL = { pier: 'pst_wall_brick', top: 5.45 };
street(
  0,
  30,
  8,
  -1,
  [
    dirty('run32_wall_dirty_pipes', 'run32_wall_dirty_hoses'),
    posters(),
    dirty('run32_wall_dirty_vent', 'run32_wall_dirty_boards'),
    entry(),
    dirty('run32_wall_dirty_fusebox', 'run32_wall_dirty_pipes'),
  ],
  CANAL,
);
street(
  0,
  30,
  8,
  1,
  [
    entry(WHITE),
    dirty('run32_wall_dirty_shelf', 'run32_wall_dirty_pipes'),
    dirty('run32_wall_dirty_boards', 'run32_wall_dirty_vent'),
    posters(),
    dirty('run32_wall_dirty_pipes', 'run32_wall_dirty_fusebox'),
  ],
  CANAL,
);

// ---------- Czoła: za plecami kanał, którym przyszedł gracz, na końcu wylot do Niecki.
hull(220.5, 5, 0, 1, 10, 17);
hull(-0.5, 5, 0, 1, 10, 17);
for (const [x, into] of [
  [220, -1],
  [0, 1],
]) {
  const f = D.frame({ axis: 'z', face: x, into });
  put('hw_storm_culvert', x - into * 4.1, 0, 0, into * HALF_PI);
  hull(x - into * 5, 2.8, 0, 8, 5.6, 9.6);
  const material = into > 0 ? 'pst_wall_brick' : 'pst_wall_brick';
  for (const s of [-1, 1])
    f.slab(s < 0 ? -8 : 4.7, s < 0 ? -4.7 : 8, 0, 5.6, 0, -1, material);
  f.slab(-8, 8, 5.55, 10, 0, -1, material);
  for (const s of [-1, 1])
    f.slab(s * 4.8 - 0.1, s * 4.8 + 0.1, 0, 5.9, -1, -8.3, material);
  f.slab(-4.9, 4.9, 5.8, 6, -1, -8.3, material);
  f.slab(-4.7, 4.7, 0, 5.8, -8, -8.3, 'rubber');
  f.slab(-4.8, 4.8, -0.12, 0.01, 0, -8, 'canal_stone_wall');
  const [lx, ly, lz] = f.at(0, 3.4, -2);
  light(lx, ly, lz, into > 0 ? GREEN : WHITE, 26, 12);
}
D.frame({ axis: 'z', face: 0, into: 1 }).sign(
  'neon',
  'arrow',
  0,
  5.05,
  2.2,
  0.8,
  GREEN,
  0.3,
);

// ---------- Strop nasypu i kanału; na nasypie stoi zapomniany skład.
for (const [x, length, material] of [
  [207, 26, 'overpass_concrete'],
  [12, 24, 'overpass_concrete'],
]) {
  box(x, 6, 0, length, 1, 17, material);
  level.rainShelters.push({ position: v(x, 3), size: v(length, 6, 17) });
  level.ambientFx.push({ kind: 'steam', position: v(x, 0, 6), rate: 2 });
  for (let i = -length / 2 + 3; i < length / 2; i += 5)
    box(x + i, 5.3, 0, 0.5, 0.42, 15.9, 'overpass_concrete');
  for (const s of [-1, 1]) {
    put('wh_ceiling_run', x - 4, 5.36, s * 6.2);
    put('wh_ceiling_run', x + 4, 5.36, s * 6.2);
  }
  for (const dx of [-7.5, 2.5]) {
    put('wh_ceiling_lamp', x + dx + 2.5, 4.97, 0, HALF_PI);
    light(x + dx + 2.5, 4.7, 0, WHITE, 38, 17);
  }
}
for (const z of [-4, 0, 4]) put('kz_track', 199, 6.45, z, HALF_PI);
put('port_freight_boxcar', 199, 6.6, 0, HALF_PI);
hull(199, 8.7, 0, 3, 4.2, 14);
put('rail_catenary_mast', 195, 6.5, 6.4);

// ---------- Bramy: każda inna, przejazd 4 × 4 m i kolizja ścian do 10 m bez zmian.
const roller = (model, scale) => ({ models: [[model, scale]], open: 'roll' });
// Krata ma skrzydło tylko w jednej połowie, więc drugą zamyka ta sama krata odwrócona.
const bars = {
  models: [
    ['res_holding_cage_bars', 1.18],
    ['res_holding_cage_bars', 1.18, 1],
  ],
  open: 'lift',
};
const notice = (texture, h = 1.6) =>
  bare(2.4, 4, (f, u) => {
    f.poster(texture, u, 1.95, h);
    lampOver(f, u, 3.3, WHITE, 12);
  });
const guard = { ...module('run32_wall_dirty_fusebox', 3, 3.6), back: 'metal' };
const FACE = {
  brick: { pier: 'pst_wall_brick', upper: 'pst_wall_brick', top: 7 },
  steel: { pier: 'corrugated', upper: 'corrugated', top: 7 },
  concrete: { pier: 'overpass_concrete', upper: 'overpass_concrete', top: 7 },
  canal: { pier: 'pst_wall_brick', upper: 'pst_wall_brick', top: 7 },
};
function gate(id, x, after, { west, east, look, sign }) {
  const f = D.bulkhead({
    x,
    halves: [halfAt(x - 1), halfAt(x)],
    gap: 2,
    clearY: 4,
    height: 10,
    faces: [west, east],
    from: 1,
  });
  const [texture, w, h, tint = WHITE] = sign;
  f.sign('neon', texture, 0, 5.55, w, h, tint, 0.08);
  D.gate(id, block(x, 2, 0, 1, 4, 4, 'hazard'), after, {
    ...look,
    models: look.models.map(([model, scale, back = 0]) => ({
      model,
      position: v(x - back * 0.14, 0, 0),
      yaw: back ? -HALF_PI : HALF_PI,
      scale,
    })),
  });
}
gate('gate-kordon', 170, encounter('patrol-kordon'), {
  east: { ...FACE.brick, bays: [notice('mtr_ad_kurogane', 0.95)] },
  west: { ...FACE.steel, bays: [guard, posters(), notice('dol_routes')] },
  look: bars,
  sign: ['lab_checkpoint', 3.6, 1.3],
});
gate('gate-plac', 130, encounter('rampa'), {
  east: {
    ...FACE.steel,
    bays: [posters(), notice('bio_hazard_sign', 1.1), guard],
  },
  west: { ...FACE.concrete, bays: [guard, posters(), notice('mtr_ad_helixa')] },
  look: roller('trm_shutter', 0.92),
  sign: ['stn_sign_kontrola', 3.6, 1.7, '#ffffff'],
});
gate('gate-sluza', 80, objective('cell-2'), {
  east: { ...FACE.concrete, bays: [posters(), guard, notice('mtr_ad_helixa')] },
  west: { ...FACE.concrete, bays: [posters(), notice('dol_ops'), guard] },
  look: roller('kz_gate_shutter', 0.92),
  sign: ['mis_sign_suwnice', 3.8, 1.4],
});
gate('gate-zachod', 30, objective('executor'), {
  east: { ...FACE.concrete, bays: [guard, posters(), notice('dol_ops')] },
  west: { ...FACE.canal, bays: [posters()] },
  look: bars,
  sign: ['mis_sign_ladowisko', 0.01, 0.01],
});
// Nad kratą zachodnią zamiast nazwy świeci sama strzałka wyjścia.
level.signs.at(-1).texture = 'arrow';
level.signs.at(-1).size = { w: 2.8, h: 1.1 };
level.signs.at(-1).tint = GREEN;

// ---------- 1. Kordon: szlaban, budka wartownika i porzucone rowery kurierów.
level.blocks.push(
  block(188, 0.55, -4, 4, 1.1, 0.8, 'concrete', 'city_highway_barrier'),
);
crate(182, 4);
crate(179, 5.5);
put('city_wrecked_car', 193, 0, 5);
hull(193, 0.75, 5, 2.1, 1.5, 3.8);
{
  const north = sideAt(190, -1),
    south = sideAt(190, 1);
  against('brk_watch_booth', north, 190.6);
  against('kz_cargo_bike', south, 201.6);
  against('kz_scooter_stand', south, 204.4);
  against('kz_bike', south, 206.6, { turn: 0.2 });
  against('kz_bike', north, 200.4);
  against('kz_scooter_stand', north, 203, { turn: -0.15 });
  against('blk_bicycle', south, 187.6);
  against('run33_crate_a', north, 175.8);
  against('kz_fire_barrel', south, 175);
  against('city_dumpster', north, 212.4);
  against('city_trash_bags', north, 214.2);
}
light(175, 1.4, 6.6, AMBER, 14, 9, {
  flicker: { pattern: 'fire', strength: 0.3 },
});
for (const [x, z] of [
  [176, -2.8],
  [176.4, 2.9],
  [191.6, -2.2],
  [184.6, -2.4],
])
  put('city_traffic_cone', x, 0, z, x);
decal('floor_stop', 191.4, 0.6, 2.6, 1.3, HALF_PI, 0.9);

// ---------- 2. Rampa selekcji: tory z wagonami, bramownica, stanowisko kontroli dokumentów.
for (const s of [-1, 1]) {
  for (let x = 132; x < 169; x += 4) put('kz_track', x, -0.1, s * 8);
  level.blocks.push(
    block(
      150,
      2.1,
      s * 8,
      14,
      4.2,
      3,
      'metal',
      s < 0 ? 'port_freight_boxcar_open' : 'port_freight_boxcar',
    ),
  );
  D.stand('kz_track_buffer', 133, s * 8, s < 0 ? 0 : Math.PI);
  for (let x = 132; x < 169; x += 4)
    put('kz_platform_edge', x, -0.29, s * 5.4, s < 0 ? Math.PI : 0);
}
put('rail_signal_gantry', 163.4, 0, 0);
for (const s of [-1, 1]) hull(163.4, 3.5, s * 11.1, 1.3, 7, 1.1);
light(163.4, 5.2, 0, AMBER, 34, 17);
crate(141, -4);
crate(158, 4);
{
  const north = sideAt(150, -1),
    south = sideAt(150, 1);
  against('trm_control_cabinet', north, 160.6);
  against('kz_barrels', north, 167.4);
  against('run31_fuel', south, 138.6);
  against('kz_signal_lamp', south, 166.8, { gap: 0.6 });
  against('trm_crate_bio', south, 160.4);
  against('wh_weapon_case_stack', north, 139);
  against('kz_lockers', north, 143.4);
}
put('port_light_tower', 148, 0, 15.6);
put('city_traffic_cone', 137, 0, 3);
decal('floor_stop', 164, 0, 3, 1.4, HALF_PI, 0.9);
for (const x of [135.4, 146, 156.6]) D.line(x, -5.1, x, 5.1);

// ---------- 3. Cele: numer na burcie, dorobiony rygiel i stalowe wrota przed wejściem.
for (const [n, [id, x, z, color]] of [
  ['cell-1', 116, -7, 'ochre'],
  ['cell-2', 94, 7, 'olive'],
  ['cell-3', 61, -7, 'navy'],
].entries()) {
  const s = Math.sign(z);
  container(x, z + s * 3, color);
  const f = D.frame({ face: z + s * 1.78, into: -s });
  f.slab(x - 1.15, x + 1.15, 0, 2.5, 0.05, 0, 'rubber');
  for (const u of [-1.21, 1.21])
    f.slab(x + u - 0.08, x + u + 0.08, 0, 2.62, 0.32, 0, 'hazard_stripes_worn');
  f.slab(x - 1.29, x + 1.29, 2.55, 2.72, 0.34, 0, 'metal');
  f.mount('trm_led_bar_amber', x, 2.86, 0.1, 0.6);
  f.poster(`pr_cell_0${n + 1}`, x - 2.1, 1.6, 1.1, 0.02, 'decals');
  hull(x + 1.8, 1, z + s * 1.5, 0.45, 0.7, 0.35);
  box(x + 1.8, 1, z + s * 1.5, 0.45, 0.7, 0.3, 'crane_paint');
  box(x + 1.8, 0.5, z + s * 1.5, 0.12, 1, 0.12, 'metal');
  box(x + 1.8, 1.12, z + s * 1.33, 0.26, 0.12, 0.05, 'light_white');
  light(x, 2.5, z - s * 0.4, WHITE, 26, 11);
  decal('floor_hazard', x, z + s * 0.6, 3, 1.1, 0, 0.9);
  D.outline(x, z + s * 2.6, 7.4, 4);
  D.gate(
    `gate-${id}`,
    block(x, 1.2, z + s * 1.6, 2.2, 2.4, 0.2, 'metal'),
    objective(id),
    {
      open: 'slide',
      axis: 'x',
      travelM: 2.3,
      models: [
        {
          model: 'bw_targ_cold_door',
          position: v(x, 0, z + s * 1.6),
          yaw: s < 0 ? 0 : Math.PI,
          scale: 0.92,
        },
      ],
    },
  );
}
// Wiata Helixa: biały sprzęt wstawiony w błoto, kolejka zatrzymanych i fotel do badań.
box(105, 3.42, 10, 10, 0.14, 6, 'corrugated');
box(105, 3.56, 10, 10.3, 0.1, 6.3, 'trim');
level.rainShelters.push({ position: v(105, 1.75, 10), size: v(10, 3.5, 6) });
for (const x of [100.5, 109.5]) {
  box(x, 1.7, 12.5, 0.2, 3.4, 0.2, 'metal');
  box(x, 3.28, 10, 0.12, 0.16, 5.8, 'metal');
}
hull(105, 0.6, 10, 2.4, 1.2, 1);
put('bw_lab_analyzer_bench', 105, 0, 10, Math.PI);
D.stand('bw_resonance_scanner', 107.9, 11.4, Math.PI);
D.stand('res_interrogation_chair', 102.2, 11.4, Math.PI);
D.stand('bw_med_cart', 103.4, 12.4, Math.PI);
D.stand('bw_stn_queue_post_set', 100.2, 8.6, HALF_PI);
put('trm_led_bar_green', 105, 3.2, 9, Math.PI, 1.4);
light(105, 2.9, 8.6, WHITE, 40, 14);
D.frame({ face: 6.95, into: -1 }).sign(
  'neon',
  'stn_sign_kontrola',
  105,
  3.05 + 1,
  3,
  1,
  '#ffffff',
);
decal('med_floor_helix_logo', 105, 7.4, 3.4, 3.4, Math.PI, 0.75);
// Budka wagi towarowej: kolizja jak dotąd, w oknach jarzeniówki.
hull(84, 2, 10.5, 5, 4, 5);
box(84, 1.85, 10.5, 4.96, 3.7, 4.96, 'pst_wall_brick');
box(84, 3.82, 10.5, 5.5, 0.26, 5.5, 'roof_tar');
box(84, 0.2, 10.5, 5.1, 0.4, 5.1, 'overpass_concrete');
{
  const front = D.frame({ face: 8, into: -1 });
  front.mount('city_door', 82.9, 0, 0.04);
  front.mount('kz_window_blue', 85.2, 1.35, 0.03);
  front.sign('neon', 'mis_sign_rozdzielnia', 84, 4.5, 3.6, 1.1, WHITE, 0.2);
  const east = D.frame({ axis: 'z', face: 86.5, into: 1 });
  east.mount('kz_window_violet', 9.6, 1.35, 0.03);
  east.mount('kz_window_blue', 11.6, 1.35, 0.03);
  const west = D.frame({ axis: 'z', face: 81.5, into: -1 });
  west.mount('kz_window_violet', 10.5, 1.35, 0.03);
  put('kz_ac_unit', 84.6, 3.95, 11);
  put('city_antenna', 82.8, 3.95, 11.4);
}
light(85, 2.4, 6.8, BLUE, 28, 12);
light(88, 2.4, 10.4, VIOLET, 28, 12);
level.blocks.push(
  block(86, 0.55, 4, 4, 1.1, 0.8, 'concrete', 'city_highway_barrier'),
);
crate(110, -3.5);
crate(101, 3.5);
container(120, 10, 'graphite');
{
  const north = sideAt(100, -1),
    south = sideAt(100, 1);
  against('trm_parcel_shelf', north, 105.4);
  against('trm_parcel_shelf_b', north, 108);
  against('kz_cargo_bike', north, 101.4);
  against('kz_scooter_stand', north, 98.6);
  against('run33_crate_a', north, 126.4);
  against('run33_crate_a', north, 124.6, { turn: 0.2 });
  against('dol_mast', north, 90.4, { gap: 0.5, base: MAST_BASE });
  against('run31_fuel', north, 86);
  against('dol_mast', south, 114.4, { gap: 0.5, base: MAST_BASE });
  against('kz_barrels', south, 125.4);
}
light(90.4, 4.6, -11.2, WHITE, 60, 20);
light(114.4, 4.6, 11.2, WHITE, 60, 20);

// ---------- 4. Punkt dowodzenia: suwnica, transporter i mapa pod plandeką.
put('port_gantry_crane', 54, 0, 0, HALF_PI);
for (const z of [-12, 12]) {
  hull(54, 1.3, z, 9, 2.6, 1.4);
  box(54, 1.2, z, 9, 2.4, 1.4, 'overpass_concrete');
  box(54, 2.5, z, 9.1, 0.2, 1.56, 'crane_paint');
  D.frame({ face: z - Math.sign(z) * 0.7, into: -Math.sign(z) }).slab(
    49.5,
    58.5,
    1.75,
    2.2,
    0.03,
    0,
    'hazard_stripes_worn',
  );
  for (const x of [51, 57])
    hull(x, 9.05, z, 0.9, 13.1, 0.9, { bullets: undefined });
}
container(71, 10, 'graphite');
crate(67, 3.5);
crate(43, -5);
crate(39, 5);
level.blocks.push(
  block(49, 0.55, 6, 4, 1.1, 0.8, 'concrete', 'city_highway_barrier'),
);
{
  const north = sideAt(50, -1),
    south = sideAt(50, 1);
  against('brk_apc', south, 45.6, { gap: 0.2 });
  against('city_generator', north, 35, { gap: 0.8 });
  against('trm_control_cabinet', north, 33);
  against('wh_weapon_case_stack', south, 35.8);
  against('wh_weapon_case_stack', south, 33.8);
  against('brk_war_table', north, 41.6, { gap: 0.1 });
  against('kz_radio_rack', north, 47);
  against('dol_mast', north, 68.4, { gap: 0.4, base: MAST_BASE });
  against('trm_parcel_shelf', north, 73.4);
  against('run32_drums', south, 65.2);
  against('dol_mast', south, 38.2, { gap: 0.4, base: MAST_BASE });
  against('kz_barrels', south, 77.4);
}
light(68.4, 4.6, -11.4, WHITE, 60, 20);
light(38.2, 4.6, 11.4, WHITE, 60, 20);
light(41.6, 2.6, -11, AMBER, 26, 11);
light(54, 9.4, -5, AMBER, 60, 24);
light(54, 9.4, 5, AMBER, 60, 24);
D.outline(54, 0, 12, 16);
decal('floor_sector_k09', 60, 1.5, 4.4, 2.2, HALF_PI, 0.85);
decal('floor_stop', 33.4, 0, 3, 1.4, HALF_PI, 0.9);

// ---------- 5. Kanał powrotny: łódź Iskry, lampiony i napisy, że to już swój teren.
{
  const north = sideAt(10, -1),
    south = sideAt(10, 1);
  against('kz_rowboat', north, 12, { gap: 0.4 });
  against('kz_ladder', south, 21);
  against('kz_loot_crates', south, 16.6);
  against('kz_crate_seat', south, 15.2);
  against('kz_fire_barrel', south, 13.4);
  against('kz_barrels', north, 24.8);
  against('kz_scooter_stand', south, 26);
  D.frame(north).paint('graffiti_iskra', 8.4, 4.6, 2.4, 1.3, 0.95);
  D.frame(south).paint('graffiti_resist', 18.6, 4.6, 2.6, 1.2, 0.95);
}
light(13.4, 1.4, 6.4, AMBER, 18, 10, {
  flicker: { pattern: 'fire', strength: 0.3 },
});
for (const x of [6, 12.5, 19]) {
  put('kz_lantern_amber', x, 4.06, x === 12.5 ? -5.4 : 5.4);
  light(x, 3.9, x === 12.5 ? -5 : 5, AMBER, 18, 10);
}
box(15, 0.012, -6.4, 29.6, 0.02, 0.7, 'rubber');

// ---------- Światło placów: maszty robocze i oprawy na przewieszkach.
for (const [x, half, power] of [
  [176, 8, 44],
  [186, 8, 44],
  [138, 12, 60],
  [152, 12, 60],
  [86, 14, 60],
  [100, 14, 66],
  [122, 14, 66],
  [36, 14, 60],
  [74, 14, 60],
]) {
  box(x, 7.66, 0, 0.05, 0.05, half * 2, 'metal');
  put('wh_ceiling_lamp', x, 7.15, 0, HALF_PI);
  light(x, 6.9, 0, x % 4 ? WHITE : AMBER, power, half > 8 ? 23 : 18);
}
for (const [x, s] of [
  [186, 1],
  [136, 1],
  [88, 1],
  [36, 1],
])
  D.frame(sideAt(x, s)).sign('neon', 'arrow', x, 5.9, 2.4, 0.95, GREEN, 0.12);

// ---------- Posadzka: kałuże z olejem, koleiny i pęknięcia tam, gdzie jeżdżą i stoją ludzie.
for (const [id, , from, to, half] of SECTIONS)
  for (let x = from + 6, i = 0; x < to - 3; x += 9, i++) {
    const s = i % 2 ? 1 : -1;
    if (id === 'bocznica') {
      decal('puddle1', x, s * 2.6, 3.8, 2.2, i, 0.85);
      continue;
    }
    decal(
      ['puddle1', 'puddle2'][i % 2],
      x,
      s * half * 0.36,
      4.4,
      2.6,
      i * 1.1,
      0.9,
    );
    decal('oil_stain', x + 4, -s * half * 0.3, 2.4, 2.4, i, 0.8);
    decal('crack_floor', x + 2, -s * half * 0.62, 2.4, 2.4, i * 2, 0.7);
  }
for (const [x, z, w, yaw] of [
  [180, 0.4, 9, 0.05],
  [204, -1, 9, -0.05],
  [122, 1.4, 9, 0.1],
  [104, -1, 10, -0.08],
  [66, 0.8, 10, 0.05],
  [46, -1.6, 9, -0.1],
  [40, 9.2, 8, 0.1],
])
  decal('tire_marks', x, z, w, 3, yaw, 0.7);
for (const x of [210, 173, 144, 124, 76, 26])
  decal('floor_arrow', x, 0, 2.6, 2.6, HALF_PI, 0.9);

// Pola odkładcze placu z numerami i przewody od agregatu do masztów i mapy.
for (const [x, z, w, d] of [
  [126, -9, 6, 7],
  [105, -8, 7, 6],
  [87.5, -9, 6, 7],
  [36, -9.5, 8, 6],
  [71, -9.5, 8, 6],
  [71, 7, 8, 9],
  [36, 9.5, 8, 6],
])
  D.outline(x, z, w, d);
for (const [texture, x, z, size, yaw] of [
  ['floor_hazard', 126, -9, 4.4, HALF_PI],
  ['floor_sector_k09', 105, -7.6, 3.6, HALF_PI],
  ['floor_stop', 87.5, -9, 3, HALF_PI],
  ['floor_hazard', 71, -9, 4.4, HALF_PI],
])
  decal(texture, x, z, size, size * 0.5, yaw, 0.8);
for (const [x0, x1, z] of [
  [35, 68, -12.6],
  [86, 98, -12.7],
  [102, 114.6, 13.6],
])
  box((x0 + x1) / 2, 0.02, z, x1 - x0, 0.04, 0.09, 'rubber');
for (const [x, z] of [
  [112, -3],
  [119.4, -3.2],
  [98.6, 3],
  [63.4, -3.4],
  [58, 5],
  [47.6, -6.6],
])
  put('city_traffic_cone', x, 0, z, x);

// ---------- Horyzont: nasyp, kominy Hut i suwnice za halami.
put('power_chimney', 150, 0, -62);
put('port_light_tower', 100, 0, -22);
put('port_light_tower', 62, 0, 22);
put('roof_chimney_stack', 176, 10, 9.4);
put('city_roof_water_tank', 140, 10, 15);
put('city_roof_hvac_unit', 156, 10, -15);

const points = (pairs) => pairs.map(([x, z]) => ({ x, z }));
/** Wieżyczki stoją na stałych stanowiskach; reszta fali wychodzi z punktów spotkania. */
const turrets = (...pairs) => ({
  deployment: { turret: pairs.map(([x, z]) => v(x, 0, z)) },
  mounted: ['turret'],
});
function fight(id, x, length, wave, pairs, extra = {}) {
  level.encounters.push({
    id,
    zone: zone(x, length),
    wave,
    spawnPoints: points(pairs),
    ...extra,
  });
}
fight('patrol-kordon', 190, 30, 'm02Patrol', [
  [181, -4],
  [177, 4],
  [184, 2],
]);
fight(
  'rampa',
  150,
  32,
  'm02Ramp',
  [
    [139, -4],
    [138, 4],
    [135, 0],
  ],
  {
    after: encounter('patrol-kordon'),
    ...turrets([136.5, -5.5], [136.5, 5.5]),
  },
);
fight(
  'straz-cel',
  108,
  40,
  'm02Guards',
  [
    [101, -5],
    [96, -3],
    [90, 4],
  ],
  { after: encounter('rampa') },
);
fight(
  'poscig-1',
  105,
  50,
  'm02Pursuit',
  [
    [126, -4],
    [125, 4],
  ],
  { after: objective('cell-1') },
);
fight(
  'poscig-2',
  105,
  50,
  'm02Pursuit',
  [
    [124, -5],
    [123, 5],
  ],
  { after: objective('cell-2') },
);
fight(
  'oslona-suwnicy',
  56,
  42,
  'm02Ramp',
  [
    [44, -7],
    [41, 4],
    [36, 0],
  ],
  { after: objective('cell-2'), ...turrets([40, -5], [40, 7.5]) },
);
fight(
  'egzekutor',
  55,
  50,
  'm02Executor',
  [
    [45, 0],
    [39, -6],
    [39, 6],
  ],
  { after: objective('cell-3'), bossFor: 'executor' },
);
fight(
  'poscig-3',
  55,
  50,
  'm02Pursuit',
  [
    [95, 12.5],
    [97, 12.5],
  ],
  { after: objective('cell-3') },
);
for (const item of level.encounters)
  level.spawnPoints.push(...item.spawnPoints);
for (const [id, x, after] of [
  ['start', 215],
  ['bocznica', 166, encounter('patrol-kordon')],
  ['plac', 126, encounter('rampa')],
  ['zbiorka', 76, objective('cell-2')],
  ['ewakuacja', 26, objective('executor')],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: 90,
    zone: zone(x, 5),
    ...(after ? { after } : {}),
  });

groundDecals(level);
{
  const F = finisher(level);
  F.avoid(54.2, 13.2, 5);
  const YARD = [
    'trm_pallet_wrapped',
    'met_switchgear',
    'city_generator',
    'trm_crate_long',
    'wh_pallet_rack',
    'trm_tool_cart',
  ];
  const GATE = [
    'brk_lockers',
    'city_vending',
    'met_bench_station',
    'met_switchgear',
    'city_trash_bags',
  ];
  F.hug(3, 29, GATE, { space: 1.8 });
  F.hug(31, 129, YARD, { space: 2 });
  F.hug(131, 169, YARD, { space: 2 });
  F.hug(171, 218, GATE, { space: 2 });
  F.scatter(
    32,
    78,
    -13,
    13,
    [
      [
        ['trm_pallet_wrapped', 0, 0, 0.1],
        ['trm_pallet_wrapped_b', 1.8, 0.2, -0.1],
      ],
      [['wh_forklift', 0, 0, 0.7]],
      [
        ['trm_crate_long', 0, 0, 0.2],
        ['trm_crate_bio', 0.4, 1.7, 0],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [['trm_agv_loaded', 0, 0, 0]],
    ],
    { step: 9, lane: 2.2 },
  );
  F.scatter(
    82,
    128,
    -13,
    13,
    [
      [
        ['trm_pallet_wrapped', 0, 0, 0.1],
        ['trm_pallet_wrapped_b', 1.8, 0.2, -0.1],
      ],
      [['wh_forklift', 0, 0, 0.7]],
      [
        ['trm_crate_long', 0, 0, 0.2],
        ['trm_crate_bio', 0.4, 1.7, 0],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [['trm_agv_loaded', 0, 0, 0]],
    ],
    { step: 9, lane: 2.2 },
  );
  F.scatter(
    132,
    168,
    -11,
    11,
    [
      [
        ['trm_pallet_wrapped', 0, 0, 0.1],
        ['trm_pallet_wrapped_b', 1.8, 0.2, -0.1],
      ],
      [['wh_forklift', 0, 0, 0.7]],
      [
        ['trm_crate_long', 0, 0, 0.2],
        ['trm_crate_bio', 0.4, 1.7, 0],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [['trm_agv_loaded', 0, 0, 0]],
    ],
    { step: 9, lane: 2.2 },
  );
  F.brighten(31, 169, [-9, 9], { step: 14, near: 9 });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    30,
    225,
    [
      'brk_pipe_wall',
      'blk_noticeboard',
      'met_cable_bundle_wall',
      'mtr_citylight',
      'blk_cable_tray',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
writeFileSync(
  'src/data/levels/m02-punkt-kontrolny.json',
  JSON.stringify(level, null, 2) + '\n',
);
if (!LEVEL_ONLY)
  for (const [id, groups] of Object.entries({
    m02Patrol: [
      ['assaulter', 2],
      ['gunner', 1],
    ],
    m02Ramp: [
      ['gunner', 2],
      ['turret', 1],
    ],
    m02Guards: [
      ['assaulter', 2],
      ['gunner', 2],
    ],
    m02Pursuit: [['assaulter', 2]],
    m02Executor: [
      ['executor', 1],
      ['gunner', 2],
    ],
  })) {
    const wave = JSON.parse(
      readFileSync('src/data/waves/missionPatrol.json', 'utf8'),
    );
    Object.assign(wave, {
      id,
      maxAlive: 6,
      minSpawnDistance: 2,
      firstBreakS: id === 'm02Executor' ? 3 : 0,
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
  `M02: ${level.sections.length} sekcji, ${level.encounters.length} spotkań, ${level.blocks.length} bloków.`,
);
