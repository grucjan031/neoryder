import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { LEVEL_ONLY } from './_dress.mjs';
import { finisher } from './_finish.mjs';
import { envelope, planOf } from './_envelope.mjs';

const id = 'm20-cisza',
  white = '#fff1d6',
  blue = '#3d70fa',
  green = '#6dff4a';
const v = (x, y, z = 0) => ({ x, y, z });
const box = (position, size) => ({ kind: 'box', position, size });
const files = new Map();
const level = {
  id,
  name: 'Cisza',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'orbitSilence',
  staticBatching: true,
  playerSpawn: v(-77, 0),
  spawnPoints: [v(-73, 0)],
  maxAlive: 14,
  blackoutAtStart: true,
  rainShelters: [
    { position: v(18, 1.5), size: v(6.2, 3.2, 5.2) },
    { position: v(0, 6), size: v(30, 15, 30) },
  ],
  ambience: [
    { kind: 'resonance', position: { x: 0, y: 2, z: 0 }, radiusM: 22 },
    { kind: 'wind', position: v(-65, 2), radiusM: 24, gain: 0.4 },
    { kind: 'rain', position: v(-75, 2), radiusM: 18, gain: 0.3 },
  ],
  blocks: [],
  lights: [],
  displayPanels: [],
  decor: [],
  hazards: [],
  sections: [],
  checkpoints: [],
  encounters: [],
  gates: [],
  waitForExitRadio: true,
  exitRadioTiming: 'cisza',
};
function block(position, size, material = 'metal', extra = {}) {
  level.blocks.push({ position, size, material, ...extra });
}
function floor(x, z, length, width, y = 0, yaw = 0) {
  block(v(x, y - 0.2, z), v(length, 0.4, width), 'metal', {
    walkable: true,
    rotation: v(0, yaw),
  });
}
function lamp(position, color, intensity = 3) {
  level.lights.push({
    position,
    color,
    intensity,
    range: 8,
    groundGlow: false,
  });
}
function panel(position, size, color, yaw = 0) {
  level.displayPanels.push({ position, size, color, yaw });
}
function model(model, position, scale = 1, yaw = 0) {
  level.decor.push({ model, position, scale, yaw });
}
for (const [key, name, left, right, width] of [
  ['sluza', 'Śluza Korony', -80, -69, 9],
  ['pierscien', 'Pierścień antenowy', -69, -48, 12],
  ['bufor', 'Bufor przedkomorowy', -48, -34, 13],
  ['korytarz', 'Korytarz przedwęzłowy', -34, -15, 8],
  ['wezel', 'Węzeł Chóru', -15, 15, 30],
  ['biuro', 'Biuro Sarneckiego', 15, 21, 5],
]) {
  const x = (left + right) / 2;
  level.sections.push({
    id: key,
    name,
    zone: box(v(x, 5), v(right - left, 14, width)),
  });
  if (key === 'wezel') continue;
  if (key === 'biuro') {
    block(v(x, -0.2), v(right - left, 0.4, width), 'off_carpet_tile', {
      walkable: true,
    });
    continue;
  }
  floor(x, 0, right - left, width);
  for (const sign of [-1, 1]) {
    block(v(x, 2.3, (sign * width) / 2), v(right - left, 4.6, 0.2));
    panel(
      v(x, 0.5, sign * (width / 2 - 0.13)),
      v(right - left - 0.8, 0.09, 0.05),
      sign === 1 ? blue : white,
    );
  }
  lamp(v(x, 3, -width / 2 + 1), white);
}
level.signs = [
  {
    kind: 'neon',
    texture: 'arrow',
    position: v(-71, 2, -4.35),
    size: { w: 1.6, h: 0.6 },
    yaw: 0,
    tint: green,
  },
];
block(v(-78, 2, 3), v(2, 4, 2), 'quay_concrete');
panel(v(-77, 1.7, 1.96), v(0.2, 0.2, 0.06), green);
for (const [x, z] of [
  [-64, -4],
  [-58, -5],
  [-52, 4],
]) {
  model(x === -58 ? 'city_satellite_cluster' : 'city_antenna', v(x, 0, z), 0.8);
  block(v(x, 1, z), v(1, 2, 1), 'metal', { visible: false });
}
for (const x of [-63, -55])
  level.hazards.push({
    id: 'bramka' + -x,
    kind: 'laser_gate',
    from: v(x, 0.8, -5.8),
    to: v(x, 0.8, 5.8),
    cycle: { onS: 2, offS: 3 },
  });
