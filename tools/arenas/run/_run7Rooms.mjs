// Wyposażenie tematyczne wszystkich 15 pomieszczeń (R1..R15) i Antresoli Salonu (R2-M)
// Rezydencji Pułkownika Kurogane Arms — Willa Kuroyama (run7):
// Parter L0 (y = 0.0 m): R1 (Hol Wejściowy), R2 (Wielki Dwukondygnacyjny Salon), R3 (Jadalnia),
//   R4 (Kuchnia), R5 (Kryty Basen i Ogród Zimowy), R6 (Garaż Pancerny), R7 (Pokój Ochrony Parteru).
// Piętro L1 (y = +4.8 m): R2-M (Antresola Salonu), R8 (Biuro Pułkownika z Tablicą „Iskra”),
//   R9 (Biblioteka), R10 (Sala Trofeów), R11 (Sypialnia i Garderoba), R12 (Prywatne Spa i Sauna).
// Piwnica B (y = -4.8 m): R13 (Sala Tortur i Przesłuchań), R14 (Winiarnia), R15 (Podziemny Bunkier Ochrony).
import {
  MAT_BUNKER,
  MAT_CONCRETE,
  MAT_MARBLE,
  MAT_TATAMI,
  MAT_WALNUT,
  PI,
  Q,
  R,
  Y_B,
  Y_B_CEIL,
  Y_L0,
  Y_L0_CEIL,
  Y_L1,
  Y_L1_CEIL,
  Y_POOL,
  Y_SALON_CEIL,
  arcLamp,
  biometricArch,
  box,
  ceilingCovePanel,
  chandelierLinear,
  deco,
  deck,
  holdingCageBars,
  prop,
  recessedLedStrip,
  rug,
  solid,
  waistDivider,
} from './_run7Kit.mjs';

function elevatorCallPanel(k, x, y, z, yaw) {
  deco(k, 'res_elevator_call_panel', x, y, z, yaw);
  box(k, x, y + 0.7, z, 0.38, 1.4, 0.18, 'metal', {
    visible: false,
    walkable: false,
  });
}

/** R1 — Hol Wejściowy i Foyer z Szatnią (L0, X ∈ [-10, 10], Z ∈ [4, 16], y = 0.0 m). */
function buildRoomR1(k, p) {
  // 4 narożne filary konstrukcyjne szybu windy (X = ±1.48, Z = 15.0 ± 1.48, poza szybem [-1.3, 1.3] × [13.7, 16.3]).
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 1.48;
      const z = 15.0 + sz * 1.48;
      p.reserve(R(x - 0.18, x + 0.18, z - 0.18, z + 0.18), Y_B);
      p.reserve(R(x - 0.18, x + 0.18, z - 0.18, z + 0.18), Y_L0);
      box(k, x, (Y_B + Y_L0_CEIL) / 2, z, 0.3, Y_L0_CEIL - Y_B, 0.3, 'metal', {
        walkable: false,
      });
    }
  }
  // Boczne ściany szybu windy (X = ±1.48, Z ∈ [13.67, 16.33]) oraz nadproże na Parterze (Z = 13.55).
  for (const sx of [-1, 1]) {
    p.reserve(R(sx * 1.48 - 0.16, sx * 1.48 + 0.16, 13.67, 16.33), Y_B);
    p.reserve(R(sx * 1.48 - 0.16, sx * 1.48 + 0.16, 13.67, 16.33), Y_L0);
    box(
      k,
      sx * 1.48,
      (Y_B + Y_L0_CEIL) / 2,
      15.0,
      0.28,
      Y_L0_CEIL - Y_B,
      2.66,
      MAT_CONCRETE,
      { walkable: false },
    );
  }
  box(k, 0, Y_L0 + 4.0, 13.55, 3.24, 1.6, 0.28, MAT_CONCRETE, {
    walkable: false,
  });
  // Portal szybu windy Stop 1 (L0, doorSide: "n", Z = 13.7) i panel wezwania (-1.65, 0.0, 13.58).
  deco(k, 'res_elevator_shaft_door', 0, Y_L0, 13.7, PI);
  elevatorCallPanel(k, -1.65, Y_L0, 13.39, PI);

  // Kordon dwóch bramek biometrycznych `res_biometric_arch` (Z = 8.2):
  // Zachodnia na osi startu gracza (-4, 0, 12) -> portal Salonu, wschodnia na X = +4.0.
  biometricArch(k, p, -4.0, Y_L0, 8.2, 0);
  biometricArch(k, p, 4.0, Y_L0, 8.2, 0);

  // Centralny postument z podświetlonym drzewem Bonsai `res_bonsai_pedestal` (X = 0, Z = 6.2).
  p.prop('res_bonsai_pedestal', 0, 6.2, Y_L0, 0);

  // Zachodnia strefa szatni i oczekiwania (poza wejściem R6 Z ∈ [8, 12] i Klatką #1 X ∈ [-8.4, -5.2], Z = 16).
  rug(k, 3.1, 11.5, Y_L0, 4.0, 3.4);
  p.prop('res_coat_closet', -7.6, 4.7, Y_L0, 0);
  p.prop('res_lounge_armchair', -7.8, 6.5, Y_L0, 0);
  p.prop('res_ficus_planter', -9.1, 13.6, Y_L0, 1);

  // Wschodnia strefa konsoli wejściowej i foyer (poza wejściem R7 Z ∈ [8, 12] i Klatką #2 X ∈ [5.2, 8.4], Z = 16).
  p.prop('res_coat_closet', 8.85, 4.7, Y_L0, 0);
  p.prop('res_foyer_console', 9.35, 6.3, Y_L0, -1);
  p.prop('res_abstract_sculpture', 7.7, 12.7, Y_L0);
  p.prop('res_bonsai_pedestal', 5.2, 6.5, Y_L0, 0);
  p.prop('res_lounge_armchair', 3.6, 11.6, Y_L0, -1);
  p.prop('res_coffee_table_marble', 2.1, 11.6, Y_L0, 1);
  p.prop('res_ficus_planter', 9.1, 13.6, Y_L0, -1);
  p.prop('res_decor_shelf', 3.4, 15.3, Y_L0, 2);

  // Detale ścienne i oświetlenie sufitu Holu R1 (mat_light_panel, zero stożków).
  chandelierLinear(k, 0, Y_L0_CEIL, 9.5, 0);
  for (const x of [-6.0, 0, 6.0]) {
    recessedLedStrip(k, x, Y_L0_CEIL, 5.8, 0);
    recessedLedStrip(k, x, Y_L0_CEIL, 12.2, 0);
  }
  ceilingCovePanel(k, -8.8, Y_L0_CEIL, 10.0, 0.45, 10.0);
  ceilingCovePanel(k, 8.8, Y_L0_CEIL, 10.0, 0.45, 10.0);
}

