// Fabryka chipów (run32), część druga: szatnia ze śluzą, stołówka, pralnia, linia R, wentylatornia,
// media, poziom pod podłogą, rampa wysyłkowa i mechanizmy.
import { COLOR, R, vec } from './_runKit.mjs';
import { PI, Q, bounds, box, still } from './_placeKit.mjs';
import {
  COAL,
  COOL,
  CREAM,
  EXIT_X,
  HONEY,
  LOW,
  MESH,
  PANEL,
  SILVER,
  TERRAZZO,
  UP,
  WARM,
  arm,
  belt,
  body,
  conveyor,
  feeder,
  lamp,
  lit,
  octagon,
  outside,
  rail,
  solidParts,
  voice,
} from './_run32Kit.mjs';

export function backrooms(k, m) {
  entry(k, m);
  canteen(k, m);
  laundry(k, m);
  liner(k, m);
  chem(k, m);
  fans(k, m);
  drain(k, m);
  vac(k, m);
  yard(k, m);
  mechanisms(k);
}

/* ───────────── szatnia i śluza ───────────── */

function entry(k, m) {
  // Śluza: dmuchawy i dwa skrzydła, które nigdy nie są otwarte naraz. Obok drzwi, których nie ma.
  const x = -10.25;
  for (const [a, b] of [
    [x - 1.32, x - 1.12],
    [x + 1.12, x + 1.32],
  ])
    k.solid(R(a, b, 10.42, 13.84), 0, 2.86, CREAM, still);
  for (const s of [-1, 1])
    k.deco('run32_airside', x + s * 1.325, 0, 12.12, s * Q);
  k.solid(R(x - 1.36, x + 1.36, 10.4, 13.84), 2.86, 2.98, HONEY, still);
  k.solid(R(x - 1.1, x + 1.1, 10.44, 13.8), 0, 0.02, 'run32_filter', {
    walkable: true,
  });
  box(k, x, 2.8, 12.1, 0.3, 0.06, 2.4, 'neon_green', still);
  solidParts(k, 'run32_shower_arch', x, 0, 15.15, 0, [
    [-1.2, -0.95, 0, 2.6, -0.5, 0.5],
    [0.95, 1.2, 0, 2.6, -0.5, 0.5],
    [-1.2, 1.2, 2.56, 2.8, -0.5, 0.5],
  ]);
  for (const [z, phase] of [
    [14.46, 0],
    [10.3, 0.5],
  ]) {
    k.setPieces.push({
      kind: 'shuttle',
      model: 'run32_airleaf',
      position: vec(x, 0.02, z),
      to: vec(x + 2.28, 0.02, z),
      periodS: 13,
      holdShare: 0.72,
      phase,
      drive: 'sluza',
      solid: vec(2.2, 2.5, 0.14),
      cue: 'move',
    });
    box(k, x + 1.1, 2.62, z, 4.6, 0.1, 0.1, SILVER, still);
  }
  k.deco('run32_ghostdoor', 1.42, 0, 13.2, Q - 0.25);
  body(k, 1.2, 1.64, 0, 2.3, 12.75, 13.7);
  for (const [side, at] of [
    ['w', 20.2],
    ['e', 20.9],
  ]) {
    const [x, z] = m.against('entry', side, at, 'run32_suits');
    k.arena.qaIgnore(
      'modelInPassage',
      'run32_suits',
      { x, z },
      'pod przepustem kolei, który zaczyna się 2,7 m nad podłogą',
    );
  }
  m.against('entry', 'w', 17.3, 'run32_lockers');
  m.against('entry', 's', -10.4, 'run32_lockers');
  m.against('entry', 's', -8.5, 'run32_lockers');
  m.put('run32_shoebench', -7.6, 18.2, Q);
  m.put('run32_shoebench', -7.6, 21.2, Q);
  m.put('run32_lockers', 1.5, 23.78, PI);
  m.put('run32_gatedesk', 0.4, 21.2, -Q);
  m.put('off_office_chair', 1.7, 21, -Q);
  m.put('run32_hamper', 2.9, 14.9, 0);
  m.flight(vec(-3.2, 0, 24.97), vec(2.74, UP, 24.97), 1.7, {
    material: TERRAZZO,
    side: PANEL,
    nose: HONEY,
    base: 0,
    rails: [-1],
    railMaterial: HONEY,
  });
  m.art('entry', 'n', 2.4, 2, 'run32_gown', 1.05, 1.4);
  m.art('entry', 'e', 18.6, 1.6, 'run32_plan', 1.6, 1.2);
  m.art('entry', 'w', 24.96, 2, 'run32_robot', 0.9, 1.2);
  m.sign('entry', 'e', 14.72, 3.2, 'run32_sign_2', 1.1, 0.41, '#ffffff', 0.05);
  voice(k, m, 'entry', 's', -10, 3.1, 0.75);
  lamp(k, 'entry', -5.6, 22.6, 0, WARM, 28, 10);
  lamp(k, 'entry', -8.8, 17, 0, WARM, 24, 9.5);
  lamp(k, 'entry', 1.6, 17.2, 0, WARM, 24, 9.5);
  lit(k, 'entry', -10.25, 2, 15.6, COLOR.green, 10, 5);
  m.npc('terminalGuard', 1.5, 21.6, -1.4, 'cowering');
}

