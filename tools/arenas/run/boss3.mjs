/**
 * boss3 — „Laboratorium GOLIAT”: tajna hala eksperymentów medycznych Kurogane, arena mutanta.
 * node tools/arenas/run/boss3.mjs → src/data/rooms/boss3.json (modele: `_boss3Models.mjs`).
 *
 * Układ (+z = południe, wejście gracza pod pomostem; −z = północ, rozerwana Komora Zero):
 * zbiorniki z klonami przy ścianach zachodniej i wschodniej, filary do rozbijania szarży,
 * na południu sala zabiegowa i analityka pod pomostem, a na nim sterownia z naukowcami.
 */
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeJson } from '../lib/arena.mjs';
import { COLOR, createRunRoom, R, vec } from './_runKit.mjs';
import { box, createPlacer, deck } from './_run3Kit.mjs';
import { CHAMBER, GALLERY, HALL, STAIR } from './_boss3Models.mjs';

const PI = Math.PI;
const Q = PI / 2;
const X = 30;
const Z = 26;
/** Krawędź pomostu od strony hali. */
const EDGE = 19.5;
const ZERO = { x: 0, z: -20.4 };
const still = { walkable: false };
const hidden = { visible: false, walkable: false };
const overhead = { ceiling: true, walkable: false };
const SHELL = 'gol_shell',
  STEEL = 'gol_steel',
  DARK = 'gol_dark';

export const PILLARS = [
  [-12, -8],
  [12, -8],
  [-12, 9],
  [12, 9],
  [-19.5, 0.5],
  [19.5, 0.5],
];
export const TANKS = [-13, -6, 1, 8];

function poster(k, texture, x, y, z, w, h, yaw) {
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface: 'wall',
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}
/** Szyld na płycie; `x, z` to środek płyty o grubości 0,12. */
function sign(k, id, x, y, z, w, yaw) {
  const h = w / 4;
  const along = Math.abs(Math.sin(yaw)) > 0.5;
  box(
    k,
    x,
    y,
    z,
    along ? 0.12 : w + 0.16,
    h + 0.16,
    along ? w + 0.16 : 0.12,
    DARK,
    still,
  );
  poster(
    k,
    `gol_sign_${id}`,
    x + Math.sin(yaw) * 0.075,
    y,
    z + Math.cos(yaw) * 0.075,
    w,
    h,
    yaw,
  );
}

function shell(k) {
  k.ground(R(-X, X, -Z, Z), 0, 'gol_floor');
  k.solid(
    R(-X - 1, X + 1, -Z - 1, Z + 1),
    HALL,
    HALL + 0.5,
    'gol_concrete',
    overhead,
  );
  const wall = (rect, y0 = 0) => k.solid(rect, y0, HALL, 'gol_wall', still);
  wall(R(-X - 1, X + 1, -Z - 1, -Z));
  wall(R(-X - 1, -X, -Z, Z));
  wall(R(X, X + 1, -Z, Z));
  wall(R(-X - 1, -2.4, Z, Z + 1));
  wall(R(2.4, X + 1, Z, Z + 1));
  wall(R(-2.4, 2.4, Z, Z + 1), 3.4);
  // Ościeże zakrywa styki ściany nad drzwiami.
  for (const s of [-1, 1])
    box(k, s * 2.35, 2.1, Z - 0.1, 0.5, 4.2, 0.3, STEEL, still);
  box(k, 0, 3.8, Z - 0.1, 5.2, 0.8, 0.3, STEEL, still);
  box(k, 0, 3.35, Z - 0.27, 4.2, 0.08, 0.06, 'neon_amber', still);
  // Cokół, listwa i półfilary co 10 m.
  const band = (y0, y1, d, id) => {
    k.solid(R(-X, X, -Z, -Z + d), y0, y1, id, still);
    for (const s of [-1, 1]) {
      k.solid(
        R(Math.min(s * X, s * (X - d)), Math.max(s * X, s * (X - d)), -Z, Z),
        y0,
        y1,
        id,
        still,
      );
      k.solid(
        R(Math.min(s * 2.6, s * X), Math.max(s * 2.6, s * X), Z - d, Z),
        y0,
        y1,
        id,
        still,
      );
    }
  };
  band(0, 0.5, 0.1, DARK);
  for (const z of [-20, -9.5, -2.5, 4.5, 11.5])
    for (const s of [-1, 1])
      box(k, s * (X - 0.2), HALL / 2, z, 0.4, HALL, 0.7, STEEL, still);
  for (const x of [-X + 0.3, -14.2, -7, 7, 14.2, X - 0.3])
    box(k, x, HALL / 2, -Z + 0.2, 0.6, HALL, 0.4, STEEL, still);
  for (const x of [-25, -15, 15, 25]) k.deco('gol_pipes', x, 10, -Z);
  for (const z of [-20, -10, 0, 10, 20]) {
    k.deco('gol_truss', 0, HALL, z);
    for (const s of [-1, 1])
      if (z < 20) k.deco('gol_pipes', s * X, 9.6, z - 0, s > 0 ? -Q : Q);
  }
  for (const x of [-22, -11, 11, 22])
    for (const z of [-15, -5, 5, 15]) k.deco('gol_lamp', x, HALL, z, Q);
  // Silnik świeci ośmioma najbliższymi lampami, więc jest ich mało i sięgają daleko.
  for (const x of [-16, 16])
    for (const z of [-13, 13]) k.light(x, 7.4, z, COLOR.warm, 62, 26);
}

