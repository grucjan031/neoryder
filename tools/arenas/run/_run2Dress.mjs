// Wyposażenie pasaży, atrium, wejścia i wyjścia galerii „Atrium Nova” (run2): osłony, światła, szyldy,
// decale, zagrożenia, skrzynie i spawny. Wszystko poza sklepami (patrz _run2Shops.mjs).
import {
  COLOR,
  LEVELS,
  Q,
  R,
  ROOF,
  SLAB,
  STORY,
  box,
  deco,
  dims,
  fitSign,
  landingRects,
  prop,
  securityFixture,
  solid,
  textureAspect,
  vec,
} from './_run2Kit.mjs';

const C = COLOR;
const PI = Math.PI;

/** Naklejka podłogowa lub ścienna z kolorem. */
function mark(
  k,
  texture,
  x,
  y,
  z,
  w,
  h,
  yaw = 0,
  tint = C.warm,
  opacity = 0.7,
  surface = 'floor',
) {
  k.decals.push({
    texture,
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    tint,
    opacity,
  });
}

function tiledMark(k, texture, x, y, z, width, height, yaw, tint, opacity) {
  const repeats = Math.max(
    1,
    Math.round(width / (height * textureAspect(texture))),
  );
  const tileWidth = width / repeats;
  for (let i = 0; i < repeats; i++) {
    const offset = (i + 0.5) * tileWidth - width / 2;
    mark(
      k,
      texture,
      x + Math.cos(yaw) * offset,
      y,
      z - Math.sin(yaw) * offset,
      tileWidth,
      height,
      yaw,
      tint,
      opacity,
    );
  }
}

function promo(k, p, x, z) {
  const model = 'mall_promo_stand';
  const { w, h, d } = dims(model);
  p.reserve(R(x - w / 2, x + w / 2, z - d / 2, z + d / 2), 0);
  deco(k, model, x, 0, z);
  box(k, x, h / 2, z, w, h, d, 'metal', { visible: false });
}

/**
 * Zamknięte witryny z kratami na południowych ścianach pięter i na ślepych ścianach końców pasaży:
 * zamiast pustych kafelków są drzwi/witryny, szyldy i własne światło.
 */
function facades(k, p) {
  const place = (x, z, y, yaw, texture, tint) => {
    deco(k, 'mall_storefront', x, y, z, yaw);
    const sideways = Math.abs(Math.sin(yaw)) > 0.5;
    const ox = sideways ? Math.sin(yaw) : 0,
      oz = sideways ? 0 : Math.cos(yaw);
    deco(k, 'mall_shutter_grille', x + ox * 0.1, y, z + oz * 0.1, yaw);
    // Zaciemniona szyba za kratą, żeby nie było widać okładziny korytarza.
    box(
      k,
      x + ox * 0.025,
      y + 1.8,
      z + oz * 0.025,
      sideways ? 0.05 : 4,
      3.6,
      sideways ? 4 : 0.05,
      'trim',
      { walkable: false },
    );
    box(
      k,
      x + ox * 0.1,
      y + 1.8,
      z + oz * 0.1,
      sideways ? 0.18 : 4,
      3.6,
      sideways ? 4 : 0.18,
      'metal',
      { visible: false, walkable: false },
    );
    for (const edge of [-2.9, -2.1, 2.1, 2.9])
      box(
        k,
        x + ox * 0.245 + oz * edge,
        y + 1.8,
        z + oz * 0.245 + ox * edge,
        sideways ? 0.49 : 0.2,
        3.6,
        sideways ? 0.2 : 0.49,
        'metal',
        { visible: false, walkable: false },
      );
    box(
      k,
      x + ox * 0.48,
      y + 4.15,
      z + oz * 0.48,
      sideways ? 0.095 : 2.75,
      0.86,
      sideways ? 2.75 : 0.095,
      'trim',
      { walkable: false },
    );
    const size = fitSign(texture, 2.6, 0.8);
    k.neon(
      texture,
      x + ox * 0.55,
      y + 4.15,
      z + oz * 0.55,
      size.w,
      size.h,
      yaw,
      tint,
      0,
    );
    const lx = x + ox * 2.15,
      lz = sideways ? 23.3 : z + oz * 2.15;
    const ceiling = y === LEVELS[2] ? ROOF : y + STORY - 0.14;
    const base = ceilingPanel(k, lx, ceiling, lz, yaw + Q);
    k.light(lx, base - 0.05, lz, tint, 16, 9, {
      floorY: y,
      groundGlow: false,
    });
    p.reserve(
      sideways
        ? R(x - 0.5, x + 0.5, z - 3, z + 3)
        : R(x - 3, x + 3, z - 0.5, z + 0.5),
      y,
    );
  };
  for (const level of [1, 2]) {
    const y = LEVELS[level];
    place(-8, 25, y, PI, 'mall_opening', C.green);
    place(8, 25, y, PI, 'mall_new_collection', C.amber);
  }
  for (const level of [0, 1, 2]) {
    const y = LEVELS[level];
    place(-18, 21.5, y, Q, 'mall_fashion', C.violet);
    place(18, 21.5, y, -Q, 'mall_sale', C.amber);
  }
}

