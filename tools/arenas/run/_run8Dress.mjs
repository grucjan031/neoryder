// Oprawa wizualna Elektrowni Fuzyjnej Kurogane Arms — Kompleks Helios-IV (run8):
// - Proceduralny Set Piece Reaktora Fuzyjnego (`setPieces: [{ kind: 'fusionReactor' }]`),
// - 8 naukowców Kurogane Arms (`civilians[]`) i 20 punktów ucieczki (`hideSpots[]`),
// - 18 punktów spawnu wrogów na 3 poziomach wysokości (`y = 0.0, +4.8, +9.6 m`),
// - 4 zagrożenia środowiskowe (`hazards[]`),
// - 12 Easter Eggów (`EE-01..EE-12`), szyldy (`signs[]`), skrzynie (`crate`/`crate_small`) i 24 źródła światła (`lights[]`).
import { dressWalls, obstacles, wallArt } from './_mapWallKit.mjs';
import {
  COLOR,
  PI,
  Q,
  R,
  ROOMS,
  Y_G1,
  Y_G2,
  Y_L0,
  Y_G1_CEIL,
  Y_HALL_CEIL,
  Y_R1_CEIL,
  Y_R4_CEIL,
  Y_R5_CEIL,
  Y_R6_CEIL,
  Y_R7_CEIL,
  box,
  dims,
  suspend,
  vec,
} from './_run8Kit.mjs';
import { reserveWallPrints } from './_snapWalls.mjs';

const C = COLOR;

/** Pomocnik dodający naklejkę podłogową lub ścienną z `tint`. */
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
  opacity = 0.85,
  surface = 'floor',
  textureFolder,
  textureBand,
) {
  k.decals.push({
    texture,
    surface,
    ...(textureFolder && { textureFolder }),
    ...(textureBand && { textureBand }),
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    tint,
    opacity,
  });
}

/**
 * Proceduralny Set Piece Reaktora Fuzyjnego (Tokamak „Kurogane Helios-IV”) w sercu Hali R2 (§4.1 docs/maps/run8.md).
 */
export const SET_PIECES = [
  {
    kind: 'fusionReactor',
    position: vec(0, 0, 0),
    yaw: 0,
    scale: 1,
  },
];

/**
 * 8 naukowców Kurogane Arms (§5.2 docs/maps/run8.md) w pomieszczeniach R2, R3, R4, R7, R8.
 */
export const CIVILIANS = [
  // C1: R2 Hala Reaktora — Zachód (y = 0.00 m)
  { id: 'scientist', position: vec(-11.0, Y_L0, 1.3), yaw: 0.0 },
  // C2: R2 Hala Reaktora — Wschód (y = 0.00 m)
  { id: 'scientist', position: vec(11.0, Y_L0, 1.3), yaw: 3.14 },
  // C3: R4 Laboratorium Plazmy — N (y = 0.00 m)
  { id: 'scientist', position: vec(-29.0, Y_L0, -15.0), yaw: 1.57 },
  // C4: R4 Laboratorium Plazmy — S (y = 0.00 m)
  { id: 'scientist', position: vec(-34.0, Y_L0, -6.0), yaw: -1.57 },
  // C5: R3 Sterownia Główna — W (y = +4.80 m)
  { id: 'scientist', position: vec(-11.0, Y_G1, -26.5), yaw: 0.0 },
  // C6: R3 Sterownia Główna — E (y = +4.80 m)
  { id: 'scientist', position: vec(-3.0, Y_G1, -26.5), yaw: 0.0 },
  // C7: R7 Serwerownia Diagnostyczna (y = 0.00 m)
  { id: 'scientist', position: vec(31.0, Y_L0, -16.5), yaw: 3.14 },
  // C8: R8 Biuro Kierownika Naukowego — Dr Haruto Mori (y = +4.80 m)
  { id: 'scientist', position: vec(14.0, Y_G1, -28.0), yaw: 0.0 },
];

/**
 * 20 kryjówek naukowców `hideSpots[]` (§5.3 docs/maps/run8.md — po 4 na każde z 5 pomieszczeń z naukowcami).
 */
