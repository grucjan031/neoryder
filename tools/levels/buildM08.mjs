// M08: node tools/levels/buildM08.mjs (z katalogu repo); `--data` zapisuje też fale, wroga i misję.
import { readFileSync, writeFileSync } from 'node:fs';
import {
  boundsOf,
  dresser,
  LEVEL_ONLY,
  pile,
  groundDecals,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';

const ID = 'm08-kwarantanna';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const objective = (id) => ({ kind: 'objective', id });
const encounter = (id) => ({ kind: 'encounter', id });
const zone = (x, length, width = 28) => ({
  kind: 'box',
  position: v(x, 2),
  size: v(length, 8, width),
});
const block = (x, y, z, sx, sy, sz, material = 'concrete', model) => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
  ...(model ? { model } : {}),
});
const write = (path, data) =>
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const GREEN = '#6dff4a',
  WHITE = '#fff1d6',
  AMBER = '#ffae1a',
  BLUE = '#3d7bff',
  VIOLET = '#8a5cff';
const HALF_PI = Math.PI / 2;
const level = {
  id: ID,
  name: 'Bulwar — odcięty blok mieszkalny',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'quarantineRain',
  ambience: [
    { kind: 'radio', position: { x: 20, y: 2, z: -3 }, radiusM: 20 },
    { kind: 'beep', position: { x: 70, y: 2, z: 2 }, radiusM: 24 },
    { kind: 'hum', position: { x: 130, y: 2, z: -3 }, radiusM: 24 },
  ],
  playerSpawn: v(5),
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
  staticBatching: true,
  allies: [{ id: 'szron', spawn: v(4, 0, -2) }],
  objectiveNpcs: [],
  objectiveAfter: {},
  objectiveOrder: [
    'sluza-a',
    'grupa-a',
    'sluza-b',
    'grupa-b',
    'sluza-c',
    'grupa-c',
    'ewakuacja',
    'exit',
  ],
  objectivePositions: {
    'sluza-a': v(62),
    'grupa-a': v(82),
    'sluza-b': v(122),
    'grupa-b': v(142),
    'sluza-c': v(182),
    'grupa-c': v(202),
    ewakuacja: v(222),
    exit: v(244),
  },
};

const D = dresser(level);
const { box, hull, put, light, decal, against } = D;

// ---------- Układ: pięć odcinków o różnej szerokości, podłoga na poziomie gracza.
// Posadzka: pas środkowy z tabeli niżej, po bokach pas z `SIDES` [materiał, szerokość].
const SIDES = {
  kordon: ['kz_platform_paver', 2.4],
  'skrzydlo-a': ['kz_clinic_floor', 2.6],
  'skrzydlo-b': ['dol_hall_paver', 3.7],
  dziedziniec: ['kz_wet_floor', 8.2],
  winda: ['kz_wet_floor', 3.4],
};
const SECTIONS = [
  ['kordon', 'Kordon kwarantanny', 0, 40, 7, false, 'asphalt'],
  [
    'skrzydlo-a',
    'Skrzydło A — pralnia i szyb serwisowy',
    40,
    100,
    10,
    true,
    'blk_floor_terrazzo',
  ],
  [
    'skrzydlo-b',
    'Skrzydło B — studnia podwórza i galerie',
    100,
    160,
    12,
    false,
    'paving',
  ],
  [
    'dziedziniec',
    'Dziedziniec rozładunkowy',
    160,
    212,
    14,
    false,
    'highway_asphalt_worn',
  ],
  [
    'winda',
    'Punkt ewakuacji — winda towarowa',
    212,
    252,
    10,
    true,
    'brk_floor_epoxy',
  ],
];
for (const [id, name, start, end, half, roof, floor] of SECTIONS) {
  const center = (start + end) / 2;
  level.sections.push({ id, name, zone: zone(center, end - start, half * 2) });
  const [side, wide] = SIDES[id];
  for (let x = start; x < end; x += 4) {
    // Podwórze ma aleję przez środek i wydeptane trawniki po bokach.
    const path = id === 'skrzydlo-b' ? 3.2 : half - wide;
    box(x + 2, -0.5, 0, 4, 1, path * 2, floor);
    if (path < half - wide)
      for (const s of [-1, 1])
        box(
          x + 2,
          -0.5,
          (s * (path + half - wide)) / 2,
          4,
          1,
          half - wide - path,
          Math.floor((x - start) / 4) % 5 < 3 ? 'nat_lichen' : 'dol_hall_paver',
        );
    for (const s of [-1, 1])
      box(x + 2, -0.5, s * (half - wide / 2), 4, 1, wide, side);
  }
  // Kolizja ścian bez zmian: jedna bryła na bok, 12 m wysokości.
  for (const s of [-1, 1])
    hull(center, 6, s * (half + 0.5), end - start, 12, 1);
  if (roof) {
    box(center, 5.5, 0, end - start, 0.5, half * 2, 'concrete');
    level.rainShelters.push({
      position: v(center, 3),
      size: v(end - start, 6, half * 2),
    });
    // Podciągi i koryta kablowe pod stropem.
    for (let x = start + 6; x < end - 2; x += 12)
      box(x, 5.08, 0, 0.45, 0.36, half * 2 - 0.1, 'overpass_concrete');
    for (const [z, w] of [
      [half - 1.4, 0.5],
      [half - 2.1, 0.22],
      [1.4 - half, 0.3],
    ])
      box(
        center,
        4.78,
        z,
        end - start - 1.2,
        0.14,
        w,
        w > 0.4 ? 'metal' : 'rust',
      );
  }
}

