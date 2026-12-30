// Wystrój hali: tablica misji, ognisko, domy z kontenerów, kable, woda, poligon.
import {
  C,
  PI,
  Q,
  Y,
  box,
  collider,
  decor,
  fireBarrel,
  furn,
  fx,
  glow,
  column,
  hangLamp,
  hangLantern,
  light,
  mblock,
  neonText,
  panel,
  pt,
  railBars,
} from './_kit.mjs';
import {
  BALCONY,
  BUNKS,
  BUNK_Z,
  HALL_BOX,
  KIDS_BED,
  PIER_Z,
  TRAIN_X,
  TRAIN_Z,
} from './_shell.mjs';
export const FIRE = { x: -15.2, z: -9.9 };
/** Kapanie na północny tor (x, z). */
export const DRIPS = [
  [-16, -2.4],
  [0, -1.2],
  [19.2, -3.4],
];

const CANAL_STEAM = [
  [-19.4, 1.7],
  [13.4, -1.9],
];

export function buildHall(L) {
  walls(L);
  missions(L);
  fire(L);
  homes(L);
  water(L);
  trainRoof(L);
  range(L);
  southSide(L);
  camp(L);
  deckLife(L);
  cables(L);
  murals(L);
  shafts(L);
  depth(L);
}

/** Instalacje na murach: kanały, wyciągi, rozdzielnia i hydranty. */
function walls(L) {
  for (const [x, y, s] of [
    [-24, 6.4, -1],
    [-20, 6.4, -1],
    [-20.6, 5.3, 1],
  ])
    decor(L, 'kz_duct', x, y, s * 13, s < 0 ? 0 : PI);
  decor(L, 'kz_wall_fan', -14.3, 3.1, 13, PI);
  decor(L, 'kz_wall_fan', 25.8, 7, -13, 0);
  decor(L, 'kz_breaker', -2.7, 0.6, -13, 0);
  decor(L, 'kz_hose_reel', -5.2, 0.45, -13, 0);
  decor(L, 'kz_hose_reel', 0.1, 0.45, 13, PI);
}

function missions(L) {
  const x = -23.8;
  mblock(L, 'kz_drafting_table', x, 0, -10.9, 2.2, 1.48, 1.26, {
    material: 'metal',
  });
  box(L, x - 0.3, x + 0.3, 1.48, 1.52, -10.7, -10.45, 'metal', {
    interactive: true,
  });
  decor(L, 'kz_departure_board', x, 2.6, -12.86, 0, { scale: 0.8 });
  L.setPieces.push({
    kind: 'departureBoard',
    position: { x, y: 3.4, z: -12.7 },
    size: { w: 6, h: 1.4 },
    yaw: 0,
    rows: [
      'M01 MASZTY        PERON 1',
      'M03 LIST PRZEWOZ. PERON 2',
      'M06 ODLEWNIA      PERON 1',
      'ZAJEZDNIA         ODWOLANY',
    ],
  });
  L.stations.push({
    id: 'missions',
    focus: {
      position: { x, y: 1, z: -10.9 },
      size: { x: 2.6, y: 2, z: 1.6 },
    },
    position: pt(x, -9),
    radius: 1.3,
    label: 'MISJE',
    sign: {
      position: { x, y: 4.65, z: -12.95 },
      size: { w: 2.4, h: 0.5 },
      yaw: 0,
      color: C.amber,
    },
  });
  light(L, x, 3.4, -9.9, C.amber, 18, 8);
  hangLamp(L, x, 5.3, -11.6, 'amber', 9, 2.4);
  glow(L, 'down', x, 4, -12.94, 6.6, 3.4, 0, C.amber, 0.22);
}

function fire(L) {
  const { x, z } = FIRE;
  fireBarrel(L, x, 0, z);
  L.fires.push({ position: { x, y: 0.95, z }, size: 1.05 });
  for (const s of [-1, 1])
    furn(L, 'kz_crate_seat', x + s * 1.8, 0, z, 0, { h: 0.48 });
  glow(L, 'soft', x, 2.4, -10.2, 9, 6, 0, C.amber, 0.22);
  light(L, x, 1.9, z, C.amber, 30, 11, {
    flicker: { pattern: 'pulse', strength: 0.18, periodS: 1.7 },
  });
}