export const HIDE_SPOTS = [
  // R2 — Główna Hala Reaktora (y = 0.00 m, 4 kryjówki dla C1, C2)
  vec(-19.5, Y_L0, -16.5), // HS-01: narożnik NW pod Galerią G1-W za bankiem kondensatorów
  vec(-19.5, Y_L0, 10.5), // HS-02: nisza SW pod Galerią G1-W za transformatorem impulsowym
  vec(19.5, Y_L0, -16.5), // HS-03: narożnik NE pod Galerią G1-E za kolektorem chłodziwa
  vec(19.5, Y_L0, 10.5), // HS-04: nisza SE pod Galerią G1-E za wschodnim transformatorem
  // R3 — Sterownia Główna Reaktora (y = +4.80 m, 4 kryjówki dla C5, C6)
  vec(-20.5, Y_G1, -34.5), // HS-05: narożnik NW za zachodnią szafą telemetrii
  vec(-13.5, Y_G1, -23.2), // HS-06: za pełnym parapetem pod oknem obserwacyjnym Sterowni
  vec(-2.5, Y_G1, -23.2), // HS-07: za wschodnim segmentem konsoli pod oknem obserwacyjnym
  vec(4.5, Y_G1, -34.5), // HS-08: narożnik NE Sterowni za szafą zasilania awaryjnego
  // R4 — Laboratorium Fizyki Plazmy (y = 0.00 m, 4 kryjówki dla C3, C4)
  vec(-36.5, Y_L0, -20.5), // HS-09: narożnik NW za północną komorą próżniową
  vec(-36.5, Y_L0, -11.0), // HS-10: za stołem z oscyloskopami przy ścianie zachodniej
  vec(-36.5, Y_L0, -2.0), // HS-11: narożnik SW za południową aparaturą próżniową
  vec(-23.5, Y_L0, -20.5), // HS-12: narożnik NE za szafą sterowników wiązki
  // R7 — Serwerownia Diagnostyczna (y = 0.00 m, 4 kryjówki dla C7)
  vec(36.5, Y_L0, -20.5), // HS-13: narożnik NE za agregatem chłodzenia cieczowego
  vec(36.5, Y_L0, -11.0), // HS-14: wnęka wschodnia za środkowym rzędem szaf kwantowych
  vec(36.5, Y_L0, -5.5), // HS-15: narożnik SE przy ścianie działowej z Halą Turbin
  vec(23.5, Y_L0, -20.5), // HS-16: narożnik NW za konsolą diagnostyczną
  // R8 — Biuro Kierownika Naukowego (y = +4.80 m, 4 kryjówki dla C8)
  vec(14.0, Y_G1, -31.2), // HS-17: bezpośrednio za masywnym korpusem biurka fus_director_desk
  vec(20.5, Y_G1, -34.5), // HS-18: narożnik NE za regałem archiwalnym i komorą plazmy
  vec(8.0, Y_G1, -34.5), // HS-19: narożnik NW za szafą pancerną z dokumentami
  vec(20.5, Y_G1, -23.5), // HS-20: narożnik SE za sofą gabinetową
];

/**
 * 18 punktów spawnu wrogów Kurogane (`spawnPoints` na 3 poziomach wysokości — §7.1 docs/maps/run8.md):
 * - 10 na Poziomie Głównym (`y = 0.0 m`: R2, R4, R5, R6, R7),
 * - 5 na Poziomie Galerii G1 (`y = +4.8 m`: R2-G1W, R2-G1E, R3, R8),
 * - 3 na Poziomie Galerii Górnej G2 (`y = +9.6 m`: R2-G2W, R2-G2N, R2-G2E).
 */
