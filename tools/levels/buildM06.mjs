// Generator poziomu M06 (wzorzec: tools/levels/buildM01.mjs). Uruchamiać z katalogu repo.
// Domyślnie zapisuje sam poziom; `--data` dopisuje fale i misję.
import { writeFileSync, readFileSync } from 'node:fs';
import { boundsOf, dresser, LEVEL_ONLY, groundDecals } from './_dress.mjs';
import { finisher } from './_finish.mjs';

const v = (x, y = 0, z = 0) => ({ x, y, z });
const block = (x, y, z, sx, sy, sz, material = 'concrete', model) => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
  ...(model ? { model } : {}),
});
const boxZone = (x, z, length, width) => ({
  kind: 'box',
  position: v(x, 2, z),
  size: v(length, 8, width),
});
const objective = (id) => ({ kind: 'objective', id });
const encounter = (id) => ({ kind: 'encounter', id });
const AMBER = '#ffae1a',
  GREEN = '#6dff4a',
  VIOLET = '#8a5cff',
  BLUE = '#3d7bff',
  WHITE = '#fff1d6';
const HALF_PI = Math.PI / 2;

const level = {
  id: 'm06-odlewnia',
  name: 'Huty — Odlewnia',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'foundryRain',
  ambience: [
    { kind: 'fire', position: { x: 60, y: 2, z: -3 }, radiusM: 35 },
    { kind: 'steam', position: { x: 110, y: 2, z: 2 }, radiusM: 28 },
    { kind: 'screens', position: { x: 224, y: 2, z: -7 }, radiusM: 18 },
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
  objectiveOrder: ['brandt', 'server', 'exit'],
  objectivePositions: {
    brandt: v(192),
    server: v(224, 0, -7.05),
    exit: v(216, 0, -11.5),
  },
};
const D = dresser(level);
const { box, hull, put, stand, light, against } = D;
const decal = (texture, x, z, w, h, yaw = 0, opacity) =>
  D.decal(texture, x, z, w, h, yaw, opacity);
const sign = (kind, texture, x, y, z, w, h, yaw, tint, flicker) =>
  level.signs.push({
    kind,
    texture,
    position: v(x, y, z),
    size: { w, h },
    yaw,
    tint,
    ...(flicker ? { flicker } : {}),
  });
const fx = (kind, x, y, z, rate) =>
  level.ambientFx.push({ kind, position: v(x, y, z), rate });
const crates = (x, z) =>
  box(x, 0.795, z, 1.212, 1.59, 1.256, 'metal', { model: 'city_crates' });

// ---------- Osłony: bryła bez zmian, widok z modeli i form odlewniczych.
const barrier = ({ x, y, z, sx, sy, sz, put: place }) =>
  place(
    'gol_barrier',
    x,
    y,
    z,
    sx >= sz ? 0 : HALF_PI,
    Math.min(Math.max(sx, sz) / 3.02, sy / 1.2),
  );
const cases = ({ x, y, z, sx, sz, put: place }) => {
  const alongX = sx >= sz;
  for (const s of [-0.75, 0.75])
    place(
      'run32_rejects',
      x + (alongX ? s : 0),
      y,
      z + (alongX ? 0 : s),
      alongX ? 0 : HALF_PI,
      0.83,
    );
};
/** Skrzynki formierskie: dwie połówki, piasek i wlew z zastygającym metalem. */
const flasks = ({ x, y, z, sx, sy, sz }) => {
  const n = Math.max(1, Math.round(Math.max(sx, sz) / 1.5));
  const alongX = sx >= sz;
  const len = Math.max(sx, sz) / n - 0.06;
  const wide = Math.min(sx, sz) - 0.04;
  for (let i = 0; i < n; i++) {
    const at = (i - (n - 1) / 2) * (len + 0.06);
    const px = x + (alongX ? at : 0),
      pz = z + (alongX ? 0 : at);
    const slab = (cy, h, trim, material, dx = 0, dz = 0) =>
      box(
        px + dx,
        y + cy,
        pz + dz,
        (alongX ? len : wide) - trim,
        h,
        (alongX ? wide : len) - trim,
        material,
      );
    const half = (sy - 0.12) / 2;
    slab(half / 2, half, 0, 'junk_rust_plate');
    slab(half + 0.04, 0.08, 0.1, 'metal');
    slab(half * 1.5 + 0.08, half, 0.04, i % 2 ? 'rust' : 'junk_rust_plate');
    slab(sy - 0.03, 0.05, 0.18, 'slag_heap');
    box(
      px,
      y + sy - 0.005,
      pz,
      0.22,
      0.03,
      0.22,
      i % 2 ? 'metal' : 'neon_amber',
    );
    for (const s of [-1, 1])
      box(
        px + (alongX ? s * (len / 2 - 0.12) : s * (wide / 2 + 0.03)),
        y + half + 0.04,
        pz + (alongX ? s * (wide / 2 + 0.03) : s * (len / 2 - 0.12)),
        0.1,
        0.5,
        0.1,
        'metal',
      );
  }
};
/** Stos kęsów: warstwy na krzyż, jeden jeszcze gorący. */
const billets = ({ x, y, z, sx, sy, sz }) => {
  const layers = 4,
    t = sy / layers;
  for (let layer = 0; layer < layers; layer++) {
    const alongX = layer % 2 === 0;
    const count = Math.floor((alongX ? sz : sx) / (t + 0.08));
    const pitch = (alongX ? sz : sx) / count;
    for (let i = 0; i < count; i++) {
      const at = (i + 0.5) * pitch - (alongX ? sz : sx) / 2;
      const trim = ((i * 7 + layer * 3) % 4) * 0.06;
      box(
        x + (alongX ? 0 : at),
        y + (layer + 0.5) * t,
        z + (alongX ? at : 0),
        alongX ? sx - trim : t - 0.02,
        t - 0.015,
        alongX ? t - 0.02 : sz - trim,
        layer === 2 && i === 1
          ? 'neon_amber'
          : ['rust', 'metal', 'junk_rust_plate'][(i + layer) % 3],
      );
    }
  }
};
const cover = (x, z, sx, sz, h = 1.2, build = barrier) =>
  D.cover(x, z, sx, h, sz, build);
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
function ramp(start, end, startY, endY, z) {
  const angle = Math.atan2(endY - startY, end - start);
  const thickness = 0.4;
  box(
    (start + end) / 2 + (Math.sin(angle) * thickness) / 2,
    (startY + endY) / 2 - (Math.cos(angle) * thickness) / 2,
    z,
    Math.hypot(end - start, endY - startY),
    thickness,
    2.5,
    'steel_grating',
    { rotation: v(0, 0, angle), walkable: true },
  );
}

const DOOR_HALF = 2.5,
  DOOR_H = 4;
/** Przegroda z przejściem w osi: kolizja jak dotąd, lica z przęseł osobno dla obu odcinków. */
function bulkhead(
  x,
  halfSpan,
  height,
  front,
  back,
  lintel,
  look,
  id,
  after,
  extra = {},
) {
  for (const s of [-1, 1])
    hull(
      x,
      height / 2,
      (s * (DOOR_HALF + halfSpan)) / 2,
      1,
      height,
      halfSpan - DOOR_HALF,
    );
  box(x, (DOOR_H + height) / 2, 0, 1, height - DOOR_H, DOOR_HALF * 2, lintel);
  for (const [into, side] of [
    [-1, front],
    [1, back],
  ])
    for (const s of [-1, 1])
      D.wall({
        axis: 'z',
        face: x + into * 0.5,
        into,
        from: s < 0 ? -side.half : DOOR_HALF,
        to: s < 0 ? -DOOR_HALF : side.half,
        depth: 0.3,
        behind: 0.2,
        collision: false,
        ...side,
        bays: s < 0 ? side.bays : [...side.bays].reverse(),
      });
  D.gate(
    id,
    block(x, DOOR_H / 2, 0, 1, DOOR_H, DOOR_HALF * 2, 'metal'),
    after,
    {
      open: look.open ?? 'roll',
      ...(look.travelM ? { travelM: look.travelM } : {}),
      models: [
        { model: look.model, position: v(x), yaw: -HALF_PI, scale: look.scale },
      ],
    },
    extra,
  );
  const f = D.frame({ axis: 'z', face: x - 0.5, into: -1 });
  for (const s of [-1, 1])
    f.slab(
      s * (DOOR_HALF + 0.13) - 0.13,
      s * (DOOR_HALF + 0.13) + 0.13,
      0,
      DOOR_H + 0.02,
      0.07,
      0,
      'hazard_stripes_worn',
    );
  put(
    look.bar ?? 'trm_led_bar_amber',
    x - 0.7,
    DOOR_H + 0.12,
    0,
    -HALF_PI,
    1.15,
  );
  return f;
}
function floor(from, to, width, material, z = 0) {
  for (let x = from; x < to; x += 4) box(x + 2, -0.5, z, 4, 1, width, material);
}
function section(id, name, from, to, width, radio) {
  level.sections.push({
    id,
    name,
    zone: boxZone((from + to) / 2, 0, to - from, width),
    ...(radio ? { radio } : {}),
  });
}
const shelter = (from, to, width, roof) =>
  level.rainShelters.push({
    position: v((from + to) / 2, roof / 2),
    size: v(to - from, roof, width),
  });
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
const roller = (model, scale = 1) => bay(model, { scale, flush: true });

// ---------- 1. Śluza chłodnicza (x 0–36, szer. 10, strop 5 m): kafle, kolektory chłodni, wejście serwisowe.
section('sluza', 'Śluza chłodnicza', 0, 36, 10);
floor(0, 36, 10, 'run32_wet');
shelter(0, 36, 10, 5);
box(18, 5.5, 0, 36, 1, 10, 'concrete');
const TILE = {
  pier: 'kz_clinic_tile',
  upper: 'kz_clinic_tile',
  top: 5,
  depth: 0.8,
  group: 2,
};
const lockers = roller('run32_lockers');
const chill = [
  bay('run32_wall_dirty_pipes'),
  bay('run32_wall_dirty_vent'),
  roller('trm_shutter', 0.72),
  bay('run32_wall_dirty_pipes', { proud: 0.1 }),
  lockers,
  bay('run8_wall_tiles', { proud: 0.1 }),
];
for (const s of [-1, 1]) {
  const f = D.wall({
    ...TILE,
    face: s * 5,
    into: -s,
    from: 0,
    to: 36,
    bays: s < 0 ? chill : [...chill.slice(3), ...chill.slice(0, 3)],
  });
  f.slab(0, 36, 0, 0.14, 0.03, 0, 'metal');
  for (let x = 4; x < 36; x += 4)
    f.mount(s < 0 ? 'kz_duct' : 'kz_cable_tray', x, s < 0 ? 4.12 : 4.0, 0);
}
D.wall({
  ...TILE,
  axis: 'z',
  face: 0,
  into: 1,
  from: -5,
  to: 5,
  bays: [roller('kz_gate_shutter', 0.9)],
}).lamp('kz_lamp_white', 3.6, 3.2, 1, WHITE, 8, 8);
cover(13, -3, 1, 3, 1.2, cases);
crates(22, 3.6);
cover(28, -3, 1, 3);
for (const x of [4, 12, 20, 28]) {
  put('wh_ceiling_lamp', x, 4.5, 0, HALF_PI);
  light(x, 4.2, 0, WHITE, 21, 12);
}
for (const [x, s] of [
  [8, 1],
  [25, -1],
]) {
  D.frame({ face: s * 5, into: -s }).mount(
    'trm_led_bar_blue',
    x,
    3.72,
    0.2,
    0.7,
  );
  light(x, 3.3, s * 4.4, BLUE, 12, 9);
}
{
  const north = { face: -5, into: 1 },
    south = { face: 5, into: -1 };
  against('run32_suits', north, 6.6);
  against('trm_pallet_wrapped_b', south, 9.4);
  against('run32_drums', south, 15.2);
  against('trm_pallet_wrapped', north, 18.4);
  against('run32_shoebench', south, 27.6);
  D.frame(south).sign(
    'neon',
    'run31_sign_olej',
    12,
    3.05,
    1.5,
    0.56,
    WHITE,
    0.12,
  );
  D.frame(north).poster('gol_note_safety', 16.4, 1.7, 0.7, 0.03);
}
fx('steam', 9, 0.05, 2.5, 4);
fx('steam', 19, 0.05, -3, 4);
fx('drip', 15, 4.8, 1.5, 3);
put('city_vent_grate', 9, 0, 2.5);
put('city_vent_grate', 19, 0, -3);
sign('neon', 'arrow', 32.5, 3.1, -4.85, 1.7, 0.85, 0, GREEN);
decal('floor_arrow', 7, 0, 2, 2.4, -HALF_PI, 0.55);
decal('floor_hazard', 33.8, 0, 3, 1, HALF_PI);
decal('puddle2', 16, 1.5, 3, 2, 0.4, 0.7);

// ---------- 2. Piece wstępne (x 36–84, szer. 24, pod gołym niebem): sześć pieców z cegły i kadź na suwnicy.
section('piece', 'Piece wstępne', 36, 84, 24);
floor(36, 84, 24, 'highway_asphalt_worn');
const FURNACES = [46, 60, 74];
const BRICK = 'kz_forge_floor';
const yard = [
  bay('run32_ext_pipes'),
  bay('run32_ext_louvre'),
  roller('kz_gate_shutter'),
];
for (const s of [-1, 1]) {
  const f = D.wall({
    face: s * 12,
    into: -s,
    from: 36,
    to: 84,
    top: 14,
    bays: s < 0 ? yard : [yard[2], yard[1], yard[0]],
    pier: BRICK,
    upper: 'smog_soot_wall',
    group: 2,
    clear: FURNACES.map((x) => [x - 3, x + 3]),
  });
  for (const [y0, y1, out] of [
    [6.2, 6.5, 0.16],
    [13.6, 14.05, 0.22],
  ])
    f.slab(36.5, 83.5, y0, y1, out, 0, 'trim');
  for (const x of [39.5, 51.5, 54.5, 65.5, 68.5, 80.5]) {
    f.mount('kz_window_amber', x, 8.3, 0, 1.5);
    if (x % 2 < 1) f.mount('kz_wall_fan', x, 11, 0, 1.1);
  }
  // Tor suwnicy na wspornikach.
  f.slab(37, 83, 8.02, 8.3, 0.95, 0.35, 'crane_paint');
  for (let x = 38; x < 84; x += 5.6)
    f.slab(x - 0.12, x + 0.12, 7.4, 8.02, 0.8, 0, 'metal');
  f.lamp('kz_lamp_white', 53, 5.2, 1.1, WHITE, 20, 12);
  f.lamp('kz_lamp_white', 67, 5.2, 1.1, WHITE, 20, 12);
}
for (const x of FURNACES)
  for (const s of [-1, 1]) {
    const f = D.frame({ face: s * 7, into: -s });
    hull(x, 3.5, s * 9.5, 6, 7, 5);
    // Trzon, filary paleniska, próg i nadproże; żar siedzi metr w głębi.
    f.slab(x - 2.9, x + 2.9, 0, 6.9, -1.1, -4.95, BRICK);
    for (const d of [-1, 1]) {
      f.slab(
        Math.min(x + d * 1.45, x + d * 2.72),
        Math.max(x + d * 1.45, x + d * 2.72),
        0,
        6.9,
        -0.08,
        -1.1,
        BRICK,
      );
      f.slab(
        Math.min(x + d * 2.72, x + d * 3),
        Math.max(x + d * 2.72, x + d * 3),
        0,
        6.95,
        0,
        -0.4,
        'metal',
      );
    }
    f.slab(x - 1.45, x + 1.45, 0, 0.8, -0.04, -1.1, 'junk_rust_plate');
    f.slab(x - 1.45, x + 1.45, 2.35, 6.9, -0.1, -1.1, BRICK);
    f.slab(x - 1.45, x + 1.45, 0.8, 2.35, -0.98, -1.1, 'neon_amber');
    f.slab(x - 1.4, x + 1.4, 0.8, 0.98, -0.2, -0.97, 'slag_heap');
    for (const [du, h, out] of [
      [-0.9, 0.2, -0.45],
      [-0.25, 0.28, -0.6],
      [0.45, 0.22, -0.4],
      [1.0, 0.26, -0.65],
    ])
      f.slab(
        x + du - 0.16,
        x + du + 0.16,
        0.95,
        0.95 + h,
        out,
        out - 0.26,
        'neon_amber',
      );
    for (const du of [-1.1, -0.55, 0, 0.55, 1.1])
      f.slab(x + du - 0.05, x + du + 0.05, 0.8, 2.35, -0.06, -0.16, 'metal');
    f.slab(x - 1.75, x + 1.75, 2.3, 2.72, 0.12, -0.1, 'metal');
    for (const y of [3.02, 6.2])
      f.slab(x - 3.02, x + 3.02, y, y + 0.24, 0.03, -0.12, 'junk_rust_plate');
    f.slab(x - 3.15, x + 3.15, 6.95, 7.2, 0.15, -5, 'metal');
    f.mount(
      D.next(['kz_pipe_manifold', 'fus_wall_pipe_manifold']),
      x,
      3.3,
      -0.1,
      0.78,
    );
    f.mount('wh_wall_terminal', x + 2.1, 1.35, -0.06, 0.8);
    box(x, 7.7, s * 9.8, 3.2, 1, 3, BRICK);
    put('run30_chimney', x, 8.2, s * 9.8, 0, 1.25);
    light(
      x,
      1.9,
      s * 5.7,
      AMBER,
      19,
      13,
      x === 60
        ? { flicker: { pattern: 'pulse', strength: 0.25, periodS: 3 } }
        : {},
    );
    decal('floor_hazard', x, s * 5.9, 3.4, 1, 0, 0.8);
  }
D.cover(60, -1.5, 6, 1.6, 2.4, billets);
D.cover(52, -2.5, 3, 1.2, 2, flasks);
D.cover(69, 3, 3, 1.2, 2, flasks);
crates(59.5, 5.2);
cover(77, -2, 1, 3);
cover(45, 3, 1, 3);
// Suwnica z kadzią nad placem.
put('wh_overhead_crane', 60, 8.3, 0, HALF_PI, 1.46);
ladle(60, 4.9, 3, 1.8, 8.6);
light(60, 6.3, 3, AMBER, 13, 11, {
  flicker: { pattern: 'pulse', strength: 0.3, periodS: 2 },
});
put('rail_signal_gantry', 40, 0, 0);
put('rail_signal_gantry', 80.5, 0, 0);
sign('holo', 'holo_kurogane', 53, 10.6, -11.2, 6, 3, 0, AMBER, 0.15);
sign('holo', 'holo_kurogane', 67, 10.6, 11.2, 6, 3, Math.PI, BLUE, 0.15);
D.frame({ face: 12, into: -1 }).sign(
  'neon',
  'mis_sign_piece',
  53,
  6.95,
  3,
  1.12,
  WHITE,
  0.2,
);
D.frame({ face: -12, into: 1 }).sign(
  'neon',
  'arrow',
  80.5,
  4.9,
  2.2,
  1.1,
  GREEN,
  0.08,
);
{
  const north = { face: -12, into: 1 },
    south = { face: 12, into: -1 };
  against('run30_coal', north, 51.4);
  against('city_generator', north, 54.6);
  against('run30_coal', south, 65.2);
  against('build_pipe_stack', south, 68.3, { scale: 0.72 });
  against('run32_drums', south, 41.2);
  against('wh_forklift', south, 80.6);
  for (const [x, z] of [
    [81.2, -9.6],
    [38.8, -10],
  ])
    stand('power_slag_heap', x, z, 0, { scale: 0.13, height: 0.7 });
}
put('city_vent_grate', 67, 0, -8);
fx('steam', 67, 0.05, -8, 5);
fx('sparks', 46, 2.1, -6.6, 0.8);
fx('sparks', 74, 2.1, 6.6, 0.8);
fx('sparks', 60, 5.8, 3, 0.5);
decal('oil_stain', 64, -5, 2.4, 2.4, 0.5, 0.6);
decal('tire_marks', 49, 0.5, 5, 2, 0, 0.6);
decal('puddle1', 71, -1, 4, 2.4, 0.3, 0.8);
decal('puddle2', 42, -4, 3, 2, 1.1, 0.8);
decal('crack_floor', 78, 3, 2.6, 2.6, 0.9, 0.5);
// Komin i wieże Hut za murem.
put('power_chimney', 72, 0, -34);
put('power_chimney', 44, 0, 38);

// ---------- 3. Hala formowania (x 84–136, szer. 28, dach 11 m, kładki 4,25 m).
section('formowanie', 'Hala formowania', 84, 136, 28, 'enterNode:3');
for (let x = 84; x < 136; x += 4) {
  box(x + 2, -0.5, 0, 4, 1, 1.6, 'ship_deck_steel');
  for (const s of [-1, 1])
    box(x + 2, -0.5, s * 7.4, 4, 1, 13.2, 'turbine_hall_floor');
}
shelter(84, 136, 28, 11);
for (const s of [-1, 1]) box(110, 11.5, s * 9.5, 52, 1, 13, 'concrete');
box(110, 11.5, 0, 52, 1, 6, 'glass_clear');
for (const x of [84.5, 97, 110, 123, 135.5])
  box(x, 11.17, 0, 0.3, 0.4, 5.9, 'metal');
const works = [
  bay('run32_wall_dirty_shelf', { proud: 0.1 }),
  roller('kz_gate_shutter', 0.8),
  bay('run32_wall_dirty_pipes', { proud: 0.1 }),
  roller('kz_tool_wall'),
  bay('run32_wall_dirty_fusebox'),
  bay('kz_pipe_manifold', { proud: 0.1 }),
  bay('run32_wall_dirty_boards'),
];
for (const s of [-1, 1]) {
  const z = s * 10.5;
  const f = D.wall({
    face: s * 14,
    into: -s,
    from: 84,
    to: 136,
    top: 11,
    bays: s < 0 ? works : [...works.slice(3), ...works.slice(0, 3)],
    pier: 'overpass_concrete',
    upper: 'corrugated',
    group: 2,
    back: 'mtr_tunnel_lining',
  });
  f.slab(84.5, 135.5, 5.2, 5.45, 0.14, 0, 'trim');
  for (let x = 90; x < 136; x += 10) {
    f.slab(x - 0.3, x + 0.3, 5.45, 11, 0.18, 0, 'metal');
    f.mount('kz_wall_fan', x + 5, 7.1, 0, 1.5);
    if (x < 126) f.mount('kz_window_amber', x + 2.4, 7.6, 0, 1.4);
    f.mount('kz_window_amber', x + 7.6, 7.6, 0, 1.4);
  }
  for (const x of [92, 108, 124]) f.mount('kz_cables_a', x, 4.1, 0.05);
  box(110, 4, z, 32, 0.5, 2.5, 'steel_grating', { walkable: true });
  ramp(89, 94, 0, 4.25, z);
  ramp(126, 131, 4.25, 0, z);
  for (const side of [-1, 1]) {
    const rail = z + side * 1.2;
    box(110, 4.68, rail, 32, 0.86, 0.06, 'corrugated');
    box(110, 5.11, rail, 32, 0.08, 0.12, 'crane_paint');
    box(110, 4, z + side * 1.27, 32, 0.34, 0.05, 'hazard_stripes_worn');
    for (let x = 94.2; x < 126.4; x += 4)
      box(x, 4.68, rail, 0.1, 0.88, 0.13, 'metal');
  }
  for (const x of [96, 110, 124]) {
    box(x, 1.875, z, 0.4, 3.75, 0.4, 'metal');
    box(x, 0.6, z, 0.5, 1.2, 0.5, 'hazard_stripes_worn');
    box(x, 3.6, z, 1.6, 0.26, 0.5, 'metal');
  }
  for (const x of [100, 120]) {
    put('wh_ceiling_lamp', x, 3.24, z, 0);
    light(x, 3, z, WHITE, 24, 12);
  }
  box(110, 0.7, s * 13.3, 1.6, 1.4, 1, 'metal', { model: 'city_generator' });
  f.mount('trm_led_bar_green', 110, 2.3, 0.2, 0.6);
  light(110, 2.1, s * 12.8, GREEN, 8, 7);
  const at = { face: s * 14, into: -s };
  against('kz_forge_bench', at, s < 0 ? 99.5 : 118.4);
  against(s < 0 ? 'run32_rejects' : 'run30_coal', at, s < 0 ? 104.6 : 113.8);
  against('wh_workbench_weapons', at, s < 0 ? 121.4 : 97.6);
  against(
    s < 0 ? 'trm_pallet_wrapped' : 'run32_drums',
    at,
    s < 0 ? 87.4 : 133.4,
  );
}
for (const [x, z] of [
  [100, -3],
  [112, 3],
  [124, -3],
]) {
  // Wanna z ciekłym metalem: cegła, płaszcz z żebrami, kołnierz i rynna spustowa od wejścia.
  hull(x, 1.5, z, 5, 3, 5);
  box(x, 0.45, z, 4.98, 0.9, 4.98, BRICK);
  box(x, 1.95, z, 4.7, 2.1, 4.7, 'junk_rust_plate');
  for (const a of [-2.4, -0.85, 0.85, 2.4])
    for (const s of [-1, 1]) {
      if (s > 0 || Math.abs(a) > 1)
        box(x + s * 2.42, 1.95, z + a, 0.16, 2.1, 0.18, 'metal');
      if (Math.abs(a) < 2)
        box(x + a, 1.95, z + s * 2.42, 0.18, 2.1, 0.16, 'metal');
    }
  for (const s of [-1, 1]) {
    box(x + s * 2.45, 3.08, z, 0.5, 0.26, 5.4, 'crane_paint');
    box(x, 3.08, z + s * 2.45, 4.4, 0.26, 0.5, 'crane_paint');
  }
  box(x, 3.02, z, 4.4, 0.05, 4.4, 'neon_amber');
  box(x - 2.4, 1.3, z, 0.14, 1.4, 0.5, 'neon_amber');
  for (const dz of [-0.38, 0.38])
    box(x - 2.47, 1.3, z + dz, 0.2, 1.7, 0.22, 'metal');
  D.frame({ axis: 'z', face: x + 2.5, into: 1 }).mount(
    'kz_breaker',
    z,
    0.8,
    -0.14,
    0.9,
  );
  D.frame({ face: z - 2.5, into: -1 }).mount(
    'kz_hose_reel',
    x,
    1.2,
    -0.14,
    0.9,
  );
  light(x, 4.6, z, AMBER, 20, 14);
  light(x - 3.6, 1.6, z, AMBER, 13, 10);
  decal('floor_hazard', x - 3.6, z, 3, 1, HALF_PI, 0.8);
}
// Jednoszynówka z kadziami biegnie środkiem hali.
box(110, 7.35, 0, 51.6, 0.36, 0.3, 'crane_paint');
for (const x of [90, 104, 118, 131]) box(x, 9.2, 0, 0.12, 3.4, 0.12, 'metal');
ladle(106, 5.1, 0, 1.3, 7.2);
ladle(129, 5.3, 0, 1.3, 7.2);
// Tor wózków kadziowych w posadzce i pola składowania form.
for (const z of [-0.9, 0.9]) D.line(84.6, z, 135.4, z);
for (const [x, z] of [
  [106, -7],
  [131, 3.5],
  [118, 7.5],
  [93, 3],
])
  D.outline(x, z, 4.6, 3.9);
for (const [x, z, w] of [
  [96, 6.4, 3],
  [115.5, -6.6, 2.6],
  [127, -10.4, 2.4],
])
  decal('puddle1', x, z, w, w * 0.6, 0.7, 0.6);
cover(93, 3, 1, 3, 1.2, flasks);
cover(106, -7, 3, 1, 1.2, flasks);
cover(118, 7.5, 3, 1);
cover(131, 3.5, 1, 3, 1.2, flasks);
crates(112, -5);
crates(105.5, 6.5);
for (const x of [97, 110, 123])
  put('port_warehouse_roof_truss', x, 7.7, 0, HALF_PI);
for (const x of [92, 110, 128])
  for (const z of [-5.4, 5.4]) {
    put('brk_highbay', x, 10.4, z, 0, 1.2);
    box(x, 10.7, z, 0.06, 0.66, 0.06, 'metal');
    light(x, 8.4, z, WHITE, 60, 23);
  }
{
  const f = D.frame({ face: 14, into: -1 });
  f.sign('neon', 'mis_sign_formiernia', 100, 9.9, 3.4, 1.28, WHITE, 0.24);
  D.frame({ face: -14, into: 1 }).sign(
    'neon',
    'arrow',
    132.5,
    4.7,
    2,
    1,
    GREEN,
    0.1,
  );
}
put('city_vent_grate', 106, 0, 1.5);
put('city_vent_grate', 118, 0, -1.5);
fx('steam', 106, 0.05, 1.5, 5);
fx('steam', 118, 0.05, -1.5, 5);
fx('sparks', 112, 3.6, 3, 0.6);
fx('sparks', 124, 3.6, -3, 0.6);
fx('drip', 90, 10.5, -5, 2);
decal('floor_arrow', 87.5, 0, 2, 2.4, -HALF_PI, 0.55);
decal('oil_stain', 108, 4, 2.4, 2.4, 0.4, 0.55);
decal('crack_floor', 121, 2, 2.6, 2.6, 0.6, 0.5);
decal('oil_stain', 127, 6, 2, 2, 1.2, 0.55);

// ---------- 4. Przedpokój sztabu (x 136–172, szer. 14, strop 6 m): zbrojownia, dyżurka, granat Kurogane.
section('przedpokoj', 'Przedpokój sztabu', 136, 172, 14, 'enterNode:6');
floor(136, 172, 14, 'fus_reactor_floor');
shelter(136, 172, 14, 6);
box(154, 6.5, 0, 36, 1, 14, 'concrete');
const NAVY = 'cmd_wall_navy';
const HQ = { pier: NAVY, upper: NAVY, top: 6, depth: 0.85, back: 'metal' };
const armory = [
  roller('brk_rifle_rack'),
  bay('run8_wall_console', { proud: 0.1 }),
  roller('kz_weapon_rack'),
  bay('fus_shield_wall_panel', { scale: 0.8 }),
  roller('kz_trophy_case'),
];
{
  const north = D.wall({
    ...HQ,
    face: -7,
    into: 1,
    from: 136,
    to: 172,
    bays: armory,
  });
  const south = D.wall({
    ...HQ,
    face: 7,
    into: -1,
    from: 136,
    to: 172,
    bays: [...armory].reverse(),
    clear: [[146.9, 153.1]],
  });
  for (const f of [north, south]) {
    f.slab(136, 172, 3.95, 4.05, 0.05, 0, 'neon_blue');
    f.slab(136, 172, 0, 0.16, 0.04, 0, 'metal');
  }
  north.poster('mtr_ad_kurogane', 154.4, 5, 1.6, 0.03);
  south.poster('mtr_ad_kurogane', 164, 5, 1.6, 0.03);
}
// Dyżurka nadzorcy: cokół, szyby i dach w obrysie dawnej bryły.
hull(150, 1.75, 5.75, 6, 3.5, 2.5);
box(150, 0.5, 4.56, 6, 1, 0.12, 'cmd_wall_bunker');
box(150, 2.05, 4.55, 5.8, 2.1, 0.05, 'glass_clear');
box(150, 3.3, 5.75, 6, 0.4, 2.5, 'trim');
for (const x of [147.04, 149, 151, 152.96])
  box(x, 2.05, 4.55, 0.08, 2.1, 0.1, 'metal');
for (const x of [147.06, 152.94]) {
  box(x, 0.5, 5.8, 0.12, 1, 2.36, 'cmd_wall_bunker');
  box(x, 2.05, 5.8, 0.05, 2.1, 2.36, 'glass_clear');
}
put('lab_security_desk', 150, 0, 5.55, Math.PI);
D.frame({ face: 7, into: -1 }).mount(
  'fus_telemetry_screen_wall',
  150,
  1.1,
  0.02,
  0.75,
);
D.frame({ face: 4.5, into: -1 }).mount('trm_led_bar_blue', 150, 3.3, 0.18, 1.2);
light(150, 3, 3.7, BLUE, 16, 9);
light(150, 2.6, 5.7, GREEN, 6, 5);
for (const [x, z] of [
  [146, -3.5],
  [162, 3.5],
]) {
  box(x, 3, z, 1.2, 6, 1.2, 'cmd_wall_bunker');
  box(x, 0.12, z, 1.3, 0.24, 1.3, 'metal');
  box(x, 5.86, z, 1.4, 0.26, 1.4, 'metal');
}
cover(143, 2.5, 1, 3, 1.2, cases);
cover(155, -3, 1, 3);
cover(164, -2.5, 3, 1, 1.2, cases);
crates(158, 5.5);
for (const x of [140, 151.5, 163]) {
  put('wh_ceiling_lamp', x, 5.5, 0, HALF_PI);
  light(x, 5.2, 0, WHITE, 32, 14);
}
for (const [x, s, color, bar] of [
  [141, -1, BLUE, 'trm_led_bar_blue'],
  [158.5, -1, VIOLET, 'trm_led_bar_violet'],
  [167.4, 1, BLUE, 'trm_led_bar_blue'],
]) {
  D.frame({ face: s * 7, into: -s }).mount(bar, x, 4.3, 0.2, 0.8);
  light(x, 3.9, s * 6.3, color, 13, 10);
}
against('kz_armor_frame', { face: -7, into: 1 }, 169.2);
sign('neon', 'arrow', 164.4, 4.9, -6.85, 1.6, 0.8, 0, GREEN);
put('city_vent_grate', 139, 0, 4);
fx('steam', 139, 0.05, 4, 3);
decal('off_kurogane_floor_crest', 159.4, 0, 3.6, 3.6, -HALF_PI, 0.85);
decal('floor_stop', 168.5, 0, 3, 1, HALF_PI);
decal('floor_hazard', 170.5, 0, 4, 1, HALF_PI, 0.8);

// ---------- 5. Centrum dowodzenia: arena (x 172–212, szer. 32, dach 13 m), gabinet i winda.
section('centrum', 'Centrum dowodzenia', 172, 212, 32, 'enterNode:7');
for (let x = 172; x < 212; x += 4) {
  if (x >= 180 && x < 204) {
    box(x + 2, -0.5, 0, 4, 1, 20, 'ship_deck_steel');
    for (const s of [-1, 1])
      box(x + 2, -0.5, s * 13, 4, 1, 6, 'turbine_hall_floor');
  } else box(x + 2, -0.5, 0, 4, 1, 32, 'turbine_hall_floor');
}
shelter(172, 212, 32, 13);
for (const s of [-1, 1]) box(192, 13.5, s * 10.5, 40, 1, 15, 'concrete');
box(192, 13.5, 0, 40, 1, 6, 'glass_clear');
for (const x of [172.5, 181, 192, 203, 211.4])
  box(x, 13.17, 0, 0.3, 0.4, 5.9, 'metal');
const ARENA = {
  pier: 'overpass_concrete',
  upper: 'smog_soot_wall',
  depth: 0.75,
  back: 'metal',
};
for (const s of [-1, 1]) {
  const at = { face: s * 16, into: -s };
  // Boczne śluzy wsparcia przy x=177 i 207, między nimi odlewnicza ściana z cegły.
  D.wall({
    ...ARENA,
    ...at,
    from: 172,
    to: 182,
    top: 5.8,
    bays: [roller('trm_shutter', 0.98)],
  });
  D.wall({
    ...ARENA,
    ...at,
    from: 182,
    to: 202,
    top: 5.8,
    pier: BRICK,
    group: 2,
    bays: [
      bay('kz_pipe_manifold', { proud: 0.1 }),
      bay('fus_shield_wall_panel'),
      bay('kz_pipe_manifold', { proud: 0.1 }),
      bay('fus_wall_power_busbar', { proud: 0.1 }),
    ],
  });
  D.wall({
    ...ARENA,
    ...at,
    from: 202,
    to: 212,
    top: 5.8,
    bays: [roller('trm_shutter', 0.98)],
  });
  hull(192, 10.4, s * 17, 40, 9.2, 2);
  const f = D.wall({
    ...ARENA,
    ...at,
    from: 172,
    to: 212,
    base: 5.8,
    top: 13,
    collision: false,
    group: 2,
    bays: [bay('fus_control_window_wall', { scale: 1.1, back: 'facade' })],
  });
  f.slab(172.5, 211.5, 5.65, 5.95, 0.25, 0, 'trim');
  f.slab(172.5, 211.5, 5.45, 5.52, 0.06, 0, 'neon_blue');
  for (const x of [177, 207]) {
    f.lamp('kz_lamp_white', x, 5.98, 1.1, WHITE, 22, 12);
    level.spawnPoints.push({ x, z: s * 12 });
  }
  // Kanał odlewniczy: krawężniki z cegły, żar niżej niż ich korona, mostki co trzy metry.
  hull(192, 0.3, s * 13.5, 22, 0.6, 2);
  box(192, 0.22, s * 13.5, 21.4, 0.44, 1.5, 'metal');
  box(192, 0.46, s * 13.5, 21.4, 0.05, 1.42, 'neon_amber');
  for (const d of [-1, 1])
    box(192, 0.3, s * 13.5 + d * 0.86, 22, 0.6, 0.28, BRICK);
  for (const x of [181.15, 202.85])
    box(x, 0.3, s * 13.5, 0.3, 0.6, 1.44, BRICK);
  for (let x = 183; x < 203; x += 3)
    box(x, 0.56, s * 13.5, 0.3, 0.07, 1.98, 'metal');
  for (const x of [185, 199]) light(x, 1.6, s * 12.4, AMBER, 18, 13);
  // Kadź leje metal do kanału.
  ladle(192, 4.1, s * 14.1, 1.5, 7.2);
  box(192, 7.35, s * 14.4, 0.4, 0.3, 3.2, 'crane_paint');
  box(192, 2, s * 13.42, 0.16, 3.1, 0.16, 'neon_amber');
  light(192, 2.4, s * 12.6, AMBER, 16, 12, {
    flicker: { pattern: 'pulse', strength: 0.2, periodS: 2.4 },
  });
  box(191, 6.5, s * 10.9, 1.4, 13, 1.4, 'concrete');
  box(191, 0.7, s * 10.9, 1.5, 1.4, 1.5, 'hazard_stripes_worn');
  for (const y of [1.5, 5.6, 12.6])
    box(191, y, s * 10.9, 1.56, 0.2, 1.56, 'metal');
  fx('steam', 180.5, 0.05, s * 13.5, 5);
  fx('steam', 203.5, 0.05, s * 13.5, 5);
  fx('sparks', 192, 1.2, s * 13.5, 0.7);
}
cover(184, -5, 1, 3.5, 1.4);
cover(184, 5, 1, 3.5, 1.4);
cover(198, -6, 3.5, 1, 1.4);
cover(198, 6, 3.5, 1, 1.4);
for (const x of [181, 192, 203])
  put('port_warehouse_roof_truss', x, 9.4, 0, HALF_PI, 1.1);
for (const x of [177, 187, 197, 207])
  for (const z of [-6, 6]) {
    put('brk_highbay', x, 11.6, z, 0, 1.4);
    box(x, 12.3, z, 0.07, 1.5, 0.07, 'metal');
    if ((x === 187 || x === 197) === z < 0) light(x, 9.4, z, WHITE, 62, 26);
  }
light(209, 3.2, -5.5, BLUE, 16, 12);
light(209, 3.2, 5.5, VIOLET, 16, 12);
sign('holo', 'holo_kurogane', 211.1, 9.2, 0, 9, 4.5, -HALF_PI, BLUE, 0.1);
sign('holo', 'holo_android', 211.1, 8, -12, 2.5, 5, -HALF_PI, VIOLET, 0.2);
sign('holo', 'holo_implant', 211.1, 8, 12, 2.5, 5, -HALF_PI, BLUE, 0.2);
decal('off_kurogane_floor_crest', 191, 0, 7, 7, -HALF_PI, 0.8);
decal('floor_arrow', 176, 0, 2, 2.4, -HALF_PI, 0.55);
decal('oil_stain', 188, -8, 2.4, 2.4, 0.3, 0.5);
decal('crack_floor', 201, 3, 2.6, 2.6, 0.7, 0.5);
D.outline(192, 0, 23.6, 19.6);
for (const z of [-3.4, 3.4]) D.line(180.4, z, 203.6, z, 0.001);
for (const z of [-0.9, 0.9]) D.line(172.6, z, 180, z);
for (const s of [-1, 1])
  for (const x of [175.4, 208.4]) put('city_vent_grate', x, 0, s * 9.6);
decal('puddle1', 206, -9, 3, 1.8, 0.4, 0.6);
decal('puddle2', 178, 8, 3, 2, 1.2, 0.6);
decal('tire_marks', 176.4, -6, 4, 2, 0.2, 0.6);
// Ściana gabinetu: pancerna szyba po bokach wrót, nad nią płyty dowództwa.
for (const s of [-1, 1]) {
  hull(212, 7.5, s * 13, 1, 15, 10);
  D.wall({
    ...ARENA,
    axis: 'z',
    face: 211.5,
    into: -1,
    from: s < 0 ? -16 : 8,
    to: s < 0 ? -8 : 16,
    top: 13,
    bays: [bay('fus_shield_wall_panel', { scale: 1.05 })],
    depth: 0.35,
    behind: 0.6,
    collision: false,
  });
  box(212, 2, s * 5.25, 0.3, 4, 5.5, 'glass_clear');
  for (const z of [2.62, 5.25, 7.9]) box(212, 2, s * z, 0.42, 4, 0.16, 'metal');
  box(212, 0.2, s * 5.27, 0.44, 0.4, 5.44, 'hazard_stripes_worn');
}
box(212, 9.5, 0, 1, 11, 16, 'brk_hall_panel');
box(211.46, 4.18, 0, 0.14, 0.36, 15.9, 'trim');
D.gate(
  'gate-gabinet',
  block(212, DOOR_H / 2, 0, 1, DOOR_H, DOOR_HALF * 2, 'metal'),
  objective('brandt'),
  {
    open: 'lift',
    models: [
      {
        model: 'fus_shield_wall_panel',
        position: v(212),
        yaw: -HALF_PI,
        scale: 1.22,
      },
    ],
  },
);
// Gabinet Brandta z serwerem (x 212–228, szer. 16) i szyb windy towarowej.
floor(212, 228, 16, 'x51_archive_floor');
box(220, 6.5, 0, 18, 1, 18, 'concrete');
const OFFICE = { pier: NAVY, upper: NAVY, top: 6, depth: 0.5, back: 'metal' };
D.wall({
  ...OFFICE,
  face: 8,
  into: -1,
  from: 212.5,
  to: 228,
  bays: [bay('run4_wall_trophy'), bay('run24_wall_slat')],
});
D.wall({
  ...OFFICE,
  axis: 'z',
  face: 228,
  into: -1,
  from: -8,
  to: 8,
  bays: [
    bay('run24_wall_slat'),
    bay('run32_wall_dirty_pipes'),
    bay('run24_wall_slat'),
  ],
});
box(213.25, 3, -8.25, 1.5, 6, 0.5, NAVY);
box(223, 3, -8.25, 10, 6, 0.5, NAVY);
box(216, 5, -8.25, 4, 2, 0.5, NAVY);
D.frame({ face: -8, into: 1 }).slab(212.5, 228, 4.1, 4.2, 0.05, 0, 'neon_blue');
for (const x of [219, 221.5, 224, 226.5]) {
  hull(x, 1.2, 7.4, 1.4, 2.4, 0.9);
  put('vlt_server', x, 0, 7.4, Math.PI, 0.92);
}
hull(226.6, 0.45, -1, 1.4, 0.9, 3.2);
put('res_colonel_desk', 226.6, 0, -1, -HALF_PI);
against('kz_armor_frame', { axis: 'z', face: 228, into: -1 }, 3.9);
decal('res_kurogane_villa_crest', 220, 0.5, 4, 4, -HALF_PI, 0.75);
put('wh_ceiling_lamp', 219, 5.5, 1, HALF_PI);
put('wh_ceiling_lamp', 224.5, 5.5, 1, HALF_PI);
light(219, 5.1, 1, WHITE, 22, 13);
light(224.5, 5.1, 1, WHITE, 18, 12);
light(222, 2.6, 6, GREEN, 7, 7);
light(224, 3.8, -6.6, VIOLET, 11, 8);
D.frame({ face: -8, into: 1 }).mount('trm_led_bar_violet', 224, 4, 0.2, 0.8);
sign('holo', 'holo_kurogane', 227.6, 4.7, -3, 3, 1.5, -HALF_PI, BLUE, 0.1);
// Winda towarowa.
box(216, -0.5, -11, 8, 1, 6, 'steel_grating');
box(220.5, 3, -11.25, 1, 6, 5.5, 'metal');
box(216.6, 3, -14.5, 8.8, 6, 1, 'metal');
box(216.35, 6.5, -11.25, 8.3, 1, 6.5, 'concrete');
box(224.5, 3, -11.5, 7, 6, 6, 'concrete');
put('bw_freight_lift_frame', 216.2, 0, -13.75, 0, 0.98);
{
  const f = D.frame({ face: -14, into: 1 });
  f.mount('trm_led_bar_green', 216.2, 4.4, 0.6, 1);
  light(216.2, 4, -12.6, GREEN, 18, 10);
  D.frame({ face: -8, into: 1 }).sign(
    'neon',
    'stn_sign_winda',
    216,
    4.75,
    1.8,
    0.68,
    WHITE,
    0.06,
  );
}
level.rainShelters.push({ position: v(220, 3, -3), size: v(16, 6, 24) });
decal('floor_arrow', 216, -6.8, 1.6, 1.9, 0, 0.55);

// ---------- Przegrody i bramy odcinków.
const tileFace = {
  half: 5,
  top: 5,
  pier: 'kz_clinic_tile',
  upper: 'kz_clinic_tile',
  bays: [],
};
const yardFace = {
  half: 12,
  top: 14,
  pier: BRICK,
  upper: 'smog_soot_wall',
  bays: [bay('run32_ext_louvre'), bay('run32_ext_pipes')],
  group: 1,
};
const hallFace = {
  half: 14,
  top: 11,
  pier: 'overpass_concrete',
  upper: 'corrugated',
  bays: [
    bay('run32_wall_dirty_vent', { proud: 0.2 }),
    bay('run32_wall_dirty_plain'),
    bay('run32_wall_dirty_fusebox'),
  ],
};
const hqFace = {
  half: 7,
  top: 6,
  pier: NAVY,
  upper: NAVY,
  bays: [bay('fus_shield_wall_panel', { scale: 0.8 })],
};
const arenaFace = {
  half: 16,
  top: 13,
  pier: 'overpass_concrete',
  upper: 'smog_soot_wall',
  bays: [bay('fus_shield_wall_panel'), bay('run32_ext_louvre')],
};
{
  const f = bulkhead(
    36,
    14,
    14,
    tileFace,
    yardFace,
    'kz_clinic_tile',
    { model: 'ab_shutter_door_closed', scale: 1 },
    'gate-sluza',
    encounter('patrol-sluza'),
  );
  f.sign('neon', 'mis_sign_odlewnia', 0, 4.56, 1.9, 0.72, WHITE, 0.3);
  f.mount('wh_wall_terminal', 3.4, 1.3, 0.02, 0.9);
  light(34.6, 4, 0, AMBER, 12, 8);
}
{
  const f = bulkhead(
    84,
    16,
    14,
    yardFace,
    hallFace,
    BRICK,
    { model: 'kz_gate_shutter', scale: 1.11 },
    'gate-piece',
    encounter('piece'),
  );
  f.sign('neon', 'mis_sign_formiernia', 0, 5.6, 3.6, 1.35, WHITE, 0.08);
  for (const s of [-1, 1])
    f.lamp('kz_lamp_amber', s * 4.2, 5.4, 1.1, AMBER, 16, 11);
  f.poster('mtr_ad_kurogane', 8, 9.4, 3, 0.05);
}
{
  const f = bulkhead(
    136,
    16,
    13,
    hallFace,
    hqFace,
    'overpass_concrete',
    { model: 'trm_shutter', scale: 1.11, bar: 'trm_led_bar_blue' },
    'gate-formowanie',
    encounter('formowanie-tyl'),
  );
  f.sign('neon', 'mis_sign_sztab', 0, 5.6, 3.6, 1.35, WHITE, 0.08);
  for (const s of [-1, 1])
    f.lamp('kz_lamp_blue', s * 4.2, 5.4, 1.1, BLUE, 18, 12);
  sign('holo', 'holo_kurogane', 135.1, 8.4, 0, 6, 3, -HALF_PI, AMBER, 0.15);
}
{
  const f = bulkhead(
    172,
    18,
    15,
    hqFace,
    arenaFace,
    NAVY,
    { model: 'wh_gate_08', scale: 0.74, bar: 'trm_led_bar_violet' },
    'gate-sztab',
    encounter('straz'),
    { closedDuring: 'brandt' },
  );
  f.sign('neon', 'mis_sign_sztab', 0, 5.2, 2.6, 0.98, WHITE, 0.08);
  light(170.6, 4, 0, VIOLET, 14, 9);
}
D.gate(
  'gate-winda',
  block(216, 2, -8.25, 4, 4, 0.5, 'metal'),
  objective('server'),
  {
    open: 'lift',
    travelM: 4.2,
    models: [
      { model: 'fus_shield_wall_panel', position: v(216, 0, -8.25), scale: 1 },
    ],
  },
);

// ---------- Spotkania, bramy, punkty kontrolne
const points = (list) => list.map(([x, z]) => ({ x, z }));
level.encounters.push(
  {
    id: 'patrol-sluza',
    zone: boxZone(14, 0, 12, 10),
    wave: 'm06Sluza',
    spawnPoints: points([
      [25, -3],
      [26, 2.5],
      [31, -2],
      [31, 2.5],
    ]),
  },
  {
    id: 'piece',
    zone: boxZone(44, 0, 12, 24),
    wave: 'm06Piece',
    spawnPoints: points([
      [62, -5.5],
      [64, 5.5],
      [70, -5],
      [72.5, 5.5],
      [53, 4],
      [55, -4],
    ]),
    after: encounter('patrol-sluza'),
  },
  {
    id: 'formowanie-front',
    zone: boxZone(92, 0, 12, 28),
    wave: 'm06Formowanie',
    spawnPoints: points([
      [105, 2],
      [107, -3.5],
      [108, 8],
      [103, -8.5],
    ]),
    after: encounter('piece'),
  },
  {
    id: 'formowanie-tyl',
    zone: boxZone(113, 0, 14, 28),
    wave: 'm06Rozdzielnia',
    spawnPoints: points([
      [128, -7],
      [129, 6],
      [132, -2],
      [124, 7.5],
    ]),
    after: encounter('formowanie-front'),
  },
  {
    id: 'straz',
    zone: boxZone(143, 0, 10, 14),
    wave: 'm06Straz',
    spawnPoints: points([
      [158, -5],
      [160, 0.5],
      [166, 3],
      [167, -4],
    ]),
    after: encounter('formowanie-tyl'),
  },
  {
    id: 'brandt',
    zone: boxZone(195, 0, 30, 32),
    wave: 'm06Brandt',
    spawnPoints: points([[205, 0]]),
    after: encounter('straz'),
    bossFor: 'brandt',
  },
);
const GATE_ORDER = [
  'gate-sluza',
  'gate-piece',
  'gate-formowanie',
  'gate-sztab',
  'gate-gabinet',
  'gate-winda',
];
level.gates.sort((a, b) => GATE_ORDER.indexOf(a.id) - GATE_ORDER.indexOf(b.id));
for (const [id, x, width, after] of [
  ['start', 5, 10],
  ['piece', 40, 24, encounter('patrol-sluza')],
  ['formowanie', 88, 28, encounter('piece')],
  ['przedpokoj', 140, 14, encounter('formowanie-tyl')],
  ['przed-arena', 167, 14, encounter('straz')],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: -90,
    zone: boxZone(x, 0, 6, width),
    ...(after ? { after } : {}),
  });
level.checkpoints.push({
  id: 'po-brandcie',
  position: v(204),
  yawDeg: -90,
  zone: boxZone(200, 0, 56, 36),
  after: objective('brandt'),
});
groundDecals(level);
{
  const F = finisher(level);
  // Ta sama trasa, którą sprawdza test przejścia misji.
  F.route([
    [5, 0],
    [31, 0.75],
    [40, -1],
    [48, -1],
    [48.2, 1.6],
    [65.3, 1.6],
    [65.3, -0.8],
    [73.5, -0.8],
    [73.5, 2],
    [80.5, 2],
    [80.5, 0],
    [86.5, -0.8],
    [95.5, -0.8],
    [95.5, 2],
    [107.5, 2],
    [107.5, -2],
    [119.5, -2],
    [119.5, 2.5],
    [128.5, 2.5],
    [128.5, -0.5],
    [140, -1],
    [151, -1],
    [151, 0.4],
    [176, 0.4],
    [192, 0],
    [214, 0],
    [223, -5.5],
    [224, -7.05],
    [216, -5.5],
    [216, -11.5],
  ]);
  F.repaint(-1, 213, { concrete: 'concrete_raw_cast' }, (b) => b.size.y > 1.5);
  const COLD = [
    'run8_wall_coolant',
    'met_switchgear',
    'fus_cryopump_unit',
    'trm_tool_cart',
  ];
  const FORGE = [
    'fus_wall_pipe_manifold',
    'met_power_turbine',
    'trm_pallet_wrapped',
    'met_switchgear',
    'fus_capacitor_bank',
    'trm_tool_cart',
    'wh_pallet_rack',
  ];
  const STAFF = [
    'brk_lockers',
    'met_switchgear',
    'trm_parcel_shelf',
    'met_vent_unit',
    'met_bench_station',
  ];
  const COMMAND = [
    'lab_cryo_server_rack',
    'trm_control_cabinet',
    'run8_wall_console',
    'fus_telemetry_screen_wall',
    'met_switchgear',
  ];
  F.hug(2, 35, COLD, { lane: 2.4 });
  F.hug(37, 83, FORGE);
  F.hug(85, 135, FORGE);
  F.hug(137, 171, STAFF, { lane: 2.8 });
  F.hug(173, 211, COMMAND);
  const CASTING = [
    [
      ['trm_pallet_wrapped', 0, 0, 0.1],
      ['trm_tool_cart', 1.9, 0.6, 1.2],
    ],
    [['fus_cryopump_unit', 0, 0, 0]],
    [
      ['trm_crate_long', 0, 0, 0.2],
      ['trm_crate_secure', 0.3, 1.5, -0.1],
    ],
    [['wh_forklift', 0, 0, 0.6]],
    [['met_power_turbine', 0, 0, 0]],
  ];
  F.scatter(38, 82, -11, 11, CASTING, { step: 8, lane: 1.6 });
  F.scatter(86, 134, -13, 13, CASTING, { step: 8, lane: 1.6 });
  F.scatter(
    174,
    210,
    -15,
    15,
    [
      [
        ['trm_control_cabinet', 0, 0, 0],
        ['trm_control_cabinet', 1.2, 0, 0],
      ],
      [
        ['wh_weapon_case_stack', 0, 0, 0.3],
        ['trm_crate_secure', 1.8, 0.4, -0.2],
      ],
      [
        ['lab_cryo_server_rack', 0, 0, 0],
        ['lab_cryo_server_rack', 1.3, 0, 0],
      ],
    ],
    { step: 8, lane: 1.8 },
  );
  F.brighten(37, 135, [-8, 8], { step: 12, color: '#ffd3a0' });
  F.brighten(137, 211, [-5, 5], { step: 12, color: '#fff1d6' });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    30,
    226,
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
  'src/data/levels/m06-odlewnia.json',
  JSON.stringify(level, null, 2) + '\n',
);

if (!LEVEL_ONLY) {
  for (const [id, waves, extra] of [
    [
      'm06Sluza',
      [
        [
          ['assaulter', 2],
          ['gunner', 1],
        ],
      ],
    ],
    [
      'm06Piece',
      [
        [
          ['assaulter', 3],
          ['gunner', 2],
          ['drone', 1],
        ],
      ],
    ],
    [
      'm06Formowanie',
      [
        [
          ['shielder', 2],
          ['gunner', 2],
          ['turret', 1],
        ],
      ],
    ],
    [
      'm06Rozdzielnia',
      [
        [
          ['drone', 2],
          ['assaulter', 3],
          ['gunner', 1],
        ],
      ],
    ],
    [
      'm06Straz',
      [
        [
          ['executor', 1],
          ['shielder', 1],
          ['sniper', 1],
          ['gunner', 1],
        ],
      ],
    ],
    [
      'm06Brandt',
      [[['securityChief', 1]]],
      { firstBreakS: 5, maxAlive: 1, minSpawnDistance: 0 },
    ],
  ]) {
    const wave = JSON.parse(
      readFileSync('src/data/waves/missionPatrol.json', 'utf8'),
    );
    Object.assign(wave, {
      id,
      maxAlive: 8,
      waves: waves.map((groups) => ({
        spawnIntervalS: 0.5,
        groups: groups.map(([enemy, count]) => ({ enemy, count })),
      })),
      ...extra,
    });
    writeFileSync(
      `src/data/waves/${id}.json`,
      JSON.stringify(wave, null, 2) + '\n',
    );
  }

  // Dane misji: poziom liniowy zamiast sekwencji pokoi runu.
  const path = 'src/data/missions/m06-odlewnia.json';
  const mission = JSON.parse(readFileSync(path, 'utf8'));
  const { id, ...rest } = mission;
  delete rest.level;
  delete rest.typeWeights;
  delete rest.roomPools;
  delete rest.enemies;
  rest.fixedNodes = rest.fixedNodes
    .filter((node) => node.final)
    .map((node) => {
      const copy = { ...node };
      delete copy.guards;
      return copy;
    });
  writeFileSync(
    path,
    JSON.stringify({ id, level: 'm06-odlewnia', ...rest }, null, 2) + '\n',
  );
}
