// Hala peronowa H „Węzeł Kamienna” (§3.1 docs/maps/hideout.md): perony, niecki, tory, skład,
// kolumny międzytorza, sklepienie z żeber i kasetonów, galerie, kładka, przejścia, portale.
import {
  C,
  PI,
  Q,
  R,
  Y,
  box,
  collider,
  decal,
  fireBarrel,
  furn,
  railBars,
  decor,
  facePanel,
  fx,
  glow,
  light,
  mblock,
  neonText,
  panel,
  ramp,
  sign,
  slab,
  slopeBox,
  wallX,
  wallZ,
} from './_kit.mjs';

/** Żebra sklepienia i pilastry przyścienne co 8 m (x = −32…32) plus żebra skrajne. */
export const RIB_X = [-39.6, -32, -24, -16, -8, 0, 8, 16, 24, 32, 39.6];
/** Kolumny międzytorza co 8 m, w połowie między żebrami. */
export const COLUMN_X = [-36, -28, -20, -12, -4, 4, 12, 20, 28, 36];
/** Łukowe przejścia w ścianach podłużnych (środki X). */
export const ARCH_N = [-20, 4, 20];
export const ARCH_S = [-20, -4, 12, 28];
/** Przejścia przez tory na poziomie peronu (zakres X). */
export const CROSS_W = [-34.8, -32.4];
export const CROSS_E = [14.5, 17.5];
/** Skład: środki wagonów (13,5 m) na torze T1, z = −4,5. */
export const TRAIN_Z = -4.5;
export const CARS = [
  { x: -23.25, model: 'met_train_car', open: false },
  { x: -9, model: 'met_train_car_open', open: true },
  { x: 5.25, model: 'met_train_car_open', open: true },
];
export const T2_Z = 3.5;
/** Wnętrze hali do odbić w wodzie. */
export const HALL_BOX = {
  min: { x: -40, y: -1.6, z: -13 },
  max: { x: 40, y: 14, z: 13 },
};
/** Miejsca kapania ze sklepienia na tor T2 (x, z). */
export const WATER_DRIPS = [
  [-3, 2.6],
  [7.5, 4.4],
  [15, 2.2],
];
/** Kładka K nad torami (x −7,2…−4,8). */
export const K = { x0: -7.2, x1: -4.8 };
/** Galerie G1 (y 5,5): pomost x −28…28, schody przy ścianie. */
/**
 * Spód żebra sklepienia (intrados, świat): pary (|z|, y) z pomiaru `met_vault_rib.glb` (+3 m pilastra),
 * od nogi żebra do zwornika. Świecąca listwa biegnie tuż pod nim.
 */
const RIB_INTRADOS = [
  [12.12, 10.06],
  [11.43, 11.04],
  [10.29, 11.97],
  [9.57, 12.39],
  [8.72, 12.8],
  [7.86, 13.14],
  [6.89, 13.45],
  [5.8, 13.73],
  [4.71, 13.92],
  [3.62, 14.13],
  [2.44, 14.25],
  [1.18, 14.34],
  [0, 14.36],
];
/** Krąg przy ognisku na P2 przed spawnem (beczka) i siedziska po obu stronach (x). */
export const FIRE = { x: -3.2, z: 7.6 };
export const FIRE_SEATS = [-5.0, -1.4];
export const GAL = { x0: -28, x1: 28, inner: 10.5, wall: 13 };
const ARCH_W = 3.2;
const ARCH_H = 3.3;
const WALL_LOW = 3.6;
const WALL_TOP = 9.4;
/**
 * Wykończenie dolnego pasa kafli: ciemny cokół, bursztynowy pas linii stacji i stalowa listwa.
 * Pas wystaje tylko 1,5 cm, żeby plakaty (lico + 3 cm) leżały przed nim.
 */
const TRIM = [
  { y0: 0, y1: 0.32, depth: 0.07, material: 'met_vault_concrete' },
  { y0: 2.28, y1: 2.42, depth: 0.015, material: 'hivis' },
  { y0: 3.48, y1: 3.62, depth: 0.09, material: 'metal' },
];

/**
 * Górny pas ściany podłużnej nad galerią: zielony pas kafli pod napisami KAMIENNA, korytko kablowe i rura
 * pod gzymsem (`ceiling`), zacieki i stare tabliczki stacyjne.
 */
function upperWall(L, upper, side) {
  facePanel(L, upper, side < 0 ? 's' : 'n', 'met_wall_tile_green', 6.95, 7.25, {
    tint: '#7aa886',
    tileM: 1.5,
  });
  const face = side * 13;
  const span = (d0, d1) => [
    Math.min(face - side * d0, face - side * d1),
    Math.max(face - side * d0, face - side * d1),
  ];
  box(L, -40, 40, 8.45, 8.58, ...span(0, 0.24), 'metal', { ceiling: true });
  box(L, -40, 40, 8.74, 8.94, ...span(0.05, 0.25), 'rust', { ceiling: true });
  const zd = side * 12.97;
  const yaw = side < 0 ? 0 : PI;
  for (const x of [-36, -20, -4, 20, 36])
    decal(L, 'leak_streak', x + side * 1.1, 6.9, zd, 1.0, 2.0, yaw, 'wall');
  for (const x of [-36, 36])
    decal(L, 'targ_ee_kamienna', x, 6.2, zd, 1.1, 0.8, yaw, 'wall');
}

/** Listwy na licu odcinka ściany podłużnej (`side` −1 = północ, lico na z −13; +1 = południe, z 13). */
function wallTrimX(L, part, side) {
  const xa = Math.max(-40, part.position.x - part.size.x / 2),
    xb = Math.min(40, part.position.x + part.size.x / 2);
  if (xb - xa < 0.3) return;
  const face = side * 13;
  // Tablica odjazdów (x −7,2…−0,8) wisi na licu: pod nią tylko cokół.
  const board = side < 0 ? [-7.6, -0.4] : null;
  for (const [i, t] of TRIM.entries()) {
    const spans =
      i > 0 && board && xa < board[1] && xb > board[0]
        ? [
            [xa, board[0]],
            [board[1], xb],
          ]
        : [[xa, xb]];
    for (const [a, b] of spans)
      if (b - a > 0.3)
        box(
          L,
          a,
          b,
          t.y0,
          t.y1,
          Math.min(face, face - side * t.depth),
          Math.max(face, face - side * t.depth),
          t.material,
        );
  }
}

export function buildHall(L) {
  platforms(L);
  pit(L);
  walls(L);
  vault(L);
  columns(L);
  train(L);
  galleries(L);
  footbridge(L);
  crossings(L);
  portals(L);
  hallDressing(L);
}

function platforms(L) {
  // P1 i P2: monolityczne płyty lastryko (−1,6…0), krawędzie peronu jako bloki-modele co 4 m.
  slab(L, R(-40, 40, -13, -7), Y.pit, 0, 'met_terrazzo');
  slab(L, R(-40, 40, 7, 13), Y.pit, 0, 'met_terrazzo');
  for (const side of [-1, 1]) {
    const zEdge = side * 6.5;
    box(
      L,
      -40,
      40,
      Y.pit,
      -0.3,
      side < 0 ? -7 : 6,
      side < 0 ? -6 : 7,
      'met_wall_tile_cream',
    );
    for (let x = -38; x <= 38; x += 4)
      mblock(L, 'met_platform_edge', x, -0.3, zEdge, 4, 0.3, 1, {
        yaw: side < 0 ? 0 : PI,
        material: 'met_platform_edge_strip',
      });
  }
}

