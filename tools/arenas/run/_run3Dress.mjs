// Oprawa wizualna, easter eggi, zagrożenia, skrzynie, światła i spawny mapy run3 (Sektor X-51).
import {
  COLOR,
  H_HALL,
  H_WING,
  PI,
  Q,
  R,
  Y_B1_CEIL,
  Y_B23_CEIL,
  Y_BASEMENT,
  Y_CATWALK,
  Y_PARTER,
  box,
  ceilingStrip,
  deco,
  wallPanel,
  vec,
} from './_run3Kit.mjs';

const C = COLOR;
const CRAFT_Z = -27.2;
const CRANE_POST = { x: 3.1, z: -19.05 };

/**
 * Mapa tekstur szyldów, plakatów i decali laboratorium (§4.2 docs/maps/run3.md).
 */
export const LAB_TEXTURES = {
  // --- Szyldy i tablice (public/assets/textures/signs/) ---
  lab_restricted_omega: 'lab_restricted_omega',
  lab_sector_x51: 'lab_sector_x51',
  lab_chimera_incubator: 'lab_chimera_incubator',
  lab_black_archive: 'lab_black_archive',
  lab_xenobio_lab: 'lab_xenobio_lab',
  lab_prototype_armory: 'lab_prototype_armory',
  lab_decon_lockers: 'lab_decon_lockers',
  lab_data_vault: 'lab_data_vault',
  lab_checkpoint: 'lab_checkpoint',
  lab_humanoid_tests: 'lab_humanoid_tests',
  lab_ground_floor: 'lab_ground_floor',
  lab_basement_floor: 'lab_basement_floor',

  // --- Easter Eggi i plakaty (public/assets/textures/decals/) ---
  poster_we_are_not_alone: 'poster_we_are_not_alone',
  plaque_evil_corp: 'plaque_evil_corp',
  note_object_07: 'note_object_07',
  board_resonance_profit: 'board_resonance_profit',
  sticky_code_0451: 'sticky_code_0451',
  note_intern_locker13: 'note_intern_locker13',
  cocoon_04_empty_hand: 'cocoon_04_empty_hand',

  // --- Notatki i oznakowanie BHP (public/assets/textures/decals/) ---
  lab_redacted_papers: 'lab_redacted_papers',
  lab_biohazard_warning: 'lab_biohazard_warning',
  lab_clearance_line: 'lab_clearance_line',
};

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
  opacity = 0.78,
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

/**
 * 16 punktów spawnu wrogów (§5.1 docs/maps/run3.md):
 * - 7 na Parterze (`y = 0.0 m`: P1..P5),
 * - 3 na Pomostach Piwnicy (`y = -1.6 m`: B1),
 * - 6 na Posadzce Piwnicy (`y = -5.2 m`: B1..B3).
 */
export const SPAWNS = [
  // Parter (7)
  [-13.5, 0, 15.5], // 1: P1, za ścianą od strony wejścia
  [-15, 0, 10], // 2: P2 Czarne Archiwum — południe
  [-21, 0, 4], // 3: P2 Czarne Archiwum — przy oknie B1
  [11.5, 0, 17], // 4: P3, za ścianą od strony wejścia
  [21, 0, 10], // 5: P4 Zbrojownia Prototypów — wschód
  [15, 0, 3], // 6: P4 Zbrojownia Prototypów — północ
  [-8.5, 0, 10.5], // 7: P5, za zachodnim filarem
  // Pomosty B1 (3)
  [-18.5, -1.6, -16], // 8: B1 Pomost Obserwacyjny Zachodni
  [18.5, -1.6, -16], // 9: B1 Pomost Obserwacyjny Wschodni
  [0, -1.6, -22], // 10: B1 Mostek Centralny nad salą kokonów
  // Posadzka Piwnicy (6)
  [0, -5.2, -15], // 11: B1 Aleja środkowa między kokonami S
  [-26, -5.2, -18], // 12: B2 Szatnia Dekontaminacyjna
  [26, -5.2, -18], // 13: B3 Zaplecze Serwerowe „Krypta”
  [-10, -5.2, -28], // 14: B1 Gniazdo Kokonów NW
  [10, -5.2, -28], // 15: B1 Gniazdo Kokonów NE
  [0, -5.2, -39], // 16: B1 Strefa Ewakuacji przed exit
];

