// M18 „Strojenie”: node tools/levels/buildM18.mjs (z katalogu repo); `--data` zapisuje też misję i fale.
import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { envelope, planOf } from './_envelope.mjs';
import {
  boundsOf,
  dresser,
  MAST_BASE,
  groundDecals,
  LEVEL_ONLY,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';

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
  weather: 'bulwarBackstreets',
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
const D = dresser(level);
const { box: slab, hull, put, light, decal } = D;
const HALF_PI = Math.PI / 2;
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
}
// Balustrady śledzą nachylenie stopni w obu kierunkach.
const NOTICES = [
  'targ_poster_wall',
  'targ_ee_list_gonczy',
  'poster_torn1',
  'med_poster_akord_free',
  'targ_menu_board',
  'poster_torn3',
];
const AFFICHES = ['mtr_ad_ramen', 'mtr_ad_helixa', 'poster_iskra_recruit'];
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
/** Płyta przepierzenia od strony odcinka: cokół, krawędź przejścia, afisze i strzałka na akumulator. */
function dressScreen(x, into, side, width, gap) {
  const f = D.frame({ axis: 'z', face: x + into * 0.175, into });
  const edge = side * (gap - width / 2),
    half = width / 2;
  const [z0, z1] = side < 0 ? [-half, edge] : [edge, half];
  f.slab(z0, z1, 0, 0.42, 0.06, 0, 'overpass_concrete');
  f.slab(z0, z1, 4.8, 5.02, 0.1, 0, 'trim');
  f.slab(edge - 0.1, edge + 0.1, 0, 4.8, 0.09, 0, 'hazard_stripes_worn');
  for (let z = z0 + 1.6; z < z1 - 0.4; z += 2.4)
    f.slab(z - 0.06, z + 0.06, 0.42, 4.8, 0.02, 0, 'metal');
  const mid = (z0 + z1) / 2;
  f.poster(D.next(NOTICES), mid - side * 0.6, 2.05, 1.7, 0.03, 'decals');
  f.poster(D.next(AFFICHES), mid + side * 1.9, 2.2, 1.35, 0.03);
  // Neon strzałki istnieje tylko w prawo; po drugiej stronie prowadzi listwa i strzałka na posadzce.
  if (f.right === -side)
    f.sign('neon', 'arrow', edge + side * 1.5, 3.7, 2, 0.75, green, 0.14, {
      grid: false,
    });
  else f.mount('trm_led_bar_green', edge + side * 1.3, 3.7, 0.08, 0.8);
  decal(
    'floor_arrow',
    x + into * 1.5,
    side * (gap / 2 - half),
    1.7,
    1.7,
    -HALF_PI,
    0.9,
  );
  const [lx, ly, lz] = f.at(edge, 3.2, 1);
  light(lx, ly, lz, green, 14, 9);
}
/** Wnętrze przejścia: legary, lampion na akumulator i skrzynki dostaw. */
function dressPassage(x, width) {
  for (const dz of [-width / 2 + 0.22, 0, width / 2 - 0.22])
    slab(x, 4.86, dz, 3.2, 0.22, 0.16, 'metal');
  put('kz_lantern_amber', x, 3.82, 0);
  light(x, 3.5, 0, amber, 22, 9);
  for (const s of [-1, 1]) {
    const f = D.frame({ face: s * (width / 2 - 0.15), into: -s });
    f.slab(x - 1.6, x + 1.6, 0, 0.35, 0.05, 0, 'overpass_concrete');
    f.poster(D.next(NOTICES), x, 2, 1.5, 0.02, 'decals');
  }
}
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
      'corrugated',
    );
    dressScreen(x + dx, Math.sign(dx), direction, width, gap);
  }
  for (const z of [-width / 2, width / 2])
    block(v(x, 2.5, z), v(4, 5, 0.3), 'corrugated');
  block(v(x, 5.1, 0), v(4.2, 0.25, width), 'run1_wall_sheet');
  dressPassage(x, width);
  level.rainShelters.push({ position: v(x, 2.5, 0), size: v(4, 5, width) });
}
// Szersze odcinki za przejściami: blacha domyka czoło obok otworu, żeby nie było widać pustki.
for (const [x, from] of [
  [44.8, 6.65],
  [74.2, 5.15],
  [93.8, 5.15],
])
  slab(x, 3.9, (from + 10.2) / 2, 0.35, 7.8, 10.2 - from, 'corrugated');
