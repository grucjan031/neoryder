// M13 „Kamerton”: node tools/levels/buildM13.mjs (z katalogu repo); `--data` zapisuje też misję i fale.
// Zakład Kalibracji wzdłuż +X: śluza → magazyn → Skrzydło Wschodnie (błękit) → Zachodnie (bursztyn) →
// punkt socjalny → Północne (fiolet) → Centralna Hala ze stanowiskiem K-112 → winda towarowa.
import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { boundsOf, dresser, groundDecals, LEVEL_ONLY } from './_dress.mjs';
import { finisher } from './_finish.mjs';
import { bare, flush, module, roomKit } from './_rooms.mjs';

const id = 'm13-kamerton';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const zone = (x, length, width) => ({
  kind: 'box',
  position: v(x, 3),
  size: v(length, 14, width),
});
const rooms = [
  ['sluza', 'Śluza zakładu', 0, 16, 10, 6],
  ['magazyn', 'Magazyn odczynników', 16, 44, 20, 7],
  ['skrzydlo-wsch', 'Skrzydło Wschodnie', 44, 76, 26, 8],
  ['skrzydlo-zach', 'Skrzydło Zachodnie', 76, 108, 28, 10],
  ['bufor', 'Punkt socjalny', 108, 124, 14, 6],
  ['skrzydlo-pln', 'Skrzydło Północne', 124, 156, 26, 8],
  ['hala', 'Centralna Hala Kalibracji', 156, 192, 36, 9],
  ['winda', 'Winda towarowa', 192, 208, 14, 6],
];
const level = {
  id,
  name: 'Zakład Kalibracji',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'kuroganeSecretLab',
  ambience: [
    { kind: 'generator', position: { x: 30, y: 2, z: -3 }, radiusM: 24 },
    { kind: 'beep', position: { x: 92, y: 2, z: 1 }, radiusM: 18 },
    { kind: 'rumble', position: { x: 174, y: 2, z: -3 }, radiusM: 30 },
  ],
  playerSpawn: v(3),
  staticBatching: true,
  spawnPoints: [v(159, 0, -4), v(188, 0, 4)],
  maxAlive: 10,
  blocks: [],
  decor: [],
  decals: [],
  signs: [],
  lights: [],
  ambientFx: [],
  rainShelters: [],
  sections: [],
  checkpoints: [],
  gates: [],
  encounters: [],
  debrisAnchors: [],
  objectiveNpcs: [],
  terminalMessage: { position: v(174, 1.5, -1.2), text: 'K-112' },
};
const D = dresser(level);
const { box, put, light, decal, against } = D;
const { span, solid, floor, room, crossWall } = roomKit(level, D);
const HALF_PI = Math.PI / 2;
const AMBER = '#ffae1a';
const GREEN = '#6dff4a';
const VIOLET = '#8a5cff';
const BLUE = '#3d7bff';
const WHITE = '#fff1d6';
const LED = {
  [AMBER]: 'trm_led_bar_amber',
  [GREEN]: 'trm_led_bar_green',
  [VIOLET]: 'trm_led_bar_violet',
  [BLUE]: 'trm_led_bar_blue',
};
const fx = (kind, x, y, z, rate) =>
  level.ambientFx.push({ kind, position: v(x, y, z), rate });
/** Bryła z krawędzi po stronie `s`: `near` i `far` to odległości od osi trasy. */
const pair = (s, x0, x1, y0, y1, near, far, material) =>
  span(
    x0,
    x1,
    y0,
    y1,
    Math.min(s * near, s * far),
    Math.max(s * near, s * far),
    material,
  );
/** Mebel z własną bryłą ciała: kolizja jak dotąd, razem z modelem. */
function furnishing(model, x, y, z, scale = 1) {
  const { min, max } = boundsOf(model);
  level.blocks.push({
    position: v(
      x + ((max[0] + min[0]) * scale) / 2,
      y + ((max[1] + min[1]) * scale) / 2,
      z + ((max[2] + min[2]) * scale) / 2,
    ),
    size: v(
      (max[0] - min[0]) * scale,
      (max[1] - min[1]) * scale,
      (max[2] - min[2]) * scale,
    ),
    material: 'metal',
    model,
    instance: true,
  });
}

// ---------- Przęsła.
const clean = (model, on) => module(`run32_wall_${model}`, 3, 3.62, { on });
const core = (model, on) => module(`run8_wall_${model}`, 3, 3.24, { on });
const manifold = module('fus_wall_pipe_manifold', 4, 3.62);
const busbar = module('fus_wall_power_busbar', 4, 4.22);
const shield = module('fus_shield_wall_panel', 4, 4.82);
/** Ekran parametrów kapsuł: telemetria w niszy, nad nią listwa w kolorze skrzydła. */
const vitals = (tint) => ({
  w: 4.9,
  h: 3.6,
  back: 'run31_graphite',
  depth: 0.4,
  items: [{ model: 'fus_telemetry_screen_wall', y: 0.7 }],
  on(f, u) {
    f.mount(LED[tint], u, 3.42, -0.3, 0.95);
    const [x, y, z] = f.at(u, 2.2, 1.5);
    light(x, y, z, tint, 22, 10);
  },
});
/** Okno obserwacyjne: za szkłem gabinet z regałem i lampą. */
const observation = (goods, tint) => ({
  w: 5.1,
  h: 4.42,
  back: 'run31_graphite',
  depth: 1.4,
  items: [
    { model: 'fus_control_window_wall', out: -0.24 },
    ...goods.map(([model, u, y = 0, k = 1]) => ({
      model,
      u,
      y,
      out: -1.36 - boundsOf(model).min[2] * k,
      scale: k,
    })),
  ],
  on(f, u) {
    f.mount(LED[tint], u, 4.1, -0.8, 0.9);
  },
});
const door = (sign, tint = VIOLET) =>
  flush('bw_door_portal', 4.7, 3.75, {
    on(f, u) {
      f.sign('neon', sign, u, 4.35, 2.3, 0.75, tint, 0.1);
    },
  });
const plate = (texture, h = 1.3, folder = 'posters', w = 1.9) =>
  bare(w, 4, (f, u) => f.poster(texture, u, 1.85, h, 0.014, folder));