export const SPAWNS = [
  // Poziom Główny L0 (10)
  [-8, Y_L0, 14], // 1: R2 Hala Reaktora — SW (za południowo-zachodnią kriopompą)
  [8, Y_L0, 14], // 2: R2 Hala Reaktora — SE (za południowo-wschodnią kriopompą)
  [-13, Y_L0, 2], // 3: R2 Hala Reaktora — W (zachodni łuk obejścia Tokamaka)
  [13, Y_L0, 2], // 4: R2 Hala Reaktora — E (wschodni łuk obejścia Tokamaka)
  [-8, Y_L0, -13], // 5: R2 Hala Reaktora — NW (przed Rampą #3 L0 -> G1)
  [8, Y_L0, -13], // 6: R2 Hala Reaktora — NE (przed Rampą #4 L0 -> G1)
  [-28, Y_L0, -11], // 7: R4 Laboratorium Fizyki Plazmy (między ławami inżektorów)
  [-28, Y_L0, 16], // 8: R5 Magazyn Paliwa — Deuter/Tryt (pod suwnicą)
  [26, Y_L0, 15], // 9: R6 Hala Turbin i Wymienników Ciepła
  [26, Y_L0, -18], // 10: R7 Serwerownia Diagnostyczna
  // Poziom Galerii G1 (5)
  [-20, Y_G1, 0], // 11: R2-G1W Galeria Techniczna Zachodnia
  [20, Y_G1, 0], // 12: R2-G1E Galeria Techniczna Wschodnia
  [-17.7, Y_G1, -30], // 13: R3 Sterownia Główna — za zachodnim filarem okna
  [0.65, Y_G1, -30], // 14: R3 Sterownia Główna — za wschodnim filarem okna
  [14.55, Y_G1, -25.1], // 15: R8 Biuro Kierownika Naukowego, za pełnym filarem przy oknie
  // Poziom Galerii Górnej G2 (3)
  [-20.4, Y_G2, -6], // 16: R2-G2W Galeria Górna Zachodnia
  [0, Y_G2, -20.4], // 17: R2-G2N Galeria Górna Północna (nad oknem Sterowni R3)
  [20.4, Y_G2, -6], // 18: R2-G2E Galeria Górna Wschodnia
];

/** Skrzynie interaktywne `crate` i `crate_small` do Chwytu Rezonansem (§3.5.1, §7.4). */
function crates(k, p) {
  const big = [
    [-25.5, Y_L0, 14.5], // R5 Magazyn Paliwa
    [25.2, Y_L0, 5.5], // R6 Hala Turbin
  ];
  for (const [x, y, z] of big) {
    p.reserve(R(x - 0.5, x + 0.5, z - 0.5, z + 0.5), y);
    k.arena.block({
      position: vec(x, y + 0.5, z),
      size: vec(1, 1, 1),
      model: 'crate',
    });
  }

  const small = [
    // R1 Szatnia i Śluza Dekontaminacyjna (3 skrzynie gotowe do Chwytu Rezonansem wg §3.5.1)
    [-9.2, Y_L0, 29.5],
    // R2, R4, R5, R6, R7 (część skrzyń usunięta: PropRenderer rysuje je jako białe klatki)
    [-30.5, Y_L0, 3.5],
    [33.5, Y_L0, 9.0],
    [33.5, Y_L0, -11.5],
  ];
  for (const [x, y, z] of small) {
    p.reserve(R(x - 0.25, x + 0.25, z - 0.25, z + 0.25), y);
    k.arena.block({
      position: vec(x, y + 0.25, z),
      size: vec(0.5, 0.5, 0.5),
      model: 'crate_small',
    });
  }
}