function chamber(k, placer) {
  const { x, z } = ZERO;
  const { r, plinth } = CHAMBER;
  k.deco('gol_chamber', x, 0, z);
  const top = vec(0, plinth, z + r + 0.4),
    foot = vec(0, 0, z + r + 2.6);
  k.p.ramp({ from: foot, to: top, width: 4, material: STEEL });
  // Cokół z dwóch skrzyżowanych płyt i kołnierz szkła wokół, z wyrwą na południe.
  for (const turn of [0, 1, 2, 3])
    box(
      k,
      x,
      plinth / 2,
      z,
      2 * (r + 0.7) * Math.cos(PI / 8),
      plinth,
      2 * (r + 0.7) * Math.sin(PI / 8),
      STEEL,
      {
        rotation: vec(0, (turn * PI) / 4, 0),
        visible: false,
        walkable: true,
      },
    );
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * 2 * PI,
      open = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (open < 0.62) continue;
    const h = open > 1.4 ? HALL : 2.2;
    box(
      k,
      x + Math.sin(a) * r,
      h / 2,
      z + Math.cos(a) * r,
      1.86,
      h,
      0.24,
      'glass_clear',
      {
        rotation: vec(0, a, 0),
        ...hidden,
      },
    );
  }
  placer.reserve(R(-6, 6, -Z, z + r + 2.6));
  k.deco('gol_debris_a', 0, 0, -12, 0.4);
  k.deco('gol_debris_b', -4.4, 0, -13.4, 2);
  k.deco('gol_debris_b', 4.8, 0, -10.6, 4);
  k.deco('gol_debris_b', 1.2, plinth, z + 1, 1);
  k.light(0, 4.6, z + 1, COLOR.green, 60, 16);
  k.light(0, 9.5, z + 5.6, COLOR.amber, 30, 12);
  box(k, 0, HALL - 0.95, z + 5.5, 0.12, 1.9, 0.12, DARK, overhead);
  for (const s of [-1, 1])
    box(k, s * 3, HALL - 0.95, z + 5.5, 0.12, 1.9, 0.12, DARK, overhead);
  sign(k, 'chamber', 0, 9.4, z + 5.5, 7, 0);
  k.fx('steam', 2.6, plinth, z + 2, 3);
  k.fx('steam', -3.6, 0, z + 6.4, 3);
  k.fx('sparks', -3.6, 7.6, z + 2.6, 2);
  k.fx('sparks', 2.2, 6.4, z + 0.6, 2);
  for (const s of [-1, 1]) {
    k.deco('gol_screen_xray', s * 10.6, 6.6, -Z);
    poster(k, 'gol_xray', s * 10.6, 6.6, -Z + 0.13, 4.4, 4.4, 0);
    k.deco('gol_screen_vitals', s * 21.4, 7.2, -Z);
    poster(k, 'gol_vitals', s * 21.4, 7.2, -Z + 0.13, 6.4, 3.2, 0);
  }
}

function tanks(k, placer) {
  TANKS.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const model = ['gol_tank_a', 'gol_tank_b', 'gol_tank_c'][
        (i * 2 + (s > 0 ? 1 : 0)) % 3
      ];
      const x = s * 27.85;
      k.deco(model, x, 0, z, -s * Q);
      for (const a of [0, PI / 4])
        box(k, x, 3, z, 2.9, 6, 2.9, 'glass_clear', {
          rotation: vec(0, a, 0),
          ...hidden,
        });
      placer.reserve(R(x - 2, x + 2, z - 1.9, z + 1.9));
    }
  });
  for (const s of [-1, 1])
    for (const z of [-9.5, 4.5]) k.light(s * 24.6, 3, z, COLOR.green, 30, 13);
  sign(k, 'nursery', X - 0.46, 8.3, -2.5, 6, -Q);
  sign(k, 'goliat', -X + 0.46, 8.3, -2.5, 6, Q);
}