function pit(L) {
  // Wspólne dno niecek T1, międzytorza i T2 (−1,6), wchodzi do tuneli za portalami.
  slab(L, R(-46, 46, -6, 6), Y.pit - 0.4, Y.pit, 'met_ballast');
  for (const z of [TRAIN_Z, T2_Z])
    for (let x = -44; x <= 44; x += 4)
      decor(L, 'met_track_segment', x, Y.pit, z);
  // Zalany tor T2: rozlewisko z nieregularnym brzegiem między podkładami i kapanie ze sklepienia.
  // Po M15 (`until`) zastępuje je tafla na całą nieckę z `_campaign.mjs`.
  L.setPieces.push({
    kind: 'waterSurface',
    position: { x: 5, y: Y.water, z: 3.5 },
    size: { x: 46, z: 4.8 },
    shoreM: 1.5,
    reflectBox: HALL_BOX,
    drips: WATER_DRIPS.map(([x, z]) => ({ x, y: Y.water, z })),
    until: 'm15-kamienna',
  });
  for (const [x, z] of WATER_DRIPS) fx(L, 'drip', x, 8.6, z, 1.4);
  // Zejście z P2 do niecki T2 ze skrzyń (5 stopni po 0,32 m) — dojście do wnęki z łódką.
  for (let i = 0; i < 4; i++) {
    const top = -0.32 * (i + 1);
    box(
      L,
      -14.4,
      -12.6,
      Y.pit,
      top,
      6 - 0.46 * (i + 1),
      6 - 0.46 * i,
      i % 2 ? 'wood' : 'scaffold_planks',
    );
  }
  // Zejście schodkami z P1 do niecki T1 przy portalu E.
  ramp(L, 'z', -6, 0, -3.4, Y.pit, 38.2, 1.6, { material: 'tread_plate' });
  box(L, 37.3, 37.4, -1.2, 1.0, -6.0, -3.6, 'metal');
  box(L, 39.0, 39.1, -1.2, 1.0, -6.0, -3.6, 'metal');
  // Kozioł oporowy na końcu toru T2 przy zaporze W.
  mblock(L, 'met_track_buffer', -38.4, Y.pit, T2_Z, 2.9, 1.54, 1.8, {
    yaw: Q,
    material: 'metal',
  });
}

function walls(L) {
  for (const side of [-1, 1]) {
    const z0 = side < 0 ? -14 : 13,
      z1 = side < 0 ? -13 : 14;
    const arches = side < 0 ? ARCH_N : ARCH_S;
    // Dolny pas kafli w butelkowej zieleni z łukowymi przejściami, górny pas kremowy.
    const lower = wallX(
      L,
      -41,
      41,
      z0,
      z1,
      0,
      WALL_LOW,
      'met_wall_tile_green',
      arches.map((x) => ({
        a: x - ARCH_W / 2,
        b: x + ARCH_W / 2,
        top: ARCH_H,
      })),
    );
    for (const part of lower) wallTrimX(L, part, side);
    const upper = box(
      L,
      -41,
      41,
      WALL_LOW,
      WALL_TOP,
      z0,
      z1,
      'met_wall_tile_cream',
      { ceiling: true },
    );
    upperWall(L, upper, side);
    for (const x of arches) {
      // Próg pod przejściem i łukowa obudowa z emaliowaną tablicą KAMIENNA (front w stronę hali).
      box(L, x - ARCH_W / 2, x + ARCH_W / 2, -0.4, 0, z0, z1, 'met_terrazzo');
      decor(L, 'met_wall_tile_arch', x, 0, side * 12.69, side < 0 ? 0 : PI);
    }
    // Pilastry pod żebrami: kafel kremowy do 3 m, wyżej noga żebra (kolider).
    for (const x of RIB_X) {
      const zIn = side * 12.5;
      box(
        L,
        x - 0.45,
        x + 0.45,
        0,
        Y.vaultBase,
        Math.min(zIn, side * 13),
        Math.max(zIn, side * 13),
        'met_wall_tile_cream',
      );
      collider(
        L,
        x - 0.4,
        x + 0.4,
        Y.vaultBase,
        Y.vaultSpring,
        Math.min(zIn, side * 13),
        Math.max(zIn, side * 13),
      );
    }
  }
  // Ściany czołowe z otworami tuneli i tympanony pod sklepieniem.
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -41 : 40,
      x1 = side < 0 ? -40 : 41;
    const end = wallZ(
      L,
      -14,
      14,
      x0,
      x1,
      Y.pit,
      WALL_TOP,
      'met_wall_tile_green',
      [
        { a: -6, b: -1, top: 2.4 },
        { a: 1, b: 6, top: 2.4 },
      ],
    );
    // Cokół, pas i listwa tylko na odcinkach przy peronach (|z| > 6).
    // Wschodni odcinek P1 zajmuje terminal poligonu z ekranem — bez listew.
    const trimmed = end.filter(
      (p) => Math.abs(p.position.z) > 6 && !(side > 0 && p.position.z < 0),
    );
    for (const part of trimmed) {
      const face = side < 0 ? x1 : x0;
      const za = Math.max(-13, part.position.z - part.size.z / 2),
        zb = Math.min(13, part.position.z + part.size.z / 2);
      for (const t of TRIM)
        box(
          L,
          side < 0 ? face : face - t.depth,
          side < 0 ? face + t.depth : face,
          t.y0,
          t.y1,
          za,
          zb,
          t.material,
        );
    }
    box(L, x0, x1, WALL_TOP, Y.vaultTop + 0.5, -14, 14, 'met_vault_concrete', {
      ceiling: true,
    });
  }
}

function vault(L) {
  // Żebra (spód na 3 m) i kasetony (od 8,88 m) jako bloki `ceiling: true`: znikają w widoku z góry.
  // Kolider każdego to mała kostka w osi hali nad międzytorzem, poza zasięgiem gracza.
  for (const x of RIB_X)
    mblock(L, 'met_vault_rib', x, Y.vaultBase, 0, 0.8, 6.1, 0.8, {
      ceiling: true,
      material: 'met_vault_concrete',
    });
  for (let x = -36; x <= 36; x += 8)
    mblock(L, 'met_vault_coffer_bay', x, Y.vaultSpring, 0, 7.2, 0.2, 0.8, {
      ceiling: true,
      material: 'met_vault_concrete',
    });
  ribLights(L);
}

/**
 * Świecące łuki: bursztynowa listwa na spodzie każdego żebra (od nogi nad galerią przez zwornik)
 * — rytm łuków w głąb hali widoczny z peronów i rysujący sklepienie bez nowych świateł punktowych.
 */
function ribLights(L) {
  const c = { ceiling: true };
  const t = 0.05;
  for (const x of RIB_X) {
    const xa = x - 0.07,
      xb = x + 0.07;
    for (const side of [-1, 1]) {
      // Noga żebra: pion na licu filara od 6,8 m (nad barierką galerii) do początku łuku.
      const [zLeg, yLeg] = RIB_INTRADOS[0];
      const zFace = side * (zLeg + 0.1);
      box(
        L,
        xa,
        xb,
        6.8,
        yLeg,
        Math.min(zFace, zFace - side * t),
        Math.max(zFace, zFace - side * t),
        'neon_amber',
        c,
      );
      for (let i = 0; i < RIB_INTRADOS.length - 1; i++) {
        const [za, ya] = RIB_INTRADOS[i];
        const [zb, yb] = RIB_INTRADOS[i + 1];
        slopeBox(
          L,
          xa,
          xb,
          side * za,
          ya - 0.035,
          side * zb,
          yb - 0.035,
          t,
          'neon_amber',
          c,
        );
      }
    }
  }
}