/** Skrzynie zniszczalne `crate` i dynamiczne `crate_small` (do Chwytu Rezonansem) na wszystkich poziomach. */
function crates(k, p) {
  // Ograniczona, celowa pula skrzyń interaktywnych obok ciemnych osłon (bez białych pudeł na osi 01-spawn!).
  const big = [
    // Parter: P1, P2, P3, P4 (przy stanowiskach bocznych)
    [-12.2, Y_PARTER, 22.8],
    [18.0, Y_PARTER, 25.0],
    // Piwnica B1..B3 (pod ścianami, poza osiami przejść)
    [-19.0, Y_BASEMENT, -8.0],
    [19.0, Y_BASEMENT, -8.0],
    [30.3, Y_BASEMENT, -24.2], // B3: częściowo zasłania tabliczkę EE-2 EVIL CORP w narożniku NE
  ];
  for (const [x, y, z] of big) {
    p.reserve(R(x - 0.5, x + 0.5, z - 0.5, z + 0.5), y);
    k.arena.block({
      position: vec(x, y + 0.5, z),
      size: vec(1, 1, 1),
      material: 'container_graphite',
      model: 'crate',
    });
  }

  const small = [
    // Parter
    [-16.8, Y_PARTER, 23.5],
    [16.8, Y_PARTER, 25.0],
    // Pomosty B1 (przy murze zewnętrznym, >= 2.1 m wolnego przejścia)
    [-19.5, Y_CATWALK, -12.7],
    [19.5, Y_CATWALK, -12.7],
    // Piwnica B1..B3
    [-19.3, Y_BASEMENT, -6.0],
    [19.3, Y_BASEMENT, -6.0],
    [-23.0, Y_BASEMENT, -13.5],
  ];
  for (const [x, y, z] of small) {
    p.reserve(R(x - 0.25, x + 0.25, z - 0.25, z + 0.25), y);
    k.arena.block({
      position: vec(x, y + 0.25, z),
      size: vec(0.5, 0.5, 0.5),
      material: 'container_graphite',
      model: 'crate_small',
    });
  }
}

/** 4 zagrożenia środowiskowe (§5.2 docs/maps/run3.md) na Parterze i w Piwnicy. */
function hazards(k, p) {
  k.hazards.push(
    // 1. Bramka laserowa w P4 Zbrojowni Prototypów (y = 0.0 m)
    {
      kind: 'laser_gate',
      id: 'prototype-test-beam',
      from: vec(12.5, 0.85, 7.0),
      to: vec(16.2, 0.85, 7.0),
      cycle: { onS: 2.5, offS: 1.8 },
    },
    // 2. Przeciążone ogniwo plazmowe w P4 Zbrojowni Prototypów (y = 0.0 m)
    {
      kind: 'explosive_barrel',
      id: 'armory-plasma-cell',
      position: vec(23.5, 0.0, 3.0),
    },
    // 3. Rozlany elektrolit pod napięciem z pękniętego Kokonu 04 w B1 (spód na y = -5.2 m)
    {
      kind: 'electric_field',
      id: 'breached-cocoon-electrolyte',
      position: vec(-4.5, -4.2, -18.5),
      size: vec(3.0, 2.0, 3.6),
      cycle: { onS: 3.0, offS: 2.2 },
    },
    // 4. Zbiornik kriogeniczny przy północnym doku ewakuacyjnym w B1 (y = -5.2 m)
    {
      kind: 'explosive_barrel',
      id: 'cryo-tank-north',
      position: vec(4.5, -5.2, -37.5),
    },
  );
  p.reserve(R(23.0, 24.0, 2.5, 3.5), Y_PARTER);
  p.reserve(R(4.0, 5.0, -38.0, -37.0), Y_BASEMENT);
  // Słupki wyładowań i efekt iskier przy rozlanym elektrolicie Kokonu 04.
  for (const x of [-5.8, -3.2]) {
    p.reserve(R(x - 0.2, x + 0.2, -18.7, -18.3), Y_BASEMENT);
    box(k, x, Y_BASEMENT + 0.6, -18.5, 0.22, 1.2, 0.22, 'machine', {
      walkable: false,
    });
    box(k, x, Y_BASEMENT + 1.26, -18.5, 0.26, 0.12, 0.26, 'neon_violet', {
      walkable: false,
    });
  }
  k.fx('sparks', -4.5, Y_BASEMENT + 0.8, -18.5, 1.3);
  k.fx('sparks', 12.5, 0.85, 7.0, 0.9);
  mark(
    k,
    'floor_hazard',
    14.35,
    Y_PARTER + 0.01,
    7.0,
    4.2,
    0.8,
    0,
    C.amber,
    0.75,
  );
  mark(
    k,
    'puddle2',
    -4.5,
    Y_BASEMENT + 0.004,
    -18.5,
    3.6,
    4.0,
    0.2,
    C.green,
    0.7,
  );
  mark(
    k,
    LAB_TEXTURES.lab_biohazard_warning,
    -4.5,
    Y_BASEMENT + 0.02,
    -18.5,
    3.2,
    3.6,
    0,
    C.amber,
    0.65,
  );
}

/**
 * 8 Easter Eggów (§3.5 i §4.2 docs/maps/run3.md) oraz oznakowanie poziome i ścienne.
 * Wszystkie decale ścienne przylegają bezpośrednio do płaszczyzn bloków ścian (`gap <= 0.05 m`).
 */