/** Pasy betonu nad przęsłami: ryflowanie, koryto kablowe i listwy zamiast gładkiej ściany. */
function crown(walls, x0, x1, from, top, tint, wash = 26) {
  for (const f of walls) {
    f.slab(x0, x1, from, from + 0.18, 0.1, 0, 'run31_graphite');
    for (let x = x0 + 2; x < x1 - 1; x += 4)
      f.slab(x - 0.16, x + 0.16, from + 0.18, top - 0.16, 0.14, 0, 'trim');
    if (top - from > 2.6)
      for (let x = x0 + 4; x < x1 - 2; x += 8)
        f.mount('fus_overhead_cable_tray', x, top - 1.4, 0.02, 0.9);
    // Kinkiety pod koroną myją ścianę ciepłą bielą.
    const n = Math.max(2, Math.round((x1 - x0) / 8));
    for (let i = 0; i < n; i++) {
      const u = x0 + ((i + 0.5) * (x1 - x0)) / n;
      const [x, y, z] = f.at(u, from - 0.7, 1.9);
      // Lampa nie zasłania szyldu nad drzwiami.
      if (
        level.signs.some(
          ({ position: p }) =>
            Math.abs(p.x - x) < 2.2 && Math.abs(p.z - z) < 2.4 && p.y < 5,
        )
      )
        continue;
      f.mount('off_linear_baffle_light', u, from - 0.42, 0.42, 0.7);
      light(x, y, z, WHITE, wash, 11);
    }
    if (tint)
      f.slab(x0 + 0.4, x1 - 0.4, from + 0.2, from + 0.26, 0.12, 0, tint);
  }
}
const STRIP = boundsOf('fus_highbay_light_strip').max[1];
/** Belki stropu co osiem metrów i lampy operacyjne między nimi. */
function ceiling(
  x0,
  x1,
  half,
  h,
  zs,
  { step = 8, power = 46, range = 18 } = {},
) {
  for (let x = x0 + step; x < x1 - 1; x += step) {
    span(x - 0.2, x + 0.2, h - 0.46, h, -half, half, 'run31_graphite');
    span(x - 0.24, x + 0.24, h - 0.52, h - 0.46, -half, half, 'trim');
  }
  for (let x = x0 + step / 2; x < x1; x += step)
    for (const z of zs) {
      put('fus_highbay_light_strip', x, h - STRIP, z);
      light(x, h - 1.1, z, WHITE, power, range);
    }
}
const line = (x0, x1, z) => D.line(x0, z, x1, z);

// ================================================================ 1. Śluza zakładu (0–16)
floor(0, 16, -5, 5, 'run32_wet');
crown(
  room(0, 16, 5, 6, {
    north: [
      module('lab_hazmat_suit_rack', 2.24, 2.3),
      manifold,
      clean('rinse'),
      module('lab_locker_bank', 2.44, 2.3),
    ],
    south: [
      clean('rinse'),
      module('lab_locker_bank', 2.44, 2.3),
      manifold,
      module('lab_hazmat_suit_rack', 2.24, 2.3),
    ],
    pier: 'lab_cleanroom_wall',
    ceiling: 'run31_ceiling',
    inset: [0, 0.3],
  }),
  0,
  15.7,
  4.4,
  6,
  'neon_violet',
);
// Czoło za plecami: zamknięta śluza z kanału, którą otworzyła M12.
solid(-0.15, 0.15, 0, 6, -5, 5);
{
  const f = D.wall({
    axis: 'z',
    face: 0.15,
    into: 1,
    from: -5,
    to: 5,
    top: 6,
    bays: [
      plate('gol_sign_control', 0.8),
      flush('fus_blast_door_frame', 4.1, 3.9),
      plate('bio_hazard_sign', 1),
    ],
    pier: 'lab_bunker_concrete',
    upper: 'lab_bunker_concrete',
    collision: false,
    depth: 0.6,
  });
  f.slab(-1.95, 1.95, 0, 3.5, 0.02, -0.3, 'run31_graphite');
  f.slab(-0.05, 0.05, 0, 3.5, 0.05, 0.02, 'neon_violet');
  f.sign('neon', 'mis_sign_maszynownia', 0, 4.7, 3, 1, VIOLET, 0.1);
}
// Wrota pancerne w połowie śluzy: odsunięte skrzydła w prowadnicy.
for (const s of [-1, 1]) {
  solid(
    7.675,
    8.325,
    0,
    4.3,
    Math.min(s * 3.22, s * 5),
    Math.max(s * 3.22, s * 5),
  );
  pair(s, 7.74, 8.26, 0, 4.3, 3.3, 5, 'run31_graphite');
  pair(s, 7.68, 8.32, 0, 4.3, 3.22, 3.34, 'hazard_stripes_worn');
  for (const y of [0.9, 2.1, 3.3])
    pair(s, 7.7, 8.3, y, y + 0.1, 3.34, 5, 'trim');
}
span(7.65, 8.35, 4.29, 4.61, -5, 5, 'run31_graphite');
span(7.6, 8.4, 4.61, 4.75, -5, 5, 'trim');
put('trm_led_bar_violet', 7.56, 4.4, 0, -HALF_PI, 1.3);
put('trm_led_bar_violet', 8.44, 4.4, 0, HALF_PI, 1.3);
light(6.6, 3.8, 0, VIOLET, 26, 9);
light(9.4, 3.8, 0, VIOLET, 26, 9);
ceiling(0, 16, 5, 6, [0], { power: 38, range: 14 });
decal('floor_stop', 6, 0, 3, 1.4, -HALF_PI, 0.85);
decal('floor_arrow', 11.6, 0, 2.2, 2.2, -HALF_PI, 0.85);
decal('puddle1', 3.4, 2.2, 3, 2, 0.4, 0.7);
decal('mall_wet_footprints', 9.8, -1.4, 3.4, 1.2, 0, 0.7);
fx('drip', 4, 5.6, -2, 3);
fx('steam', 8, 0, 4.4, 3);

// ================================================================ 2. Magazyn odczynników (16–44)
crossWall(16, 10, 7, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    { pier: 'lab_cleanroom_wall', half: 5, top: 6, bays: [] },
    {
      pier: 'lab_bunker_concrete',
      bays: [plate('bio_hazard_sign', 1.2), clean('hatch'), clean('gauge')],
    },
  ],
}).sign('neon', 'mis_sign_rozdzielnia', 0, 5.3, 2.6, 0.9, AMBER, 0.12);
floor(16, 44, -10, 10, 'lab_epoxy_floor');
crown(
  room(16, 44, 10, 7, {
    north: [
      manifold,
      core('coolant'),
      shield,
      door('mis_sign_suwnice', AMBER),
      manifold,
      core('tiles'),
    ],
    south: [
      core('coolant'),
      manifold,
      module('run32_filterbank', 2.5, 3.1),
      shield,
      core('coolant'),
      manifold,
    ],
    pier: 'lab_bunker_concrete',
    ceiling: 'run31_graphite',
    inset: [0.3, 0.3],
  }),
  16.3,
  43.7,
  5,
  7,
  'neon_amber',
);
for (const s of [-1, 1])
  for (const x of [21, 29, 37]) {
    furnishing('wh_pallet_rack', x, 0, s * 7, 0.75);
    furnishing('bw_med_cart', x + 2, 0, s * 4);
    // Beczki z odczynnikami w dawnym obrysie: dwie na palecie ociekowej.
    const dx = x + 1;
    solid(dx - 0.36, dx + 0.36, 0, 1.28, s * 5.15 - 0.36, s * 5.15 + 0.36);
    for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3])
      for (const [y, h, w, d, material] of [
        [0.65, 1.22, 0.68, 0.47, 'container_navy'],
        [0.24, 0.07, 0.72, 0.5, 'trim'],
        [0.65, 0.16, 0.7, 0.49, 'neon_amber'],
        [1.06, 0.07, 0.72, 0.5, 'trim'],
      ])
        box(dx, y, s * 5.15, w, h, d, material, { rotation: v(0, angle, 0) });
    box(dx, 1.28, s * 5.15, 0.18, 0.06, 0.18, 'metal');
    decal('floor_pallet_bay', x, s * 7, 3.6, 2.2, 0, 0.85);
    decal('oil_stain', dx + 0.6, s * 5, 1.4, 1.4, x, 0.6);
  }