// ---------- Przęsła parteru: kamienica z lat powodziowych, na niej to, co zdążyła przykręcić Helixa.
const lampOver = (f, u, y, color = AMBER, out = 0.95, power = 15) =>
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
const POSTERS = [
  'met_ad_oslonik',
  'mtr_ad_helixa',
  'dol_leaflet',
  'met_ad_bryzolyk',
  'mtr_ad_ramen',
  'run29_poster_park',
  'mtr_ee_cat',
  'poster_iskra_recruit',
];
/** Drzwi klatki schodowej z lampą. */
const entry = (color = AMBER) => ({
  w: 1.6,
  h: 2.6,
  back: 'metal',
  items: [{ model: 'city_door', scale: 1.04, flush: true }],
  on: (f, u) => lampOver(f, u, 3.05, color),
});
const flat = {
  w: 1.56,
  h: 2.52,
  back: 'metal',
  items: [{ model: 'kz_home_door', u: -0.14, flush: true }],
};
const shutter = {
  w: 3.06,
  h: 3.02,
  back: 'metal',
  items: [{ model: 'city_shutter', flush: true }],
};
/** Zamknięty lokal: krata, za nią towar i świetlówka. */
const shop = (goods, bar, scale = 1) => ({
  w: 4.04,
  h: 3.6,
  back: 'kz_clinic_tile',
  depth: 1.45,
  items: [
    { model: 'mall_shutter_grille', out: -0.12 },
    ...goods.map(([model, u, k = scale]) => ({
      model,
      u,
      out: -1.42 - boundsOf(model).min[2] * k,
      scale: k,
    })),
  ],
  on(f, u) {
    f.mount(bar, u, 3.45, -0.75, 0.8);
  },
});
/** Pełny mur z tym, co na nim wisi. */
const bare = (w, h, on) => ({ w, h, depth: 0.01, items: [], on });
const posterWall = (w = 3) =>
  bare(w, 4, (f, u) => {
    f.poster(D.next(POSTERS), u - w / 5, 1.75, 1.35);
    f.poster(D.next(POSTERS), u + w / 4, 1.95, 1.05);
    f.mount('city_ac_unit', u, 3.05, 0);
  });
const dock = (model, color = AMBER) => ({
  w: 4.56,
  h: 5.1,
  back: 'metal',
  items: [{ model, flush: true }],
  on(f, u, n) {
    lampOver(f, u, 5.35, color, 0.9);
    f.paint('leak_streak', u + (n % 2 ? 1.7 : -1.6), 6.6, 0.9, 2.2, 0.6);
  },
});
/** Zabudowa Helixy: białe moduły śluzy sanitarnej. */
const helixa = (model) => ({ w: 3, h: 3.6, back: 'metal', items: [{ model }] });
const washers = (columns) => ({
  w: columns * 0.74 + 0.1,
  h: 2.5,
  back: 'kz_clinic_tile',
  items: Array.from({ length: columns * 2 }, (_, i) => ({
    model: 'blk_washer',
    u: ((i % columns) - (columns - 1) / 2) * 0.74,
    y: i < columns ? 0.12 : 1.24,
    flush: true,
  })),
  on(f, u, _n, base) {
    const w = columns * 0.74;
    f.slab(u - w / 2, u + w / 2, base + 1.1, base + 1.2, -0.06, -0.7, 'metal');
    f.mount('trm_led_bar_green', u, base + 2.86, 0.19, w / 4 > 1 ? 1 : w / 4);
  },
});
const lockers = {
  w: 2.26,
  h: 2.12,
  back: 'metal',
  items: [{ model: 'lab_locker_bank', flush: true, scale: 0.9 }],
};
const pipes = {
  w: 4.05,
  h: 3.65,
  back: 'kz_clinic_tile',
  items: [{ model: 'fus_wall_pipe_manifold', flush: true }],
};
const lift = {
  w: 2.3,
  h: 2.82,
  back: 'metal',
  items: [{ model: 'blk_elevator', u: -0.18, flush: true }],
  on: (f, u) => lampOver(f, u, 3.25, WHITE),
};
const noticeWall = bare(3.2, 4, (f, u) => {
  f.poster(
    D.next(['brk_laundry_note', 'brk_med_note', 'mtr_ee_cat']),
    u - 0.95,
    1.85,
    0.85,
  );
  f.poster(
    D.next(['run30_laundry', 'met_ad_oslonik', 'run30_rules']),
    u + 0.1,
    1.95,
    1.1,
  );
  f.poster(
    D.next(['mtr_ee_ksero', 'gol_note_safety', 'dol_menu']),
    u + 1.05,
    1.8,
    0.8,
  );
  f.mount('blk_radiator', u, 0.12, 0.08);
});

/** Parter z przęseł, gzyms i piętra z oknami do 12 m. */
const street = (
  from,
  to,
  half,
  s,
  bays,
  { top = 4.4, pier = 'run10_brick', ...extra } = {},
) => {
  const f = D.wall({
    face: s * half,
    into: -s,
    from,
    to,
    top,
    bays,
    pier,
    upper: pier,
    back: pier,
    depth: 1.5,
    collision: false,
    group: 2,
    ...extra,
  });
  if (top < 12) {
    f.slab(from, to, top, 12, 0, -1.9, 'facade');
    f.slab(from + 0.05, to - 0.05, top - 0.12, top + 0.16, 0.16, 0, 'trim');
  }
  return f;
};
const APTEKA = {
  ...shop(
    [
      ['bw_pharmacy_dispenser', -0.95],
      ['bw_sample_fridge', 0.95],
    ],
    'trm_led_bar_green',
  ),
};
const SPOZYWCZY = shop(
  [
    ['blm_tech_shelf', -0.9],
    ['blm_tech_shelf', 1],
  ],
  'trm_led_bar_amber',
);
street(0, 40, 7, -1, [
  APTEKA,
  entry(),
  shutter,
  posterWall(),
  entry(WHITE),
  shutter,
  posterWall(),
]);
street(0, 40, 7, 1, [
  posterWall(),
  shutter,
  entry(),
  SPOZYWCZY,
  posterWall(),
  entry(WHITE),
  shutter,
]);

const LAUNDRY = { top: 5.25, pier: 'blk_wall_corridor' };
street(
  40,
  100,
  10,
  -1,
  [washers(6), flat, noticeWall, washers(5), lift, pipes, flat],
  LAUNDRY,
);
street(
  40,
  100,
  10,
  1,
  [lockers, washers(5), entry(WHITE), pipes, noticeWall, flat, washers(6)],
  LAUNDRY,
);

const YARD = { pier: 'pst_wall_brick', top: 4 };
street(
  100,
  160,
  12,
  -1,
  [
    flat,
    posterWall(2.6),
    shutter,
    entry(WHITE),
    lockers,
    flat,
    posterWall(2.6),
  ],
  YARD,
);
street(
  100,
  160,
  12,
  1,
  [shutter, flat, posterWall(2.6), entry(WHITE), SPOZYWCZY, flat],
  YARD,
);

const DOCKS = { pier: 'overpass_concrete', top: 6.6, group: 1 };
street(
  160,
  212,
  14,
  -1,
  [dock('trm_shutter'), pipes, dock('kz_gate_shutter', WHITE), posterWall()],
  DOCKS,
);
street(
  160,
  212,
  14,
  1,
  [pipes, dock('kz_gate_shutter'), posterWall(), dock('trm_shutter', WHITE)],
  DOCKS,
);

