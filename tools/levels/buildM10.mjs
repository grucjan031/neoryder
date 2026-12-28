// M10: node tools/levels/buildM10.mjs (z katalogu repozytorium); `--data` zapisuje też fale i misję.
import { readFileSync, writeFileSync } from 'node:fs';
import {
  aspectOf,
  boundsOf,
  dresser,
  LEVEL_ONLY,
  pile,
  groundDecals,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';

const ID = 'm10-archiwum';
const v = (x, y = 0, z = 0) => ({ x, y, z });
const zone = (x, length, z = 0, width = 24) => ({
  kind: 'box',
  position: v(x, 5, z),
  size: v(length, 18, width),
});
const objective = (id) => ({ kind: 'objective', id });
const encounter = (id) => ({ kind: 'encounter', id });
const level = {
  id: ID,
  name: 'Taras — stare archiwum Helixy',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'terraceRain',
  ambience: [
    { kind: 'rumble', position: { x: 14, y: 2, z: 1 }, radiusM: 22 },
    { kind: 'hum', position: { x: 126, y: 5, z: -2 }, radiusM: 25 },
    { kind: 'screens', position: { x: 178, y: 5, z: 1 }, radiusM: 24 },
  ],
  playerSpawn: v(5),
  maxAlive: 12,
  staticBatching: true,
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
  objectiveOrder: ['sluza', 'transfer', 'rdzen', 'exit'],
  objectivePositions: {
    sluza: v(150, 4),
    transfer: v(178, 4),
    rdzen: v(188, 4),
    exit: v(244),
  },
  objectiveAfter: {
    sluza: encounter('straz-archiwum'),
    exit: encounter('blokada-szybu'),
  },
};
const block = (x, y, z, sx, sy, sz, material = 'concrete', extra = {}) => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
  ...extra,
});
const D = dresser(level);
const { box, hull, put, stand, light: lamp, decal, against } = D;
const WHITE = '#dce8ff',
  GREEN = '#6dff4a',
  AMBER = '#ffae1a',
  BLUE = '#3d7bff',
  HALF_PI = Math.PI / 2;
const light = (x, y, z, color = WHITE, intensity = 32, range = 16, floorY) =>
  lamp(
    x,
    y,
    z,
    color,
    intensity,
    range,
    floorY === undefined ? {} : { floorY },
  );
const marking = (texture, x, y, z, w, h, yaw = -HALF_PI, opacity) =>
  decal(texture, x, z, w, h, yaw, opacity, { y: y + 0.012 });
function ramp(start, end, fromY, toY, width = 8) {
  const angle = Math.atan2(toY - fromY, end - start);
  const at = (across, up, thick, w, material, extra) =>
    box(
      (start + end) / 2 + Math.sin(angle) * (0.2 - up),
      (fromY + toY) / 2 - Math.cos(angle) * (0.2 - up),
      across,
      Math.hypot(end - start, toY - fromY),
      thick,
      w,
      material,
      { rotation: v(0, 0, angle), ...extra },
    );
  at(0, 0, 0.4, width, start === 96 ? 'vlt_floor_slab' : 'steel_grating', {
    walkable: true,
  });
  // Stopnice świetlne na obu krawędziach: podjazd czytelny z dołu.
  for (const s of [-1, 1])
    at(
      s * (width / 2 + 0.05),
      0.18,
      0.07,
      0.1,
      start === 96 ? 'light_white' : 'neon_amber',
      {},
    );
}

// ---------- Układ bez zmian. Dolny poziom techniczny pozostaje ciągły także pod galerią.
const SECTIONS = [
  ['winda', 'Winda towarowa', 0, 28, 10, 6, 'run31_deck'],
  ['pasaz', 'Pasaż Tarasu', 28, 96, 24, 0, 'vlt_floor_slab'],
  ['wieza', 'Wieża badawcza', 96, 156, 24, 13, 'brk_floor_epoxy'],
  ['archiwum', 'Serwerownia archiwum', 156, 204, 28, 13, 'concrete'],
  ['szyb', 'Szyb techniczny', 204, 252, 16, 12, 'run31_deck'],
];
for (const [id, name, start, end, width, roof, floor] of SECTIONS) {
  const center = (start + end) / 2;
  const promenade = id === 'pasaz' || id === 'wieza';
  level.sections.push({ id, name, zone: zone(center, end - start, 0, width) });
  for (let x = start; x < end; x += 4) box(x + 2, -0.5, 0, 4, 1, width, floor);
  for (const side of [-1, 1]) {
    hull(
      center,
      roof ? roof / 2 : 1,
      side * (width / 2 + 0.4),
      end - start,
      roof || 2,
      0.8,
    );
    // Niewidoczna bariera krawędzi pasażu nad przepaścią.
    if (!roof) hull(center, 5, side * (width / 2 + 0.5), end - start, 10, 0.2);
  }
  if (roof) {
    box(
      center,
      roof + 0.25,
      0,
      end - start,
      0.5,
      width + 1,
      'metal',
      id === 'wieza' ? { visible: false } : {},
    );
    level.rainShelters.push({
      position: v(center, roof / 2),
      size: v(end - start, roof, width),
    });
  }
  for (let x = start + 6; x < end; x += 10) {
    const floorY = Math.min(
      4,
      Math.max(0, (x - 96) / 4),
      Math.max(0, (220 - x) / 4),
    );
    if (promenade) {
      const side = (x - start - 6) % 20 === 0 ? 1 : -1;
      // Po bokach wąskiej rampy posadzka techniczna nadal ma wysokość 0.
      const edgeY = x < 112 ? 0 : 4;
      put('city_street_lamp', x, edgeY, side * 7.4, side > 0 ? Math.PI : 0);
      hull(x, edgeY + 2, side * 7.4, 0.26, 4, 0.26);
      light(x, edgeY + 4.25, side * 7.1, WHITE, 26, 13, edgeY);
    } else if (id === 'archiwum') {
      put('vlt_ring_lamp', x, 11.2, 0);
      box(x, 12.1, 0, 0.06, 1.8, 0.06, 'metal');
      light(x, 8.7, 0, WHITE, 52, 20, floorY);
    } else {
      const y = roof - 0.55;
      put('wh_ceiling_lamp', x, y, 0, HALF_PI);
      if (roof > 8)
        for (const dx of [-0.7, 0.7])
          box(x, roof - 0.05, dx, 0.05, 0.4, 0.05, 'metal');
      light(
        x,
        y - 0.3,
        0,
        WHITE,
        roof > 8 ? 70 : 34,
        roof > 8 ? 22 : 16,
        floorY,
      );
    }
    if (floorY === 0 || floorY === 4)
      marking('floor_arrow', x, floorY, 0, 2, 2);
  }
}
hull(-0.5, 4, 0, 1, 8, 12);
hull(252.5, 6, 0, 1, 12, 18);