/** 4 zagrożenia środowiskowe (§7.2 docs/maps/run8.md). */
function hazards(k, p) {
  k.hazards.push(
    // 1. Przeciążona sekcja kondensatorów po zachodniej stronie Hali Reaktora R2 (y = 0.0 m)
    {
      kind: 'electric_field',
      id: 'reactor-west-capacitor-arc',
      position: vec(-16.0, Y_L0 + 1.0, -3.0),
      size: vec(2.8, 2.0, 3.2),
      cycle: { onS: 2.8, offS: 2.0 },
    },
    // 2. Bramka laserowa grodząca zachodni sektor składowania trytu w R5 Magazynie Paliwa (y = 0.0 m)
    {
      kind: 'laser_gate',
      id: 'fuel-vault-isotope-laser',
      from: vec(-36.5, Y_L0 + 0.85, 11.0),
      to: vec(-29.5, Y_L0 + 0.85, 11.0),
      cycle: { onS: 2.6, offS: 1.8 },
    },
    // 3. Bramka laserowa zabezpieczająca północny rząd szaf kwantowych w R7 Serwerowni (y = 0.0 m)
    {
      kind: 'laser_gate',
      id: 'server-coil-control-laser',
      from: vec(24.0, Y_L0 + 0.85, -13.0),
      to: vec(30.0, Y_L0 + 0.85, -13.0),
      cycle: { onS: 2.2, offS: 1.6 },
    },
    // 4. Nadciśnieniowy zbiornik chłodziwa między turbinami w R6 Hali Turbin (y = 0.0 m)
    {
      kind: 'explosive_barrel',
      id: 'turbine-hall-coolant-barrel',
      position: vec(29.5, Y_L0, 9.0),
    },
  );
  p.reserve(R(29.0, 30.0, 8.5, 9.5), Y_L0);

  // Efekty iskier i pary wokół Tokamaka oraz zagrożeń (§4.2, §7.2).
  k.fx('sparks', -16.0, Y_L0 + 0.9, -3.0, 1.2);
  k.fx('sparks', -33.0, Y_L0 + 0.85, 11.0, 0.9);
  k.fx('sparks', 27.0, Y_L0 + 0.85, -13.0, 0.9);
  for (const [x, z] of [
    [-5.8, -5.8],
    [5.8, -5.8],
    [-5.8, 5.8],
    [5.8, 5.8],
  ]) {
    k.fx('steam', x, Y_L0 + 0.25, z, 0.85);
  }
}

/**
 * 12 Easter Eggów (`EE-01..EE-12`, §6.3 docs/maps/run8.md) oraz oznakowanie posadzkowe i maty dielektryczne.
 * Wszystkie naklejki ścienne (`surface: "wall"`) leżą najwyżej 0,10 m od lica ściany nośnej (nauczka #3).
 * Dywan w R8 oraz maty dielektryczne w R3 są płaskimi `decals` (`surface: "floor"`), więc żaden spawn nie jest w bloku (nauczka #5).
 */