/** Rekwizyty parteru: fontanna, ławki, kioski, ekspozycja samochodu, wyspy wypoczynkowe. */
function groundFloor(k, p) {
  // Ośmioboczna misa (1 m) i smukła rzeźba: jedno pudło stawiało niewidzialną ścianę nad wodą.
  const ring = 2.65,
    basin = 0.97,
    // Pociski zatrzymuje siatka fontanny; te bryły są tylko dla ciał.
    ghost = { visible: false, walkable: false, bullets: false };
  k.deco('mall_fountain', 0, 0, 0, 0);
  const spout = dims('mall_fountain').h;
  box(k, 0, spout / 2, 0, 2, spout, 2, 'metal', ghost);
  for (const turn of [0, 1, 2, 3])
    box(k, 0, basin / 2, 0, 6.4, basin, ring, 'metal', {
      ...ghost,
      rotation: vec(0, (turn * PI) / 4, 0),
    });
  box(k, 0, 1.5, 0, 2.9, 1.1, 2.9, 'metal', ghost);
  p.prop('mall_bench', 0, -5.2);
  p.prop('mall_bench', 0, 5.2);
  p.prop('mall_bench', 5.2, 0, 0, 1);
  p.prop('mall_bench', -5.2, 0, 0, 1);
  p.prop('mall_kiosk', -7.5, 9.5);
  p.prop('mall_kiosk', 8.5, -10.5);
  p.prop('mall_kiosk', 8.5, 2);
  // Ekspozycja promocyjna: samochód na podeście z neonowym obrysem i słupkami z taśmą.
  const cx = -10.5,
    cz = -5.2;
  p.reserve(R(cx - 3.2, cx + 3.2, cz - 1.9, cz + 1.9), 0);
  box(k, cx, 0.15, cz, 6.4, 0.3, 3.8, 'mall_terrazzo_inlay', {
    walkable: false,
  });
  prop(k, 'mall_showcar', cx, cz, 0.3, 0, { material: 'metal' });
  for (const [x, z, w, d] of [
    [cx, cz - 1.75, 6.1, 0.08],
    [cx, cz + 1.75, 6.1, 0.08],
    [cx - 2.95, cz, 0.08, 3.5],
    [cx + 2.95, cz, 0.08, 3.5],
  ])
    box(k, x, 0.34, z, w, 0.08, d, 'neon_amber', { walkable: false });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      box(k, cx + sx * 3.35, 0.5, cz + sz * 2.15, 0.12, 1.0, 0.12, 'trim');
    }
  for (const sz of [-1, 1])
    box(k, cx, 0.85, cz + sz * 2.15, 6.7, 0.04, 0.04, 'hivis');
  for (const sx of [-1, 1])
    box(k, cx + sx * 3.35, 0.85, cz, 0.04, 0.04, 4.3, 'hivis');
  // Wyspy wypoczynkowe: donica i dwie ławki. Odstęp 0,55 m jest za wąski dla gracza (kapsuła 0,7 m),
  // więc nie ma szczeliny, do której wróg (prześwit 0,8 m) nie znajdzie drogi.
  for (const [x, z] of [
    [-8.5, 15],
    [9, -15],
  ]) {
    p.prop('mall_planter', x, z);
    p.prop('mall_bench', x, z - 1.7);
    p.prop('mall_bench', x, z + 1.7);
  }
  // Trzecia wyspa i planter przy ESC-1 przełamują wschodnią część atrium.
  p.prop('mall_planter', 9.2, 9.6);
  p.prop('mall_bench', 9.6, 11.3);
  p.prop('mall_planter', 9.8, 15.5, 0, 1);
  p.prop('mall_planter', -9.5, -14.6);
  p.prop('mall_bench', -9.5, -12.9);
  p.prop('mall_bench', -9.5, -16.3);
  p.prop('mall_directory', -2.5, -10.5);
  p.prop('mall_directory', 2, 11.5);
  // Mniejsze wyspy na środku przecinają puste pole widoczne z pasażu wschodniego.
  for (const x of [1.15, 2.45]) p.prop('res_ficus_planter', x, -8.5);
  p.prop('mall_bench', 1.8, -10.15);
  p.prop('mall_trash_bin', 5.6, -5.2);
  for (const x of [-2.25, -0.95]) p.prop('res_ficus_planter', x, 8.4);
  p.prop('mall_trash_bin', -1.6, 10.1);
  promo(k, p, 6.5, 5.1);
  promo(k, p, -6.6, -3.0);
  // Pasaże boczne.
  for (const [z, kind] of [
    [-14, 'mall_planter'],
    [-8, 'mall_bench'],
    [-2, 'mall_planter'],
    [4, 'mall_bench'],
    [10, 'mall_planter'],
    [15.5, 'mall_bench'],
  ])
    p.prop(kind, -15, z, 0, 1);
  for (const [z, kind] of [
    [-14, 'mall_bench'],
    [-8, 'mall_planter'],
    [-2, 'mall_bench'],
    [4, 'mall_planter'],
    [10, 'mall_bench'],
    [16, 'mall_planter'],
  ])
    p.prop(kind, 15, z, 0, 1);
  // Północ: dojście do wyjścia.
  for (const s of [-1, 1]) {
    p.prop('mall_planter', s * 7, -21.5);
    p.prop('mall_bench', s * 10.5, -23.5);
    p.prop('mall_trash_bin', s * 4.5, -24.3);
    p.prop('mall_directory', s * 3.6, -19.4);
    p.prop('mall_bench', s * 4.3, -22.3, 0, 1);
  }
  // Południe: start, informatory, ławki, kosze.
  p.prop('mall_planter', -3.5, 19.5);
  for (const s of [-1, 1]) {
    p.prop('mall_directory', s * 6.5, 20.5);
    p.prop('mall_bench', s * 11, 23.4);
    p.prop('mall_trash_bin', s * 3.6, 24.4);
    promo(k, p, s * 3.5, 22.2);
  }
}

