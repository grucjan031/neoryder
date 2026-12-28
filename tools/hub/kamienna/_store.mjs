// Magazyn Kamiennej (peron 1, za tablicą misji): regały, beczki, zbrojownia pod roletą i zatoki na towar.
// Zatoki zapełniają się z poziomem kryjówki: `STORE_STAGES` dokłada `_wing.mjs` jako kawałki `level`.
import {
  C,
  PI,
  Q,
  box,
  collider,
  decal,
  decor,
  furn,
  glow,
  hangLamp,
  hangLantern,
  light,
  neonText,
  panel,
} from './_kit.mjs';
import { STORE, STORE_DOOR } from './_shell.mjs';

const r = STORE;
const H = 3.8;
/** Klatka na broń w północno-zachodnim rogu. */
export const CAGE = { x1: -24, z1: -20.4 };
/** Zatoki na palety przy ścianie północnej (środek palety). */
const BAYS = [-22.6, -21.15, -19.7, -18.25, -16.8].map((x) => ({
  x,
  z: -22.9,
}));
export const STORE_GUARD = { x: -25.05, z: -18.75, rotationDeg: 342 };
/** Żywa tablica zapasów nad roletą zbrojowni. */
export const STOCK_SCREEN = {
  mode: 'stock',
  position: { x: (r.x0 + CAGE.x1) / 2, y: 3.14, z: CAGE.z1 + 0.19 },
  size: { w: 3.3, h: 0.82 },
  yaw: 0,
  tint: C.green,
};

export function buildStore(L) {
  entrance(L);
  armoury(L);
  counter(L);
  shelves(L);
  water(L);
  bays(L);
  ceiling(L);
}

function entrance(L) {
  const { x0, x1, top } = STORE_DOOR;
  const mid = (x0 + x1) / 2;
  // Rama w pasy ostrzegawcze; napis wisi pod nadprożem, bo wyżej jest tablica odjazdów.
  for (const x of [x0 - 0.13, x1])
    box(L, x, x + 0.13, 0, top, -13.02, -12.9, 'hazard');
  box(L, x0, x1, 2.2, top, -13.08, -12.96, 'metal');
  neonText(L, 'MAGAZYN', mid, 2.4, -12.94, 1.7, 0.31, 0, C.amber);
  glow(L, 'down', mid, 1.5, -12.92, 3, 2.4, 0, C.amber, 0.3);
  // Podniesiona roleta: zwój pod stropem przejścia.
  box(L, x0, x1, 2.28, top, -13.95, -13.55, 'corrugated');
}

/** Zbrojownia: widać ją od progu, a wejść nie można. */
function armoury(L) {
  const { x1, z1 } = CAGE;
  const w = x1 - r.x0;
  decor(L, 'mall_shutter_grille', (r.x0 + x1) / 2, 0, z1, 0, {
    scale: w / 4,
  });
  collider(L, r.x0, x1, 0, 3.6, z1 - 0.1, z1 + 0.1);
  const d = z1 - r.z0;
  decor(L, 'mall_shutter_grille', x1, 0, r.z0 + d / 2, Q, { scale: d / 4 });
  collider(L, x1 - 0.1, x1 + 0.1, 0, 3.6, r.z0, z1);
  box(L, x1 - 0.12, x1 + 0.12, 0, H, z1 - 0.12, z1 + 0.12, 'hazard');
  box(L, r.x0, x1 - 0.12, 3.58, H, z1 - 0.11, z1 + 0.11, 'rust');
  box(L, x1 - 0.11, x1 + 0.11, 2.86, H, r.z0, z1 - 0.12, 'rust');
  // Obudowa tablicy zapasów.
  const { position: p, size } = STOCK_SCREEN;
  box(
    L,
    p.x - size.w / 2 - 0.07,
    p.x + size.w / 2 + 0.07,
    p.y - size.h / 2 - 0.07,
    p.y + size.h / 2 + 0.07,
    z1 + 0.1,
    p.z - 0.02,
    'metal',
  );
  decor(L, 'brk_rifle_rack', -26.5, 0, r.z0 + 0.28, 0, { scale: 1.05 });
  decor(L, 'kz_weapon_rack', r.x0 + 0.42, 0, -21.75, Q, { scale: 0.9 });
  decor(L, 'brk_ammo_3', -24.65, 0, -23.2, 0);
  decor(L, 'wh_weapon_case_stack', -24.95, 0, -21.8, -Q, { scale: 0.8 });
  hangLamp(L, -26, 2.75, -21.9, 'amber', H, 1.6);
  light(L, -26, 2.5, -21.7, C.amber, 18, 6.5, { priority: 2 });
  glow(L, 'soft', -26.4, 1.5, r.z0 + 0.08, 3.4, 2.8, 0, C.amber, 0.35);
}

