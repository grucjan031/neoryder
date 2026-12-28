// M16 „Sala monitorów”: node tools/levels/buildM16.mjs (z katalogu repo); `--data` zapisuje też misję i fale.
// Trasa przez budynek Orbis: rampa pod estakadą → kanał dostaw → hala załadunkowa → pion techniczny →
// korytarz serwerowy z widokiem na Bulwar → przedpole ochrony → amfiteatr operatorski.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { boundsOf, dresser, groundDecals, LEVEL_ONLY } from './_dress.mjs';
import { finisher } from './_finish.mjs';
import { envelope } from './_envelope.mjs';
import { bare, flush, module, roomKit } from './_rooms.mjs';

const id = 'm16-sala-monitorow';
const upper = 10.08;
const num = (n) => Number(n.toFixed(4));
const v = (x, y = 0, z = 0) => ({ x: num(x), y: num(y), z: num(z) });
const box = (position, size) => ({ kind: 'box', position, size });
const level = {
  staticBatching: true,
  id,
  name: 'Sala Monitorów Orbis',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'bulwarBackstreets',
  ambience: [
    { kind: 'hum', position: { x: 43, y: 2, z: 1 }, radiusM: 20 },
    { kind: 'generator', position: { x: 103, y: 11, z: -2 }, radiusM: 18 },
    { kind: 'screens', position: { x: 160, y: 11, z: 2 }, radiusM: 24 },
  ],
  playerSpawn: v(3, 0, 0.5),
  spawnPoints: [v(61, 0, -9), v(76, 0, 7), v(138, upper, -2), v(149, upper, 2)],
  maxAlive: 14,
  blocks: [],
  decor: [],
  decals: [],
  lights: [],
  signs: [],
  rainShelters: [],
  hazards: [],
  sections: [],
  encounters: [],
  gates: [],
  checkpoints: [],
  ambientFx: [],
};
const files = new Map();
const bounds = JSON.parse(
  readFileSync('src/data/render/mapModelBounds.json', 'utf8'),
);
const theme = JSON.parse(
  readFileSync('src/data/themes/neonStreet.json', 'utf8'),
).render;
const walkable = { walkable: true };
const sectionStats = {};
let section;
function block(x, y, z, w, h, d, material, extra = {}) {
  level.blocks.push({
    position: v(x, y, z),
    size: v(w, h, d),
    material,
    ...extra,
  });
  sectionStats[section].materials.add(material);
  sectionStats[section].blocks++;
}
function model(name, x, y, z) {
  const { min, max, materials } = bounds[name];
  block(
    x + (min[0] + max[0]) / 2,
    y + (min[1] + max[1]) / 2,
    z + (min[2] + max[2]) / 2,
    ...max.map((end, i) => end - min[i]),
    'metal',
    { model: name, instance: true },
  );
  for (const m of materials)
    sectionStats[section].materials.add(m.replace(/^mat_/, ''));
}
function decal(texture, position, w, h, yaw = 0, extra = {}) {
  level.decals.push({
    texture,
    position,
    size: { w, h },
    yaw,
    surface: 'wall',
    ...extra,
  });
  sectionStats[section].decals++;
}
function sign(texture, position, w, h, yaw, tint) {
  level.signs.push({
    texture,
    position,
    size: { w, h },
    yaw,
    kind: 'neon',
    tint,
  });
  sectionStats[section].signs++;
}
function light(x, y, z, color, intensity, range) {
  level.lights.push({
    position: v(x, y, z),
    color,
    intensity,
    range,
    groundGlow: false,
  });
  sectionStats[section].lights++;
}
function fixture(x, y, z, color = 'white', intensity = 8, range = 7) {
  block(x, y + 0.12, z, 0.82, 0.17, 0.33, 'trim');
  block(
    x,
    y + 0.015,
    z,
    0.66,
    0.045,
    0.24,
    color === 'white' ? 'light_white' : 'neon_' + color,
  );
  light(x, y - 0.04, z, theme['neon_' + color], intensity, range);
}
function begin(key, name, a, b, width, floorY, height, z = 0) {
  section = key;
  sectionStats[key] = {
    blocks: 0,
    lights: 0,
    decor: 0,
    decals: 0,
    signs: 0,
    materials: new Set(),
  };
  const position = v((a + b) / 2, floorY + height / 2, z),
    size = v(b - a, height + 0.4, width);
  level.sections.push({ id: key, name, zone: box(position, size) });
  if (key !== 'rampa') {
    level.rainShelters.push({
      position,
      size: v(b - a + 0.1, height + 2, width + 0.2),
    });
    block(
      position.x,
      floorY + height + 0.12,
      z,
      b - a,
      0.24,
      width,
      'concrete_raw_cast',
      { ceiling: true },
    );
  }
}
function floor(a, b, z, width, top, material) {
  block((a + b) / 2, top - 0.2, z, b - a, 0.4, width, material, walkable);
}
function partition(
  x,
  y,
  z1,
  z2,
  h,
  material = 'concrete_raw_cast',
  extra = {},
) {
  block(x, y + h / 2, (z1 + z2) / 2, 0.28, h, z2 - z1, material, extra);
}
function walls(a, b, floorY, height, z1, z2, material, extra = {}) {
  for (const z of [z1, z2])
    block(
      (a + b) / 2,
      floorY + height / 2,
      z,
      b - a,
      height,
      0.24,
      material,
      extra,
    );
}
let advert = 0;
const adverts = [
  ['hotel', '#3d7bff'],
  ['karaoke', '#8a5cff'],
  ['bar_24h', '#ffae1a'],
  ['cocktail', '#8a5cff'],
  ['noodles', '#ffae1a'],
  ['pharmacy', '#6dff4a'],
  ['repair', '#3d7bff'],
  ['open', '#6dff4a'],
];
function windowPane(x, y, z, w, h) {
  block(x, y, z, w, h, 0.14, 'glass_clear');
  decal(
    'off_rain_streaks_glass',
    v(x, y, z - 0.08),
    w - 0.08,
    h - 0.08,
    Math.PI,
    { opacity: 0.45 },
  );
  for (const dx of [-0.25, 0.26]) {
    const px = x + w * dx;
    // Reklama Bulwaru za mokrą szybą: tablica w ramie z żywym neonem.
    block(px, y + 0.16, z + 0.52, 2.1, 1.05, 0.12, 'run31_graphite');
    const [texture, tint] = adverts[advert++ % adverts.length];
    sign(texture, v(px, y + 0.16, z + 0.43), 1.96, 0.94, Math.PI, tint);
  }
  for (const dx of [0, 0.5])
    block(x + w * dx, y, z - 0.1, 0.1, h, 0.14, 'metal');
}

// ---------- Oprawa: przęsła na licach dawnych ścian. Kolizja ścian zostaje, widok przejmują moduły.
const D = dresser(level);
const { span } = roomKit(level, D);
const { put } = D;
const HALF_PI = Math.PI / 2;
const AMBER = '#ffae1a';
const GREEN = '#6dff4a';
const VIOLET = '#8a5cff';
const BLUE = '#3d7bff';
const WHITE = '#fff1d6';
const glow = (x, y, z, color, power, range) => {
  light(x, y, z, color, power, range);
  delete level.lights.at(-1).groundGlow;
};
const unseen = { visible: false, bullets: false };
const fx = (kind, x, y, z, rate) =>
  level.ambientFx.push({ kind, position: v(x, y, z), rate });
/** Dawna kolizja mebla z modelem w środku. */
function dressed(x, y, z, w, h, d, name, scale = 1, yaw = 0) {
  block(x, y, z, w, h, d, 'metal', unseen);
  put(name, x, y - h / 2, z, yaw, scale);
}
/** Ściana z przęseł przed niewidoczną bryłą; `tiers` to piętra modułów. */
function clad(at, from, to, base, tiers, look) {
  let y = base;
  let frame;
  for (const [height, bays] of tiers) {
    const f = D.wall({
      ...at,
      from,
      to,
      base: y,
      top: y + height,
      bays,
      collision: false,
      depth: 0.7,
      behind: 0.1,
      pierMin: 0.25,
      upper: look.pier,
      back: look.pier,
      ...look,
    });
    frame ??= f;
    y += height;
  }
  frame.slab(from, to, base, base + 0.12, 0.03, 0, 'trim');
  return frame;
}
const orbis = (name, on) => module('run31_wall_' + name, 3, 3.62, { on });
const outer = (name) => module('run31_ext_' + name, 3, 4.02);
const shutter = flush('trm_shutter', 4.55, 5.12);
const plate = (texture, h = 1.3, folder = 'decals', w = 2) =>
  bare(w, 4, (f, u, n, base) =>
    f.poster(texture, u, base + 1.9, h, 0.014, folder),
  );
