import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { LEVEL_ONLY } from './_dress.mjs';
import { finisher } from './_finish.mjs';
const id = 'm11-nadajnik';
const bounds = JSON.parse(
  readFileSync('src/data/render/mapModelBounds.json', 'utf8'),
);
const v = (x, y = 0, z = 0) => ({ x, y, z });
const zone = (x, length, width = 12) => ({
  kind: 'box',
  position: v(x, 3),
  size: v(length, 12, width),
});
const positions = {
  bufor: v(43, 0, 3),
  transmisja: v(120, 0.3),
  'zejscie-kanal': v(199),
};
const nodes = [
  ['polnocny', 'Północny', 120, -21],
  ['wschodni', 'Wschodni', 141, 2],
  ['zachodni', 'Zachodni', 99, 2],
].map(([id, label, x, z]) => ({ id, label, position: v(x, 0.3, z) }));
const level = {
  id,
  name: 'Bulwar — dach nadajnika',
  theme: 'neonStreet',
  weather: 'roofRain',
  staticBatching: true,
  type: 'combat',
  ambience: [
    { kind: 'radio', position: { x: 43, y: 2, z: 3 }, radiusM: 22 },
    { kind: 'wind', position: { x: 120, y: 3, z: 1 }, radiusM: 35 },
    { kind: 'drip', position: { x: 199, y: 1, z: -2 }, radiusM: 22 },
  ],
  playerSpawn: v(3),
  blocks: [],
  signs: [],
  lights: [],
  decor: [],
  decals: [],
  ambientFx: [],
  rainShelters: [],
  sections: [],
  encounters: [],
  checkpoints: [],
  gates: [],
  maxAlive: 8,
  spawnPoints: [{ x: 52, z: -3 }],
  objectiveOrder: Object.keys(positions),
  objectivePositions: positions,
};
const block = (x, y, z, sx, sy, sz, material = 'metal', extra = {}) =>
  level.blocks.push({
    position: v(x, y, z),
    size: v(sx, sy, sz),
    material,
    ...extra,
  });
const prop = (model, x, y, z, yaw = 0, scale) =>
  level.decor.push({ model, position: v(x, y, z), yaw, scale });
function mark(texture, x, y, z, w, h, yaw = 0, opacity = 0.75) {
  level.decals.push({
    surface: 'floor',
    texture,
    position: v(x, y + 0.014, z),
    size: { w, h },
    yaw,
    opacity,
  });
}
// Podwyższenie obrysu nad widocznym parapetem chroni także przed podwójnym skokiem.
const edge = (x, z, w, d) => {
  block(x, 1.4, z, w, 2.8, d);
  block(x, 7.4, z, w, 9.2, d, 'metal', { visible: false });
};
const light = (x, y, z, color, intensity = 20) =>
  level.lights.push({ position: v(x, y, z), color, intensity, range: 12 });
const sign = (kind, texture, x, y, z, w, h, tint, yaw = Math.PI) =>
  level.signs.push({
    kind,
    texture,
    position: v(x, y, z),
    size: { w, h },
    yaw,
    tint,
  });
const green = '#6dff4a',
  blue = '#4271ff',
  violet = '#8652ff',
  amber = '#ffb549',
  white = '#ffebce';
