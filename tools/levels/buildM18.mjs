import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';

const id = 'm18-strojenie';
const v = (x, y, z) => ({ x, y, z });
const box = (position, size) => ({ kind: 'box', position, size });
const amber = '#ffae1a',
  white = '#fff1d6',
  green = '#6dff4a',
  violet = '#8a5cff',
  blue = '#3d7bff';
const bounds = JSON.parse(
  readFileSync('src/data/render/mapModelBounds.json', 'utf8'),
);
const files = new Map();
const level = {
  id,
  name: 'Strojenie',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'bulwarNightMarket',
  weatherFloorY: -6,
  staticBatching: true,
  sightScreenBlocks: [],
  blackoutAtStart: true,
  playerSpawn: v(0, -6, 0),
  spawnPoints: [v(2, -6, 0)],
  maxAlive: 10,
  blocks: [],
  decor: [],
  lights: [],
  displayPanels: [],
  rainShelters: [],
  decals: [],
  signs: [],
  sections: [],
  checkpoints: [],
  encounters: [],
  gates: [],
  civilians: [],
  setPieces: [],
  ambience: [
    { kind: 'rain', position: v(58, 2, 0), radiusM: 40 },
    { kind: 'water', position: v(84, 0, 1), radiusM: 15 },
    { kind: 'rumble', position: v(159, 3, 0), radiusM: 28, gain: 0.12 },
  ],
};
const block = (position, size, material, extra = {}) =>
  level.blocks.push({ position, size, material, ...extra });
const floor = (x1, x2, width, y, material = 'targ_wet_pavers') =>
  block(v((x1 + x2) / 2, y - 0.2, 0), v(x2 - x1, 0.4, width), material, {
    walkable: true,
  });
