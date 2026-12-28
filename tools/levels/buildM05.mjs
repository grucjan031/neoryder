// Generator M05 „Adiutant”; uruchom: node tools/levels/buildM05.mjs.
// Domyślnie zapisuje sam poziom; `--data` dopisuje fale.
import { writeFileSync } from 'node:fs';
import { envelope } from './_envelope.mjs';
import { boundsOf, dresser, LEVEL_ONLY, groundDecals } from './_dress.mjs';
import { finisher } from './_finish.mjs';

const v = (x, y = 0, z = 0) => ({ x, y, z });
const block = (x, y, z, sx, sy, sz, material = 'metal', extra = {}) => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
  ...extra,
});
const zone = (x, length, width = 24, z = 0) => ({
  kind: 'box',
  position: v(x, 3, z),
  size: v(length, 12, width),
});
const objective = (id) => ({ kind: 'objective', id });
const encounter = (id) => ({ kind: 'encounter', id });
const AMBER = '#ffae1a',
  GREEN = '#6dff4a',
  WHITE = '#fff1d6',
  VIOLET = '#8a5cff',
  BLUE = '#3d7bff';
const HALF_PI = Math.PI / 2;
const level = {
  id: 'm05-adiutant',
  name: 'Huty — dachy i górne estakady',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'foundryRain',
  ambience: [
    { kind: 'wind', position: { x: 20, y: 3, z: -3 }, radiusM: 45 },
    { kind: 'generator', position: { x: 108, y: 2, z: 2 }, radiusM: 25 },
    { kind: 'steam', position: { x: 152, y: 2, z: -2 }, radiusM: 22 },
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
  allies: [],
  maxAlive: 12,
  staticBatching: true,
  objectiveOrder: ['estakada', 'suwnice', 'ladowisko', 'karta', 'exit'],
  objectivePositions: {
    estakada: v(92),
    suwnice: v(180),
    ladowisko: v(206),
    karta: v(240, 0, 0),
    exit: v(248, 0, -7),
  },
  objectiveAfter: { karta: encounter('oslona-ladowiska') },
  objectiveNpcs: [{ objective: 'karta', spawn: v(242, 0, 0), yawDeg: -90 }],
};
const D = dresser(level);
const { box, hull, put, stand, light, decal, against } = D;
const BRICK = 'kz_forge_floor';
const fx = (kind, x, y, z, rate) =>
  level.ambientFx.push({ kind, position: v(x, y, z), rate });
const sign = (texture, x, y, z, w, h, tint, extra = {}) =>
  level.signs.push({
    kind: 'neon',
    texture,
    position: v(x, y, z),
    size: { w, h },
    yaw: -HALF_PI,
    tint,
    ...extra,
  });
/** Strzałka na wysięgniku między dwoma słupkami. */
function arrowBoard(x, y, z, tint = GREEN) {
  sign('arrow', x - 0.09, y, z, 2.4, 1.2, tint);
  for (const s of [-1, 1])
    box(x + 0.02, (y + 0.8) / 2, z + s * 1.36, 0.12, y + 0.8, 0.12, 'metal');
  for (const dy of [-0.68, 0.74])
    box(x + 0.02, y + dy, z, 0.1, 0.08, 2.6, 'crane_paint');
}
const bay = (model, extra = {}) => {
  const { min, max } = boundsOf(model);
  const { scale = 1, back = 'metal', flush, proud, ...rest } = extra;
  return {
    w: (max[0] - min[0]) * scale + 0.04,
    h: max[1] * scale + 0.03,
    back,
    items: [{ model, scale, flush, proud }],
    ...rest,
  };
};
const SLAB = 'kz_wet_floor';
/** Dach: betonowy chodnik przy pomoście, dalej pola papy i płyt co osiem metrów. */
const roofFields = (x, s, outer) =>
  !outer
    ? SLAB
    : (Math.floor(x / 8) + (s > 0 ? 1 : 0)) % 2
      ? 'roof_tar'
      : 'overpass_concrete';
/** Pomost hutniczy: krata z łatami z blach i przęsłami gęstej siatki przy krawędzi. */
const deckFields = (x, s, outer) => {
  const i = Math.floor(x / 4) + (s > 0 ? 2 : 0);
  if (!outer) return i % 7 === 3 ? 'kz_patch_plate' : 'steel_grating';
  return [
    'kz_floor_mesh',
    'steel_grating',
    'kz_patch_plate',
    'steel_grating',
    'kz_floor_mesh',
  ][i % 5];
};
/** Podłoga z pomostem serwisowym w osi trasy (`lane` = jego szerokość): prowadzi wzrok do celu. */
function floor(from, to, width, material = roofFields, lane = 0, edge = 0) {
  const side = (width - lane) / 2 - edge;
  for (let x = from; x < to; x += 4) {
    const length = Math.min(4, to - x);
    const slab = (z, across, look) =>
      box(x + length / 2, -0.5, z, length, 1, across, look);
    // Płyta lądowiska jest z jaśniejszego betonu niż papa dachu i nie ma pomostu.
    const pad = width === 32 && x >= 208 && x < 232;
    if (!lane) slab(0, width, material);
    else if (pad) slab(0, lane + side * 2, SLAB);
    else {
      slab(0, lane, 'tread_plate');
      for (const s of [-1, 1])
        if (typeof material === 'string')
          slab((s * (lane + side)) / 2, side, material);
        else
          for (const outer of [0, 1])
            slab(
              s * (lane / 2 + side * (outer ? 0.75 : 0.25)),
              side / 2,
              material(x, s, outer),
            );
    }
    if (edge)
      for (const s of [-1, 1])
        slab(s * (width / 2 - edge / 2), edge, 'overpass_concrete');
  }
  if (lane)
    for (const s of [-1, 1])
      for (const [a, b] of width === 32
        ? [
            [from, 208],
            [232, to],
          ]
        : [[from, to]])
        D.line(a + 0.05, (s * lane) / 2, b - 0.05, (s * lane) / 2);
}
/** Ciemna szczelina dylatacji między polami posadzki. */
const joint = (x0, z0, x1, z1) =>
  decal(
    'floor_lane_line',
    (x0 + x1) / 2,
    (z0 + z1) / 2,
    Math.hypot(x1 - x0, z1 - z0),
    0.4,
    x0 === x1 ? HALF_PI : 0,
    0.85,
    { tint: '#1b2030' },
  );
/** Pas ostrzegawczy z powtarzanych plansz. */
function hazard(x0, z0, x1, z1, h = 0.5) {
  const len = Math.hypot(x1 - x0, z1 - z0),
    n = Math.max(1, Math.round(len / (h * 3)));
  const yaw = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : HALF_PI;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    decal(
      'floor_hazard',
      x0 + (x1 - x0) * k,
      z0 + (z1 - z0) * k,
      len / n,
      h,
      yaw,
      0.9,
    );
  }
}
/** Murek attyki z obróbką blacharską; `axis` to kierunek murka. */
function parapet(axis, at, from, to) {
  const mid = (from + to) / 2,
    len = to - from;
  const place = (y, h, th, material) =>
    axis === 'x'
      ? box(mid, y, at, len, h, th, material)
      : box(at, y, mid, th, h, len, material);
  place(0.41, 0.82, 0.4, 'overpass_concrete');
  place(0.86, 0.08, 0.5, 'metal');
}
function roof(from, to, width, material, lane = 2.4) {
  floor(from, to, width, material, lane, material ? 0 : width / 8);
  if (!material)
    for (let x = from + 8; x < to; x += 8)
      if (width !== 32 || x < 208 || x > 232)
        for (const s of [-1, 1])
          joint(x, (s * lane) / 2 + s * 0.12, x, s * (width / 2 - 0.45));
  // Hale poniżej poziomu gry podkreślają wysokość bez panoramy w osi trasy.
  box((from + to) / 2, -10, 0, to - from, 18, width, 'smog_soot_wall');
  for (const s of [-1, 1]) {
    parapet('x', s * (width / 2 - 0.2), from, to);
    // Światła przeszkodowe dla śmigłowców na narożnikach i co dwanaście metrów.
    for (let x = from + 4; x < to; x += 12) {
      light(x, 1.7, s * (width / 2 - 1), AMBER, 16, 12);
      box(x, 1.14, s * (width / 2 - 0.2), 0.14, 0.48, 0.14, 'metal');
      box(x, 1.5, s * (width / 2 - 0.2), 0.26, 0.24, 0.26, 'neon_amber');
      box(x, 1.65, s * (width / 2 - 0.2), 0.32, 0.06, 0.32, 'metal');
    }
  }
}
function section(id, name, from, to) {
  level.sections.push({ id, name, zone: zone((from + to) / 2, to - from, 32) });
}
const gate = (id, x, after, width, height, z, look) =>
  D.gate(
    id,
    block(x, height / 2, z, 0.6, height, width, 'hazard_stripes_worn'),
    after,
    look,
  );