/** Płyty dekoracyjne na cienkiej ścianie: stoją przed licem, więc nie potrzebują niszy. */
function panels(frame, base, list) {
  for (const [name, u, y = 0] of list)
    frame.mount(name, u, base + y, 0.004 - boundsOf(name).min[2]);
}

begin('rampa', 'Rampa pod estakadą', 0, 30, 20, 0, 8);
for (const [z0, z1, material] of [
  [-10, -4.2, 'targ_wet_pavers'],
  [-4.2, -4, 'trim'],
  [-4, 4.6, 'highway_asphalt_worn'],
  [4.6, 4.8, 'trim'],
  [4.8, 10, 'targ_wet_pavers'],
])
  floor(0, 30, (z0 + z1) / 2, z1 - z0, 0, material);
walls(0, 30, 0, 1, -10, 10, 'overpass_concrete');
partition(0, 0, -10, 10, 4, 'metal', unseen);
// Elewacja Orbis wzdłuż podjazdu i mur za plecami.
{
  const f = clad(
    { face: -9.86, into: 1 },
    0.14,
    29.76,
    0,
    [
      [5.2, [outer('flute'), shutter, outer('louvre'), outer('flute')]],
      [4, [outer('louvre'), outer('flute'), outer('louvre')]],
    ],
    { pier: 'run31_concrete' },
  );
  f.slab(0.14, 29.76, 5.1, 5.3, 0.16, 0, 'run31_graphite');
  f.slab(0.14, 29.76, 5.3, 5.36, 0.12, 0, 'neon_blue');
  f.sign('neon', 'off_it_repro', 12.4, 6.6, 3.2, 1.6, BLUE, 0.08);
  const back = clad(
    { axis: 'z', face: 0.14, into: 1 },
    -9.86,
    9.88,
    0,
    [[4.6, [outer('flute'), shutter, outer('louvre')]]],
    { pier: 'run31_concrete' },
  );
  back.slab(-9.86, 9.88, 4.3, 4.5, 0.14, 0, 'run31_graphite');
}
for (const x of [7, 18]) {
  for (const z of [-8, 8]) {
    block(x, 3.1, z, 1.1, 6.2, 1.35, 'overpass_concrete');
    model('bw_stn_platform_pylon', x + 1, 0, z);
  }
  block(x, 6.42, 0, 2, 0.64, 18, 'overpass_concrete');
  for (const z of [-8, 8]) {
    block(x, 0.35, z, 1.18, 0.7, 1.43, 'hazard_stripes_worn');
    block(x, 5.98, z, 1.3, 0.22, 1.55, 'run31_graphite');
  }
  for (const z of [-3.4, 3.4]) {
    put('off_linear_baffle_light', x, 5.75, z, HALF_PI);
    glow(x, 5.3, z, WHITE, 34, 14);
  }
}
block(12.5, 7.07, 0, 15, 0.68, 19, 'overpass_concrete', { ceiling: true });
for (const z of [-9.6, 9.6]) span(5, 20, 6.7, 7.7, z - 0.12, z + 0.12, 'trim');
level.rainShelters.push({ position: v(12.5, 3.7), size: v(15, 7.4, 19) });
for (const [x, z] of [
  [12, -2],
  [22, 2.7],
])
  model('bw_stn_luggage_cart', x, 0, z);
for (const x of [4, 14, 24]) model('bw_stn_handrail_set', x, 0, -8.8);
for (const x of [7, 18]) {
  block(x, 3.3, 9.62, 5, 2.15, 0.33, 'container_graphite');
  sign(
    x < 10 ? 'hotel' : 'metro',
    v(x, 3.3, 9.44),
    4.8,
    1.85,
    Math.PI,
    x < 10 ? '#957dad' : '#8491c0',
  );
}
for (const x of [3, 10, 19, 27])
  decal('puddle2', v(x, 0.015, 3.5), 2.5, 1.4, 0, { surface: 'floor' });
for (const x of [8, 20]) D.decal('run31_trasa', x, 0.5, 5.6, 1.05, 0, 0.8);
D.decal('tire_marks', 14, -2.6, 9, 2.6, 0.04, 0.8);
D.decal('floor_stop', 25.4, 0.5, 3, 1.4, -HALF_PI, 0.8);
D.decal('floor_arrow', 28.2, 0.5, 1.8, 1.8, -HALF_PI, 0.9);
for (const s of [-1, 1]) D.line(1, 0.3 + s * 3.9, 29, 0.3 + s * 3.9);
// Ściana doków: wrota, odbojniki i uchylone przejście na szerokość palety.
partition(29.9, 0, -10, -2.2, 5, 'metal', unseen);
partition(29.9, 0, 2.6, 10, 5, 'metal', unseen);
partition(29.9, 0, -2.2, -0.2, 5, 'run31_concrete');
partition(29.9, 0, 1.2, 2.6, 5, 'run31_concrete');
block(29.9, 4.2, 0.5, 0.28, 1.65, 1.4, 'run31_concrete');
{
  const at = { axis: 'z', face: 29.76, into: -1 };
  const look = { pier: 'run31_concrete' };
  clad(
    at,
    -9.86,
    -2.2,
    0,
    [[5.4, [shutter, plate('run18_city_plan', 1.2, 'posters')]]],
    look,
  );
  clad(
    at,
    2.6,
    9.88,
    0,
    [[5.4, [shutter, plate('bio_hazard_sign', 1, 'posters')]]],
    look,
  );
  const f = D.frame(at);
  for (const z of [-0.29, 1.29])
    f.slab(z - 0.09, z + 0.09, 0, 3.4, 0.05, 0, 'hazard_stripes_worn');
  f.slab(-0.38, 1.38, 3.4, 3.58, 0.08, 0, 'trim');
  f.slab(-9.86, 9.88, 5.2, 5.4, 0.16, 0, 'run31_graphite');
  put('trm_led_bar_green', 29.6, 3.7, 0.5, -HALF_PI, 0.4);
  for (const z of [-8, -4.4, 4.8, 8.4])
    f.mount('trm_dock_bumper', z, 0.1, 0.03);
  glow(28.6, 3.4, -6, AMBER, 26, 10);
  glow(28.6, 3.4, 6.4, AMBER, 26, 10);
}
put('city_ac_unit', 2, 3, -9.5);
fx('steam', 24, 0, -9.2, 3);
fx('drip', 18, 6.1, 2, 4);
fixture(29.5, 3.4, -1.2, 'amber', 12);
sign(
  'targ_sign_dostawy',
  v(29.62, 4.35, 0.5),
  3.1,
  0.9,
  -Math.PI / 2,
  theme.neon_white,
);

begin('zaplecze', 'Zaplecze dostaw', 30, 55, 4, 0, 4);
for (const [z0, z1, material] of [
  [-2, -1.25, 'steel_grating'],
  [-1.25, 1.25, 'lab_epoxy_floor'],
  [1.25, 2, 'steel_grating'],
])
  floor(30, 55, (z0 + z1) / 2, z1 - z0, 0, material);
walls(30, 55, 0, 4, -2, 2, 'metal', unseen);
{
  const look = { pier: 'run31_concrete', depth: 0.35 };
  const bays = [
    orbis('rib'),
    orbis('duct'),
    orbis('panel'),
    plate('res_ee_orbis_grid_firewall', 1.3, 'decals', 1.7),
  ];
  const n = clad({ face: -1.88, into: 1 }, 30.04, 54.86, 0, [[4, bays]], look);
  const p = clad(
    { face: 1.88, into: -1 },
    30.04,
    54.86,
    0,
    [
      [
        4,
        [...bays.slice(1), plate('off_printer_error_note', 0.7, 'decals', 1.2)],
      ],
    ],
    look,
  );
  for (const f of [n, p]) f.slab(30.04, 54.86, 3.8, 4, 0.12, 0, 'trim');
}
for (const [i, x] of [33, 38, 43, 48, 53].entries())
  dressed(
    x,
    1,
    -1.63,
    1.7,
    2,
    0.58,
    i % 2 ? 'bw_stn_lost_found_shelf' : 'run31_shelf',
    i % 2 ? 0.7 : 0.94,
  );
