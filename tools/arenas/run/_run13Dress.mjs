import { box, panel, vec } from './_run13Kit.mjs';

const shoal = (
  species,
  count,
  scale,
  speed,
  color,
  center,
  range,
  schoolSpread = 1,
  tailBeatHz = 0.7,
  tailAmplitude = 0.1,
) => ({
  species,
  count,
  scale,
  speed,
  color,
  center: vec(...center),
  range: vec(...range),
  schoolSpread,
  tailBeatHz,
  tailAmplitude,
});

export function livingTanks() {
  const tanks = [];
  for (const side of [-1, 1]) {
    tanks.push({
      id: side < 0 ? 'pelagic-west' : 'reef-east',
      seed: 1301 + side,
      position: vec(side * 22, 4.5, 24),
      size: vec(12, 9, 24),
      waterColor: '#10233c',
      sandColor: '#d2ad64',
      habitatCount: 156,
      bubbleCount: 110,
      shafts: 6,
      shoals: [
        shoal(
          'shark',
          1,
          3.0,
          0.11,
          '#658cac',
          [-side * 1.75, -1.1, 0],
          [0.4, 0.28, 7.2],
          0,
          0.85,
          0.12,
        ),
        shoal(
          'ray',
          2,
          2.35,
          0.13,
          '#42546c',
          [-side * 2.95, -0.95, 0],
          [0.55, 0.4, 8.2],
          1,
          0.65,
          0.15,
        ),
        shoal(
          'school',
          240,
          0.32,
          0.22,
          '#a8bdd0',
          [-side * 1.1, -0.2, 0],
          [3.6, 2.1, 8.8],
          0.42,
          3.8,
          0.13,
        ),
        shoal(
          'turtle',
          2,
          1.48,
          0.11,
          '#789b70',
          [-side * 2.45, -1.45, 0],
          [1.0, 0.55, 8.2],
          0.85,
          0.6,
          0.16,
        ),
        shoal(
          'reef',
          10,
          0.78,
          0.16,
          '#d2ad64',
          [-side * 2.2, -1.55, 0],
          [1.4, 0.95, 9.2],
          1,
          1.7,
          0.11,
        ),
        shoal(
          'wrasse',
          10,
          0.82,
          0.19,
          '#28634e',
          [-side * 1.8, -1.8, 0],
          [1.6, 0.85, 9.2],
          1,
          2.0,
          0.11,
        ),
        shoal(
          'angelfish',
          9,
          0.76,
          0.14,
          '#8a79ba',
          [-side * 2.6, -1.25, 0],
          [1.3, 1.05, 9.2],
          1,
          1.4,
          0.1,
        ),
        shoal(
          'butterfly',
          9,
          0.7,
          0.15,
          '#d2ad64',
          [-side * 2.9, -1.65, 0],
          [1.2, 0.9, 9.2],
          1,
          1.6,
          0.1,
        ),
      ],
    });

    tanks.push({
      id: side < 0 ? 'jelly-west' : 'migration-east',
      seed: 1330 + side,
      // Koniec wody tuż przed ścianą hali (lico z = 11,85): w toni nie widać gołej płyty.
      position: vec(side * 10, 3.3, -14.1),
      size: vec(12, 6.6, 51.8),
      waterColor: side < 0 ? '#243451' : '#163744',
      sandColor: '#42546c',
      habitatCount: 196,
      bubbleCount: 140,
      shafts: 8,
      shoals: [
        shoal(
          'jelly',
          16,
          0.92,
          0.09,
          side < 0 ? '#8a79ba' : '#d2ad64',
          [-side * 3.6, 0.15, 6],
          [1.1, 1.35, 11],
          0.85,
          0.62,
          0.12,
        ),
        shoal(
          'school',
          200,
          0.3,
          0.24,
          side < 0 ? '#a8bdd0' : '#d2ad64',
          [-side * 2.3, 0.4, -10],
          [2.2, 1.35, 13.5],
          0.45,
          3.6,
          0.13,
        ),
        // Rekin patrolujący wzdłuż szyby korytarza, czytelny z osi strzału
        shoal(
          'shark',
          1,
          2.8,
          0.1,
          '#658cac',
          [-side * 2.55, 0.15, 4],
          [0.55, 0.25, 17],
          0,
          0.85,
          0.12,
        ),
        shoal(
          'ray',
          2,
          1.95,
          0.11,
          '#42546c',
          [-side * 2.4, 0.35, -8],
          [0.9, 0.55, 14],
          0.6,
          0.65,
          0.14,
        ),
        shoal(
          'reef',
          9,
          0.72,
          0.16,
          '#d2ad64',
          [-side * 3.3, -1.15, 0],
          [1.4, 0.9, 21],
          1,
          1.6,
          0.1,
        ),
        shoal(
          'wrasse',
          9,
          0.76,
          0.18,
          '#28634e',
          [-side * 2.9, -1.35, -3],
          [1.5, 0.75, 19],
          1,
          1.9,
          0.1,
        ),
        shoal(
          'angelfish',
          8,
          0.7,
          0.13,
          '#8a79ba',
          [-side * 3.4, -1.0, 2],
          [1.3, 0.85, 20],
          1,
          1.35,
          0.1,
        ),
        shoal(
          'butterfly',
          8,
          0.66,
          0.15,
          '#fff1d6',
          [-side * 3.5, -1.25, -2],
          [1.2, 0.8, 20],
          1,
          1.55,
          0.1,
        ),
      ],
    });

    // Pionowa kolumna z meduzami wewnątrz holu
    tanks.push({
      id: side < 0 ? 'column-west' : 'column-east',
      substrate: false,
      seed: 1360 + side,
      position: vec(side * 6.2, 4.42, 19.2),
      size: vec(2.16, 6.9, 2.16),
      waterColor: side < 0 ? '#243451' : '#163744',
      sandColor: '#243451',
      habitatCount: 0,
      bubbleCount: 44,
      shafts: 2,
      shoals: [
        shoal(
          'jelly',
          10,
          0.46,
          0.12,
          side < 0 ? '#8a79ba' : '#d2ad64',
          [0, 0, 0],
          [0.44, 2.35, 0.44],
          0.95,
          0.72,
          0.12,
        ),
        shoal(
          'school',
          36,
          0.15,
          0.28,
          '#fff1d6',
          [0, 0.15, 0],
          [0.6, 2.1, 0.6],
          0.6,
          3.8,
          0.12,
        ),
      ],
    });
  }

  // Zbiornik stropowy holu: płaszczki + duża srebrzysta ławica rzucająca kaustyki na posadzkę.
  tanks.push({
    id: 'canopy',
    floorCausticsY: 0,
    substrate: false,
    seed: 1399,
    position: vec(0, 12.2, 24),
    size: vec(31.5, 6, 23.5),
    waterColor: '#163744',
    sandColor: '#243451',
    habitatCount: 0,
    bubbleCount: 55,
    shafts: 5,
    shoals: [
      shoal(
        'ray',
        3,
        2.25,
        0.09,
        '#42546c',
        [0, -0.35, 0],
        [10.2, 0.35, 7.2],
        0.65,
        0.65,
        0.15,
      ),
      shoal(
        'school',
        260,
        0.35,
        0.21,
        '#a8bdd0',
        [-1.5, -1.35, -4.2],
        [10.5, 0.75, 6.8],
        0.48,
        3.6,
        0.13,
      ),
    ],
  });

  // Zbiornik stropowy tunelu
  tanks.push({
    id: 'tunnel-canopy',
    substrate: false,
    seed: 1342,
    position: vec(0, 9.8, -14),
    size: vec(8, 6, 51.5),
    waterColor: '#10233c',
    sandColor: '#243451',
    habitatCount: 0,
    bubbleCount: 45,
    shafts: 4,
    shoals: [
      shoal(
        'ray',
        2,
        1.85,
        0.09,
        '#42546c',
        [0, -0.45, 0],
        [1.55, 0.4, 19],
        0.6,
        0.65,
        0.14,
      ),
      shoal(
        'school',
        120,
        0.26,
        0.22,
        '#d2ad64',
        [0, -0.6, 0],
        [2.8, 0.9, 21],
        0.42,
        3.5,
        0.12,
      ),
    ],
  });
  return tanks;
}