let previousWidth = 0;
for (const [key, name, a, b, width] of [
  ['klatka', 'Klatka techniczna', 0, 20, 10],
  ['lacznik', 'Łącznik reklamowy', 20, 60, 12],
  ['zaplecze', 'Zaplecze techniczne', 60, 95, 22],
  ['maszt', 'Dach z masztem', 95, 145, 50],
  ['zejscie', 'Schody serwisowe', 145, 175, 12],
  ['plac', 'Pasaż Bulwaru', 175, 204, 28],
]) {
  const center = (a + b) / 2,
    length = b - a;
  level.sections.push({ id: key, name, zone: zone(center, length, width) });
  block(center, -0.5, 0, length, 1, width, 'concrete');
  for (const side of [-1, 1]) {
    const rim = side * (width / 2 + 0.2);
    block(center, 2.88, rim, length, 0.16, 0.62);
    for (let x = a + 2; x < b; x += 5)
      block(x, 1.54, rim, 0.26, 3.08, 0.64, 'concrete');
    if (key === 'maszt' && side === 1) {
      // Półka pod gzymsami łapie gracza, który nie doskoczył do podestu.
      block(center, -0.5, 27.5, length, 1, 5, 'concrete');
      block(center, 1.4, 25.2, length, 2.8, 0.4);
      edge(center, 30.2, length, 0.4);
      edge(a, 27.5, 0.4, 5);
      edge(b, 27.5, 0.4, 5);
    } else edge(center, side * (width / 2 + 0.2), length, 0.4);
    if (previousWidth && width !== previousWidth) {
      const gap = Math.abs(previousWidth - width) / 2;
      edge(a, side * (Math.min(previousWidth, width) / 2 + gap / 2), 0.4, gap);
    }
  }
  previousWidth = width;
  if (['lacznik', 'zaplecze', 'zejscie'].includes(key)) {
    // Na schodach dylatacja biegnie tylko odkrytym pasem przy attyce.
    for (let x = a + 2; x < b; x += 3) {
      const besideStairs = key === 'zejscie' && x >= 151 && x <= 166;
      block(
        x,
        0.009,
        besideStairs ? 5 : 0,
        0.055,
        0.008,
        besideStairs ? 1.85 : width - 0.3,
      );
    }
    // Płyty przy progach i prostokątne łaty membrany w polach serwisowych.
    const threshold = key === 'zejscie' ? b - 1.8 : a;
    const direction = key === 'zejscie' ? -1 : 1;
    for (let i = 0; i < 4; i++)
      block(
        threshold + direction * (0.8 + 1.45 * i),
        0.025,
        0,
        1.37,
        0.05,
        2.25,
        'concrete',
        { walkable: true },
      );
    mark('fus_dielectric_floor_mat', a + 7, 0, -width / 2 + 1.8, 3.3, 1.55);
    mark('puddle2', b - 6, 0, width / 2 - 0.9, 3.7, 1.1);
    const x = key === 'lacznik' ? 56.5 : key === 'zaplecze' ? 90 : 169;
    const z = key === 'lacznik' ? 2.8 : key === 'zaplecze' ? 5.9 : -3.2;
    mark('oil_stain', x, 0, z, 2.3, 1.4);
    prop('city_vent_grate', b - 4, 0, width / 2 - 0.9);
  }
  // Odpływy i łaty papy wzdłuż przęseł. Na schodach znaki trafiają na stopnie.
  for (let x = a + 3, row = 0; x < b; x += 7, row++) {
    for (let z = -width / 2 + 3, col = 0; z < width / 2; z += 7, col++) {
      const stair =
        key === 'zejscie' && Math.abs(z) < 4 && x >= 151 && x <= 166;
      const tile = (row + col) % 4;
      mark(
        stair
          ? 'floor_hazard'
          : ['puddle1', 'crack_floor', 'manhole', 'puddle2'][tile],
        x,
        stair ? 0.24 * Math.min(x - 150, 167 - x) : 0,
        z,
        stair ? 0.65 : tile === 2 ? 1 : 2.8,
        tile === 2 ? 1 : 1.6,
        stair ? 0 : (row % 2) * 0.32,
      );
    }
  }
  for (let x = a + 4; x < b; x += 10) {
    const side = x % 4 ? 1 : -1,
      z = side * (width / 2 - (key === 'plac' ? 3.6 : 1));
    const sheltered = key === 'klatka' || key === 'zejscie';
    prop('city_street_lamp', x, 0, z, 0, sheltered ? 0.72 : undefined);
    light(
      x === 94 ? 92.8 : x,
      sheltered ? 2.95 : 3.8,
      side * (width / 2 - (key === 'plac' ? 6 : x === 64 ? 6.5 : 3.4)),
      key === 'klatka' ? '#ffd3a0' : key === 'maszt' ? amber : white,
      sheltered ? 6 : 20,
    );
  }
  level.decals.push({
    texture: 'floor_hazard',
    position: v(center, 0.015, -2),
    size: { w: 2, h: 1 },
    surface: 'floor',
    yaw: 0,
  });
  if (key === 'klatka' || key === 'zejscie') {
    block(center, 4.8, 0, length, 0.4, width);
    level.rainShelters.push({
      position: v(center, 2.3),
      size: v(length, 4.6, width),
    });
    level.ambientFx.push({ kind: 'drip', position: v(b - 2, 3, 4), rate: 1 });
  }
}
edge(0, 0, 0.4, 10);
edge(204, 0, 0.4, 28);
for (const [x, z] of [
  [8, -3.4],
  [15, -3.4],
  [64, 6],
  [72, -7],
  [80, 6],
  [88, -7],
]) {
  block(x, 1, z, 2.5, 2, 2);
  prop('city_pipe_run', x, 0, z + 1.1);
}
for (const x of [26, 37, 49]) {
  prop('city_sign_box', x, 2.6, 5.6, Math.PI);
  sign('neon', x === 37 ? 'metro' : 'arrow', x, 3.1, 5.33, 1.9, 0.76, white);
  light(x, 3.2, 3.4, blue);
}
block(43, 0.65, 4.8, 2, 1.3, 1);
block(43, 1.96, 5.5, 3.1, 1.4, 0.35);
sign('neon', 'repair', 43, 2.3, 5.3, 3, 1, violet);
light(43, 3, 3.2, violet);
for (const [x, z, texture, tint] of [
  [32, 6.9, 'holo_implant', violet],
  [135, 31, 'holo_helixa', blue],
]) {
  block(x, 4.5, z, 0.5, 9, 0.5);
  block(x, 8, z, 6.3, 2.7, 0.35);
  sign('holo', texture, x, 8, z - 0.2, 6, 2.5, tint);
}
// Dwa piętra kratownicy: węższa nadbudowa stoi na ryglach dolnej wieży.
for (const [base, top, r] of [
  [0, 15, 2],
  [15, 24, 1.15],
]) {
  for (const dx of [-r, r])
    for (const dz of [-r, r])
      block(120 + dx, (base + top) / 2, dz, 0.32, top - base, 0.32);
  for (let y = base + 3; y <= top; y += 3) {
    for (const d of [-r, r]) {
      if (y !== 3 || d < 0) block(120, y, d, 2 * r, 0.2, 0.22);
      block(120 + d, y, 0, 0.22, 0.2, 2 * r);
      if (y === 3) continue; // Wolne wejście pod konsolę.
      const tilt = Math.atan2(3, 2 * r) * (y % 6 === 0 ? 1 : -1);
      const span = Math.hypot(3, 2 * r);
      block(120, y - 1.5, d, span, 0.14, 0.14, 'metal', {
        rotation: v(0, 0, tilt),
      });
      block(120 + d, y - 1.5, 0, 0.14, 0.14, span, 'metal', {
        rotation: v(-tilt, 0, 0),
      });
    }
    if (y % 6 === 0)
      block(120 - r, y + 0.16, -r, 0.42, 0.32, 0.42, 'neon_amber');
  }
}
for (const y of [8, 15, 24])
  block(
    120,
    y,
    0,
    y === 24 ? 2.6 : 4.7,
    0.22,
    y === 24 ? 2.6 : 4.7,
    'steel_grating',
  );
