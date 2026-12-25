// Ślady życia i wilgoci: zacieki, rdza, kałuże, pęknięcia, graffiti, kredowe rysunki, dywany.
import { PI, Q } from './_kit.mjs';
import {
  BAR,
  CLINIC,
  FORGE,
  DORM,
  LOCK,
  MEMORIAL,
  PUMPS,
  SERVER,
  STORE,
} from './_shell.mjs';
import { DRIPS, FIRE } from './_hall.mjs';

/** Zwrot ściany: płaszczyzna, wokół której leży pokój, i kąt normalnej do środka. */
const FACE = { n: 0, s: PI, w: Q, e: -Q };

export function buildGrime(L) {
  const put = (texture, x, y, z, w, h, yaw, surface, opts) =>
    L.decals.push({
      texture,
      position: { x, y, z },
      size: { w, h },
      yaw: Math.round(yaw * 1e4) / 1e4,
      surface,
      lit: true,
      grounded: true,
      // Olej w tym świetle ma być ciemną plamą, nie tęczową kałużą.
      ...(texture === 'oil_stain' ? { tint: '#4a4650', opacity: 0.7 } : {}),
      ...(texture.startsWith('puddle')
        ? { tint: '#565c78', opacity: 0.6 }
        : {}),
      ...opts,
    });
  /** `at` to współrzędna wzdłuż ściany, `plane` jej lico. */
  const wall = (side, plane, texture, at, y, w, h, opts) => {
    const off = side === 'n' || side === 'w' ? 0.014 : -0.014;
    const flat = side === 'n' || side === 's';
    put(
      texture,
      flat ? at : plane + off,
      y,
      flat ? plane + off : at,
      w,
      h,
      FACE[side],
      'wall',
      opts,
    );
  };
  const floor = (texture, x, z, w, h, yaw = 0, y = 0, opts = {}) =>
    put(texture, x, y + 0.012, z, w, h, yaw, 'floor', opts);
  hall(wall, floor);
  paint(floor);
  piers(put);
  forge(wall, floor);
  rooms(wall, floor);
}