/** Rząd jednakowych skrzydeł w poprzek trasy. */
const leaves = (model, x, z, count, scale) => {
  const { min, max } = boundsOf(model);
  const w = (max[0] - min[0]) * scale;
  return Array.from({ length: count }, (_, i) => ({
    model,
    position: v(x, 0, z + (i - (count - 1) / 2) * w),
    yaw: -HALF_PI,
    scale,
  }));
};
function ramp(from, to, y0, y1, z, width = 3) {
  const angle = Math.atan2(y1 - y0, to - from);
  const length = Math.hypot(to - from, y1 - y0);
  const plate = (dz, across, thickness, sink, material, walkable) =>
    box(
      (from + to) / 2 + Math.sin(angle) * sink,
      (y0 + y1) / 2 - Math.cos(angle) * sink,
      z + dz,
      length,
      thickness,
      across,
      material,
      { rotation: v(0, 0, angle), ...(walkable ? { walkable: true } : {}) },
    );
  plate(0, width, 0.4, 0.2, 'steel_grating', true);
  for (const s of [-1, 1])
    plate(s * (width / 2 + 0.03), 0.05, 0.42, 0.22, 'crane_paint', false);
}
/** Ukośnica kratownicy między dwoma punktami w płaszczyźnie o stałym `x`. */
function brace(x, y0, z0, y1, z1, th = 0.12) {
  box(
    x,
    (y0 + y1) / 2,
    (z0 + z1) / 2,
    th,
    th,
    Math.hypot(y1 - y0, z1 - z0),
    'metal',
    { rotation: v(-Math.atan2(y1 - y0, z1 - z0), 0, 0) },
  );
}
/** Portal z kratownicą nad trasą; słupy stoją przy krawędziach. */
function portal(x, half, y, lamps = []) {
  for (const s of [-1, 1]) {
    box(x, y / 2, s * half, 0.34, y, 0.34, 'metal');
    box(x, 0.6, s * half, 0.42, 1.2, 0.42, 'hazard_stripes_worn');
    brace(x, y - 1.5, s * half, y + 0.1, s * (half - 1.6));
  }
  for (const dy of [0, 0.9])
    box(x, y + dy, 0, 0.26, 0.2, half * 2 + 0.34, 'crane_paint');
  const n = Math.round(half);
  for (let i = 0; i < n; i++) {
    const z0 = -half + (i * half * 2) / n,
      z1 = z0 + (half * 2) / n;
    brace(
      x,
      y + (i % 2 ? 0.86 : 0.04),
      z0,
      y + (i % 2 ? 0.04 : 0.86),
      z1,
      0.09,
    );
  }
  for (const z of lamps) put('trm_highbay_short', x, y - 0.08, z);
}
/** Kadź na zawiesiu: ośmiokąt z dwóch brył, obręcze, żar i cięgna do belki. */
function ladle(x, y, z, size, hook) {
  const turned = { rotation: v(0, Math.PI / 4, 0) };
  box(x, y, z, size, size * 0.8, size, 'junk_rust_plate');
  box(x, y - 0.01, z, size, size * 0.8, size, 'junk_rust_plate', turned);
  for (const dy of [-0.22, 0.3]) {
    box(x, y + dy * size, z, size * 1.05, size * 0.09, size * 1.05, 'metal');
    box(
      x,
      y + dy * size - 0.006,
      z,
      size * 1.05,
      size * 0.09,
      size * 1.05,
      'metal',
      turned,
    );
  }
  box(x, y + size * 0.41, z, size * 0.78, 0.04, size * 0.78, 'neon_amber');
  box(
    x,
    y + size * 0.405,
    z,
    size * 0.78,
    0.04,
    size * 0.78,
    'neon_amber',
    turned,
  );
  for (const s of [-1, 1])
    box(
      x,
      y + size * 0.62,
      z + s * size * 0.62,
      size * 0.12,
      size * 0.9,
      size * 0.08,
      'metal',
    );
  box(
    x,
    y + size * 1.08,
    z,
    size * 0.16,
    size * 0.14,
    size * 1.4,
    'crane_paint',
  );
  box(
    x,
    (y + size * 1.15 + hook) / 2,
    z,
    0.1,
    hook - y - size * 1.15,
    0.1,
    'metal',
  );
}
/** Sąsiednia hala za attyką: dach pilasty albo ściana z oknami, poza zasięgiem gracza. */
function neighbour(x0, x1, s, near, depth, top) {
  const z = s * (near + depth / 2),
    len = x1 - x0;
  box((x0 + x1) / 2, (top - 19) / 2, z, len, top + 19, depth, 'smog_soot_wall');
  box((x0 + x1) / 2, top + 0.1, z, len + 0.4, 0.3, depth + 0.4, 'metal');
  const f = D.frame({ face: s * near, into: -s });
  if (top > 1) {
    for (let x = x0 + 3; x < x1 - 1; x += 4.6)
      f.mount(
        D.next(['kz_window_amber', 'kz_window_dark', 'kz_window_amber']),
        x,
        top - 3,
        0,
        1.7,
      );
    f.slab(x0, x1, top - 4, top - 3.7, 0.2, 0, 'trim');
  }
  const teeth = Math.max(2, Math.round(len / 7)),
    pitch = len / teeth;
  for (let i = 0; i < teeth; i++) {
    const x = x0 + i * pitch;
    const angle = Math.atan2(-2.2, pitch);
    box(
      x + pitch / 2,
      top + 1.3,
      z,
      Math.hypot(pitch, 2.2),
      0.2,
      depth - 0.4,
      'corrugated',
      { rotation: v(0, 0, angle) },
    );
    box(x + 0.12, top + 1.25, z, 0.2, 2.3, depth - 0.5, 'run1_wall_sheet');
    for (let w = -depth / 2 + 1.6; w < depth / 2 - 1; w += 2.7)
      put('kz_window_amber', x, top + 0.45, z + w, -HALF_PI, 1.45);
  }
}
const NORTH = (half) => ({ face: -half + 0.4, into: 1 }),
  SOUTH = (half) => ({ face: half - 0.4, into: -1 });

