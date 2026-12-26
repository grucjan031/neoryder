import { z } from 'zod';

/**
 * Kontrakt oprawy wizualnej pokoju i areny (ADR 0006 „Neon Noir”).
 * Wszystko tutaj jest kosmetyczne: nie tworzy colliderów, nie wpływa na walidację
 * osiągalności ani na symulację. Przeszkody to nadal bloki układu.
 */

const finite = z.number().finite();
const positive = z.number().finite().positive();
const nonnegative = z.number().finite().nonnegative();
const unit = z.number().finite().min(0).max(1);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** Id tekstury: nazwa pliku bez rozszerzenia (np. `ramen_bar`). */
const textureId = z.string().regex(/^[a-z0-9_]+$/);

const vec3 = z.object({ x: finite, y: finite, z: finite });
const size2 = z.object({ w: positive, h: positive });
const size3 = z.object({ x: positive, y: positive, z: positive }).strict();
/** Wspólny zegar ruchomych elementów; mechanizm może go zatrzymać (efekt `line`). */
const lineId = z.string().regex(/^[a-z0-9_-]+$/);

export const setPieceSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('searchlight'),
      blocksBullets: z.boolean().optional(),
      position: vec3,
      yaw: finite,
      sweepRad: nonnegative.max(Math.PI),
      tiltRad: positive.max(Math.PI / 2),
      periodS: positive,
    })
    .strict(),
  z.object({
    kind: z.literal('fusionReactor'),
    blocksBullets: z.boolean().optional(),
    position: vec3,
    yaw: finite.optional(),
    scale: positive.optional(),
  }),
  z
    .object({
      kind: z.literal('departureBoard'),
      blocksBullets: z.boolean().optional(),
      position: vec3,
      size: size2,
      yaw: finite.optional(),
      rows: z.array(z.string().min(1)).min(1).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('lightShaft'),
      blocksBullets: z.boolean().optional(),
      position: vec3,
      size: z.object({ x: positive, y: positive, z: positive }),
      // Trzecia barwa: szare światło przed wschodem (świt w kryjówce).
      color: z.enum(['#fff1d6', '#3d7bff', '#b4c2f0']),
      intensity: positive,
    })
    .strict(),
  z
    .object({
      kind: z.literal('waterSurface'),
      blocksBullets: z.boolean().optional(),
      position: vec3,
      size: z.object({ x: positive, z: positive }),
      drips: z.array(vec3).optional(),
      /** Nieregularny brzeg: największe cofnięcie linii wody od prostokąta `size` (m). */
      shoreM: positive.optional(),
      /** Prostopadłościan wnętrza (świat): odbicia z poprawną perspektywą zamiast mapy otoczenia. */
      reflectBox: z.object({ min: vec3, max: vec3 }).strict().optional(),
      /** Barwa podświetlonej wody w niecce; bez niej tafla jest prawie czarna. */
      tint: z
        .string()
        .regex(/^#[0-9a-f]{6}$/i)
        .optional(),
      /** Tafla eliptyczna wpisana w `size` (okrągłe misy i balie). */
      round: z.boolean().optional(),
    })
    .strict(),
  // Pionowe tafle luster ze wspólną sondą w `position`; odbicie jest statyczne i nie pokazuje postaci.
  z
    .object({
      kind: z.literal('mirror'),
      blocksBullets: z.boolean().optional(),
      position: vec3,
      reflectBox: z.object({ min: vec3, max: vec3 }).strict(),
      panes: z
        .array(
          z
            .object({
              position: vec3,
              /** Lico tafli: 0 = +Z. */
              yaw: finite,
              w: positive,
              h: positive,
            })
            .strict(),
        )
        .min(1),
    })
    .strict(),
  // Model jeżdżący po szynie między dwoma punktami z postojem na końcach; kolizję pocisków ma ruchomą.
  z
    .object({
      kind: z.literal('shuttle'),
      blocksBullets: z.boolean().optional(),
      model: textureId,
      position: vec3,
      to: vec3,
      yaw: finite.optional(),
      scale: positive.optional(),
      /** Czas przejazdu tam i z powrotem razem z postojami. */
      periodS: positive,
      /** Udział czasu spędzany na postojach. */
      holdShare: unit.optional(),
      /** Przystanki po drodze (równe odcinki); brak = tylko końce. */
      stops: z.number().int().min(1).max(12).optional(),
      phase: unit.optional(),
      drive: lineId.optional(),
      /** Bryła zatrzymująca postacie (spód w początku modelu); czeka, aż ktoś zejdzie z drogi. Wymaga `drive`. */
      solid: size3.optional(),
      /** Dźwięk przy każdym dojeździe do `to` (prasa, drzwi). */
      cue: z.enum(['stop', 'impact', 'move', 'steam']).optional(),
    })
    .strict()
    .refine((d) => !d.solid || d.drive, 'Pełna bryła wymaga własnej linii.'),
  // Przenośnik: `count` nośników w równych odstępach na wspólnym torze (taśma, kolej podwieszana, spirala).
  z
    .object({
      kind: z.literal('conveyor'),
      blocksBullets: z.boolean().optional(),
      model: textureId,
      /** Początek układu toru; punkty `path` są względem niego. */
      position: vec3,
      path: z.array(vec3).min(2).max(240),
      /** Tor zamknięty; otwarty zaczyna się i kończy wewnątrz maszyn albo za ścianą. */
      closed: z.boolean().optional(),
      /** Ramię zaokrąglenia narożników toru. */
      cornerM: nonnegative.optional(),
      count: z.number().int().min(1).max(64),
      /** Czas przejazdu o jeden odstęp między nośnikami. */
      beatS: positive,
      /** Udział postoju w takcie; brak = jazda ciągła. */
      holdShare: unit.optional(),
      phase: unit.optional(),
      /** `fixed` = nośnik nie obraca się z torem. */
      face: z.enum(['path', 'fixed']).optional(),
      yaw: finite.optional(),
      scale: positive.optional(),
      drive: lineId.optional(),
      solid: size3.optional(),
    })
    .strict()
    .refine((d) => !d.solid || d.drive, 'Pełna bryła wymaga własnej linii.'),
  // Ramię robota: człony modeli biegną od przegubu ku +Z, chwytak wisi pionowo pod nadgarstkiem.
  z
    .object({
      kind: z.literal('arm'),
      blocksBullets: z.boolean().optional(),
      position: vec3,
      yaw: finite.optional(),
      models: z
        .object({
          turn: textureId,
          upper: textureId,
          fore: textureId,
          hand: textureId,
        })
        .strict(),
      /** Wysokość barku nad `position`, długości członów i chwytaka. */
      shoulderM: positive,
      upperM: positive,
      foreM: positive,
      handM: nonnegative,
      periodS: positive,
      phase: unit.optional(),
      /** Położenia końca chwytaka w układzie podstawy; `hold` = od tego klucza niesie `item`. */
      keys: z
        .array(
          z
            .object({
              t: unit,
              x: finite,
              y: finite,
              z: finite,
              hold: z.boolean().optional(),
            })
            .strict(),
        )
        .min(2)
        .refine(
          (keys) => keys.every((k, i) => !i || k.t > keys[i - 1]!.t),
          'Klucze ramienia muszą mieć rosnące t.',
        ),
      item: textureId.optional(),
      drive: lineId.optional(),
    })
    .strict(),
  // Ekran, na którym „mówi” model językowy: tekst płynie token po tokenie i odpowiada na zdarzenia walki.
  z
    .object({
      kind: z.literal('voiceScreen'),
      blocksBullets: z.boolean().optional(),
      /** Kto mówi; jeden głos na mapę (decyduje pierwszy ekran). Domyślnie model z run31. */
      speaker: z.enum(['wieszcz', 'guide']).optional(),
      position: vec3,
      yaw: finite.optional(),
      size: size2,
    })
    .strict(),
  // Obracany model miasta (koło, karuzela, ruletka); kolizję i oś daje statyczna reszta układu.
  z
    .object({
      kind: z.literal('spinner'),
      blocksBullets: z.boolean().optional(),
      /** Bryła pocisków obraca się z modelem (`shuttles.ts`); bez tego stoi nieruchomo. */
      blockerTurns: z.boolean().optional(),
      model: textureId,
      position: vec3,
      yaw: finite.optional(),
      scale: positive.optional(),
      /** Lokalna oś obrotu modelu. */
      axis: z.enum(['x', 'y', 'z']),
      /** Czas pełnego obrotu (albo wahnięcia); znak ustala kierunek. */
      periodS: finite.refine((v) => v !== 0, 'periodS nie może być zerem'),
      /** Zamiast pełnych obrotów kołysanie o ±swingRad. */
      swingRad: positive.max(Math.PI).optional(),
      drive: lineId.optional(),
      riders: z
        .array(
          z
            .object({
              model: textureId,
              count: z.number().int().min(1).max(32),
              radiusM: nonnegative,
              /** Wysokość nad osią (tylko oś y). */
              heightM: finite.optional(),
              phaseRad: finite.optional(),
              /** Wagonik zachowuje pion mimo obrotu koła (osie x i z). */
              upright: z.boolean().optional(),
              /** Amplituda ruchu w górę i w dół oraz liczba wahnięć na obrót (oś y). */
              bobM: positive.optional(),
              bobsPerTurn: positive.optional(),
            })
            .strict(),
        )
        .optional(),
    })
    .strict(),
]);
export type SetPieceDefinition = z.infer<typeof setPieceSchema>;