function homes(L) {
  // Przody kontenerów: okna, drzwi, daszki, klimatyzatory.
  const front = -10.46;
  for (const [x, y, lit] of [
    // Skrzynki prądowe i tablice zajmują końce ścian, okna trzymają się środka.
    [-14.9, 3.5, true],
    [-16.7, 3.6, false],
    [6.35, 0.9, true],
    [8.1, 3.5, false],
    [12.65, 0.9, false],
    [14.5, 3.5, true],
  ]) {
    decor(L, `kz_window_${lit ? 'amber' : 'dark'}`, x, y - 0.15, front, 0);
    if (lit)
      glow(L, 'soft', x, y + 0.35, front + 0.09, 2, 1.5, 0, C.amber, 0.3);
  }
  for (const [x, y] of [
    [-12.4, 1.7],
    [8.95, 1.75],
    [12.7, 4.1],
  ])
    decor(L, 'kz_ac_unit', x, y, front, 0);
  decor(L, 'kz_awning', 13.1, 2.1, front, 0);
  light(L, 6.3, 7.5, -10.6, C.amber, 9, 7, { floorY: Y.gallery });
  // Magazyn pod końcem antresoli.
  furn(L, 'kz_ammo_bench', 20.55, 0, -12.6, 0);
  decor(L, 'kz_range_scores', 21.35, 1.5, -12.97, 0);
  // Mata do sparingu, siłownia ze złomu i szyna z celami pod antresolą.
  decor(L, 'kz_range_mat', 24.6, 0.004, -10.05, 0);
  furn(L, 'kz_range_weights', 20.2, 0, -10.25, 0, { h: 0.6, inset: 0.1 });
  decor(L, 'kz_range_rail', 20.8, 2.08, -9.2, 0, { scale: 1.2 });
  // Ciepły stół z amunicją wśród błękitu poligonu.
  hangLamp(L, 20.6, 3.18, -12, 'amber', 5, 0.6);
  light(L, 20.6, 2.3, -11.7, C.amber, 9, 5, {
    flicker: { pattern: 'fail', strength: 0.4, periodS: 19 },
  });
}

function water(L) {
  const surface = (y, gate) =>
    L.setPieces.push({
      kind: 'waterSurface',
      position: { x: 3, y, z: 0 },
      size: { x: 62, z: 12 },
      reflectBox: HALL_BOX,
      drips: DRIPS.map(([x, z]) => ({ x, y, z })),
      ...gate,
    });
  surface(-1.12, { until: 'm15-kamienna' });
  surface(Y.flood, { after: 'm15-kamienna' });
  for (const [x, z] of DRIPS) fx(L, 'drip', x, 8.6, z, 1.4);
  // Ciepły kanał paruje w zimnej hali: przy czole składu i pod kładką.
  for (const [x, z] of CANAL_STEAM) fx(L, 'steam', x, -1, z, 0.55);
  // Zapalone okna wagonów: po jednym na stronę, miejsca z modelu `kz_wagon` (obrócony o 180°).
  for (const [i, cx] of TRAIN_X.entries()) {
    if (!i) continue;
    for (const [dx, side, yaw] of [
      [-3.16, -1, PI],
      [5.36, 1, 0],
    ])
      glow(
        L,
        'soft',
        cx + dx,
        1.23,
        TRAIN_Z + side * 1.44,
        2.3,
        1.6,
        yaw,
        C.amber,
        0.4,
      );
  }
}