function arena(k, placer) {
  for (const [x, z] of PILLARS) {
    k.solid(
      R(x - 1.2, x + 1.2, z - 1.2, z + 1.2),
      0,
      HALL,
      'gol_concrete',
      still,
    );
    k.deco('gol_pillar', x, 0, z);
    placer.reserve(R(x - 1.4, x + 1.4, z - 1.4, z + 1.4));
  }
  k.decals.push({
    texture: 'gol_emblem',
    surface: 'floor',
    position: vec(0, 0.014, 0),
    yaw: 0,
    size: { w: 13, h: 13 },
    opacity: 1,
  });
  k.deco('gol_surgeon', 0, HALL, 0, 0.3);
  k.light(0, 7, 0, COLOR.warm, 62, 20);
  placer.prop('gol_table', -7.6, 3.4, 0, 0);
  for (const [x, z, t] of [
    [-5, 13.4, 0],
    [5, 13.4, 0],
    [8.4, -1.6, 1],
    [-17.6, -9.6, 0],
    [17.6, -9.6, 0],
    [-19, 9.4, 1],
    [19, 9.4, 1],
  ])
    placer.prop('gol_barrier', x, z, 0, t);
  placer.prop('bw_med_cart', -10, 2.6, 0, 1);
}

function north(k, placer) {
  // Serwerownia projektu.
  for (let i = 0; i < 8; i++)
    placer.prop('lab_cryo_server_rack', -28.6 + i * 1.5, -Z + 0.9, 0, 0);
  placer.prop('lab_mainframe_console', -24.6, -21, 0, 2);
  placer.prop('lab_mainframe_console', -20.4, -21, 0, 2);
  k.light(-22, 3.6, -22.8, COLOR.blue, 40, 12);
  // Cele wcześniejszych obiektów.
  const back = -Z,
    front = -21.4;
  for (let i = 0; i <= 3; i++)
    k.solid(
      R(16.2 + i * 4.3, 16.5 + i * 4.3, back, front + 0.2),
      0,
      4.3,
      'gol_concrete',
      still,
    );
  k.solid(R(16.2, 29.4, back, front + 0.2), 4.3, 4.6, STEEL, still);
  for (let i = 0; i < 3; i++) {
    const x = 18.5 + i * 4.3;
    k.deco('gol_cage', x, 0, front);
    box(k, x, 2.15, front, 4, 4.3, 0.3, 'metal', hidden);
    k.deco(
      'gol_captive',
      x + [0.5, -0.4, 0.3][i],
      0,
      -24.4,
      [-0.3, 0.2, 0.4][i],
    );
    box(k, x, 0.9, -24.2, 2.2, 1.8, 1.8, 'metal', hidden);
    box(
      k,
      x,
      4.24,
      -23.2,
      1.6,
      0.1,
      0.3,
      i === 1 ? 'neon_green' : 'neon_amber',
      still,
    );
  }
  k.light(22.8, 2.6, -22.4, COLOR.amber, 26, 11);
  placer.reserve(R(16, X, back, front + 0.4));
  box(k, 15.3, 1.7, -Z + 0.05, 1.3, 1.3, 0.1, DARK, still);
  poster(k, 'gol_note_feed', 15.3, 1.7, -Z + 0.115, 1.2, 1.2, 0);
}

