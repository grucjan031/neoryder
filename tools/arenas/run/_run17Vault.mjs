// Krypta danych Kurogane Arms (run17): bryła, wyposażenie, oprawa i kadry.
// Północ = −Z (wyjście), południe = +Z (wejście). Piętro na y = 0, krypta na y = −6. Bez okien.
import { COLOR, R, vec } from './_runKit.mjs';
import { life } from './_run17Life.mjs';
import { box, createPlacer, deck, segmentedWall } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const still = { walkable: false };
const hidden = { visible: false, walkable: false };
const overhead = { ceiling: true, walkable: false };

export const L = -6;
const HIGH = 7; // strop archiwum i krypty
const LOW = 4.2; // strop małych pomieszczeń
const CELLAR = L + 3.6; // strop pomieszczeń pod archiwum
const FLOOR = 'vlt_floor_slab',
  STONE = 'vlt_wall_stone',
  STEEL = 'vlt_steel_vault',
  DARK = 'vlt_dark',
  BRASS = 'vlt_brass';
const CORE = { x: 0, z: -9.5 };

const hit = (k, x, y, z, w, h, d) =>
  box(k, x, y + h / 2, z, w, h, d, 'metal', hidden);
const odd = (yaw) => Math.abs(Math.sin(yaw)) > 0.5;

/** Model z kolizją o podanym rzucie w układzie modelu. */
function put(k, model, x, y, z, yaw, w, h, d) {
  k.deco(model, x, y, z, yaw);
  hit(k, x, y, z, odd(yaw) ? d : w, h, odd(yaw) ? w : d);
}
function poster(k, texture, x, y, z, w, h, yaw, surface = 'wall') {
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}
/** Obraz lub tablica w ramie: (x, z) to lico ściany. */
function framed(k, texture, x, y, z, w, h, yaw, frame = BRASS) {
  const n = { x: Math.sin(yaw), z: Math.cos(yaw) };
  box(
    k,
    x + n.x * 0.06,
    y,
    z + n.z * 0.06,
    odd(yaw) ? 0.12 : w + 0.16,
    h + 0.16,
    odd(yaw) ? w + 0.16 : 0.12,
    frame,
    still,
  );
  poster(k, texture, x + n.x * 0.128, y, z + n.z * 0.128, w, h, yaw);
}
const sign = (k, texture, x, y, z, w, yaw) =>
  framed(k, texture, x, y, z, w, w / 4, yaw);
const joint = (k, w, x, y, z, yaw = 0) =>
  k.deco(`vlt_joint_${String(w).replace('.', '_')}`, x, y, z, yaw);

/** Kamienny parapet do pasa z mosiężnym gzymsem. */
function parapet(k, axis, at, a, b, y) {
  const c = (a + b) / 2,
    l = b - a;
  const bar = (yy, h, t, m, e) =>
    axis === 'x'
      ? box(k, c, y + yy, at, l + e, h, t, m, still)
      : box(k, at, y + yy, c, t, h, l + e, m, still);
  bar(0.47, 0.94, 0.26, STONE, 0);
  bar(0.99, 0.1, 0.36, BRASS, 0.06);
  // Cokół zachodzi na krawędź płyty i kryje styk z parapetem.
  bar(0, 0.2, 0.4, DARK, 0);
}

/** Ościeże z ciemnego kamienia i mosiężną listwą; ściana o grubości 0,4 m. */
function portal(k, axis, at, c, w, y, h, top = y + h) {
  const b = (along, yy, sAlong, sy, depth, m) =>
    axis === 'x'
      ? box(k, along, yy, at, sAlong, sy, depth, m, still)
      : box(k, at, yy, along, depth, sy, sAlong, m, still);
  for (const s of [-1, 1]) {
    b(c + s * (w / 2 + 0.13), (y + top) / 2, 0.3, top - y, 0.84, DARK);
    b(c + s * (w / 2 - 0.03), y + h / 2, 0.1, h - 0.04, 0.12, BRASS);
  }
  b(c, y + h + 0.13, w + 0.56, 0.3, 0.84, DARK);
}