function easterEggsAndDecals(k) {
  // EE-1 (P2, ściana zachodnia X = -25.8 przy biurku analityka): plakat UFO „WE ARE NOT ALONE”
  mark(
    k,
    LAB_TEXTURES.poster_we_are_not_alone,
    -25.78,
    1.85,
    11.0,
    1.2,
    1.8,
    Q,
    C.green,
    0.92,
    'wall',
  );
  // EE-2 (B3, północno-wschodni narożnik X = +31.78, Z = -24.6 za szafą serwerową):
  // zakurzona tabliczka „HEADQUARTERS OF EVIL CORP”
  mark(
    k,
    LAB_TEXTURES.plaque_evil_corp,
    31.78,
    Y_BASEMENT + 0.95,
    -24.6,
    1.5,
    0.75,
    -Q,
    C.amber,
    0.88,
    'wall',
  );
  // EE-3 (P3, na pierwszym stole z wirówkami i na posadzce obok): „OBIEKT NR 7 — NIE KAWIĆ PO PÓŁNOCY”
  mark(
    k,
    LAB_TEXTURES.note_object_07,
    15.2,
    Y_PARTER + 0.015,
    19.2,
    1.1,
    1.1,
    0,
    C.amber,
    0.9,
    'floor',
  );
  // EE-4: kubek „NAJLEPSZY LABORANT ROKU (POZOSTALI ZAGINĘLI)” jest wbudowany w model
  // `lab_mainframe_console` (materiał UV `mat_label_lab_mug`) na (0, 0, 9.5) + rozsypane akta obok.
  mark(
    k,
    LAB_TEXTURES.lab_redacted_papers,
    1.2,
    Y_PARTER + 0.016,
    10.4,
    1.2,
    1.2,
    0.3,
    C.warm,
    0.85,
    'floor',
  );
  // EE-5 (P2, tablica suchościeralna na ścianie zachodniej X = -25.73, Z = 3.2):
  // schemat „SKĄD SIĘ BIORĄ REZONANCI? -> ??? -> ZYSK KWARTALNY”
  mark(
    k,
    LAB_TEXTURES.board_resonance_profit,
    -25.72,
    1.65,
    3.2,
    1.8,
    1.15,
    Q,
    C.amber,
    0.92,
    'wall',
  );
  // EE-6 (P4, przy terminalu wejściowym X = 10.22, Z = 10.8, na pełnym segmencie ściany Z ∈ [9, 19]):
  // żółta karteczka „KOD: 0451”
  mark(
    k,
    LAB_TEXTURES.sticky_code_0451,
    10.22,
    1.35,
    11.6,
    0.55,
    0.55,
    Q,
    C.amber,
    0.95,
    'wall',
  );
  // EE-7 (B2, Szafka nr 13 przy ścianie zachodniej X = -31.78, Z = -18.0):
  // dziennik stażysty Kowalskiego o szeptach z kokonu nr 9
  mark(
    k,
    LAB_TEXTURES.note_intern_locker13,
    -31.78,
    Y_BASEMENT + 1.45,
    -18.0,
    0.95,
    0.95,
    Q,
    C.warm,
    0.9,
    'wall',
  );
  // EE-8 (B1, przy rozbitym Kokonie K-04 na (-7.5, -5.2, -18.5)):
  // tabliczka „ZBIORNIK 04 — STAN: PUSTY (SPRAWDZIĆ WENTYLACJĘ)” + mokre ślady stóp ku kratce wentylacyjnej!
  mark(
    k,
    LAB_TEXTURES.cocoon_04_empty_hand,
    -7.5,
    Y_BASEMENT + 0.015,
    -20.1,
    1.5,
    1.5,
    0,
    C.green,
    0.92,
    'floor',
  );
  mark(
    k,
    'mall_wet_footprints',
    -7.5,
    Y_BASEMENT + 0.018,
    -20.6,
    1.1,
    2.2,
    PI,
    C.green,
    0.85,
    'floor',
  );

  // Porozrzucane zaczernione akta ŚCIŚLE TAJNE w P2, P3, P5.
  for (const [x, z, yaw] of [
    [-19.8, 7.2, 0.4],
    [-16.2, 6.5, -0.5],
    [-21.5, 9.2, 0.2],
    [18.0, 21.0, -0.3],
    [-1.4, 8.6, 0.15],
  ]) {
    mark(
      k,
      LAB_TEXTURES.lab_redacted_papers,
      x,
      Y_PARTER + 0.016,
      z,
      1.3,
      1.3,
      yaw,
      C.warm,
      0.8,
      'floor',
    );
  }

  // Oznakowanie stref BIO-HAZARD i linii korytarzy komunikacyjnych na Parterze i w Piwnicy.
  for (const [x, y, z] of [
    [-18.0, Y_PARTER, 23.0],
    [18.0, Y_PARTER, 19.0],
    [-10.0, Y_BASEMENT, -11.5],
    [10.0, Y_BASEMENT, -11.5],
    [-10.0, Y_BASEMENT, -33.0],
    [10.0, Y_BASEMENT, -33.0],
  ]) {
    mark(
      k,
      LAB_TEXTURES.lab_biohazard_warning,
      x,
      y + 0.012,
      z,
      2.6,
      1.4,
      0,
      C.amber,
      0.75,
      'floor',
    );
  }

  // Linie prowadzące z Centralnego Holu P5 przez rampy do Sali Testów B1 i śluzy EXIT.
  for (const x of [-4.6, 4.6]) {
    // Odcinek 16.75–19.9 zasłania lada ochrony, a -18 przecina kałuża z kokonu 04.
    for (const [z, w] of [
      [4.0, 6.5],
      [12.0, 6.5],
      [21.6, 3.3],
    ])
      mark(
        k,
        LAB_TEXTURES.lab_clearance_line,
        x,
        Y_PARTER + 0.01,
        z,
        w,
        0.42,
        Q,
        C.amber,
        0.85,
      );
    for (const z of x < 0 ? [-28.0, -37.0] : [-18.0, -28.0, -37.0])
      mark(
        k,
        LAB_TEXTURES.lab_clearance_line,
        x,
        Y_BASEMENT + 0.01,
        z,
        6.5,
        0.42,
        Q,
        C.green,
        0.8,
      );
  }
  // Pasy ostrzegawcze i strefy autoryzacji na posadzce Centralnego Holu P5 oraz Galerii B1.
  for (const [z, w, h, tint] of [
    [22.5, 9.6, 0.45, C.warm],
    [14.5, 9.6, 0.45, C.warm],
    [0.6, 13.4, 0.6, C.warm],
  ])
    mark(k, 'floor_hazard', 0, Y_PARTER + 0.006, z, w, h, 0, tint, 0.72);
  for (const sx of [-1, 1]) {
    mark(
      k,
      'floor_stop',
      sx * 4.6,
      Y_PARTER + 0.012,
      1.2,
      3.2,
      0.8,
      PI,
      C.amber,
      0.82,
    );
    mark(
      k,
      LAB_TEXTURES.lab_clearance_line,
      sx * 12.5,
      Y_CATWALK + 0.01,
      -4.8,
      9.0,
      0.4,
      0,
      C.amber,
      0.85,
    );
    mark(
      k,
      'floor_hazard',
      sx * 4.6,
      Y_CATWALK + 0.011,
      -6.1,
      3.2,
      0.75,
      0,
      C.amber,
      0.8,
    );
    mark(
      k,
      'floor_arrow',
      sx * 7.5,
      Y_PARTER + 0.01,
      21.0,
      1.4,
      1.5,
      sx < 0 ? Q : -Q,
      C.amber,
      0.55,
    );
    mark(
      k,
      'floor_arrow',
      sx * 7.5,
      Y_PARTER + 0.01,
      7.0,
      1.4,
      1.5,
      sx < 0 ? Q : -Q,
      C.blue,
      0.55,
    );
  }
  for (const z of [23.8, 16.2, 12.2, 6.2, 2.8])
    mark(k, 'floor_arrow', 0, Y_PARTER + 0.01, z, 1.5, 1.7, PI, C.blue, 0.6);
  for (const z of [-11.5, -21.0, -30.5, -40.5])
    mark(
      k,
      'floor_arrow',
      0,
      Y_BASEMENT + 0.01,
      z,
      1.6,
      1.8,
      PI,
      C.green,
      0.58,
    );
  mark(
    k,
    'mall_exit_stencil',
    0,
    Y_BASEMENT + 0.012,
    -42.4,
    2.2,
    2.2,
    0,
    C.warm,
    0.85,
  );
}