for (const dx of [-0.3, 0.3]) block(121.4 + dx, 4, 2.38, 0.08, 8, 0.08);
for (let y = 0.5; y <= 8; y += 0.5) block(121.4, y, 2.38, 0.65, 0.07, 0.12);
prop('city_antenna', 120, 24.11, 0);
block(120, 25.6, 0, 0.16, 3, 0.16);
block(120, 27.2, 0, 0.48, 0.36, 0.48, 'neon_amber');
light(120, 27.6, 0, amber);
block(120, 0.15, 0, 3.5, 0.3, 3.8, 'steel_grating', { walkable: true });
block(120, 0.98, 1.6, 2, 1.36, 0.65);
block(120, 1.5, 1.26, 1.5, 0.22, 0.05, 'light_white');
for (const node of nodes) {
  const { x, z } = node.position;
  block(x, 0.15, z, 3, 0.3, 3, 'steel_grating', { walkable: true });
  for (const d of [-1.37, 1.37]) {
    mark('floor_hazard', x + d, 0.3, z, 0.21, 2.94);
    mark('floor_hazard', x, 0.3, z + d, 2.52, 0.21);
  }
  const north = x === 120;
  block(
    (120 + x) / 2,
    0.045,
    north ? z / 2 : z,
    north ? 0.48 : 21,
    0.09,
    north ? 21 : 0.48,
    'steel_grating',
  );
  for (let m = 3; m < 20; m += 2)
    mark(
      'floor_hazard',
      north ? x : 120 + Math.sign(x - 120) * m,
      0.09,
      north ? -m : z,
      north ? 0.44 : 0.36,
      north ? 0.36 : 0.44,
    );
}
block(120, 0.85, -16, 9, 0.3, 2, 'steel_grating', { walkable: true });
for (const dx of [-4, 4]) block(120 + dx, 0.35, -16, 0.32, 0.7, 1.8);
for (let i = 1; i <= 3; i++)
  block(113.75 + i * 0.5, i / 8, -16, 0.5, i / 4, 2, 'steel_grating', {
    walkable: true,
  });
// Matowa tafla siedzi w stalowej ramie nad podejściem do Zachodniego.
block(95.7, 4.65, 2, 0.4, 3.8, 8.4);
block(95.93, 4.65, 2, 0.12, 3.35, 7.95, 'glass');
for (const dz of [-3.75, 3.75]) block(95.7, 1.38, 2 + dz, 0.4, 2.76, 0.24);
// Przerwy w osłonach zostawiają przejścia wzdłuż korytek i przez przekątne dachu.
for (const [x, z] of [
  [106, 4.4],
  [113, 3.9],
  [117, 6],
  [112, -3.5],
])
  machine('city_generator', x, z, 0);
