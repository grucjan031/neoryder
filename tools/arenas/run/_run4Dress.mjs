// Oprawa wizualna biurowca: tekstury, zagro?enia, skrzynie,
// szyldy, światła i 18 punktów spawnu mapy run4 (Wieżowiec Korporacyjny Kurogane Arms — Piętra 60–62).
import { dressWalls, obstacles, wallArt } from './_mapWallKit.mjs';
import {
  COLOR,
  ROOMS,
  PI,
  Q,
  R,
  Y_ATRIUM_CEIL,
  Y_L0,
  Y_L1,
  Y_L2,
  box,
  ceilingLightPanel,
  vec,
} from './_run4Kit.mjs';

const C = COLOR;

/** Pomocnik dodający naklejkę podłogową lub ścienną z `tint`. */
function mark(
  k,
  texture,
  x,
  y,
  z,
  w,
  h,
  yaw = 0,
  tint = C.warm,
  opacity = 0.8,
  surface = 'floor',
) {
  k.decals.push({
    texture,
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    tint,
    opacity,
  });
}

/**
 * 18 punktów spawnu wrogów (§5.1 docs/maps/run4.md):
 * - 7 na Piętrze 60 (`y = 0.0 m`: R2, R3, A0),
 * - 6 na Piętrze 61 (`y = 4.8 m`: R4, R5, R6, R7),
 * - 5 na Piętrze 62 (`y = 9.6 m`: R8, R9, R10).
 */
export const SPAWNS = [
  // Piętro 60 (7)
  [-15, Y_L0, 21], // 1: R2 Openspace — południe
  [-25, Y_L0, 16], // 2: R2 Openspace — przy fasadzie W
  [-18, Y_L0, 1], // 3: R2 Openspace — północ
  [16, Y_L0, 16], // 4: R3 Korytarz Panoramowy — za ścianą lobby
  [25, Y_L0, 7], // 5: R3 Korytarz Panoramowy — przy oknie E
  [-7.7, Y_L0, -1.8], // 6: A0 Atrium — osłonięty zachodni bok
  [8, Y_L0, -2], // 7: A0 Atrium — prawa strona, przed zabudową schodów
  // Piętro 61 (6)
  [-18, Y_L1, 4], // 8: R4 Sala Konferencyjna „Aegis” — S
  [-24, Y_L1, -8], // 9: R4 Sala Konferencyjna „Aegis” — N
  [18, Y_L1, 4], // 10: R5 Sala Konferencyjna „Vanguard” — S
  [24, Y_L1, -8], // 11: R5 Sala Konferencyjna „Vanguard” — N
  [-20, Y_L1, -18], // 12: R6 Kuchnia i Strefa Socjalna „Sky Lounge”
  [16, Y_L1, -18], // 13: R7 Serwerownia Biurowa i Drukarnia
  // Piętro 62 (5)
  [-16, Y_L2, -22], // 14: R8 Szklane Gabinety Kierownictwa W
  [0, Y_L2, -20], // 15: R9 Foyer Zarządu przed windą L2
  [16, Y_L2, -22], // 16: R9 Szklane Gabinety Kierownictwa E
  [-12, Y_L2, -35], // 17: R10 Gabinet Zarządu — zachód
  [6, Y_L2, -38], // 18: R10 Gabinet Zarządu — przed exit
];

/**
 * Skrzynie zniszczalne `crate` i dynamiczne `crate_small` (do Chwytu Rezonansem).
 * Stoją wyłącznie w narożnikach i pod ścianami (poza przejściami), w ciemnym materiale container_graphite.
 */
function crates(k, p) {
  const big = [
    [29.3, Y_L0, 29.3],
    [-29.3, Y_L1, 7.3],
    [29.3, Y_L1, 7.3],
    [-23.2, Y_L2, -41.2],
  ];
  const small = [
    [29.4, Y_L1, 5.9],
    [-29.4, Y_L1, 5.9],
    [-21.8, Y_L2, -41.3],
    [23.2, Y_L2, -41.2],
  ];
  const place = (list, size, model) => {
    for (const [x, y, z] of list) {
      const half = size / 2;
      if (!p.free(x, z, y, half + 0.3)) {
        throw new Error(
          `Skrzynia ${model} (${x}, ${y}, ${z}) zajmuje przejście.`,
        );
      }
      p.reserve(R(x - half, x + half, z - half, z + half), y);
      k.arena.block({
        position: vec(x, y + half, z),
        size: vec(size, size, size),
        model,
        material: 'container_graphite',
      });
    }
  };
  place(big, 1, 'crate');
  place(small, 0.5, 'crate_small');
}

