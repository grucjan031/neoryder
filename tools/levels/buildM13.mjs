import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';

const id = 'm13-kamerton';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const zone = (x, length, width) => ({
  kind: 'box',
  position: v(x, 3),
  size: v(length, 14, width),
});
const rooms = [
  ['sluza', 'Śluza zakładu', 0, 16, 10, 6],
  ['magazyn', 'Magazyn odczynników', 16, 44, 20, 7],
  ['skrzydlo-wsch', 'Skrzydło Wschodnie', 44, 76, 26, 8],
  ['skrzydlo-zach', 'Skrzydło Zachodnie', 76, 108, 28, 10],
  ['bufor', 'Punkt socjalny', 108, 124, 14, 6],
  ['skrzydlo-pln', 'Skrzydło Północne', 124, 156, 26, 8],
  ['hala', 'Centralna Hala Kalibracji', 156, 192, 36, 9],
  ['winda', 'Winda towarowa', 192, 208, 14, 6],
];
const level = {
  id,
  name: 'Zakład Kalibracji',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'indoorIndustrial',
  ambience: [
    { kind: 'generator', position: { x: 30, y: 2, z: -3 }, radiusM: 24 },
    { kind: 'beep', position: { x: 92, y: 2, z: 1 }, radiusM: 18 },
    { kind: 'rumble', position: { x: 174, y: 2, z: -3 }, radiusM: 30 },
  ],
  playerSpawn: v(3),
  spawnPoints: [v(159, 0, -4), v(188, 0, 4)],
  maxAlive: 10,
  blocks: [],
  decor: [],
  decals: [],
  signs: [],
  lights: [],
  sections: [],
  checkpoints: [],
  gates: [],
  encounters: [],
  debrisAnchors: [],
  objectiveNpcs: [],
  terminalMessage: { position: v(174, 1.5, -1.2), text: 'K-112' },
};
const bounds = JSON.parse(
  readFileSync('src/data/render/mapModelBounds.json', 'utf8'),
);
const block = (x, y, z, w, h, d, material = 'metal', extra = {}) =>
  level.blocks.push({
    position: v(x, y, z),
    size: v(w, h, d),
    material,
    ...extra,
  });
const prop = (model, x, y, z, scale = 1, yaw = 0) =>
  level.decor.push({ model, position: v(x, y, z), scale, yaw });
function furnishing(model, x, y, z, scale = 1) {
  const { min, max } = bounds[model];
  block(
    x + ((max[0] + min[0]) * scale) / 2,
    y + ((max[1] + min[1]) * scale) / 2,
    z + ((max[2] + min[2]) * scale) / 2,
    (max[0] - min[0]) * scale,
    (max[1] - min[1]) * scale,
    (max[2] - min[2]) * scale,
    'metal',
    { model, instance: true },
  );
}
const decal = (texture, x, z, w, h) =>
  level.decals.push({
    surface: 'floor',
    texture,
    position: v(x, 0.014, z),
    size: { w, h },
    yaw: 0,
    opacity: 0.82,
  });
const light = (x, y, z, color, intensity, range) =>
  level.lights.push({
    position: v(x, y, z),
    color,
    intensity,
    range,
    groundGlow: false,
  });
