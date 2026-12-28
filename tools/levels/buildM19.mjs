import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { LEVEL_ONLY } from './_dress.mjs';
import { finisher } from './_finish.mjs';
const id = 'm19-pion';
const v = (x, y, z = 0) => ({ x, y, z });
const box = (position, size) => ({ kind: 'box', position, size });
const files = new Map();
const level = {
  id,
  name: 'Pion',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'pionGale',
  staticBatching: true,
  ambience: [
    { kind: 'generator', position: { x: -8, y: 1, z: 0 }, radiusM: 23 },
    { kind: 'wind', position: { x: 58, y: 81, z: 0 }, radiusM: 32 },
    { kind: 'resonance', position: { x: 98, y: 131, z: 1 }, radiusM: 22 },
  ],
  playerSpawn: v(-13, 0),
  spawnPoints: [v(-10, 0)],
  maxAlive: 12,
  blocks: [],
  decor: [],
  lights: [],
  displayPanels: [],
  sections: [],
  encounters: [],
  checkpoints: [],
  gates: [],
  hazards: [],
  elevators: [],
  windZones: [],
  waitForExitRadio: true,
  brakeBed: v(-17, 2.3, 3),
};
const block = (position, size, material = 'metal', extra = {}) =>
  level.blocks.push({ position, size, material, ...extra });
const floor = (a, b, y, z = 0, width = 8) =>
  block(v((a + b) / 2, y - 0.25, z), v(b - a, 0.5, width), 'metal', {
    walkable: true,
  });
const panel = (position, size, color, yaw = 0, extra = {}) =>
  level.displayPanels.push({ position, size, color, yaw, ...extra });
const lamp = (position, color, intensity = 3) =>
  level.lights.push({
    position,
    color,
    intensity,
    range: 8,
    groundGlow: false,
  });
const model = (name, position, scale = 1, yaw = 0) =>
  level.decor.push({ model: name, position, scale, yaw });
const amber = '#ffae1a',
  green = '#6dff4a',
  blue = '#3d70fa',
  white = '#fff1d6';
const section = (id, name, position, size) =>
  level.sections.push({ id, name, zone: box(position, size) });
floor(-24, -5, 0, 0, 18);
level.signs = [
  {
    kind: 'neon',
    texture: 'arrow',
    position: v(-10, 2, -7),
    size: { w: 1.6, h: 0.6 },
    yaw: 0,
    tint: amber,
  },
];
section('fundament', 'Fundament Masztu', v(-15, 2), v(20, 8, 20));
for (const x of [-21, -8])
  for (const z of [-8, 8]) block(v(x, 6, z), v(4, 12, 4), 'quay_concrete');
level.objectiveNpcs = [
  { objective: 'kod-1', spawn: v(-15, 0.46, 4.8), yawDeg: 90 },
];
level.decor.push({
  model: 'power_turbine_housing',
  position: v(-18, 0, 4),
  yaw: 0,
  scale: 0.5,
});
block(v(-18, 1.25, 4), v(5, 2.5, 1.5), 'metal', { visible: false });
for (const x of [-21, -8])
  for (const z of [-8, 8])
    for (const dy of [2, 5, 8, 11]) block(v(x, dy, z), v(4.3, 0.4, 4.3));
for (const x of [-20, -16]) model('fus_catwalk_railing', v(x, 0.46, 5.85));
block(v(-18, 0.38, 5.2), v(8, 0.16, 3), 'steel_grating', { walkable: true });
for (const x of [-21.6, -14.4])
  for (const z of [4, 6.4]) block(v(x, 0.16, z), v(0.18, 0.32, 0.18));
for (const [z, h] of [
  [3.2, 0.15],
  [3.5, 0.3],
])
  block(v(-15, h / 2, z), v(2, h, 0.32), 'steel_grating', { walkable: true });
for (const z of [3.5, 4.5])
  block(v(-17, 6, z), v(0.12, 12, 0.12), 'rubber_fender');
