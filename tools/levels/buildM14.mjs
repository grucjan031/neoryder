import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { LEVEL_ONLY } from './_dress.mjs';
import { envelope, planOf } from './_envelope.mjs';
import { finisher } from './_finish.mjs';

const id = 'm14-palacz';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const box = (x, length, width) => ({
  kind: 'box',
  position: v(x, 3),
  size: v(length, 14, width),
});
const rooms = [
  ['kanal', 'Kanał odpływowy', 0, 16, 10, 4],
  ['uliczka', 'Uliczka pod mostem', 16, 40, 16, 6],
  ['przepompownia', 'Przepompownia Niecka 3', 40, 72, 28, 8],
  ['lacznik', 'Łącznik kolektorów', 72, 96, 10, 6],
  ['nastawnia', 'Nastawnia i plac kontenerowy', 96, 128, 22, 8],
  ['wezel', 'Rozjazd pod suwnicą nr 4', 128, 168, 32, 10],
  ['odwrot', 'Zejście na Kamienną', 168, 192, 14, 6],
];
const level = {
  id,
  name: 'Niecka i bocznice Hut',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'culvertDrizzle',
  staticBatching: true,
  ambience: [
    { kind: 'drip', position: { x: 8, y: 2, z: -1 }, radiusM: 18 },
    { kind: 'water', position: { x: 56, y: 1, z: 3 }, radiusM: 22 },
    { kind: 'radio', position: { x: 145, y: 2, z: 1 }, radiusM: 23 },
  ],
  playerSpawn: v(3),
  spawnPoints: [v(23, 0, 4)],
  maxAlive: 10,
  blocks: [],
  lights: [],
  decor: [],
  signs: [],
  decals: [],
  sections: [],
  gates: [],
  encounters: [],
  checkpoints: [],
  ambientFx: [],
  rainShelters: [],
};
const bounds = JSON.parse(
  readFileSync('src/data/render/mapModelBounds.json', 'utf8'),
);
const block = (x, y, z, w, h, d, material, extra = {}) =>
  level.blocks.push({
    position: v(x, y, z),
    size: v(w, h, d),
    material,
    ...extra,
  });
function prop(model, x, z, scale = 1) {
  const { min, max } = bounds[model];
  // Modele bloków zachowują skalę GLB. Skalowana dekoracja dostaje osobny kolider z tych samych granic.
  if (scale !== 1) level.decor.push({ model, position: v(x, 0, z), scale });
  block(
    x + ((min[0] + max[0]) * scale) / 2,
    ((min[1] + max[1]) * scale) / 2,
    z + ((min[2] + max[2]) * scale) / 2,
    ...max.map((n, i) => (n - min[i]) * scale),
    'metal',
    scale === 1 ? { model, instance: true } : { visible: false },
  );
}
const decal = (texture, x, z, w, h) =>
  level.decals.push({
    texture,
    position: v(x, 0.015, z),
    size: { w, h },
    yaw: 0,
    surface: 'floor',
  });