const wingCapsules = [];
for (const [key, name, a, b, width, h] of rooms) {
  const length = b - a,
    mid = (a + b) / 2,
    r = width / 2;
  const hall = key === 'hala';
  const wing = key.startsWith('skrzydlo');
  const upperConcrete =
    wing || hall ? 'concrete_raw_cast' : 'lab_bunker_concrete';
  level.sections.push({ id: key, name, zone: zone(mid, length, width) });
  block(
    mid,
    -0.5,
    0,
    length,
    1,
    width,
    wing ? 'med_resin_floor' : 'lab_epoxy_floor',
  );
  block(mid, h + 0.15, 0, length, 0.3, width, upperConcrete, {
    ceiling: true,
  });
  for (const side of [-1, 1]) {
    const wall = side * (r + 0.15);
    for (const inset of [0.8, 1.05, 1.3])
      block(
        mid,
        h - 0.52,
        side * (r - inset),
        length,
        0.15,
        0.15,
        'rubber_fender',
      );
    block(mid, 1.5, wall, length, 3, 0.3, 'lab_cleanroom_wall');
    block(mid, (h + 3) / 2, wall, length, h - 3, 0.3, upperConcrete);
    block(mid, h - 0.75, side * (r - 0.6), length, 0.16, 0.48, 'rubber_fender');
    for (let x = a + 1.5; x < b; x += 4) {
      block(x, h / 2, side * (r - 0.08), 0.2, h, 0.16, 'trim');
      prop('city_vent_grate', x, 0, side * (r - 0.65), 0.65);
      prop(
        'city_pipe_run',
        x + 0.5,
        0,
        side * (r - 0.24),
        0.48,
        side < 0 ? 0 : Math.PI,
      );
      decal('floor_lane_line', x, side * (r * 0.42), 2.8, 0.14);
    }
    for (let z = 3; z < r; z += 5)
      for (let x = a + 3; x < b; x += 7)
        decal('lab_clearance_line', x, side * z, 1.3, 0.35);
    level.signs.push({
      kind: 'neon',
      texture: side < 0 ? 'arrow' : 'holo_helixa',
      position: v(mid, 2.55, side * (r - 0.02)),
      size: { w: 1.7, h: 0.76 },
      yaw: side < 0 ? 0 : Math.PI,
      tint: '#b09be1',
    });
    const accent =
      key === 'winda'
        ? 'amber'
        : key === 'bufor' || key === 'sluza'
          ? 'violet'
          : 'blue';
    block(mid - 2, 3.3, side * (r - 0.12), 2, 0.05, 0.05, 'neon_' + accent);
    light(
      mid - 2,
      3.28,
      side * (hall ? 9.5 : wing ? r - 6 : r - 2.5),
      { amber: '#ffb549', violet: '#8652ff', blue: '#4271ff' }[accent],
      4,
      5,
    );
    // Ściany czołowe z otworem drzwi, pełna przegroda na obu końcach zakładu.
    block(a, h / 2, (side * (r + 3)) / 2, 0.28, h, r - 3, 'lab_cleanroom_wall');
    if (a && width < rooms[rooms.findIndex((row) => row[0] === key) - 1][4]) {
      const prev = rooms[rooms.findIndex((row) => row[0] === key) - 1];
      block(
        a,
        prev[5] / 2,
        (side * (r + prev[4] / 2)) / 2,
        0.28,
        prev[5],
        prev[4] / 2 - r,
        'lab_cleanroom_wall',
      );
    }
  }
  block(a, h - 0.7, 0, 0.36, 1.4, 6, 'metal');
  function pendant(x, z) {
    block(x, h - 0.94, z, 0.09, 1.6, 0.09);
    block(x, h - 1.78, z, 1.55, 0.16, 0.54, 'light_panel');
    light(x, h - 1.93, z, '#ffd3a0', hall ? 18 : 24, hall ? 18 : 20);
  }
  if (hall) {
    for (const x of [mid - 5, mid + 5]) {
      block(x, h - 0.22, 0, 0.34, 0.44, width, 'trim');
      for (const z of [-11, 0, 11]) pendant(x, z);
    }
    for (const x of [mid - 12, mid, mid + 12])
      for (const z of [-12, 0, 12])
        block(x, h - 0.08, z, 11.6, 0.16, 11.6, upperConcrete);
  } else {
    for (let i = 0; i < 4; i++) {
      const offset = Math.max(2.5, length / 8);
      const x = a + offset + (i * (length - 2 * offset)) / 3;
      block(x, h - 0.22, 0, 0.34, 0.44, width, 'trim');
      pendant(x, (i % 2 ? 1 : -1) * r * 0.38);
    }
  }
  if (wing) {
    const capsules = [];
    for (const side of [-1, 1]) {
      block(
        mid,
        h - 0.47,
        side * (r - 5),
        length - 3,
        0.06,
        0.3,
        'light_panel',
      );
      for (const x of [a + 7, mid, b - 7]) {
        const z = side * (r - 5);
        furnishing('bw_regen_pod', x, 0, z, 1.25);
        block(x, 1.48, z, 0.45, 0.72, 0.32, 'trim');
        block(x, 1.61, z, 0.47, 0.14, 0.34, 'light_panel');
        block(x, 2.02, z, 0.28, 0.31, 0.26, 'concrete');
        for (const offset of [-0.13, 0.13]) {
          block(x + offset, 0.77, z, 0.17, 0.74, 0.17, 'trim');
          block(x + offset * 2, 1.42, z, 0.12, 0.65, 0.15, 'concrete');
        }
        block(x, (h + 3.12) / 2, z, 0.12, h - 3.12, 0.12, 'rubber_fender');
        block(x + 1.12, 0.7, z, 0.1, 1.4, 0.1);
        block(x + 1.12, 1.45, z, 0.64, 0.46, 0.12, 'machine');
        capsules.push(v(x, 2.02, z));
      }
    }
    wingCapsules.push(capsules);
  }
}
// Odsunięte skrzydła śluzy i prowadnica drzwi pancernych.
for (const side of [-1, 1]) {
  block(8, 2.15, side * 4.1, 0.56, 4.3, 1.8, 'machine');
  block(8, 1.9, side * 3.28, 0.65, 3.8, 0.12, 'trim');
}
block(8, 4.45, 0, 0.7, 0.32, 10, 'metal');
block(0, 3, 0, 0.3, 6, 6);
block(208, 3, 0, 0.3, 6, 14);
for (const side of [-1, 1])
  for (const x of [21, 29, 37]) {
    furnishing('wh_pallet_rack', x, 0, side * 7, 0.75);
    furnishing('bw_med_cart', x + 2, 0, side * 4);
  }