/** R2 — Wielki Dwukondygnacyjny Salon z Antresolą i Panoramą Lasu (L0 + L1, X ∈ [-16, 16], Z ∈ [-18, 4], H = 9.6 m). */
function buildRoomR2(k, p) {
  // 1. Monumentalny dwukondygnacyjny Kominek Kolumnowy `res_fireplace_column` (2.8 × 9.6 × 1.8 m)
  // w północno-wschodniej części Salonu (X = +4.5, Z = -11.5 — poza spawnami (8,0,-5) i (9,0,-14)).
  p.prop('res_fireplace_column', 4.5, -11.5, Y_L0, 0);
  // Niska kamienna ława opałowa przed kominkiem (wys. 1.08 m — wlicza się też do gęstości osłon <= 4.45 m).
  waistDivider(k, p, 4.5, Y_L0, -9.8, 2.8, 0.42);

  // 2. Centralna strefa wypoczynkowa na dywanie `res_plush_carpet` (X ∈ [-7.4, 3.2], Z ∈ [-9.6, -0.4]):
  // 3 narożne sofy `res_luxury_sofa_l`, 2 marmurowe stoliki `res_coffee_table_marble` i fotele/sofy boczne.
  rug(k, -2.0, -5.0, Y_L0, 10.8, 9.2);
  p.prop('res_luxury_sofa_l', -5.2, -4.4, Y_L0, 1);
  p.prop('res_luxury_sofa_l', -1.2, -1.6, Y_L0, 2);
  p.prop('res_luxury_sofa_l', -1.2, -8.4, Y_L0, 0);
  p.prop('res_coffee_table_marble', -2.6, -4.8, Y_L0, 0);
  p.prop('res_coffee_table_marble', 1.4, -4.8, Y_L0, 1);

  // Wschodnia sekcja wypoczynkowa naprzeciw kominka (poza spawnem #2 (8, 0, -5)).
  p.prop('res_lounge_armchair', 4.6, -5.0, Y_L0, -1);
  p.prop('res_lounge_armchair', 4.6, -8.2, Y_L0, 0);

  // 3. Strefa muzyczna NW przy przeszkleniu na las: Fortepian Holograficzny `res_grand_piano_holo`
  // (X = -6.2, Z = -13.8 — poza spawnem #3 (-10, 0, -15)).
  p.prop('res_grand_piano_holo', -6.2, -13.8, Y_L0, 0);
  p.prop('res_ficus_planter', -10.2, -11.5, Y_L0, 0);

  // 4. Strefa Barku Whisky i Cygar NE (poza spawnem #4 (9, 0, -14)):
  rug(k, 5.1, -6.1, Y_L0, 3.0, 6.4);
  p.prop('res_whisky_bar_counter', 9.2, -9.8, Y_L0);
  for (const x of [8.3, 10.1]) p.prop('res_bar_stool', x, -8.5, Y_L0);
  p.prop('res_side_table', 5.8, -6.5, Y_L0);
  deco(k, 'res_table_lamp', 5.8, Y_L0 + 0.57, -6.5);
  arcLamp(k, p, 6.0, -4.1, Y_L0, 2);
  p.prop('res_side_table', -9.2, -6.8, Y_L0);
  arcLamp(k, p, -10.4, -8.5, Y_L0, 1);
  p.prop('res_wine_rack_wall', 9.2, -10.85, Y_L0, 0);
  p.prop('res_abstract_sculpture', 10.8, -4.6, Y_L0);
  p.prop('res_ficus_planter', 5.2, -14.2, Y_L0, 0);

  // 5. Zabudowa pod spocznikami i wyższymi biegami Klatek Schodowych #3 i #4 (Z ∈ [-9.8, -5.0], wys. 1.9 m)
  // oraz boczne osłony zbijające puste przestrzenie Salonu poniżej 8 m (z pełną drożnością bram).
  p.reserve(R(-15.3, -11.9, -9.9, -4.9), Y_L0);
  solid(k, R(-15.2, -12.0, -9.8, -7.0), Y_L0, 1.5, MAT_WALNUT, {
    walkable: false,
  });
  p.reserve(R(11.9, 15.3, -9.9, -4.9), Y_L0);
  solid(k, R(12.0, 15.2, -9.8, -7.0), Y_L0, 1.5, MAT_WALNUT, {
    walkable: false,
  });

  p.prop('res_lounge_armchair', -9.2, -8.2, Y_L0, 1);
  waistDivider(k, p, -7.8, Y_L0, 0.8, 2.4, 0.36);
  p.prop('res_lounge_armchair', -7.8, 2.3, Y_L0, 2);
  waistDivider(k, p, 8.2, Y_L0, -1.2, 2.4, 0.36);
  p.prop('res_lounge_armchair', 8.2, 2.3, Y_L0, 2);
  p.prop('res_ficus_planter', -13.8, -16.8, Y_L0, 0);
  p.prop('res_ficus_planter', 13.8, -16.8, Y_L0, 0);

  // Obrazy `res_wall_art_triptych` na południowej ścianie Salonu (Z = +3.80, X = -7.5 z EE-11 oraz X = +7.5).
  deco(k, 'res_wall_art_triptych', -7.5, Y_L0 + 1.44, 3.63, PI);
  deco(k, 'res_wall_art_triptych', 7.5, Y_L0 + 1.44, 3.63, PI);

  // 6. Wyposażenie Antresoli Salonu `R2-M` (y = +4.80 m, poza spawnami (-14.4,4.8,-1) i (14.4,4.8,-1)):
  p.prop('res_lounge_armchair', -6.8, -17.1, Y_L1, 0);
  p.prop('res_lounge_armchair', 6.8, -17.1, Y_L1, 0);
  p.prop('res_ficus_planter', -4.0, -17.2, Y_L1, 0);
  p.prop('res_ficus_planter', 4.0, -17.2, Y_L1, 0);
  p.prop('res_side_table', -8.2, -17.2, Y_L1);
  deco(k, 'res_table_lamp', -8.2, Y_L1 + 0.57, -17.2);
  p.prop('res_side_table', 8.2, -17.2, Y_L1);
  deco(k, 'res_table_lamp', 8.2, Y_L1 + 0.57, -17.2);

  // Narożniki galerii zostają otwarte, żeby wrogowie mogli dojść do balustrady.
  for (const side of [-1, 1]) {
    p.prop('res_lounge_armchair', side * 15.05, 2.9, Y_L1, 2);
    p.prop('res_ficus_planter', side * 15.1, 0.9, Y_L1, 0);
  }

  // 7. Oprawy sufitowe pod wysokim stropem Salonu (y = 9.60 m) i pod płytą Antresoli (y = 4.40 m).
  for (const x of [-5.0, 5.0]) chandelierLinear(k, x, Y_SALON_CEIL, -7, 0);
  for (const x of [-12.0, -4.0, 4.0, 12.0])
    recessedLedStrip(k, x, Y_SALON_CEIL, -16.4, 0);
  for (const z of [-12.0, -6.0, 0.0]) {
    recessedLedStrip(k, -14.4, Y_SALON_CEIL, z, Q);
    recessedLedStrip(k, 14.4, Y_SALON_CEIL, z, Q);
  }
  ceilingCovePanel(k, 0, 4.4, -16.4, 24.0, 0.45);
  ceilingCovePanel(k, -14.4, 4.4, 1.0, 0.45, 5.0);
  ceilingCovePanel(k, 14.4, 4.4, 1.0, 0.45, 5.0);
}