for (const [x, z] of [
  [127, 4],
  [134, 3.9],
  [136.4, -3.5],
  [131.3, -9.9],
])
  machine('city_roof_hvac_unit', x, z, -0.48);
block(134, 0.39, 5.72, 1.1, 0.78, 1.6, 'steel_grating');
for (const [x, z] of [
  [105, -3.8],
  [113.6, -14.4],
  [125.8, -15.8],
  [118, -7],
  [118.5, -13.6],
])
  machine('city_crates', x, z, 0);
for (const [x, z] of [
  [110, 5.8],
  [130, 6],
])
  block(x, 0.18, z, 3.4, 0.36, 1.6, 'steel_grating', { walkable: true });
for (const x of [102, 112, 130, 140]) block(x, 0.65, -8, 3, 1.3, 1.4);
for (const [x, z] of [
  [85, 8],
  [110, 28],
  [130, 28],
]) {
  block(x, 2.25, z, 6, 0.5, 3, 'steel_grating', { walkable: true });
  if (z > 25) {
    block(x, 3.5, z + 1.6, 6.4, 2, 0.3);
    for (const side of [-1, 1]) block(x + side * 3.1, 3.5, z, 0.3, 2, 3.4);
    block(x, 3.1, z - 1.6, 6.4, 1.2, 0.3);
  }
}
// Powrót z półki pod gzymsami: dwa biegi pod mur, ze szczytu schodzi się na dach.
for (const [x0, dir] of [
  [103, -1],
  [137, 1],
])
  for (let i = 0; i < 12; i++)
    block(
      x0 + dir * (i + 0.5) * 0.45,
      0.12 * (i + 1),
      26.2,
      0.45,
      0.24 * (i + 1),
      1.6,
      'steel_grating',
      { walkable: true },
    );
for (let i = 0; i < 8; i++)
  block(151 + i, 0.12 * (i + 1), 0, 1, 0.24 * (i + 1), 8, 'steel_grating', {
    walkable: true,
  });
for (let i = 0; i < 8; i++)
  block(159 + i, 0.12 * (8 - i), 0, 1, 0.24 * (8 - i), 8, 'steel_grating', {
    walkable: true,
  });
// Kieszeń między pawilonami za słupem billboardu nie ma wyjścia.
block(183, 1.8, 12.95, 1.6, 3.6, 1);
block(189, 7.3, 12.25, 15.3, 6.3, 0.32);
for (const x of [183, 195]) block(x, 2.2, 12.25, 0.3, 4.4, 0.3);
sign('holo', 'holo_helixa', 189, 7.3, 12.06, 15, 6, blue);
// Sąsiednie kamienice mają różne korony. Okna wychodzą na trasę,
// a przerwy między elewacjami otwierają widok na antenę.
for (const [i, [x, z, top, w]] of [
  [12, -10, 10, 10],
  [25, 14, 13, 12],
  [44, -12, 15, 14],
  [56, 13, 9, 9],
  [68, -17, 12, 11],
  [83, 18, 16, 15],
  [100, -32, 14, 11],
  [128, -32, 12, 16],
  [143, 37, 16, 13],
  [157, -12, 9, 11],
  [169, 13, 12, 10],
  [180, -17, 10, 8],
  [191, -17, 12, 10],
  [200, -17, 8, 7],
  [180, 17, 9, 8],
  [191, 17, 11, 10],
  [200, 17, 10, 7],
].entries()) {
  const side = Math.sign(z),
    front = z - side * 2;
  block(x, (top - 4) / 2, z, w, top + 4, 4, 'facade');
  block(x, top, z, w + 0.4, 0.24, 4.4);
  for (let y = 4; y < top - 1; y += 3) {
    for (const dx of [-w * 0.26, 0, w * 0.26])
      block(
        x + dx,
        y,
        front,
        1.45,
        0.7,
        0.12,
        (i + Math.round(dx) + y) % 3 ? 'glass' : 'light_white',
      );
  }
  if (i % 3) {
    block(x, top + 0.62, z, 1.7, 1, 0.66);
    prop('city_ac_unit', x, top + 0.24, z + 0.34);
  } else prop('city_satellite_cluster', x, top + 0.12, z);
  if (i % 2 === 0) prop('city_antenna', x + w * 0.31, top + 0.12, z);
}
// Wnęki instalacyjne. Szerokość cokołu i kolider wynikają z wymiarów modelu.
function machine(model, x, z, base) {
  const { min, max } = bounds[model];
  const w = max[0] - min[0],
    d = max[2] - min[2],
    h = max[1] - min[1];
  if (base > 0)
    block(x, base / 2, z, w + 0.5, base, d + 0.5, 'steel_grating', {
      walkable: true,
    });
  block(
    x + (min[0] + max[0]) / 2,
    base + h / 2,
    z + (min[2] + max[2]) / 2,
    w,
    h,
    d,
    'metal',
    { model, instance: true },
  );
}
for (const [model, x, z, h] of [
  ['city_generator', 10, 3.6, 0.3],
  ['city_roof_hvac_unit', 31, -4, 0.35],
  ['city_generator', 56.5, 4, 0.55],
  ['city_satellite_cluster', 66, -8, 0.65],
  ['city_roof_hvac_unit', 77, 8.6, 0.45],
  ['city_generator', 90, 7, 0.35],
  ['city_roof_hvac_unit', 105, 18, 0.45],
  ['city_satellite_cluster', 135, -20, 0.55],
  ['city_generator', 150, -4.5, 0.35],
  ['city_generator', 169, -4.4, 0.35],
])
  machine(model, x, z, h);