function columns(L) {
  for (const x of COLUMN_X)
    mblock(L, 'met_column_tiled', x, Y.pit, 0, 1.2, 6, 1.2, {
      material: 'met_wall_tile_green',
    });
  // Podciąg na kolumnach z lampami wiszącymi i banerami Iskry.
  box(L, -36.6, 36.6, 4.4, 4.9, -0.45, 0.45, 'met_vault_concrete');
  for (const x of COLUMN_X.slice(0, -1))
    decor(L, 'met_lamp_pendant', x + 2, 2.9, 0);
  for (const x of [-24, 8, 24]) decor(L, 'met_hanging_banner', x + 2, 1.49, 0);
  for (const x of [-30, -14, 2, 18, 34])
    box(L, x - 1.6, x + 1.6, 4.36, 4.4, -0.12, 0.12, 'light_panel');
}

function train(L) {
  const z0 = TRAIN_Z - 1.4,
    z1 = TRAIN_Z + 1.4;
  for (const car of CARS) {
    decor(L, car.model, car.x, Y.rail, TRAIN_Z);
    const xa = car.x - 6.75,
      xb = car.x + 6.75;
    // Podwozie, ściana +Z, ściany czołowe i dach (wierzch 2,3 m, chodliwy).
    collider(L, xa, xb, Y.rail, -0.3, z0, z1);
    collider(L, xa, xb, 2.05, 2.3, z0, z1, { walkable: true });
    if (!car.open) {
      collider(L, xa, xb, -0.3, 2.05, z0, z1);
      continue;
    }
    collider(L, xa, xb, -0.3, 0, z0, z1, { walkable: true });
    collider(L, xa, xb, 0, 2.05, z1 - 0.15, z1);
    collider(L, xa, xa + 0.15, 0, 2.05, z0, z1);
    collider(L, xb - 0.15, xb, 0, 2.05, z0, z1);
    collider(L, xa, car.x - 1.2, 0, 2.05, z0, z0 + 0.15);
    collider(L, car.x + 1.2, xb, 0, 2.05, z0, z0 + 0.15);
    // Ławki wzdłuż ścian poza przedsionkiem drzwi.
    for (const [a, b] of [
      [xa + 0.3, car.x - 1.6],
      [car.x + 1.6, xb - 0.3],
    ]) {
      collider(L, a, b, 0, 0.45, z1 - 0.6, z1 - 0.15);
      collider(L, a, b, 0, 0.45, z0 + 0.15, z0 + 0.6);
    }
    // Próg-kładka z peronu do drzwi.
    box(L, car.x - 1.2, car.x + 1.2, -0.06, 0, -6.15, z0 + 0.05, 'tread_plate');
  }
  // Międzywagonowe przejścia zamknięte.
  for (let i = 0; i < CARS.length - 1; i++)
    collider(L, CARS[i].x + 6.75, CARS[i + 1].x - 6.75, Y.rail, 2.3, z0, z1);
  // Czoła składu.
  decor(L, 'met_train_cab', -30.99, Y.rail, TRAIN_Z, -Q);
  decor(L, 'met_train_cab', 12.99, Y.rail, TRAIN_Z, Q);
  collider(L, -31.98, -30, Y.rail, 2.3, z0, z1, { walkable: true });
  collider(L, 12, 13.98, Y.rail, 2.3, z0, z1, { walkable: true });
  // Zakamarek 1: dach wagonu 1 — schodki ze skrzyń, drabina, koc, lampka.
  for (let i = 0; i < 7; i++) {
    const x1 = -24.4 - 0.55 * i;
    box(
      L,
      x1 - 0.55,
      x1,
      0,
      0.33 * (i + 1),
      -7.9,
      -6.7,
      i % 2 ? 'wood' : 'scaffold_planks',
    );
  }
  box(L, -28.25, -27.5, 2.2, 2.31, -6.7, z0 + 0.1, 'scaffold_planks');
  decor(L, 'met_ladder_steel', -18.2, -0.9, z0 - 0.48, PI);
  box(L, -21.5, -19.3, 2.3, 2.38, -5.2, -3.6, 'fabric');
  box(L, -23.3, -22.5, 2.3, 2.62, -5.4, -4.9, 'wood');
  decor(L, 'city_lantern_string', -24.5, 2.3, -4.3, 0, { scale: 0.5 });
  // Warsztat Miry w wagonie 2: stół pod ścianą +Z, akcent interaktywny na blacie.
  const mira = CARS[1].x;
  furn(L, 'met_weapon_bench', mira, 0, z1 - 0.5, PI, { scale: 0.88, h: 0.9 });
  box(L, mira - 0.5, mira + 0.5, 0.9, 0.98, z1 - 0.62, z1 - 0.3, 'metal', {
    interactive: true,
  });
  box(L, mira - 3.4, mira - 2.4, 0, 0.8, z1 - 0.75, z1 - 0.15, 'rust');
  box(L, mira + 2.2, mira + 3.4, 0, 1.1, z1 - 0.65, z1 - 0.15, 'machine');
  // Sypialnia w wagonie 3: koce na ławkach, lampka.
  const sleep = CARS[2].x;
  for (const [a, b] of [
    [sleep - 6.3, sleep - 1.7],
    [sleep + 1.7, sleep + 6.3],
  ]) {
    box(L, a, b, 0.45, 0.55, z1 - 0.6, z1 - 0.15, 'fabric');
    box(L, a, b, 0.45, 0.52, z0 + 0.15, z0 + 0.6, 'fabric');
  }
  box(L, sleep + 0.6, sleep + 1.1, 0, 0.5, z1 - 0.6, z1 - 0.15, 'wood');
}