/** Szyldy neonowe (`kind: "neon"`, zero stożków `holo` w osiach widoku!) nad portalami 8 pomieszczeń. */
function signage(k) {
  const neon = (texture, x, y, z, w, h, yaw, tint, flicker = 0) => {
    const width = Math.min(w, h * 2);
    k.neon(texture, x, y, z, width, width / 2, yaw, tint, flicker);
  };
  // Stalowe kasetony mają pełny tył. Dwie linki podtrzymują kaseton pod stropem B1.
  const suspend = (x, y, z, w, h) => {
    box(k, x, y, z + 0.04, w + 0.08, h + 0.08, 0.08, 'trim', {
      walkable: false,
    });
    for (const side of [-1, 1]) {
      const px = x + side * w * 0.36;
      const bottom = y + h * 0.4;
      box(
        k,
        px,
        (bottom + Y_B1_CEIL) / 2,
        z + 0.04,
        0.035,
        Y_B1_CEIL - bottom,
        0.035,
        'metal',
        { walkable: false },
      );
      box(k, px, Y_B1_CEIL - 0.025, z + 0.04, 0.2, 0.05, 0.2, 'metal', {
        walkable: false,
      });
    }
  };
  // P5 Centralny Hol: nad wejściem głównym, nad szybem windy i przed zejściem do B1.
  neon(LAB_TEXTURES.lab_sector_x51, 0, 4.3, 27.75, 3.6, 1.2, PI, C.blue, 0);
  neon(
    LAB_TEXTURES.lab_restricted_omega,
    0,
    5.2,
    0.25,
    3.8,
    1.1,
    0,
    C.amber,
    0.15,
  );
  // Nad stalowymi ościeżnicami w pełnym odcinku ściany.
  neon(LAB_TEXTURES.lab_checkpoint, -9.79, 4.27, 21.0, 2.8, 0.9, Q, C.amber, 0);
  neon(
    LAB_TEXTURES.lab_black_archive,
    -9.79,
    4.27,
    7.0,
    2.8,
    0.9,
    Q,
    C.amber,
    0,
  );
  neon(
    LAB_TEXTURES.lab_xenobio_lab,
    9.79,
    4.27,
    21.0,
    2.8,
    0.9,
    -Q,
    C.green,
    0,
  );
  neon(
    LAB_TEXTURES.lab_prototype_armory,
    9.79,
    4.27,
    7.0,
    2.8,
    0.9,
    -Q,
    C.violet,
    0,
  );
  // Wewnątrz P1..P4 nad grodziami między skrzydłami (Z = 14).
  neon(
    LAB_TEXTURES.lab_black_archive,
    -18.0,
    4.24,
    14.21,
    2.6,
    0.85,
    0,
    C.warm,
    0,
  );
  neon(
    LAB_TEXTURES.lab_prototype_armory,
    18.0,
    4.24,
    14.21,
    2.6,
    0.85,
    0,
    C.violet,
    0,
  );
  // B1 Wielka Sala Testów Humanoidalnych: główny szyld Projektu Chimera, bramy B2/B3 oraz portal EXIT.
  neon(
    LAB_TEXTURES.lab_chimera_incubator,
    0,
    2.4,
    -3.65,
    4.0,
    1.2,
    PI,
    C.green,
    0,
  );
  suspend(0, 2.4, -3.65, 2.4, 1.2);
  neon(
    LAB_TEXTURES.lab_ground_floor,
    -8.2,
    2.2,
    -0.25,
    2.8,
    0.9,
    PI,
    C.blue,
    0,
  );
  neon(LAB_TEXTURES.lab_ground_floor, 8.2, 2.2, -0.25, 2.8, 0.9, PI, C.blue, 0);
  neon(
    LAB_TEXTURES.lab_basement_floor,
    -19.75,
    -0.3,
    -39.8,
    1.6,
    0.8,
    Q,
    C.warm,
  );
  neon(
    LAB_TEXTURES.lab_basement_floor,
    19.75,
    -0.3,
    -39.8,
    1.6,
    0.8,
    -Q,
    C.warm,
  );
  neon(LAB_TEXTURES.lab_humanoid_tests, 8.2, 3.48, -0.21, 2.8, 1.4, PI, C.warm);
  // Lico zachodniego muru B1 przy północnej rampie (prawa strona corner-nw).
  mark(
    k,
    LAB_TEXTURES.lab_clearance_line,
    -19.79,
    -0.15,
    -36.04,
    1.3,
    0.65,
    Q,
    C.warm,
    0.95,
    'wall',
  );
  // Oznaczenia sektorów (numery gniazd kokonów) na ścianach bocznych B1 oraz na Mostku Centralnym.
  for (const [x, z, yaw, tint] of [
    [-19.75, -16, Q, C.green],
    [19.75, -16, -Q, C.blue],
    [-19.75, -28, Q, C.green],
    [19.75, -28, -Q, C.blue],
  ])
    neon(LAB_TEXTURES.lab_chimera_incubator, x, 0.2, z, 2.8, 0.9, yaw, tint, 0);
  for (const sx of [-1, 1]) {
    for (const z of [-20.5, -23.5])
      box(k, sx * 9.5, Y_CATWALK - 0.36, z, 1.5, 0.76, 0.12, 'trim', {
        walkable: false,
      });
    neon(
      LAB_TEXTURES.lab_restricted_omega,
      sx * 9.5,
      Y_CATWALK - 0.36,
      -20.43,
      2.4,
      0.7,
      0,
      C.amber,
      0,
    );
    neon(
      LAB_TEXTURES.lab_chimera_incubator,
      sx * 9.5,
      Y_CATWALK - 0.36,
      -23.57,
      2.4,
      0.7,
      PI,
      sx < 0 ? C.green : C.blue,
      0,
    );
  }
  neon(
    LAB_TEXTURES.lab_decon_lockers,
    -19.75,
    Y_CATWALK + 0.65,
    -14.0,
    2.4,
    0.75,
    Q,
    C.green,
    0,
  );
  neon(
    LAB_TEXTURES.lab_decon_lockers,
    -19.75,
    Y_CATWALK + 0.65,
    -22.0,
    2.4,
    0.75,
    Q,
    C.amber,
    0,
  );
  neon(
    LAB_TEXTURES.lab_data_vault,
    19.75,
    Y_CATWALK + 0.65,
    -14.0,
    2.4,
    0.75,
    -Q,
    C.blue,
    0,
  );
  neon(
    LAB_TEXTURES.lab_data_vault,
    19.75,
    Y_CATWALK + 0.65,
    -22.0,
    2.4,
    0.75,
    -Q,
    C.violet,
    0,
  );
  // Portal wyjścia ewakuacyjnego EXIT na północnej ścianie B1 (Z = -43.75).
  k.neon('arrow', 0, Y_BASEMENT + 4.36, -43.79, 2.8, 1.0, 0, C.green, 0);
  box(k, 0, Y_BASEMENT + 3.75, -43.65, 4.6, 0.12, 0.1, 'neon_green', {
    walkable: false,
  });
}