export const pieceDefaults: Record<SetPieceDefinition['kind'], boolean> = {
  searchlight: true,
  departureBoard: true,
  fusionReactor: true,
  lightShaft: false,
  waterSurface: false,
  spinner: false,
  mirror: false,
  shuttle: true,
  conveyor: true,
  arm: true,
  voiceScreen: true,
};

/** Materiał bloku układu; `world` = dotychczasowy materiał świata. */
export const BLOCK_MATERIALS = [
  'fus_reactor_floor',
  'fus_reactor_concrete',
  'fus_shield_panel',
  'fus_control_tile',
  'met_terrazzo',
  'met_wall_tile_green',
  'met_wall_tile_cream',
  'met_vault_concrete',
  'kz_wet_floor',
  'kz_block_wall',
  'kz_platform_paver',
  'kz_patch_plate',
  'kz_wagon_panel',
  'kz_floor_mesh',
  'kz_clinic_floor',
  'kz_clinic_tile',
  'kz_bar_floor',
  'kz_forge_floor',
  'kz_pump_floor',
  'kz_memorial_floor',
  'dol_hall_paver',
  'dol_night_paint',
  'met_ballast',
  'met_platform_edge_strip',
  'met_rubber_floor',
  'res_arch_concrete',
  'res_dark_walnut',
  'res_nero_marble',
  'res_plush_carpet',
  'nat_granite',
  'nat_granite_snow',
  'nat_pine',
  'nat_pine_wood',
  'nat_lichen',
  'nat_snow',
  'cave_rock',
  'cave_rock_wet',
  'cave_flowstone',
  'cave_floor',
  'cave_grate',
  'cave_tarp',
  'cave_cables',
  'tv_wall',
  'tv_lobby_floor',
  'tv_studio_floor',
  'tv_backstage_wall',
  'tv_chroma',
  'tv_dusk',
  'pr_wall',
  'pr_floor',
  'pr_ceiling',
  'pr_green',
  'pr_ochre',
  'pr_violet',
  'pr_tile',
  'ak_walnut',
  'ak_slat',
  'ak_marble',
  'ak_parquet',
  'ak_stone',
  'ak_carpet',
  'ak_board',
  'oc_wall',
  'x51_wall',
  'x51_ceiling',
  'x51_floor',
  'x51_archive_wall',
  'x51_archive_floor',
  'x51_tile_floor',
  'dc_hall_wall',
  'dc_foyer_wall',
  'dc_foyer_carpet',
  'dc_ceiling',
  'dc_backstage_wall',
  'dc_aqua',
  'tv_ceiling',
  'tv_carpet',
  'gol_floor',
  'gol_wall',
  'gol_concrete',
  'gol_shell',
  'gol_steel',
  'gol_dark',
  'gol_amber',
  'gol_clone',
  'gol_fluid',
  'gol_pad',
  'bio_moss',
  'bio_path',
  'bio_bark',
  'bio_leaf',
  'bio_leaf_dark',
  'bio_leaf_lime',
  'bio_leaf_blue',
  'bio_trunk',
  'bio_stone',
  'bio_white',
  'bio_frame',
  'bio_water',
  'bio_foam',
  'bio_petal',
  'bio_petal_gold',
  'brk_floor_epoxy',
  'brk_wall_block',
  'brk_tile',
  'brk_olive',
  'brk_sand',
  'brk_dark',
  'brk_blanket',
  'brk_yellow',
  'brk_mint',
  'brk_mirror',
  'brk_hall_panel',
  'brk_parade_floor',
  'brk_mess_wall',
  'brk_dorm_wall',
  'brk_range_foam',
  'brk_gym_wall',
  'brk_dorm_wall_sand',
  'cmd_wall_lit',
  'cmd_ceiling',
  'cmd_wall_navy',
  'pst_floor_oak',
  'vlt_floor_slab',
  'vlt_wall_tile',
  'pst_plaster_blue',
  'pst_plaster_ochre',
  'pst_plaster_plum',
  'pst_floor_slab',
  'run1_hall_floor',
  'run1_wall_sheet',
  'run1_quay_floor',
  'x51_concrete',
  'x51_tile_lit',
  'tv_tech_floor',
  'pr_deck',
  'dc_service_floor',
  'mall_wallpaper',
  'mall_slat',
  'brk_tread',
  'blk_floor_terrazzo',
  'blk_wall_corridor',
  'blk_floor_wood',
  'blk_bath_tile',
  'blk_wallpaper',
  'blk_smart_wall',
  'blk_rug',
  'blk_white',
  'blk_fabric',
  'blk_green',
  'blk_violet',
  'blk_city',
  'bio_floor_white',
  'bio_floor_overgrown',
  'bio_wall_panel',
  'bio_wall_overgrown',
  'bio_resin',
  'cmd_floor_graphite',
  'cmd_wall_black',
  'cmd_wall_bunker',
  'cmd_carpet',
  'ech_boards',
  'ech_wallpaper',
  'ech_parquet',
  'ech_plaster_soot',
  'met_checker_floor',
  'met_oil_paint',
  'met_deco_wallpaper',
  'met_hex_floor',
  'lux_gym_rubber',
  'lux_drywall',
  'lux_wood_floor',
  'lux_wall_fabric',
  'run24_wallpaper',
  'run8_tile',
  'run8_concrete',
  'run8_floor',
  'run7_bunker',
  'run7_concrete',
  'run7_slat',
  'run7_tatami',
  'run7_carpet',
  'run7_jade',
  'run7_stone',
  'run7_floor',
  'run4_ceiling',
  'run4_granite',
  'run4_carpet_plum',
  'run4_carpet',
  'run10_green',
  'run10_lime',
  'run5_ceiling',
  'run5_wall_violet',
  'run5_wall_night',
  'run5_wall_honey',
  'run5_wall_mint',
  'run9_plaster',
  'run9_ceiling',
  'run9_platform',
  'run9_floor',
  'run9_tile_plum',
  'run9_tile_moss',
  'run9_tile_blue',
  'run9_tile_ochre',
  'run9_tile',
  'run8_wall',
  'run7_wall',
  'run4_wall',
  'run10_brick',
  'run23_wall',
  'run6_awning',
  'run6_ceiling',
  'run6_mint',
  'run6_tin',
  'run6_floor',
  'run6_tile',
  'run6_plank',
  'run6_wall',
  'run23_ceiling',
  'run23_plate',
  'run23_floor',
  'run23_scrap',
  'run23_brick',
  'run23_tile',
  'run5_garden',
  'run5_floor',
  'run5_wall',
  'run25_moss',
  'run25_wall',
  'run24_ceiling',
  'run28_carpet',
  'run28_wall',
  'run28_ceiling',
  'run28_deck',
  'run28_hull',
  'run29_ground',
  'run29_stripes',
  'run29_boards',
  'run29_rounding',
  'run29_spook',
  'run29_track',
  'run30_tile',
  'run30_tile_warm',
  'run30_mosaic',
  'run30_pool',
  'run30_vault',
  'run31_floor',
  'run31_concrete',
  'run31_wall',
  'run31_office',
  'run31_carpet',
  'run31_lino',
  'run31_ceiling',
  'run31_deck',
  'run31_sage',
  'run31_graphite',
  'run31_ivory',
  'run31_plum',
  'run31_ochre',
  'run31_royal',
  'run32_clean',
  'run32_panel',
  'run32_wet',
  'run32_grimy',
  'run32_glaze',
  'run32_terrazzo',
  'run32_canteen',
  'run32_filter',
  'run32_mesh',
  'run32_facade',
  'run32_cream',
  'run32_honey',
  'run32_navy',
  'run32_mint',
  'run32_lilac',
  'run32_cobalt',
  'run32_coal',
  'run32_silver',
  'run33_floor',
  'run33_wall_hall',
  'run33_wall_flood',
  'run33_wall_storm',
  'run33_wall_daily',
  'run33_wall_robot',
  'run33_wall_planet',
  'run33_wall_legend',
  'run33_wall_white',
  'run33_wall_shop',
  'run33_wall_back',
  'run33_wall_garden',
  'run33_ceiling',
  'run33_parquet',
  'run33_cloth',
  'run33_depth',
  'run33_stars',
  'run33_parade',
  'run33_confetti',
  'run33_garden',
  'run33_ceil_lamele',
  'run33_ceil_fale',
  'run33_ceil_kasetony',
  'run33_ceil_ruszt',
  'run33_marmur',
  'run33_porcelain',
  'run33_night',
  'run33_sand',
  'run33_linka',
  'run33_moss',
  'run33_walnut',
  'run28_gold',
  'run28_felt',
  'run29_ochre',
  'run30_copper',
  'run30_cream',
  'run24_parquet',
  'lux_marble_light',
  'lux_plaster_warm',
  'lux_oak_light',
  'lux_carpet_warm',
  'blm_floor_wet',
  'blm_floor_plate',
  'blm_wall_tile',
  'blm_wall_brick',
  'blm_wall_scrap',
  'blm_ceiling',
  'trm_floor_epoxy',
  'trm_floor_lane',
  'trm_wall_panel',
  'trm_wall_concrete',
  'trm_office_wall',
  'trm_ceiling',
  'pst_floor_concrete',
  'pst_floor_tile',
  'pst_floor_wood',
  'pst_wall_plaster',
  'pst_wall_brick',
  'pst_ceiling',
  'pst_wallpaper',
  'pst_glass_green',
  'pst_glass_brown',
  'pst_mattress',
  'pst_cardboard',
  'pst_rubble',
  'vlt_floor_stone',
  'vlt_wall_stone',
  'vlt_steel_vault',
  'vlt_dark',
  'vlt_brass',
  'vlt_paper',
  'vlt_leather',
  'vlt_emerald',
  'mtr_platform_slab',
  'mtr_wall_panel',
  'mtr_tunnel_lining',
  'mtr_ceiling',
  'mtr_concrete',
  'mtr_white',
  'mtr_yellow',
  'mtr_black',
  'mtr_navy',
  'mtr_steel',
  'mtr_rubber',
  'dc_dancefloor_tile',
  'junk_ground',
  'junk_crushed_bale',
  'junk_rust_plate',
  'junk_tire_wall',
  'dc_acoustic_wall',
  'dc_black_lacquer',
  'dc_velvet_upholstery',
  'dc_rubber_floor_dark',
  'dc_mirror_tiles',

  'rail_ballast',
  'rail_sleeper_concrete',
  'maglev_body_panel',
  'snow_asphalt',
  'snow_concrete',
  'container_navy',
  'container_olive',
  'container_ochre',
  'container_graphite',
  'crane_paint',
  'quay_concrete',
  'quay_lines',
  'rubber_fender',
  'steel_grating',
  'ship_hull_paint',
  'ship_deck_steel',
  'rail_ballast',
  'rail_sleeper_concrete',
  'overpass_concrete',
  'smog_soot_wall',
  'roof_tar',
  'roof_hvac_metal',
  'market_tarp',
  'canal_stone_wall',
  'canal_water',
  'rail_ballast',
  'hazard_stripes_worn',
  'cooling_tower_concrete',
  'concrete_raw_cast',
  'turbine_hall_floor',
  'slag_heap',
  'formwork_plywood',
  'excavation_dirt',
  'scaffold_planks',
  'gas_station_tiles',
  'highway_asphalt_worn',
  'flood_brick_algae',
  'boardwalk_planks',
  'overpass_street',
  'overpass_forecourt',
  // Dachy Starego Miasta: cegła kamienic, pomosty z desek, kamienne cokoły.
  'world',
  'concrete',
  'asphalt',
  'metal',
  'facade',
  'trim',
  'glass',
  'paving',
  'light_white',
  'light_panel',
  'neon_green',
  'neon_amber',
  'power_quay_floor',
  'plaster',
  'corrugated',
  'rust',
  'tiles_wall',
  'tread_plate',
  'machine',
  'paint',
  'lacquer',
  'plastic',
  'wood',
  'fabric',
  'hivis',
  'neon_blue',
  'neon_violet',
  'neon_white',
  'rubber',
  'hazard',
  'glass_clear',
  'stn_terrazzo',
  'stn_platform_tiles',
  'stn_wall_tiles',
  'targ_wet_pavers',
  'targ_wood_planks',
  'targ_fish_tiles',
  'med_resin_floor',
  'med_wall_panel',
  'med_atrium_terrazzo',
  'lab_epoxy_floor',
  'lab_bunker_concrete',
  'lab_cleanroom_wall',
  'mall_stone_floor',
  'mall_terrazzo_inlay',
  'mall_acoustic_ceiling',
  'off_carpet_tile',
  'off_polished_granite',
  'off_wood_slat_wall',
] as const;
export const blockMaterialSchema = z.enum(BLOCK_MATERIALS);
export type BlockMaterial = z.infer<typeof blockMaterialSchema>;

