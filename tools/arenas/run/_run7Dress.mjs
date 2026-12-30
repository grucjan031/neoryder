// Oprawa wizualna Rezydencji Pułkownika Kurogane Arms — Willa Kuroyama (run7):
// tekstury, Tablica Śledcza „Iskra”, 12 Easter Eggów, 5 zagrożeń środowiskowych,
// szyldy, oświetlenie i 20 punktów spawnu na 3 kondygnacjach.
import { Box3, Euler, Matrix4, Ray, Vector3 } from 'three';
import { dressWalls, obstacles, wallArt } from './_mapWallKit.mjs';
import {
  COLOR,
  PI,
  Q,
  R,
  ROOMS,
  Y_B,
  Y_L0,
  Y_L1,
  Y_POOL,
  box,
  ceilingCovePanel,
  vec,
} from './_run7Kit.mjs';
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
 * 20 punktów spawnu wrogów (§5.1 docs/maps/run7.md):
 * - 10 na Parterze (`y = 0.0 m`: R2..R7),
 * - 6 na Piętrze i Antresoli Salonu (`y = 4.8 m`: R2-M, R8..R12),
 * - 4 w Piwnicy (`y = -4.8 m`: R13..R15).
 */
export const SPAWNS = [
  // Parter L0 (10)
  [-9, Y_L0, -4], // 1: R2 Wielki Salon — zachód (za narożną sofą)
  [10.5, Y_L0, -1], // 2: R2 Wielki Salon — wschód (za ścianą od strony holu)
  [-10, Y_L0, -15], // 3: R2 Wielki Salon — przy szybie północnej obok fortepianu holo
  [9, Y_L0, -14], // 4: R2 Wielki Salon — północny wschód
  [-23, Y_L0, -1], // 5: R3 Jadalnia Reprezentacyjna
  [-23, Y_L0, -14], // 6: R4 Nowoczesna Kuchnia
  [23, Y_POOL, -12], // 7: R5 Kryty Basen i Ogród Zimowy — N
  [23, Y_L0, 1], // 8: R5 Kryty Basen i Ogród Zimowy — S
  [-20, Y_L0, 13], // 9: R6 Garaż Pancerny — za cyber-limuzyną Pułkownika
  [22, Y_L0, 13], // 10: R7 Pokój Ochrony Parteru — za południowym ościeżem
  // Piętro i Antresola L1 (6)
  [-14.4, Y_L1, -1], // 11: R2-M Antresola Salonu — zachód
  [14.4, Y_L1, -1], // 12: R2-M Antresola Salonu — wschód
  [0, Y_L1, -22], // 13: R8 Biuro Pułkownika Vane'a — przed biurkiem i Tablicą „Iskra”
  [-21, Y_L1, -24], // 14: R9 Biblioteka i Archiwum
  [21, Y_L1, -27], // 15: R10 Sala Trofeów
  [-14, Y_L1, -39], // 16: R11 / R12 Sypialnia Pułkownika i Prywatne Spa
  // Piwnica B (4)
  [-22, Y_B, 24], // 17: R13 Sala Tortur i Przesłuchań
  [0, Y_B, 21], // 18: R14 Prywatna Winiarnia — przed przystankiem #0 windy
  [16, Y_B, 21], // 19: R15 Podziemny Bunkier Ochrony — N
  [19, Y_B, 29], // 20: R15 Podziemny Bunkier Ochrony — przed śluzą exit
];