furnishing('wh_forklift', 33, 0, -3, 0.7);
ceiling(16, 44, 10, 7, [-6.2, 0, 6.2], { step: 7, power: 42, range: 15 });
for (const x of [20, 28, 36])
  put('wh_ceiling_run', x, 7 - boundsOf('wh_ceiling_run').max[1], 2.6);
for (const s of [-1, 1]) line(17, 43, s * 2.6);
decal('floor_arrow', 19.4, 0, 2.6, 2.6, -HALF_PI, 0.85);
decal('floor_arrow', 40.4, 0, 2.6, 2.6, -HALF_PI, 0.85);
decal('tire_marks', 30, -1.4, 9, 3, 0.05, 0.8);
decal('floor_hazard', 25, 0, 1.2, 5, 0, 0.6);
decal('puddle2', 35, 2.2, 3.4, 2.2, 0.8, 0.7);
decal('crack_floor', 23.4, 1.2, 2.4, 2.4, 0.7, 0.6);
decal('dc_floor_spill', 38.6, -1.6, 2, 2, 1.1, 0.6);
fx('steam', 27, 0, 8.6, 3);
fx('drip', 38, 6.6, 1, 3);

function stairs(footX, z, count, direction) {
  for (let i = 0; i < count; i++) {
    const height = 0.24 * (i + 1);
    const x = footX + direction * (i + 0.5) * 0.65;
    box(x, height / 2, z, 0.65, height, 2.4, 'concrete', { walkable: true });
    // Nosek stopnia: jasna krawędź od strony wejścia.
    box(
      x - direction * 0.34,
      height - 0.035,
      z,
      0.03,
      0.07,
      2.4,
      'hazard_stripes_worn',
      { walkable: true },
    );
  }
}

// ================================================================ Skrzydła: kapsuły, konsola, kable
/** Oprawa kapsuły: cokół, przewody do stropu, monitor i światło operacyjne. */
function capsule(x, z, h, tint) {
  const s = Math.sign(z);
  furnishing('bw_regen_pod', x, 0, z, 1.25);
  // Człowiek w środku: głowa, tułów, ręce i nogi.
  box(x, 1.48, z, 0.45, 0.72, 0.32, 'trim');
  box(x, 1.61, z, 0.47, 0.14, 0.34, 'light_panel');
  box(x, 2.02, z, 0.28, 0.31, 0.26, 'concrete');
  for (const o of [-0.13, 0.13]) {
    box(x + o, 0.77, z, 0.17, 0.74, 0.17, 'trim');
    box(x + o * 2, 1.42, z, 0.12, 0.65, 0.15, 'concrete');
  }
  // Wiązka przewodów: gruby trzon, cztery żyły i dwie obejmy.
  const y0 = 3.12;
  box(x, (h + y0) / 2, z, 0.2, h - y0, 0.2, 'rubber_fender');
  for (const [ox, oz] of [
    [0.17, 0.08],
    [-0.14, 0.13],
    [0.05, -0.18],
    [-0.12, -0.12],
  ])
    box(x + ox, (h + y0) / 2, z + oz, 0.07, h - y0, 0.07, 'rubber');
  for (const y of [y0 + 0.12, (h + y0) / 2, h - 0.5])
    box(x, y, z, 0.56, 0.12, 0.56, 'run31_graphite');
  // Monitor parametrów życiowych na stojaku.
  box(x + 1.12, 0.7, z, 0.1, 1.4, 0.1, 'run31_graphite');
  box(x + 1.12, 1.45, z, 0.64, 0.46, 0.12, 'run31_graphite');
  level.decals.push({
    texture: 'med_screen_vitals',
    position: v(x + 1.12, 1.45, z - s * 0.075),
    size: { w: 0.58, h: 0.4 },
    yaw: s > 0 ? Math.PI : 0,
    surface: 'wall',
    opacity: 1,
  });
  light(x, 3.6, z - s * 1.5, tint, 30, 8);
  D.outline(x, z, 3.2, 3.2);
  decal('lab_clearance_line', x, z - s * 2.2, 2.6, 0.5, 0, 0.9);
}
const wingCapsules = [];
/** Wspólny szkielet skrzydła: posadzka z aleją, szyny kablowe nad kapsułami, lampy i sześć stanowisk. */
function wing(key, tint, zs) {
  const [, , a, b, width, h] = rooms.find((row) => row[0] === key);
  const half = width / 2;
  const mid = (a + b) / 2;
  floor(a, b, -3.1, 3.1, 'fus_control_tile');
  for (const s of [-1, 1]) {
    const z = (p, q) => [Math.min(s * p, s * q), Math.max(s * p, s * q)];
    span(a, b, -1, 0, ...z(3.1, 3.3), 'trim');
    floor(a, b, ...z(3.3, half - 1.6), 'med_resin_floor');
    span(a, b, -1, 0, ...z(half - 1.6, half - 1.4), 'trim');
    floor(a, b, ...z(half - 1.4, half), 'run32_mesh');
  }
  const capsules = [];
  for (const s of [-1, 1]) {
    const z = s * (half - 5);
    // Koryto kablowe nad rzędem kapsuł: grube wiązki pod stropem.
    span(
      a + 1.5,
      b - 1.5,
      h - 0.62,
      h - 0.5,
      z - 0.7,
      z + 0.7,
      'steel_grating',
    );
    for (const o of [-0.42, -0.14, 0.16, 0.44])
      span(
        a + 1.5,
        b - 1.5,
        h - 0.5,
        h - 0.32,
        z + o - 0.09,
        z + o + 0.09,
        'rubber_fender',
      );
    span(
      a + 1.5,
      b - 1.5,
      h - 0.68,
      h - 0.62,
      z - s * 0.7 - 0.04,
      z - s * 0.7 + 0.04,
      { [BLUE]: 'neon_blue', [AMBER]: 'neon_amber', [VIOLET]: 'neon_violet' }[
        tint
      ],
    );
    for (const x of [a + 7, mid, b - 7]) {
      capsule(x, z, h - 0.6, tint);
      capsules.push(v(x, 2.02, z));
    }
  }
  wingCapsules.push(capsules);
  for (const [i, dx] of [4, 12, 20, 28].entries())
    furnishing('bw_med_cart', a + dx, 0, i % 2 ? 3.8 : -3.8, 1.15);
  ceiling(a, b, half, h, zs);
  for (const s of [-1, 1]) line(a + 1, b - 1, s * 2.7);
  decal('floor_arrow', a + 2.4, 0, 2.6, 2.6, -HALF_PI, 0.85);
  return { a, b, half, h, mid };
}
/** Stanowisko konsoli wygaszania: obrys, wykładzina i światło nad pulpitem. */
function station(x, z, h, tint) {
  D.outline(x, z, 4.6, 3.6);
  decal('fus_dielectric_floor_mat', x, z, 3.2, 2.6, 0, 0.9);
  put('run24_ring_lamp', x, h - boundsOf('run24_ring_lamp').max[1], z);
  light(x, 3.4, z, tint, 40, 10);
}