/** 4 zagrożenia środowiskowe (§5.2 docs/maps/run4.md) na Piętrach 60, 61 i 62. */
function hazards(k, p) {
  k.hazards.push(
    // 1. Bramka laserowa w R3 Korytarzu Panoramowym (y = 0.0 m)
    {
      kind: 'laser_gate',
      id: 'panorama-security-laser',
      from: vec(15.0, Y_L0 + 0.85, 14.0),
      to: vec(22.0, Y_L0 + 0.85, 14.0),
      cycle: { onS: 2.6, offS: 1.8 },
    },
    // 2. Przeciążona sekcja zasilania UPS w R7 Serwerowni Biurowej (spód na y = 4.8 m)
    {
      kind: 'electric_field',
      id: 'office-ups-overload',
      position: vec(23.5, Y_L1 + 1.0, -18.0),
      size: vec(2.8, 2.0, 3.0),
      cycle: { onS: 3.0, offS: 2.2 },
    },
    // 3. Zbiornik ciśnieniowy chłodziwa/halonu w R7 Serwerowni i Drukarni (y = 4.8 m)
    {
      kind: 'explosive_barrel',
      id: 'toner-coolant-cylinder',
      position: vec(27.5, Y_L1, -14.0),
    },
    // 4. Bramka laserowa przed sejfem w R10 Gabinecie Zarządu (y = 9.6 m)
    {
      kind: 'laser_gate',
      id: 'boardroom-vault-laser',
      from: vec(16.5, Y_L2 + 0.85, -39.0),
      to: vec(16.5, Y_L2 + 0.85, -32.0),
      cycle: { onS: 2.4, offS: 1.8 },
    },
  );
  p.reserve(R(27.0, 28.0, -14.5, -13.5), Y_L1);
  k.fx('sparks', 23.5, Y_L1 + 0.8, -18.0, 1.2);
  k.fx('sparks', 16.5, Y_L2 + 0.85, -35.5, 0.9);
}

function decals(k) {
  for (const [x, y, z, size] of [
    [0, Y_L0, 24.5, 3.0],
    [0, Y_L0, 15.7, 2.4],
    [0, Y_L0, 2.0, 2.6],
    [0, Y_L0, -7.0, 2.6],
    [0, Y_L2, -20.5, 2.6],
    [0, Y_L2, -35.0, 2.6],
  ]) {
    mark(
      k,
      'off_kurogane_floor_crest',
      x,
      y + 0.012,
      z,
      size,
      size,
      0,
      '#ffffff',
      0.92,
    );
  }

  for (const [y, z, yaw] of [
    [Y_L0, -11.35, 0],
    [Y_L1, -11.35, 0],
    [Y_L2, -16.8, PI],
  ]) {
    mark(
      k,
      'off_elevator_floor_zone',
      0,
      y + 0.012,
      z,
      2.8,
      1.4,
      yaw,
      '#ffffff',
      0.94,
    );
  }

  for (const [x, y, z, size, yaw] of [
    [-19.2, Y_L0, 16.5, 0.95, 0.3],
    [-16.8, Y_L0, 7.2, 0.95, -0.4],
    [15.5, Y_L1, -21.2, 1.05, 0.2],
    [14.2, Y_L1, -15.6, 0.95, -0.5],
    [-18.1, Y_L2, -17.3, 0.34, 0.24],
    [-20.5, Y_L2, -24.4, 0.85, 0.15],
    [18.1, Y_L2, -17.3, 0.34, -0.22],
    [20.5, Y_L2, -24.4, 0.85, -0.25],
    [-17, Y_L2, -34.1, 0.34, 0.18],
  ]) {
    mark(
      k,
      'off_scattered_contracts',
      x,
      y + 0.012,
      z,
      size,
      size,
      yaw,
      '#ffffff',
      0.94,
    );
  }

  // Ekrany analityczne i nadruki kubk?w korzystaj? z UV modeli off_desk_pod,
  // off_conf_screen_wall, off_executive_desk i off_coffee_machine.
  for (const [texture, x, y, z, w, h, yaw] of [
    ['off_kpi_poster', -10.22, Y_L0 + 2.4, 16.5, 0.9, 1.35, -Q],
    ['off_kpi_poster', -16.6, Y_L1 + 1.75, -12.22, 0.9, 1.35, PI],
    ['off_printer_error_note', 10.22, Y_L1 + 1.65, -23.2, 0.65, 0.65, Q],
    ['off_coffee_rules', -10.22, Y_L1 + 1.6, -15.8, 0.82, 0.82, -Q],
  ]) {
    mark(k, texture, x, y, z, w, h, yaw, '#ffffff', 0.96, 'wall');
  }

  mark(
    k,
    'mall_exit_stencil',
    0,
    Y_L2 + 0.012,
    -40.2,
    2.2,
    2.2,
    0,
    C.green,
    0.88,
  );
}