const dirty = (a, b) => ({
  w: 6.1,
  h: 3.7,
  back: 'mtr_tunnel_lining',
  items: [
    { model: a, u: -1.52, proud: 0.25 },
    { model: b, u: 1.52, proud: 0.25 },
  ],
});
const LIFT_HALL = { pier: 'overpass_concrete', top: 5.25, group: 1 };
street(
  212,
  252,
  10,
  -1,
  [
    dirty('run32_wall_dirty_pipes', 'run32_wall_dirty_fusebox'),
    helixa('run32_wall_plain'),
    dirty('run32_wall_dirty_vent', 'run32_wall_dirty_boards'),
    entry(WHITE),
  ],
  LIFT_HALL,
);
street(
  212,
  252,
  10,
  1,
  [
    entry(WHITE),
    dirty('run32_wall_dirty_shelf', 'run32_wall_dirty_hoses'),
    dirty('run32_wall_dirty_fusebox', 'run32_wall_dirty_pipes'),
  ],
  LIFT_HALL,
);

// ---------- Czoła odcinków. Kolizja jak dotąd, widok z przęseł.
hull(-0.5, 6, 0, 1, 12, 16);
hull(252.5, 6, 0, 1, 12, 22);
for (const s of [-1, 1]) {
  box(212, 6, s * 12.02, 1, 12, 4, 'facade');
  box(39.48, 6, s * 9.5, 1, 12, 3, 'facade');
  box(99.48, 6, s * 12, 1, 12, 2, 'facade');
  box(159.48, 6, s * 14, 1, 12, 2, 'facade');
}
{
  // Za plecami gracza: brama kordonu, którą właśnie zamknięto.
  const f = D.wall({
    axis: 'z',
    face: 0,
    into: 1,
    from: -7,
    to: 7,
    top: 4.4,
    bays: [
      helixa('run32_wall_pass'),
      {
        w: 6.05,
        h: 4.3,
        back: 'metal',
        items: [{ model: 'trm_shutter', scale: 1.33, flush: true }],
      },
      helixa('run32_wall_screen'),
    ],
    pier: 'run32_panel',
    collision: false,
    depth: 0.75,
  });
  f.slab(-8, 8, 4.4, 12, 0, -1.2, 'facade');
  f.slab(-7, 7, 4.3, 4.55, 0.14, 0, 'trim');
  f.sign('neon', 'stn_sign_kontrola', 0, 5.3, 3.4, 1.3, WHITE, 0.06);
}

// ---------- Zamknięcia odcinków: każda przegroda inna, przejazd 6 × 4 m i kolizja bez zmian.
const cleanFaces = {
  front: {
    bays: [
      helixa('run32_wall_pass'),
      helixa('run32_wall_screen'),
      helixa('run32_wall_gauge'),
    ],
    pier: 'run32_panel',
    upper: 'run32_panel',
    group: 3,
    pierMin: 0.3,
  },
  back: {
    bays: [helixa('run32_wall_plain')],
    pier: 'run32_panel',
    upper: 'run32_panel',
    group: 3,
    pierMin: 0.3,
  },
};
const brickFaces = {
  front: {
    bays: [
      flat,
      bare(2.2, 4, (f, u) => {
        f.poster(D.next(POSTERS), u, 1.9, 1.5);
        f.mount('kz_breaker', u - 0.7, 1, 0.02, 0.8);
      }),
    ],
    pier: 'blk_wall_corridor',
    upper: 'blk_wall_corridor',
    group: 2,
  },
  back: {
    bays: [bare(3, 4, (f, u) => f.poster(D.next(POSTERS), u, 1.9, 1.5))],
    pier: 'pst_wall_brick',
    upper: 'pst_wall_brick',
    group: 2,
  },
};
const dockFaces = {
  front: {
    bays: [dirty('run32_wall_dirty_fusebox', 'run32_wall_dirty_boards')],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    pierMin: 0.2,
  },
  back: {
    bays: [bare(3, 4, (f, u) => f.poster(D.next(POSTERS), u, 1.9, 1.5))],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
  },
};
// Krata jest jednostronna: druga, odwrócona, pokazuje pręty także od strony odcinka za bramą.
const bars = {
  models: [
    ['res_holding_cage_bars', 1.5],
    ['res_holding_cage_bars', 1.5, 0, HALF_PI, 0.15],
  ],
  open: 'lift',
};
const fenceGate = {
  models: [
    ['run32_gate', 1.36, -1.5],
    ['run32_gate', 1.36, 1.5],
  ],
  open: 'slide',
  axis: 'z',
  travelM: 6.1,
};
const roller = (model, scale) => ({ models: [[model, scale]], open: 'roll' });
function gate(
  id,
  x,
  half,
  after,
  { faces, look, sign, posters, roofed = false },
) {
  const f = D.partition({
    x,
    half,
    top: 8,
    faces: { front: { ...faces.front }, back: { ...faces.back } },
    lintel:
      faces.front.pier === 'run32_panel' ? 'run32_panel' : 'overpass_concrete',
  });
  D.gate(id, block(x, 2, 0, 0.4, 4, 6, 'metal'), after, {
    ...look,
    models: look.models.map(
      ([model, scale, z = 0, yaw = -HALF_PI, dx = 0]) => ({
        model,
        position: v(x + dx, 0, z),
        yaw,
        scale,
      }),
    ),
  });
  // Ościeża z taśmą, zielona listwa i tablica: z daleka widać, którędy dalej.
  for (const s of [-1, 1]) {
    f.slab(
      s * 3 - 0.13 + s * 0.13,
      s * 3 + 0.13 + s * 0.13,
      0,
      4.02,
      0.07,
      0,
      'hazard_stripes_worn',
    );
  }
  f.slab(-3.26, 3.26, 4.02, 4.2, 0.09, 0, 'trim');
  put('trm_led_bar_green', x - 0.72, 4.12, 0, -HALF_PI, 1.3);
  light(x - 1.3, 3.8, 0, GREEN, 22, 11);
  const [texture, w, h] = sign;
  f.sign('neon', texture, 0, roofed ? 4.72 : 5.1, w, h, WHITE, 0.08);
  for (const [texture2, u, y, h2] of posters ?? [])
    f.poster(texture2, u, y, h2);
}
gate('gate-kordon', 39, 7, encounter('kordon'), {
  faces: cleanFaces,
  look: fenceGate,
  sign: ['lab_checkpoint', 3.4, 1.25],
  posters: [
    ['mtr_ad_helixa', -5, 5.4, 2],
    ['bio_hazard_sign', 5, 5.3, 1.3],
  ],
});