// ================================================================ 3. Skrzydło Wschodnie (44–76): przyjęcia i telemetria
crossWall(44, 13, 8, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    {
      pier: 'lab_bunker_concrete',
      half: 10,
      top: 7,
      bays: [clean('gauge'), clean('hatch')],
    },
    {
      pier: 'run31_ivory',
      bays: [clean('cabinet'), clean('pass'), clean('hatch')],
    },
  ],
}).sign('neon', 'med_sign_diagnostyka', 0, 5.4, 3.4, 1.1, BLUE, 0.12);
{
  const w = wing('skrzydlo-wsch', BLUE, [-3.6, 3.6]);
  crown(
    room(w.a, w.b, w.half, w.h, {
      north: [
        vitals(BLUE),
        clean('cabinet'),
        observation(
          [
            ['fus_diagnostic_console', -1],
            ['lab_classified_cabinet', 1.2],
          ],
          BLUE,
        ),
        door('med_sign_diagnostyka', BLUE),
        vitals(BLUE),
        clean('glove'),
      ],
      south: [
        clean('glove'),
        vitals(BLUE),
        door('med_sign_kalibracja', BLUE),
        clean('cabinet'),
        observation(
          [
            ['lab_centrifuge_bench', 0.6],
            ['fus_junction_box', -1.6],
          ],
          BLUE,
        ),
        vitals(BLUE),
      ],
      pier: 'run31_ivory',
      upper: 'run32_panel',
      ceiling: 'run31_ceiling',
      inset: [0.3, 0.3],
      depth: 0.9,
    }),
    w.a + 0.3,
    w.b - 0.3,
    4.7,
    8,
    'neon_blue',
  );
  station(60, 0, 8, WHITE);
  const n = { face: 13, into: -1 },
    s = { face: -13, into: 1 };
  against('lab_centrifuge_bench', n, 49.4);
  against('run5_gurney', s, 57, { turn: HALF_PI });
  against('brk_med_cabinet', s, 66.4);
  against('run5_gurney', n, 71, { turn: HALF_PI });
  decal('med_floor_wayline', 52, 0, 6, 2.6, 0, 0.8);
  decal('med_floor_wayline', 69, 0, 6, 2.6, 0, 0.8);
  decal('leak_streak', 63, 10, 2, 3, 1.2, 0.5);
  fx('steam', 47, 0, 11.6, 2);
}

// ================================================================ 4. Skrzydło Zachodnie (76–108): hala kolumn kablowych
crossWall(76, 14, 10, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    {
      pier: 'run31_ivory',
      half: 13,
      top: 8,
      bays: [clean('hatch'), clean('gauge'), clean('cabinet')],
    },
    { pier: 'fus_reactor_concrete', bays: [core('coils'), core('tiles')] },
  ],
  lintel: 'fus_reactor_concrete',
}).sign('neon', 'mis_sign_rozdzielnia', 0, 5.4, 3, 1, AMBER, 0.12);
{
  const w = wing('skrzydlo-zach', AMBER, [-4.2, 4.2]);
  crown(
    room(w.a, w.b, w.half, w.h, {
      north: [
        core('coils'),
        busbar,
        core('console'),
        shield,
        core('coils'),
        busbar,
        core('coolant'),
      ],
      south: [
        busbar,
        core('coils'),
        shield,
        core('console'),
        busbar,
        core('coils'),
        core('coolant'),
      ],
      pier: 'fus_reactor_concrete',
      ceiling: 'run31_graphite',
      inset: [0.3, 0.3],
    }),
    w.a + 0.3,
    w.b - 0.3,
    5,
    10,
    'neon_amber',
  );
  // Kolumny kablowe: skrzynia przyłączowa, trzon i osiem żył w obejmach.
  for (const x of [82, 90, 98, 105])
    for (const s of [-1, 1]) {
      const z = s * 11;
      solid(x - 0.5, x + 0.5, 0, 10, z - 0.5, z + 0.5);
      solid(x - 0.8, x + 0.8, 0, 2, z - 0.8, z + 0.8);
      box(x, 1, z, 1.56, 2, 1.56, 'run31_graphite');
      box(x, 0.12, z, 1.62, 0.24, 1.62, 'hazard_stripes_worn');
      box(x, 2.04, z, 1.66, 0.1, 1.66, 'trim');
      box(x, 1.3, z, 1.6, 0.1, 1.6, 'neon_amber');
      box(x, 6, z, 0.56, 8, 0.56, 'fus_reactor_concrete');
      for (const ox of [-0.36, 0, 0.36])
        for (const oz of [-0.36, 0, 0.36])
          if (ox || oz) box(x + ox, 6, z + oz, 0.13, 8, 0.13, 'rubber_fender');
      for (const y of [3.6, 5.8, 8]) box(x, y, z, 1, 0.22, 1, 'run31_graphite');
      light(x, 2.9, z - s * 1.4, AMBER, 18, 7);
    }
  // Galeria strzelców nad wejściem i bieg schodów.
  box(80, 3.4, 0, 6, 0.4, 14, 'steel_grating', { walkable: true });
  span(82.98, 83.06, 3.16, 3.62, -7, 7, 'hazard_stripes_worn');
  for (const z of [-6.6, -2.2, 2.2, 6.6])
    span(77, 83, 3.02, 3.2, z - 0.1, z + 0.1, 'run31_graphite');
  stairs(92.75, 5.5, 15, -1);
  box(80, 4, 6.9, 6, 0.9, 0.1, 'glass_clear');
  span(77, 83, 4.42, 4.5, 6.84, 6.96, 'trim');
  put('trm_led_bar_amber', 82.2, 3.0, 0, HALF_PI, 1.2);
  light(81, 2.6, 0, AMBER, 30, 9);
  light(79.4, 2.6, -5, WHITE, 20, 8);
  light(79.4, 2.6, 5, WHITE, 20, 8);
  station(105, 5, 10, WHITE);
  const n = { face: 14, into: -1 },
    s = { face: -14, into: 1 };
  against('fus_junction_box', n, 86);
  against('fus_junction_box', s, 94);
  against('trm_control_cabinet', s, 86.2);
  against('trm_control_cabinet', n, 101.6);
  decal('fus_floor_magnetic_hazard', 94, 0, 4, 4, 0, 0.8);
  decal('floor_hazard', 86, -3, 1.2, 5, 0, 0.6);
  decal('oil_stain', 98, -5, 2, 2, 0.6, 0.6);
  fx('sparks', 98, 5.8, 11, 1);
  fx('steam', 90, 0, -12.6, 3);
}

