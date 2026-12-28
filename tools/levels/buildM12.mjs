import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { LEVEL_ONLY } from './_dress.mjs';
import { finisher } from './_finish.mjs';
const id = 'm12-sluza';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const box = (x, length, width, z = 0) => ({
  kind: 'box',
  position: v(x, 3, z),
  size: v(length, 14, width),
});
const objectives = [];
function interact(
  id,
  label,
  x,
  y,
  z,
  unlockAfter = [],
  disablesHazards,
  optional = false,
) {
  objectives.push({
    id,
    kind: 'interact',
    label,
    position: v(x, y, z),
    holdS: id === 'zamek' ? 3 : 2,
    unlockAfter,
    ...(optional ? { optional } : {}),
    disablesHazards,
  });
}
interact(
  'filtr-lewy',
  'Odetnij pierwszą barierę',
  32,
  0,
  -6,
  [],
  ['laser-f1'],
  true,
);
interact(
  'filtr-drugi',
  'Odetnij drugą barierę',
  49,
  0,
  -6,
  [],
  ['laser-f2'],
  true,
);
interact('grodz-1', 'Otwórz pierwszą gródź', 106, 2.4, -3);
interact(
  'pompa-lewa',
  'Odetnij tor wlotowy',
  184,
  0,
  -7,
  ['grodz-1'],
  ['laser-b1'],
  true,
);
interact(
  'pompa-prawa',
  'Odetnij tor tłoczny',
  204,
  2.4,
  -6,
  ['grodz-1'],
  ['laser-b2'],
  true,
);
interact(
  'terminal-dyzurow',
  'Zgraj grafik dyżurów',
  200,
  2.4,
  -9,
  ['grodz-1'],
  undefined,
  true,
);
interact('grodz-2', 'Przestaw przeniesiony zawór', 222, 3.6, 6, ['grodz-1']);
interact('grodz-3', 'Zamknij trzecią gródź', 232, 0, 2, ['grodz-2']);
interact('zamek', 'Podepnij klucz serwisowy', 257, 0, 0, ['grodz-3']);
objectives.push({
  id: 'exit',
  kind: 'exit',
  position: v(240),
  yaw: 1.571,
  label: 'Wróć kanałem przelewowym',
  holdS: 1,
  unlockAfter: ['zamek'],
});
const level = {
  id,
  name: 'Śluza',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'sluiceHall',
  staticBatching: true,
  ambience: [
    { kind: 'water', position: { x: 12, y: 1, z: -3 }, radiusM: 27 },
    { kind: 'drip', position: { x: 146, y: 2, z: -1 }, radiusM: 22 },
    { kind: 'generator', position: { x: 184, y: 1, z: -7 }, radiusM: 22 },
  ],
  playerSpawn: v(3),
  maxAlive: 8,
  spawnPoints: [v(28)],
  blocks: [],
  decor: [],
  lights: [],
  signs: [],
  decals: [],
  hazards: [],
  rainShelters: [],
  sections: [],
  encounters: [],
  checkpoints: [],
  gates: [],
  continuousLasers: ['laser-f1'],
  radioZones: [{ id: 'obudowa', zone: box(199, 9, 12) }],
  terminalMessage: { position: v(198.27, 3.4, 0), text: 'NIEAKTYWNY' },
  objectiveOrder: objectives.map((o) => o.id),
  objectivePositions: Object.fromEntries(
    objectives.map((o) => [o.id, o.position]),
  ),
};
const block = (x, y, z, w, h, d, material = 'metal', extra = {}) =>
  level.blocks.push({
    position: v(x, y, z),
    size: v(w, h, d),
    material,
    ...extra,
  });
const prop = (model, x, y, z, yaw = 0, scale = 1) =>
  level.decor.push({ model, position: v(x, y, z), yaw, scale });
const decal = (texture, x, y, z, w, h, yaw = 0) =>
  level.decals.push({
    surface: 'floor',
    texture,
    position: v(x, y + 0.014, z),
    size: { w, h },
    yaw,
    opacity: 0.78,
  });
const sign = (x, y, z, tex = 'arrow', yaw = 0) =>
  level.signs.push({
    kind: tex === 'holo_helixa' ? 'holo' : 'neon',
    texture: tex,
    position: v(x, y, z),
    size: { w: 2.1, h: 0.85 },
    yaw,
    tint: '#ffc387',
  });