// Wewnętrzna ściana pierścienia zakrzywia trasę wokół masztu.
for (let i = 0; i < 7; i++) {
  const x = -67 + i * 2.8,
    z = 4.8 - 3 * Math.sin((i * Math.PI) / 6);
  block(v(x, 2, z), v(2.85, 4, 0.45), 'quay_concrete', {
    rotation: v(0, 0.45 * Math.cos((i * Math.PI) / 6)),
  });
}
block(v(-40, 0.52, 5.1), v(1.6, 1.04, 0.8), 'metal');
panel(v(-40, 1.12, 5.05), v(0.8, 0.08, 0.35), green);
for (let x = -32; x <= -17; x += 5)
  for (const z of [-3.6, 3.6])
    block(v(x, 4, z), v(0.65, 8, 0.65), 'quay_concrete');
floor(-25, 2.8, 14, 2, 3);
// Okładzina i strop zamykają gabinet. Wejście ma światło 2,2 × 2,3 m.
const lining = 'mall_acoustic_ceiling';
for (const side of [-1, 1]) {
  block(v(18, 1.5, side * 2.5), v(6, 3, 0.16), lining);
  block(v(15, 1.5, side * 1.8), v(0.18, 3, 1.4), lining);
}
block(v(15, 2.65), v(0.18, 0.7, 2.2), lining);
block(v(18, 3.08), v(6.16, 0.16, 5.16), 'mall_acoustic_ceiling', {
  ceiling: true,
});
block(v(18, 2.97), v(1.1, 0.06, 0.42), 'metal');
block(v(21, 0.45), v(0.18, 0.9, 5), lining);
block(v(21, 2.85), v(0.18, 0.3, 5), lining);
block(v(21, 1.8), v(0.055, 1.8, 5), 'glass_clear');
for (const z of [-1.25, 1.25]) block(v(21, 1.8, z), v(0.09, 1.8, 0.045));
for (let i = 0; i < 32; i++) {
  const a = (i * Math.PI) / 16,
    c = Math.cos(a),
    s = Math.sin(a),
    yaw = Math.PI / 2 - a;
  if (i < 30) {
    const z = i - 14.5;
    floor(0, z, 2 * Math.ceil(Math.sqrt(225 - z * z)), 1.02);
  }
  floor(13.55 * c, 13.55 * s, 2.9, 2.9, 5, yaw);
  if (i % 16 !== 0)
    block(v(15 * c, 5, 15 * s), v(3, 10, 0.4), 'metal', {
      rotation: v(0, yaw),
    });
  block(v(14 * c, 3.4, 14 * s), v(3, 0.22, 0.38), 'metal', {
    rotation: v(0, yaw),
  });
  panel(v(13 * c, 10, 13 * s), v(2.55, 0.12, 0.12), white, yaw);
  if (i % 8 === 4) lamp(v(11 * c, 5, 11 * s), white);
}
for (const sign of [-1, 1])
  for (let i = 0; i < 25; i++) {
    const y = (i + 1) * 0.2;
    const x = -8 + i * 0.48;
    // Krata sięga ściany hali, zamykając kieszeń za zewnętrzną krawędzią stopnia.
    const inner = 10.8;
    const outer = Math.sqrt(15 ** 2 - x ** 2);
    block(
      v(x, y / 2, sign * ((inner + outer) / 2)),
      v(0.49, y, outer - inner),
      'steel_grating',
      { walkable: true },
    );
  }