function panel(position, size, color, yaw = 0, extra = {}) {
  level.displayPanels.push({
    position,
    size,
    color,
    yaw,
    grid: false,
    ...extra,
  });
}
function lamp(position, color, intensity, grid = false) {
  level.lights.push({
    position,
    color,
    intensity,
    grid,
    range: grid ? 8 : 6,
    groundGlow: false,
  });
}
function model(
  name,
  position,
  {
    scale = 1,
    yaw = 0,
    grid = bounds[name].materials.some(
      (material) =>
        material.startsWith('mat_neon_') || material === 'mat_light_panel',
    ),
    collision = 'body',
  } = {},
) {
  level.decor.push({
    model: name,
    position,
    scale,
    yaw,
    ...(grid && { grid }),
  });
  const { min, max } = bounds[name];
  const [cx, cy, cz] = min.map((n, i) => ((n + max[i]) * scale) / 2);
  const [w, h, d] = max.map((n, i) => (n - min[i]) * scale);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const center = v(
    position.x + c * cx + s * cz,
    position.y + cy,
    position.z - s * cx + c * cz,
  );
  const width = Math.abs(c) * w + Math.abs(s) * d,
    depth = Math.abs(s) * w + Math.abs(c) * d;
  if (collision === 'body')
    block(center, v(width, h, depth), 'metal', { visible: false });
  if (collision === 'canopy') {
    for (const dx of [-1, 1])
      for (const dz of [-1, 1])
        block(
          v(
            center.x + dx * (width / 2 - 0.12),
            center.y,
            center.z + dz * (depth / 2 - 0.12),
          ),
          v(0.13, h, 0.13),
          'metal',
          { visible: false },
        );
    level.rainShelters.push({ position: center, size: v(width, h, depth) });
  }
}
const sections = [
  ['schody', 'Schody techniczne Niecki', -3, 20, 7],
  ['obrzeza', 'Zaplecze straganów', 20, 44, 13],
  ['targ', 'Pierwszy krąg', 44, 74, 20],
  ['pasaze', 'Zalany pasaż', 74, 94, 10],
  ['wezel', 'Węzeł wzmacniający', 94, 122, 20],
  ['pomosty', 'Pomost nad targiem', 122, 146, 6],
  ['plac', 'Plac przekaźnika', 146, 172, 22],
  ['rampa', 'Rampa wschodnia', 172, 190, 9],
];
for (const [key, name, start, end, width] of sections) {
  level.sections.push({
    id: key,
    name,
    zone: box(v((start + end) / 2, 0, 0), v(end - start, 20, width)),
  });
  if (!['schody', 'pomosty', 'rampa'].includes(key))
    floor(start, end, width, 0);
  if (!['schody', 'pomosty'].includes(key))
    for (const side of [-1, 1]) {
      const h = width >= 13 ? 5 : 3;
      block(
        v((start + end) / 2, h / 2 - 0.5, side * (width / 2 + 0.2)),
        v(end - start, h, 0.34),
        'facade',
      );
      if (width >= 13) {
        block(
          v((start + end) / 2, 4.6, side * (width / 2 + 0.4)),
          v(7, 2.4, 0.36),
          'container_graphite',
        );
        panel(
          v((start + end) / 2, 4.6, side * (width / 2 + 0.19)),
          v(6.7, 2.1, 0.05),
          white,
          side < 0 ? 0 : Math.PI,
          { grid: true },
        );
      }
    }
}
// Balustrady śledzą nachylenie stopni w obu kierunkach.
function stairs(start, end, low, high, width, count) {
  const run = (end - start) / count,
    rise = (high - low) / count;
  for (let i = 0; i < count; i++)
    floor(
      start + i * run,
      start + (i + 1) * run,
      width,
      low + rise * (i + 1),
      'tread_plate',
    );
  const angle = Math.atan2(high - low, end - start);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= count; i += 5)
      block(
        v(start + i * run, low + rise * i + 0.56, side * (width / 2 - 0.09)),
        v(0.1, 1.16, 0.1),
        'metal',
      );
    block(
      v((start + end) / 2, (low + high) / 2 + 1.12, side * (width / 2 - 0.09)),
      v(Math.hypot(end - start, high - low), 0.1, 0.12),
      'metal',
      { rotation: v(0, 0, angle) },
    );
  }
}
floor(-3, 4, 7, -6, 'quay_concrete');
stairs(4, 17, -6, 0, 7, 24);
floor(17, 20, 7, 0, 'quay_concrete');
function civilian(x, z, yaw) {
  level.civilians.push({ id: 'scientist', position: v(x, 0, z), yaw });
}
civilian(18.2, -1.85, 1.1);
civilian(19.4, 2.2, -1.9);
model('bw_targ_tarp_canopy', v(24, 0, -3.8), { collision: 'canopy' });
model('bw_targ_noodle_cart', v(24, 0, -4.2));
model('bw_targ_wok_station', v(28.2, 0, -4.3));
panel(v(24, 2.48, -3.49), v(1.1, 0.07, 0.09), white);
lamp(v(24, 2.46, -3.38), white, 3.2);
model('bw_targ_hanging_rack', v(33, 0, 3.8));
block(v(33, 1.74, 3.8), v(2.5, 0.25, 0.46), 'metal');
model('bw_targ_crate_stack', v(37.2, 0, 4.6));
model('city_trash_bags', v(36, 0, -5));
model('bw_targ_paper_lantern_amber', v(25.4, 2.7, -4.1), {
  scale: 0.65,
  grid: true,
  collision: 'none',
});
// Na progu każdego przejścia wejście i wyjście leżą po przeciwnych stronach.
for (const [x, width, side] of [
  [43, 13, 1],
  [76, 10, -1],
  [92, 10, 1],
]) {
  const gap = width === 13 ? 4.8 : 2.8;
  // Płyta sięga również przez ślepy pas obok węższej sekcji.
  const outerEdge = 11,
    span = outerEdge + width / 2 - gap;
  for (const [dx, direction] of [
    [-1.8, side],
    [1.8, -side],
  ]) {
    level.sightScreenBlocks.push(level.blocks.length);
    block(
      v(x + dx, 2.5, direction * (outerEdge - span / 2)),
      v(0.35, 5, span),
      'quay_concrete',
    );
  }
  for (const z of [-width / 2, width / 2])
    block(v(x, 2.5, z), v(4, 5, 0.3), 'quay_concrete');
  block(v(x, 5.1, 0), v(4.2, 0.25, width), 'quay_concrete');
  level.rainShelters.push({ position: v(x, 2.5, 0), size: v(4, 5, width) });
}
const stalls = [
  'bw_targ_parts_stall',
  'bw_targ_fish_table',
  'bw_targ_tea_counter',
  'bw_targ_stool_set',
];
for (let row = 0; row < 2; row++) {
  const side = row ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const x = 48 + i * 7,
      z = side * 6;
    if ((i + row) % 2 === 0) {
      model(
        i % 2 ? 'city_market_stall_canopy_violet' : 'city_market_stall_canopy',
        v(x, 0, z),
        { scale: 1.28, collision: 'canopy' },
      );
      model(stalls[i], v(x, 0, z + side * 0.8), {
        scale: 0.82,
        yaw: row ? Math.PI : 0,
      });
    } else {
      block(v(x, 2.9, z), v(4.9, 0.18, 3.9), 'metal');
      block(v(x, 1.45, z + side * 1.8), v(4.9, 2.9, 0.18), 'metal');
      block(v(x, 0.55, z + side * 0.8), v(3.5, 1.1, 0.85), 'quay_concrete');
      level.rainShelters.push({
        position: v(x, 1.45, z),
        size: v(4.9, 2.9, 3.9),
      });
    }
    civilian(x - 0.85, z - side * 0.8, side * 1.1);
    civilian(x + 1.55, z - side * 1.4, -side * 0.6);
    if (i === 1 || i === 3) {
      const color = row ? amber : i === 1 ? violet : blue;
      panel(
        v(x, 2.7, z - side * 1.2),
        v(1.2, 0.11, 0.1),
        color,
        row ? Math.PI : 0,
      );
      lamp(v(x, 2.4, z - side * 1.5), color, 1.8);
    }
  }
}
for (let x = 76; x < 94; x += 5) {
  block(v(x, 3.5, 0), v(5, 0.22, 9.85), 'container_graphite');
  for (const z of [-4.3, 4.3]) block(v(x, 1.7, z), v(0.15, 3.4, 0.15), 'metal');
}
level.rainShelters.push({ position: v(84, 1.6, 0), size: v(20, 3.5, 9.85) });
level.setPieces.push({
  kind: 'waterSurface',
  position: v(84, 0.025, 0),
  size: { x: 18, z: 7.4 },
  drips: [v(80, 3.3, 1), v(89, 3.3, -2)],
});
const amplifiers = ['wzmacniacz-a', 'wzmacniacz-b', 'wzmacniacz-c'];
const ampPositions = [v(99, 0, -5), v(109, 0, 6), v(117, 0, -5)];
function cable(x1, x2, z) {
  block(
    v((x1 + x2) / 2, 0.055, z),
    v(Math.abs(x2 - x1), 0.11, 0.19),
    'rubber_fender',
  );
  panel(
    v((x1 + x2) / 2, 0.098, z + 0.09),
    v(Math.abs(x2 - x1), 0.05, 0.025),
    '#902827',
  );
  level.auditIgnore ??= [];
  level.auditIgnore.push({
    rule: 'forbiddenColor',
    path: `displayPanels[${level.displayPanels.length - 1}].color`,
    reason:
      'Kabel wrogiego wzmacniacza Chóru. Scenariusz M18, warstwa 5, wymaga czerwonej izolacji.',
  });
}
for (const [i, p] of ampPositions.entries()) {
  if (i === 0) model('fus_junction_box', v(p.x, 0, p.z + 0.85), { scale: 1.1 });
  else {
    block(v(p.x, 0.63, p.z + 0.85), v(1.76, 1.26, 0.94), 'metal');
    block(v(p.x, 1.1, p.z + 0.36), v(1.5, 0.16, 0.04), 'rubber_fender');
  }
  cable(i === 2 ? 110 : 95, p.x, p.z + 0.85 + i * 0.04);
  if (i === 0) model('city_ad_screen', v(p.x + 1.8, 0, -8.1), { grid: true });
  else
    block(
      v(p.x + 1.8, 1.14, p.z < 0 ? -8.01 : 8.19),
      v(1.1, 2.28, 0.18),
      'metal',
    );
  block(
    v(p.x + 1.8, 1.28, p.z < 0 ? -7.91 : 8.29),
    v(1.04, 1.64, 0.05),
    'container_graphite',
  );
}
for (let i = 0; i < 7; i++) civilian(97 + i * 3.6, i % 2 ? -2.8 : 3.7, i * 0.7);
// Przegroda przy podejściu na pomost zostawia obejście od północnej strony.
level.sightScreenBlocks.push(level.blocks.length);
block(v(119, 3, -3.5), v(0.35, 6, 14), 'quay_concrete');
stairs(122, 131, 0, 3, 6, 15);
floor(131, 137, 6, 3, 'steel_grating');
for (const z of [-2.9, 2.9]) {
  model('fus_catwalk_railing', v(134, 3, z), { scale: 1.5 });
}
stairs(137, 146, 3, 0, 6, 15);
const truckYaw = Math.PI / 12;
const onTruck = (x, y, z) =>
  v(
    160 + x * Math.cos(truckYaw) + z * Math.sin(truckYaw),
    y,
    -x * Math.sin(truckYaw) + z * Math.cos(truckYaw),
  );