/** Kontuar magazyniera: księga wydań, stołek i plakaty „zdobyte” w Kurogane. */
function counter(L) {
  furn(L, 'kz_entry_desk', -23.1, 0, r.z1 - 0.5, PI, { h: 1.05 });
  furn(L, 'kz_bar_stool', -21.75, 0, r.z1 - 0.6, 0, { h: 0.48 });
  const poster = (texture, x, y, z, w, h, yaw) =>
    panel(L, 'poster', texture, x, y, z, w, h, yaw);
  poster('trm_manifest', -23.5, 2.05, r.z1 - 0.02, 0.8, 1.1, PI);
  poster('wh_poster_hands', -22.3, 2.05, r.z1 - 0.02, 0.76, 1.14, PI);
  poster('wh_poster_days', r.x0 + 0.02, 1.75, -19.7, 0.76, 1.14, Q);
  poster('trm_iskra_label', -20.75, 2.1, r.z1 - 0.02, 1.2, 0.8, PI);
  furn(L, 'kz_tool_cart', r.x0 + 0.42, 0, -15.3, Q);
  furn(L, 'kz_ladder', r.x0 + 0.42, 0, -17.25, Q);
  decor(L, 'kz_breaker', r.x0 + 0.01, 0.6, -18.4, Q, { scale: 0.75 });
  hangLamp(L, -25.6, 2.8, -16.6, 'white', H, 1.4);
  light(L, -25.4, 2.7, -16.6, C.white, 14, 8, { cone: true, priority: 3 });
}

function shelves(L) {
  // Podwójny rząd pośrodku: od wejścia części, od zatok sprzęt.
  for (const [model, x, back] of [
    ['kz_parts_shelf', -21.2, false],
    ['trm_parcel_shelf', -18.75, false],
    ['blm_tech_shelf', -21.2, true],
    ['brk_uniform_shelf', -18.75, true],
  ])
    furn(L, model, x, 0, back ? -19.32 : -18.6, back ? PI : 0);
  // Ściana południowa: żywność.
  furn(L, 'run23_wall_jars', -18.7, 0, r.z1 - 0.03, PI, { h: 3 });
  furn(L, 'met_market_crates', -16.2, 0, r.z1 - 0.72, PI);
  furn(L, 'kz_ferry_crate_jars', -20.7, 0, -14.32, PI + 0.06, { block: {} });
  decor(L, 'kz_ferry_crate_roots', -20.72, 0.4, -14.32, PI - 0.05);
  neonText(L, 'ŻYWNOŚĆ', -18.7, 3.36, r.z1 - 0.06, 1.6, 0.3, PI, C.green);
  neonText(L, 'CZĘŚCI', -20, 2.72, -18.27, 1.4, 0.3, 0, C.amber);
  hangLamp(L, -19.4, 2.85, -16.5, 'amber', H, 1.4);
  light(L, -19.2, 2.7, -16.4, C.amber, 12, 8);
}

function water(L) {
  furn(L, 'kz_barrel_rack', r.x1 - 0.6, 0, -17.6, -Q);
  furn(L, 'cave_barrels', r.x1 - 0.72, 0, -19.7, -Q + 0.2);
  decor(L, 'blk_cans', r.x1 - 1.55, 0, -18.95, 0.7);
  neonText(L, 'WODA', r.x1 - 0.05, 2.35, -17.6, 1.1, 0.32, -Q, C.blue);
  glow(L, 'radial', r.x1 - 0.06, 2, -17.8, 3.8, 3, -Q, C.blue, 0.3);
}