// ================================================================ 5. Punkt socjalny (108–124)
crossWall(108, 14, 10, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    { pier: 'fus_reactor_concrete', bays: [core('coils'), core('tiles')] },
    {
      pier: 'run32_canteen',
      half: 7,
      top: 6,
      bays: [plate('off_coffee_rules', 1.1, 'decals')],
    },
  ],
}).sign('neon', 'run31_sign_kawa', 0, 5.4, 2.6, 0.9, WHITE, 0.12);
floor(108, 124, -7, 7, 'run32_terrazzo');
crown(
  room(108, 124, 7, 6, {
    north: [
      module('run32_mess_shelf', 3, 3.62),
      clean('lockers'),
      plate('med_poster_helixa_care', 1.7, 'decals'),
      clean('lockers'),
    ],
    south: [clean('lockers'), clean('lockers')],
    pier: 'run32_canteen',
    ceiling: 'mall_acoustic_ceiling',
    inset: [0.3, 0.3],
  }),
  108.3,
  123.7,
  4.4,
  6,
);
for (const x of [112, 120]) {
  furnishing('lab_locker_bench', x, 0, 4);
  furnishing('lab_locker_bank', x, 0, -5.5, 0.8);
}
{
  const n = { face: 7, into: -1 },
    s = { face: -7, into: 1 };
  against('off_kitchenette_counter', n, 116);
  against('off_lounge_sofa', s, 116);
  against('off_coffee_machine', n, 119.4, { scale: 0.9 });
  against('kz_vending', s, 109.6);
  against('bw_planter_bio', n, 110.2, { scale: 0.7 });
}
ceiling(108, 124, 7, 6, [-2.6, 2.6], { power: 34, range: 13 });
decal('med_floor_cross', 116, 0, 2.6, 2.6, -HALF_PI, 0.75);
decal('floor_arrow', 121.6, 0, 2.2, 2.2, -HALF_PI, 0.85);
decal('dc_floor_spill', 113.4, 1.8, 1.4, 1.4, 0.5, 0.7);

// ================================================================ 6. Skrzydło Północne (124–156): strojenie pod świetlikiem
crossWall(124, 13, 8, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    {
      pier: 'run32_canteen',
      half: 7,
      top: 6,
      bays: [plate('bio_hazard_sign')],
    },
    {
      pier: 'med_wall_panel',
      bays: [core('console'), core('suits'), clean('pass')],
    },
  ],
}).sign('neon', 'med_sign_kalibracja', 0, 5.2, 3, 0.95, VIOLET, 0.12);
{
  const w = wing('skrzydlo-pln', VIOLET, [-6.4, 6.4]);
  const specimen = module('run25_wall_specimen', 3, 3.84);
  crown(
    room(w.a, w.b, w.half, w.h, {
      north: [
        specimen,
        vitals(VIOLET),
        core('suits'),
        observation(
          [
            ['bw_surgical_robot', 0.8],
            ['bw_med_cart', -1.4],
          ],
          VIOLET,
        ),
        door('med_sign_blok_operacyjny', VIOLET),
        specimen,
        core('console'),
      ],
      south: [
        core('console'),
        specimen,
        observation(
          [
            ['bw_treatment_bed', -1],
            ['bw_med_cart', 1.4],
          ],
          VIOLET,
        ),
        core('suits'),
        vitals(VIOLET),
        door('med_sign_zabiegowe', VIOLET),
        specimen,
      ],
      pier: 'med_wall_panel',
      upper: 'run32_panel',
      ceiling: 'run31_ceiling',
      inset: [0.3, 0.3],
      depth: 0.9,
    }),
    w.a + 0.3,
    w.b - 0.3,
    4.7,
    8,
    'neon_violet',
  );
  // Sztuczny świetlik nad konsolą: panele w ramach.
  box(140, 7.8, 0, 8, 0.16, 5, 'light_panel');
  for (const x of [136, 138, 140, 142, 144])
    span(x - 0.05, x + 0.05, 7.62, 7.74, -2.6, 2.6, 'run31_graphite');
  for (const z of [-2.55, 0, 2.55])
    span(135.95, 144.05, 7.62, 7.74, z - 0.05, z + 0.05, 'run31_graphite');
  for (const x of [137, 143]) light(x, 6.6, 0, WHITE, 62, 16);
  // Uchwyty wieżyczek pod stropem.
  for (const x of [131, 149]) {
    box(x, 7.05, -4, 1.3, 1.9, 1.3, 'run31_graphite');
    box(x, 6.17, -4, 1.36, 0.12, 1.36, 'hazard');
  }
  D.outline(140, 0, 4.6, 3.6);
  decal('fus_dielectric_floor_mat', 140, 0, 3.2, 2.6, 0, 0.9);
  const n = { face: 13, into: -1 },
    s = { face: -13, into: 1 };
  against('lab_mainframe_console', s, 134.6);
  against('bw_lab_analyzer_bench', n, 146);
  against('fus_cryopump_unit', n, 128.6);
  against('trm_control_cabinet', s, 153.4);
  decal('med_floor_cross', 132, 0, 2.6, 2.6, -HALF_PI, 0.7);
  decal('med_floor_cross', 148, 0, 2.6, 2.6, -HALF_PI, 0.7);
  fx('drip', 146, 7.4, 3, 3);
}

// ================================================================ 7. Centralna Hala Kalibracji (156–192)
crossWall(156, 18, 9, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    {
      pier: 'med_wall_panel',
      half: 13,
      top: 8,
      bays: [clean('pass'), core('suits'), core('console')],
    },
    {
      pier: 'run31_ivory',
      bays: [shield, busbar, core('coils')],
    },
  ],
}).sign('neon', 'med_sign_kalibracja', 0, 5.5, 4.2, 1.3, WHITE, 0.12);
floor(156, 192, -5, 5, 'fus_reactor_floor');
for (const s of [-1, 1]) {
  const z = (p, q) => [Math.min(s * p, s * q), Math.max(s * p, s * q)];
  span(156, 192, -1, 0, ...z(5, 5.2), 'trim');
  floor(156, 192, ...z(5.2, 15.8), 'fus_control_tile');
  span(156, 192, -1, 0, ...z(15.8, 16), 'trim');
  floor(156, 192, ...z(16, 18), 'run32_mesh');
}
{
  const tech = module('lab_x51_tech_wall', 4, 3.1);
  crown(
    room(156, 192, 18, 9, {
      north: [
        vitals(BLUE),
        busbar,
        observation(
          [
            ['fus_main_control_desk', 0],
            ['lab_cryo_server_rack', 2],
          ],
          BLUE,
        ),
        shield,
        tech,
        vitals(BLUE),
        busbar,
      ],
      south: [
        tech,
        vitals(BLUE),
        busbar,
        observation(
          [
            ['lab_cryo_server_rack', -1.8],
            ['lab_cryo_server_rack', -0.3],
            ['fus_diagnostic_console', 1.4],
          ],
          BLUE,
        ),
        vitals(BLUE),
        tech,
        shield,
      ],
      pier: 'run31_ivory',
      upper: 'fus_shield_panel',
      ceiling: 'run31_graphite',
      inset: [0.3, 0.3],
      depth: 0.9,
    }),
    156.3,
    191.7,
    5,
    9,
    'neon_blue',
  );
}
// Strop: kasetony w polach 12 × 12, w osi pierścień lamp nad stanowiskiem K-112.
for (const x of [162, 174, 186])
  for (const z of [-12, 12]) {
    put('fus_ceiling_coffer_bay', x, 9 - 0.72, z, 0, 1.2);
    light(x, 7.4, z, WHITE, 60, 18);
  }