/** Szyldy neonowe (`kind: "neon"`, 0 stożków `holo`!) nad portalami, za recepcją i na szybie windy na 3 piętrach. */
function signage(k) {
  const neon = (texture, x, y, z, w, yaw) =>
    k.neon(texture, x, y, z, w, w / 2, yaw, '#ffffff', 0);

  // R1: oznakowanie za ladami i mniejszy szyld nad przej?ciem do atrium.
  for (const x of [-5.2, 5.2])
    neon('off_kurogane_hq', x, Y_L0 + 1.78, 11.22, 3.14, 0);
  neon('off_kurogane_hq', 0, Y_L0 + 4.4, 10.23, 1.46, 0);

  // Szyby i doj?cia do schod?w. Wysokie szyldy windy pozostawiaj? widoczne
  // drzwi, a tablice pi?ter wisz? obok nich.
  // Dwa niższe piętra: płyta podestu zaczyna się 4,4 m nad podłogą, szyld musi się pod nią zmieścić.
  for (const [y, z, yaw, floor, w] of [
    [Y_L0 + 3.94, -12.05, 0, 'off_floor_60', 1.76],
    [Y_L1 + 3.94, -12.05, 0, 'off_floor_61', 1.76],
    [Y_L2 + 4.2, -16.092, PI, 'off_floor_62', 2.4],
  ]) {
    neon('off_elevator_sign', 0, y, z, w, yaw);
    neon(floor, Math.cos(yaw) * -2.95, y, z, Math.min(w, 2.05), yaw);
  }

  neon('off_floor_60', -9.77, Y_L0 + 2.55, 4.25, 2.1, Q);
  neon('off_floor_60', 10.23, Y_L0 + 2.55, 18.0, 1.75, Q);
  neon('off_floor_61', -9.79, Y_L1 + 4.2, -3.0, 2.15, Q);
  neon('off_floor_61', 9.79, Y_L1 + 4.2, -3.0, 2.15, -Q);
  for (const x of [-7.8, 7.8])
    neon('off_floor_62', x, Y_L2 + 4.2, -16.092, 2.0, PI);

  neon('off_conf_aegis', -9.79, Y_L1 + 4.2, 2.0, 2.2, Q);
  neon('off_conf_vanguard', 9.79, Y_L1 + 4.2, 2.0, 2.2, -Q);
  neon('off_sky_lounge', -20.0, Y_L1 + 4.2, -11.77, 2.2, 0);
  neon('off_it_repro', 20.0, Y_L1 + 4.2, -11.77, 2.2, 0);
  neon('off_sky_lounge', -9.77, Y_L1 + 4.0, -19.0, 1.5, Q);
  neon('off_it_repro', 9.77, Y_L1 + 4.0, -19.0, 1.5, -Q);
  neon('off_boardroom', 0, Y_L2 + 4.2, -27.77, 2.2, 0);
  neon('off_boardroom', 0, Y_L2 + 4.2, -28.23, 2.2, PI);

  // Portal wyjścia ewakuacyjnego EXIT na północnej fasadzie R10.
  k.neon('arrow', 0, Y_L2 + 3.8, -41.908, 1.8, 0.9, 0, C.green, 0);
  box(k, 0, Y_L2 + 3.25, -41.88, 4.4, 0.12, 0.2, 'light_panel', {
    walkable: false,
  });
}