const relay = onTruck(-2.7, 1.75, 0);
const emitter = onTruck(-2, 8.55, 0);
const tymon = v(154, 0, 0),
  exit = v(186, -2.4, 0);
function truck(x, y, z, length) {
  block(v(x, y + 0.77, z), v(length, 0.44, 2.8), 'container_graphite');
  for (const side of [-1, 1])
    for (const axle of [-0.31, 0.31])
      block(
        v(x + axle * length, y + 0.43, z + side * 1.19),
        v(0.86, 0.86, 0.49),
        'rubber_fender',
      );
  block(
    v(x + length / 2 - 0.75, y + 1.57, z),
    v(1.5, 1.17, 2.35),
    'container_olive',
  );
  block(
    v(x + length / 2 - 0.73, y + 1.8, z + 1.18),
    v(0.97, 0.46, 0.04),
    'container_graphite',
  );
}
const rotated = { rotation: v(0, truckYaw, 0) };
block(onTruck(0, 1.02, 0), v(7, 0.56, 2.6), 'metal', rotated);
for (const axle of [-2.25, 2.25])
  for (const side of [-1, 1])
    block(
      onTruck(axle, 0.48, side * 1.05),
      v(0.95, 0.96, 0.48),
      'rubber_fender',
      rotated,
    );