const lifts = [
  [0, 0, 40, 40 / 60],
  [35, 40, 80, 40 / 55],
  [80, 80, 130, (25 + 29 / 0.6) / (70 - 2.1)],
];
const objectives = [];
const objective = (id, kind, label, position, extra = {}) =>
  objectives.push({
    id,
    kind,
    label,
    position,
    ...extra,
    unlockAfter: objectives.length ? [objectives.at(-1).id] : [],
  });
for (const [i, [x, low, high, speedMS]] of lifts.entries()) {
  const n = i + 1;
  level.elevators.push({
    id: 'w' + n,
    x,
    z: 0,
    width: 10,
    depth: 10,
    open: true,
    rails: ['n', 's'],
    speedMS,
    objectives: { code: 'kod-' + n, ride: 'jazda-' + n },
    stops: [
      { y: low, doorSide: 'w' },
      { y: high, doorSide: 'e' },
    ],
    startStop: 0,
    ...(n === 3 && { brakeSnap: true }),
  });
  section(
    'winda-' + n,
    'Szyb ' + n,
    v(x, (low + high) / 2),
    v(10, high - low + 4, 10),
  );
  const bottom = low - 12;
  floor(x - 6, x + 6, bottom, 0, 12);
  for (const side of [-6.1, 6.1]) {
    block(v(x, bottom + 5.5, side), v(12.4, 11, 0.28), 'quay_concrete');
    block(v(x + side, bottom + 5.5), v(0.28, 11, 12.4), 'quay_concrete');
  }
  for (let k = -5; k <= 5; k++)
    block(v(x + k, bottom + 0.15), v(0.15, 0.2, 11), 'steel_grating');
  for (const dx of [-4, 4]) {
    panel(v(x + dx, bottom + 0.18, 3), v(0.35, 0.1, 0.35), amber);
    lamp(v(x + dx, bottom + 0.45, 3), amber, 0.65);
  }
  for (const dx of [-6.7, 6.7])
    for (const dz of [-6.7, 6.7]) {
      block(v(x + dx, (bottom + high) / 2, dz), v(0.8, high - bottom + 4, 0.8));
      for (let h = bottom + 2; h <= high + 1; h += 6)
        panel(
          v(x + dx - Math.sign(dx) * 0.45, h, dz - Math.sign(dz) * 0.45),
          v(0.3, 0.3, 0.3),
          amber,
          0,
          { gain: 2.5 },
        );
    }
  for (let h = bottom + 2, row = 0; h <= high + 1; h += 6, row++) {
    for (const side of [-6.7, 6.7]) {
      block(v(x, h, side), v(13.4, 0.4, 0.4));
      const landing = side < 0 ? low : high;
      if (h >= landing - 0.3 && h < landing + 2.5) {
        for (const z of [-4.5, 4.5]) block(v(x + side, h, z), v(0.4, 0.4, 4.4));
      } else block(v(x + side, h), v(0.4, 0.4, 13.4));
      if (row % 2 === 0 && h + 6 <= high + 2)
        for (const slope of [-1, 1])
          block(v(x, h + 3, side), v(Math.hypot(13.4, 6), 0.26, 0.3), 'metal', {
            rotation: v(0, 0, slope * Math.atan2(6, 13.4)),
          });
    }
    if (row % 2 === 0)
      model('fus_junction_box', v(x + 7.18, h, -6.6), 0.8, Math.PI / 2);
  }
  for (const dz of [-0.32, 0.32])
    block(
      v(x + 7.3, (bottom + high) / 2, -6.7 + dz),
      v(0.24, high - bottom, 0.12),
    );
  for (let h = bottom + 1; h < high; h += 1)
    block(v(x + 7.3, h, -6.7), v(0.16, 0.09, 0.7));
  const base = v(x - 5.15, low);
  panel(v(base.x, low + 1.1, -1), v(0.7, 0.42, 0.1), green, Math.PI / 2, {
    label: 'KOD ' + n,
  });
  lamp(v(x - 6, low + 2, -2), green);
  objective('kod-' + n, 'interact', 'Wprowadź kod szybu ' + n, base, {
    holdS: 1.5,
    prop: 'authored',
  });
  objective(
    'jazda-' + n,
    'reach',
    'Dotrzyj na górny przystanek',
    v(x + 5.2, high),
    { radiusM: 9 },
  );
  if (n === 1) {
    floor(5, 30, 40);
    section('pomost-bulwar', 'Pomost Bulwaru', v(17.5, 41), v(25, 6, 9));
    for (const dx of [10, 18, 26]) {
      block(v(dx, 40.9, -2.9), v(1.2, 1.8, 0.8), 'fus_shield_panel');
      panel(v(dx, 41.1, -2.48), v(0.75, 0.35, 0.06), amber);
    }
    for (const dx of [11, 22]) {
      // Osłona 4×2×2 m ma teraz model centrali, bryła kolizji zostaje ta sama.
      block(v(dx, 41, 2.5), v(4, 2, 2), 'metal', { visible: false });
      level.decor.push({
        model: 'city_roof_hvac_unit',
        position: v(dx, 40, 2.5),
        yaw: Math.PI,
      });
    }
  } else if (n === 2) {
    floor(40, 75, 80);
    section('kratownica-taras', 'Kratownica Tarasu', v(57.5, 81), v(35, 8, 9));
    level.windZones.push({
      zone: level.sections.at(-1).zone,
      dir: v(0, 0, 1),
    });
    for (const dx of [47, 55, 62, 69]) {
      block(v(dx, 80.9, -2.8), v(1.2, 1.8, 0.8), 'fus_shield_panel');
      panel(v(dx, 81.2, -2.38), v(0.7, 0.35, 0.05), amber);
    }
    for (const dx of [51, 64]) {
      for (const z of [-3.7, 3.7]) block(v(dx, 81.6, z), v(0.3, 3.2, 0.32));
      block(v(dx, 83.2), v(0.3, 0.3, 7.7));
    }
    for (const dx of [51, 64])
      level.hazards.push({
        id: 'laser-' + dx,
        kind: 'laser_gate',
        from: v(dx, 81, -3.5),
        to: v(dx, 81, 3.5),
        cycle: { onS: 1.5, offS: 2.8, offsetS: dx === 51 ? 0 : 1 },
      });
    objective('kratownica', 'reach', 'Przejdź po kratownicy', v(71, 80), {
      radiusM: 5,
    });
  } else {
    floor(85, 110, 130, 0, 16);
    section('korona', 'Próg Korony', v(97, 132), v(25, 8, 16));
    for (const z of [-7.7, 7.7]) {
      panel(v(97.5, 130.035, z), v(24.8, 0.04, 0.1), z < 0 ? white : blue);
      for (let x = 87; x <= 107; x += 4)
        model('bw_glass_balustrade', v(x, 130, z));
      block(v(97, 130.55, z), v(24, 1.1, 0.12), 'metal', { visible: false });
      for (const y of [130.52, 131.06])
        block(v(109.44, y, z), v(0.88, 0.08, 0.12));
      block(v(99, 135, z), v(0.35, 10, 0.35));
      for (const y of [136.5, 138.4]) block(v(99, y, z), v(2.2, 0.09, 0.12));
      panel(v(99, 140, z), v(0.42, 0.64, 0.42), amber, 0, { beaconHz: 0.7 });
    }
    for (const x of [85.15, 109.85])
      for (const z of [-6, 6]) {
        model('bw_glass_balustrade', v(x, 130, z), 1, Math.PI / 2);
        block(v(x, 130.55, z), v(0.12, 1.1, 4), 'metal', { visible: false });
        panel(v(x, 130.035, z), v(0.1, 0.04, 4), x < 90 ? white : blue);
      }
    for (let x = 86; x < 110; x += 2)
      panel(v(x, 130.012), v(0.035, 0.016, 15.4), '#242832');
    for (let z = -6; z <= 6; z += 2)
      panel(v(97.5, 130.013, z), v(25, 0.014, 0.035), '#242832');
    block(v(108, 134), v(8, 8, 8), 'quay_concrete');
    for (const z of [-3.9, -2.5, 2.5, 3.9])
      block(v(104, 134, z), v(0.7, 8.3, 0.45));
    for (let i = 0; i < 8; i++) {
      const width = 4.6 - i * 0.53,
        y = 138 + i * 8;
      block(v(108, y + 4), v(width, 8, width));
      for (const sign of [-1, 1]) {
        panel(
          v(108 + (sign * width) / 2, y + 0.14),
          v(0.06, 0.2, width),
          white,
        );
        panel(v(108, y + 0.14, (sign * width) / 2), v(width, 0.2, 0.06), white);
      }
    }
    for (let i = 0; i < 3; i++)
      panel(
        v(
          108 + 0.55 * Math.cos((i * 2 * Math.PI) / 3),
          202,
          0.55 * Math.sin((i * 2 * Math.PI) / 3),
        ),
        v(0.4, 0.4, 0.4),
        amber,
        0,
        { beaconHz: 1 },
      );
    for (const z of [-1.65, 1.65]) block(v(103.7, 131.6, z), v(0.7, 3.2, 0.42));
    block(v(103.7, 133.25), v(0.7, 0.45, 3.7));
    for (const z of [-0.76, 0.76])
      block(v(103.94, 131.5, z), v(0.22, 3, 1.48), 'fus_shield_panel');
    block(v(103.65, 134), v(0.85, 0.95, 4.6));
    panel(v(103.19, 134), v(4.2, 0.72, 0.04), white, -Math.PI / 2, {
      label: 'ŚLUZA KORONY',
    });
    panel(v(103.31, 133.25), v(0.06, 0.12, 3.46), white);
    for (const z of [-1.65, 1.65])
      panel(v(103.31, 131.6, z), v(0.06, 3.2, 0.12), white);
    for (const z of [-2.7, 2.7]) {
      block(v(103.1, 133.5, z), v(1.7, 0.16, 0.16));
      block(v(102.35, 133.35, z), v(0.4, 0.4, 0.48), 'metal', {
        rotation: v(0, 0, -0.58),
      });
      panel(v(102.55, 133.22, z), v(0.06, 0.22, 0.36), white);
      lamp(v(102.6, 133.15, z), white, 16);
    }
    block(v(103.67, 131.35, 2.35), v(0.65, 0.95, 0.88));
    panel(v(103.32, 131.35, 2.35), v(0.8, 0.5, 0.04), white, -Math.PI / 2, {
      label: 'DOSTĘP',
    });
    for (const z of [-6.9, 6.9]) {
      block(v(97, 130.12, z), v(20, 0.24, 0.48), 'steel_grating');
      for (const x of [90, 94, 98, 102, 106])
        block(v(x, 130.25, z), v(0.08, 0.04, 0.52));
    }
    level.decals = [v(90.5, 130.04, 2.6), v(97, 130.04, -3.4)].map(
      (position) => ({
        texture: 'puddle2',
        surface: 'floor',
        position,
        size: { w: 2.8, h: 1.45 },
        yaw: 0.18,
      }),
    );
    block(v(91, 130.75, -3.6), v(2.4, 1.5, 1.1), 'fus_shield_panel');
    block(v(98, 130.65, 3.8), v(2, 1.3, 1.4));
    for (const x of [97.4, 97.7, 98, 98.3, 98.6])
      block(v(x, 130.65, 3.07), v(0.1, 0.82, 0.08), 'steel_grating');
    for (const [name, x, z] of [
      ['city_roof_hvac_unit', 94, 5],
      ['city_satellite_cluster', 101, -6],
      ['city_antenna', 90, -6],
    ]) {
      model(name, v(x, 130, z), 1.3);
      block(v(x, 130.65, z), v(1.7, 1.3, 1.4), 'metal', { visible: false });
    }
    objective('sluza', 'interact', 'Zabezpiecz śluzę Korony', v(102.7, 130), {
      holdS: 2,
    });
    objective('wejscie', 'exit', 'Wejdź do Korony', v(103, 130), {
      yaw: -1.571,
      holdS: 0.5,
    });
  }
}
level.objectiveOrder = objectives.map((o) => o.id);
level.objectivePositions = Object.fromEntries(
  objectives.map((o) => [o.id, o.position]),
);
for (const [key, p, after] of [
  ['start', level.playerSpawn],
  ['bulwar', v(6.5, 40), 'jazda-1'],
  ['taras', v(41.5, 80), 'jazda-2'],
  ['korona', v(86.5, 130), 'jazda-3'],
  ['przed-sluza', v(101, 130), 'jazda-3'],
]) {
  level.checkpoints.push({
    id: key,
    position: p,
    yawDeg: -90,
    zone: box(p, v(3, 5, 7)),
    ...(after && { after: { kind: 'objective', id: after } }),
    ...(after &&
      key !== 'przed-sluza' && { onSignal: 'objective:' + after + ':done' }),
  });
}
function encounter(key, units, points, zone, options = {}) {
  const wave = 'm19' + key[0].toUpperCase() + key.slice(1);
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 1,
    maxAlive: 8,
    minSpawnDistance: 0,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.18,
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
    zone,
    spawnPoints: points,
    ...options,
  });
}
for (const [i, percent, units, side] of [
  [0, 30, { assaulter: 2, drone: 1 }, -1],
  [0, 60, { gunner: 1, hacker: 1 }, 1],
  [1, 35, { hacker: 2, drone: 1 }, 1],
  [2, 50, { assaulter: 2, gunner: 1, drone: 2 }, -1],
]) {
  const [x, low, high] = lifts[i],
    y = low + ((high - low) * percent) / 100;
  floor(x - 3, x + 3, y, 8 * side, 4);
  const points = [v(x, y, 8 * side)];
  encounter(
    'mijanka' + (i + 1) + 'p' + percent,
    units,
    points,
    box(v(x, y + 1), v(10, 3, 10)),
    {
      liftSpawn: { id: 'w' + (i + 1), percent, side },
      after: { kind: 'objective', id: 'kod-' + (i + 1) },
    },
  );
}
// Zewnętrzne pasy panoramy i rygle utrzymują sylwetkę Bulwaru poniżej kładki.
for (let i = 0; i < 7; i++) {
  const x = -10 + i * 14,
    z = 28 + (i % 3) * 5,
    h = 9 + ((i * 11) % 22);
  block(v(x, h / 2 - 9, z), v(8, h, 7), 'quay_concrete');
  for (let j = 0; j < 3; j++)
    panel(
      v(x, h - 11 - j * 3, z - 3.55),
      v(5, 0.17, 0.06),
      j === 1 ? blue : amber,
      Math.PI,
    );
}
for (const [left, right, height] of [
  [5, 30, 40],
  [40, 75, 80],
]) {
  for (const z of height === 40 ? [-3.9, 3.9] : [-3.9]) {
    for (let x = left + 2; x <= right - 2; x += 4) {
      if (height === 40 && z > 0 && x === left + 10) continue;
      model('fus_catwalk_railing', v(x, height, z));
      block(v(x, height + 0.5, z), v(4, 1, 0.12), 'metal', { visible: false });
    }
  }
  const center = (left + right) / 2;
  block(v(center, height - 4.4, 8), v(8, 0.8, 10), 'quay_concrete');
  block(v(center, height - 8, 9), v(1.3, 7.2, 1.3));
  block(v(center, height - 5.1, 29), v(6, 18, 4), 'quay_concrete');
  block(v(center, height + 4, 27), v(1.1, 0.48, 0.55));
  for (let row = 0; row < 4; row++)
    panel(
      v(center, height + 2 - row * 3, 26.95),
      v(4.8, 0.22, 0.06),
      row % 2 ? blue : white,
    );
  model('power_hv_pylon', v((left + right) / 2, height - 4, 10), 0.55);
  model(
    'city_cable_span',
    v((left + right) / 2, height + 4, 18),
    1.8,
    Math.PI / 2,
  );
  for (const z of [-3.7, 3.7]) {
    block(v((left + right) / 2, height - 0.85, z), v(right - left, 1, 0.32));
    for (let x = left + 3.5; x <= right - 3.5; x += 6)
      block(v(x, height - 2, z), v(6.4, 0.28, 0.24), 'metal', {
        rotation: v(0, 0, 0.38),
      });
  }
}
const towers = [v(34, 59, -16), v(46, 71, -19), v(58, 83, -17)];
for (const p of towers) {
  floor(p.x - 2, p.x + 2, p.y, p.z, 4);
  block(v(p.x, p.y - 15.5, p.z), v(3.5, 30, 3.5), 'quay_concrete');
  for (let h = p.y - 28; h < p.y - 3; h += 3)
    panel(v(p.x, h, p.z + 1.8), v(3.1, 0.35, 0.08), h % 2 ? blue : white);
  panel(v(p.x + 1.8, p.y + 0.45, p.z + 1.8), v(0.32, 0.4, 0.32), '#ffae1a', 0, {
    beaconHz: 0.8,
  });
  panel(v(p.x, p.y - 2, p.z + 1.8), v(1.7, 0.25, 0.05), blue);
}
encounter('wieze', { sniper: 3 }, towers, box(v(52, 61), v(46, 46, 12)), {
  after: { kind: 'objective', id: 'kod-2' },
  deployment: { sniper: towers },
});
encounter(
  'straz',
  { shielder: 1, gunner: 2 },
  [v(94, 130, 3), v(99, 130, -2), v(102, 130, 3)],
  level.sections.at(-1).zone,
);
level.objectiveAfter = { sluza: { kind: 'encounter', id: 'straz' } };
const script = readFileSync('docs/fabula/misje/misja-19-pion.md', 'utf8');
function lines(start, end) {
  return [
    ...script
      .split(start)[1]
      .split(end)[0]
      .matchAll(
        /^\*\*(Bajt|Mira|Tymon|Wolan|Szron|Ida|Nadia)(?: \(radio\))?:\*\* (.+)$/gm,
      ),
  ].map(([, speaker, text]) => ({
    speaker: speaker.toLowerCase(),
    text: text.trimEnd(),
  }));
}
const radio = lines('### W trakcie misji', '### Po misji');
if (radio.length !== 18)
  throw Error('Zmieniona liczba kwestii radia: ' + radio.length);
