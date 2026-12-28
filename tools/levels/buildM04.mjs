// Uruchomienie z katalogu repo: node tools/levels/buildM04.mjs.
import { writeFileSync } from 'node:fs';
import {
  boundsOf,
  dresser,
  LEVEL_ONLY,
  pile,
  slabStack,
  groundDecals,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const block = (x, y, z, sx, sy, sz, material = 'metal') => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
});
const zone = (x, length, width = 24) => ({
  kind: 'box',
  position: v(x, 2),
  size: v(length, 8, width),
});
const objective = (id) => ({ kind: 'objective', id });
const ID = 'm04-ladunek-klasy-k';
const level = {
  id: ID,
  name: 'Huty — bocznice klasy K',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'foundryRain',
  ambience: [
    { kind: 'screens', position: { x: 28, y: 2, z: 2 }, radiusM: 21 },
    { kind: 'generator', position: { x: 134, y: 1, z: -3 }, radiusM: 22 },
    { kind: 'rumble', position: { x: 240, y: 2, z: 1 }, radiusM: 30 },
  ],
  playerSpawn: v(12, 0, 4),
  blocks: [],
  spawnPoints: [],
  signs: [],
  lights: [],
  decor: [],
  decals: [],
  ambientFx: [],
  rainShelters: [],
  sections: [],
  checkpoints: [],
  encounters: [],
  gates: [],
  maxAlive: 12,
  staticBatching: true,
  allies: [{ id: 'szron', spawn: v(10, 0, -4) }],
  objectiveOrder: [
    'barricade',
    'laser',
    'switch-1',
    'carts',
    'switch-2',
    'executor',
    'payload',
    'exit',
  ],
  objectivePositions: {
    barricade: v(43, 0, 4),
    laser: v(68, 0, 4),
    'switch-1': v(85, 0, -4),
    carts: v(123, 0, 4),
    'switch-2': v(143, 0, -4),
    executor: v(192),
    payload: v(240),
    exit: v(249, 0, 4),
  },
  payload: {
    objective: 'payload',
    route: [v(12), v(240)],
    stops: [
      ['barricade', 'Barykada załadunkowa', 28, 'barricade'],
      ['laser', 'Rogatka laserowa', 53, 'laser'],
      ['switch-1', 'Pierwsza zwrotnica', 70, 'switch-1'],
      ['carts', 'Wózki na rozjeździe', 108, 'carts'],
      ['switch-2', 'Druga zwrotnica', 128, 'switch-2'],
      ['executor', 'Oddział Brandta', 174, 'executor'],
    ].map(([id, name, atM, unlockAfter]) => ({ id, name, atM, unlockAfter })),
  },
};
const D = dresser(level);
const { box, hull, put, stand, light, decal } = D;
const AMBER = '#ffae1a',
  GREEN = '#6dff4a',
  BLUE = '#3d7bff',
  WHITE = '#fff1d6';
const HALF_PI = Math.PI / 2;
/** [id, nazwa, od, do, szerokość, posadzka między ścianą a torem]. */
const sections = [
  ['nastawnia', 'Nastawnia rozrządowa', 0, 56, 20, 'run1_quay_floor'],
  ['rogatka', 'Brama towarowa i rogatka', 56, 104, 24, 'highway_asphalt_worn'],
  ['wschodni', 'Rozjazd wschodni', 104, 164, 28, 'highway_asphalt_worn'],
  ['rozjazd', 'Rozjazd zjazdowy', 164, 220, 28, 'run1_quay_floor'],
  ['tunel', 'Tunel techniczny Niecki', 220, 260, 14, 'mtr_concrete'],
];
/** Pół szerokości podsypki; tor i wagon mieszczą się w niej z zapasem. */
const TRACKBED = 2.4;

