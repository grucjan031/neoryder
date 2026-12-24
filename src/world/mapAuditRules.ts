import { tuning } from '../core/tuning';
import { SIM_DT } from '../core/loop';

// Kontroler najpierw aktualizuje prędkość, a dopiero potem przesuwa kapsułę.
function standingJumpHeight() {
  const p = tuning.player;
  let height = 0;
  let velocity = p.jumpVelocity;
  while (velocity > 0) {
    velocity +=
      tuning.physics.gravity *
      SIM_DT *
      (velocity < p.apexSpeedThreshold ? p.apexGravityMult : 1);
    height += Math.max(0, velocity) * SIM_DT;
  }
  return height;
}

export const canonicalRule = (id: string) =>
  id === 'meshWithoutCollision' ? 'noCollisionLargeProp' : id;

export const thresholds = {
  contact: 0.18,
  anchor: 0.32,
  wallMount: 0.65,
  edge: 0.35,
  largeHeight: 0.6,
  largeBase: 0.5,
  penetration: 0.22,
  duplicate: 0.015,
  outerWallMargin: 2,
  minSaturation: 0.55,
  minValue: 0.5,
  hueDistance: 13,
  headroom: tuning.player.capsuleHeight + 0.08,
  passage: 2 * tuning.player.capsuleRadius + 0.08,
  step: tuning.player.stepHeight,
  jump: standingJumpHeight(),
  safeDrop: tuning.missions.pion.fallRecoverM,
  cell: tuning.elevator.navCellM,
  drop: 3,
  fixture: 0.6,
  decal: 0.06,
  warnScore: 50,
  mergeRadius: 3,
  modelFraction: 0.35,
  signClearance: 0.3,
  plane: 0.002,
  lights: tuning.city.maxLights,
  lightRadius: 12,
  illumination: 0.12,
  view: 40,
  cameraStep: 4,
  directions: 8,
  halfFov: Math.PI / 4,
  draws: 650,
  // Dopasowanie do sześciu nieruchomych kamer RenderInfoProbe M18/M19 (tabela w docs/audits).
  drawCalibration: 1.4866,
  drawOverhead: 121.176,
  batchTriangles: tuning.arena.batchTriangleBudget,
  batchSize: tuning.level.staticCellSizeM,
  coverHeight: 1,
  coverRadius: tuning.enemies.coverRadiusM,
  minSpawn: tuning.modes.conquest.minSpawnDistanceM,
  mapLights: 64,
  frameTriangles: 1_000_000,
  routeDistance: 1.5,
  cameraNear: 3,
  cameraFar: 7,
  cameraHalfFov: (tuning.camera.fov * Math.PI) / 360,
  eye: tuning.player.eyeHeight,
  allowedPairs: [
    ['table', 'chair'],
    ['desk', 'chair'],
    // Celowo spiętrzony gruz i porzucone graty (pustostan run20).
    ['pst_rubble', 'pst_rubble'],
    ['pst_rubble', 'crate'],
    ['pst_bottles', 'pst_bottles'],
    // Korony palm i bananowców nad ławkami i latarniami alejek, lampa wzrostu nad kapsułą (run19).
    ['bio_palm', 'bio_bench'],
    ['bio_palm', 'bio_lamp'],
    ['bio_palm', 'bio_totem'],
    ['bio_banana', 'bio_lamp'],
    ['bio_banana', 'bio_totem'],
    ['bio_fern', 'bio_lamp'],
    ['bio_bush', 'bio_lamp'],
    ['bio_grow_lamp', 'bio_pod'],
    ['bio_palm', 'grow_lamp'],
    // Pamiątki stoją na półkach otwartej gabloty (kryjówka).
    ['kz_trophy_', 'kz_trophy_case'],
  ] as readonly (readonly string[])[],
};