function gallery(k, placer) {
  const y = GALLERY;
  deck(k, R(-X, X, EDGE, Z), y, STEEL, 0.3);
  box(k, 0, y - 0.2, EDGE + 0.02, 2 * X, 0.4, 0.14, 'hazard', still);
  for (const x of [-18, -8.6, 8.6, 18]) {
    box(k, x, (y - 0.3) / 2, EDGE + 0.5, 0.5, y - 0.3, 0.5, DARK, still);
    placer.reserve(R(x - 0.4, x + 0.4, EDGE, EDGE + 1));
  }
  const sx = 23.2;
  const rails = (from, to) => {
    const n = Math.round((to - from) / 2),
      step = (to - from) / n;
    for (let i = 0; i < n; i++)
      k.deco('gol_rail', from + (i + 0.5) * step, y, EDGE + 0.06);
    box(
      k,
      (from + to) / 2,
      y + 0.54,
      EDGE + 0.06,
      to - from,
      1.08,
      0.1,
      'metal',
      hidden,
    );
  };
  for (const s of [-1, 1]) {
    const x = s * sx;
    rails(...(s > 0 ? [24.4, X] : [-X, -24.4]));
    rails(...(s > 0 ? [8, 22] : [-22, -8]));
    k.deco('gol_stairs', x, 0, EDGE, Q);
    k.p.ramp({
      from: vec(x, 0, EDGE - STAIR.run),
      to: vec(x, y, EDGE),
      width: 2.2,
      material: STEEL,
      visible: false,
    });
    const len = Math.hypot(STAIR.run, y),
      tilt = -Math.atan2(y, STAIR.run);
    for (const e of [-1, 1])
      box(
        k,
        x + e * 1.15,
        y / 2 + 0.55,
        EDGE - STAIR.run / 2,
        0.1,
        1.05,
        len,
        'metal',
        {
          rotation: vec(tilt, 0, 0),
          ...hidden,
        },
      );
    // Pod biegiem pełno: nikt nie wchodzi w klin schodów.
    for (let i = 0; i < 8; i++) {
      const h = y * (1 - (i + 1) / STAIR.run) - 0.4;
      if (h > 0.2) box(k, x, h / 2, EDGE - i - 0.5, 2.3, h, 1, DARK, still);
    }
    placer.reserve(R(x - 1.3, x + 1.3, EDGE - STAIR.run, EDGE));
  }
  // Sterownia: parapet, szyba na halę, boki z przejściami.
  const top = y + 3.6;
  k.solid(R(-8, 8, EDGE, EDGE + 0.24), y, y + 0.95, SHELL, still);
  k.solid(
    R(-8, 8, EDGE + 0.08, EDGE + 0.16),
    y + 0.95,
    y + 2.7,
    'glass_clear',
    still,
  );
  k.solid(R(-8, 8, EDGE, EDGE + 0.24), y + 2.7, top, SHELL, still);
  for (const x of [-8, -4, 0, 4, 8])
    box(k, x, y + 1.8, EDGE + 0.12, 0.2, 3.6, 0.34, DARK, still);
  for (const s of [-1, 1]) {
    const side = (z0, z1, y0, y1) =>
      k.solid(R(s * 8 - 0.12, s * 8 + 0.12, z0, z1), y0, y1, SHELL, still);
    side(EDGE + 0.24, 22.2, y, top);
    side(24.2, Z, y, top);
    side(22.2, 24.2, y + 2.5, top);
    for (const z of [22.2, 24.2])
      box(k, s * 8, y + 1.8, z, 0.34, 3.6, 0.16, DARK, still);
  }
  k.solid(R(-8.2, 8.2, EDGE - 0.1, Z), top, top + 0.2, DARK, overhead);
  for (const x of [-5.4, -1.8, 1.8, 5.4])
    placer.prop('lab_mainframe_console', x, EDGE + 1.1, y, 0);
  placer.prop('lab_briefing_holotable', 0, 23.3, y, 0);
  for (const x of [-4, 4])
    box(k, x, top - 0.06, 22.6, 2.4, 0.1, 0.5, 'light_panel', still);
  k.light(0, y + 1.9, 22.9, COLOR.warm, 16, 12);
  sign(k, 'control', 0, y + 3.15, EDGE - 0.07, 3.2, PI);
  poster(k, 'gol_note_safety', -5.4, y + 1.8, Z - 0.02, 1.3, 1.3, PI);
  poster(k, 'gol_note_order', 5.4, y + 1.8, Z - 0.02, 1.3, 1.3, PI);
  for (const s of [-1, 1]) {
    placer.prop('lab_classified_cabinet', s * 12, Z - 0.5, y, 2);
    placer.prop('lab_classified_cabinet', s * 13.8, Z - 0.5, y, 2);
    placer.prop('lab_security_desk', s * 18, Z - 1, y, 2);
    k.deco('gol_lamp', s * 16, HALL, 22.8);
  }
}