block(onTruck(2.3, 2.5, 0), v(2.4, 2.4, 2.6), 'metal', rotated);
block(onTruck(3.51, 2.96, 0), v(0.04, 0.76, 2.23), 'rubber_fender', rotated);
for (const side of [-1, 1])
  block(
    onTruck(2.3, 2.96, side * 1.31),
    v(1.65, 0.76, 0.04),
    'rubber_fender',
    rotated,
  );
for (const [i, width] of [0.5, 0.35, 0.22].entries()) {
  block(
    onTruck(-2, 1.3 + ((i + 0.5) * 7) / 3, 0),
    v(width, 7 / 3, width),
    'metal',
    rotated,
  );
}
truck(166, 0, -6, 4.7);
model('power_transformer', v(165.6, 0.99, -6), { scale: 0.56 });
for (const side of [-1, 1])
  for (const [i, x] of [150.5, 164].entries()) {
    const z = side * 8.5;
    model('bw_targ_tarp_canopy', v(x, 0, z), { collision: 'canopy' });
    civilian(x - 1, z, side * 1.22);
    civilian(x + 1, z - side * 0.48, -side * 1.5);
    level.decals.push({
      texture: i ? 'puddle2' : 'puddle1',
      surface: 'floor',
      position: v(x + 1, 0.018, side * 4.2),
      size: { w: 5.3, h: 3.2 },
      yaw: side * 0.45,
    });
  }