// ---------- 1. Dach walcowni (x 0–40, szer. 20): wyjście z szybu, zadaszenie, centrale i zbiornik.
section('dachy', 'Dach walcowni', 0, 40);
roof(0, 40, 20);
hull(-0.5, 2.5, 0, 1, 5, 20);
{
  const f = D.wall({
    axis: 'z',
    face: 0,
    into: 1,
    from: -10,
    to: 10,
    top: 5,
    collision: false,
    depth: 0.6,
    behind: 0.4,
    pier: BRICK,
    upper: BRICK,
    bays: [
      bay('run32_ext_louvre'),
      bay('run32_ext_pipes'),
      bay('bw_elevator_shaft_door', { scale: 1.1, flush: true }),
      bay('run32_ext_louvre'),
    ],
  });
  f.slab(-10, 10, 4.85, 5.12, 0.2, -1.1, 'metal');
  f.sign('neon', 'mis_sign_walcownia', 6.6, 4.35, 2.9, 1.09, WHITE, 0.16);
}
box(8, 4.5, 0, 16, 1, 8, 'corrugated');
for (const s of [-1, 1]) box(8, 4.5, s * 4.05, 16.1, 0.5, 0.1, 'crane_paint');
box(16.05, 4.5, 0, 0.1, 0.5, 8.2, 'crane_paint');
level.rainShelters.push({ position: v(8, 2, 0), size: v(16, 4, 8) });
for (const x of [2, 8.5, 15]) {
  box(x, 3.86, 0, 0.2, 0.28, 7.8, 'metal');
  for (const s of [-1, 1]) {
    box(x, 1.95, s * 3.8, 0.2, 3.9, 0.2, 'metal');
    box(x, 0.35, s * 3.8, 0.28, 0.7, 0.28, 'hazard_stripes_worn');
    brace(x, 2.9, s * 3.8, 3.85, s * 2.8);
  }
}
for (const x of [4, 12]) {
  put('wh_ceiling_lamp', x, 3.55, 0, HALF_PI);
  light(x, 3.3, 0, WHITE, 26, 13);
}
for (const [x, z, fan] of [
  [22, -5, 1],
  [30, 5, -1],
]) {
  hull(x, 1, z, 5, 2, 3);
  box(x, 0.15, z, 4.9, 0.3, 2.9, 'overpass_concrete');
  put('city_roof_hvac_unit', x, 0.3, z, 0, 1.15);
  put('kz_breaker', x + 1.4, 0.7, z + fan * 1.2, fan > 0 ? 0 : Math.PI, 0.7);
  put('city_vent_grate', x + 3.4, 0, z);
  fx('steam', x + 3.4, 0.1, z, 5);
}
stand('city_roof_water_tank', 20, 7.4);
stand('city_satellite_cluster', 34.5, -8.2);
stand('roof_chimney_stack', 11, -8.4);
stand('roof_chimney_stack', 27, 8.8);
stand('city_antenna', 36.6, 8.6, 0.4);
stand('kz_skylight', 12.6, 7);
stand('kz_skylight', 28.6, -7.4);
light(12.6, 1.8, 7, BLUE, 9, 8);
light(28.6, 1.8, -7.4, BLUE, 9, 8);
against('city_generator', NORTH(10), 4.2);
against('kz_barrels', SOUTH(10), 5);
against('trm_pallet_wrapped', NORTH(10), 16.6);
arrowBoard(36, 2.9, -4);
decal('puddle1', 19, 1.4, 4, 2.4, 0.3, 0.85);
decal('puddle2', 32, -2.6, 3.4, 2.2, 1.1, 0.8);
decal('puddle1', 25.5, 7, 3, 1.8, 0.8, 0.7);
decal('crack_floor', 16.8, -4, 2.6, 2.6, 0.5, 0.6);
decal('run32_steps', 9, 1.8, 2.4, 1.2, -HALF_PI, 0.5);
decal('oil_stain', 24, 3, 2.2, 2.2, 0.2, 0.5);
// Reflektory dachu przy attykach, wpusty deszczowe i wymalowane strefy obsługi central.
for (const [x, s] of [
  [18.4, -1],
  [32, 1],
]) {
  stand('city_street_lamp', x, s * 9, s > 0 ? 0 : Math.PI, { height: 3 });
  light(x, 3.9, s * 7.4, WHITE, 40, 18);
}
D.outline(22, -5, 6.2, 4.2);
D.outline(30, 5, 6.2, 4.2);
for (const [x, z] of [
  [14, 9],
  [24, -9],
  [35.6, 6.4],
])
  decal('res_drain_stain', x, z, 1.5, 1.5, 0, 0.9);
decal('floor_arrow', 20, 0, 1.6, 2.2, -HALF_PI, 0.7);
decal('floor_arrow', 33, 0, 1.6, 2.2, -HALF_PI, 0.7);
decal('floor_pallet_bay', 16.6, -7.6, 3, 2.4, 0, 0.7);
decal('tire_marks', 34, 4.2, 5, 2, 0.2, 0.55);
parapet('z', 39.8, -10, -8);
parapet('z', 39.8, 8, 10);