/** 5 zagrożeń środowiskowych (§5.2 docs/maps/run7.md) na Parterze, Piętrze i w Piwnicy. */
function hazards(k, p) {
  k.hazards.push(
    // 1. Ogniwo paliwowe w R6 Garażu Pancernym (y = 0.0 m)
    {
      kind: 'explosive_barrel',
      id: 'garage-fuel-cell',
      position: vec(-27.5, Y_L0, 6.5),
    },
    // 2. Bramka laserowa przed zbrojownią w R7 Pokoju Ochrony Parteru (y = 0.0 m)
    {
      kind: 'laser_gate',
      id: 'guardroom-armory-laser',
      from: vec(24.0, Y_L0 + 0.85, 6.0),
      to: vec(24.0, Y_L0 + 0.85, 14.0),
      cycle: { onS: 2.5, offS: 1.8 },
    },
    // 3. Bramka laserowa chroniąca stojak pancerza i gabloty w R10 Sali Trofeów (y = 4.8 m)
    {
      kind: 'laser_gate',
      id: 'trophy-room-security-laser',
      from: vec(18.5, Y_L1 + 0.85, -24.0),
      to: vec(23.5, Y_L1 + 0.85, -24.0),
      cycle: { onS: 2.2, offS: 1.6 },
    },
    // 4. Przeciążona sekcja zasilania UPS w R15 Podziemnym Bunkrze Ochrony (spód na y = -4.8 m)
    {
      kind: 'electric_field',
      id: 'bunker-ups-discharge',
      position: vec(23.5, Y_B + 1.0, 25.0),
      size: vec(2.8, 2.0, 3.0),
      cycle: { onS: 3.0, offS: 2.2 },
    },
    // 5. Zbiornik chłodziwa w R15 Podziemnym Bunkrze Ochrony (y = -4.8 m)
    {
      kind: 'explosive_barrel',
      id: 'bunker-coolant-cell',
      position: vec(14.0, Y_B, 29.5),
    },
  );
  p.reserve(R(-28.0, -27.0, 6.0, 7.0), Y_L0);
  p.reserve(R(13.5, 14.5, 29.0, 30.0), Y_B);
  k.fx('sparks', 24.0, Y_L0 + 0.85, 10.0, 0.9);
  k.fx('sparks', 21.0, Y_L1 + 0.85, -24.0, 0.9);
  k.fx('sparks', 23.5, Y_B + 0.8, 25.0, 1.2);
}