// ---------- Winda towarowa: czysty beton i moduły Helixy, w głębi szyb, którym przyjechał Kurier.
const module3 = (model, h = 3.6, extra = {}) => ({
  w: 3,
  h,
  back: 'metal',
  items: [{ model }],
  ...extra,
});
const LAB = {
  pier: 'run31_concrete',
  upper: 'run31_concrete',
  depth: 0.4,
  behind: 0.35,
  collision: false,
  group: 2,
};
const labBays = [
  module3('run31_wall_duct'),
  module3('run31_wall_panel'),
  module3('run31_wall_screen'),
  module3('run31_wall_rib'),
];
for (const s of [-1, 1]) {
  const f = D.wall({
    ...LAB,
    face: s * 5,
    into: -s,
    from: 0,
    to: 28,
    top: 6,
    bays: s < 0 ? labBays : [...labBays.slice(2), ...labBays.slice(0, 2)],
  });
  f.slab(0, 28, 4.5, 4.62, 0.09, 0, 'neon_blue');
  f.poster(
    s < 0 ? 'mtr_ad_atrium' : 'mtr_ad_helixa',
    s < 0 ? 22 : 9,
    5.28,
    s < 0 ? 1.05 : 1.1,
  );
}
const liftBay = (scale, material = 'steel_grating') => ({
  w: 5.04 * scale,
  h: 4.22 * scale,
  back: material,
  depth: 0.92 * scale,
  items: [{ model: 'bw_freight_lift_frame', scale, out: -0.35 * scale }],
  on(f, u, _n, base) {
    f.mount('trm_led_bar_blue', u, base + 3.7 * scale, -0.62 * scale, 0.8);
  },
});
D.wall({
  ...LAB,
  axis: 'z',
  face: 0,
  into: 1,
  from: -5,
  to: 5,
  top: 6,
  bays: [liftBay(1)],
  depth: 1.4,
}).sign('neon', 'med_sign_winda', 0, 5.1, 2.6, 0.98, WHITE, 0.07);
{
  const north = { face: -5, into: 1 },
    south = { face: 5, into: -1 };
  stand('city_generator', 17, -4.2);
  against('trm_pallet_wrapped_b', south, 12.2);
  against('run31_crate', south, 14.6);
  against('lab_hazmat_suit_rack', north, 10.4);
  against('run31_cart', north, 22.4);
  // Portal na Taras: rama, tablica i taśma krawędzi.
  for (const s of [-1, 1]) box(27.86, 3, s * 4.86, 0.5, 6, 0.28, 'light_white');
  box(27.7, 5.72, 0, 0.5, 0.5, 9.6, 'trim');
}

// ---------- Pasaż: parapet z balustradą nad przepaścią, szklarnie po bokach, cichy pas za osłonami.
for (const s of [-1, 1]) {
  const rail = D.frame({ face: s * 12, into: -s });
  rail.slab(28, 112, 0, 0.95, 0, -0.8, 'run31_concrete');
  rail.slab(28, 112, 0.95, 1.05, 0.05, -0.85, 'trim');
  for (let x = 30; x < 112; x += 4)
    rail.mount('bw_glass_balustrade', x, 1.05, -0.4);
  rail.slab(28, 112, 0.12, 0.18, 0.03, 0, 'neon_blue');
}
const BEDS = [
  'bio_fern',
  'bio_bush',
  'bio_flowers_violet',
  'bio_fern_lime',
  'bio_bush_blue',
  'bio_flowers_gold',
];
for (const x of [40, 58, 76])
  for (const side of [-1, 1]) {
    // Szklarnia: dach i ściany szczytowe zatrzymują to samo co dawniej, widać ramę, szybę i rośliny.
    box(x, 2.4, side * 10, 10, 0.1, 2.96, 'glass_clear');
    for (const z of [8.55, 10, 11.45])
      box(x, 2.36, side * z, 10.1, 0.2, 0.1, 'trim');
    for (const dx of [-5, -2.5, 0, 2.5, 5])
      box(x + dx, 2.37, side * 10, 0.1, 0.22, 2.86, 'trim');
    for (const dx of [-5, 5]) {
      box(x + dx, 0.45, side * 10, 0.2, 0.9, 3, 'run31_concrete');
      box(x + dx, 1.65, side * 10, 0.08, 1.5, 2.9, 'lab_cleanroom_wall');
      for (const z of [8.55, 10, 11.45])
        box(x + dx, 1.62, side * z, 0.14, 1.5, 0.1, 'trim');
      box(x + dx, 1.55, side * 10, 0.12, 0.07, 3, 'trim');
    }
    const sign = D.frame({ axis: 'z', face: x - 5.04, into: -1 });
    sign.poster(
      side < 0
        ? 'bio_board_rules'
        : D.next(['bio_board_tree', 'bio_board_butterfly', 'bio_board_snake']),
      side * 9.3,
      1.62,
      1.1,
      0.04,
    );
    sign.poster('mtr_ad_helixa', side * 10.7, 1.62, 1.3, 0.04);
    // Grządka wzdłuż parapetu.
    box(x, 0.28, side * 11.5, 9.4, 0.56, 0.96, 'run31_concrete');
    box(x, 0.58, side * 11.5, 9.1, 0.06, 0.74, 'excavation_dirt');
    for (let i = 0; i < 6; i++)
      put(
        D.next(BEDS),
        x - 3.9 + i * 1.56,
        0.58,
        side * 11.5,
        i * 1.3,
        0.5 + (i % 3) * 0.07,
      );
    put('trm_led_bar_green', x - 2.4, 2.3, side * 10.9, 0, 0.9);
    put('trm_led_bar_green', x + 2.4, 2.3, side * 10.9, 0, 0.9);
    light(x, 2, side * 10.6, GREEN, 14, 8);
    put('city_vent_grate', x - 2, 0, side * 9.4);

    level.ambientFx.push({
      kind: 'steam',
      position: v(x - 2, 0.07, side * 9.4),
      rate: 1,
    });
  }