function hall(wall, floor) {
  // Woda schodzi ze sklepienia między pilastrami; niżej zostaje rdza i kamień.
  for (const [side, z] of [
    ['n', -13],
    ['s', 13],
  ])
    for (const [i, x] of [
      -26, -22.4, -14.4, -5.3, 2.2, 9.8, 14.6, 25,
    ].entries()) {
      const w = 1 + (i % 3) * 0.35;
      // Na południu szew muru nad drzwiami lecznicy wypada przy x = −4,6.
      const shift = side === 'n' ? 0 : x === -5.3 ? -2.2 : 1.1;
      wall(side, z, 'leak_streak', x + shift, 7.9, w, 2.7);
      if (i % 2 === 0)
        wall(
          side,
          z,
          i % 4 ? 'met_limescale_drips' : 'met_rust_drips',
          // Pierwszy naciek omija szew nad drzwiami magazynu.
          x + (side === 'n' && i === 0 ? 1.7 : 0.9),
          4.4,
          1.3,
          1.2,
        );
    }
  wall('w', -28, 'leak_streak', -8.2, 6.6, 1.5, 3.4);
  wall('w', -28, 'leak_streak', 6.1, 7.2, 1.2, 3);
  wall('w', -28, 'met_limescale_drips', 4.9, 3.2, 1.3, 1.3);
  wall('w', -28, 'graffiti_resist', -9.9, 4.4, 2.2, 2);
  wall('w', -28, 'met_graffiti_kamienna_zyje', 9.6, 4.3, 2.8, 2.4);
  wall('e', 28, 'leak_streak', -9.3, 6.4, 1.4, 3);
  wall('e', 28, 'graffiti_piece', 9.8, 6.4, 3.2, 2);
  wall('s', 13, 'stn_ee_iskra', 20.95, 3.9, 1.7, 0.9);
  wall('s', 13, 'graffiti_tag3', -26.4, 1.6, 1.7, 1);
  // Kałuże pod kapaniem i pod szybami, pęknięcia tam, gdzie nośny filar pracuje.
  for (const [x, z, w, h, yaw] of [
    [-24.4, -9.4, 2.2, 1.4, 0.4],
    [-10.6, 9.6, 2.6, 1.5, -0.5],
    [2.4, 8.6, 1.9, 1.2, 1.1],
    [14.6, -7.9, 2.4, 1.2, 0.1],
    [20.4, 9.2, 2.4, 1.5, 0.7],
    [-1.4, -9.8, 1.8, 1, 2.4],
  ])
    floor(x < 0 ? 'puddle1' : 'puddle2', x, z, w, h, yaw);
  for (const [x, z, s, yaw] of [
    [-12.9, 8.3, 1.5, 0.3],
    [11, -8.8, 1.7, 1.9],
    [-20.9, -8, 1.4, 2.7],
    [19.1, 8.2, 1.5, 0.9],
  ])
    floor('crack_floor', x, z, s, s, yaw);
  for (const [x, z, s, yaw] of [
    [22.4, -10.6, 1.6, 0.6],
    [-26.6, 1.8, 1.4, 1.4],
    [8.8, 8.8, 1.3, 2.2],
  ])
    floor('oil_stain', x, z, s, s, yaw);
  // Mokre ślady prowadzą z obu zejść do wody w głąb peronów.
  floor('mall_wet_footprints', 22.4, -7.7, 0.8, 1.7, 0.2);
  floor('mall_wet_footprints', 21.7, -9.4, 0.8, 1.7, 0.5);
  floor('mall_wet_footprints', -21, 7.8, 0.8, 1.7, PI);
  floor('mall_wet_footprints', -20.4, 9.6, 0.8, 1.7, PI - 0.4);
  floor('floor_hazard', 23.6, 8.1, 1.6, 0.5, 0);
  // Gra dzieci na suchym peronie, z dala od „kontrolera”.
  floor('met_kids_chalk', 9.1, 8.6, 2.2, 2.2, PI);
  floor('kz_chalk_controller', 15.4, 8.4, 2, 2);
  floor('ab_soot_scorch', FIRE.x, FIRE.z, 3, 3, 0.7, 0, { opacity: 0.8 });
  floor('ab_ash_circle', FIRE.x + 0.1, FIRE.z, 1.7, 1.7, 0.2, 0.004);
  for (const [x, z] of DRIPS) floor('res_drain_stain', x, z, 1, 1, 0, -1.6);
}

/**
 * Linie i napisy na posadzce prowadzą z pomostu do pomieszczeń (atlas `kz_floor_paint`: pas 0 to cztery
 * odcinki linii, dalej napisy). Farba jest zdarta, a kolor linii i napisu zawsze ten sam.
 */
const ROUTES = [
  // [napis, kolor, punkty linii, miejsca napisu: x, z, zwrot czytającego]
  [
    1,
    '#d9952f',
    [
      [-26.6, -6.2],
      [-26.6, -8.9],
      [-8, -8.9],
      [-8, -12.9],
    ],
    [
      [-22.6, -9.75, -Q],
      [-8.95, -11.9, 0],
    ],
  ],
  [
    2,
    '#4a73e8',
    [
      [-26.85, -6.2],
      [-26.85, -8.65],
      [22.6, -8.65],
    ],
    [
      [-20.6, -9.75, -Q],
      [2.6, -9.6, -Q],
      [18.6, -9.6, -Q],
    ],
  ],
  [
    3,
    '#5fc653',
    [
      [-26.6, 6.2],
      [-26.6, 8.9],
      [2.2, 8.9],
      [2.2, 12.9],
    ],
    [
      [-23.2, 9.75, -Q],
      [1.25, 11.9, PI],
    ],
  ],
  [
    4,
    '#cfc8b4',
    [
      [-26.85, 6.2],
      [-26.85, 8.65],
      [23, 8.65],
      [23, 12.9],
    ],
    [
      [-21.2, 9.75, -Q],
      [5.4, 9.6, -Q],
      [22.05, 11.9, PI],
    ],
  ],
  [5, '#8f74e8', [], [[-26.2, 0, Q]]],
];
const LINE = { w: 0.15, dash: 2.4, variants: 4, bands: 8 };