for (const x of [34, 41, 48, 54]) {
  put('wh_ceiling_lamp', x, 4 - boundsOf('wh_ceiling_lamp').max[1], 0);
  glow(x, 3.3, 0, WHITE, 18, 8);
}
for (let x = 32; x < 55; x += 4) put('vlt_cable_tray', x, 3.86, 1.35);
for (const x of [36, 50]) D.decal('run31_trasa', x, 0, 4.2, 0.79, 0, 0.75);
level.decor.push({
  model: 'city_vent_grate',
  position: v(48, 0.008, 1.05),
  scale: 0.48,
});
sectionStats[section].decor++;
// Skrytka Nadii: skrzynka kurierska pod ścianą.
dressed(42, 0.52, 1.54, 1.1, 1.04, 0.6, 'trm_iskra_case', 0.95, Math.PI);
D.decal('floor_pallet_bay', 42, 1.1, 1.7, 1.2, 0, 0.8);
fx('steam', 52, 0, 1.2, 2);

begin('hala', 'Hala załadunkowa', 55, 83, 24, 0, 8);
for (const [z0, z1, material] of [
  [-12, -9.9, 'run31_floor'],
  [-9.9, -9.7, 'trim'],
  [-9.7, 10, 'lab_epoxy_floor'],
  [10, 10.2, 'trim'],
  [10.2, 12, 'run31_floor'],
])
  floor(55, 83, (z0 + z1) / 2, z1 - z0, 0, material);
walls(55, 83, 0, 8, -12, 12, 'metal', unseen);
for (const [lo, hi] of [
  [-12, -2],
  [2, 12],
])
  partition(55, 0, lo, hi, 8, 'metal', unseen);
for (const [lo, hi] of [
  [-12, -4.1],
  [4.1, 12],
])
  partition(83, 0, lo, hi, 8, 'metal', unseen);
partition(83, 0, -4.1, -3.75, 8, 'run31_concrete');
partition(83, 0, -1.05, 4.1, 8, 'run31_concrete');
partition(83, 3.3, -3.75, -1.05, 4.7, 'run31_concrete');
partition(55, 4.24, -2, 2, 3.76, 'run31_concrete');
{
  const look = { pier: 'run31_concrete', depth: 0.6 };
  const run = module('wh_wall_run', 8, 3.7);
  const upper = (h) => [h, [bare(3, h, () => {})]];
  const sides = [
    clad(
      { face: -11.88, into: 1 },
      55.14,
      82.86,
      0,
      [[5.4, [shutter, orbis('duct'), orbis('rib'), shutter, run]], upper(2.6)],
      look,
    ),
    clad(
      { face: 11.88, into: -1 },
      55.14,
      82.86,
      0,
      [
        [5.4, [run, shutter, orbis('rib'), orbis('duct'), orbis('panel')]],
        upper(2.6),
      ],
      look,
    ),
    clad(
      { axis: 'z', face: 55.14, into: 1 },
      -11.88,
      -2,
      0,
      [[5.4, [shutter, orbis('rib')]], upper(2.6)],
      look,
    ),
    clad(
      { axis: 'z', face: 55.14, into: 1 },
      2,
      11.88,
      0,
      [[5.4, [orbis('duct'), shutter]], upper(2.6)],
      look,
    ),
    clad(
      { axis: 'z', face: 82.86, into: -1 },
      -11.88,
      -4.1,
      0,
      [[5.4, [orbis('rib'), orbis('duct')]], upper(2.6)],
      look,
    ),
    clad(
      { axis: 'z', face: 82.86, into: -1 },
      4.1,
      11.88,
      0,
      [[5.4, [orbis('duct'), orbis('panel')]], upper(2.6)],
      look,
    ),
  ];
  for (const [i, f] of sides.entries()) {
    const [a, b] =
      i < 2
        ? [55.14, 82.86]
        : [
            [-11.88, -2],
            [2, 11.88],
            [-11.88, -4.1],
            [4.1, 11.88],
          ][i - 2];
    f.slab(a, b, 5.4, 5.6, 0.14, 0, 'run31_graphite');
    f.slab(a, b, 5.62, 5.68, 0.1, 0, 'neon_amber');
    for (let u = a + 2.4; u < b - 2; u += 6)
      f.mount('vlt_cable_tray', u, 6.9, 0.34);
  }
  // Właz do pionu technicznego: taśma, zielona listwa i szyld.
  const f = D.frame({ axis: 'z', face: 82.86, into: -1 });
  for (const z of [-3.84, -0.96])
    f.slab(z - 0.09, z + 0.09, 0, 3.3, 0.05, 0, 'hazard_stripes_worn');
  f.slab(-3.93, -0.87, 3.3, 3.46, 0.08, 0, 'trim');
  put('trm_led_bar_green', 82.66, 3.42, -2.4, -HALF_PI, 0.66);
  glow(81.8, 2.9, -2.4, GREEN, 18, 8);
  f.sign('neon', 'off_it_repro', -2.4, 4.7, 2.6, 1.3, WHITE, 0.08);
  panels(f, 0, [['run31_wall_panel', 1.4]]);
  sides[1].sign('neon', 'run31_sign_tasmy', 79, 2.9, 2.3, 0.86, VIOLET, 0.06);
}
/** Skrzynia ładunkowa: rama, ryfle, zamki i etykieta zamiast gładkiej bryły. */
function crate(x, z, h, material, label) {
  block(x, 0.1, z, 2.7, 0.2, 1.75, 'boardwalk_planks', { instance: true });
  block(x, (h + 0.2) / 2, z, 2.55, h - 0.2, 1.65, material, { instance: true });
  for (const dx of [-1.24, 1.24])
    for (const dz of [-0.79, 0.79])
      block(
        x + dx,
        (h + 0.2) / 2,
        z + dz,
        0.1,
        h - 0.19,
        0.1,
        'run31_graphite',
        {
          instance: true,
        },
      );
  for (const y of [0.26, h - 0.038])
    for (const dz of [-0.8, 0.8])
      block(x, y, z + dz, 2.4, 0.1, 0.08, 'run31_graphite', { instance: true });
  for (const dx of [-0.42, 0.42])
    for (const s of [-1, 1])
      block(x + dx, (h + 0.2) / 2, z + s * 0.84, 0.06, h - 0.4, 0.05, 'metal', {
        instance: true,
      });
  for (const s of [-1, 1])
    decal(
      label,
      v(x + s * 0.82, h * 0.62 + 0.05, z + s * 0.834),
      0.62,
      0.31,
      s > 0 ? 0 : Math.PI,
      { textureFolder: 'labels', lit: true },
    );
}
for (const [i, x] of [59, 64, 69, 74, 79].entries()) {
  for (const [j, z] of [-6.5, -2.5, 3.5, 8.5].entries()) {
    if ((i + j) % 3 === 0) continue;
    const h = 1.2 + ((i + 2 * j) % 4) * 0.4;
    crate(
      x,
      z,
      h,
      [
        'container_graphite',
        'container_navy',
        'container_olive',
        'container_ochre',
      ][(i * 2 + j) % 4],
      (i + j) % 2 ? 'label_barcode' : 'label_stencil',
    );
    D.decal('floor_pallet_bay', x, z, 3.5, 2.5, 0, 0.85);
  }
}
for (const x of [59, 68, 77]) {
  block(x, 7.5, 0, 0.4, 0.6, 24, 'run31_graphite');
  for (const z of [-6, 6]) {
    put(
      'fus_highbay_light_strip',
      x,
      7.2 - boundsOf('fus_highbay_light_strip').max[1],
      z,
      HALF_PI,
    );
    glow(x, 6.4, z, WHITE, 48, 16);
  }
}
put('wh_overhead_crane', 72.6, 5.5, 0, HALF_PI);
for (const s of [-1, 1])
  span(55.2, 82.8, 7.62, 7.98, s * 7.6 - 0.2, s * 7.6 + 0.2, 'trim');
