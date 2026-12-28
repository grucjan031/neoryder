import {
  Color,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { WebGLProgramParametersWithUniforms } from 'three';
import { z } from 'zod';
import portData from '../data/render/portMaterials.json';
import arenaData from '../data/render/arenaMaterials.json';
import portRailData from '../data/render/portRailMaterials.json';
import overpassData from '../data/render/overpassMaterials.json';
import { tuning } from '../core/tuning';
import { assetTexture, surfaceTexture } from './surfaceTextures';
import type { SurfaceTexture } from './surfaceTextures';
import { getPowerLevel } from './powerLevel';

export const portKinds = [
  'container_navy',
  'container_olive',
  'container_ochre',
  'container_graphite',
  'crane_paint',
  'quay_concrete',
  'quay_lines',
  'rubber_fender',
  'steel_grating',
] as const;

export const arenaKinds = [
  'tiles_wall',
  'tread_plate',
  'overpass_concrete',
  'smog_soot_wall',
  'roof_tar',
  'roof_hvac_metal',
  'market_tarp',
] as const;

const stnKinds = [
  'stn_terrazzo',
  'stn_platform_tiles',
  'stn_wall_tiles',
] as const;

const targKinds = [
  'targ_wet_pavers',
  'targ_wood_planks',
  'targ_fish_tiles',
] as const;

const medKinds = [
  'med_resin_floor',
  'med_wall_panel',
  'med_atrium_terrazzo',
] as const;

const labKinds = [
  'lab_epoxy_floor',
  'lab_bunker_concrete',
  'lab_cleanroom_wall',
] as const;

const fusionKinds = [
  'fus_reactor_floor',
  'fus_reactor_concrete',
  'fus_shield_panel',
  'fus_control_tile',
] as const;

const metroKinds = [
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
  'met_ballast',
  'met_platform_edge_strip',
  'met_rubber_floor',
] as const;

/** Szczyt w Tatrach (boss5): kafle od Codexa (public/assets/textures/summit), barwy płaskie. */
const summitKinds = [
  'nat_granite',
  'nat_granite_snow',
  'nat_pine',
  'nat_pine_wood',
  'nat_lichen',
  'nat_snow',
] as const;

/** Jaskinia Twina (boss6): kafle od Codexa (public/assets/textures/cave), `python tools/textures/caveTextures.py`. */
const caveKinds = [
  'cave_rock',
  'cave_rock_wet',
  'cave_flowstone',
  'cave_floor',
  'cave_grate',
  'cave_tarp',
  'cave_cables',
] as const;

const goliatKinds = [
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
] as const;

const televisionKinds = [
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
] as const;

const blockKinds = [
  'blk_floor_terrazzo',
  'blk_wall_corridor',
  'blk_floor_wood',
  'blk_bath_tile',
  'blk_wallpaper',
  'blk_smart_wall',
  'blk_rug',
] as const;

const bioLabKinds = [
  'bio_floor_white',
  'bio_floor_overgrown',
  'bio_wall_panel',
  'bio_wall_overgrown',
  'bio_resin',
] as const;

const commandKinds = [
  'cmd_floor_graphite',
  'cmd_wall_black',
  'cmd_wall_bunker',
  'cmd_carpet',
] as const;

const hideoutKinds = [
  'met_checker_floor',
  'met_oil_paint',
  'met_deco_wallpaper',
  'met_hex_floor',
] as const;

const sectKinds = [
  'ech_boards',
  'ech_wallpaper',
  'ech_parquet',
  'ech_plaster_soot',
] as const;

const luxuryKinds = [
  'lux_gym_rubber',
  'lux_drywall',
  'lux_wood_floor',
  'lux_wall_fabric',
  'lux_marble_light',
  'lux_plaster_warm',
  'lux_oak_light',
  'lux_carpet_warm',
] as const;

/** Przebudowa map z XII 2026: własne okładziny run24, run25 (tools/textures/mapA.py). */
const overhaulTextures = [
  'run10_green',
  'run10_lime',
  'run9_tile',
  'run8_wall',
  'run7_wall',
  'run4_wall',
  'run10_brick',
  'run23_wall',
  'run6_awning',
  'run6_wall',
  'run5_floor',
  'run5_wall',
  'run25_moss',
  'run25_wall',
  'run24_wallpaper',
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
] as const;
const overhaulKinds = [
  ...overhaulTextures,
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
  'run6_ceiling',
  'run6_mint',
  'run6_tin',
  'run6_floor',
  'run6_tile',
  'run6_plank',
  'run23_ceiling',
  'run23_plate',
  'run23_floor',
  'run23_scrap',
  'run23_brick',
  'run23_tile',
  'run5_garden',
  'run24_parquet',
  'run28_gold',
  'run28_felt',
  'run29_ochre',
  'run30_copper',
  'run30_cream',
  'run31_sage',
  'run31_graphite',
  'run31_ivory',
  'run31_plum',
  'run31_ochre',
  'run31_royal',
  'run32_cream',
  'run32_honey',
  'run32_navy',
  'run32_mint',
  'run32_lilac',
  'run32_cobalt',
  'run32_coal',
  'run32_silver',
  'run33_porcelain',
  'run33_night',
  'run33_sand',
  'run33_linka',
  'run33_moss',
  'run33_walnut',
] as const;

const marketKinds = [
  'blm_floor_wet',
  'blm_floor_plate',
  'blm_wall_tile',
  'blm_wall_brick',
  'blm_wall_scrap',
  'blm_ceiling',
] as const;

const terminalKinds = [
  'trm_floor_epoxy',
  'trm_floor_lane',
  'trm_wall_panel',
  'trm_wall_concrete',
  'trm_office_wall',
  'trm_ceiling',
] as const;

const pustostanKinds = [
  'pst_floor_concrete',
  'pst_floor_tile',
  'pst_floor_wood',
  'pst_wall_plaster',
  'pst_wall_brick',
  'pst_ceiling',
  'pst_wallpaper',
] as const;

const biosphereKinds = [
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
] as const;

const barracksKinds = [
  'brk_floor_epoxy',
  'brk_wall_block',
  'brk_tile',
  'brk_olive',
  'brk_sand',
  'brk_dark',
  'blk_white',
  'blk_fabric',
  'blk_green',
  'blk_violet',
  'blk_city',

  'pst_glass_green',
  'pst_glass_brown',
  'pst_mattress',
  'pst_cardboard',
  'pst_rubble',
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
] as const;

const vaultKinds = [
  'vlt_floor_stone',
  'vlt_wall_stone',
  'vlt_steel_vault',
  'vlt_dark',
  'vlt_brass',
  'vlt_paper',
  'vlt_leather',
  'vlt_emerald',
] as const;

const metroStationKinds = [
  'mtr_platform_slab',
  'mtr_wall_panel',
  'mtr_tunnel_lining',
  'mtr_ceiling',
  'mtr_concrete',
  'mtr_white',
  'mtr_yellow',
  'mtr_black',
  'mtr_navy',
  'dol_hall_paver',
  'dol_night_paint',
  'mtr_steel',
  'mtr_rubber',
] as const;

const clubKinds = [
  'dc_dancefloor_tile',
  'dc_acoustic_wall',
  'dc_black_lacquer',
  'dc_velvet_upholstery',
  'dc_rubber_floor_dark',
  'dc_mirror_tiles',
] as const;

/** Złomowisko boss2: tekstury z lokalnego SDXL (tools/textures/boss2.py). */
const junkKinds = [
  'junk_ground',
  'junk_crushed_bale',
  'junk_rust_plate',
  'junk_tire_wall',
] as const;

const residenceKinds = [
  'res_arch_concrete',
  'res_dark_walnut',
  'res_nero_marble',
  'res_plush_carpet',
] as const;

const offKinds = [
  'off_carpet_tile',
  'off_polished_granite',
  'off_wood_slat_wall',
] as const;

const mallSurfaces = [
  'mall_stone_floor',
  'mall_terrazzo_inlay',
  'mall_acoustic_ceiling',
] as const;
export const mallKinds = [
  'glass_clear',
  'light_panel',
  ...mallSurfaces,
] as const;
const mallTextures = ['grime', ...mallSurfaces] as const;

const constructionPowerKinds = [
  'formwork_plywood',
  'concrete_raw_cast',
  'slag_heap',
  'cooling_tower_concrete',
  'turbine_hall_floor',
  'hazard_stripes_worn',
] as const;

/** Zestaw „port i zajezdnia” (ADR 0011): tekstury podepnie integracja, do tego czasu barwa zastępcza. */
export const portRailKinds = [
  'ship_hull_paint',
  'ship_deck_steel',
  'rail_ballast',
  'rail_sleeper_concrete',
  'maglev_body_panel',
  'snow_asphalt',
  'snow_concrete',
  'snow',
] as const;

/** Zestaw „estakada, dachy, doki”: tekstury z public/assets/textures/surfaces. */
export const overpassRoofsDocksKinds = [
  'gas_station_tiles',
  'highway_asphalt_worn',
  'scaffold_planks',
  'hazard_stripes_worn',
  'flood_brick_algae',
  'boardwalk_planks',
  'canal_stone_wall',
] as const;

/** Nawierzchnie bloków budowy (arenaConstructionSite), tekstury z tools/textures. */
export const constructionSiteKinds = [
  'excavation_dirt',
  'scaffold_planks',
  'hazard_stripes_worn',
] as const;

export function mergeUrbanMaterialData(
  sources: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): Record<string, unknown> {
  const owners = new Map<string, string>();
  const entries: [string, unknown][] = [];
  for (const [file, data] of Object.entries(sources)) {
    for (const [key, value] of Object.entries(data)) {
      const previous = owners.get(key);
      if (previous !== undefined)
        throw new Error(`Powtórzony materiał ${key}: ${previous} i ${file}.`);
      owners.set(key, file);
      entries.push([key, value]);
    }
  }
  return Object.fromEntries(entries);
}

const portLooks = z
  .record(
    z.enum([
      ...portKinds,
      ...arenaKinds,
      ...mallKinds,
      ...labKinds,
      ...offKinds,
      ...residenceKinds,
      ...metroStationKinds,
      ...vaultKinds,
      ...barracksKinds,
      ...biosphereKinds,
      ...pustostanKinds,
      ...terminalKinds,
      ...marketKinds,
      ...luxuryKinds,
      ...televisionKinds,
      ...overhaulKinds,
      ...bioLabKinds,
      ...commandKinds,
      ...sectKinds,
      ...hideoutKinds,
      ...blockKinds,
      ...goliatKinds,
      ...summitKinds,
      ...caveKinds,
      ...clubKinds,
      ...junkKinds,
      ...fusionKinds,
      ...metroKinds,
      ...medKinds,
      ...stnKinds,
      ...targKinds,
      ...constructionPowerKinds,
      ...portRailKinds,
      ...overpassRoofsDocksKinds,
      'canal_water',
      'power_quay_floor',
      'overpass_street',
      'overpass_forecourt',
      ...constructionSiteKinds,
    ]),
    z.object({
      texture: z.enum([
        'container_corrugated_navy',
        'container_corrugated_olive',
        'container_corrugated_ochre',
        'container_corrugated_graphite',
        'crane_paint',
        'quay_concrete',
        'quay_lines',
        'rubber_fender',
        'steel_grating',
        ...arenaKinds,
        ...mallTextures,
        ...labKinds,
        ...offKinds,
        ...residenceKinds,
        'gol_floor',
        'gol_wall',
        'gol_concrete',
        'sum_granite',
        'sum_grass',
        'sum_scree',
        'sum_snow',
        'sum_pine',
        'cav_rock',
        'cav_flowstone',
        'cav_floor',
        'cav_grate',
        'cav_tarp',
        'cav_cables',
        'kz_slab_floor',
        'kz_clinic_mosaic',
        'kz_bar_parquet',
        'kz_forge_blocks',
        'kz_pump_plate',
        'kz_memorial_fans',
        'bio_moss',
        'bio_path',
        'ak_parquet',
        'bio_bark',
        ...pustostanKinds,
        ...terminalKinds,
        ...marketKinds,
        ...luxuryKinds,
        ...overhaulTextures,
        ...bioLabKinds,
        ...commandKinds,
        ...sectKinds,
        ...hideoutKinds,
        ...sectKinds,
        ...hideoutKinds,
        ...blockKinds,
        'brk_floor_epoxy',
        'brk_wall_block',
        'brk_hall_panel',
        'brk_parade_floor',
        'brk_mess_wall',
        'brk_dorm_wall',
        'brk_range_foam',
        'brk_gym_wall',
        'brk_tile',
        'vlt_floor_stone',
        'vlt_wall_stone',
        'vlt_steel_vault',
        'mtr_platform_slab',
        'mtr_wall_panel',
        'mtr_tunnel_lining',
        ...clubKinds,
        ...junkKinds,
        ...fusionKinds,
        ...metroKinds,
        ...medKinds,
        ...stnKinds,
        ...targKinds,
        'corrugated',
        'asphalt',
        ...constructionPowerKinds,
        ...portRailKinds,
        ...overpassRoofsDocksKinds,
        ...constructionSiteKinds,
      ]),
      tint: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .optional(),
      themeTint: z.enum(['asphalt', 'concrete']).optional(),
      scale: z.number().positive(),
      roughness: z.number().min(0).max(1),
      metalness: z.number().min(0).max(1),
      bump: z.number().nonnegative(),
      wetness: z.number().min(0).max(1),
      /** Płaska barwa `tint` bez tekstury i shadera miasta (dla materiałów bez pliku tekstury). */
      flat: z.literal(true).optional(),
      /** Pełne barwy tekstury × mnożnik (tapety, wzory); `tint` zostaje tylko przy wyłączonym detalu. */
      albedo: z.number().positive().optional(),
      /** Tylko z `albedo`: barwa mnożąca teksturę, żeby jedna tekstura dawała różne kolory pomieszczeń. */
      wash: z
        .string()
        .regex(/^#[\da-f]{6}$/i)
        .optional(),
      /** Listowie: bez tuszu konturu. */
      foliage: z.literal(true).optional(),
      /** Barwa wierzchołków modelu (COLOR_0) mnoży teksturę: cieniowanie wnęk i zacieki powłoki jaskini (boss6). */
      vertexColors: z.literal(true).optional(),
      /** Poniżej 1: materiał przezroczysty (`transparent`, bez zapisu głębi), np. `glass_clear`. */
      opacity: z.number().min(0).max(1).optional(),
    }),
  )
  .parse(
    mergeUrbanMaterialData({
      'portMaterials.json': portData,
      'arenaMaterials.json': arenaData,
      'portRailMaterials.json': portRailData,
      'overpassMaterials.json': overpassData,
    }),
  );

export const urbanKinds = [
  ...portKinds,
  ...arenaKinds,
  ...mallKinds,
  ...labKinds,
  ...offKinds,
  ...residenceKinds,
  ...metroStationKinds,
  ...vaultKinds,
  ...barracksKinds,
  ...biosphereKinds,
  ...pustostanKinds,
  ...terminalKinds,
  ...marketKinds,
  ...luxuryKinds,
  ...televisionKinds,
  ...overhaulKinds,
  ...bioLabKinds,
  ...commandKinds,
  ...sectKinds,
  ...hideoutKinds,
  ...blockKinds,
  ...goliatKinds,
  ...summitKinds,
  ...caveKinds,
  ...clubKinds,
  ...junkKinds,
  ...fusionKinds,
  ...metroKinds,
  ...medKinds,
  ...stnKinds,
  ...targKinds,
  ...constructionPowerKinds,
  ...portRailKinds,
  ...overpassRoofsDocksKinds,
  'canal_water',
  'power_quay_floor',
  'overpass_street',
  'overpass_forecourt',
  ...constructionSiteKinds,
  'concrete',
  'asphalt',
  'metal',
  'facade',
  'trim',
  'glass',
  'cable',
  'paint',
  'lacquer',
  'rust',
  'corrugated',
  'plastic',
  'hivis',
  'rubber',
  'wood',
  'fabric',
  'machine',
  'paving',
  'plaster',
  'hazard',
] as const;
export type UrbanKind = (typeof urbanKinds)[number];

/**
 * Wygląd powierzchni miejskiej. `scale` = powtórzenia tekstury na metr (rzut
 * trójplanarny w przestrzeni świata), `bump` = mnożnik reliefu z jasności tekstury,
 * `wetness` = udział w odbiciach (reflections.ts).
 */
interface UrbanLook {
  texture: SurfaceTexture;
  scale: number;
  roughness: number;
  metalness: number;
  wetness: number;
  bump: number;
  opacity?: number | undefined;
}
const look = (
  texture: SurfaceTexture,
  scale: number,
  roughness: number,
  metalness: number,
  bump: number,
  wetness = 0,
): UrbanLook => ({ texture, scale, roughness, metalness, wetness, bump });
export const urbanLooks: Record<UrbanKind, UrbanLook> = {
  ...portLooks,
  concrete: look('concrete', 0.25, 0.8, 0, 0.5, 0.22),
  asphalt: look('asphalt', 0.25, 0.3, 0, 0.25, 1),
  metal: look('metal_panel', 0.25, 0.8, 0.35, 0.5),
  facade: look('brick', 0.25, 0.8, 0, 0.9),
  trim: look('metal_panel', 0.25, 0.8, 0.35, 0.3),
  glass: look('grime', 0.25, 0.8, 0, 0),
  cable: look('grime', 0.25, 0.8, 0, 0),
  paint: look('painted_metal', 0.7, 0.55, 0.25, 0.7),
  lacquer: look('painted_metal', 0.5, 0.3, 0.3, 0.25),
  rust: look('rust_metal', 0.8, 0.85, 0.3, 1),
  corrugated: look('corrugated', 0.5, 0.55, 0.35, 1.4),
  plastic: look('plastic', 1, 0.6, 0, 0.5),
  hivis: look('plastic', 1, 0.5, 0, 0.5),
  rubber: look('rubber', 1.2, 0.9, 0, 0.7),
  wood: look('wood_planks', 0.8, 0.85, 0, 1.1),
  fabric: look('tarp', 0.9, 0.95, 0, 0.8),
  machine: look('tech_panel', 0.6, 0.5, 0.35, 1),
  paving: look('paving', 0.5, 0.55, 0, 1, 0.45),
  plaster: look('plaster', 0.3, 0.9, 0, 0.8, 0.1),
  hazard: look('plastic', 1, 0.55, 0, 0.4),
};

export const urbanUniforms = {
  weatherGloss: { value: 0 },
  snowCoverage: { value: 0 },
  snowColor: { value: new Color() },
  snowPattern: { value: new Vector3() },
  snowMaskRange: { value: new Vector2() },
  cityDetail: { value: 0 },
  cityBump: { value: 0 },
  hazardPeriod: { value: 0.3 },
  windowWarm: { value: new Color() },
  windowCool: { value: new Color() },
  glassGlow: { value: new Color() },
  windowPitch: { value: new Vector2(2.4, 3.2) },
  /** Zakres wymiarów okna: (minSzer, maxSzer, minWys, maxWys) w metrach. */
  windowSize: { value: new Vector4(1.2, 1.6, 1.6, 2.2) },
  /** Udział oświetlonych okien, emisja oświetlonych, emisja ciemnych, siła w bloomie. */
  windowParams: { value: new Vector4(0.4, 0.5, 0.02, 0.35) },
  /** Kałuże na asfalcie: (edgeLow, edgeHigh, darken, roughnessContrast). */
  puddleParams: { value: new Vector4(0.36, 0.58, 0.28, 0.65) },
};

const puddleKinds = new Set<UrbanKind>([
  'asphalt',
  'highway_asphalt_worn',
  'overpass_street',
  'blm_floor_wet',
  'kz_wet_floor',
  'targ_wet_pavers',
]);

/** Atlasy okien (4x4 komórki po 256 px); do czasu załadowania okna są wyłączone. */
export interface FacadeGrid {
  bands: { value: Vector3 };
  depth: { value: Vector2 };
}
export const facadeGrids = new WeakMap<MeshStandardMaterial, FacadeGrid>();
function windowAtlasUniforms(grid: FacadeGrid) {
  const lit = assetTexture('atlas', 'windows_lit');
  const dark = assetTexture('atlas', 'windows_dark');
  return {
    facadeBands: grid.bands,
    facadeDepth: grid.depth,
    windowLitMap: lit.map,
    windowLitReady: lit.ready,
    windowDarkMap: dark.map,
    windowDarkReady: dark.ready,
  };
}

export function worldPositionShader(
  shader: WebGLProgramParametersWithUniforms,
): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vCityWorld;\nvarying float vCityUp;',
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 cityWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cityWorld = instanceMatrix * cityWorld;
      #endif
      vCityWorld = (modelMatrix * cityWorld).xyz;
      #ifdef STANDARD
        vCityUp = inverseTransformDirection(normalize(transformedNormal), viewMatrix).y;
      #else
        vCityUp = 0.0;
      #endif`,
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>
    varying vec3 vCityWorld;
    varying float vCityUp;
    uniform float cityDetail;
    uniform float cityBump;
    uniform float weatherGloss;
    uniform float snowCoverage;
    uniform vec3 snowColor;
    uniform vec3 snowPattern;
    uniform vec2 snowMaskRange;
    uniform float hazardPeriod;
    uniform vec3 windowWarm;
    uniform vec3 windowCool;
    uniform vec3 glassGlow;
    uniform vec2 windowPitch;
    uniform vec4 windowSize;
    uniform vec4 windowParams;
    uniform vec4 puddleParams;
    uniform vec3 facadeBands; uniform vec2 facadeDepth;
    uniform sampler2D windowLitMap; uniform float windowLitReady;
    uniform sampler2D windowDarkMap; uniform float windowDarkReady;
    float cityHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float cityNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(cityHash(i), cityHash(i+vec2(1,0)), f.x),
        mix(cityHash(i+vec2(0,1)), cityHash(i+vec2(1,1)), f.x), f.y);
    }
    // Relief bez UV (Mikkelsen, jak bumpmap three.js): wysokość różniczkowana w przestrzeni ekranu.
    vec3 cityPerturbNormal(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
      vec3 dPosX = dFdx(surfPos);
      vec3 dPosY = dFdy(surfPos);
      // Zerowe pochodne (trójkąt rozciągnięty przy kamerze) dałyby normalize(0) = NaN i czarny piksel.
      if (!(dot(dPosX, dPosX) > 1e-16 && dot(dPosY, dPosY) > 1e-16)) return surfNorm;
      vec3 sigmaX = normalize(dPosX);
      vec3 sigmaY = normalize(dPosY);
      vec3 r1 = cross(sigmaY, surfNorm);
      vec3 r2 = cross(surfNorm, sigmaX);
      float det = dot(sigmaX, r1) * faceDir;
      vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
      vec3 bumped = abs(det) * surfNorm - grad;
      return dot(bumped, bumped) > 1e-12 ? normalize(bumped) : surfNorm;
    }`,
  );
  Object.assign(shader.uniforms, urbanUniforms);
}

// Okno wybierane z atlasu 4x4 deterministycznie z indeksu okna na ścianie (lustro: city/windowAtlas.ts).
const windowCode = /* glsl */ `
  vec3 cityCross = cross(dFdx(vCityWorld), dFdy(vCityWorld));
  vec3 cityNormal = abs(dot(cityCross, cityCross) > 1e-24 ? normalize(cityCross) : vec3(0.0, 1.0, 0.0));
  vec2 cityUv = cityNormal.x > cityNormal.z ? vCityWorld.zy : vCityWorld.xy;
  vec2 windowCell = cityUv / windowPitch;
  vec2 windowId = floor(windowCell);
  float windowSeed = cityHash(windowId);
  vec2 windowDim = vec2(
    mix(windowSize.x, windowSize.y, cityHash(windowId + vec2(17.3, 5.1))),
    mix(windowSize.z, windowSize.w, cityHash(windowId + vec2(3.7, 41.9))));
  vec2 windowLocal = (fract(windowCell) - 0.5) * windowPitch / windowDim + 0.5;
  float windowLit = step(windowSeed, windowParams.x);
  float facadeBand = -vCityWorld.z < facadeDepth.x ? facadeBands.x : (-vCityWorld.z < facadeDepth.y ? facadeBands.y : facadeBands.z);
  float batteryWindow = step(cityHash(windowId + vec2(7.1, 91.7)), 0.1);
  windowLit *= mix(facadeBand, 1.0, batteryWindow);
  float windowReady = mix(windowDarkReady, windowLitReady, windowLit);
  vec2 windowInside = step(vec2(0.0), windowLocal) * step(windowLocal, vec2(1.0));
  float windowMask = windowInside.x * windowInside.y * (1.0-step(0.5,cityNormal.y)) * windowReady;
  float windowIndex = min(15.0, floor(cityHash(windowId + vec2(9.1, 23.7)) * 16.0));
  vec2 windowAtlasCell = vec2(mod(windowIndex, 4.0), floor(windowIndex / 4.0));
  vec2 windowImage = vec2(windowLocal.x, 1.0 - windowLocal.y);
  vec2 windowUv = (windowAtlasCell + clamp(windowImage, 0.012, 0.988)) * 0.25;
  vec2 windowDx = dFdx(windowImage) * 0.25;
  vec2 windowDy = dFdy(windowImage) * 0.25;
  vec3 windowTex = vec3(0.0);
  if (windowMask > 0.0) {
    if (windowLit <= 0.0) windowTex = textureGrad(windowDarkMap, windowUv, windowDx, windowDy).rgb;
    else {
      windowTex = textureGrad(windowLitMap, windowUv, windowDx, windowDy).rgb;
      if (windowLit < 1.0) windowTex = mix(textureGrad(windowDarkMap, windowUv, windowDx, windowDy).rgb, windowTex, windowLit);
    }
  }
  windowTex = mix(windowTex, vec3(dot(windowTex, vec3(.299,.587,.114))) * vec3(1.0,.78,.48), (1.0-facadeBand)*batteryWindow);
  vec3 windowLight = windowTex * mix(windowParams.z, windowParams.y, windowLit) * windowMask * cityDetail;