level.decals.push({
  texture: 'puddle1',
  surface: 'floor',
  position: v(154, 0.021, 0),
  size: { w: 4.6, h: 3.9 },
  yaw: -0.3,
});
stairs(172, 181, 0, -2.4, 9, 15);
floor(181, 190, 9, -2.4, 'quay_concrete');
model('bw_freight_lift_frame', v(186, -2.4, 0), { collision: 'canopy' });
block(v(185, 2.9, 0), v(10, 0.7, 9), 'overpass_concrete');
truck(184, -2.4, -3.2, 3.6);
panel(v(185.7, 1.98, 0), v(1.8, 0.38, 0.04), green, -Math.PI / 2, {
  label: 'WYJŚCIE',
});
level.signs.push({
  kind: 'neon',
  texture: 'arrow',
  position: v(186, 2.5, 0),
  size: { w: 1, h: 0.35 },
  yaw: -Math.PI / 2,
  tint: green,
  grid: false,
});
lamp(v(186, 0.6, 0), green, 2.5);
lamp(v(18, 1.9, 2.7), green, 1.8);
for (const x of [32, 59, 101, 116, 159]) lamp(v(x, 5, -3), white, 6, true);
level.chorusRelay = {
  position: relay,
  emitter,
  objective: 'przekaznik',
  capture: 'tymon',
  amplifiers,
};
level.escort = {
  id: 'tymon',
  label: 'Tymon',
  start: tymon,
  station: exit,
  hideSpots: [],
  startAfter: { kind: 'objective', id: 'przekaznik' },
};
const zone = (key) => level.sections.find((s) => s.id === key).zone;
const chorus = { periodS: 2.4, windowS: 0.35 };
const plazaChorus = { ...chorus, periodSIfBonus: 3 };
function encounter(key, section, units, points, options = {}) {
  const wave = 'm18' + key[0].toUpperCase() + key.slice(1);
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 1,
    maxAlive: 8,
    minSpawnDistance: 0,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.12,
        groups: Object.entries(units).map(([enemy, count]) => ({
          enemy,
          count,
        })),
      },
    ],
  });
  level.encounters.push({
    id: key,
    wave,
    zone: zone(section),
    spawnPoints: points,
    ...options,
  });
}
encounter(
  'krag',
  'targ',
  { assaulter: 3, gunner: 1 },
  [v(54, 0, 1), v(62, 0, -1.8), v(67, 0, 2)],
  { chorus },
);
encounter('pasaz', 'pasaze', { drone: 3 }, [v(80, 0, 1.4), v(89, 0, -1.4)]);
encounter(
  'wezel',
  'wezel',
  { shielder: 2, gunner: 1, drone: 1, hacker: 1 },
  [v(102, 0, 0.6), v(111, 0, -1), v(115, 0, 1)],
  { chorus },
);
encounter('tymon', 'plac', { executor: 1 }, [tymon], {
  bossFor: 'tymon',
  chorus: plazaChorus,
  deployment: { executor: [tymon] },
});
encounter(
  'obstawa',
  'plac',
  { gunner: 2, drone: 1 },
  [v(163, 0, 3.8), v(167, 0, -1.5)],
  { chorus: plazaChorus },
);
level.objectiveAfter = { wezel: { kind: 'encounter', id: 'wezel' } };
const relayAccess = v(156, 0, 0);
const objectives = [
  {
    id: 'targ',
    kind: 'reach',
    label: 'Wejdź w pierwszy krąg',
    position: v(47, 0, 0),
    radiusM: 3,
  },
  {
    id: 'wezel',
    kind: 'reach',
    label: 'Przejdź przez węzeł wzmacniający',
    position: v(118, 0, 0),
    radiusM: 3,
  },
  ...amplifiers.map((key, i) => ({
    id: key,
    kind: 'interact',
    label: 'Odłącz wzmacniacz ' + (i + 1),
    position: ampPositions[i],
    group: 'wzmacniacze',
    parallel: true,
    optional: true,
    holdS: 1,
    prop: 'authored',
    unlockAfter: ['targ'],
  })),
  {
    id: 'tymon',
    kind: 'subdue',
    label: 'Ogłusz Tymona',
    targetName: 'Tymon — Akord',
    hpFraction: 0.1,
    neutralizeWith: 'przekaznik',
    timeLimitS: 12,
  },
  {
    id: 'przekaznik',
    kind: 'interact',
    label: 'Rozbij odsłonięty rdzeń Chóru',
    position: relayAccess,
    holdS: 1,
    prop: 'authored',
    unlockAfter: ['tymon'],
  },
  {
    id: 'winda',
    kind: 'exit',
    label: 'Doprowadź Tymona do windy',
    position: exit,
    holdS: 1,
    withEscort: true,
    unlockAfter: ['przekaznik'],
  },
];
level.objectiveOrder = objectives.map((o) => o.id);
level.objectivePositions = Object.fromEntries(
  objectives.map((o) => [o.id, o.position ?? tymon]),
);
for (const [key, p, after] of [
  ['start', level.playerSpawn],
  ['przed-targiem', v(40.5, 0, -2.5)],
  ['przed-wezlem', v(88.5, 0, -2.5)],
  ['przed-placem', v(145.5, 0, 0)],
  ['po-przekazniku', tymon, 'chorus:off'],
]) {
  level.checkpoints.push({
    id: key,
    position: p,
    yawDeg: -90,
    zone: box(p, v(3, 5, 9)),
    ...(after && { onSignal: after }),
  });
}
const script = readFileSync('docs/fabula/misje/misja-18-strojenie.md', 'utf8');
function lines(start, end) {
  return [
    ...script
      .split(start)[1]
      .split(end)[0]
      .matchAll(/^\*\*(Bajt|Mira|Tymon|Wolan|Szron):\*\* (.+)$/gm),
  ].map(([, speaker, text]) => ({
    speaker: speaker.toLowerCase(),
    text: text.trimEnd(),
  }));
}
const radio = lines('### W trakcie misji', '### Po misji');
if (radio.length !== 18)
  throw Error('Zmieniono liczbę kwestii radia M18: ' + radio.length);