for (const z of [-0.95, 1.95]) D.line(55.6, z, 82, z);
for (const x of [61.5, 71.5]) D.decal('run31_trasa', x, 0.5, 5.2, 0.98, 0, 0.8);
D.decal('tire_marks', 66, 6, 9, 2.6, 0.05, 0.75);
D.decal('oil_stain', 71.5, -4.4, 2, 2, 0.4, 0.6);
D.decal('floor_arrow', 80.6, -2.4, 2, 2, -HALF_PI, 0.9);
fx('steam', 70, 0, -11.4, 3);
model('bw_stn_luggage_cart', 57, 0, 7.1);
// Półki archiwum osłaniają wnęki; przejście pozostaje otwarte z obu boków.
for (const x of [57, 77]) {
  block(x, 1.7, -8.4, 3.4, 3.4, 0.3, 'run31_graphite');
  for (const side of [-1, 1]) {
    block(x + side * 1.6, 1.7, -9, 0.22, 3.4, 1.3, 'run31_graphite');
    block(x + side * 1.6, 3.43, -9, 0.26, 0.06, 1.34, 'trim');
  }
  block(x, 3.43, -8.4, 3.5, 0.06, 0.36, 'neon_amber');
  const f = D.frame({ face: -8.25, into: 1 });
  f.poster('off_kpi_poster', x + 1, 1.9, 1.3, 0.014, 'decals');
  f.poster('trm_screen_manifest', x - 0.55, 2, 1, 0.02, 'screens');
}
// Szafa lokalnego archiwum taśm.
block(79, 0.83, 10.85, 1.9, 1.66, 0.76, 'metal', unseen);
put('vlt_card_catalog', 79, 0, 10.85, Math.PI, 0.9);
glow(79, 2.5, 9.6, VIOLET, 16, 7);

// Trzy biegi po 14 stopni i dwa międzypiętra. Środkowy bieg wraca ku hali.
begin('pion', 'Pion techniczny', 83, 93, 8, 0, 13.5);
floor(83, 93, 0, 8, 0, 'lab_epoxy_floor');
walls(83, 93, 0, 13.5, -4, 4, 'metal', unseen);
partition(83, 8, -4, 4, 5.5, 'run31_concrete');
for (const s of [-1, 1]) {
  const f = clad(
    { face: s * 3.88, into: -s },
    83.14,
    92.86,
    0,
    [
      [3.62, [orbis('rib'), orbis('duct'), orbis('rib')]],
      [3.62, [orbis('duct'), orbis('panel'), orbis('rib')]],
      [3.62, [orbis('rib'), orbis('duct'), orbis('panel')]],
      [2.64, [bare(3, 2.6, () => {})]],
    ],
    { pier: 'run31_concrete', depth: 0.32 },
  );
  for (const y of [3.62, 7.24, 10.86])
    f.slab(83.14, 92.86, y - 0.06, y + 0.06, 0.02, 0, 'neon_green');
}
for (let flight = 0; flight < 3; flight++) {
  const z = (flight - 1) * 2.4;
  for (let i = 0; i < 14; i++) {
    const x = flight === 1 ? 91.25 - i * 0.5 : 84.75 + i * 0.5;
    block(
      x,
      (flight * 14 + i + 1) * 0.24 - 0.12,
      z,
      0.5,
      0.24,
      2.4,
      'steel_grating',
      walkable,
    );
  }
  const x = flight === 1 ? 83.75 : 92.25;
  block(
    x,
    (flight + 1) * 3.36 - 0.12,
    z + (flight < 2 ? 1.2 : 0),
    1.5,
    0.24,
    flight < 2 ? 4.8 : 2.4,
    'steel_grating',
    walkable,
  );
  fixture(
    x,
    (flight + 1) * 3.36 + 1.75,
    3.72,
    flight === 1 ? 'green' : 'white',
    flight === 1 ? 14 : 26,
    9,
  );
}
block(83.75, 0.02, -2.4, 1.5, 0.04, 2.4, 'steel_grating', walkable);
glow(88, 12.6, 0, WHITE, 26, 11);
put('trm_highbay_short', 88, 13.5, 0);
block(84.1, 4.47, 3.78, 1.05, 1.35, 0.32, 'machine');
for (const x of [83.82, 84.1, 84.38])
  block(x, 4.52, 3.58, 0.11, 0.25, 0.1, 'neon_green');
partition(93, 0, -4, 4, upper - 0.25, 'run31_concrete');
partition(93, upper, -4, 1.13, 3.3, 'run31_concrete');
partition(93, upper, 3.52, 4, 3.3, 'run31_concrete');
{
  const f = D.frame({ axis: 'z', face: 92.86, into: -1 });
  panels(f, 0, [
    ['run31_wall_rib', -2.2],
    ['run31_wall_duct', 0.9],
  ]);
  f.sign('neon', 'arrow', 0.2, upper + 1.9, 1.3, 0.65, GREEN, 0.06);
}

begin('korytarz', 'Korytarz serwerowy', 93, 133, 9.2, upper, 4.3, -1.1);
// Jedna płyta: laser musi mieścić się w obrysie podłogi, a siatka przejść łączyć kanał z korytarzem.
floor(93, 133, -1.1, 9.2, upper, 'run31_floor');
block(113, upper + 2.15, -5.7, 40, 4.3, 0.22, 'metal', unseen);
clad(
  { face: -5.59, into: 1 },
  93.14,
  132.86,
  upper,
  [[4.3, [orbis('duct'), orbis('rib'), orbis('panel'), orbis('rib')]]],
  { pier: 'run31_concrete', depth: 0.32 },
);
// Ściana serwerów oddziela kanał obchodzący grodzie. Przerwy w ścianie tworzą wejście i wyjście.
for (const [a, b] of [
  [93, 99],
  [102, 124],
  [127, 133],
]) {
  block((a + b) / 2, upper + 1.8, -3, b - a, 3.6, 0.2, 'run31_graphite');
  span(a, b, upper + 3.6, upper + 3.68, -3.12, -2.88, 'neon_blue');
  const n = Math.floor((b - a) / 3.05);
  for (let i = 0; i < n; i++) {
    const x = a + ((i + 0.5) * (b - a)) / n;
    panels(D.frame({ face: -2.9, into: 1 }), upper, [
      [i % 2 ? 'run31_wall_panel' : 'run31_wall_rib', x],
    ]);
    panels(D.frame({ face: -3.1, into: -1 }), upper, [['run31_wall_panel', x]]);
  }
}
// Szafy serwerowe frontem do przejścia; przy grodziach (106,8 i 119,7) zostaje wolny pas 1,2 m.
for (const [i, x] of [96, 104, 108.9, 112.3, 116, 122.5, 130].entries())
  for (const z of [-2.3, 2.75]) {
    const rack = ['run31_rack_blade', 'run31_rack_disk', 'run31_rack_net'][
      (i + (z > 0 ? 1 : 0)) % 3
    ];
    const { min, max } = boundsOf(rack);
    const turn = z > 0 ? -1 : 1;
    block(
      x,
      upper + max[1] / 2,
      z + (turn * (max[2] + min[2])) / 2,
      max[0] - min[0],
      max[1],
      max[2] - min[2],
      'metal',
      {
        model: rack,
        instance: true,
        ...(z > 0 ? { rotation: v(0, Math.PI) } : {}),
      },
    );
  }
for (const z of [-1.6, 2]) D.line(93.4, z, 132.6, z, upper);
for (const [a, b] of [
  [93, 103],
  [103, 113],
  [113, 123],
  [123, 133],
]) {
  block((a + b) / 2, upper + 0.59, 3.5, b - a, 1.18, 0.32, 'concrete_raw_cast');
  windowPane((a + b) / 2, upper + 2.7, 3.48, b - a, 3.04);
}
for (const x of [96, 102.5, 109, 115.5, 122, 129]) {
  put(
    'off_ceiling_light_panel',
    x,
    upper + 4.3 - boundsOf('off_ceiling_light_panel').max[1],
    0.2,
  );
  glow(x, upper + 3.6, 0.2, WHITE, 24, 10);
}
for (let x = 95; x < 132; x += 4)
  for (const z of [-2.2, 2.7]) put('vlt_cable_tray', x, upper + 4.1, z);
for (const x of [99, 117, 128])
  D.decal('run31_trasa', x, 0.2, 4.4, 0.83, 0, 0.8, { y: upper + 0.012 });