function shell(k) {
  // Posadzki piętra.
  deck(k, R(-6, 6, 20.2, 30), 0, FLOOR, 0.4);
  deck(k, R(-20, 20, 2.2, 20.2), 0, FLOOR, 0.4);
  deck(k, R(20.2, 30, 5, 17), 0, 'wood', 0.4);
  deck(k, R(-30, -20.2, 5, 17), 0, FLOOR, 0.4);
  deck(k, R(-6, 6, -34, -24.2), 0, FLOOR, 0.4);
  // Galerie krypty.
  for (const s of [-1, 1])
    deck(
      k,
      R(Math.min(s * 16, s * 20), Math.max(s * 16, s * 20), -24.2, 2.2),
      0,
      FLOOR,
      0.4,
    );
  deck(k, R(-16, 16, -1.5, 2.2), 0, FLOOR, 0.4);
  deck(k, R(-16, 16, -24.2, -20), 0, FLOOR, 0.4);
  deck(k, R(-3, 3, -20.2, -17), 0, FLOOR, 0.36);
  // Poziom krypty.
  deck(k, R(-20, 20, -24.4, 2.2), L, FLOOR, 0.4);
  deck(k, R(-20, -0.2, 2.2, 16), L, STEEL, 0.4);
  deck(k, R(0.2, 20, 2.2, 16), L, FLOOR, 0.4);

  // Ściany. Otwór: [od, do, dół, góra]; przy drzwiach piętra nad kryptą dół sięga pod płytę.
  segmentedWall(
    k,
    'x',
    30.3,
    -6.4,
    6.4,
    0,
    LOW + 0.4,
    STEEL,
    [[-2.2, 2.2, 0, 3.4]],
    0.6,
  );
  segmentedWall(
    k,
    'x',
    -34.3,
    -6.4,
    6.4,
    0,
    LOW + 0.4,
    STEEL,
    [[-2.2, 2.2, 0, 3.4]],
    0.6,
  );
  for (const s of [-1, 1]) {
    segmentedWall(k, 'z', s * 6.2, 20.4, 30, 0, LOW + 0.4, STEEL);
    segmentedWall(k, 'z', s * 6.2, -34, -24.4, 0, LOW + 0.4, STEEL);
    segmentedWall(k, 'z', s * 20.2, 2.4, 20, 0, HIGH, STONE, [
      [10.8, 13.2, 0, 2.8],
    ]);
    segmentedWall(k, 'z', s * 20.2, -24, 2, L, HIGH, STONE);
    segmentedWall(
      k,
      'z',
      s * 20.2,
      2.4,
      16,
      L,
      CELLAR + 0.3,
      s < 0 ? 'vlt_wall_tile' : STEEL,
    );
    segmentedWall(
      k,
      'z',
      s * 30.2,
      4.6,
      17.4,
      0,
      LOW + 0.4,
      s > 0 ? 'mall_slat' : 'vlt_wall_tile',
    );
    for (const z of [4.8, 17.2])
      segmentedWall(
        k,
        'x',
        z,
        Math.min(s * 20.4, s * 30),
        Math.max(s * 20.4, s * 30),
        0,
        LOW + 0.4,
        s > 0 ? 'mall_slat' : 'vlt_wall_tile',
        // Przejście do skrytki archiwistki za przesuwnym regałem.
        s > 0 && z === 17.2 ? [[23.9, 25.7, 0, 2.8]] : [],
      );
  }
  segmentedWall(k, 'x', 20.2, -20.4, 20.4, 0, HIGH, STONE, [[-2, 2, 0, 3.2]]);
  segmentedWall(k, 'x', -24.2, -20.4, 20.4, L, HIGH, STONE, [
    [-2, 2, -0.4, 3.2],
  ]);
  segmentedWall(k, 'x', 2.2, -20.4, 20.4, L, HIGH, STONE, [
    [-3, 3, -0.4, 4.2],
    [-18.5, -16, -0.4, 2.8],
    [16, 18.5, -0.4, 2.8],
    [-12, -9, L, L + 2.8],
    [8.9, 12.1, L, L + 3.15],
  ]);
  segmentedWall(k, 'x', 16.2, -20.4, 20.4, L, CELLAR + 0.3, STEEL);
  segmentedWall(k, 'z', 0, 2.4, 16, L, CELLAR, STEEL, [[10, 12.5, L, L + 2.6]]);

  // Ościeża i styki posadzek.
  portal(k, 'x', 20.2, 0, 4, 0, 3.2, LOW);
  portal(k, 'x', 2.2, 0, 6, 0, 4.2, HIGH);
  portal(k, 'x', -24.2, 0, 4, 0, 3.2, LOW);
  for (const s of [-1, 1]) {
    portal(k, 'x', 2.2, s * 17.25, 2.5, 0, 2.8, HIGH);
    portal(k, 'z', s * 20.2, 12, 2.4, 0, 2.8, LOW);
    joint(k, 2.5, s * 17.25, 0, 2.2);
    joint(k, 2.5, s * 20.2, 0, 12, Q);
    joint(k, 3.5, s * 16, 0, 0.18, Q);
    joint(k, 4, s * 16, 0, -22, Q);
    deck(
      k,
      R(Math.min(s * 20, s * 20.2), Math.max(s * 20, s * 20.2), 10.8, 13.2),
      0,
      s > 0 ? 'wood' : FLOOR,
      0.4,
    );
  }
  portal(k, 'x', 2.2, -10.5, 3, L, 2.8, CELLAR);
  portal(k, 'z', 0, 11.25, 2.5, L, 2.6, CELLAR);
  joint(k, 6, 0, 0, 2.2);
  joint(k, 4, 0, 0, 20.2);
  joint(k, 4, 0, 0, -24.2);
  joint(k, 6, 0, 0, -20);
  joint(k, 3, -10.5, L, 2.2);
  joint(k, 3, 10.5, L, 2.2);
  deck(k, R(-0.2, 0.2, 10, 12.5), L, FLOOR, 0.4);
  joint(k, 2.5, 0, L, 11.25, Q);

  // Stropy.
  const roof = (rect, y, m) => k.solid(rect, y, y + 0.4, m, overhead);
  roof(R(-6, 6, 20.4, 30), LOW, STONE);
  roof(R(-6, 6, -34, -24.4), LOW, STONE);
  roof(R(-20, 20, 2.4, 20), HIGH, STONE);
  roof(R(-20, 20, -24, 2), HIGH, STONE);
  roof(R(20.4, 30, 5, 17), LOW, STONE);
  roof(R(-30, -20.4, 5, 17), LOW, STONE);
  roof(R(-20, -0.2, 2.4, 16), CELLAR, STONE);
  roof(R(0.2, 20, 2.4, 16), CELLAR, STONE);
  k.rainShelters.push({ position: vec(0, 1, -2), size: vec(64, 18, 70) });
}

