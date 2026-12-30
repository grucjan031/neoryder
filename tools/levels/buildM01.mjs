// Generator poziomu M01; uruchamiać z katalogu repo.
// Domyślnie zapisuje sam poziom; `--data` dopisuje fale.
import { writeFileSync, readFileSync } from 'node:fs';
import {
  boundsOf,
  dresser,
  LEVEL_ONLY,
  pile,
  groundDecals,
} from './_dress.mjs';
import { finisher } from './_finish.mjs';

const v = (x, y = 0, z = 0) => ({ x, y, z });
const block = (x, y, z, sx, sy, sz, material = 'concrete', model) => ({
  position: v(x, y, z),
  size: v(sx, sy, sz),
  material,
  ...(model ? { model } : {}),
});
const zone = (x, length = 12, width = 36) => ({
  kind: 'box',
  position: v(x, 2),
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
  id: 'm01-maszty',
  name: 'Niecka — Maszty',
  type: 'combat',
  theme: 'neonStreet',
  weather: 'nieckaRain',
  ambience: [
    { kind: 'crowd', position: { x: 68, y: 2, z: 3 }, radiusM: 28 },
    { kind: 'water', position: { x: 114, y: 0, z: -2 }, radiusM: 23 },
    { kind: 'drip', position: { x: 300, y: 2, z: 1 }, radiusM: 17 },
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
  objectiveOrder: ['mast-1', 'mast-2', 'helix', 'mast-3', 'exit'],
  objectivePositions: {
    'mast-1': v(82),
    'mast-2': v(174),
    helix: v(175.5),
    'mast-3': v(270),
    exit: v(316),
  },
};
function ramp(start, end, startY, endY, z) {
  const angle = Math.atan2(endY - startY, end - start);
  const thickness = 0.4;
  // Końce górnej powierzchni stykają się z asfaltem i krawędzią kładki.
  return {
    ...block(
      (start + end) / 2 + (Math.sin(angle) * thickness) / 2,
      (startY + endY) / 2 - (Math.cos(angle) * thickness) / 2,
      z,
      Math.hypot(end - start, endY - startY),
      thickness,
      2.5,
      'steel_grating',
    ),
    rotation: v(0, 0, angle),
    walkable: true,
  };
}
const D = dresser(level);
const { box, hull, put, stand, light, against } = D;
const decal = (texture, x, z, w, h, yaw = 0, opacity) =>
  D.decal(texture, x, z, w, h, yaw, opacity);
const fx = (kind, x, y, z, rate) =>
  level.ambientFx.push({ kind, position: v(x, y, z), rate });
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
const flat = (model, scale = 1, back = 'metal') =>
  bay(model, { scale, back, flush: true });

// ---------- Odcinki: nazwa, długość, szerokość, wysokość fasad i materiały ścian.
const SHUTTER = flat('ab_shutter_door_closed', 0.8);
const ROLLER = flat('trm_shutter', 0.8);
const GRILLE = flat('mall_shutter_grille', 1, 'smog_soot_wall');
const DOOR = bay('kz_home_door', { back: 'pst_wall_brick' });
const definitions = [
  {
    id: 'sluza',
    name: 'Śluza pod estakadą',
    length: 44,
    width: 12,
    facade: 10,
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    bays: [
      SHUTTER,
      bay('run32_wall_dirty_pipes', { proud: 0.1 }),
      DOOR,
      ROLLER,
      bay('run32_wall_dirty_vent'),
    ],
  },
  {
    id: 'targ',
    name: 'Nocny targ',
    length: 48,
    width: 22,
    facade: 14,
    pier: 'pst_wall_brick',
    upper: 'facade',
    bays: [
      bay('bw_targ_tea_counter', { back: 'scaffold_planks', proud: 0.04 }),
      ROLLER,
      bay('run30_ext_window'),
      DOOR,
      flat('bw_targ_drawer_wall', 1, 'scaffold_planks'),
      GRILLE,
    ],
  },
  {
    id: 'tunel',
    name: 'Zalane przejście',
    length: 44,
    width: 10,
    facade: 12,
    pier: 'kz_clinic_tile',
    upper: 'kz_clinic_tile',
    bays: [
      bay('run32_wall_dirty_pipes'),
      GRILLE,
      bay('run32_wall_dirty_vent'),
      DOOR,
      bay('run32_wall_dirty_pipes', { proud: 0.1 }),
    ],
  },
  {
    id: 'dziedziniec',
    name: 'Podwórze nadajników',
    length: 48,
    width: 26,
    facade: 16,
    pier: 'brk_wall_block',
    upper: 'facade',
    bays: [
      SHUTTER,
      flat('kz_tool_wall'),
      ROLLER,
      bay('run32_ext_louvre'),
      DOOR,
      bay('run32_wall_dirty_fusebox'),
    ],
  },
  {
    id: 'zaplecze',
    name: 'Zaplecze rusztowań',
    length: 44,
    width: 14,
    facade: 11,
    pier: 'concrete_raw_cast',
    upper: 'concrete_raw_cast',
    bays: [
      flat('build_hoarding_fence', 1, 'formwork_plywood'),
      bay('run32_ext_louvre'),
      ROLLER,
      bay('run32_ext_pipes'),
    ],
  },
  {
    id: 'plac',
    name: 'Plac Helixa',
    length: 52,
    width: 28,
    facade: 15,
    pier: 'lab_cleanroom_wall',
    upper: 'facade',
    bays: [
      flat('mall_entrance_doors', 1, 'facade'),
      flat('mall_shutter_grille', 1, 'facade'),
      bay('run32_wall_dirty_vent'),
    ],
  },
  {
    id: 'kanal',
    name: 'Kanał zrzutowy',
    length: 40,
    width: 12,
    facade: 12,
    pier: 'canal_stone_wall',
    upper: 'canal_stone_wall',
    bays: [
      bay('kz_pipe_manifold', { proud: 0.1 }),
      GRILLE,
      bay('run32_wall_dirty_pipes'),
      bay('run32_ext_pipes'),
    ],
  },
];
const GROUND = 4.2;
/** Ściana ulicy: parter z przęseł, wyżej fasada albo mur z gzymsem, rurami i klimatyzatorami. */
function street({ width, length, facade, pier, upper, bays }, from, index) {
  const roofed = index === 0 || index === 2;
  for (const s of [-1, 1]) {
    const f = D.wall({
      face: (s * width) / 2,
      into: -s,
      from,
      to: from + length,
      top: GROUND,
      pier,
      upper: pier,
      group: 2,
      depth: 0.7,
      back: 'smog_soot_wall',
      bays: s < 0 ? bays : [...bays.slice(2), ...bays.slice(0, 2)],
    });
    box(
      from + length / 2,
      (GROUND + facade) / 2,
      s * (width / 2 + 1),
      length,
      facade - GROUND,
      2,
      upper,
    );
    f.slab(from, from + length, GROUND - 0.06, GROUND + 0.22, 0.16, 0, 'trim');
    f.slab(from, from + length, 0, 0.18, 0.05, 0, 'metal');
    if (!roofed)
      f.slab(from, from + length, facade - 0.3, facade + 0.1, 0.2, 0, 'trim');
    for (let x = from + 5.5, i = index; x < from + length - 3; x += 9, i++) {
      if (roofed) {
        f.mount(
          i % 2 ? 'met_cable_bundle_wall' : 'kz_cable_tray',
          x,
          4.9,
          0.12,
        );
        continue;
      }
      f.slab(
        x - 0.07,
        x + 0.07,
        GROUND + 0.2,
        facade - 0.3,
        0.16,
        0.02,
        'metal',
      );
      if (i % 2) f.mount('city_ac_unit', x + 1.6, 5.1 + (i % 3) * 1.4, 0.26);
      if (i % 3 === 0) f.mount('city_awning', x + 4.4, 3.72, 0.02);
    }
  }
}
/** Uskok między odcinkami o różnej szerokości: mur z tym samym parterem co szersza ulica. */
function shoulder(x, a, b) {
  if (a.width === b.width) return;
  const wide = a.width > b.width ? a : b,
    narrow = Math.min(a.width, b.width);
  const into = wide === b ? 1 : -1;
  for (const s of [-1, 1]) {
    const z1 = wide.width / 2;
    hull(x, 6, (s * (narrow / 2 + z1)) / 2, 2, 12, z1 - narrow / 2);
    // Widok cofnięty o 3 cm, żeby nie pokrywał się z licem węższej ulicy.
    const z0 = narrow / 2 + 0.03;
    const f = D.wall({
      axis: 'z',
      face: x + into,
      into,
      from: s < 0 ? -z1 : z0,
      to: s < 0 ? -z0 : z1,
      top: GROUND,
      pier: wide.pier,
      upper: wide.pier,
      depth: 0.7,
      collision: false,
      bays: z1 - z0 > 3.9 ? [bay('run32_ext_louvre')] : [],
    });
    box(
      x,
      (GROUND + 12) / 2,
      (s * (z0 + z1)) / 2,
      2,
      12 - GROUND,
      z1 - z0,
      wide.upper,
    );
    const u0 = s < 0 ? -z1 : z0,
      u1 = s < 0 ? -z0 : z1;
    f.slab(u0, u1, GROUND - 0.06, GROUND + 0.22, 0.16, 0, 'trim');
    // Narożnik wąskiego przejścia z pasem ostrzegawczym.
    f.slab(
      s < 0 ? -z0 - 0.3 : z0,
      s < 0 ? -z0 : z0 + 0.3,
      0,
      1.4,
      0.03,
      0,
      'hazard_stripes_worn',
    );
  }
}
let from = 0;
for (const [index, def] of definitions.entries()) {
  const { id, name, length, width } = def;
  const center = from + length / 2;
  // Radio misji reaguje na `enterSection:<id>`; pole `radio` sekcji nie jest potrzebne.
  level.sections.push({ id, name, zone: zone(center, length, width) });
  // Komórki podłogi pozwalają odrzucać daleką statykę, bez jednej siatki na 320 m; pod ścianami chodnik.
  const walk = width > 16 ? 3 : 1.6;
  const curb = [
    'paving',
    'paving',
    'run32_wet',
    'quay_concrete',
    'concrete_raw_cast',
    'lab_epoxy_floor',
    'canal_stone_wall',
  ][index];
  for (let x = from; x < from + length; x += 4) {
    box(x + 2, -0.5, 0, 4, 1, width - walk * 2, 'asphalt');
    for (const s of [-1, 1])
      box(x + 2, -0.5, s * (width / 2 - walk / 2), 4, 1, walk, curb);
  }
  street(def, from, index);
  if (index) shoulder(from, definitions[index - 1], def);
  if (index === 0 || index === 2) {
    box(center, 7, 0, length, 1, width, 'concrete');
    for (let x = from + 2; x < from + length; x += 8) {
      light(x, 5.8, 0, WHITE, 40, 14);
      put('wh_ceiling_lamp', x, 6.05, 0, HALF_PI);
    }
    for (let x = from + 6; x < from + length; x += 8)
      box(x, 6.3, 0, 0.5, 0.42, width, 'overpass_concrete');
    for (let x = from + 4; x < from + length - 2; x += 4.02)
      put('met_pipe_run_ceiling', x, 5.8, index ? -3.4 : 3.9);
    level.rainShelters.push({
      position: v(center, 3),
      size: v(length, 8, width),
    });
    fx('drip', center, 6, 2, 5);
  }
  if (index === 4)
    for (const side of [-1, 1]) {
      const z = side * 5.5;
      // Pochylnie kończą się ponad metr od bram w x = 188 i 224, żeby nie zastawiały przejść.
      const [west, east] = [195, 216.8];
      const [mid, span] = [(west + east) / 2, east - west];
      box(mid, 4, z, span, 0.5, 2.5, 'steel_grating', { walkable: true });
      level.blocks.push(
        ramp(west - 5, west, 0, 4.25, z),
        ramp(east, east + 5.4, 4.25, 0, z),
      );
      for (const d of [-1.2, 1.2]) {
        box(mid, 4.68, z + d, span, 0.86, 0.06, 'corrugated');
        box(mid, 5.11, z + d, span, 0.08, 0.12, 'crane_paint');
        box(mid, 4, z + d * 1.06, span, 0.34, 0.05, 'hazard_stripes_worn');
        for (let x = west + 0.2; x < east; x += 3.55)
          box(x, 4.68, z + d, 0.1, 0.88, 0.13, 'metal');
      }
      for (const x of [center - 8, center, center + 8]) {
        light(x, 3.3, z, WHITE, 16, 9);
        put('wh_ceiling_lamp', x, 3.32, z);
      }
      for (const x of [center - 10, center + 10]) {
        box(x, 1.875, z, 0.4, 3.75, 0.4, 'metal');
        box(x, 0.6, z, 0.5, 1.2, 0.5, 'hazard_stripes_worn');
        box(x, 3.6, z, 0.5, 0.26, 2.4, 'metal');
      }
    }
  if (index === 1 || index === 3 || index === 5) {
    // Otwarte place nie mają stropu: bez tych plam asfalt i osłony zlewają się z nocą.
    for (const [offset, side] of [
      [0.2, -1],
      [0.36, 1],
      [0.56, -1],
      [0.76, 1],
    ]) {
      const x = from + length * offset;
      D.frame({ face: (side * width) / 2, into: -side }).lamp(
        'kz_lamp_white',
        x,
        4.7,
        width * 0.24,
        WHITE,
        52,
        23,
      );
    }
    const mast = level.objectivePositions[`mast-${(index + 1) / 2}`];
    light(mast.x - 2, 4.5, 0, AMBER, 30, 14);
    D.outline(mast.x, 0, 4.4, 4.4);
  }
  fx('steam', center + 7, 0, width / 2 - 3, 2);
  from += length;
}
/** Neon na ścianie ulicy z własnym światłem. */
function neon(texture, x, s, half, y, w, h, tint, power = 14) {
  const f = D.frame({ face: s * half, into: -s });
  f.sign('neon', texture, x, y, w, h, tint, 0.2);
  const [lx, ly, lz] = f.at(x, y - 0.6, 1.6);
  light(lx, ly, lz, tint, power, 13);
}
for (const [texture, x, s, half, y, w, h, tint, power] of [
  ['warsztat', 15, -1, 6, 5.2, 3.6, 1.8, AMBER],
  ['repair', 30, 1, 6, 5.2, 3, 1.5, GREEN],
  ['targ_sign_garkuchnie', 53, -1, 11, 5.6, 4.6, 2.3, AMBER, 18],
  ['targ_sign_herbaciarnia', 70, 1, 11, 5.8, 4.6, 2.3, GREEN, 16],
  ['ramen', 72, -1, 11, 6, 4.4, 2.2, WHITE, 16],
  ['targ_sign_czesci', 87, 1, 11, 5.6, 4.6, 2.3, BLUE, 16],
  ['noodles', 60, 1, 11, 6.6, 2.4, 2.4, WHITE, 12],
  ['metro', 114, -1, 5, 5.1, 3.4, 1.7, BLUE, 18],
  ['metro', 126, 1, 5, 5.1, 3.4, 1.7, BLUE, 16],
  ['repair', 150, -1, 13, 6, 4.4, 2.2, GREEN, 18],
  ['mis_sign_maszt', 170, 1, 13, 5.9, 4.4, 1.65, WHITE, 16],
  ['mis_sign_rozdzielnia', 160, -1, 13, 5.9, 4.4, 1.65, VIOLET, 16],
  ['warsztat', 200, -1, 7, 6.6, 3.6, 1.8, VIOLET, 14],
  ['warsztat', 212, 1, 7, 6.6, 3.6, 1.8, AMBER, 14],
  ['pharmacy', 240, 1, 14, 6.4, 2.6, 2.6, GREEN, 18],
  ['implants', 254, -1, 14, 6.6, 5, 2.5, BLUE, 18],
  ['med_sign_apteka', 262, 1, 14, 5.6, 4.6, 1.8, WHITE, 16],
  ['hotel', 270, -1, 14, 7, 4.6, 2.3, VIOLET, 16],
  ['run32_sign_scieki', 298, -1, 6, 5.4, 3.4, 1.27, GREEN, 16],
  ['lab_basement_floor', 308, 1, 6, 5.2, 3.2, 1.6, AMBER, 14],
])
  neon(texture, x, s, half, y, w, h, tint, power);
// Strzałki przy przejściach.
for (const [x, half, y] of [
  [41.8, 6, 3.6],
  [89.8, 11, 4.9],
  [133.8, 5, 3.6],
  [180, 13, 4.9],
  [226, 7, 4.9],
  [278, 14, 4.9],
])
  D.frame({ face: -half, into: 1 }).sign(
    'neon',
    'arrow',
    x,
    y,
    2,
    1,
    WHITE,
    0.2,
  );

// ---------- Osłony o dawnej kolizji.
/** Podwójna ścianka w obrysie osłony: poszycie z obu stron, słupy, rygle, daszek i plakaty. */
const fence =
  (posters, sheet = 'corrugated') =>
  ({ x, sx, sy, z, sz }) => {
    const n = Math.round(sz / 2.4);
    box(x, sy / 2 + 0.06, z, sx - 0.24, sy - 0.2, sz - 0.2, sheet);
    box(x, 0.2, z, sx, 0.4, sz, 'overpass_concrete');
    box(x, sy - 0.04, z, sx + 0.06, 0.08, sz + 0.06, 'metal');
    for (const s of [-1, 1]) {
      for (let i = 0; i <= n; i++)
        box(
          x + s * (sx / 2 - 0.105),
          sy / 2,
          z - sz / 2 + 0.11 + ((sz - 0.22) * i) / n,
          0.18,
          sy - 0.1,
          0.18,
          'metal',
        );
      for (const y of [0.62, sy - 0.35])
        box(x + s * (sx / 2 - 0.08), y, z, 0.1, 0.12, sz - 0.2, 'crane_paint');
      posters.forEach((texture, i) =>
        D.frame({ axis: 'z', face: x + s * (sx / 2 - 0.12), into: s }).poster(
          texture,
          z -
            sz / 2 +
            (sz * (Math.floor(((i + 0.5) * n) / posters.length) + 0.5)) / n,
          1.5,
          1.3,
          0.03,
        ),
      );
    }
  };
/** Wyspa straganów: od wejścia lady pod markizami, za przepierzeniem zaplecze ze skrzyniami. */
const stalls =
  (models) =>
  ({ x, sy, z, sz }) => {
    box(x + 0.8, sy / 2, z, 0.3, sy, sz, 'scaffold_planks');
    box(x + 0.8, sy - 0.02, z, 0.42, 0.1, sz + 0.05, 'metal');
    models.forEach((model, i) => {
      const pz = z + (i - (models.length - 1) / 2) * (sz / models.length);
      put(model, x - 0.46, 0, pz, -HALF_PI);
      put('bw_targ_drawer_wall', x + 1.21, 0, pz - 0.45, HALF_PI, 0.88);
      put('bw_targ_crate_stack', x + 1.16, 0, pz + 1.44, HALF_PI, 0.72);
    });
  };
const covered = (x, y, z, sx, sy, sz, build) =>
  D.cover(x, z, sx, sy, sz, build);
covered(12, 0.55, -4, 3, 1.1, 1, pile(['gol_barrier', 0, 0, 0, 0, 0.92]));
covered(
  26,
  0.65,
  4.5,
  2,
  1.3,
  2,
  pile(
    ['met_market_crates', 0, -0.5, 0, 0, 0.9],
    ['met_market_crates', 0, 0.5, Math.PI, 0, 0.9],
  ),
);
covered(
  58,
  1.25,
  -5,
  3,
  2.5,
  12,
  stalls(['met_stall_food', 'met_stall_cloth', 'met_stall_food']),
);
covered(
  74,
  1.25,
  5,
  3,
  2.5,
  12,
  stalls(['met_stall_parts', 'met_stall_food', 'met_stall_cloth']),
);
covered(55.5, 1.25, -3.5, 2, 2.5, 3, pile(['city_stall', 0, 0, -HALF_PI]));
covered(
  71.5,
  0.65,
  4,
  2,
  1.3,
  2,
  pile(
    ['met_market_crates', 0, -0.5, 0, 0, 0.9],
    ['met_market_crates', 0, 0.5, Math.PI, 0, 0.9],
  ),
);
covered(76.5, 1.25, 7, 2, 2.5, 3, pile(['city_stall', 0, 0, HALF_PI]));
covered(
  111,
  0.65,
  -4.3,
  5,
  1.3,
  1.4,
  pile(
    ['kz_turbine', -1.25, 0, 0, 0, 0.54],
    ['kz_turbine', 1.25, 0, 0, 0, 0.54],
  ),
);
covered(134, 0.8, 4.4, 3, 1.6, 1.2, ({ x, z }) => {
  put('met_switchgear', x - 0.72, 0, z, Math.PI, 0.67);
  put('met_switchgear', x + 0.72, 0, z, Math.PI, 0.67);
});
covered(
  152,
  1.45,
  -6,
  2,
  2.9,
  14,
  fence([
    'mtr_ad_kurogane',
    'blm_wanted',
    'mtr_ad_puls',
    'met_iskra_nie_gasniemy',
  ]),
);
covered(
  166,
  1.45,
  6,
  2,
  2.9,
  14,
  fence([
    'met_ad_oslonik',
    'poster_koalicja_defaced',
    'mtr_ad_ramen',
    'mtr_ad_kurogane',
  ]),
);
covered(149, 0.85, -5, 4, 1.7, 2.5, pile(['city_wrecked_car', 0, 0, HALF_PI]));
covered(163, 0.55, 5, 3, 1.1, 1, pile(['gol_barrier', 0, 0, 0, 0, 0.92]));
covered(
  158,
  0.8,
  10.5,
  2.5,
  1.6,
  2,
  pile(['city_dumpster', 0, 0.3, 0, 0, 1.22], ['city_trash_bags', 0, -0.55]),
);
covered(
  207,
  1.25,
  -3,
  2,
  2.5,
  8,
  fence(
    ['wh_poster_helmet', 'blm_system_lying', 'wh_poster_days'],
    'formwork_plywood',
  ),
);
covered(
  203,
  0.7,
  5.4,
  2.5,
  1.4,
  2,
  pile(
    ['city_generator', -0.62, 0, HALF_PI],
    ['city_generator', 0.62, 0, HALF_PI],
  ),
);
covered(
  211,
  0.65,
  -5.5,
  2,
  1.3,
  2,
  pile(
    ['bw_targ_crate_stack', -0.5, 0, HALF_PI, 0, 0.94],
    ['kz_barrels', 0.5, 0, HALF_PI, 0, 0.94],
  ),
);
/** Dwa kontenery w szeregu, między nimi agregat pod plandeką. */
const containers =
  (a, b) =>
  ({ x, z }) => {
    for (const [s, color] of [
      [-1, a],
      [1, b],
    ])
      put(`port_container_20_${color}`, x, 0, z + s * 4.46, HALF_PI);
    box(x, 1.25, z, 2.2, 2.5, 2.7, 'container_navy');
    for (const s of [-1, 1]) {
      box(x + s * 1.12, 1.25, z, 0.06, 2.3, 0.1, 'metal');
      put('kz_breaker', x + s * 1.1, 0.8, z + 0.6, s * HALF_PI, 0.8);
    }
    box(x, 2.54, z, 2.36, 0.1, 2.86, 'metal');
  };
covered(242, 1.3, -6.5, 2.45, 2.6, 15, containers('navy', 'graphite'));
covered(260, 1.3, 6.5, 2.45, 2.6, 15, containers('graphite', 'ochre'));
covered(
  239,
  1.3,
  -6,
  2.45,
  2.6,
  6.06,
  pile(['port_container_20_navy', 0, 0, HALF_PI]),
);
covered(257, 1.4, 6, 2.8, 2.8, 3, pile(['met_ticket_booth', 0, 0, -HALF_PI]));
covered(265, 0.6, 7, 3, 1.2, 1.4, pile(['gol_barrier', 0, 0]));
covered(
  297,
  0.8,
  4.6,
  2.5,
  1.6,
  2,
  pile(['city_dumpster', 0, 0.3, 0, 0, 1.22], ['city_trash_bags', 0, -0.55]),
);
covered(305, 0.65, -4.5, 4, 1.3, 1.3, pile(['city_highway_barrier', 0, 0]));
// „Transformator” z radia: zasłania właz przy wschodnim murze.
covered(
  311.5,
  0.7,
  0,
  2.5,
  1.4,
  2,
  pile(
    ['city_generator', -0.62, 0, HALF_PI],
    ['city_generator', 0.62, 0, HALF_PI],
  ),
);

// ---------- Rekwizyty odcinków: pod ścianami albo nad głową.
const row = (half, s, items) => {
  const at = { face: s * half, into: -s };
  for (const [name, x, options] of items) against(name, at, x, options);
};
// Śluza: warsztaty pod filarami estakady.
for (const [x, s] of [
  [4, 1],
  [21, -1],
  [33.4, 1],
])
  stand('city_overpass_pillar', x, s * 5.55, 0, { scale: 0.6 });
row(6, -1, [
  ['met_market_crates', 7.4],
  ['kz_barrels', 17],
  ['city_trash_bags', 28],
]);
row(6, 1, [
  ['city_dumpster', 9.6, { scale: 0.8 }],
  ['bw_targ_crate_stack', 19.6],
]);
D.frame({ face: 6, into: -1 }).poster(
  'met_iskra_metro_jest_nasze',
  22.6,
  5.2,
  1.5,
  0.03,
);
// Targ: girlandy, lampiony, brama i kapliczka.
for (const [x, y] of [
  [50, 5.6],
  [64, 6.2],
  [80, 5.9],
])
  put('met_lantern_garland', x, y, 0, HALF_PI, 1.83);
for (const [x, z] of [
  [53, -2],
  [66, 2],
  [70, -6],
  [86, 3],
]) {
  put('bw_targ_paper_lantern_amber', x, 3.9, z);
  box(x, 5.4, z, 0.03, 1.3, 0.03, 'metal');
}
stand('bw_targ_neon_totem', 90, 9.6, Math.PI, { height: 6 });
row(11, -1, [
  ['bw_targ_wok_station', 51],
  ['kz_barrels', 65],
  ['bw_targ_noodle_cart', 69.6],
  ['city_vending', 80],
  ['bw_targ_shrine', 85],
]);
row(11, 1, [
  ['bw_targ_crate_stack', 49],
  ['met_market_crates', 57.4],
  ['bw_targ_crate_stack', 78.4],
  ['city_vending', 83.4],
]);
stand('bw_targ_tea_table', 62.5, -8.4);
stand('bw_targ_stool_set', 80.4, -8, 0, { height: 0.5 });
light(62.5, 2.6, -8, AMBER, 14, 10);
light(57, 2.4, -2, AMBER, 16, 11);
light(72.4, 2.4, 6, AMBER, 16, 11);
// Zalane przejście: pomost z desek, rury i łuk Kamiennej.
put('city_vent_grate', 102, 0, -3.6);
put('met_wall_tile_arch', 106, 0, 5.2, Math.PI, 0.95);
row(5, -1, [
  ['met_sandbag_wall', 104],
  ['met_sandbag_wall', 119],
]);
row(5, 1, [
  ['met_sandbag_wall', 110.4],
  ['kz_barrels', 122.4],
]);
for (const x of [98, 109, 120, 131])
  light(x, 2.6, x % 2 ? -3.6 : 3.6, BLUE, 12, 10);
// Podwórze: maszty radiowe, anteny i warsztat nadajników.
stand('city_antenna', 146, -11.4);
stand('met_radio_rack', 158.4, -11.9);
stand('met_radio_rack', 172, 12, Math.PI);
stand('city_satellite_cluster', 144.4, 11.4);
stand('kz_dish', 178, -11.6, 0.5);
row(13, -1, [
  ['met_switchgear_open', 163.4],
  ['run32_drums', 168.4],
]);
row(13, 1, [
  ['kz_forge_bench', 151],
  ['kz_barrels', 162],
  ['met_radio_rack', 176.6, { scale: 0.9 }],
]);
for (const x of [150, 162, 174])
  put('city_cable_span', x, 7.4, 0, HALF_PI, 2.6);
// Zaplecze: rusztowania, zbrojenie i prefabrykaty.
row(7, -1, [['build_rebar_bundle', 201, { scale: 0.65, gap: 0.1 }]]);
stand('build_pipe_stack', 213, 5.9, 0, { scale: 0.6 });
stand('bw_targ_crate_stack', 197, 6.2);
for (const [x, z] of [
  [186.8, -5.6],
  [186.8, 5.6],
])
  stand('kz_barrels', x, z);
put('build_tower_crane', 206, 0, -27);
light(191, 4, 0, WHITE, 26, 15);
light(207, 5.6, 0, WHITE, 30, 16);
light(220.6, 4, 0, AMBER, 22, 14);
// Plac Helixa: reklamy, latarnie, donice zamiast straganów.
stand('city_street_lamp', 237, -12.4);
stand('city_street_lamp', 250, 12.4, Math.PI);
stand('city_street_lamp', 272, -12.4);
put('city_holo_projector', 254, 0, 10);
stand('bw_stn_bench', 247.6, -12.9);
stand('bw_stn_bench', 268, 12.9, Math.PI);
stand('port_bollard', 273, 11);
row(14, -1, [
  ['city_vending', 233.4],
  ['bw_stn_ticket_machine', 262],
]);
row(14, 1, [
  ['city_vending', 244.4],
  ['city_trash_bags', 276],
]);
for (const [x, z] of [
  [234, 9.4],
  [270, -10.4],
]) {
  // Donica Helixa: biały cokół z ziemią i pasem światła.
  hull(x, 0.4, z, 3.2, 0.8, 1.6);
  box(x, 0.36, z, 3.2, 0.72, 1.6, 'lab_cleanroom_wall');
  box(x, 0.76, z, 3.26, 0.08, 1.66, 'metal');
  box(x, 0.79, z, 2.9, 0.06, 1.3, 'excavation_dirt');
  box(x, 0.12, z, 3.24, 0.06, 1.64, 'neon_green');
}
level.signs.push(
  {
    kind: 'holo',
    texture: 'holo_helixa',
    position: v(254, 4.6, 10),
    size: { w: 3.6, h: 3.6 },
    yaw: -HALF_PI,
    tint: GREEN,
  },
  {
    kind: 'holo',
    texture: 'holo_implant',
    position: v(248, 9.6, -13.4),
    size: { w: 3, h: 6 },
    yaw: 0,
    tint: BLUE,
  },
);
light(254, 3, 9, GREEN, 18, 12);
light(237, 4, -11.4, WHITE, 24, 14);
light(250, 4, 11.4, WHITE, 24, 14);
light(272, 4, -11.4, WHITE, 28, 16);
// Kanał zrzutowy: kraty, worki, właz techniczny za transformatorem.
put('city_vent_grate', 295, 0, 3.5);
row(6, -1, [
  ['met_sandbag_wall', 291.4],
  ['run32_drums', 300.4],
  ['met_sandbag_wall', 313],
]);
row(6, 1, [
  ['kz_barrels', 293],
  ['kz_barrels', 310],
  ['met_sandbag_wall', 303.4],
]);
stand('city_street_lamp', 316.6, -5.2);
light(290.6, 4, 0, WHITE, 24, 15);
light(303, 4.2, 0, BLUE, 22, 15);
light(314.6, 3.6, -2.4, GREEN, 20, 12);
light(314.6, 3.6, 2.4, AMBER, 14, 10);
// Mur startowy i mur z włazem.
for (const [x, into, bays, texture, tint] of [
  [0, 1, [SHUTTER], 'mis_sign_rozdzielnia', VIOLET],
  [320, -1, [flat('fus_blast_door_frame', 1.05)], 'lab_basement_floor', AMBER],
]) {
  hull(x, 6, 0, 2, 12, 12);
  const f = D.wall({
    axis: 'z',
    face: x + into,
    into,
    from: -6,
    to: 6,
    top: GROUND,
    pier: 'overpass_concrete',
    upper: 'overpass_concrete',
    collision: false,
    depth: 0.7,
    bays,
  });
  box(x, (GROUND + 12) / 2, 0, 2, 12 - GROUND, 12, 'overpass_concrete');
  f.slab(-6, 6, GROUND - 0.06, GROUND + 0.22, 0.16, 0, 'trim');
  f.sign(
    'neon',
    texture,
    0,
    5.2,
    3,
    texture[0] === 'l' ? 1.5 : 1.12,
    tint,
    0.2,
  );
}

// ---------- Posadzka: kałuże, ślady i oznaczenia.
for (const [texture, x, z, w, h, yaw, opacity] of [
  ['floor_stop', 35, 0, 3, 1],
  ['floor_arrow', 9, 0, 2, 2.4, -HALF_PI, 0.55],
  ['oil_stain', 16.5, 2.4, 2.2, 2.2, 0.3, 0.6],
  ['puddle2', 24, -2, 3.2, 2, 0.4, 0.8],
  ['tire_marks', 30, 1.6, 5, 2, 0.05, 0.6],
  ['crack_floor', 40, -3, 2.4, 2.4, 0.8, 0.5],
  ['puddle1', 63, 6, 4, 2],
  ['floor_hazard', 69, -5, 3, 1],
  ['targ_floor_stall_marks', 55, 4.6, 4, 4, 0.1, 0.6],
  ['targ_floor_stall_marks', 78, -5, 4, 4, 0.2, 0.6],
  ['puddle2', 49, -3, 3.4, 2.2, 1, 0.8],
  ['puddle1', 86, 1.4, 4, 2.4, 0.5, 0.85],
  ['manhole', 66.4, 0.6, 1.5, 1.5],
  ['puddle2', 113, 0, 4, 2.5],
  ['puddle1', 104, 1, 5, 3, 0.2, 0.9],
  ['puddle2', 118.5, -1.4, 5, 3, 0.9, 0.9],
  ['puddle1', 129, 1, 5, 3, 0.4, 0.9],
  ['manhole', 124, 1.8, 1.5, 1.5],
  ['tire_marks', 144, -3, 5, 2],
  ['puddle2', 171, -5, 3, 2],
  ['oil_stain', 156, 6, 2.6, 2.6, 0.4, 0.6],
  ['crack_floor', 161, -4, 2.8, 2.8, 0.9, 0.6],
  ['puddle1', 146, 4.6, 4, 2.4, 0.7, 0.8],
  ['floor_hazard', 192, 0, 3, 1],
  ['oil_stain', 213, 4.2, 2, 2],
  ['crack_floor', 199, 0.4, 2.6, 2.6, 0.2, 0.5],
  ['puddle2', 219, 0, 3, 2, 0.6, 0.75],
  ['floor_arrow', 235, 1.5, 3, 3, -HALF_PI],
  ['puddle1', 252, -4, 5, 2],
  ['floor_stop', 275, 0, 3, 1],
  ['med_floor_helix_logo', 249, 2.6, 5, 5, -HALF_PI, 0.75],
  ['med_floor_wayline', 264, -1, 5, 1.2, 0, 0.6],
  ['puddle2', 268, 4, 3.6, 2.2, 0.8, 0.8],
  ['puddle2', 300, -3, 4, 2],
  ['manhole', 307, 2.6, 1.5, 1.5],
  ['puddle1', 292.6, 0.6, 5, 3, 0.3, 0.9],
  ['puddle1', 312.6, 3, 4, 2.4, 0.8, 0.85],
])
  decal(texture, x, z, w, h, yaw ?? 0, opacity);

// ---------- Bramy: kolizja jak dotąd (cała szerokość i 12 m), widok to rolety, kraty i wrota w portalu.
const LOOKS = {
  'gate-patrol-wejscie': ['kz_gate_shutter', 2, 'roll'],
  'gate-oslona-pierwszego': ['trm_shutter', 2, 'roll'],
  'gate-mast-1': ['dock_lock_gate', 1, 'sink'],
  'gate-patrol-tunel': ['ab_shutter_door_closed', 5, 'roll'],
  'gate-oslona-drugiego': ['mall_shutter_grille', 5, 'roll'],
  'gate-mast-2': ['run32_gate', 3, 'sink'],
  'gate-helix': ['trm_shutter', 3, 'roll'],
  'gate-patrol-rusztowania': ['build_hoarding_fence', 2, 'sink'],
  'gate-patrol-plac': ['kz_gate_shutter', 6, 'roll'],
  'gate-oslona-trzeciego': ['kz_gate_shutter', 2, 'roll'],
  'gate-mast-3': ['dock_lock_gate', 1, 'sink'],
};
function barrier(id, x, width, after) {
  const [name, count, open] = LOOKS[id];
  const { min, max } = boundsOf(name);
  const span = width - 0.5,
    scale = span / count / (max[0] - min[0]),
    height = max[1] * scale;
  D.gate(id, block(x, 6, 0, 1, 12, width, 'metal'), after, {
    open,
    models: Array.from({ length: count }, (_, i) => ({
      model: name,
      position: v(x, 0, (i - (count - 1) / 2) * (span / count)),
      yaw: -HALF_PI,
      scale: Math.round(scale * 1000) / 1000,
    })),
  });
  const roof = x < 44 || (x > 92 && x < 136) ? 6.5 : 0;
  // Słupy przy murach i belka z puszkami rolet; pod stropem belka domyka prześwit.
  for (const s of [-1, 1]) {
    const h = roof || height + 0.9;
    box(x, h / 2, s * (width / 2 - 0.12), 1.1, h, 0.26, 'metal');
    box(x, 0.7, s * (width / 2 - 0.13), 1.16, 1.4, 0.3, 'hazard_stripes_worn');
  }
  if (!roof || roof - height > 0.15) {
    const top = roof || height + 0.8;
    box(
      x,
      (height + 0.04 + top) / 2,
      0,
      0.9,
      top - height - 0.04,
      span,
      'brk_hall_panel',
    );
    for (const s of [-1, 1])
      box(x + s * 0.47, height + 0.14, 0, 0.06, 0.18, span, 'crane_paint');
  }
  const bars = Math.max(1, Math.round(width / 9));
  for (let i = 0; i < bars; i++) {
    const z = (i - (bars - 1) / 2) * 7;
    put('trm_led_bar_amber', x - 0.62, height - 0.05, z, -HALF_PI, 0.9);
    light(x - 1.7, Math.min(height - 0.6, 4.6), z, AMBER, 17, 11);
  }
  for (let z = -width / 2 + 2; z < width / 2 - 1; z += 3)
    decal('floor_hazard', x - 1.3, z, 3, 0.9, HALF_PI, 0.85);
}
const encounters = [
  // Strefy zaczynają się za bramą poprzedniego spotkania: kolejna walka nie rusza
  // w miejscu, w którym gracz dobił poprzednią, i jest chwila ciszy na radio.
  ['patrol-wejscie', 26, 32, 'm01Approach', undefined, 38],
  ['oslona-pierwszego', 56, 82, 'm01MastOne', encounter('patrol-wejscie'), 96],
  ['patrol-tunel', 116, 127, 'm01Patrol', objective('mast-1'), 140],
  ['oslona-drugiego', 152, 169, 'm01MastTwo', encounter('patrol-tunel'), 181],
  ['patrol-rusztowania', 200, 216, 'm01Patrol', objective('helix'), 224],
  ['patrol-plac', 236, 247, 'm01Assault', encounter('patrol-rusztowania'), 255],
  ['oslona-trzeciego', 266, 272, 'm01MastThree', encounter('patrol-plac'), 282],
];
// Wieżyczki stoją na stałych stanowiskach po obu stronach masztu.
const emplacements = {
  'oslona-drugiego': [172, 4, 4],
  'oslona-trzeciego': [268, 4.5, 4],
};
const encounterSpawns = {
  'oslona-pierwszego': [
    [62, 4],
    [64, 7],
    [67, 3],
    [69, 6],
  ],
  'oslona-drugiego': [
    [161, -8],
    [169, 8],
    [173, -9],
    [177, 5],
  ],
  'patrol-rusztowania': [
    [209, 2.5],
    [214, -3.5],
    [216, 3],
    [220, -2.5],
  ],
  'patrol-plac': [
    [239, 8],
    [247, -9],
    [251, 7],
    [253, -5],
  ],
  'oslona-trzeciego': [
    [256, -8],
    [263, 9],
    [269, -7],
    [274, 5],
  ],
};
for (const [id, trigger, spawn, wave, after, gate] of encounters) {
  const spawnPoints = (
    encounterSpawns[id] ?? [
      [spawn, -3],
      [spawn, 3],
      [spawn + 4, -3],
      [spawn + 4, 3],
    ]
  ).map(([x, z]) => ({ x, z }));
  const post = emplacements[id];
  level.encounters.push({
    id,
    zone: zone(trigger, 20),
    wave,
    spawnPoints,
    ...(after ? { after } : {}),
    ...(post
      ? {
          deployment: {
            turret: [v(post[0], 0, -post[1]), v(post[0], 0, post[2])],
          },
          mounted: ['turret'],
        }
      : {}),
  });
  const section = level.sections.find(
    (s) =>
      gate >= s.zone.position.x - s.zone.size.x / 2 &&
      gate <= s.zone.position.x + s.zone.size.x / 2,
  );
  barrier(`gate-${id}`, gate, section.zone.size.z, encounter(id));
  level.spawnPoints.push(...spawnPoints);
}
for (const [id, x, width] of [
  ['mast-1', 100, 10],
  ['mast-2', 184, 14],
  ['helix', 188, 14],
  ['mast-3', 288, 12],
])
  barrier(`gate-${id}`, x, width, objective(id));
// Fala posiłków musi być tą samą, którą wskazuje `reinforcements` celu w danych misji.
for (const [id, x, positions, wave = 'missionPatrol'] of [
  [
    'mast-1',
    82,
    [
      [76, -6],
      [88, 7],
    ],
  ],
  [
    'mast-2',
    174,
    [
      [167.5, -7],
      [179, 8],
    ],
  ],
  [
    'mast-3',
    270,
    [
      [263, -8],
      [276, 9],
      [258, -5],
      [277, -3],
    ],
    'm01Assault',
  ],
])
  level.encounters.push({
    id: `reinforce-${id}`,
    zone: zone(x, 24),
    wave,
    spawnPoints: positions.map(([x, z]) => ({ x, z })),
    after: objective(id),
    reinforcementFor: id,
  });
for (const [id, x, after] of [
  ['start', 5],
  ['po-maszcie-1', 104, objective('mast-1')],
  ['po-helixie', 192, objective('helix')],
  ['ewakuacja', 292, objective('mast-3')],
])
  level.checkpoints.push({
    id,
    position: v(x),
    yawDeg: -90,
    zone: zone(x, 6),
    ...(after ? { after } : {}),
  });
groundDecals(level);
{
  const F = finisher(level);
  // Ta sama trasa, którą sprawdza test przejścia misji.
  F.route([
    [5, 0],
    [54, 0],
    [54, 3],
    [61, 3],
    [66, -3],
    [78, -3],
    [82, 0],
    [148, 0],
    [148, 3],
    [155, 3],
    [160, -3],
    [169, -3],
    [174, 0],
    [175.5, 0],
    [201, 0],
    [201, 2.65],
    [211, 2.65],
    [217, 0],
    [237, 0],
    [237, 3],
    [245, 3],
    [250, -3],
    [265, -3],
    [270, 0],
    [306, 0],
    [306, 3.5],
    [316, 3.5],
    [316, 0],
  ]);
  const STREET = [
    'city_vending',
    'city_dumpster',
    'city_crates',
    'city_trash_bags',
    'met_bench_station',
    'city_generator',
  ];
  const YARD = [
    'met_switchgear',
    'trm_pallet_wrapped',
    'city_generator',
    'trm_crate_long',
    'trm_tool_cart',
  ];
  F.hug(3, 43, STREET, { lane: 2.6, space: 2.2 });
  F.hug(46, 91, STREET, { space: 2 });
  F.hug(93, 135, STREET, { lane: 2.4, space: 2.4 });
  F.hug(137, 183, YARD, { space: 2 });
  F.hug(185, 227, YARD, { lane: 2.8, space: 2.2 });
  F.hug(229, 279, STREET, { space: 2 });
  F.scatter(
    48,
    90,
    -10,
    10,
    [
      [
        ['met_booth_table', 0, 0, 0.2],
        ['met_crate_seat', 1.6, 0.6, 0.9],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [
        ['met_market_crates', 0, 0, 0.3],
        ['city_crates', 1.9, 0.2, -0.2],
      ],
      [
        ['trm_crate_long', 0, 0, 0.1],
        ['city_generator', 0.4, 2, 0],
      ],
    ],
    { step: 9, lane: 2.2 },
  );
  F.scatter(
    138,
    182,
    -12,
    12,
    [
      [
        ['trm_pallet_wrapped', 0, 0, 0.1],
        ['trm_pallet_wrapped_b', 1.8, 0.2, -0.1],
      ],
      [['wh_forklift', 0, 0, 0.7]],
      [
        ['trm_crate_long', 0, 0, 0.2],
        ['trm_crate_bio', 0.4, 1.7, 0],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [['trm_agv_loaded', 0, 0, 0]],
    ],
    { step: 9, lane: 2.2 },
  );
  F.scatter(
    230,
    278,
    -13,
    13,
    [
      [
        ['met_booth_table', 0, 0, 0.2],
        ['met_crate_seat', 1.6, 0.6, 0.9],
      ],
      [
        ['city_barrier', 0, 0, 0.1],
        ['city_barrier', 0.3, 1.5, 0],
      ],
      [
        ['met_market_crates', 0, 0, 0.3],
        ['city_crates', 1.9, 0.2, -0.2],
      ],
      [
        ['trm_crate_long', 0, 0, 0.1],
        ['city_generator', 0.4, 2, 0],
      ],
    ],
    { step: 9, lane: 2.2 },
  );
  F.brighten(46, 279, [-8, 8], { step: 14, near: 9 });
  // Gładkie ściany w kadrze: rury, tablice i gabloty.
  F.hug(
    30,
    315,
    [
      'mtr_citylight',
      'blk_noticeboard',
      'brk_pipe_wall',
      'off_whiteboard_wall',
    ],
    { hang: 1, lane: 1.2, reach: 24, space: 4 },
  );
  F.heal();
  console.log(F.count, F.skipped.join('; '), level.lights.length);
}
writeFileSync(
  'src/data/levels/m01-maszty.json',
  JSON.stringify(level, null, 2) + '\n',
);
// Fale zachowują istniejący format; posiłki masztów nadal używają missionPatrol.
if (LEVEL_ONLY) process.exit(0);
for (const [id, groups] of Object.entries({
  m01Approach: [['assaulter', 2]],
  m01MastOne: [
    ['assaulter', 2],
    ['gunner', 1],
    ['turret', 1],
  ],
  m01Patrol: [
    ['assaulter', 3],
    ['gunner', 2],
  ],
  m01MastTwo: [
    ['assaulter', 3],
    ['gunner', 2],
    ['turret', 1],
  ],
  m01Assault: [
    ['assaulter', 4],
    ['gunner', 3],
  ],
  m01MastThree: [
    ['assaulter', 4],
    ['gunner', 3],
    ['turret', 2],
  ],
})) {
  const wave = JSON.parse(
    readFileSync('src/data/waves/missionPatrol.json', 'utf8'),
  );
  Object.assign(wave, {
    id,
    maxAlive: 8,
    waves: [
      {
        spawnIntervalS: 0.5,
        groups: groups.map(([enemy, count]) => ({ enemy, count })),
      },
    ],
  });
  writeFileSync(
    `src/data/waves/${id}.json`,
    JSON.stringify(wave, null, 2) + '\n',
  );
}