// ---------- Przęsła ścian: hale produkcyjne, rampy z roletami, warsztaty dróżników.
const windowUpper = (model, y) => (f, u) => f.mount(model, u, y, 0.01);
const shell = {
  w: 6,
  h: 10,
  items: [{ model: 'port_warehouse_shell_panel', proud: 0.18 }],
};
const dockLamps = [AMBER, WHITE, AMBER];
const dock = (model, windows) => ({
  w: 5.2,
  h: 5.2,
  back: 'metal',
  items: [{ model, flush: true }],
  on(f, u, n) {
    const color = D.next(dockLamps);
    f.lamp(
      color === AMBER ? 'kz_lamp_amber' : 'kz_lamp_white',
      u,
      5.35,
      0.9,
      color,
      24,
      12,
      { dy: -0.25 },
    );
    if (windows) windowUpper(windows, 7.6)(f, u);
    f.paint('leak_streak', u + (n % 2 ? 1.6 : -1.7), 6.6, 0.9, 2.4, 0.7);
  },
});
const shop = (a, b, windows) => ({
  w: 6.1,
  h: 3.7,
  back: 'mtr_tunnel_lining',
  items: [
    { model: a, u: -1.52, proud: 0.25 },
    { model: b, u: 1.52, proud: 0.25 },
  ],
  on(f, u) {
    if (windows)
      for (const du of [-1.6, 1.6]) windowUpper(windows, 5.6)(f, u + du);
  },
});
const YARD_BAYS = {
  nastawnia: [
    shell,
    dock('kz_gate_shutter', 'kz_window_amber'),
    shop(
      'run32_wall_dirty_pipes',
      'run32_wall_dirty_vent',
      'kz_vent_window_blue',
    ),
  ],
  rogatka: [
    shell,
    dock('trm_shutter', 'kz_vent_window_blue'),
    shell,
    shop(
      'run32_wall_dirty_boards',
      'run32_wall_dirty_fusebox',
      'kz_vent_window_violet',
    ),
    dock('kz_gate_shutter', 'kz_window_amber'),
  ],
  wschodni: [
    dock('trm_shutter', 'kz_vent_window_violet'),
    shell,
    shell,
    dock('trm_shutter', 'kz_vent_window_violet'),
    shop(
      'run32_wall_dirty_vent',
      'run32_wall_dirty_pipes',
      'kz_vent_window_blue',
    ),
  ],
  rozjazd: [
    shell,
    dock('kz_gate_shutter', 'kz_window_amber'),
    shell,
    dock('trm_shutter', 'kz_vent_window_blue'),
  ],
};
const HALL_BAYS = [
  shop('run32_wall_dirty_vent', 'run32_wall_dirty_pipes'),
  shop('run32_wall_dirty_pipes', 'run32_wall_dirty_boards'),
  shop('run32_wall_dirty_fusebox', 'run32_wall_dirty_vent'),
];
const TUNNEL_BAYS = [
  shop('run32_wall_dirty_pipes', 'run32_wall_dirty_plain'),
  shop('run32_wall_dirty_fusebox', 'run32_wall_dirty_pipes'),
  shop('run32_wall_dirty_vent', 'run32_wall_dirty_plain'),
];
const wallOf = (from, to, half, bays, extra = {}) =>
  [-1, 1].map((s) =>
    D.wall({
      face: s * half,
      into: -s,
      from,
      to,
      top: 10,
      bays: s < 0 ? bays : [...bays.slice(1), bays[0]],
      pier: 'overpass_concrete',
      ...extra,
    }),
  );
/** Rekwizyt tyłem do ściany, z bryłą dla ciał; `s` to strona toru. */
const against = (
  model,
  x,
  s,
  half,
  { gap = 0.03, scale = 1, turn = 0 } = {},
) => {
  const f = D.footprint(model, 0, 0, 0, (s < 0 ? 0 : Math.PI) + turn, scale);
  return stand(
    model,
    x - f.x,
    s * (half - gap - f.sz / 2) - f.z,
    (s < 0 ? 0 : Math.PI) + turn,
    { scale },
  );
};
const halfAt = (x) =>
  sections.find(([, , from, to]) => x >= from && x < to)[4] / 2;

for (const [id, name, from, to, width, floor] of sections) {
  const half = width / 2;
  level.sections.push({
    id,
    name,
    zone: zone((from + to) / 2, to - from, width),
  });
  for (let x = from; x < to; x += 4) {
    box(x + 2, -0.5, 0, 4, 1, TRACKBED * 2, 'junk_ground');
    for (const s of [-1, 1])
      box(
        x + 2,
        -0.5,
        s * ((half + TRACKBED) / 2),
        4,
        1,
        half - TRACKBED,
        floor,
      );
  }
  if (id === 'nastawnia') {
    wallOf(0, 24, half, HALL_BAYS);
    wallOf(24, 56, half, YARD_BAYS.nastawnia);
  } else wallOf(from, to, half, id === 'tunel' ? TUNNEL_BAYS : YARD_BAYS[id]);
  if (id === 'tunel' || id === 'nastawnia') {
    const length = id === 'tunel' ? to - from : 24;
    const center = from + length / 2;
    box(center, 6.5, 0, length, 1, width, 'concrete_raw_cast');
    level.rainShelters.push({
      position: v(center, 3),
      size: v(length, 6, width),
    });
    // Pod stropem: koryta kablowe po bokach toru i oprawy, z których naprawdę świeci.
    for (let x = from + 4; x < from + length; x += 8) {
      for (const s of [-1, 1]) {
        put('wh_ceiling_run', x, 5.98, s * (half - 1.6), 0);
      }
      put('wh_ceiling_lamp', x, 5.55, 0, HALF_PI);
      light(x, 5.35, 0, WHITE, 34, 17);
    }
  }
}