// Koryta ogrodowe za parapetem, w przerwach między fasadami: żywe krzewy zamiast strzyżonych brył.
for (const [i, x] of [44.8, 52.3, 69.7, 76.9].entries())
  for (const side of [-1, 1]) {
    box(x, 1.2, side * 13.9, 7, 1.9, 1.6, 'concrete_raw_cast');
    for (const [dx, model, scale] of [
      [-2.4, 'bio_bush', 0.95],
      [-0.6, i % 2 ? 'bio_bamboo' : 'bio_banana_low', 0.8],
      [1, 'bio_bush_blue', 1],
      [2.5, 'bio_fern', 0.9],
    ])
      put(model, x + dx * side, 2.12, side * 13.9, dx, scale);
  }
const PLANTER = pile(['mall_planter', 0, 0, 0, 0, 0.92]);
const cover = (x, y, z, build = PLANTER) =>
  D.cover(x, z, 3, 1.1, 1.2, build, y);
for (const x of [40, 58, 76]) {
  cover(x, 0, -5.5);
  cover(x + 6, 0, 4.5, pile(['gol_barrier', 0, 0, 0, 0, 0.98]));
}
// Zatoki między szklarniami: ławki, donice, totemy informacyjne przy parapecie.
for (const [i, x] of [48.8, 67, 85.4, 91].entries())
  for (const s of [-1, 1]) {
    const at = { face: s * 12, into: -s };
    against(
      ['mall_bench', 'res_ficus_planter', 'mall_bench', 'bw_info_totem'][
        (i + (s > 0 ? 1 : 0)) % 4
      ],
      at,
      x,
      { gap: 0.12 },
    );
    if (i % 2 === 0) against('bio_lamp_green', at, x + 1.9, { gap: 0.2 });
  }
for (const x of [31, 49, 66, 88]) {
  const f = D.frame({ face: -12, into: 1 });
  f.sign('neon', 'arrow', x, 0.62, 1.5, 0.6, GREEN, 0.05);
}
for (let x = 34; x < 94; x += 12)
  marking('mtr_guide_blue', x, 0, 1.9, 1, 9, -HALF_PI, 0.8);
for (const [x, z] of [
  [49, 6.4],
  [67, -6.2],
  [83, 6],
])
  marking('puddle1', x, 0, z, 1.6, 3.4, -1.2, 0.6);

// Czoła szerszych odcinków obok windy, serwerowni i szybu.
for (const s of [-1, 1]) {
  box(27.6, 1, s * 9.3, 0.8, 2, 7, 'run31_concrete');
  hull(27.6, 6, s * 9.3, 0.8, 8, 7);
  box(155.6, 6.5, s * 13.4, 0.8, 13, 2.8, 'run31_concrete');
  box(204.65, 6.5, s * 11.8, 0.8, 13, 6, 'run31_concrete');
}

// ---------- Kampus w tle: fasady za kolizją ścian, reklamy i zielony monogram Helixy.
const ADS = [
  'mtr_ad_helixa',
  'mtr_ad_atrium',
  'mtr_ad_nereida',
  'mtr_ad_puls',
  'mtr_ad_kurogane',
];
for (const x of [36, 61, 85, 106, 128, 148])
  for (const side of [-1, 1]) {
    const base = x >= 112 ? 4 : 0;
    box(x, base + 3.9, side * 14.8, 9, 7.8, 2.2, 'facade');
    const f = D.frame({ face: side * 13.7, into: -side });
    f.slab(x - 4.6, x + 4.6, base + 7.7, base + 7.95, 0.2, 0, 'trim');
    f.slab(x - 4.4, x + 4.4, base + 7.5, base + 7.58, 0.06, 0, 'neon_blue');
    const ad = D.next(ADS);
    f.slab(x - 3.6, x - 0.2, base + 3.3, base + 6.9, 0.1, 0, 'trim');
    f.poster(
      ad,
      x - 1.9,
      base + 5.1,
      aspectOf('posters', ad) > 1 ? 2 : 3.2,
      0.12,
    );
    for (const dx of [1.5, 2.7])
      f.slab(
        x + dx - 0.13,
        x + dx + 0.13,
        base + 4.1,
        base + 5.9,
        0.1,
        0,
        'neon_green',
      );
    f.slab(x + 1.63, x + 2.57, base + 4.88, base + 5.12, 0.1, 0, 'neon_green');
  }

// Dwa plany zabudowy widoczne nad niskimi parapetami pasażu.
for (const [x, z, width, top] of [
  [30, -28, 12, 16],
  [53, -37, 17, 29],
  [77, -25, 14, 19],
  [99, -33, 15, 35],
  [34, 32, 18, 24],
  [61, 24, 12, 14],
  [83, 36, 17, 30],
  [104, 26, 13, 20],
  [124, -29, 15, 24],
  [139, 32, 18, 33],
  [160, -26, 14, 28],
  [172, 25, 13, 24],
  [193, -37, 19, 39],
  [202, 38, 16, 32],
]) {
  const side = Math.sign(z);
  box(x, (top - 10) / 2, z, width, top + 10, 8, 'facade');
  box(x, top, z, width + 0.4, 0.4, 8.4, 'trim');
  put('city_roof_hvac_unit', x, top + 0.2, z);
  // Zachodnia ściana jest skierowana wprost na gracza idącego ku śluzie.
  if (x >= 124) box(x - width / 2, top - 1, z, 0.14, 0.28, 8, 'neon_green');
  for (let y = 6; y < top - 1; y += 8)
    box(
      x,
      y,
      z - side * 4,
      width + 0.1,
      0.16,
      0.2,
      y % 16 === 6 ? 'light_white' : 'trim',
    );
}
// Korona wieży wyrasta ponad śluzą. Dolny znak na nadprożu widać spod samej bramy.
box(163, 20.5, 0, 14, 14, 15, 'facade');
box(163, 30, 0, 10, 5, 10, 'metal');
for (const y of [15, 18, 26.5]) box(155.94, y, 0, 0.12, 0.35, 15, 'neon_green');
for (const [x, y, scale] of [
  [155.86, 22, 1],
  [155.44, 10.6, 0.54],
]) {
  for (const side of [-1, 1])
    box(
      x,
      y,
      side * 1.55 * scale,
      0.08,
      4.5 * scale,
      0.55 * scale,
      'neon_green',
    );
  box(x, y, 0, 0.08, 0.55 * scale, 2.5 * scale, 'light_white');
}