const groups = [
  ['a', 62, 82, 10, 3],
  ['b', 122, 142, 12, 3],
  ['c', 182, 202, 14, 4],
];
const LOCKS = {
  'gate-sluza-a': {
    faces: brickFaces,
    look: bars,
    sign: ['run32_sign_pralnia', 2.4, 0.9],
    roofed: true,
  },
  'gate-grupa-a': {
    faces: brickFaces,
    look: roller('trm_shutter', 1.33),
    sign: ['med_sign_atrium', 2.4, 0.9],
    roofed: true,
  },
  'gate-sluza-b': {
    faces: cleanFaces,
    look: roller('kz_gate_shutter', 1.33),
    sign: ['stn_sign_kontrola', 3.2, 1.25],
    posters: [
      ['run18_mural_medic', -7.4, 6, 2.6],
      ['mtr_ad_helixa', 7.4, 6, 2.6],
    ],
  },
  'gate-grupa-b': {
    faces: cleanFaces,
    look: fenceGate,
    sign: ['targ_sign_dostawy', 3.6, 1.25],
    posters: [
      ['mtr_ad_helixa', -7.4, 6, 2.6],
      ['bio_hazard_sign', 7.4, 6, 1.8],
    ],
  },
  'gate-sluza-c': {
    faces: dockFaces,
    look: roller('ab_shutter_door_closed', 1.2),
    sign: ['stn_sign_bagaz', 3.4, 1.25],
    posters: [
      ['boss2_banner', 8.4, 6, 2.4],
      ['met_ad_dalejtor', -8.4, 6, 2.4],
    ],
  },
  'gate-grupa-c': {
    faces: dockFaces,
    look: roller('trm_shutter', 1.33),
    sign: ['stn_sign_winda', 3.4, 1.25],
    posters: [
      ['mural_spark', -8.4, 6, 2.4],
      ['brk_poster_boots', 8.4, 6, 2.4],
    ],
  },
};
for (const [key, lock, safe, half, count] of groups) {
  const fight = `oslona-${key}`;
  level.objectiveAfter[`sluza-${key}`] = encounter(fight);
  gate(
    `gate-sluza-${key}`,
    lock + 4,
    half,
    objective(`sluza-${key}`),
    LOCKS[`gate-sluza-${key}`],
  );
  gate(
    `gate-grupa-${key}`,
    safe + 8,
    half,
    objective(`grupa-${key}`),
    LOCKS[`gate-grupa-${key}`],
  );
  // Punkt zborny oznacza wejście grupy do bezpiecznego szybu, poza linią ognia.
  const wall = D.frame({ face: -half, into: 1 });
  wall.sign('neon', 'arrow', safe, 3.2, 2.5, 1, GREEN);
  wall.mount('trm_led_bar_green', safe, 2.65, 0.19, 0.6);
  light(safe, 2.75, -half + 0.95, GREEN, 16, 10);
  decal('med_floor_cross', safe, -half + 2.2, 2, 2, 0, 0.9);
  decal('floor_hazard', safe, 0, 5, 5, 0, 0.35);
  for (let n = 0; n < count; n++)
    level.objectiveNpcs.push({
      objective: `grupa-${key}`,
      spawn: v(lock + 8 + n * 1.4, 0, -half + 2),
      yawDeg: 0,
    });
  for (const [x, z] of [
    [lock - 10, 4],
    [lock - 3, -4],
    [safe, 5],
  ])
    level.blocks.push(
      block(x, 0.795, z, 1.212, 1.59, 1.256, 'metal', 'city_crates'),
    );
  put('city_generator', safe + 4, 0, half - 2, Math.PI);
  hull(safe + 4, 0.7, half - 2, 1.6, 1.4, 1.1);
}
// Osłony grup: koce, walizki i wózek przy ścianie, za którą czekali.
for (const [x, half] of [
  [68.4, 10],
  [128.3, 12],
  [188.2, 14],
]) {
  const at = { face: -half, into: 1 };
  against('blk_suitcase', at, x);
  against('blk_bags', at, x + 7.4);
  D.frame(at).mount('run32_hamper', x - 0.4 + 9.6, 0, 0.48);
}

// ---------- Warstwy posadzki: krawężniki, pasy ruchu, dylatacje i wpusty zamiast pustych płyt.
const paint = (x, z, w, h, yaw, tint, opacity = 0.8) =>
  decal('floor_lane_line', x, z, w, h, yaw, opacity, tint ? { tint } : {});
const SEAM = '#1b2030';
// Kordon: krawężnik, przerywana oś jezdni i pasy przed punktem kontrolnym.
for (const s of [-1, 1]) {
  for (let x = 4; x < 40; x += 8) paint(x, s * 4.6, 8, 0.6, 0, '#8d93a6', 0.9);
  D.line(28, s * 3.6, 38.6, s * 3.6);
}
for (const x of [3, 9.5, 19.5, 26, 32]) paint(x, 0, 3, 0.7, 0);
for (const z of [-3, -1, 1, 3]) paint(39, z, 3, 1.1, 0, null, 0.7);
// Pralnia: ciąg pieszy wzdłuż osi i wpusty przy pralkach.
for (const s of [-1, 1])
  for (const [a, b] of [
    [40.4, 65],
    [67, 89],
    [91, 99.4],
  ])
    D.line(a, s * 3.2, b, s * 3.2);
for (const [x, z] of [
  [48, -6.6],
  [56, -6.6],
  [74, 7],
  [96, 6.6],
])
  decal('res_drain_stain', x, z, 1.6, 1.6, 0, 0.85);
decal('med_floor_wayline', 53, 0, 9, 1, 0, 0.75);
decal('med_floor_wayline', 78.6, 0, 9, 1, 0, 0.75);
// Studnia: rynsztok pod krawędzią galerii, dylatacje i oś ewakuacji.
for (const s of [-1, 1])
  for (let x = 104; x < 160; x += 8) paint(x, s * 8.3, 8, 0.8, 0, SEAM, 0.9);