// ---------- Osłony przy torze: kolizja jak dotąd, w środku to, co leży na bocznicy.
const COVERS = [
  slabStack('rail_sleeper_concrete'),
  pile(['trm_crate_bio', -0.72, 0, 0.06], ['trm_crate_bio', 0.72, 0.05, -0.04]),
  pile(['run32_drums', -0.74, -0.12, 0], ['run32_drums', 0.72, 0.12, Math.PI]),
  slabStack('container_navy', 3),
  pile(['trm_crate_secure', -0.65, 0.05], ['trm_crate_bio', 0.88, -0.05]),
];
let coverIndex = 0;
// Pod tą osłoną od początku stał agregat bocznicy; teraz go widać.
const GENERATOR_COVER = pile(
  ['city_generator', -0.62, 0],
  ['trm_crate_bio', 0.86, 0],
);
for (const [id, , from, to] of sections) {
  if (id === 'tunel') continue;
  for (const s of [-1, 1])
    for (let x = from + 10; x < to - 4; x += 16) {
      D.cover(
        x,
        s * 7,
        3,
        1.2,
        1.5,
        x === 146 && s < 0
          ? GENERATOR_COVER
          : COVERS[coverIndex++ % COVERS.length],
      );
      level.blocks.push({
        ...block(x + 5, 0.795, s * 8, 1.212, 1.59, 1.256, 'metal'),
        model: 'city_crates',
      });
    }
}

// ---------- Czoła: hala nastawni za plecami i koniec tunelu.
D.wall({
  axis: 'z',
  face: 0,
  into: 1,
  from: -12,
  to: 12,
  top: 10,
  bays: [
    shop('run32_wall_dirty_vent', 'run32_wall_dirty_boards'),
    dock('ab_shutter_door_closed'),
    shop('run32_wall_dirty_pipes', 'run32_wall_dirty_fusebox'),
  ],
  pier: 'overpass_concrete',
});
D.wall({
  axis: 'z',
  face: 260,
  into: -1,
  from: -9,
  to: 9,
  top: 10,
  bays: [
    shop('run32_wall_dirty_pipes', 'run32_wall_dirty_vent'),
    shop('run32_wall_dirty_fusebox', 'run32_wall_dirty_pipes'),
  ],
  pier: 'overpass_concrete',
});

// ---------- Tor główny i ślepe odnogi: szyny na podkładach wpuszczonych w tłuczeń.
for (let x = 2; x < 260; x += 4) put('kz_track', x, -0.1, 0);
for (const x of [88, 146])
  for (const dx of [-3, 1, 5, 9, 13]) put('kz_track', x + dx, -0.1, 6.6);
for (const x of [36, 62, 104, 156, 178, 220]) {
  put('rail_signal_gantry', x, 0, 0);
  if (x !== 36) for (const s of [-1, 1]) hull(x, 3.5, s * 11.1, 1.3, 7, 1.1);
  if (x === 36)
    level.auditIgnore = [
      {
        rule: 'noCollisionLargeProp',
        path: `decor[${level.decor.length - 1}]`,
        reason:
          'W nastawni obie stopy bramownicy (z = ±11 m) są całkowicie wewnątrz betonowych ścian (|z| = 10–12 m). Nad przejezdnym torem wisi kratownica na wysokości 6,2 m.',
      },
    ];
  light(x, 5, 0, AMBER, 22, 18);
}
for (const x of [88, 146]) {
  if (x === 88) stand('city_generator', x, -7);
  light(x, 2, -6, GREEN, 8, 11);
}
for (const x of [30, 114, 170, 208]) {
  put('city_vent_grate', x, 0, -5);
  level.ambientFx.push({ kind: 'steam', position: v(x, 0.05, -5), rate: 4 });
}