for (const [i, x] of [105.5, 113.5, 121.5].entries()) {
  level.hazards.push({
    kind: 'laser_gate',
    id: 'laser-' + (i + 1),
    from: v(x, upper + 0.9, -2.88),
    to: v(x, upper + 0.9, 3.32),
    cycle: { onS: 3, offS: 2, offsetS: i * 1.4 },
  });
  for (const z of [-2.85, 3.3])
    block(x, upper + 0.9, z, 0.24, 0.42, 0.22, 'machine');
}
for (const x of [102.4, 110.5]) {
  block(x, upper + 1.1, -2.76, 0.7, 0.95, 0.23, 'trim');
  block(x, upper + 1.18, -2.6, 0.42, 0.32, 0.1, 'neon_green');
}
partition(99.25, upper, -5.7, -3.1, 3.6);
partition(126.8, upper, -5.7, -3.1, 3.6);

begin('przedpole', 'Przedpole Sali', 133, 153, 16, upper, 5.6);
for (const [z0, z1, material] of [
  [-8, -5.7, 'off_carpet_tile'],
  [-5.7, -5.5, 'trim'],
  [-5.5, 5.5, 'off_polished_granite'],
  [5.5, 5.7, 'trim'],
  [5.7, 8, 'off_carpet_tile'],
])
  floor(133, 153, (z0 + z1) / 2, z1 - z0, upper, material);
walls(133, 153, upper, 5.6, -8, 8, 'metal', unseen);
partition(133, upper, -8, -3, 5.6, 'run31_office');
partition(133, upper, 3.5, 8, 5.6, 'run31_office');
{
  const look = { pier: 'run31_ivory', upper: 'off_wood_slat_wall', depth: 0.4 };
  const elevator = flush('off_elevator_shaft_door', 3.65, 3.42);
  const bays = [
    orbis('office_shelf'),
    plate('off_kpi_poster', 1.5),
    elevator,
    orbis('panel'),
    plate('res_ee_orbis_grid_firewall', 1.4),
  ];
  const north = { face: -7.88, into: 1 },
    south = { face: 7.88, into: -1 };
  for (const [at, list] of [
    [north, bays],
    [south, [...bays].reverse()],
  ]) {
    const f = clad(at, 133.14, 152.86, upper, [[5.6, list]], look);
    f.slab(133.14, 152.86, upper + 3.9, upper + 4.06, 0.1, 0, 'run31_graphite');
    f.slab(133.14, 152.86, upper + 4.08, upper + 4.14, 0.08, 0, 'neon_violet');
  }
  const west = D.frame({ axis: 'z', face: 133.14, into: 1 });
  panels(west, upper, [
    ['run31_wall_panel', -4.6],
    ['run31_wall_office_shelf', 5.4],
  ]);
  D.against('off_office_planter', { ...north }, 145, { y: upper, scale: 0.8 });
  D.against('off_lounge_sofa', { ...south }, 143.4, { y: upper, scale: 0.9 });
  D.against('off_office_printer', { ...south }, 135.4, {
    y: upper,
    scale: 0.8,
  });
  D.against('bw_stn_vending', { ...north }, 141.4, { y: upper });
}
for (const [x, z, direction] of [
  [137, -5.52, -1],
  [150, 5.48, 1],
]) {
  block(x, upper + 1.65, z, 3.3, 3.3, 0.25, 'off_wood_slat_wall');
  D.frame({ face: z - direction * 0.125, into: -direction }).mount(
    'res_cctv_monitor_wall',
    x,
    upper + 0.95,
    0.11,
    0.78,
  );
  for (const side of [-1, 1])
    block(
      x + side * 1.55,
      upper + 1.65,
      z + direction * 0.4,
      0.18,
      3.3,
      1.0,
      'run31_graphite',
    );
}
for (const x of [136, 140, 144, 148])
  for (const z of [-4, 0, 4]) {
    block(x, upper + 2.8, z, 0.92, 5.6, 0.96, 'run31_ivory', {
      instance: true,
    });
    block(x, upper + 0.12, z, 1.12, 0.24, 1.16, 'run31_graphite', {
      instance: true,
    });
    for (const y of [2.9, 5.3])
      block(x, upper + y, z, 1, 0.14, 1.04, 'run31_graphite', {
        instance: true,
      });
    for (const s of [-1, 1])
      block(x + s * 0.465, upper + 1.6, z, 0.02, 2.2, 0.12, 'neon_violet', {
        instance: true,
      });
  }
for (const x of [138, 148])
  for (const z of [-6, 6]) {
    put('off_linear_baffle_light', x, upper + 5.1, z);
    glow(x, upper + 4.5, z, WHITE, 28, 11);
  }
for (const x of [134.6, 142, 150]) {
  put(
    'off_ceiling_light_panel',
    x,
    upper + 5.6 - boundsOf('off_ceiling_light_panel').max[1],
    0,
    0,
    1.2,
  );
  glow(x, upper + 4.6, 0, WHITE, 30, 11);
}
for (const x of [142, 150])
  span(x - 0.12, x + 0.12, upper + 5.42, upper + 5.6, -7.9, 7.9, 'trim');
D.decal('run31_trasa', 142, 2, 4.4, 0.83, 0, 0.8, { y: upper + 0.012 });
D.decal('floor_arrow', 151, 0, 1.8, 1.8, -HALF_PI, 0.9, { y: upper + 0.012 });

// Cięciwa półkola z tyłu, ekrany na łuku przed operatorem. Pięć tarasów o różnych głębokościach.
const origin = 153,
  radius = 14;
begin(
  'sala',
  'Sala Monitorów Orbis',
  origin,
  origin + radius,
  2 * radius,
  upper - 1.4,
  8.4,
);
const floorAt = (x) =>
  // Margines 0,1 mm zapobiega przekroczeniu progu 35 cm przez zaokrąglenie IEEE 754.
  num(
    upper - 0.3499 * Math.min(4, Math.max(0, Math.floor((x - origin) / 2.8))),
  );
for (let i = 0; i < 14; i++) {
  const x = origin + i + 0.5;
  const width = 2 * Math.sqrt(radius ** 2 - (x - origin) ** 2);
  // Każdy stopień ma ciągły nośnik również na złączu dwóch pasków koła.
  const cuts = [
    i,
    ...[2.8, 5.6, 8.4, 11.2].filter((n) => n > i && n < i + 1),
    i + 1,
  ];
  for (let n = 1; n < cuts.length; n++) {
    const a = origin + cuts[n - 1],
      b = origin + cuts[n];
    floor(a, b, 0, width, floorAt((a + b) / 2), 'off_carpet_tile');
  }
}
for (const [lo, hi] of [
  [-14, -1.2],
  [1.2, 14],
])
  partition(origin, upper, lo, hi, 7, 'run31_concrete');
partition(origin, upper + 3.4, -1.2, 1.2, 3.6, 'run31_concrete');
{
  const west = D.frame({ axis: 'z', face: origin - 0.14, into: -1 });
  panels(west, upper, [
    ['run31_wall_panel', -6.1],
    ['run31_wall_office_shelf', -3],
    ['run31_wall_panel', 3],
    ['run31_wall_office_shelf', 6.1],
  ]);
  for (const z of [-1.29, 1.29])
    west.slab(
      z - 0.09,
      z + 0.09,
      upper,
      upper + 3.4,
      0.05,
      0,
      'hazard_stripes_worn',
    );
  west.slab(-1.38, 1.38, upper + 3.4, upper + 3.56, 0.08, 0, 'trim');
  put('trm_led_bar_green', origin - 0.34, upper + 3.5, 0, -HALF_PI, 0.55);
  west.sign('neon', 'run31_sign_sterownia', 0, upper + 4.5, 3, 1.1, BLUE, 0.08);
  const east = D.frame({ axis: 'z', face: origin + 0.14, into: 1 });
  panels(
    east,
    upper,
    [-11.6, -8.5, -5.4, -2.3 - 0.5, 2.8, 5.4 + 0.5, 9, 12.1].map((z, i) => [
      i % 2 ? 'run31_wall_panel' : 'run31_wall_rib',
      z,
    ]),
  );
  east.slab(-12.4, 12.4, upper + 3.7, upper + 3.78, 0.06, 0, 'neon_blue');
}
function onArc(radius, angle, y) {
  return v(origin + radius * Math.cos(angle), y, radius * Math.sin(angle));
}
const roof = upper + 7;
level.displayPanels = [];
function panel(position, size, color, yaw = 0) {
  level.displayPanels.push({ position, size, yaw, color });
}
for (let x = 1; x < 14; x += 2)
  for (let z = -13; z < 14; z += 2) {
    if (Math.hypot(x - 1, Math.max(0, Math.abs(z) - 1)) <= radius)
      block(
        origin + x,
        roof - 0.055,
        z,
        1.97,
        0.11,
        1.97,
        'container_graphite',
        { instance: true },
      );
  }