/** Tablica Śledcza „Operacja Iskra”, 12 Easter Eggów i naklejki rezydencji (§4.2 docs/maps/run7.md). */
function decalsAndEasterEggs(k) {
  // Monogramy podłogowe `res_kurogane_villa_crest` w Holu R1, Salonie R2, Biurze R8 i Winiarni R14.
  for (const [x, y, z, size] of [
    [0, Y_L0, 10.8, 2.6],
    [0, Y_L0, 1.6, 2.8],
    [0, Y_L1, -22.2, 2.4],
    [0, Y_B, 21.0, 2.4],
  ]) {
    mark(
      k,
      'res_kurogane_villa_crest',
      x,
      y + 0.012,
      z,
      size,
      size,
      0,
      '#ffffff',
      0.92,
    );
  }

  // Ciemny ślad wokół odpływu pod fotelem przesłuchań w Sali Tortur R13 (zero czerwieni!).
  mark(
    k,
    'res_drain_stain',
    -19.0,
    Y_B - 0.009,
    24.0,
    2.2,
    2.2,
    0,
    '#ffffff',
    0.88,
  );

  // 1. GŁÓWNA TABLICA ŚLEDCZA „OPERACJA ISKRA” w R8 Biurze Pułkownika (na ścianie północnej Z = -30, X ∈ [-2, 6]).
  mark(
    k,
    'res_iskra_investigation_board',
    0,
    Y_L1 + 1.95,
    -29.51,
    3.0,
    1.5,
    0,
    '#ffffff',
    0.98,
    'wall',
  );

  // 2. Easter Egg #1 (run1 Magazyn): raport o wózkach AGV na ścianie północnej Garażu R6 (Z = +4, X ∈ [-21, -14]).
  mark(
    k,
    'res_ee_run1_forklift_memo',
    -20.0,
    Y_L0 + 1.8,
    4.25,
    1.1,
    1.1,
    0,
    '#ffffff',
    0.96,
    'wall',
  );

  // 3. Easter Egg #2 (run2 Galeria Atrium Nova): certyfikat zegarka VIP na ściance garderoby w R11 (X = +1.5, Z = -36.0).
  mark(
    k,
    'res_ee_run2_atrium_vip',
    1.3,
    Y_L1 + 1.5,
    -36.0,
    1.1,
    1.1,
    -Q,
    '#ffffff',
    0.96,
    'wall',
  );

  // 4. Easter Egg #3 (run3 Sektor X-51): alert Zbiornika nr 04 na wschodnim postumencie w Sali Trofeów R10 (25.5, Y_L1 + 1.1, -24.0).
  mark(
    k,
    'res_ee_run3_cocoon04_alert',
    25.5,
    Y_L1 + 1.112,
    -24.0,
    0.76,
    0.76,
    -Q,
    '#ffffff',
    0.96,
  );

  // 5. Easter Egg #4 (run4 Piętro 62): faktura i dopisek Prezesa na biurku Pułkownika `res_colonel_desk` w R8 (0, Y_L1 + 1.15, -25.4).
  mark(
    k,
    'res_ee_run4_penthouse_invoice',
    -0.02,
    Y_L1 + 0.842,
    -25.12,
    0.44,
    0.44,
    0.06,
    '#ffffff',
    0.96,
  );

  // 6. Easter Egg #5 (bulwar1 / Helixa Dynamics): teczka projektu „Akord” na wózku `res_instrument_trolley` w R13 (-16.2, Y_B + 1.05, 24.0).
  mark(
    k,
    'res_ee_helixa_akord_dossier',
    -16.215,
    Y_B + 0.807,
    24.225,
    0.16,
    0.16,
    0,
    '#ffffff',
    0.96,
  );

  // 7. Easter Egg #6 (Orbis Grid & Bajt): alert o synthwave w windach na ścianie wschodniej Bunkra R15 (X = +28, Z = +26.5).
  mark(
    k,
    'res_ee_orbis_grid_firewall',
    27.73,
    Y_B + 1.8,
    26.5,
    1.1,
    1.1,
    -Q,
    '#ffffff',
    0.96,
    'wall',
  );

  // 8. Easter Egg #7 (Winiarnia Koalicji): karta degustacyjna „Château Kurogane 2048” na stole w R14 (0, Y_B + 1.1, 26.2).
  mark(
    k,
    'res_ee_vintage_2048_wine',
    0.0,
    Y_B + 0.769,
    26.72,
    0.38,
    0.38,
    0,
    '#ffffff',
    0.96,
  );

  // 9. Easter Egg #8 (Kod 0451 i synt-kofeina): lista na drzwiach lodówki `res_smart_fridge` w Kuchni R4 (-19.2, Y_L0, -16.8).
  mark(
    k,
    'res_ee_kitchen_notes',
    -18.85,
    Y_L0 + 0.42,
    -16.361,
    0.34,
    0.34,
    0,
    '#ffffff',
    0.96,
    'wall',
  );

  // 10. Easter Egg #9 (Biblioteka Egzekutora): tytuły ksiąg na stoliku czytelniczym `res_coffee_table_marble` w R9 (-25.0, Y_L1 + 0.55, -21.2).
  mark(
    k,
    'res_ee_colonel_book_titles',
    -25.06,
    Y_L1 + 0.41,
    -20.79,
    0.32,
    0.32,
    0,
    '#ffffff',
    0.96,
  );

  // Tabliczka na pełnej płycie wystaje z wnęki w cokole gabloty.
  const trophyPlaqueZ = -23.398;
  const trophyPlaqueDepth = 0.15;
  box(
    k,
    16.5,
    Y_L1 + 0.4,
    trophyPlaqueZ - trophyPlaqueDepth / 2,
    0.76,
    0.4,
    trophyPlaqueDepth,
    'trim',
  );
  // 11. Easter Egg #10 (Ostrze z warsztatu Miry): tabliczka na froncie zachodniego postumentu w R10.
  mark(
    k,
    'res_ee_mira_blade_trophy',
    16.5,
    Y_L1 + 0.4,
    trophyPlaqueZ,
    0.72,
    0.36,
    0,
    '#ffffff',
    0.96,
    'wall',
  );

  // 12. Easter Egg #11 (Sztuka Korporacyjna): mosiężna tabliczka pod tryptykiem na południowej ścianie Salonu R2 (Z = +4, X = -7.5).
  mark(
    k,
    'res_ee_art_plaque',
    -7.5,
    Y_L0 + 1.05,
    3.75,
    0.96,
    0.48,
    PI,
    '#ffffff',
    0.96,
    'wall',
  );

  // Oznaczenie wyjścia ewakuacyjnego EXIT w Podziemnym Bunkrze Ochrony R15 (X = +19.0, Z = +30.6).
  mark(
    k,
    'mall_exit_stencil',
    19.0,
    Y_B + 0.012,
    30.6,
    2.2,
    2.2,
    PI,
    C.green,
    0.88,
  );
}