for (let i = 0; i < 6; i++) {
  const a = (i * Math.PI) / 3;
  level.hazards.push({
    id: 'luk-' + i,
    kind: 'electric_field',
    position: v(7 * Math.cos(a), 0.5, 7 * Math.sin(a)),
    size: v(4, 1, 4),
    warnS: 1,
    palette: 'orbis',
    cycle: { onS: 2, offS: 4, offsetS: i },
  });
}
// Uskoki szerokości: czoła szerszych odcinków muszą być zamknięte.
for (const side of [-1, 1]) {
  block(v(-69.1, 2.3, side * 5.35), v(0.2, 4.6, 1.5));
  block(v(-48.1, 2.3, side * 6.35), v(0.2, 4.6, 0.5));
  block(v(-33.9, 2.3, side * 5.35), v(0.2, 4.6, 2.5));
}
// Zamknięta gródź za plecami gracza; bez niej śluza kończyła się otwartą krawędzią.
block(v(-80.1, 2.3), v(0.2, 4.6, 9.2));
for (const z of [-1.7, 1.7]) block(v(-79.95, 2, z), v(0.1, 4, 0.3));
block(v(0, 0.45, 1.4), v(1.4, 0.9, 0.65));
// Biurko, monitor z wygaszoną matrycą i dokumenty.
block(v(19, 0.74), v(0.8, 0.08, 1.6), 'off_wood_slat_wall');
for (const z of [-0.71, 0.71])
  block(v(19, 0.35, z), v(0.72, 0.7, 0.08), 'off_wood_slat_wall');
block(v(19, 0.88, 0.24), v(0.11, 0.2, 0.09));
block(v(19, 1.15, 0.24), v(0.06, 0.38, 0.64), 'rubber');
block(v(18.81, 0.79, -0.08), v(0.25, 0.012, 0.31), 'med_wall_panel', {
  rotation: v(0, 0.13),
});
block(v(19.75, 0.43), v(0.53, 0.1, 0.55), 'rubber', { walkable: true });
block(v(19.75, 0.2), v(0.18, 0.4, 0.18));
block(v(20.02, 0.76), v(0.08, 0.6, 0.54), 'rubber');
block(v(19.1, 0.81, -0.56), v(0.22, 0.06, 0.22));
block(v(19.1, 1.01, -0.56), v(0.04, 0.38, 0.04));
block(v(19.1, 1.21, -0.56), v(0.31, 0.09, 0.26));
panel(v(19.1, 1.16, -0.56), v(0.27, 0.02, 0.23), white);
level.lights.push({
  position: v(19.13, 1.12, -0.56),
  color: white,
  intensity: 2.5,
  range: 3,
  groundGlow: false,
});
block(v(15.22, 2.38, -1.28), v(0.41, 0.17, 0.18), 'rubber', {
  rotation: v(0, -0.28),
});
level.displayPanels.push({
  position: v(15.43, 2.38, -1.22),
  size: v(0.035, 0.035, 0.035),
  color: '#e0262b',
  yaw: 0,
  beaconHz: 0.5,
});
level.auditIgnore ??= [];
level.auditIgnore.push({
  rule: 'forbiddenColor',
  path: `displayPanels[${level.displayPanels.length - 1}].color`,
  reason:
    'Dioda kamery Chóru w biurze Sarneckiego: wróg patrzy, czerwień zgodna z ADR 0006.',
});
for (let i = 0; i < 14; i++)
  block(
    v(25 + i * 0.9, -8 - (i % 4), -8 + i * 2.3),
    v(2.6, 8 + (i % 7), 3),
    'quay_concrete',
  );
const p = v(0, 0),
  desk = v(17.85, 0);
