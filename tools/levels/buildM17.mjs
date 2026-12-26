import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { envelope, planOf } from './_envelope.mjs';
const id = 'm17-przerwa-w-dostawie';
const v = (x, y, z) => ({ x, y, z });
const box = (position, size) => ({ kind: 'box', position, size });
const rails = ['huty', 'bulwar', 'tama'];
const files = new Map();
const objectives = [];
const level = {
  id,
  name: 'Przerwa w dostawie',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'drizzleWind',
  ambience: [
    { kind: 'water', position: v(0, -2, 61), radiusM: 26 },
    { kind: 'rumble', position: v(-5, -2, 62), radiusM: 20, gain: 0.12 },
    { kind: 'wind', position: v(0, 6, -53), radiusM: 26 },
    { kind: 'rain', position: v(6, 5, -50), radiusM: 23 },
  ],
  staticBatching: true,
  blackoutOn: 'group:podstacje:3',
  playerSpawn: v(0, 0, 3),
  spawnPoints: [v(4, 0, 2)],
  maxAlive: 10,
  blocks: [],
  lights: [],
  displayPanels: [],
  setPieces: [],
  decor: [],
  signs: [],
  decals: [],
  hazards: [],
  sections: [],
  checkpoints: [],
  encounters: [],
  gates: [],
  objectiveAfter: {},
  rainShelters: [],
};
const amber = '#ffae1a',
  violet = '#8a5cff',
  white = '#fff1d6',
  green = '#6dff4a',
  blue = '#3d7bff';
const block = (position, size, material, extra = {}) =>
  level.blocks.push({
    position,
    size,
    material,
    ...(size.y <= 0.6 && { walkable: true }),
    ...extra,
  });
const panel = (position, size, color, grid = false, band = 0) =>
  level.displayPanels.push({ position, size, color, grid, band, yaw: 0 });
function lamp(
  p,
  color,
  grid = true,
  band = 0,
  intensity = grid ? 7 : 3,
  range = grid ? 10 : 7,
) {
  level.lights.push({
    position: p,
    color,
    intensity,
    range,
    grid,
    band,
    groundGlow: false,
  });
  panel(p, v(0.85, 0.12, 0.36), color, grid, band);
}
const bounds = JSON.parse(
  readFileSync('src/data/render/mapModelBounds.json', 'utf8'),
);
function model(id, position, scale = 1, yaw = 0, solid = false) {
  level.decor.push({ model: id, position, scale, yaw });
  if (!solid) return;
  const { min, max } = bounds[id];
  const [cx, cy, cz] = min.map((a, i) => ((a + max[i]) * scale) / 2);
  const [w, h, d] = max.map((b, i) => (b - min[i]) * scale);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  block(
    v(
      position.x + c * cx + s * cz,
      position.y + cy,
      position.z - s * cx + c * cz,
    ),
    v(Math.abs(c) * w + Math.abs(s) * d, h, Math.abs(s) * w + Math.abs(c) * d),
    'metal',
    { visible: false },
  );
}
function placard(position, label, color, yaw, w = 3.8, h = 0.66) {
  level.displayPanels.push({
    position,
    label,
    color,
    yaw,
    size: v(w, h, 0.05),
    grid: false,
  });
}
function board(position, rows, yaw = 0) {
  level.setPieces.push({
    kind: 'departureBoard',
    position,
    rows,
    yaw,
    size: { w: 3.8, h: 1.25 },
  });
}
function section(key, name, zone, indoor) {
  level.sections.push({ id: key, name, zone });
  if (indoor)
    level.rainShelters.push({ position: zone.position, size: zone.size });
}
const hub = box(v(0, 3, 0), v(20, 8, 20));
section('wezel', 'Węzeł zborny', hub, true);
block(v(0, -0.3, 0), v(20, 0.6, 20), 'quay_concrete');
block(v(0, 6.1, 0), v(20, 0.2, 20), 'metal');
block(v(-10, 3, 0), v(0.3, 6, 20), 'concrete');
for (const sign of [-1, 1]) {
  for (const z of [-10, 10])
    block(v(sign * 6.25, 3, z), v(7.5, 6, 0.25), 'concrete');
  block(v(10, 3, sign * 6.25), v(0.25, 6, 7.5), 'concrete');
  lamp(v(sign * 5, 5.8, 2), white);
  block(v(sign * 5, 0.65, 5), v(2.6, 1.3, 1.3), 'metal');
}
board(v(-3, 3, -9.8), ['HUTY →', 'BULWAR ↑', 'TAMA ↓']);
placard(v(-9.76, 2, 0), 'WYJŚCIE', green, Math.PI / 2);
block(v(-7, 0.08, 0), v(3, 0.16, 3), 'tread_plate');
lamp(v(-8, 2, 0), green, false);
level.signs.push({
  kind: 'neon',
  texture: 'arrow',
  position: v(-9.82, 2.95, 0),
  size: { w: 1.4, h: 0.7 },
  yaw: Math.PI / 2,
  tint: green,
  grid: false,
});
for (const x of [-4, 4]) block(v(x, 5.66, 0), v(0.45, 0.62, 19.7), 'metal');
for (const [x, z, yaw] of [
  [7, 0, 0],
  [0, -7, Math.PI / 2],
  [0, 7, Math.PI / 2],
]) {
  block(v(x, 5.72, z), v(0.3, 0.62, 0.3), 'metal');
  model('fus_overhead_cable_tray', v(x, 4.85, z), 0.95, yaw);
  lamp(v(x * 1.36, 4.55, z * 1.36), amber);
  level.decals.push({
    texture: 'floor_hazard',
    surface: 'floor',
    position: v(x * 1.32, 0.02, z * 1.32),
    size: { w: 4.5, h: 0.45 },
    yaw: Math.PI / 2 - yaw,
    tint: amber,
  });
}
for (const z of [-4, 4])
  model('fus_junction_box', v(-9.55, 1, z), 0.85, Math.PI / 2);
