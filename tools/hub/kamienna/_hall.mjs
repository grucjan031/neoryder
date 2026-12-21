// Wystrój hali: tablica misji, ognisko, domy z kontenerów, kable, woda, poligon.
import {
  C,
  PI,
  Q,
  Y,
  box,
  decor,
  fireBarrel,
  furn,
  fx,
  glow,
  hangLamp,
  light,
  mblock,
  neonText,
  panel,
  pt,
} from './_kit.mjs';
import { HALL_BOX, TRAIN_X, TRAIN_Z } from './_shell.mjs';

export const FIRE = { x: -14, z: -8.6 };
/** Kapanie na północny tor (x, z). */
export const DRIPS = [
  [-16, -2.4],
  [0, -1.2],
  [12, -3],
];

export function buildHall(L) {
  missions(L);
  fire(L);
  homes(L);
  water(L);
  range(L);
  southSide(L);
  cables(L);
  depth(L);
}

function missions(L) {
  const x = -23.8;
  mblock(L, 'met_drafting_table', x, 0, -10.9, 2.2, 1.48, 1.26, {
    material: 'metal',
  });
  box(L, x - 0.3, x + 0.3, 1.48, 1.52, -10.7, -10.45, 'metal', {
    interactive: true,
  });
  decor(L, 'met_departure_board', x, 2.6, -12.86, 0, { scale: 0.8 });
  L.setPieces.push({
    kind: 'departureBoard',
    position: { x, y: 3.4, z: -12.7 },
    size: { w: 6, h: 1.4 },
    yaw: 0,
    rows: [
      'M01 MASZTY        PERON 1',
      'M03 LIST PRZEWOZ. PERON 2',
      'M06 ODLEWNIA      PERON 1',
      'ZAJEZDNIA         ODWOLANY',
    ],
  });
  L.stations.push({
    id: 'missions',
    focus: {
      position: { x, y: 1, z: -10.9 },
      size: { x: 2.6, y: 2, z: 1.6 },
    },
    position: pt(x, -9),
    radius: 1.3,
    label: 'MISJE',
    sign: {
      position: { x, y: 4.65, z: -12.95 },
      size: { w: 2.4, h: 0.5 },
      yaw: 0,
      color: C.amber,
    },
  });
  light(L, x, 3.4, -9.9, C.amber, 18, 8);
  hangLamp(L, x, 2.5, -10.6, 'amber', 9, 1.6);
}

function fire(L) {
  const { x, z } = FIRE;
  fireBarrel(L, x, 0, z);
  L.fires.push({ position: { x, y: 0.95, z }, size: 1.05 });
  for (const s of [-1, 1])
    furn(L, 'met_crate_seat', x + s * 1.8, 0, z, 0, { h: 0.48 });
  light(L, x, 1.9, z, C.amber, 26, 10, {
    flicker: { pattern: 'pulse', strength: 0.18, periodS: 1.7 },
  });
  decor(L, 'ab_tarp_shelter', x - 2.4, 0, -9.7, 0);
  furn(L, 'met_booth_sofa', x - 2.4, 0, -9.9, 0, { h: 0.45, scale: 0.8 });
}

function homes(L) {
  // Przody kontenerów: okna, drzwi, daszki, klimatyzatory.
  const front = -10.46;
  for (const [x, y, lit] of [
    [-13, 3.5, true],
    [-16.4, 3.6, false],
    [6, 0.9, true],
    [8.9, 3.5, false],
    [12.6, 0.9, false],
    [15, 3.5, true],
  ]) {
    box(L, x - 0.55, x + 0.55, y, y + 0.75, front, front + 0.05, 'metal');
    box(
      L,
      x - 0.47,
      x + 0.47,
      y + 0.08,
      y + 0.67,
      front + 0.05,
      front + 0.07,
      lit ? 'neon_amber' : 'rubber',
    );
    if (lit)
      glow(L, 'soft', x, y + 0.35, front + 0.09, 2, 1.5, 0, C.amber, 0.3);
  }
  for (const [x, y] of [
    [-14.8, 3.2],
    [-12.4, 1.7],
    [8.4, 1.6],
    [14.8, 1.7],
    [11.9, 4.1],
  ])
    decor(L, 'city_ac_unit', x, y, front, 0);
  decor(L, 'city_awning', 12.9, 2.1, front, 0);
  furn(L, 'hw_camp_shack', 12.6, Y.gallery, -11.5, 0);
  furn(L, 'met_bunk_bed', 17, Y.gallery, -12.3, 0);
  decor(L, 'blk_drying_rack', 9.4, Y.gallery, -12.4, 0);
  light(L, 9.5, 7.8, -9.6, C.amber, 6, 7);
  // Magazyn pod końcem antresoli.
  furn(L, 'cave_crate_tarp', 21.9, 0, -11.9, 0, { scale: 0.8 });
  furn(L, 'met_field_cot', 19.2, 0, -12.3, 0, { h: 0.5 });
  light(L, 20.5, 3.4, -11, C.white, 4, 5, {
    flicker: { pattern: 'fail', strength: 0.5, periodS: 19 },
  });
}