// Rama ogrodu z rynnami.
for (const x of [46, 70]) {
  box(x, 7, 0, 0.3, 0.3, 24, 'metal');
  for (const z of [-11.7, 11.7]) box(x, 3.5, z, 0.3, 7, 0.3, 'metal');
  for (const z of [-7, 0, 7])
    put('run24_ring_lamp', x, 6.85 - boundsOf('run24_ring_lamp').max[1], z);
  level.ambientFx.push({ kind: 'drip', position: v(x, 6.8, 11.4), rate: 3 });
}

// ---------- Wieża: podjazd na galerię +4 m, pod nią kondygnacja instalacyjna.
ramp(96, 112, 0, 4);
for (let x = 112; x < 204; x += 4)
  box(
    x + 2,
    3.75,
    0,
    4,
    0.5,
    x < 156 ? 24 : 28,
    x < 156 ? 'vlt_floor_slab' : 'x51_archive_floor',
    { walkable: true },
  );
for (const s of [-1, 1]) box(112.02, 3.74, s * 8, 0.1, 0.5, 7.8, 'trim');
const pipeBay = {
  w: 4.05,
  h: 3.45,
  back: 'mtr_tunnel_lining',
  items: [{ model: 'fus_wall_pipe_manifold', flush: true, scale: 0.94 }],
};
const busBay = {
  w: 4.05,
  h: 3.45,
  back: 'mtr_tunnel_lining',
  items: [{ model: 'fus_wall_power_busbar', flush: true, scale: 0.81 }],
};
for (const s of [-1, 1]) {
  D.wall({
    face: s * 12,
    into: -s,
    from: 112,
    to: 156,
    top: 3.5,
    bays: [pipeBay, busBay],
    pier: 'concrete',
    collision: false,
    depth: 0.4,
  });
  const rail = D.frame({ face: s * 12, into: -s });
  for (let x = 114; x < 156; x += 4)
    rail.mount('bw_glass_balustrade', x, 4, -0.1);
  rail.slab(112, 155.4, 3.5, 4.06, 0.02, -0.3, 'trim');
  rail.slab(112, 155.4, 3.68, 3.76, 0.05, 0.02, 'neon_blue');
  for (const x of [118, 134, 150]) {
    put('trm_led_bar_blue', x, 3.4, s * 7, 0, 1);
    light(x, 2.9, s * 7, BLUE, 14, 11, 0);
  }
}
for (const x of [116, 132, 148])
  for (const z of [-10, 10]) {
    const side = Math.sign(z);
    box(x, 6.5, z, 0.6, 13, 0.6, 'metal');
    box(x, 4.6, z, 0.72, 1.2, 0.72, 'hazard_stripes_worn');
    put('city_pipe_run', x + 0.1, 4, z - side * 0.34, side > 0 ? Math.PI : 0);
    // Pawilon laboratorium na skraju galerii: żaluzje, fluty, plakat i zielona listwa.
    box(x, 6.6, side * 12.4, 7, 5.2, 0.8, 'run31_concrete');
    box(x, 2, side * 12.75, 7, 3.99, 0.1, 'facade');
    const f = D.frame({ face: side * 12, into: -side });
    f.mount('run31_ext_louvre', x - 1.6, 4, 0);
    f.mount('run31_ext_flute', x + 1.6, 4, 0);
    f.sign(
      'neon',
      x === 148 && f.right > 0 ? 'arrow' : 'med_sign_diagnostyka',
      x,
      8.6,
      2.6,
      0.98,
      x === 148 ? GREEN : WHITE,
      0.06,
    );
    f.mount('trm_led_bar_green', x, 9.1, 0.2, 1.2);
    light(x, 8.8, side * 11.4, GREEN, 18, 10, 4);
  }
cover(124, 4, -4.5);
cover(138, 4, 4.5, pile(['gol_barrier', 0, 0, 0, 0, 0.98]));
for (const [x, s, model] of [
  [122.4, -1, 'mall_bench'],
  [124.6, 1, 'res_ficus_planter'],
  [139.6, -1, 'res_ficus_planter'],
  [141, 1, 'mall_bench'],
  [154.4, 1, 'res_ficus_planter'],
])
  against(model, { face: s * 11.9, into: -s }, x, { y: 4, gap: 0.12 });
for (const x of [117, 129, 141])
  marking('mtr_guide_blue', x, 4, 1.9, 1, 9, -HALF_PI, 0.8);
for (const [x, z] of [
  [121, 6],
  [134, -6.4],
  [146, 5.6],
])
  marking('puddle2', x, 4, z, 1.6, 3.4, -1.2, 0.55);

// Kondygnacja pod galerią: zaplecze techniczne kampusu przy ścianach, środek wolny.
for (const [model, x, s] of [
  ['run32_vacpump', 116.4, -1],
  ['run28_boiler', 122, -1],
  ['trm_pallet_wrapped_b', 128, -1],
  ['city_generator', 136, -1],
  ['run32_manifold', 144, -1],
  ['run32_drums', 151, -1],
  ['run31_exchanger', 118, 1],
  ['trm_pallet_wrapped', 125.6, 1],
  ['fus_cryopump_unit', 131.4, 1],
  ['run31_crate', 139, 1],
  ['run32_drums', 146, 1],
  ['run31_ups', 152, 1],
])
  against(model, { face: s * 12, into: -s }, x, { gap: 0.1 });
for (const [x, z] of [
  [126, 3],
  [142, -3],
])
  marking('puddle1', x, 0, z, 1.8, 3.6, 0.4, 0.6);