for (const z of [-2, 2]) {
  panel(v(origin + 6.6, roof - 0.14, z), v(10, 0.045, 0.1), '#adbbca');
  light(origin + 6.6, roof - 0.22, z, '#c2ccdf', 1.4, 6);
}
for (const dx of [2.8, 5.6, 8.4, 11.2]) {
  const half = Math.sqrt(radius ** 2 - dx ** 2);
  panel(
    v(origin + dx + 0.014, floorAt(origin + dx - 0.01) - 0.05, 0),
    v(0.024, 0.032, 2 * half),
    '#a67532',
  );
}
const arc = Math.PI / 18;
for (let i = 0; i < 18; i++) {
  const angle = (i - 8.5) * arc;
  const wall = onArc(radius, angle, 0);
  const bottom = floorAt(wall.x) - 0.35;
  const options = { rotation: v(0, -angle), instance: true };
  const width = 2 * radius * Math.tan(arc / 2) + 0.04;
  const window = i === 16;
  const door = i === 1 || i === 17;
  block(
    wall.x,
    upper + 3.5,
    wall.z,
    0.28,
    7,
    width,
    window ? 'glass_clear' : door ? 'run31_graphite' : 'run31_concrete',
    options,
  );
  block(
    wall.x,
    (upper + bottom) / 2,
    wall.z,
    0.28,
    upper - bottom,
    width,
    'concrete_raw_cast',
    options,
  );
  if (window) {
    const hood = onArc(radius + 0.42, angle, roof - 0.05);
    block(
      hood.x,
      hood.y,
      hood.z,
      1.25,
      0.24,
      width + 0.24,
      'concrete_raw_cast',
      options,
    );
    const face = onArc(radius - 0.15, angle, upper + 3);
    decal('off_rain_streaks_glass', face, width, 5, -Math.PI / 2 - angle, {
      opacity: 0.54,
    });
    for (const side of [-1, 1]) {
      const ad = onArc(radius + 0.45, angle + side * 0.036, upper + 3.2);
      block(
        ad.x,
        ad.y,
        ad.z,
        0.1,
        1.55,
        0.75,
        side < 0 ? 'neon_blue' : 'neon_violet',
        options,
      );
    }
  }
  if (door || window || i < 3 || i > 14) continue;
  for (let row = 0; row < 3; row++) {
    const y = upper + 1.65 + row * 1.12;
    const frame = onArc(radius - 0.23, angle, y);
    const face = onArc(radius - 0.323, angle, y);
    // Obrzeże wystaje przed szkło o 3 cm; prześwit środka zostawia widoczną całą matrycę.
    for (const dy of [-0.41, 0.41])
      block(
        frame.x,
        y + dy,
        frame.z,
        0.27,
        0.08,
        1.6,
        'container_graphite',
        options,
      );
    for (const offset of [-0.76, 0.76])
      block(
        frame.x - offset * Math.sin(angle),
        y,
        frame.z + offset * Math.cos(angle),
        0.27,
        0.74,
        0.08,
        'container_graphite',
        options,
      );
    block(face.x, y, face.z, 0.025, 0.74, 1.44, 'glass', options);
    const map = row === 2 && i >= 5 && i <= 12;
    const patrol = row === 1 && i >= 7 && i <= 10;
    const noise = row === 0 && [4, 9, 13].includes(i);
    // Co trzeci z pozostałych ekranów pracuje bez obsady: kanały łączności i stan sieci.
    if (!map && !patrol && !noise && (i + row * 2) % 3 === 0)
      decal(
        (i + row) % 2 ? 'screen_comms' : 'screen_status',
        onArc(radius - 0.34, angle, y),
        1.41,
        0.71,
        -Math.PI / 2 - angle,
        {
          textureFolder: 'screens',
          tint: (i + row) % 2 ? '#7f9be0' : '#a58fe0',
          opacity: 0.6,
        },
      );
    if (map || patrol || noise) {
      const front = onArc(radius - 0.34, angle, y);
      decal(
        map ? 'screen_map' : patrol ? 'screen_res_radar' : 'screen_fus_grid',
        front,
        1.41,
        0.71,
        -Math.PI / 2 - angle,
        {
          textureFolder: 'screens',
          tint: map ? '#829eca' : patrol ? '#954447' : '#9483ab',
          opacity: noise ? 0.32 : 0.66,
        },
      );
      if (patrol)
        decal(
          'floor_arrow',
          onArc(radius - 0.348, angle, y),
          0.18,
          0.26,
          -Math.PI / 2 - angle,
          { tint: '#792428' },
        );
    }
  }
}
let station, stationScreen, marta;
let deskNumber = 0;
for (const [row, r] of [4.5, 6.5, 8.5, 10.5, 12.5].entries()) {
  const angles =
    row === 0
      ? [26, 58]
      : row === 1
        ? [20, 53, 69]
        : row === 3
          ? [14, 38, 63]
          : [14, 32, 50, 68];
  for (const a of angles.flatMap((deg) => [-deg, deg])) {
    const angle = (a * Math.PI) / 180;
    const center = onArc(r, angle, 0);
    const y = floorAt(center.x);
    const opts = { rotation: v(0, -angle), instance: true };
    const at = (radial, tangent, h) =>
      v(
        center.x + radial * Math.cos(angle) - tangent * Math.sin(angle),
        y + h,
        center.z + radial * Math.sin(angle) + tangent * Math.cos(angle),
      );
    function piece(dr, ds, h, w, height, d, material) {
      const p = at(dr, ds, h);
      block(p.x, p.y, p.z, w, height, d, material, opts);
    }
    const isMarta = row === 3 && a === 38,
      isBajt = row === 3 && a === 14;
    piece(0, 0, 0.77, 0.8, 0.12, 1.6, 'lacquer');
    piece(0, 0, 0.36, 0.46, 0.72, 0.82, 'container_graphite');
    piece(0.15, 0, 0.97, 0.07, 0.28, 0.15, 'metal');
    piece(0.15, 0, 1.3, 0.09, 0.52, 0.96, 'trim');
    if (isMarta)
      panel(at(0.205, 0, 1.3), v(0.018, 0.46, 0.88), '#e0eafa', -angle);
    else piece(0.205, 0, 1.3, 0.018, 0.46, 0.88, 'glass');
    deskNumber++;
    if (!isBajt && !isMarta && deskNumber % 6 === 0)
      decal(
        'screen_fus_grid',
        at(0.219, 0, 1.3),
        0.85,
        0.43,
        Math.PI / 2 - angle,
        { textureFolder: 'screens', tint: '#908ca8', opacity: 0.28 },
      );
    if (isMarta || isBajt) {
      const seat = at(-0.98, 0, 0);
      seat.y = floorAt(seat.x);
      if (isMarta) {
        marta = seat;
        block(seat.x, seat.y + 0.24, seat.z, 0.5, 0.48, 0.5, 'fabric', {
          instance: true,
          walkable: true,
        });
        piece(0, 0.58, 1.06, 0.05, 0.5, 0.05, 'metal');
        piece(0, 0.58, 1.36, 0.3, 0.15, 0.29, 'light_white');
        // Ścianki dwunastokątnego kubka i papierowa opaska na wspólnej osi.
        const cup = at(-0.18, -0.53, 0.83);
        for (let side = 0; side < 12; side++) {
          const phi = (side * Math.PI) / 6;
          for (const [radius, mid, height, material] of [
            [0.072, 0.1, 0.2, 'plaster'],
            [0.074, 0.095, 0.057, 'wood'],
          ])
            block(
              cup.x + radius * Math.sin(phi),
              cup.y + mid,
              cup.z + radius * Math.cos(phi),
              2 * radius * Math.tan(Math.PI / 12),
              height,
              0.004,
              material,
              { rotation: v(0, phi), instance: true },
            );
        }
        const bulb = at(-0.08, 0.58, 1.25);
        light(bulb.x, bulb.y, bulb.z, '#ffdbac', 3, 3.5);
      } else {
        station = seat;
        stationScreen = { position: at(0.218, 0, 1.3), yaw: -angle };
        piece(0.02, 0.38, 0.844, 0.055, 0.02, 0.62, 'rubber');
      }
    } else {
      const chair = at(-0.72, 0, 0);
      block(chair.x, chair.y + 0.4, chair.z, 0.46, 0.8, 0.46, 'metal', {
        ...unseen,
        rotation: v(0, -angle),
      });
      // Krzesła zostały tak, jak je zostawiono: każde trochę inaczej obrócone.
      put(
        'off_office_chair',
        chair.x,
        chair.y,
        chair.z,
        HALF_PI - angle + ((deskNumber * 7) % 5) * 0.18 - 0.36,
        0.95,
      );
      piece(-0.16, 0, 0.845, 0.17, 0.02, 0.5, 'rubber');
      if (deskNumber % 3 === 1)
        decal('screen_status', at(0.215, 0, 1.3), 0.84, 0.42, HALF_PI - angle, {
          textureFolder: 'screens',
          tint: '#8fa6e8',
          opacity: 0.5,
        });
    }
  }
}
const shaft = onArc(12.8, (75 * Math.PI) / 180, 0);
shaft.y = floorAt(shaft.x) + 0.04;
block(
  shaft.x,
  shaft.y - 0.02,
  shaft.z,
  1.48,
  0.04,
  1.5,
  'steel_grating',
  walkable,
);
level.terminalMessage = {
  position: v(shaft.x, shaft.y + 1.62, shaft.z + 0.95),
  yawDeg: 180,
  text: 'WYJŚCIE',
  color: theme.neon_green,
};
level.radioZones = [
  // Od drugiego rzędu do biurka przy oknie: każda droga do obrony przekracza strefę rozmowy.
  { id: 'marta', zone: box(v(160, upper), v(9, 6, 28)) },
];
level.objectiveNpcs = [
  {
    objective: 'pobieranie',
    spawn: marta,
    yawDeg: 52,
    seated: {
      id: 'marta',
      shade: 5,
      heightM: 0.48,
      offset: v(-0.002812, -0.48, 0.333626),
    },
    look: { torso: 'jacket', prop: 'none', headwear: 'hair_bob' },
  },
];
level.escort = {
  id: 'bajt',
  label: 'Bajt',
  start: v(3, 0, 1.6),
  hideSpots: [
    v(57, 0, -9.48),
    v(77, 0, -9.48),
    v(100, upper, -4.7),
    v(137, upper, -6.38),
    v(150, upper, 6.34),
  ],
  station,
  stationScreen,
  gateExits: [v(105.8, upper, 0.3), v(120.7, upper, 0.3)],
};
const positions = {
  brama: v(29, 0, 0.5),
  skrytka: v(42, 0, 0.65),
  archiwum: v(77.6, 0, 10.5),
  wlaz: v(81.5, 0, -2.4),
  'wylacznik-1': v(102.4, upper, -1.7),
  'wylacznik-2': v(110.5, upper, -1.7),
  krata: v(100.55, upper, -2.3),
  korytarz: v(131, upper, 0.4),
  sala: v(154, upper, 0),
  pobieranie: station,
  szyb: shaft,
};
level.objectivePositions = positions;
level.objectiveOrder = Object.keys(positions);
const objective = (id) => ({ kind: 'objective', id });
function gate(id, x, y, z, w, h, after, closedDuring, acrossChannel = false) {
  level.gates.push({
    id,
    block: {
      position: v(x, y + h / 2, z),
      size: acrossChannel ? v(w, h, 0.24) : v(0.24, h, w),
      material: 'metal',
    },
    after: objective(after),
    closedDuring,
    closedDuringAlso: closedDuring ? 'alarm-korytarz-przedpole' : undefined,
  });
}
gate('wlaz-pion', 83, 0, -2.4, 2.7, 3.1, 'wlaz');
gate(
  'grodz-zachodnia',
  106.8,
  upper,
  0.25,
  6.5,
  4.25,
  'brama',
  'alarm-korytarz',
);
gate(
  'grodz-wschodnia',
  119.7,
  upper,
  0.25,
  6.5,
  4.25,
  'brama',
  'alarm-korytarz',
);
gate('krata-kanalu', 100.5, upper, -3, 3.08, 3.6, 'krata', undefined, true);
for (const [key, p, w, after] of [
  ['start', level.playerSpawn, 3],
  ['przed-hala', v(54, 0, 0.4), 2, 'brama'],
  ['przed-korytarzem', v(94, upper, 2.2), 2.2, 'wlaz'],
  ['przed-sala', v(152, upper, 0), 2, 'korytarz'],
]) {
  level.checkpoints.push({
    id: key,
    position: p,
    yawDeg: -90,
    zone: box(p, v(w, 4, 12)),
    after: after ? objective(after) : undefined,
  });
}
const alarm = { kind: 'alarm', id: 'hala', anyOf: ['przedpole'] };
function encounter(key, wave, zone, points, groups, options = {}) {
  level.encounters.push({
    id: key,
    zone,
    wave,
    spawnPoints: points,
    ...options,
  });
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 1,
    maxAlive: 6,
    minSpawnDistance: 0,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.24,
        groups: Object.entries(groups).map(([enemy, count]) => ({
          enemy,
          count,
        })),
      },
    ],
  });
}
function patrols(key, section, enemy, paths, activationZone) {
  const group = level.sections.find((s) => s.id === section);
  const points = paths.map((p) => p[0]);
  encounter(
    key,
    'm16' + key[0].toUpperCase() + key.slice(1),
    activationZone ?? group.zone,
    points,
    { [enemy]: paths.length },
    {
      deployment: { [enemy]: points },
      stealth: {
        alarmGroup: section,
        visionRangeM: enemy === 'drone' ? 9 : 7,
        visionAngleDeg: enemy === 'drone' ? 52 : 65,
        visibleCone: enemy === 'drone',
        patrols: paths.map((points) => ({
          enemy,
          points,
          mode: 'pingpong',
          waitS: 0.65,
        })),
      },
    },
  );
}
patrols('kameryHali', 'hala', 'drone', [
  [v(58, 0, -4.65), v(79, 0, -4.65)],
  [v(77, 0, 0.5), v(58, 0, 0.5)],
  [v(59, 0, 6), v(78, 0, 6)],
]);
patrols('wartownikHali', 'hala', 'gunner', [[v(81, 0, 7), v(81, 0, -6)]]);
patrols('kameraPrzedpola', 'przedpole', 'drone', [
  [v(150, upper, -1.65), v(135, upper, -1.65)],
]);
patrols('wartaPrzedpola', 'przedpole', 'gunner', [
  [v(146, upper, 2), v(134.6, upper, 2)],
]);
// Warta już patroluje za grodzią, kiedy gracz dociera do przedpola.
patrols(
  'wartaPolnocna',
  'przedpole',
  'gunner',
  [[v(135, upper, -2), v(150, upper, -2)]],
  box(v(118, 7), v(70, 16, 16)),
);
for (const group of ['hala', 'przedpole']) {
  const basic = group === 'hala';
  encounter(
    basic ? 'alarm-korytarz' : 'alarm-korytarz-przedpole',
    'm16Grodzie',
    box(v(84, 6), v(170, 26, 34)),
    [v(125.5, upper, -4.25), v(130, upper, 0.6), v(134, upper, 1.2)],
    { hacker: 1, assaulter: 1, turret: 1 },
    {
      after: { kind: 'alarm', id: group },
      mounted: ['turret'],
      // Druga strona korytarza dla wyższej trudności.
      deployment: {
        turret: (basic ? [-2.1, 1.8] : [1.8, -2.1]).map((z) =>
          v(125.5, upper, z),
        ),
      },
    },
  );
}
const sides = [v(155.1, floorAt(155.1), -13), v(155.1, floorAt(155.1), 13)];
for (const [i, groups] of [
  { assaulter: 2, gunner: 1 },
  { hacker: 1, assaulter: 2 },
].entries())
  encounter(
    'ochrona-sali-' + (i + 1),
    'm16Ochrona' + (i + 1),
    level.sections.at(-1).zone,
    sides,
    groups,
    {
      after: alarm,
      reinforcementFor: 'pobieranie:' + i,
    },
  );