/* ───────────── stołówka ───────────── */

function canteen(k, m) {
  m.put('run32_counter', 2.2, 18.7, -Q, UP);
  for (const [x, z] of [
    [-9.8, 17.2],
    [-9.8, 21.6],
    [-6.2, 19.4],
    [-2.4, 17.4],
    [-2.4, 21.4],
    [-6.2, 22.8],
    [-6.2, 16],
  ])
    m.put('run32_messtable', x, z, x === -6.2 ? 0 : Q, UP);
  m.hang('canteen', 'e', 22.6, 0.9, 'run32_menu', { gap: 0.15 });
  m.put('run32_trayrack', 0.4, 15.4, 0, UP);
  m.put('run32_trayrack', -0.5, 15.4, 0, UP);
  m.against('canteen', 's', -9, 'run32_lockers');
  m.put('run32_rejects', -5.4, 25.1, 0, UP);
  m.sign(
    'canteen',
    'e',
    18.7,
    2.8,
    'run32_sign_stolowka',
    2.2,
    0.83,
    '#ffffff',
    0.05,
  );
  m.art('canteen', 's', -6.4, 2.1, 'run32_ideas', 2.4, 1.2);
  m.art('canteen', 'w', 24.4, 2, 'run32_robot', 1.05, 1.4);
  voice(k, m, 'canteen', 'w', 15.3, 2.5, 0.75);
  rail(k, 'x', 24.05, -3.2, 2.74, UP);
  rail(k, 'z', -3.25, 24, 25.8, UP);
  lamp(k, 'canteen', -8.6, 18.4, Q, WARM, 26, 10);
  lamp(k, 'canteen', -2.2, 19.6, Q, WARM, 26, 10);
  lamp(k, 'canteen', -8, 23.6, 0, WARM, 20, 9);
  lit(k, 'canteen', 1.4, 2, 18.6, COLOR.amber, 14, 6);
  k.fx('steam', 2.2, UP + 1.2, 18.2, 0.4);
  k.fx('steam', 2.2, UP + 1.2, 19.6, 0.4);
  m.npc('cmdClerk', -3.6, 18, 1.5, 'cowering', UP);
}

/* ───────────── pralnia ───────────── */