/** R3 — Jadalnia Reprezentacyjna „Stół Koalicji” (L0 W, X ∈ [-30, -16], Z ∈ [-6, 4], y = 0.0 m). */
function buildRoomR3(k, p) {
  // Długi 10-osobowy Stół Jadalniany `res_dining_table_long` (2.0 × 1.05 × 5.2 m)
  // przy zachodnim przeszkleniu na las (X = -26.5, Z = -1.0 — poza spawnem #5 (-23, 0, -1) i osią bram X = -23!).
  rug(k, -26.5, -1.0, Y_L0, 4.4, 6.8);
  p.prop('res_dining_table_long', -26.5, -1.0, Y_L0, 0);
  for (const z of [-2.95, -1.65, -0.35, 0.95]) {
    p.prop('res_dining_chair', -28.05, z, Y_L0, 1);
    p.prop('res_dining_chair', -24.95, z, Y_L0, -1);
  }
  p.prop('res_dining_chair', -26.5, -4.15, Y_L0);
  p.prop('res_dining_chair', -26.5, 2.15, Y_L0, 2);

  // Wschodnia strefa bufetowa i kredens (X ∈ [-20.5, -16.8], poza bramą R3<->R2 na Z ∈ [-1, 3]).
  p.prop('res_dining_credenza', -18.6, -4.8, Y_L0);
  waistDivider(k, p, -19.5, Y_L0, -2.2, 2.4, 0.38);
  p.prop('res_ficus_planter', -29.2, 3.05, Y_L0, 0);
  p.prop('res_ficus_planter', -18.8, 3.0, Y_L0, 0);

  // Obraz ścienny i oprawy sufitowe w Jadalni R3.
  deco(k, 'res_wall_art_triptych', -16.37, Y_L0 + 1.4, -3.5, -Q);
  chandelierLinear(k, -26.5, Y_L0_CEIL, -1.0, Q);
  recessedLedStrip(k, -23.0, Y_L0_CEIL, -4.5, 0);
  recessedLedStrip(k, -23.0, Y_L0_CEIL, 2.5, 0);
  ceilingCovePanel(k, -28.8, Y_L0_CEIL, -1.0, 0.45, 8.4);
}

/** R4 — Nowoczesna Kuchnia i Spiżarnia Szefa Kuchni (L0 NW, X ∈ [-30, -16], Z ∈ [-18, -6], y = 0.0 m). */
function buildRoomR4(k, p) {
  // Centralna Wyspa Kuchenna z płytą Teppanyaki `res_kitchen_island` (3.8 × 1.15 × 1.6 m)
  // na X = -23.0, Z = -10.2 (poza spawnem #6 (-23, 0, -14) i bramą R4<->R3 na Z = -6).
  p.prop('res_kitchen_island', -23.0, -10.2, Y_L0, 0);

  // Dwudrzwiowa Inteligentna Lodówka `res_smart_fridge` (1.6 × 2.2 × 0.95 m) przy ścianie północnej
  // (X = -19.2, Z = -16.8, turn = 0 — front na Z = -16.325 niesie notatkę Easter Egg #8!).
  p.prop('res_smart_fridge', -19.2, -16.8, Y_L0, 0);

  // Ciągi zabudowy kuchennej, ekspresy i zielnik hydroponiczny przy oknie NW.
  p.prop('res_kitchen_cabinet_bank', -28.9, -11.5, Y_L0, 1);
  p.prop('res_kitchen_cabinet_bank', -16.7, -9.8, Y_L0, -1);
  p.prop('res_dining_credenza', -19.2, -6.8, Y_L0, 2);
  p.prop('res_ficus_planter', -26.8, -16.8, Y_L0, 0);
  box(k, -26.8, Y_L0 + 4.76, -17.1, 2.6, 0.08, 0.16, 'neon_green', {
    walkable: false,
  });
  p.prop('res_ficus_planter', -28.4, -7.4, Y_L0, 1);

  for (const x of [-26.5, -20.0]) {
    recessedLedStrip(k, x, Y_L0_CEIL, -15.0, 0);
    recessedLedStrip(k, x, Y_L0_CEIL, -9.0, 0);
  }
  ceilingCovePanel(k, -28.8, Y_L0_CEIL, -12.0, 0.45, 10.0);
  ceilingCovePanel(k, -23.0, Y_L0_CEIL, -16.8, 11.0, 0.45);
}