// ---------- Posadzka: numery torów, pasy ładunkowe, olej, kałuże i ślady kół.
for (let x = 8, index = 0; x < 260; x += 14, index++) {
  const side = index % 2 === 0 ? -1 : 1;
  // Lampa przy bramie stoi metr przed nią, żeby nie wchodzić w skrzydło.
  const lampX = [50, 92, 204, 246].includes(x) ? x - 1.2 : x;
  put('city_street_lamp', lampX, 0, side * 5.8, side > 0 ? Math.PI : 0);
  light(lampX, 4.2, side * 4.9, index % 3 === 0 ? AMBER : WHITE, 62, 23);
  for (const z of [-2.75, 2.75]) decal('floor_hazard', x, z, 6, 0.3, 0, 0.75);
}
for (const [id, , from, to, width] of sections) {
  const half = width / 2;
  for (let x = from + 5, i = 0; x < to - 4; x += 9, i++) {
    const s = i % 2 ? 1 : -1;
    const z = s * (half - 2.6);
    decal(
      ['oil_stain', 'puddle1', 'crack_floor', 'puddle2'][i % 4],
      x,
      z,
      2.6,
      2.2,
      i * 1.3,
      0.75,
    );
    decal('tire_marks', x + 3, -s * 4.6, 5, 1.5, 0.08 * s, 0.5);
    if (id !== 'tunel' && i % 3 === 0)
      decal('floor_pallet_bay', x + 4, -s * (half - 1.9), 3.2, 2.4, 0, 0.7);
  }
  decal('puddle2', from + (to - from) * 0.55, 4, 4, 2, 0, 0.8);
}
decal('floor_sector_k09', 30, 5, 4, 2, -HALF_PI, 0.8);

for (const stop of level.payload.stops) {
  const x = 12 + stop.atM;
  decal('floor_stop', x - 2, 3.6, 2.4, 0.9, -HALF_PI);
}

// ---------- Urządzenia celów: stoją obok punktu, przy którym gracz je obsługuje.
for (const x of [85, 143]) {
  // Zwrotnica ręczna: latarnia, skrzynia napędu i przechylona dźwignia.
  stand('kz_signal_lamp', x + 0.75, -5.3, HALF_PI);
  light(x + 0.75, 1.9, -4.9, GREEN, 10, 10);
  box(x - 0.2, 0.15, -5.3, 0.9, 0.3, 0.6, 'metal');
  level.blocks.push({
    ...block(x - 0.2, 0.75, -5.3, 0.09, 1.2, 0.09, 'crane_paint'),
    rotation: v(0, 0, 0.42),
  });
}
stand('trm_control_cabinet', 68, 5.45, Math.PI);
stand('fus_junction_box', 249, 5.5, Math.PI);

// ---------- Rekwizyty przy ścianach i scenki.
for (const [model, x, s, options] of [
  // Hala nastawni: szafy przekaźników, pulpit dyspozytora, warsztat, termos przy tablicy.
  ['run31_fuel', 4.2, 1],
  ['kz_switchgear', 7.6, 1],
  ['kz_switchgear', 9.3, 1],
  ['kz_lockers', 3.6, -1],
  ['kz_lockers', 7, -1],
  ['kz_tool_cart', 9.4, -1],
  ['kz_radio_rack', 20.6, 1],
  ['trm_control_cabinet', 22.6, 1],
  ['run32_lockers', 20.6, -1],
  // Bocznica załadunkowa.
  ['trm_control_cabinet', 25.4, 1],
  ['trm_crate_bio', 35.2, 1],
  ['trm_crate_bio', 36.8, 1],
  ['run31_fuel', 34.2, -1],
  ['kz_barrels', 46.8, -1],
  ['run32_reels', 53.4, 1],
  // Rogatka.
  ['build_rebar_bundle', 60.4, 1],
  ['run31_fuel', 58.4, -1],
  ['kz_pump_unit', 79.4, 1],
  ['run31_genset', 88.6, 1],
  ['wh_forklift', 80, -1],
  ['trm_agv_loaded', 97, 1],
  ['kz_fire_barrel', 102, -1],
  ['kz_bench', 99.8, -1],
  // Rozjazd wschodni.
  ['run32_reels', 107.6, 1],
  ['kz_lockers', 109, -1],
  ['junk_tire_pile', 117.6, 1],
  ['wh_forklift', 118, -1],
  ['kz_barrel_rack', 134.6, 1],
  ['power_transformer', 137, 1, { scale: 0.62 }],
  ['trm_crate_bio', 151.4, 1],
  // Rozjazd zjazdowy.
  ['run31_fuel', 168, 1],
  ['run31_genset', 186, 1],
  ['run32_reels', 188.4, -1],
  ['trm_crate_long', 201.4, 1],
  ['kz_lockers', 208, 1],
  ['kz_generator', 214, -1],
  // Tunel.
  ['fus_junction_box', 226, 1],
  ['kz_barrels', 232, -1],
  ['trm_control_cabinet', 239.4, 1],
  ['kz_fire_barrel', 256.6, -1],
])
  against(model, x, s, halfAt(x), options);