`;

const glsl = (value: number) => value.toFixed(4);
const themedMaterials = new Map<MeshStandardMaterial, UrbanKind>();

export function urbanColor(kind: UrbanKind): string {
  if (kind === 'light_panel') return tuning.render.light_white;
  if (kind in portLooks) {
    const config = portLooks[kind as keyof typeof portLooks];
    if (config.themeTint) return tuning.render[config.themeTint];
    // Zachowujemy barwy obu posadzek bez detalu do czasu weryfikacji ich wyglądu w WebGL.
    if (
      config.tint &&
      (config.flat ||
        kind === 'turbine_hall_floor' ||
        kind === 'power_quay_floor' ||
        kind === 'overpass_street' ||
        kind === 'overpass_forecourt' ||
        tuning.render.citySurfaceDetail > 0)
    )
      return config.tint;
    return '#ffffff';
  }
  return tuning.render[kind as Exclude<UrbanKind, keyof typeof portLooks>];
}

export function createUrbanMaterial(
  kind: UrbanKind,
  fixedColor?: string,
): MeshStandardMaterial {
  const config = urbanLooks[kind];
  const material = new MeshStandardMaterial({
    color: fixedColor ?? urbanColor(kind),
    roughness: config.roughness,
    metalness: config.metalness,
  });
  if (kind === 'facade')
    facadeGrids.set(material, {
      bands: { value: new Vector3(1, 1, 1) },
      depth: { value: new Vector2() },
    });
  if (fixedColor === undefined) {
    themedMaterials.set(material, kind);
    material.addEventListener('dispose', () => {
      themedMaterials.delete(material);
    });
  }
  material.userData.wetness = config.wetness;
  if ('foliage' in config && config.foliage) material.userData.foliage = true;
  if ('vertexColors' in config && config.vertexColors)
    material.vertexColors = true;
  if (kind === 'light_panel') {
    material.color.set(0x000000);
    material.emissive.set(urbanColor(kind)).multiplyScalar(getPowerLevel());
    material.toneMapped = false;
  }
  if (config.opacity !== undefined && config.opacity < 1) {
    material.transparent = true;
    material.opacity = config.opacity;
    material.depthWrite = false;
  }
  if (kind in portLooks && portLooks[kind as keyof typeof portLooks].flat)
    return material;
  const scale = glsl(config.scale);
  // Kafel tekstury ma 1024 px: relief gaśnie, gdy piksel ekranu obejmuje kilka tekseli.
  const albedo = 'albedo' in config ? (config.albedo as number) : 0;
  const wash = new Color(
    ('wash' in config && (config.wash as string)) || '#ffffff',
  );
  const texelsPerPixel = glsl(config.scale * 1024);
  material.onBeforeCompile = (shader) => {
    worldPositionShader(shader);
    if (kind === 'facade')
      Object.assign(
        shader.uniforms,
        windowAtlasUniforms(facadeGrids.get(material)!),
      );
    const surface = surfaceTexture(config.texture);
    const grime = surfaceTexture('grime');
    const hasPuddles = puddleKinds.has(kind);
    const puddles = hasPuddles ? surfaceTexture('asphalt_puddles') : null;
    Object.assign(shader.uniforms, {
      surfaceMap: surface.map,
      surfaceReady: surface.ready,
      grimeMap: grime.map,
      grimeReady: grime.ready,
      ...(puddles && {
        puddleSurfaceMap: puddles.map,
        puddleSurfaceReady: puddles.ready,
      }),
    });
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform sampler2D surfaceMap; uniform float surfaceReady;
      uniform sampler2D grimeMap; uniform float grimeReady;
      ${hasPuddles ? 'uniform sampler2D puddleSurfaceMap; uniform float puddleSurfaceReady;' : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float citySnow = snowCoverage * max(0.0, vCityUp);
        if (citySnow > 0.0) {
          float snowPatch = cityNoise(vCityWorld.xz * snowPattern.x);
          float wear = cityNoise(vCityWorld.xz * vec2(snowPattern.y * snowPattern.z, snowPattern.y));
          citySnow *= smoothstep(snowMaskRange.x, snowMaskRange.y, min(snowPatch, wear));
        }
        float cityHeight = 0.0;
        float cityPuddle = 0.0;
        if (cityDetail > 0.0) {
          vec3 nCross = cross(dFdx(vCityWorld), dFdy(vCityWorld));
          vec3 nFacing = dot(nCross, nCross) > 1e-24 ? normalize(nCross) : vec3(0.0, 1.0, 0.0);
          vec3 nCity = abs(nFacing);
          // Mapy mają flipY=false: v = -y stawia napisy pionowo, znak normalnej usuwa odbicie lustrzane na ścianach +X i -Z.
          vec2 uvSide = vec2(nFacing.x > 0.0 ? -vCityWorld.z : vCityWorld.z, -vCityWorld.y);
          vec2 uvFront = vec2(nFacing.z < 0.0 ? -vCityWorld.x : vCityWorld.x, -vCityWorld.y);
          vec3 weights = pow(nCity,vec3(4.0)); weights /= max(dot(weights,vec3(1.0)),0.001);
          vec3 tex = vec3(0.0);
          if (surfaceReady > 0.5) tex = texture2D(surfaceMap,uvSide*${scale}).rgb*weights.x
            + texture2D(surfaceMap,vCityWorld.xz*${scale}).rgb*weights.y
            + texture2D(surfaceMap,uvFront*${scale}).rgb*weights.z;
          cityHeight = dot(tex, vec3(0.299, 0.587, 0.114));
          float grain = cityNoise(vCityWorld.xz*18.0 + vCityWorld.y*7.0);
          float dirt = cityNoise(vCityWorld.xy*0.4);
          if (grimeReady > 0.5) dirt = texture2D(grimeMap,vCityWorld.xy*0.25).r;
          ${
            albedo
              ? `diffuseColor.rgb = mix(diffuseColor.rgb, tex * vec3(${glsl(wash.r * albedo)}, ${glsl(wash.g * albedo)}, ${glsl(wash.b * albedo)}), surfaceReady) * (0.85+dirt*0.15);`
              : 'diffuseColor.rgb *= mix(vec3(0.82+grain*0.18),vec3(0.5)+tex*0.9,surfaceReady)*(0.85+dirt*0.15);'
          }
          ${
            hasPuddles
              ? `if (nFacing.y > 0.85 && puddleSurfaceReady > 0.5) {
            float pA = texture2D(puddleSurfaceMap, vCityWorld.xz * 0.14).r;
            float pB = texture2D(puddleSurfaceMap, vCityWorld.xz * 0.31 + vec2(0.37, 0.61)).r;
            float pRaw = clamp(pA * 0.78 + pB * 0.32 - 0.06, 0.0, 1.0);
            cityPuddle = smoothstep(puddleParams.x, max(puddleParams.y, puddleParams.x + 1e-3), pRaw) * (1.0 - citySnow);
          }`
              : ''
          }
          ${
            kind === 'hazard'
              ? `vec2 hazardUv = nCity.y > max(nCity.x, nCity.z) ? vCityWorld.xz
              : (nCity.x > nCity.z ? vCityWorld.zy : vCityWorld.xy);
          float hazardStripe = step(0.5, fract((hazardUv.x + hazardUv.y) / max(hazardPeriod, 0.01)));
          diffuseColor.rgb *= mix(1.0, 0.07, hazardStripe);`
              : ''
          }
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, snowColor, citySnow);
        ${kind === 'metal' ? 'diffuseColor.rgb *= 1.0 - cityDetail * 0.3 * step(0.97,fract(vCityWorld.y*1.5));' : ''}
        ${
          kind === 'facade'
            ? `${windowCode}
          diffuseColor.rgb = mix(diffuseColor.rgb, windowTex * 0.3, windowMask * cityDetail);
          diffuseColor.rgb *= 1.0 - cityDetail*0.35*step(0.94,fract(windowCell.y));`
            : ''
        }
      `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.8 + cityHeight * 0.5, cityDetail * surfaceReady) * (1.0 - weatherGloss), 0.04, 1.0);
        ${hasPuddles ? 'roughnessFactor = mix(roughnessFactor, mix(max(roughnessFactor, 0.78), 0.14, cityPuddle), puddleParams.w * cityDetail);' : ''}
        roughnessFactor = mix(roughnessFactor, 1.0, citySnow);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor *= 1.0 - citySnow;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (cityBump > 0.0 && cityDetail > 0.0 && surfaceReady > 0.5) {
          float cityBumpFade = (1.0 - smoothstep(1.0, 4.0, length(fwidth(vCityWorld)) * ${texelsPerPixel})) * (1.0 - cityPuddle * 0.85);
          vec2 cityDh = vec2(dFdx(cityHeight), dFdy(cityHeight)) * cityBump * ${glsl(config.bump)} * cityBumpFade;
          normal = cityPerturbNormal(-vViewPosition, normal, cityDh, faceDirection);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${kind === 'facade' ? 'totalEmissiveRadiance += windowLight;' : ''}
        ${kind === 'glass' || kind === 'glass_clear' ? 'totalEmissiveRadiance += glassGlow * cityDetail * (0.3 + 0.7*pow(max(0.0,1.0-abs(dot(normal,normalize(vViewPosition)))),3.0));' : ''}
      `,
      );
  };
  material.customProgramCacheKey = () => `urban:${kind}`;
  if (kind === 'facade') {
    const glow = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    glow.onBeforeCompile = (shader) => {
      worldPositionShader(shader);
      Object.assign(
        shader.uniforms,
        windowAtlasUniforms(facadeGrids.get(material)!),
      );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${windowCode}\nfloat windowGlow = windowMask * windowLit * cityDetail; diffuseColor.rgb = windowTex * windowParams.w * windowLit * cityDetail; diffuseColor.a = windowGlow * 0.18;`,
        )
        .replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\ngl_FragColor.a = windowGlow * 0.18;',
        );
    };
    glow.customProgramCacheKey = () => 'facadeEmission';
    material.userData.bloom = true;
    material.userData.bloomMaterial = glow;
  }
  return material;
}