function galleries(L) {
  for (const side of [-1, 1]) {
    const zi = side * GAL.inner,
      zw = side * GAL.wall;
    const za = Math.min(zi, zw),
      zb = Math.max(zi, zw);
    // Pomost z kraty stalowej, wierzch 5,5 m.
    box(
      L,
      GAL.x0,
      GAL.x1,
      Y.gallery - 0.3,
      Y.gallery,
      za,
      zb,
      'steel_grating',
      { walkable: true },
    );
    // Pasy światła pod pomostem (ciepła biel) i konsole przy pilastrach.
    for (const [a, b] of [
      [GAL.x0 + 1, -8.6],
      [-3.4, GAL.x1 - 1],
    ])
      box(
        L,
        a,
        b,
        Y.gallery - 0.34,
        Y.gallery - 0.3,
        side * 11.6 - 0.12,
        side * 11.6 + 0.12,
        'light_panel',
      );
    for (const x of RIB_X.filter((x) => x > GAL.x0 && x < GAL.x1))
      box(
        L,
        x - 0.2,
        x + 0.2,
        Y.gallery - 0.9,
        Y.gallery - 0.3,
        Math.min(side * 12.5, side * 10.7),
        Math.max(side * 12.5, side * 10.7),
        'metal',
      );
    // Barierka (model + kolider), przerwa na kładkę.
    const rz = side * (GAL.inner + 0.1);
    for (let x = GAL.x0 + 2; x < GAL.x1; x += 4) {
      if (x + 2 > K.x0 && x - 2 < K.x1) continue;
      decor(L, 'met_gallery_railing', x, Y.gallery, rz, side < 0 ? 0 : PI);
    }
    for (const [a, b] of [
      [GAL.x0, -10],
      [-2, GAL.x1],
    ])
      collider(
        L,
        a,
        b,
        Y.gallery,
        Y.gallery + 1.1,
        Math.min(rz, side * GAL.inner),
        Math.max(rz, side * GAL.inner) + 0.05,
      );
    collider(
      L,
      -10,
      K.x0,
      Y.gallery,
      Y.gallery + 1.1,
      Math.min(rz, side * GAL.inner),
      Math.max(rz, side * GAL.inner) + 0.05,
    );
    collider(
      L,
      K.x1,
      -2,
      Y.gallery,
      Y.gallery + 1.1,
      Math.min(rz, side * GAL.inner),
      Math.max(rz, side * GAL.inner) + 0.05,
    );
  }
  // Schody: G1-N zachód i wschód, G1-S zachód (bieg 8,7 m, 32°).
  const stairs = [
    { side: -1, top: GAL.x0, bottom: -36.7 },
    { side: -1, top: GAL.x1, bottom: 36.7 },
    { side: 1, top: GAL.x0, bottom: -36.7 },
  ];
  for (const s of stairs) {
    const z = s.side * 11.5;
    const dir = Math.sign(s.top - s.bottom);
    decor(L, 'met_stairs_steel', s.top - dir * 4.22, 0, z, dir > 0 ? Q : -Q);
    ramp(L, 'x', s.bottom, 0, s.top, Y.gallery, z, 1.8, { visible: false });
  }
  // Czoło G1-S wschód: barierka (koniec pomostu) — zakamarek 7, kącik obserwacyjny.
  collider(
    L,
    GAL.x1 - 0.05,
    GAL.x1,
    Y.gallery,
    Y.gallery + 1.1,
    GAL.inner,
    GAL.wall,
  );
  decor(L, 'met_gallery_railing', GAL.x1 - 0.1, Y.gallery, 11.75, Q, {
    scale: 0.62,
  });
  // Czoło G1-N zachód / wschód zamykają schody; G1-S zachód — schody.
  // Lornetka na statywie i mapa miasta.
  box(L, 26.6, 26.7, Y.gallery, Y.gallery + 1.25, 11.2, 11.3, 'metal');
  box(
    L,
    26.45,
    26.85,
    Y.gallery + 1.25,
    Y.gallery + 1.42,
    11.05,
    11.45,
    'machine',
  );
  box(L, 25.2, 25.9, Y.gallery, Y.gallery + 0.45, 12.2, 12.8, 'wood');
  panel(L, 'screen', 'screen_map', 25.6, Y.gallery + 1.6, 12.96, 1.8, 1.0, PI);
  light(L, 26, Y.gallery + 2.4, 11.8, C.blue, 1.4, 6);
}

function footbridge(L) {
  // Kładka K na 5,5 m spina galerie nad torami.
  box(
    L,
    K.x0,
    K.x1,
    Y.gallery - 0.25,
    Y.gallery,
    -GAL.inner,
    GAL.inner,
    'steel_grating',
    { walkable: true, visible: false },
  );
  for (let z = -8.5; z <= 8.5; z += 4)
    decor(L, 'met_footbridge', -6, Y.gallery - 0.12, z, Q);
  collider(
    L,
    K.x0 - 0.05,
    K.x0,
    Y.gallery,
    Y.gallery + 1.1,
    -GAL.inner,
    GAL.inner,
  );
  collider(
    L,
    K.x1,
    K.x1 + 0.05,
    Y.gallery,
    Y.gallery + 1.1,
    -GAL.inner,
    GAL.inner,
  );
  // Zawieszki kładki do podciągu nad międzytorzem.
  box(L, -6.15, -5.85, 4.9, Y.gallery - 0.25, -0.15, 0.15, 'metal');
}

function crossings(L) {
  for (const [a, b] of [CROSS_W, CROSS_E]) {
    box(L, a, b, -0.22, 0, -6, 6, 'scaffold_planks');
    // Podpory pomostu na dnie niecki.
    for (const z of [-3.5, 0, 3.5])
      box(L, a + 0.2, b - 0.2, Y.pit, -0.22, z - 0.2, z + 0.2, 'rust');
    // Poręcze po obu stronach pomostu.
    for (const x of [a, b - 0.06]) {
      collider(L, x, x + 0.06, 0, 1.1, -5.6, 5.6);
      railBars(L, 'z', -5.6, 5.6, 0, x + 0.03);
    }
  }
}

function portals(L) {
  for (const side of [-1, 1]) {
    const x = side * 39.33;
    for (const z of [-3.5, 3.5])
      decor(L, 'met_tunnel_portal', x, Y.pit, z, side < 0 ? Q : -Q, {
        scale: 0.75,
      });
    // Tunele za ścianą czołową: ściany, strop, ciemna zaślepka.
    const xa = side < 0 ? -46 : 41,
      xb = side < 0 ? -41 : 46;
    box(L, xa, xb, Y.pit, 2.8, -6.4, -6, 'met_vault_concrete');
    box(L, xa, xb, Y.pit, 2.8, 6, 6.4, 'met_vault_concrete');
    box(L, xa, xb, Y.pit, 2.8, -1, 1, 'met_vault_concrete');
    box(L, xa, xb, 2.4, 2.8, -6.4, 6.4, 'met_vault_concrete');
    const xe = side < 0 ? -46.4 : 46;
    box(L, xe, xe + 0.4, Y.pit, 2.8, -6.4, 6.4, 'concrete');
  }
  // Portal W: zabarykadowany — worki, gruz, reflektor (zakamarek 10).
  for (const z of [-4.8, -2.4, 2.4, 4.8]) {
    mblock(L, 'met_sandbag_wall', -42.2, Y.pit, z, 0.6, 0.78, 2.03, {
      yaw: Q,
      material: 'fabric',
    });
    mblock(L, 'met_sandbag_wall', -42.2, Y.pit + 0.78, z, 0.6, 0.78, 2.03, {
      yaw: Q,
      material: 'fabric',
    });
  }
  mblock(L, 'met_rubble_pile', -44.5, Y.pit, -3.5, 1.5, 0.56, 2.3, {
    yaw: Q,
    material: 'concrete',
  });
  mblock(L, 'met_rubble_pile', -44.5, Y.pit, 3.5, 1.5, 0.56, 2.3, {
    yaw: Q,
    material: 'concrete',
  });
  light(L, -41.5, 1.6, 0, C.white, 2.2, 9, { cone: true });
  // Portal E: tunel do poligonu z semaforami (bursztyn / zieleń / biel).
  for (const z of [-6.4 + 0.35, 6.4 - 0.35])
    decor(L, 'met_signal_lamp', 42.5, Y.pit, z, -Q);
  light(L, 43, 1.2, -5.8, C.green, 1.5, 7, {
    flicker: { pattern: 'pulse', strength: 0.3, periodS: 3 },
  });
  neonText(L, 'POLIGON', 39.97, 3.4, -3.5, 2.6, 0.5, -Q, C.blue);
}

