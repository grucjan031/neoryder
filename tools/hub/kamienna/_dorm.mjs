// Sypialnia Kamiennej (peron 1, za domami z kontenerów): prycze po obu stronach dywanu, piec i umywalki przy drzwiach.
import {
  C,
  PI,
  Q,
  box,
  decor,
  furn,
  fx,
  glow,
  hangLamp,
  hangLantern,
  light,
  neonText,
  panel,
} from './_kit.mjs';
import { DORM, DORM_DOOR } from './_shell.mjs';

const r = DORM;
const H = 3.3;
/** Prycze prostopadle do ścian: północny i południowy rząd (x), wezgłowia przy murze. */
export const DORM_BUNKS = [7.45, 9.4, 11.35, 13.3];
export const DORM_Z = { n: r.z0 + 1.1, s: r.z1 - 1.1 };
/** Materace `kz_bunk` nad podłogą. */
export const MATTRESS = { lower: 0.575, upper: 1.605 };
export const DORM_STOVE = { x: 18.2, z: r.z0 + 0.42 };
/** Wolna dolna prycza dla gracza. */
export const DORM_FREE = { x: DORM_BUNKS[3], z: DORM_Z.s };
const SOFA = { x: 20.35, z: -20.35 };
/** Środek siedziska, kierunek twarzy i wysokość (2,5 cm nad poduszką: tyle bierze płaszcz). */
export const DORM_SEATS = {
  armchair: { x: 16.75, z: -21.1, rotationDeg: 62, heightM: 0.475 },
  sofa: { x: SOFA.x, z: SOFA.z - 0.5, rotationDeg: 270, heightM: 0.475 },
  table: { x: 15.05, z: -16.74, rotationDeg: 0, heightM: 0.48 },
  across: { x: 15.15, z: -15.24, rotationDeg: 194, heightM: 0.48 },
};
/** Drugi koniec kanapy zostaje dla gracza. */
export const DORM_SOFA_FREE = { x: SOFA.x, z: SOFA.z + 0.5 };

export function buildDorm(L) {
  entrance(L);
  beds(L);
  hearth(L);
  washing(L);
  table(L);
  aisle(L);
}

function entrance(L) {
  const { x0, x1, top } = DORM_DOOR;
  const mid = (x0 + x1) / 2;
  for (const x of [x0 - 0.12, x1])
    box(L, x, x + 0.12, 0, top + 0.12, -13.02, -12.92, 'wood');
  box(L, x0, x1, top, top + 0.12, -13.02, -12.92, 'wood');
  neonText(L, 'SYPIALNIA', mid, 2.95, -12.95, 2.1, 0.38, 0, C.violet);
  glow(L, 'radial', mid, 2.3, -12.94, 4.2, 3.4, 0, C.violet, 0.26);
  decor(L, 'blk_mat', mid, 0.005, -14.45, 0);
}

function beds(L) {
  DORM_BUNKS.forEach((x, i) => {
    furn(L, 'kz_bunk', x, 0, DORM_Z.n, -Q);
    furn(L, 'kz_bunk', x, 0, DORM_Z.s, Q);
    for (const [z, yaw] of [
      [DORM_Z.n + 1.34, 0],
      [DORM_Z.s - 1.34, PI],
    ])
      if ((i + (yaw ? 1 : 0)) % 2 === 0)
        furn(L, 'brk_footlocker', x, 0, z, yaw, { scale: 0.86 });
    if (i === 0) return;
    const between = (x + DORM_BUNKS[i - 1]) / 2;
    furn(L, 'kz_bunk_curtain', between, 0, DORM_Z.n, i % 2 ? 0 : PI);
    furn(L, 'kz_bunk_curtain', between, 0, DORM_Z.s, i % 2 ? PI : 0);
  });
}

/** Kąt przy piecu na wprost drzwi: fotel, kanapa, herbata. */
function hearth(L) {
  const { x, z } = DORM_STOVE;
  furn(L, 'kz_home_stove', x, 0, z, 0);
  box(L, x - 0.09, x + 0.09, 2.2, H, z - 0.09, z + 0.09, 'metal');
  glow(L, 'soft', x, 0.7, z + 0.36, 1.5, 1.3, 0, C.amber, 0.5);
  // Priorytet: sala ma być jasna już widziana z peronu, a nie zapalać się po wejściu.
  light(L, x, 1.25, z + 1.35, C.amber, 14, 8, {
    priority: 3,
    flicker: { pattern: 'pulse', strength: 0.16, periodS: 2.1 },
  });
  decor(L, 'kz_rug', x, 0.006, -20.2, 0, { scale: 0.85 });
  const { armchair, sofa } = DORM_SEATS;
  furn(L, 'kz_booth_sofa', SOFA.x + 0.12, 0, SOFA.z, -Q, {
    h: sofa.heightM,
    scale: 0.85,
  });
  furn(L, 'kz_armchair', armchair.x, 0, armchair.z, Q, {
    h: armchair.heightM,
  });
  furn(L, 'kz_side_table', 16.6, 0, -19.85, 0.4, { scale: 0.75, h: 0.5 });
  decor(L, 'blk_tea_tray', 19.15, 0, -21.95, 0.3);
  decor(L, 'kz_floor_lamp', 21.35, 0, -19, 0);
  panel(L, 'poster', 'run24_rug', 20, 2, r.z0 + 0.02, 2.4, 1.6, 0);
  fx(L, 'steam', x + 0.1, 1.15, z + 0.1, 0.5);
}