function laundry(k, m) {
  for (const [i, x] of [-26.6, -25.1, -23.6, -22.1].entries()) {
    const [wx, wz] = m.against('laundry', 's', x, 'run32_washer');
    k.setPieces.push({
      kind: 'spinner',
      model: 'run32_washdrum',
      position: vec(wx, UP + 0.95, wz - 0.455),
      yaw: PI,
      axis: 'z',
      periodS: 1.6 + i * 0.35,
      drive: 'pralnia',
    });
  }
  // Kolejka kombinezonów krąży nad głowami i przejeżdża przez prasę parową.
  const y = UP + 3.3,
    [x0, x1, z0, z1] = [-26.4, -20.4, 5.6, 10];
  for (const [x, z, w, d] of [
    [(x0 + x1) / 2, z0, x1 - x0, 0.07],
    [(x0 + x1) / 2, z1, x1 - x0, 0.07],
    [x0, (z0 + z1) / 2, 0.07, z1 - z0],
    [x1, (z0 + z1) / 2, 0.07, z1 - z0],
  ])
    box(k, x, y + 0.04, z, w, 0.07, d, SILVER, still);
  for (const x of [x0, x0 + 2, x1 - 2, x1])
    for (const z of [z0, z1])
      box(k, x, y + 0.14, z, 0.04, 0.16, 0.04, COAL, still);
  conveyor(
    k,
    'run32_suitride',
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
    ],
    {
      closed: true,
      cornerM: 0.6,
      count: 13,
      beatS: 2.6,
      scale: 0.78,
      drive: 'pralnia',
    },
  );
  solidParts(k, 'run32_steampress', -23.4, UP, 7.8, Q, [
    [-0.79, -0.53, 0, 2.6, -1, 1],
    [0.53, 0.79, 0, 2.6, -1, 1],
  ]);
  k.fx('steam', -23.4, UP + 2.4, 7.8, 0.9);
  m.put('run32_hamper', -21, 7.4, 0.0, UP);
  m.put('run32_hamper', -26, 7.6, Q, UP);
  m.put('run32_shoebench', -24.6, 11.4, 0, UP);
  m.put('run32_cart', -20.2, 11, Q, UP);
  m.against('laundry', 'n', -25.6, 'run32_suits');
  m.against('laundry', 'e', 8, 'run32_lockers');
  m.sign(
    'laundry',
    'n',
    -23,
    2.7,
    'run32_sign_pralnia',
    2,
    0.75,
    '#ffffff',
    0.05,
  );
  m.art('laundry', 'e', 5.6, 2, 'run32_gown', 1.05, 1.4);
  rail(k, 'z', -28.05, 4.6, 10.54, UP);
  rail(k, 'x', 4.55, -29.8, -28, UP);
  lamp(k, 'laundry', -24.6, 7.8, 0, WARM, 0);
  lamp(k, 'laundry', -22.2, 12, 0, WARM, 16, 9);
  lamp(k, 'laundry', -28.4, 12.4, 0, COOL, 18, 8);
  lit(k, 'laundry', -21.4, 1.8, 6.6, WARM, 22, 9);
  lit(k, 'laundry', -25.6, 1.6, 9, COLOR.violet, 12, 6);
}

/* ───────────── linia R ───────────── */

/** Gablota obroży zasłania kartę wyrobu; mechanizm odsuwa ją wzdłuż ściany. */
export const CASE = { x: -24.6, z: -7.38, slide: 2.6 };

function liner(k, m) {
  const z = -2.2,
    y = UP + 0.905;
  for (const x of [-20.9, -27.5]) {
    k.deco('run32_oven', x, UP, z, Q);
    body(k, x - 1.24, x + 1.24, UP, UP + 2, z - 0.8, z + 0.8);
  }
  belt(k, 'run32_belt', 'x', z, -26.27, -22.13, UP);
  conveyor(
    k,
    'run32_collarride',
    [
      [-20.9, y, z],
      [-27.5, y, z],
    ],
    { count: 6, beatS: 4, holdShare: 0.55, drive: 'seria-r' },
  );
  for (const [x, side] of [
    [-23.1, 1],
    [-25.3, -1],
  ]) {
    arm(
      k,
      x,
      z + side * 1.05,
      side > 0 ? PI : 0,
      [side * 1.0, 0.98, -0.1],
      [0, 1.46, 0.82],
      {
        y: UP,
        periodS: 4,
        drive: 'seria-r',
      },
    );
    feeder(k, x - 1, z + side * 1.15, 0.9, UP, 'run32_lilac');
  }
  solidParts(k, 'run32_rchair', -26.4, UP, 1.9, 2.5, [
    [-0.5, 0.5, 0, 1.1, -0.5, 0.7],
    [-0.35, 0.35, 1, 1.7, -0.6, -0.2],
  ]);
  m.put('run32_stocker', -22, 2.1, 0, UP);
  m.against('liner', 'w', -5.2, 'run32_gascab');
  m.put('run32_metro', -20, -5, 0, UP);
  // Wnęka za gablotą: karta wyrobu serii R i zapas z apteczki kierownika.
  m.art('liner', 'n', CASE.x, 1.35, 'run32_series', 1.9, 1.42, {
    gap: 0.1,
    frame: HONEY,
  });
  m.sign('liner', 'e', -2.4, 2.7, 'run32_sign_r', 1.6, 0.6, '#ffffff', 0.3);
  voice(k, m, 'liner', 's', -25, 2.6, 0.8);
  lamp(k, 'liner', -24, 0.6, 0, WARM, 14, 9);
  lamp(k, 'liner', -21, -5.8, 0, COOL, 10, 8.5);
  lit(k, 'liner', -24.4, 1.5, -3.2, COLOR.violet, 13, 7.5, { priority: 4 });
  lit(k, 'liner', -26, 1.6, 1.4, COLOR.violet, 8, 6);
}