function decalsAndEasterEggs(k) {
  // Maty podłogowe w sterowni i gabinecie.
  mark(
    k,
    'fus_dielectric_floor_mat',
    -8.0,
    Y_G1 + 0.012,
    -28.5,
    2.4,
    2.4,
    0,
    '#ffffff',
    0.72,
  );
  mark(
    k,
    'fus_dielectric_floor_mat',
    14.0,
    Y_G1 + 0.012,
    -26.5,
    2.2,
    2.2,
    0,
    '#ffffff',
    0.75,
  );
  // 2. Żółto-czarne pasy ostrzegawcze wokół podstawy Tokamaka (R = 10.7 m oraz R = 15.5 m) w Hali Reaktora R2 oraz w R4, R5 i R6.
  for (let i = 0; i < 8; i++) {
    if (i % 4 === 2) continue; // tu stoją słupki reaktora
    const a = (i * PI) / 4;
    const r = 10.7;
    mark(
      k,
      'fus_floor_magnetic_hazard',
      Math.round(r * Math.sin(a) * 100) / 100,
      Y_L0 + 0.012,
      Math.round(r * Math.cos(a) * 100) / 100,
      1.8,
      1.8,
      a,
      '#ffffff',
      0.92,
    );
  }
  for (const [x, z, yaw] of [
    [0, 15.5, 0],
    [0, -15.5, PI],
    [-15.5, 0, Q],
    [15.5, 0, -Q],
    [-30.0, -11.0, 0],
    [-30.0, 11.0, 0],
    [26.5, 9.0, Q],
  ]) {
    mark(
      k,
      'fus_floor_magnetic_hazard',
      x,
      Y_L0 + 0.012,
      z,
      1.6,
      1.6,
      yaw,
      '#ffffff',
      0.86,
    );
  }

  // EE-01 (`run1` Magazyn K-09): manifest dostawy cewek w R5 Magazynie Paliwa (0.03 m od ściany S Z = +21.8).
  mark(
    k,
    'fus_ee_run1_run2_logistics',
    -30.0,
    Y_L0 + 3.05,
    21.77,
    1.45,
    0.91,
    PI,
    '#ffffff',
    0.96,
    'wall',
    undefined,
    [0, 0.625],
  );

  // EE-02 (`run2` Galeria Atrium Nova): wykres zrzutu mocy 400 MW w R6 Hali Turbin (0.03 m od ściany E X = +37.8).
  mark(
    k,
    'fus_ee_run1_run2_logistics',
    37.77,
    Y_L0 + 1.6,
    13.0,
    1.45,
    0.545,
    -Q,
    '#ffffff',
    0.96,
    'wall',
    undefined,
    [0.625, 1],
  );

  // EE-03 (`run3` Sektor X-51): pilny telegram o zasilaniu Komory Kokonów nr 04 w R4 Lab Plazmy (0.03 m od ściany W X = -37.8).
  mark(
    k,
    'fus_ee_run3_run4_directives',
    -37.77,
    Y_L0 + 1.65,
    -15.0,
    1.1,
    1.1,
    Q,
    '#ffffff',
    0.96,
    'wall',
  );

  // EE-04 (`run4` Piętro 62 Kurogane Tower): okólnik Zarządu na biurku `fus_director_desk` w R8 (14.0, 4.8, -29.5).
  mark(
    k,
    'fus_ee_run3_run4_directives',
    13.15,
    Y_G1 + 0.857,
    -29,
    0.22,
    0.22,
    0.15,
    '#ffffff',
    0.96,
  );

  // EE-05 (`run5` Klinika Helixa): skierowanie na kalibrację Akordu w R1 Szatni-Dekontaminacji (0.03 m od ściany W X = -11.8).
  mark(
    k,
    'fus_ee_run5_run6_coalition',
    -11.77,
    Y_L0 + 1.6,
    23.45,
    1.3,
    0.675,
    Q,
    '#ffffff',
    0.96,
    'wall',
    undefined,
    [0, 0.52],
  );

  // EE-06 (`run6` Nocny Targ): protokół konfiskaty Helu-3 i zupy rybnej w R5 Magazynie Paliwa (0.03 m od ściany W X = -37.8).
  mark(
    k,
    'fus_ee_run5_run6_coalition',
    -37.77,
    Y_L0 + 1.55,
    6.0,
    1.3,
    0.62,
    Q,
    '#ffffff',
    0.96,
    'wall',
    undefined,
    [0.52, 1],
  );

  // EE-07 (`run7` Rezydencja Pułkownika Vane'a „Willa Kuroyama”): osobisty rozkaz Pułkownika Vane'a na biurku dr. Moriego w R8.
  mark(
    k,
    'fus_ee_run7_vane_memo',
    14.16,
    Y_G1 + 0.857,
    -29,
    0.22,
    0.22,
    -0.18,
    '#ffffff',
    0.96,
  );

  // EE-08, 09 i 11: Kurier, stacja Kamienna i rdzeń Akord-Helios na tablicy Moriego.
  box(k, 21.77, Y_G1 + 1.93, -29.3, 0.06, 1.66, 3.16, 'metal', {
    walkable: false,
  });
  mark(
    k,
    'fus_director_resonance_board',
    21.724,
    Y_G1 + 1.93,
    -29.3,
    3.0,
    1.5,
    -Q,
    '#ffffff',
    1,
    'wall',
  );

  // EE-10 wyświetlają modele ścian telemetrii w R3, R7 i R8.
  mark(
    k,
    'screen_fus_grid',
    37.77,
    Y_L0 + 1.75,
    11.8,
    0.95,
    0.95,
    -Q,
    '#ffffff',
    1,
    'wall',
    'screens',
  );
  mark(
    k,
    'screen_fus_tritium',
    -37.77,
    Y_L0 + 1.75,
    11.5,
    1.0,
    1.0,
    Q,
    '#ffffff',
    1,
    'wall',
    'screens',
  );

  // EE-11: podpis prototypu nad komorą, z dolnego wiersza tablicy Moriego.
  mark(
    k,
    'fus_director_resonance_board',
    17.8,
    Y_G1 + 2.68,
    -35.77,
    2.0,
    0.15,
    0,
    '#ffffff',
    1,
    'wall',
    undefined,
    [0.79, 0.94],
  );

  // EE-12: kod 0451 przy zachodniej konsoli sterowni.
  mark(
    k,
    'label_tritium_cask',
    -21.77,
    Y_G1 + 1.55,
    -28.8,
    1.15,
    0.21,
    Q,
    '#ffffff',
    1,
    'wall',
    'labels',
    [0.73, 0.91],
  );

  // Oznaczenie wyjścia ewakuacyjnego EXIT przed północną śluzą w Sterowni Głównej R3 (X = -8.0, Z = -34.4).
  mark(
    k,
    'mall_exit_stencil',
    -8.0,
    Y_G1 + 0.012,
    -34.4,
    2.2,
    2.2,
    0,
    C.green,
    0.88,
  );
}