/** Listwy na licach wysokich ścian nad ościeżami: kryją styki nadproży do stropu. */
function seams(k) {
  const strip = (axis, face, n, along, y0, y1) =>
    axis === 'x'
      ? box(
          k,
          along,
          (y0 + y1) / 2,
          face + n * 0.11,
          0.3,
          y1 - y0,
          0.22,
          DARK,
          still,
        )
      : box(
          k,
          face + n * 0.11,
          (y0 + y1) / 2,
          along,
          0.22,
          y1 - y0,
          0.3,
          DARK,
          still,
        );
  for (const s of [-1, 1]) {
    strip('x', 20, -1, s * 2.13, LOW, HIGH);
    strip('x', -24, 1, s * 2.13, LOW, HIGH);
    strip('x', 30, -1, s * 2.28, 0, LOW);
    strip('x', -34, 1, s * 2.28, 0, LOW);
    for (const z of [10.67, 13.33]) strip('z', s * 20, -s, z, LOW, HIGH);
  }
  // Styki otworów dolnego poziomu biegną przez całą wysokość ściany.
  for (const x of [-12, 12.1]) strip('x', 2, -1, x, 0, HIGH);
  for (const x of [-12, -9, 8.9, 12.1]) strip('x', 2.4, 1, x, 0, HIGH);
  for (const x of [-12.13, -8.87]) strip('x', 2, -1, x, CELLAR, -0.4);
  for (const x of [8.87, 12.13]) strip('x', 2, -1, x, L + 3.5, -0.4);
}