/** Źródła tuż pod dyfuzorami opraw. Wysokości posadzek sterują plamami CityLights. */
function lights(k) {
  const light = (
    x,
    fixtureBottom,
    z,
    floorY,
    color,
    intensity,
    range,
    flicker,
  ) =>
    k.light(
      x,
      fixtureBottom - 0.12,
      z,
      color,
      Math.round(intensity * 1.15),
      range,
      {
        floorY,
        cone: false,
        groundGlow: false,
        ...(flicker ? { flicker } : {}),
      },
    );

  // L0: lobby, openspace, korytarz i panele na spodzie mostków.
  light(-6.4, 4.5, 22.5, Y_L0, C.warm, 15, 15);
  light(6.4, 4.5, 17.5, Y_L0, C.amber, 15, 15);
  light(-22.5, 4.5, 21.5, Y_L0, C.warm, 16, 15);
  light(-17.5, 4.5, 11, Y_L0, C.blue, 16, 15);
  light(-22.5, 4.1, 5.2, Y_L0, C.warm, 15, 14);
  light(22, 4.5, 22, Y_L0, C.warm, 15, 15);
  light(22, 4.1, 5.2, Y_L0, C.blue, 15, 14);
  light(0, 4.36, 6.5, Y_L0, C.warm, 18, 16);
  light(0, 4.36, -10.2, Y_L0, C.amber, 15, 14);

  // L1: sale konferencyjne, pomieszczenia boczne i lampa zawieszona nad mostkiem.
  light(-14, 9.25, -2.5, Y_L1, C.warm, 16, 15);
  light(-26, 9.25, -2.5, Y_L1, C.blue, 15, 14);
  light(14, 9.25, -2.5, Y_L1, C.warm, 16, 15);
  light(26, 9.25, -2.5, Y_L1, C.violet, 15, 14);
  light(0, 8.9, -18.5, Y_L1, C.warm, 15, 13);
  light(-14.5, 8.9, -21, Y_L1, C.amber, 15, 13);
  light(-27, 9.3, -21, Y_L1, C.green, 14, 12);
  light(14.5, 8.9, -21, Y_L1, C.warm, 15, 13);
  light(21, 8.9, -21, Y_L1, C.blue, 16, 13, { pattern: 'buzz', strength: 0.2 });

  const mountY = 11.6;
  for (const x of [-0.86, 0.86])
    box(
      k,
      x,
      (mountY + Y_ATRIUM_CEIL) / 2,
      -10,
      0.045,
      Y_ATRIUM_CEIL - mountY,
      0.045,
      'metal',
      {
        walkable: false,
      },
    );
  ceilingLightPanel(k, 0, mountY, -10);
  light(0, mountY - 0.3, -10, Y_L1, C.amber, 15, 14);

  // L2: gabinety, foyer i gabinet zarządu.
  light(-20.5, 14.1, -19, Y_L2, C.amber, 15, 13);
  light(0, 14.1, -19, Y_L2, C.warm, 16, 14);
  light(20.5, 14.1, -19, Y_L2, C.violet, 15, 13);
  light(0, 14.45, -35, Y_L2, C.amber, 18, 16);
  light(-18, 14.45, -35, Y_L2, C.warm, 16, 14);
  light(0, 14.45, -38.5, Y_L2, C.green, 16, 14);
}

export function dress(k, placer) {
  crates(k, placer);
  hazards(k, placer);
  decals(k);
  signage(k);
  lights(k);
}

/** Wahadło nad mosiężną tarczą w pustce atrium: „Czarna Góra” odmierza czas zarządu. */
const PENDULUM = { x: 0, z: -2, dialScale: 0.85, hangY: 2.56 };

export function mechanisms(k) {
  const { x, z, dialScale, hangY } = PENDULUM;
  const top = 0.5 * dialScale;
  k.deco('run4_dial', x, Y_L0, z, 0, dialScale);
  for (const side of [-1, 1])
    box(k, x, top / 4 + 0.005, z + side * 2.45, 2.2, top / 2 - 0.01, 0.8, 'trim', { walkable: true });
  // Tarcza jest niskim podestem: wchodzą na nią i gracz, i wrogowie.
  // Bryły zaczynają się 1 cm nad posadzką, bo siatka walidatora 1 m uznaje niski stopień za ścianę.
  // Strzały zatrzymuje siatka tarczy.
  for (const [w, d] of [
    [4.2, 2.2],
    [2.2, 4.2],
    [3.4, 3.4],
  ])
    box(k, x, (top + 0.01) / 2, z, w, top - 0.01, d, 'trim', {
      visible: false,
      walkable: true,
      bullets: false,
    });
  k.arena.roomMeta({
    mechanisms: [
      {
        // Dźwignia na boku schodów zwalnia linę wahadła.
        id: 'pendulum',
        prompt: 'pendulum',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(-2.37, 1.4, -5.6),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(x, hangY + 1.02, z),
            to: vec(x, top + 1.02, z),
            size: vec(2.04, 2.04, 2.04),
            model: 'run4_pendulum',
            shockM: 4.2,
          },
        ],
      },
      {
        // Pulpit ochrony za ladą recepcji steruje bramkami laserowymi na 60. i 62. piętrze.
        id: 'security-desk',
        prompt: 'lasersOff',
        promptOn: 'lasersOn',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(7.12, 1.4, 11.17),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'hazards',
            ids: ['panorama-security-laser', 'boardroom-vault-laser'],
            action: 'off',
          },
        ],
      },
    ],
  });
}

