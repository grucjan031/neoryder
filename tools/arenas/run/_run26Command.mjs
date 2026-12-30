// Tajne centrum dowodzenia Kurogane Arms (run26): parter (hol, kontrola, odprawy, biura) i poziom
// podziemny (sala dowodzenia, monitoring miasta, serwerownia, łączność, archiwum). X na wschód, Z na południe.
// Parter: podłoga y = 0, wysokość 4. Poziom podziemny: podłoga y = -4,8, sufit pod płytą parteru (y = -0,6).
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { life } from './_run26Life.mjs';
import { box, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);
const DECOR = JSON.parse(
  readFileSync(
    new URL('../../../src/world/decorBounds.json', import.meta.url),
    'utf8',
  ),
);
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2,
  PI = Math.PI;
const still = { walkable: false },
  hidden = { visible: false, walkable: false };

export const START_X = 0,
  EXIT_X = -20;
export const YB = -4.8;
const CB = -0.6,
  H = 4,
  ROOF = 0.4,
  TOP = 4.9,
  DOOR = 2.8;
const BLK = 'cmd_wall_lit',
  BUN = 'cmd_wall_bunker',
  GRA = 'cmd_floor_graphite',
  CAR = 'cmd_carpet',
  CEIL = 'cmd_ceiling';
const AMBER = '#ffae1a',
  BLUE = '#5f8dff',
  WHITE = '#eef4ff',
  WARM = '#ffcf8a';

export const ROOMS = {
  entry: {
    r: [-10, 10, 12, 22],
    y: 0,
    floor: 'run4_granite',
    name: 'Główny hol wejściowy',
  },
  security: {
    r: [-10, 10, 4, 12],
    y: 0,
    floor: GRA,
    name: 'Punkt kontroli bezpieczeństwa',
  },
  gallery: {
    r: [-10, 10, 0, 4],
    y: 0,
    floor: GRA,
    name: 'Galeria nad salą dowodzenia',
  },
  briefing: { r: [-30, -10, 10, 22], y: 0, floor: CAR, name: 'Sala odpraw' },
  monitoring: {
    r: [-30, -10, -6, 10],
    y: 0,
    floor: GRA,
    name: 'Pomieszczenie monitoringu',
  },
  planning: {
    r: [-30, -10, -22, -6],
    y: 0,
    floor: CAR,
    name: 'Sala planowania operacji',
  },
  commander: { r: [10, 30, 10, 22], y: 0, floor: CAR, name: 'Biuro dowódcy' },
  operators: {
    r: [10, 30, -6, 10],
    y: 0,
    floor: 'run4_carpet_plum',
    name: 'Pokój operatorów',
  },
  guard: {
    r: [10, 30, -22, -6],
    y: 0,
    floor: 'brk_floor_epoxy',
    name: 'Zbrojownia ochrony',
  },
  command: {
    r: [-10, 10, -22, 0],
    y: YB,
    floor: GRA,
    name: 'Główna sala dowodzenia',
  },
  citymon: {
    r: [-30, -10, -22, -8],
    y: YB,
    floor: GRA,
    name: 'Centrum monitorowania miasta',
  },
  servers: {
    r: [-30, -10, -8, 4],
    y: YB,
    floor: 'lab_epoxy_floor',
    name: 'Serwerownia operacyjna',
  },
  comms: {
    r: [10, 30, -22, -8],
    y: YB,
    floor: 'trm_floor_epoxy',
    name: 'Pomieszczenie komunikacji',
  },
  archive: {
    r: [10, 30, -8, 4],
    y: YB,
    floor: 'blm_floor_plate',
    name: 'Tajne archiwum dokumentacji',
  },
};
const UNDER = ['citymon', 'servers', 'comms', 'archive'];

/** Otwór: oś ściany, linia, środek, szerokość, wysokość (od y0). */
const O = (axis, at, c, w, y0 = 0, h = DOOR) => ({
  axis,
  at,
  c,
  w,
  y0,
  y1: y0 + h,
});
const OPENINGS = [
  O('x', 12, 0, 4.4),
  O('x', 4, 0, 4.4),
  O('z', -10, 14, 2.2),
  O('z', -10, 2, 2.2),
  O('z', 10, 14, 2.2),
  O('z', 10, 2, 2.2),
  O('x', 10, -20, 2.2),
  O('x', 10, 20, 2.2),
  O('x', -6, -20, 2.2),
  O('x', -6, 20, 2.2),
  O('z', -10, -15, 2.2, YB, 2.6),
  O('z', -10, -4, 2.2, YB, 2.6),
  O('z', 10, -15, 2.2, YB, 2.6),
  O('x', -8, -20, 2.2, YB, 2.6),
  O('x', -8, 20.5, 2.4, YB, 2.6),
];
const WALLS = [
  ['x', 12, -10, 10, 0, H, BLK],
  ['x', 4, -10, 10, 0, H, BLK],
  ['x', 10, -30, -10, 0, H, BLK],
  ['x', 10, 10, 30, 0, H, BLK],
  ['x', -6, -30, -10, 0, H, BLK],
  ['x', -6, 10, 30, 0, H, BLK],
  ['z', -10, 0, 22, 0, H, BLK],
  ['z', 10, 0, 12, 0, H, BLK],
  ['z', 10, 12, 22, 0, H, 'glass_clear', 0.12],
  ['z', -10, -22, 0, YB, H, BLK],
  ['z', 10, -22, 0, YB, H, BLK],
  ['x', -8, -30, -10, YB, CB, BUN],
  ['x', -8, 10, 30, YB, CB, BUN],
];

function wall(k, [axis, at, a, b, y0, y1, material, thick = 0.3]) {
  const cuts = OPENINGS.filter(
    (o) => o.axis === axis && o.at === at && o.c > a && o.c < b,
  );
  segmentedWall(
    k,
    axis,
    at,
    a,
    b,
    y0,
    y1,
    material,
    cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]),
    thick,
  );
}
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = bounds(model);
  const cx = (min[0] + max[0]) / 2,
    cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0],
    h = max[1] - min[1],
    d = max[2] - min[2];
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  if (model === 'off_office_chair') {
    // Oparcie leży po stronie lokalnego −Z, za siedziskiem.
    const chair = (offset, elevation, width, height, depth) =>
      box(k, x - Math.sin(yaw) * offset, y + elevation, z - Math.cos(yaw) * offset,
        width, height, depth, 'metal', { ...hidden, rotation: vec(0, yaw, 0), bullets: false });
    chair(0, 0.26, 0.56, 0.52, 0.56);
    chair(0.28, 0.78, 0.56, 0.54, 0.13);
    return;
  }
  if (model === 'res_ficus_planter') {
    box(k, x, y + 0.27, z, 0.72, 0.54, 0.73, 'metal', { ...hidden, bullets: false });
    box(k, x, y + 1.02, z, 0.24, 0.96, 0.24, 'metal', { ...hidden, bullets: false });
    return;
  }
  box(
    k,
    x + cx * Math.cos(yaw) + cz * Math.sin(yaw),
    y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw),
    odd ? d : w,
    h,
    odd ? w : d,
    'metal',
    hidden,
  );
}
const onBound = (side, { r: [x0, x1, z0, z1], y }) =>
  ({ n: z0 === -22, s: z1 === (y < 0 ? 4 : 22), w: x0 === -30, e: x1 === 30 })[side];