/** Szyldy neonowe i podświetlane obrazy (`kind: "neon"`, 0 stożków `holo`!) na 3 kondygnacjach (§4.2). */
function signage(k) {
  const neon = (texture, x, y, z, w, yaw) =>
    k.neon(texture, x, y, z, w, w / 2, yaw, '#ffffff', 0);
  // Fioletowe litery pod bursztynowym odcieniem robiły się czerwone, więc szyld ma ciepłą biel.
  const warmNeon = (texture, x, y, z, w, yaw) =>
    k.neon(texture, x, y, z, w, w / 2, yaw, '#fff1d6', 0);

  // Pełna płyta łączy lico z okładziną także nad rowkami i przerwami tryptyku.
  const plated = (texture, x, y, z, w, yaw, thickness, tint = '#ffffff') => {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    box(
      k,
      x - (sin * thickness) / 2,
      y,
      z - (cos * thickness) / 2,
      Math.abs(cos) * w + Math.abs(sin) * thickness,
      w / 2,
      Math.abs(sin) * w + Math.abs(cos) * thickness,
      'trim',
    );
    k.neon(texture, x, y, z, w, w / 2, yaw, tint, 0);
  };
  const artwork = (x, y, z, w, yaw, depth) =>
    plated('res_art_neon_forest', x, y, z, w, yaw, depth);
  // Złoty parawan z panterami (3:2) na pełnej płycie.
  const byobu = (x, y, z, yaw, w, thickness) => {
    const h = (w * 2) / 3,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    box(
      k,
      x - (s * thickness) / 2,
      y,
      z - (c * thickness) / 2,
      Math.abs(c) * (w + 0.12) + Math.abs(s) * thickness,
      h + 0.12,
      Math.abs(s) * (w + 0.12) + Math.abs(c) * thickness,
      'trim',
      { walkable: false },
    );
    wallArt(k, 'run7_byobu', x, y, z, w, h, yaw);
  };
  neon('res_villa_kuroyama', 0, Y_L0 + 4.15, 4.2, 2.4, 0);
  neon('res_villa_kuroyama', 0, Y_L0 + 4.15, 3.8, 2.4, PI);
  byobu(-7.5, Y_L0 + 2.34, 3.512, PI, 3.0, 0.034);
  artwork(7.5, Y_L0 + 2.34, 3.512, 2.8, PI, 0.034);
  byobu(-16.488, Y_L0 + 2.1, -3.5, -Q, 3.3, 0.044);
  artwork(-9.69, Y_L0 + 2.15, 6.0, 2.4, Q, 0.069);
  artwork(-20.5, Y_L1 + 2.15, -30.335, 2.8, PI, 0.094);
  neon('res_art_neon_forest', 12.0, Y_L1 + 3.62, -30.2, 2.1, PI);
  plated('res_wine_cellar', 0, Y_B + 2.2, 31.72, 2.5, PI, 0.039);

  // Środki szyldów mieszczą cały obraz 2:1 pomiędzy dolną i górną krawędzią nadproża.
  neon('res_winter_pool', 15.8, Y_L0 + 3.99, 1.0, 1.5, -Q);
  neon('res_winter_pool', 23.0, Y_L0 + 4.2, 3.8, 2.2, PI);
  neon('res_armored_garage', -9.8, Y_L0 + 4.2, 10.0, 2.2, Q);
  neon('res_armored_garage', -12.0, Y_L0 + 4.2, 4.2, 2.2, 0);
  neon('res_guard_post', 9.8, Y_L0 + 4.2, 10.0, 2.2, -Q);
  neon('res_guard_post', 12.0, Y_L0 + 4.2, 4.2, 2.2, 0);

  neon('res_colonel_office', 0, Y_L1 + 4.2, -17.86, 2.2, 0);
  neon('res_colonel_office', 0, Y_L1 + 4.2, -18.14, 2.2, PI);
  warmNeon('res_trophy_sanctuary', 11.8, Y_L1 + 4.2, -24.0, 2.2, -Q);
  warmNeon('res_trophy_sanctuary', 14.0, Y_L1 + 4.2, -17.86, 2.2, 0);
  plated(
    'res_art_neon_forest',
    12.29,
    Y_L1 + 2.3,
    -20.0,
    2.4,
    Q,
    0.049,
    '#ffb84a',
  );
  neon('res_art_neon_forest', 16.25, Y_L0 + 2.3, -3.5, 2.4, Q);
  neon('res_art_neon_forest', 18.6, Y_L0 + 2.3, 3.75, 2.4, PI);
  neon('res_art_neon_forest', 28.0, Y_L0 + 2.3, 3.75, 2.4, PI);
  artwork(4.33, Y_L1 + 2.3, -32.1, 2.2, Q, 0.089);

  neon('res_wine_cellar', 0, Y_L0 + 4.0, 13.41, 2.4, PI);
  neon('res_wine_cellar', 0, Y_B + 4.0, 16.59, 2.4, 0);
  neon('res_interrogation_zone', -9.8, Y_B + 4.2, 18.4, 2.2, Q);
  neon('res_interrogation_zone', -20.0, Y_B + 4.11, 28.64, 2.6, PI);
  neon('res_bunker_exit', 9.8, Y_B + 4.2, 18.4, 2.2, -Q);
  neon('res_bunker_exit', 19.0, Y_B + 4.1, 31.8, 2.8, PI);

  // Strzałka zachowuje proporcje obrazu 2:1 i mieści się na ościeżu obok portalu.
  plated('arrow', 15.45, Y_B + 2.4, 31.71, 2.1, PI, 0.049, C.green);
}