block(v(-7, 0.17, 0), v(2.8, 0.08, 2.8), 'steel_grating');
for (const z of [-1.6, 1.6]) block(v(-7, 0.46, z), v(3.4, 0.92, 0.22), 'metal');
function encounter(key, zone, points, enemies) {
  const wave = 'm17' + key.replace(/(^|-)(\w)/g, (_, a, b) => b.toUpperCase());
  level.encounters.push({ id: key, zone, wave, spawnPoints: points });
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 1,
    maxAlive: 8,
    minSpawnDistance: 0,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.28,
        groups: Object.entries(enemies).map(([enemy, count]) => ({
          enemy,
          count,
        })),
      },
    ],
  });
}
for (const [i, key] of rails.entries()) {
  const east = i === 0,
    dir = i === 1 ? -1 : 1,
    top = [0, 3, -3][i],
    width = [22, 24, 26][i],
    depth = [26, 18, 20][i],
    height = i === 1 ? 6 : 9,
    color = [amber, violet, white][i];
  const p = (along, across, y) =>
    east ? v(along, y, across) : v(across, y, dir * along);
  const size = (along, across, h) =>
    east ? v(along, h, across) : v(across, h, along);
  const slab = (along, across, y, l, w, h, mat) =>
    block(
      p(along, across, y),
      size(l, w, h),
      mat,
      mat === 'tread_plate' ? { walkable: true } : {},
    );
  const start = 40,
    end = start + depth,
    center = start + depth / 2;
  const approach = box(p(25, 0, 1), size(30, 5, 14));
  const hall = box(p(center, 0, top + 3), size(depth, width, height + 3));
  section(key + '-podejscie', 'Podejście — ' + key, approach, i !== 1);
  section(
    key,
    ['Rozdzielnia Kurogane', 'Taras nad targiem', 'Maszynownia tamy'][i],
    hall,
    i !== 1,
  );
  for (let n = 0; n < 30; n++) {
    const y = (top * (n + 1)) / 30;
    slab(10.5 + n, 0, y - 0.25, 1, 5, 0.5, 'tread_plate');
    if (n % 7 === 3) {
      slab(10.5 + n, n % 2 ? 1.8 : -1.8, y + 0.55, 1.25, 1.15, 1.1, 'metal');
      lamp(p(10.5 + n, 2.2, y + 2.8), color);
    }
  }
  if (i !== 1) {
    // Naprzemienne przegrody osłaniają hale, zachowując przejście o szerokości 2 m.
    slab(14, 1, top * 0.15 + 2, 0.32, 3, 4, 'metal');
    slab(18, -1, top * 0.3 + 2, 0.32, 3, 4, 'metal');
  }
  for (const side of [-1, 1]) {
    slab(25, side * 2.6, 1, 30, 0.22, 12, 'concrete');
    slab(
      center,
      (side * width) / 2,
      top + height / 2,
      depth,
      0.32,
      height,
      'concrete',
    );
    slab(
      start,
      (side * (width + 5)) / 4,
      top + height / 2,
      0.3,
      (width - 5) / 2,
      height,
      'metal',
    );
  }
  if (i !== 1) {
    slab(25, 0, 6.9, 30, 5, 0.25, 'metal');
    slab(center, 0, top + height, depth, width, 0.3, 'metal');
  }
  slab(
    center,
    0,
    top - 0.3,
    depth,
    width,
    0.6,
    i === 1 ? 'tread_plate' : 'quay_concrete',
  );
  slab(
    end,
    0,
    top + (i === 1 ? 0.55 : height / 2),
    0.35,
    width,
    i === 1 ? 1.1 : height,
    'concrete',
  );
  if (i === 2)
    level.setPieces.push({
      kind: 'waterSurface',
      position: p(center, 0, top + 0.08),
      size: { x: width - 0.5, z: depth - 0.5 },
    });
  if (east) {
    for (const lateral of [-5, 5]) {
      for (const offset of [-0.35, 0, 0.35])
        slab(
          center,
          lateral + offset,
          top + 6.6,
          depth - 2,
          0.12,
          0.16,
          'metal',
        );
      for (const along of [start + 3, center, end - 3])
        slab(along, lateral, top + 7.8, 0.2, 1.4, 2.4, 'metal');
    }
  }
  for (const n of [0, 1, 2, 3]) {
    const along = 13 + n * 7;
    const wallYaw = east ? 0 : Math.PI / 2;
    if (n % 2 === 0)
      slab(
        along,
        0,
        (top * (along - 10)) / 30 + 5.02,
        0.28,
        5.3,
        0.24,
        'metal',
      );
    if (n % 2 === 0)
      model(
        'fus_overhead_cable_tray',
        p(along, i === 1 ? 1.25 : 0, (top * (along - 10)) / 30 + 4.3),
        0.81,
        wallYaw,
      );
    else
      model(
        n === 1 ? 'fus_wall_pipe_manifold' : 'fus_junction_box',
        p(along, -2.23, (top * (along - 10)) / 30 + 0.6),
        0.62,
        wallYaw,
      );
  }
  if (east) {
    for (const side of [-1, 1])
      for (let a = start + 2; a < end; a += 4)
        model(
          'fus_wall_power_busbar',
          p(a, side * (width / 2 - 0.46), 1.1),
          1,
          side < 0 ? 0 : Math.PI,
        );
    for (let a = start + 2; a < end; a += 4) {
      model('fus_catwalk_deck', p(a, -8.7, 3.5), 0.98, 0, true);
      model('fus_catwalk_railing', p(a, -6.8, 3.88), 0.98, 0, true);
    }
    for (const a of [start + 7, end - 7]) {
      slab(a, -9.4, 6.51, 0.34, 3.3, 0.35, 'metal');
      model('fus_highbay_light_strip', p(a, -8, 6.1));
      Object.assign(level.decor.at(-1), { grid: true, tint: amber });
      lamp(p(a, -8, 6.03), amber);
    }
  } else if (i === 1) {
    block(p(end, 0, top + 1.32), size(0.18, width, 0.95), 'glass_clear');
    block(p(end, 0, top + 3.45), size(0.3, width, 6.9), 'metal', {
      visible: false,
    });
    for (const x of [-8, 8]) {
      slab(end - 10, x, top + 3.5, 0.45, 0.55, 7, 'metal');
      block(p(end + 16.52, x, 6), v(4, 14, 1), 'facade');
      model('city_overpass_pillar', p(end - 2, x, top), 0.86, 0, true);
      model(
        'city_overpass_deck',
        p(end + 2, x * 1.32, top + 8.6),
        1.15,
        0,
        true,
      );
      model('city_cable_span', p(end - 6, x, top + 6.9), 0.8, Math.PI / 2);
      model('city_ad_screen', p(end + 16, x, top + 3), 2);
      Object.assign(level.decor.at(-1), {
        grid: true,
        tint: x < 0 ? violet : blue,
      });
    }
  } else {
    slab(
      center,
      width / 2 - 0.3,
      top + 4.5,
      depth,
      0.9,
      9,
      'concrete_raw_cast',
    );
    for (let a = start + 1; a < end; a += 3)
      slab(a, width / 2 - 0.85, top + 4.5, 0.52, 0.8, 9, 'concrete');
    model('dock_lock_gate', p(end - 1, 7.5, top), 0.65, Math.PI, true);
    // Wały biegną w poprzek hali. Włazy od strony nawy, doloty od ściany wody.
    for (const z of [45, 54]) {
      model(
        'fus_steam_turbine_generator',
        v(6.6, top, z),
        1.2,
        -Math.PI / 2,
        true,
      );
      Object.assign(level.decor.at(-1), { grid: true, tint: amber });
      for (let facet = 0; facet < 8; facet++) {
        const angle = (facet * Math.PI) / 4;
        block(
          v(
            11.55,
            top + 1.86 + 0.63 * Math.cos(angle),
            z + 0.63 * Math.sin(angle),
          ),
          v(3, 0.12, 0.56),
          'metal',
          { rotation: v(angle, 0, 0) },
        );
      }
      lamp(v(5.3, 1.6, z), amber, true, 0, 27, 15);
    }
    // Belka suwnicy i dwa tory podsufitowe, ze światłem wzdłuż belki.
    for (const x of [-11, 11]) {
      block(v(x, 2.54, 50), v(0.35, 0.52, 19.5), 'metal');
      for (const z of [43, 50, 57])
        block(v(Math.sign(x) * 12, 2.17, z), v(2.2, 0.3, 0.36), 'metal');
    }
    model('port_warehouse_roof_truss', v(0, 2.8, 48), 0.74);
    Object.assign(level.decor.at(-1), { grid: true, tint: white });
    panel(v(0, 3.2, 48), v(21.8, 0.1, 0.16), white, true);
    lamp(v(-4, 2.65, 48), white, true, 0, 36, 16);
    lamp(v(0, 0.85, 57), white, true, 0, 20, 10);
    board(
      v(-3.2, -0.75, 59.72),
      ['CIŚNIENIE   6,4 MPa', 'OBROTY   150 obr/min'],
      Math.PI,
    );
    for (const offset of [-1, 1]) {
      block(
        p(center, -width / 2 + 2 + offset * 1.28, top + 2.2),
        v(0.23, 4.4, 8.4),
        'metal',
        { visible: false },
      );
      block(p(center, offset * 2.35, top + 2.1), v(0.3, 4.2, 1.5), 'metal', {
        visible: false,
      });
    }
    model('power_pipe_rack', p(center, -width / 2 + 2, top), 0.72, Math.PI / 2);
    model('fus_coolant_pipe_arch', p(center, 0, top), 1.05, Math.PI / 2);
    placard(
      p(center + 1, 11.45, top + 5.9),
      'UWAGA — WYSOKIE NAPIĘCIE',
      white,
      -Math.PI / 2,
      5.3,
    );
    placard(
      p(center - 6, 11.45, top + 5.4),
      'STREFA ZALEWOWA',
      white,
      -Math.PI / 2,
    );
  }
  const arcs = [];
  const capacitor = p(center - 1, width / 2 - 1.4, top);
  level.decor.push({
    model: 'fus_capacitor_bank',
    position: capacitor,
    scale: 0.42,
  });
  block({ ...capacitor, y: top + 0.588 }, v(1.512, 1.176, 0.672), 'metal', {
    visible: false,
  });
  level.signs.push({
    texture: 'arrow',
    grid: false,
    kind: 'neon',
    position: p(start + 0.28, -width / 3, top + 2),
    yaw: east ? Math.PI / 2 : dir > 0 ? 0 : Math.PI,
    size: { w: 1.4, h: 0.7 },
    tint: green,
  });
  if (i === 1) {
    for (const side of [-1, 1]) {
      slab(start + 1.9, side * 10, top + 1.1, 3.5, 3, 2.2, 'tread_plate');
    }
  }

  for (let n = 0; n < 3; n++) {
    const a = start + 4 + (n * (depth - 8)) / 2,
      b = (n % 2 ? 1 : -1) * (width / 2 - 3.5);
    if (i !== 2 || n !== 1)
      model(
        i === 2
          ? 'city_generator'
          : n % 2
            ? 'fus_pulse_transformer'
            : 'power_transformer',
        p(a, b, top),
        i === 2 ? 1.6 : n % 2 ? 1.1 : 0.59,
        0,
        true,
      );
    if (east && n === 0)
      model('fus_pulse_transformer', p(a, -b, top), 1.1, 0, true);
    lamp(p(a, b, top + 3.3), color);
    const radius = i === 2 ? 3.5 : 2.5,
      arc = key + '-luk-' + n;
    arcs.push(arc);
    level.hazards.push({
      id: arc,
      kind: 'electric_field',
      position: p(a, b, top + 1),
      size: v(radius * 2, 2, radius * 2),
      cycle: { onS: 1.3, offS: 2.2, offsetS: n },
      activeWhile: 'countdown',
    });
    if (east)
      level.decals.push({
        texture: 'puddle2',
        surface: 'floor',
        position: p(a, b * 0.6, top + 0.015),
        size: { w: 3, h: 2 },
        yaw: 0,
      });
  }
  const platformH = east ? 0.6 : 0.24;
  const y = top + platformH;
  const leverAlong = east ? end - 9 : end - 3;
  slab(leverAlong, 0, top + platformH / 2, 3, 4, platformH, 'tread_plate');
  if (east)
    for (const n of [1, 2])
      slab(
        leverAlong,
        -3.25 + n * 0.5,
        top + n * 0.1,
        2.8,
        0.5,
        n * 0.2,
        'tread_plate',
      );
  slab(leverAlong + 1.7, 0, y + 1.2, 0.65, 3, 2.4, 'metal');
  if (key === 'tama') {
    panel(p(leverAlong + 1.35, 0, y + 1.5), size(0.04, 2.42, 1.08), '#151b23');
    const trace = (across, height, w, h, color, gain) =>
      level.displayPanels.push({
        position: p(leverAlong + 1.32, across, y + height),
        size: size(0.012, w, h),
        color,
        gain,
        grid: true,
        yaw: 0,
      });
    trace(0, 1.75, 1.8, 0.028, white, 0.32);
    for (const across of [-0.74, 0, 0.74]) {
      trace(across, 1.606, 0.028, 0.26, white, 0.32);
      trace(across, 1.414, 0.098, 0.098, amber, 0.52);
    }
  } else {
    panel(
      p(leverAlong + 1.34, 0, y + 1.45),
      size(0.06, 2.55, 1.1),
      color,
      true,
    );
  }
  slab(leverAlong + 1.7, 0, y + 2.87, 0.25, 3.85, 0.88, 'metal');
  placard(
    p(leverAlong + 1.55, 0, y + 2.87),
    'SZYNA GŁÓWNA ' + ['H-1', 'B-2', 'T-3'][i],
    white,
    east ? -Math.PI / 2 : dir === 1 ? Math.PI : 0,
  );
  slab(leverAlong + 1, 0, y + 0.55, 0.65, 1.2, 1.1, 'metal');
  if (i === 2) {
    block(v(0, 2.12, 40), v(5.3, 0.58, 0.25), 'metal');
    placard(v(0, 2.12, 39.84), 'TAMA ↓', green, Math.PI, 2.8, 0.52);
    level.lights.push({
      position: v(2, top + 2.4, 41),
      color: green,
      intensity: 3,
      range: 7,
      grid: false,
      groundGlow: false,
    });
  } else lamp(p(start + 1, 2, top + 2.4), green, false);
  board(
    p(start + 1, -3.5, top + 2.2),
    ['WYJŚCIE', 'WĘZEŁ ZBORNY'],
    east ? Math.PI / 2 : i === 1 ? Math.PI : 0,
  );
  objectives.push({
    id: key,
    kind: 'interact',
    label: 'Opuść szynę — ' + ['Huty', 'Bulwar', 'Tama'][i],
    parallel: true,
    group: 'podstacje',
    prop: 'lever',
    yaw: east ? Math.PI / 2 : dir < 0 ? Math.PI : 0,
    holdS: 2.5,
    position: p(leverAlong, 0, y),
    unlockAfter: [],
    disablesHazards: arcs,
  });
  encounter(
    key + '-patrol',
    approach,
    [p(23.5, 0, (top * 14) / 30), p(32.5, 0.6, (top * 23) / 30)],
    { assaulter: 1, gunner: 1, drone: 1 },
  );
  encounter(
    key + '-obstawa',
    hall,
    [p(center, -1, top), p(end - 6, 1, top), p(center + 1, 0, top)],
    [
      { gunner: 2, assaulter: 1 },
      { sniper: 2, hacker: 2, drone: 1 },
      { turret: 2, hacker: 1 },
    ][i],
  );
  if (i === 1)
    level.encounters.at(-1).deployment = {
      sniper: [p(start + 1.9, -10, top + 2.2), p(start + 1.9, 10, top + 2.2)],
    };
  encounter(key + '-elita', hall, [p(center - 1, 0, top)], { executor: 1 });
  level.objectiveAfter[key] = { kind: 'encounter', id: key + '-elita' };
}
for (let i = -5; i <= 5; i++) {
  const x = i * 7,
    h = 9 + Math.abs((i * 7) % 13),
    z = -82 - Math.abs(i % 3) * 5;
  block(v(x, h / 2 - 1, z), v(5, h, 4), 'facade');
  for (let band = 0; band < 3; band++)
    for (let col = -1; col <= 1; col++)
      panel(
        v(x + col * 1.4, h - 2 - band * 2, z + 2.03),
        v(0.9, 0.45, 0.1),
        white,
        true,
        band,
      );
  if (i % 3 === 0)
    panel(v(x, h - 8, z + 2.04), v(4, 0.42, 0.1), i % 2 ? violet : amber);
  block(v(x, 2, z + 2.05), v(0.12, 4, 0.12), 'metal');
  lamp(v(x, 4, z + 2.16), blue, true, (i + 5) % 3);
}
block(v(0, 20, -95), v(2.2, 44, 2), 'metal');
block(v(0, 45, -95), v(0.36, 6, 0.36), 'metal');
for (const [i, y] of [19, 26, 33, 40].entries()) {
  block(v(0, y, -95), v(3.7, 0.75, 3.4), 'metal');
  panel(v(0, y + 0.1, -93.26), v(3.52, 0.19, 0.09), '#e1e7ee', true, i % 3);
}
for (const [x, y] of [
  [-1.25, 44],
  [1.25, 44],
  [0, 48],
]) {
  block(
    v(x / 2, y - 0.36, -95),
    v(Math.max(0.22, Math.abs(x)), 0.23, 0.28),
    'metal',
  );
  level.displayPanels.push({
    position: v(x, y, -95),
    size: v(0.55, 0.55, 0.55),
    color: '#ff3024',
    grid: false,
    yaw: 0,
    beaconHz: 1,
  });
}
objectives.push(
  {
    id: 'kondensatory',
    kind: 'interact',
    label: 'Odepnij kondensatory',
    availableWhileGroup: { group: 'podstacje', count: 1 },
    prop: 'toolbox',
    position: v(4, 0, -4),
    parallel: true,
    optional: true,
    holdS: 2,
    unlockAfter: [],
  },
  {
    id: 'szyb',
    kind: 'exit',
    label: 'Zejdź szybem na Kamienną',
    position: v(-7, 0.21, 0),
    holdS: 1,
    unlockAfter: rails,
  },
);
level.objectiveOrder = objectives.map((o) => o.id);
level.objectivePositions = Object.fromEntries(
  objectives.map((o) => [o.id, o.position]),
);
for (let n = 0; n <= 3; n++)
  level.checkpoints.push({
    id: n ? 'szyna-' + n : 'start',
    position: level.playerSpawn,
    yawDeg: 0,
    zone: hub,
    ...(n ? { onSignal: 'group:podstacje:' + n } : {}),
  });