// ---------- 2. Estakada załadunkowa (x 40–96, szer. 16): kratownice, rury, gródź i dwa obejścia.
section('estakada', 'Estakada załadunkowa', 40, 96);
floor(40, 96, 16, deckFields, 3);
for (const s of [-1, 1]) {
  box(68, 0.41, s * 7.8, 56, 0.82, 0.14, 'corrugated');
  box(68, 0.86, s * 7.8, 56, 0.08, 0.3, 'crane_paint');
  D.line(40.2, s * 7.4, 95.8, s * 7.4);
  for (let x = 42; x < 96; x += 4)
    box(x, 0.42, s * 7.8, 0.12, 0.84, 0.3, 'metal');
  for (const x of [44, 60, 80, 92])
    box(x, -9.05, s * 6, 1.2, 18, 1.2, 'overpass_concrete');
  // Rurociąg technologiczny na własnej estakadzie obok trasy.
  for (const x of [47, 59, 71, 83]) put('power_pipe_rack', x, -4.6, s * 11.6);
}
for (const x of [44, 60, 80, 92]) {
  portal(x, 7.55, 7.4, [-4.4, 4.4]);
  for (const z of [-4.4, 4.4]) light(x, 5.9, z, WHITE, 46, 19);
}
// Główna gródź po tylnej straży; skrót pod boczną roletą działa bez walki.
gate('grodz-estakada', 70, encounter('tylna-straz'), 4, 4, 0, {
  open: 'roll',
  models: leaves('kz_gate_shutter', 70, 0, 1, 0.885),
});
hull(70, 2.5, 5, 0.8, 5, 6);
hull(70, 2.5, -3.5, 0.8, 5, 3);
box(70, 4.75, 0, 0.8, 0.5, 4, 'hazard_stripes_worn');
for (const into of [-1, 1]) {
  const at = {
    axis: 'z',
    face: 70 + into * 0.4,
    into,
    top: 5,
    depth: 0.3,
    behind: 0.1,
    collision: false,
    pier: 'overpass_concrete',
    upper: 'corrugated',
    pierMin: 0.25,
  };
  D.wall({
    ...at,
    from: 2,
    to: 8,
    bays: [
      bay('run32_ext_pipes', { scale: 0.85 }),
      bay('run32_ext_louvre', { scale: 0.85 }),
    ],
  });
  const f = D.wall({
    ...at,
    from: -5,
    to: -2,
    bays: [bay('run32_ext_louvre', { scale: 0.8 })],
  });
  // Uniesiona roleta serwisowa: prześwit 1,15 m.
  f.mount('kz_gate_shutter', -6.5, 1.3, 0.16, 0.62);
  f.slab(-8, -5, 1.15, 1.36, 0.04, 0, 'hazard_stripes_worn');
  f.slab(-8, 8, 4.86, 5.02, 0.12, 0, 'metal');
  f.mount('trm_led_bar_green', -6.5, 4.75, 0.22, 0.6);
}
box(70, 3.075, -6.5, 0.8, 3.85, 3, 'corrugated'); // prześwit 1,15 m
sign('arrow', 69.2, 4.0, -3.5, 1.7, 0.85, GREEN, { yaw: -HALF_PI });
light(68.6, 1.8, -6.5, GREEN, 7, 9);
decal('floor_hazard', 68.4, -6.5, 2.8, 1, HALF_PI, 0.9);
put('trm_led_bar_amber', 69.4, 4.72, 0, -HALF_PI, 0.9);
light(68, 4, 0, AMBER, 14, 10);
// Górne obejście na kanałach wentylacyjnych: skok na 1,6 m, drugi na 3,2 m.
for (const [x, h] of [
  [58, 1.6],
  [63, 3.2],
]) {
  box(x, h / 2, 5.5, 3.9, h - 0.1, 2.9, 'roof_hvac_metal');
  box(x, h - 0.05, 5.5, 4, 0.1, 3, 'tread_plate');
  box(x, 0.1, 5.5, 4.04, 0.2, 3.04, 'metal');
  for (const s of [-1, 1])
    box(x, h - 0.1, 5.5 + s * 1.5, 4.02, 0.18, 0.05, 'crane_paint');
  put('kz_wall_fan', x, h - 1.55, 4.04, Math.PI, 0.75);
}
put('kz_pipe_manifold', 63, 0.1, 4.05, Math.PI, 0.45);
box(70, 5.2, 5.5, 10, 0.4, 3, 'steel_grating', { walkable: true });
for (const s of [-1, 1])
  box(70, 5.2, 5.5 + s * 1.53, 10, 0.4, 0.05, 'crane_paint');
box(66.4, 2.5, 6.8, 0.2, 5, 0.2, 'metal');
box(74.4, 2.5, 6.8, 0.2, 5, 0.2, 'metal');
ramp(75, 84, 5.4, 0, 5.5);
stand('city_generator', 52, 6.6, Math.PI);
stand('trm_pallet_wrapped_b', 47, -6.6);
stand('brk_gas_rack', 54.5, -7.1);
stand('kz_barrels', 86.5, -6.8);
stand('trm_pallet_wrapped', 89, 6.7);
stand('run32_drums', 75, -6.6);
put('city_vent_grate', 77, 0, -2.6);
fx('steam', 77, 0.05, -2.6, 5);
fx('sparks', 63, 3.4, 6.6, 0.5);
decal('oil_stain', 57, -3, 2.4, 2.4, 0.6, 0.6);
decal('puddle2', 49, 3, 3, 2, 0.9, 0.8);
decal('tire_marks', 84, -2.4, 5, 2, 0.1, 0.6);
decal('floor_hazard', 66.8, 0, 4, 1.2, HALF_PI, 0.9);
decal('floor_arrow', 74.5, 0, 2, 2.4, -HALF_PI, 0.6);
// Pola odkładcze i kierunek ruchu wózków.
for (const [x, z] of [
  [47, -5.6],
  [52, 5.4],
  [89, 5.6],
  [75, -5.4],
])
  decal('floor_pallet_bay', x, z, 3.6, 2.8, 0, 0.75);
for (const x of [44, 56, 82, 90]) decal('run32_lane', x, 0, 4.4, 2.7, 0, 0.75);
for (const x of [60, 80, 92])
  for (const s of [-1, 1]) hazard(x - 1.6, s * 6.9, x + 1.6, s * 6.9, 0.4);
decal('oil_stain', 87, 3.4, 2.6, 2.2, 1.4, 0.55);
decal('puddle1', 82.5, -5, 3.6, 2.2, 0.5, 0.8);
// Brama maszynowni: trzy rolety pod wspólnym nadprożem.
gate('gate-estakada', 96, objective('estakada'), 16, 7, 0, {
  open: 'roll',
  models: leaves('kz_gate_shutter', 96, 0, 3, 1.182),
});
box(95.72, 6.5, 0, 0.3, 1, 17, 'brk_hall_panel');
for (const y of [6.02, 7.04]) box(95.68, y, 0, 0.42, 0.14, 17.1, 'crane_paint');
sign('mis_sign_maszynownia', 95.44, 8.3, 0, 5.4, 2.03, WHITE);
for (const s of [-1, 1]) {
  box(95.7, 8.3, s * 2.8, 0.16, 2.5, 0.16, 'metal');
  box(95.5, 3, s * 8.35, 0.5, 6, 0.7, 'hazard_stripes_worn');
  parapet('z', 96.2, s * 9.25 - 0.75, s * 9.25 + 0.75);
  put('trm_led_bar_amber', 95.4, 5.95, s * 4, -HALF_PI, 1);
  light(94, 4.6, s * 4, AMBER, 18, 12);
}