function range(L) {
  furn(L, 'kz_range_terminal', 27.55, 0, -9.6, -Q);
  box(L, 27.18, 27.3, 0.95, 0.98, -9.75, -9.45, 'metal', { interactive: true });
  L.stations.push({
    id: 'arena',
    focus: {
      position: { x: 27.6, y: 0.8, z: -9.6 },
      size: { x: 0.9, y: 1.6, z: 1.8 },
    },
    position: pt(25.7, -9.6),
    radius: 1.1,
    label: 'POLIGON',
    sign: {
      position: { x: 27.98, y: 3, z: -9.6 },
      size: { w: 2.6, h: 0.6 },
      yaw: -Q,
      color: C.blue,
    },
  });
  furn(L, 'kz_sandbags', 22.9, 0, -8.3, -Q, { scale: 0.8 });
  // Lampa nad tarczą do noży (`_life.mjs`); poligon oświetla też stożek nad stołem.
  decor(L, 'kz_lamp_white', 21.08, 3.35, -6.9, Q);
  light(L, 22.3, 2.9, -6.9, C.white, 9, 7);
  light(L, 30, 1.2, 0, C.blue, 9, 12);
  for (const z of [-3.5, 3.5])
    L.setPieces.push({
      kind: 'lightShaft',
      position: { x: 31.4, y: 1.6, z },
      size: { x: 3.4, y: 3.4, z: 4.2 },
      color: '#3d7bff',
      intensity: 0.5,
    });
}

/** Podwórko pod kontenerami: kanapa, pralnia pod schodami, drzwi domów, kącik ćwiczeń. */
function camp(L) {
  const { x } = FIRE;
  furn(L, 'kz_booth_sofa', x + 4.2, 0, -10.55, -Q, { h: 0.45, scale: 0.8 });
  decor(L, 'kz_tarp', x, 0, -9.7, 0, { scale: 0.95 });
  // Trzeci kontener stoi krzywo na dwóch pierwszych, czwarty wisi nad wejściem do baru.
  mblock(L, 'kz_container_olive', x + 0.7, 5.2, -11.45, 6.06, 2.59, 2.44, {
    material: 'corrugated',
  });
  mblock(L, 'kz_container_graphite', -8.2, 3.2, -11.75, 6.06, 2.59, 2.44, {
    material: 'corrugated',
  });
  for (const px of [-11.1, -5.3]) column(L, px, -10.65, 3.2);
  for (const [wx, tone] of [
    [-9.3, 'violet'],
    [-7.5, 'amber'],
  ]) {
    decor(L, `kz_window_${tone}`, wx, 4.1, -10.53, 0);
    glow(L, 'soft', wx, 4.6, -10.44, 2.2, 1.6, 0, C[tone], 0.3);
  }
  neonText(L, 'OSTATNI KURS', -8.2, 3.62, -10.45, 3.6, 0.6, 0, C.violet);
  furn(L, 'kz_ladder', -18.95, 0, -11.2, -Q, { fit: true });
  decor(L, 'kz_ac_unit', -16, 6, -10.2, 0);
  decor(L, 'kz_dish', x + 1.4, 7.79, -11.4, 0.3);
  // Pralnia Bogny: bębny pod schodami, kosze, sznur.
  for (const wx of [1.3, 2.05]) furn(L, 'kz_washer', wx, 0, -12.55, 0);
  furn(L, 'kz_washbasins', -0.4, 0, -12.65, 0);
  furn(L, 'kz_basket', 0.75, 0, -11.55, 0, { inset: 0.05 });
  // Kącik do mycia ma światło nad lustrem, bez osobnej lampy z puli.
  decor(L, 'kz_tube_white', -0.4, 1.98, -12.72, 0, { scale: 0.8 });
  glow(L, 'down', -0.4, 1.15, -12.97, 2.8, 2.1, 0, C.white, 0.5);
  // Drzwi mieszkań na parterze i to, co ludzie trzymają przed domem.
  for (const dx of [7.5, 14.75]) decor(L, 'kz_home_door', dx, 0, -10.44, 0);
  decor(L, 'kz_boots', 8.75, 0, -10.15, 0.1);
  furn(L, 'kz_plant', 9.5, 0, -10.2, 0, { inset: 0.12 });
  furn(L, 'kz_bench', 13.3, 0, -10.05, 0, { h: 0.45, scale: 0.95 });
  furn(L, 'kz_bike', 4.92, 0, -10.18, 0, { inset: 0.14 });
  // Tablica rozkładu pilnuje wejścia: szafki kurierów i plan sektora.
  furn(L, 'kz_case_board', -27.8, 1, -10.4, Q, {
    solid: false,
  });
  furn(L, 'kz_lockers', -21.3, 0, -12.72, 0, { h: 2.3 });
  // Poligon: manekiny i worki z piaskiem.
  furn(L, 'kz_training_dummy', 27.2, 0, -12.2, -Q);
  furn(L, 'kz_target', 24.35, 0, -12.65, 0);
  furn(L, 'kz_target', 27.45, 0, -7.55, -Q);
  furn(L, 'kz_weapon_rack', 22.6, 0, -12.6, 0, { scale: 0.8 });
  panel(L, 'poster', 'brk_range_note', 26.2, 2, -12.96, 0.9, 1.2, 0, {
    glow: 0.2,
  });
  light(L, 25, 3, -11.4, C.white, 8, 6, { cone: true });
  hangLamp(L, 25, 3.05, -11.4, 'white', 5, 0.6);
  furn(L, 'kz_sandbags', 25, 0, -7.5, 0, { scale: 0.85 });
}