/** Budka z blachy: słupki, daszek, regał na tylnej ścianie i lada; kolizja jak w dawnej bryle. */
function booth(x, z, side, i) {
  const f = D.frame({ face: z + side * 1.71, into: -side });
  for (const dx of [-2.36, 2.36])
    slab(x + dx, 1.4, z - side * 1.86, 0.09, 2.8, 0.09, 'metal');
  slab(x, 2.86, z - side * 1.98, 5, 0.3, 0.06, 'trim');
  const shelf = ['bw_targ_drawer_wall', 'run6_wall_fish', 'run6_wall_parts'][
    i % 3
  ];
  f.mount(shelf, x, 0.02, 0.01 - boundsOf(shelf).min[2] * 0.88, 0.88);
  const counter = i % 2 ? 'bw_targ_fish_table' : 'bw_targ_tea_counter';
  put(counter, x, 0, z + side * 0.75, f.yaw, i % 2 ? 0.82 : 0.95);
  put('kz_lantern_amber', x + 1.7, 2.21, z - side * 1.2, 0, 0.62);
  light(x + 1.4, 2, z - side * 0.9, amber, 15, 8);
  put('bw_targ_crate_stack', x - 1.9, 0, z + side * 1.15, 0.2, 0.7);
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
      block(v(x, 2.9, z), v(4.9, 0.18, 3.9), 'corrugated');
      block(v(x, 1.45, z + side * 1.8), v(4.9, 2.9, 0.18), 'corrugated');
      hull(x, 0.55, z + side * 0.8, 3.5, 1.1, 0.85);
      booth(x, z, side, i);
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
  model('fus_junction_box', v(p.x, 0, p.z + 0.85), { scale: 1.1 });
  cable(i === 2 ? 110 : 95, p.x, p.z + 0.85 + i * 0.04);
  // Szafa sterująca wzmacniacza tyłem do ściany placu.
  const s = Math.sign(p.z);
  hull(p.x + 1.8, 1.14, s * 8.06, 1.1, 2.28, 0.3);
  put('trm_control_cabinet', p.x + 1.8, 0, s * 8.06, s < 0 ? 0 : Math.PI);
  light(p.x, 1.9, p.z + 1.6, white, 14, 7);
}
for (let i = 0; i < 7; i++) civilian(97 + i * 3.6, i % 2 ? -2.8 : 3.7, i * 0.7);
// Przegroda przy podejściu na pomost zostawia obejście od północnej strony.
level.sightScreenBlocks.push(level.blocks.length);
block(v(119, 3, -3.5), v(0.35, 6, 14), 'corrugated');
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
        'rubber',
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
      'rubber',
      rotated,
    );