// ---------- 3. Maszynownia windy dachowej (x 96–120): wciągarki, koła linowe, szafy.
section('maszynownia', 'Maszynownia windy dachowej', 96, 120);
roof(96, 120, 20, 'turbine_hall_floor', 3);
const plant = [
  bay('kz_pipe_manifold', { proud: 0.1 }),
  bay('fus_wall_power_busbar', { proud: 0.1 }),
  bay('kz_tool_wall', { flush: true }),
  bay('run32_wall_dirty_fusebox'),
  bay('run8_wall_coolant', { proud: 0.1 }),
];
for (const s of [-1, 1]) {
  const f = D.wall({
    face: s * 7.5,
    into: -s,
    from: 96,
    to: 120,
    top: 6,
    thickness: 1,
    depth: 0.6,
    behind: 0.4,
    pier: 'kz_block_wall',
    upper: 'corrugated',
    group: 2,
    bays: s < 0 ? plant : [...plant].reverse(),
  });
  f.slab(96, 120, 0, 0.16, 0.04, 0, 'crane_paint');
  for (let x = 98; x < 120; x += 4) f.mount('kz_cable_tray', x, 4.6, 0);
  hull(108, 1.1, s * 5, 4, 2.2, 2);
  put('kz_turbine', 108, 0.1, s * 5, s > 0 ? Math.PI : 0, 0.86);
  box(108, 0.06, s * 5, 4, 0.12, 2, 'metal');
  D.outline(108, s * 5, 4.8, 2.6);
  // Koło linowe z cięgnami do bębna.
  put('run30_drum', 108, 4.4, s * 5, 0, 1.9);
  box(108, 5.5, s * 5, 0.24, 1.1, 0.5, 'metal');
  for (const d of [-1, 1])
    box(108 + d * 0.92, 3.4, s * 5, 0.05, 2.2, 0.05, 'metal');
  light(108, 3.3, s * 3.2, AMBER, 20, 11);
  for (const x of [101, 115]) {
    D.frame({ face: s * 7.5, into: -s }).mount(
      'trm_led_bar_amber',
      x,
      5.5,
      0.2,
      0.7,
    );
    light(x, 4.6, s * 6, WHITE, 18, 10);
  }
}
box(108, 6.5, 0, 24, 1, 17, 'corrugated');
level.rainShelters.push({ position: v(108, 3, 0), size: v(24, 6, 16) });
for (const x of [102, 114]) box(x, 5.8, 0, 0.3, 0.4, 15, 'metal');
for (const x of [100, 108, 116]) {
  put('wh_ceiling_lamp', x, 5.5, 0, HALF_PI);
  light(x, 4.9, 0, WHITE, 46, 17);
}
for (const [x, s] of [
  [103, -1],
  [113, 1],
]) {
  D.frame({ face: s * 7.5, into: -s }).mount(
    'trm_led_bar_green',
    x,
    4.4,
    0.2,
    0.7,
  );
  light(x, 3.9, s * 6.7, GREEN, 10, 9);
}
against('run32_shoebench', { face: -7.5, into: 1 }, 100);
against('kz_barrels', { face: 7.5, into: -1 }, 117.4);
sign('arrow', 116, 4.5, -4, 2, 1, GREEN);
for (const s of [-1, 1]) box(116.1, 5.5, -4 + s * 0.8, 0.05, 1, 0.05, 'metal');
decal('oil_stain', 104.5, 2.2, 2.2, 2.2, 0.3, 0.6);
decal('oil_stain', 111, -3, 2, 2, 1, 0.55);
decal('floor_arrow', 117.6, 0, 2, 2.4, -HALF_PI, 0.6);
fx('steam', 112, 0.1, 6.6, 3);
for (const s of [-1, 1]) {
  parapet('z', 119.8, s * 9.25 - 0.75, s * 9.25 + 0.75);
  box(119.86, 3, s * 8, 0.32, 6, 1.06, 'kz_block_wall');
}

// ---------- 4. Węzeł suwnic nad odlewnią (x 120–184): przęsła, belki i kadź nad żarem.
section('suwnice', 'Węzeł suwnic nad odlewnią', 120, 184);
// Dolny szlak z tarczownikami jest ciągły. Górne belki mają dwie luki do dasha.
for (const [from, to] of [
  [120, 132],
  [141, 151],
  [159, 184],
]) {
  floor(from, to, 16, deckFields, 2.6);
  for (const s of [-1, 1]) {
    D.line(from + 0.1, s * 7.8, to - 0.1, s * 7.8);
    box((from + to) / 2, -0.5, s * 8.04, to - from, 0.9, 0.06, 'crane_paint');
  }
}
// Krawędzie nad przepaścią oznaczone pasami, szlak płytami ryflowanymi.
for (const x of [131.8, 141.2, 150.8, 159.2])
  for (const s of [-1, 1]) hazard(x, s * 2.1, x, s * 7.7);
for (const [from, to] of [
  [132, 141],
  [151, 159],
]) {
  floor(from, to, 4, 'steel_grating', 2.6);
  for (const s of [-1, 1]) {
    hazard(from, s * 1.68, to, s * 1.68);
    box((from + to) / 2, -0.7, s * 2.03, to - from, 0.5, 0.06, 'crane_paint');
  }
}
for (const x of [124, 145, 164, 180]) {
  for (const s of [-1, 1]) {
    box(x, -6, s * 7, 1, 24, 1, 'metal');
    box(x, 0.8, s * 7, 1.08, 1.6, 1.08, 'hazard_stripes_worn');
    for (const y of [1.65, 3.6, 5.6])
      box(x, y, s * 7, 1.12, 0.16, 1.12, 'crane_paint');
    brace(x, 4.2, s * 6.6, 6, s * 4.4, 0.24);
    put('trm_highbay_short', x, 6, s * 4.2);
    light(x, 4.8, s * 4.6, AMBER, 26, 18);
  }
  box(x, 6.5, 0, 0.7, 0.8, 16, 'crane_paint');
  for (const y of [6.06, 6.94]) box(x, y, 0, 1.2, 0.12, 16, 'metal');
  put('city_pipe_run', x, -4, 10);
}
// Tory suwnicy, most i kadź zawieszona nad luką.
for (const s of [-1, 1]) {
  box(152, 7.2, s * 7, 62, 0.4, 0.5, 'crane_paint');
  box(152, 7.46, s * 7, 62, 0.12, 0.16, 'metal');
}
put('kz_gantry_crane', 136.5, 7.5, 0, HALF_PI);
put('kz_gantry_crane', 171, 7.5, 0, HALF_PI);
ladle(136.5, 5.2, 5.6, 1.9, 7.6);
ladle(155, 5.5, 5.6, 1.6, 7.6);
box(155, 7.7, 0, 1, 0.5, 14, 'crane_paint');
light(136.5, 4, 5, AMBER, 26, 15, {
  flicker: { pattern: 'pulse', strength: 0.25, periodS: 2.6 },
});
light(155, 4, 5, AMBER, 20, 13);
// Łuna odlewni pod przęsłami.
for (const [x, z] of [
  [136.5, 5.4],
  [136.5, -5.4],
  [155, 5.4],
  [155, -5.4],
]) {
  level.decals.push({
    texture: 'light_pool',
    position: v(x, -15, z),
    size: { w: 13, h: 12 },
    surface: 'floor',
    yaw: 0,
    tint: AMBER,
  });
  light(x, -4.5, z, AMBER, 34, 14);
  fx('steam', x, -5, z, 5);
}
fx('sparks', 136.5, 4.6, 5.6, 0.7);
ramp(121, 128, 0, 3.2, -5.5);
for (const [from, to] of [
  [128, 132],
  [141, 151],
  [159, 170],
]) {
  const mid = (from + to) / 2,
    len = to - from;
  box(mid, 3, -5.5, len, 0.4, 2.5, 'steel_grating', { walkable: true });
  for (const s of [-1, 1])
    box(mid, 2.98, -5.5 + s * 1.28, len, 0.42, 0.06, 'crane_paint');
  for (const x of [from + 0.6, to - 0.6]) {
    box(x, 1.4, -5.5, 0.24, 2.8, 0.24, 'metal');
    box(x, 2.7, -5.5, 0.3, 0.2, 2.3, 'metal');
  }
  // Skraj belki przed luką.
  for (const x of [from, to])
    if (![128, 170].includes(x))
      box(
        x + (x === from ? -0.03 : 0.03),
        3,
        -5.5,
        0.06,
        0.4,
        2.5,
        'hazard_stripes_worn',
      );
}
ramp(170, 180, 3.2, 0, -5.5);
gate('grodz-suwnice', 148, encounter('tarcze-suwnic'), 4, 2.5, 0, {
  open: 'sink',
  models: leaves('run32_gate', 148, 0, 2, 0.905),
});
for (const s of [-1, 1]) {
  box(148, 1.3, s * 2.14, 0.4, 2.6, 0.26, 'hazard_stripes_worn');
  box(148, 2.7, s * 2.14, 0.3, 0.2, 0.3, 'neon_amber');
  light(147, 2.4, s * 2.1, AMBER, 8, 7);
}
sign('arrow', 123.3, 6.5, -5.5, 1.9, 0.95, AMBER);
sign('mis_sign_suwnice', 123.3, 8.2, 0, 4.4, 1.65, WHITE);
for (const s of [-1, 1]) box(123.5, 8, s * 2.3, 0.14, 2.1, 0.14, 'metal');
sign('arrow', 179.3, 6.5, 2, 1.9, 0.95, GREEN);
stand('trm_pallet_wrapped', 143, 6.6);
stand('kz_barrels', 161.4, 6.8);
stand('run32_drums', 172, 6.6);
stand('trm_pallet_wrapped_b', 177, 6.7);
stand('city_generator', 129.6, 6.8, Math.PI);
decal('oil_stain', 146, 4, 2.2, 2.2, 0.4, 0.55);
decal('puddle1', 166, 2, 4, 2.4, 0.7, 0.8);
decal('puddle2', 176, -2.4, 3, 2, 0.2, 0.8);
decal('oil_stain', 126, 3, 2.4, 2.4, 1.1, 0.55);
for (const [x, z] of [
  [143, 5.6],
  [172, 5.4],
  [178, 5.4],
])
  decal('floor_pallet_bay', x, z, 3.4, 2.8, 0, 0.75);
