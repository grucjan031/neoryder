// Mapa run10 „Skład 7”: oprawa — ogniska, rozbite lampy, snopy światła, graffiti, decale, zrzuty kontrolne.
// Plik z prefiksem `_` nie jest generatorem.
import {
  box,
  vec,
  rng,
  dims,
  HOLES,
  COLUMN_X,
  ROOF_Y,
  Z0,
  Z1,
  X0,
  X1,
} from './_run10Kit.mjs';
import { dressWalls, obstacles, wallArt } from './_mapWallKit.mjs';
import { FIRES, keepsConnected, put, mountFlatDecor } from './_run10Zones.mjs';
import { reserveWallPrints } from './_snapWalls.mjs';

const FIRE_COLORS = ['#ff9a3c', '#ffa63f', '#ffb347', '#ff9f3a'];
const PI = Math.PI;

/** Widok z punktu (x, z) na cel (tx, ty, tz); yaw 0 = północ (−Z), 90 = zachód, 270 = wschód. */
function look(name, x, z, floorY, tx, ty, tz) {
  return {
    name,
    x,
    z,
    floorY,
    yaw: (Math.atan2(x - tx, z - tz) * 180) / PI,
    pitch:
      (Math.atan2(ty - floorY - 1.65, Math.hypot(x - tx, z - tz)) * 180) / PI,
  };
}
export const shots = [
  look('h1-start', 5, 39.5, 0, 0.5, 2.6, 22),
  look('h1-doki', -14, 26, 0, -22, 2.4, 40),
  look('h2-alejka', -24.2, 2.2, 0, -23.6, 2.2, -13),
  look('h2-tunel', -6.5, -1.5, 0, -6.5, 1.8, -9),
  look('h2-domino', -23.8, 1.5, 0, -17, 1.0, -13),
  look('h3-niski', 21, 14, 0, 21, 1.4, -10),
  look('h4-oboz', -4.5, 13.8, 0, 0.5, 1.2, 4.5),
  look('h5-antresola-dol', -14, -17, 0, -21, 4.6, -31),
  look('h5-antresola-gora', -14.4, -29.5, 4.2, -24, 5.2, -37),
  look('h5-widok-z-gory', -14.4, -28.6, 4.2, -15.5, 1.0, -2),
  look('h6-kapliczka', 17, -30, 0, 29.6, 2.9, -33),
  look('h6-klatka', 10, -29, 0, 6, 1.2, -38),
  look('wyjscie', 10, -20, 0, 14, 3.6, -41.6),
  look('pomost-zachod', -28.9, -21, 4.2, -17.5, 0.9, -3.4),
  look('ogien-h1', -8, 37, 0, -5.2, 1.2, 27.5),
  look('h3-wschod', 18, 4, 0, 29.6, 2.4, 6),
];

const fireLight = (f, i) => ({
  color: FIRE_COLORS[i % FIRE_COLORS.length],
  height: f[4] === 'barrel' ? 1.5 : 1.45,
});

export function fires(c) {
  const { k } = c;
  FIRES.forEach((f, i) => {
    const [, x, y, z, kind, power] = f;
    const { color, height } = fireLight(f, i);
    // Podstawa emitera mieści się w palenisku, a płomienie wznoszą się nad krawędzią.
    k.ambientFx.push({
      kind: 'fire',
      position: vec(x, y + (kind === 'barrel' ? 0.71 : 0.27), z),
      scale: y > 0 ? 0.65 : kind === 'barrel' ? 1.7 : 2.5,
      rate: y > 0 ? 14 : kind === 'barrel' ? 30 : 42,
    });
    k.arena.light(
      vec(x, y + height, z),
      color,
      power,
      kind === 'barrel' ? 21 : 22,
      {
        groundGlow: false,
        floorY: y,
        flicker: { pattern: 'fire' },
      },
    );
    // Plama sadzy i popiół wokół paleniska, bliżej i dalej.
    k.decal(
      'ab_soot_scorch',
      x,
      y + 0.016,
      z,
      4.2,
      4.2,
      (i * 1.3) % 6.28,
      'floor',
      0.85,
    );
    k.decal(
      'ab_ash_circle',
      x + 0.4,
      y + 0.013,
      z - 0.3,
      2.4,
      2.4,
      (i * 2.1) % 6.28,
      'floor',
      0.8,
    );
  });
  // Jedno słabe światło kapliczki (świece) bez dodatkowych ognisk.
  k.arena.light(vec(27.9, 1.4, -34.6), '#ffb347', 9, 6.5, {
    groundGlow: false,
    floorY: 0,
    flicker: { pattern: 'fire' },
  });
}