/** Dach martwego składu: czyjś hamak, grządka, zbiornik na wodę i posterunek z lunetą na tunel. */
function trainRoof(L) {
  const y = 2.3;
  furn(L, 'kz_water_catch', -10.6, y, TRAIN_Z, 0, { h: 1 });
  furn(L, 'kz_hammock', -5.4, y, TRAIN_Z, 0, { h: 0.9 });
  furn(L, 'kz_planter', 1.9, y, TRAIN_Z, 0, { scale: 0.9 });
  furn(L, 'kz_lookout', 12.2, y, TRAIN_Z, Q, { h: 0.45 });
  decor(L, 'kz_plant', -2.9, y, TRAIN_Z - 0.8, 0.6, { scale: 0.8 });
  decor(L, 'kz_lantern_amber', -3.7, y + 1.45, TRAIN_Z, 0);
  // Wysięgnik przyspawany do stojaka hamaka.
  const top = y + 2.4;
  box(L, -4.2, -4.16, y + 1.1, top, TRAIN_Z - 0.02, TRAIN_Z + 0.02, 'rust');
  box(
    L,
    -4.2,
    -3.68,
    top - 0.02,
    top + 0.02,
    TRAIN_Z - 0.02,
    TRAIN_Z + 0.02,
    'rust',
  );
  // Ze śluzy dach zasłaniają filary, więc jego lampy liczą się dopiero w hali.
  const visibleFrom = { x0: -28, x1: 40, z0: -13.5, z1: 13.5 };
  light(L, -3.9, y + 1.3, TRAIN_Z, C.amber, 8, 6, { floorY: y, visibleFrom });
  light(L, 12, y + 1.2, TRAIN_Z, C.amber, 6, 5, { floorY: y, visibleFrom });
  furn(L, 'kz_ladder', -10.7, 0, 6.3, PI, { scale: 0.85, fit: true });
}
/** Lampy na górze nie liczą się dla kogoś, kto stoi jeszcze w śluzie. */
const NEAR_DECK = { x0: -24, x1: 40, z0: -13.5, z1: 13.5 };
/** Antresola: ogród pod lampami, kuchenka, spanie w kontenerach. */
function deckLife(L) {
  const y = Y.gallery;
  for (const x of [8.6, 11.3]) {
    furn(L, 'kz_planter', x, y, -12.35, 0);
    hangLamp(L, x, y + 1.88, -12.3, 'violet', y + 2.8, 1.2);
  }
  decor(L, 'kz_greenhouse', 9.95, y, -12.1, 0);
  // Przejście między słupkami szklarni zostaje wolne, boki z okien mają kolizję.
  for (const px of [7.1, 12.8])
    collider(L, px - 0.05, px + 0.05, y, y + 2, -12.95, -11.25);
  light(L, 10, y + 1.85, -12, C.violet, 9, 5, { cone: true, floorY: y });
  furn(L, 'kz_shack', 14.6, y, -11.6, 0);
  // Sypialnia: trzy piętrowe prycze, między nimi parawany z lampkami.
  for (const x of BUNKS) furn(L, 'kz_bunk', x, y, BUNK_Z, -Q);
  BUNKS.slice(1).forEach((x, i) =>
    furn(L, 'kz_bunk_curtain', (x + BUNKS[i]) / 2, y, BUNK_Z, i * PI),
  );
  light(L, BUNKS[1], y + 1.6, BUNK_Z + 1.45, C.amber, 6, 5, {
    floorY: y,
    visibleFrom: NEAR_DECK,
  });
  furn(L, 'kz_kitchenette', 5.5, y, -12.65, 0, { scale: 0.95 });
  hangLantern(L, 'amber', 15.85, y + 1.9, -9.9, 12.9);
  light(L, 15.85, y + 1.7, -9.9, C.amber, 7, 6, { floorY: y });
  furn(L, 'kz_toy_chest', 23.5, y, -12.55, 0);
  // Ściana sypialni, teatrzyk dzieci i latawce, których nie wolno puszczać na powierzchni.
  decor(L, 'kz_bunk_wall', 17.88, y, -12.97, 0);
  glow(L, 'radial', 17.9, y + 1.7, -12.955, 4.6, 4, 0, C.amber, 0.36);
  glow(L, 'radial', 22, y + 1.2, -12.955, 4.4, 3.4, 0, C.amber, 0.26);
  furn(L, 'kz_puppets', 22.19, y, -12.95, 0, { h: 1.7 });
  decor(L, 'kz_kites', 19.6, y + 2.1, -9.7, 0);
  // Kąt nad zejściem: fotel, kwiat i lampa, z których widać cały kanał.
  furn(L, 'kz_armchair', 3.9, y, 12.2, Q + 0.4, { inset: 0.08 });
  furn(L, 'kz_floor_lamp', 4.9, y, 12.7, PI, { inset: 0.12 });
  furn(L, 'kz_plant', 3.4, y, 11.2, 0, { inset: 0.12 });
  furn(L, 'kz_side_table', 4.8, y, 12, 0);
  decor(L, 'kz_rug', 4.7, y + 0.004, 11.8, 0, { scale: 0.6 });
  furn(L, 'kz_bookcase', 7.1, y, 12.78, PI);
  light(L, 4.8, y + 1.5, 12.2, C.amber, 9, 6, { floorY: y });
  balcony(L);
}