files.set('missions/' + id, {
  id,
  level: id,
  title: 'Pion',
  number: 19,
  act: 3,
  sectorId: 'bulwar',
  summary: 'Wjedź otwartymi szybami Masztu na próg Korony.',
  requires: ['m18-strojenie'],
  layers: 7,
  enemies: ['drone', 'hacker', 'sniper', 'assaulter', 'gunner', 'shielder'],
  fixedNodes: [
    {
      layer: 7,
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
    ['objective:kod-1:done', 0, 2],
    ['lift:w1:progress:30', 2, 5],
    ['enterSection:kratownica-taras', 5, 7],
    ['lift:w2:progress:35', 7, 8],
    ['lift:w3:snap', 8, 15],
    ['objective:jazda-3:done', 15, 17],
    ['objective:sluza:started', 17, 18],
  ].map(([trigger, a, b]) => ({ trigger, lines: radio.slice(a, b) })),
  hints: [
    {
      id: 'naped',
      trigger: 'enterSection:fundament',
      text: 'Drony-hakery siadają na konsoli — zdejmij je, zanim platforma stanie.',
    },
    {
      id: 'wiatr',
      trigger: 'enterSection:kratownica-taras',
      text: 'Podmuch znosi cię w powietrzu. Trzymaj się głównych belek.',
    },
  ],
  bonuses: [
    {
      id: 'konsola',
      kind: 'liftIntegrity',
      lifts: ['w1', 'w2'],
      label: 'Chroń napęd obu wind',
      reward: { data: 30 },
    },
    {
      id: 'snajperzy',
      kind: 'towerSnipers',
      encounter: 'wieze',
      until: 'kratownica',
      label: 'Zdejmij trzech snajperów przed końcem kratownicy',
      reward: { data: 25 },
    },
  ],
  rewards: { firstClear: { data: 150 } },
});
{
  const F = finisher(level);
  // Ten sam beton na każdej wysokości: szyb, pomosty i fundament dostają własne okładziny.
  F.repaint(-30, -4, { quay_concrete: 'run31_concrete' });
  const deck = (b) => b.size.y === 0.5 && b.size.x > 5;
  F.repaint(-30, 5, { metal: 'run31_floor' }, deck);
  F.repaint(5, 30, { metal: 'concrete_raw_cast' }, deck);
  F.repaint(40, 75, { metal: 'fus_control_tile' }, deck);
  F.repaint(85, 110, { metal: 'run31_floor' }, deck);
  F.repaint(-7, 7, { quay_concrete: 'concrete_raw_cast' }, (b) => b.size.y > 9);
  F.repaint(28, 42, { quay_concrete: 'run31_ivory' }, (b) => b.size.y > 9);
  F.repaint(
    73,
    87,
    { quay_concrete: 'fus_reactor_concrete' },
    (b) => b.size.y > 9,
  );
  // Szczytowy blok, ekrany i słupy szybów stoją tuż przy trasie; granatowa blacha była tam gładką plamą.
  F.repaint(100, 113, { quay_concrete: 'run32_panel' }, (b) => b.size.y === 8);
  F.repaint(5, 110, { fus_shield_panel: 'run32_panel' });
  F.repaint(
    -7,
    90,
    { metal: 'run31_ivory' },
    (b) => b.size.y > 30 && b.size.x < 1,
  );
  const DECKS = [
    [
      0,
      -24,
      -6,
      9,
      [
        'met_switchgear',
        'city_generator',
        'trm_pallet_wrapped',
        'trm_tool_cart',
        'city_crates',
      ],
    ],
    [
      40,
      6,
      29,
      3.75,
      [
        'trm_control_cabinet',
        'city_ac_unit',
        'trm_crate_secure',
        'met_vent_unit',
      ],
    ],
    [
      80,
      41,
      74,
      3.75,
      [
        'trm_crate_bio',
        'fus_junction_box',
        'trm_control_cabinet',
        'trm_tool_cart',
      ],
    ],
    [
      130,
      86,
      108,
      7.5,
      [
        'fus_capacitor_bank',
        'lab_cryo_server_rack',
        'met_switchgear',
        'trm_crate_secure',
      ],
    ],
  ];
  for (const [y, x0, x1, face, items] of DECKS) {
    for (let x = x0 + 2.5, i = 0; x < x1; x += 7, i++)
      F.post(x, (i % 2 ? 1 : -1) * (face - 0.35), {
        y,
        yaw: i % 2 ? Math.PI : 0,
        margin: 0.05,
        color: y > 100 ? '#e4ecff' : '#ffd3a0',
        intensity: 38,
        range: 15,
      });
    for (const s of [-1, 1])
      F.row(
        { axis: 'x', face: s * face, into: -s },
        x0,
        x1,
        s < 0 ? items : [...items].reverse(),
        {
          y,
          aisle: 2,
          space: 3.2,
        },
      );
  }
  // Szczytowy blok był gołą kostką.
  F.faces(90, 110, [], ['mtr_ad_helixa', 'mtr_ad_nereida', 'mtr_ad_puls']);
  for (const [y, x0, x1, z] of [
    [40, 6, 29, 3],
    [80, 41, 74, 3],
    [130, 86, 108, 6.5],
  ])
    F.scatter(
      x0,
      x1,
      -z,
      z,
      [
        [
          ['trm_pallet_wrapped', 0, 0],
          ['city_crates', 1.8, 0.4, 0.3],
        ],
        [
          ['city_ac_unit', 0, 0],
          ['met_vent_unit', 1.7, 0],
        ],
        [
          ['trm_crate_secure', 0, 0],
          ['trm_tool_cart', 1.6, 0.6, 0.5],
        ],
        [['city_generator', 0, 0]],
        [['met_rubble_pile', 0, 0]],
      ],
      { y, step: y > 100 ? 6 : 5.5, margin: 0.3, lane: 1.6 },
    );
  F.gain(-30, 110, 1.5);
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