/** Rekwizyty pięter: donice, ławki, kosze, informatory, osłony na mostkach. */
function upperFloors(k, p) {
  const sets = {
    1: {
      W: [
        [-14, 'mall_planter'],
        [-8, 'mall_bench'],
        [-1, 'mall_directory'],
        [9, 'mall_planter'],
        [15, 'mall_bench'],
      ],
      E: [
        [-14, 'mall_bench'],
        [-8, 'mall_planter'],
        [-1, 'mall_trash_bin'],
        [9, 'mall_bench'],
        [15, 'mall_planter'],
      ],
      N: [
        [-8, -21.8, 'mall_planter'],
        [6, -22.5, 'mall_bench'],
        [10.5, -23.5, 'mall_trash_bin'],
        [0, -19.6, 'mall_directory'],
      ],
      S: [
        [-8, 21.5, 'mall_planter'],
        [8, 21.5, 'mall_planter'],
        [0, 19.6, 'mall_directory'],
        [12.6, 24.2, 'mall_trash_bin'],
        [-12.6, 24.2, 'mall_trash_bin'],
      ],
    },
    2: {
      W: [
        [-14, 'mall_planter'],
        [-9.5, 'mall_bench'],
        [1, 'mall_planter'],
        [9, 'mall_bench'],
        [15, 'mall_planter'],
      ],
      E: [
        [-14, 'mall_bench'],
        [-9.5, 'mall_planter'],
        [1, 'mall_bench'],
        [9, 'mall_planter'],
        [15, 'mall_bench'],
      ],
      N: [
        [8, -21.8, 'mall_planter'],
        [-6, -22.5, 'mall_bench'],
        [-10.5, -23.5, 'mall_trash_bin'],
        [0, -19.6, 'mall_directory'],
      ],
      S: [
        [8, 21.5, 'mall_planter'],
        [-8, 22.5, 'mall_bench'],
        [0, 19.6, 'mall_directory'],
        [12.6, 24.2, 'mall_trash_bin'],
        [-12.6, 24.2, 'mall_trash_bin'],
      ],
    },
  };
  for (const level of [1, 2]) {
    const y = LEVELS[level];
    for (const [z, kind] of sets[level].W) p.prop(kind, -15, z, y, 1);
    for (const [z, kind] of sets[level].E) p.prop(kind, 15, z, y, 1);
    for (const [x, z, kind] of sets[level].N) p.prop(kind, x, z, y, 0);
    for (const [x, z, kind] of sets[level].S) p.prop(kind, x, z, y, 0);
  }
  // Mostki: ławki przy balustradach (środek zostaje wolny). Na L2 obie od strony z = -3: za ławką przy
  // drugiej balustradzie gracz stojący na poręczy był poza zasięgiem nawigacji wrogów.
  p.prop('mall_bench', -8.5, 3.6, LEVELS[1]);
  p.prop('mall_bench', 8.5, 5.4, LEVELS[1]);
  p.prop('mall_bench', -8.5, -3.6, LEVELS[2]);
  p.prop('mall_bench', 8.5, -3.6, LEVELS[2]);
  p.prop('mall_trash_bin', -11, 3.55, LEVELS[1]);
  p.prop('mall_trash_bin', 11, -3.55, LEVELS[2]);
  void k;
}