/** Balkon na środku kładki pod dachem z parasoli: jedyne miejsce, z którego widać całą stację. */
function balcony(L) {
  const y = Y.gallery;
  const { x0, x1, z0, z1 } = BALCONY;
  decor(L, 'kz_umbrella_canopy', 3.55, y, 0, 0);
  // Wieszaki: od podłogi balkonu do sklepienia, w osi ramy parasoli.
  for (const x of [3.55 - 1.5, 3.55 + 1.5])
    for (const z of [-2.2, 2.2]) {
      box(L, x - 0.02, x + 0.02, y, y + 2.98, z - 0.02, z + 0.02, 'metal');
      box(
        L,
        x - 0.012,
        x + 0.012,
        y + 4.6,
        14.7,
        z - 0.012,
        z + 0.012,
        'rubber',
      );
    }
  furn(L, 'kz_balcony_seat', 4.25, y, -0.25, -Q, { h: 0.5 });
  for (const z of [-1.15, 1.15])
    decor(L, 'kz_lock_rail', x0 + 0.04, y, z, Q, { scale: 1.15 });
  railBars(L, 'z', z0, z1, y, x0 + 0.04);
  for (const z of [z0 + 0.04, z1 - 0.04]) railBars(L, 'x', x0, x1, y, z);
  const visibleFrom = NEAR_DECK;
  light(L, 3.4, y + 2.45, -0.4, C.amber, 12, 7, { floorY: y, visibleFrom });
}