function crypt(k) {
  seams(k);
  // Schody południowe w dół na północ, północne z balkonu na boki.
  const run = 12;
  for (const s of [-1, 1]) {
    k.deco('vlt_flight', s * 13.5, L, -1.5, Q);
    k.p.ramp({
      from: vec(s * 13.5, L, -1.5 - run),
      to: vec(s * 13.5, 0, -1.5),
      width: 2.7,
      material: FLOOR,
      visible: false,
    });
    k.deco('vlt_flight', s * 3, L, -18.5, s > 0 ? 0 : PI);
    k.p.ramp({
      from: vec(s * (3 + run), L, -18.5),
      to: vec(s * 3, 0, -18.5),
      width: 2.7,
      material: FLOOR,
      visible: false,
    });
    const len = Math.hypot(run, 6),
      tilt = Math.atan2(6, run);
    for (const e of [-1, 1]) {
      box(
        k,
        s * 13.5 + e * 1.42,
        L + 3 + 0.5,
        -1.5 - run / 2,
        0.16,
        1,
        len,
        STONE,
        { rotation: vec(-tilt, 0, 0), ...hidden },
      );
      box(
        k,
        s * (3 + run / 2),
        L + 3 + 0.5,
        -18.5 + e * 1.42,
        len,
        1,
        0.16,
        STONE,
        { rotation: vec(0, 0, -s * tilt), ...hidden },
      );
    }
    for (let i = 0; i < 10; i++) {
      const h = 6 * (1 - (i + 1) / run) - 0.5;
      if (h < 0.2) continue;
      hit(k, s * 13.5, L, -2 - i, 2.96, h, 1);
      hit(k, s * (3.5 + i), L, -18.5, 1, h, 2.96);
    }
    // Parapety galerii.
    parapet(k, 'z', s * 16.13, -19.87, -1.63, 0);
    parapet(
      k,
      'x',
      -19.89,
      Math.min(s * 3, s * 16.26),
      Math.max(s * 3, s * 16.26),
      0,
    );
    parapet(k, 'x', -1.37, Math.min(0, s * 12), Math.max(0, s * 12), 0);
    parapet(
      k,
      'x',
      -1.37,
      Math.min(s * 15, s * 16.26),
      Math.max(s * 15, s * 16.26),
      0,
    );
    // Filary pod galeriami i regały nośników na całej ścianie.
    for (const z of [-16.2, -10.8, -5.4]) {
      box(k, s * 16.6, (L - 0.4) / 2, z, 0.9, -0.4 - L, 0.9, STONE, still);
      box(k, s * 16.6, L + 0.15, z, 1.1, 0.3, 1.1, DARK, still);
      box(k, s * 16.6, -0.55, z, 1.1, 0.3, 1.1, BRASS, still);
      k.deco('vlt_sconce', s * 16.15, L + 2.6, z, -s * Q);
    }
    for (const z of [-19.6, -15.2, -10.8, -6.4])
      put(k, 'vlt_archive_wall', s * 19.98, 0, z, -s * Q, 4, 5.4, 1.2);
    for (const z of [-17.6, -12.9, -8.2, -3.5])
      put(k, 'vlt_deposit', s * 19.72, L, z, -s * Q, 3, 2.4, 0.54);
    k.light(s * 18, L + 3.4, -8, COLOR.amber, 16, 10, { floorY: L });
    k.light(s * 18, L + 3.4, -17, COLOR.amber, 16, 10, { floorY: L });
    k.light(s * 17.4, 3.6, -8, COLOR.amber, 16, 10, { floorY: 0 });
    k.light(s * 17.4, 3.6, -17, COLOR.amber, 16, 10, { floorY: 0 });
    // Sarkofagi danych w nawie.
    for (const z of [-5, -9.5, -14]) {
      put(k, 'vlt_sarcophagus', s * 7.8, L, z, 0, 2.8, 1.25, 1.3);
      k.light(s * 7.8, L + 1.9, z, COLOR.blue, 7, 5, { floorY: L });
    }
  }
  // Słupki w narożach balustrad.
  for (const s of [-1, 1])
    for (const [x, z] of [
      [3, -17.13],
      [3, -19.87],
      [12, -1.37],
      [15, -1.37],
      [16.13, -1.37],
      [16.13, -19.87],
    ]) {
      box(k, s * x, 0.5, z, 0.46, 1.24, 0.46, DARK, still);
      box(k, s * x, 1.16, z, 0.54, 0.1, 0.54, BRASS, still);
    }
  box(k, 0, -0.4 + (L + 0.4) / 2, -17.6, 5.9, -0.4 - L, 1, STONE, still);
  parapet(k, 'x', -17.13, -3, 3, 0);
  // Ołtarz pod balkonem: plan krypty w mosiężnej ramie między kinkietami.
  framed(k, 'vlt_blueprint_orbital', 0, L + 2.9, -17.1, 4, 2, 0);
  for (const s of [-1, 1]) k.deco('vlt_sconce', s * 2.5, L + 2.9, -17.1, 0);
  k.light(0, L + 2.6, -15.2, COLOR.warm, 12, 7, { floorY: L });
  dress(k);

  // Rdzeń nad mozaiką.
  k.deco('vlt_core', CORE.x, HIGH, CORE.z);
  k.deco('vlt_ring_core', CORE.x, HIGH, CORE.z);
  hit(k, CORE.x, HIGH - 9.6, CORE.z, 3.6, 9.6, 3.6);
  k.decals.push({
    texture: 'vlt_mosaic_round',
    surface: 'floor',
    position: vec(CORE.x, L + 0.012, CORE.z),
    yaw: 0,
    size: { w: 9, h: 9 },
    opacity: 1,
  });
  k.light(CORE.x, L + 2.2, CORE.z, COLOR.amber, 26, 11, { floorY: L });
  k.light(CORE.x - 5.6, 1.4, CORE.z + 4, COLOR.blue, 34, 15, {
    groundGlow: false,
  });
  k.light(CORE.x + 5.6, 1.4, CORE.z - 3, COLOR.warm, 40, 16, {
    groundGlow: false,
  });
  // Żebra stropu omijają pierścień rdzenia.
  for (const z of [-21, -1.8])
    box(k, 0, HIGH - 0.3, z, 40, 0.6, 0.6, DARK, overhead);
  for (const x of [-12, 12])
    box(k, x, HIGH - 0.25, -11.4, 0.5, 0.5, 18.6, DARK, overhead);

  sign(k, 'vlt_sign_crypt', 0, 5.2, 2.4, 4.4, 0);
  sign(k, 'vlt_sign_exit', 0, 4.4, -24, 4, 0);
  framed(k, 'vlt_portrait_founder', -7, 3, -24, 2, 3, 0);
  framed(k, 'vlt_portrait_colonel', 7, 3, -24, 2, 3, 0);
  for (const x of [-11, -5, 5, 11]) k.deco('vlt_sconce', x, 2.6, -24, 0);
  for (const x of [-10.8, -6, 6, 10.8]) k.deco('vlt_sconce', x, 2.6, 2, PI);
  for (const s of [-1, 1])
    k.light(s * 8, 2.6, -22.4, COLOR.warm, 14, 8, { floorY: 0 });
  for (const s of [-1, 1])
    k.light(s * 9, 2.6, 0.4, COLOR.warm, 12, 8, { floorY: 0 });
  sign(k, 'vlt_sign_cold', -10.5, L + 3.6, 2, 2.6, PI);
  sign(k, 'vlt_sign_zero', 10.5, L + 4.15, 2, 2.6, PI);
  k.light(-10.5, L + 3, 0.2, COLOR.blue, 10, 7, { floorY: L });
  k.light(9.8, L + 2.6, -3.4, COLOR.warm, 7, 8, { floorY: L });
}