/** Rozbite lampy pod kratownicami: ~30 sztuk, 8 wiszących na kablu, 2 z iskrami. */
export function lamps(c) {
  const { k } = c;
  const rnd = rng(77);
  const slots = [];
  for (const z of [-36, -24, -12, 0, 12, 24, 36])
    for (const x of [-24, -12, 0, 12, 24]) {
      const offsetX = (rnd() - 0.5) * 3;
      rnd(); // Zachowaj rozmieszczenie pozostałych lamp po usunięciu przesunięcia w Z.
      slots.push([x + offsetX, z]);
    }
  const dangling = new Set([2, 7, 11, 14, 18, 23, 27, 31]);
  let n = 0,
    glass = 0,
    hung = 0;
  slots.forEach(([x, z], i) => {
    if (i % 7 === 5) return; // przerwy: lampy zerwane i wyniesione
    const yaw = rnd() < 0.5 ? 0 : PI / 2;
    const hanging = dangling.has(i);
    const model = hanging
      ? 'ab_ceiling_lamp_dangling'
      : 'ab_ceiling_lamp_broken';
    const angle = hanging ? yaw + rnd() * 0.5 : yaw;
    const d = dims(model);
    const centerX = d.cx * Math.cos(angle) + d.cz * Math.sin(angle);
    const halfX =
      (d.w * Math.abs(Math.cos(angle)) + d.d * Math.abs(Math.sin(angle))) / 2;
    const clearance = 0.75 + halfX + 0.02; // głowica słupa i 2 cm luzu
    const column = COLUMN_X.find(
      (cx) => Math.abs(cx - x - centerX) < clearance,
    );
    const lampX =
      column === undefined
        ? x
        : column + (x < column ? -clearance : clearance) - centerX;
    if (hanging) {
      k.deco(model, lampX, 10.91, z, angle);
      if (hung++ % 4 === 1) k.fx('sparks', lampX + 0.15, 6.7, z, 0.1);
    } else k.deco(model, lampX, 10.91 - d.h, z, angle);
    // Szkło pod lampą na posadzce, co trzecia.
    if (n % 3 === 0 && glass < 12) {
      glass++;
      k.decal(
        'ab_glass_shards',
        lampX,
        0.011,
        z,
        2.6,
        2.6,
        rnd() * 6.28,
        'floor',
        0.9,
      );
    }
    n++;
  });
  return n;
}

export function shafts(c) {
  const { k } = c;
  for (const [i, h] of HOLES.entries()) {
    k.setPieces.push({
      kind: 'lightShaft',
      position: vec(h.x, ROOF_Y, h.z),
      size: vec(h.s - 0.2, ROOF_Y, h.s - 0.2),
      color: '#3d7bff',
      intensity: 1.0,
    });
    k.fx('drip', h.x + 0.4, 12.6, h.z - 0.2, 0.9);
    k.fx('drip', h.x - 0.8, 12.6, h.z + 0.7, 0.6);
    const flip = i % 2;
    k.decal(
      flip ? 'puddle2' : 'puddle1',
      h.x,
      0.02,
      h.z,
      5.2,
      5.2,
      i * 1.1,
      'floor',
      0.6,
    );
    k.decal(
      'puddle1',
      h.x + 1.7,
      0.02,
      h.z + 1.4,
      2.2,
      2.2,
      i * 2,
      'floor',
      0.55,
    );
    k.decal(
      'oil_stain',
      h.x - 2.4,
      0.012,
      h.z + 0.6,
      1.8,
      1.8,
      0.7,
      'floor',
      0.5,
    );
    // Zerwana lampa na kablu w snopie: sylwetka w zimnym świetle.
    const lampZ = h.z + 0.9;
    const truss = [-36, -24, -12, 0, 12, 24, 36].reduce((a, b) =>
      Math.abs(b - lampZ) < Math.abs(a - lampZ) ? b : a,
    );
    // Belka-wspornik od kratownicy do zawiesia lampy (dekoracja musi mieć styk z konstrukcją).
    if (Math.abs(truss - lampZ) > 0.3)
      box(
        k,
        h.x + 1.2,
        11.0,
        (truss + lampZ) / 2 + Math.sign(lampZ - truss) * 0.15,
        0.16,
        0.18,
        Math.abs(truss - lampZ),
        'machine',
        { ceiling: true },
      );
    k.deco('ab_ceiling_lamp_dangling', h.x + 1.2, 10.91, lampZ, i * 1.7);
    put(c, 'ab_roof_sheet_fallen', h.x + 2.6, h.z - 0.5, { turn: i });
  }
}