for (const [x, z] of [
  [12, 4],
  [28, -5.5],
  [51, 5.4],
  [75, 10.4],
  [93, -10],
  [106, 24],
  [150, 5.5],
  [171, -5.5],
]) {
  const s = Math.sign(z);
  block(x, 0.45, z, 1.2, 0.9, 0.4);
  prop('city_ac_unit', x, 0.15, z - s * 0.21, s > 0 ? Math.PI : 0);
  block(x + 1.3, 1.25, z, 0.48, 0.65, 0.4);
  block(x + 1.3, 0.5, z, 0.08, 1, 0.1);
  block(x + 2.5, 0.05, z - s * 0.35, 4, 0.1, 0.23);
  prop('city_vent_grate', x + 2, 0, z - s * 1.2);
}
for (const [x, z] of [
  [6, 3.6],
  [19, -3.8],
  [36, -4.6],
  [57, -4.8],
  [69, 8],
  [89, -9],
  [111, 20],
  [146, 4],
  [172, 4],
  [195, -9],
]) {
  prop('city_crates', x, 0, z);
  prop('city_trash_bags', x + 1.3, 0, z);
}
// Kąt palacza i linka z praniem w prześwicie nad łącznikiem.
prop('bw_waiting_seats', 4, -0.01, -3.4);
block(5.85, 0.48, -3.4, 0.14, 0.96, 0.14);
block(5.85, 0.99, -3.4, 0.4, 0.08, 0.4);
for (const x of [24, 34]) block(x, 2.1, -4.8, 0.14, 4.2, 0.14);
block(29, 4.11, -4.8, 10, 0.045, 0.045);
for (const [i, x] of [26, 27.2, 29.4, 31.1].entries())
  block(x, 3.68, -4.8, 0.78, 0.84, 0.045, i % 2 ? 'fabric' : 'concrete', {
    rotation: v(0.06, 0, 0),
  });
// Krzesło do przerwy i popielniczka na przykręconej do ściany półce.
block(5, 0.24, -3.6, 0.45, 0.48, 0.45);
block(5, 0.5, -3.6, 0.66, 0.08, 0.65);
block(5, 0.84, -3.9, 0.66, 0.64, 0.08);
block(5, 1, -4.62, 1.4, 0.12, 0.8);
block(5.32, 1.12, -4.58, 0.22, 0.12, 0.22, 'steel_grating');
// Sklepy pod wspólnym okapem, z wejściami zwróconymi ku osi pasażu.
for (const side of [-1, 1]) {
  const yaw = side > 0 ? Math.PI : 0;
  for (const [i, x] of [179, 187, 197].entries()) {
    const z = side * 12.8,
      face = z - side * 0.68;
    block(x, 1.8, z, 6.4, 3.6, 1.3, 'facade');
    block(x, 3.65, z - side * 0.6, 6.7, 0.26, 2.6);
    prop('city_shutter', x, 0, face, yaw);
    prop('city_awning', x, 2.94, face, yaw, 1.28);
    prop('city_ad_screen', x + 2.4, 0, face, yaw);
    const textures =
      side > 0
        ? ['ramen', 'metro', 'repair']
        : ['targ_sign_czesci', 'pharmacy', 'kebab'];
    sign(
      'neon',
      textures[i],
      x,
      3.65,
      z - side * 1.92,
      3.25,
      0.74,
      i === 1 ? green : amber,
      yaw,
    );
    light(x, 3.1, side * 8, i === 1 ? green : amber);
    if (i !== 1) {
      prop('bw_waiting_seats', x, 0, side * 8.5, yaw);
      block(x + 2, 0.46, side * 8.5, 0.52, 0.92, 0.52);
      block(x + 2, 0.94, side * 8.5, 0.58, 0.08, 0.58);
    }
  }
  sign(
    'holo',
    'holo_implant',
    side > 0 ? 200 : 191,
    5.9,
    side * 14.93,
    3.8,
    1.65,
    violet,
    yaw,
  );
}
for (const [x, z] of [
  [11.5, 1.8],
  [33, -2.4],
  [55, 2.5],
  [67, -4.4],
  [79, 4.9],
  [89, 7],
  [106, 18],
  [135, -16.5],
  [150, -2.5],
  [169, -2.5],
])
  if (x === 11.5) light(x, 2.85, z, '#ffd3a0', 5);
  else light(x, x >= 150 ? 3.1 : 3.6, z, x % 2 ? white : blue);
