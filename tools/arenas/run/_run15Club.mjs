// Klub PULS (run15): bryła, wyposażenie, oprawa i kadry kontrolne.
// Północ = −Z (wyjście), południe = +Z (wejście). Obwiednia X −20…20, Z −26…26.
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const overhead = { ceiling: true, walkable: false };
const solidHidden = { visible: false, walkable: false };

export const HALL_H = 9;
export const LOW_H = 4.2;
export const FLOOR = R(-9, 9, -7, 9); // parkiet
export const STAGE = R(-7, 7, -16, -11); // scena DJ-a
export const STAGE_Y = 1.1;
export const VIP_Y = 0.45;
export const CO2 = [
  [-9.6, -7.6],
  [9.6, -7.6],
  [-9.6, 9.6],
  [9.6, 9.6],
];
export const VIP_ROOMS = [
  { id: 'VIP 1', z0: -14, z1: -6 },
  { id: 'VIP 2', z0: -5, z1: 3 },
  { id: 'VIP 3', z0: 4, z1: 12 },
];

/** Kolider bez widoku pod dekorację (GLB). */
function hit(k, x, y, z, w, h, d) {
  box(k, x, y + h / 2, z, w, h, d, 'metal', solidHidden);
}

function cocktailTable(k, x, y, z) {
  k.deco('dc_cocktail_table', x, y, z);
  hit(k, x, y, z, 0.54, 0.04, 0.54);
  hit(k, x, y + 0.04, z, 0.1, 1.02, 0.1);
  hit(k, x, y + 1.06, z, 0.76, 0.04, 0.76);
}

export function shell(k) {
  // Posadzki: foyer (dywan), sala (granit), zaplecze (guma), parkiet podniesiony o 6 cm.
  deck(k, R(-20, 20, 17, 26), 0, 'dc_foyer_carpet', 0.45);
  deck(k, R(-20, 20, -16, 17), 0, 'off_polished_granite', 0.45);
  deck(k, R(-20, 20, -19.5, -16), 0, 'dc_service_floor', 0.45);
  deck(k, R(-10, 20, -26, -19.5), 0, 'dc_service_floor', 0.45);
  deck(k, R(-20, -10, -26, -19.5), 0, 'tiles_wall', 0.45);
  deck(k, FLOOR, 0.06, 'dc_dancefloor_tile', 0.1);
  // Rama parkietu: stalowa listwa i fioletowa linia świetlna.
  for (const [x, z, w, d] of [
    [0, FLOOR.minZ, 18.2, 0.1],
    [0, FLOOR.maxZ, 18.2, 0.1],
    [FLOOR.minX, 1, 0.1, 16.2],
    [FLOOR.maxX, 1, 0.1, 16.2],
  ]) {
    box(k, x, 0.03, z, w, 0.06, d, 'trim', { walkable: true });
    box(k, x, 0.0625, z, w * 0.98, 0.002, d * 0.6, 'neon_violet', {
      walkable: true,
    });
  }

  // Ściany zewnętrzne: drzwi wejścia (Z=26) i wyjścia (Z=−26) w osi X=0.
  const door = [[-2.2, 2.2, 0, 3.4]];
  segmentedWall(
    k,
    'x',
    26.3,
    -20.6,
    20.6,
    0,
    LOW_H + 0.4,
    'dc_foyer_wall',
    door,
    0.6,
  );
  segmentedWall(
    k,
    'x',
    -26.3,
    -20.6,
    20.6,
    0,
    LOW_H + 0.4,
    'dc_backstage_wall',
    door,
    0.6,
  );
  for (const s of [-1, 1]) {
    // Sala: pełna wysokość, panele akustyczne.
    segmentedWall(
      k,
      'z',
      s * 20.3,
      -16,
      17,
      0,
      HALL_H + 0.4,
      'dc_hall_wall',
      [],
      0.6,
    );
    segmentedWall(
      k,
      'z',
      s * 20.3,
      17,
      26.6,
      0,
      LOW_H + 0.4,
      'dc_foyer_wall',
      [],
      0.6,
    );
    segmentedWall(
      k,
      'z',
      s * 20.3,
      -26.6,
      -16,
      0,
      LOW_H + 0.4,
      'dc_backstage_wall',
      [],
      0.6,
    );
  }
  // Przegroda foyer / sala: dwa przejścia po 8 m, nad nimi pełna ściana do stropu sali.
  segmentedWall(
    k,
    'x',
    17.2,
    -20,
    20,
    0,
    HALL_H,
    'dc_foyer_wall',
    [
      [-12, -4, 0, 3.6],
      [4, 12, 0, 3.6],
    ],
    0.4,
  );
  // Przegroda sala / zaplecze za sceną: boczne przejścia przy ścianach.
  segmentedWall(
    k,
    'x',
    -16.2,
    -20,
    20,
    0,
    HALL_H,
    'dc_hall_wall',
    [
      [-17.5, -12, 0, 3.6],
      [12, 17.5, 0, 3.6],
    ],
    0.4,
  );

  // Stropy: sala 9 m, foyer i zaplecze 4,2 m.
  box(k, 0, HALL_H + 0.2, 0.5, 40.6, 0.4, 33.4, 'dc_ceiling', overhead);
  box(k, 0, LOW_H + 0.2, 21.7, 40.6, 0.4, 9.2, 'dc_ceiling', overhead);
  box(k, 0, LOW_H + 0.2, -21.2, 40.6, 0.4, 10.2, 'dc_ceiling', overhead);
  // Żebra sufitu sali i pasy światła.
  for (const z of [-12, -4, 4, 12])
    box(k, 0, HALL_H - 0.25, z, 40, 0.5, 0.3, 'container_graphite', overhead);
  for (const x of [-15, 15])
    box(k, x, HALL_H - 0.06, 0.5, 0.18, 0.06, 32, 'neon_violet', overhead);

  // Pionowe listwy neonowe na ścianach sali (rytm 4 m), poza ścianą baru.
  for (const s of [-1, 1])
    for (let z = -13; z <= 15; z += 4) {
      if (s < 0 && z > -10 && z < 10) continue;
      if (s > 0 && z > -15 && z < 13) continue;
      box(
        k,
        s * 19.98,
        4.5,
        z,
        0.04,
        7,
        0.06,
        z % 8 === 3 ? 'neon_blue' : 'neon_violet',
        { walkable: false },
      );
    }
  for (const x of [-16, -12, 12, 16])
    box(k, x, 4.5, 16.98, 0.06, 7, 0.04, 'neon_violet', { walkable: false });
  k.rainShelters.push({ position: vec(0, 5, 0), size: vec(42, 10, 54) });
}