/**
 * Światła punktowe przy dyfuzorach, bez stożków wolumetrycznych.
 */
function lights(k) {
  const strip = (
    x,
    mountY,
    z,
    tint,
    intensity,
    range,
    options,
    mounted = false,
    drop = 0.45,
  ) => {
    if (!mounted) ceilingStrip(k, x, mountY, z);
    k.light(x, mountY - drop, z, tint, intensity, range, options);
  };
  // --- PARTER I SZYB WINDY ---
  // P5 Centralny Hol (3)
  strip(0, H_HALL, 18.5, C.warm, 30, 15, { floorY: Y_PARTER }, true, 2.7);
  strip(0, 6.06, 11, C.blue, 28, 15, { floorY: Y_PARTER }, true, 2.4);
  strip(2.42, Y_B1_CEIL, -5.25, C.amber, 26, 13, {
    floorY: Y_CATWALK,
    groundGlow: false,
    flicker: { pattern: 'pulse', periodS: 2.2 },
  });
  // Skrzydła: lampy pod kasetonami, 1,5 m poniżej stropu, żeby nie paliły plam na suficie.
  const wing = (x, z, tint, intensity, range, options) =>
    k.light(x, 3.25, z, tint, intensity, range, {
      floorY: Y_PARTER,
      groundGlow: false,
      ...options,
    });
  for (const [x, z, tint, intensity] of [
    // P1 Kordon Zero, P2 Czarne Archiwum
    [-19.9, 21, C.warm, 24],
    [-12.3, 21, C.amber, 18],
    [-19.9, 7, C.amber, 22],
    [-12.3, 11.4, C.green, 13],
    // P3 Biochemia, P4 Zbrojownia
    [16.1, 21, C.warm, 24],
    [23.7, 21, C.green, 18],
    [12.3, 7, C.warm, 17],
    [23.7, 7, C.warm, 17],
  ])
    wing(x, z, tint, intensity, 12);
  // Fiolet klatki Faradaya świeci spod cewki.
  box(k, 18, 3.26, 7, 0.5, 0.05, 0.5, 'neon_violet', { walkable: false });
  k.light(18, 3.2, 7, C.violet, 26, 10, {
    floorY: Y_PARTER,
    groundGlow: false,
    flicker: { pattern: 'buzz', strength: 0.25 },
  });

  // --- PIWNICA ---
  // Wskaźnik na poprzecznej belce kolektora, tuż przed świecącym licem.
  const cocoonLight = { floorY: Y_BASEMENT, groundGlow: false };
  for (const z of [-13.75, -25.75]) {
    k.light(-10, 3.81, z, C.green, 28, 16, cocoonLight);
    k.light(10, 3.81, z, C.amber, 28, 16, cocoonLight);
  }
  // Słabe lampy przy ścianach bocznych: podświetlają strop i boczne aleje B1 (bez przepaleń).
  for (const z of [-8, -18, -28, -32]) {
    const options = { floorY: Y_CATWALK, groundGlow: false };
    strip(-18, Y_B1_CEIL, z, C.warm, 9, 10, options);
    strip(18, Y_B1_CEIL, z, C.amber, 9, 10, options);
  }
  // Pod pomostami: słabe światło robocze i oświetlenie ślepych końców pod południowym murem.
  for (const z of [-3, -11, -21, -31]) {
    strip(-18, Y_CATWALK - 0.4, z, C.green, 6, 7, {
      floorY: Y_BASEMENT,
      groundGlow: false,
    });
    strip(18, Y_CATWALK - 0.4, z, C.amber, 6, 7, {
      floorY: Y_BASEMENT,
      groundGlow: false,
    });
  }
  for (const x of [-12, -7.5, 7.5, 12])
    strip(x, Y_CATWALK - 0.4, -2.2, C.warm, 7, 8, {
      floorY: Y_BASEMENT,
      groundGlow: false,
    });
  // 1 źródło nad Mostkiem Centralnym
  strip(0, 4.02, -22.0, C.amber, 22, 14, {
    floorY: Y_CATWALK,
    groundGlow: false,
  });
  // 1 źródło nad spocznikiem pośrednim ramp
  strip(0, Y_B1_CEIL, -5.15, C.warm, 24, 13, {
    floorY: Y_CATWALK,
    groundGlow: false,
  });
  // Niski sygnalizator na posadzce obok rozlanego elektrolitu Kokonu 04.
  box(k, -4.5, Y_BASEMENT + 0.12, -18.5, 0.34, 0.24, 0.24, 'machine', {
    walkable: false,
  });
  box(k, -4.5, Y_BASEMENT + 0.27, -18.5, 0.28, 0.06, 0.18, 'neon_violet', {
    walkable: false,
  });
  k.light(-4.5, Y_BASEMENT + 0.34, -18.5, C.violet, 20, 9, {
    floorY: Y_BASEMENT,
    groundGlow: false,
    flicker: { pattern: 'buzz', strength: 0.35 },
  });
  // Reflektor na wrak X-51 od strony wyjścia.
  strip(
    0,
    Y_B1_CEIL,
    -32.2,
    C.warm,
    30,
    11,
    {
      floorY: Y_BASEMENT,
      groundGlow: false,
      priority: 2,
    },
    false,
    1.3,
  );
  // 1 zielony portal nad śluzą wyjściową exit
  strip(0, Y_B1_CEIL, -42, C.green, 34, 15, { floorY: Y_BASEMENT });

  // B2 Szatnia Dekontaminacyjna (2)
  strip(
    -26,
    Y_B23_CEIL,
    -18.0,
    C.warm,
    28,
    13,
    { floorY: Y_BASEMENT },
    false,
    1.3,
  );
  strip(
    -26,
    Y_B23_CEIL,
    -24.0,
    C.green,
    18,
    9,
    { floorY: Y_BASEMENT },
    false,
    1.3,
  );

  // B3 Zaplecze Serwerowe (2)
  strip(
    26,
    Y_B23_CEIL,
    -14.5,
    C.amber,
    20,
    11,
    {
      floorY: Y_BASEMENT,
      groundGlow: false,
    },
    false,
    1.3,
  );
  strip(
    26,
    Y_B23_CEIL,
    -21.5,
    C.violet,
    20,
    11,
    {
      floorY: Y_BASEMENT,
      groundGlow: false,
    },
    false,
    1.3,
  );
  strip(
    29,
    Y_B23_CEIL,
    -12.1,
    C.warm,
    7,
    7,
    {
      floorY: Y_BASEMENT,
      groundGlow: false,
    },
    false,
    1.3,
  );
}