/** R5 — Kryty Basen i Ogród Zimowy „Pawilon Deszczu” (L0 E, X ∈ [16, 30], Z ∈ [-18, 4], y = 0.0 m). */
function buildRoomR5(k, p) {
  deco(k, 'res_indoor_pool_basin', 23, Y_L0 - 0.45, -7);
  // Płyta ruchu tuż pod lustrem wody zachowuje widoczne dno i stopnie modelu.
  deck(k, R(20.4, 25.6, -13.6, -0.4), Y_POOL, 'machine', 0.27, {
    visible: false,
  });
  for (const rect of [
    R(20, 20.4, -14, 0),
    R(25.6, 26, -14, 0),
    R(20.4, 25.6, -14, -13.6),
    R(20.4, 25.6, -0.4, 0),
  ])
    deck(k, rect, Y_L0, MAT_MARBLE, 0.45, { visible: false });
  deck(k, R(20.55, 25.45, -1.13, -0.65), Y_L0 - 0.09, 'metal', 0.18, {
    visible: false,
  });
  k.fx('steam', 23.0, Y_L0 + 0.1, -10.5, 0.8);
  k.fx('steam', 23.0, Y_L0 + 0.1, -3.5, 0.8);

  // Leżanki basenowe `res_pool_lounger` (0.95 × 0.85 × 2.1 m) wzdłuż 22-metrowej wschodniej fasady na las
  // oraz po zachodniej stronie niecki (poza spawnami (23, 0, -12) i (23, 0, 1)).
  for (const z of [-14.2, -10.2, -6.2, -2.2])
    p.prop('res_pool_lounger', 28.2, z, Y_L0, -1);
  p.prop('res_pool_lounger', 18.2, -9.8, Y_L0, 1);
  p.prop('res_pool_lounger', 18.2, -4.2, Y_L0, 1);

  // Liściaste fikusy kadrują okna Ogrodu Zimowego i zostawiają widok na las.
  p.prop('res_ficus_planter', 23.0, -16.8, Y_L0, 0);
  p.prop('res_ficus_planter', 27.6, -16.8, Y_L0, 0);
  p.prop('res_ficus_planter', 18.4, -16.8, Y_L0, 0);
  p.prop('res_ficus_planter', 28.6, 0.4, Y_L0, -1);
  p.prop('res_ficus_planter', 18.0, 2.8, Y_L0, 0);

  // Kaskadowa Ściana Wodna Zen przy ścianie zachodniej (X = +16.6, Z = -7.0, między bramami Z = -14 i Z = +1).
  p.prop('res_zen_water_wall', 16.7, -7.0, Y_L0, 1);

  for (const z of [-15.0, -9.5, -4.5, 1.5]) {
    recessedLedStrip(k, 19.5, Y_L0_CEIL, z, 0);
    recessedLedStrip(k, 26.5, Y_L0_CEIL, z, 0);
  }
  ceilingCovePanel(k, 28.8, Y_L0_CEIL, -7.0, 0.45, 19.0);
}

/** R6 — Garaż Pancerny i Warsztat Pojazdowy (L0 SW, X ∈ [-30, -10], Z ∈ [4, 16], y = 0.0 m). */
function buildRoomR6(k, p) {
  // Główna osłona w centrum garażu: Pancerna Cyber-Limuzyna Pułkownika `res_armored_limo` (5.4 × 1.65 × 2.3 m)
  // na X = -20.0, Z = +9.2 (poza spawnem #9 (-20, 0, 13) i hazardem (-27.5, 0, 6.5)).
  p.prop('res_armored_limo', -20.0, 9.2, Y_L0, 0);

  // Ściana narzędziowa `res_garage_tool_wall` (3.4 × 2.2 × 0.45 m) na ścianie północnej (Z = +4.2)
  // ze stołem diagnostycznym, obok raportu Easter Egg #1 (`res_ee_run1_forklift_memo.webp` na X = -18.0).
  p.prop('res_garage_tool_wall', -16.8, 4.56, Y_L0);

  // Kolumna szybkiego ładowania EV (X = -24.2, Z = +13.5).
  p.prop('res_ev_charger_pillar', -24.2, 13.5, Y_L0);
  p.prop('res_drone_charging_dock', -28.2, 10.5, Y_L0, 1);
  p.prop('res_tactical_gun_cabinet', -10.7, 14.4, Y_L0, -1);
  p.prop('res_instrument_trolley', -16.2, 15.3, Y_L0, 2);
  p.prop('res_instrument_trolley', -14.4, 15.3, Y_L0, 2);
  p.prop('res_coat_closet', -12.45, 15.3, Y_L0, 2);

  deco(k, 'city_shutter', -29.75, Y_L0, 8.2, Q);
  deco(k, 'city_shutter', -29.75, Y_L0, 12.8, Q);
  deco(k, 'city_pipe_run', -29.74, Y_L0, 5.2, Q, 0.72);
  deco(k, 'city_ac_unit', -25.0, Y_L0 + 3.42, 15.8, PI);

  for (const x of [-26.0, -20.0, -14.0]) {
    recessedLedStrip(k, x, Y_L0_CEIL, 7.2, 0);
    recessedLedStrip(k, x, Y_L0_CEIL, 12.8, 0);
  }
  ceilingCovePanel(k, -20.0, Y_L0_CEIL, 14.8, 16.0, 0.45);
}

/** R7 — Pokój Ochrony Parteru i Zbrojownia Straży (L0 SE, X ∈ [10, 30], Z ∈ [4, 16], y = 0.0 m). */
function buildRoomR7(k, p) {
  // Konsole monitoringu obwodowego. Spawn #10 (22, 0, 13) osłania południowe ościeże.
  p.prop('res_recording_console', 18.0, 6.6, Y_L0, 2);
  p.prop('res_lounge_armchair', 18.0, 5.5, Y_L0, 0);
  p.prop('res_security_console', 18.0, 13.4, Y_L0, 0);
  p.prop('res_lounge_armchair', 18.0, 14.8, Y_L0, 2);
  p.prop('res_security_console', 13.6, 13.4, Y_L0, 2);
  p.prop('res_coat_closet', 14.9, 4.8, Y_L0);

  // Maty ćwiczebne straży na środku pokoju.
  rug(k, 17.6, 10, Y_L0, 9.6, 4.2, MAT_TATAMI);

  // Pylony emitera bramki laserowej `guardroom-armory-laser` (X = 24.0, Z: 6.0 -> 14.0).
  for (const z of [5.75, 14.25]) {
    p.reserve(R(23.75, 24.25, z - 0.25, z + 0.25), Y_L0);
    box(k, 24.0, Y_L0 + 0.6, z, 0.24, 1.2, 0.24, 'machine', {
      walkable: false,
    });
    box(k, 24.0, Y_L0 + 1.26, z, 0.28, 0.12, 0.28, 'neon_amber', {
      walkable: false,
    });
  }

  // Wschodni przedział Zbrojowni Straży (X ∈ [25.5, 29.5]): stojaki broni, pancerne szafy i stacja dronów.
  p.prop('res_tactical_gun_cabinet', 28.8, 7.2, Y_L0, -1);
  p.prop('res_tactical_gun_cabinet', 28.8, 10.0, Y_L0, -1);
  p.prop('res_tactical_gun_cabinet', 28.8, 12.8, Y_L0, -1);
  p.prop('res_tactical_gun_cabinet', 26.8, 14.8, Y_L0, 2);
  p.prop('res_drone_charging_dock', 28.7, 5.2, Y_L0);

  // Ściana monitorów CCTV `res_cctv_monitor_wall` na południowej ścianie R7 (Z = +15.78).
  deco(k, 'res_cctv_monitor_wall', 18.0, Y_L0 + 0.65, 15.61, PI);
  deco(k, 'wh_wall_terminal', 10.22, Y_L0 + 1.2, 6.2, Q);
  deco(k, 'mall_security_fixture', 10.22, Y_L0 + 1.25, 13.8, Q);

  for (const x of [14.0, 20.0, 26.0]) {
    recessedLedStrip(k, x, Y_L0_CEIL, 7.2, 0);
    recessedLedStrip(k, x, Y_L0_CEIL, 12.8, 0);
  }
  ceilingCovePanel(k, 20.0, Y_L0_CEIL, 14.8, 16.0, 0.45);
}