/** Naklejka pionowa: ściana o normalnej `nx, nz` w punkcie (x, y, z). */
function wallDecal(k, texture, x, y, z, w, h, yaw, o = 0.03, opacity = 1) {
  k.decal(
    texture,
    x + Math.sin(yaw) * o,
    y,
    z + Math.cos(yaw) * o,
    w,
    h,
    yaw,
    'wall',
    opacity,
  );
}

/** Płyta pod napisem (tynk na łacie): dzięki niej każda naklejka leży w całości na jednej bryle. */
function backing(k, x, y, z, w, h, yaw) {
  const faceX = Math.abs(Math.sin(yaw)) > 0.5;
  const t = 0.05;
  const sx = Math.sign(Math.sin(yaw)),
    sz = Math.sign(Math.cos(yaw));
  if (faceX) box(k, x + (sx * t) / 2, y, z, t, h, w, 'concrete');
  else box(k, x, y, z + (sz * t) / 2, w, h, t, 'concrete');
}

export function graffiti(c) {
  const { k } = c;
  const S = PI; // ściana południowa: normalna −Z
  const N = 0; // północna: normalna +Z
  const W = PI / 2; // zachodnia: normalna +X
  const E = -PI / 2; // wschodnia: normalna −X
  const zS = Z1 - 0.3,
    zN = Z0 + 0.3,
    xW = X0 + 0.3,
    xE = X1 - 0.3;
  // Napis na płycie: `extra` = dodatkowe odsunięcie warstwy przy nakładających się napisach.
  const g = (tex, x, y, z, w, h, yaw, extra = 0, plate = true) => {
    if (plate) backing(k, x, y, z, w + 0.2, h + 0.2, yaw);
    wallDecal(k, tex, x, y, z, w, h, yaw, 0.065 + extra);
  };
  // H1: wejście i doki.
  g('ab_graffiti_nikt_nie_wraca', -18, 2.9, zS, 3.9, 2.6, S);
  g('ab_graffiti_oni_sluchaja', 18, 2.9, zS, 3.9, 2.6, S);
  g('ab_graffiti_nie_spij', -6, 2.6, zS, 3.0, 2.0, S);
  g('ab_graffiti_spiral', xW, 2.7, 33, 3.3, 2.2, W);
  g('ab_graffiti_tymek_crossed', xE, 2.5, 33, 3.0, 2.0, E);
  // H2: zachodnia ściana aleji.
  g('ab_graffiti_tall_smile', xW, 2.7, 3, 4.8, 3.2, W);
  g('ab_graffiti_hands', xW, 2.4, 9, 3.0, 2.0, W);
  g('ab_graffiti_nie_schodz', xW, 3.1, -9, 3.0, 2.0, W);
  g('ab_graffiti_eyes', xW, 2.6, -21, 3.6, 2.4, W);
  // H3: wschodnia ściana.
  g('ab_graffiti_wire_crown_skull', xE, 2.6, 9, 2.4, 1.6, E);
  g('ab_graffiti_nikt_nie_wraca', xE, 2.7, -3, 3.3, 2.2, E);
  g('ab_graffiti_spiral', xE, 2.6, -15, 3.0, 2.0, E);
  // Szerokie blachy przykręcone do stalowej półki słupa (rzeczywiste lico GLB na ±0,28).
  const col = (tex, x, z, side, w, h, y) => {
    const height = side > 0 ? y + 1 : y;
    box(k, x, height, z + side * 0.35, w + 0.12, h + 0.12, 0.16, 'metal');
    wallDecal(
      k,
      tex,
      x,
      height,
      z + side * 0.43,
      w,
      h,
      side > 0 ? N : S,
      0.006,
    );
  };
  col('ab_graffiti_pusto', 0, 0, 1, 0.9, 1.35, 1.75);
  col('ab_graffiti_pusto', 0, 12, -1, 0.9, 1.35, 1.75);
  col('ab_graffiti_hollow_face', -10, 0, 1, 1.3, 0.87, 1.7);
  col('ab_graffiti_tymek_crossed', 10, 0, 1, 1.3, 0.87, 1.7);
  col('ab_graffiti_nie_spij', -10, 12, -1, 1.3, 0.87, 1.7);
  col('ab_graffiti_hands', 10, 12, -1, 1.3, 0.87, 1.7);
  col('ab_graffiti_nikt_nie_wraca', 0, 24, 1, 1.3, 0.87, 1.7);
  col('ab_graffiti_eyes', 10, 24, 1, 1.3, 0.87, 1.7);
  // H5: pod antresolą i na ścianie północnej.
  g('ab_graffiti_hollow_face', -15, 2.5, zN, 3.0, 2.0, N);
  g('ab_graffiti_oni_sluchaja', xW, 2.6, -33, 3.3, 2.2, W);
  g('ab_graffiti_tally', -9, 2.5, zN, 2.7, 1.8, N);
  // H6: ściana kapliczki — pięć nakładających się napisów na jednej płycie, największy DEAD INSIDE 5 × 3,33 m.
  backing(k, xE, 2.8, -33, 5.6, 4.8, E);
  g('ab_graffiti_dead_inside', xE, 3.0, -33, 5.0, 3.33, E, 0, false);
  g('ab_graffiti_eyes', xE, 1.35, -34.5, 2.2, 1.47, E, 0.012, false);
  g('ab_graffiti_tally', xE, 1.4, -31.4, 2.1, 1.4, E, 0.024, false);
  g('ab_graffiti_hands', xE, 4.5, -31.6, 2.0, 1.33, E, 0.012, false);
  g('ab_graffiti_wire_crown_skull', xE, 4.55, -34.6, 1.5, 1.0, E, 0.024, false);
  g('ab_graffiti_tall_smile', xE, 2.6, -26.6, 3.0, 2.0, E);
  g('ab_graffiti_spiral', 21, 2.7, zN, 3.3, 2.2, N);
  g('ab_graffiti_nie_spij', 3, 2.6, zN, 3.0, 2.0, N);
}