/** Szyldy neonowe stref technologicznych (`kind: "neon"`, 0 stożków `holo`!) na kondygnacjach L0 i G1 (§6.2). */
function signage(k) {
  const neon = (texture, x, y, z, w, yaw) =>
    k.neon(texture, x, y, z, w, w / 2, yaw, '#ffffff', 0);

  // Szyldy mieszczą się między ościeżnicą (3,6 m) a spodem galerii (4,4 m); większe wchodziły w płytę.
  // R1 / R2: nad Portalem Głównym do Hali Reaktora (Z = +22, X = 0)
  neon('fus_helios_reactor_hall', 0, Y_L0 + 4.12, 22.22, 1.16, 0);
  neon('fus_helios_reactor_hall', 0, Y_L0 + 4.2, 21.78, 1.5, PI);

  // R3 Sterownia Główna (nad portalami z Galerii Północnej G1-N, Z = -22, y = +4.8 m)
  neon('fus_main_control_room', -18.0, Y_G1 + 4.2, -21.78, 1.5, 0);
  neon('fus_main_control_room', 3.0, Y_G1 + 4.2, -21.78, 1.5, 0);

  // R4–R7: galeria G1 (spód 4,4 m) biegnie wzdłuż tej samej ściany co portale, więc szyld musi zmieścić
  // się między nadprożem (3,8 m) a jej spodem; szeroki 1,5 m wchodziłby w płytę galerii.
  // R4 Laboratorium Fizyki Plazmy (X = -22, nad portalami Z = -14 i Z = -3)
  neon('fus_plasma_lab', -21.78, Y_L0 + 4.085, -14.0, 1.1, Q);
  neon('fus_plasma_lab', -21.78, Y_L0 + 4.085, -3.0, 1.1, Q);

  // R5 Magazyn Paliwa Fuzyjnego Deuter / Tryt (X = -22, nad portalami Z = +5 i Z = +15)
  neon('fus_fuel_storage_dt', -21.78, Y_L0 + 4.085, 5.0, 1.1, Q);
  neon('fus_fuel_storage_dt', -21.78, Y_L0 + 4.085, 15.0, 1.1, Q);

  // R6 Hala Turbin i Wymienników Ciepła (X = +22, nad portalami Z = +3 i Z = +15)
  neon('fus_turbine_exchanger_hall', 21.78, Y_L0 + 4.085, 3.0, 1.1, -Q);
  neon('fus_turbine_exchanger_hall', 21.78, Y_L0 + 4.085, 15.0, 1.1, -Q);

  // R7 Serwerownia Diagnostyczna (X = +22, nad portalem Z = -14) oraz R8 Biuro Kierownika Naukowego (Z = -22, X = +17)
  neon('fus_quantum_diagnostics', 21.78, Y_L0 + 4.085, -14.0, 1.1, -Q);
  neon('fus_quantum_diagnostics', 17.0, Y_G1 + 4.2, -21.78, 1.5, 0);

  // Portal wyjścia ewakuacyjnego EXIT na północnej ścianie Sterowni Głównej R3 (X = -8.0, Y = +8.25, Z = -35.76).
  k.neon('arrow', -8, Y_G1 + 3.65, -35.78, 1.56, 0.78, 0, C.green, 0);
}

/**
 * Źródła światła `lights[]` (§7.3 docs/maps/run8.md):
 * - 100% bez `cone: true` (0 smug wolumetrycznych!),
 * - każde z jawnym `floorY` (`0.0`, `4.8` lub `9.6 m`).
 */