block(onTruck(2.3, 2.5, 0), v(2.4, 2.4, 2.6), 'container_graphite', rotated);
block(onTruck(3.51, 2.96, 0), v(0.04, 0.76, 2.23), 'rubber', rotated);
for (const side of [-1, 1])
  block(
    onTruck(2.3, 2.96, side * 1.31),
    v(1.65, 0.76, 0.04),
    'rubber',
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
block(v(185, 2.9, 0), v(10, 0.7, 9), 'overpass_concrete');
// Furgonetka Miry czeka przy windzie; obrys dla ciał jak w dawnej bryle.
hull(184, -1.32, -3.2, 3.6, 2.16, 2.8);
put('run32_truck', 184.2, -2.4, -3.2, HALF_PI, 0.62);
panel(v(188.72, 2.12, 0), v(1.8, 0.38, 0.04), green, -Math.PI / 2, {
  label: 'WYJŚCIE',
});
level.signs.push({
  kind: 'neon',
  texture: 'arrow',
  position: v(179.94, 2.92, 0),
  size: { w: 1.7, h: 0.6 },
  yaw: -Math.PI / 2,
  tint: green,
  grid: false,
});
lamp(v(186, 0.6, 0), green, 2.5);
lamp(v(18, 1.9, 2.7), green, 1.8);
for (const x of [32, 59, 101, 116, 159]) lamp(v(x, 5.4, -3), white, 14, true);
// Niewidoczne ściany po obrysie odcinków: gracz nie zejdzie z trasy ani z dachów, kule lecą dalej.
level.blocks.push(
  ...envelope(
    level.sections.map((s) => planOf(s.zone)),
    { from: -8, to: 13 },
  ),
);

// ---------- Oprawa targu. Światła bez `grid` pracują na akumulatorach i agregatach, reszta wraca po Chórze.
const battery = (f, u, y, color, power = 16, out = 0.9) => {
  const [x, py, z] = f.at(u, y, out);
  light(x, py, z, color, power, 9);
};
const stand = (
  model,
  { w = 3.02, h = 3.14, k = 1, color, power, y = 2.2, on } = {},
) => ({
  w,
  h,
  back: 'run1_wall_sheet',
  items: [{ model, scale: k }],
  on(f, u, n) {
    if (color) battery(f, u, y, color, power);
    on?.(f, u, n);
  },
});
const TEA = stand('run6_wall_tea', { color: amber, power: 18 });
const LANTERNS = stand('run6_wall_lantern', { color: amber, power: 16 });
const COUNTER = stand('run6_wall_shutter', { color: white, power: 20 });
const PARTS = stand('run6_wall_parts', { color: violet, power: 14 });
const FISH = stand('run6_wall_fish');
const awning = (f, u) => f.mount('kz_awning', u, 3.05, 0.02);
const TAGS = [
  'graffiti_tag1',
  'ab_graffiti_nikt_nie_wraca',
  'graffiti_iskra',
  'graffiti_tag3',
  'ab_graffiti_eyes',
];
let rollers = 0;
const ROLLER = {
  w: 3.6,
  h: 3.6,
  back: 'metal',
  items: [{ model: 'trm_shutter', scale: 0.7, flush: true }],
  on(f, u) {
    rollers++;
    if (rollers % 3 === 1) awning(f, u);
    if (rollers % 3 === 0)
      f.poster(D.next(TAGS), u, 1.6, 1.2, -0.045, 'decals', { opacity: 0.8 });
  },
};
const DOOR = {
  w: 1.7,
  h: 2.6,
  back: 'metal',
  items: [{ model: 'city_door', scale: 1.04, flush: true }],
};
const BILLS = {
  w: 2.6,
  h: 3.3,
  depth: 0.01,
  items: [],
  on(f, u) {
    f.poster(D.next(NOTICES), u, 1.75, 1.8, 0.014, 'decals');
  },
};
const VENT = {
  w: 3.02,
  h: 4,
  back: 'metal',
  items: [{ model: 'run32_ext_pipes' }],
};
const row = (from, to, half, s, bays, options = {}) => {
  const {
    top = 4.15,
    height = 7.5,
    pier = 'run1_wall_sheet',
    upper = 'facade',
    axis,
    face,
    into,
  } = options;
  const f = D.wall({
    axis,
    face: face ?? s * (half + 0.03),
    into: into ?? -s,
    from,
    to,
    top,
    bays,
    pier,
    upper: pier,
    back: 'metal',
    collision: false,
    pierMin: 0.3,
  });
  if (top < height) {
    f.slab(from, to, top, height, 0, -1.15, upper);
    f.slab(from, to, top - 0.08, top + 0.14, 0.14, 0, 'trim');
  }
  return f;
};
const MURALS = ['mtr_ad_helixa', 'run29_poster_park', 'mtr_ad_kurogane'];
const AD_COLORS = [violet, blue, green];
/** Wygaszony ekran nad straganami; po zerwaniu Chóru wraca układ barwnych pól reklamy. */
function adScreen(f, u, y, w, h) {
  f.slab(
    u - w / 2 - 0.12,
    u + w / 2 + 0.12,
    y - h / 2 - 0.12,
    y + h / 2 + 0.12,
    0.2,
    0,
    'metal',
  );
  f.slab(u - w / 2, u + w / 2, y - h / 2, y + h / 2, 0.23, 0.2, 'rubber');
  const field = (du, dy, fw, fh, color) => {
    const [x, py, z] = f.at(u + du * w, y + dy * h, 0.25);
    panel(v(x, py, z), v(fw * w, fh * h, 0.03), color, f.yaw, { grid: true });
  };
  field(-0.3, 0, 0.34, 0.86, D.next(AD_COLORS));
  field(0.18, 0.26, 0.54, 0.3, amber);
  field(0.18, -0.08, 0.54, 0.12, white);
  field(0.05, -0.32, 0.28, 0.14, white);
  for (const du of [-0.42, 0.42])
    f.slab(
      u + du * w - 0.05,
      u + du * w + 0.05,
      y + h / 2,
      y + h / 2 + 0.5,
      0.12,
      0,
      'metal',
    );
}
/** Podest wzdłuż ścian i kratka ściekowa: cienkie płyty na wspólnej podłodze trasy. */
function kerb(x0, x1, half, depth) {
  for (const s of [-1, 1]) {
    slab(
      (x0 + x1) / 2,
      0.004,
      s * (half - depth / 2),
      x1 - x0,
      0.012,
      depth,
      'kz_platform_paver',
    );
    slab(
      (x0 + x1) / 2,
      0.005,
      s * (half - depth - 0.16),
      x1 - x0,
      0.014,
      0.32,
      'steel_grating',
    );
  }
}

// Miejskie oprawy na przewieszkach: ciemne do zerwania Chóru.
for (const [x, half] of [
  [32, 6.5],
  [59, 10],
  [101, 10],
  [116, 10],
  [159, 11],
])
  put('city_lantern_string', x, 6.4, 0, HALF_PI, (half * 2 + 0.3) / 10, {
    grid: true,
  });

// 1. Schody z Niecki: przyczółek estakady z rurami, drzwi serwisowe i zielone oznaczenie wyjścia.
for (const s of [-1, 1]) {
  const f = D.frame({ face: s * 3.5, into: -s });
  f.slab(-3, 19.6, -6.4, 1.25, 0, -0.8, 'overpass_concrete');
  f.slab(-3, 19.6, 1.25, 1.42, 0.08, -0.9, 'trim');
  for (let x = -0.5; x < 19; x += 4.5)
    f.slab(x - 0.3, x + 0.3, -6, 1.25, 0.12, 0, 'overpass_concrete');
  f.mount('fus_wall_pipe_manifold', 1.8, -6, 0.02, 0.86);
  f.slab(4, 19.6, 0.55, 0.65, 0.16, 0.06, 'metal');
  f.slab(4, 19.6, 0.75, 0.81, 0.14, 0.06, 'rubber');
  f.paint(
    s < 0 ? 'ab_graffiti_oni_sluchaja' : 'graffiti_resist',
    10.8,
    -1.1,
    3,
    1.5,
    0.85,
    0.02,
  );
}
{
  const f = D.frame({ axis: 'z', face: -3, into: 1 });
  f.slab(-3.5, 3.5, -6.4, 1.25, 0, -0.8, 'overpass_concrete');
  f.mount('city_door', 0, -6, 0.04);
  f.lamp('kz_lamp_amber', 0, -3, 0.9, amber, 22, 11);
  f.poster('mtr_ad_ramen', -1.9, -4.1, 1.5);
}
put('kz_lantern_amber', 3.9, -3.86, -3.02);
light(3.9, -4.2, -2.6, amber, 14, 8);
put('trm_led_bar_green', 17.2, 0.98, 3.38, Math.PI, 0.7);
light(17.4, 1.1, 2.7, green, 14, 8);
for (const [x, z] of [
  [-1.9, 2.7],
  [-1.7, -2.7],
])
  put('bw_targ_crate_stack', x, -6, z, 0.3, 0.85);
hull(-1.9, -5.35, 2.7, 1.1, 1.3, 0.9);
hull(-1.7, -5.35, -2.7, 1.1, 1.3, 0.9);

// 2. Zaplecze straganów: otwarta budka na akumulatorze, opuszczone rolety i skrzynki dostaw.
kerb(20, 41, 6.5, 1.5);
for (const s of [-1, 1]) {
  slab(19.8, 3.6, s * 5.05, 0.4, 7.8, 3.1, 'run1_wall_sheet');
}
{
  const north = row(20, 41, 6.5, -1, [
    ROLLER,
    COUNTER,
    DOOR,
    FISH,
    ROLLER,
    BILLS,
  ]);
  const south = row(20, 41, 6.5, 1, [
    VENT,
    ROLLER,
    BILLS,
    DOOR,
    LANTERNS,
    ROLLER,
  ]);
  adScreen(north, 33, 5.75, 5.6, 1.7);
  adScreen(south, 28, 5.75, 5.6, 1.7);
  north.sign('neon', 'targ_sign_garkuchnie', 25.9, 4.75, 3, 0.95, amber, 0.16, {
    grid: false,
  });
}
for (const [x, z, yaw] of [
  [23.4, 5.6, 0.1],
  [38.6, -5.7, -0.1],
])
  D.stand('bw_targ_crate_stack', x, z, yaw);
D.against('cave_generator', { face: -6.5, into: 1 }, 31.6);
light(31.6, 2.1, -4.6, white, 22, 10);
light(28.2, 2.3, -3.4, amber, 20, 9);
put('kz_floor_cables', 28, 0.012, -5.4);

// 3. Pierwszy krąg: dwa rzędy budek, za nimi zamknięte sklepy targu.
kerb(45, 74, 10, 1.6);
{
  const north = row(45, 74, 10, -1, [
    ROLLER,
    PARTS,
    ROLLER,
    BILLS,
    TEA,
    ROLLER,
    DOOR,
    FISH,
    ROLLER,
  ]);
  const south = row(45, 74, 10, 1, [
    LANTERNS,
    ROLLER,
    DOOR,
    ROLLER,
    COUNTER,
    BILLS,
    ROLLER,
    FISH,
  ]);
  adScreen(north, 58, 5.85, 7, 2.1);
  adScreen(south, 61, 5.85, 7, 2.1);
  north.sign(
    'neon',
    'targ_sign_herbaciarnia',
    64.4,
    4.8,
    3,
    0.95,
    amber,
    0.16,
    { grid: false },
  );
  south.sign('neon', 'targ_sign_ryby', 50.6, 4.8, 2.6, 0.9, blue, 0.16, {
    grid: false,
  });
}
for (const [model, x, s, turn = 0] of [
  ['bw_targ_shrine', 51.6, -1],
  ['bw_targ_crate_stack', 54.8, -1],
  ['bw_targ_crate_stack', 65, 1],
  ['run33_crate_a', 57.4, 1],
  ['run33_crate_a', 72.4, -1],
  ['kz_barrels', 72.4, 1],
])
  D.against(model, { face: s * 10, into: -s }, x, { turn });
light(51.6, 1.6, -8.8, amber, 12, 7);
for (const x of [51.5, 65.5]) put('kz_garland', x, 3.95, 0, HALF_PI, 1.24);
for (const x of [51.5, 65.5])
  for (const s of [-1, 1]) {
    slab(x, 3.05, s * 4.32, 0.09, 6.1, 0.09, 'metal');
    light(x, 3.7, s * 1.6, s < 0 ? amber : white, 20, 11);
  }
for (const x of [48, 55, 62, 69]) {
  decal('targ_floor_stall_marks', x, -2.9, 4.6, 1.7, 0, 0.8);
  decal('targ_floor_stall_marks', x, 2.9, 4.6, 1.7, Math.PI, 0.8);
}

// 4. Zalany pasaż: witryny odbite w wodzie, lampiony pod blaszanym dachem i agregat w kącie.
for (const s of [-1, 1])
  row(78, 90, 5, s, s < 0 ? [TEA, PARTS, LANTERNS] : [FISH, COUNTER, PARTS], {
    top: 3.38,
    height: 3.38,
  });
for (let x = 79; x < 90; x += 2.5) slab(x, 3.3, 0, 0.16, 0.18, 9.8, 'metal');
for (const [x, z, model, color] of [
  [80.5, -1.8, 'kz_lantern_amber', amber],
  [84, 1.8, 'kz_lantern_violet', violet],
  [87.5, -1.8, 'kz_lantern_amber', amber],
]) {
  put(model, x, 2.26, z);
  light(x, 2, z, color, 22, 9);
}
D.stand('city_generator', 89, 4.15, Math.PI);
light(88.6, 1.9, 3, white, 16, 8);
for (const [x, z] of [
  [79.6, 3.9],
  [86, -4],
])
  put('bw_stn_wet_floor_set', x, 0.02, z, x, 0.7);

for (const [x, into] of [
  [44.8, 1],
  [74.2, -1],
  [93.8, 1],
]) {
  const f = D.frame({ axis: 'z', face: x + into * 0.175, into });
  f.slab(x < 45 ? 6.65 : 5.15, 9.6, 3.1, 3.24, 0.08, 0, 'trim');
  f.poster(D.next(AFFICHES), 8, 1.75, 1.7, 0.02);
  f.poster(D.next(MURALS), 7.8, 4.9, 2.6, 0.02);
}

// 5. Węzeł: czarne ekrany placu, szafy wzmacniaczy i sprzęt Orbis na własnym zasilaniu.
kerb(94, 122, 10, 1.6);
{
  const north = row(94, 122, 10, -1, [
    ROLLER,
    BILLS,
    ROLLER,
    DOOR,
    ROLLER,
    LANTERNS,
    ROLLER,
    VENT,
  ]);
  const south = row(94, 122, 10, 1, [
    ROLLER,
    TEA,
    ROLLER,
    DOOR,
    BILLS,
    ROLLER,
    PARTS,
    ROLLER,
  ]);
  for (const [f, u] of [
    [north, 101],
    [north, 112],
    [south, 104],
    [south, 115],
  ])
    adScreen(f, u, 5.85, 8, 2.4);
  south.sign(
    'neon',
    'targ_sign_herbaciarnia',
    100.2,
    4.72,
    2.8,
    0.85,
    amber,
    0.16,
    { grid: false },
  );
  // Płyta przed pomostem jest zapleczem wielkiego ekranu.
  const wall = D.frame({ axis: 'z', face: 118.825, into: -1 });
  wall.slab(-10, 3.5, 0, 0.5, 0.08, 0, 'overpass_concrete');
  wall.slab(3.3, 3.55, 0, 6, 0.1, 0, 'hazard_stripes_worn');
  adScreen(wall, -3.2, 4.1, 10, 3.2);
  for (const u of [-8, -4.4, -0.8])
    wall.poster(D.next(NOTICES), u, 1.55, 1.5, 0.03, 'decals');
  wall.sign('neon', 'arrow', 2.2, 1.9, 1.8, 0.7, green, 0.12, { grid: false });
  const [lx, ly, lz] = wall.at(3.4, 2.4, 1);
  light(lx, ly, lz, green, 20, 10);
  const back = D.frame({ axis: 'z', face: 119.175, into: 1 });
  for (const u of [-8, -5, -2, 1])
    back.slab(u - 0.1, u + 0.1, 0, 6, 0.12, 0, 'metal');
  for (const y of [1.6, 3.8])
    back.slab(-10, 3.5, y - 0.08, y + 0.08, 0.16, 0, 'metal');
}
// Czoło węzła obok schodów na pomost.
for (const s of [-1, 1]) {
  row(s < 0 ? -10 : 3.1, s < 0 ? -3.1 : 10, 0, 0, [BILLS, ROLLER], {
    axis: 'z',
    face: 122.03,
    into: -1,
  });
}
for (const [x, s] of [
  [104.6, -1],
  [112.6, 1],
]) {
  D.against('dol_mast', { face: s * 10, into: -s }, x, {
    gap: 0.4,
    base: MAST_BASE,
  });
  light(x, 4.6, s * 7.6, white, 46, 17);
}
D.against('city_generator', { face: -10, into: 1 }, 107, { gap: 0.2 });
D.against('bw_stn_bench', { face: 10, into: -1 }, 107.8, { gap: 0.1 });
D.against('run32_reels', { face: 10, into: -1 }, 97.4);
D.against('bw_planter_bio', { face: -10, into: 1 }, 96.6);
for (const p of ampPositions) D.outline(p.x, p.z * 1.02, 4.2, 3.6);
for (const [x, z, yaw] of [
  [103, -8.6, 0],
  [111, 8.2, 0.1],
])
  put('kz_floor_cables', x, 0.012, z, yaw);

// 6. Pomost: konstrukcja kładki, a pod nią uśpiona dolna ulica targu.
for (const s of [-1, 1]) {
  for (const x of [131, 137])
    slab(
      x - Math.sign(x - 134) * 0.4,
      -2.3,
      s * 2.46,
      0.7,
      9.8,
      0.7,
      'overpass_concrete',
    );
  slab(134, 2.5, s * 2.8, 6, 0.4, 0.22, 'metal');
  for (const [x0, x1] of [
    [122, 131],
    [146, 137],
  ]) {
    const len = Math.hypot(x1 - x0, 3);
    slab((x0 + x1) / 2, 1.02, s * 2.84, len, 0.34, 0.16, 'metal', {
      rotation: v(0, 0, Math.atan2(3, x1 - x0) - (x1 < x0 ? Math.PI : 0)),
    });
  }
}
slab(134, -7.3, 0, 34, 0.4, 56, 'targ_wet_pavers');
for (const [x, z, model, yaw, color] of [
  [126, -9, 'city_market_stall_canopy', 0.1, amber],
  [131, -11, 'bw_targ_tarp_canopy', 0, null],
  [137, -8.6, 'city_market_stall_canopy_violet', -0.1, null],
  [142.6, -11.4, 'city_market_stall_canopy', 0.2, amber],
  [128, 9.4, 'city_market_stall_canopy_violet', Math.PI, violet],
  [134.6, 11.6, 'bw_targ_tarp_canopy', Math.PI, null],
  [140, 9, 'city_market_stall_canopy', 3.3, amber],
]) {
  put(model, x, -7.1, z, yaw, 1.4);
  if (color) light(x, -5.2, z + (z < 0 ? 1.6 : -1.6), color, 26, 10);
}
for (const s of [-1, 1]) slab(134, -1.2, s * 21, 34, 12, 8, 'facade');
for (const x of [131.6, 136.4]) light(x, 4.5, 0, white, 12, 8);
// Od strony pomostu widać tył budek placu: wielkie płótna i szyld bramy targu.
{
  const back = D.frame({ axis: 'z', face: 144.87, into: -1 });
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-11, -3.1] : [3.1, 11];
    back.slab(a, b, 3.98, 4.24, 0.16, 0, 'trim');
    back.slab(a, b, 7.3, 7.5, 0.16, 0, 'trim');
    back.poster(
      s < 0 ? 'run29_poster_park' : 'mtr_ad_helixa',
      s * 5,
      2.55,
      1.9,
      0.03,
    );
    back.poster(
      s < 0 ? 'mtr_ad_ramen' : 'poster_iskra_recruit',
      s * 7.2,
      2.55,
      1.9,
      0.03,
    );
    back.mount('kz_awning', s * 9.4, 3.1, 0.02);
    back.lamp('kz_lamp_amber', s * 6.1, 3.62, 0.95, amber, 26, 10);
  }
  back.sign('neon', 'targ_sign_brama', -6.6, 5.6, 4.6, 1.5, amber, 0.12, {
    grid: false,
  });
  adScreen(back, 6.8, 5.7, 5.4, 1.9);
}