function lights(k) {
  const surfaces = k.arena
    .toRoom()
    .blocks.filter((b) => b.walkable)
    .map((b) => {
      const half = new Vector3().copy(b.size).multiplyScalar(0.5);
      const rotation = new Euler(b.rotation?.x, b.rotation?.y, b.rotation?.z);
      const world = new Matrix4()
        .makeRotationFromEuler(rotation)
        .setPosition(b.position.x, b.position.y, b.position.z);
      return {
        bounds: new Box3(half.clone().negate(), half),
        world,
        local: world.clone().invert(),
      };
    });
  const floorUnder = (x, y, z) => {
    const down = new Ray(new Vector3(x, y, z), new Vector3(0, -1, 0));
    const heights = surfaces.flatMap(({ bounds, world, local }) => {
      const hit = down
        .clone()
        .applyMatrix4(local)
        .intersectBox(bounds, new Vector3());
      return hit ? [hit.applyMatrix4(world).y] : [];
    });
    if (!heights.length)
      throw new Error(`Brak posadzki pod światłem (${x}, ${y}, ${z}).`);
    return Math.max(...heights);
  };
  // Emiter pod dyfuzorem, bez plamy ani stożka.
  const light = (x, y, z, color, intensity, range, extra = {}) =>
    k.light(x, y, z, color, intensity, range, {
      cone: false,
      groundGlow: false,
      floorY: floorUnder(x, y, z),
      ...extra,
    });
  const panel = (x, z, ceilingY, color, intensity, range, extra) => {
    const underside = ceilingY - 0.32;
    box(k, x, underside + 0.16, z, 0.07, 0.32, 0.07, 'metal', {
      ceiling: true,
      walkable: false,
    });
    ceilingCovePanel(k, x, underside, z, 1.15, 0.22);
    light(x, underside - 0.09, z, color, intensity, range, extra);
  };
  // Żyrandole, lampa przy fotelu oraz lampy meblowe mają dyfuzory w modelach.
  for (const [x, y, z, color, intensity, range] of [
    [0, 3.98, 9.5, C.warm, 18, 13],
    [-5, 8.78, -7, C.warm, 30, 18],
    [5, 8.78, -7, C.amber, 32, 18],
    [-26.5, 3.98, -1, C.warm, 18, 13],
    [0, 8.78, -24, C.warm, 20, 13],
    [21, 8.78, -24, C.violet, 20, 13],
    [-19, -1.6, 24, C.warm, 22, 12],
    [4.5, 0.95, -10.86, C.amber, 12, 9],
    [5.8, 0.9, -6.5, C.warm, 8, 6],
    [5.36, 1.51, -4.1, C.amber, 8, 6],
    [-10.4, 1.51, -9.14, C.warm, 7, 6],
    [-28.2, 5.7, -22.6, C.warm, 8, 6],
    [-21.9, 6.31, -39.09, C.warm, 8, 6],
    [-16.1, 5.7, -35.72, C.warm, 7, 6],
    [-11.7, 5.7, -35.72, C.warm, 7, 6],
  ])
    light(x, y, z, color, intensity, range);

  // Wypełnienie pod stropem lub pod pokładem antresoli.
  for (const entry of [
    [-4, 11, 4.8, C.warm, 18, 13],
    [-9.5, -13, 9.6, C.amber, 18, 13],
    [-1.2, -10.6, 9.6, C.warm, 34, 13],
    [3.4, -16.3, 4.4, C.blue, 18, 14],
    [-23, -12, 4.8, C.warm, 18, 13],
    [23, -7, 4.8, C.blue, 22, 15],
    [23, -15, 4.8, C.green, 16, 12],
    [-20, 10, 4.8, C.amber, 18, 13],
    [20, 10, 4.8, C.green, 18, 12],
    [0, -28, 9.6, C.warm, 26, 8],
    [-21, -24, 9.6, C.amber, 18, 13],
    [16.5, -24, 9.6, C.amber, 16, 10],
    [-14, -36, 9.6, C.warm, 18, 13],
    [-0.5, -36, 9.6, C.warm, 16, 11],
    [14, -36, 9.6, C.blue, 18, 13],
    [
      -23,
      26.8,
      0,
      C.green,
      15,
      10,
      { flicker: { pattern: 'buzz', strength: 0.2 } },
    ],
    [0, 24.5, 0, C.amber, 20, 13],
    [0, 18.8, 0, C.warm, 16, 11],
    [20, 22, 0, C.blue, 18, 12],
    [19, 30.1, 0, C.green, 22, 13],
    [-14, -15.9, 4.4, C.amber, 9, 7],
    [14, -15.9, 4.4, C.amber, 9, 7],
    [-12.8, -8, 9.6, C.warm, 8, 7],
    [12.8, -8, 9.6, C.warm, 8, 7],
    [-13, 1.5, 4.4, C.amber, 8, 7],
    [13, 1.5, 4.4, C.amber, 8, 7],
    [-6.8, 18.4, 4.8, C.amber, 9, 6],
    [6.8, 18.4, 4.8, C.blue, 9, 6],
    [-7.8, 27.5, 0, C.warm, 8, 6],
    [7.8, 27.5, 0, C.warm, 8, 6],
    [26.5, -24, 9.6, C.amber, 12, 9],
    [-12, -39, 9.6, C.blue, 12, 9],
    [-3, -34, 9.6, C.blue, 10, 8],
    [8, -34, 9.6, C.blue, 10, 8],
    [25, -3, 4.8, C.green, 10, 8],
    [-7.8, 6.5, 4.8, C.warm, 8, 6],
  ])
    panel(...entry);
}