const light = (x, y, z, color = '#ffd3a0', intensity = 6, range = 13) =>
  level.lights.push({
    position: v(x, y, z),
    color,
    intensity,
    range,
    groundGlow: false,
  });
const deck = (x, top, z, w, d, material = 'steel_grating') => {
  block(x, top - 0.12, z, w, 0.24, d, material, { walkable: true });
  if (w < 1) return; // Stopnie mają jedną ciągłą listwę na bieg.
  const cross = d > w;
  for (const side of [-1, 1])
    block(
      x + (cross ? side * (w / 2 + 0.008) : 0),
      top - 0.01,
      z + (cross ? 0 : side * (d / 2 + 0.008)),
      cross ? 0.018 : w,
      0.02,
      cross ? d : 0.018,
      'neon_green',
    );
};
function stairs(x, z, top, dir = 1, base = 0) {
  const count = Math.round((top - base) / 0.24);
  const run = count * 0.65;
  for (const side of [-1, 1])
    block(
      x + (dir * run) / 2,
      (base + top) / 2 + 0.11,
      z + side * 1.108,
      Math.hypot(run, top - base),
      0.02,
      0.018,
      'neon_green',
      { rotation: v(0, 0, dir * Math.atan2(top - base, run)) },
    );
  for (let i = 0; i < count; i++)
    deck(
      x + dir * (i + 0.5) * 0.65,
      base + ((i + 1) * (top - base)) / count,
      z,
      0.65,
      2.2,
    );
}
laser('laser-f1', 37, 1.32, 8.9, 3, 3);
laser('laser-f2', 55, 0.85, 8.9, 3, 3);
laser('laser-b1', 190, 1.25, 11.8, 3, 3);
laser('laser-b2', 213, 1.25, 11.8, 3, 3, 3);
flood('flood-a', 88, 26, 15.8, 1.15, 22, 10);
flood('osad', 146, 46, 15.8, 0.55, 0, 1);
flood('flood-b', 201, 30, 23.8, 1.35, 22, 10, 11);
const rooms = [
  ['kolektor', 'Kolektor przelewowy', 0, 24, 4, 4],
  ['filtry', 'Hala filtrów', 24, 68, 18, 8],
  ['komora-a', 'Komora dekontaminacji A', 68, 116, 16, 8],
  ['osadnik', 'Osadnik i maszynownia', 116, 176, 16, 8],
  ['komora-b', 'Komora pomp B', 176, 236, 24, 10],
  ['lacznik', 'Łącznik Zakładu Kalibracji', 236, 260, 8, 5],
];
for (const [key, name, a, b, width, height] of rooms) {
  const mid = (a + b) / 2,
    length = b - a,
    r = width / 2;
  level.sections.push({ id: key, name, zone: box(mid, length, width) });
  level.rainShelters.push({
    position: v(mid, height / 2),
    size: v(length + 2, height + 4, width + 2),
  });
  const hall = width >= 16;
  const uv = key === 'komora-a' || key === 'komora-b' || key === 'lacznik';
  const pool = level.hazards.find(
    (h) => h.kind === 'flood' && h.position.x > a && h.position.x < b,
  );
  if (pool) {
    const start = pool.position.x - pool.size.x / 2,
      end = start + pool.size.x;
    for (const [left, right] of [
      [a, start],
      [end, b],
    ])
      block((left + right) / 2, -0.5, 0, right - left, 1, width, 'concrete');
    for (const side of [-1, 1])
      block(
        pool.position.x,
        -0.5,
        (side * (r + 0.24)) / 2,
        pool.size.x,
        1,
        r - 0.24,
        'concrete',
      );
    block(pool.position.x, -0.515, 0, pool.size.x, 0.97, 0.48, 'steel_grating');
    // Kolizja pozostaje na poziomie posadzki także nad wąskim odpływem.
    block(pool.position.x, -0.5, 0, pool.size.x, 1, width, 'metal', {
      visible: false,
    });
  } else
    block(
      mid,
      -0.5,
      0,
      length,
      1,
      width,
      key === 'kolektor'
        ? 'canal_water'
        : key === 'lacznik'
          ? 'lab_epoxy_floor'
          : 'concrete',
    );
  block(mid, height + 0.15, 0, length, 0.3, width, 'lab_bunker_concrete');
  for (const side of [-1, 1]) {
    if (key !== 'osadnik' || side < 0) {
      const dado = hall ? 3 : 0;
      if (dado)
        block(mid, 1.5, side * (r + 0.15), length, 3, 0.3, 'tiles_wall');
      block(
        mid,
        (height + dado) / 2,
        side * (r + 0.15),
        length,
        height - dado,
        0.3,
        'lab_bunker_concrete',
      );
      if (hall)
        block(
          mid,
          4.4,
          side * (r - 0.22),
          length,
          0.22,
          0.26,
          'container_navy',
        );
      if (uv)
        for (let x = a + 1.5; x < b; x += 3)
          block(x, 3.3, side * (r - 0.32), 1.35, 0.09, 0.1, 'neon_violet');
    }
    for (let x = a + 2; x < b; x += 6) {
      if (key === 'osadnik' && side > 0) continue;
      block(x, height / 2, side * (r - 0.12), 0.35, height, 0.24, 'trim');
      block(
        x,
        height - 0.25,
        side * (r - 0.48),
        0.42,
        0.5,
        0.78,
        'roof_hvac_metal',
      );
      block(
        x,
        1.1,
        side * (r - 0.16),
        2.5,
        0.12,
        0.14,
        key === 'lacznik' ? 'neon_violet' : 'paint',
      );
      prop('city_vent_grate', x, 0, side * (r - 0.83), 0, 0.66);
      if (width > 6)
        prop(
          'city_pipe_run',
          x + 1.6,
          0,
          side * (r - 0.35),
          side > 0 ? Math.PI : 0,
          0.64,
        );
      decal(
        hall
          ? 'floor_lane_line'
          : key === 'kolektor'
            ? 'puddle1'
            : 'lab_clearance_line',
        hall ? x + 0.8 : x,
        0.001,
        side * (key === 'filtry' ? 2.1 : r * 0.48),
        hall ? 5.3 : 1,
        hall ? 0.32 : 0.6,
      );
    }
  }
  if (hall)
    for (let i = 0; i < 4; i++) {
      const x = a + ((i + 0.5) * length) / 4,
        z = (i % 2 ? 1 : -1) * (key === 'filtry' ? 1.5 : r * 0.42);
      block(x, height - 0.23, 0, 0.35, 0.46, width, 'metal');
      block(x, height - 1, z, 0.1, 1.5, 0.1, 'trim');
      block(x, height - 1.82, z, 1.65, 0.16, 0.58, 'light_panel');
      light(x, height - 3.15, z, '#ffd3a0', 28, key === 'komora-b' ? 22 : 18);
    }
  else
    for (let x = a + 3; x < b; x += 8) {
      const y = height - 1.7;
      light(x, y, 0);
      block(
        x,
        height - 0.12,
        0,
        1.1,
        0.16,
        0.25,
        key === 'lacznik' ? 'neon_violet' : 'light_white',
      );
    }
  if (width > 6) for (let x = a + 5; x < b; x += 24) sign(x, 2.3, -r + 0.025);
}
// Kolektor ma skosy między dnem, ścianami i sklepieniem oraz żebra obwodowe.
for (const side of [-1, 1])
  for (const top of [false, true])
    block(
      12,
      top ? 3.58 : 0.42,
      side * 1.72,
      24,
      0.18,
      1.12,
      'canal_stone_wall',
      { rotation: v((side * (top ? 1 : -1) * Math.PI) / 4, 0, 0) },
    );