export function wear(c) {
  const { k } = c;
  const rnd = rng(31);
  // Zacieki rdzy: mało, ale duże pasy 1,4–1,8 m szer. zwisające spod pasów na 4,6 i 8,4 m (każdy w jednym panelu).
  const drips = [
    // [oś, ściana, yaw, pozycja wzdłuż (środek między żebrami), spod pasa, tekstura, szer., wys.]
    ['z', X0 + 0.3, PI / 2, -33, 8.24, 'met_rust_drips', 1.8, 3.2],
    ['z', X0 + 0.3, PI / 2, 21, 8.24, 'leak_streak', 1.6, 3.6],
    ['z', X0 + 0.3, PI / 2, -3, 4.44, 'met_rust_drips', 1.5, 2.1],
    ['z', X1 - 0.3, -PI / 2, -21, 8.24, 'met_rust_drips', 1.8, 3.2],
    ['z', X1 - 0.3, -PI / 2, 27, 8.24, 'leak_streak', 1.6, 3.6],
    ['z', X1 - 0.3, -PI / 2, 3, 4.44, 'leak_streak', 1.4, 2.1],
    ['x', Z0 + 0.3, 0, -21, 8.24, 'met_rust_drips', 1.8, 3.2],
    ['x', Z0 + 0.3, 0, 21, 4.44, 'met_rust_drips', 1.5, 2.1],
    ['x', Z1 - 0.3, PI, -15, 8.24, 'leak_streak', 1.6, 3.6],
    ['x', Z1 - 0.3, PI, 15, 8.24, 'met_rust_drips', 1.8, 3.2],
  ];
  for (const [axis, at, yaw, along, top, tex, w, h] of drips)
    wallDecal(
      k,
      tex,
      axis === 'x' ? along : at,
      top - h / 2,
      axis === 'x' ? at : along,
      w,
      h,
      yaw,
      0.04,
      1,
    );
  // Plakaty i naklejki na wysokości oczu.
  for (const [tex, x, z, yaw, w, h, y] of [
    ['poster_torn1', 4.4, Z1 - 0.3, PI, 1.0, 1.0, 1.5],
    ['poster_torn2', X0 + 0.3, 27, PI / 2, 1.0, 1.0, 1.5],
    ['poster_torn3', X1 - 0.3, 21, -PI / 2, 1.0, 1.0, 1.5],
    ['sticker_cluster', X0 + 0.3, -20.5, PI / 2, 0.9, 0.9, 0.9],
    ['poster_torn2', X1 - 0.3, 15, -PI / 2, 1.0, 1.0, 1.5],
    ['poster_torn1', 9, Z0 + 0.3, 0, 1.0, 1.0, 1.5],
    ['sticker_cluster', X1 - 0.3, -21, -PI / 2, 0.9, 0.9, 1.5],
  ])
    wallDecal(k, tex, x, y, z, w, h, yaw, 0.03, 0.9);
  // Posadzka: pęknięcia, plamy oleju, ślady opon i oznaczenia wytarte do połowy.
  const floorAt = (tex, x, z, s, y, op = 0.85) =>
    k.decal(tex, x, y, z, s, s, rnd() * 6.28, 'floor', op);
  for (const [x, z] of [
    [-24, 30],
    [-6, 24],
    [14, 36],
    [-20, 12],
    [-14, 18],
    [-24, -16],
    [-8, -18],
    [6, -10],
    [18, -4],
    [26, 12],
    [-5, 8],
    [10, -28],
    [-16, -34],
    [22, -38],
    [2, 20],
    [-27, 6],
  ])
    floorAt('crack_floor', x, z, 3.4, 0.012, 0.9);
  for (const [x, z] of [
    [-12, 29],
    [24, 24],
    [-24, -8],
    [12, 6],
    [-2, -16],
    [18, -30],
    [-6, -34],
    [-13, 12],
  ])
    floorAt('oil_stain', x, z, 2.0, 0.012, 0.5);
  k.decal('tire_marks', 3, 0.012, 27, 2.6, 2.6, 0.2, 'floor', 0.7);
  k.decal('tire_marks', -17, 0.012, 22, 2.6, 2.6, 1.2, 'floor', 0.7);
  k.decal('floor_pallet_bay', 19, 0.012, 24, 3, 2.9, 0, 'floor', 0.6);
  k.decal('floor_pallet_bay', -9, 0.012, 17, 3, 2.9, 0, 'floor', 0.6);
  k.decal('floor_hazard', -1.4, 0.012, 33, 2.4, 2.4, 0, 'floor', 0.7);
  k.decal('floor_arrow', 0, 0.012, 24, 1.8, 1.8, PI, 'floor', 0.55);
}