files.set('missions/' + id, {
  id,
  level: id,
  title: 'Strojenie',
  number: 18,
  act: 3,
  sectorId: 'bulwar',
  summary:
    'Przerwij sygnał Chóru na targu Bulwaru i wyprowadź Tymona do windy Miry.',
  requires: ['m17-przerwa-w-dostawie'],
  layers: 7,
  enemies: ['assaulter', 'gunner', 'shielder', 'drone', 'hacker', 'executor'],
  fixedNodes: [
    {
      layer: 7,
      type: 'combat',
      roomId: 'alleyMarket',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives,
  briefing: lines('### Odprawa', '### W trakcie'),
  debrief: lines('### Po misji', '## Nagrody'),
  radio: [
    ...[
      ['enterSection:schody', 0, 2],
      ['enterSection:targ', 2, 4],
      ['chorus:parries:3', 4, 5],
      ['enterSection:wezel', 5, 7],
      ['enterSection:plac', 7, 11],
      ['chorus:stun', 11, 12],
      ['chorus:off', 12, 18],
    ].map(([trigger, from, to]) => ({ trigger, lines: radio.slice(from, to) })),
    {
      trigger: 'chorus:civilian',
      lines: [{ speaker: 'szron', text: 'Nie w tłum, Kurier!' }],
    },
  ],
  hints: [
    {
      id: 'rytm',
      trigger: 'enterSection:targ',
      text: 'Czerwony błysk to takt — paruj na pulsie.',
    },
    {
      id: 'cywile',
      trigger: 'enterSection:schody',
      text: 'Pod wiatami stoją cywile. Obchodź ich i uważaj na linię strzału.',
    },
  ],
  bonuses: [
    {
      id: 'wzmacniacze',
      kind: 'allObjectives',
      objectives: amplifiers,
      beforeSection: 'plac',
      label: 'Odłączenie trzech wzmacniaczy',
      reward: { data: 30 },
    },
    {
      id: 'parowania',
      kind: 'parriesOnPulse',
      count: 5,
      label: 'Pięć parowań na pulsie',
      reward: { data: 25 },
    },
  ],
  rewards: { firstClear: { data: 110, cores: 2 } },
});
files.set('levels/' + id, level);
for (const [file, data] of files)
  writeFileSync(
    'src/data/' + file + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
console.log({
  sections: level.sections.length,
  blocks: level.blocks.length,
  models: level.decor.length,
  lights: level.lights.length,
  civilians: level.civilians.length,
});