for (const x of [168, 180])
  span(x - 0.2, x + 0.2, 8.5, 9, -18, 18, 'run31_graphite');
for (const z of [-5.5, 5.5])
  span(156.3, 191.7, 8.56, 9, z - 0.2, z + 0.2, 'run31_graphite');
for (const x of [161, 187]) {
  put('fus_highbay_light_strip', x, 9 - STRIP, 0);
  light(x, 7.6, 0, WHITE, 56, 17);
}
put('run31_ring_d', 174, 6.6, 0);
for (const [dx, dz] of [
  [2.85, 0],
  [-2.85, 0],
  [0, 2.85],
  [0, -2.85],
])
  box(174 + dx, 8.2, dz, 0.09, 1.7, 0.09, 'rubber');
light(174, 6, 0, WHITE, 90, 16);
light(174, 3, 0, BLUE, 30, 9);
for (const x of [164, 174, 184])
  for (const side of [-1, 1]) {
    const z = side * 5.5;
    // Kolumna technologiczna: płyty pancerne, świecące szczeliny i kołnierze.
    box(x, 4.5, z, 2, 9, 2, 'machine');
    box(x, 0.35, z, 2.5, 0.7, 2.5, 'run31_graphite');
    box(x, 0.72, z, 2.56, 0.08, 2.56, 'trim');
    for (const ox of [-1, 1])
      for (const oz of [-1, 1])
        box(x + ox * 0.93, 4.6, z + oz * 0.93, 0.3, 7.7, 0.3, 'run31_ivory');
    for (const y of [2.6, 5, 7.3])
      box(x, y, z, 2.3, 0.24, 2.3, 'run31_graphite');
    for (const [ox, oz, w, d] of [
      [1.01, 0, 0.04, 0.24],
      [-1.01, 0, 0.04, 0.24],
      [0, 1.01, 0.24, 0.04],
      [0, -1.01, 0.24, 0.04],
    ])
      box(x + ox, 3.8, z + oz, w, 2, d, 'neon_blue');
    light(x, 3.8, z - side * 1.7, BLUE, 26, 9);
    const debrisZ = side * 11;
    const apparatus =
      side === 1 ? 'lab_cocoon_breached' : 'wh_weapon_case_stack';
    furnishing(apparatus, x, 0, debrisZ, 0.8);
    level.debrisAnchors.push(
      v(x, 0.8 * boundsOf(apparatus).max[1] + 0.2, debrisZ),
    );
    if (side === 1) {
      decal('ab_glass_shards', x + 0.6, 9.6, 2.6, 2.6, x, 0.9);
      decal('puddle2', x - 0.8, 9.2, 3.2, 2.2, x, 0.7);
      light(x, 2.6, 10.4, GREEN, 9, 4.5);
    } else decal('floor_pallet_bay', x, debrisZ, 3.2, 2.4, 0, 0.8);
  }
// Puste stanowisko K-112.
box(174, 0.13, 0, 4, 0.26, 3, 'steel_grating', { walkable: true });
furnishing('off_office_chair', 174, 0.26, 0);
for (const side of [-1, 1])
  box(174, 0.28, side * 1.18, 3.7, 0.04, 0.14, 'neon_blue');
level.decals.push({
  texture: 'med_plaque_k112',
  position: v(174, 0.272, 0.9),
  size: { w: 1, h: 0.5 },
  yaw: -1.571,
  surface: 'floor',
  opacity: 1,
  lit: true,
});
decal('fus_floor_magnetic_hazard', 169.4, 0, 3.4, 3.4, 0, 0.85);
decal('med_floor_helix_logo', 160, 0, 4.6, 4.6, -HALF_PI, 0.8);
D.outline(174, 0, 6.4, 5.4);
for (const s of [-1, 1]) line(157, 191, s * 8.6);
// Zaplecze hali: baterie i szafy przy południowej ścianie, poza polem walki.
{
  const n = { face: 18, into: -1 };
  against('fus_capacitor_bank', n, 160.4);
  against('fus_capacitor_bank', n, 187.6);
  against('lab_cryo_server_rack', n, 168.6);
  against('lab_cryo_server_rack', n, 179.6);
  const s = { face: -18, into: 1 };
  against('fus_cryopump_unit', s, 160);
  against('fus_capacitor_bank', s, 187.6);
}
// Sterownia przy północnej ścianie, wejście z zachodniego biegu schodów.
box(177, 2.28, -15, 10, 0.24, 5, 'steel_grating', { walkable: true });
stairs(165.5, -15, 10, 1);
for (const x of [174.5, 179.5])
  box(x, 3.8, -12.6, 4.94, 2.8, 0.13, 'glass_clear');
box(182, 3.8, -15, 0.14, 2.8, 5, 'glass_clear');
for (const x of [172.06, 177, 181.94])
  span(x - 0.07, x + 0.07, 2.4, 5.3, -12.7, -12.5, 'run31_graphite');
span(172, 182.1, 5.2, 5.4, -12.72, -12.48, 'run31_graphite');
span(172, 182.1, 2.1, 2.42, -12.56, -12.46, 'hazard_stripes_worn');
for (const x of [173, 181])
  span(x - 0.12, x + 0.12, 0, 2.16, -12.9, -12.66, 'run31_graphite');
furnishing('fus_main_control_desk', 179.7, 2.4, -16.75);
put('trm_led_bar_violet', 177, 4.9, -17.8, 0, 1.6);
light(177, 4.6, -15.6, VIOLET, 34, 9);
put('trm_led_bar_blue', 177, 2.04, -13.4, 0, 1.4);
light(177, 1.6, -13.6, BLUE, 26, 8);
fx('sparks', 184, 7, 5.5, 1);
fx('steam', 164, 0, 10, 3);
fx('steam', 187, 0, -14, 2);