function danceFloor(k) {
  // Kratownica świateł nad parkietem.
  const ty = 7.6;
  for (const [x, z, w, d] of [
    [0, FLOOR.minZ + 0.5, 17.4, 0.35],
    [0, FLOOR.maxZ - 0.5, 17.4, 0.35],
    [FLOOR.minX + 0.5, 1, 0.35, 15.4],
    [FLOOR.maxX - 0.5, 1, 0.35, 15.4],
  ])
    box(k, x, ty, z, w, 0.35, d, 'metal', overhead);
  for (const x of [FLOOR.minX + 0.5, FLOOR.maxX - 0.5])
    for (const z of [FLOOR.minZ + 0.5, FLOOR.maxZ - 0.5])
      box(
        k,
        x,
        (ty + HALL_H) / 2,
        z,
        0.08,
        HALL_H - ty,
        0.08,
        'trim',
        overhead,
      );
  // Ruchome głowy wzdłuż kratownicy, skierowane do środka.
  for (let x = -6; x <= 6; x += 3)
    for (const [z, yaw] of [
      [FLOOR.minZ + 0.5, 0],
      [FLOOR.maxZ - 0.5, Math.PI],
    ])
      k.deco('dc_moving_head', x, ty - 0.18, z, yaw);
  for (const z of [-3, 1, 5])
    for (const [x, yaw] of [
      [FLOOR.minX + 0.5, Q],
      [FLOOR.maxX - 0.5, -Q],
    ])
      k.deco('dc_moving_head', x, ty - 0.18, z, yaw);
  // Kula wisi na wciągarce: opuszcza ją mechanizm `mirror-ball` (run15.mjs).
  box(k, 0, HALL_H - 0.2, 1, 1.2, 0.4, 0.8, 'container_graphite', overhead);
  box(k, 0, HALL_H - 0.42, 1, 0.7, 0.05, 0.86, 'neon_amber', overhead);
  k.light(0, 3.1, 1, COLOR.warm, 46, 13, {
    floorY: 0.06,
    groundGlow: false,
    priority: 2,
  });

  // Reflektory obrotowe na narożnikach kratownicy.
  for (const [x, z, yaw, period] of [
    [-8.4, -6.4, 0.75, 9],
    [8.4, -6.4, -0.75, 11],
    [-8.4, 8.4, 2.4, 10],
    [8.4, 8.4, -2.4, 12],
  ])
    k.setPieces.push({
      kind: 'searchlight',
      position: vec(x, ty - 0.4, z),
      yaw,
      sweepRad: 0.85,
      tiltRad: 0.95,
      periodS: period,
    });
  // Snopy światła nad parkietem.
  for (const x of [-4.5, 4.5])
    k.setPieces.push({
      kind: 'lightShaft',
      position: vec(x, 3.8, 1),
      size: vec(1.4, 7.4, 1.4),
      color: COLOR.blue,
      intensity: 0.5,
    });

  // Podświetlane płyty parkietu: deterministyczny wzór (bez Rng), ok. 40% płyt świeci.
  const glow = ['neon_violet', 'neon_blue', 'neon_violet', 'neon_amber'];
  for (let x = FLOOR.minX + 0.5; x < FLOOR.maxX; x += 1)
    for (let z = FLOOR.minZ + 0.5; z < FLOOR.maxZ; z += 1) {
      const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      const ring = Math.abs(Math.hypot(x, z - 1) - 4.5) < 0.6;
      if (h > 0.62 || ring)
        box(
          k,
          x,
          0.062,
          z,
          0.84,
          0.004,
          0.84,
          ring ? 'neon_violet' : glow[Math.floor(h * 97) % 4],
          {
            walkable: true,
          },
        );
    }
  // Pulsujące światła spod parkietu (kolory i okresy przesunięte).
  const palette = [COLOR.violet, COLOR.blue, COLOR.amber, COLOR.green];
  let i = 0;
  for (const x of [-6, 0, 6])
    for (const z of [-3.5, 1, 5.5]) {
      k.light(x, 0.5, z, palette[i % 4], 9, 5, {
        floorY: 0.06,
        groundGlow: true,
        flicker: {
          pattern: 'pulse',
          strength: 0.7,
          periodS: 0.47 * (1 + (i % 3)),
        },
      });
      i++;
    }
  // Barwne plamy z kratownicy.
  // Brzegi sali: po parze przy ścianie foyer i przy scenie, każda działa tylko w swojej połowie.
  for (const [x, z, c, z0, z1] of [
    [-8, 12.6, COLOR.blue, 2, 17],
    [8, 12.6, COLOR.violet, 2, 17],
    [-11, -6.5, COLOR.violet, -16, 3],
    [11, -6.5, COLOR.blue, -16, 3],
  ])
    k.light(x, 4.2, z, c, 46, 12, {
      groundGlow: false,
      priority: 2.5,
      visibleFrom: { x0: -20, x1: 20, z0, z1 },
    });
  for (const [x, z, c] of [
    [-6.5, -4.5, COLOR.violet],
    [6.5, 6.5, COLOR.blue],
  ])
    k.light(x, 4.6, z, c, 60, 14, {
      floorY: 0.06,
      groundGlow: true,
      priority: 1,
    });

  // Podesty go-go: osłona do pasa na środku parkietu.
  for (const x of [-4.2, 4.2]) {
    box(k, x, 0.06 + 0.45, 1, 1.8, 0.9, 1.8, 'dc_black_lacquer');
    box(k, x, 0.06 + 0.92, 1, 1.86, 0.04, 1.86, 'trim', { walkable: false });
    for (const [dx, dz, w, d] of [
      [0, -0.91, 1.8, 0.02],
      [0, 0.91, 1.8, 0.02],
      [-0.91, 0, 0.02, 1.8],
      [0.91, 0, 0.02, 1.8],
    ])
      box(k, x + dx, 0.06 + 0.2, 1 + dz, w, 0.04, d, 'neon_amber', {
        walkable: false,
      });
  }
  // Hologramy tancerek na podestach, widoczne z obu stron sali.
  for (const x of [-4.2, 4.2]) {
    const tint = x < 0 ? COLOR.violet : COLOR.blue;
    k.deco('dc_go_frame', x, 1.0, 1);
    k.holo('dc_holo_dancer', x, 2.15, 1.03, 1.05, 2.1, 0, tint);
    k.holo('dc_holo_dancer', x, 2.15, 0.97, 1.05, 2.1, Math.PI, tint);
  }
  // Działa CO2 w narożnikach parkietu.
  for (const [x, z] of CO2) {
    k.deco('dc_co2_cannon', x, 0, z, Math.atan2(-x, 1 - z));
    hit(k, x, 0, z, 0.5, 0.95, 0.5);
  }
  // Lustrzane kolumny wokół parkietu: pełna osłona.
  for (const x of [-10.8, 10.8])
    for (const z of [-4.5, 6.5]) {
      box(k, x, HALL_H / 2, z, 1.2, HALL_H, 1.2, 'dc_mirror_tiles');
      box(k, x, 0.15, z, 1.32, 0.3, 1.32, 'trim', { walkable: false });
    }
  // Wysokie stoliki koktajlowe przy krawędzi parkietu.
  for (const [x, z] of [
    [-11.2, 1],
    [11.2, 1],
    [-6.5, 11.5],
    [0, 12.5],
    [6.5, 11.5],
    [-12.6, 12.8],
  ]) {
    cocktailTable(k, x, 0, z);
  }
}