// ---------- Śluza: pełne przegrody na obu kondygnacjach, brama odblokowana panelem.
for (const s of [-1, 1]) {
  hull(156, 6, s * 8, 1, 12, 8);
  box(156, 1.74, s * 8, 1, 3.48, 8, 'concrete');
  hull(156, 3.75, s * 8, 1, 0.5, 8);
}
const PORTAL = {
  axis: 'z',
  base: 4,
  top: 12,
  collision: false,
  depth: 0.32,
  behind: 0.18,
  group: 2,
};
for (const s of [-1, 1]) {
  const span = { from: s < 0 ? -12 : 4, to: s < 0 ? -4 : 12 };
  const front = D.wall({
    ...PORTAL,
    ...span,
    face: 155.5,
    into: -1,
    bays: [module3('run31_ext_flute', 4), module3('run31_ext_louvre', 4)],
    pier: 'run31_concrete',
    upper: 'run31_concrete',
  });
  front.poster('mtr_ad_helixa', s * 8, 10, 3);
  D.wall({
    ...PORTAL,
    ...span,
    face: 156.5,
    into: 1,
    bays: [module3('run31_wall_rib'), module3('run31_wall_duct')],
    pier: 'x51_archive_wall',
    upper: 'x51_archive_wall',
  });
}
// Prześwit instalacyjny 20 cm pod grodzią; za mały dla kapsuły.
box(156, 1.84, 0, 1, 3.28, 8, 'metal');
box(156, 10.5, 0, 1, 3, 8, 'run31_concrete');
{
  const f = D.frame({ axis: 'z', face: 155.5, into: -1 });
  for (const s of [-1, 1])
    f.slab(s * 4 - 0.14, s * 4 + 0.14, 4, 9.1, 0.07, 0, 'hazard_stripes_worn');
  f.slab(-4.14, 4.14, 9.0, 9.18, 0.09, 0, 'trim');
  put('trm_led_bar_amber', 155.3, 9.05, 0, -HALF_PI, 1.7);
  light(154.8, 8.85, 0, AMBER, 26, 13, 4);
}
const leaf = (model, scale, x, y, z) => ({
  model,
  position: v(x, y, z),
  yaw: -HALF_PI,
  scale,
});
D.gate('gate-archiwum', block(156, 8, 0, 0.4, 8, 8), objective('sluza'), {
  models: [-2, 2].map((z) => leaf('kz_gate_shutter', 0.89, 156, 4, z)),
  open: 'roll',
});

// ---------- Archiwum: ściany teczek po strop, regały taśm i dysków sprzed piętnastu lat.
const files = {
  w: 4.04,
  h: 5.42,
  back: 'metal',
  items: [{ model: 'vlt_archive_wall', proud: 0.1 }],
};
const ARCHIVE_BAYS = [
  [
    files,
    files,
    module3('run31_wall_duct'),
    files,
    files,
    module3('run31_wall_screen'),
  ],
  [
    module3('run31_wall_screen'),
    files,
    files,
    module3('run31_wall_rib'),
    files,
    files,
  ],
];
for (const s of [-1, 1]) {
  const f = D.wall({
    face: s * 14,
    into: -s,
    from: 156,
    to: 204,
    base: 4,
    top: 9.8,
    bays: ARCHIVE_BAYS[s < 0 ? 0 : 1],
    pier: 'run31_concrete',
    upper: 'run31_concrete',
    collision: false,
    depth: 0.8,
    group: 2,
  });
  f.slab(156, 204, 9.8, 13, 0, -1.2, 'x51_archive_wall');
  f.slab(156, 204, 9.7, 9.95, 0.12, 0, 'trim');
  f.slab(156, 204, 0, 4, 0, -1.2, 'mtr_tunnel_lining');
  for (let x = 160; x < 204; x += 8) {
    f.mount('vlt_sconce', x, 7.6, 0.02, 1.4);
    put('vlt_cable_tray', x, 12.95, s * 11, 0);
  }
}
for (const x of [168, 180, 192])
  box(x, 12.75, 0, 0.5, 0.5, 27.9, 'overpass_concrete');
// Szafy: środek i krąg transferu zostają wolne, boki dają osłony. Bryła 2,4 × 3 × 2 m jak dotąd.
const RACKS = [
  'run31_rack_disk',
  'run31_rack_memory',
  'run31_rack_tall',
  'run31_rack_blade',
  'run31_rack_net',
  'run31_rack_dead',
];
for (const x of [164, 172, 184, 196])
  for (const z of [-9, 9]) {
    const side = Math.sign(z);
    hull(x, 5.5, z, 2.4, 3, 2);
    box(x, 4.08, z, 2.4, 0.16, 2, 'trim');
    for (const dx of [-0.6, 0.6])
      for (const dz of [-0.48, 0.48])
        put(D.next(RACKS), x + dx, 4.16, z + dz, dz > 0 ? 0 : Math.PI, 0.94);
    box(x, 6.98, z, 2.4, 0.1, 2, 'metal');
    for (const [dx, dz] of [
      [-1.16, -0.96],
      [1.16, -0.96],
      [-1.16, 0.96],
      [1.16, 0.96],
    ])
      box(x + dx, 5.55, z + dz, 0.07, 2.8, 0.07, 'metal');
    box(x, 9.9, z, 0.3, 5.8, 0.3, 'rust');
    put('trm_led_bar_amber', x, 7.3, z - side * 1.05, 0, 0.6);
    light(x, 7.25, z - side * 1.5, x % 16 === 4 ? AMBER : WHITE, 20, 11, 4);
  }
for (const [x, z, build] of [
  [
    170,
    -4.5,
    pile(
      ['vlt_card_catalog', -0.55, 0, 0, 0, 0.82],
      ['trm_crate_secure', 0.95, 0, HALF_PI, 0, 0.8],
    ),
  ],
  [182, 5, pile(['vlt_sarcophagus', 0, 0])],
  [194, -4.5, pile(['trm_crate_secure', -0.7, 0], ['trm_crate_bio', 0.85, 0])],
])
  cover(x, 4, z, build);
{
  const north = { face: -14, into: 1 },
    south = { face: 14, into: -1 };
  against('vlt_reading_desk', north, 167.8, { y: 4 });
  against('lab_classified_cabinet', south, 168, { y: 4 });
  against('lab_classified_cabinet', south, 169.7, { y: 4 });
  against('vlt_card_catalog', north, 178, { y: 4 });
  against('run31_tapes', south, 177.4, { y: 4 });
  against('run31_tapes', south, 178.7, { y: 4 });
  against('run31_cart', north, 190.2, { y: 4 });
  against('lab_classified_cabinet', south, 190.4, { y: 4 });
}
for (const [x, z, w] of [
  [166, -2.6, 1.2],
  [186.4, 3.2, 1.4],
  [199.6, 2.2, 1.2],
])
  marking('lab_redacted_papers', x, 4, z, w, w, x, 0.95);