export const WALL_FIXTURES = new Set([
  'met_wall_tile_arch',
  'met_cable_bundle_wall',
  'met_departure_board',
  'kz_departure_board',
  'met_station_clock',
  'kz_station_clock',
  'met_ladder_steel',
  'bw_stn_locker_wall',
  'bw_stn_departure_board',
  'bw_stn_ticket_window',
  'bw_elevator_shaft_door',
  'bw_elevator_call_panel',
  'res_forest_glass_facade',
  'res_interior_door_frame',
  'res_elevator_shaft_door',
  'res_elevator_call_panel',
  'res_investigation_board_iskra',
  'res_cctv_monitor_wall',
  'res_wine_rack_wall',
  'res_bookshelf_wall',
  'res_garage_tool_wall',
  'res_wall_art_triptych',
  'res_oneway_mirror',
  'res_holding_cage_bars',
  'bw_targ_cold_door',
  'bw_targ_drawer_wall',
  'bw_door_portal',
  'bw_curtain_wall_frame',
  'bw_pharmacy_dispenser',
  'city_ac_unit',
  'city_awning',
  'city_fire_escape',
  'city_pipe_run',
  'city_door',
  'city_shutter',
  'city_ad_screen',
  'city_sign_box',
  'city_neon_sign_frame',
  'wh_wall_terminal',
  'mall_storefront',
  'mall_shutter_grille',
  'mall_shoe_wall',
  'mall_security_fixture',
  'mall_floor_sign',
  'mall_entrance_doors',
  'lab_blast_door_frame',
  'lab_observation_window',
  'lab_corkboard_evidence',
  'lab_decon_shower',
  'lab_hazmat_suit_rack',
  'off_facade_mullion',
  'off_glass_partition_wall',
  'off_glass_partition_door',
  'off_elevator_shaft_door',
  'off_elevator_call_panel',
  'off_conf_screen_wall',
  'off_whiteboard_wall',
  'off_acoustic_wall_panel',
]);
// Ramy grodzi i bramki skanerów stoją na podłodze, ale w środku podstawy mają celowy otwór przejścia.
export const PASSAGE_FIXTURES = new Set([
  'met_wall_tile_arch',
  'met_tunnel_portal',
  'kz_tunnel_portal',
  'bw_stn_ticket_gate',
  'bw_stn_scanner_arch',
  'bw_elevator_shaft_door',
  'res_interior_door_frame',
  'res_elevator_shaft_door',
  'res_holding_cage_bars',
  'res_biometric_arch',
  'bw_targ_gate',
  'bw_door_portal',
  'bw_entry_scanner',
  'bw_freight_lift_frame',
  'lab_blast_door_frame',
  'lab_bio_scanner_gate',
  'off_glass_partition_door',
  'off_elevator_shaft_door',
  'off_security_turnstile',
  // Wyłomy w murze pustostanu: poszarpane obrzeże otworu, przez który się przechodzi.
  'pst_breach_2x2_2',
  'pst_breach_3x2_6',
]);
export const CEILING_FIXTURES = new Set([
  'met_vault_rib',
  'met_vault_coffer_bay',
  'met_pipe_run_ceiling',
  'kz_pipe_run',
  'met_lamp_pendant',
  'met_grate_ceiling',
  'met_hanging_banner',
  'bw_stn_hall_clock',
  'bw_stn_pendant_lamp',
  'res_chandelier_linear',
  'res_interrogation_lamp',
  'res_recessed_led_strip',
  'bw_targ_paper_lantern',
  'bw_targ_hanging_rack',
  'bw_ceiling_panel',
  'wh_ceiling_lamp',
  'mall_ceiling_panel',
  'mall_skylight',
  'mall_hanging_banner',
  'lab_ceiling_strip',
  'lab_ceiling_manifold',
  'off_ceiling_light_panel',
  'off_linear_baffle_light',
]);
// Nazwane wyjątki interpretują dane autora przed oceną geometrii.
export const exceptions = {
  // Puste obwiednie ram, pomostów, otwartych wagonów i rusztowań.
  hollow:
    /(?:arch(?:_|$)|frame|scaffold|car_open|canopy|shell|mast|pylon|vault_rib|crane|gantry|roof_truss|tent_dome|_deck|catenary|cable_span|lantern_string|pst_hole_|pst_breach_|mtr_tunnel|bio_dome|bio_plinth|bio_skywalk|run28_bow|run29_(?:gate|carousel|coaster|face|wheel|control|stall|tent|photo))/,
  // Osadzane w elewacji, suficie lub posadzce elementy instalacji.
  embedded:
    /(?:wall_|_wall|ceiling|shutter|city_door|pipe_run|mullion|junction_box|track_straight|snow_drift|chandelier|busbar)/,
  // Punkty na końcach kabla sprawdzamy zamiast wypełniać jego obwiednię.
  suspended: /(?:pendant|hanging|chandelier|lantern_string|cable_span)/,
  // Rośliny, skały i brzegi stawu w dżungli zachodzą na siebie z założenia (biosfera run19).
  vegetation:
    /bio_(?:fern|bush|flowers|mushrooms|palm|banana|bamboo|giant_tree|vine|liana|moss|rock|pond|cliff)/,
  // Modele z licem pod szyld cofniętym za wystające listwy ramy (brama biosfery run19, automaty i stoły run28).
  signMounts:
    /^(?:bio_gate|run28_slot_[abc]|run28_poker_table|run29_stall_shoot|run29_photo)$/,
  // Unoszące się drony patrolowe: lecą w powietrzu z założenia.
  airborne: /drone/,
  // Modele, na których można oprzeć wyposażenie.
  deck: /(?:deck|platform|walkway|stairs|staircase|catwalk|escalator)/,
  // Nakładki renderowane na geometrii, panele i efekty holograficzne.
  decalLayer: (d: {
    polygonOffset?: boolean;
    noOutline?: boolean;
    layer?: string;
  }) => d.polygonOffset || d.noOutline || d.layer === 'decal',
  // Krawędzie z deklaracją otwarcia, kill plane lub otwartą windą w danych.
  openEdge: 'open',
  // Poręcz lub barierka modelowa przecinająca wyjście poza płytę.
  railing: /(?:rail|barrier|fence)/,
  // W misji tabelę ogólną zastępuje fala spotkania. Przy windzie punkt wylicza runtime.
  inactiveSpawnPool: (path: string, encounters: number) =>
    encounters > 0 && path.startsWith('spawnPoints['),
  // Teksturowane znaki, hologramy i panele są osobną warstwą renderu.
  overlayGroups: [
    'signs',
    'panels',
    'neonTexts',
    'displayPanels',
    'decals',
  ] as const,
  // Pod belką sprawdzamy faktyczny ślad trasy w obrysie, a nie sąsiednią alejkę.
  // Brak świadka z trasy obniża ocenę do statystyki.
  hiddenVisibility: 0.35,
  // Pomiary GPU istnieją dla tych dwóch układów.
  calibratedMaps: new Set(['m18-strojenie', 'm19-pion']),
  // Sam obraz bez napisu lub klucza tekstury napisu nie wymaga wolnego lica.
  // Nazwy tekstowych oznaczeń z tools/textures/catalog.json. Nieznane obrazy wymagają jawnego text.
  textTexture:
    /^(?:hotel|bar_24h|karaoke|sake|open|cat_cafe|implants|bar_mleczny|kebab|tattoo|arcade|beer|repair|iskra|metro|warsztat|sign_bar|(?:mall|lab|floor|off|med_sign|targ_sign|stn_sign|fus)_[a-z0-9_]+|res_(?!art_neon_forest)[a-z0-9_]+)$/,
};
export const rules = {
  noCollisionLargeProp: 'Duży model bez kolidera przy podstawie',
  floatingObject: 'Brak styku lub zaczepienia',
  outOfBounds: 'Poza obrysem podłogi',
  overlap: 'Duplikat lub przenikanie obwiedni',
  forbiddenColor: 'Barwa zarezerwowana w otoczeniu',
  emptyRoom: 'Brak warstwy oprawy',
  lowHeadroom: 'Za mały prześwit nad podłogą',
  narrowPassage: 'Przesmyk węższy od kapsuły z marginesem',
  stairsUnderpass: 'Dostęp pod biegiem schodów',
  stairsNoLanding: 'Brak dojścia do końca rampy',
  // Spawn wymaga podłoża i wolnej pozycji. Wróg musi móc spotkać gracza
  // na dostępnej powierzchni albo ostrzelać ją ze swojego stanowiska.
  unreachable: 'Brak dojścia do celu lub kontaktu spawnu z trasą gracza',
  oneWayPit: 'Zeskok na dno bez drogi wyjścia',
  fallOff: 'Niezabezpieczona krawędź',
  modelInWall: 'Model przenika bryłę statyczną',
  modelFloating: 'Model bez podparcia',
  modelSunk: 'Podstawa modelu pod podłogą',
  modelInModel: 'Przenikające się modele',
  collisionWithoutMesh: 'Kolider bez opisu i widocznej geometrii',
  meshWithoutCollision: 'Duża dekoracja bez kolizji',
  blockingTheRoute: 'Model zwęża przejście',
  lampWithoutFixture: 'Światło bez pobliskiej oprawy',
  decalFloating: 'Naklejka oderwana od powierzchni',
  signFacingWall: 'Zasłonięte lico szyldu',
  doorToWall: 'Drzwi bez wolnego dojścia po obu stronach',
  zFighting: 'Pokrywające się lica różnych materiałów',
  lightBudget: 'Przekroczenie budżetu świateł',
  darkCombatZone: 'Niskie szacowane oświetlenie walki',
  drawBudget: 'Budżet wywołań rysowania',
  triangleBudget: 'Budżet trójkątów w kadrze',
  noCover: 'Brak osłony przy walce',
  spawnTooClose: 'Spawn zbyt blisko wejścia',
  spawnInView: 'Spawn widoczny z wejścia',
  sniperNoLine: 'Stanowisko bez ostrzału lub brak osłony gracza',
  objectiveNoMarker: 'Cel bez widocznego znacznika',
};
export type Rule = keyof typeof rules;
// Obwiednia i pomiar bez renderu dają częściowe potwierdzenie. Przy granicy
// tolerancji pewność wynosi 0,5, a od dwukrotnego przekroczenia 0,8.
export function geometricConfidence(value: number, limit: number) {
  return 0.5 + 0.3 * Math.max(0, Math.min(1, value / limit - 1));
}
export function ruleWeight(rule: Rule) {
  if (
    [
      'unreachable',
      'oneWayPit',
      'fallOff',
      'lowHeadroom',
      'stairsNoLanding',
      'narrowPassage',
      'blockingTheRoute',
      'spawnTooClose',
      'spawnInView',
      'objectiveNoMarker',
      'noCover',
      'sniperNoLine',
      'doorToWall',
      'stairsUnderpass',
    ].includes(rule)
  )
    return 100;
  if (
    [
      'noCollisionLargeProp',
      'meshWithoutCollision',
      'modelInWall',
      'modelInModel',
      'floatingObject',
      'modelSunk',
      'modelFloating',
      'overlap',
      'collisionWithoutMesh',
      'outOfBounds',
    ].includes(rule)
  )
    return 85;
  if (
    ['emptyRoom', 'forbiddenColor', 'darkCombatZone', 'lightBudget'].includes(
      rule,
    )
  )
    return 55;
  return 70;
}
// Mniej niż pięć potwierdzonych usterek w dziesięciu punktach próby Z2.
// Zachowujemy pomiary, aby można było wrócić do nich po uzupełnieniu danych.
export const statisticalRules = new Set<Rule>([
  'blockingTheRoute',
  'doorToWall',
  'fallOff',
  'lampWithoutFixture',
  'modelSunk',
  'narrowPassage',
  'noCover',
  'stairsUnderpass',
]);
const errorRules = new Set<Rule>([
  'noCollisionLargeProp',
  'meshWithoutCollision',
  'unreachable',
  'forbiddenColor',
  'objectiveNoMarker',
]);
export const ruleCatalog = Object.fromEntries(
  (Object.keys(rules) as Rule[]).map((id) => [
    id,
    {
      id,
      description: rules[id],
      severity: errorRules.has(id) ? 'error' : 'warn',
    },
  ]),
) as Record<
  Rule,
  { id: Rule; description: string; severity: 'error' | 'warn' }
>;