furnishing('wh_forklift', 33, 0, -3, 0.7);
for (const x of [22, 30, 38])
  for (const z of [5.5, -5.5]) {
    // Sześciokątne płaszcze beczek na odczynniki z dwiema stalowymi obręczami.
    for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const rotation = v(0, angle, 0);
      block(x, 0.64, z, 0.7, 1.28, 0.48, 'container_navy', { rotation });
      for (const y of [0.21, 1.04])
        block(x, y, z, 0.73, 0.08, 0.51, 'metal', { rotation });
    }
  }
for (const a of [44, 76, 124])
  for (const [i, dx] of [4, 12, 20, 28].entries()) {
    furnishing('bw_med_cart', a + dx, 0, i % 2 ? 3.8 : -3.8, 1.15);
  }
for (const x of [82, 90, 98, 105])
  for (const z of [-11, 11]) {
    block(x, 5, z, 1, 10, 1, 'rubber_fender');
    block(x, 1, z, 1.6, 2, 1.6, 'machine');
  }
function stairs(footX, z, count, direction) {
  for (let i = 0; i < count; i++) {
    const height = 0.24 * (i + 1);
    block(
      footX + direction * (i + 0.5) * 0.65,
      height / 2,
      z,
      0.65,
      height,
      2.4,
      'concrete',
      { walkable: true },
    );
  }
}
block(80, 3.4, 0, 6, 0.4, 14, 'steel_grating', { walkable: true });
stairs(92.75, 5.5, 15, -1);
block(80, 4, 6.9, 6, 0.9, 0.1, 'glass_clear');
for (const x of [112, 120]) {
  furnishing('lab_locker_bench', x, 0, 4);
  furnishing('lab_locker_bank', x, 0, -5.5, 0.8);
}
block(140, 7.8, 0, 8, 0.16, 5, 'light_panel');
for (const x of [131, 149]) block(x, 7.05, -4, 1.3, 1.9, 1.3, 'machine');
for (const x of [164, 174, 184])
  for (const side of [-1, 1]) {
    const z = side * 5.5;
    block(x, 4.5, z, 2, 9, 2, 'machine');
    block(x, 0.35, z, 2.5, 0.7, 2.5, 'trim');
    block(x, 7.2, z, 2.18, 0.28, 2.18, 'trim');
    const debrisZ = side * 11;
    const apparatus =
      side === 1 ? 'lab_cocoon_breached' : 'wh_weapon_case_stack';
    furnishing(apparatus, x, 0, debrisZ, 0.8);
    level.debrisAnchors.push(
      v(x, 0.8 * bounds[apparatus].max[1] + 0.2, debrisZ),
    );
  }