D.frame({ face: -14, into: 1 }).poster(
  'med_nameplate_wolan',
  178,
  6.2,
  0.4,
  0.05,
  'decals',
);

// Rdzeń obok jasnego znacznika celu, żeby collider nie zasłaniał interakcji.
hull(188, 6, -3, 2.2, 4, 2.2);
box(188, 4.22, -3, 2.2, 0.44, 2.2, 'metal');
for (const dx of [-0.58, 0.58])
  for (const dz of [-0.58, 0.58])
    put('run31_column', 188 + dx, 4.44, -3 + dz, 0, 0.9);
box(188, 7.82, -3, 2.2, 0.36, 2.2, 'crane_paint');
box(188, 10.5, -3, 0.7, 5, 0.7, 'rust');
put('vlt_ring_low', 188, 9.1, -3, 0, 1.6);
light(188, 8.1, -1.6, AMBER, 26, 12, 4);

// Gródź szybu: cztery rolety pod wspólną belką.
D.gate('gate-szyb', block(204, 4, 0, 0.4, 8, 28), objective('rdzen'), {
  models: [-6.6, -2.2, 2.2, 6.6].map((z) =>
    leaf('trm_shutter', 0.98, 204, 4, z),
  ),
  open: 'roll',
});
box(204, 9.5, 0, 0.7, 1.4, 17.7, 'run31_concrete');
box(204, 11.6, 0, 0.6, 2.8, 17.7, 'x51_archive_wall');
D.frame({ axis: 'z', face: 203.65, into: -1 }).sign(
  'neon',
  'stn_sign_winda',
  0,
  9.5,
  2.8,
  1.05,
  WHITE,
  0.06,
);

// ---------- Szyb techniczny: osłony, szyny prądowe i kolektory; dolny pomost do windy.
ramp(204, 220, 4, 0);
for (const z of [-6.5, 6.5]) {
  box(212, 6, z, 1, 12, 1, 'metal');
  for (const y of [1.2, 6.4])
    box(212, y, z, 1.08, 0.7, 1.08, 'hazard_stripes_worn');
}
const shield = {
  w: 4.04,
  h: 4.85,
  back: 'metal',
  items: [{ model: 'fus_shield_wall_panel', flush: true }],
};
const bus = {
  w: 4.04,
  h: 4.25,
  back: 'metal',
  items: [{ model: 'fus_wall_power_busbar', flush: true }],
};
const pipes = {
  w: 4.04,
  h: 3.65,
  back: 'metal',
  items: [{ model: 'fus_wall_pipe_manifold', flush: true }],
};
for (const s of [-1, 1]) {
  const common = {
    face: s * 8,
    into: -s,
    from: 204,
    to: 252,
    collision: false,
    depth: 0.55,
    pier: 'fus_shield_panel',
    upper: 'fus_shield_panel',
    group: 2,
  };
  const f = D.wall({
    ...common,
    top: 5.4,
    bays: s < 0 ? [shield, bus, pipes] : [pipes, shield, bus],
  });
  D.wall({
    ...common,
    base: 5.4,
    top: 12,
    bays: [shield, shield, bus],
    group: 3,
  });
  f.slab(204, 252, 5.28, 5.5, 0.16, 0, 'trim');
  f.slab(204, 252, 5.1, 5.18, 0.05, 0, 'neon_amber');
}
D.cover(228, -4, 3, 1.1, 1.2, pile(['gol_barrier', 0, 0, 0, 0, 0.98]));
D.cover(
  234,
  4,
  3,
  1.1,
  1.2,
  pile(['trm_crate_secure', -0.7, 0], ['trm_crate_bio', 0.85, 0]),
);
{
  const north = { face: -8, into: 1 },
    south = { face: 8, into: -1 };
  against('trm_pallet_wrapped_b', south, 224.4);
  against('run31_ups', north, 233.6);
  against('run31_crate', north, 224.2);
  against('trm_pallet_wrapped', south, 246.4);
  against('run32_drums', north, 246.6);
}
D.gate(
  'gate-ewakuacja',
  block(240, 4, 0, 0.4, 8, 16),
  encounter('blokada-szybu'),
  {
    models: [-5.33, 0, 5.33].map((z) => leaf('trm_shutter', 1.185, 240, 0, z)),
    open: 'roll',
  },
);
box(240, 7.9, 0, 1.2, 3.8, 16, 'run31_concrete');
box(240, 6.02, 0, 1.24, 0.2, 15.9, 'hazard_stripes_worn');
D.frame({ axis: 'z', face: 239.4, into: -1 }).sign(
  'neon',
  'stn_sign_winda',
  0,
  7.6,
  3.4,
  1.25,
  WHITE,
  0.06,
);
D.wall({
  axis: 'z',
  face: 252,
  into: -1,
  from: -8,
  to: 8,
  top: 12,
  bays: [liftBay(1.35)],
  pier: 'fus_shield_panel',
  upper: 'fus_shield_panel',
  collision: false,
  depth: 1.8,
}).sign('neon', 'med_sign_winda', 0, 6.8, 3.4, 1.28, GREEN, 0.07);
put('trm_led_bar_green', 251.8, 6.1, 0, -HALF_PI, 1.3);
light(251.2, 5.9, 0, GREEN, 34, 16, 0);
for (const [x, y, z, texture, w, h] of [
  [9, 0, 2, 'oil_stain', 2, 1.8],
  [25, 0, 0, 'floor_stop', 3, 1],
  [34, 0, -7, 'floor_hazard', 3, 1],
  [49, 0, 3, 'manhole', 1.4, 1.4],
  [69, 0, -4, 'crack_floor', 3, 2],
  [93, 0, 0, 'floor_hazard', 3, 1],
  [115, 4, 2, 'floor_hazard', 3, 1],
  [130, 4, -3, 'oil_stain', 2, 2],
  [153, 4, 0, 'floor_stop', 3, 1],
  [162, 4, 5, 'floor_hazard', 3, 1],
  [190, 4, -5, 'oil_stain', 2, 1.5],
  [202, 4, 0, 'floor_hazard', 3, 1],
  [225, 0, 2, 'tire_marks', 4, 2],
  [238, 0, -2, 'floor_stop', 3, 1],
])
  marking(texture, x, y, z, w, h);