block(-0.2, 2, 0, 0.4, 4, 4);
for (const z of [-1.75, -1.45, 1.45, 1.75]) block(23.7, 2, z, 0.15, 4, 0.12);
for (const [x, w1, w2] of [
  [24, 4, 18],
  [68, 18, 16],
  [176, 16, 24],
  [236, 24, 8],
]) {
  const wide = Math.max(w1, w2),
    narrow = Math.min(w1, w2);
  for (const side of [-1, 1])
    block(x, 4, (side * (wide + narrow)) / 4, 0.25, 8, (wide - narrow) / 2);
}
for (const [x, z, range] of [
  [78, -6, 16],
  [104, 6, 16],
  [190, 9, 21],
  [221, -9, 21],
  [239, -2, 8],
  [255, 2, 8],
])
  light(x, 3.1, z, '#8965ff', 16, range);
for (const side of [-1, 1]) {
  const z = side * 6;
  for (const x of [36, 52.5, 64]) {
    // Model ma 4,6 m wysokości i kołnierz o promieniu 1,2 m.
    prop('fus_heat_exchanger_tower', x, 0, z, side > 0 ? Math.PI : 0, 1.3);
    prop('fus_coolant_pipe_arch', x, 5.35, z, Math.PI / 2, 0.42);
    block(x, 2.99, z, 2.12, 5.98, 2.12, 'metal', { visible: false });
    block(x - 1.54, 0.085, z, 0.04, 0.05, 0.52, 'neon_blue');
    for (const rail of [-1, 1])
      block(x - 1.32, 2.98, z + rail * 0.29, 0.055, 5.84, 0.055, 'trim');
    for (let i = 1; i <= 15; i++)
      block(x - 1.32, i * 0.38, z, 0.05, 0.045, 0.55, 'metal');
  }
}
for (const [x, z] of [
  [36, -6],
  [52.5, 6],
  [64, -6],
])
  light(x - 3.1, 1.55, z, '#3d6bff', 6.3, 5);