function stage(k) {
  const { minX, maxX, minZ, maxZ } = STAGE;
  deck(k, STAGE, STAGE_Y, 'dc_black_lacquer', STAGE_Y);
  box(
    k,
    0,
    STAGE_Y + 0.005,
    (minZ + maxZ) / 2,
    maxX - minX - 0.2,
    0.02,
    maxZ - minZ - 0.2,
    'steel_grating',
    {
      walkable: true,
    },
  );
  box(k, 0, 0.55, maxZ + 0.02, maxX - minX, 0.05, 0.04, 'neon_violet', {
    walkable: false,
  });
  box(k, 0, 0.25, maxZ + 0.02, maxX - minX, 0.03, 0.04, 'neon_blue', {
    walkable: false,
  });
  // Schody boczne (rampy) na scenę.
  for (const s of [-1, 1])
    k.ramp(
      vec(s * 9.8, 0, -12.6),
      vec(s * 7, STAGE_Y, -12.6),
      2.2,
      'tread_plate',
    );
  // Konsola DJ-a i głośniki.
  k.deco('dc_dj_front', 0, STAGE_Y, -11.95);
  hit(k, 0, STAGE_Y, -11.7, 3.6, 1.15, 0.5);
  k.deco('dc_dj_console', 0, STAGE_Y, -12.4);
  hit(k, 0, STAGE_Y, -12.4, 2.6, 1.05, 0.9);
  for (const s of [-1, 1]) {
    k.deco('dc_speaker', s * 6.2, STAGE_Y, -15.2);
    hit(k, s * 6.2, STAGE_Y, -15.2, 1.1, 2.4, 0.9);
    k.deco('dc_speaker', s * 11.4, 0, -15.1);
    hit(k, s * 11.4, 0, -15.1, 1.1, 2.4, 0.9);
    k.deco('dc_speaker', s * 11.4, 2.4, -15.1);
    k.deco('dc_line_array', s * 8.4, 7.9, -10.2, -s * 0.25);
  }
  k.deco('dc_dj_arch', 0, STAGE_Y, -15.98);
  hit(k, 0, STAGE_Y, -15.93, 5.1, 4.4, 0.1);
  for (const side of [-1, 1])
    for (const [x, depth] of [[2.85, 0.26], [3.5, 0.43], [4.15, 0.6], [4.8, 0.77]])
      hit(k, side * x, STAGE_Y, -15.98 + depth / 2, 0.65, 3.4, depth);
  k.neon(
    'dc_sign_club',
    0,
    STAGE_Y + 2.1,
    -15.72,
    4.2,
    2.1,
    0,
    COLOR.warm,
    0.05,
  );
  for (const s of [-1, 1])
    k.decals.push({
      texture: 'dc_screen_dj',
      textureFolder: 'screens',
      surface: 'wall',
      position: vec(s * 8.65, 4.6, -15.97),
      yaw: 0,
      size: { w: 4.4, h: 2.2 },
      opacity: 1,
    });
  k.light(0, 4.4, -12.6, COLOR.warm, 40, 11, { floorY: STAGE_Y, priority: 1 });
}