// ================================================================ 8. Winda towarowa (192–208)
crossWall(192, 18, 9, {
  t: 0.3,
  gap: 3,
  clear: 4.6,
  faces: [
    { pier: 'run31_ivory', bays: [core('coils'), busbar, shield] },
    { pier: 'lab_bunker_concrete', half: 7, top: 6, bays: [clean('hatch')] },
  ],
}).sign('neon', 'med_sign_winda', 0, 5.5, 3.6, 1.2, AMBER, 0.12);
floor(192, 208, -7, 7, 'lab_epoxy_floor');
crown(
  room(192, 208, 7, 6, {
    north: [manifold, module('trm_parcel_shelf', 2.44, 2.3), manifold],
    south: [manifold, module('trm_parcel_shelf_b', 2.44, 2.3), manifold],
    pier: 'lab_bunker_concrete',
    ceiling: 'run31_graphite',
    inset: [0.3, 0],
  }),
  192.3,
  207.8,
  4.4,
  6,
  'neon_amber',
);
solid(207.85, 208.15, 0, 6, -7, 7);
D.wall({
  axis: 'z',
  face: 207.85,
  into: -1,
  from: -7,
  to: 7,
  top: 6,
  bays: [
    plate('mtr_sign_exit', 0.7),
    flush('bw_freight_lift_frame', 5.1, 4.3),
    plate('bio_hazard_sign', 1),
  ],
  pier: 'lab_bunker_concrete',
  upper: 'lab_bunker_concrete',
  collision: false,
  depth: 1.2,
}).sign('neon', 'arrow', 4.4, 3.9, 1.8, 0.75, GREEN, 0.1);
for (const x of [196, 204])
  for (const z of [-5, 5]) box(x, 0.12, z, 2, 0.24, 1, 'tread_plate');
box(201, 0.12, 0, 10, 0.24, 7, 'steel_grating', { walkable: true });
for (const s of [-1, 1])
  pair(s, 196, 206, 0.24, 0.27, 3.3, 3.5, 'hazard_stripes_worn');
span(195.96, 196, 0.02, 0.24, -3.5, 3.5, 'hazard_stripes_worn');
ceiling(192, 208, 7, 6, [0], { power: 44, range: 14 });
for (const x of [197, 205]) {
  put('trm_led_bar_amber', x, 5.72, 0, HALF_PI, 1.1);
  light(x, 4.2, 0, AMBER, 40, 12);
}
decal('floor_arrow', 194.4, 0, 2.4, 2.4, -HALF_PI, 0.85);
fx('steam', 206, 0, -4.6, 2);

for (const [key, name, a, b, width] of rooms)
  level.sections.push({ id: key, name, zone: zone((a + b) / 2, b - a, width) });
for (const [x, z] of [
  [202, 2],
  [204, -2],
  [197, 2.4],
])
  level.objectiveNpcs.push({
    objective: 'ewakuacja',
    spawn: v(x, 0.24, z),
    yawDeg: -90,
  });
const files = new Map();
const waves = (key, room, points, groups, extra = {}) => {
  const [, , a, b, w] = rooms.find((r) => r[0] === room);
  const wave = 'm13' + key;
  level.encounters.push({
    id: key,
    zone: zone((a + b) / 2, b - a - 0.5, w),
    wave,
    spawnPoints: points,
    ...extra,
  });
  files.set('waves/' + wave, {
    id: wave,
    firstBreakS: 0,
    breakS: 0,
    maxAlive: 6,
    minSpawnDistance: 1,
    spawnPoints: points,
    waves: [
      {
        spawnIntervalS: 0.5,
        groups: groups.map(([enemy, count]) => ({ enemy, count })),
      },
    ],
  });
  return wave;
};
waves(
  'Magazyn',
  'magazyn',
  [v(35, 0, 2), v(39, 0, -2)],
  [
    ['gunner', 2],
    ['shielder', 1],
  ],
);
waves(
  'Galeria',
  'skrzydlo-zach',
  [v(80, 3.6, -3), v(80, 3.6, 3)],
  [['gunner', 2]],
  { spawnHeightM: 3.6 },
);
waves(
  'Obstawa',
  'skrzydlo-pln',
  [v(145, 0, 3), v(150, 0, -2)],
  [
    ['executor', 1],
    ['shielder', 1],
  ],
);
/** Stałe stanowisko wieżyczki; drugi punkt po przeciwnej stronie alei na wyższą trudność. */
const mounted = (x) => ({
  deployment: { turret: [v(x, 0, -4), v(x, 0, 4)] },
  mounted: ['turret'],
});
waves('Wieze', 'skrzydlo-pln', [v(131, 0, -4)], [['turret', 1]], {
  ...mounted(131),
  spawnHeightM: 4.7,
});
// Każda wieża ma własny zaczep, także przy identycznym seedzie losowania spawnu.
level.encounters.push({
  ...level.encounters.find((e) => e.id === 'Wieze'),
  ...mounted(149),
  id: 'Wieza-wschodnia',
  spawnPoints: [v(149, 0, -4)],
});
const objectives = [],
  positions = {};