const interact = (id, label, holdS, extra = {}) => ({
  id,
  label,
  holdS,
  kind: 'interact',
  prop: 'authored',
  position: positions[id],
  unlockAfter: [],
  ...extra,
});
const objectives = [
  interact('brama', 'Wejdź przez bramę dostaw', 0.5),
  interact('skrytka', 'Otwórz skrytkę Nadii', 1, { optional: true }),
  interact('archiwum', 'Odepnij przekaźnik nagrań', 2, { optional: true }),
  interact('wlaz', 'Otwórz właz dla Bajta', 1.5, { unlockAfter: ['brama'] }),
  ...[1, 2].map((i) =>
    interact('wylacznik-' + i, 'Odłącz bramkę ' + i, 1.5, {
      optional: true,
      disablesHazards: ['laser-' + i],
    }),
  ),
  interact('krata', 'Otwórz kratę kanału bocznego', 3, { optional: true }),
  {
    id: 'korytarz',
    label: 'Przejdź korytarz serwerowy',
    kind: 'reach',
    position: positions.korytarz,
    radiusM: 2.2,
  },
  {
    id: 'sala',
    label: 'Wprowadź Bajta do Sali Monitorów',
    kind: 'reach',
    position: positions.sala,
    radiusM: 2.4,
    withEscort: true,
  },
  {
    id: 'pobieranie',
    label: 'Osłaniaj Bajta przy stanowisku',
    kind: 'defend',
    position: station,
    withEscort: true,
    radiusM: 4.6,
    durationS: 25,
    holdS: 0,
    progressLabel: 'Plany Masztu',
    pausedLabel: 'Bajt czeka przy stanowisku',
    waves: [
      { atProgress: 0.18, wave: 'm16Ochrona1' },
      { atProgress: 0.64, wave: 'm16Ochrona2' },
    ],
  },
  {
    id: 'szyb',
    label: 'Opuść szyb razem z Bajtem',
    kind: 'exit',
    position: shaft,
    withEscort: true,
    holdS: 1,
    unlockAfter: ['pobieranie'],
  },
];
if (LEVEL_ONLY) files.clear();
else missionData();
function missionData() {
  const scenario = readFileSync(
    'docs/fabula/misje/misja-16-sala-monitorow.md',
    'utf8',
  );
  function lines(start, end) {
    return [
      ...scenario
        .split(start)[1]
        .split(end)[0]
        .matchAll(
          /^\*\*(Szron|Mira|Bajt|Nadia|Wolan|Marta)(?: \(radio\))?:\*\* (.+)$/gm,
        ),
    ].map(([, speaker, text]) => ({
      speaker: speaker.toLowerCase(),
      text: text.trimEnd(),
    }));
  }
  const dialogue = lines('### W trakcie misji', '### Po misji');
  if (dialogue.length !== 29)
    throw new Error('Zmieniona liczba kwestii radia M16: ' + dialogue.length);
  const radio = (trigger, a, b, extra = {}) => ({
    trigger,
    lines: dialogue.slice(a, b),
    ...extra,
  });
  files.set('missions/' + id, {
    id,
    level: id,
    number: 16,
    act: 3,
    sectorId: 'bulwar',
    title: 'Sala monitorów',
    summary:
      'Przeprowadź Bajta przez budynek Orbis na Bulwarze i wróć z planami Masztu.',
    requires: ['m15-kamienna'],
    layers: 7,
    enemies: ['drone', 'gunner', 'assaulter', 'hacker', 'turret'],
    fixedNodes: [
      {
        layer: 7,
        type: 'combat',
        roomId: 'combatWarehouse',
        objectives: level.objectiveOrder,
        final: true,
      },
    ],
    objectives,
    briefing: lines('### Odprawa', '### W trakcie misji'),
    debrief: lines('### Po misji', '## Nagrody'),
    radio: [
      radio('enterSection:rampa', 0, 2),
      radio('enterSection:hala', 2, 4),
      radio('alarm:first', 4, 6),
      radio('enterSection:pion', 6, 8, { unlessAlarm: true }),
      radio('enterSection:korytarz', 8, 10),
      radio('enterSection:sala', 10, 12),
      radio('enterZone:marta', 12, 24),
      radio('objective:pobieranie:progress:1', 24, 25),
      radio('objective:pobieranie:done', 25, 27),
      radio('objective:szyb:started', 27, 29),
    ],
    hints: [
      {
        id: 'kamery',
        trigger: 'enterSection:hala',
        text: 'Czerwony stożek to wzrok kamery — omiń go albo zdejmij drona od tyłu.',
      },
      {
        id: 'wylaczniki',
        trigger: 'enterSection:korytarz',
        text: 'Panele po lewej trwale wyłączają po jednej bramce laserowej.',
      },
    ],
    bonuses: [
      {
        id: 'ciche-wejscie',
        label: 'Ciche wejście',
        kind: 'noAlarm',
        alarmGroup: ['hala', 'przedpole'],
        until: 'pobieranie',
        reward: { data: 35 },
      },
      {
        id: 'skrytka-nadii',
        label: 'Skrytka Nadii',
        kind: 'objectiveDone',
        objective: 'skrytka',
        until: 'szyb',
        reward: { data: 10 },
      },
      {
        id: 'archiwum-tasm',
        label: 'Archiwum taśm',
        kind: 'objectiveDone',
        objective: 'archiwum',
        until: 'korytarz',
        reward: { data: 20 },
      },
    ],
    rewards: { firstClear: { data: 115 } },
  });
}
// Odkryta rampa: gracz nie przeskoczy attyki, a pociski lecą dalej. Nad przejściem na zaplecze ściana zaczyna się nad nadprożem.
{
  const ramp = { x0: 0, x1: 30, z0: -10, z1: 10 };
  const back = { x0: 30, x1: 55, z0: -2, z1: 2 };
  level.blocks.push(
    ...envelope([ramp, back], { from: -1, to: 14 }).filter(
      (b) => b.position.x < 31,
    ),
    ...envelope([ramp], { from: 5, to: 14 }).filter((b) => b.position.x > 30),
  );
}
groundDecals(level);
{
  const F = finisher(level);
  const DOCK = [
    'trm_pallet_wrapped',
    'wh_pallet_rack',
    'met_switchgear',
    'trm_tool_cart',
    'trm_crate_long',
    'city_vending',
  ];
  const ORBIS = [
    'lab_cryo_server_rack',
    'run8_wall_console',
    'trm_control_cabinet',
    'run25_wall_lab',
    'fus_telemetry_screen_wall',
  ];
  F.hug(
    2,
    29,
    [
      'city_dumpster',
      'met_switchgear',
      'city_crates',
      'city_generator',
      'city_trash_bags',
    ],
    { space: 2 },
  );
  F.hug(56, 82, DOCK, { space: 1.4 });
  F.hug(134, 152, ORBIS, { y: 10.08, space: 1.4 });
  F.hug(154, 166, ORBIS, { y: 10.08, lane: 4, space: 1.2 });
  F.scatter(
    57,
    82,
    -11,
    11,
    [
      [
        ['trm_pallet_wrapped', 0, 0, 0.1],
        ['trm_pallet_wrapped_b', 1.8, 0.2, -0.1],
      ],
      [['trm_agv_loaded', 0, 0, 0]],
      [['trm_crate_long', 0, 0, 0.2]],
    ],
    { step: 8, lane: 1.8 },
  );
  // Sąsiednie odcinki tej samej ściany dostają różne okładziny.
  F.repaint(
    55,
    83,
    { concrete_raw_cast: 'run1_wall_sheet' },
    (b) => b.size.y > 2.5,
  );
  F.repaint(
    133,
    168,
    { concrete_raw_cast: 'run32_panel' },
    (b) => b.size.y > 2.5,
  );
  F.brighten(3, 82, [-6, 6], { step: 12, near: 8 });
  F.brighten(134, 167, [-7, 7], {
    y: 10.08,
    step: 9,
    near: 7,
    indoor: '#ffe6c4',
  });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    3,
    82,
    [
      'mtr_citylight',
      'blk_noticeboard',
      'brk_pipe_wall',
      'off_whiteboard_wall',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.hug(
    134,
    165,
    [
      'mtr_citylight',
      'blk_noticeboard',
      'brk_pipe_wall',
      'off_whiteboard_wall',
    ],
    { y: 10.08, hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
files.set('levels/' + id, level);
for (const [file, data] of files) {
  const path = 'src/data/' + file + '.json',
    json = await format(JSON.stringify(data), { parser: 'json' });
  if (
    !existsSync(path) ||
    readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== json
  )
    writeFileSync(path, json);
}
console.table(
  Object.entries(sectionStats).map(([section, { materials, ...counts }]) => ({
    section,
    ...counts,
    materials: materials.size,
  })),
);