export function dress(k) {
  k.arena.roomMeta({ aquariums: livingTanks() });

  // Podwieszony szkielet płetwala pod szklanym stropem holu, na tle wody i płaszczek
  k.deco('oc_whale', 0, 8.64 - 2.88 * 1.08, 24, 0, 1.08);
  k.decals.push({
    texture: 'oc_gallery',
    position: vec(0, 0.006, 26.2),
    size: { w: 6.2, h: 6.2 },
    surface: 'floor',
    yaw: 0,
    opacity: 0.92,
  });

  // Hologramy telemetrii na pulpitach przed kolumnami meduz
  for (const x of [-6.2, 6.2]) {
    k.signs.push({
      kind: 'holo',
      texture: 'oc_telemetry',
      position: vec(x, 2.235, 20.86),
      size: { w: 2.2, h: 1.1 },
      yaw: 0,
      tint: '#fff1d6',
    });
  }

  // Tablice instytucji na pełnych ścianach
  box(k, 0, 5.75, 35.74, 6.54, 2.56, 0.12, 'metal');
  panel(k, 6, 0, 5.75, 35.56, 9.6, 2.4, 2);
  panel(k, 7, 0, 4.65, -39.72, 3.4, 1.0, 0);
  panel(k, 0, -10.4, 3.6, 12.26, 5.6, 2.1);
  panel(k, 1, 10.4, 3.6, 12.26, 5.6, 2.1);

  for (const [x, z, row] of [
    [-15.68, 20, 0],
    [15.68, 20, 1],
    [-3.68, 4, 2],
    [3.68, -12, 3],
    [-3.68, -28, 4],
    [3.68, -36, 5],
  ]) {
    box(k, x, 0.84, z, 0.22, 1.68, 1.54, 'res_nero_marble');
    panel(k, row, x - Math.sign(x) * 0.231, 1.3, z, 1.3, 0.65, x < 0 ? 1 : -1);
  }

  // Oświetlenie punktowe (8 źródeł przy oprawach): zasięgi dobrane tak, by nie dawać białych plam na szkle akwariów.
  k.light(0, 8.5, 24, '#fff1d6', 24, 15.2, { groundGlow: false, floorY: 0 });
  k.light(-7.8, 1.5, 30.3, '#fff1d6', 9, 5.5, { groundGlow: false, floorY: 0 });
  k.light(7.8, 1.5, 30.3, '#fff1d6', 9, 5.5, { groundGlow: false, floorY: 0 });
  k.light(0, 3.1, 35.0, '#ffae1a', 13, 5.4, { groundGlow: false, floorY: 0 });
  k.light(0, 6.4, 12.7, '#fff1d6', 14, 2.5, { groundGlow: false, floorY: 0 });
  k.light(-1.35, 1.36, 4.87, '#fff1d6', 11, 2.3, { groundGlow: false, floorY: 0 });
  k.light(1.6, 1.36, -9.13, '#fff1d6', 11, 2.3, { groundGlow: false, floorY: 0 });
  k.light(-1.6, 1.36, -23.13, '#fff1d6', 11, 2.3, { groundGlow: false, floorY: 0 });

  // Mural przekroju oceanu nad tablicą wycieczki.
  box(k, -10, 5.35, 35.64, 9.2, 4.7, 0.1, 'hivis');
  k.decals.push({
    texture: 'oc_mural_depth',
    position: vec(-10, 5.35, 35.58),
    size: { w: 9, h: 4.5 },
    surface: 'wall',
    yaw: Math.PI,
    opacity: 1,
  });

  // Trzy odkrycia narracyjne: odwołana wycieczka, darczyńca i niepokorny rekin nr 19.
  for (const [x,y,w] of [[-8.2,2.1,3.3],[9,3.85,2.9]])
    box(k, x, y, 35.64, w, 1.28, 0.12, 'metal');
  panel(k, 0, -8.2, 2.1, 35.459, 3.4, 1.2, 2, 'oc_secrets');
  panel(k, 1, 9.0, 3.85, 35.459, 2.8, 1.2, 2, 'oc_secrets');
  panel(k, 2, -3.179, 1.58, -36, 2.0, 0.9, 1, 'oc_secrets');
  box(k, -3.54, 1.04, -36, 0.48, 2.08, 2.24, 'res_nero_marble');
}