/**
 * Skrzynie: 5 dużych i 6 małych (chwytane Rezonansem), pod ścianami i w narożnikach, poza osiami
 * przejść i sprzed krat. Materiał container_graphite (PropRenderer na razie go ignoruje).
 */
function crates(k, p) {
  const big = [
    [-16.9, 24.4, 0],
    [16.9, 24.4, 0],
    [-16.9, 24.4, 1],
    [16.9, 24.4, 2],
    [-11.6, -24.4, 1],
  ];
  const small = [
    [-9.9, 9, 0],
    [10.9, -10, 0],
    [11, 2, 0],
    [3, -16.6, 0],
    [-9.5, -24.4, 1],
    [9.5, -24.4, 2],
  ];
  for (const [list, size, model] of [
    [big, 1, 'crate'],
    [small, 0.5, 'crate_small'],
  ])
    for (const [x, z, level] of list) {
      const y = LEVELS[level];
      if (!p.free(x, z, y, size / 2 + 0.05))
        throw new Error(
          `Skrzynia (${x}, ${z}, L${level}) leży przy rekwizycie.`,
        );
      p.reserve(R(x - size / 2, x + size / 2, z - size / 2, z + size / 2), y);
      k.arena.block({
        position: vec(x, y + size / 2, z),
        size: vec(size, size, size),
        material: 'container_graphite',
        model,
      });
    }
}

/** Zagrożenia parteru: bramka laserowa kordonu, pole elektryczne przy fontannie, dwie beczki. */
function hazards(k, p) {
  k.hazards.push(
    {
      kind: 'laser_gate',
      id: 'south-security-cordon',
      from: vec(-4.5, 0.85, 16.5),
      to: vec(2.75, 0.85, 16.5),
      cycle: { onS: 2.6, offS: 1.8 },
    },
    {
      kind: 'electric_field',
      id: 'fountain-short-circuit',
      position: vec(-7.5, 1, -0.8),
      size: vec(2.2, 2, 3),
      cycle: { onS: 3, offS: 2.4 },
    },
    {
      kind: 'explosive_barrel',
      id: 'atrium-lift-cell',
      position: vec(9.5, 0, 7),
    },
    {
      kind: 'explosive_barrel',
      id: 'elevator-ups-cell',
      position: vec(-2.9, 0, -15.5),
    },
  );
  // Kordon kończy się przed schodami ESC-1: słupek nie może stać w ich biegu.
  for (const x of [-5, 3.25]) {
    box(k, x, 0.6, 16.5, 0.2, 1.2, 0.2, 'machine', { walkable: false });
    box(k, x, 1.26, 16.5, 0.24, 0.12, 0.24, 'neon_amber', { walkable: false });
    p.reserve(R(x - 0.2, x + 0.2, 16.3, 16.7), 0);
  }
  for (const x of [-8.85, -6.15]) {
    box(k, x, 0.6, -0.8, 0.2, 1.2, 0.2, 'machine', { walkable: false });
    box(k, x, 1.26, -0.8, 0.24, 0.12, 0.24, 'neon_violet', { walkable: false });
  }
  k.light(-8.85, 1.45, -0.8, C.violet, 18, 8, {
    floorY: 0,
    groundGlow: false,
    flicker: { pattern: 'buzz', strength: 0.3 },
  });
  k.fx('sparks', -7.5, 0.9, -0.8, 1.2);
  mark(k, 'floor_hazard', -7.5, 0.01, -0.8, 3.0, 3.8, 0, C.amber, 0.6);
  tiledMark(k, 'floor_hazard', -0.95, 0.007, 16.5, 8.6, 0.9, 0, C.amber, 0.6);
}