export const flickerSchema = z.object({
  pattern: z.enum(['buzz', 'fail', 'pulse', 'fire']),
  strength: unit.optional(),
  periodS: positive.optional(),
});
export type FlickerDef = z.infer<typeof flickerSchema>;

/**
 * Napis neonowy (`neon`, plik `/assets/textures/signs/<texture>.webp`) albo
 * hologram reklamowy (`holo`, `/assets/textures/holo/<texture>.webp`).
 * Tekstury mają czarne tło i są rysowane addytywnie. `yaw` w radianach, płaszczyzna
 * patrzy w +Z przy yaw = 0. `tint` mnoży kolor tekstury.
 */
export const signSchema = z.object({
  kind: z.enum(['neon', 'holo']),
  blocksBullets: z.boolean().optional(),
  texture: textureId,
  position: vec3,
  size: size2,
  yaw: finite,
  tint: hexColor.optional(),
  /** Liczba 0..1: starszy format migotania napisów. */
  flicker: z.union([flickerSchema, unit]).optional(),
});
export type SignDef = z.infer<typeof signSchema>;
export const signDefaults: Record<SignDef['kind'], boolean> = {
  neon: true,
  holo: false,
};

/** Kolorowe światło punktowe; renderer ogranicza liczbę aktywnych świateł i dorysowuje plamę światła na podłodze. */
export const cityLightSchema = z.object({
  position: vec3,
  color: hexColor,
  intensity: positive,
  range: positive,
  cone: z.boolean().optional(),
  groundGlow: z.boolean().optional(),
  flicker: flickerSchema.optional(),
  /** Wysokość podłogi pod światłem (plama światła); brak = podłoga sceny. Areny wielopoziomowe. */
  floorY: finite.optional(),
  /** Mnożnik ważności przy wyborze do puli świateł (brak = 1): klucz kadru wygrywa z bliższymi źródłami. */
  priority: positive.optional(),
  /** Światło wnęki przy korytarzu: odpada z puli, gdy jest za plecami patrzącego i niczego w kadrze nie doświetla. */
  frontOnly: z.boolean().optional(),
  /**
   * Prostokąt (rzut XZ), z którego lampa ma sens: poza nim nie trafia do puli, więc nie prześwituje przez ściany
   * i nie zabiera miejsca lampom pomieszczenia. `y0`/`y1` (opcjonalne) zawężają też wysokość oka gracza, żeby lampy
   * innych pięter nie zajmowały puli. Brak = widoczna zewsząd. Plama i stożek zostają.
   */
  visibleFrom: z
    .object({
      x0: finite,
      x1: finite,
      z0: finite,
      z1: finite,
      y0: finite.optional(),
      y1: finite.optional(),
    })
    .strict()
    .refine(
      (r) =>
        r.x0 < r.x1 && r.z0 < r.z1 && (r.y0 ?? -Infinity) < (r.y1 ?? Infinity),
      'Pusty prostokąt visibleFrom.',
    )
    .optional(),
});
export type CityLightDef = z.infer<typeof cityLightSchema>;