/** R8 — Biuro Pułkownika Vane'a „Gabinet Egzekutora” (L1, X ∈ [-12, 12], Z ∈ [-30, -18], y = +4.80 m). */
function buildRoomR8(k, p) {
  // 1. GŁÓWNA TABLICA ŚLEDCZA „OPERACJA ISKRA” `res_investigation_board_iskra` (3.2 × 1.8 × 0.22 m)
  // na centralnej ścianie północnej gabinetu (X = 0.0, Y = 5.85, Z = -29.78).
  p.prop('res_investigation_board_iskra', 0, -29.58, Y_L1 + 1.05);
  // Listwa mieści się między pionowymi listwami ściany i dolega do okładziny.
  box(k, 0, Y_L1 + 3.05, -29.72, 3.4, 0.08, 0.18, 'light_panel', {
    walkable: false,
  });

  // 2. Monumentalne Biurko Pułkownika Vane'a `res_colonel_desk` (3.0 × 1.15 × 1.35 m)
  // na X = 0.0, Z = -25.4 (poza spawnem #13 (0, 4.8, -22) i punktem B (0, 4.8, -24)) + fotel Pułkownika.
  p.prop('res_colonel_desk', 0, -25.4, Y_L1, 2);
  p.prop('res_lounge_armchair', 0, -26.8, Y_L1, 0);

  // Bramka biometryczna przy wejściu z Antresoli Salonu (Z = -19.2, prześwit 2.5 m na osi X = 0).
  biometricArch(k, p, 0, Y_L1, -19.2, 0);

  // 3. Zachodnia strefa gabinetowa VIP (X ∈ [-10.5, -3.5]):
  rug(k, -7.2, -23.5, Y_L1, 5.6, 6.2);
  p.prop('res_coffee_table_marble', -7.2, -23.5, Y_L1, 0);
  p.prop('res_lounge_armchair', -7.2, -21.3, Y_L1, 2);
  p.prop('res_lounge_armchair', -7.2, -25.7, Y_L1, 0);
  p.prop('res_bookshelf_wall', -9.2, -29.3, Y_L1, 0);
  p.prop('res_ficus_planter', -10.9, -18.9, Y_L1, 0);

  // 4. Wschodnia strefa odpraw taktycznych i tajnych akt (X ∈ [3.5, 10.5]):
  p.prop('res_holo_globe_stand', 6.5, -23.5, Y_L1, 0);
  p.prop('res_trophy_case_tall', 9.2, -18.65, Y_L1, 2);
  // Regał ze skrytką za plecami przesuwa mechanizm `vane-safe`.
  p.reserve(R(2.4, 5.8, -29.5, -28.9), Y_L1);
  box(k, 3.4, Y_L1 + 1.3, -29.66, 1.0, 1.0, 0.2, 'metal', { walkable: false });
  box(k, 3.4, Y_L1 + 1.3, -29.54, 0.34, 0.34, 0.05, 'neon_amber', {
    walkable: false,
  });
  p.prop('res_tactical_gun_cabinet', 10.8, -28.0, Y_L1, -1);
  p.prop('res_lounge_armchair', 6.5, -20.2, Y_L1, 2);
  p.prop('res_ficus_planter', 10.4, -21.2, Y_L1, 0);

  // Oprawy sufitowe pod stropem Biura R8 (y = 9.60 m).
  chandelierLinear(k, 0, Y_L1_CEIL, -24.0, 0);
  for (const x of [-7.2, 0, 7.2]) {
    recessedLedStrip(k, x, Y_L1_CEIL, -20.2, 0);
    recessedLedStrip(k, x, Y_L1_CEIL, -27.8, 0);
  }
  ceilingCovePanel(k, 0, Y_L1_CEIL, -29.0, 20.0, 0.45);
}

/** R9 — Biblioteka i Archiwum Prywatne (L1 W, X ∈ [-30, -12], Z ∈ [-30, -18], y = +4.80 m). */
function buildRoomR9(k, p) {
  // Dywan biblioteczny i 4 dwustronne podświetlane Regały Biblioteczne `res_bookshelf_wall` (3.2 × 2.8 × 0.75 m)
  // tworzące labirynt osłon CQB wokół spawnu #14 (-21, 4.8, -24).
  rug(k, -26.25, -24.0, Y_L1, 5.2, 7.2);
  p.prop('res_bookshelf_wall', -21.0, -27.2, Y_L1, 0);
  p.prop('res_bookshelf_wall', -21.0, -20.8, Y_L1, 0);
  p.prop('res_bookshelf_wall', -25.6, -29.3, Y_L1, 0);
  p.prop('res_bookshelf_wall', -25.6, -18.82, Y_L1, 2);

  // Strefa czytelnicza z Holo-Globusem `res_holo_globe_stand` i stolikiem z księgami Easter Egg #9.
  p.prop('res_holo_globe_stand', -25.8, -24.5, Y_L1, 0);
  p.prop('res_coffee_table_marble', -25.0, -21.2, Y_L1, 0);
  p.prop('res_lounge_armchair', -28.2, -24.0, Y_L1, 1);
  p.prop('res_side_table', -28.2, -22.6, Y_L1);
  deco(k, 'res_table_lamp', -28.2, Y_L1 + 0.57, -22.6);
  arcLamp(k, p, -28.2, -25.5, Y_L1, 1);
  p.prop('res_ottoman', -27.0, -22.7, Y_L1);
  p.prop('res_colonel_desk', -16.0, -24.0, Y_L1, -1);
  p.prop('res_lounge_armchair', -17.6, -24.0, Y_L1, 1);
  p.prop('res_decor_shelf', -13.29, -28.8, Y_L1);
  p.prop('res_ficus_planter', -28.4, -19.05, Y_L1, 1);
  p.prop('res_ficus_planter', -28.4, -28.95, Y_L1, 1);

  for (const x of [-26.0, -21.0, -16.0]) {
    recessedLedStrip(k, x, Y_L1_CEIL, -21.0, 0);
    recessedLedStrip(k, x, Y_L1_CEIL, -27.0, 0);
  }
  ceilingCovePanel(k, -28.8, Y_L1_CEIL, -24.0, 0.45, 10.0);
}