const objectives = [
  {
    id: 'obrona',
    kind: 'reach',
    label: 'Przełam obronę i dotrzyj pod rdzeń',
    position: p,
    radiusM: 3,
  },
  {
    id: 'nosnik',
    kind: 'interact',
    label: 'Podepnij nośnik Wolan',
    position: p,
    holdS: 1.5,
    prop: 'authored',
    unlockAfter: ['obrona'],
    suppressPowers: true,
  },
  {
    id: 'transfer',
    kind: 'defend',
    label: 'Utrzymaj połączenie',
    position: p,
    durationS: 28,
    waves: [{ atProgress: 0.8, wave: 'm20Desant' }],
    radiusM: 4,
    suppressPowers: true,
  },
  { id: 'rdzen', kind: 'killBoss', label: 'Zniszcz rdzeń Chóru' },
  {
    id: 'transmisja',
    kind: 'reach',
    label: 'Podejdź do biurka Sarneckiego',
    position: desk,
    radiusM: 1.5,
  },
];
level.objectiveOrder = objectives.map((o) => o.id);
level.objectivePositions = Object.fromEntries(
  objectives.map((o) => [o.id, o.position ?? v(0, 0)]),
);
level.chorusCore = {
  position: v(0, 8),
  service: v(-40, 0, 4),
  monitor: v(0, 4, -14.5),
  screensFromX: -34,
  rainUntilX: -48,
  panelRangeM: 16,
  connect: 'nosnik',
  transfer: 'transfer',
  destroy: 'rdzen',
  office: level.sections.at(-1).zone,
  turrets: 'szyny',
  arcs: level.hazards.filter((h) => h.palette).map((h) => h.id),
};
level.objectiveNpcs = [
  {
    objective: 'transmisja',
    spawn: v(19.75, 0),
    yawDeg: -90,
    seated: {
      id: 'sarnecki',
      shade: 0,
      heightM: 0.48,
      offset: v(-0.002812, -0.48, 0.333626),
    },
  },
];
level.objectiveAfter = { obrona: { kind: 'encounter', id: 'obstawa' } };
level.gates = [
  {
    id: 'grodz',
    block: { position: v(15, 1.15), size: v(0.2, 2.3, 2.2) },
    after: { kind: 'objective', id: 'rdzen' },
  },
];
for (const [key, x, after] of [
  ['start', -77],
  ['hala', -16],
  ['port', -3, 'obrona'],
  ['jadro', -3, 'transfer'],
  ['biuro', 16, 'rdzen'],
]) {
  const position = v(x, 0);
  level.checkpoints.push({
    id: key,
    position,
    yawDeg: -90,
    zone: box(position, v(2, 4, 6)),
    ...(after && {
      after: { kind: 'objective', id: after },
      onSignal: 'objective:' + after + ':done',
    }),
  });
}
function encounter(key, section, units, points, extra = {}) {
  const wave = 'm20' + key[0].toUpperCase() + key.slice(1);
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 1,
    maxAlive: 8,
    minSpawnDistance: 0,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.25,
        groups: Object.entries(units).map(([enemy, count]) => ({
          enemy,
          count,
        })),
      },
    ],
  });
  level.encounters.push({
    id: key,
    zone: level.sections.find((s) => s.id === section).zone,
    wave,
    spawnPoints: points,
    ...extra,
  });
}
encounter(
  'anteny',
  'pierscien',
  { turret: 2, drone: 2 },
  [v(-60, 0, -3), v(-51, 0, -4)],
  {
    deployment: {
      turret: [v(-60, 0, -3), v(-51, 0, -4), v(-57, 0, -2.5)],
      laserTurret: [v(-52.5, 0, -1.5), v(-66, 0, 1)],
    },
    mounted: ['turret', 'laserTurret'],
  },
);
encounter(
  'bufor',
  'bufor',
  { assaulter: 2, shielder: 2 },
  [v(-43, 0, 4), v(-38, 0, -3)],
  { chorus: { members: ['assaulter', 'shielder'] } },
);
encounter('galeria', 'korytarz', { sniper: 1 }, [v(-21, 3, 2.8)], {
  deployment: { sniper: [v(-21, 3, 2.8)] },
});
const rails = [v(-9, 0, 8), v(9, 0, 8), v(-9, 0, -8), v(9, 0, -8)];
encounter('szyny', 'wezel', { turret: 4 }, rails, {
  deployment: { turret: rails },
  mounted: ['turret'],
  untilObjective: 'transfer',
});
encounter(
  'obstawa',
  'wezel',
  { assaulter: 2, gunner: 2, drone: 2 },
  [v(7, 0, -4), v(8, 0, 4)],
  { chorus: { members: ['assaulter', 'gunner'] } },
);
encounter(
  'port',
  'wezel',
  { hacker: 2, gunner: 2, drone: 1 },
  [v(11, 0, -3), v(11, 0, 4)],
  {
    after: { kind: 'objective', id: 'nosnik' },
    repeatUntil: 'transfer',
    hackerTarget: 'transfer',
    chorus: { members: ['gunner'] },
  },
);
encounter(
  'desant',
  'wezel',
  { assaulter: 2, gunner: 1 },
  [v(0, 5, 13), v(0, 5, -13)],
  {
    reinforcementFor: 'transfer:0',
    untilObjective: 'rdzen',
    chorus: { members: ['assaulter', 'gunner'] },
  },
);
const script = readFileSync('docs/fabula/misje/misja-20-cisza.md', 'utf8');
function lines(start, end) {
  return [
    ...script
      .split(start)[1]
      .split(end)[0]
      .matchAll(
        /^\*\*(Bajt|Mira|Tymon|Wolan|Szron|Ida|Sarnecki)(?: \([^\n]*?\))?:\*\* (.+)$/gm,
      ),
  ].map(([, speaker, text]) => ({
    speaker: speaker.toLowerCase(),
    text: text.trim().replace(/^([*_])\(.*?\)\1 /, ''),
  }));
}
const radio = lines('### W trakcie misji', '### Po misji');
if (radio.length !== 21)
  throw Error('Liczba kwestii radiowych ' + radio.length);