/** Wrak obiektu X-51 na dźwigu, przeciążenie klatki anomalii i awaryjna dekontaminacja. */
export function mechanisms() {
  const at = (look, x, y, z, yaw) => ({
    kind: 'switch',
    look,
    position: vec(x, y, z),
    yaw,
  });
  return [
    {
      id: 'x51-craft-drop',
      prompt: 'dropLoad',
      mode: 'once',
      triggers: [
        at('lever', CRANE_POST.x, Y_CATWALK + 1.2, CRANE_POST.z - 0.1, PI),
        // Zwolnienie zaczepu z dołu: trafienie w blok hakowy nad wrakiem.
        {
          kind: 'target',
          position: vec(0, 3.55, CRAFT_Z),
          size: vec(0.9, 0.7, 0.9),
          health: 20,
        },
      ],
      effects: [
        {
          kind: 'mover',
          motion: 'drop',
          from: vec(0, 1.35, CRAFT_Z),
          to: vec(0, Y_BASEMENT + 1.05, CRAFT_Z),
          size: vec(4, 2.1, 4),
          model: 'lab_x51_craft',
          ropeTopY: Y_B1_CEIL,
          shockM: 2.5,
        },
      ],
    },
    {
      id: 'anomaly-overload',
      prompt: 'anomaly',
      mode: 'repeat',
      cooldownS: 22,
      triggers: [at('breaker', 10.2, 1.35, 12.9, Q)],
      effects: [
        {
          kind: 'zone',
          element: 'electric',
          position: vec(18, 1.4, 7),
          size: vec(8, 2.8, 8),
          durationS: 4,
        },
      ],
    },
    {
      id: 'decon-purge',
      prompt: 'steam',
      mode: 'repeat',
      cooldownS: 22,
      triggers: [
        at('valve', -19.8, Y_BASEMENT + 1.3, -18, Q),
        at('valve', -28.2, Y_BASEMENT + 1.3, -25.8, 0),
      ],
      effects: [
        {
          kind: 'zone',
          element: 'steam',
          position: vec(-26, Y_BASEMENT + 1.4, -18),
          size: vec(11.2, 2.8, 13),
          durationS: 5,
        },
      ],
    },
  ];
}