function southSide(L) {
  // Kasa Tea, stragan Tadka, fort dzieci pod schodami, posłanie wartownika.
  furn(L, 'kz_ticket_booth', -2.3, 0, 11.85, PI);
  decor(L, 'kz_station_clock', -4, 5, 7.75, 0, { scale: 0.8 });
  furn(L, 'kz_stall_cloth', -8.3, 0, 11.9, PI, { h: 1.1, scale: 0.86 });
  furn(L, 'kz_kids_fort', 12.9, 0, 11.7, PI, { fit: true });
  // Łóżko Oli i Stasia stoi pod biegiem schodów, zaraz za fortem.
  furn(L, 'kz_kids_bed', KIDS_BED.x, 0, KIDS_BED.z, PI, { h: 0.3 });
  collider(L, 14.86, 16.34, 0.3, 1.05, 12.66, 12.78);
  light(L, 16, 1.35, 11.9, C.amber, 5, 3.6, { visibleFrom: NEAR_DECK });
  decor(L, 'kz_shrine', -24.2, 0, 12.6, PI);
  decor(L, 'kz_coat_rack', -25.6, 0, 12.96, PI);
  glow(L, 'radial', -25.6, 1.6, 12.97, 4.6, 3.6, PI, C.amber, 0.2);
  furn(L, 'kz_seat_row', 6.3, 0, 12.5, PI, { h: 0.45 });
  furn(L, 'kz_produce_crates', 8.9, 0, 12.2, PI);
  furn(L, 'kz_barrels', 26.6, 0, 11.6, 0);
  decor(L, 'kz_pipe_manifold', 25.8, 3, 12.66, PI);
  // Tor kończy się przed pomostem.
  for (const z of [-3.5, 3.5]) furn(L, 'kz_track_buffer', -23.4, Y.pit, z, Q, { fit: true });

  // Stragan Marka, pranie, graty za składem.
  furn(L, 'kz_stall_parts', -12, 0, 11.6, PI, { h: 1.1 });
  light(L, -12, 2.5, 9.9, C.green, 7, 6);
  furn(L, 'kz_vending', 24.8, 0, 12.5, PI);
  glow(L, 'radial', 24.8, 1.1, 12.95, 3.4, 3.4, PI, C.violet, 0.3);
  light(L, 2.5, 2.7, 11.6, C.blue, 7, 7);
  light(L, 21, 2.4, 11.6, C.amber, 6, 6);
}

/** Okna w głębi ścian i zimne lampy co kilkanaście metrów: skala hali bez nowych świateł. */
function depth(L) {
  const far = (x, y, s, tone) => {
    const z = s * 12.98;
    decor(L, `kz_vent_window_${tone}`, x, y - 0.15, z, s < 0 ? 0 : PI);
    glow(
      L,
      'radial',
      x,
      y + 0.45,
      z - s * 0.06,
      4.2,
      3.4,
      s < 0 ? 0 : PI,
      C[tone],
      0.28,
    );
  };
  far(21, 7.6, -1, 'violet');
  far(9.8, 6.4, 1, 'blue');
  far(24, 6.2, 1, 'violet');
  // Klosze na filarach: stożek światła i plama co 8 m, naprzemiennie na obu peronach.
  for (const [x, s, tone, power] of [
    [-20, -1, 'amber', 10],
    [-4, -1, 'blue', 6],
    [4, -1, 'white', 5],
    [12, -1, 'amber', 7],
    [20, -1, 'blue', 6],
    [-20, 1, 'violet', 6],
    [-12, 1, 'white', 4],
    [-4, 1, 'amber', 7],
    [4, 1, 'violet', 6],
    [12, 1, 'amber', 6],
    [20, 1, 'blue', 6],
  ])
    pierLamp(L, x, s, tone, power);
  pierHosts(L);
  // Lampki gospodarzy: ciepła plama na kartkach, fiolet nad rozsadą, biel nad książkami i lustrem.
  const spot = (x, y, s2, w, h, tone, k) =>
    glow(
      L,
      'radial',
      x,
      y,
      s2 * (PIER_Z + 0.88),
      w,
      h,
      s2 < 0 ? PI : 0,
      C[tone],
      k,
    );
  spot(-20, 1.55, 1, 1.9, 1.7, 'white', 0.14);
  spot(12, 1.6, 1, 1.5, 1.2, 'white', 0.2);
  spot(-4, 1.35, 1, 1.9, 1.3, 'violet', 0.35);
  spot(12, 1.75, -1, 1.5, 1.2, 'white', 0.22);
  spot(20, 1.3, 1, 1.6, 2, 'amber', 0.16);
}

/**
 * Gospodarze filarów (`kz_piers.py`): model, oś x, peron i kolidery w układzie modelu
 * (x0, x1, y0, y1, z0, z1; przód +Z to peron).
 */