function spot(room, side, along, back) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const o = (onBound(side, ROOMS[room]) ? 0 : 0.15) + back;
  return {
    n: [along, z0 + o, 0],
    s: [along, z1 - o, PI],
    w: [x0 + o, along, Q],
    e: [x1 - o, along, -Q],
  }[side];
}
function against(
  k,
  room,
  side,
  along,
  model,
  { collide = true, gap = 0.02, y } = {},
) {
  const yy = y ?? ROOMS[room].y;
  const [x, z, yaw] = spot(room, side, along, -bounds(model).min[2] + gap);
  if (collide) put(k, model, x, yy, z, yaw);
  else k.deco(model, x, yy, z, yaw);
}
const SCREENS =
  /^(cmd_(city_map|facilities|ops_graphs|map_list)|screen_|lux_monitoring|trm_screen_alert|blm_hero_file)/;
function decal(
  k,
  texture,
  x,
  y,
  z,
  w,
  h,
  yaw = 0,
  surface = 'wall',
  opacity = 1,
) {
  const folder = SCREENS.test(texture)
    ? 'screens'
    : /^(cmd_|brk_|trm_|vlt_|run26_)/.test(texture)
      ? 'posters'
      : undefined;
  k.decals.push({
    texture,
    ...(folder ? { textureFolder: folder } : {}),
    surface,
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity,
  });
}
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x, z, yaw] = spot(room, side, along, 0.015);
  decal(k, texture, x, y, z, w, h, yaw);
}
// Sala dowodzenia i galeria widzą się nawzajem; pozostałe pokoje oświetla tylko własna kondygnacja (pula 8 świateł).
const light = (k, x, y, z, color, power, range, floorY, flicker) => {
  const open = Math.abs(x) <= 10 && z <= 4;
  const storey = {
    x0: -60,
    x1: 60,
    z0: -60,
    z1: 60,
    y0: floorY - 0.2,
    y1: floorY + 3.8,
  };
  k.light(x, y, z, color, power, range, {
    floorY,
    ...(flicker ? { flicker } : {}),
    ...(open ? {} : { visibleFrom: storey }),
  });
};
const npc = (k, id, x, y, z, yaw, state) =>
  k.civilians.push({
    id,
    position: vec(x, y, z),
    yaw,
    ...(state ? { state } : {}),
  });
/** Listwa sufitowa (bryła świecąca przy suficie) z punktem światła pod nią. */
function strip(
  k,
  x,
  z,
  top,
  y0,
  along = 'x',
  color = WHITE,
  power = 5,
  range = 9,
  flicker,
  mat = 'light_white',
) {
  box(
    k,
    x,
    top - 0.04,
    z,
    along === 'x' ? 2.4 : 0.25,
    0.06,
    along === 'x' ? 0.25 : 2.4,
    mat,
    { ceiling: true, walkable: false },
  );
  light(k, x, top - 0.6, z, color, power, range, y0, flicker);
}
/** Cienka świecąca listwa przy krawędzi (LED) o dowolnym rozmiarze. */
// `walkable`: nawigacja pomija taką listwę przy obliczaniu prześwitu (ma być przy samej krawędzi podestu).
const led = (k, x, y, z, w, d, mat = 'neon_blue', h = 0.06) =>
  box(k, x, y, z, w, h, d, mat, { walkable: true });

/* ───────────── bryła ───────────── */