function paint(floor) {
  const strip = (tint, x, z, w, h, yaw, top, bottom) =>
    floor('kz_floor_paint', x, z, w, h, yaw, 0, {
      tint,
      opacity: 0.8,
      textureBand: [top / LINE.bands, bottom / LINE.bands],
    });
  let n = 0;
  for (const [band, tint, points, labels] of ROUTES) {
    points.slice(1).forEach(([x1, z1], i) => {
      const [x0, z0] = points[i];
      const length = Math.hypot(x1 - x0, z1 - z0) + LINE.w;
      const parts = Math.max(1, Math.round(length / LINE.dash));
      const dx = (x1 - x0) / (length - LINE.w);
      const dz = (z1 - z0) / (length - LINE.w);
      for (let k = 0; k < parts; k++) {
        const at = (length * (k + 0.5)) / parts - LINE.w / 2;
        const v = (n++ * 3 + (n >> 2)) % LINE.variants;
        strip(
          tint,
          x0 + dx * at,
          z0 + dz * at,
          length / parts,
          LINE.w,
          dx ? 0 : Q,
          v / LINE.variants,
          (v + 1) / LINE.variants,
        );
      }
    });
    for (const [x, z, yaw] of labels)
      strip(tint, x, z, 1.7, 0.425, yaw, band, band + 1);
  }
  // Prośba namalowana pędzlem przy krawędzi, gdzie dzieci biorą zakręt.
  strip('#cfc8b4', 16.9, 10.25, 1.9, 0.475, PI, 6, 7);
  strip('#cfc8b4', 16.9, 9.75, 1.9, 0.475, PI, 7, 8);
}

/**
 * Filary: plakaty i nalepki na bokach, które widać z marszu wzdłuż peronu. Od strony peronu biegnie
 * pion kablowy. Bok modelu `kz_pier`: lico 0,53 m od osi, płaski pas 0,76 m, stalowa opaska od 1,75 m.
 */
const SHAFT = { face: 0.532, flat: 0.76, bandY: 1.75 };

function piers(put) {
  for (const [x, s, e, texture, w, h, y] of [
    [-20, -1, -1, 'poster_torn2', 0.62, 0.82, 1.3],
    [-12, -1, -1, 'sticker_cluster', 0.7, 0.62, 1.38],
    [4, -1, 1, 'poster_torn1', 0.62, 0.82, 1.3],
    [12, -1, -1, 'graffiti_tag2', 0.74, 0.44, 1.45],
    [20, -1, -1, 'poster_torn3', 0.66, 0.8, 1.3],
    [-20, 1, -1, 'graffiti_tag1', 0.74, 0.44, 1.45],
    [-12, 1, -1, 'poster_torn3', 0.66, 0.8, 1.3],
    [4, 1, -1, 'graffiti_iskra', 0.7, 0.78, 1.32],
    [-12, -1, 1, 'targ_ee_kot', 0.74, 0.43, 1.45],
    [20, 1, -1, 'sticker_cluster', 0.7, 0.6, 1.4],
  ]) {
    if (w > SHAFT.flat || y + h / 2 > SHAFT.bandY)
      throw new Error(`${texture} nie mieści się na boku filara`);
    put(texture, x + e * SHAFT.face, y, s * 6.9, w, h, e * Q, 'wall');
  }
}