for (const x of [126, 145, 163, 175])
  decal('run32_lane', x, 0, 4.4, 2.4, 0, 0.75);
// Krata lądowiska: ażurowe skrzydła między słupami, nad nimi tablica.
gate('gate-suwnice', 184, objective('suwnice'), 16, 7, 0, {
  open: 'sink',
  models: leaves('run32_gate', 184, 0, 3, 2.42),
});
for (const s of [-1, 1]) {
  box(184, 3.7, s * 8.3, 0.7, 7.4, 0.6, 'brk_hall_panel');
  box(184, 0.6, s * 8.3, 0.78, 1.2, 0.68, 'hazard_stripes_worn');
  parapet('z', 184.2, s * 12.3 - 3.7, s * 12.3 + 3.7);
  put('trm_led_bar_amber', 183.6, 6.72, s * 4, -HALF_PI, 1);
  light(182.4, 5, s * 4, AMBER, 18, 12);
}
box(184, 7.1, 0, 0.6, 0.6, 17.2, 'crane_paint');
box(184, 7.46, 0, 0.7, 0.12, 17.3, 'metal');
sign('mis_sign_ladowisko', 183.6, 8.6, 0, 4.9, 1.84, WHITE);
for (const s of [-1, 1]) box(183.8, 8.4, s * 2.55, 0.14, 2.2, 0.14, 'metal');

// ---------- 5. Lądowisko sektorowe (x 184–254, szer. 32): płyta, kominy, gzymsy i szyb ewakuacyjny.
section('ladowisko', 'Lądowisko sektorowe', 184, 254);
roof(184, 254, 32);
for (const [i, [x, z]] of [
  [192, -5],
  [202, 6],
  [216, -6],
  [224, 6],
].entries()) {
  // Komin wentylacyjny: cokół, trzon z cegły, żaluzja i czapa; wysokość osłony bez zmian.
  hull(x, 1.4, z, 3, 2.8, 3);
  box(x, 0.2, z, 3, 0.4, 3, 'overpass_concrete');
  box(x, 1.1, z, 2.8, 1.4, 2.8, i % 2 ? 'kz_block_wall' : BRICK);
  box(x, 1.86, z, 2.96, 0.14, 2.96, 'metal');
  box(x, 2.2, z, 2.4, 0.6, 2.4, 'facade');
  for (const y of [2.05, 2.22, 2.39]) box(x, y, z, 2.7, 0.05, 2.7, 'metal');
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      box(x + dx * 1.3, 2.2, z + dz * 1.3, 0.14, 0.6, 0.14, 'metal');
  box(x, 2.65, z, 3, 0.3, 3, 'metal');
  box(x, 2.72, z, 3.06, 0.08, 3.06, 'crane_paint');
  put('kz_breaker', x - 1.42, 0.7, z, -HALF_PI, 0.75);
  put('kz_hose_reel', x, 0.65, z - 1.42, Math.PI, 0.75);
  put('city_vent_grate', x, 2.8, z);
  fx('steam', x, 3, z, 4);
}
// Gzymsy nad lądowiskiem; wejścia rampami również dla ruchu gracza.
for (const s of [-1, 1]) {
  box(220, 3.75, s * 12, 20, 0.5, 4, 'overpass_concrete', { walkable: true });
  for (const d of [-1, 1]) {
    box(220, 3.8, s * 12 + d * 2.03, 20, 0.3, 0.06, 'hazard_stripes_worn');
    for (const x of [211, 217.2, 222.8, 229]) {
      box(x, 1.75, s * 12 + d * 1.7, 0.3, 3.5, 0.3, 'metal');
      box(x, 0.4, s * 12 + d * 1.7, 0.4, 0.8, 0.4, 'hazard_stripes_worn');
    }
  }
  for (const x of [211, 217.2, 222.8, 229]) {
    box(x, 3.4, s * 12, 0.26, 0.22, 3.9, 'metal');
    for (const d of [-1, 1])
      brace(x, 2.5, s * 12 + d * 1.7, 3.4, s * 12 + d * 0.8);
  }
  ramp(200, 210, 0, 4, s * 12, 4);
  ramp(230, 240, 4, 0, s * 12, 4);
  for (const x of [214.1, 225.9]) {
    put('wh_ceiling_lamp', x, 3.06, s * 12, 0);
    light(x, 2.8, s * 11.6, WHITE, 13, 9);
  }
  put('dol_mast', 220, 0, s * 14.9, s > 0 ? Math.PI : 0, 1.2);
  hull(220, 3, s * 14.9, 0.6, 6, 0.6);
  light(220, 5.7, s * 11, WHITE, 48, 24);
}
// Płyta lądowiska: koło, H i narożniki — ciepła biel i bursztyn, bez zarezerwowanych barw.
decal('mis_ladowisko', 220, 0, 17.6, 17.6, -HALF_PI, 0.95);
// Granica płyty, pola podejścia i strefy wokół kominów: duży dach czyta się jak czynne lądowisko.
for (const x of [208.3, 231.7])
  for (const s of [-1, 1]) hazard(x, s * 1.6, x, s * 9.6, 0.6);