/** Słupek dźwigu na Mostku Centralnym i blok hakowy pod stropem. */
function crane(k, p) {
  const { x, z } = CRANE_POST;
  p.reserve(R(x - 0.3, x + 0.3, z - 0.15, z + 0.15), Y_CATWALK);
  box(k, x, Y_CATWALK + 0.8, z, 0.5, 1.6, 0.2, 'machine', { walkable: false });
  box(k, x, Y_CATWALK + 1.63, z, 0.56, 0.06, 0.26, 'neon_amber', {
    walkable: false,
  });
  // Wózek dźwigu przy dźwigarze i obrys strefy zrzutu.
  box(k, 0, 4.1, CRAFT_Z, 1.5, 0.6, 1.1, 'hivis', {
    ceiling: true,
    walkable: false,
  });
  box(k, 0, 3.55, CRAFT_Z, 0.8, 0.5, 0.6, 'machine', {
    ceiling: true,
    walkable: false,
  });
  mark(
    k,
    'floor_hazard',
    0,
    Y_BASEMENT + 0.012,
    CRAFT_Z + 2.3,
    4.6,
    0.5,
    0,
    C.amber,
    0.8,
  );
  mark(
    k,
    'floor_hazard',
    0,
    Y_BASEMENT + 0.012,
    CRAFT_Z - 2.3,
    4.6,
    0.5,
    0,
    C.amber,
    0.8,
  );
}