// Galeria inspekcyjna nad drugą parą kolumn.
block(50.8, 6.05, 0, 1.2, 0.14, 13.4, 'steel_grating');
for (const x of [50.22, 51.38]) {
  block(x, 6.95, 0, 0.055, 0.065, 13.4, 'trim');
  for (const z of [-6.6, -3.3, 0, 3.3, 6.6])
    block(x, 6.53, z, 0.05, 0.84, 0.05, 'metal');
}
function laser(id, x, y, r, onS, offS, offsetS = 0) {
  level.hazards.push({
    id,
    kind: 'laser_gate',
    from: v(x, y, -r),
    to: v(x, y, r),
    cycle: { onS, offS, offsetS },
  });
}
function flood(id, x, w, d, depth, offS, onS, offsetS = 0) {
  level.hazards.push({
    id,
    kind: 'flood',
    position: v(x),
    size: v(w, depth, d),
    cycle: { offS, onS, offsetS },
    damagePerS: 12,
  });
}
// Kładka A ma szczelinę serwisową 1 m, obok biegnie drugi przewód.
stairs(68, -3, 2.4);
deck(81.25, 2.4, -3, 13.5, 1.6);
deck(99, 2.4, -3, 20, 1.6);
stairs(115.5, -3, 2.4, -1);
for (const x of [82, 96]) deck(x, 2.1, 1, 13.5, 1, 'container_navy');
stairs(116, 0, 2.4);
deck(145, 2.4, 0, 45, 1.6);
stairs(174, 0, 2.4, -1);
for (const x of [126, 164]) {
  block(x, 3.35, -0.8, 5, 0.1, 0.1, 'paint');
  for (const dx of [-2.4, 2.4])
    block(x + dx, 2.87, -0.8, 0.1, 0.94, 0.1, 'metal');
}
// Cztery nawy powrotne. Pełne przegrody kierują marsz do przeciwległych końców.
block(146, -0.5, 48, 60, 1, 80, 'concrete');
block(146, 8.15, 48, 60, 0.3, 80, 'concrete');
level.rainShelters.push({ position: v(146, 4, 48), size: v(62, 14, 82) });
for (const x of [116, 176]) block(x, 4, 48, 0.4, 8, 80);
block(146, 4, 88, 60, 8, 0.4);
block(146, 1.5, 8, 47, 3, 0.4, 'tiles_wall');
block(146, 5.5, 8, 47, 5, 0.4, 'lab_bunker_concrete');
block(119.35, 4.7, 8, 6.3, 1.05, 0.4, 'trim');
block(120.5, 4.65, 9.5, 2.2, 0.2, 0.6, 'light_panel');
light(120.5, 3.28, 9.5, '#ffc078', 22, 8);
sign(119.35, 4.7, 7.775, 'warsztat', Math.PI);
decal('floor_arrow', 119.5, 0, 6, 1.6, 2.4, Math.PI);
for (const x of [128, 162]) light(x, 3.4, 0.75, '#83cb77', 12, 19);
for (const [x, z] of [
  [131, 45],
  [146, 51],
  [161, 45],
])
  block(x, 4, z, 0.4, 8, 74);