/** Pilaster z mosiężną bazą i głowicą; lico ściany w `face`, zwrot `n` do wnętrza. */
function pilaster(k, axis, at, face, n, y0, y1) {
  const b = (y, h, w, d, m) =>
    axis === 'x'
      ? box(k, at, y, face + (n * d) / 2, w, h, d, m, still)
      : box(k, face + (n * d) / 2, y, at, d, h, w, m, still);
  b((y0 + y1) / 2, y1 - y0, 0.7, 0.3, DARK);
  b(y0 + 0.2, 0.4, 0.86, 0.4, STONE);
  b(y0 + 0.46, 0.12, 0.8, 0.38, BRASS);
  b(y1 - 0.5, 0.12, 0.8, 0.38, BRASS);
}

/** Podziały dużych ścian. */
function dress(k) {
  for (const s of [-1, 1]) {
    for (const x of [4.2, 9, 14.6]) {
      pilaster(k, 'x', s * x, 2, -1, 0, HIGH);
      pilaster(k, 'x', s * (x === 4.2 ? 3.2 : x), -24, 1, 0, HIGH);
    }
    for (const x of [4.2, 14.6]) pilaster(k, 'x', s * x, 2, -1, L, -0.4);
    for (const z of [23.2, 28.9]) pilaster(k, 'z', z, s * 6, -s, 0, LOW);
    for (const z of [-25.4, -33]) pilaster(k, 'z', z, s * 6, -s, 0, LOW);
    for (const x of [7, 13]) pilaster(k, 'x', s * x, 2.4, 1, 0, HIGH);
    for (const x of [8, 14]) pilaster(k, 'x', s * x, 20, -1, 0, HIGH);
    for (const z of [6.2, 9.4, 14.6]) pilaster(k, 'z', z, s * 20, -s, 0, HIGH);
  }
  for (const z of [4.2, 8.2, 14.2]) pilaster(k, 'z', z, 0.2, 1, L, CELLAR);
  for (const x of [2, 5.4, 14.6]) pilaster(k, 'x', x, 2.4, 1, L, CELLAR);
}