function hallDressing(L) {
  // Nazwa stacji na ścianach (ponad galeriami) i numery peronów na czołach galerii.
  for (const x of [-28, -12, 12, 28]) {
    neonText(L, 'KAMIENNA', x, 7.7, -12.98, 4.2, 0.8, 0, C.white);
    neonText(L, 'KAMIENNA', x, 7.7, 12.98, 4.2, 0.8, PI, C.white);
  }
  for (const x of [-20, 16]) {
    neonText(
      L,
      'PERON 1',
      x,
      Y.gallery - 0.15,
      -GAL.inner + 0.03,
      1.6,
      0.22,
      0,
      C.amber,
    );
    neonText(
      L,
      'PERON 2',
      x,
      Y.gallery - 0.15,
      GAL.inner - 0.03,
      1.6,
      0.22,
      PI,
      C.amber,
    );
  }
  // Ławki peronowe (bloki-modele) i kiosk na P2.
  for (const x of [-14, 10, 26])
    mblock(L, 'met_bench_station', x, 0, -12.2, 2.35, 0.88, 0.68, {
      material: 'wood',
    });
  for (const x of [20, 34])
    mblock(L, 'met_bench_station', x, 0, 12.2, 2.35, 0.88, 0.68, {
      yaw: PI,
      material: 'wood',
    });
  mblock(L, 'met_kiosk_shutter', 6, 0, 12.2, 3.1, 2.6, 1.5, {
    yaw: PI,
    material: 'metal',
  });
  // Szyld METRO na dachu kiosku (na ścianie zasłaniał go daszek).
  for (const x of [5.4, 6.6])
    box(L, x - 0.03, x + 0.03, 2.6, 3.4, 11.72, 11.78, 'metal');
  box(L, 5.15, 6.85, 2.72, 3.58, 11.66, 11.72, 'metal');
  sign(L, 'metro', 6, 3.15, 11.64, 1.6, 0.8, PI, { tint: C.white });
  // Kable i rury pod galeriami (ściana nad przejściami).
  for (const x of [-34, 34]) decor(L, 'met_cable_bundle_wall', x, 4.0, -12.89);
  for (const x of [-34, 16])
    decor(L, 'met_cable_bundle_wall', x, 4.0, 12.89, PI);
  // Plakaty i graffiti na dolnym pasie kafli.
  panel(L, 'poster', 'poster_iskra_recruit', -12, 1.9, -12.97, 1.0, 1.5, 0);
  panel(L, 'poster', 'poster_koalicja_defaced', 12, 1.9, -12.97, 1.0, 1.5, 0);
  panel(L, 'poster', 'met_route_m1', -12, 2.0, 12.97, 2.4, 1.2, PI);
  panel(L, 'poster', 'met_route_m1', 24, 2.0, 12.97, 2.4, 1.2, PI);
  panel(L, 'poster', 'mural_spark', 20, 2.1, 12.97, 3.0, 1.6, PI);
  panel(L, 'poster', 'poster_iskra_recruit', 36, 1.9, 12.97, 1.0, 1.5, PI);
  decal(L, 'graffiti_iskra', -28, 1.4, -12.97, 2.2, 1.1, 0, 'wall');
  decal(L, 'graffiti_resist', 28, 1.5, -12.97, 2.0, 1.0, 0, 'wall');
  decal(L, 'graffiti_tag2', 38.4, 1.5, 12.97, 1.6, 0.8, PI, 'wall');
  decal(L, 'poster_torn1', -36, 1.6, -12.97, 0.8, 1.1, 0, 'wall');
  // Posadzka: kałuże, pęknięcia, zacieki.
  for (const [x, z, t] of [
    [30, 9, 'crack_floor'],
    [-34, -9.5, 'crack_floor'],
    [24, -8.5, 'oil_stain'],
  ])
    decal(L, t, x, 0.01, z, 1.8, 1.4, 0, 'floor');
  decal(L, 'leak_streak', 0, 6.6, -12.97, 1.2, 2.2, 0, 'wall');
  // Światła hali: ciepłe wyspy pod galeriami, chłodne odbicia nad torami.
  light(L, -30, 4.2, -9.5, C.white, 9, 17);
  light(L, 8, 4.2, -9.5, C.white, 9, 17);
  light(L, -22, 4.2, 9.5, C.white, 9, 17);
  light(L, 24, 4.2, 9.5, C.amber, 10, 17);
  light(L, 2, 4.2, 9.8, C.amber, 8, 16);
  light(L, -12, 3.6, 0, C.blue, 6, 14);
  light(L, 20, 3.6, 0, C.blue, 6, 14);
  // Sklepienie: wysokie, szerokie światła, żeby strop nie był czarny (CityLights włącza najbliższe).
  for (const x of [-24, 0, 24]) light(L, x, 9.3, 0, C.white, 14, 26);
  // Gzyms świetlny pod sklepieniem wzdłuż obu ścian (`ceiling`: znika w przekroju i w widoku z góry).
  for (const side of [-1, 1])
    box(
      L,
      -40,
      40,
      9.25,
      9.35,
      side < 0 ? -12.98 : 12.88,
      side < 0 ? -12.88 : 12.98,
      'light_panel',
      { ceiling: true },
    );
  hallLamps(L);
  archSigns(L);
  endWalls(L);
  platformLife(L);
  hallLandmarks(L);
  hallGlows(L);
}

/** Środki przęseł między żebrami pod galeriami (x −28…28). */
const GALLERY_BAYS = [-26, -20, -12, -4, 4, 12, 20, 26];

/**
 * Poświaty (panele `glow`, bez świateł punktowych): ciepłe plamy kinkietów na kaflach, łuna spod galerii
 * na dolnym pasie ścian, łuna lamp-kinkietów galerii na górnym pasie ścian, poświata okien składu
 * i podświetlone plakaty — dalekie partie hali przestają być ciemne, a ciepło kontrastuje z zielenią kafli.
 */