level.terminalMessage = {
  position: v(-21, 2.4, -3.7),
  yawDeg: 0,
  color: white,
  text: script.match(/komunikat Sarneckiego\):\*\* ([_*])(.*?)\1/)[2],
};
files.set('missions/' + id, {
  id,
  level: id,
  title: 'Cisza',
  campaignFinale: true,
  number: 20,
  act: 3,
  sectorId: 'bulwar',
  summary: 'Wgraj dysonans Wolan i wyłącz Chór na szczycie Masztu.',
  requires: ['m19-pion'],
  layers: 1,
  enemies: [
    'turret',
    'drone',
    'hacker',
    'sniper',
    'shielder',
    'assaulter',
    'gunner',
  ],
  fixedNodes: [
    {
      layer: 1,
      type: 'combat',
      roomId: 'combatPlatforms',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives,
  briefing: lines('### Odprawa', '### W trakcie'),
  debrief: lines('### Po misji', '## Nagrody'),
  radio: [
    ['enterSection:sluza', 0, 2],
    ['enterSection:korytarz', 2, 3],
    ['enterSection:wezel', 3, 5],
    ['objective:obrona:done', 5, 8],
    ['objective:transfer:progress:20', 8, 10],
    ['objective:transfer:progress:60', 10, 11],
    ['objective:transfer:done', 11, 14],
    ['objective:rdzen:done', 14, 16],
    ['objective:transmisja:done', 16, 21],
  ].map(([trigger, a, b]) => ({ trigger, lines: radio.slice(a, b) })),
  hints: [
    {
      id: 'moce',
      trigger: 'objective:obrona:done',
      text: 'Moce zagłuszone — paruj ostrzem i strzelaj.',
    },
    {
      id: 'luki',
      trigger: 'enterSection:wezel',
      text: 'Czerwona kratka zapowiada łuk. Zejdź z pola przed impulsem.',
    },
  ],
  bonuses: [
    {
      id: 'wiezyczki',
      kind: 'encounterBefore',
      encounter: 'szyny',
      until: 'nosnik',
      label: 'Zniszcz cztery wieżyczki przed transferem',
      reward: { data: 30 },
    },
    {
      id: 'bezResetu',
      kind: 'portIntact',
      objective: 'transfer',
      label: 'Utrzymaj port bez resetu',
      reward: { data: 40 },
    },
  ],
  rewards: { firstClear: { data: 200 } },
});
// Ponad ścianami torów nie da się wyskoczyć na zewnątrz stacji.
level.blocks.push(
  ...envelope(
    level.sections.map((s) => planOf(s.zone)),
    { from: 4, to: 14, material: 'metal' },
  ),
);
{
  const F = finisher(level);
  F.repaint(-81, -69.1, { metal: 'run31_ivory' }, (b) => b.size.y === 4.6);
  F.repaint(-69, -34, { metal: 'run32_panel' }, (b) => b.size.y === 4.6);
  F.repaint(-34, -14, { metal: 'run31_ivory' }, (b) => b.size.y === 4.6);
  F.repaint(-16, 16, { metal: 'concrete_raw_cast' }, (b) => b.size.y === 10);
  // Posadzka z ciemnej blachy pochłaniała całe światło węzła.
  F.repaint(
    -81,
    -14,
    { metal: 'run31_floor' },
    (b) => b.walkable && b.size.y === 0.4,
  );
  F.repaint(
    -16,
    22,
    { metal: 'fus_control_tile' },
    (b) => b.walkable && b.size.y === 0.4,
  );
  const side = (s, face) => ({ axis: 'x', face: s * face, into: -s });
  const ORBIS = [
    'lab_x51_tech_wall',
    'run8_wall_console',
    'lab_cryo_server_rack',
    'run8_wall_suits',
    'fus_telemetry_screen_wall',
    'trm_control_cabinet',
    'run25_wall_lab',
  ];
  for (const s of [-1, 1]) {
    const flip = (l) => (s < 0 ? l : [...l].reverse());
    F.row(side(s, 4.36), -79, -70, flip(ORBIS), { aisle: 1.8, space: 0.7 });
    F.row(side(s, 5.86), -68, -49, flip(ORBIS), { aisle: 1.8, space: 0.7 });
    F.row(side(s, 6.36), -47, -35, flip(ORBIS), { aisle: 1.8, space: 0.7 });
    F.row(side(s, 3.86), -33, -16, flip(ORBIS), { aisle: 1.8, space: 0.7 });
  }
  for (const [x, z, y] of [
    [-76, 0, 4.4],
    [-66, 0, 4.4],
    [-60, 0, 4.4],
    [-54, 0, 4.4],
    [-45, 0, 4.4],
    [-38, 0, 4.4],
    [-31, 0, 4.4],
    [-25, 0, 4.4],
    [-19, 0, 4.4],
  ])
    F.lamp('fus_highbay_light_strip', x, y, z, '#fff1d6', 34, 13, {
      scale: 0.6,
      drop: 0.35,
    });
  // Szafy pod galerią, przodem do rdzenia; omijają schody, śluzę i biuro.
  [25, 42, 58, 122, 145, 158].forEach((deg, i) => {
    for (const s of [-1, 1]) {
      const a = (s * deg * Math.PI) / 180;
      const model = [
        'lab_cryo_server_rack',
        'run8_wall_console',
        'trm_control_cabinet',
      ][i % 3];
      const x = Math.cos(a) * 14.1,
        z = Math.sin(a) * 14.1;
      // Punkty pojawiania się wrogów zostają wolne z przejściem dookoła.
      const near = (b) =>
        Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < 2.1;
      if (F.keep.some((b) => b.y0 < 2 && near(b))) continue;
      // Ukośne ściany pierścienia mają za duży obrys dla `drop`; miejsca sprawdza sonda.
      F.stand(model, Math.cos(a) * 14.1, Math.sin(a) * 14.1, -Math.PI / 2 - a);
    }
  });
  // Pierścień lamp nad posadzką węzła: czerwony rdzeń zostaje najmocniejszym kolorem, ale widać podłogę.
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (Math.PI / 4);
    F.light(Math.cos(a) * 11.2, 4.4, Math.sin(a) * 11.2, '#fff1d6', 40, 14);
  }
  // Ściana rotundy była ciemną, gołą płytą: jaśniejsze panele na przemian i tablice na obu poziomach.
  let seg = 0;
  level.decals ??= [];
  for (const b of [...level.blocks]) {
    const r = Math.hypot(b.position.x, b.position.z);
    if (b.size.y !== 10 || b.size.z !== 0.4 || Math.abs(r - 15) > 0.2) continue;
    b.material = seg % 3 === 1 ? 'run31_ivory' : 'run32_panel';
    const ux = -b.position.x / r,
      uz = -b.position.z / r;
    if (seg % 3 === 1)
      for (const [y, texture] of [
        [2.2, 'mtr_ad_helixa'],
        [7.2, 'mtr_ad_nereida'],
      ])
        level.decals.push({
          texture,
          textureFolder: 'posters',
          position: {
            x: Math.round((b.position.x + ux * 0.23) * 1e3) / 1e3,
            y,
            z: Math.round((b.position.z + uz * 0.23) * 1e3) / 1e3,
          },
          size: { w: 1.2, h: 1.8 },
          yaw: Math.round(Math.atan2(ux, uz) * 1e3) / 1e3,
          surface: 'wall',
          opacity: 1,
          lit: true,
        });
    seg++;
  }
  F.gain(-81, 22, 1.4);
  F.heal();
  console.log(F.count, F.skipped.join('; '));
}
files.set('levels/' + id, level);
for (const [file, data] of files) {
  if (LEVEL_ONLY && !file.startsWith('levels/')) continue;
  writeFileSync(
    'src/data/' + file + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
}
console.log(
  id,
  level.sections.length,
  'sekcji,',
  level.blocks.length,
  'brył,',
  level.lights.length,
  'świateł',
);