const wings = rooms.filter((row) => row[0].startsWith('skrzydlo'));
for (const [i, [key, label, a, b]] of wings.entries()) {
  const position = v(i === 1 ? b - 3 : (a + b) / 2, 0, i === 1 ? 5 : 0);
  positions[key] = position;
  for (const side of [-1, 1])
    box(
      position.x + side * 1.68,
      0.62,
      position.z,
      0.08,
      1.24,
      2.1,
      'glass_clear',
      {
        visible: false,
      },
    );
  const entries = [0, 0.56].map((atProgress, j) => ({
    atProgress,
    wave: waves(
      ['Wsch', 'Zach', 'Pln'][i] + (j + 1),
      key,
      [
        v(position.x - 6, 0, position.z + 2),
        v(position.x - 4, 0, position.z - 3),
      ],
      [
        ['assaulter', 2],
        [j ? 'drone' : 'gunner', 1],
      ],
      { saboteurs: 2, reinforcementFor: key + ':' + j },
    ),
  }));
  objectives.push({
    kind: 'shutdown',
    id: key,
    label,
    position,
    holdS: 2.5,
    stabilizeS: 15,
    interruptRadiusM: 2.5,
    interruptS: 1,
    interruptPenalty: 0.5,
    suppressRadiusM: 25,
    suppressS: 20,
    capsules: wingCapsules[i],
    unlockAfter: i ? [wings[i - 1][0]] : [],
    waves: entries,
  });
}
const finalWing = wings[2][0];
positions.rejestr = v(177, 2.4, -15);
positions.lind = v(179);
positions.dokumenty = v(181, 0, 1.8);
positions.ewakuacja = v(201, 0.24);
objectives.push(
  {
    kind: 'interact',
    id: 'rejestr',
    label: 'Zgraj rejestr zakupów',
    position: positions.rejestr,
    holdS: 2,
    optional: true,
    unlockAfter: [finalWing],
  },
  { kind: 'killBoss', id: 'lind', label: 'Pokonaj dr Agatę Lind' },
  {
    kind: 'interact',
    id: 'dokumenty',
    label: 'Pobierz dokumenty dostaw',
    position: positions.dokumenty,
    holdS: 3,
    unlockAfter: ['lind'],
  },
  {
    kind: 'exit',
    id: 'ewakuacja',
    label: 'Ewakuuj ocalałych',
    position: positions.ewakuacja,
    yaw: -1.571,
    holdS: 1,
    unlockAfter: ['dokumenty'],
  },
);
waves('Lind', 'hala', [positions.lind], [['lind', 1]], {
  zone: zone(175, 20, 20),
  bossFor: 'lind',
  after: { kind: 'objective', id: finalWing },
});
level.objectiveOrder = objectives.map((o) => o.id);
level.objectivePositions = positions;
for (const [name, x, after] of [
  ['start', 3],
  ['przed-wsch', 43],
  ['przed-zach', 75, wings[0][0]],
  ['przed-pln', 123, wings[1][0]],
  ['przed-hala', 155, finalWing],
  ['po-walce', 177, 'lind'],
]) {
  level.checkpoints.push({
    id: name,
    position: v(x),
    zone: zone(x, name === 'po-walce' ? 32 : 3, name === 'po-walce' ? 36 : 16),
    yawDeg: -90,
    ...(after ? { after: { kind: 'objective', id: after } } : {}),
  });
}
for (const [x, key, kind] of [
  [44, 'Magazyn', 'encounter'],
  [76, wings[0][0]],
  [108, wings[1][0]],
  [156, finalWing],
  [192, 'lind'],
]) {
  level.gates.push({
    id: 'grodz-' + x,
    block: {
      position: v(x, 3.5),
      size: v(0.4, 7, 6),
      material: 'lab_bunker_concrete',
    },
    after: { kind: kind ?? 'objective', id: key },
  });
}
groundDecals(level);
function missionData() {
  const source = readFileSync('docs/fabula/misje/misja-13-kamerton.md', 'utf8')
    .split('## Dialogi')[1]
    .split('## Nagrody')[0];
  function lines(section) {
    return source
      .split(section)[1]
      .split('### ')[0]
      .split(/\r?\n/)
      .flatMap((line) => {
        const match = line.match(/^\*\*([^:*]+):\*\* (.+)$/u);
        if (!match) return [];
        const name = match[1].split(' (')[0];
        return [
          {
            speaker: name === 'Agata Lind' ? 'lind' : name.toLowerCase(),
            text: match[2],
          },
        ];
      });
  }
  const r = lines('### W trakcie'),
    briefing = lines('### Odprawa'),
    debrief = lines('### Po misji');
  if (r.length !== 22) throw Error('Sprawdź podział radia: ' + r.length);
  const radio = [];
  const msg = (trigger, ...lines) => radio.push({ trigger, lines });
  msg('enterSection:sluza', r[0]);
  msg('enterSection:magazyn', briefing[5]);
  msg('enterSection:skrzydlo-wsch', briefing[1]);
  msg('enterSection:skrzydlo-zach', r[1]);
  msg('enterSection:bufor', briefing[3]);
  msg('enterSection:skrzydlo-pln', r[6]);
  for (const [i, [key]] of wings.entries()) {
    msg('objective:' + key + ':started', ...(i === 0 ? [r[1], r[2]] : [r[2]]));
    msg('objective:' + key + ':interrupted', {
      ...r[2],
      shortText: 'Nie pozwól im przerwać połączenia przy konsoli.',
    });
    msg(
      'objective:' + key + ':done',
      ...(i === 0 ? r.slice(3, 5) : i === 1 ? r.slice(5, 7) : [r[4]]),
    );
  }
  msg(
    'enterSection:hala',
    briefing.find((l) => l.speaker === 'ida'),
    ...r.slice(7, 10),
  );
  msg('boss:phase:2', ...r.slice(10, 12));
  msg('boss:phase:3', ...r.slice(12, 15));
  msg('boss:defeated', ...r.slice(15, 18));
  msg('objective:dokumenty:done', ...r.slice(18, 21));
  msg('enterSection:winda', r[21]);
  files.set('missions/' + id, {
    id,
    number: 13,
    act: 2,
    sectorId: 'bulwar',
    level: id,
    title: 'Kamerton',
    summary: 'Odłącz kapsuły Zakładu Kalibracji i odbij więźniów Helixa.',
    requires: ['m12-sluza'],
    layers: 8,
    enemies: [
      'gunner',
      'shielder',
      'turret',
      'drone',
      'executor',
      'assaulter',
      'lind',
    ],
    fixedNodes: [
      {
        layer: 8,
        type: 'combat',
        roomId: 'combatCorridor',
        objectives: level.objectiveOrder,
        final: true,
      },
    ],
    objectives,
    briefing,
    debrief,
    radio,
    hints: [
      {
        id: 'skrypt',
        trigger: 'enterSection:skrzydlo-wsch',
        text: 'Przytrzymaj {power2} przy konsoli, żeby wgrać skrypt Wolan.',
      },
      {
        id: 'kolumny',
        trigger: 'enterSection:hala',
        text: 'Schowaj się za kolumną, kiedy Lind ładuje Pchnięcie albo Chwyt.',
      },
      {
        id: 'bariera',
        trigger: 'encounter:Lind:started',
        text: 'Obejdź Barierę dashem lub rozbij ją ciężkim ciosem.',
      },
    ],
    bonuses: [
      {
        id: 'zakupy',
        kind: 'objectiveDone',
        label: 'Rejestr zakupów',
        objective: 'rejestr',
        until: 'lind',
        reward: { data: 25 },
      },
      {
        id: 'bez-przerwan',
        kind: 'noInterrupt',
        label: 'Nieprzerwane wygaszanie',
        objectives: wings.map((r) => r[0]),
        reward: { data: 10 },
      },
    ],
    rewards: { firstClear: { data: 160 } },
    splashAct: 3,
  });
}
if (LEVEL_ONLY) files.clear();
else missionData();
{
  const F = finisher(level);
  F.avoid(21.4, -6.2, 2);
  const LAB = [
    'lab_cryo_server_rack',
    'run8_wall_console',
    'trm_control_cabinet',
    'fus_capacitor_bank',
    'run25_wall_lab',
    'trm_crate_bio',
  ];
  const STORE = [
    'wh_pallet_rack',
    'trm_parcel_shelf',
    'trm_crate_bio',
    'trm_pallet_wrapped',
  ];
  F.hug(17, 43, STORE, { space: 1.6 });
  F.hug(45, 107, LAB, { space: 2.2 });
  F.hug(109, 123, ['city_vending', 'met_bench_station', 'brk_lockers'], {
    lane: 2.6,
    space: 1.4,
  });
  F.hug(125, 155, LAB, { space: 2.2 });
  F.hug(157, 191, LAB, { space: 2.2 });
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
files.set('levels/' + id, level);
for (const [path, data] of files)
  writeFileSync(
    'src/data/' + path + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
console.log(
  Object.fromEntries(
    [
      'blocks',
      'lights',
      'decor',
      'decals',
      'signs',
      'sections',
      'debrisAnchors',
    ].map((k) => [k, level[k].length]),
  ),
);