function bar(k) {
  // Lada wyspowa przy zachodniej ścianie, przejścia obsługi na obu końcach.
  const x0 = -15.4,
    x1 = -14.1,
    z0 = -9,
    z1 = 10;
  box(
    k,
    (x0 + x1) / 2 + 0.1,
    0.55,
    (z0 + z1) / 2,
    1.0,
    1.1,
    z1 - z0,
    'dc_black_lacquer',
  );
  box(
    k,
    (x0 + x1) / 2,
    1.14,
    (z0 + z1) / 2,
    x1 - x0,
    0.08,
    z1 - z0 + 0.2,
    'res_nero_marble',
    {
      walkable: false,
    },
  );
  box(k, x1 + 0.02, 0.12, (z0 + z1) / 2, 0.03, 0.04, z1 - z0, 'neon_amber', {
    walkable: false,
  });
  box(k, x1 + 0.03, 1.09, (z0 + z1) / 2, 0.02, 0.02, z1 - z0, 'neon_violet', {
    walkable: false,
  });
  // Regały z butelkami na ścianie za barem.
  for (const z of [-6.5, -2.2, 2.1, 6.4]) {
    k.deco('dc_back_bar', -19.74, 0, z, Q);
    hit(k, -19.74, 0, z, 0.5, 3.3, 4);
  }
  for (const z of [-4.35, 4.25])
    k.decals.push({
      texture: 'dc_screen_drinks',
      textureFolder: 'screens',
      surface: 'wall',
      position: vec(-19.96, 5, z),
      yaw: Q,
      size: { w: 1.7, h: 3.4 },
      opacity: 1,
    });
  k.neon('dc_sign_bar', -19.94, 4.8, 0, 6.4, 3.2, Q, COLOR.blue, 0.06);
  // Hokery po stronie sali.
  for (let z = z0 + 0.8; z < z1 - 0.3; z += 1.35)
    k.deco('dc_bar_stool', -13.45, 0, z);
  // Planety Orbity nad ladą i sprzęt barmana na blacie.
  for (const z of [-6.5, 0.5, 7.5]) {
    k.deco('dc_orbit_lamp', -14.75, 3, z, z * 0.4);
    box(k, -14.75, 8.75, z, 0.24, 0.5, 0.24, 'trim', overhead);
    k.light(-15.4, 3, z, COLOR.warm, 34, 9, {
      floorY: 0,
      groundGlow: true,
      ...(z === 0.5 ? { priority: 1 } : {}),
    });
  }
  for (const z of [-7.4, -2.4, 1.2, 6.2])
    k.deco('dc_bar_clutter', -14.8, 1.18, z, z % 2 ? Q : -Q);
}