const PIER_HOSTS = [
  [
    'bench',
    12,
    1,
    [-1.28, -0.62, 0, 0.46, -0.55, 0.55],
    [0.62, 1.28, 0, 0.46, -0.55, 0.55],
    [-0.83, 0.83, 0.95, 1.66, -0.43, 0.43],
  ],
  [
    'charge',
    -4,
    -1,
    [-0.62, 0.65, 0.8, 1.9, 0.5, 0.85],
    [0.6, 1.2, 0, 1.05, -0.28, 0.3],
  ],
  [
    'garden',
    -4,
    1,
    [-0.97, 0.97, 0, 1.75, -0.55, 0.55],
    [-0.55, 0.55, 0.8, 1.15, 0.5, 0.87],
  ],
  [
    'notices',
    -20,
    1,
    [-0.6, 0.6, 0.85, 2.05, -0.5, 0.75],
    [0.78, 1.12, 0, 0.47, 0.18, 0.52],
  ],
  ['sink', 12, -1, [-0.57, 0.57, 0, 0.96, 0.5, 1.08]],
  ['growth', 20, 1, [-0.38, 0.14, 0, 0.14, 0.6, 1.05]],
];
function pierHosts(L) {
  for (const [kind, x, s, ...solids] of PIER_HOSTS) {
    decor(L, `kz_pier_${kind}`, x, 0, s * PIER_Z, s < 0 ? PI : 0);
    for (const [x0, x1, y0, y1, z0, z1] of solids) {
      const xs = [x + s * x0, x + s * x1].sort((a, b) => a - b);
      const zs = [s * (PIER_Z + z0), s * (PIER_Z + z1)].sort((a, b) => a - b);
      collider(L, ...xs, y0, y1, ...zs);
    }
  }
}

/** Klosz na filarze od strony peronu (`s` = −1 północny, 1 południowy). */
function pierLamp(L, x, s, tone, power) {
  const z = s * (PIER_Z + 0.53 + 0.55);
  decor(L, `kz_lamp_${tone}`, x, 3.35, z, s < 0 ? PI : 0);
  light(L, x, 3.3, z + s * 0.18, C[tone], power, 8, { cone: true });
}

/** Mozaika z otwarcia stacji: zamyka oś hali nad tunelami, światło idzie od jej latarni. */
function mosaic(L) {
  const [y, w] = [7.8, 11.6];
  const h = w / 1.5;
  panel(L, 'poster', 'kz_mosaic_lamplighter', 27.9, y, 0, w, h, -Q, {
    glow: 0.42,
  });
  // Latarnia na obrazie: 59% szerokości od lewej, 25% wysokości od góry.
  glow(L, 'radial', 27.86, y + h * 0.23, w * 0.085, 7, 7, -Q, C.amber, 0.34);
}

/** Malowidła mieszkańców na betonie nad okładziną, każde z własną poświatą. */
function murals(L) {
  const paint = (id, x, y, w, h, s, tone) => {
    const z = s * 12.97;
    const yaw = s < 0 ? 0 : PI;
    panel(L, 'poster', id, x, y, z, w, h, yaw, { glow: 0.3 });
    glow(L, 'down', x, y + 0.5, z - s * 0.05, w + 2, h + 2, yaw, C[tone], 0.16);
    const top = y + h / 2 + 1.4;
    box(L, x - w / 4, x + w / 4, top, top + 0.06,
      ...[s * 12.5, s * 12.98].sort((a, b) => a - b), 'metal');
    hangLamp(L, x, y + h / 2 + 0.25, s * 12.6, tone, top, w * 0.5);
  };
  paint('met_mural_iskra_hall', -8, 4.5, 6.9, 2.3, 1, 'amber');
  paint('kz_mural_lamplighter', -16, 6, 5.2, 2.6, 1, 'amber');
  paint('met_mural_market', 0.2, 7.4, 5.6, 2.8, -1, 'amber');
  paint('met_mural_exodus', 16, 6.7, 5.6, 2.8, 1, 'violet');
  for (const [id, x, y, w, h, s] of [
    ['met_iskra_metro_jest_nasze', -18.7, 3.4, 1.5, 1.5, -1],
    ['poster_iskra_recruit', -12.9, 2.1, 1.1, 1.1, 1],
    ['met_route_m1', -25.6, 3.2, 3, 1.5, 1],
    ['met_iskra_stencil_map', 5.9, 1.65, 1.3, 1.3, 1],
  ])
    panel(L, 'poster', id, x, y, s * 12.965, w, h, s < 0 ? 0 : PI, {
      glow: 0.16,
    });
  mosaic(L);
  // Słup żurawika; ramię, łódź i skrzynki rysuje `hubFerryView.ts`.
  furn(L, 'kz_davit', 17.4, 0, -6.6, PI, { h: 2.5 });
  // Mapa z haczykami Szrona: przy bramie, obok tablicy śledczej.
  panel(L, 'poster', 'kz_hook_map', -27.96, 2.1, -6.7, 3.2, 1.6, Q, {
    glow: 0.2,
  });
}