function water(L) {
  const surface = (y, gate) =>
    L.setPieces.push({
      kind: 'waterSurface',
      position: { x: 3, y, z: 0 },
      size: { x: 62, z: 12 },
      reflectBox: HALL_BOX,
      drips: DRIPS.map(([x, z]) => ({ x, y, z })),
      ...gate,
    });
  surface(-1.12, { until: 'm15-kamienna' });
  surface(Y.flood, { after: 'm15-kamienna' });
  for (const [x, z] of DRIPS) fx(L, 'drip', x, 8.6, z, 1.4);
  // Jedno żywe okno w martwym składzie; reszta ciemna.
  const x = TRAIN_X[0] - 2.2;
  for (const s of [-1, 1])
    glow(
      L,
      'soft',
      x,
      0.95,
      TRAIN_Z + s * 1.44,
      2.4,
      1.5,
      s < 0 ? PI : 0,
      C.amber,
      0.75,
    );
  light(L, x, 1.4, 1.8, C.amber, 14, 8);
  for (const [far, s] of [
    [4.8, -1],
    [18.6, -1],
    [9.4, 1],
  ])
    glow(
      L,
      'soft',
      far,
      0.95,
      TRAIN_Z + s * 1.44,
      1.8,
      1.2,
      s < 0 ? PI : 0,
      C.amber,
      0.4,
    );
}

function range(L) {
  box(L, 27.2, 28, 0, 1.6, -10.4, -8.8, 'metal');
  box(L, 27.14, 27.2, 0.9, 1.4, -9.9, -9.3, 'metal', { interactive: true });
  L.stations.push({
    id: 'arena',
    focus: {
      position: { x: 27.6, y: 0.8, z: -9.6 },
      size: { x: 0.9, y: 1.6, z: 1.8 },
    },
    position: pt(25.7, -9.6),
    radius: 1.1,
    label: 'POLIGON',
    sign: {
      position: { x: 27.98, y: 3, z: -9.6 },
      size: { w: 2.6, h: 0.6 },
      yaw: -Q,
      color: C.blue,
    },
  });
  light(L, 25.8, 3.6, -8.6, C.blue, 10, 9);
  light(L, 30, 1.2, 0, C.blue, 9, 12);
  for (const z of [-3.5, 3.5])
    L.setPieces.push({
      kind: 'lightShaft',
      position: { x: 31.4, y: 1.6, z },
      size: { x: 3.4, y: 3.4, z: 4.2 },
      color: '#3d7bff',
      intensity: 0.5,
    });
}

function southSide(L) {
  // Stragan Marka, pranie, graty za składem.
  furn(L, 'met_stall_parts', -12, 0, 11.6, PI, { h: 1.1 });
  light(L, -12, 2.5, 9.9, C.green, 7, 6);
  furn(L, 'cave_crate_tarp', -6.6, 0, 11.4, 0);
  furn(L, 'met_vent_unit', -16.4, 0.2, 12.7, PI, { solid: false });
  furn(L, 'bw_stn_vending', 20.9, 0, 12.5, PI);
  light(L, 20.9, 1.8, 11.4, C.violet, 6, 6);
  light(L, 2.5, 2.7, 11.6, C.blue, 7, 7);
  light(L, 23, 2.4, 11.6, C.amber, 6, 6);
}

/** Okna w głębi ścian i zimne lampy co kilkanaście metrów: skala hali bez nowych świateł. */
function depth(L) {
  const far = (x, y, s, tone) => {
    const z = s * 12.98;
    for (const d of [-0.45, 0.45])
      box(
        L,
        x + d - 0.35,
        x + d + 0.35,
        y,
        y + 0.9,
        Math.min(z, z - s * 0.03),
        Math.max(z, z - s * 0.03),
        `neon_${tone}`,
      );
    glow(
      L,
      'soft',
      x,
      y + 0.45,
      z - s * 0.06,
      3,
      2,
      s < 0 ? 0 : PI,
      C[tone],
      0.28,
    );
  };
  far(3, 6.9, -1, 'violet');
  far(19, 6.8, -1, 'violet');
  far(-16, 5.8, 1, 'violet');
  far(8, 6.4, 1, 'blue');
  far(24, 6.2, 1, 'violet');
  for (const x of [-1.5, 24.6]) hangLamp(L, x, 3.4, -8.6, 'blue', 9);
  for (const x of [-20.8, -6, 0.6]) hangLamp(L, x, 3.4, 9, 'violet', 9);
  light(L, -1.5, 3.1, -8.6, C.blue, 12, 9);
  light(L, -20.8, 3.1, 9, C.violet, 12, 9);
  light(L, 0.6, 3.1, 9, C.violet, 10, 8);
}

function cables(L) {
  for (const [x, y, z, yaw] of [
    [-22, 6.6, -6, 0.2],
    [-13, 7.4, -5, -0.15],
    [-2, 7.2, -4, 0.3],
    [9, 8.4, -3, 0],
    [19, 8, -5, -0.2],
    [-18, 6.8, 6, 0.1],
    [-3, 8, 5, -0.2],
    [18, 7.6, 6, 0.2],
    [-24, 6, 0, Q],
    [0, 8.6, 0, Q],
  ])
    decor(L, 'city_cable_span', x, y, z, yaw);
  for (const x of [-25, -17, -1])
    decor(L, 'met_pipe_run_ceiling', x, 4.9, -12.4, 0);
  for (const x of [-26, -14, -10, -2, 16, 20, 25])
    decor(L, 'met_pipe_run_ceiling', x, 4.3, 12.4, 0);
  neonText(L, 'KAMIENNA', -4, 7.4, -12.98, 5.2, 0.95, 0, C.white, {
    flicker: { pattern: 'fail', strength: 0.6, periodS: 23 },
  });
  panel(L, 'poster', 'banner_iskra', -27.96, 7.4, 0, 5, 3, Q, { glow: 0.25 });
}