function vip(k) {
  // Podest VIP z dywanem, szklana ściana z drzwiami do każdej loży.
  deck(k, R(13.2, 20, -14, 12), VIP_Y, 'res_plush_carpet', VIP_Y);
  const glassX = 13.2;
  const roomH = 3.6;
  for (const { z0, z1 } of VIP_ROOMS) {
    const mid = (z0 + z1) / 2;
    k.ramp(vec(11.2, 0, mid), vec(glassX, VIP_Y, mid), 2, 'res_plush_carpet');
    for (const [a, b] of [
      [z0, mid - 1.1],
      [mid + 1.1, z1],
    ]) {
      box(
        k,
        glassX,
        VIP_Y + roomH / 2,
        (a + b) / 2,
        0.12,
        roomH,
        b - a,
        'glass_clear',
        {
          walkable: false,
        },
      );
      box(
        k,
        glassX - 0.08,
        VIP_Y + 0.06,
        (a + b) / 2,
        0.02,
        0.03,
        b - a,
        'neon_violet',
        {
          walkable: false,
        },
      );
    }
    for (const z of [z0, mid - 1.1, mid + 1.1, z1])
      box(
        k,
        glassX,
        VIP_Y + roomH / 2,
        z,
        0.2,
        roomH,
        0.16,
        'dc_black_lacquer',
        { walkable: false },
      );
    box(
      k,
      glassX,
      VIP_Y + roomH + 0.1,
      mid,
      0.3,
      0.2,
      z1 - z0,
      'dc_black_lacquer',
      { walkable: false },
    );
    // Tylna ściana z pikowanym aksamitem.
    box(
      k,
      19.85,
      VIP_Y + roomH / 2,
      mid,
      0.3,
      roomH,
      z1 - z0,
      'dc_velvet_upholstery',
      { walkable: false },
    );
    // Oprawa pikowanej ściany: mosiężne pilastry, listwa i ciepła linia światła nad kanapą.
    for (const dz of [-3.7, -1.85, 1.85, 3.7])
      box(
        k,
        19.67,
        VIP_Y + roomH / 2,
        mid + dz,
        0.06,
        roomH,
        0.09,
        'vlt_brass',
        {
          walkable: false,
        },
      );
    for (const [h, mat] of [
      [1.32, 'vlt_brass'],
      [2.95, 'vlt_brass'],
      [2.88, 'neon_amber'],
    ])
      box(k, 19.67, VIP_Y + h, mid, 0.05, 0.05, 7.6, mat, { walkable: false });
    cocktailTable(k, 14.4, VIP_Y, mid - 2.9);
    // Strop loży z fioletową linią.
    box(
      k,
      16.6,
      VIP_Y + roomH + 0.15,
      mid,
      7,
      0.3,
      z1 - z0,
      'dc_black_lacquer',
      overhead,
    );
    box(
      k,
      16.6,
      VIP_Y + roomH - 0.03,
      mid,
      6,
      0.04,
      0.06,
      'neon_violet',
      overhead,
    );
    // Kanapa U (otwarta do szyby) i stolik.
    k.deco('dc_sofa_u', 18.3, VIP_Y, mid, -Q);
    hit(k, 19.15, VIP_Y, mid, 0.7, 0.48, 3.2);
    hit(k, 19.42, VIP_Y + 0.48, mid, 0.16, 0.48, 3.2);
    for (const side of [-1, 1]) {
      hit(k, 17.95, VIP_Y, mid + side * 1.25, 1.7, 0.48, 0.7);
      hit(k, 18.1, VIP_Y + 0.48, mid + side * 1.52, 2, 0.45, 0.16);
    }
    k.deco('dc_lounge_table', 16.6, VIP_Y, mid - 1.25, Q);
    hit(k, 16.6, VIP_Y, mid - 1.25, 0.72, 0.43, 1.3);
    k.deco('dc_vip_lamp', 16.6, VIP_Y + roomH, mid);
    k.deco('dc_champagne', 16.6, VIP_Y + 0.425, mid - 1.57, Q);
    // Liny przy wejściu.
    for (const s of [-1, 1])
      k.deco('dc_velvet_rope', 11.6, 0, mid + s * 1.9, Q);
  }
  // Ściany działowe lóż.
  for (const z of [-14, -5.5, 3.5, 12])
    box(k, 16.6, VIP_Y + 1.8, z, 6.8, 3.6, 0.3, 'dc_black_lacquer', {
      walkable: false,
    });
  // Ściana nad lożami do stropu sali.
  box(
    k,
    glassX,
    (VIP_Y + 3.9 + HALL_H) / 2,
    -1,
    0.3,
    HALL_H - VIP_Y - 3.9,
    26.4,
    'dc_black_lacquer',
    {
      walkable: false,
    },
  );
  k.neon(
    'dc_sign_vip',
    glassX - 0.18,
    5.6,
    -1,
    4.6,
    2.3,
    -Q,
    COLOR.amber,
    0.04,
  );
  // Fala dźwiękowa na ścianie nad lożami, po obu stronach szyldu.
  for (const z of [-9, 7])
    k.deco('dc_sound_wave', glassX - 0.17, 4.95, z, -Q, 1.4);
  // Loże mają własny charakter: ogród, akwaria i obrazy.
  for (const [x, z, yaw] of [
    [19, -13.2, 0],
    [14.2, 11.2, 0],
  ]) {
    k.deco('blk_plant', x, VIP_Y, z, yaw, 1.5);
    hit(k, x, VIP_Y, z, 0.7, 1.5, 0.7);
  }
  k.deco('dc_aquarium', 15.4, VIP_Y, -5.08, 0);
  hit(k, 15.4, VIP_Y, -5.08, 3.2, 1.75, 0.5);
  k.deco('dc_sound_wave', 16.4, VIP_Y + 0.7, 11.85, Math.PI);
  k.deco('dc_sound_wave', 16.4, VIP_Y + 0.7, -13.85, 0);
  k.deco('res_wall_art_triptych', 16.4, VIP_Y + 1.1, 3.74, 0);
  k.deco('res_wall_art_triptych', 16.4, VIP_Y + 1.1, -5.74, Math.PI);
  // Loża środkowa: prywatny bar naprzeciw akwarium.
  k.deco('dc_back_bar', 16.6, VIP_Y, 3.09, Math.PI);
  hit(k, 16.6, VIP_Y, 3.09, 4, 3.3, 0.52);
  box(k, 15.65, VIP_Y + 0.52, 2.46, 2.2, 1.04, 0.5, 'dc_black_lacquer');
  box(k, 15.65, VIP_Y + 1.07, 2.46, 2.4, 0.06, 0.66, 'res_nero_marble', {
    walkable: false,
  });
  box(k, 15.65, VIP_Y + 0.12, 2.2, 2.2, 0.04, 0.02, 'neon_amber', {
    walkable: false,
  });
  k.deco('dc_bar_clutter', 15.55, VIP_Y + 1.1, 2.46);
  for (const x of [15.2, 16.1]) k.deco('dc_bar_stool', x, VIP_Y, 1.83);
  k.light(16.2, VIP_Y + 2.3, 1.5, COLOR.warm, 13, 5.5, {
    floorY: VIP_Y,
    groundGlow: false,
    visibleFrom: { x0: 8, x1: 20, z0: -7, z1: 5 },
  });
  // Światła lóż: ciepłe w 1 i 3, fioletowe w 2.
  for (const [{ z0, z1 }, c] of VIP_ROOMS.map((r, i) => [
    r,
    i === 1 ? COLOR.violet : COLOR.warm,
  ]))
    k.light(16, VIP_Y + 2.1, (z0 + z1) / 2, c, 30, 8, {
      floorY: VIP_Y,
      groundGlow: true,
    });
}