/** Szyby wentylacyjne w sklepieniu: blade światło miasta spada na wodę. */
export const SHAFTS = [
  [-20, -2, 0.6],
  [-8, -2, 0.55],
  [18.3, -2, 0.7],
];
function shafts(L) {
  for (const [x, z, intensity] of SHAFTS) {
    decor(L, 'kz_skylight', x, 14.35, z, 0);
    L.setPieces.push({
      kind: 'lightShaft',
      // Od kraty w sklepieniu do lustra wody.
      position: { x, y: 14.3, z },
      size: { x: 3, y: 14.3 - Y.water, z: 3 },
      color: '#3d7bff',
      intensity,
    });
    // Pod pierwszym świetlikiem po kampanii wisi wielka latarnia (`_campaign.mjs`).
    light(L, x, 1.6, z, C.blue, 9, 9, {
      groundGlow: false,
      ...(x === -20 && { until: 'm20-cisza' }),
    });
  }
  // Poświata w głębi nawy: na niej rysują się filary, kładka i ludzie.
  glow(L, 'radial', 27.94, 6.5, 0, 24, 15, -Q, C.blue, 0.3);
  glow(L, 'radial', -27.9, 7, 0, 22, 12, Q, C.violet, 0.16);
}

function cables(L) {
  // Girlandy lampionów wiszą od filara do filara nad podwórkiem i targiem.
  for (const [x, side] of [
    [-16, -1],
    [8, -1],
    [-8, 1],
    [8, 1],
  ])
    decor(L, 'kz_garland', x, 2.9, side * PIER_Z, side < 0 ? 0 : PI);

  // Wiązki wiszą między filarami i w poprzek nawy, zawsze zakotwione w betonie.
  for (const [x, s, kind] of [
    [-16, -1, 'a'],
    [-8, -1, 'b'],
    [0, -1, 'a'],
    [16, -1, 'b'],
    [-16, 1, 'b'],
    [-8, 1, 'a'],
    [0, 1, 'b'],
    [16, 1, 'a'],
  ])
    decor(L, `kz_cables_${kind}`, x, 5.1, s * PIER_Z, s < 0 ? 0 : PI, {
      scale: 0.87,
    });
  for (const [x, kind, y] of [
    [-20, 'a', 7.6],
    [-4, 'a', 5.4],
    [20, 'a', 5.6],
  ])
    decor(L, `kz_cables_${kind}`, x, y, 0, Q, { scale: 1.59 });
  for (const [x, y] of [
    [-25.9, 4.1],
    [-12.6, 8.2],
    [2.6, 4.1],
    [23.8, 4.4],
  ])
    decor(L, 'kz_duct', x, y, 13, PI);
  // Napis stacji wisi w nawie przodem do bramy: pierwsze, co widać po wyjściu z Kuźni.
  const [sx, sy] = [-11.2, 7.1];
  decor(L, 'kz_sign_frame', sx + 0.16, sy - 0.95, 0, -Q);
  for (const z of [-2.9, 2.9])
    box(L, sx + 0.13, sx + 0.19, sy + 1.4, 9.6, z - 0.03, z + 0.03, 'rubber');
  neonText(L, 'KAMIENNA', sx, sy, 0, 7, 1.4, -Q, C.amber, {
    flicker: { pattern: 'fail', strength: 0.6, periodS: 23 },
  });
  glow(L, 'radial', sx + 0.4, sy, 0, 15, 8, -Q, C.amber, 0.22);
  panel(L, 'poster', 'kz_banner_iskra', -27.96, 7.4, 0, 2.7, 3.6, Q, {
    glow: 0.25,
  });
}