/** Wejście główne za startem i wyjście ewakuacyjne na północy. */
function gates(k) {
  prop(k, 'mall_entrance_doors', 0, 31.44);
  box(k, 0, 3.3, 31.44, 4.8, 0.6, 0.32, 'trim');
  k.neon('bar_24h', -2.35, 2.5, 27.6, 1.8, 0.9, Q, C.amber, 0.2);
  k.neon('sake', 2.35, 2.6, 28.4, 1.6, 0.8, -Q, C.violet, 0.2);
  k.neon('hotel', -2.35, 1.6, 29, 1.4, 0.7, Q, C.green, 0.3);
  k.light(0, 3.0, 27.6, C.violet, 14, 7, { floorY: 0, groundGlow: false });
  // Wnętrze przedsionka za szybą: świecące listwy pod szyldami na bocznych ścianach i dodatkowe światło,
  // żeby szklane drzwi nie wyglądały jak czarna płyta.
  for (const x of [-2.3, 2.3])
    box(k, x, 0.9, 28.2, 0.06, 0.4, 3.4, 'light_panel', { walkable: false });
  k.light(0, 3.0, 29.3, C.amber, 12, 7, { floorY: 0, groundGlow: false });
  for (const z of [27.6, 29.3]) ceilingPanel(k, 0, 3.48, z, 0);
  for (const [x, z, lift] of [
    [-1, 25.1, 0.01],
    [1.4, 24.2, 0.01],
    [-0.4, 23.2, 0.01],
    [0.9, 22.5, 0.013],
  ])
    mark(k, 'puddle1', x, lift, z, 1.6, 1.2, x * 3, '#8fa5c8', 0.55);
  mark(k, 'puddle2', 0, 0.01, 27.5, 3.6, 2.4, 0, '#8fa5c8', 0.7);
  mark(
    k,
    'mall_wet_footprints',
    -1.6,
    0.016,
    23.8,
    1.2,
    2.6,
    0.4,
    C.warm,
    0.48,
  );
  mark(
    k,
    'mall_wet_footprints',
    1.8,
    0.016,
    22.6,
    1.2,
    2.4,
    -0.3,
    C.warm,
    0.48,
  );
  // Wyjście: zielony portal nad otworem i strzałki drogi ewakuacyjnej.
  k.neon('arrow', 0, 3.9, -24.9, 2.6, 1.0, 0, C.green, 0);
  box(k, 0, 3.55, -25.4, 5.0, 0.12, 0.3, 'neon_green', { walkable: false });
  k.light(0, 2.8, -27.75, C.green, 28, 13, { floorY: 0 });
  securityFixture(k, -3.2, 1.1, -25, 0);
  for (const z of [-21, -17.5, 8, 13.5, 19])
    mark(k, 'floor_arrow', 0, 0.01, z, 1.4, 1.6, 0, C.green, 0.55);
  mark(k, 'mall_exit_stencil', 0, 0.01, -24.2, 2.2, 2.2, 0, C.warm, 0.85);
}

/** Pierścienie świetlne, listwy i oznaczenia posadzki. */
function floorMarks(k) {
  // Ośmioboczna rozeta z kamiennym środkiem: cienkie wkładki nad płytą fundamentu.
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    box(
      k,
      Math.sin(a) * 4.25,
      -0.014,
      Math.cos(a) * 4.25,
      3.6,
      0.04,
      0.85,
      'mall_terrazzo_inlay',
      {
        rotation: vec(0, a, 0),
        walkable: false,
      },
    );
  }
  // Mokre ślady i rozproszone kałuże pod świetlikiem, poza basenem fontanny.
  for (const [x, z, yaw] of [
    [-3.2, 13, 0.2],
    [2.5, 8, -0.3],
    [-2, -7, 0.5],
    [5, -11.4, -0.4],
  ]) {
    mark(k, 'puddle2', x, 0.007, z, 3.2, 1.8, yaw, '#8fa5c8', 0.48);
    mark(
      k,
      'mall_wet_footprints',
      x + 0.6,
      0.018,
      z + 1.7,
      1.1,
      2.6,
      yaw,
      C.warm,
      0.62,
    );
  }
  for (const s of [-1, 1]) {
    for (const z of [-12, -4, 4, 12])
      tiledMark(
        k,
        'mall_tactile_strip',
        s * 12.5,
        0.01,
        z,
        6,
        0.4,
        Q,
        C.warm,
        0.85,
      );
    tiledMark(
      k,
      'mall_tactile_strip',
      s * 16.25,
      0.01,
      21,
      3.4,
      0.4,
      0,
      C.warm,
      0.85,
    );
  }
  for (const level of [0, 1, 2]) {
    const y = LEVELS[level] + 0.01;
    for (const z of [-10, -2, 6, 14])
      for (const s of [-1, 1])
        tiledMark(
          k,
          'mall_tactile_strip',
          s * 17.2,
          y,
          z,
          6,
          0.3,
          Q,
          C.warm,
          0.75,
        );
  }
  // Pasy ostrzegawcze przed grzebieniami ruchomych schodów (zatrzymane: przejście jest wolne).
  const combs = [
    [4.8, 0, 17.0],
    [-4.8, 0, -6.8],
    [-4.8, 5.2, 5.6],
    [4.8, 5.2, -18.6],
    [4.8, 5.2, 5.4],
    [-4.8, 5.2, -18.4],
    [-4.8, 10.4, 17.2],
    [4.8, 10.4, -6.8],
  ];
  for (const [x, y, z] of combs) {
    mark(k, 'mall_escalator_comb', x, y + 0.01, z, 2, 0.8, 0, C.warm, 0.6);
    tiledMark(
      k,
      'mall_tactile_strip',
      x,
      y + 0.015,
      z,
      2,
      0.45,
      0,
      C.warm,
      0.6,
    );
    // Podesty L2 są węższe niż rozstaw słupków i mają własne balustrady.
    if (y < LEVELS[2])
      for (const s of [-1, 1])
        box(k, x + s * 1.3, y + 0.5, z, 0.08, 1.0, 0.08, 'hivis', {
          walkable: false,
        });
  }
  for (const x of [-17, 17])
    for (const y of LEVELS)
      tiledMark(
        k,
        'mall_tactile_strip',
        x,
        y + 0.01,
        -17.6,
        1.8,
        0.5,
        0,
        C.warm,
        0.9,
      );
}