const colors = {
  amber: '#ffc082',
  violet: '#ad8dee',
  blue: '#7595ff',
  white: '#ffe6c4',
};
const floorByRoom = {
  uliczka: 'targ_wet_pavers',
  przepompownia: 'quay_concrete',
  lacznik: 'tread_plate',
  odwrot: 'highway_asphalt_worn',
};
function wallDecal(texture, position, w, h, yaw, extra = {}) {
  level.decals.push({
    texture,
    position,
    size: { w, h },
    yaw,
    surface: 'wall',
    ...extra,
  });
}
// Szablony zakładowe na ścianach równoległych do torów. Każdy ciąg farby to jeden pasek.
const stencilLetters = {
  ' ': ['000', '000', '000', '000', '000'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  W: ['10001', '10001', '10101', '10101', '01010'],
  O: ['111', '101', '101', '101', '111'],
  D: ['110', '101', '101', '101', '110'],
  A: ['010', '101', '111', '101', '101'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  X: ['101', '101', '010', '101', '101'],
  N: ['1001', '1101', '1101', '1011', '1001'],
};
function stencil(text, x, y, z, pixel, normal) {
  const width = [...text].reduce(
    (w, c) => w + stencilLetters[c][0].length + 1,
    -1,
  );
  let cursor = -width / 2;
  for (const c of text) {
    const rows = stencilLetters[c];
    for (const [i, row] of rows.entries())
      for (const run of row.matchAll(/1+/g)) {
        const length = run[0].length;
        block(
          x + normal * (cursor + run.index + length / 2) * pixel,
          y + (2 - i) * pixel,
          z,
          length * pixel,
          pixel,
          0.025,
          'hivis',
        );
      }
    cursor += rows[0].length + 1;
  }
}
const wayfinding = [
  'floor_l0',
  'targ_sign_brama',
  'targ_sign_dostawy',
  'floor_l1',
  'stn_sign_kontrola',
  'stn_sign_peron2',
  'targ_sign_brama',
];
for (const [i, [key, name, a, b, width, n]] of rooms.entries()) {
  const r = width / 2,
    mid = (a + b) / 2,
    len = b - a;
  level.sections.push({ id: key, name, zone: box(mid, len, width) });
  if (key === 'kanal') {
    // Ciemna tafla bez reliefu: materiał glass ma szorstkość 0,8 w tym motywie.
    block(mid, -0.52, 0, len, 0.96, 3, 'canal_water');
    block(mid, -0.02, 0, len, 0.04, 3, 'glass');
    for (const side of [-1, 1]) {
      block(mid, -0.5, side * 1.7, len, 1, 0.4, 'steel_grating');
      block(mid, -0.5, side * 3.45, len, 1, 3.1, 'quay_concrete');
    }
  } else if (key === 'nastawnia' || key === 'wezel') {
    const edge = key === 'nastawnia' ? 3.7 : 5;
    block(mid, -0.5, 0, len, 1, 2 * edge, 'rail_ballast');
    for (let x = a + 2; x < b; x += 4)
      for (const side of [-1, 1]) {
        block(x, -0.5, side * (edge + 0.08), 4, 1, 0.16, 'hazard_stripes_worn');
        const depth = r - edge - 0.16,
          z = side * (r - depth / 2);
        block(x - 0.025, -0.5, z, 3.95, 1, depth, 'quay_concrete');
        block(x + 1.975, -0.5, z, 0.05, 1, depth, 'rail_ballast');
      }
  } else block(mid, -0.5, 0, len, 1, width, floorByRoom[key]);
  for (const side of [-1, 1]) {
    block(
      mid,
      1.5,
      side * (r + 0.15),
      len,
      3,
      0.3,
      key === 'kanal'
        ? 'canal_stone_wall'
        : key === 'uliczka' || key === 'przepompownia'
          ? 'flood_brick_algae'
          : 'concrete_raw_cast',
    );
    block(
      mid,
      4.5,
      side * (r + 0.15),
      len,
      3,
      0.3,
      key === 'przepompownia' ? 'flood_brick_algae' : 'concrete_raw_cast',
    );
    for (let x = a + 1.5; x < b; x += 3.2) {
      block(x, 3, side * (r - 0.06), 0.17, 6, 0.12, 'trim');
      block(x, 2.3, side * (r - 0.22), 0.28, 0.38, 0.32, 'metal');
      // Co druga rura: między nimi mieszczą się rekwizyty odcinka.
      const shutter = side < 0 && Math.abs(x - 28) < 2;
      if (!shutter && Math.round((x - a - 1.5) / 3.2) % 3 === 0)
        level.decor.push({
          model: 'city_pipe_run',
          position: v(x, 0, side * (r - 0.3)),
          scale: 0.48,
          yaw: side < 0 ? 0 : Math.PI,
        });
      level.decor.push({
        model: 'city_vent_grate',
        position: v(x + 0.45, 0, side * (r - 1)),
        scale: 0.62,
      });
      if (key === 'odwrot' && x < 178)
        decal('floor_lane_line', x, side * 2.7, 1.8, 0.14);
      // Cała naklejka musi mieścić się na licu odcinka ściany.
      const streakWidth = 0.85 + (Math.floor(x) % 3) * 0.35;
      wallDecal(
        'leak_streak',
        v(Math.min(x + 0.4, b - streakWidth / 2), 1.3, side * (r - 0.018)),
        streakWidth,
        2.3,
        side < 0 ? 0 : Math.PI,
        { opacity: 0.52 },
      );
    }
    for (const y of [1.9, 2.3, 4.2])
      block(mid, y, side * (r - 0.24), len, 0.14, 0.15, 'metal');
    level.signs.push({
      kind: 'neon',
      texture: side < 0 ? 'arrow' : wayfinding[i],
      position: v(mid, 2.75, side * (r - 0.02)),
      size: { w: 2, h: 0.46 },
      yaw: side < 0 ? 0 : Math.PI,
      tint: colors[i === 4 ? 'violet' : 'amber'],
    });
    if (i && rooms[i - 1][4] !== width) {
      const prev = rooms[i - 1][4] / 2;
      block(
        a,
        3,
        (side * (r + prev)) / 2,
        0.3,
        6,
        Math.abs(r - prev),
        'concrete_raw_cast',
      );
    }
  }
  for (let j = 0; j < n; j++) {
    const craneLamp = key === 'wezel' && j >= 1 && j <= 4;
    const viaductLamp = key === 'wezel' && j >= 5 && j % 2 === 0;
    const bridgeLamp = key === 'wezel' && j === 9;
    const x = craneLamp
        ? 140.68
        : bridgeLamp
          ? 158.2
          : a + 3 + ((len - 6) * (j + 0.5)) / n,
      side = j % 2 ? 1 : -1;
    const z = craneLamp
      ? [-8.7, -2.9, 2.9, 8.7][j - 1]
      : bridgeLamp
        ? 4.2
        : key === 'wezel'
          ? viaductLamp
            ? -12.8
            : side * 8
          : key === 'nastawnia' && side < 0
            ? -2
            : key === 'przepompownia' && side < 0
              ? -2
              : side * (key === 'kanal' ? 2.75 : r - 3.5);
    const color = bridgeLamp
      ? 'amber'
      : key === 'wezel' && j < 5
        ? 'white'
        : j % 2
          ? 'white'
          : ['blue', 'amber', 'amber', 'amber', 'violet', 'blue', 'amber'][i];
    const y = bridgeLamp
      ? 3.2
      : viaductLamp
        ? 8.57
        : key === 'wezel'
          ? 6.1
          : key === 'kanal'
            ? 4.9
            : 3.6;
    if (craneLamp) block(x, y + 0.88, z, 0.12, 1.55, 0.12, 'metal');
    else if (viaductLamp) block(x, y + 0.22, z, 0.12, 0.22, 0.12, 'metal');
    else if (!bridgeLamp)
      block(
        x,
        y + 0.21,
        (side * r + z) / 2,
        0.12,
        0.12,
        r - Math.abs(z),
        'metal',
      );
    block(
      x,
      y + 0.16,
      z,
      craneLamp ? 0.84 : 1.1,
      craneLamp ? 0.3 : 0.21,
      craneLamp ? 0.72 : 0.22,
      'trim',
    );
    block(
      x,
      y + 0.015,
      z,
      craneLamp ? 0.68 : 1,
      0.07,
      craneLamp ? 0.58 : 0.08,
      color === 'white'
        ? key === 'kanal'
          ? 'light_panel'
          : 'light_white'
        : 'neon_' + color,
    );
    level.lights.push({
      position: v(x, y - 0.12, z),
      color: colors[color],
      intensity:
        key === 'kanal'
          ? 9
          : craneLamp
            ? 40
            : bridgeLamp
              ? 3
              : color === 'white'
                ? 34
                : 18,
      range: key === 'kanal' ? 9 : craneLamp ? 22 : color === 'white' ? 16 : 12,
      groundGlow: false,
    });
  }
  for (let x = a + 2; x < b - 1; x += 4.7) {
    for (const side of [-1, 1]) {
      const z =
        side * (key === 'kanal' ? 3.65 : r - 2.1 - (Math.floor(x) % 3) * 0.5);
      decal(
        key === 'uliczka' && side < 0
          ? 'crack_floor'
          : Math.floor(x) % 2
            ? 'puddle1'
            : 'puddle2',
        x,
        z,
        2.2,
        1.2,
      );
    }
  }
}
block(0, 3, 0, 0.4, 6, 10, 'concrete');
block(192, 3, 0, 0.4, 6, 14, 'concrete');
function roof(a, b, width, h) {
  block((a + b) / 2, h + 0.15, 0, b - a, 0.3, width, 'concrete_raw_cast', {
    ceiling: true,
  });
  level.rainShelters.push({
    position: v((a + b) / 2, h / 2),
    size: v(b - a, h, width),
  });
}
roof(0, 11, 10, 6);
roof(23, 31, 16, 7);
roof(72, 96, 10, 6);
roof(96, 106, 22, 6);
roof(183, 192, 14, 6);
for (const side of [-1, 1]) {
  wallDecal(
    'leak_streak',
    v(8, 1.08, side * 4.974),
    15.8,
    0.16,
    side < 0 ? 0 : Math.PI,
    { tint: '#8e9b79' },
  );
}
for (const [x, side, label] of [
  [9, -1, 'WODA MAX'],
  [12, 1, 'N3'],
]) {
  block(x, 1.57, side * 4.85, label.length * 0.52, 0.68, 0.3, 'trim');
  stencil(label, x, 1.57, side * 4.69, 0.1, -side);
}
for (const x of [1, 4, 7, 10]) block(x, 5.8, 0, 0.36, 0.4, 10, 'steel_grating');
for (const [x, z, w, d] of [
  [21, -2, 2.8, 1.9],
  [29, 1.4, 3.2, 2.2],
  [37, -1.2, 2.7, 1.6],
])
  block(x, 0.006, z, w, 0.012, d, 'asphalt');
prop('city_shutter', 28, -7.75);
level.decals.push({
  surface: 'wall',
  texture: 'graffiti_tag2',
  position: v(49, 1.4, -13.98),
  size: { w: 3, h: 1.2 },
  yaw: 0,
  opacity: 0.7,
});
block(28, 1, -7.43, 0.14, 0.16, 0.08, 'metal');
prop('dock_pump_house', 64, -10, 0.38);
block(54, 3.35, -7.7, 7, 6.7, 6.4, 'flood_brick_algae');
block(54, 6.76, -7.7, 7.4, 0.18, 6.8, 'roof_tar');
block(55.2, 8.6, -9.2, 1.05, 3.6, 1.05, 'flood_brick_algae');
block(55.2, 10.4, -9.2, 1.22, 0.18, 1.22, 'rust');
// Dwa okna na zachodniej fasadzie i dwa na ścianie od placu.
for (const [x, z, west] of [
  [50.46, -9.65, true],
  [50.46, -7.95, true],
  [52, -4.46, false],
  [55.7, -4.46, false],
]) {
  const pane = (offset, y, across, width, height, depth, material) =>
    west
      ? block(x - offset, y, z + across, depth, height, width, material)
      : block(x + across, y, z + offset, width, height, depth, material);
  pane(0, 3.6, 0, 1.46, 2.55, 0.12, 'trim');
  for (const across of [-0.32, 0.32])
    pane(0.08, 3.6, across, 0.55, 2.28, 0.05, 'neon_amber');
  pane(0.12, 3.74, 0, 1.35, 0.1, 0.05, 'metal');
}
block(50.44, 1.42, -5.93, 0.13, 2.84, 2.4, 'corrugated');
block(50.42, 3.24, -5.93, 0.2, 0.68, 2.55, 'trim');
function warmLamp(x, y, z, intensity, range) {
  block(x, y + 0.25, z, 0.65, 0.2, 0.4, 'trim');
  block(x, y + 0.12, z, 0.54, 0.06, 0.32, 'neon_amber');
  level.lights.push({
    position: v(x, y, z),
    color: colors.amber,
    intensity,
    range,
    groundGlow: false,
  });
}
block(49.36, 4.7, -5.93, 2.3, 0.12, 0.12, 'metal');
warmLamp(48.18, 4.44, -5.93, 9, 9);
block(55.1, 1.3, 1.7, 0.17, 2.6, 0.17, 'metal');
for (const x of [43, 53, 64]) {
  level.decor.push({ model: 'city_vent_grate', position: v(x, 0, -4) });
  level.ambientFx.push({ kind: 'steam', position: v(x, 0.08, -4), rate: 0.6 });
  block(x, 0.75, 10.5, 6, 1.5, 1.05, 'power_quay_floor');
  level.decor.push({
    model: 'fus_wall_pipe_manifold',
    position: v(x - 1.52, 0, 9.93),
    scale: 0.55,
    yaw: Math.PI,
  });
  decal('res_drain_stain', x, -4, 1.8, 1.35);
  decal('manhole', x + 1.7, 7.6, 0.85, 0.85);
  // Obręcz pokrętła na licu kolektora, otwarta w środku.
  for (let k = 0; k < 8; k++) {
    const angle = (k * Math.PI) / 4;
    block(
      x + 0.21 * Math.cos(angle),
      0.97 + 0.21 * Math.sin(angle),
      9.94,
      0.055,
      0.18,
      0.075,
      'neon_green',
      { rotation: v(0, 0, angle) },
    );
  }
  block(x, 0.52, 12, 6, 1.04, 0.86, 'metal');
}
for (const [x, z, w, d] of [
  [44, 0.8, 3.3, 1.3],
  [51, -2, 4, 1.65],
  [58, -4.2, 2.7, 1.4],
  [67, 1.3, 4.8, 1.8],
]) {
  decal('puddle2', x, z, w, d);
  decal('crack_floor', x + 1.2, z + 0.6, 1.8, 0.9);
}
// Brama serwisowa zostawia prześwit przed pierwszym stopniem kładki.
for (const z of [2, 6]) block(46, 1.05, z, 0.14, 2.1, 0.14, 'metal');
block(46, 2.16, 4, 0.16, 0.12, 4.2, 'trim');
function stairs(x, z, count) {
  for (let i = 0; i < count; i++) {
    const h = (i + 1) * 0.24;
    block(x + (i + 0.5) * 0.6, h / 2, z, 0.6, h, 2.4, 'steel_grating', {
      walkable: true,
    });
  }
}
stairs(48, 4, 10);
block(57, 2.28, 4, 6, 0.24, 2.4, 'steel_grating', { walkable: true });
for (const x of [55, 59]) block(x, 1.08, 4, 0.28, 2.16, 0.28, 'metal');
level.terminalMessage = {
  position: v(50.306, 3.24, -5.93),
  text: 'PRZEPOMPOWNIA NIECKA 3',
};
for (const x of [22, 30, 36, 101, 109, 117, 124, 173, 181])
  prop('bw_targ_crate_stack', x, (x % 3 === 0 ? -1 : 1) * 3.6);
for (const [j, c] of ['olive', 'navy', 'ochre', 'graphite'].entries()) {
  const x = 138 + (j % 2) * 17,
    z = j < 2 ? -7 : 7,
    face = z - Math.sign(z) * 1.25;
  prop('port_container_20_' + c, x, z);
  const skin = [
    'container_olive',
    'maglev_body_panel',
    'container_ochre',
    'crane_paint',
  ][j];
  for (const dz of [-0.57, 0.57]) {
    block(x - 3.045, 1.35, z + dz, 0.04, 2.25, 1.08, skin);
    block(x - 3.08, 1.31, z + dz, 0.05, 2.1, 0.055, 'metal');
  }
  // Zamknięte czoło: szeroki panel i trzy przetłoczenia w kolorze poszycia.
  block(x + 3.045, 1.35, z, 0.05, 2.25, 2.32, skin);
  for (const dz of [-0.7, 0, 0.7])
    block(x + 3.08, 1.33, z + dz, 0.07, 2.17, 0.08, skin);
  decal('oil_stain', x - 3.62, z, 1.35, 0.85);
  for (const side of [-1, 1]) {
    block(x, 1.35, z + side * 1.225, 5.91, 2.25, 0.035, skin);
    for (let rib = -2.7; rib < 3; rib += 0.45)
      block(x + rib, 1.33, z + side * 1.25, 0.07, 2.17, 0.07, skin);
  }
  wallDecal(
    'label_stencil',
    v(x - 1.2, 1.7, face - Math.sign(z) * 0.05),
    1.52,
    0.46,
    z < 0 ? 0 : Math.PI,
    { textureFolder: 'labels' },
  );
  wallDecal(
    'label_warning',
    v(x + 2.1, 1.15, face - Math.sign(z) * 0.05),
    0.45,
    0.55,
    z < 0 ? 0 : Math.PI,
    { textureFolder: 'labels' },
  );
  stencil(
    String(j + 1),
    x + 0.6,
    1.74,
    face - Math.sign(z) * 0.065,
    0.14,
    -Math.sign(z),
  );
}
// Wysięgnik spod wiaduktu nad przejściem po stronie z ujemnym Z.
block(147.5, 7.84, -11.7, 0.14, 2.12, 0.14, 'metal');
block(147.5, 6.84, -11.1, 0.14, 0.18, 1.3, 'metal');
warmLamp(147.5, 6.57, -10.5, 9, 15);
prop('rail_control_tower', 116, -7.8, 0.64);
// Pas okien kabiny na elewacjach widocznych od wjazdu i torów.
for (const u of [-1.24, 0, 1.24]) {
  block(114.06, 7.42, -7.8 + u, 0.05, 1.36, 1.08, 'light_panel');
  block(116 + u, 7.42, -5.86, 1.08, 1.36, 0.05, 'light_panel');
}
for (const y of [6.62, 8.22]) block(116, y, -7.8, 4.03, 0.12, 4.03, 'trim');
// Fragment uszkodzonego napisu „N ST” na tablicy przy galerii.
block(113.28, 4.6, -7.8, 1.9, 0.89, 3.15, 'trim');
for (const [dz, dy, h, d, angle] of [
  [-1.16, 0, 0.6, 0.065, 0],
  [-0.8, 0, 0.6, 0.065, 0],
  [-0.98, 0, 0.68, 0.065, -0.54],
  [0.05, 0.28, 0.065, 0.45, 0],
  [-0.15, 0.14, 0.28, 0.065, 0],
  [0.05, 0, 0.065, 0.45, 0],
  [0.25, -0.14, 0.28, 0.065, 0],
  [0.05, -0.28, 0.065, 0.45, 0],
  [0.8, 0.28, 0.065, 0.52, 0],
  [0.8, 0, 0.58, 0.065, 0],
])
  block(112.3, 4.6 + dy, -7.8 + dz, 0.05, h, d, 'neon_violet', {
    rotation: v(angle),
  });
for (const [x, z] of [
  [105, 4.5],
  [124, -4.5],
]) {
  block(x, 1.25, z, 0.14, 2.5, 0.14, 'metal');
  block(x, 2.65, z, 0.32, 0.75, 0.42, 'trim');
  block(x - 0.18, 2.78, z, 0.08, 0.19, 0.2, 'neon_amber');
  block(x + 1.05, 0.65, z, 0.8, 1.3, 0.65, 'machine');
}
// Szafy napędów rozjazdowych dzielą lukę między dwiema parami kontenerów.
for (const z of [-5.5, 5.5]) {
  block(146.5, 0.68, z, 2.1, 1.36, 1, 'container_graphite');
  block(146.5, 1.4, z, 2.18, 0.08, 1.06, 'metal');
}
for (const z of [-3, -1.6, 1.6, 3])
  block(132, 0.075, z, 72, 0.09, 0.09, 'metal');
for (let x = 96.75; x < 168; x += 1.5)
  for (const z of [-2.3, 2.3])
    block(x, 0.025, z, 0.24, 0.05, 2.4, 'rail_sleeper_concrete');
for (const x of [141, 145]) {
  for (const z of [-11.5, 11.5]) block(x, 3.9, z, 0.42, 7.8, 0.5, 'metal');
  block(x, 7.9, 0, 0.6, 0.6, 24, 'metal');
}
block(143, 7.8, 0, 4, 0.35, 2, 'metal');
// Cyfra 4 na zachodnim licu belki.
block(140.71, 8.06, 0.7, 0.12, 1.13, 1.22, 'crane_paint');
for (const [y, z, h, d] of [
  [8, 1, 0.9, 0.12],
  [8.2, 0.4, 0.45, 0.12],
  [7.97, 0.7, 0.12, 0.72],
])
  block(140.62, y, z, 0.08, h, d, 'light_white');
block(148, 9.1, -13, 38, 0.45, 4, 'concrete');
for (const z of [-15, -11]) block(148, 9.15, z, 38, 0.08, 0.08, 'neon_blue');
stairs(148, 11, 15);
block(158.2, 3.48, 0, 2.4, 0.24, 24.4, 'steel_grating', { walkable: true });
for (const z of [-11, 9]) block(158.2, 1.68, z, 0.36, 3.36, 0.36, 'metal');
for (const x of [157.08, 159.32]) {
  const end = x < 158 ? 9.68 : 12;
  for (let z = -12; z <= end; z += 3)
    block(x, 4.08, z, 0.08, 0.96, 0.08, 'metal');
  for (const y of [4.05, 4.55])
    block(x, y, (end - 12) / 2, 0.08, 0.07, end + 12, 'metal');
}
for (const [x, z] of [
  [135, 10],
  [162, -9.5],
]) {
  level.decor.push({
    model: 'city_vent_grate',
    position: v(x, 0.013, z),
    scale: 1.2,
  });
  level.ambientFx.push({ kind: 'steam', position: v(x, 0.1, z), rate: 0.5 });
}
// Nieoznakowany furgon stoi w poprzek bocznego pasa blokady.
block(176, 0.66, -4, 4.6, 0.64, 1.9, 'container_graphite');
block(176.55, 1.52, -4, 3.4, 1.14, 1.92, 'container_graphite');
block(174.42, 1.32, -4, 0.85, 0.76, 1.85, 'glass');
block(174.55, 1.76, -4, 1.05, 0.12, 1.94, 'metal');
for (const x of [174.6, 177.35])
  for (const z of [-4.86, -3.14]) block(x, 0.34, z, 0.72, 0.68, 0.29, 'rubber');
for (const z of [-4, 4])
  block(179, 0.48, z, 1.8, 0.96, 0.38, 'hazard_stripes_worn');
for (let i = 0; i < 7; i++)
  block(
    183 + i * 0.65,
    (7 - i) * 0.12,
    0,
    0.65,
    (7 - i) * 0.24,
    3,
    'concrete',
    { walkable: true },
  );
stairs(179.1, 0, 7);
const positions = {
  'przekaznik-a': v(46, 0, 4),
  czujnik: v(56, 0, 1.8),
  'punkt-a': v(54.1, 2.4, 4),
  'przekaznik-b': v(145, 0, 0),
  dowodca: v(164, 0, 4),
  tablet: v(164, 0, 4),
  zejscie: v(189),
};
level.objectivePositions = positions;
level.objectiveOrder = Object.keys(positions);
const after = (kind, id) => ({ kind, id });
for (const [key, x, condition] of [
  ['start', 3],
  ['przed-pompami', 39],
  ['przed-nastawnia', 95, after('objective', 'punkt-a')],
  ['przed-wezlem', 127],
  ['po-walce', 148, after('objective', 'dowodca')],
])
  level.checkpoints.push({
    id: key,
    position: v(x),
    yawDeg: -90,
    zone: key === 'po-walce' ? box(148, 40, 32) : box(x, 2, 20),
    after: condition,
  });
for (const [x, w, dep] of [
  [72, 10, 'punkt-a'],
  [168, 14, 'tablet'],
])
  level.gates.push({
    id: 'brama-' + x,
    block: { position: v(x, 3), size: v(0.3, 6, w), material: 'metal' },
    after: after('objective', dep),
  });
const files = new Map();
function encounter(key, wave, section, points, groups, options = {}) {
  const zone = level.sections[section].zone;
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
    maxAlive: 8,
    minSpawnDistance: 0,
    spawnPoints: points,
    waves: groups.map((g) => ({
      spawnIntervalS: 0.35,
      groups: Object.entries(g).map(([enemy, count]) => ({ enemy, count })),
    })),
  });
}
encounter(
  'uliczka',
  'm14Uliczka',
  1,
  [v(25, 0, -3), v(35, 0, 4)],
  [{ assaulter: 2, drone: 1 }],
);
encounter('przelot', 'm14Przelot', 2, [v(63, 0, -3)], [{ drone: 1 }], {
  reinforcementFor: 'punkt-a:0',
  stealth: {
    patrols: [
      {
        enemy: 'drone',
        points: [v(63, 0, -3), v(43, 0, -3)],
        mode: 'pingpong',
      },
    ],
  },
});
encounter(
  'obstawa',
  'm14Nastawnia',
  4,
  [v(121, 0, 4), v(118, 0, -5)],
  [{ gunner: 1, shielder: 1, sniper: 1 }],
);
// Po sygnale przy x=145 obie fale zamykają te same wyjścia z węzła.
level.auditIgnore = [
  'encounters[3].deployment.assaulter[0]',
  'encounters[3].spawnPoints[0]',
  'encounters[4].spawnPoints[0]',
].flatMap((path) =>
  ['spawnTooClose', 'spawnInView'].map((rule) => ({
    path,
    rule,
    reason:
      'docs/fabula/misje/misja-14-palacz.md, Punkt B: po sygnale oddział wychodzi z czterech stron i blokuje oba wyloty toru. Dowódca wchodzi po pierwszej fali.',
  })),
);
const approaches = [
  v(131, 0, -0.6),
  v(164, 0, 0.6),
  v(143, 0, -8),
  v(149, 0, 6),
];
// gridHack korzysta z globalnych znaczników poziomu jako punktów przeskoku.
level.spawnPoints = [v(162, 0, -5), v(164, 0, 4)];
encounter(
  'zasadzka',
  'm14Zasadzka',
  5,
  approaches,
  [
    { assaulter: 1, shielder: 1, sniper: 1 },
    { gunner: 1, hacker: 1, drone: 1 },
  ],
  {
    after: after('objective', 'przekaznik-b'),
    deployment: {
      assaulter: [approaches[0]],
      gunner: [approaches[1]],
      sniper: [v(158.2, 3.6, 1)],
      shielder: [approaches[2]],
      hacker: [approaches[3]],
      drone: [approaches[2]],
    },
  },
);
encounter(
  'dowodca',
  'm14Dowodca',
  5,
  approaches,
  [{ orbisStrikeLead: 1, shielder: 2, hacker: 1 }],
  {
    bossFor: 'dowodca',
    after: after('encounter', 'zasadzka'),
    deployment: {
      orbisStrikeLead: [positions.dowodca],
      shielder: approaches.slice(2),
    },
  },
);
encounter(
  'niedobitki',
  'm14Odwrot',
  6,
  [v(174, 0, 2), v(182, 0, -3)],
  [{ assaulter: 2 }],
);
const interact = (id, label, holdS, extra = {}) => ({
  id,
  label,
  kind: 'interact',
  position: positions[id],
  holdS,
  unlockAfter: [],
  ...extra,
});
const objectives = [
  interact('przekaznik-a', 'Nadaj sygnał przy bramie', 1.5),
  interact('czujnik', 'Rozbrojenie czujnika lokalizacyjnego', 2, {
    optional: true,
  }),
  {
    id: 'punkt-a',
    label: 'Czuwaj na kładce',
    kind: 'defend',
    position: positions['punkt-a'],
    durationS: 30,
    holdS: 0,
    radiusM: 6.25,
    waves: [{ atProgress: 0.3, wave: 'm14Przelot' }],
  },
  interact('przekaznik-b', 'Nadaj impuls na rozjeździe', 1.5, {
    unlockAfter: ['punkt-a'],
  }),
  { id: 'dowodca', label: 'Pokonaj dowódcę Orbis', kind: 'killBoss' },
  {
    id: 'tablet',
    label: 'Przejmij tablet',
    kind: 'pickup',
    spawnAfter: 'dowodca',
    offset: v(0),
    dropAtKill: true,
    wipeS: 20,
    bonusWithinS: 10,
  },
  {
    id: 'zejscie',
    label: 'Zejdź na Kamienną',
    kind: 'exit',
    holdS: 1,
    position: positions.zejscie,
    unlockAfter: ['tablet'],
  },
];
const scenario = readFileSync('docs/fabula/misje/misja-14-palacz.md', 'utf8');
function lines(start, end) {
  return [
    ...scenario
      .split(start)[1]
      .split(end)[0]
      .matchAll(/^\*\*(Bajt|Szron|Mira|Tomasz|Wolan):\*\* (.+)$/gm),
  ].map(([, speaker, text]) => ({
    speaker: speaker.toLowerCase(),
    text: text.trimEnd(),
  }));
}
const radioLines = lines('### W trakcie misji', '### Po misji');
const radio = (trigger, start, end = start + 1) => ({
  trigger,
  lines: radioLines.slice(start, end),
});
const warning = radioLines[8].text.split(' Po jego upadku');
files.set('missions/' + id, {
  id,
  level: id,
  number: 14,
  act: 3,
  sectorId: 'kurogane',
  title: 'Palacz',
  summary:
    'Obserwuj przepompownię i rozjazd pod suwnicą. Przejmij rozkaz dowódcy Orbis.',
  requires: ['m13-kamerton'],
  layers: 7,
  enemies: [
    'drone',
    'hacker',
    'sniper',
    'assaulter',
    'gunner',
    'shielder',
    'orbisStrikeLead',
  ],
  fixedNodes: [
    {
      layer: 7,
      type: 'combat',
      roomId: 'combatCorridor',
      objectives: level.objectiveOrder,
      final: true,
    },
  ],
  objectives,
  briefing: lines('### Odprawa', '### W trakcie misji'),
  debrief: lines('### Po misji', '## Nagrody'),
  radio: [
    radio('enterSection:kanal', 0),
    radio('enterSection:przepompownia', 1),
    radio('objective:punkt-a:progress:66', 2),
    radio('objective:punkt-a:done', 3),
    radio('enterSection:nastawnia', 4, 6),
    radio('objective:przekaznik-b:done', 6, 8),
    {
      trigger: 'encounter:dowodca:started',
      lines: [{ speaker: 'bajt', text: warning[0] }],
    },
    {
      trigger: 'objective:tablet:started',
      lines: [{ speaker: 'bajt', text: 'Po jego upadku' + warning[1] }],
    },
    radio('objective:tablet:done', 9, 15),
    radio('enterSection:odwrot', 15),
  ],
  hints: [
    {
      id: 'reflektory',
      trigger: 'enterSection:wezel',
      text: 'Reflektory świecą od zachodu. Kontenery osłonią cię przed snajperem na kładce.',
    },
    {
      id: 'czyszczenie',
      trigger: 'objective:tablet:started',
      text: 'Masz 20 sekund na podniesienie tabletu.',
    },
  ],
  bonuses: [
    {
      id: 'rozbrojenie',
      kind: 'objectiveDone',
      label: 'Rozbrojenie czujnika',
      objective: 'czujnik',
      until: 'punkt-a',
      reward: { data: 20 },
    },
    {
      id: 'szybki-zrzut',
      kind: 'pickupWithin',
      label: 'Przejęcie w 10 sekund',
      objective: 'tablet',
      withinS: 10,
      reward: { data: 10 },
    },
  ],
  rewards: { firstClear: { data: 165 } },
});
{
  const F = finisher(level);
  const repaint = (x0, x1, map) => {
    for (const b of level.blocks)
      if (b.position.x >= x0 && b.position.x <= x1 && map[b.material])
        b.material = map[b.material];
  };
  repaint(0, 16, { canal_stone_wall: 'run31_concrete' });
  repaint(72.1, 95.9, { concrete_raw_cast: 'run31_concrete' });
  // Odwrót: ciemna nawierzchnia i mury gasiły wszystkie lampy.
  repaint(168, 193, {
    concrete: 'run31_concrete',
    concrete_raw_cast: 'run31_concrete',
    asphalt: 'run31_floor',
    wet_asphalt: 'run31_floor',
  });
  const at = (side, r) => ({ axis: 'x', face: side * (r - 0.33), into: -side });
  const STREET = [
    'city_dumpster',
    'city_vending',
    'city_crates',
    'met_kiosk_shutter',
    'city_trash_bags',
    'city_generator',
  ];
  const PUMP = [
    'fus_wall_pipe_manifold',
    'met_switchgear',
    'met_power_turbine',
    'run8_wall_coolant',
    'met_switchgear_open',
    'fus_capacitor_bank',
  ];
  const TUNNEL = [
    'met_bench_station',
    'brk_lockers',
    'met_crate_seat',
    'met_vent_unit',
    'met_field_cot',
  ];
  const YARD = [
    'met_radio_rack',
    'trm_parcel_shelf',
    'trm_pallet_wrapped',
    'met_switchgear',
    'trm_crate_long',
    'wh_weapon_case_stack',
    'trm_tool_cart',
  ];
  const JUNCTION = [
    'trm_pallet_wrapped',
    'city_generator',
    'trm_crate_secure',
    'met_rubble_pile',
    'met_switchgear',
    'trm_pallet_wrapped_b',
    'city_dumpster',
  ];
  const EXIT = [
    'met_sandbag_wall',
    'met_field_cot',
    'met_shrine_candles',
    'met_market_crates',
  ];
  for (const [from, to, r, items] of [
    [17, 39, 8, STREET],
    [41, 71, 14, PUMP],
    [73, 95, 5, TUNNEL],
    [97, 127, 11, YARD],
    [129, 167, 16, JUNCTION],
    [169, 191, 7, EXIT],
  ])
    for (const side of [-1, 1])
      F.row(at(side, r), from, to, side < 0 ? items : [...items].reverse(), {
        space: 0.8,
      });
  // Lica w poprzek trasy, gdzie odcinek się rozszerza, były gładkie na całej wysokości.
  for (const [x, into, z0, z1, items] of [
    [16.2, 1, 5.3, 7.6, STREET],
    [40.2, 1, 8.3, 13.4, PUMP],
    [71.8, -1, 5.4, 13.4, PUMP],
    [96.2, 1, 5.4, 10.4, YARD],
    [128.2, 1, 11.3, 15.4, JUNCTION],
    [167.8, -1, 7.4, 15.4, JUNCTION],
  ])
    for (const side of [-1, 1])
      F.row(
        { axis: 'z', face: x, into },
        side < 0 ? -z1 : z0,
        side < 0 ? -z0 : z1,
        items,
      );
  for (const [model, x, z, yaw] of [
    ['met_rubble_pile', 48, 9, 0.4],
    ['met_power_turbine', 62, 8.5, 0],
    ['fus_cryopump_unit', 66, -9, 0],
    ['met_market_crates', 104, 7.5, 0.3],
    ['trm_agv_loaded', 121, 7.2, 0],
    ['hw_fire_barrel', 134, 11.5, 0],
    ['met_crate_seat', 135.2, 12.4, 0.8],
    ['trm_crate_bio', 163, 10.5, 0.2],
  ])
    F.drop(model, x, z, { yaw });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    3,
    190,
    [
      'brk_pipe_wall',
      'blk_noticeboard',
      'met_cable_bundle_wall',
      'mtr_citylight',
      'blk_cable_tray',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  // Przegrody i przyczółki w poprzek trasy były gołymi płytami.
  F.faces(
    10,
    192,
    [
      'brk_pipe_wall',
      'met_cable_bundle_wall',
      'blk_noticeboard',
      'blk_cable_tray',
    ],
    [
      'mtr_ad_helixa',
      'blm_iskra_lives',
      'mtr_ad_puls',
      'mtr_ad_ramen',
      'blm_no_gods',
      'mtr_ad_nereida',
    ],
  );
  F.avoid(162, -9.5, 1.2);
  F.scatter(
    41,
    71,
    -13,
    13,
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
    129,
    167,
    -15,
    15,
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
  F.gain(0, 192, 1.7);
  F.heal();
  console.log(F.count, F.skipped.join('; '));
}
// Ponad murami i dachami nie da się wyskoczyć poza dzielnicę.
level.blocks.push(
  ...envelope(
    level.sections.map((s) => planOf(s.zone)),
    { from: 4, to: 14 },
  ),
);
files.set('levels/' + id, level);
for (const [file, data] of files) {
  if (LEVEL_ONLY && !file.startsWith('levels/')) continue;
  const path = 'src/data/' + file + '.json';
  const json = await format(JSON.stringify(data), { parser: 'json' });
  if (
    !existsSync(path) ||
    readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== json
  )
    writeFileSync(path, json);
}
console.log(
  Object.fromEntries(
    ['sections', 'blocks', 'decor', 'lights', 'signs', 'decals'].map((k) => [
      k,
      level[k].length,
    ]),
  ),
);