for (let x = 100; x < 160; x += 20)
  for (const s of [-1, 1]) {
    paint(x + 6, s * 3.2, 12, 0.7, 0, '#8d93a6', 0.9);
    for (const e of [0, 12])
      paint(x + e, s * 5.75, 5.1, 0.7, HALF_PI, '#8d93a6', 0.9);
  }
for (let x = 104; x < 160; x += 8) paint(x, 0, 6.3, 0.45, HALF_PI, SEAM, 0.8);
for (const x of [106, 116, 148.5])
  decal('med_floor_wayline', x, 0, 7, 1, 0, 0.75);
for (const [x, z] of [
  [109, 6.8],
  [124, -6.8],
  [147, 6.8],
  [156, -6.8],
])
  decal('res_drain_stain', x, z, 1.8, 1.8, 0, 0.9);
// Dziedziniec: jezdnia dla wózków między betonowymi rampami, stanowiska i strefy zakazu.
for (const s of [-1, 1])
  for (const [a, b] of [
    [160.4, 185],
    [187, 209],
  ])
    D.line(a, s * 5.8, b, s * 5.8);
for (const x of [168, 176, 184, 192, 200, 208])
  for (const s of [-1, 1]) paint(x, s * 9.9, 7.9, 0.45, HALF_PI, SEAM, 0.85);
for (const x of [163, 175, 190, 205])
  decal('run32_lane', x, 0, 5.6, 3.4, 0, 0.75);
for (const [x, s] of [
  [180, -1],
  [201, -1],
  [181, 1],
  [203, 1],
])
  decal('floor_pallet_bay', x, s * 11, 4.4, 3, 0, 0.8);
for (const [x, z] of [
  [170, -8.6],
  [189, 9],
  [207, -8.6],
])
  decal('res_drain_stain', x, z, 1.8, 1.8, 0, 0.9);
// Winda: pole obrony i droga do kraty.
for (const s of [-1, 1]) {
  D.line(212.4, s * 6.6, 235, s * 6.6);
  D.line(237, s * 4.2, 251, s * 4.2);
  decal('floor_pallet_bay', 228.6, s * 8.2, 4, 2.8, 0, 0.8);
}
for (const x of [216, 224, 232, 240]) paint(x, 0, 13, 0.45, HALF_PI, SEAM, 0.7);
decal('floor_pallet_bay', 242, 0, 5, 5, 0, 0.8);

// ---------- Kordon: porzucony wóz, śluza sanitarna, płoty i taśma.
put('city_wrecked_car', 24, 0, 4);
hull(24, 0.8, 4, 2.2, 1.6, 4);
{
  const north = { face: -7, into: 1 },
    south = { face: 7, into: -1 };
  against('lab_hazmat_suit_rack', north, 13.9);
  against('bw_med_cart', north, 16.2, { turn: HALF_PI });
  against('lab_decon_shower', south, 13.4);
  against('bw_treatment_bed', south, 16.4, { turn: HALF_PI });
  against('city_dumpster', north, 33.8);
  against('city_trash_bags', north, 35.4);
  against('blk_bicycle', south, 33.6);
  against('run32_fence', south, 28.6);
  against('run32_fence', south, 30.8);
}
decal('med_quarantine_tape', 8.2, 0, 13, 0.9, HALF_PI, 0.9);
decal('med_quarantine_tape', 36.4, 0, 13, 0.9, HALF_PI, 0.9);
decal('med_floor_helix_logo', 14.5, 0, 4.4, 4.4, -HALF_PI, 0.7);
decal('lab_biohazard_warning', 36.6, 4.6, 1.6, 1.6, -HALF_PI, 0.85);
decal('oil_stain', 24.6, 1.6, 3.2, 3.2, 0.4, 0.8);
decal('ab_glass_shards', 26.6, 2.8, 2, 2, 0.8, 0.9);

// ---------- Pralnia: bęben, magiel, suszarnie; wzdłuż ścian, środek wolny jak dotąd.
for (const x of [46, 50, 54]) {
  put('run32_washer', x, 0, -8.1);
  hull(x, 0.9, -8, 2, 1.8, 1.6);
}
box(50, 2.55, -8.1, 10.4, 0.16, 0.3, 'rust');
{
  const north = { face: -10, into: 1 },
    south = { face: 10, into: -1 };
  against('run32_hamper', north, 58.1);
  against('run30_mangle', south, 57.2);
  against('run30_sheets', south, 61.8, { gap: 0.9 });
  against('run32_hamper', south, 53.8);
  against('run30_sheets', south, 77.5, { gap: 0.9 });
  against('lab_locker_bench', south, 72.6);
  against('blk_drying_rack', south, 80.4);
  against('blk_stroller', north, 80.6, { turn: 0.4 });
  against('run30_sheets', south, 95.4, { gap: 0.9 });
  against('blk_bicycle', north, 93.6);
  against('run32_hamper', north, 97);
  put('run30_cat', 72.9, 0.53, 9.68, 2.6);
}
for (const [x, z, w] of [
  [48, -5.6, 4.6],
  [71, 6.6, 3.8],
  [93, -5.4, 4],
])
  decal('puddle2', x, z, w, w * 0.6, 0.2, 0.8);
decal('mall_wet_footprints', 60, -1.6, 4.4, 2.2, -HALF_PI, 0.6);
decal('res_drain_stain', 52, -5.4, 2, 2, 0, 0.8);