/** R10 — Sala Trofeów i Kolekcja Ostrzy „Sanktuarium Kurogane” (L1 E, X ∈ [12, 30], Z ∈ [-30, -18], y = +4.80 m). */
function buildRoomR10(k, p) {
  // Centralny Postument z Pancerzem Egzekutora `res_armor_display_stand` (1.6 × 2.35 × 1.2 m)
  // na X = +21.0, Z = -21.2 (chroniony od północy bramką laserową Z = -24.0, poza spawnem #15 (21, 4.8, -27)).
  p.prop('res_armor_display_stand', 21.0, -21.2, Y_L1, 0);

  // Pylony emitera bramki laserowej `trophy-room-security-laser` (Z = -24.0, X: 18.5 -> 23.5).
  for (const x of [18.25, 23.75]) {
    p.reserve(R(x - 0.25, x + 0.25, -24.25, -23.75), Y_L1);
    box(k, x, Y_L1 + 0.6, -24.0, 0.24, 1.2, 0.24, 'machine', {
      walkable: false,
    });
    box(k, x, Y_L1 + 1.26, -24.0, 0.28, 0.12, 0.28, 'neon_violet', {
      walkable: false,
    });
  }

  // 4 wysokie Pancerne Gabloty Trofeów `res_trophy_case_tall` (2.4 × 2.4 × 0.85 m).
  p.prop('res_trophy_case_tall', 21.5, -29.2, Y_L1, 0);
  p.prop('res_trophy_case_tall', 26.5, -29.2, Y_L1, 0);
  p.prop('res_trophy_case_tall', 21.5, -18.8, Y_L1, 2);
  p.prop('res_trophy_case_tall', 26.5, -18.8, Y_L1, 2);

  // Postument Zachodni (X = +16.5, Z = -24.0) z ostrzem z warsztatu Miry (Easter Egg #10):
  p.prop('res_blade_display_pedestal', 16.5, -24.0, Y_L1);

  // Postument Wschodni (X = +25.5, Z = -24.0) z próbką ze Zbiornika nr 04 z Sektora X-51 (Easter Egg #3):
  p.reserve(R(24.85, 26.15, -24.65, -23.35), Y_L1);
  box(k, 25.5, Y_L1 + 0.55, -24.0, 1.2, 1.1, 1.2, MAT_MARBLE, {
    walkable: false,
  });
  box(k, 25.5, Y_L1 + 1.06, -24.0, 1.24, 0.06, 1.24, 'neon_violet', {
    walkable: false,
  });

  // Dodatkowe stojaki prototypów przy ścianie wschodniej (X = +29.1).
  p.prop('res_trophy_case_tall', 29.1, -21.8, Y_L1, -1);
  p.prop('res_trophy_case_tall', 29.1, -26.2, Y_L1, -1);
  p.prop('res_blade_display_pedestal', 17.8, -20.5, Y_L1, 2);
  p.prop('res_tactical_gun_cabinet', 13.2, -29.2, Y_L1);

  chandelierLinear(k, 21.0, Y_L1_CEIL, -24.0, 0);
  for (const x of [16.0, 21.0, 26.0]) {
    recessedLedStrip(k, x, Y_L1_CEIL, -20.5, 0);
    recessedLedStrip(k, x, Y_L1_CEIL, -27.5, 0);
  }
  ceilingCovePanel(k, 28.8, Y_L1_CEIL, -24.0, 0.45, 10.0);
}

/** R11 — Sypialnia Pułkownika i Garderoba „Apartament Główny” (L1 NW, X ∈ [-24, 4], Z ∈ [-42, -30], y = +4.80 m). */
function buildRoomR11(k, p) {
  // 1. Strefa sypialniana (X ∈ [-24, -8], poza spawnem #16 (-14, 4.8, -39)):
  // Łoże Platformowe King-Size `res_master_bed_king` (2.8 × 1.25 × 2.6 m) na X = -14.0, Z = -35.2.
  rug(k, -14.0, -35.2, Y_L1, 5.2, 4.8);
  p.prop('res_master_bed_king', -14.0, -35.2, Y_L1, 0);

  // Narożnik wypoczynkowy NW przy panoramicznym oknie na las i lądowisko drona H-06.
  p.prop('res_luxury_sofa_l', -20.8, -35.5, Y_L1, 1);
  p.prop('res_bonsai_pedestal', -21.5, -40.2, Y_L1, 0);
  p.prop('res_ficus_planter', -22.2, -31.5, Y_L1, 0);
  rug(k, -20.5, -37.5, Y_L1, 5.0, 6.6);
  rug(k, -4.1, -36.0, Y_L1, 3.4, 3.4);
  p.prop('res_tv_acoustic_wall', -10.0, -30.55, Y_L1, 2);
  p.prop('res_lounge_armchair', -20.6, -38.7, Y_L1, 1);
  p.prop('res_side_table', -19.2, -38.7, Y_L1);
  arcLamp(k, p, -21.9, -38.45, Y_L1, 1);
  for (const x of [-16.2, -11.8]) {
    p.prop('res_nightstand', x, -35.7, Y_L1);
    deco(k, 'res_table_lamp', x + 0.1, Y_L1 + 0.58, -35.72);
  }
  p.prop('res_ottoman', -14.0, -32.8, Y_L1);

  // 2. Przeszklona Garderoba Walk-In (X ∈ [-8, 4]):
  // 2 szafy `res_wardrobe_glass` (3.2 × 2.4 × 0.85 m), ścianka ekspozycyjna na X = +1.5, Z = -36.0 (nośnik EE-02!)
  // oraz gablota zegarków `res_luxury_watch_case`.
  // Szafy przy wschodniej i południowej ścianie, żeby pas wzdłuż szyby północnej był wolny.
  p.prop('res_wardrobe_glass', 3.25, -32.1, Y_L1, -1);
  p.prop('res_wardrobe_glass', 0.3, -30.76, Y_L1, 2);
  p.prop('res_luxury_watch_case', -8.8, -35.5, Y_L1, 1);
  p.prop('res_ottoman', -4.2, -36.0, Y_L1);
  p.prop('res_abstract_sculpture', -6.4, -40.2, Y_L1);
  p.prop('res_bonsai_pedestal', -1.6, -40.4, Y_L1, 0);

  p.reserve(R(1.25, 1.75, -37.4, -34.6), Y_L1);
  box(k, 1.5, Y_L1 + 1.4, -36.0, 0.36, 2.8, 2.6, MAT_WALNUT, {
    walkable: false,
  });
  box(k, 1.5, Y_L1 + 2.76, -36.0, 0.42, 0.08, 2.68, 'light_panel', {
    walkable: false,
  });

  for (const x of [-20.0, -14.0, -7.0, -1.0]) {
    recessedLedStrip(k, x, Y_L1_CEIL, -33.0, 0);
    recessedLedStrip(k, x, Y_L1_CEIL, -39.0, 0);
  }
  ceilingCovePanel(k, -10.0, Y_L1_CEIL, -40.8, 24.0, 0.45);
}