// 7. Plac przekaźnika: reflektory Orbis, szpule kabli i zamknięte budki dookoła.
kerb(146, 172, 11, 1.7);
{
  const north = row(146, 172, 11, -1, [
    ROLLER,
    BILLS,
    ROLLER,
    DOOR,
    ROLLER,
    FISH,
    ROLLER,
  ]);
  const south = row(146, 172, 11, 1, [
    ROLLER,
    LANTERNS,
    ROLLER,
    BILLS,
    DOOR,
    ROLLER,
    TEA,
  ]);
  adScreen(north, 157, 5.85, 9, 2.4);
  adScreen(south, 159, 5.85, 9, 2.4);
}
for (const s of [-1, 1]) {
  row(s < 0 ? -11 : 3.1, s < 0 ? -3.1 : 11, 0, 0, [ROLLER, BILLS], {
    axis: 'z',
    face: 146.03,
    into: 1,
  });
  row(s < 0 ? -11 : 4.55, s < 0 ? -4.55 : 11, 0, 0, [ROLLER, BILLS], {
    axis: 'z',
    face: 171.97,
    into: -1,
  });
}
for (const [x, s] of [
  [147.6, -1],
  [147.6, 1],
  [157.4, -1],
  [157.4, 1],
  [170, 1],
]) {
  D.against('dol_mast', { face: s * 11, into: -s }, x, {
    gap: 0.4,
    base: MAST_BASE,
  });
  light(x, 4.7, s * 8.2, white, 52, 19);
}
D.against('run32_reels', { face: 11, into: -1 }, 154);
D.against('run32_reels', { face: -11, into: 1 }, 160.4);
D.against('city_generator', { face: -11, into: 1 }, 154.2, { gap: 0.2 });
D.against('wh_weapon_case_stack', { face: 11, into: -1 }, 167.4);
for (const [x, z, yaw] of [
  [163, -3.6, 0.2],
  [156.4, -4.6, -0.5],
  [162, 5.4, 0.9],
])
  put('kz_floor_cables', x, 0.012, z, yaw);