function view(name, x, z, tx, ty, tz, timeS = 12, fov = 90) {
  const deg = 180 / Math.PI;
  return {
    name,
    x,
    z,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - 1.65, Math.hypot(tx - x, tz - z)) * deg,
    timeS,
    fov,
  };
}

export const shots = [
  view('hol-wejscie', 0, 33, 0, 4.3, 18),
  view('korytarz', 0, 10, 0, 2.7, -26),
  view('rekin', -14.6, 30.8, -20.0, 3.35, 29.2, 12, 60),
  view('plaszczka', 14.5, 24.8, 19.55, 3.1, 26.55, 12, 60),
  view('lawica', 2.6, -28.0, 9.1, 2.65, -28.0, 12, 60),
  view('meduzy', -2.5, -12.0, -6.6, 3.1, -12.2, 12, 60),
  view('zolw', 14.6, 17.6, 18.95, 2.75, 18.85, 12, 60),
  view('drzwi', 0, 29.2, 0, 2.8, 36),
  view('hol-tunel', -0.7, 21.6, 0, 2.9, -24),
  view('eg-wycieczka', -7.5, 32.6, -7.85, 2.02, 35.56),
  view('eg-darczynca', 8.5, 32.5, 8.85, 3.78, 35.56),
  view('eg-rekin19', -0.7, -35.4, -3.28, 1.52, -36),
];