for (const [x, z] of [
  [192, -5],
  [202, 6],
  [216, -6],
  [224, 6],
])
  D.outline(x, z, 4.4, 4.4);
for (const x of [190, 199, 237, 243])
  decal('run32_lane', x, 0, 4.4, 2.2, 0, 0.75);
for (const [x, z, yaw] of [
  [188, -12.6, 0],
  [198, 13, 0],
  [250, 11, HALF_PI],
  [243, -13, 0],
  [250.8, -12.4, 0],
])
  decal('floor_pallet_bay', x, z, 4.2, 3.4, yaw, 0.75);
for (const [x, z] of [
  [195, 9.6],
  [204, -9.6],
  [211, 8.6],
  [234, 9.4],
  [240, -11],
])
  decal('res_drain_stain', x, z, 1.7, 1.7, 0, 0.9);
decal('floor_stop', 206.4, 0, 3, 1, -HALF_PI, 0.9);
decal('tire_marks', 190, 5, 7, 2.6, 0.5, 0.6);
decal('tire_marks', 240, 7.4, 7, 2.6, -0.4, 0.6);
decal('crack_floor', 213, -3.4, 2.8, 2.8, 0.4, 0.6);
decal('crack_floor', 227.4, 2.4, 2.4, 2.4, 1.9, 0.6);
// Reflektory płyty i światła krawędziowe w obudowach.
for (let i = 0; i < 12; i++) {
  const a = ((i + 0.5) / 12) * Math.PI * 2;
  put(
    'trm_led_bar_amber',
    220 + Math.cos(a) * 9,
    0.05,
    Math.sin(a) * 9,
    HALF_PI - a,
    0.2,
  );
}
for (const [x, z] of [
  [209, -9.4],
  [209, 9.4],
  [231, -9.4],
  [231, 9.4],
]) {
  stand('wh_task_lamp', x, z, x < 220 ? 0 : Math.PI);
  light(x + (x < 220 ? 1.6 : -1.6), 3, z * 0.85, WHITE, 42, 17);
}
for (const s of [-1, 1]) D.line(242, -7 + s * 1.3, 253.4, -7 + s * 1.3);
level.signs.push({
  kind: 'holo',
  texture: 'holo_kurogane',
  position: v(246, 7, 14),
  size: { w: 8, h: 4 },
  yaw: Math.PI,
  tint: BLUE,
});
light(246, 5, -13, VIOLET, 18, 16);
light(246, 5, 13, BLUE, 16, 15);
light(248.5, 4.4, -2, WHITE, 38, 16);
light(248.5, 4.4, 6, WHITE, 38, 16);
// Reling poddania i oznaczona droga do szybu ewakuacyjnego.
hull(244, 0.6, 1.5, 5, 1.2, 0.2);
for (const d of [-1.25, 1.25])
  put('fus_catwalk_railing', 244 + d, 0, 1.5, 0, 0.625);
for (const y of [0.98, 1.16]) box(244, y, 1.5, 5, 0.07, 0.09, 'crane_paint');
for (const x of [241.55, 244, 246.45])
  box(x, 0.59, 1.5, 0.1, 1.18, 0.12, 'metal');
arrowBoard(245, 2.8, -3.4);
light(248, 3, -7, GREEN, 14, 10);
hull(254.5, 3, 0, 1, 6, 32);
{
  const f = D.wall({
    axis: 'z',
    face: 254,
    into: -1,
    from: -16,
    to: 16,
    top: 6,
    collision: false,
    depth: 0.6,
    behind: 0.4,
    pier: 'overpass_concrete',
    upper: 'corrugated',
    group: 2,
    clear: [[-9.2, -4.8]],
    bays: [
      bay('run32_ext_louvre'),
      bay('run32_ext_pipes'),
      bay('kz_gate_shutter', { flush: true, scale: 0.85 }),
      bay('run32_ext_pipes'),
    ],
  });
  f.slab(-16, 16, 5.86, 6.12, 0.2, -1.1, 'metal');
  f.mount('off_elevator_shaft_door', -7, 0, 0.2, 1.05);
  f.sign('neon', 'stn_sign_winda', -7, 4.5, 2.6, 1.1, WHITE, 0.14);
  f.slab(-9.2, -8.95, 0, 5.4, 0.1, 0, 'hazard_stripes_worn');
  f.slab(-5.05, -4.8, 0, 5.4, 0.1, 0, 'hazard_stripes_worn');
  for (const u of [-13, 2, 12])
    f.lamp('kz_lamp_white', u, 4.7, 1.1, WHITE, 16, 12);
}
gate('gate-ewakuacja', 246, objective('karta'), 4, 4, -7, {
  open: 'roll',
  models: leaves('kz_gate_shutter', 246, -7, 1, 0.885),
});
for (const s of [-1, 1]) {
  box(246, 2.6, -7 + s * 2.2, 0.8, 5.2, 0.4, 'overpass_concrete');
  box(246, 0.6, -7 + s * 2.2, 0.86, 1.2, 0.46, 'hazard_stripes_worn');
}
box(246, 4.85, -7, 0.8, 0.7, 4, 'overpass_concrete');
box(246, 5.24, -7, 1, 0.12, 5, 'metal');
put('trm_led_bar_green', 245.4, 4.75, -7, -HALF_PI, 0.8);
for (const [x, z] of [
  [190, 3],
  [198, -9],
  [207, 3.5],
  [238, -9.5],
  [237, 9.5],
]) {
  stand(
    'city_street_lamp',
    x,
    z + (z > 0 ? 1 : -1) * 2.4,
    z > 0 ? 0 : Math.PI,
    {
      height: 3,
    },
  );
  light(x, 3.9, z + (z > 0 ? 2 : -2), x < 200 ? AMBER : WHITE, 36, 18);
}
// Zaplecze lądowiska przy attykach.
stand('kz_dish', 188, -14.2, 0.6);
stand('city_satellite_cluster', 190.6, 14.2);
stand('city_roof_water_tank', 196, -13.8);
stand('run32_silo', 187.4, 13.8, 0, { scale: 0.9 });
stand('brk_gas_rack', 194.6, 14.9, Math.PI);
stand('trm_pallet_wrapped', 198, 14.7);
stand('trm_pallet_wrapped_b', 243.4, -14.4);
stand('wh_forklift', 249.6, 12.6, 2.4);
stand('city_generator', 243, 14.8, Math.PI);
stand('kz_barrels', 250.8, -13.6);
stand('run32_drums', 251, 5.6);
stand('trm_pallet_wrapped_b', 225, -14.8);
stand('city_generator', 234, -14.7);
stand('brk_gas_rack', 234.4, 14.9, Math.PI);
stand('run32_drums', 237.6, 14.6);
decal('floor_pallet_bay', 236, 12.8, 5, 3, 0, 0.75);
decal('mis_ladowisko', 250.6, -7, 3, 3, -HALF_PI, 0.8);
stand('trm_pallet_wrapped', 252.4, -2.2, HALF_PI);
for (const [x, z] of [
  [186.4, -10],
  [186.4, 10],
])
  stand('kz_signal_lamp', x, z, -HALF_PI);