function hallGlows(L) {
  for (const side of [-1, 1]) {
    const yaw = side < 0 ? 0 : PI;
    const wall = side * 12.955;
    // Kinkiety na pilastrach: ciepła plama na kaflach po bokach pilastra i na jego licu.
    for (const x of RIB_X) {
      if (x === -32 || (x === 32 && side < 0)) continue;
      glow(L, 'radial', x, 2.6, wall, 4.2, 3.4, yaw, C.amber, 0.34);
      glow(L, 'radial', x, 2.6, side * 12.44, 0.86, 2.6, yaw, C.amber, 0.3);
    }
    // Łuna spod pomostu galerii (pas świetlny na 5,2 m) na dolnym pasie ściany.
    for (const x of GALLERY_BAYS)
      glow(L, 'down', x, 3.9, wall, 7.0, 2.6, yaw, C.white, 0.22);
    // Górny pas: kinkiety galerii (oprawa na posadzce pomostu przy ścianie) świecą w górę po kremowych kaflach.
    for (const [i, bay] of GALLERY_BAYS.entries()) {
      // Na G1-N przy x 12 stoi stół z mapą: oprawa obok.
      const x = side < 0 && bay === 12 ? 9.4 : bay;
      const zf = side * 13;
      box(
        L,
        x - 0.35,
        x + 0.35,
        Y.gallery,
        Y.gallery + 0.14,
        Math.min(zf, zf - side * 0.2),
        Math.max(zf, zf - side * 0.2),
        'metal',
      );
      box(
        L,
        x - 0.3,
        x + 0.3,
        Y.gallery + 0.14,
        Y.gallery + 0.17,
        Math.min(zf - side * 0.04, zf - side * 0.16),
        Math.max(zf - side * 0.04, zf - side * 0.16),
        'neon_amber',
      );
      // Na przemian bursztyn i ciepła biel: rytm wysp w głąb hali.
      glow(
        L,
        'up',
        x,
        Y.gallery + 1.95,
        wall,
        5.2,
        3.6,
        yaw,
        i % 2 ? C.white : C.amber,
        0.4,
      );
    }
    // Skrajne przęsła nad schodami galerii (x ±35,8): kinkiety na wsporniku 6,7 m (nad tabliczką) świecą w górę.
    for (const x of [-35.8, 35.8]) {
      const zf = side * 13;
      box(
        L,
        x - 0.3,
        x + 0.3,
        6.7,
        6.85,
        Math.min(zf, zf - side * 0.22),
        Math.max(zf, zf - side * 0.22),
        'metal',
      );
      box(
        L,
        x - 0.26,
        x + 0.26,
        6.85,
        6.88,
        Math.min(zf - side * 0.04, zf - side * 0.18),
        Math.max(zf - side * 0.04, zf - side * 0.18),
        'neon_amber',
      );
      glow(L, 'up', x, 8.3, wall, 5.0, 2.8, yaw, C.amber, 0.4);
    }
    // Ściany czołowe: kinkiety (5,0…6,2 m) i mural / baner podświetlony od dołu.
    const face = side * 39.955;
    const endYaw = side < 0 ? Q : -Q;
    const lampZ = side < 0 ? 8.6 : 4.2;
    for (const z of [-lampZ, lampZ])
      glow(L, 'radial', face, 5.6, z, 3.4, 4.2, endYaw, C.amber, 0.38);
    glow(L, 'up', face, 5.4, 0, 7.6, 4.6, endYaw, C.white, 0.3);
  }
  // Okna składu: ciepła poświata za szybami (quady od środka wagonu, widoczne tylko z zewnątrz), osobno dla każdej
  // szyby (okna 1,59 m z przerwami 0,25 m na słupki, okna drzwi 0,88 m; pomiar `door_glass` w met_train_car*),
  // żeby z bliska nie zlewały się w jednolity pas. Wagony z otwartymi drzwiami od P1 bez okien drzwi (widok do wnętrza).
  // Jasność i barwa zmieniają się między oknami (nierówne światło wnętrz, część okien prawie ciemna).
  const WINDOWS = [
    [-5.775, 1.5],
    [-3.935, 1.5],
    [-2.095, 1.5],
    [-0.59, 0.8, true],
    [0.59, 0.8, true],
    [2.095, 1.5],
    [3.935, 1.5],
    [5.775, 1.5],
  ];
  const WINDOW_GLOW = [
    0.3, 0.2, 0.06, 0.26, 0.17, 0.32, 0.08, 0.24, 0.28, 0.14, 0.22,
  ];
  let w = 0;
  for (const car of CARS)
    for (const side of [-1, 1]) {
      // Tuż przed szybą (pudło 1,4 m od osi): łuna na szybie i ramie okna.
      const z = TRAIN_Z + side * 1.43;
      for (const [dx, width, door] of WINDOWS) {
        if (door && car.open && side < 0) continue;
        const strength = WINDOW_GLOW[w % WINDOW_GLOW.length];
        glow(
          L,
          'soft',
          car.x + dx,
          door ? 1.36 : 1.26,
          z,
          width,
          door ? 0.66 : 0.9,
          side < 0 ? PI : 0,
          w % 3 === 1 ? C.white : C.amber,
          strength,
        );
        w++;
      }
    }
}

/**
 * Akcenty „pocztówki”: wysokie banery ruchu oporu na żebrach nad międzytorzem (obie strony),
 * świecąca rama osi widokowej na tablicę odjazdów i światełka w głębi tuneli (wrażenie głębi we mgle).
 */
function hallLandmarks(L) {
  const scale = 1.6;
  const h = 2.91 * scale;
  for (const x of [-24, 24]) {
    // Drążek z kątownika przy żebrze, na którym wiszą oba banery.
    box(
      L,
      x - 2.0,
      x + 2.0,
      Y.vaultSpring + 0.2,
      Y.vaultSpring + 0.32,
      -0.6,
      0.6,
      'metal',
      {
        ceiling: true,
      },
    );
    decor(L, 'met_hanging_banner', x, Y.vaultSpring + 0.2 - h, 0.45, 0, {
      scale,
    });
    decor(L, 'met_hanging_banner', x, Y.vaultSpring + 0.2 - h, -0.45, PI, {
      scale,
    });
  }
  // Rama tablicy odjazdów: pionowe listwy na licach pilastrów x −8 i 0 oraz belka nad tablicą.
  for (const x of [-7.5, -0.5])
    box(L, x - 0.06, x + 0.06, 2.3, 4.3, -12.99, -12.9, 'light_panel');
  box(L, -7.5, -0.5, 4.3, 4.38, -12.99, -12.9, 'light_panel');
  // Tekstury partii 2: Iskra przy stacji misji, „metro jest nasze” na kolumnie w osi spawnu,
  // ostrzeżenia na licu peronów przy zejściach na tory, graffiti przy zejściu do S4, zacieki.
  panel(L, 'poster', 'met_iskra_nie_gasniemy', -9.6, 1.9, -12.97, 1.2, 1.2, 0);
  panel(L, 'poster', 'met_iskra_metro_jest_nasze', -4, 1.4, 0.62, 1.1, 1.1, 0);
  panel(L, 'poster', 'met_track_voltage', 36.6, -0.95, -5.97, 2.0, 1.0, 0);
  panel(L, 'poster', 'met_track_voltage', -10.8, -0.95, 5.97, 1.6, 0.8, PI);
  decal(
    L,
    'met_graffiti_kamienna_zyje',
    31.6,
    1.7,
    12.97,
    1.5,
    1.5,
    PI,
    'wall',
  );
  for (const [x, side, y, s, tex] of [
    [-30, -1, 3.08, 0.8, 'met_limescale_drips'],
    [-14, -1, 3.18, 0.6, 'met_rust_drips'],
    [7.2, -1, 3.03, 0.9, 'met_limescale_drips'],
    [-26, 1, 3.13, 0.7, 'met_rust_drips'],
    [8.6, 1, 3.08, 0.8, 'met_limescale_drips'],
    [17.4, 1, 3.18, 0.6, 'met_rust_drips'],
    [-20, -1, 7.84, 1.2, 'met_limescale_drips'],
    [20, 1, 7.94, 1.0, 'met_rust_drips'],
  ])
    decal(L, tex, x, y, side * 12.97, s, s, side < 0 ? 0 : PI, 'wall');
  // Ekran „kurs zawieszony” podwieszony pod galerią G1-N nad peronem (widoczny ze spawnu).
  box(L, -10.85, -10.8, 4.7, 5.2, -10.74, -10.69, 'metal');
  box(L, -9.2, -9.15, 4.7, 5.2, -10.74, -10.69, 'metal');
  box(L, -10.9, -9.1, 3.85, 4.75, -10.8, -10.7, 'machine');
  panel(L, 'screen', 'met_screen_service_error', -10, 4.3, -10.69, 1.6, 0.8, 0);
  // Głębia tuneli: rząd słabych świateł roboczych na ścianach tunelu E (błękit) i W za barykadą (bursztyn).
  for (const z of [-5.95, 5.95])
    for (const x of [42.2, 43.6, 45.0]) {
      const s = Math.sign(z);
      box(
        L,
        x - 0.12,
        x + 0.12,
        0.5,
        0.62,
        z - (s > 0 ? 0.05 : 0),
        z + (s < 0 ? 0.05 : 0),
        'neon_blue',
      );
    }
  for (const z of [-5.95, 5.95])
    for (const x of [-43.4, -45.2]) {
      const s = Math.sign(z);
      box(
        L,
        x - 0.12,
        x + 0.12,
        0.6,
        0.72,
        z - (s > 0 ? 0.05 : 0),
        z + (s < 0 ? 0.05 : 0),
        'neon_amber',
      );
    }
}