/** Maszyny w nawach: kolizja jak dotąd, widok z modeli. */
const NAVE = [
  ['fus_plasma_test_chamber', 0],
  ['fus_pulse_transformer', 0],
  ['fus_diagnostic_console', 0],
  ['fus_cryopump_unit', Math.PI],
  ['lab_chem_fume_hood', Math.PI],
];
let machines = 0;
function machine(x, z) {
  block(x, 1, z, 2.5, 2, 1.4, 'metal', { visible: false, bullets: false });
  const [model, yaw] = NAVE[machines++ % NAVE.length];
  prop(model, x, 0, z, yaw);
}
for (let i = 0; i < 4; i++)
  for (let z = 12; z < 88; z += 7) {
    const x = 122 + i * 15;
    block(x + 1.5, 7.8, z, 15, 0.4, 0.35, 'trim');
    block(x - 0.6, 7.4, z, 1.3, 0.36, 0.38, 'light_panel');
    prop('city_vent_grate', x - 3.8, 0, z + 2.5, 0, 0.9);
    machine(x + 4.5, z);
    prop('res_floor_drain_grate', x, 0, z);
    decal('floor_arrow', x + 2, 0, z, 1, 1);
    if ((z - 12) % 14 === 0) light(x, 5.8, z, '#ffe6c4', 40, 17);
  }
// Komora B: niższa galeria dozowania, most poprzeczny i górna kładka pomp.
stairs(177, -6, 2.4);
deck(201, 2.4, -6, 35, 1.8);
deck(200, 2.4, -8.5, 6, 4);
deck(195, 2.4, 0, 2.5, 12);
stairs(196, 6, 3.6, 1, 2.4);
deck(212.25, 3.6, 6, 26, 2);
stairs(235, 6, 3.6, -1);
block(199, 4.8, 0, 1.4, 9.6, 1.4, 'fus_shield_panel');
block(199, 2.6, -0.82, 1.1, 1, 0.3, 'machine');
level.decals.push({
  surface: 'wall',
  texture: 'label_warning',
  textureFolder: 'labels',
  position: v(199, 2.66, -0.99),
  size: { w: 0.75, h: 0.4 },
  yaw: Math.PI,
});
// Manometr obok nieczynnej obudowy; prowadnica i obejmy wskazują nowy kolektor.
block(198.26, 2.6, 0, 0.1, 0.65, 0.65, 'light_panel');
block(198.19, 2.64, 0, 0.06, 0.32, 0.045, 'paint', { rotation: v(0.65, 0, 0) });
for (const x of [201, 206, 211, 216, 221])
  block(x, 8.75, 6, 0.18, 2.5, 0.82, 'trim');
block(199, 7.4, 3, 0.6, 0.6, 6, 'container_navy');
block(210.5, 7.4, 6, 23, 0.6, 0.6, 'neon_blue');
block(222, 7.4, 5.275, 0.6, 0.6, 1.45, 'container_navy');
block(222, 6.1, 4.55, 0.45, 2.6, 0.45, 'container_navy');
for (const [x, y, z] of [
  [77, 2.4, -3],
  [90, 2.4, -3],
  [102, 2.4, -3],
  [193.95, 2.4, 1.5],
  [207, 3.6, 6],
  [216, 3.6, 6],
  [224, 3.6, 6],
])
  block(x, y + 0.45, z + 0.8, 1.6, 0.9, 0.45, 'fus_shield_panel');