function archive(k) {
  // Trzy rzędy regałów po obu stronach nawy czytelni.
  let n = 0;
  for (const z of [6, 9.8, 14.4, 17.6])
    for (const s of [-1, 1])
      for (const x of [7.2, 11.3, 15.4]) {
        if (z === 17.6 && x === 7.2) continue;
        put(
          k,
          n++ % 2 ? 'vlt_rack_a' : 'vlt_rack_b',
          s * x,
          0,
          z,
          0,
          4.07,
          3.6,
          1.04,
        );
      }
  for (const z of [7.6, 12.4]) {
    put(k, 'vlt_reading_desk', 0, 0, z, 0, 2.6, 0.82, 1.1);
    for (const x of [-0.65, 0.65]) k.deco('vlt_chair', x, 0, z + 0.85, PI);
    k.light(0, 1.9, z, COLOR.green, 6, 4, { groundGlow: false });
  }
  for (const s of [-1, 1]) {
    put(k, 'vlt_card_catalog', s * 5.4, 0, 19.68, PI, 2.08, 1.35, 0.6);
    framed(k, s < 0 ? 'vlt_rules' : 'vlt_ee_file', s * 3.4, 1.9, 20, 1, 1, PI);
    for (const x of [8, 14]) k.deco('vlt_ring_lamp', s * x, HIGH, 12);
    k.light(s * 11, 4.2, 12, COLOR.warm, 16, 12, { floorY: 0 });
    k.light(s * 12, 4.2, 7.8, COLOR.amber, 14, 9, { floorY: 0 });
    k.light(s * 12, 3.8, 16, COLOR.amber, 14, 9, { floorY: 0 });
    for (const z of [4.6, 7.8, 16])
      k.deco('vlt_sconce', s * 20, 2.6, z, -s * Q);
    // Pilastry ścian.
    for (const z of [3, 19.4])
      box(k, s * 19.8, HIGH / 2, z, 0.4, HIGH, 0.8, DARK, still);
  }
  for (const z of [7, 15.6]) k.deco('vlt_ring_lamp', 0, HIGH, z);
  k.light(0, 4, 10, COLOR.warm, 17, 12, { floorY: 0 });
  k.light(0, 4, 17, COLOR.warm, 10, 9, { floorY: 0 });
  for (const z of [4.6, 8.4, 11.2, 14, 18.4])
    box(k, 0, HIGH - 0.22, z, 40, 0.44, 0.3, DARK, overhead);
  sign(k, 'vlt_sign_office', 20, 3.5, 12, 2.4, -Q);
  sign(k, 'vlt_sign_scan', -20, 3.5, 12, 2.4, Q);
}