// Wagony odstawione na ślepe tory pod ścianą: masywna sylwetka i dodatkowa osłona flanki.
for (const [model, x, s] of [
  ['port_freight_boxcar', 151, -1],
  ['port_freight_boxcar_open', 177, -1],
])
  stand(model, x, s * 12.2, 0);
// Ognisko dróżników: kawałek życia między patrolami.
light(102, 1.3, -10.6, AMBER, 14, 9, {
  flicker: { pattern: 'fire', strength: 0.3 },
});
light(256.6, 1.3, -5.6, AMBER, 12, 8, {
  flicker: { pattern: 'fire', strength: 0.3 },
});

// ---------- Horyzont Hut za murami: komin, chłodnie, maszty i suwnica nad torami.
put('rail_control_tower', 30, 0, -19);
put('port_light_tower', 78, 0, 17.5);
put('port_light_tower', 150, 0, -20);
put('port_light_tower', 205, 0, 20);
put('power_cooling_tower', 118, 0, -62);
put('power_cooling_tower', 176, 0, 62);
put('power_chimney', 60, 0, 52);
put('power_chimney', 210, 0, -50);
put('port_gantry_crane', 140, 0, 0, HALF_PI, 1.4);

// ---------- Szyldy: czytelne z toru, każdy nad miejscem, które nazywa.
const wallSign = (x, s, y, texture, w, h, tint, extra) =>
  D.frame({ face: s * halfAt(x), into: -s }).sign(
    'neon',
    texture,
    x,
    y,
    w,
    h,
    tint,
    0.12,
    extra,
  );
for (const [x, s, y, texture, w, h, tint] of [
  [29, 1, 8.4, 'targ_sign_dostawy', 5, 1.6, WHITE],
  [40, -1, 8.6, 'warsztat', 5, 2, AMBER],
  [66, -1, 8.6, 'metro', 5, 1.7, BLUE],
  [96, 1, 8.6, 'warsztat', 5, 2, AMBER],
  [113, 1, 8.6, 'targ_sign_czesci', 5, 1.6, WHITE],
  [132, -1, 8.6, 'repair', 5, 2, GREEN],
  [174, 1, 8.6, 'metro', 5, 1.7, BLUE],
  [212, -1, 8.6, 'warsztat', 5, 2, AMBER],
])
  wallSign(x, s, y, texture, w, h, tint);
for (const x of [48, 90, 128, 148, 202, 244])
  wallSign(x, -1, 4.6, 'arrow', 2.2, 1.1, GREEN);
// Znaki Iskry i ślady załogi.
for (const [x, s, y, texture, w, h] of [
  [17.5, 1, 4.6, 'graffiti_iskra', 2.4, 1.5],
  [99, -1, 4.7, 'met_graffiti_wegielek', 2.2, 1.4],
  [224.4, 1, 4.8, 'graffiti_resist', 2.6, 1.3],
  [252, -1, 4.8, 'met_graffiti_kamienna_zyje', 3, 1.3],
])
  D.frame({ face: s * halfAt(x), into: -s }).paint(texture, x, y, w, h, 0.95);
// Nad warsztatami nastawni: mural, który każdy dróżnik zna na pamięć, i tablica wypadków.
D.frame({ face: -10, into: 1 }).poster('dol_mural_train', 8, 4.75, 1.7);
D.frame({ face: 10, into: -1 }).poster('gol_note_safety', 9, 4.75, 1.5);
D.frame({ face: 10, into: -1 }).poster('dol_banner_huty', 23.2, 4.3, 2.6);
D.frame({ face: -7, into: 1 }).poster('dol_mural_lamps', 236, 4.85, 1.5);
level.ambientFx.push(
  ...sections.flatMap(([, , from, to, width]) => [
    {
      kind: 'steam',
      position: v((from + to) / 2 + 2, 0.05, -width / 2 + 1),
      rate: 2,
    },
    {
      kind: 'drip',
      position: v((from + to) / 2 - 3, 5, width / 2 - 0.5),
      rate: 3,
    },
  ]),
  { kind: 'sparks', position: v(113, 3.4, 13.2), rate: 0.7 },
  { kind: 'sparks', position: v(172, 3.4, -13.2), rate: 0.7 },
);