function foyer(k) {
  // Szatnia (wschód): lada i wieszaki.
  box(k, 13.6, 0.55, 21.6, 0.9, 1.1, 6, 'dc_black_lacquer');
  box(k, 13.6, 1.13, 21.6, 1.1, 0.06, 6.2, 'res_nero_marble', {
    walkable: false,
  });
  box(k, 13.13, 0.12, 21.6, 0.02, 0.04, 6, 'neon_amber', { walkable: false });
  for (const z of [19.4, 22.8]) {
    k.deco('dc_cloak_rack', 19.62, 0, z, -Q);
    hit(k, 19.62, 0, z, 0.64, 2.5, 3.26);
  }
  // Tunel wejścia: trzy świecące żebra.
  for (const z of [25.4, 24, 22.6]) {
    k.deco('dc_portal_rib', 0, 0, z);
    for (const s of [-1, 1]) hit(k, s * 2.95, 0, z, 0.5, 3.9, 0.34);
    hit(k, 0, 3.65, z, 4.4, 0.3, 0.34);
  }
  // Kolejka między słupkami z liną, pulpit selekcjonera.
  for (const s of [-1, 1])
    k.deco('dc_velvet_rope', s * 3, 0, 21.2, Q);
  box(k, -4.4, 0.6, 21.5, 0.7, 1.2, 0.55, 'dc_black_lacquer');
  box(k, -4.4, 1.22, 21.5, 0.8, 0.04, 0.65, 'trim', { walkable: false });
  // Ławki wzdłuż zachodniej ściany.
  for (const z of [19.5, 23.5]) {
    box(k, -19.2, 0.25, z, 1.2, 0.5, 2.8, 'dc_black_lacquer');
    box(k, -19.2, 0.53, z, 1.1, 0.06, 2.7, 'dc_velvet_upholstery', {
      walkable: false,
    });
  }
  // Lamperia z orzecha i mosiądzu na ścianach foyer.
  for (const [x, z, w, d] of [
    [-16, 17.43, 8, 0.05],
    [16, 17.43, 8, 0.05],
    [-11.1, 25.97, 17.8, 0.05],
    [11.1, 25.97, 17.8, 0.05],
    [-19.97, 21.7, 0.05, 8.6],
  ]) {
    box(k, x, 0.45, z, w, 0.9, d, 'off_wood_slat_wall', { walkable: false });
    box(k, x, 0.91, z, w + 0.02, 0.03, d + 0.02, 'vlt_brass', {
      walkable: false,
    });
  }
  for (const x of [-16, 16]) k.deco('dc_sound_wave', x, 1, 17.41, 0);
  k.holo('dc_holo_dancer', -19.85, 2.25, 21.5, 1.7, 3.4, Q, COLOR.violet);
  // Neon PULS nad przejściem na salę, widoczny ze startu.
  k.neon('dc_sign_club', 0, 2.2, 17.68, 4.6, 2.3, 0, COLOR.warm, 0.03);
  for (const s of [-1, 1]) {
    k.deco('dc_sound_wave', s * 2, 0.9, 17.4, 0);
    k.deco('dc_sound_wave', s * 14.5, 1, 25.98, Math.PI);
  }
  for (const z of [19.1, 23.9]) k.deco('dc_sound_wave', -19.98, 1, z, Q);
  for (const [x, tex] of [
    [-8, 'dc_poster_event'],
    [8, 'dc_poster_rules'],
  ])
    k.decals.push({
      texture: tex,
      textureFolder: 'posters',
      surface: 'wall',
      position: vec(x, 1.8, 25.97),
      yaw: Math.PI,
      size: { w: 1.6, h: 1.6 },
      opacity: 1,
    });
  for (const x of [-12, 0, 12])
    k.light(x, 2.9, 21, COLOR.warm, 30, 11, {
      floorY: 0,
      groundGlow: false,
      priority: 1,
    });
  for (const s of [-1, 1]) {
    box(k, s * 19.98, 3.3, 21.7, 0.04, 0.05, 8.6, 'neon_violet', {
      walkable: false,
    });
    box(k, s * 19.98, 0.12, 21.7, 0.04, 0.04, 8.6, 'neon_amber', {
      walkable: false,
    });
  }
  for (const x of [-9, 9])
    box(k, x, 2.1, 17.42, 0.05, 3.2, 0.04, 'neon_violet', { walkable: false });
  for (const x of [-8, 8])
    box(k, x, LOW_H - 0.04, 21.5, 6, 0.06, 0.22, 'light_panel', overhead);
  box(k, 0, LOW_H - 0.04, 18.3, 30, 0.05, 0.08, 'neon_violet', overhead);
}