function rooms(k, placer) {
  // Śluza i przedsionek wyjścia.
  sign(k, 'vlt_sign_archive', 0, 3.8, 20.4, 2.6, 0);
  for (const s of [-1, 1]) {
    framed(
      k,
      s < 0 ? 'vlt_sign_lobby' : 'vlt_blueprint_orbital',
      s * 6,
      2,
      26,
      3.2,
      s < 0 ? 0.8 : 1.6,
      -s * Q,
    );
    for (const z of [22, 28.2]) k.deco('vlt_sconce', s * 6, 2.3, z, -s * Q);
    for (const z of [-27, -31.4]) k.deco('vlt_sconce', s * 6, 2.3, z, -s * Q);
    put(k, 'vlt_deposit', s * 5.72, 0, -29.2, -s * Q, 3, 2.4, 0.54);
    put(k, 'vlt_deposit', s * 4, 0, 20.7, 0, 3, 2.4, 0.54);
    k.arena.qaIgnore(
      'modelInPassage',
      'vlt_deposit',
      { x: s * 4, z: 20.7 },
      'Fałszywy otwór: pilaster przy ścianie i wolnostojący słupek bramki skanującej (x ±1,9) nie tworzą drzwi; skrytki stoją z boku otwartego przedsionka.',
    );
    // Bramka skanująca śluzy.
    box(k, s * 1.9, 1.3, 24, 0.3, 2.6, 0.9, DARK, still);
    box(k, s * 1.73, 1.3, 24, 0.04, 2.3, 0.2, 'neon_amber', still);
  }
  box(k, 0, 2.72, 24, 4.1, 0.24, 0.9, DARK, still);
  k.deco('vlt_ring_low', 0, LOW, 27);
  k.deco('vlt_ring_low', 0, LOW, 22.2);
  k.deco('vlt_ring_low', 0, LOW, -27);
  k.deco('vlt_ring_low', 0, LOW, -31.4);
  k.light(0, 2.4, 27, COLOR.warm, 9, 9, { floorY: 0 });
  k.light(0, 2.4, 22.2, COLOR.warm, 6, 7, { floorY: 0 });
  k.light(0, 2.4, -29, COLOR.warm, 9, 9, { floorY: 0 });
  sign(k, 'vlt_sign_exit', 0, 3.8, -34, 2.6, 0);

  // Gabinet głównej archiwistki (wschód): biurko przodem do drzwi.
  // Monitory biurka (lokalne +Z) patrzą na fotel pułkownika pod ścianą.
  placer.prop('res_colonel_desk', 26.6, 11, 0, 1);
  placer.prop('off_office_chair', 28.3, 11, 0, -1);
  put(k, 'vlt_card_catalog', 23, 0, 5.32, 0, 2.08, 1.35, 0.6);
  put(k, 'vlt_card_catalog', 25.3, 0, 5.32, 0, 2.08, 1.35, 0.6);
  framed(k, 'vlt_portrait_founder', 30, 2.3, 11, 1.4, 2.1, -Q);
  framed(k, 'vlt_ee_witness', 30, 1.9, 13.6, 1.1, 1.1, -Q, DARK);
  put(k, 'vlt_pedestal_tape', 22, 0, 16, PI, 0.9, 1.7, 0.9);
  framed(k, 'vlt_ee_run0', 22, 2.4, 17, 0.8, 0.8, PI);
  k.deco('vlt_rug', 25.6, 0, 11, Q);
  for (const z of [9.9, 12.1]) placer.prop('res_lounge_armchair', 24, z, 0, 1);
  placer.prop('res_holo_globe_stand', 29, 7.9, 0, 0);
  k.deco('res_arc_floor_lamp', 28.8, 0, 6);
  hit(k, 28.22, 0, 6, 0.58, 0.1, 0.58);
  hit(k, 28.22, 0.1, 6, 0.1, 1.72, 0.1);
  hit(k, 29.4, 1.53, 6, 0.55, 0.36, 0.55);
  k.deco('vlt_ring_low', 25.4, LOW, 11);
  k.light(24.4, 2.4, 11, COLOR.warm, 13, 10, { floorY: 0 });

  // Sala skanów (zachód): dwa stanowiska i regał odrzutów.
  for (const z of [8, 14]) {
    put(k, 'vlt_scanner', -29.35, 0, z, Q, 2.48, 2.1, 1.08);
    k.light(-29.1, 2.27, z, COLOR.green, 4, 5, { floorY: 0 });
  }
  put(k, 'vlt_rack_b', -25, 0, 5.56, 0, 4.07, 3.6, 1.04);
  put(k, 'vlt_rack_a', -25, 0, 16.44, 0, 4.07, 3.6, 1.04);
  framed(k, 'vlt_ee_disk', -30, 2.3, 11, 1.3, 1.3, Q, DARK);
  put(k, 'vlt_reading_desk', -25, 0, 10.4, 0, 2.6, 0.82, 1.1);
  for (const x of [-25.65, -24.35]) k.deco('vlt_chair', x, 0, 11.25, PI);
  k.deco('vlt_ring_low', -25, LOW, 11);
  k.light(-24.6, 2.4, 11, COLOR.warm, 8, 9, { floorY: 0 });

  // Zimna serwerownia: dwa rzędy szaf, czoła do środkowego korytarza.
  for (const x of [-18.4, -17, -15.6, -14.2, -7.4, -6, -4.6]) {
    put(k, 'vlt_server', x, L, 6.2, 0, 1.2, 2.4, 1);
    put(k, 'vlt_server', x, L, 15.4, PI, 1.2, 2.4, 1);
  }
  for (const z of [7.4, 14.3])
    for (const x of [-16, -10.5, -5])
      box(k, x, CELLAR - 0.04, z, 2.4, 0.08, 0.26, 'light_panel', overhead);
  for (const x of [-15, -5.4])
    k.light(x, CELLAR - 1.4, 8.6, COLOR.blue, 12, 9, { floorY: L });
  k.light(-10.5, CELLAR - 1.4, 6, COLOR.warm, 4, 7, { floorY: L });
  // Wyspy szaf plecami do siebie i koryta kablowe nad przejściami.
  for (const x of [-16.6, -15.4, -14.2, -7.4, -6.2, -5]) {
    put(k, 'vlt_server', x, L, 10.3, PI, 1.2, 2.4, 1);
    put(k, 'vlt_server', x, L, 11.3, 0, 1.2, 2.4, 1);
  }
  for (const z of [8.4, 13.3])
    for (const x of [-17.8, -13.8, -9.8, -5.8, -2.2])
      k.deco('vlt_cable_tray', x, CELLAR, z);
  for (const x of [-15, -5.4])
    k.light(x, CELLAR - 1.4, 13.2, COLOR.blue, 12, 8, { floorY: L });
  framed(k, 'vlt_ee_disk', -20, L + 1.9, 10.8, 1.3, 1.3, Q, DARK);

  // Depozyt 0: okrągłe drzwi od strony krypty, skrytki i gablota.
  k.deco('vlt_round_door', 10.5, L, 2.2, PI);
  // Przekrój otwartego skrzydła w płaszczyźnie YZ.
  for (const [height, depth] of [[3.44, 1.34], [2.78, 2.64], [1.46, 3.44]])
    hit(k, 7.78, L + 1.75 - height / 2, -0.05, 0.95, height, depth);
  for (const s of [-1, 1]) hit(k, 10.5 + s * 1.95, L, 2.2, 1.1, 3.5, 0.7);
  for (const x of [3.4, 6.5, 12.7, 15.8])
    put(k, 'vlt_deposit', x, L, 15.72, PI, 3, 2.4, 0.54);
  put(k, 'vlt_deposit_19', 9.6, L, 15.72, PI, 3, 2.4, 0.54);
  poster(k, 'vlt_ee_19', 10.4, L + 2.95, 15.985, 0.8, 0.8, PI);
  for (const z of [5.6, 9, 12.4])
    put(k, 'vlt_deposit', 19.72, L, z, -Q, 3, 2.4, 0.54);
  put(k, 'vlt_pedestal_floppy', 10.5, L, 9.2, PI, 0.9, 1.7, 0.9);
  k.decals.push({
    texture: 'vlt_mosaic_round',
    surface: 'floor',
    position: vec(10.5, L + 0.012, 9.2),
    yaw: PI,
    size: { w: 5, h: 5 },
    opacity: 1,
  });
  for (const x of [5, 16])
    for (const z of [6.4, 11.4])
      put(k, 'vlt_sarcophagus', x, L, z, 0, 2.8, 1.25, 1.3);
  k.light(10.85, L + 1.8, 14.2, COLOR.amber, 4, 3.5, { groundGlow: false });
  k.deco('vlt_ring_low', 10.5, CELLAR, 9.2);
  k.light(10.5, CELLAR - 1.4, 7.4, COLOR.amber, 9, 9, { floorY: L });
  for (const x of [4.4, 16.4]) {
    box(k, x, CELLAR - 0.04, 9.2, 0.26, 0.06, 5, 'light_panel', overhead);
    k.light(x, CELLAR - 0.24, 9.6, COLOR.warm, 7, 8, { floorY: L });
  }
}

export function build(k) {
  const placer = createPlacer(k);
  shell(k);
  crypt(k);
  archive(k);
  rooms(k, placer);
  life(k, { put, framed, pilaster, L, HIGH, LOW });
}

function view(name, x, y, z, tx, ty, tz, timeS = 8, fov = 75) {
  const deg = 180 / PI;
  return {
    name,
    x,
    z,
    floorY: y,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - y - 1.65, Math.hypot(tx - x, tz - z)) * deg,
    timeS,
    fov,
  };
}
export const shots = [
  view('sluza', 0, 0, 28, 0, 2, 18),
  view('archiwum', 3, 0, 18.6, -4, 2, 4),
  view('krypta-z-galerii', 5, 0, 0.4, 0, -2, -12),
  view('krypta-dol', 10, L, -15.6, 0, -2, -6),
  view('depozyt', 4, L, 5, 12, L + 1.2, 14),
];