/** Boazeria zarządu: gabloty, reliefy, zielone ściany, biblioteka i bar na pełnych ścianach. */
export function panelling(k) {
  // Seryjne panele, tablice i terminale ustępują boazerii; wracają tam, gdzie nic ich nie zastąpiło.
  const serial =
    /^(off_acoustic_wall_panel|off_whiteboard_wall|wh_wall_terminal|mall_security_fixture)$/;
  const spare = [];
  k.arena.mapGeometry((blocks, decor) => {
    for (const d of decor)
      if (serial.test(d.model) && Math.abs(d.position.y % Y_L1) > 0.4)
        spare.push(d);
    return { blocks, decor: decor.filter((d) => !spare.includes(d)) };
  });
  const seen = obstacles(k);
  const [TROPHY, RELIEF, GREEN, LIBRARY, BAR] = [
    'trophy',
    'relief',
    'green',
    'library',
    'bar',
  ].map((n) => `run4_wall_${n}`);
  const mural = (x, y, z, w, yaw) => {
    wallArt(k, 'run4_mural', x, y, z, w, (w * 2) / 3, yaw);
    const flat = Math.abs(Math.sin(yaw)) < 0.5;
    seen.things.push({
      x0: x - (flat ? w / 2 : 0.3),
      x1: x + (flat ? w / 2 : 0.3),
      z0: z - (flat ? 0.3 : w / 2),
      z1: z + (flat ? 0.3 : w / 2),
      y0: y - w / 3,
      y1: y + w / 3,
    });
  };
  for (const s of [-1, 1]) mural(s * 6.5, Y_L2 + 2.4, -27.785, 5.7, 0);
  const rect = (r) => [r.minX, r.maxX, r.minZ, r.maxZ];
  let placed = 0;
  for (const [id, y, modules, limit] of [
    ['R1', Y_L0, [GREEN, TROPHY, RELIEF], 6],
    ['R2', Y_L0, [LIBRARY, GREEN, RELIEF], 5],
    ['R3', Y_L0, [RELIEF, GREEN, TROPHY], 5],
    ['R4', Y_L1, [LIBRARY, TROPHY], 4],
    ['R5', Y_L1, [GREEN, RELIEF], 4],
    ['R6', Y_L1, [BAR, GREEN], 4],
    ['R7', Y_L1, [RELIEF], 3],
    ['R9_FOYER', Y_L2, [TROPHY, GREEN], 4],
    ['R8', Y_L2, [LIBRARY, TROPHY], 3],
    ['R9_EAST', Y_L2, [LIBRARY, BAR], 3],
    ['R10', Y_L2, [LIBRARY, BAR, TROPHY, RELIEF], 6],
  ]) {
    const n = dressWalls(k, { r: rect(ROOMS[id]), y, inset: 0.2 }, modules, {
      height: 3.3,
      depth: 0.66,
      pitch: 3.4,
      limit,
      seen,
      reach: 0.15,
    });
    placed += n;
    if (process.env.MAP_DEBUG) console.log(id, n);
  }
  const modules = k.arena
    .toRoom()
    .decor.filter((d) => d.model.startsWith('run4_wall_'));
  for (const d of spare)
    if (
      modules.every(
        (m) =>
          Math.abs(m.position.y - d.position.y) > 3 ||
          Math.hypot(m.position.x - d.position.x, m.position.z - d.position.z) >
            3.1,
      ) &&
      // Pod muralami zostaje wolne tło.
      !(d.position.y > Y_L2 && Math.abs(d.position.x) < 12)
    )
      k.deco(d.model, d.position.x, d.position.y, d.position.z, d.yaw, d.scale);
  return placed;
}