// ---------- Studnia podwórza: galerie z drzwiami mieszkań, pranie i życie sprzed kwarantanny.
const GALLERY_Y = 4.4;
for (const s of [-1, 1]) {
  box(128, 4.2, s * 10, 48, 0.4, 3.5, 'concrete');
  // Balustrada: bryła jak dotąd, widok z przęseł barierki.
  hull(128, 4.9, s * 8.3, 48, 1.1, 0.15);
  for (let i = 0; i < 12; i++)
    put('lab_catwalk_rail', 106 + i * 4, GALLERY_Y, s * 8.3);
  box(128, 4.06, s * 8.3, 47.9, 0.42, 0.14, 'trim');
  for (let x = 107; x < 152; x += 6)
    box(x, 3.86, s * 10.1, 0.28, 0.3, 3.3, 'metal');

  const f = D.frame({ face: s * 12, into: -s });
  // Drzwi i okna mieszkań na galerii: nad pasem parteru leży już elewacja z oknami.
  [106, 113, 121, 131, 139, 147].forEach((x, i) => {
    f.mount(i % 2 ? 'kz_home_door' : 'city_door', x, GALLERY_Y, 0.02, 1.02);
    f.lamp(
      i % 3 ? 'kz_lamp_amber' : 'kz_lamp_white',
      x + 1.4,
      GALLERY_Y + 2.1,
      0.8,
      i % 3 ? AMBER : WHITE,
      16,
      9,
      { dy: -0.25 },
    );
  });
  const rail = { face: s * 8.42, into: s };
  for (const x of s < 0 ? [109, 127, 143.5] : [117, 135])
    D.frame(rail).mount('run30_sheets', x, GALLERY_Y, 0.4, 0.8);
  for (const [model, x] of s < 0
    ? [
        ['kz_balcony_seat', 117],
        ['blk_plant', 124.4],
        ['blk_bicycle', 134.6],
      ]
    : [
        ['blk_plant', 109.4],
        ['kz_balcony_seat', 125.8],
        ['blk_drying_rack', 143.6],
      ]) {
    f.mount(model, x, GALLERY_Y, 0.5);
    hull(x, GALLERY_Y + 0.5, s * 11.5, 0.7, 1, 0.7);
  }
}
{
  const north = { face: -12, into: 1 },
    south = { face: 12, into: -1 };
  against('hw_camp_tent_ridge', south, 133.4, { turn: HALF_PI });
  against('lab_hazmat_suit_rack', south, 136.9);
  against('bw_med_cart', south, 130.4, { turn: HALF_PI });
  against('bw_treatment_bed', north, 119.6, { turn: HALF_PI });
  against('lab_locker_bench', north, 104.4);
  against('blk_bicycle', south, 104.2);
  against('city_dumpster', south, 117.4);
  against('city_trash_bags', south, 119.2);
  against('blk_stroller', north, 145.6, { turn: 0.3 });
  against('lab_locker_bench', south, 154.8);
  against('blk_plant', north, 153.4);
}
decal('run33_klasy', 112.6, -5.4, 1.5, 4.2, HALF_PI, 0.8);
decal('met_kids_chalk', 134, 4.4, 2.8, 2.2, -HALF_PI, 0.8);
decal('med_quarantine_tape', 120.2, 0, 15, 0.9, HALF_PI, 0.9);
decal('med_floor_helix_logo', 133.6, 7.2, 3.2, 3.2, Math.PI, 0.7);
D.frame({ face: -12, into: 1 }).poster(
  'med_plaque_k112',
  149.6,
  1.7,
  0.34,
  0.014,
  'decals',
);

// ---------- Dziedziniec rozładunkowy: palety pod murem, wanna ściekowa, boczna bariera laserowa.
level.blocks.push(
  block(
    174,
    1.3,
    9,
    6.058,
    2.6,
    2.438,
    'container_olive',
    'port_container_20_olive',
  ),
);
{
  const north = { face: -14, into: 1 },
    south = { face: 14, into: -1 };
  {
    const b = { x: 166.4, z: -12.72 };
    level.blocks.push(
      block(
        b.x,
        1.3,
        b.z,
        6.058,
        2.6,
        2.438,
        'container_navy',
        'port_container_20_olive',
      ),
    );
  }
  against('trm_pallet_wrapped_b', north, 178.6);
  against('run32_pallet', south, 181.6);
  against('trm_pallet_wrapped', south, 165);
  against('run32_drums', south, 197.6);
  against('trm_pallet_wrapped_b', north, 206.8);
  against('run32_pallet', north, 200.8);
  against('city_dumpster', south, 206.6);
  against('lab_hazmat_suit_rack', south, 193.4);
}
for (const x of [165, 193])
  for (const s of [-1, 1])
    decal('floor_pallet_bay', x, s * 11.6, 4.4, 3, 0, 0.8);
decal('tire_marks', 171, 2.6, 9, 3, 0.1, 0.8);
decal('tire_marks', 198, -3.4, 9, 3, -0.15, 0.7);
decal('oil_stain', 178, 5.6, 3, 3, 0.7, 0.8);
level.hazards.push({
  id: 'bariera-rampy',
  kind: 'laser_gate',
  from: v(172, 1, -13),
  to: v(172, 1, -6),
  cycle: { onS: 2, offS: 2, offsetS: 0 },
});

// ---------- Winda: obrona przed kratą, wyjście dopiero po pełnym odliczaniu.
gate('gate-winda', 236, 10, objective('ewakuacja'), {
  faces: dockFaces,
  look: bars,
  sign: ['med_sign_winda', 2.4, 0.9],
  roofed: true,
});
for (const s of [-1, 1]) {
  box(245, 3, s * 5, 1, 6, 0.5, 'crane_paint');
  D.cover(220, s * 5, 3, 1.2, 1, pile(['gol_barrier', 0, 0]));
}
box(245, 5.02, 0, 1, 0.44, 9.5, 'crane_paint');
{
  const f = D.wall({
    axis: 'z',
    face: 252,
    into: -1,
    from: -10,
    to: 10,
    top: 5.25,
    bays: [
      helixa('run32_wall_dirty_vent'),
      {
        w: 5.9,
        h: 4.95,
        back: 'steel_grating',
        depth: 1.2,
        items: [{ model: 'bw_freight_lift_frame', scale: 1.17, out: -0.62 }],
        on(g, u) {
          g.mount('trm_led_bar_green', u, 4.2, -0.9, 0.8);
        },
      },
      helixa('run32_wall_dirty_pipes'),
    ],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    collision: false,
    depth: 1.5,
  });
  f.sign('neon', 'arrow', 4.4, 4.3, 2, 0.8, GREEN);
  put('trm_led_bar_green', 245, 4.8, 0, HALF_PI, 1.5);
  light(245, 4.35, 0, GREEN, 22, 12);
  const north = { face: -10, into: 1 },
    south = { face: 10, into: -1 };
  against('trm_pallet_wrapped', north, 227.4);
  against('run32_drums', south, 226.6);
  against('bw_treatment_bed', south, 215.6, { turn: HALF_PI });
  against('bw_med_cart', north, 216, { turn: HALF_PI });
  against('trm_pallet_wrapped_b', south, 240.4);
  against('run32_pallet', north, 241);
}
decal('floor_hazard', 222, 0, 6, 6, 0, 0.6);
decal('med_floor_wayline', 230, 0, 9, 1, 0, 0.8);