function southBays(k, placer) {
  // Zachód: sala zabiegowa, wezgłowia przy ścianie. Wschód: analityka, robocza strona do hali.
  for (const x of [-27, -22.4, -17.8]) {
    placer.prop('bw_treatment_bed', x, Z - 1.3, 0, 2);
    placer.prop('bw_med_cart', x + 1.3, Z - 0.8, 0, 2);
  }
  placer.prop('bw_surgical_robot', -12.4, Z - 1.1, 0, 2);
  for (const x of [-24.7, -20.1]) {
    box(k, x, 2.2, Z - 0.09, 1.28, 2.48, 0.14, DARK, still);
    poster(k, 'gol_anatomy', x, 2.2, Z - 0.175, 1.2, 2.4, PI);
  }
  placer.prop('lab_chem_fume_hood', 11.6, Z - 0.75, 0, 2);
  placer.prop('lab_chem_fume_hood', 14.2, Z - 0.75, 0, 2);
  placer.prop('lab_centrifuge_bench', 18.2, Z - 0.75, 0, 2);
  placer.prop('bw_lab_analyzer_bench', 21.6, Z - 0.6, 0, 2);
  placer.prop('lab_centrifuge_bench', 25.2, Z - 0.75, 0, 2);
  placer.prop('lab_hazmat_suit_rack', 8.4, Z - 0.5, 0, 2);
  placer.prop('lab_hazmat_suit_rack', -8.4, Z - 0.5, 0, 2);
  placer.prop('lab_cocoon_incubator', -X + 0.8, 17, 0, 1);
  placer.prop('lab_cocoon_incubator', -X + 0.8, 15, 0, 1);
  placer.prop('lab_cocoon_incubator', X - 0.8, 17, 0, 3);
  placer.prop('lab_cocoon_incubator', X - 0.8, 15, 0, 3);
  for (const x of [-25, -15, 0, 15, 25]) {
    box(k, x, GALLERY - 0.34, 22.8, 2.6, 0.08, 0.4, 'light_panel', still);
  }
  for (const x of [-20, 0, 18])
    k.light(x, 2.7, 21.6, COLOR.warm, x ? 27 : 13, 14);
  sign(k, 'surgery', -14, 3.55, EDGE + 0.5, 3.6, PI);
}

function people(k) {
  const stand = (x, z, yaw, y = 0) =>
    k.civilians.push({ id: 'scientist', position: vec(x, y, z), yaw });
  for (const x of [-5.4, -1.8, 1.8]) stand(x, EDGE + 2.4, PI, GALLERY);
  stand(5.2, 23.6, -Q, GALLERY);
  stand(18.2, 24.1, 0);
  stand(14.2, 24.1, 0);
  stand(-22.6, 22.9, 0);
  stand(-12.4, 23.4, 0);
  stand(-22.4, -19.2, PI);
  for (const [x, z, y = 0] of [
    [-6.8, 25, GALLERY],
    [6.8, 25, GALLERY],
    [-28.6, 20.6],
    [28.6, 20.6],
    [-28.4, 12.4],
    [28.4, 12.4],
    [-28.6, -22],
  ])
    k.hideSpots.push(vec(x, y, z));
}

export default function generate() {
  const k = createRunRoom({
    id: 'boss3',
    name: 'Laboratorium projektu GOLIAT',
    weather: 'goliatLab',
    theme: 'goliatLab',
    bounds: R(-X, X, -Z, Z),
    startX: 0,
    exitX: 0,
  });
  const placer = createPlacer(k);
  shell(k);
  chamber(k, placer);
  tanks(k, placer);
  arena(k, placer);
  north(k, placer);
  gallery(k, placer);
  southBays(k, placer);
  people(k);
  k.finish({ points: [], zones: [], maxAlive: 16, minSpawnDistance: 5 });
  // Pokój bossa bez fal: kończy go śmierć GOLIATA, żołnierzy wzywa boss.
  const room = k.arena.toRoom();
  delete room.arena;
  const spawns = [
    [-15, -14],
    [15, -14],
    [-23, -10],
    [23, -10],
    [-23.4, 4.5],
    [23.4, 4.5],
    [-15.4, 3],
    [15.4, 3],
    [-15, 15],
    [15, 15],
    [-27, 14.6],
    [27, 14.6],
    [-9, -13],
    [9, -13],
  ];
  return {
    ...room,
    type: 'boss',
    bossEnemy: 'goliat',
    playerSpawn: vec(0, 0, 23),
    doors: room.doors.filter((d) => d.role === 'entry'),
    spawnPoints: spawns.map(([x, z]) => ({ x, z })),
    props: [{ kind: 'bossSpawn', position: vec(0, 0, -10) }],
    director: {
      attackTokens: 3,
      shotTokens: 3,
      maxHoldS: 4,
      reassignS: 1,
      probeHeightM: 0.5,
      slots: {
        melee: { count: 8, offsetDeg: 0 },
        shot: { count: 6, offsetDeg: 30 },
      },
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeJson(
    fileURLToPath(
      new URL('../../../src/data/rooms/boss3.json', import.meta.url),
    ),
    generate(),
  );