block(174, 0.13, 0, 4, 0.26, 3, 'steel_grating', { walkable: true });
furnishing('off_office_chair', 174, 0.26, 0);
for (const side of [-1, 1])
  block(174, 0.28, side * 1.18, 3.7, 0.04, 0.14, 'rubber_fender');
// Sterownia przy północnej ścianie, wejście z zachodniego biegu schodów.
block(177, 2.28, -15, 10, 0.24, 5, 'steel_grating', { walkable: true });
stairs(165.5, -15, 10, 1);
for (const x of [174.5, 179.5])
  block(x, 3.8, -12.6, 4.94, 2.8, 0.13, 'glass_clear');
block(182, 3.8, -15, 0.14, 2.8, 5, 'glass_clear');
for (const x of [196, 204])
  for (const z of [-5, 5]) block(x, 0.12, z, 2, 0.24, 1, 'tread_plate');
block(201, 0.12, 0, 10, 0.24, 7, 'steel_grating', { walkable: true });
for (const [x, z] of [
  [202, 2],
  [204, -2],
  [197, 2.4],
])
  level.objectiveNpcs.push({
    objective: 'ewakuacja',
    spawn: v(x, 0.24, z),
    yawDeg: -90,
  });
const files = new Map();
const waves = (key, room, points, groups, extra = {}) => {
  const [, , a, b, w] = rooms.find((r) => r[0] === room);
  const wave = 'm13' + key;
  level.encounters.push({
    id: key,
    zone: zone((a + b) / 2, b - a - 0.5, w),
    wave,
    spawnPoints: points,
    ...extra,
  });
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 0,
    maxAlive: 6,
    minSpawnDistance: 1,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.5,
        groups: groups.map(([enemy, count]) => ({ enemy, count })),
      },
    ],
  });
  return wave;
};
waves(
  'Magazyn',
  'magazyn',
  [v(35, 0, 2), v(39, 0, -2)],
  [
    ['gunner', 2],
    ['shielder', 1],
  ],
);
waves(
  'Galeria',
  'skrzydlo-zach',
  [v(80, 3.6, -3), v(80, 3.6, 3)],
  [['gunner', 2]],
  { spawnHeightM: 3.6 },
);
waves(
  'Obstawa',
  'skrzydlo-pln',
  [v(145, 0, 3), v(150, 0, -2)],
  [
    ['executor', 1],
    ['shielder', 1],
  ],
);
waves('Wieze', 'skrzydlo-pln', [v(131, 0, -4)], [['turret', 1]], {
  spawnHeightM: 4.7,
});
// Każda wieża ma własny zaczep, także przy identycznym seedzie losowania spawnu.
level.encounters.push({
  ...level.encounters.find((e) => e.id === 'Wieze'),
  id: 'Wieza-wschodnia',
  spawnPoints: [v(149, 0, -4)],
});
const objectives = [],
  positions = {};