function washing(L) {
  furn(L, 'kz_washbasins', r.x1 - 0.3, 0, -16.1, -Q);
  glow(L, 'soft', r.x1 - 0.1, 1.5, -16.1, 2.6, 2, -Q, C.white, 0.3);
  hangLamp(L, 21, 2.25, -16.1, 'white', H, 0.8);
  light(L, 20.9, 2.1, -16.2, C.white, 6, 5.5);
  furn(L, 'brk_lockers', r.x1 - 0.3, 0, -18.05, -Q);
  furn(L, 'brk_lockers_open', r.x1 - 0.42, 0, -21.95, -Q, { inset: 0.05 });
  const note = (texture, x, y, w, h) =>
    panel(L, 'poster', texture, x, y, r.z1 - 0.02, w, h, PI);
  note('brk_laundry_note', 21.85, 1.75, 0.7, 0.7);
  note('mtr_ee_cat', 16.55, 1.6, 0.62, 0.62);
  furn(L, 'kz_coat_rack', 20.45, 0, r.z1 - 0.01, PI, { solid: false });
  decor(L, 'kz_boots', 20.3, 0, r.z1 - 0.32, PI);
  furn(L, 'kz_basket', 21.9, 0, -14.6, 0.3, { scale: 0.85 });
}

/** Stół do kart i listów: jedna lampka, dwa krzesła. */
function table(L) {
  furn(L, 'blk_dining_table', 15.05, 0, -16, 0.04, { h: 0.78 });
  decor(L, 'blk_table_lamp', 15.36, 0.78, -15.86, 0);
  decor(L, 'kz_snacks', 14.85, 0.785, -16.02, 0.5, { scale: 0.6 });
  furn(L, 'blk_dining_chair', 15.05, 0, -16.78, 0, { h: 0.48 });
  furn(L, 'blk_dining_chair', 15.15, 0, -15.2, PI - 0.25, { h: 0.48 });
  glow(L, 'radial', 15.2, 1.4, r.z1 - 0.03, 2.8, 2.4, PI, C.amber, 0.28);
  panel(L, 'poster', 'kz_home_panorama', 15.15, 1.85, r.z1 - 0.02, 1.78, 1, PI);
  light(L, 15.2, 1.6, -16.1, C.amber, 5, 4.5);
}

/** Środek: dywan, girlanda i ściana zdjęć na końcu. */
function aisle(L) {
  const mid = (DORM_Z.n + DORM_Z.s) / 2;
  decor(L, 'kz_rug', 10.4, 0.006, mid, 0, { scale: 0.75 });
  decor(L, 'kz_garland', 10.4, 2.32, mid, 0, { scale: 0.62 });
  light(L, 11.4, 2.35, mid, C.amber, 8, 7);
  decor(L, 'kz_bunk_wall', r.x0 + 0.01, 0, mid, Q);
  glow(L, 'radial', r.x0 + 0.03, 1.7, mid, 4.6, 4, Q, C.violet, 0.36);
  light(L, r.x0 + 1.4, 1.9, mid, C.violet, 7, 6);
  // Sznur z praniem oddziela spanie od pieca.
  furn(L, 'kz_clothes_line', 15.1, 0, -21.35, Q, { h: 1.5, inset: 0.05 });
  furn(L, 'blk_bookshelf', 14.72, 0, r.z0 + 0.19, 0);
}

/** Domowe drobiazgi, które przybywają z poziomem kryjówki. */
export const DORM_STAGES = {
  4: (L) => {
    furn(L, 'kz_plant', 21.7, 0, -20.05, 0, { inset: 0.12 });
    furn(L, 'kz_plant', 16.35, 0, r.z1 - 0.42, PI, { inset: 0.12 });
  },
  7: (L) => {
    decor(L, 'kz_garland', 18.2, 2.32, -18.6, 0, { scale: 0.62 });
    decor(L, 'blk_toys', 17.6, 0.012, -19.1, 0.3);
  },
  9: (L) => {
    // Obok girlandy, nad przejściem między pryczami.
    for (const x of DORM_BUNKS.slice(0, 3))
      hangLantern(L, 'violet', x + 0.98, 2.2, -19.55, H);
  },
};