/** Przyciemniony szyld WYJŚCIE (≈ 1,2 × 0,6 m) nad bramą północną, migoczący światłem `fail`. */
export function exitSign(c) {
  const { k } = c;
  const z = Z0 + 0.34;
  box(k, 14, 5.75, z, 1.36, 0.76, 0.08, 'machine');
  // Pas tekstury: piktogram i napis bez strzałki.
  k.decals.push({
    texture: 'mall_exit_stencil',
    surface: 'wall',
    position: vec(14, 5.75, z + 0.06),
    yaw: 0,
    size: { w: 1.2, h: 0.61 },
    textureBand: [0.42, 0.93],
    opacity: 1,
  });
  box(k, 14, 5.3, z, 1.2, 0.04, 0.05, 'neon_green');
  // Strzałka mieści się na osobnej płycie przykręconej do nadproża.
  box(k, 12.3, 5.75, z, 0.92, 0.52, 0.08, 'machine');
  k.neon('arrow', 12.3, 5.75, z + 0.046, 0.8, 0.4, 0, '#6dff4a', {
    pattern: 'fail',
    periodS: 7,
  });
  // Oprawa wysunięta na wsporniku daje zielone światło bez wtapiania plamy w ścianę.
  const lampZ = Z0 + 1.93;
  box(k, 14, 6.09, (z + lampZ) / 2, 0.1, 0.1, lampZ - z, 'machine');
  box(k, 14, 5.99, lampZ, 0.3, 0.13, 0.24, 'machine');
  box(k, 14, 5.916, lampZ, 0.23, 0.016, 0.17, 'neon_green');
  k.arena.light(vec(14, 5.9, lampZ), '#6dff4a', 12, 8, {
    groundGlow: false,
    floorY: 0,
    flicker: { pattern: 'fail' },
  });
}