/** Naklejka na ścianę (graffiti, plakat) lub podłogę (kałuża, oznakowanie): `/assets/textures/decals/<texture>.webp` z kanałem alfa. */
export const decalSchema = z.object({
  texture: textureId,
  textureFolder: z.enum(['screens', 'labels', 'posters']).optional(),
  textureBand: z
    .tuple([unit, unit])
    .refine(([top, bottom]) => top < bottom)
    .optional(),
  position: vec3,
  size: size2,
  yaw: finite,
  surface: z.enum(['wall', 'floor']),
  tint: hexColor.optional(),
  opacity: unit.optional(),
  /** true = materiał oświetlany przez światła sceny (ogniska, hemisfera, mgła); brak = nieoświetlony. */
  lit: z.boolean().optional(),
  /**
   * true = całość leży na nieprzezroczystej powierzchni. O widoczności decyduje wtedy bufor
   * głębi, więc renderer scala takie naklejki między płaszczyznami i rysuje je przed resztą
   * przezroczystych. Nie ustawiać na szkle, siatce ani w powietrzu.
   */
  grounded: z.boolean().optional(),
});
export type DecalDef = z.infer<typeof decalSchema>;

/**
 * Czy cały prostokąt naklejki leży na jednej pionowej ścianie bloku AABB?
 * Nośnik jest rozpoznawany po pozycji i normalnej (yaw), bez zmiany schematu danych.
 * Tolerancja dotyczy wyłącznie odsunięcia od płaszczyzny; nie pozwala wyjść poza jej brzeg.
 * Funkcja nie mutuje danych i może sprawdzać również bloki kryjówki.
 */