for (const x of [211, 225]) {
  deck(x, 5, 9.8, 3, 4.6);
  block(x, 2.38, 10.9, 0.7, 4.76, 0.8, 'metal');
}
for (const x of [222, 228, 234]) decal('floor_arrow', x, 0, -1.7, 1.2, 1.8);
for (const x of [181, 189, 198, 207, 215, 224, 231]) {
  block(x, 0.64, 3.3, 2, 1.28, 0.9, 'metal', {
    visible: false,
    bullets: false,
  });
  prop('fus_junction_box', x, 0, 3.3, 0, 1.2);
}
for (const o of objectives.filter((o) => o.kind === 'interact')) {
  const { x, y, z } = o.position;
  if (y > 0) block(x, y / 2, z - 1.45, 0.78, y, 0.45, 'roof_hvac_metal');
  block(x, y + 0.6, z - 1.45, 0.9, 1.2, 0.5, 'machine');
  block(
    x,
    y + 1.15,
    z - 1.16,
    0.52,
    0.35,
    0.08,
    o.optional ? 'neon_amber' : 'neon_green',
  );
  if (!o.optional)
    level.gates.push({
      id: 'kontrolka-' + o.id,
      after: { kind: 'objective', id: o.id },
      block: {
        position: v(x, y + 1.15, z - 1.105),
        size: v(0.54, 0.37, 0.02),
        material: 'neon_amber',
      },
    });
}
for (const [x, width, o] of [
  [114, 16, 'grodz-1'],
  [235.6, 24, 'grodz-3'],
])
  level.gates.push({
    id: 'wrota-' + o,
    after: { kind: 'objective', id: o },
    block: {
      position: v(x, 4),
      size: v(0.35, 8, width),
      material: 'fus_shield_panel',
    },
  });
block(260, 2.5, 0, 0.6, 5, 8, 'fus_shield_panel');
sign(259.67, 3.4, 0, 'holo_helixa', -Math.PI / 2);
block(237, 4, 0, 0.6, 1.6, 8, 'hazard_stripes_worn');
for (const h of level.hazards.filter((h) => h.kind === 'flood')) {
  const halfX = h.size.x / 2;
  decal(
    'lab_biohazard_warning',
    h.position.x - halfX - 1.5,
    0,
    2,
    2,
    2,
    -Math.PI / 2,
  );
  for (const side of [-1, 1]) {
    const x = h.position.x + side * (h.size.x / 2 - 0.5);
    prop('res_floor_drain_grate', x + side, 0.012, 0);
    const ceiling = h.id === 'flood-b' ? 10 : 8;
    const base = h.size.y + 3.1;
    block(
      x,
      (base + ceiling) / 2,
      h.size.z * 0.36,
      0.12,
      ceiling - base,
      0.12,
      'metal',
    );
  }
}
for (const [id, x, after] of [
  ['start', 3],
  ['przed-a', 66],
  ['po-pierwszej', 111, 'grodz-1'],
  ['przed-b', 175, 'grodz-1'],
  ['po-trzeciej', 234, 'grodz-3'],
])
  level.checkpoints.push({
    id,
    position: v(x, 0, -1),
    yawDeg: -90,
    zone: box(x, 4, 24),
    ...(after ? { after: { kind: 'objective', id: after } } : {}),
  });
const files = new Map();
function encounter(id, wave, x, groups, points, y = 0) {
  const spawnPoints = points.map(([x, z]) => v(x, y, z));
  level.encounters.push({
    id,
    wave,
    zone: box(x, 8, 24),
    spawnPoints,
    ...(y ? { spawnHeightM: y } : {}),
  });
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 0,
    maxAlive: groups.reduce((s, [, n]) => s + n, 0),
    minSpawnDistance: 2,
    spawnPoints,
    waves: [
      {
        spawnIntervalS: 0.55,
        groups: groups.map(([enemy, count]) => ({ enemy, count })),
      },
    ],
  });
}
encounter(
  'inspekcja',
  'm12Filtry',
  26,
  [
    ['drone', 2],
    ['turret', 1],
  ],
  [
    [45, 6],
    [61, -6],
  ],
);
encounter(
  'straz',
  'm12Pomost',
  71,
  [['gunner', 2]],
  [
    [82, -3],
    [94, -3],
  ],
  2.4,
);
encounter(
  'pompy',
  'm12Pompy',
  180,
  [
    ['gunner', 1],
    ['assaulter', 1],
    ['drone', 1],
  ],
  [
    [182, 4],
    [225, -4],
  ],
);
encounter(
  'wiezyczki',
  'm12Wieze',
  192,
  [['turret', 2]],
  [
    [211, 9],
    [225, 9],
  ],
  5,
);
Object.assign(level.encounters.at(-1), {
  deployment: { turret: [v(211, 5, 9), v(225, 5, 9), v(225, 5, 10.9)] },
  mounted: ['turret'],
});
const source = readFileSync('docs/fabula/misje/misja-12-sluza.md', 'utf8')
  .split('## Dialogi')[1]
  .split('## Nagrody')[0];