// Rozjazd jest o 7 m szerszy z każdej strony niż tunel: zamknij czoło, przez które wychodziło się w pustkę.
for (const s of [-1, 1])
  D.wall({
    axis: 'z',
    face: 220,
    into: -1,
    from: s < 0 ? -14 : 9,
    to: s < 0 ? -9 : 14,
    top: 10,
    bays: [
      {
        w: 4,
        h: 3.6,
        back: 'mtr_tunnel_lining',
        items: [{ model: 'fus_wall_pipe_manifold', flush: true }],
      },
    ],
    pier: 'overpass_concrete',
    pierMin: 0.3,
    depth: 0.7,
  });
for (const s of [-1, 1])
  box(221.05, 8, s * 8, 1.9, 4, 1.98, 'overpass_concrete');

// ---------- Zamknięcia stref: każde to inna przeszkoda z fabuły, kolizja bramy bez zmian.
const shutters = {
  models: [-3, 3].map((z) => ['ab_shutter_door_closed', 0, 0, z, 1.2]),
  open: 'roll',
};
const cage = {
  models: [-2.95, 2.95].map((z) => ['res_holding_cage_bars', 0, 0, z, 1.47]),
  open: 'slide',
  axis: 'z',
  travelM: 11.9,
};
const LOOKS = {
  // Barykada załadunkowa: płoty budowlane na zaporach drogowych.
  barricade: {
    models: [
      ...[-4, 0, 4].flatMap((z) => [
        ['build_hoarding_fence', 0.1, 0, z, 1],
        ['build_hoarding_fence', 0.1, 2.36, z, 1],
        ['city_highway_barrier', -0.42, 0, z, 1],
      ]),
    ],
    open: 'slide',
    axis: 'z',
    travelM: 12.4,
  },
  // Rogatka laserowa: dwa rzędy bursztynowych wiązek na niskiej zaporze.
  laser: {
    models: [
      ...Array.from({ length: 15 }, (_, i) => -5.6 + i * 0.8).flatMap((z) => [
        ['blm_neon_tube_amber', 0, 0.25, z, 1],
        ['blm_neon_tube_amber', 0, 2.6, z, 1],
      ]),
      ...[-4, 0, 4].map((z) => ['city_highway_barrier', 0, -0.35, z, 1]),
    ],
    open: 'sink',
    travelM: 5.2,
  },
  'switch-1': shutters,
  carts: {
    ...cage,
    models: [
      ...cage.models,
      ['kz_draisine', -0.55, 0, 1.4, 1],
      ['kz_draisine', -0.55, 0, -2.6, 1],
    ],
  },
  'switch-2': shutters,
  executor: {
    models: [-3, 3].map((z) => ['kz_gate_shutter', 0, 0, z, 1.33]),
    open: 'roll',
  },
  payload: cage,
};
/** Szyld na nadprożu: co jest za bramą, czytelne z drugiego końca strefy. */
const GATE_SIGNS = {
  barricade: ['lab_checkpoint', 3.2, 1.15, WHITE],
  laser: ['run31_sign_prad', 3.4, 1.15, WHITE],
  'switch-1': ['stn_sign_peron1', 3.4, 1.1, WHITE],
  carts: ['stn_sign_hala', 3.4, 1.1, WHITE],
  'switch-2': ['stn_sign_peron2', 3.4, 1.1, WHITE],
  executor: ['lab_restricted_omega', 3.2, 1.15, WHITE],
  payload: ['metro', 2.6, 1.1, WHITE],
};
const GATE_POSTERS = [
  'met_ad_dalejtor',
  'gol_note_safety',
  'boss2_banner',
  'brk_poster_boots',
  'met_ad_bryzolyk',
  'dol_leaflet',
  'met_iskra_nie_gasniemy',
];
for (const [id, x, material] of [
  ['barricade', 50, 'hazard_stripes_worn'],
  ['laser', 75, 'neon_amber'],
  ['switch-1', 92, 'hazard_stripes_worn'],
  ['carts', 130, 'metal'],
  ['switch-2', 150, 'hazard_stripes_worn'],
  ['executor', 204, 'hazard_stripes_worn'],
  ['payload', 246, 'hazard_stripes_worn'],
]) {
  const half = halfAt(x);
  // Przegroda zamyka całą szerokość, w osi pozostaje 12 m na wagon i eskortę.
  for (const s of [-1, 1]) {
    const z = s * (6 + (half - 6) / 2);
    box(x, 4, z, 1, 8, half - 6, 'lab_bunker_concrete');
    box(x, 8.15, z, 1.3, 0.3, half - 6, 'overpass_concrete');
    // Ościeże w pasy ostrzegawcze i instalacja na obu licach przegrody.
    for (const into of [-1, 1]) {
      const f = D.frame({ axis: 'z', face: x + into * 0.5, into });
      f.slab(
        s * 6 - 0.05 + (s < 0 ? -0.35 : 0.05),
        s * 6 + (s < 0 ? -0.0 : 0.4),
        0,
        5.4,
        0,
        0.06,
        'hazard_stripes_worn',
      );
      if (half < 9) continue;
      const wide = half - 6;
      f.lamp('kz_lamp_amber', s * 6.9, 5.5, 0.8, AMBER, 18, 11, { dy: -0.25 });
      f.poster(
        D.next(GATE_POSTERS),
        s * (half - wide / 2 + 0.2),
        wide > 7 ? 6.6 : 5.6,
        2.1,
      );
      if (x === 150 && s < 0) continue;
      f.mount(
        D.next(['kz_breaker', 'kz_hose_reel', 'kz_vent_unit']),
        s * (half - 1.4),
        1,
        0.02,
      );
      const at = s * (half - (wide > 7 ? 4.6 : 4));
      // Przy bramie prądowej wróg wchodzi tuż pod ścianą.
      const reserved = x === 75 || x === 92;
      if (wide > 5 && !reserved) {
        const model = D.next(['fus_wall_pipe_manifold', 'kz_pipe_manifold']);
        const [px, , pz] = f.at(at, 0, 0.3);
        f.mount(
          model,
          at,
          0,
          -boundsOf(model).min[2] + 0.01,
          wide > 7 ? 1 : 0.8,
        );
        hull(px, 1.6, pz, 0.6, 3.2, wide > 7 ? 4 : 3.2);
      }
    }
  }
  // Nadproże nad wjazdem: skrajnia toru, na niej numer bramy.
  box(x, 6.75, 0, 0.9, 1.3, 12.2, 'metal');
  box(x, 6.05, 0, 1.04, 0.12, 11.96, 'crane_paint');
  const [texture, w, h, tint] = GATE_SIGNS[id];
  D.frame({ axis: 'z', face: x - 0.45, into: -1 }).sign(
    'neon',
    texture,
    0,
    6.78,
    w,
    h,
    tint,
    0.06,
  );
  D.gate(`gate-${id}`, block(x, 2.5, 0, 0.4, 5, 12, material), objective(id), {
    ...LOOKS[id],
    models: LOOKS[id].models.map(([model, dx, y, z, scale]) => ({
      model,
      position: v(x + dx, y, z),
      yaw: -HALF_PI,
      ...(scale === 1 ? {} : { scale }),
    })),
  });
}
// Kontenery w poprzek międzytorza: zza nich wychodzą wrogowie, więc nikt nie pojawia się w kadrze.
for (const [x, half, near, far] of [
  [38.3, 10, 'navy', 'graphite'],
  [69, 12, 'olive', 'ochre'],
  [122.3, 14, 'graphite', 'ochre'],
  [193, 14, 'ochre', 'navy'],
]) {
  // Koniec przy torze zostawia wolne przejście, drugi chowa się w murze.
  const z = Math.max(9, half - 3.1);
  for (const [s, color] of [
    [-1, near],
    [1, far],
  ]) {
    level.blocks.push({
      ...block(x, 1.2955, s * z, 2.438, 2.591, 6.058, 'metal'),
      visible: false,
    });
    put(`port_container_20_${color}`, x, 0, s * z, HALF_PI);
    put('trm_led_bar_amber', x + 1.24, 2.2, s * (z + 0.4), HALF_PI, 0.7);
    light(x + 1.6, 2.1, s * (z + 0.4), AMBER, 14, 8);
  }
}
/** Punkty za kontenerami [x, |z|], po obu stronach toru. */
const SPAWNS = {
  patrol: [
    [40.4, 9.1],
    [43, 9.2],
  ],
  rogatka: [
    [71.2, 10.8],
    [73.2, 9.6],
  ],
  wschodni: [
    [124.4, 11.5],
    [126.5, 12],
  ],
  executor: [
    [196.3, 11.5],
    [198.5, 12],
  ],
};
const encounters = [
  [
    'patrol',
    27,
    18,
    'm04Patrol',
    [
      ['assaulter', 2],
      ['gunner', 1],
    ],
  ],
  [
    'rogatka',
    61,
    12,
    'm04Gate',
    [
      ['shielder', 1],
      ['gunner', 2],
      ['turret', 1],
    ],
    'barricade',
  ],
  [
    'wschodni',
    112,
    16,
    'm04Junction',
    [
      ['assaulter', 2],
      ['shielder', 1],
      ['drone', 2],
    ],
    'switch-1',
  ],
  [
    'executor',
    178,
    20,
    'm04Executor',
    [
      ['executor', 1],
      ['gunner', 2],
      ['drone', 1],
    ],
    'switch-2',
  ],
];
for (const [id, x, length, wave, groups, after] of encounters) {
  const hidden = SPAWNS[id];
  const spawnPoints = [
    { x: hidden[0][0], z: -hidden[0][1] },
    { x: hidden[0][0], z: hidden[0][1] },
    { x: hidden[1][0], z: -hidden[1][1] },
    { x: hidden[1][0], z: hidden[1][1] },
  ];
  level.encounters.push({
    id,
    zone: zone(x, length, 28),
    wave,
    ...(id !== 'executor'
      ? { saboteurs: { patrol: 1, rogatka: 2, wschodni: 3 }[id] }
      : {}),
    spawnPoints,
    ...(after ? { after: objective(after) } : {}),
    ...(id === 'executor' ? { bossFor: 'executor' } : {}),
  });
  level.spawnPoints.push(...spawnPoints);
  if (!LEVEL_ONLY)
    writeFileSync(
      `src/data/waves/${wave}.json`,
      JSON.stringify(
        {
          id: wave,
          firstBreakS: 1,
          breakS: 1,
          maxAlive: 6,
          minSpawnDistance: 0,
          spawnPoints,
          waves: [
            {
              spawnIntervalS: 0.8,
              groups: groups.map(([enemy, count]) => ({ enemy, count })),
            },
          ],
        },
        null,
        2,
      ) + '\n',
    );
}
for (const [id, x, distance, after] of [
  ['start', 12, 0],
  ['za-rogatka', 100, 84, 'switch-1'],
  ['przed-rozjazdem', 160, 144, 'switch-2'],
  ['tunel', 224, 208, 'executor'],
])
  level.checkpoints.push({
    id,
    position: v(x, 0, 4),
    yawDeg: -90,
    zone: zone(x, 6, 28),
    payloadDistanceM: distance,
    ...(after ? { after: objective(after) } : {}),
  });