// Osprzęt wozu nadajnika: taśmy na burtach, wsporniki, szafa sterująca i anteny na kabinie.
for (const side of [-1, 1]) {
  block(
    onTruck(0, 1.02, side * 1.31),
    v(6.9, 0.3, 0.03),
    'hazard_stripes_worn',
    rotated,
  );
  for (const x of [-3.1, 0.7]) {
    block(onTruck(x, 0.62, side * 1.62), v(0.16, 1.1, 0.16), 'metal', rotated);
    block(onTruck(x, 0.05, side * 1.62), v(0.5, 0.1, 0.5), 'metal', rotated);
  }
}
{
  const at = onTruck(0.15, 1.3, 0);
  put('trm_control_cabinet', at.x, at.y, at.z, truckYaw - HALF_PI, 0.62);
  const roof = onTruck(2.3, 3.7, 0);
  put('city_satellite_cluster', roof.x, roof.y, roof.z, truckYaw, 0.62);
}
D.outline(160.2, 0, 11, 7.4);

// 8. Zjazd do windy towarowej: betonowe boki, rury i szyb z zieloną tablicą.
for (const s of [-1, 1]) {
  const f = D.frame({ face: s * 4.53, into: -s });
  f.slab(172, 180.6, -2.8, 4.4, 0, -0.8, 'overpass_concrete');
  f.slab(172, 180.6, 4.4, 4.6, 0.1, -0.9, 'trim');
  for (const x of [174, 178])
    f.slab(x - 0.25, x + 0.25, -2.6, 4.4, 0.1, 0, 'overpass_concrete');
  D.wall({
    face: s * 4.53,
    into: -s,
    from: 180.6,
    to: 190,
    base: -2.4,
    top: 2.56,
    bays: s < 0 ? [VENT, DOOR, VENT] : [DOOR, VENT, BILLS],
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    back: 'metal',
    collision: false,
    pierMin: 0.3,
  });
  put('wh_ceiling_run', 185, 1.92, s * 3.4, 0, 1);
}
{
  hull(189.6, 0.6, 0, 1.1, 6.4, 9);
  slab(190.4, 0.1, 0, 0.6, 5.2, 10, 'overpass_concrete');
  put('bw_freight_lift_frame', 189.3, -2.4, 0, -HALF_PI);
  put('bw_elevator_shaft_door', 189.9, -2.4, 0, -HALF_PI);
  const f = D.frame({ axis: 'z', face: 190.1, into: -1 });
  for (const s of [-1, 1])
    f.poster(
      s < 0 ? 'mtr_ad_helixa' : 'poster_iskra_recruit',
      s * 3.5,
      -0.2,
      1.4,
    );
}
for (const x of [182, 187]) {
  put('wh_ceiling_lamp', x, 2.03, 0, HALF_PI);
  light(x, 1.7, 0, x > 184 ? green : white, 28, 12);
}
light(176, 2.6, 0, white, 24, 12);