decal('puddle1', 198, -1.6, 4.4, 2.6, 0.4, 0.85);
decal('puddle2', 208, -7, 3.6, 2.4, 1.2, 0.8);
decal('puddle1', 236, 5, 4, 2.4, 0.2, 0.85);
decal('puddle2', 229, -9, 3, 2, 0.6, 0.75);
decal('tire_marks', 206, 2.6, 5, 2, 0.1, 0.6);
decal('oil_stain', 233, -4, 2.4, 2.4, 0.4, 0.55);
decal('crack_floor', 197, 8, 2.8, 2.8, 0.9, 0.6);
decal('off_kurogane_floor_crest', 236.4, 0, 3.6, 3.6, -HALF_PI, 0.8);

// ---------- Huty wokół trasy: sąsiednie hale, kominy i zbiorniki.
neighbour(-2, 34, -1, 17, 16, -1.6);
neighbour(4, 38, 1, 18, 16, 6);
neighbour(98, 126, -1, 17, 14, 7.5);
neighbour(96, 124, 1, 16, 16, -1.4);
neighbour(166, 184, -1, 14, 14, 5);
neighbour(162, 184, 1, 15, 14, -1.8);
neighbour(190, 226, 1, 24, 18, -1.4);
neighbour(200, 246, -1, 24, 18, 5.5);
for (const [x, z] of [
  [52, -44],
  [88, 46],
  [142, -40],
  [150, 52],
  [262, -46],
])
  put('power_chimney', x, -30, z);

for (const [id, x, after] of [
  ['start', 5],
  ['maszynownia', 92, objective('estakada')],
  ['podejscie', 180, objective('suwnice')],
  ['ladowisko', 206, objective('ladowisko')],
  ['karta', 240, objective('karta')],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: -90,
    zone: zone(x, 8, 32),
    ...(after ? { after } : {}),
  });

for (const [id, x, length, wave, points, after] of [
  [
    'tylna-straz',
    50,
    18,
    'm05RearGuard',
    [
      [60, 0],
      [64, 2],
      [66, -2],
    ],
  ],
  [
    'tarcze-suwnic',
    134,
    24,
    'm05Shields',
    [
      [145, 0],
      [149, 0],
      [164, 4],
    ],
    objective('estakada'),
  ],
  [
    'snajperzy',
    210,
    24,
    'm05Snipers',
    [
      [218, -12],
      [224, 12],
    ],
    objective('suwnice'),
  ],
  [
    'oslona-ladowiska',
    218,
    72,
    'm05Escort',
    [
      [222, -3],
      [226, 3],
      [232, 0],
    ],
    encounter('snajperzy'),
  ],
])
  level.encounters.push({
    id,
    zone: zone(x, length, 32),
    wave,
    spawnPoints: points.map(([px, z]) => ({ x: px, z })),
    ...(id === 'snajperzy' ? { spawnHeightM: 4 } : {}),
    ...(after ? { after } : {}),
  });

// Krawędzie dachów: gracz nie przeskoczy attyki, a pociski lecą dalej. Luki dolnego szlaku zostają otwarte.
level.blocks.push(
  ...envelope(
    [
      [0, 40, 10],
      [40, 96, 8],
      [96, 120, 10],
      [120, 184, 8],
      [184, 254, 16],
    ].map(([x0, x1, half]) => ({ x0, x1, z0: -half, z1: half })),
    { from: -1, to: 14 },
  ),
);
groundDecals(level);
{
  const F = finisher(level);
  // Dolna trasa powrotna biegnie wzdłuż z = -7.
  for (let x = 238; x <= 250; x += 2) F.avoid(x, -7, 1.2);
  const ROOF = [
    'city_roof_hvac_unit',
    'met_switchgear',
    'city_generator',
    'trm_control_cabinet',
    'trm_pallet_wrapped',
    'roof_chimney_stack',
  ];
  F.hug(3, 39, ROOF, { space: 2 });
  F.hug(42, 95, ROOF, { space: 2 });
  F.hug(
    98,
    119,
    [
      'met_switchgear',
      'met_power_turbine',
      'trm_tool_cart',
      'fus_wall_pipe_manifold',
    ],
    { space: 1.6 },
  );
  F.hug(122, 183, ROOF, { space: 2 });
  F.hug(186, 252, ROOF, { space: 2 });
  const TOPS = [
    [['roof_skylight', 0, 0, 0]],
    [
      ['city_ac_unit', 0, 0, 0],
      ['city_ac_unit', 1.3, 0, 0],
      ['trm_tool_cart', 0.4, 1.6, 0.5],
    ],
    [['city_satellite_cluster', 0, 0, 0.4]],
    [
      ['trm_pallet_wrapped', 0, 0, 0.1],
      ['trm_crate_secure', 1.8, 0.3, -0.2],
    ],
    [['roof_chimney_stack', 0, 0, 0]],
  ];
  for (const [a, b] of [
    [3, 39],
    [42, 94],
    [122, 182],
    [186, 252],
  ])
    F.scatter(a, b, -13, 13, TOPS, { step: 9, lane: 2.4, margin: 1.7 });
  F.brighten(3, 252, [-9, 9], { step: 14, near: 9 });
  // Ściany nadbudówek i pustki między lampami na dachach.
  F.faces(
    3,
    252,
    [
      'brk_pipe_wall',
      'met_cable_bundle_wall',
      'blk_noticeboard',
      'blk_cable_tray',
    ],
    ['mtr_ad_puls', 'mtr_ad_ramen', 'mtr_ad_helixa', 'mtr_ad_nereida'],
  );
  F.gain(-3, 256, 1.35);
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
writeFileSync(
  'src/data/levels/m05-adiutant.json',
  JSON.stringify(level, null, 2) + '\n',
);
if (!LEVEL_ONLY)
  for (const [id, groups] of [
    [
      'm05RearGuard',
      [
        ['assaulter', 2],
        ['gunner', 1],
        ['turret', 1],
      ],
    ],
    [
      'm05Shields',
      [
        ['shielder', 2],
        ['drone', 2],
      ],
    ],
    ['m05Snipers', [['sniper', 2]]],
    [
      'm05Escort',
      [
        ['assaulter', 3],
        ['gunner', 2],
      ],
    ],
  ])
    writeFileSync(
      `src/data/waves/${id}.json`,
      JSON.stringify(
        {
          id,
          firstBreakS: 0,
          breakS: 0,
          maxAlive: 8,
          minSpawnDistance: 3,
          spawnPoints: [{ x: 0, z: 0 }],
          waves: [
            {
              spawnIntervalS: 0.4,
              groups: groups.map(([enemy, count]) => ({ enemy, count })),
            },
          ],
        },
        null,
        2,
      ) + '\n',
    );