const lines = (heading) =>
  source
    .split(heading)[1]
    .split('### ')[0]
    .split(/\r?\n/)
    .flatMap((line) => {
      const m = line.match(/^\*\*(\p{L}+):\*\* (.+)$/u);
      return m ? [{ speaker: m[1].toLowerCase(), text: m[2] }] : [];
    });
const r = lines('### W trakcie');
if (r.length !== 19) throw Error('Zmieniono układ radia: ' + r.length);
const msg = (trigger, lines) => ({ trigger, lines, priority: 'tactical' });
const clock = 'okno';
files.set('missions/' + id, {
  id,
  number: 12,
  title: 'Śluza',
  summary:
    'Przejdź oczyszczalnię pod Tarasem i otwórz obejście do Zakładu Kalibracji.',
  act: 2,
  sectorId: 'kurogane',
  level: id,
  requires: ['m11-nadajnik'],
  layers: 6,
  enemies: ['turret', 'drone', 'gunner', 'assaulter'],
  fixedNodes: [
    {
      layer: 6,
      type: 'combat',
      roomId: 'combatCorridor',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives,
  countdown: {
    id: clock,
    label: 'Okno procedur',
    startOn: 'enterSection:komora-a',
    stopOn: 'grodz-3',
    limitS: 600,
    warnAtS: [120, 60, 30],
  },
  bonuses: [
    {
      kind: 'objectiveDone',
      id: 'grafik',
      label: 'Grafik dyżurów',
      objective: 'terminal-dyzurow',
      until: 'grodz-3',
      reward: { data: 20 },
    },
    {
      kind: 'noHazardContact',
      id: 'suche-buty',
      label: 'Bez kontaktu ze sterylizantem',
      hazards: ['flood-a', 'flood-b'],
      until: 'grodz-3',
      reward: { data: 10 },
    },
  ],
  briefing: lines('### Odprawa'),
  debrief: lines('### Po misji'),
  radio: [
    msg('enterSection:kolektor', r.slice(0, 2)),
    msg('enterSection:filtry', r.slice(2, 3)),
    msg('countdown:okno:started', r.slice(3, 4)),
    msg('hazard:flood-a:warn', r.slice(4, 6)),
    msg('enterSection:osadnik', r.slice(6, 8)),
    msg('enterSection:komora-b', r.slice(8, 9)),
    msg('enterZone:obudowa', r.slice(9, 13)),
    msg('enterSection:lacznik', r.slice(13, 18)),
    msg('objective:zamek:done', r.slice(18)),
    ...[
      [120, 'Dwie minuty do zamknięcia grodzi.'],
      [60, 'Minuta. Nie zatrzymuj się przy strażnikach.'],
      [30, 'Trzydzieści sekund, Kurier. Teraz albo do rana.'],
    ].map(([s, text]) =>
      msg('countdown:okno:' + s, [{ speaker: 'wolan', text }]),
    ),
  ],
  hints: [
    {
      id: 'slizg',
      trigger: 'enterSection:filtry',
      text: 'Prześlizgnij się pod górną wiązką.',
    },
    {
      id: 'rury',
      trigger: 'hazard:flood-a:warn',
      text: 'Po bursztynowym błysku wskocz na rury.',
    },
  ],
  rewards: { firstClear: { data: 105 } },
});
{
  // Okładziny zależne od odcinka: bez nich całe ujęcie to jeden czarny beton.
  const repaint = (x0, x1, map) => {
    for (const b of level.blocks)
      if (b.position.x >= x0 && b.position.x <= x1 && map[b.material])
        b.material = map[b.material];
  };
  const HALL = {
    lab_bunker_concrete: 'concrete_raw_cast',
    concrete: 'run31_floor',
  };
  repaint(0, 24, { lab_bunker_concrete: 'run31_concrete' });
  repaint(24.1, 67.9, { ...HALL, tiles_wall: 'fus_control_tile' });
  repaint(68, 115.8, {
    lab_bunker_concrete: 'run31_ivory',
    tiles_wall: 'run32_panel',
    concrete: 'med_resin_floor',
  });
  repaint(115.8, 176.4, { ...HALL, concrete: 'run31_concrete' });
  for (const b of level.blocks)
    if (b.position.z > 40 && b.size.y === 8 && b.material === 'metal')
      b.material = 'concrete_raw_cast';
  repaint(176.5, 236, {
    lab_bunker_concrete: 'fus_reactor_concrete',
    tiles_wall: 'fus_control_tile',
    concrete: 'run31_floor',
  });
  repaint(236.1, 261, { lab_bunker_concrete: 'run31_ivory' });
  const F = finisher(level);
  const wallAt = (side, r) => ({ axis: 'x', face: side * r, into: -side });
  const PUMPS = [
    'fus_wall_pipe_manifold',
    'fus_capacitor_bank',
    'run8_wall_coolant',
    'fus_suit_locker_bank',
    'run8_wall_console',
    'fus_wall_power_busbar',
  ];
  const LABS = [
    'lab_locker_bank',
    'lab_centrifuge_bench',
    'lab_hazmat_suit_rack',
    'lab_cryo_server_rack',
    'lab_classified_cabinet',
    'lab_chem_fume_hood',
  ];
  for (const side of [-1, 1]) {
    F.row(wallAt(side, 8.72), 25, 67, side < 0 ? PUMPS : [...PUMPS].reverse());
    F.row(wallAt(side, 7.72), 70, 113, side < 0 ? LABS : [...LABS].reverse());
    F.row(wallAt(side, 11.72), 178, 234, [
      ...(side < 0 ? PUMPS : [...PUMPS].reverse()),
      'met_server_rack_row',
    ]);
    F.row(wallAt(side, 3.72), 238, 256, ['lab_locker_bench', 'met_vent_unit']);
    F.mounts(wallAt(side, 8.72), 28, 66, ['wh_wall_terminal'], {
      y: 1.5,
      step: 9,
    });
  }
  F.row(wallAt(-1, 7.72), 118, 174, [...PUMPS, 'met_radio_rack']);
  // Nawy powrotne: każda ma własne przeznaczenie, żeby gracz wiedział, w której jest.
  const naves = [
    [
      131,
      -1,
      ['brk_uniform_shelf', 'met_canteen_table', 'brk_lockers', 'brk_sinks'],
    ],
    [146, -1, ['wh_server_rack', 'met_server_rack_row', 'dol_transmitter']],
    [
      161,
      -1,
      [
        'trm_parcel_shelf',
        'trm_pallet_wrapped',
        'trm_parcel_shelf_b',
        'trm_crate_secure',
      ],
    ],
    [
      176,
      -1,
      ['fus_wall_pipe_manifold', 'fus_wall_power_busbar', 'run8_wall_coils'],
    ],
  ];
  for (const [x, into, items] of naves)
    F.row({ axis: 'z', face: x - 0.22, into }, 13, 86, items, {
      aisle: 1.3,
      space: 1.4,
    });
  F.faces(
    24,
    260,
    [
      'brk_pipe_wall',
      'met_cable_bundle_wall',
      'blk_noticeboard',
      'blk_cable_tray',
    ],
    ['mtr_ad_helixa', 'mtr_ad_puls', 'mtr_ad_ramen', 'mtr_ad_nereida'],
  );
  F.heal();
  console.log(F.count, F.skipped.join('; '));
}
files.set('levels/' + id, level);
for (const [path, data] of files) {
  if (LEVEL_ONLY && !path.startsWith('levels/')) continue;
  const file = 'src/data/' + path + '.json';
  const json = await format(JSON.stringify(data), { parser: 'json' });
  if (
    !existsSync(file) ||
    readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== json
  )
    writeFileSync(file, json);
}
console.log(
  Object.fromEntries(
    [
      'blocks',
      'lights',
      'decor',
      'decals',
      'signs',
      'sections',
      'encounters',
    ].map((key) => [key, level[key].length]),
  ),
);