function shell(k) {
  for (const [key, room] of Object.entries(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    if (room.y === 0) {
      const over = x1 <= -10 || x0 >= 10;
      const slabTo = Math.min(z1, 4);
      if (over && z0 < 4)
        k.solid(R(x0, x1, z0, slabTo), -0.3, 0, room.floor, { walkable: true });
      if (!over || z1 > 4)
        k.solid(R(x0, x1, over ? Math.max(z0, 4) : z0, z1), YB, 0, room.floor, {
          walkable: true,
        });
      k.solid(R(x0, x1, z0, z1), H, H + ROOF, CEIL, {
        ceiling: true,
        walkable: false,
      });
    } else {
      k.solid(R(x0, x1, z0, z1), YB - 0.4, YB, room.floor, { walkable: true });
      if (UNDER.includes(key))
        k.solid(
          R(x0, x1, z0, z1),
          CB - 0.3,
          CB,
          key === 'citymon' ? CEIL : BUN,
          { ceiling: true, walkable: false },
        );
    }
  }
  k.solid(R(-10, 10, -22, 0), H, H + ROOF, BLK, {
    ceiling: true,
    walkable: false,
  });
  for (const w of WALLS) wall(k, w);
  // Obwód od dna poziomu podziemnego do dachu; drzwi wejścia i wyjścia na parterze.
  const cut = (c) => [[c - 1.5, c + 1.5, 0, 3.4]];
  segmentedWall(
    k,
    'x',
    -22.6,
    -31.2,
    31.2,
    YB - 0.4,
    TOP,
    BLK,
    cut(EXIT_X),
    1.2,
  );
  segmentedWall(
    k,
    'x',
    22.6,
    -31.2,
    31.2,
    YB - 0.4,
    TOP,
    BLK,
    cut(START_X),
    1.2,
  );
  segmentedWall(k, 'z', -30.6, -22, 22, YB - 0.4, TOP, BLK, [], 1.2);
  segmentedWall(k, 'z', 30.6, -22, 22, YB - 0.4, TOP, BLK, [], 1.2);
}

/* ───────────── hol, kontrola, galeria ───────────── */

function entry(k) {
  put(k, 'off_reception_desk', 0, 0, 16.4, 0);
  put(k, 'mall_kurogane_display', 9.2, 0, 19.2, -Q);
  put(k, 'res_ficus_planter', -3.8, 0, 21.0, 0);
  put(k, 'res_ficus_planter', 3.8, 0, 21.0, 0);
  for (const x of [-6.2, 6.2])
    put(k, 'res_armor_display_stand', x, 0, 12.78, 0);
  k.neon('off_kurogane_hq', 0, 3.4, 12.17, 2, 1, 0, COLOR.warm, 0.05);
  put(k, 'mall_directory', 4.4, 0, 12.45, 0);
  wallDecal(k, 'entry', 'n', -3.4, 1.9, 'brk_emblem', 1.4, 1.4);
  for (const x of [-4.5, 4.5]) strip(k, x, 17, H, 0, 'z', WHITE, 6, 10);
  light(k, -7.6, 1.8, 19.2, AMBER, 3, 5, 0);
  npc(k, 'cmdClerk', 0, 0, 15, 0);
  npc(k, 'terminalGuard', 3.4, 0, 14.2, 0);
}

function security(k) {
  for (const x of [-3.8, 3.8]) put(k, 'off_security_turnstile', x, 0, 8, 0);
  against(k, 'security', 'w', 6.6, 'lab_security_desk');
  against(k, 'security', 'e', 6.5, 'lab_locker_bank');
  put(k, 'mall_bench', -6.3, 0, 11.2, PI);
  k.neon('lab_checkpoint', 0, 3.4, 4.17, 2, 1, 0, COLOR.amber, 0.08);
  wallDecal(k, 'security', 'e', 9.4, 2.62, 'lux_monitoring', 1.6, 0.9);
  wallDecal(k, 'security', 'w', 10.6, 2.0, 'trm_top_secret', 1.6, 0.8);
  strip(k, 0, 7, H, 0, 'x', WHITE, 5, 9);
  light(k, -7.8, 1.6, 6.6, BLUE, 3, 5, 0, { pattern: 'buzz', strength: 0.2 });
  npc(k, 'terminalGuard', -1.6, 0, 6.4, 0);
  npc(k, 'terminalGuard', -6.6, 0, 8.4, Q);
}

function gallery(k) {
  // Szklana balustrada nad salą dowodzenia; po prawej wejście na schody w dół.
  for (const x of [-8, -4, 0, 4]) put(k, 'res_glass_balustrade', x, 0, 0.12, 0);
  box(k, 6.7, 0.55, 0.12, 1.4, 1.1, 0.08, 'glass_clear', still);
  box(k, 6.0, 0.55, 0.12, 0.06, 1.1, 0.12, 'metal', still);
  box(k, 7.4, 0.55, 0.12, 0.06, 1.1, 0.12, 'metal', still);
  put(k, 'mall_bench', -6.2, 0, 3.4, PI);
  put(k, 'mall_bench', 4.4, 0, 3.4, PI);
  k.neon('off_kurogane_hq', 0, 3.4, 3.83, 2, 1, PI, COLOR.blue, 0.05);
  for (const x of [-5, 5]) strip(k, x, 2, H, 0, 'z', BLUE, 5, 9);
  npc(k, 'cmdOfficer', -2.6, 0, 1.3, PI);
}

/* ───────────── sala dowodzenia ───────────── */

const TIERS = [
  { z: [-14, -10.5], top: YB + 0.45 },
  { z: [-10.5, -7], top: YB + 0.9 },
  { z: [-7, -3.5], top: YB + 1.35 },
  { z: [-3.5, 0], top: YB + 1.8 },
];
const STAIR = { x: [7.4, 9.85], steps: 15, rise: 0.3, tread: 0.625 };

function stairs(k) {
  const [x0, x1] = STAIR.x;
  for (let i = 1; i <= STAIR.steps; i++) {
    const top = -STAIR.rise * i,
      zf = -(i - 1) * STAIR.tread,
      zb = -i * STAIR.tread;
    k.solid(R(x0, x1, zb, zf), YB, top, GRA, { walkable: true });
    // Szklana balustrada od strony sali, schodkowo wzdłuż biegu.
    box(
      k,
      x0 - 0.03,
      top + 0.5,
      (zf + zb) / 2,
      0.05,
      1.0,
      STAIR.tread,
      'glass_clear',
      still,
    );
  }
}

function command(k) {
  const room = 'command';
  // Podesty amfiteatru z krawędziami LED.
  for (const [i, t] of TIERS.entries()) {
    k.solid(R(-7.0, 7.3, t.z[0], t.z[1]), YB, t.top, CAR, { walkable: true });
    led(
      k,
      0.15,
      t.top - 0.12,
      t.z[0] - 0.02,
      14.3,
      0.05,
      i % 2 ? 'neon_amber' : 'neon_blue',
    );
    // Podest ma 0,45 m, a wrogowie wchodzą najwyżej na 0,35: półstopień w środkowym przejściu.
    const half = t.top - 0.225;
    k.solid(R(-0.6, 1.0, t.z[0] - 0.4, t.z[0]), YB, half, CAR, {
      walkable: true,
    });
    led(
      k,
      0.2,
      half - 0.06,
      t.z[0] - 0.42,
      1.6,
      0.05,
      i % 2 ? 'neon_amber' : 'neon_blue',
    );
  }
  stairs(k);
  // Rzędy stanowisk (przodem do północy: ekrany i holo).
  const cols = [-5.4, -2.1, 2.5, 5.7];
  const kinds = ['lab_mainframe_console', 'res_security_console'];
  const crew = new Set([
    '0:-5.4',
    '1:2.5',
    '2:-2.1',
    '3:5.7',
    '1:-2.1',
    '2:5.7',
  ]);
  TIERS.forEach((t, i) => {
    const z0 = t.z[0];
    cols.forEach((x) => {
      put(k, kinds[i % 2], x, t.top, z0 + 1.0, 0);
      if (crew.has(`${i}:${x}`)) npc(k, 'cmdOperator', x, t.top, z0 + 2.5, PI);
      else put(k, 'off_office_chair', x, t.top, z0 + 2.2, PI);
    });
  });
  // Środek: podwyższony podest z holostołem i hologramem; globusy po bokach.
  k.solid(R(-3.2, 3.2, -20.5, -15), YB, YB + 0.3, GRA, { walkable: true });
  for (const [x, z, w, d] of [
    [0, -15.03, 6.4, 0.06],
    [0, -20.47, 6.4, 0.06],
    [-3.17, -17.75, 0.06, 5.5],
    [3.17, -17.75, 0.06, 5.5],
  ])
    led(k, x, YB + 0.28, z, w, d);
  put(k, 'lab_briefing_holotable', 0, YB + 0.3, -17.75, 0);
  for (const [tex, x, z, yaw] of [
    ['holo_kurogane', 0, -16.4, 0],
    ['holo_kurogane', 0, -19.1, PI],
    ['oc_telemetry', 1.35, -17.75, Q],
    ['oc_telemetry', -1.35, -17.75, -Q],
  ])
    k.holo(tex, x, YB + 2.8, z, 2.6, 1.3, yaw, COLOR.blue);
  for (const x of [-5.6, 5.6]) put(k, 'res_holo_globe_stand', x, YB, -17.75, 0);
  // Wielkie ekrany na ścianach.
  decal(k, 'run26_wall_city', 0, 0.9, -21.98, 7.2, 4.05, 0);
  decal(k, 'cmd_facilities', -6.5, 0.9, -21.98, 4.8, 2.7, 0);
  decal(k, 'cmd_ops_graphs', 6.5, 0.9, -21.98, 4.8, 2.7, 0);
  for (const [tex, x, w] of [
    ['screen_missions', -6.5, 3.2],
    ['screen_comms', -2.2, 3.2],
    ['screen_news', 2.2, 3.2],
    ['lux_monitoring', 6.5, 2.8],
  ])
    decal(k, tex, x, YB + 1.5, -21.98, w, w === 2.8 ? 1.58 : 1.6, 0);
  wallDecal(k, room, 'w', -19.2, 1.2, 'cmd_ops_graphs', 4.8, 2.7);
  wallDecal(k, room, 'w', -9.5, 1.2, 'cmd_city_map', 5.2, 2.93);
  wallDecal(k, room, 'e', -19.2, 1.2, 'cmd_facilities', 4.8, 2.7);
  wallDecal(k, room, 'e', -6.4, 2.6, 'screen_missions', 3.2, 1.6);
  // Strop: niebieskie i bursztynowe linie LED, oświetlenie.
  for (const [i, x] of [-8, -4, 0, 4, 8].entries())
    box(
      k,
      x,
      H - 0.04,
      -11,
      0.12,
      0.06,
      20,
      i % 2 ? 'neon_amber' : 'neon_blue',
      { ceiling: true, walkable: false },
    );
  box(k, 0, H - 0.055, -17.75, 10, 0.06, 0.12, 'neon_blue', {
    ceiling: true,
    walkable: false,
  });
  light(k, 0, YB + 3.4, -17.75, BLUE, 9, 15, YB);
  light(k, -5.5, YB + 3.4, -8, WHITE, 6, 12, YB);
  light(k, 3.5, YB + 3.4, -6, WHITE, 6, 12, YB);
  light(k, 0, YB + 2.4, -21, AMBER, 4, 10, YB, {
    pattern: 'buzz',
    strength: 0.15,
  });
  // Załoga przy stole.
  npc(k, 'cmdOfficer', -2.4, YB + 0.3, -17.75, Q);
  npc(k, 'cmdOfficer', 2.4, YB + 0.3, -17.75, -Q);
  npc(k, 'cmdOfficer', 0, YB + 0.3, -19.7, 0);
}

/* ───────────── pomieszczenia parteru ───────────── */

function briefing(k) {
  const room = 'briefing';
  against(k, room, 'w', 13.4, 'off_conf_screen_wall');
  against(k, room, 'w', 17.8, 'off_conf_screen_wall');
  put(k, 'brk_lectern', -27.4, 0, 15.6, Q);
  for (const x of [-24.4, -22, -19.6, -17.2])
    for (const z of [13.2, 15.2, 17.2, 19.2, 21])
      put(k, 'off_office_chair', x, 0, z, -Q);
  wallDecal(k, room, 's', -20, 2.2, 'brk_tactical_map', 3.6, 1.8);
  wallDecal(k, room, 's', -26.4, 2.0, 'trm_top_secret', 1.8, 0.9);
  wallDecal(k, room, 's', -13.6, 2.0, 'screen_status', 1.6, 0.8);
  for (const x of [-26, -20, -14]) strip(k, x, 16, H, 0, 'z', WHITE, 5, 9);
  light(k, -28.4, 1.8, 15.6, BLUE, 4, 7, 0, {
    pattern: 'pulse',
    strength: 0.2,
  });
  npc(k, 'cmdOfficer', -26.8, 0, 17.4, Q);
  npc(k, 'cmdClerk', -14.2, 0, 20.6, -Q);
}

function monitoring(k) {
  const room = 'monitoring';
  for (const [z, feed] of [[-3.85, 'cmd_city_map'], [0.1, 'lux_monitoring'], [4.05, 'cmd_ops_graphs'], [8, 'cmd_facilities']]) {
    box(k, -29.93, 1.34, z, 0.12, 2.12, 3.74, 'vlt_dark', still);
    decal(k, feed, -29.855, 1.34, z, 3.6, 2.02, Q);
  }
  for (const z of [-2.5, 1.8, 6.1]) {
    put(k, 'res_security_console', -26.5, 0, z, Q);
    put(k, 'res_security_console', -20.8, 0, z, Q);
  }
  for (const z of [-2.5, 6.1]) npc(k, 'cmdOperator', -24.5, 0, z, -Q);
  put(k, 'off_office_chair', -24.5, 0, 1.8, -Q);
  wallDecal(k, room, 'e', 6.4, 1.7, 'cmd_wanted_hero', 1.2, 1.6);
  wallDecal(k, room, 'n', -26, 3.05, 'screen_status', 1, 1);
  wallDecal(k, room, 's', -16, 2.0, 'lux_monitoring', 2.0, 1.13);
  light(k, -28.4, 1.6, 2, BLUE, 4, 8, 0);
  light(k, -22, 1.8, 2, BLUE, 3, 7, 0, { pattern: 'buzz', strength: 0.2 });
  light(k, -12, 2.2, 6.4, AMBER, 3, 6, 0);
  strip(k, -16, 2, H, 0, 'z', '#8dffa0', 2.5, 9, undefined, 'neon_green');
}

function planning(k) {
  const room = 'planning';
  put(k, 'lab_briefing_holotable', -20, 0, -14, 0);
  for (const [tex, x, z, yaw] of [
    ['oc_telemetry', -20, -12.9, 0],
    ['oc_telemetry', -20, -15.1, PI],
    ['holo_kurogane', -18.9, -14, Q],
    ['holo_kurogane', -21.1, -14, -Q],
  ])
    k.holo(tex, x, 2.3, z, 2.0, 1.0, yaw, COLOR.blue);
  put(k, 'off_conference_table', -13.8, 0, -17.35, Q);
  for (const z of [-19.35, -17.35, -15.35])
    put(k, 'off_office_chair', -12.0, 0, z, -Q);
  against(k, room, 's', -26, 'off_whiteboard_wall', { collide: false, y: 1 });
  against(k, room, 's', -14, 'off_whiteboard_wall', { collide: false, y: 1 });
  put(k, 'blm_plan_table', -26.6, 0, -19.2, 0.0);
  wallDecal(k, room, 'w', -14, 2.1, 'cmd_iskra_board', 6, 3);
  wallDecal(k, room, 'w', -8.8, 2.2, 'screen_map', 1.6, 1.6);
  wallDecal(k, room, 'n', -27, 2.2, 'screen_status', 2.2, 1.1);
  wallDecal(k, room, 'e', -11.8, 2.1, 'brk_tactical_map', 2.6, 1.3);
  for (const x of [-24, -16]) strip(k, x, -14, H, 0, 'z', WARM, 4, 9);
  light(k, -20, 1.8, -14, BLUE, 4, 7, 0);
  npc(k, 'cmdOfficer', -17.9, 0, -14, Q);
  npc(k, 'cmdOfficer', -22.2, 0, -14.6, -Q);
}

function commander(k) {
  const room = 'commander';
  // Monitory biurka (lokalne +Z) patrzą na fotel dowódcy; fotel przodem do blatu.
  put(k, 'res_colonel_desk', 25, 0, 16, Q);
  put(k, 'off_office_chair', 26.6, 0, 16, -Q);
  against(k, room, 'e', 20.75, 'res_trophy_case_tall');
  against(k, room, 'e', 11.6, 'res_wardrobe_glass');
  against(k, room, 's', 15, 'res_bookshelf_wall');
  against(k, room, 's', 19, 'res_bookshelf_wall');
  against(k, room, 'n', 26.6, 'res_trophy_case_tall');
  put(k, 'res_luxury_sofa_l', 15.4, 0, 18.4, PI);
  put(k, 'res_coffee_table_marble', 16.2, 0, 14.4, 0);
  put(k, 'res_abstract_sculpture', 12.2, 0, 20.6, 0.3);
  put(k, 'res_arc_floor_lamp', 28.4, 0, 12.4, 0);
  decal(k, 'trm_kurogane_stencil', 29.985, 2.4, 16, 3.6, 1.8, -Q);
  k.neon('res_colonel_office', 20, 3.5, 10.17, 2.2, 1.1, 0, COLOR.amber, 0.05);
  strip(k, 20, 15, H, 0, 'x', WARM, 4, 9);
  light(k, 24.6, 2.2, 16, WARM, 6, 9, 0);
  light(k, 14.6, 1.6, 16.4, AMBER, 3, 6, 0);
  npc(k, 'cmdCommander', 26.8, 0, 17.6, -Q);
  npc(k, 'cmdClerk', 22.4, 0, 20.4, PI);
}

function operators(k) {
  const room = 'operators';
  for (const x of [12.6, 16.8, 23.2, 27.4])
    for (const z of [-3.2, 6.2]) {
      put(k, 'off_desk_pod', x, 0, z, 0);
      if (
        !(x === 12.6 && z === -3.2) &&
        !(x === 23.2 && z === 6.2) &&
        !(x === 16.8 && z === 6.2)
      )
        put(k, 'off_office_chair', x, 0, z + 1.4, PI);
    }
  against(k, room, 'e', -0.6, 'lab_mainframe_console');
  k.arena.qaIgnore(
    'seatWrongSide',
    'off_office_chair',
    { x: 27.4, z: -1.8 },
    'Krzesło stoi przodem do własnego stanowiska off_desk_pod (27,4; −3,2); konsola przy ścianie wschodniej obok nie jest jego biurkiem.',
  );
  against(k, room, 'e', 3.8, 'off_coffee_machine');
  against(k, room, 'n', 14, 'off_filing_cabinet');
  for (const x of [14, 16.2, 23.8])
    against(k, room, 's', x, 'off_filing_cabinet');
  against(k, room, 's', 22, 'off_office_printer');
  wallDecal(k, room, 'e', 6.4, 2.4, 'cmd_ops_graphs', 3.6, 2.03);
  wallDecal(k, room, 'w', 6, 2.0, 'screen_news', 2.4, 1.2);
  wallDecal(k, room, 'e', -3.4, 2.4, 'screen_comms', 2.4, 1.2);
  for (const [x, z] of [
    [14, 1],
    [26, 1],
    [14, -4.5],
    [26, -4.5],
    [14, 7.5],
    [26, 7.5],
  ])
    strip(k, x, z, H, 0, 'x', WHITE, 6, 10);
  light(k, 28.6, 1.8, 2, BLUE, 4, 7, 0, { pattern: 'buzz', strength: 0.15 });
  npc(k, 'cmdOperator', 12.6, 0, -1.8, PI);
  npc(k, 'cmdOperator', 23.2, 0, 7.6, PI);
  npc(k, 'cmdClerk', 16.8, 0, 7.6, PI);
}

function guard(k) {
  const room = 'guard';
  against(k, room, 'e', -19, 'lab_prototype_weapon_rack');
  against(k, room, 'e', -12, 'lab_prototype_weapon_rack');
  against(k, room, 'n', 13.6, 'res_tactical_gun_cabinet');
  against(k, room, 'n', 16.2, 'res_tactical_gun_cabinet');
  against(k, room, 'n', 26.6, 'res_tactical_gun_cabinet');
  against(k, room, 'w', -19.6, 'brk_lockers');
  against(k, room, 'w', -17.8, 'brk_lockers');
  against(k, room, 'w', -12.4, 'brk_lockers_open');
  put(k, 'brk_prep_table', 19.6, 0, -14.6, 0);
  put(k, 'trm_crate_secure', 25.6, 0, -9.4, 0.3);
  put(k, 'brk_ammo_3', 22.4, 0, -21.3, 0);
  k.neon(
    'lab_prototype_armory',
    29.985,
    3.2,
    -15.5,
    2.4,
    1.2,
    -Q,
    COLOR.amber,
    0.06,
  );
  decal(k, 'cmd_evil_hq', 20.2, 0.5, -21.985, 1.0, 0.5, 0);
  wallDecal(k, room, 'e', -8.6, 2.0, 'trm_top_secret', 1.6, 0.8);
  strip(k, 19, -14, H, 0, 'x', '#dfe6ff', 4, 9);
  light(k, 28.4, 1.6, -15.5, AMBER, 3, 6, 0);
  npc(k, 'terminalGuard', 21.8, 0, -12.4, 0);
  npc(k, 'terminalGuard', 14.4, 0, -9.2, Q);
}

/* ───────────── poziom podziemny ───────────── */

function citymon(k) {
  const room = 'citymon';
  for (const x of [-26, -20, -14])
    against(k, room, 'n', x, 'res_cctv_monitor_wall', { collide: false });
  for (const [x, feed] of [[-26, 'cmd_facilities'], [-20, 'cmd_city_map'], [-14, 'cmd_ops_graphs']])
    decal(k, feed, x, YB + 1.2, -21.71, 3.8, 2.19, 0);
  for (const x of [-26, -20, -14])
    put(k, 'res_security_console', x, YB, -18.4, 0);
  put(k, 'lab_briefing_holotable', -20, YB, -11.4, 0);
  for (const [tex, x, z, yaw] of [
    ['holo_kurogane', -20, -10.4, 0],
    ['holo_kurogane', -20, -12.4, PI],
    ['oc_telemetry', -19, -11.4, Q],
    ['oc_telemetry', -21, -11.4, -Q],
  ])
    k.holo(tex, x, YB + 2.1, z, 1.8, 0.9, yaw, COLOR.blue);
  wallDecal(k, room, 'w', -15, YB + 2.0, 'cmd_city_map', 6.4, 3.6);
  wallDecal(k, room, 'e', -19.4, -1.9, 'screen_res_radar', 1.8, 1.8);
  wallDecal(k, room, 's', -26, -2.0, 'screen_status', 2.6, 1.3);
  for (const x of [-26, -14])
    strip(k, x, -14, CB, YB, 'z', '#9db4ff', 3, 8, undefined, 'neon_blue');
  light(k, -20, YB + 2.2, -20, BLUE, 4, 9, YB);
  light(k, -12, YB + 1.8, -11, AMBER, 3, 6, YB, {
    pattern: 'pulse',
    strength: 0.2,
  });
  npc(k, 'cmdOperator', -26, YB, -14.1, PI); // przed stołem, nie w blacie
  npc(k, 'cmdOperator', -14, YB, -16.6, PI);
  npc(k, 'cmdOfficer', -17.6, YB, -11.4, Q);
}

function servers(k) {
  const room = 'servers';
  const rack = ['lab_cryo_server_rack', 'off_office_server_rack'];
  for (let i = 0; i < 10; i++) {
    const x = -28.8 + i * 1.5;
    if (x < -22.2 || x > -17.8) put(k, rack[i % 2], x, YB, -7.2, 0); // wolne drzwi serwerowni (x -21.1..-18.9)
    if (x < -23 || x > -21) put(k, rack[(i + 1) % 2], x, YB, 3.4, PI);
  }
  for (const x of [-26, -20, -14])
    put(k, 'trm_control_cabinet', x, YB, -2.6, Q);
  against(k, room, 'n', -13.8, 'off_office_server_rack');
  wallDecal(k, room, 's', -22, YB + 0.55, 'cmd_they_know', 1.2, 0.6);
  wallDecal(k, room, 'w', -3, YB + 2.2, 'screen_fus_grid', 1.6, 1.6);
  for (const x of [-26, -20, -14])
    strip(
      k,
      x,
      -2,
      CB,
      YB,
      'z',
      '#8fa8ff',
      3,
      8,
      { pattern: 'buzz', strength: 0.25 },
      'neon_blue',
    );
  light(k, -21, YB + 1.2, 0.4, BLUE, 3, 6, YB, {
    pattern: 'fail',
    strength: 0.35,
  });
  k.fx('steam', -29, YB + 0.4, -6.4, 0.3);
  npc(k, 'cmdOperator', -17, YB, 1.3, PI);
}

function comms(k) {
  const room = 'comms';
  for (const x of [14.4, 18.2, 24.6, 28.2])
    against(k, room, 'n', x, 'res_security_console');
  against(k, room, 'n', 21.4, 'lab_mainframe_console');
  wallDecal(k, room, 'n', 21.4, YB + 2.5, 'cmd_map_list', 2.4, 1.35);
  wallDecal(k, room, 'e', -15, YB + 2.0, 'screen_comms', 2.6, 1.3);
  put(k, 'off_office_server_rack', 28.6, YB, -10.6, 0);
  put(k, 'off_office_server_rack', 27.0, YB, -10.6, 0);
  put(k, 'pr_console', 15.6, YB, -11.4, 0);
  put(k, 'blm_hacker_desk', 22, YB, -12.6, PI);
  // Tajne przejście: regał stoi obok luki w ścianie za nim.
  put(k, 'blm_secret_shelf', 19.5, YB, -7.62, 0);
  strip(k, 16, -15, CB, YB, 'z', WHITE, 3, 8);
  strip(k, 25, -15, CB, YB, 'z', '#9db4ff', 3, 8, undefined, 'neon_blue');
  light(k, 14, YB + 1.8, -20.8, BLUE, 3, 6, YB);
  light(k, 21, YB + 1.8, -8.6, AMBER, 2, 5, YB, {
    pattern: 'buzz',
    strength: 0.2,
  });
  npc(k, 'cmdOperator', 21.4, YB, -19.6, PI);
  npc(k, 'cmdOperator', 16.3, YB, -19.6, PI);
}

function archive(k) {
  const room = 'archive';
  for (const z of [-5.4, -2.4, 0.6]) {
    put(k, 'trm_parcel_shelf', 17.2, YB, z, Q);
    put(k, 'trm_parcel_shelf', 22.4, YB, z, -Q);
  }
  against(k, room, 's', 20, 'vlt_card_catalog');
  against(k, room, 'e', -4, 'lab_classified_cabinet');
  against(k, room, 'e', 0, 'off_filing_cabinet');
  against(k, room, 'e', 2.8, 'lab_classified_cabinet');
  put(k, 'blm_plan_table', 26.4, YB, -2.6, Q);
  put(k, 'off_office_chair', 25.0, YB, -2.6, Q);
  decal(k, 'cmd_iskra_message', 26.18, YB + 0.813, -1.95, 0.4, 0.4, 0.2, 'floor');
  wallDecal(k, room, 'e', -5.4, YB + 2.2, 'cmd_broken_chains', 1.2, 1.6);
  wallDecal(k, room, 'n', 25, YB + 1.8, 'trm_top_secret', 1.6, 0.8);
  light(k, 24.4, YB + 1.4, -2.6, AMBER, 2.5, 5, YB, {
    pattern: 'buzz',
    strength: 0.3,
  });
  light(k, 20, YB + 2.6, -6.6, BLUE, 1.6, 4, YB);
  light(k, 26.4, YB + 1.7, -2.2, WARM, 1.4, 2.8, YB);
  npc(k, 'cmdClerk', 20, YB, 1.8, PI, 'cowering');
}

/* ───────────── uzupełnienie wyposażenia i światła ───────────── */

function dress(k) {
  // Hol: ławki, logo na ścianie, mocniejsze oświetlenie.
  put(k, 'mall_bench', -5.4, 0, 17.8, Q);
  put(k, 'mall_bench', 5.4, 0, 17.8, -Q);
  k.neon('mall_kurogane', -9.83, 3.1, 19.2, 2.4, 1.2, Q, COLOR.amber, 0.05);
  strip(k, 0, 20.2, H, 0, 'x', WHITE, 6, 11);
  strip(k, -4.5, 13.8, H, 0, 'x', WHITE, 5, 9);
  strip(k, 4.5, 13.8, H, 0, 'x', WHITE, 5, 9);
  // Kontrola.
  against(k, 'security', 'e', 10.6, 'off_filing_cabinet');
  put(k, 'res_ficus_planter', -8.8, 0, 5.2, 0);
  for (const x of [-6, 6]) strip(k, x, 7, H, 0, 'x', WHITE, 5, 9);
  // Sala odpraw.
  put(k, 'res_ficus_planter', -28.8, 0, 20.6, 0);
  put(k, 'res_ficus_planter', -11.2, 0, 11.2, 0);
  against(k, 'briefing', 'n', -27, 'off_whiteboard_wall', { collide: false, y: 1 });
  against(k, 'briefing', 'n', -14.6, 'off_whiteboard_wall', { collide: false, y: 1 });
  against(k, 'briefing', 'e', 20.4, 'off_coffee_machine');
  k.holo('oc_telemetry', -26.2, 2.1, 15.6, 2.4, 1.2, Q, COLOR.blue);
  for (const x of [-26, -20, -14]) strip(k, x, 12.2, H, 0, 'z', WHITE, 5, 9);
  for (const x of [-26, -20, -14]) strip(k, x, 19.8, H, 0, 'z', WHITE, 5, 9);
  // Monitoring.
  wallDecal(k, 'monitoring', 'n', -27, 1.45, 'screen_comms', 3.6, 1.8);
  wallDecal(k, 'monitoring', 'n', -14, 1.45, 'cmd_map_list', 3.6, 1.8);
  against(k, 'monitoring', 's', -27.4, 'off_office_server_rack');
  against(k, 'monitoring', 's', -26, 'off_office_server_rack');
  against(k, 'monitoring', 's', -17.6, 'blm_crt_stack'); // obok kanapy, nie w niej
  k.neon('fus_main_control_room', -10.17, 3.1, 6.4, 2, 1, -Q, COLOR.blue, 0.06);
  strip(k, -26, -2, H, 0, 'z', '#8dffa0', 3, 9, undefined, 'neon_green');
  strip(k, -26, 5, H, 0, 'z', '#8dffa0', 3, 9, undefined, 'neon_green');
  strip(k, -15, -3, H, 0, 'z', '#8dffa0', 3, 9, undefined, 'neon_green');
  put(k, 'off_lounge_sofa', -15, 0, 9.28, PI);
  put(k, 'res_side_table', -12.7, 0, 8.9, 0);
  // Planowanie.
  put(k, 'res_holo_globe_stand', -12.2, 0, -7.6, 0);
  put(k, 'off_lounge_sofa', -15.4, 0, -6.95, PI);
  put(k, 'res_coffee_table_marble', -15.4, 0, -9.2, 0);
  put(k, 'off_office_planter', -28.4, 0, -7.2, 0);
  against(k, 'planning', 'n', -23.6, 'lab_corkboard_evidence', {
    collide: false,
    y: 1,
  });
  for (const [x, z] of [
    [-26, -18],
    [-26, -9],
    [-14, -9],
    [-20, -19.5],
  ])
    strip(k, x, z, H, 0, 'x', WARM, 5, 10);
  // Biuro dowódcy.
  against(k, 'commander', 'n', 14, 'res_whisky_bar_counter');
  put(k, 'res_bar_stool', 12.8, 0, 12.2, PI);
  put(k, 'res_bar_stool', 15.2, 0, 12.2, PI);
  strip(k, 14, 18, H, 0, 'x', WARM, 5, 10);
  strip(k, 25, 12.6, H, 0, 'x', WARM, 4, 9);
  // Operatorzy i zbrojownia.
  against(k, 'operators', 'n', 11.5, 'off_office_planter');
  put(k, 'off_office_planter', 27, 0, -5.2, 0); // odstęp od biurka 0,65 m: za wąski, żeby gracz schował się tam przed wrogami
  put(k, 'brk_bench_press', 14.6, 0, -15.8, Q);
  put(k, 'brk_dumbbells', 12.2, 0, -12.9, 0);
  against(k, 'guard', 'n', 24.1, 'brk_rifle_rack');
  against(k, 'guard', 'w', -8.2, 'brk_uniform_shelf');
  put(k, 'trm_crate_secure', 28.2, 0, -8.0, 0);
  put(k, 'trm_pallet_wrapped', 12.6, 0, -7.4, 0.2);
  for (const [x, z] of [
    [14, -10],
    [26, -10],
    [14, -17],
    [26, -17],
  ])
    strip(k, x, z, H, 0, 'x', '#dfe6ff', 5, 10);
  // Poziom podziemny: mocniejsze niebieskie światło w salach roboczych.
  light(k, -20, YB + 2.4, -16, BLUE, 4, 9, YB);
  light(k, -20, YB + 2.4, 0.6, BLUE, 3, 7, YB);
  light(k, 20, YB + 2.4, -15, BLUE, 3, 8, YB);
}

/* ───────────── druga runda: ściany-akcenty, kolory pokoi, rekwizyty ───────────── */

/** Cienka świecąca listwa na ścianie pionowej (oś Z dla ścian W/E, oś X dla N/S). */
const wallLed = (k, x, y, z, along, len, mat) =>
  box(
    k,
    x,
    y,
    z,
    along === 'z' ? 0.06 : len,
    0.06,
    along === 'z' ? len : 0.06,
    mat,
    still,
  );

function dress2(k) {
  const GREEN = '#8dffa0',
    GOLD = '#ffd27a',
    RB = '#3d7bff';
  // Hol: logo Kurogane na ścianach i dwa ekrany informacyjne.
  wallDecal(k, 'entry', 'n', -6.2, 3.2, 'screen_news', 2.4, 1.2);
  wallDecal(k, 'entry', 'n', 6.2, 3.2, 'screen_missions', 2.4, 1.2);
  wallDecal(k, 'entry', 's', -6.4, 2.4, 'trm_kurogane_stencil', 3.6, 1.8);
  wallDecal(k, 'entry', 's', 6.4, 2.4, 'brk_emblem', 1.8, 1.8);
  wallDecal(k, 'entry', 'w', 17.6, 1.9, 'trm_kurogane_stencil', 2.0, 1.0);
  for (const x of [-2.6, 2.6]) wallLed(k, x, 0.1, 21.98, 'x', 2, 'neon_amber');
  light(k, -6.4, 2.4, 20.4, AMBER, 3, 6, 0);
  light(k, 6.4, 2.4, 20.4, BLUE, 3, 6, 0);
  // Odprawy: ekrany nad ścianą ekranową na krótszej ścianie, niebieska listwa.
  for (const [tex, z] of [
    ['screen_missions', 12.8],
    ['screen_comms', 15.6],
    ['screen_news', 18.4],
  ])
    decal(k, tex, -29.985, 3.15, z, 2.6, 1.3, Q);
  wallLed(k, -29.95, 2.5, 15.6, 'z', 8.6, 'neon_blue');
  wallLed(k, -29.95, 3.85, 15.6, 'z', 8.6, 'neon_blue');
  light(k, -27.6, 2.4, 13.4, RB, 5, 8, 0);
  light(k, -27.6, 2.4, 18.2, RB, 5, 8, 0);
  against(k, 'briefing', 'n', -23.4, 'off_filing_cabinet');
  against(k, 'briefing', 'n', -16.9, 'off_filing_cabinet');
  put(k, 'mall_trash_bin', -9.3, 0, 10.7, 0); // obok donicy z fikusem, nie w niej
  against(k, 'briefing', 'e', 18.2, 'mall_trash_bin');
  put(k, 'off_office_chair', -13.6, 0, 19.4, 2.2);
  put(k, 'res_side_table', -27.8, 0, 21.2, 0);
  // Monitoring: pełna ściana CCTV, zielona listwa i światło.
  wallLed(k, -29.95, 2.55, 2, 'z', 15.7, 'neon_green');
  wallLed(k, -29.95, 0.08, 2, 'z', 15.7, 'neon_green');
  light(k, -27.6, 2.0, -1.6, GREEN, 4, 9, 0);
  light(k, -27.6, 2.0, 5.6, GREEN, 4, 9, 0);
  against(k, 'monitoring', 'e', -3, 'off_filing_cabinet');
  against(k, 'monitoring', 'e', -0.6, 'mall_trash_bin');
  against(k, 'monitoring', 'n', -22, 'off_office_printer');
  put(k, 'res_ficus_planter', -11.4, 0, 9.0, 0);
  put(k, 'off_office_chair', -17.5, 0, -2.5, 1.0);
  // Planowanie: tablica ISKRA wielka, w bursztynowej oprawie, oświetlona.
  wallLed(k, -29.95, 3.7, -14, 'z', 6.2, 'neon_amber');
  wallLed(k, -29.95, 0.5, -14, 'z', 6.2, 'neon_amber');
  light(k, -27.8, 2.2, -14, '#ffbf5a', 5, 9, 0);
  light(k, -27.8, 3.2, -17, '#ffbf5a', 3, 6, 0);
  for (const x of [-17.2, -15])
    against(k, 'planning', 'n', x, 'off_filing_cabinet');
  against(k, 'planning', 'n', -12, 'res_ficus_planter');
  against(k, 'planning', 'e', -21, 'mall_trash_bin');
  against(k, 'planning', 'w', -20, 'off_coffee_machine');
  // Biuro: ciepła biel i złoto, lampa na stoliku i dokument za biurkiem.
  decal(k, 'cmd_broken_chains', 29.985, 1.9, 18.6, 1.2, 1.6, -Q);
  wallLed(k, 29.95, 2.85, 18.6, 'z', 1.4, 'neon_amber');
  light(k, 29.2, 2.7, 18.6, GOLD, 4, 4.5, 0);
  wallLed(k, 29.95, 3.75, 16, 'z', 8.6, 'neon_amber');
  put(k, 'res_ficus_planter', 27.8, 0, 21.0, 0);
  against(k, 'commander', 'n', 29, 'off_filing_cabinet');
  put(k, 'res_side_table', 12.4, 0, 19.8, 0);
  k.deco('res_table_lamp', 12.4, 0.55, 19.8, 0);
  light(k, 12.4, 1.2, 19.8, GOLD, 3, 4.5, 0);
  // Operatorzy: niebieski ekran-ściana z zieloną poświatą.
  decal(k, 'cmd_city_map', 29.985, 2.4, 1.4, 3.2, 1.8, -Q);
  wallLed(k, 29.95, 3.75, 2, 'z', 15.6, 'neon_blue');
  wallLed(k, 29.95, 1.3, 2, 'z', 15.6, 'neon_green');
  light(k, 28.4, 2.0, 6.4, '#6dff4a', 3, 7, 0);
  light(k, 28.4, 2.0, -3.4, RB, 4, 8, 0);
  against(k, 'operators', 'w', -3.6, 'mall_trash_bin'); // obok donicy w narożniku (x 11,5)
  // Zbrojownia: rząd szaf z bursztynową listwą.
  wallLed(k, 20, 2.65, -21.97, 'x', 15.6, 'neon_amber');
  light(k, 20, 2.1, -20.8, AMBER, 5, 9, 0);
  light(k, 14, 2.1, -20.8, AMBER, 3, 6, 0);
  against(k, 'guard', 's', 24.6, 'brk_ammo_2');
  put(k, 'brk_footlocker', 11.4, 0, -15.2, 0.2);
  against(k, 'guard', 's', 13.4, 'off_filing_cabinet');
  put(k, 'mall_trash_bin', 28.9, 0, -13.8, 0);
  // Centrum miasta: wielka mapa miasta w błękitnej oprawie.
  wallLed(k, -29.95, YB + 4.0, -15, 'z', 6.8, 'neon_blue');
  wallLed(k, -29.95, YB + 0.15, -15, 'z', 6.8, 'neon_blue');
  light(k, -27.8, YB + 2.2, -15, RB, 6, 9, YB);
  light(k, -27.8, YB + 2.2, -19, RB, 3, 6, YB);
  against(k, 'citymon', 's', -16, 'off_filing_cabinet');
  against(k, 'citymon', 's', -26, 'off_filing_cabinet');
  against(k, 'citymon', 'e', -10, 'off_coffee_machine');
  put(k, 'off_office_chair', -20, YB, -16.9, PI);
  put(k, 'mall_trash_bin', -28.9, YB, -9.0, 0);
}

export function build(k) {
  shell(k);
  entry(k);
  security(k);
  gallery(k);
  command(k);
  briefing(k);
  monitoring(k);
  planning(k);
  commander(k);
  operators(k);
  guard(k);
  citymon(k);
  servers(k);
  comms(k);
  archive(k);
  dress(k);
  dress2(k);
  life(k, { ROOMS, OPENINGS, light, YB, put });
  for (const [x, y, z] of [
    [-8.6, 0, 20.4],
    [8.6, 0, 14.0],
    [-28.4, 0, 11.4],
    [-29.4, 0, 8.6],
    [-28.4, 0, -8.6],
    [28.4, 0, 8.6],
    [12, 0, 21.0],
    [28.4, 0, -20.4],
    [-9, YB, -20.8],
    [-28.4, YB, -9.6],
    [-12, YB, 2.4],
    [28.4, YB, -15.4],
    [28.4, YB, 2.4],
    [8.8, YB, -19.6],
  ])
    k.hideSpots.push(vec(x, y, z));
}