for (const [kind, x, y, z] of [
  ['drip', 12, 2, 4.4],
  ['sparks', 132, 9.2, -11.6],
  ['sparks', 184, 8.7, 13.6],
  ['drip', 230, 2, -6.5],
])
  level.ambientFx.push({ kind, position: v(x, y, z), rate: 1 });

const points = (list) => list.map(([x, z]) => ({ x, z }));
const addEncounter = (id, trigger, wave, spawns, extra = {}) =>
  level.encounters.push({
    id,
    zone: trigger,
    wave,
    spawnPoints: points(spawns),
    ...extra,
  });
addEncounter('alarm-pasaz', zone(62, 54, 1, 9), 'm10Patrol', [
  [82, 2],
  [88, -2],
]);
addEncounter(
  'straz-archiwum',
  zone(130, 24),
  'm10Guard',
  [
    [142, -7],
    [144, 7],
    [146, 0],
  ],
  {
    spawnHeightM: 4,
    deployment: { turret: [v(146, 4, -4), v(146, 4, 4), v(141.5, 4, 0)] },
    mounted: ['turret'],
  },
);
addEncounter(
  'transfer-1',
  zone(178, 30),
  'm10Transfer',
  [
    [198.3, -9.9],
    [198.3, 9.9],
  ],
  { spawnHeightM: 4, reinforcementFor: 'transfer:0' },
);
addEncounter(
  'transfer-2',
  zone(178, 30),
  'm10Commander',
  [
    [198, -3],
    [198, 3],
  ],
  { spawnHeightM: 4, reinforcementFor: 'transfer:1' },
);
addEncounter(
  'poscig',
  zone(186, 36),
  'm10Pursuit',
  [
    [162, -2],
    [162, 2],
  ],
  { spawnHeightM: 4, reinforcementFor: 'rdzen', after: objective('rdzen') },
);
addEncounter(
  'blokada-szybu',
  zone(228, 20, 0, 16),
  'm10Exit',
  [
    [236, -5],
    [236, 5],
  ],
  { after: objective('rdzen') },
);
level.spawnPoints = [
  { x: 82, z: 2 },
  { x: 236, z: -5 },
];
for (const [id, x, y, after] of [
  ['start', 5, 0],
  ['pasaz', 30, 0],
  ['wieza', 114, 4],
  ['archiwum', 160, 4, objective('sluza')],
  ['szyb', 222, 0, objective('rdzen')],
])
  level.checkpoints.push({
    id,
    position: v(x, y),
    yawDeg: -90,
    zone: zone(x, 4),
    ...(after ? { after } : {}),
  });