function lights(k) {
  const model = 'fus_highbay_light_strip';
  const fixture = (x, y, z, supportY, yaw = 0, scale = 0.6) => {
    const topY = y + 0.12 + dims(model).h * scale;
    suspend(k, model, x, z, topY, supportY, yaw, scale);
  };
  const lamp = (
    x,
    y,
    z,
    supportY,
    color,
    intensity,
    range,
    floorY,
    yaw = 0,
    groundGlow = true,
  ) => {
    fixture(x, y, z, supportY, yaw);
    k.light(x, y, z, color, intensity, range, { floorY, groundGlow });
  };
  // R2: oprawy pod sklepieniem i pod obydwoma poziomami galerii.
  lamp(0, 17.9, -8.5, Y_HALL_CEIL, C.warm, 48, 23, Y_L0);
  lamp(0, 17.9, 8.5, Y_HALL_CEIL, C.amber, 48, 23, Y_L0);
  lamp(-8.5, 17.9, 0, Y_HALL_CEIL, C.blue, 30, 22, Y_L0);
  lamp(8.5, 17.9, 0, Y_HALL_CEIL, C.amber, 44, 22, Y_L0);
  lamp(-19.1, 3.95, -10.5, 4.4, C.warm, 42, 21, Y_L0, Q);
  lamp(19.1, 3.95, -10.5, 4.4, C.amber, 42, 21, Y_L0, Q);
  lamp(-19, 3.95, 17.5, 4.4, C.amber, 44, 21, Y_L0);
  lamp(19, 3.95, 17.5, 4.4, C.warm, 44, 21, Y_L0);
  lamp(-19.4, 8.5, -2, 9.2, C.amber, 36, 17, Y_G1, Q, false);
  lamp(19.4, 8.5, -2, 9.2, C.amber, 36, 17, Y_G1, Q, false);
  lamp(0, 17.9, -20.1, Y_HALL_CEIL, C.warm, 38, 18, Y_G2, 0, false);
  lamp(0, 17.9, 4.4, Y_HALL_CEIL, C.warm, 50, 26, Y_L0, 0, false);
  for (const x of [-15, 15])
    for (const z of [-11, -1, 11, 16]) fixture(x, 17.9, z, Y_HALL_CEIL);
  // R1, R3 i skrzydła boczne: każda lampa pod płytą własnej strefy.
  lamp(0, 4.05, 30, Y_R1_CEIL, C.warm, 26, 14, Y_L0, 0, false);
  lamp(-3.5, 4.05, 24.7, Y_R1_CEIL, C.amber, 28, 14, Y_L0, Q);
  lamp(-11, 8.85, -26.8, Y_G1_CEIL, C.warm, 42, 18, Y_G1);
  lamp(-3.5, 8.85, -30.4, Y_G1_CEIL, C.amber, 38, 17, Y_G1);
  lamp(-8, 8.55, -33.9, Y_G1_CEIL, C.green, 32, 14, Y_G1);
  lamp(-26.5, 4.85, -16.5, Y_R4_CEIL, C.warm, 44, 18, Y_L0, Q);
  lamp(-34, 4.85, -12.5, Y_R4_CEIL, C.blue, 26, 17, Y_L0, Q);
  lamp(-26.5, 4.85, -4.5, Y_R4_CEIL, C.warm, 38, 16, Y_L0, Q);
  lamp(-29, 6.4, 9, Y_R5_CEIL, C.green, 38, 17, Y_L0);
  lamp(-29, 6.4, 13.7, Y_R5_CEIL, C.warm, 44, 18, Y_L0);
  lamp(28.5, 7.2, 3.5, Y_R6_CEIL, C.amber, 42, 18, Y_L0);
  lamp(28, 7.2, 15.5, Y_R6_CEIL, C.warm, 46, 19, Y_L0);
  lamp(29, 7.2, 19.2, Y_R6_CEIL, C.amber, 40, 16, Y_L0);
  lamp(34.75, 4.85, -16.5, Y_R7_CEIL, C.warm, 42, 17, Y_L0);
  lamp(30.5, 4.85, -8.5, Y_R7_CEIL, C.green, 38, 16, Y_L0);
  lamp(13.5, 8.85, -28.5, Y_G1_CEIL, C.warm, 42, 17, Y_G1);
  lamp(19.2, 8.8, -29.5, Y_G1_CEIL, C.amber, 38, 15, Y_G1);
}