export function dress(k, placer) {
  hazards(k, placer);
  decalsAndEasterEggs(k);
  signage(k);
  lights(k);
}

/** Kamienna pantera w salonie oraz sosny w salonie, pawilonie basenu i na dachu piwnicy. */
export function garden(k, p) {
  const [px, pz] = [-1.2, -12.7];
  p.reserve(R(px - 1.3, px + 1.3, pz - 2, pz + 2), Y_L0);
  k.deco('run7_panther', px, Y_L0, pz, 0);
  box(k, px, 0.42, pz, 2.4, 0.84, 3.7, 'concrete', {
    visible: false,
    walkable: false,
  });
  box(k, px, 1.45, pz, 0.9, 1.2, 3.2, 'concrete', {
    visible: false,
    walkable: false,
  });
  // Rozstawiony złoty parawan za panterą: widać go od progu salonu.
  p.reserve(R(px - 2.7, px + 2.7, -15.4, -14.9), Y_L0);
  box(k, px, 1.75, -15.15, 5.1, 3.44, 0.16, 'trim', { walkable: false });
  wallArt(k, 'run7_byobu', px, 1.8, -15.07, 4.8, 3.2, 0);
  wallArt(k, 'run7_byobu', px, 1.8, -15.23, 4.8, 3.2, PI);
  for (const side of [-1, 1]) {
    box(k, px + side * 1.9, 0.08, -13.4, 0.9, 0.12, 0.2, 'light_panel', {
      walkable: false,
    });
  }
  const pine = (x, y, z, yaw, scale = 1) => {
    p.reserve(R(x - scale, x + scale, z - scale, z + scale), y);
    k.deco('run7_pine', x, y, z, yaw, scale);
    box(
      k,
      x,
      y + 0.3 * scale,
      z,
      1.9 * scale,
      0.6 * scale,
      1.9 * scale,
      'concrete',
      {
        visible: false,
        walkable: false,
      },
    );
    box(k, x, y + 1.5 * scale, z, 0.5 * scale, 2 * scale, 0.5 * scale, 'wood', {
      visible: false,
      walkable: false,
    });
  };
  pine(4.6, Y_L0, -1.4, 0.6, 0.8);
  pine(14, Y_L1, -35.4, 2.4, 0.9);
  // Patio za północnym przeszkleniem. Niskie sosny między podporami zostawiają widok na las.
  for (const side of [-1, 1]) {
    for (const [x, z, yaw, scale] of [
      [7, -26.6, 0.4, 0.85],
      [16, -22.4, 2.2, 0.7],
      [25, -25.6, 1.5, 0.8],
    ])
      k.deco('run7_pine', side * x, 0, z, side * yaw, scale);
    for (const x of [4, 12, 20])
      k.deco('res_winter_garden_planter', side * x, 0, -22.6, 0);
  }
  // Ogród na dachu piwnicy widać z holu, klatek i galerii.
  for (const [x, z, yaw, s] of [
    [-13.5, 20.5, 0.4, 1.25],
    [13.5, 21, 2.2, 1.25],
    [-3, 27.5, 1.2, 1.1],
    [3.2, 21.5, 3.4, 1],
    [-21, 27, 2.9, 1.3],
    [21, 27.5, 5, 1.3],
  ])
    k.deco('run7_pine', x, 0.4, z, yaw, s);
}