/** Wrota bram: rolety południowe i brama wyjścia (dekoracje przy ścianie). */
export function gates(c) {
  const { k } = c;
  const zs = Z1 - 0.3;
  const guides = (x, y, z) => {
    for (const dx of [-2.44, 2.44])
      box(k, x + dx, y + 2.5, z, 0.12, 5, 0.23, 'metal', { visible: false });
  };
  for (const [x, model] of [
    [-24, 'ab_shutter_door_closed'],
    [-12, 'ab_shutter_door_broken'],
    [12, 'ab_shutter_door_closed'],
    [24, 'ab_shutter_door_closed'],
  ]) {
    const d = dims(model);
    const curtainZ = zs + d.cz - d.d / 2;
    k.deco(model, x, 1.2, curtainZ, PI);
    // Prowadnice wystają przed ścianę. Środkowa wyrwa w wybitej rolecie pozostaje wolna.
    guides(x, 1.2, curtainZ);
    if (model.endsWith('_broken')) {
      for (const side of [-1, 1])
        box(k, x + side * 1.67, 2.425, curtainZ, 1.44, 2.45, 0.07, 'metal', {
          visible: false,
        });
      box(k, x, 4.785, curtainZ, 4.78, 2.27, 0.07, 'metal', { visible: false });
    } else {
      box(k, x, 3.56, curtainZ, 4.78, 4.72, 0.07, 'metal', { visible: false });
    }
  }
  for (const [x, edge, side] of [
    [0, Z1, -1],
    [14, Z0, 1],
  ]) {
    const z = edge + side * 0.52;
    k.deco('ab_shutter_door_half', x, 0, z, side > 0 ? 0 : PI);
    guides(x, 0, z);
    box(k, x, 3.61, z, 4.78, 2.22, 0.071, 'metal', { visible: false });
    // Zamknięty przedsionek za drzwiami rozgrywki.
    box(k, x, -0.5, edge - side * 0.9, 4.5, 1, 1.8, 'concrete_raw_cast', {
      walkable: true,
    });
    for (const dx of [-2.125, 2.125])
      box(k, x + dx, 1.7, edge - side * 0.9, 0.25, 3.4, 1.8, 'corrugated');
    spanGate(k, x, 0, 3.4, edge - side * 1.7, 0.2);
    box(k, x, 3.5, edge - side * 0.9, 4.5, 0.2, 1.8, 'corrugated', {
      ceiling: true,
    });
  }
}

function spanGate(k, x, bottom, top, z, depth) {
  box(k, x, (bottom + top) / 2, z, 4, top - bottom, depth, 'corrugated');
}

/** Warstwy w miejscach przecięć różnią się o co najmniej 2 mm. */
function layerFloorDecals(decals) {
  const floor = decals
    .filter((d) => d.surface === 'floor')
    .sort((a, b) => a.position.y - b.position.y);
  const footprints = floor.map((d) => {
    const c = Math.abs(Math.cos(d.yaw));
    const s = Math.abs(Math.sin(d.yaw));
    return {
      x: (c * d.size.w + s * d.size.h) / 2,
      z: (s * d.size.w + c * d.size.h) / 2,
    };
  });
  for (const [i, d] of floor.entries())
    for (let j = 0; j < i; j++) {
      const other = floor[j];
      if (
        Math.abs(d.position.x - other.position.x) <
          footprints[i].x + footprints[j].x &&
        Math.abs(d.position.z - other.position.z) <
          footprints[i].z + footprints[j].z &&
        d.position.y < other.position.y + 0.002
      )
        d.position.y = other.position.y + 0.002;
    }
}

/** Wszystkie decale tej mapy są oświetlane (`lit`): daleko od ognia ciemne, w blasku ciepłe i czytelne. */
export function litDecals(c) {
  const { k } = c;
  for (const d of k.decals) {
    d.lit = true;
    if (d.texture === 'ab_soot_scorch') d.tint = '#3c3732';
    if (d.texture === 'ab_ash_circle') {
      d.tint = '#5c574f';
      d.opacity = Math.min(d.opacity ?? 1, 0.6);
    }
    if (d.texture.startsWith('puddle')) {
      d.tint = '#4a4540';
      d.opacity = Math.min(d.opacity ?? 1, 0.6);
    } else if (d.texture === 'oil_stain') {
      d.tint = '#4a423a';
      d.opacity = Math.min(d.opacity ?? 1, 0.55);
    }
  }
}