{
  const F = finisher(level);
  // Sala archiwum: jasne ściany i strop, żeby półki odcinały się od tła.
  F.repaint(
    157,
    203,
    { metal: 'concrete_raw_cast', run31_graphite: 'run31_concrete' },
    (b) => b.size.y > 2.5 || Math.min(b.size.x, b.size.z) > 6,
  );
  for (const l of level.lights)
    if (l.position.x > 157 && l.position.x < 203) {
      l.intensity = Math.round(l.intensity * 2.6);
      l.range = Math.round(l.range * 1.2);
    }
  F.repaint(
    150,
    253,
    { metal: 'run31_graphite' },
    (b) => b.size.y > 2.5 && Math.max(b.size.x, b.size.z) > 2,
  );
  F.repaint(95, 253, { concrete: 'concrete_raw_cast' });
  const LOBBY = [
    'city_vending',
    'met_bench_station',
    'trm_control_cabinet',
    'trm_parcel_shelf',
  ];
  const LAB = [
    'lab_cryo_server_rack',
    'run8_wall_console',
    'trm_control_cabinet',
    'fus_capacitor_bank',
    'run25_wall_lab',
  ];
  const ARCHIVE = [
    'lab_cryo_server_rack',
    'trm_parcel_shelf',
    'lab_cryo_server_rack',
    'brk_lockers',
    'trm_control_cabinet',
  ];
  const SHAFT = [
    'met_switchgear',
    'fus_wall_pipe_manifold',
    'met_vent_unit',
    'trm_tool_cart',
  ];
  for (const z of [-13, 13]) F.avoid(156.3, z, 2.4, 4);
  F.hug(3, 27, LOBBY, { lane: 2.4 });
  F.hug(29, 95, LOBBY, { space: 2.4 });
  // Wieża i archiwum mają podłogę na 4 m; pod nią jest zamknięta pustka.
  F.hug(97, 155, LAB, { y: 4 });
  F.hug(157, 203, ARCHIVE, { y: 4 });
  F.hug(205, 251, SHAFT);
  const ROOMS = [
    [
      ['lab_cryo_server_rack', 0, 0, 0],
      ['lab_cryo_server_rack', 1.3, 0, 0],
      ['lab_cryo_server_rack', 2.6, 0, 0],
    ],
    [
      ['trm_crate_secure', 0, 0, 0.2],
      ['trm_tool_cart', 1.8, 0.4, 1],
    ],
    [
      ['trm_control_cabinet', 0, 0, 0],
      ['trm_control_cabinet', 1.3, 0, 0],
    ],
  ];
  F.scatter(
    30,
    94,
    -11,
    11,
    [
      [['met_booth_table', 0, 0, 0.2]],
      [['city_barrier', 0, 0, 0.1]],
      [['met_market_crates', 0, 0, 0.3]],
    ],
    { step: 9, lane: 2 },
  );
  F.scatter(98, 154, -11, 11, ROOMS, { y: 4, step: 8, lane: 1.8 });
  F.scatter(158, 202, -13, 13, ROOMS, { y: 4, step: 7.5, lane: 1.8 });
  F.scatter(206, 250, -7, 7, ROOMS, { step: 8, lane: 1.8 });
  for (const [x0, x1, y] of [
    [29, 95, 0],
    [97, 203, 4],
    [205, 251, 0],
  ])
    F.brighten(x0, x1, [-7, 7], {
      y,
      step: 12,
      near: 8,
      color: '#ffe6c4',
      indoor: '#ffebce',
    });
  F.brighten(157, 203, [-9, 0, 9], {
    y: 4,
    step: 9,
    near: 5.5,
    indoor: '#ffebce',
    intensity: 42,
    range: 16,
  });
  // Pod podniesioną posadzką da się wejść z obu ramp: to dolny magazyn, a nie pusta ciemność.
  for (const x of [118, 132, 146, 162, 176, 190])
    for (const z of [-6, 6])
      F.lamp('fus_highbay_light_strip', x, 3.49, z, '#ffebce', 30, 13, {
        scale: 0.6,
        drop: 0.35,
      });
  F.hug(114, 155, ARCHIVE);
  F.hug(157, 203, ARCHIVE);
  F.scatter(114, 202, -11, 11, ROOMS, { step: 8, lane: 1.8 });
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
const write = (path, data) =>
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
groundDecals(level);
write(`src/data/levels/${ID}.json`, level);
if (!LEVEL_ONLY) {
  for (const [id, groups] of [
    [
      'm10Patrol',
      [
        ['sniper', 2],
        ['drone', 1],
      ],
    ],
    [
      'm10Guard',
      [
        ['sniper', 2],
        ['turret', 2],
      ],
    ],
    [
      'm10Transfer',
      [
        ['gunner', 2],
        ['shielder', 1],
      ],
    ],
    [
      'm10Commander',
      [
        ['executor', 1],
        ['gunner', 2],
      ],
    ],
    [
      'm10Pursuit',
      [
        ['shielder', 1],
        ['gunner', 2],
      ],
    ],
    [
      'm10Exit',
      [
        ['sniper', 2],
        ['drone', 2],
      ],
    ],
  ])
    write(`src/data/waves/${id}.json`, {
      id,
      firstBreakS: 1,
      breakS: 0,
      maxAlive: 6,
      minSpawnDistance: 4,
      spawnPoints: [{ x: 0, z: 0 }],
      waves: [
        {
          spawnIntervalS: 0.5,
          groups: groups.map(([enemy, count]) => ({ enemy, count })),
        },
      ],
    });

  // Dialogi pozostają dosłownym wyborem ze źródła treści.
  const source = readFileSync('docs/fabula/misje/misja-10-archiwum.md', 'utf8')
    .split('## Dialogi')[1]
    .split('## Nagrody')[0];
  const dialogue = (heading) =>
    source
      .split(heading)[1]
      .split('### ')[0]
      .split(/\r?\n/)
      .flatMap((line) => {
        const match = line.match(/^\*\*(\p{L}+)(?: \([^\n]+\))?:\*\* (.+)$/u);
        return match
          ? [{ speaker: match[1].toLowerCase(), text: match[2] }]
          : [];
      });
  const briefing = dialogue('### Odprawa (kryjówka)');
  const radio = dialogue('### W trakcie misji (radio)');
  const debrief = dialogue('### Po misji (kryjówka)');
  const message = (trigger, lines, priority = 'tactical') => ({
    trigger,
    priority,
    lines,
  });
  write(`src/data/missions/${ID}.json`, {
    id: ID,
    number: 10,
    title: 'Archiwum',
    act: 2,
    level: ID,
    sectorId: 'kurogane',
    summary:
      'Samotna infiltracja wieży Helixy na Tarasie: otwórz archiwum, pobierz równania potrzebne Tymonowi, zniszcz rdzeń i ucieknij szybem. Bajt prowadzi przez radio, a nagłówki danych ujawnią sekret Wolan.',
    // M09 powstaje w innym worktree; walidator wymaga istniejącej definicji.
    requires: ['m09-brat'],
    layers: 7,
    enemies: ['sniper', 'turret', 'gunner', 'shielder', 'executor', 'drone'],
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
        id: 'sluza',
        kind: 'interact',
        label: 'Otwórz serwerownię archiwum',
        position: level.objectivePositions.sluza,
        holdS: 2,
        unlockAfter: [],
      },
      {
        id: 'transfer',
        kind: 'defend',
        label: 'Podepnij nośnik i utrzymaj salę',
        position: level.objectivePositions.transfer,
        radiusM: 6,
        holdS: 2,
        durationS: 30,
        checkpoints: [0.5],
        waves: [
          { atProgress: 0.1, wave: 'm10Transfer' },
          { atProgress: 0.5, wave: 'm10Commander' },
        ],
      },
      {
        id: 'rdzen',
        kind: 'sabotage',
        label: 'Zniszcz rdzeń archiwum',
        position: level.objectivePositions.rdzen,
        holdS: 3,
        fuseS: 5,
        blastRadiusM: 4,
        blastDamage: 80,
        reinforcements: 'm10Pursuit',
      },
      {
        id: 'exit',
        kind: 'exit',
        label: 'Zjedź szybem technicznym',
        position: level.objectivePositions.exit,
        holdS: 3,
        unlockAfter: ['rdzen'],
      },
    ],
    briefing: [briefing[0], briefing[7], briefing[10]],
    debrief: [
      debrief[2],
      debrief[9],
      debrief[13],
      debrief[15],
      debrief[16],
      debrief[18],
    ],
    radio: [
      message('runStart', radio.slice(0, 2)),
      message('enterSection:pasaz', [...briefing.slice(1, 4)], 'story'),
      message('checkpoint:pasaz', briefing.slice(4, 7), 'story'),
      // Przekaźnik jest celem opcjonalnym poza zakresem: nie obiecujemy graczowi interakcji.
      message('encounter:alarm-pasaz:started', radio.slice(2, 3)),
      message('enterSection:wieza', briefing.slice(8, 10), 'story'),
      message('checkpoint:wieza', radio.slice(4, 6)),
      message('objective:transfer:started', radio.slice(6, 8)),
      message('objective:transfer:progress:50', radio.slice(8, 15)),
      message('objective:transfer:done', radio.slice(15, 17)),
      message('enterSection:szyb', radio.slice(17)),
    ],
    rewards: { firstClear: { data: 140 } },
  });
}
console.log(
  `M10: ${level.sections.length} sekcji, ${level.encounters.length} spotkań, ${level.blocks.length} bloków, ${level.lights.length} świateł.`,
);