export function wallDecalFitsBlock(
  decal: DecalDef,
  block: {
    position: { x: number; y: number; z: number };
    size: { x: number; y: number; z: number };
  },
  surfaceToleranceM = 0.1,
): boolean {
  if (decal.surface !== 'wall') return false;
  const epsilon = 1e-6;
  const normal = { x: Math.sin(decal.yaw), z: Math.cos(decal.yaw) };
  const axis = Math.abs(normal.x) > Math.abs(normal.z) ? 'x' : 'z';
  const along = axis === 'x' ? 'z' : 'x';
  // Dane używają też zaokrąglonych kątów (np. 1.5708).
  if (Math.abs(normal[along]) > 1e-4) return false;
  const face =
    block.position[axis] + (Math.sign(normal[axis]) * block.size[axis]) / 2;
  const gap = Math.abs(decal.position[axis] - face);
  return (
    gap <= surfaceToleranceM + epsilon &&
    Math.abs(decal.position[along] - block.position[along]) +
      decal.size.w / 2 <=
      block.size[along] / 2 + epsilon &&
    Math.abs(decal.position.y - block.position.y) + decal.size.h / 2 <=
      block.size.y / 2 + epsilon
  );
}

/** Kosmetyczny emiter efektów otoczenia. */
export const ambientFxSchema = z.object({
  kind: z.enum(['steam', 'sparks', 'drip', 'fire', 'smoke']),
  position: vec3,
  rate: nonnegative.optional(),
  scale: positive.optional(),
});
export type AmbientFxDef = z.infer<typeof ambientFxSchema>;