/** Dopełnia ściany: w każdym 6-metrowym odcinku coś na wysokości oczu (plakat, naklejka, tag). */
export function fillWalls(c) {
  const { k } = c;
  const room = k.arena.toRoom();
  const items = [
    ...k.decals.filter((d) => d.surface === 'wall').map((d) => d.position),
    ...room.blocks
      .filter((b) => b.model && b.model !== 'wh_hall_column')
      .map((b) => b.position),
    ...room.decor
      .filter((d) => d.model.startsWith('run10_wall_'))
      .map((d) => ({ ...d.position, y: 1.5 })),
  ];
  const picks = [
    'poster_torn1',
    'graffiti_tag1',
    'sticker_cluster',
    'poster_torn3',
    'graffiti_tag2',
    'poster_torn2',
    'graffiti_tag3',
  ];
  let n = 0;
  for (const [axis, at, yaw, from, to] of [
    ['z', X0 + 0.3, PI / 2, -42, 42],
    ['z', X1 - 0.3, -PI / 2, -42, 42],
    ['x', Z0 + 0.3, 0, -30, 30],
    ['x', Z1 - 0.3, PI, -30, 30],
  ])
    for (let a = from; a < to; a += 6) {
      const has = items.some((p) => {
        const along = axis === 'z' ? p.z : p.x;
        const dist = Math.abs((axis === 'z' ? p.x : p.z) - at);
        return (
          along >= a && along < a + 6 && dist < 2.5 && p.y >= 0.5 && p.y <= 3.2
        );
      });
      if (has) continue;
      // Środek między żebrami (co 6 m), nie na rogu przejścia.
      const mid = a + 3;
      // Biegi schodów na antresolę zasłaniają ten odcinek.
      if (axis === 'z' && at < 0 && mid === -15) continue;
      if (axis === 'x' && Math.abs(mid) < 4) continue;
      if (axis === 'x' && at < 0 && Math.abs(mid - 14) < 4) continue;
      wallDecal(
        k,
        picks[n++ % picks.length],
        axis === 'z' ? at : mid,
        1.45 + (n % 3) * 0.06,
        axis === 'z' ? mid : at,
        1.0,
        1.0,
        yaw,
        0.03,
        0.92,
      );
    }
  // Zewnętrzne ściany biura na antresoli.
  wallDecal(k, 'poster_torn1', -21, 5.5, -33.9, 1.0, 1.0, 0, 0.03, 0.92);
  wallDecal(
    k,
    'graffiti_tag2',
    -19.9,
    5.4,
    -35.6,
    1.1,
    1.1,
    PI / 2,
    0.03,
    0.92,
  );
}

/** Dym wiszący nad obozowiskiem i pod dachem oraz gęstsze zużycie posadzki (pęknięcia, olej, szkło). */
export function weathering(c) {
  const { k } = c;
  const rnd = rng(909);
  // Lekkie smugi dymu zaczynają się 3–4 m nad posadzką i unoszą się pod kratownice.
  for (const [x, y, z, scale, rate] of [
    [-2, 3.2, 4, 2.2, 3],
    [4, 3.4, 8, 2.2, 3],
    [-16, 3.2, 2, 2, 2.5],
    [18, 3.2, -2, 2, 2.5],
    [6, 3.2, 28, 2, 2.5],
    [-20, 3.2, -30, 1.8, 2],
  ])
    k.ambientFx.push({ kind: 'smoke', position: vec(x, y, z), scale, rate });
  const spot = () => [
    +(-27 + rnd() * 54).toFixed(2),
    +(-39 + rnd() * 78).toFixed(2),
  ];
  for (let i = 0; i < 26; i++) {
    const [x, z] = spot();
    const size = 2.6 + (rnd() + rnd()) * 0.8;
    k.decal(
      'crack_floor',
      x,
      0.0125,
      z,
      size,
      size,
      rnd() * 6.28,
      'floor',
      0.9,
    );
  }
  for (let i = 0; i < 10; i++) {
    const [x, z] = spot();
    const size = 1.8 + (rnd() + rnd()) * 0.6;
    k.decal('oil_stain', x, 0.0125, z, size, size, rnd() * 6.28, 'floor', 0.5);
  }
  for (let i = 0; i < 16; i++) {
    const [x, z] = spot();
    const size = 1.6 + (rnd() + rnd()) * 0.7;
    k.decal(
      'ab_glass_shards',
      x,
      0.0115,
      z,
      size,
      size,
      rnd() * 6.28,
      'floor',
      0.9,
    );
  }
}