groundDecals(level);
{
  const F = finisher(level);
  F.repaint(55, 221, { lab_bunker_concrete: 'concrete_raw_cast' });
  const RAIL = [
    'trm_pallet_wrapped',
    'met_switchgear',
    'trm_tool_cart',
    'city_generator',
    'trm_crate_long',
    'met_bench_station',
  ];
  F.hug(3, 55, RAIL, { lane: 4, clear: 5, space: 2 });
  F.hug(57, 163, RAIL, { lane: 5, clear: 5, space: 2 });
  F.hug(165, 219, RAIL, { lane: 5, clear: 5, space: 2 });
  F.hug(
    221,
    258,
    ['met_switchgear', 'fus_wall_pipe_manifold', 'met_vent_unit'],
    { lane: 4, clear: 5, space: 2.4 },
  );
  F.scatter(
    106,
    162,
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
    { step: 9, lane: 5.5 },
  );
  F.scatter(
    166,
    218,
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
    { step: 9, lane: 5.5 },
  );
  F.brighten(57, 219, [-9, 9], { step: 14, near: 9 });
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
writeFileSync(
  `src/data/levels/${ID}.json`,
  JSON.stringify(level, null, 2) + '\n',
);
console.log(
  `M04: ${level.sections.length} sekcji, ${level.encounters.length} spotkania, ${level.blocks.length} bloków.`,
);