/** Kosmetyczna strefa bez deszczu: środek i pełne wymiary AABB w świecie. */
export const rainShelterSchema = z.object({
  position: vec3,
  size: z.object({ x: positive, y: positive, z: positive }),
});
export type RainShelterDef = z.infer<typeof rainShelterSchema>;

/** Model dekoracyjny bez kolizji: `/assets/models/city/<model>.glb`. */
export const decorSchema = z.object({
  model: textureId,
  blocksBullets: z.boolean().optional(),
  position: vec3,
  yaw: finite.optional(),
  scale: positive.optional(),
});
export type DecorDef = z.infer<typeof decorSchema>;

/** Wygląd drzwi wejścia i wyjścia (`src/render/doorView.ts`); `none` = sama kolizja, bez modelu. */
export const doorLookSchema = z.enum([
  'blast',
  'elevator',
  'wood',
  'shutter',
  'vault',
  'clean',
  'none',
]);
export type DoorLook = z.infer<typeof doorLookSchema>;

/** Pola oprawy dołączane do schematu pokoju i układu areny. */
export const dressingFields = {
  setPieces: z.array(setPieceSchema).optional(),
  /** Brak = `blast` (stalowa brama). */
  doorLook: doorLookSchema.optional(),
  weather: z
    .string()
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  /** Id motywu z `src/data/themes/<id>.json`; brak = `white` (dotychczasowy wygląd). */
  theme: z
    .string()
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  signs: z.array(signSchema).optional(),
  lights: z.array(cityLightSchema).optional(),
  decals: z.array(decalSchema).optional(),
  ambientFx: z.array(ambientFxSchema).optional(),
  rainShelters: z.array(rainShelterSchema).optional(),
  /** Najniższa podłoga dla opadu i efektów otoczenia (np. ulica pod dachami); brak = podłoga sceny. */
  weatherFloorY: finite.optional(),
  decor: z.array(decorSchema).optional(),
};