/** Ściany czołowe nad tunelami: nazwa stacji, mural / baner Iskry, listwa nad portalami i kinkiety. */
function endWalls(L) {
  for (const side of [-1, 1]) {
    const face = side * 40;
    const yaw = side < 0 ? Q : -Q;
    const out = (d) => face - side * d;
    box(
      L,
      Math.min(face, out(0.09)),
      Math.max(face, out(0.09)),
      2.9,
      3.04,
      -13,
      13,
      'metal',
    );
    panel(
      L,
      'poster',
      side < 0 ? 'met_mural_iskra_hall' : 'banner_iskra',
      out(0.03),
      side < 0 ? 7.2 : 5.6,
      0,
      side < 0 ? 15 : 6,
      side < 0 ? 5 : 3,
      yaw,
      side < 0 ? { glow: 0.45 } : {},
    );
    const nameY = side < 0 ? 10.5 : 8.0;
    neonText(L, 'KAMIENNA', out(0.03), nameY, 0, 5.2, 0.9, yaw, C.white);
    // Kinkiety po bokach obrazu.
    const lampZ = side < 0 ? 8.6 : 4.2;
    for (const z of [-lampZ, lampZ]) {
      box(
        L,
        Math.min(face, out(0.06)),
        Math.max(face, out(0.06)),
        4.9,
        6.3,
        z - 0.2,
        z + 0.2,
        'metal',
      );
      box(
        L,
        Math.min(face, out(0.14)),
        Math.max(face, out(0.14)),
        5.0,
        6.2,
        z - 0.12,
        z + 0.12,
        'light_panel',
      );
    }
  }
}

/**
 * Drobne sceny na peronach (pod ścianami, poza trasami NPC, stacjami i biegami schodów):
 * pranie, skrzynie, namiot pod schodami, legowiska, stolik z herbatą, rośliny, lampiony.
 */
function platformLife(L) {
  // P1: pranie na linkach między pilastrami x 8…16 nad ławką.
  box(L, 8.45, 15.55, 2.55, 2.57, -12.17, -12.13, 'metal');
  for (const [x, w, top, mat] of [
    [9.3, 0.7, 2.0, 'fabric'],
    [10.5, 0.55, 2.1, 'paint'],
    [11.8, 0.8, 1.95, 'plastic'],
    [13.2, 0.6, 2.05, 'fabric'],
    [14.6, 0.7, 2.0, 'paint'],
  ])
    box(L, x - w / 2, x + w / 2, top, 2.55, -12.17, -12.13, mat);
  mblock(L, 'bw_targ_crate_stack', 14.6, 0, -12.45, 1.2, 1.5, 0.9, {
    material: 'wood',
  });
  decor(L, 'res_ficus_planter', 12.9, 0, -12.3);
  decor(L, 'res_ficus_planter', -16.7, 0, -12.3);
  mblock(L, 'city_vending', 23, 0, -12.5, 1.01, 2.0, 0.82, {
    material: 'machine',
  });
  // P1 zachód: namiot i worki pod biegiem schodów G1-N, lampion pod stopniami.
  decor(L, 'hw_camp_tent_dome', -30.4, 0, -11.7, 0, { scale: 0.8 });
  decor(L, 'city_trash_bags', -34.4, 0, -12.4, 0.4);
  decor(L, 'bw_targ_paper_lantern_amber', -29.2, 2.4, -12.2);
  // P2: legowiska z kocami pod galerią, lampion nad nimi.
  for (const [a, b, mat] of [
    [14.9, 16.6, 'fabric'],
    [16.8, 18.5, 'rubber'],
  ]) {
    furn(L, 'met_field_cot', (a + b) / 2, 0, 12.45, PI, {
      h: 0.48,
      scale: mat === 'rubber' ? 0.86 : 0.88,
    });
  }
  decor(L, 'bw_targ_paper_lantern_amber', 16.7, 2.6, 12.3);
  // P2: stolik herbaciany z dwiema skrzynkami-siedziskami i lampionem.
  mblock(L, 'bw_targ_tea_table', 24, 0, 11.75, 1.8, 0.7, 1.8, {
    material: 'wood',
  });
  for (const x of [22.6, 25.4])
    furn(L, 'met_crate_seat', x, 0, 11.75, 0, { h: 0.48 });
  decor(L, 'bw_targ_paper_lantern_amber', 24.8, Y.gallery - 0.3 - 0.9, 11.75);
  for (const x of [37, -7.2]) decor(L, 'res_ficus_planter', x, 0, 12.3);
  // P2 przy spawnie: krąg przy ognisku w beczce (skrzynki-siedziska), ciepłe światło.
  fireBarrel(L, FIRE.x, 0, FIRE.z);
  L.fires.push({ position: { x: FIRE.x, y: 0.95, z: FIRE.z }, size: 1.05 });
  // Skrzynki-siedziska (wierzch 0,48 m) dla Kai i Bruna; od strony spawnu kadr zostaje otwarty.
  for (const x of FIRE_SEATS)
    furn(L, 'met_crate_seat', x, 0, FIRE.z, 0, { h: 0.48 });
  // Dwa ciepłe światła: ogień oraz poświata kręgu od strony spawnu (twarze i posadzka).
  light(L, FIRE.x, 1.3, FIRE.z, C.amber, 7, 13, {
    flicker: { pattern: 'pulse', strength: 0.25, periodS: 1.1 },
  });
  light(L, FIRE.x, 2.6, FIRE.z + 2.4, C.amber, 5, 11);
  // P2: wózek z makaronem przy krawędzi peronu (od strony spawnu) i skrzynki obok.
  mblock(L, 'bw_targ_noodle_cart', 4.6, 0, 7.75, 2.6, 2.5, 1.5, {
    material: 'wood',
  });
  mblock(L, 'bw_targ_crate_stack', 6.6, 0, 7.6, 1.2, 1.5, 0.9, {
    material: 'wood',
  });
  // P2: sznury z praniem przez całą szerokość peronu (słupki przy krawędzi i przy ścianie, z 12,85 — z dala od powrotnej trasy dzieci przy z ≈ 11,3).
  for (const x of [-10, -16, -24]) {
    for (const z of [7.0, 12.85])
      box(L, x - 0.04, x + 0.04, 0, 2.62, z - 0.04, z + 0.04, 'metal');
    box(L, x - 0.015, x + 0.015, 2.55, 2.57, 7.0, 12.85, 'metal');
    const cloth = ['fabric', 'paint', 'plastic', 'fabric', 'paint', 'rubber'];
    for (let i = 0; i < 6; i++) {
      const z = 7.6 + i * 0.82 + ((x * 7 + i * 3) % 3) * 0.08;
      const w = 0.5 + ((i + x) % 3) * 0.12;
      box(
        L,
        x - 0.02,
        x + 0.02,
        1.95 + (i % 2) * 0.1,
        2.55,
        z - w / 2,
        z + w / 2,
        cloth[i],
      );
    }
  }
  // P1 zachód (widok z P2 obok wagonu 1): stragan pod daszkiem przy ścianie czołowej.
  mblock(L, 'city_market_stall_canopy', -38.2, 0, -9.4, 2.0, 2.61, 3.02, {
    yaw: Q,
    material: 'wood',
  });
  // Galeria G1-N (widoczna znad składu ze spawnu): banery Iskry pod pomostem i pranie na barierce, punkt obserwacyjny z mapą.
  for (const x of [6, 14, 22])
    decor(L, 'met_hanging_banner', x, Y.gallery - 0.3 - 2.91, -GAL.inner - 0.1);
  for (const [a, b, mat] of [
    [1.0, 2.1, 'fabric'],
    [2.4, 3.2, 'paint'],
    [9.2, 10.4, 'plastic'],
    [10.7, 11.5, 'fabric'],
    [17.3, 18.6, 'paint'],
    [18.9, 19.7, 'rubber'],
  ])
    box(
      L,
      a,
      b,
      Y.gallery - 0.8,
      Y.gallery + 1.05,
      -GAL.inner,
      -GAL.inner + 0.05,
      mat,
    );
  mblock(L, 'met_drafting_table', 12, Y.gallery, -12.2, 2.2, 1.48, 1.26, {
    material: 'metal',
  });
  for (const x of [10.4, 13.6]) {
    box(
      L,
      x - 0.25,
      x + 0.25,
      Y.gallery,
      Y.gallery + 0.48,
      -11.5,
      -11.0,
      'wood',
    );
    box(
      L,
      x - 0.25,
      x + 0.25,
      Y.gallery + 0.48,
      Y.gallery + 1.0,
      -11.0,
      -10.94,
      'wood',
    );
  }
  decor(L, 'bw_targ_paper_lantern_amber', 12, Y.gallery + 2.4, -12.4);
  // Girlandy (pivot u góry) pod pomostem galerii w przęsłach bez łuków, końce na konsolach pilastrów.
  for (const [x, side] of [
    [-12, -1],
    [12, -1],
    [-12, 1],
    [20, 1],
  ])
    decor(L, 'city_lantern_string', x, Y.gallery - 0.3, side * 11.9, 0, {
      scale: 0.78,
    });
}