/** Kasetony spodów balkonów i mostków: jasne pola otoczone ciemnym rusztem. */
function soffits(k) {
  const tile = (x, y, z, w, d) => {
    box(k, x, y + 0.02, z, w, 0.08, d, 'mall_acoustic_ceiling', {
      walkable: false,
    });
  };
  for (const level of [1, 2]) {
    const y = LEVELS[level] - 0.52;
    for (const s of [-1, 1]) {
      for (const x of [13.5, 16.5])
        for (const z of [
          -16.5, -13.5, -10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5, 13.5,
          16.5, 19.5, 22.5,
        ])
          tile(s * x, y, z, 2.85, 2.85);
    }
    for (const z of [-23.3, -20.3, 19.5, 22.5])
      for (const x of [-10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5])
        tile(x, y, z, 2.85, 2.85);
    // Narożniki przy otworach klatek: wąski pas nie przecina biegów schodów.
    for (const s of [-1, 1])
      for (const z of [-23.3, -20.3]) {
        tile(s * 13, y, z, 1.85, 2.85);
        ceilingPanel(k, s * 13, y - 0.02, z, Q);
      }
    const z = level === 1 ? 4.5 : -4.5;
    for (const x of [-10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5]) {
      const rect = R(x - 1.425, x + 1.425, z - 1.375, z + 1.375);
      for (const part of landingRects(rect, LEVELS[level]))
        tile(
          (part.minX + part.maxX) / 2,
          y,
          (part.minZ + part.maxZ) / 2,
          part.maxX - part.minX,
          part.maxZ - part.minZ,
        );
    }
    for (const x of [-7.5, 7.5])
      box(k, x, y - 0.03, z, 2, 0.02, 0.8, 'light_panel', {
        walkable: false,
      });
    for (const edge of [-1, 1])
      box(k, 0, y - 0.025, z + edge * 1.32, 23.5, 0.025, 0.06, 'light_panel', {
        walkable: false,
      });
  }
  // Sufit nad klatkami, bez zamykania otworów między kondygnacjami.
  for (const s of [-1, 1]) {
    for (const x of [15, 17])
      for (const z of [-23.3, -20.3]) tile(s * x, ROOF - 0.12, z, 1.85, 2.85);
    for (const y of [2.6, 7.8]) {
      tile(s * 16, y - SLAB - 0.08, -24.1, 3.85, 1.65);
      box(k, s * 16, y - SLAB - 0.11, -24.1, 1.4, 0.02, 0.65, 'light_panel', {
        walkable: false,
      });
    }
    for (const z of [-23.3, -20.3])
      for (const x of [15, 17]) ceilingPanel(k, s * x, ROOF - 0.14, z, Q);
  }
  // Podwieszane kasetony w obu przedsionkach.
  for (const [z, y, length] of [
    [28.8, 3.54, 5.6],
    [-28.4, 3.34, 6.8],
  ]) {
    for (const s of [-1, 1]) tile(s * 1.2, y, z, 2.25, length - 0.15);
    if (z < 0) ceilingPanel(k, 0, y - 0.02, -27.75, 0);
  }
}

function ceilingPanel(k, x, underside, z, yaw) {
  const y = underside - 0.45;
  deco(k, 'mall_ceiling_panel', x, y, z, yaw);
  return y;
}