/** Prąd w basenie i skrytka Pułkownika za regałem obok tablicy śledczej. */
export function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'pool-current',
        prompt: 'poolCurrent',
        mode: 'repeat',
        holdS: 5,
        cooldownS: 20,
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(16.335, Y_L0 + 1.4, -10.6),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(23, Y_L0 + 0.5, -7),
            size: vec(5.6, 1.6, 13.4),
            durationS: 5,
          },
        ],
      },
      {
        id: 'vane-safe',
        prompt: 'vaneSafe',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(2.05, Y_L1 + 1.4, -29.74),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            from: vec(3.4, Y_L1 + 1.11, -29.2),
            to: vec(4.8, Y_L1 + 1.11, -29.2),
            size: vec(1.9, 2.22, 0.5),
            model: 'res_decor_shelf',
            moveS: 1.4,
          },
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'vaneSafe' },
        ],
      },
    ],
  });
}

/** Wnęki tokonoma, zbroje, trofea i regały z winem na wolnych odcinkach pełnych ścian. */
export function panelling(k) {
  const seen = reserveWallPrints(k, obstacles(k));
  // Ściana za sauną: moduł byłby widoczny tylko przez półmetrową szparę.
  seen.things.push({ x0: 19.7, x1: 22.7, y0: Y_L1, y1: Y_L1 + 3, z0: -33.4, z1: -30 });
  const names = (...ids) => ids.map((n) => `run7_wall_${n}`);
  for (const [id, y, modules, skip = ''] of [
    ['R1', Y_L0, names('scroll', 'armor')],
    ['R2', Y_L0, names('armor', 'scroll', 'shoji')],
    ['R3', Y_L0, names('wine', 'shoji')],
    ['R4', Y_L0, names('wine')],
    ['R5', Y_L0, names('shoji')],
    ['R6', Y_L0, names('trophies')],
    ['R7', Y_L0, names('armor')],
    ['R8', Y_L1, names('trophies', 'scroll', 'armor')],
    ['R9', Y_L1, names('scroll', 'shoji')],
    ['R10', Y_L1, names('trophies', 'armor')],
    ['R11', Y_L1, names('shoji', 'scroll')],
    ['R12', Y_L1, names('shoji')],
    ['R14', Y_B, names('wine'), 's'],
    ['R15', Y_B, names('armor')],
  ]) {
    const { minX, maxX, minZ, maxZ } = ROOMS[id];
    const n = dressWalls(
      k,
      { r: [minX, maxX, minZ, maxZ], y, inset: 0.34 },
      modules,
      {
        width: 3.02,
        height: 3.3,
        depth: 0.55,
        skip,
        seen,
        reach: 0.3,
      },
    );
    if (process.env.MAP_DEBUG) console.log(id, n);
  }
}