/** R12 — Prywatne Spa, Sauna i Łazienka Marmurowa (L1 NE, X ∈ [4, 24], Z ∈ [-42, -30], y = +4.80 m). */
function buildRoomR12(k, p) {
  // 1. Przeszklona Kabina Sauny Cedrowej `res_sauna_cabin` (2.8 × 2.4 × 2.2 m) w narożniku SE (X = +21.2, Z = -32.2).
  p.prop('res_sauna_cabin', 21.2, -32.2, Y_L1, 2);

  // 2. Monolityczna Wolnostojąca Wanna Kamienna przed północnym oknem na las (X = +14.0, Z = -39.2) z parą `steam`.
  p.prop('res_freestanding_tub', 14.0, -39.2, Y_L1);
  k.fx('steam', 14.0, Y_L1 + 0.9, -39.2, 0.7);
  p.prop('res_marble_vanity', 12.0, -30.65, Y_L1, 2);

  p.prop('res_pool_lounger', 8.2, -39.2, Y_L1, 0);
  p.prop('res_pool_lounger', 19.6, -39.2, Y_L1, 0);
  p.prop('res_ficus_planter', 22.2, -36.5, Y_L1, -1);
  p.prop('res_ficus_planter', 5.1, -41.1, Y_L1, 0);

  for (const x of [8.5, 14.0, 19.5]) {
    recessedLedStrip(k, x, Y_L1_CEIL, -33.0, 0);
    recessedLedStrip(k, x, Y_L1_CEIL, -39.0, 0);
  }
  ceilingCovePanel(k, 14.0, Y_L1_CEIL, -40.8, 17.0, 0.45);
}

/** R13 — Sala Tortur i Przesłuchań „Komora Wydobywania Danych” (Piwnica B SW, X ∈ [-28, -10], Z ∈ [16, 32], y = -4.80 m). */
function buildRoomR13(k, p) {
  // 1. Centrum Sali Tortur (X = -19.0, Z = +24.0 — poza spawnem #17 (-22, -4.8, 24)):
  // Fotel Przesłuchań z Pasami `res_interrogation_chair` (1.25 × 1.45 × 1.35 m),
  // Krata Odpływowa w posadzce pod fotelem oraz nisko zawieszona zimno-biała Lampa Przesłuchań (`light_panel`).
  p.prop('res_interrogation_chair', -19.0, 24.0, Y_B, 0);
  prop(k, 'res_floor_drain_grate', -19.0, 24.0, Y_B - 0.052, 0, {
    walkable: true,
  });
  box(k, -19.0, -0.455, 24.0, 0.06, 0.91, 0.06, 'metal', {
    ceiling: true,
    walkable: false,
  });
  deco(k, 'res_interrogation_lamp', -19.0, -1.54, 24.0);

  p.prop('res_instrument_trolley', -16.2, 24.0, Y_B, 0);
  p.prop('res_instrument_trolley', -19.0, 20.8, Y_B, 0);

  // 3. Klatka Przetrzymywania Więźniów `res_holding_cage_bars` (4.0 × 3.4 × 0.22 m × 3) wzdłuż ściany południowej (Z = +28.8):
  for (const x of [-24.0, -20.0, -16.0]) holdingCageBars(k, p, x, Y_B, 28.8, 0);
  // Belka nadprożowa nad kratami celi (y = -1.4..0.0 m) i boczne domknięcie celi na X = -14.0.
  box(k, -20.0, -0.7, 28.8, 12.0, 1.4, 0.32, MAT_BUNKER, {
    walkable: false,
  });
  p.reserve(R(-14.2, -13.8, 28.8, 32.0), Y_B);
  box(k, -14.0, Y_B + 2.4, 30.4, 0.36, 4.8, 3.2, MAT_BUNKER, {
    walkable: false,
  });
  p.prop('res_ottoman', -24.0, 30.8, Y_B, 0);
  p.prop('res_ottoman', -16.0, 30.8, Y_B, 0);

  // 4. Lustro Weneckie na ścianie zachodniej (X = -27.76, Z = +24.0) oraz Konsola Nagrań `res_recording_console`
  // (X = -26.2, Z = +24.0 — 3.75 m na zachód od spawnu #17 (-22, -4.8, 24)).
  deco(k, 'res_oneway_mirror', -27.655, Y_B + 0.8, 24.0, Q);
  p.prop('res_recording_console', -26.2, 24.0, Y_B, 1);
  p.prop('res_lounge_armchair', -24.9, 24.0, Y_B, -1);

  // Północna strefa aparatury i archiwum przesłuchań (Z ∈ [16.5, 19.5]).
  p.prop('res_tactical_gun_cabinet', -26.2, 17.0, Y_B);
  p.prop('lab_cryo_server_rack', -23.2, 17.0, Y_B, 0);
  p.prop('res_recording_console', -15.5, 17.2, Y_B);
  deco(k, 'city_pipe_run', -27.74, Y_B, 19.0, Q, 0.72);
  deco(k, 'city_ac_unit', -20.0, Y_B + 3.42, 16.2, 0);
  deco(k, 'wh_wall_terminal', -10.22, Y_B + 1.2, 24.0, -Q);

  for (const x of [-24.0, -19.0, -14.0]) {
    recessedLedStrip(k, x, Y_B_CEIL, 19.5, 0);
    if (x !== -19.0) recessedLedStrip(k, x, Y_B_CEIL, 24.0, 0);
    recessedLedStrip(k, x, Y_B_CEIL, 27.5, 0);
  }
}