/* ───────────── media ───────────── */

function chem(k, m) {
  for (const [x, z, yaw] of [
    [20.3, 11.7, 0.5],
    [26.4, 8.9, -0.6],
    [26.4, 11.9, -0.4],
  ]) {
    k.deco('run32_silo', x, 0, z, yaw);
    octagon(k, x, z, 1.12, 0, 0.45);
    octagon(k, x, z, 0.9, 0.45, 3.3);
  }
  m.flight(vec(28.97, 0, 12), vec(28.97, UP, 6.06), 1.7, {
    material: MESH,
    side: 'run32_grimy',
    nose: HONEY,
    base: 0,
    rails: [1],
    railMaterial: HONEY,
  });
  m.put('run32_scrubber', 23.2, 2.4, 0);
  m.put('run32_scrubber', 26.4, -2.2, Q);
  m.put('run32_drums', 20.4, -2, 0);
  m.put('run32_drums', 22.2, 7.2, Q);
  m.put('run32_drums', 24.6, -5.6, PI);
  m.put('run32_vacpump', 19.4, 1.6, Q);
  m.put('run32_hamper', 28.6, 2.6, 0);
  for (const z of [-4, 0, 4]) k.deco('run32_manifold', 21.4, 3.2, z, 0);
  m.sign('chem', 's', 21.4, 3.2, 'run32_sign_3', 1.5, 0.56, '#ffffff', 0.05);
  m.art('chem', 'w', 9, 2, 'run32_dust', 1.05, 1.4);
  k.fx('steam', 24, 2.8, 2.4, 0.9);
  k.fx('drip', 22.4, 3, 0.2, 1);
  k.fx('drip', 26.4, 3.2, 5.4, 1);
  lamp(k, 'chem', 22.4, 9.6, 0, WARM, 24, 9);
  lamp(k, 'chem', 21.4, 4.6, 0, WARM, 24, 9);
  lamp(k, 'chem', 23.4, -3.2, Q, WARM, 26, 9.5);
  lit(k, 'chem', 24.8, 1.8, 6, COLOR.green, 16, 7);
  lit(k, 'chem', 28.2, 2.2, -4.6, COLOR.amber, 14, 7);
  m.npc('blmMechanic', 20.2, 7.4, 2.4, 'cowering');
}

/* ───────────── wentylatornia ───────────── */

function fans(k, m) {
  const fan = (side, along, period) => {
    const [x, z] = m.against('fans', side, along, 'run32_fanframe', {
      gap: 0.2,
    });
    const [dx, dz, yaw] = {
      n: [0, 1, 0],
      s: [0, -1, PI],
      w: [1, 0, Q],
      e: [-1, 0, -Q],
    }[side];
    k.setPieces.push({
      kind: 'spinner',
      model: 'run32_fanrotor',
      position: vec(x + dx * 0.3, UP + 1.75, z + dz * 0.3),
      yaw,
      axis: 'z',
      periodS: period,
      drive: 'nawiew',
    });
  };
  fan('n', 21.6, 1.9);
  fan('n', 25.6, -2.3);
  fan('s', 23.4, 2.1);
  fan('e', -2.6, 2.6);
  for (const [x, z, yaw] of [
    [22, 3.4, 0],
    [25.4, 0.4, Q],
    [22.6, 8, PI],
    [21, -2.6, Q],
  ])
    m.put('run32_filterbank', x, z, yaw, UP);
  for (const z of [-5, -1, 3]) k.deco('run32_duct', 23.2, UP + 3.02, z, 0);
  m.put('run32_drums', 26.6, 4, 0, UP);
  m.put('run32_hamper', 20, 10.8, 0.0, UP);
  m.put('run32_toolbox', 25.6, 7.4, 0.3, UP);
  m.put('run32_cart', 20.4, -5.4, 0.4, UP);
  m.put('run32_gascab', 25.8, 11.6, PI, UP);
  m.against('fans', 'w', 3, 'run32_lockers');
  rail(k, 'z', 28.05, 6.06, 12, UP);
  rail(k, 'x', 12.05, 28, 29.8, UP);
  m.sign('fans', 'w', 8.4, 2.6, 'run32_sign_wiatr', 2.4, 0.9, '#ffffff', 0.1);
  m.art('fans', 'w', -3.4, 2, 'run32_dust', 1.05, 1.4);
  lamp(k, 'fans', 20.4, 6, Q, WARM, 24, 9.5);
  lamp(k, 'fans', 24.4, 10.6, 0, WARM, 24, 9.5);
  lamp(k, 'fans', 23.4, -4.8, 0, COOL, 24, 9.5);
  lit(k, 'fans', 27.4, 2, 1.6, COLOR.blue, 18, 8);
}