// ---------- Światło: na zewnątrz lampy na przewieszkach, w środku oprawy pod stropem.
for (const [, , start, end, half, roof] of SECTIONS)
  for (let x = start + 4; x < end; x += roof ? 10 : 12) {
    if (level.gates.some((g) => Math.abs(g.block.position.x - x) < 1.4)) x += 2;
    if (roof) {
      put('wh_ceiling_lamp', x, 4.72, start === 40 ? -2 : 0, HALF_PI);
      // Zgaszone oprawy bocznych rzędów i trasa kablowa: oszczędny tryb kwarantanny.
      for (const z of [-6, 6]) put('wh_ceiling_lamp', x + 3, 4.72, z, HALF_PI);
      for (const s of [-1, 1])
        put('wh_ceiling_run', x + 1, 5.2, s * (half - 3.4), 0);
      light(x, 4.5, start === 40 ? -2 : 0, WHITE, start === 40 ? 24 : 28, 16);
    } else {
      box(x, 7.06, 0, 0.05, 0.05, half * 2, 'metal');
      put('wh_ceiling_lamp', x, 6.55, 0, HALF_PI);
      light(x, 6.3, 0, WHITE, half > 13 ? 70 : 46, half > 13 ? 23 : 19);
    }
  }
for (const [x, half] of [
  [5, 7],
  [20, 7],
  [31, 7],
  [104, 12],
  [116, 12],
  [137, 12],
  [153, 12],
  [167, 14],
  [180, 14],
  [196, 14],
]) {
  decal(
    D.next(['puddle1', 'puddle2']),
    x,
    D.next([-2.6, 3.4, -4.2]),
    4.6,
    2.6,
    x % 3,
    0.9,
  );
  decal('crack_floor', x + 3.4, D.next([4.2, -5, 2]), 2.4, 2.4, x % 5, 0.8);
  level.ambientFx.push({
    kind: 'drip',
    position: v(x + 2, 4.2, -half + 0.6),
    rate: 1,
  });
}
for (const [x, z] of [
  [10, 5.8],
  [60, 8.6],
  [92, -8.6],
  [121, -10.4],
  [157, 10.4],
  [185, -12.4],
  [232, 8.4],
]) {
  decal('manhole', x, z, 1.4, 1.4, 0, 0.9);
  level.ambientFx.push({ kind: 'steam', position: v(x, 0, z), rate: 2 });
}
for (const [, , , end] of SECTIONS.slice(0, 4)) {
  decal('floor_arrow', end - 8, 0, 2.2, 2.2, -HALF_PI, 0.8);
  decal('floor_stop', end - 3, 0, 3, 1, -HALF_PI, 0.9);
}
// Szyldy nad parterem: apteka, spożywczak, pralnia; dalej kierunki.
for (const [x, s, half, y, texture, w, h, tint] of [
  [3, -1, 7, 5.4, 'med_sign_apteka', 3.6, 1.35, GREEN],
  [27, 1, 7, 5.4, 'open', 2.4, 1.2, GREEN],
  [30, -1, 7, 6.6, 'hotel', 2.8, 1.2, VIOLET],
  [13, 1, 7, 6.8, 'implants', 3, 1.2, BLUE],
  [163, -1, 14, 7.6, 'targ_sign_dostawy', 4, 1.5, WHITE],
  [200, -1, 14, 7.6, 'warsztat', 4, 1.6, GREEN],
  [115, -1, 12, 8.6, 'karaoke', 3.2, 1.3, VIOLET],
  [140, 1, 12, 8.6, 'bar_mleczny', 3, 1.5, AMBER],
]) {
  D.frame({ face: s * half, into: -s }).sign(
    'neon',
    texture,
    x,
    y,
    w,
    h,
    tint,
    0.08,
  );
}
for (const [id, x, wave, after] of [
  ['kordon', 16, 'm08Kordon'],
  ['oslona-a', 48, 'm08Skrzydlo', encounter('kordon')],
  ['oslona-b', 108, 'm08Skrzydlo', objective('grupa-a')],
  ['oslona-c', 168, 'm08Rampa', objective('grupa-b')],
])
  level.encounters.push({
    id,
    zone: zone(x + 7, 28),
    wave,
    spawnPoints: [
      { x: x + 10, z: -3 },
      { x: x + 13, z: 3 },
      { x: x + 8, z: 0 },
    ],
    ...(after ? { after } : {}),
  });
for (let index = 0; index < 2; index++)
  level.encounters.push({
    id: `ewakuacja-${index + 1}`,
    zone: zone(222, 20),
    wave: index ? 'm08Rozstrojeni' : 'm08Rampa',
    reinforcementFor: `ewakuacja:${index}`,
    spawnPoints: [
      { x: 212, z: -6 },
      { x: 212, z: 6 },
      { x: 196.5, z: 10.5 },
    ],
  });
level.spawnPoints = level.encounters.flatMap((item) => item.spawnPoints);
for (const [id, x, after] of [
  ['start', 5],
  ['skrzydlo-a', 43, encounter('kordon')],
  ['skrzydlo-b', 103, objective('grupa-a')],
  ['dziedziniec', 163, objective('grupa-b')],
  ['winda', 214, objective('grupa-c')],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: -90,
    zone: zone(x, 4),
    ...(after ? { after } : {}),
  });