const wings = rooms.filter((row) => row[0].startsWith('skrzydlo'));
for (const [i, [key, label, a, b]] of wings.entries()) {
  const position = v(i === 1 ? b - 3 : (a + b) / 2, 0, i === 1 ? 5 : 0);
  positions[key] = position;
  for (const side of [-1, 1])
    block(
      position.x + side * 1.68,
      0.62,
      position.z,
      0.08,
      1.24,
      2.1,
      'glass_clear',
      { visible: false },
    );
  const entries = [0, 0.56].map((atProgress, j) => ({
    atProgress,
    wave: waves(
      ['Wsch', 'Zach', 'Pln'][i] + (j + 1),
      key,
      [
        v(position.x - 6, 0, position.z + 2),
        v(position.x - 4, 0, position.z - 3),
      ],
      [
        ['assaulter', 2],
        [j ? 'drone' : 'gunner', 1],
      ],
      { saboteurs: 2, reinforcementFor: key + ':' + j },
    ),
  }));
  objectives.push({
    kind: 'shutdown',
    id: key,
    label,
    position,
    holdS: 2.5,
    stabilizeS: 15,
    interruptRadiusM: 2.5,
    interruptS: 1,
    interruptPenalty: 0.5,
    suppressRadiusM: 25,
    suppressS: 20,
    capsules: wingCapsules[i],
    unlockAfter: i ? [wings[i - 1][0]] : [],
    waves: entries,
  });
}
const finalWing = wings[2][0];
positions.rejestr = v(177, 2.4, -15);
positions.lind = v(179);
positions.dokumenty = v(181, 0, 1.8);
positions.ewakuacja = v(201, 0.24);
objectives.push(
  {
    kind: 'interact',
    id: 'rejestr',
    label: 'Zgraj rejestr zakupów',
    position: positions.rejestr,
    holdS: 2,
    optional: true,
    unlockAfter: [finalWing],
  },
  { kind: 'killBoss', id: 'lind', label: 'Pokonaj dr Agatę Lind' },
  {
    kind: 'interact',
    id: 'dokumenty',
    label: 'Pobierz dokumenty dostaw',
    position: positions.dokumenty,
    holdS: 3,
    unlockAfter: ['lind'],
  },
  {
    kind: 'exit',
    id: 'ewakuacja',
    label: 'Ewakuuj ocalałych',
    position: positions.ewakuacja,
    holdS: 1,
    unlockAfter: ['dokumenty'],
  },
);
waves('Lind', 'hala', [positions.lind], [['lind', 1]], {
  zone: zone(175, 20, 20),
  bossFor: 'lind',
  after: { kind: 'objective', id: finalWing },
});
level.objectiveOrder = objectives.map((o) => o.id);
level.objectivePositions = positions;
for (const [name, x, after] of [
  ['start', 3],
  ['przed-wsch', 43],
  ['przed-zach', 75, wings[0][0]],
  ['przed-pln', 123, wings[1][0]],
  ['przed-hala', 155, finalWing],
  ['po-walce', 177, 'lind'],
]) {
  level.checkpoints.push({
    id: name,
    position: v(x),
    zone: zone(x, name === 'po-walce' ? 32 : 3, name === 'po-walce' ? 36 : 16),
    yawDeg: -90,
    ...(after ? { after: { kind: 'objective', id: after } } : {}),
  });
}
for (const [x, key, kind] of [
  [44, 'Magazyn', 'encounter'],
  [76, wings[0][0]],
  [108, wings[1][0]],
  [156, finalWing],
  [192, 'lind'],
]) {
  level.gates.push({
    id: 'grodz-' + x,
    block: {
      position: v(x, 3.5),
      size: v(0.4, 7, 6),
      material: 'lab_bunker_concrete',
    },
    after: { kind: kind ?? 'objective', id: key },
  });
}
const source = readFileSync('docs/fabula/misje/misja-13-kamerton.md', 'utf8')
  .split('## Dialogi')[1]
  .split('## Nagrody')[0];