/** Światła: świetlik, fontanna, winda, mostki, klucz. Każde światło ma widoczną oprawę. */
function lights(k) {
  // Fontanna: dwa niebieskie światła w basenie i bursztynowy rdzeń rzeźby (oprawy w modelu).
  k.light(-1.8, 0.82, 0, C.blue, 28, 14, { floorY: 0, groundGlow: false });
  k.light(1.8, 0.82, 0, C.blue, 28, 14, { floorY: 0, groundGlow: false });
  k.light(0.52, 3.69, 0.38, C.amber, 24, 12, { floorY: 0, groundGlow: false });
  // Świetlik: dwa chłodne źródła w kratownicy.
  for (const z of [-9, 9]) {
    box(k, 0, 15.75, z, 0.75, 0.06, 0.14, 'light_panel');
    k.light(0, 15.68, z, C.blue, 36, 22, { floorY: 0, groundGlow: false });
  }
  // Winda panoramiczna: kabina i szyb.
  k.light(0, 8.78, -16.22, C.blue, 26, 14, {
    floorY: (6.72 * 15.6) / 15.8,
    groundGlow: false,
  });
  k.light(0, 12.95, -14.41, C.amber, 20, 12, { floorY: 0, groundGlow: false });
  // Mostki: słupki-latarnie na balustradzie.
  for (const [x, y, z] of [
    [-9, LEVELS[1], 3.2],
    [9, LEVELS[2], -3.2],
  ]) {
    box(k, x, y + 1.25, z, 0.12, 2.5, 0.12, 'metal', { walkable: false });
    box(k, x, y + 2.55, z, 0.5, 0.12, 0.5, 'light_panel', { walkable: false });
    k.light(x, y + 2.45, z, C.warm, 20, 12, { floorY: y, groundGlow: false });
  }
  // Pasaże: kasetony sufitowe (decor) w trzech rzędach na każdej kondygnacji, wybrane świecą.
  for (const level of [0, 1, 2]) {
    const y0 = LEVELS[level];
    const top = level === 2 ? ROOF : y0 + STORY - 0.06;
    const underside = level === 2 ? ROOF : top - 0.08;
    const panel = (x, z, rot) => {
      const base = ceilingPanel(k, x, underside, z, rot);
      box(
        k,
        x,
        base - 0.008,
        z,
        rot ? 0.8 : 2.0,
        0.025,
        rot ? 2.0 : 0.8,
        'light_panel',
        { walkable: false },
      );
    };
    for (const s of [-1, 1])
      for (const z of [-15, -9, -3, 3, 9, 15, 21]) panel(s * 15, z, Q);
    for (const s of [-1, 1])
      for (const x of [-6, -2, 2, 6]) panel(x, s * 21.5, 0);
    // Listwy na spodach balkonów podkreślają krawędzie i oświetlają wizualnie stropy.
    if (level < 2) {
      for (const s of [-1, 1])
        box(k, s * 12.65, top - 0.018, 0, 0.1, 0.035, 35.6, 'light_panel', {
          walkable: false,
        });
      for (const z of [-18.65, 18.65])
        box(k, 0, top - 0.018, z, 22.5, 0.035, 0.1, 'light_panel', {
          walkable: false,
        });
    }
  }
  for (const [x, level, z, color, flicker] of [
    [-15, 0, -3, C.warm],
    [15, 0, 9, C.warm],
    [6, 0, 21.5, C.warm],
    [-6, 0, 21.5, C.warm],
    [-15, 1, 9, C.warm],
    [15, 1, -3, C.amber, { pattern: 'pulse', periodS: 2.4 }],
    [-15, 2, -3, C.warm],
    [15, 2, 9, C.amber, { pattern: 'pulse', periodS: 2.4 }],
    // Tył parteru i ostatnie piętro: bez tych opraw były tu niemal czarne płaszczyzny.
    [-6, 0, -21.5, C.warm],
    [6, 0, -21.5, C.warm],
    [-6, 1, -21.5, C.warm],
    [6, 1, -21.5, C.warm],
    [-6, 2, -21.5, C.violet],
    [6, 2, -21.5, C.warm],
    [-15, 2, 9, C.warm],
    [15, 2, -9, C.warm],
    [-2, 2, 21.5, C.warm],
  ]) {
    const y0 = LEVELS[level];
    const top = level === 2 ? ROOF : y0 + STORY - 0.14;
    k.light(x, top - 0.5, z, color, level === 0 ? 17 : 22, 12, {
      floorY: y0,
      groundGlow: false,
      ...(flicker ? { flicker } : {}),
    });
  }
}