groundDecals(level);
{
  const F = finisher(level);
  F.repaint(-1, 253, { concrete: 'concrete_raw_cast' }, (b) => b.size.y > 1.5);
  const CORDON = [
    'city_dumpster',
    'met_switchgear',
    'city_vending',
    'city_trash_bags',
    'met_field_cot',
  ];
  const WARD = [
    'met_field_cot',
    'brk_lockers',
    'trm_parcel_shelf',
    'met_vent_unit',
    'met_bench_station',
  ];
  const DOCK = [
    'trm_pallet_wrapped',
    'wh_pallet_rack',
    'met_switchgear',
    'trm_crate_bio',
    'trm_tool_cart',
    'city_generator',
  ];
  F.hug(3, 39, CORDON, { lane: 2.8, space: 2 });
  F.hug(41, 99, WARD, { space: 1.8 });
  F.hug(101, 159, WARD, { space: 1.8 });
  F.hug(161, 211, DOCK, { space: 1.6 });
  F.hug(213, 250, DOCK, { space: 1.6 });
  F.scatter(
    162,
    210,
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
    { step: 8.5, lane: 2.2 },
  );
  F.scatter(
    214,
    248,
    -9,
    9,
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
    { step: 8.5, lane: 2.2 },
  );
  F.scatter(
    102,
    158,
    -11,
    11,
    [
      [
        ['met_booth_table', 0, 0, 0.2],
        ['met_crate_seat', 1.6, 0.6, 0.9],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [
        ['met_market_crates', 0, 0, 0.3],
        ['city_crates', 1.9, 0.2, -0.2],
      ],
      [
        ['trm_crate_long', 0, 0, 0.1],
        ['city_generator', 0.4, 2, 0],
      ],
    ],
    { step: 9, lane: 2.2 },
  );
  F.brighten(41, 250, [-7, 7], { step: 13, near: 9 });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    40,
    250,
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
write(`src/data/levels/${ID}.json`, level);

if (!LEVEL_ONLY) {
  for (const [id, groups] of [
    [
      'm08Kordon',
      [
        ['gunner', 2],
        ['shielder', 1],
      ],
    ],
    [
      'm08Skrzydlo',
      [
        ['gunner', 2],
        ['rozstrojony', 3],
      ],
    ],
    [
      'm08Rampa',
      [
        ['shielder', 1],
        ['gunner', 2],
        ['rozstrojony', 2],
      ],
    ],
    ['m08Rozstrojeni', [['rozstrojony', 4]]],
  ]) {
    const wave = JSON.parse(
      readFileSync('src/data/waves/missionPatrol.json', 'utf8'),
    );
    Object.assign(wave, {
      id,
      maxAlive: 6,
      waves: [
        {
          spawnIntervalS: 0.6,
          groups: groups.map(([enemy, count]) => ({ enemy, count })),
        },
      ],
    });
    write(`src/data/waves/${id}.json`, wave);
  }
  const enemy = JSON.parse(
    readFileSync('src/data/enemies/assaulter.json', 'utf8'),
  );
  Object.assign(enemy, {
    id: 'rozstrojony',
    moveSpeed: 5.4,
    maxHealth: 45,
    telegraphS: 0.32,
    cooldownS: 0.7,
    flankDistanceM: 2,
  });
  write('src/data/enemies/rozstrojony.json', enemy);

  // Kwestie ze scenariusza; bez parafrazowania i bez nowych postaci.
  const source = readFileSync(
    'docs/fabula/misje/misja-08-kwarantanna.md',
    'utf8',
  )
    .split('## Dialogi')[1]
    .split('## Nagrody')[0];
  const lines = (heading) =>
    source
      .split(heading)[1]
      .split('### ')[0]
      .split(/\r?\n/)
      .flatMap((line) => {
        const match = line.match(/^\*\*(\p{L}+):\*\* (.+)$/u);
        return match
          ? [{ speaker: match[1].toLowerCase(), text: match[2] }]
          : [];
      });
  const briefing = lines('### Odprawa (kryjówka)');
  const radio = lines('### W trakcie misji (radio)');
  const debrief = lines('### Po misji (kryjówka)');
  const objectives = groups.flatMap(([key]) => [
    {
      id: `sluza-${key}`,
      kind: 'interact',
      label: `Otwórz drogę grupie ${key.toUpperCase()}`,
      position: level.objectivePositions[`sluza-${key}`],
      holdS: 2,
      unlockAfter: key === 'a' ? [] : [`grupa-${key === 'b' ? 'a' : 'b'}`],
    },
    {
      id: `grupa-${key}`,
      kind: 'reach',
      label: `Przeprowadź grupę ${key.toUpperCase()} do bezpiecznego szybu`,
      position: level.objectivePositions[`grupa-${key}`],
      radiusM: 2.5,
      timeLimitS: 60,
    },
  ]);
  objectives.push(
    {
      id: 'ewakuacja',
      kind: 'defend',
      label: 'Osłaniaj ewakuację trzech grup przy windzie',
      position: level.objectivePositions.ewakuacja,
      holdS: 2,
      radiusM: 6,
      durationS: 25,
      waves: [
        { atProgress: 0.2, wave: 'm08Rampa' },
        { atProgress: 0.6, wave: 'm08Rozstrojeni' },
      ],
    },
    {
      id: 'exit',
      kind: 'exit',
      label: 'Zjedź z ostatnim kursem windy',
      position: level.objectivePositions.exit,
      holdS: 2,
      unlockAfter: ['grupa-a', 'grupa-b', 'grupa-c', 'ewakuacja'],
    },
  );
  const event = (trigger, lines, priority) => ({
    trigger,
    lines,
    ...(priority ? { priority } : {}),
  });
  write(`src/data/missions/${ID}.json`, {
    id: ID,
    level: ID,
    number: 8,
    title: 'Kwarantanna',
    act: 2,
    summary:
      'Helixa odcięła blok na Bulwarze po rozstrojeniu całej partii Akordu. Otwórz drogi trzem grupom cywilów i osłoń ich ewakuację windą towarową. Szron idzie z tobą.',
    sectorId: 'kurogane',
    requires: ['m07-nocny-dyzur'],
    layers: 7,
    enemies: ['gunner', 'shielder', 'rozstrojony'],
    fixedNodes: [
      {
        layer: 7,
        type: 'combat',
        roomId: 'combatYard',
        objectives: level.objectiveOrder,
        final: true,
      },
    ],
    objectives,
    briefing: [briefing[1], briefing[4], briefing[8]],
    debrief: [
      debrief[0],
      debrief[2],
      debrief[3],
      debrief[4],
      debrief[7],
      debrief[12],
    ],
    radio: [
      event('runStart', radio.slice(0, 2)),
      event(
        'enterSection:kordon',
        [briefing[0], briefing[2], briefing[3]],
        'story',
      ),
      event('encounter:kordon:started', radio.slice(2, 5)),
      event(
        'encounter:kordon:done',
        [briefing[5], briefing[6], briefing[7]],
        'story',
      ),
      event('enterSection:skrzydlo-a', radio.slice(5, 8)),
      event('objective:sluza-a:done', [briefing[9], briefing[10]], 'story'),
      event('objective:grupa-a:done', [briefing[11]], 'story'),
      event('enterSection:skrzydlo-b', radio.slice(8, 11)),
      event('enterSection:dziedziniec', radio.slice(11, 12)),
      event('objective:grupa-c:done', radio.slice(12, 13)),
      event('objective:ewakuacja:done', radio.slice(13)),
    ],
    rewards: { firstClear: { data: 110 } },
  });
}
console.log(
  `M08: ${level.sections.length} sekcji, ${level.encounters.length} spotkań, ${level.blocks.length} bloków.`,
);