function lines(section) {
  return source
    .split(section)[1]
    .split('### ')[0]
    .split(/\r?\n/)
    .flatMap((line) => {
      const match = line.match(/^\*\*([^:*]+):\*\* (.+)$/u);
      if (!match) return [];
      const name = match[1].split(' (')[0];
      return [
        {
          speaker: name === 'Agata Lind' ? 'lind' : name.toLowerCase(),
          text: match[2],
        },
      ];
    });
}
const r = lines('### W trakcie'),
  briefing = lines('### Odprawa'),
  debrief = lines('### Po misji');
if (r.length !== 22) throw Error('Sprawdź podział radia: ' + r.length);
const radio = [];
const msg = (trigger, ...lines) => radio.push({ trigger, lines });
msg('enterSection:sluza', r[0]);
msg('enterSection:magazyn', briefing[5]);
msg('enterSection:skrzydlo-wsch', briefing[1]);
msg('enterSection:skrzydlo-zach', r[1]);
msg('enterSection:bufor', briefing[3]);
msg('enterSection:skrzydlo-pln', r[6]);
for (const [i, [key]] of wings.entries()) {
  msg('objective:' + key + ':started', ...(i === 0 ? [r[1], r[2]] : [r[2]]));
  msg('objective:' + key + ':interrupted', {
    ...r[2],
    shortText: 'Nie pozwól im przerwać połączenia przy konsoli.',
  });
  msg(
    'objective:' + key + ':done',
    ...(i === 0 ? r.slice(3, 5) : i === 1 ? r.slice(5, 7) : [r[4]]),
  );
}
msg(
  'enterSection:hala',
  briefing.find((l) => l.speaker === 'ida'),
  ...r.slice(7, 10),
);
msg('boss:phase:2', ...r.slice(10, 12));
msg('boss:phase:3', ...r.slice(12, 15));
msg('boss:defeated', ...r.slice(15, 18));
msg('objective:dokumenty:done', ...r.slice(18, 21));
msg('enterSection:winda', r[21]);
files.set('levels/' + id, level);
files.set('missions/' + id, {
  id,
  number: 13,
  act: 2,
  sectorId: 'bulwar',
  level: id,
  title: 'Kamerton',
  summary: 'Odłącz kapsuły Zakładu Kalibracji i odbij więźniów Helixa.',
  requires: ['m12-sluza'],
  layers: 8,
  enemies: [
    'gunner',
    'shielder',
    'turret',
    'drone',
    'executor',
    'assaulter',
    'lind',
  ],
  fixedNodes: [
    {
      layer: 8,
      type: 'combat',
      roomId: 'combatCorridor',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives,
  briefing,
  debrief,
  radio,
  hints: [
    {
      id: 'skrypt',
      trigger: 'enterSection:skrzydlo-wsch',
      text: 'Przytrzymaj {power2} przy konsoli, żeby wgrać skrypt Wolan.',
    },
    {
      id: 'kolumny',
      trigger: 'enterSection:hala',
      text: 'Schowaj się za kolumną, kiedy Lind ładuje Pchnięcie albo Chwyt.',
    },
    {
      id: 'bariera',
      trigger: 'encounter:Lind:started',
      text: 'Obejdź Barierę dashem lub rozbij ją ciężkim ciosem.',
    },
  ],
  bonuses: [
    {
      id: 'zakupy',
      kind: 'objectiveDone',
      label: 'Rejestr zakupów',
      objective: 'rejestr',
      until: 'lind',
      reward: { data: 25 },
    },
    {
      id: 'bez-przerwan',
      kind: 'noInterrupt',
      label: 'Nieprzerwane wygaszanie',
      objectives: wings.map((r) => r[0]),
      reward: { cores: 1 },
    },
  ],
  rewards: { firstClear: { data: 140, cores: 2 } },
  splashAct: 3,
});
for (const [path, data] of files)
  writeFileSync(
    'src/data/' + path + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
console.log(
  Object.fromEntries(
    [
      'blocks',
      'lights',
      'decor',
      'decals',
      'signs',
      'sections',
      'debrisAnchors',
    ].map((k) => [k, level[k].length]),
  ),
);