function backstage(k) {
  // WC (zachód) z drzwiami od korytarza.
  const wc = R(-20, -10, -26, -19.5);
  segmentedWall(
    k,
    'x',
    wc.maxZ,
    wc.minX,
    wc.maxX,
    0,
    LOW_H,
    'plaster',
    [[-16.5, -14.5, 0, 2.6]],
    0.3,
  );
  segmentedWall(
    k,
    'z',
    wc.maxX,
    wc.minZ,
    wc.maxZ,
    0,
    LOW_H,
    'plaster',
    [],
    0.3,
  );
  for (const x of [-18.5, -15.7, -12.9]) {
    k.deco('met_toilet_stalls', x, 0, -25.25);
    hit(k, x, 0, -25.25, 2.6, 2.1, 1.4);
  }
  for (const z of [-22.6, -20.75]) {
    k.deco('met_washbasins', -19.7, 0, z, Q);
    hit(k, -19.7, 0, z, 0.55, 0.95, 1.8);
  }
  k.deco('dc_mirror_row', -12.2, 0.95, -19.67, Math.PI);
  box(k, -12.2, 0.9, -19.85, 3.4, 0.08, 0.36, 'res_nero_marble', {
    walkable: false,
  });
  k.neon('dc_sign_wc', -18.15, 2.45, -19.32, 2.4, 1.2, 0, COLOR.warm, 0.1);
  k.light(-15, 2.8, -22.2, COLOR.warm, 26, 9, {
    floorY: 0,
    flicker: { pattern: 'buzz', strength: 0.25 },
  });

  // Magazyn personelu (wschód): skrzynie jako osłony.
  const store = R(10, 20, -26, -19.5);
  segmentedWall(
    k,
    'x',
    store.maxZ,
    store.minX,
    store.maxX,
    0,
    LOW_H,
    'plaster',
    [[13, 16, 0, 2.8]],
    0.3,
  );
  segmentedWall(
    k,
    'z',
    store.minX,
    store.minZ,
    store.maxZ,
    0,
    LOW_H,
    'plaster',
    [],
    0.3,
  );
  k.neon('dc_sign_staff', 14.5, 3.25, -19.32, 3.4, 1.0, 0, COLOR.amber, 0.08);
  for (const [x, z, q] of [
    [12.2, -24.4, 0],
    [18.4, -24.6, 1],
    [17.8, -21.2, 0],
  ])
    k.prop('city_crates', x, z, { quarter: q });
  k.deco('kz_barrel_rack', 19.4, 0, -22.9, -Q);
  hit(k, 19.4, 0, -22.9, 1.08, 1.65, 2.4);
  k.deco('brk_uniform_shelf', 11.6, 0, -19.95, Math.PI);
  hit(k, 11.6, 0, -19.95, 2.4, 2.1, 0.58);
  // Zaplecze baru i sprzętu: zapasy i kartony pod ścianą, warsztat techniczny, zapas nagłośnienia.
  k.deco('trm_parcel_shelf_b', 15.1, 0, -25.64);
  hit(k, 15.1, 0, -25.64, 2.42, 2.2, 0.6);
  k.deco('trm_parcel_shelf', 10.48, 0, -22, Q);
  hit(k, 10.48, 0, -22, 0.6, 2.2, 2.42);
  k.deco('kz_tool_wall', 18.87, 1.35, -19.89, Math.PI, 0.62);
  k.deco('brk_fridge', 17.05, 0, -20.1, Math.PI);
  hit(k, 17.05, 0, -20.1, 1.4, 2.1, 0.86);
  k.deco('dc_speaker', 10.75, 0, -25.4, 0.6);
  hit(k, 10.75, 0, -25.4, 1.2, 2.4, 1.2);
  k.deco('trm_floor_frame', 14.6, 0.004, -22.6);
  k.deco('trm_tool_cart', 14.6, 0, -22.6, 0.5);
  hit(k, 14.6, 0, -22.6, 0.8, 1.06, 0.7);
  k.deco('trm_duct', 13, LOW_H, -23.6);
  k.deco('trm_duct', 17, LOW_H, -23.6);
  for (const [x, z, w, d] of [
    [15, -25.97, 9.7, 0.05],
    [19.97, -22.75, 0.05, 6.2],
    [10.18, -22.75, 0.05, 6.2],
  ]) {
    box(k, x, 0.6, z, w, 1.2, d, 'dc_black_lacquer', { walkable: false });
    box(k, x, 1.22, z, w + 0.02, 0.05, d + 0.02, 'neon_amber', {
      walkable: false,
    });
  }
  box(k, 15, LOW_H - 0.04, -21.8, 3.6, 0.06, 0.24, 'light_panel', overhead);
  k.light(15, 2.8, -21.8, COLOR.warm, 30, 9, { floorY: 0 });

  // Korytarz do wyjścia: niskie osłony i oświetlenie.
  for (const [x, z] of [
    [-6, -21.5],
    [6, -22.5],
  ]) {
    k.deco('dc_flight_case', x, 0, z);
    hit(k, x, 0, z, 2.4, 1.2, 0.9);
  }
  for (const x of [-15, -5, 5, 15])
    box(k, x, LOW_H - 0.04, -17.8, 2.4, 0.06, 0.2, 'light_panel', overhead);
  for (const x of [-12, 0, 12])
    k.light(x, 2.9, -18, COLOR.warm, 22, 10, { floorY: 0, groundGlow: false });
  // Garderoba ekipy: szafki, plakaty tras i kable pod stropem.
  for (const [x, z, yaw] of [
    [-9.55, -21.5, Q],
    [-9.55, -23.1, Q],
    [9.55, -24.6, -Q],
  ]) {
    k.deco('brk_lockers', x, 0, z, yaw);
    hit(k, x, 0, z, 0.56, 2, 1.5);
  }
  for (const [tex, x, y, z, yaw] of [
    ['dc_poster_event', 9.84, 1.75, -21, -Q],
    ['dc_poster_rules', 9.84, 1.75, -22.8, -Q],
    ['dc_poster_event', -5, 1.75, -25.98, 0],
    ['dc_poster_event', -4, 1.75, -16.42, Math.PI],
    ['dc_poster_rules', 4, 1.75, -16.42, Math.PI],
  ])
    k.decals.push({
      texture: tex,
      textureFolder: 'posters',
      surface: 'wall',
      position: vec(x, y, z),
      yaw,
      size: { w: 1.4, h: 1.4 },
      opacity: 1,
    });
  for (const x of [-8, -4, 0, 4, 8]) k.deco('trm_duct', x, 3.35, -20.6);
  k.neon('arrow', 0, 3.75, -25.95, 1.6, 0.8, 0, COLOR.green, 0.05);
  k.light(0, 3.4, -24.8, COLOR.green, 14, 6, { floorY: 0 });
}