/** Szyldy i hologramy atrium; szyldy sklepów dodaje _run2Shops.mjs. */
function signage(k) {
  // Płaskie, dwustronne banery zastępują nieczytelne stożki projektorów w atrium.
  for (const [x, z, texture] of [
    [-8, -1, 'mall_new_collection'],
    [8, -1, 'mall_sale'],
  ]) {
    box(k, x, 9.0, z, 1.3, 1.95, 0.05, 'lacquer', { walkable: false });
    for (const dx of [-0.5, 0.5])
      box(k, x + dx, 12.8, z, 0.025, 5.6, 0.025, 'metal', { walkable: false });
    for (const yaw of [0, PI])
      k.neon(
        texture,
        x,
        9.0,
        z + (yaw ? -0.05 : 0.05),
        1.2,
        1.8,
        yaw,
        '#867d6c',
        0,
      );
  }
  for (const level of [0, 1, 2]) {
    const y = LEVELS[level];
    for (const s of [-1, 1]) {
      box(k, s * 11.48, y + 2.95, 9, 0.04, 0.96, 1.9, 'trim');
      k.neon(
        `floor_l${level}`,
        s * 11.445,
        y + 2.95,
        9,
        1.8,
        0.9,
        -s * Q,
        C.warm,
        0,
      );
      k.neon(
        `floor_l${level}`,
        s * 16.3,
        y + 2.6,
        24.92,
        2.0,
        1.0,
        PI,
        C.warm,
        0,
      );
    }
    if (level)
      for (const x of [-8, 8]) {
        const face = x < 0 ? 18.5 : 18.17;
        if (x > 0) box(k, x, y + 0.6, face - 0.025, 0.76, 1.1, 0.05, 'trim');
        k.neon(
          'mall_new_collection',
          x,
          // Na słupie szyld wisi nad cokołem.
          y + (x < 0 ? 0.9 : 0.6),
          face + 0.015,
          0.7,
          1.05,
          0,
          C.warm,
          0,
        );
      }
  }
  // Oznaczenia klatek schodowych (zielone strzałki), na ścianie przy wejściach.
  // Wyżej niż spód biegu na lane 15, żeby bryła schodów nie zasłaniała strzałki od strony atrium.
  k.neon('arrow', -17.9, 4.9, -21.5, 1.8, 0.8, Q, C.green, 0);
  k.neon('arrow', 17.9, 4.9, -21.5, 1.8, 0.8, -Q, C.green, 0);
}

/** Spawny: 6 na parterze, 5 na L1, 5 na L2 (z wysokością kondygnacji). */
export const SPAWNS = [
  [-15.3, 0, 6.5],
  [14.8, 0, 7],
  [-12.5, 0, 7.5],
  [12.5, 0, -3],
  [-12, 0, -20],
  [12, 0, -20],
  [-17, 5.2, 12],
  [16.8, 5.2, -9],
  [16, 5.2, 3.5],
  [-12, 5.2, -20],
  [11, 5.2, 20],
  [-16.8, 10.4, 10],
  [16.8, 10.4, 10],
  [16, 10.4, -4],
  [-16.8, 10.4, -5],
  [12, 10.4, -20],
];

/** Usuwa kafle pasa dotykowego przykryte automatem, cokołem słupa albo podestem wystawy. */
function hideCoveredStrips(k) {
  const { blocks } = k.arena.toRoom();
  const covered = ({ position: p, size, yaw }) => {
    const turned = Math.abs(Math.sin(yaw)) > 0.5;
    const hw = (turned ? size.h : size.w) / 2,
      hd = (turned ? size.w : size.h) / 2;
    return blocks.some((b) => {
      const quarter = Math.abs(Math.sin(b.rotation?.y ?? 0)) > 0.5;
      const bw = (quarter ? b.size.z : b.size.x) / 2,
        bd = (quarter ? b.size.x : b.size.z) / 2;
      return (
        !b.rotation?.x &&
        b.position.y - b.size.y / 2 < p.y + 0.3 &&
        b.position.y + b.size.y / 2 > p.y + 0.02 &&
        Math.min(p.x + hw, b.position.x + bw) >
          Math.max(p.x - hw, b.position.x - bw) + 0.05 &&
        Math.min(p.z + hd, b.position.z + bd) >
          Math.max(p.z - hd, b.position.z - bd) + 0.05
      );
    });
  };
  k.decals.splice(
    0,
    k.decals.length,
    ...k.decals.filter(
      (d) => d.texture !== 'mall_tactile_strip' || !covered(d),
    ),
  );
}

export function dress(k, placer) {
  facades(k, placer);
  groundFloor(k, placer);
  upperFloors(k, placer);
  crates(k, placer);
  hazards(k, placer);
  gates(k);
  floorMarks(k);
  soffits(k);
  lights(k);
  signage(k);
  // Słupy: szafki bezpieczeństwa (gaśnica, przycisk, kamera) na trzech kondygnacjach.
  for (const level of [0, 1, 2])
    for (const [x, z] of [
      [-12, -9],
      [-12, 9],
      [12, -9],
      [12, 9],
    ]) {
      const s = Math.sign(x);
      securityFixture(
        k,
        x - s * 0.5,
        LEVELS[level] + 1.1,
        z,
        -s * Q,
      );
    }
  // Deszcz tylko nad świetlikiem: wnętrze galerii osłonięte do 15,8 m.
  k.rainShelters.push({ position: vec(0, 7.4, -3), size: vec(54, 18.4, 70) });
  k.arena.roomMeta({ weatherFloorY: 17.3 });
  hideCoveredStrips(k);
  void solid;
}