// Posadzka: kałuże, pęknięcia i zgubione rzeczy w miejscach, gdzie ludzie zamarli.
for (const [x0, x1, half] of [
  [22, 41, 6.5],
  [48, 74, 10],
  [97, 118, 10],
  [148, 172, 11],
])
  for (let x = x0 + 2, i = 0; x < x1; x += 7.5, i++) {
    const s = i % 2 ? 1 : -1;
    decal(['puddle2', 'puddle1'][i % 2], x, s * half * 0.22, 4.2, 2.6, i, 0.85);
    decal('crack_floor', x + 3, -s * half * 0.4, 2.2, 2.2, i * 2, 0.7);
    decal(
      i % 3 ? 'mall_wet_footprints' : 'manhole',
      x + 4.6,
      s * half * 0.12,
      i % 3 ? 2 : 1.3,
      i % 3 ? 1.2 : 1.3,
      -HALF_PI,
      0.75,
    );
  }
decal('floor_arrow', 34, 0, 2.2, 2.2, -HALF_PI, 0.85);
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
  rewards: { firstClear: { data: 130 } },
});
{
  const F = finisher(level);
  const STALLS = [
    'city_vending',
    'city_crates',
    'met_market_crates',
    'met_bench_station',
    'city_trash_bags',
    'city_dumpster',
  ];
  const RELAY = [
    'met_switchgear',
    'city_generator',
    'trm_control_cabinet',
    'trm_pallet_wrapped',
  ];
  F.hug(21, 43, STALLS, { lane: 2.6, space: 1.8 });
  F.hug(45, 73, STALLS, { space: 1.8 });
  F.hug(95, 121, RELAY, { space: 1.8 });
  F.hug(147, 171, RELAY, { space: 1.8 });
  const MARKET = [
    [
      ['met_booth_table', 0, 0, 0.2],
      ['met_crate_seat', 1.6, 0.6, 0.9],
    ],
    [
      ['met_market_crates', 0, 0, 0.3],
      ['city_crates', 1.9, 0.2, -0.2],
    ],
    [['city_barrier', 0, 0, 0.1]],
  ];
  F.scatter(45, 73, -9, 9, MARKET, { step: 8, lane: 1.8 });
  F.scatter(95, 121, -9, 9, MARKET, { step: 8, lane: 1.8 });
  F.scatter(147, 171, -10, 10, MARKET, { step: 8, lane: 1.8 });
  F.brighten(21, 171, [-6, 6], { step: 12, near: 8 });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    3,
    188,
    [
      'mtr_citylight',
      'blk_noticeboard',
      'brk_pipe_wall',
      'off_whiteboard_wall',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.faces(
    20,
    172,
    [
      'brk_pipe_wall',
      'met_cable_bundle_wall',
      'blk_noticeboard',
      'blk_cable_tray',
    ],
    ['mtr_ad_helixa', 'mtr_ad_puls', 'mtr_ad_ramen', 'mtr_ad_nereida'],
  );
  // Pomost był ciemny i goły.
  for (const [x, s] of [
    [126, 1],
    [131, -1],
    [137, 1],
    [142, -1],
  ])
    F.post(x, s * 2.55, {
      y: 3,
      yaw: s > 0 ? 0 : Math.PI,
      margin: 0.02,
      intensity: 40,
      range: 14,
    });
  F.gain(0, 190, 1.35);
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
files.set('levels/' + id, level);
groundDecals(level);
for (const [file, data] of files) {
  if (LEVEL_ONLY && !file.startsWith('levels/')) continue;
  writeFileSync(
    'src/data/' + file + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
}
console.log({
  sections: level.sections.length,
  blocks: level.blocks.length,
  models: level.decor.length,
  lights: level.lights.length,
  civilians: level.civilians.length,
});