/** Detal i światło ślepych ścian: południowy mur B1 pod parterem, drzwi serwisowe i obramienia wejść. */
function deadEnds(k) {
  const neon = (texture, x, y, z, w, h, yaw, tint) =>
    k.neon(texture, x, y, z, w, h, yaw, tint, 0);
  // Południowy mur B1 (Z = 0, lico Z = -0.2) pod spocznikiem i pomostami.
  for (const x of [-17, -9.5, 9.5, 17])
    deco(k, 'city_door', x, Y_BASEMENT, -0.22, PI);
  for (const sx of [-1, 1]) {
    box(
      k,
      sx * 13.2,
      Y_BASEMENT + 2.2,
      -0.24,
      5.2,
      0.1,
      0.08,
      sx < 0 ? 'neon_green' : 'neon_amber',
      { walkable: false },
    );
    neon(
      LAB_TEXTURES.lab_restricted_omega,
      sx * 13.2,
      Y_BASEMENT + 1.6,
      -0.25,
      2.2,
      0.7,
      PI,
      C.amber,
    );
    deco(k, 'wh_wall_terminal', sx * 6.5, Y_BASEMENT + 1.2, -0.22, PI);
  }
  // Serwerownia B3: ściana południowa (Z = -10) i szyld nad wejściem.
  deco(k, 'city_door', 29.0, Y_BASEMENT, -10.22, PI);
  box(k, 26.0, Y_BASEMENT + 3.0, -10.24, 5.0, 0.1, 0.08, 'neon_violet', {
    walkable: false,
  });
  // Szatnia B2: ściana północna ma już prysznice; ściana południowa dostaje drzwi i pasek.
  deco(k, 'city_door', -30.0, Y_BASEMENT, -10.22, PI);
  // Obramienia drzwi wejścia (Z = 28) i wyjścia (Z = -44): pionowe listwy i nadproże.
  for (const [z, yb] of [
    [27.7, Y_PARTER],
    [-43.61, Y_BASEMENT],
  ])
    for (const sx of [-1, 1]) {
      box(k, sx * 2.3, yb + 1.7, z, 0.12, 3.4, 0.12, 'neon_amber', {
        walkable: false,
      });
    }
  box(k, 0, Y_PARTER + 3.45, 27.7, 4.7, 0.12, 0.12, 'neon_amber', {
    walkable: false,
  });
}

/** Dół rampy B1 w narożniku (18; −43): kolektor, instalacja, znak piętra i własna lampa. */
function rampFoot(k) {
  const y = Y_BASEMENT;
  const still = { walkable: false };
  box(k, 17.8, y + 0.7, -43.77, 4.1, 1.4, 0.06, 'machine', still);
  box(k, 17.8, y + 1.43, -43.76, 4.1, 0.07, 0.1, 'hivis', still);
  box(k, 19.77, y + 0.7, -42.9, 0.06, 1.4, 1.7, 'machine', still);
  box(k, 19.76, y + 1.43, -42.9, 0.1, 0.07, 1.7, 'hivis', still);
  deco(k, 'brk_pipe_wall', 17.8, y + 2.7, -43.8, 0);
  wallPanel(k, 'kz_hose_reel', 16.6, y + 0.9, -43.74, 0);
  deco(k, 'wh_wall_terminal', 18.2, y + 1.05, -43.74, 0);
  deco(k, 'fus_junction_box', 19.2, y, -43.3, 0, 0.7);
  box(k, 19.2, y + 0.4, -43.3, 1.1, 0.8, 0.6, 'metal', {
    visible: false,
    walkable: false,
  });
  // Lampa na dwóch linkach, 1,9 m od ściany.
  ceilingStrip(k, 17.8, y + 4.2, -42.1);
  for (const x of [17.3, 18.3])
    for (const h of [-0.1, 1.7, 3.5])
      box(k, x, h, -42.1, 0.03, 1.8, 0.03, 'metal', still);
  box(k, 17.8, y + 2.55, -43.72, 1.6, 0.12, 0.14, 'light_panel', still);
  k.light(17.8, y + 2.9, -42.1, C.warm, 15, 7.5, {
    floorY: y,
    groundGlow: false,
    priority: 1.5,
    visibleFrom: { x0: 8, x1: 20, z0: -44, z1: -30 },
  });
}

/** Szatnia B2: światło nad drzwiami 07, żeby granatowy kafel nie ginął w czerni. */
function lockerCorner(k) {
  k.light(-29, Y_BASEMENT + 2.9, -13.7, C.warm, 13, 7, {
    floorY: Y_BASEMENT,
    groundGlow: false,
    visibleFrom: { x0: -32, x1: -20, z0: -20, z1: -10 },
  });
}

export function dress(k, placer) {
  deadEnds(k);
  rampFoot(k);
  lockerCorner(k);
  crates(k, placer);
  hazards(k, placer);
  crane(k, placer);
  easterEggsAndDecals(k);
  signage(k);
  lights(k);
  // Cały kompleks podziemny jest osłonięty przed opadami.
  k.rainShelters.push({
    position: vec(0, 0.5, -8),
    size: vec(68, 16, 76),
  });
  k.arena.roomMeta({ weatherFloorY: 8.0 });
  void deco;
  void H_HALL;
  void H_WING;
  void Y_B1_CEIL;
  void Y_B23_CEIL;
}