/** R14 — Prywatna Winiarnia i Degustatornia „Krypta Roczników” (Piwnica B Center, X ∈ [-10, 10], Z ∈ [16, 32], y = -4.80 m). */
function buildRoomR14(k, p) {
  // Portal szybu windy Stop 0 (Piwnica B, doorSide: "s", Z = 16.3), nadproże i panel wezwania (+1.65, -4.8, 16.42).
  box(k, 0, Y_B + 4.0, 16.45, 3.24, 1.6, 0.28, MAT_CONCRETE, {
    walkable: false,
  });
  deco(k, 'res_elevator_shaft_door', 0, Y_B, 16.3, 0);
  elevatorCallPanel(k, 1.65, Y_B, 16.61, 0);

  // Kamienno-dębowy Stół Degustacyjny w centrum Winiarni (X = 0.0, Z = +26.2 — poza spawnem #18 (0,-4.8,21) i punktem C (0,-4.8,24))
  // z kartą degustacyjną Easter Egg #7 (`res_ee_vintage_2048_wine.webp`).
  rug(k, 0, 26.6, Y_B, 5.0, 4.0);
  p.prop('res_tasting_island', 0, 26.2, Y_B);
  for (const x of [-1.0, 1.0]) p.prop('res_bar_stool', x, 27.6, Y_B, 2);

  // 4 podświetlane Ścienne Regały na Wino `res_wine_rack_wall` (3.2 × 2.8 × 0.65 m):
  // 2 przy ścianie południowej (Z = 31.3) oraz 2 wzdłuż wewnętrznych policzków Klatek Schodowych #1 i #2 (X = ±4.5).
  p.prop('res_wine_rack_wall', -3.2, 31.3, Y_B, 2);
  p.prop('res_wine_rack_wall', 3.2, 31.3, Y_B, 2);
  p.prop('res_wine_rack_wall', -4.5, 22.5, Y_B, 1);
  p.prop('res_wine_rack_wall', 4.5, 22.5, Y_B, -1);

  // Dębowe leżnie beczek wina (X = ±4.3, Z = 27.2) oraz zabudowa pod niższym biegiem schodów (Z ∈ [21.5, 26.2], wys. 1.7 m)
  // — strefa Z ∈ [16.0, 21.0] pod górnym biegiem pozostaje w 100% otwarta dla północnych bram Z = 18.4!
  for (const sx of [-1, 1]) {
    p.prop('res_wine_barrel_rack', sx * 4.3, 27.2, Y_B, sx < 0 ? 1 : -1);
  }
  p.prop('res_side_table', -3.7, 20.4, Y_B);
  p.prop('res_ottoman', -2.7, 20.3, Y_B);
  p.reserve(R(-8.4, -5.2, 21.5, 26.2), Y_B);
  p.reserve(R(5.2, 8.4, 21.5, 26.2), Y_B);

  for (const x of [-3.0, 0, 3.0]) {
    recessedLedStrip(k, x, Y_B_CEIL, 19.5, 0);
    recessedLedStrip(k, x, Y_B_CEIL, 25.0, 0);
    recessedLedStrip(k, x, Y_B_CEIL, 30.0, 0);
  }
}

/** R15 — Podziemny Bunkier Ochrony, Serwerownia i Śluza Ewakuacyjna (Piwnica B SE, X ∈ [10, 28], Z ∈ [16, 32], y = -4.80 m). */
function buildRoomR15(k, p) {
  // 1. Wielka Ściana Monitorów CCTV `res_cctv_monitor_wall` (4.0 × 2.4 × 0.25 m) na ścianie wschodniej (X = +27.78, Z = +21.5).
  deco(k, 'res_cctv_monitor_wall', 27.61, Y_B + 0.65, 21.5, -Q);

  // 2. Szafy serwerowe Orbis Grid wokół pola wyładowań UPS `bunker-ups-discharge` (23.5, -3.8, 25.0).
  for (const x of [21.5, 23.5, 25.5])
    p.prop('off_office_server_rack', x, 17.2, Y_B, 0);
  p.prop('lab_cryo_server_rack', 23.5, 29.8, Y_B, 2);
  p.prop('lab_cryo_server_rack', 25.8, 29.8, Y_B, 2);
  deco(k, 'city_vent_grate', 23.5, Y_B, 25.0, 0);

  // 3. Konsole dowodzenia bunkrem tworzące szykanę przed śluzą ewakuacyjną `exit` (19, -3.3, 32.5),
  // z zachowaniem pełnego odstępu od spawnów #19 (16, -4.8, 21), #20 (19, -4.8, 29) oraz beczki (14, -4.8, 29.5).
  p.prop('res_recording_console', 19.5, 21.0, Y_B, 1);
  p.prop('res_lounge_armchair', 20.8, 21.0, Y_B, -1);
  p.prop('res_security_console', 16.0, 25.2, Y_B, 2);
  p.prop('res_lounge_armchair', 16.0, 23.8, Y_B, 0);
  p.prop('res_tactical_gun_cabinet', 13.5, 16.8, Y_B, 0);
  p.prop('res_tactical_gun_cabinet', 11.2, 24.0, Y_B, 1);

  // Stół taktyczny z hologramem sektora i dok dronów patrolowych — bunkier nie może mieć pustej posadzki.
  p.prop('res_holo_globe_stand', 13.8, 20.6, Y_B, 0);
  p.prop('res_drone_charging_dock', 12.4, 27.6, Y_B, 1);
  p.prop('res_coat_closet', 26.6, 24.0, Y_B, -1);
  deco(k, 'city_ac_unit', 24.0, Y_B + 3.42, 16.2, 0);
  deco(k, 'city_pipe_run', 27.74, Y_B, 29.0, -Q, 0.72);
  deco(k, 'wh_wall_terminal', 10.22, Y_B + 1.2, 21.7, Q);
  deco(k, 'mall_security_fixture', 13.6, Y_B + 1.25, 31.78, PI);

  for (const x of [14.0, 19.0, 24.0]) {
    recessedLedStrip(k, x, Y_B_CEIL, 19.5, 0);
    recessedLedStrip(k, x, Y_B_CEIL, 24.5, 0);
    recessedLedStrip(k, x, Y_B_CEIL, 29.5, 0);
  }
}

export function buildRooms(k, placer) {
  buildRoomR1(k, placer);
  buildRoomR2(k, placer);
  buildRoomR3(k, placer);
  buildRoomR4(k, placer);
  buildRoomR5(k, placer);
  buildRoomR6(k, placer);
  buildRoomR7(k, placer);
  buildRoomR8(k, placer);
  buildRoomR9(k, placer);
  buildRoomR10(k, placer);
  buildRoomR11(k, placer);
  buildRoomR12(k, placer);
  buildRoomR13(k, placer);
  buildRoomR14(k, placer);
  buildRoomR15(k, placer);
}