/** Zatoki: na starcie dwie zajęte, reszta to puste palety. */
function bays(L) {
  BAYS.forEach(({ x, z }, i) => {
    decal(L, 'floor_pallet_bay', x, 0.012, z + 0.1, 1.35, 1.35, 0, 'floor', {
      tint: '#8f8a80',
      opacity: 0.6,
    });
    decor(L, 'cave_pallet', x, 0, z, 0);
    neonText(
      L,
      String(i + 1),
      x,
      2.75,
      r.z0 + 0.06,
      0.3,
      0.36,
      0,
      i % 2 ? C.violet : C.amber,
    );
  });
  furn(L, 'bw_targ_crate_stack', BAYS[0].x, 0.14, BAYS[0].z, 0, {
    scale: 0.92,
  });
  furn(L, 'trm_pallet_wrapped_b', BAYS[2].x, 0, BAYS[2].z, 0);
  decal(L, 'graffiti_iskra', -20.4, 3.02, r.z0 + 0.014, 1.05, 1.15, 0, 'wall');
  hangLamp(L, -20.6, 2.85, -21.3, 'blue', H, 1.4);
  light(L, -20.2, 2.6, -21.1, C.blue, 11, 8);
}

function ceiling(L) {
  // Szyna z wciągnikiem: jego hak wisi nad alejką zatok.
  box(L, CAGE.x1 + 0.12, r.x1, 3.56, 3.74, -21.66, -21.5, 'metal');
  decor(L, 'run10_trolley', -17.6, 3.5, -21.58, 0, { scale: 0.62 });
  // Przy ścianie, żeby nie zasłaniał tablicy zapasów nad kratą.
  decor(L, 'kz_cable_tray', -27.55, 3.35, -17.4, Q);
  for (const x of [-22, -18]) decor(L, 'kz_pipe_run', x, 3.05, -20.1, 0);
}

/** Co przybywa w magazynie na kolejnych poziomach kryjówki. */
export const STORE_STAGES = {
  2: (L) => furn(L, 'trm_pallet_wrapped', BAYS[1].x, 0, BAYS[1].z, 0),
  3: (L) =>
    furn(L, 'city_crates', BAYS[3].x, 0.14, BAYS[3].z, 0, { scale: 0.9 }),
  4: (L) => {
    furn(L, 'kz_loot_crates', BAYS[4].x, 0.14, BAYS[4].z, 0.08);
    decor(L, 'kz_loot_crates', BAYS[4].x + 0.05, 1.1, BAYS[4].z, -0.2, {
      scale: 0.7,
    });
  },
  5: (L) =>
    decor(L, 'wh_weapon_case_stack', -24.95, 0.88, -21.8, -Q, { scale: 0.74 }),
  6: (L) => {
    decor(L, 'trm_crate_long', -21.1, 2.33, -18.96, 0, { scale: 0.86 });
    decor(L, 'kz_ferry_crate_roots', -18.3, 2.2, -18.7, 0.2);
    decor(L, 'kz_ferry_crate_jars', -19.3, 2.2, -18.75, -0.15);
  },
  7: (L) => furn(L, 'kz_barrels', r.x1 - 0.55, 0, -21.2, -Q),
  8: (L) => {
    decor(L, 'kz_ferry_crate_jars', BAYS[2].x + 0.1, 1.11, BAYS[2].z, 0.3);
    decor(L, 'trm_crate_secure', BAYS[1].x, 1.4, BAYS[1].z, 0, { scale: 0.68 });
  },
  9: (L) => {
    for (const [x, tone] of [
      [-22.2, 'amber'],
      [-19.4, 'green'],
      [-16.8, 'violet'],
    ])
      hangLantern(L, tone, x, 2.55, -15.6, H);
  },
  10: (L) => {
    neonText(
      L,
      'NICZEGO NAM NIE ZABRAKNIE',
      r.x0 + 0.05,
      // Na wolnym kawałku ściany między drabiną a wejściem.
      2.65,
      -15.45,
      2.5,
      0.3,
      Q,
      C.green,
    );
    panel(
      L,
      'poster',
      'kz_banner_iskra',
      r.x1 - 0.02,
      2.15,
      -15.55,
      1.2,
      1.6,
      -Q,
    );
  },
};