export function syncUrbanMaterials(): void {
  for (const [material, kind] of themedMaterials) {
    if (kind === 'light_panel')
      material.emissive.set(urbanColor(kind)).multiplyScalar(getPowerLevel());
    else material.color.set(urbanColor(kind));
  }
  const weather = tuning.weather;
  urbanUniforms.snowPattern.value.set(
    weather.snowPatchFrequency,
    weather.snowWearFrequency,
    weather.snowWearStretch,
  );
  urbanUniforms.snowMaskRange.value.set(
    weather.snowMaskLow,
    weather.snowMaskHigh,
  );
  urbanUniforms.cityDetail.value = tuning.render.citySurfaceDetail;
  urbanUniforms.cityBump.value = tuning.render.cityBumpStrength;
  urbanUniforms.hazardPeriod.value = tuning.render.cityHazardPeriod;
  urbanUniforms.windowWarm.value.set(tuning.render.panoramaWindowWarm);
  urbanUniforms.windowCool.value.set(tuning.render.panoramaWindowCool);
  urbanUniforms.glassGlow.value.set(tuning.render.skyHorizon);
  const c = tuning.city;
  urbanUniforms.windowPitch.value.set(c.windowPitchXM, c.windowPitchYM);
  urbanUniforms.windowSize.value.set(
    c.windowMinWidthM,
    c.windowMaxWidthM,
    c.windowMinHeightM,
    c.windowMaxHeightM,
  );
  urbanUniforms.windowParams.value.set(
    c.windowLitFraction,
    c.windowLitEmission,
    c.windowDarkEmission,
    c.windowBloom,
  );
  const p = tuning.puddles;
  urbanUniforms.puddleParams.value.set(
    p.edgeLow,
    p.edgeHigh,
    p.darken,
    p.roughnessContrast,
  );
}