export function dress(k, placer) {
  crates(k, placer);
  hazards(k, placer);
  decalsAndEasterEggs(k);
  signage(k);
  lights(k);
}

/** Złote słońce nad reaktorem, wycinek cewki w magazynie i wielkie ekrany hali. */
export function helios(k) {
  k.deco('run8_sun', 0, 17.5, 0);
  box(k, 0, 18.4, 0, 0.12, 1.6, 0.12, 'metal', {
    ceiling: true,
    walkable: false,
  });
  wallArt(k, 'run8_diagram', 0, 14.2, -21.77, 11.2, 6.3, 0, 'screens');
  wallArt(k, 'run8_diagram', 0, 11.4, 21.77, 11.2, 6.3, PI, 'screens');
}

/** Zrzut plazmy ze sterowni, zawór pary w hali turbin i ekspres doktora Moriego. */
export function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'plasma-vent',
        prompt: 'plasmaVent',
        mode: 'repeat',
        holdS: 4,
        cooldownS: 25,
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(0.5, Y_G1 + 1.4, -22.225),
            yaw: PI,
          },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(-5.05, Y_L0 + 1.4, 21.78),
            yaw: PI,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'fire',
            position: vec(0, Y_L0 + 1, 9.6),
            size: vec(16, 2, 3.4),
            durationS: 4,
          },
          {
            kind: 'zone',
            element: 'fire',
            position: vec(0, Y_L0 + 1, -9.6),
            size: vec(16, 2, 3.4),
            durationS: 4,
          },
        ],
      },
      {
        id: 'turbine-steam',
        prompt: 'turbineSteam',
        mode: 'repeat',
        holdS: 4,
        cooldownS: 18,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(22.22, Y_L0 + 1.3, 12.7),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(27.4, Y_L0 + 1, 9),
            size: vec(8, 2, 5),
            durationS: 4,
          },
        ],
      },
      {
        id: 'mori-coffee',
        prompt: 'moriCoffee',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(8.5, Y_G1 + 1.1, -35.3),
            yaw: 0,
            size: vec(1.9, 2.2, 0.6),
          },
        ],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'moriCoffee' },
        ],
      },
    ],
  });
}

/** Moduły ścienne elektrowni na wolnych odcinkach pokoi i galerii. */
export function panelling(k) {
  const seen = reserveWallPrints(k, obstacles(k));
  const names = (...ids) => ids.map((n) => `run8_wall_${n}`);
  // Tylko tam, gdzie przed ścianą jest pomost, a nie pustka hali.
  const onG1 = (r) =>
    r.z1 < 5.9 || (r.z0 > 16 && Math.min(Math.abs(r.x0), Math.abs(r.x1)) > 16);
  const onG2 = (r) => r.z1 < 5.9;
  for (const [id, y, modules, pitch = 3.02, accept] of [
    ['R1', Y_L0, names('suits', 'tiles')],
    ['R2', Y_L0, names('coolant', 'coils')],
    ['R2', Y_G1, names('coils', 'console', 'tiles'), 4.2, onG1],
    ['R2', Y_G2, names('tiles', 'coils'), 6.4, onG2],
    ['R3', Y_G1, names('console', 'suits')],
    ['R4', Y_L0, names('coils', 'suits')],
    ['R5', Y_L0, names('coolant', 'suits')],
    ['R6', Y_L0, names('coolant', 'console')],
    ['R7', Y_L0, names('coils', 'console')],
    ['R8', Y_G1, names('tiles', 'console')],
  ]) {
    const { minX, maxX, minZ, maxZ } = ROOMS[id];
    const n = dressWalls(
      k,
      { r: [minX, maxX, minZ, maxZ], y, inset: 0.2 },
      modules,
      {
        width: 3.02,
        height: 3.3,
        depth: 0.6,
        seen,
        pitch,
        ...(accept && { accept }),
      },
    );
    if (process.env.MAP_DEBUG) console.log(id, y, n);
  }
}