/**
 * Widoczne źródła światła hali bez nowych świateł punktowych: kinkiety na pilastrach, pasy pod podciągiem
 * kolumn, świecące lico galerii, poświata semaforów. Materiał `light_panel` świeci bez bloomu.
 */
function hallLamps(L) {
  for (const side of [-1, 1])
    for (const x of RIB_X) {
      // Pilastry za biegami schodów galerii (x ±32) zostają bez kinkietu.
      if (x === -32 || (x === 32 && side < 0)) continue;
      const zf = side * 12.5;
      // Kinkiet: stalowa tarcza i ciepła klosz-listwa nad głową, na licu pilastra od strony hali.
      const zIn = zf - side * 0.06,
        zLamp = zf - side * 0.14;
      box(
        L,
        x - 0.22,
        x + 0.22,
        2.3,
        2.95,
        Math.min(zf, zIn),
        Math.max(zf, zIn),
        'metal',
      );
      box(
        L,
        x - 0.14,
        x + 0.14,
        2.42,
        2.85,
        Math.min(zIn, zLamp),
        Math.max(zIn, zLamp),
        'light_panel',
      );
    }
  // Pasy światła po obu stronach podciągu nad kolumnami (oś hali, 4,5 m) — `ceiling` jak sklepienie.
  for (const z of [-0.47, 0.47])
    box(L, -36.4, 36.4, 4.5, 4.58, z - 0.025, z + 0.025, 'light_panel', {
      ceiling: true,
    });
  // Świecące lico galerii: cienka ciepła linia wzdłuż krawędzi pomostów (przerwa na kładkę).
  for (const side of [-1, 1]) {
    const zi = side * GAL.inner;
    for (const [a, b] of [
      [GAL.x0, K.x0 - 0.2],
      [K.x1 + 0.2, GAL.x1],
    ])
      box(
        L,
        a,
        b,
        Y.gallery - 0.24,
        Y.gallery - 0.16,
        Math.min(zi, zi - side * 0.03),
        Math.max(zi, zi - side * 0.03),
        'neon_amber',
      );
  }
  // Poświata semaforów portalu E (bursztyn nad zielenią) i zapory W (bursztyn).
  for (const z of [-5.9, 5.9]) {
    box(L, 41.2, 41.3, 0.9, 1.1, z - 0.1, z + 0.1, 'neon_green');
    box(L, 41.2, 41.3, 1.25, 1.45, z - 0.1, z + 0.1, 'neon_amber');
  }
  for (const z of [-5.9, 5.9])
    box(L, -41.3, -41.2, 1.0, 1.2, z - 0.1, z + 0.1, 'neon_amber');
}

/** Podświetlone napisy nad łukami (kierunki do skrzydeł) w palecie ADR 0006. */
function archSigns(L) {
  const signs = [
    [-1, -20, 'JADŁODAJNIA · KWATERY', C.amber],
    [-1, 4, 'RADIO ISKRY', C.blue],
    [-1, 20, 'ROZDZIELNIA', C.amber],
    [1, -20, 'TARG', C.green],
    [1, -4, 'BAR OSTATNI KURS', C.violet],
    [1, 12, 'SERWEROWNIA', C.blue],
    [1, 28, 'SCHODY · WYJŚCIE', C.white],
  ];
  for (const [side, x, text, color] of signs) {
    const z = side * 12.34;
    // Tło tablicy (ciemna emalia) i napis tuż przed nim.
    box(
      L,
      x - 1.5,
      x + 1.5,
      4.5,
      5.0,
      Math.min(z, z + side * 0.06),
      Math.max(z, z + side * 0.06),
      'metal',
    );
    neonText(
      L,
      text,
      x,
      4.75,
      z - side * 0.02,
      2.8,
      0.36,
      side < 0 ? 0 : PI,
      color,
    );
  }
}

/**
 * Poświata we mgle w głębi tuneli (wolumeny `lightShaft`). Wołana po skrzydłach, żeby snop szybu S4
 * pozostał pierwszym `lightShaft` na liście (kotwica pyłu w `hideoutAmbience.json`).
 */
export function buildTunnelHaze(L) {
  for (const z of [-3.5, 3.5]) {
    L.setPieces.push({
      kind: 'lightShaft',
      position: { x: 44.2, y: 2.3, z },
      size: { x: 3.4, y: 3.8, z: 4.2 },
      color: '#3d7bff',
      intensity: 0.55,
    });
    L.setPieces.push({
      kind: 'lightShaft',
      position: { x: -44.6, y: 2.3, z },
      size: { x: 2.6, y: 3.8, z: 4.2 },
      color: '#fff1d6',
      intensity: 0.35,
    });
  }
}