/* ───────────── pod podłogą ───────────── */

function drain(k, m) {
  m.put('run32_sump', -11, 2.6, 0, LOW);
  k.setPieces.push({
    kind: 'spinner',
    model: 'run32_stirrer',
    position: vec(-10.6, LOW + 0.66, 2.7),
    axis: 'y',
    periodS: 5,
    drive: 'pojemniki',
  });
  box(k, -10.6, LOW + 1.74, 2.7, 0.12, 0.08, 2.5, HONEY, still);
  for (const z of [1.45, 3.95])
    box(k, -10.6, LOW + 1.32, z, 0.12, 0.84, 0.08, HONEY, still);
  m.put('run32_vacpump', -5.6, 5.8, 0, LOW);
  m.put('run32_vacpump', -3.8, 5.8, 0, LOW);
  m.put('run32_scrubber', -4.6, 0.6, Q, LOW);
  m.put('run32_drums', -15.6, 6.2, 0, LOW);
  m.put('run32_drums', -7.4, -3.4, Q, LOW);
  m.put('run32_wastebin', -15.4, -2.4, 0, LOW);
  m.against('drain', 'n', -5.4, 'run32_lockers');
  m.put('run32_messtable', -16.4, 2.2, Q, LOW);
  for (const x of [-15, -11, -7, -3])
    k.deco('run32_manifold', x, LOW + 3.2, 0, 0);
  m.sign(
    'drain',
    'w',
    -4.6,
    2.7,
    'run32_sign_scieki',
    2,
    0.75,
    '#ffffff',
    0.15,
  );
  m.art('drain', 's', -9.4, 2, 'run32_robot', 0.9, 1.2);
  k.fx('drip', -8, LOW + 3, -1, 1);
  k.fx('drip', -13, LOW + 3, 5.6, 1);
  k.fx('steam', -11, LOW + 0.8, 2.6, 0.8);
  lamp(k, 'drain', -8.2, -4.6, 0, WARM, 24, 9.5);
  lamp(k, 'drain', -14.6, 4.6, Q, WARM, 20, 8.5);
  lamp(k, 'drain', -4.4, 3.2, Q, WARM, 22, 9);
  lit(k, 'drain', -11, 1.7, 1, COLOR.green, 18, 7.5, { priority: 4 });
}

function vac(k, m) {
  for (const z of [-3.2, 0.2, 3.6])
    for (const x of [5, 8.4, 11.8])
      m.put('run32_vacpump', x, z, z > 1 ? PI : 0, LOW);
  m.put('run32_filterbank', 16, 2, -Q, LOW);
  m.put('run32_gascab', 2.4, 6.8, PI, LOW);
  m.put('run32_drums', 15.6, 6, 0, LOW);
  m.put('run32_hamper', 2, 0.4, Q, LOW);
  m.against('vac', 's', 8, 'run32_lockers');
  for (const x of [3, 7, 11, 15])
    k.deco('run32_manifold', x, LOW + 3.2, 0.4, 0);
  for (const x of [5, 8.4, 11.8])
    for (const z of [-3.2, 0.2, 3.6])
      box(
        k,
        x - (z > 1 ? -0.1 : 0.1),
        LOW + 2.3,
        z,
        0.22,
        1.2,
        0.22,
        SILVER,
        still,
      );
  m.sign('vac', 'e', -4.2, 2.7, 'run32_sign_proznia', 2, 0.75, '#ffffff', 0.15);
  m.art('vac', 'n', 4, 2, 'run32_dust', 0.9, 1.2);
  lamp(k, 'vac', 6.6, -5, 0, WARM, 24, 9.5);
  lamp(k, 'vac', 6.6, 5.4, 0, WARM, 22, 9);
  lamp(k, 'vac', 14, 1.4, Q, COOL, 22, 9);
  lit(k, 'vac', 8.4, 1.8, 1.9, COLOR.blue, 20, 7.5);
}