const scenario = readFileSync(
  'docs/fabula/misje/misja-17-przerwa-w-dostawie.md',
  'utf8',
);
function lines(start, end) {
  return [
    ...scenario
      .split(start)[1]
      .split(end)[0]
      .matchAll(/^\*\*(Mira|Bajt|Szron|Wolan):\*\* (.+)$/gm),
  ].map(([, speaker, text]) => ({
    speaker: speaker.toLowerCase(),
    text: text.trimEnd(),
  }));
}
const r = lines('### W trakcie misji', '### Po misji');
if (r.length !== 15) throw Error('Zmieniono układ radia M17.');
const radio = (trigger, a, b, extra = {}) => ({
  trigger,
  lines: r.slice(a, b),
  ...extra,
});
// Ponad murami i dachami nie da się wyskoczyć poza dzielnicę.
level.blocks.push(
  ...envelope(
    level.sections.map((s) => planOf(s.zone)),
    { from: 4, to: 14 },
  ),
);
files.set('levels/' + id, level);
files.set('missions/' + id, {
  id,
  level: id,
  number: 17,
  act: 3,
  sectorId: 'kurogane',
  title: 'Przerwa w dostawie',
  summary: 'Odetnij trzy podstacje zasilające osłony Masztu.',
  requires: ['m16-sala-monitorow'],
  layers: 4,
  enemies: [
    'assaulter',
    'gunner',
    'shielder',
    'sniper',
    'drone',
    'hacker',
    'turret',
    'executor',
  ],
  fixedNodes: [
    {
      layer: 4,
      type: 'combat',
      roomId: 'combatCorridor',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives,
  briefing: lines('### Odprawa', '### W trakcie'),
  debrief: lines('### Po misji', '## Nagrody'),
  radio: [
    radio('enterSection:wezel', 0, 1),
    radio('firstStation', 1, 2, { whileCountdown: false }),
    radio('group:podstacje:1', 2, 4),
    ...rails.map((key, i) =>
      radio('enterSection:' + key + '-podejscie', 4 + i * 2, 6 + i * 2, {
        whileCountdown: true,
        beforeObjective: key,
      }),
    ),
    radio('countdown:siec:120', 10, 11),
    radio(level.blackoutOn, 11, 15),
  ],
  hints: [
    {
      id: 'przerzut',
      trigger: 'enterSection:wezel',
      text: 'Zegar ruszy po opuszczeniu pierwszej szyny.',
    },
    {
      id: 'luki',
      trigger: 'group:podstacje:1',
      text: 'Na czynnych podstacjach iskrzą transformatory. Przechodź między wyładowaniami.',
    },
  ],
  countdown: {
    id: 'siec',
    label: 'Przeciążenie',
    startOn: 'group:podstacje:1',
    stopOn: level.blackoutOn,
    limitS: 390,
    warnAtS: [120, 60, 30, 10],
    onExpiry: { resetTo: 'start' },
    retryFromStart:
      'Sieć przełączyła obciążenie — grodzie transformatorów zamknięte.',
  },
  bonuses: [
    {
      id: 'kondensatory',
      kind: 'objectiveDone',
      objective: 'kondensatory',
      until: 'kondensatory',
      addsCountdownS: 20,
      countdown: 'siec',
      label: 'Odpięcie kondensatorów',
      reward: { data: 25 },
    },
    {
      id: 'zapas',
      kind: 'countdownRemaining',
      countdown: 'siec',
      minS: 60,
      label: 'Minuta zapasu',
      reward: { data: 30 },
    },
  ],
  rewards: { firstClear: { data: 120 } },
});
for (const s of level.sections)
  if (rails.includes(s.id)) s.radio = 'firstStation';
for (const [path, data] of files)
  writeFileSync(
    'src/data/' + path + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
console.log({
  sections: level.sections.length,
  blocks: level.blocks.length,
  lights: level.lights.length,
  panels: level.displayPanels.length,
});