function forge(wall, floor) {
  const { x0, x1, z0, z1 } = FORGE;
  for (const x of [-48.6, -40.4, -36]) {
    wall('n', z0, 'leak_streak', x, 5.4, 1.1, 2.2);
    // Na wschód od tej osi południową ścianę zajmują okna Dolnej.
    if (x < -40) wall('s', z1, 'met_rust_drips', x + 1.6, 5, 1.1, 1.1);
  }
  wall('w', x0, 'leak_streak', -6.4, 4.8, 1.3, 2.6);
  wall('w', x0, 'met_rust_drips', 5.6, 4.6, 1.4, 1.3);
  wall('e', x1, 'leak_streak', 7.6, 5, 1.2, 2.4);
  floor('oil_stain', -43.4, -4.6, 1.8, 1.6, 0.4);
  floor('oil_stain', -46.8, 4.4, 1.3, 1.3, 2.1);
  floor('crack_floor', -37.4, 3.2, 1.6, 1.6, 1.2);
  floor('puddle2', -35.6, -3.4, 1.8, 1, 0.7);
  floor('tire_marks', -39.4, 0.2, 2.8, 1.1, 0.06);
  const lock = LOCK;
  floor('mall_wet_footprints', lock.x0 + 1.6, 0.7, 0.8, 1.7, Q);
  floor('mall_wet_footprints', lock.x0 + 4.1, 0.5, 0.8, 1.7, Q);
  floor('oil_stain', lock.x1 - 1.5, -2.4, 1.2, 1.1, 0.2);
}

function rooms(wall, floor) {
  floor('oil_stain', BAR.x0 + 2.2, BAR.z0 + 1.8, 1.2, 1.1, 1.2);
  wall('w', BAR.x0, 'targ_ee_zupa', BAR.z0 + 2.7, 1.75, 0.7, 0.95);
  floor('oil_stain', SERVER.x0 + 1.3, SERVER.z1 - 1.6, 1.2, 1.2, 0.9);
  wall('w', SERVER.x0, 'met_rust_drips', SERVER.z0 + 5, 2.9, 0.9, 0.8);
  floor('mall_wet_footprints', CLINIC.x1 - 2.3, CLINIC.z0 + 0.9, 0.8, 1.7, 0);
  wall('w', CLINIC.x0, 'met_limescale_drips', CLINIC.z0 + 3.4, 2.9, 1.1, 0.9);
  floor('puddle1', PUMPS.x0 + 2.5, PUMPS.z0 + 3.1, 2.4, 1.6, 0.5);
  floor('puddle2', PUMPS.x1 - 2.1, PUMPS.z1 - 2.6, 2, 1.1, 1.6);
  wall('w', PUMPS.x0, 'met_limescale_drips', PUMPS.z0 + 5, 2.8, 1.2, 1.1);
  wall('e', PUMPS.x1, 'met_rust_drips', PUMPS.z0 + 3, 2.8, 1.1, 1);
  // Magazyn: ślady wózka od drzwi do zatok, rdza przy beczkach. Sypialnia: mokro przy umywalkach.
  floor('tire_marks', -26.3, -15.6, 2.8, 1.1, Q);
  floor('tire_marks', -22.6, -21.4, 2.8, 1.1, 0.05);
  floor('oil_stain', STORE.x1 - 2, -20.6, 1.1, 1, 0.8);
  floor('floor_hazard', -26, -20.02, 3.4, 0.42, 0);
  wall('e', STORE.x1, 'met_rust_drips', -19.6, 2.9, 1.2, 1.1);
  wall('w', STORE.x0, 'leak_streak', -22.4, 2.7, 1, 2);
  floor('mall_wet_footprints', DORM.x1 - 1.6, -16.4, 0.8, 1.7, Q);
  floor('puddle1', DORM.x1 - 0.9, -15.4, 1.1, 0.7, 0.4);
  wall('n', DORM.z0, 'met_limescale_drips', 16.2, 2.5, 1.1, 0.9);
  wall('w', MEMORIAL.x0, 'leak_streak', MEMORIAL.z1 - 0.4, 2.5, 0.7, 1.6);
}