/** Ćma ze złomu nad obozowiskiem, plandeka z jej znakiem nad wejściem i suwnica nad przejściem do doków. */
export const CRANE = { x: 10, z: 17 };
function moth(c) {
  const { k } = c;
  k.deco('run10_moth', 0, 9.86, 6, 0);
  // Plandeka wisi na linkach z kratownicy z = 24, twarzą do wejścia.
  box(k, 5, 7.6, 24.5, 7.6, 5.1, 0.06, 'fabric', { walkable: false });
  for (const x of [1.4, 5, 8.6])
    box(k, x, 10.545, 24.5, 0.04, 0.79, 0.04, 'metal', { walkable: false });
  box(k, 5, 11, 24.36, 7.6, 0.12, 0.42, 'metal', { ceiling: true });
  wallArt(k, 'run10_mural', 5, 7.6, 24.54, 7.35, 4.9, 0);
  wallArt(k, 'run10_mural', 5, 7.6, 24.46, 7.35, 4.9, PI);
  k.deco('run10_trolley', CRANE.x, 9.755, CRANE.z, PI / 2);
}

/** Zabudowa ścian przez mieszkańców hali: prycze, szafki, rury, palety i ołtarzyki Ćmy. */
function squats(c) {
  const { k } = c;
  // Drobny złom sprzed ścian ustępuje zabudowie.
  const scrap =
    /^(ab_debris_pile|ab_crate_broken|ab_shopping_cart|city_trash_bags|met_rubble_pile|ab_roof_sheet_fallen|city_crates)$/;
  k.arena.mapGeometry((blocks, decor) => ({
    blocks: blocks.filter(
      (b) =>
        !scrap.test(b.model ?? '') ||
        b.position.y - b.size.y / 2 > 0.1 ||
        Math.min(
          X1 - Math.abs(b.position.x) - b.size.x / 2,
          Z1 - Math.abs(b.position.z) - b.size.z / 2,
        ) > 1.6,
    ),
    decor,
  }));
  // Zwykłe plakaty nie blokują zabudowy: te, które zasłoni, znikają.
  const paper = k.decals.filter((d) =>
    /^(poster_torn|sticker_)/.test(d.texture),
  );
  k.decals.splice(
    0,
    k.decals.length,
    ...k.decals.filter((d) => !paper.includes(d)),
  );
  const seen = reserveWallPrints(k, obstacles(k));
  // Kapliczka i podesty przedsionków zostają odsłonięte.
  for (const r of [
    [23, 30, -41, -25.5],
    [-4, 4, 38, 42],
    [10, 18, -42, -38],
  ])
    seen.things.push({ x0: r[0], x1: r[1], z0: r[2], z1: r[3], y0: 0, y1: 4 });
  const before = k.arena.toRoom().decor.length;
  const all = [
    'run10_wall_bunk',
    'run10_wall_pipes',
    'run10_wall_lockers',
    'run10_wall_altar',
    'run10_wall_pallets',
  ];
  const n = dressWalls(k, { r: [X0, X1, Z0, Z1], inset: 0.3 }, all, {
    width: 3.1,
    height: 3.3,
    depth: 0.8,
    pitch: 4,
    clearance: 0.4,
    seen,
    limit: 16,
    accept: (r) =>
      keepsConnected(c, { minX: r.x0, maxX: r.x1, minZ: r.z0, maxZ: r.z1 }),
  });
  const placed = k.arena.toRoom().decor.slice(before);
  k.decals.push(
    ...paper.filter((d) =>
      placed.every(
        (m) =>
          Math.hypot(m.position.x - d.position.x, m.position.z - d.position.z) >
          2.2,
      ),
    ),
  );
  for (const d of placed) {
    const along = Math.abs(Math.sin(d.yaw)) > 0.5;
    const [hx, hz] = along ? [0.95, 1.65] : [1.65, 0.95];
    c.p.reserve({
      minX: d.position.x - hx,
      maxX: d.position.x + hx,
      minZ: d.position.z - hz,
      maxZ: d.position.z + hz,
    });
  }
  return n;
}

export function dress(c) {
  fires(c);
  const lampsN = lamps(c);
  shafts(c);
  graffiti(c);
  wear(c);
  weathering(c);
  exitSign(c);
  gates(c);
  moth(c);
  squats(c);
  fillWalls(c);
  mountFlatDecor(c);
  layerFloorDecals(c.k.decals);
  litDecals(c);
  return { lamps: lampsN };
}