block(199, -0.06, 0, 2.5, 0.12, 2.5, 'steel_grating');
level.decals.push({
  surface: 'floor',
  texture: 'manhole',
  position: v(199, 0.014),
  size: { w: 1.8, h: 1.8 },
  yaw: 0,
});
block(199.25, 0.85, 2.2, 0.45, 1.7, 2.1);
prop('city_sign_box', 199, 0.4, 2.2, -Math.PI / 2);
sign('neon', 'repair', 198.73, 1.88, 2.2, 1.68, 0.52, green, -Math.PI / 2);
block(199, 1.87, 2.2, 0.48, 0.65, 1.84);
light(197.5, 2.7, 2.2, white);
level.terminalMessage = {
  position: v(198.72, 0.98, 2.2),
  text: 'Dziękujemy za materiał.',
};
const waves = [];
const output = new Map();
const write = (path, data) => output.set(path, data);
function encounter(key, wave, x, spawns, groups, extra = {}) {
  level.encounters.push({
    id: key,
    wave,
    zone: zone(x, 8),
    spawnPoints: spawns.map(([x, z]) => ({
      x,
      z,
      ...(extra.spawnHeightM ? { y: extra.spawnHeightM } : {}),
    })),
    ...extra,
  });
  write('src/data/waves/' + wave + '.json', {
    id: wave,
    maxAlive: Math.min(
      4,
      groups.reduce((n, [, c]) => n + c, 0),
    ),
    firstBreakS: 0,
    breakS: 0,
    minSpawnDistance: 2,
    spawnPoints: spawns.map(([x, z]) => ({ x, z })),
    waves: [
      {
        spawnIntervalS: 0.55,
        groups: groups.map(([enemy, count]) => ({ enemy, count })),
      },
    ],
  });
}
encounter(
  'patrol',
  'm11Patrol',
  31,
  [
    [51, -3],
    [54, 3],
  ],
  [
    ['drone', 1],
    ['gunner', 1],
  ],
);
encounter('agregaty', 'm11Guard', 70, [[84, -3]], [['gunner', 2]]);
encounter('gzyms', 'm11Lookout', 74, [[85, 8]], [['sniper', 1]], {
  spawnHeightM: 2.5,
});
function raid(key, wave, at, spawns, groups, extra = {}) {
  encounter(key, wave, 120, spawns, groups, {
    reinforcementFor: 'transmisja:' + waves.length,
    ...extra,
  });
  waves.push({ atProgress: at, wave });
}
raid('zwiad', 'm11Scout', 0, [[108, -10]], [['drone', 4]], { saboteurs: 2 });
raid(
  'zachod',
  'm11HackWest',
  0.1,
  [
    [103, 5],
    [104, -3],
  ],
  [['hacker', 2]],
  { saboteurs: 2 },
);
raid(
  'ostrzel',
  'm11Snipers',
  0.35,
  [
    [108, 28],
    [112, 28],
    [128, 28],
    [132, 28],
  ],
  [['sniper', 4]],
  { spawnHeightM: 2.5 },
);
raid(
  'dwa-wezly',
  'm11HackPair',
  0.35,
  [
    [101, -3],
    [139, -3],
  ],
  [['hacker', 2]],
  { saboteurs: 2 },
);
raid(
  'desant',
  'm11Assault',
  0.7,
  [
    [136, -14],
    [134, -11],
  ],
  [
    ['gunner', 1],
    ['assaulter', 1],
    ['drone', 2],
  ],
  { saboteurs: 2 },
);
encounter(
  'poscig',
  'm11Pursuit',
  149,
  [
    [170, -3],
    [172, 3],
  ],
  [
    ['assaulter', 2],
    ['drone', 1],
  ],
  { after: { kind: 'objective', id: 'transmisja' } },
);
level.gates.push({
  id: 'drzwi-serwisowe',
  after: { kind: 'objective', id: 'transmisja' },
  block: { position: v(145, 2), size: v(0.4, 4, 12), material: 'metal' },
});
for (const [key, x, p] of [
  ['start', 3],
  ['przed-masztem', 94],
  ['pasmo-35', 117, 0.35],
  ['pasmo-70', 117, 0.7],
  ['przed-placem', 174],
]) {
  level.checkpoints.push({
    id: key,
    position: v(x),
    yawDeg: -90,
    zone: p ? zone(120, 50, 50) : zone(x, 4),
    ...(p
      ? { uplinkCheckpoint: { objective: 'transmisja', progress: p } }
      : {}),
    ...(x === 174 ? { after: { kind: 'objective', id: 'transmisja' } } : {}),
  });
}
{
  const F = finisher(level);
  // Attyki z gładkiej blachy ciągnęły się po 50 m; tynk i płyty dzielą je na dzielnice dachu.
  F.repaint(0, 60, { metal: 'run1_wall_sheet' }, (b) => b.size.y === 2.8);
  F.repaint(60, 146, { metal: 'concrete_raw_cast' }, (b) => b.size.y === 2.8);
  F.repaint(146, 205, { metal: 'run31_concrete' }, (b) => b.size.y === 2.8);
  const side = (s, face) => ({ axis: 'x', face: s * face, into: -s });
  const ROOF = [
    'city_roof_hvac_unit',
    'met_switchgear',
    'city_generator',
    'roof_chimney_stack',
    'city_crates',
    'trm_control_cabinet',
  ];
  const LINK = [
    'city_vending',
    'met_bench_station',
    'city_dumpster',
    'met_switchgear',
    'city_trash_bags',
  ];
  const SHOP = [
    'city_vending',
    'met_kiosk_shutter',
    'met_booth_table',
    'city_stall',
    'city_trash_bags',
    'met_stall_parts',
  ];
  for (const [x, z] of [
    [27, -4.6],
    [39, 4.6],
    [52, -4.6],
    [66, 8.5],
    [80, -8.8],
    [90, 8.5],
    [99, -9],
    [107, 20],
    [115, -13],
    [128, -19],
    [131, 11],
    [141, 13],
    [141, -9],
    [180, 8],
    [184, -10],
    [196, 9],
  ])
    F.post(x, z, {
      yaw: z < 0 ? 0 : Math.PI,
      color: x > 170 ? '#ffd3a0' : '#ffe6c4',
    });
  for (const s of [-1, 1]) {
    const flip = (l) => (s < 0 ? l : [...l].reverse());
    F.row(side(s, 5.7), 21, 59, flip(LINK), { aisle: 2.2, space: 2.4 });
    F.row(side(s, 10.7), 61, 94, flip(ROOF), { aisle: 2.2, space: 2 });
    F.row(side(s, 24.7), 97, 143, flip(ROOF), { aisle: 2.4, space: 3 });
    F.row(side(s, 13.7), 176, 203, flip(SHOP), { aisle: 2.2, space: 1.6 });
    F.row(
      { axis: 'z', face: 95.4, into: 1 },
      s < 0 ? -20 : 12,
      s < 0 ? -12 : 20,
      ROOF,
      { aisle: 2.2, space: 2 },
    );
    F.row(
      { axis: 'z', face: 144.6, into: -1 },
      s < 0 ? -20 : 8,
      s < 0 ? -8 : 20,
      ROOF,
      { aisle: 2.2, space: 2 },
    );
  }
  for (const [m, x, z, yaw, scale] of [
    ['roof_skylight', 104, -15, 0],
    ['roof_skylight', 134, -14, 0],
    ['roof_skylight', 108, 14, 0],
    ['city_satellite_cluster', 111, -18.5, 0.6],
    ['city_satellite_cluster', 135, 17, -0.8],
    ['city_roof_water_tank', 101, 18.5, 0],
    ['city_smog_scrubber', 138, -20, 0],
    ['met_crate_seat', 126, 14.5, 0.4],
    ['met_fire_barrel', 127.4, 15.3, 0],
    ['met_field_cot', 125.5, 17, 0.2],
    ['roof_skylight', 78, -5, 0],
    ['city_satellite_cluster', 88, -6, 0.3],
    ['met_booth_table', 186, -6, 0.2],
    ['met_booth_table', 193, 6, -0.3],
    ['city_kiosk', 197, -4, 1.2],
  ])
    F.drop(m, x, z, { yaw, scale });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    3,
    94,
    [
      'brk_pipe_wall',
      'blk_noticeboard',
      'met_cable_bundle_wall',
      'mtr_citylight',
      'blk_cable_tray',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.hug(
    146,
    203,
    [
      'brk_pipe_wall',
      'blk_noticeboard',
      'met_cable_bundle_wall',
      'mtr_citylight',
      'blk_cable_tray',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.faces(
    20,
    204,
    [
      'brk_pipe_wall',
      'met_cable_bundle_wall',
      'blk_noticeboard',
      'blk_cable_tray',
    ],
    ['mtr_ad_helixa', 'mtr_ad_puls', 'mtr_ad_ramen', 'mtr_ad_nereida'],
  );
  // Dach nadajnika był pustym placem.
  F.scatter(
    97,
    143,
    -23,
    23,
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
    { step: 9, lane: 1.8 },
  );
  F.scatter(
    177,
    202,
    -12,
    12,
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
    { step: 9, lane: 1.8 },
  );
  F.gain(0, 204, 1.4);
  F.heal();
  console.log(F.count, F.skipped.join('; '));
}
write('src/data/levels/' + id + '.json', level);
const source = readFileSync('docs/fabula/misje/misja-11-nadajnik.md', 'utf8')
  .split('## Dialogi')[1]
  .split('## Nagrody')[0];
const lines = (heading) =>
  source
    .split(heading)[1]
    .split('### ')[0]
    .split(/\r?\n/)
    .flatMap((line) => {
      const m = line.match(/^\*\*(\p{L}+)(?: \([^)]*\))?:\*\* (.+)$/u);
      return m ? [{ speaker: m[1].toLowerCase(), text: m[2] }] : [];
    });
const b = lines('### Odprawa'),
  r = lines('### W trakcie'),
  d = lines('### Po misji');
const msg = (trigger, lines, priority = 'tactical') => ({
  trigger,
  lines,
  priority,
});
write('src/data/missions/' + id + '.json', {
  id,
  number: 11,
  act: 2,
  title: 'Nadajnik',
  sectorId: 'bulwar',
  level: id,
  requires: ['m10-archiwum'],
  layers: 7,
  summary:
    'Prześlij dowody Iskry na ekrany Bulwaru. Na dachu starego targu trzy węzły masztu trzymają otwarte pasmo.',
  enemies: ['drone', 'hacker', 'sniper', 'gunner', 'assaulter'],
  fixedNodes: [
    {
      layer: 7,
      type: 'combat',
      roomId: 'combatSubstation',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives: [
    {
      id: 'bufor',
      label: 'Obejdź bufor reklamowy',
      kind: 'interact',
      optional: true,
      position: positions.bufor,
      holdS: 2,
      unlockAfter: [],
    },
    {
      id: 'transmisja',
      label: 'Uruchom nadajnik',
      kind: 'uplink',
      position: positions.transmisja,
      nodes,
      holdS: 2,
      durationS: 210,
      graceS: 20,
      bufferObjective: 'bufor',
      bufferBonusS: 15,
      failAllDownS: 20,
      repairHoldS: 2,
      checkpoints: [0.35, 0.7],
      waves,
      unlockAfter: [],
    },
    {
      id: 'zejscie-kanal',
      label: 'Zejdź do kanału',
      kind: 'exit',
      position: positions['zejscie-kanal'],
      holdS: 2,
      unlockAfter: ['transmisja'],
    },
  ],
  bonuses: [
    {
      id: 'obejscie',
      kind: 'objectiveDone',
      label: 'Obejście bufora',
      objective: 'bufor',
      until: 'transmisja',
      reward: { data: 20 },
    },
    {
      id: 'stabilnosc',
      kind: 'uplinkStable',
      label: 'Utrzymaj dwa czynne węzły',
      objective: 'transmisja',
      maxDown: 1,
      reward: { data: 10 },
    },
  ],
  briefing: [b[0], b[1], b[4]],
  debrief: d.slice(0, 6),
  radio: [
    msg('runStart', [b[2], b[3]], 'story'),
    msg('enterSection:klatka', r.slice(0, 2)),
    msg('enterSection:lacznik', [r[2]]),
    msg('encounter:patrol:done', b.slice(5, 8), 'story'),
    msg('enterSection:zaplecze', b.slice(8, 10), 'story'),
    msg('encounter:agregaty:done', b.slice(10), 'story'),
    msg('enterSection:maszt', [r[3]]),
    msg('uplink:*:down', [r[4]]),
    msg('objective:transmisja:started', r.slice(5, 7)),
    msg('objective:transmisja:progress:35', r.slice(7, 9)),
    msg('objective:transmisja:progress:70', r.slice(9, 12)),
    msg('objective:transmisja:done', r.slice(12, 14)),
    msg('enterSection:plac', r.slice(14)),
  ],
  hints: [
    {
      id: 'naprawa',
      trigger: 'uplink:*:down',
      text: 'Przytrzymaj [E] — napraw węzeł',
    },
  ],
  rewards: { firstClear: { data: 105 } },
});
for (const [path, data] of output) {
  if (LEVEL_ONLY && !path.includes('/levels/')) continue;
  const json = await format(JSON.stringify(data), { parser: 'json' });
  if (
    !existsSync(path) ||
    readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== json
  )
    writeFileSync(path, json);
}
console.log(
  `M11: ${level.sections.length} sekcji, ${level.blocks.length} bloków, ${level.lights.length} świateł, ${level.encounters.length} spotkań, ${waves.length} fal transmisji.`,
);