function eggs(k) {
  // EE-1: kreski na stoliku w loży VIP 2.
  const vip2 = (VIP_ROOMS[1].z0 + VIP_ROOMS[1].z1) / 2;
  k.decal(
    'dc_ee_counter_lines',
    16.6,
    VIP_Y + 0.428,
    vip2 - 1.05,
    0.55,
    0.55,
    0.3,
    'floor',
    1,
  );
  // EE-2: lista VIP na pulpicie selekcjonera.
  k.decal('dc_ee_vip_list', -4.4, 1.245, 21.5, 0.5, 0.5, 0.2, 'floor', 1);
  // EE-3: serwetka z numerem szafki 19 na ladzie baru.
  k.decal('dc_ee_napkin', -14.75, 1.185, 3.3, 0.32, 0.32, 1.1, 'floor', 1);
  // EE-4: zerwana opaska PULS — STREFA 0 na podłodze loży VIP 1.
  const vip1 = (VIP_ROOMS[0].z0 + VIP_ROOMS[0].z1) / 2;
  k.decal(
    'dc_ee_wristband',
    15,
    VIP_Y + 0.005,
    vip1 - 2.4,
    0.4,
    0.4,
    0.7,
    'floor',
    1,
  );
  // Ślady imprezy.
  for (const [x, z, yaw, y] of [
    [-3, -2, 0.4, 0.075],
    [5.5, 6.2, 1.9, 0.075],
    [-12.4, 7.8, 0.2, 0.015],
    [8.8, 13.5, 2.6, 0.015],
  ])
    k.decal('dc_floor_spill', x, y, z, 0.9, 0.9, yaw, 'floor', 0.9);
  for (const [x, z, yaw, y = 0.072] of [
    [-2, 4, 0],
    [3, -4.5, 1.2],
    [6.8, 1.5, 2.1],
    [-7, -5, 0.7],
    [0.5, 10.5, 1.4, 0.015],
  ])
    k.decal('dc_floor_confetti', x, y, z, 1.6, 1.6, yaw, 'floor', 0.95);
}

/** Goście klubu (cywile): tańczą na parkiecie, rozmawiają przy barze i w lożach. */
function guests(k) {
  const dancers = [
    [-6.5, -4.5],
    [-2.5, -5.2],
    [2.2, -3.4],
    [6.6, -4.4],
    [-7, 3.8],
    [-2.1, 3.6],
    [1.9, 4.4],
    [7.1, 5.2],
    [-3.8, 7.3],
    [3.6, 7.8],
    [-1, -2.4],
  ];
  dancers.forEach(([x, z], i) =>
    k.civilians.push({
      id: 'clubDancer',
      position: vec(x, 0.06, z),
      yaw: Math.atan2(-x, -z + 1) + ((i % 3) - 1) * 0.5,
    }),
  );
  for (const [x, y, z, yaw] of [
    [-12.9, 0, -5.2, -Q],
    [-12.9, 0, -3.9, -Q + 0.4],
    [-12.9, 0, 5.1, -Q],
    [-12.4, 0, 6.3, Math.PI],
    [15.4, VIP_Y, -1.8, Q],
    [15.4, VIP_Y, 9.8, Q - 0.3],
    [16.4, 0, 22.2, -Q],
  ])
    k.civilians.push({ id: 'clubPatron', position: vec(x, y, z), yaw });
}

export function furnish(k) {
  danceFloor(k);
  stage(k);
  bar(k);
  vip(k);
  foyer(k);
  backstage(k);
}

export function dress(k) {
  eggs(k);
  guests(k);
}

function view(name, x, y, z, tx, ty, tz, timeS = 12, fov = 75) {
  const deg = 180 / Math.PI;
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
  view('wejscie', 0, 0, 23, 0, 2.6, 14, 12, 80),
  view('parkiet', 0, 0, 15.5, 0, 3, -6, 12, 84),
  view('scena', 2, 0, 0, 0, 3.5, -15, 12, 78),
  view('bar', -10.5, 0, 9.5, -16, 2, -2, 12, 74),
  view('loze-vip', 6, 0, 2, 16, 2.2, -1, 12, 78),
  view('vip-srodek', 14.2, VIP_Y, -1.2, 18, 1, -1, 12, 72),
  view('z-gory-sceny', 0, STAGE_Y, -13.8, 0, 1.5, 6, 12, 84),
  view('zaplecze', 14.5, 0, -14.5, 0, 1.6, -24, 12, 80),
  view('eg-kreski', 15.2, VIP_Y, -0.9, 16.6, VIP_Y + 0.43, -2.05, 12, 55),
  view('eg-lista', -3.6, 0, 22.4, -4.4, 1.25, 21.5, 12, 55),
  view('eg-serwetka', -13.6, 0, 3.6, -14.75, 1.19, 3.3, 12, 55),
];
