import { RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { resolveTextureKey } from './comicSurfaces';

export type SurfaceTexture =
  | 'fus_reactor_floor'
  | 'fus_reactor_concrete'
  | 'fus_shield_panel'
  | 'fus_control_tile'
  | 'met_terrazzo'
  | 'met_wall_tile_green'
  | 'met_wall_tile_cream'
  | 'met_vault_concrete'
  | 'kz_wet_floor'
  | 'kz_slab_floor'
  | 'kz_block_wall'
  | 'kz_platform_paver'
  | 'kz_patch_plate'
  | 'kz_wagon_panel'
  | 'kz_floor_mesh'
  | 'kz_clinic_mosaic'
  | 'kz_bar_parquet'
  | 'kz_memorial_fans'
  | 'kz_bar_floor'
  | 'kz_forge_blocks'
  | 'kz_forge_floor'
  | 'kz_pump_plate'
  | 'kz_pump_floor'
  | 'kz_memorial_floor'
  | 'kz_clinic_floor'
  | 'kz_clinic_tile'
  | 'met_ballast'
  | 'met_platform_edge_strip'
  | 'met_rubber_floor'
  | 'res_arch_concrete'
  | 'res_dark_walnut'
  | 'res_nero_marble'
  | 'res_plush_carpet'
  | 'sum_granite'
  | 'sum_grass'
  | 'sum_scree'
  | 'sum_snow'
  | 'sum_pine'
  | 'cav_rock'
  | 'cav_flowstone'
  | 'cav_floor'
  | 'cav_grate'
  | 'cav_tarp'
  | 'cav_cables'
  | 'gol_floor'
  | 'gol_wall'
  | 'gol_concrete'
  | 'gol_hide_burnt'
  | 'gol_skin'
  | 'bio_moss'
  | 'bio_path'
  | 'bio_bark'
  | 'blk_floor_terrazzo'
  | 'blk_wall_corridor'
  | 'blk_floor_wood'
  | 'blk_bath_tile'
  | 'blk_wallpaper'
  | 'blk_smart_wall'
  | 'blk_rug'
  | 'bio_floor_white'
  | 'bio_floor_overgrown'
  | 'bio_wall_panel'
  | 'bio_wall_overgrown'
  | 'bio_resin'
  | 'cmd_floor_graphite'
  | 'cmd_wall_black'
  | 'cmd_wall_bunker'
  | 'cmd_carpet'
  | 'ech_boards'
  | 'ech_wallpaper'
  | 'ech_parquet'
  | 'ak_parquet'
  | 'ech_plaster_soot'
  | 'met_checker_floor'
  | 'met_oil_paint'
  | 'met_deco_wallpaper'
  | 'brk_hall_panel'
  | 'brk_parade_floor'
  | 'brk_mess_wall'
  | 'brk_dorm_wall'
  | 'brk_range_foam'
  | 'brk_gym_wall'
  | 'met_hex_floor'
  | 'lux_gym_rubber'
  | 'lux_drywall'
  | 'lux_wood_floor'
  | 'lux_wall_fabric'
  | 'run24_wallpaper'
  | 'run10_green'
  | 'run10_lime'
  | 'run9_tile'
  | 'run8_wall'
  | 'run7_wall'
  | 'run4_wall'
  | 'run10_brick'
  | 'run23_wall'
  | 'run6_awning'
  | 'run6_wall'
  | 'run5_floor'
  | 'run5_wall'
  | 'run25_moss'
  | 'run25_wall'
  | 'run24_ceiling'
  | 'run28_carpet'
  | 'run28_wall'
  | 'run28_ceiling'
  | 'run28_deck'
  | 'run28_hull'
  | 'run29_ground'
  | 'run29_stripes'
  | 'run29_boards'
  | 'run29_rounding'
  | 'run29_spook'
  | 'run29_track'
  | 'run30_tile'
  | 'run30_tile_warm'
  | 'run30_mosaic'
  | 'run30_pool'
  | 'run30_vault'
  | 'run31_floor'
  | 'run31_concrete'
  | 'run31_wall'
  | 'run31_office'
  | 'run31_carpet'
  | 'run31_lino'
  | 'run31_ceiling'
  | 'run31_deck'
  | 'run32_clean'
  | 'run32_panel'
  | 'run32_wet'
  | 'run32_grimy'
  | 'run32_glaze'
  | 'run32_terrazzo'
  | 'run32_canteen'
  | 'run32_filter'
  | 'run32_mesh'
  | 'run32_facade'
  | 'run33_floor'
  | 'run33_wall_hall'
  | 'run33_wall_flood'
  | 'run33_wall_storm'
  | 'run33_wall_daily'
  | 'run33_wall_robot'
  | 'run33_wall_planet'
  | 'run33_wall_legend'
  | 'run33_wall_white'
  | 'run33_wall_shop'
  | 'run33_wall_back'
  | 'run33_wall_garden'
  | 'run33_ceiling'
  | 'run33_parquet'
  | 'run33_cloth'
  | 'run33_depth'
  | 'run33_stars'
  | 'run33_parade'
  | 'run33_confetti'
  | 'run33_garden'
  | 'run33_ceil_lamele'
  | 'run33_ceil_fale'
  | 'run33_ceil_kasetony'
  | 'run33_ceil_ruszt'
  | 'run33_marmur'
  | 'lux_marble_light'
  | 'lux_plaster_warm'
  | 'lux_oak_light'
  | 'lux_carpet_warm'
  | 'blm_floor_wet'
  | 'blm_floor_plate'
  | 'blm_wall_tile'
  | 'blm_wall_brick'
  | 'blm_wall_scrap'
  | 'blm_ceiling'
  | 'trm_floor_epoxy'
  | 'trm_floor_lane'
  | 'trm_wall_panel'
  | 'trm_wall_concrete'
  | 'trm_office_wall'
  | 'trm_ceiling'
  | 'pst_floor_concrete'
  | 'pst_floor_tile'
  | 'pst_floor_wood'
  | 'pst_wall_plaster'
  | 'pst_wall_brick'
  | 'pst_ceiling'
  | 'pst_wallpaper'
  | 'brk_floor_epoxy'
  | 'brk_wall_block'
  | 'brk_tile'
  | 'vlt_floor_stone'
  | 'vlt_wall_stone'
  | 'vlt_steel_vault'
  | 'mtr_platform_slab'
  | 'mtr_wall_panel'
  | 'mtr_tunnel_lining'
  | 'dc_dancefloor_tile'
  | 'junk_ground'
  | 'junk_crushed_bale'
  | 'junk_rust_plate'
  | 'junk_tire_wall'
  | 'dc_acoustic_wall'
  | 'dc_black_lacquer'
  | 'dc_velvet_upholstery'
  | 'dc_rubber_floor_dark'
  | 'dc_mirror_tiles'
  | 'stn_terrazzo'
  | 'stn_platform_tiles'
  | 'stn_wall_tiles'
  | 'targ_wet_pavers'
  | 'targ_wood_planks'
  | 'targ_fish_tiles'
  | 'off_carpet_tile'
  | 'off_polished_granite'
  | 'off_wood_slat_wall'
  | 'med_resin_floor'
  | 'med_wall_panel'
  | 'med_atrium_terrazzo'
  | 'lab_epoxy_floor'
  | 'lab_bunker_concrete'
  | 'lab_cleanroom_wall'
  | 'mall_stone_floor'
  | 'mall_terrazzo_inlay'
  | 'mall_acoustic_ceiling'
  | 'container_corrugated_navy'
  | 'container_corrugated_olive'
  | 'container_corrugated_ochre'
  | 'container_corrugated_graphite'
  | 'crane_paint'
  | 'quay_concrete'
  | 'quay_lines'
  | 'rubber_fender'
  | 'steel_grating'
  | 'overpass_concrete'
  | 'smog_soot_wall'
  | 'roof_tar'
  | 'roof_hvac_metal'
  | 'market_tarp'
  | 'hazard_stripes_worn'
  | 'formwork_plywood'
  | 'concrete_raw_cast'
  | 'slag_heap'
  | 'cooling_tower_concrete'
  | 'turbine_hall_floor'
  | 'ship_hull_paint'
  | 'ship_deck_steel'
  | 'rail_ballast'
  | 'rail_sleeper_concrete'
  | 'snow_asphalt'
  | 'snow_concrete'
  | 'maglev_body_panel'
  | 'snow'
  | 'gas_station_tiles'
  | 'highway_asphalt_worn'
  | 'scaffold_planks'
  | 'hazard_stripes_worn'
  | 'flood_brick_algae'
  | 'boardwalk_planks'
  | 'canal_stone_wall'
  | 'excavation_dirt'
  | 'scaffold_planks'
  | 'hazard_stripes_worn'
  | 'concrete'
  | 'asphalt'
  | 'asphalt_puddles'
  | 'metal_panel'
  | 'brick'
  | 'grime'
  | 'painted_metal'
  | 'rust_metal'
  | 'corrugated'
  | 'plastic'
  | 'rubber'
  | 'wood_planks'
  | 'tarp'
  | 'tread_plate'
  | 'tiles_wall'
  | 'paving'
  | 'tech_panel'
  | 'plaster';
/** Foldery tekstur ładowanych przez materiały (powierzchnie i nadruki modeli). */
export type TextureFolder =
  'surfaces' | 'labels' | 'screens' | 'atlas' | 'summit';
export interface TextureEntry {
  map: { value: Texture | null };
  ready: { value: number };
}
const entries = new Map<string, TextureEntry>();
/** Tekstury w drodze: pobieranie i dekodowanie. */
const pending = new Set<Promise<void>>();
const readyListeners = new Map<string, Array<(texture: Texture) => void>>();
// Lista z Vite pozwala pominąć żądanie brakującego pliku (bez błędów HTTP w konsoli).
const available = new Set(
  Object.keys(
    import.meta.glob(
      '/public/assets/textures/{surfaces,labels,screens,atlas,summit}/*.webp',
    ),
  ).map((path) => path.slice('/public'.length)),
);
for (const path of Object.keys(
  import.meta.glob('/public/assets/textures/komiks/surfaces/*.webp'),
))
  available.add(path.slice('/public'.length));

/**
 * Leniwe ładowanie współdzielonej tekstury; testy headless i motyw white nie
 * wykonują żądań. Tekstury żyją przez całą sesję (jak cache materiałów).
 */
export function assetTexture(
  folder: TextureFolder,
  id: string,
  onReady?: (texture: Texture) => void,
): TextureEntry {
  const key = `${folder}/${id}`;
  let entry = entries.get(key);
  if (entry) {
    if (onReady) {
      if (entry.map.value) onReady(entry.map.value);
      else readyListeners.get(key)?.push(onReady);
    }
    return entry;
  }
  entry = { map: { value: null }, ready: { value: 0 } };
  entries.set(key, entry);
  readyListeners.set(key, onReady ? [onReady] : []);
  if (typeof window !== 'undefined') {
    const target = entry;
    const path = `/assets/textures/${resolveTextureKey(folder, id)}.webp`;
    if (!available.has(path)) {
      console.warn(`Brak tekstury ${path}; użyto wzoru zastępczego.`);
      readyListeners.delete(key);
      return entry;
    }
    const loading = fetch(path)
      .then(async (response) => {
        if (
          !response.ok ||
          !response.headers.get('content-type')?.startsWith('image/')
        )
          throw new Error(path);
        const bitmap = await createImageBitmap(await response.blob());
        const texture = new Texture(bitmap);
        if (folder === 'surfaces' || folder === 'summit')
          texture.wrapS = texture.wrapT = RepeatWrapping;
        if (id !== 'asphalt_puddles') texture.colorSpace = SRGBColorSpace;
        // ImageBitmap i tak nie jest odwracany przez WebGL; UV glTF zakładają brak odwrócenia.
        texture.flipY = false;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        target.map.value = texture;
        target.ready.value = 1;
        for (const listener of readyListeners.get(key) ?? []) listener(texture);
        readyListeners.delete(key);
      })
      .catch(() => {
        readyListeners.delete(key);
        console.warn(`Brak tekstury ${path}; użyto wzoru zastępczego.`);
      });
    trackTexture(loading);
  }
  return entry;
}

/** Dolicza pobieranie do rozgrzewki. */
export function trackTexture(loading: Promise<void>): void {
  pending.add(loading);
  void loading.finally(() => pending.delete(loading));
}

/**
 * Zwalnia pamięć karty po pokoju. Obrazy zostają, więc tekstura użyta w następnym pokoju wysyła się
 * ponownie (w rozgrzewce); bez tego run po kilkunastu mapach trzyma na karcie tekstury wszystkich.
 */
export function releaseTextureMemory(): void {
  for (const entry of entries.values()) entry.map.value?.dispose();
}

/** Zamówione dotąd tekstury są zdekodowane (albo zgłosiły brak). Rozgrzewka wysyła je przed startem gry. */
export async function texturesSettled(): Promise<void> {
  await Promise.all(pending);
}

export function surfaceTexture(name: SurfaceTexture): TextureEntry {
  // Temporary substitutes until stage C supplies the residence textures.
  const fallback: Partial<Record<SurfaceTexture, SurfaceTexture>> = {
    res_arch_concrete: 'concrete_raw_cast',
    res_dark_walnut: 'off_wood_slat_wall',
    res_nero_marble: 'off_polished_granite',
    res_plush_carpet: 'off_carpet_tile',
    met_rubber_floor: 'rubber_fender',
  };
  const resolved = available.has(
    `/assets/textures/${resolveTextureKey('surfaces', name)}.webp`,
  )
    ? name
    : (fallback[name] ?? name);
  return assetTexture('surfaces', resolved);
}

/** Wyłącza próbki gotowych powierzchni komiksowych na czas ablacji debug. */
export function debugDisableComicTextures(): () => void {
  const active = [...entries].filter(([key, entry]) => {
    const [folder, id] = key.split('/');
    return (
      folder === 'surfaces' &&
      id &&
      entry.ready.value &&
      resolveTextureKey('surfaces', id).startsWith('komiks/')
    );
  });
  for (const [, entry] of active) entry.ready.value = 0;
  return () => {
    for (const [, entry] of active) entry.ready.value = 1;
  };
}