/* ───────────── rampa wysyłkowa ───────────── */

function yard(k, m) {
  for (const [z0, z1, material] of [
    [-28, -26.2, 'kz_platform_paver'],
    [-26.2, -21.4, 'highway_asphalt_worn'],
    [-21.4, -20, 'kz_platform_paver'],
  ])
    k.solid(R(-30, 30, z0, z1), -0.2, 0, material, { walkable: true });
  k.solid(R(-30, 30, -26.24, -26.16), 0, 0.012, SILVER, still);
  const wall = (x0, x1) => {
    k.solid(R(x0, x1, -28.4, -28), 0, 5.4, 'facade', { walkable: false });
    k.solid(R(x0, x1, -28.44, -27.96), 5.4, 5.6, HONEY, still);
  };
  wall(-30.4, EXIT_X - 1.2);
  wall(EXIT_X + 1.2, 30.4);
  k.solid(R(EXIT_X - 1.2, EXIT_X + 1.2, -28.4, -28), 3, 5.4, 'facade', still);
  for (const s of [-1, 1])
    k.solid(
      R(s * 30.2 - 0.2, s * 30.2 + 0.2, -28, -20.15),
      0,
      5.4,
      'facade',
      still,
    );
  for (const s of [-1, 1]) m.edge('z', s * 30.2, -28, -20, 5.4, 16);
  m.edge('x', -28.2, -30, 30, 5.6, 16);
  // Dachy od strony rampy: skok z wiaty albo skrzyń nie wynosi gracza poza obrys.
  m.edge('x', -20.1, -30.2, -14.1, 4.75, 16);
  m.edge('x', -20.1, -14.1, 30.2, 8.35, 16);
  // Ciężarówka: koniec linii. Skrzynia wjeżdża między skrzynie, środkowa stoi na końcu taśmy.
  const tx = 26.51,
    tz = -20.85;
  k.deco('run32_truck', tx, 0, tz, 0);
  for (const s of [-1, 1]) {
    body(
      k,
      tx + (s < 0 ? -1.8 : 1.35),
      tx + (s < 0 ? -1.35 : 1.8),
      0,
      3.8,
      tz - 6,
      tz,
    );
    body(
      k,
      tx + s * 2.05 - 0.6,
      tx + s * 2.05 + 0.6,
      0.7,
      3.7,
      tz + 0.04,
      tz + 0.2,
    );
  }
  body(k, tx - 1.4, tx + 1.4, 0, 0.57, tz - 6, tz);
  body(k, tx - 1.4, tx + 1.4, 0.57, 3.86, tz - 6, tz - 4.62);
  body(k, tx - 1.45, tx + 1.45, 3.72, 3.86, tz - 6, tz);
  k.deco('run32_crate', tx, 0.61, -26.07, 0);
  for (const rule of ['modelInModel', 'overlap'])
    k.arena.qaIgnore(
      rule,
      'run32_crate',
      { x: tx, z: -26.07 },
      'skrzynia stoi w środku pustej naczepy na końcu rolek',
    );
  // Reszta placu.
  m.put('run32_smokeshed', -24.6, -21.5, PI);
  m.put('run32_wastebin', -17.4, -26.8, 0);
  m.put('run32_wastebin', -13.6, -26.8, PI);
  m.put('run32_pallet', 9.4, -21.4, 0);
  m.put('run32_pallet', 19.8, -24.6, Q);
  m.put('run32_pallet', -4.4, -27, 0);
  m.put('run32_rejects', 18.2, -21.2, 0);
  m.put('run32_drums', -9.6, -21.2, 0);
  m.put('city_highway_barrier', -1, -21.6, 0);
  m.put('city_highway_barrier', 5.8, -26.6, 0);
  m.put('wh_forklift', 1.4, -26.4, Q);
  m.put('city_dumpster', -28.8, -25.6, Q);
  m.put('city_highway_barrier', -20.6, -25.6, 0.12);
  m.put('run32_hopper', -8.4, -26.9, 0);
  m.put('run32_cart', 7, -21.3, 0.2);
  m.put('run32_barrier', 21.6, -21.6, Q);
  m.put('run32_barrier', 21.6, -23.8, Q);
  m.put('run32_toolbox', 3.6, -21, 0);
  // Nawierzchnia: łaty po naprawach, przejście do wyjścia, ponumerowane pola załadunku, plamy światła lamp.
  for (const [x, yaw, w, h] of [
    [-24.6, 0, 9, 4.5],
    [-9.4, PI, 9, 4.5],
    [1.6, 0, 9, 4.5],
    [21.4, PI, 8, 4.4],
  ])
    k.decal('run32_laty', x, 0.009, -23.8, w, h, yaw, 'floor', 0.9);
  k.decal('run32_piesi', EXIT_X, 0.013, -23.8, 4.6, 2.3, Q, 'floor', 0.85);
  for (const [i, x] of [5, 8.9, 12.8].entries())
    k.decals.push({
      texture: 'run32_doki',
      textureBand: [i / 3, (i + 1) / 3],
      surface: 'floor',
      position: vec(x, 0.013, -24.2),
      yaw: PI,
      size: { w: 3.2, h: 2.4 },
      opacity: 0.85,
    });
  for (const [x, z] of [
    [-26.8, -26],
    [-6.4, -26],
    [8.8, -26],
    [17.6, -26],
    [-18, -22.2],
    [2, -22.4],
  ])
    k.decals.push({
      texture: 'light_pool',
      surface: 'floor',
      position: vec(x, 0.02, z),
      yaw: 0,
      size: { w: 6.4, h: 4 },
      tint: WARM,
      opacity: 0.2,
      grounded: true,
    });
  for (const [x, z] of [
    [-11.8, -22.4],
    [12.6, -25.6],
  ])
    k.fx('steam', x, 0.05, z, 0.5);
  // Asfalt: ślady opon, plamy oleju, pęknięcia i pola palet.
  for (const [texture, x, z, w, h, yaw = 0, opacity = 0.7] of [
    ['tire_marks', -10.8, -24.8, 7, 1.8, 0.08, 0.6],
    ['tire_marks', 4.6, -23.8, 7, 1.8, -0.12, 0.6],
    ['tire_marks', 24.2, -24.4, 5.6, 1.8, Q, 0.6],
    ['oil_stain', 0.2, -25.4, 1.8, 1.6, 0.5],
    ['oil_stain', -18.6, -24, 1.6, 1.5],
    ['oil_stain', 23, -26.6, 1.8, 1.6, 1.4],
    ['crack_floor', -26.4, -25.6, 2.6, 2.4, 0.8],
    ['crack_floor', -7.4, -22.6, 2.8, 2.6, 2.4],
    ['crack_floor', 15.4, -22.8, 2.4, 2.2, 0.2],
    ['manhole', -11.8, -22.4, 0.9, 0.9, 0, 0.95],
    ['manhole', 12.6, -25.6, 0.9, 0.9, 0.7, 0.95],
    ['floor_pallet_bay', 9.4, -21.7, 2.8, 2.2, 0, 0.8],
    ['floor_pallet_bay', -9.6, -21.5, 2.8, 2.2, 0, 0.8],
  ])
    k.decal(texture, x, 0.012, z, w, h, yaw, 'floor', opacity);
  k.holo('run32_holo_chip', -12.6, 8.4, -20.9, 5, 5, PI, '#ffffff');
  k.neon('run32_sign_krzem', 1, 5.9, -20.6, 7.2, 2.4, PI, '#ffffff', 0.04);
  k.neon('run32_sign_10', 13.4, 3.9, -20.55, 2, 0.75, PI, '#ffffff', 0.04);
  k.neon('arrow', EXIT_X, 3.75, -27.85, 1.6, 0.8, 0, COLOR.green, 0);
  for (const x of [-22, 8]) k.deco('city_pipe_run', x, 0, -27.98, 0);
  for (const [x, z, c] of [
    [-26.8, -27.2, WARM],
    [-19, -21, COLOR.violet],
    [-6.4, -27.2, WARM],
    [8.8, -27.2, COLOR.amber],
    [17.6, -27.2, WARM],
  ]) {
    solidParts(
      k,
      'city_street_lamp',
      x,
      0,
      z,
      z < -24 ? 0 : PI,
      [[-0.18, 0.18, 0, 4.4, -0.18, 0.18]],
      0.85,
    );
    outside(k, x, 3.4, z + (z < -24 ? 1.4 : -1.4), c, 30, 13);
  }
  outside(k, tx - 2.6, 3, -20.9, WARM, 20, 9);
  outside(k, 13.4, 3.2, -21.6, COLOR.green, 16, 8);
  k.fx('smoke', -24, 2, -21.6, 0.5);
  k.fx('steam', -16, 1.6, -26.6, 0.6);
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  const gate = (x) => ({
    kind: 'mover',
    from: vec(x, 1.35, -8),
    to: vec(x, 4.08, -8),
    size: vec(2.2, 2.7, 0.12),
    model: 'run32_gate',
    moveS: 1,
  });
  const load = bounds('run32_pallet').max[1];
  const stop = (x, z, yaw, y = 0) => {
    solidParts(k, 'run32_estop', x, y, z, yaw, [
      [-0.28, 0.28, 0, 1.3, -0.25, 0.25],
    ]);
    return {
      kind: 'switch',
      look: 'none',
      position: vec(
        x + Math.sin(yaw) * 0.12,
        y + 1.26,
        z + Math.cos(yaw) * 0.12,
      ),
      yaw,
    };
  };
  k.hazards.push(
    {
      id: 'etch-arc',
      kind: 'electric_field',
      position: vec(-23.6, 1, -7),
      size: vec(2, 2, 1.6),
      cycle: { onS: 1.8, offS: 4.2 },
    },
    {
      id: 'vac-arc',
      kind: 'electric_field',
      position: vec(6.7, LOW + 1, 1.9),
      size: vec(3.2, 2, 1.4),
      cycle: { onS: 2.4, offS: 3.2 },
    },
  );
  k.arena.roomMeta({
    mechanisms: [
      {
        // Zatrzymanie linii: stoją taśmy i ramiona, blokady krat puszczają, gaśnie para i prąd.
        id: 'line-stop',
        prompt: 'lineStop',
        mode: 'repeat',
        holdS: 16,
        cooldownS: 22,
        triggers: [
          stop(-9.8, 9.55, PI),
          stop(19.9, -8.9, PI),
          stop(4.88, 0.4, Q, UP),
        ],
        effects: [
          {
            kind: 'line',
            ids: [
              'krzem',
              'pojemniki',
              'montaz',
              'skrzynie',
              'seria-r',
              'sluza',
            ],
          },
          gate(4.2),
          gate(27.5),
          { kind: 'hazards', ids: ['etch-arc', 'vac-arc'], action: 'off' },
          { kind: 'message', text: 'lineStopped' },
        ],
      },
      {
        // Zrzut kwasu do niecki: para w trawialni i pod podłogą.
        id: 'acid-dump',
        prompt: 'acidDump',
        mode: 'repeat',
        delayS: 0.8,
        cooldownS: 20,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(-18.42, 1.3, 9.6),
            yaw: -Q,
          },
          {
            kind: 'switch',
            look: 'valve',
            position: vec(-17.62, LOW + 1.3, -1.36),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-24, 1.2, 1.6),
            size: vec(8.4, 2.4, 6),
            durationS: 5,
          },
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-11, LOW + 1.2, 2.6),
            size: vec(6.4, 2.4, 5),
            durationS: 5,
          },
        ],
      },
      {
        // Paleta na haku suwnicy nad przejściem pakowni.
        id: 'pallet-drop',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(8.42, 1.35, -15.9),
            yaw: Q,
          },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(15, 1.35, -8.42),
            yaw: PI,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(14.6, 5 + load / 2, -17.3),
            to: vec(14.6, load / 2, -17.3),
            size: vec(2.3, load, 1.25),
            model: 'run32_pallet',
            ropeTopY: 7.8,
            shockM: 3,
          },
        ],
      },
      {
        id: 'series-r',
        prompt: 'moveCollars',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(-22.6, UP + 1.35, -7.6),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            from: vec(CASE.x, UP + 1.1, CASE.z),
            to: vec(CASE.x - CASE.slide, UP + 1.1, CASE.z),
            size: vec(2.4, 2.2, 0.44),
            model: 'run32_rcase',
            moveS: 1.8,
          },
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'seriesR' },
        ],
      },
      {
        id: 'canteen-soup',
        prompt: 'regenSoup',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(1.35, UP + 1.15, 18.7),
            yaw: -Q,
            size: vec(0.5, 0.6, 1.6),
          },
        ],
        effects: [
          { kind: 'supply', heal: true },
          { kind: 'message', text: 'siliconSoup' },
        ],
      },
    ],
  });
}
