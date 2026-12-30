// Centrum badań biologicznych (run25): sterylne laboratoria Kurogane przejmowane przez eksperymenty.
// Hol pośrodku, na północy szklarnia i sala hodowli, wokół laboratoria. X na wschód, Z na południe.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const DECOR = JSON.parse(readFileSync(new URL('../../../src/world/decorBounds.json', import.meta.url), 'utf8'));
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2, PI = Math.PI;
const still = { walkable: false }, hidden = { visible: false, walkable: false };

export const START_X = 0, EXIT_X = 6;
const H = 3.8, BIG = 6.5;
const HEX = 'bio_floor_white', TILE = 'brk_tile', STONE = 'vlt_floor_stone', CEIL = 'mtr_ceiling', FO = 'bio_floor_overgrown', WP = 'bio_wall_panel', WO = 'bio_wall_overgrown';
const ALARM = '#ff9a2e', GREEN = '#7dff7a', BLUE = '#5f8dff';

export const ROOMS = {
  hall: { r: [-8, 8, -6, 20], h: BIG, floor: TILE, name: 'Główny hol laboratoryjny' },
  cell: { r: [-28, -16, 8, 20], h: H, floor: TILE, name: 'Laboratorium biologii komórkowej' },
  research: { r: [-16, -8, 8, 20], h: H, floor: STONE, name: 'Pokój badaczy' },
  storage: { r: [8, 16, 8, 20], h: H, floor: TILE, name: 'Magazyn substancji' },
  quarantine: { r: [16, 28, 8, 20], h: H, floor: HEX, name: 'Kwarantanna' },
  tech: { r: [-28, -16, -6, 8], h: H, floor: STONE, name: 'Zaplecze techniczne' },
  samples: { r: [-16, -8, -6, 8], h: H, floor: TILE, name: 'Próbki biologiczne' },
  observation: { r: [8, 16, -6, 8], h: H, floor: STONE, name: 'Pomieszczenie obserwacyjne' },
  genetics: { r: [16, 28, -6, 8], h: H, floor: TILE, name: 'Laboratorium genetyczne' },
  greenhouse: { r: [-28, -4, -20, -6], h: BIG, floor: FO, name: 'Szklarnia eksperymentalna' },
  growth: { r: [-4, 28, -20, -6], h: BIG, floor: FO, name: 'Sala hodowli organizmów' },
};

const O = (axis, at, c, w, y1 = 2.6, y0 = 0) => ({ axis, at, c, w, y0, y1 });
const OPENINGS = [
  O('z', -8, 14.5, 1.6), O('z', -8, 2.5, 2), O('z', 8, 14.5, 1.6), O('z', 8, 2.5, 2),
  O('x', -6, 0, 4, 3.6), O('x', -6, -6.5, 2), O('z', -16, 14.5, 1.6), O('x', 8, -22.5, 1.6),
  O('z', -16, 0.5, 1.6), O('x', -6, -22.5, 2), O('x', -6, -12.5, 1.6), O('z', 16, 14.5, 1.6),
  O('x', 8, 22.5, 1.6), O('z', 16, 0.5, 1.6), O('x', -6, 22.5, 2), O('x', 8, 12.5, 1.6),
  O('x', -6, 12, 6, 2.6, 0.9), O('z', -4, -10.5, 2, 3),
];
const WALLS = [
  ['x', 8, -28, -8, H, WP], ['x', 8, 8, 28, H, WP],
  ['x', -6, -28, -8, BIG, WO], ['x', -6, -8, 8, BIG, WP], ['x', -6, 8, 28, BIG, WO],
  ['z', -16, -6, 20, H, WP], ['z', -8, -6, 20, BIG, WP], ['z', 8, -6, 20, BIG, WP], ['z', 16, -6, 20, H, WP],
  ['z', -4, -20, -6, BIG, 'glass_clear'],
  ['x', -6.01, 9, 15, 0, 'glass_clear'],
];

function wall(k, [axis, at, a, b, h, material]) {
  const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b && o.w > 0.1);
  segmentedWall(k, axis, at, a, b, 0, h, material, cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]), material === 'glass_clear' ? 0.12 : 0.3);
  // Stalowe ościeżnice śluz ze świetlną listwą w świetle otworu.
  for (const o of cuts) {
    const place = (c, y, w, hh, d, m) =>
      axis === 'x' ? box(k, c, y, at, w, hh, d, m, still) : box(k, at, y, c, d, hh, w, m, still);
    const mid = (o.y0 + o.y1) / 2, tall = o.y1 - o.y0;
    for (const s of [-1, 1]) {
      place(o.c + s * (o.w / 2 + 0.044), mid, 0.1, tall, 0.62, 'bio_frame');
      place(o.c + s * (o.w / 2 - 0.006), mid, 0.02, tall, 0.05, o.y0 ? 'light_white' : 'neon_green');
    }
    place(o.c, o.y1 + 0.054, o.w + 0.2, 0.14, 0.62, 'bio_frame');
    if (o.y0) place(o.c, o.y0 - 0.034, o.w + 0.2, 0.08, 0.62, 'bio_frame');
  }
}
/** Okładziny: moduły 3 m (`run25_wall_*`) na podkładzie z płyt albo żywego mchu. */
const LAB = 'run25_wall_lab', PIPES = 'run25_wall_pipes', JARS = 'run25_wall_specimen', TORN = 'run25_wall_broken';
const CLAD = {
  hall: { modules: [LAB, JARS, LAB, PIPES], base: 'run25_wall' },
  cell: { modules: [LAB, LAB, JARS], base: 'run25_wall' },
  samples: { modules: [JARS, TORN, LAB], base: 'run25_wall' },
  genetics: { modules: [JARS, LAB, LAB], base: 'run25_wall' },
  quarantine: { modules: [LAB, TORN, LAB], base: 'run25_wall' },
  tech: { modules: [PIPES, PIPES, TORN], base: 'run25_wall' },
  growth: { modules: [LAB, JARS, TORN, LAB, PIPES], base: 'run25_wall', skip: 'we' },
  greenhouse: { base: 'run25_moss', skip: 'e' },
  research: { modules: [LAB], base: 'run25_wall' },
  storage: { modules: [LAB, PIPES], base: 'run25_wall' },
  observation: { modules: [LAB, LAB, JARS], base: 'run25_wall' },
};
const EDGE = { n: ['x', 2, 0, 1, 1, 0], s: ['x', 3, 0, 1, -1, PI], w: ['z', 0, 2, 3, 1, Q], e: ['z', 1, 2, 3, -1, -Q] };
function clad(k, id, salt) {
  const { r, h } = ROOMS[id], { modules, base, skip = '' } = CLAD[id];
  let n = salt;
  for (const [side, [axis, i, u0, u1, sign, yaw]] of Object.entries(EDGE)) {
    const at = r[i], a = r[u0], b = r[u1];
    if (id === 'greenhouse' && side === 'e') continue; // szklana ściana
    if (id === 'growth' && side === 'w') continue;
    const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b);
    const face = at + sign * faceOffset(id, side);
    const gaps = cuts.map((o) => [o.c - o.w / 2 - 0.1, o.c + o.w / 2 + 0.1, o.y0 ? o.y0 - 0.08 : 0, o.y1 + 0.14]);
    if (id === 'hall' && side === 's') gaps.push([START_X - 1.6, START_X + 1.6, 0, 3.3]);
    if (id === 'growth' && side === 'n') gaps.push([EXIT_X - 1.6, EXIT_X + 1.6, 0, 3.3]);
    segmentedWall(k, axis, face + sign * 0.01, a + 0.15, b - 0.15, 0, h, base, gaps, 0.02);
    if (h === BIG) box(k, axis === 'x' ? (a + b) / 2 : face + sign * 0.06, 3.92, axis === 'x' ? face + sign * 0.06 : (a + b) / 2, axis === 'x' ? b - a - 0.4 : 0.1, 0.22, axis === 'x' ? 0.1 : b - a - 0.4, 'bio_frame', still);
    if (!modules || skip.includes(side)) continue;
    let from = a + 0.15;
    const inner = face + sign * 0.02;
    const free = id === 'hall' && side === 'w' ? [[-5.8, -4.2]] : []; // drzwi do próbek stoją tuż przy tej ścianie
    for (const [p, q] of [...free, ...gaps.map((g) => [g[0], g[1]]).sort((x, y) => x[0] - y[0]), [b - 0.15, b]]) {
      const count = Math.floor((p - from + 0.001) / 3), rest = (p - from - count * 3) / 2;
      for (let j = 0; j < count; j++) {
        const c = from + rest + 1.5 + j * 3;
        const model = modules[n++ % modules.length];
        k.deco(model, axis === 'x' ? c : inner, 0, axis === 'x' ? inner : c, yaw);
      }
      from = Math.max(from, q);
    }
  }
}
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = bounds(model);
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  if (model.startsWith('brc_plant_')) {
    box(k, x, 0.39, z, 0.82, 0.78, 0.82, 'metal', { ...hidden, bullets: false });
    return;
  }
  box(k, x + cx * Math.cos(yaw) + cz * Math.sin(yaw), y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw), odd ? d : w, h, odd ? w : d, 'metal', hidden);
}
const OUTER = { x0: -28, x1: 28, z0: -20, z1: 20 };
// Grubość powierzchni ściany od krawędzi pokoju: wewnętrzne ściany mają 0,15 m, obwód zaczyna się równo na granicy mapy.
const faceOffset = (room, side) => {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const outer = { w: x0 === OUTER.x0, e: x1 === OUTER.x1, n: z0 === OUTER.z0, s: z1 === OUTER.z1 }[side];
  return outer ? 0 : 0.15;
};
function against(k, room, side, along, model, { collide = true, gap = CLAD[room].modules && !CLAD[room].skip?.includes(side) ? 0.16 : 0.04 } = {}) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const back = -bounds(model).min[2] + gap + faceOffset(room, side);
  const [x, z, yaw] = { n: [along, z0 + back, 0], s: [along, z1 - back, PI], w: [x0 + back, along, Q], e: [x1 - back, along, -Q] }[side];
  if (collide) put(k, model, x, 0, z, yaw);
  else k.deco(model, x, 0, z, yaw);
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1) {
  const folder = /^(bio_(iskra_terminal|growth_monitor)|run25_screen)/.test(texture) ? 'screens' : /^(bio_|run25_chart)/.test(texture) ? 'posters' : undefined;
  k.decals.push({ texture, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity });
}
function wallDecal(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r, f = faceOffset(room, side) + (CLAD[room].modules && !CLAD[room].skip?.includes(side) && y < H ? (w < 0.36 ? 0.1 : 0.27) : texture === 'bio_nature_way' ? 0.13 : 0.07); // malunek przed listwą, która cięła napis
  const [x, z, yaw] = { n: [along, z0 + f, 0], s: [along, z1 - f, PI], w: [x0 + f, along, Q], e: [x1 - f, along, -Q] }[side];
  decal(k, texture, x, y, z, w, h, yaw);
  // Ramka na wspornikach: plansza nie wisi przed okładziną.
  if (w < 0.36) return;
  const depth = f - faceOffset(room, side) - 0.03, back = depth / 2 + 0.015;
  const flat = side === 'n' || side === 's', dir = side === 'n' || side === 'w' ? -1 : 1;
  box(k, flat ? x : x + dir * back, y, flat ? z + dir * back : z, flat ? w + 0.1 : depth, h + 0.1, flat ? depth : w + 0.1, 'bio_frame', still);
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, { floorY: 0, ...(flicker ? { flicker } : {}) });
const npc = (k, id, x, z, yaw, state) => k.civilians.push({ id, position: vec(x, 0, z), yaw, ...(state ? { state } : {}) });
const PANELS = [];
/** Oprawa sufitowa bez źródła światła (czyste świecące płyty); `strip` dodaje do niej światło punktowe. */
function panel(k, x, z, h, along = 'x', len = 2.2) {
  box(k, x, h - 0.03, z, along === 'x' ? len : 0.25, 0.05, along === 'x' ? 0.25 : len, 'light_white', { ceiling: true, walkable: false });
}
function strip(k, x, z, h, along = 'x', color = '#eef4ff', power = 5, range = 8, flicker) {
  PANELS.push([x, z]);
  panel(k, x, z, h, along);
  light(k, x, h - 0.5, z, color, power, range, flicker);
}
const alarm = (k, x, y, z) => {
  box(k, x, y, z, 0.18, 0.18, 0.18, 'neon_amber', still);
  light(k, x, y - 0.2, z, ALARM, 4, 7, { pattern: 'pulse', strength: 0.8 });
};
/** Element na ścianie bez kolizji (pnącza, grzyby) w jej płaszczyźnie. */
const wallDeco = (k, room, side, along, model) => against(k, room, side, along, model, { collide: false, gap: 0.05 });
const hang = (k, x, z, h, yaw = 0, model = 'run25_hang') => k.deco(model, x, h, z, yaw);

/** Posadzka holu: płytki HEX w ciemnej ramie prowadzą od drzwi przez bramkę do organizmu. */
function hallFloor(k) {
  const [x0, x1, z0, z1] = ROOMS.hall.r, a = 9.6, w = 2.1, f = 2.25;
  deck(k, R(x0, x1, z0, a), 0, TILE);
  deck(k, R(x0, -f, a, z1), 0, TILE);
  deck(k, R(f, x1, a, z1), 0, TILE);
  deck(k, R(-f, f, a, a + 0.15), 0, 'bio_frame');
  deck(k, R(-f, -w, a + 0.15, z1), 0, 'bio_frame');
  deck(k, R(w, f, a + 0.15, z1), 0, 'bio_frame');
  deck(k, R(-w, w, a + 0.15, z1), 0, HEX);
}

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    if (room === ROOMS.hall) hallFloor(k);
    else deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0, x1, z0, z1), room.h, room.h + 0.4, CEIL, { ceiling: true, walkable: false });
  }
  for (const w of WALLS) if (w[4] > 0) wall(k, w);
  Object.keys(CLAD).forEach((id, i) => clad(k, id, i));
  box(k, 12, 1.75, -6, 6, 1.7, 0.06, 'glass_clear', still);
  k.perimeter({ heights: [BIG + 0.6], thickness: 1.2, material: WP });
}

/** Strop z płyt: listwy co ~3 m wzdłuż osi Z i rzędy świecących płyt między nimi (pokoje przejęte mają je rzadziej). */
function ceilings(k) {
  const sparse = new Set(['greenhouse', 'growth']);
  for (const [name, room] of Object.entries(ROOMS)) {
    const [x0, x1, z0, z1] = room.r, w = x1 - x0, d = z1 - z0, h = room.h;
    const n = Math.max(2, Math.round(w / 3)), m = Math.max(1, Math.round(d / 5));
    const beam = h === BIG ? [0.2, 0.22, 'bio_frame'] : [0.12, 0.09, 'bio_white'];
    for (let i = 1; i < n; i++)
      box(k, x0 + (w * i) / n, h - beam[1] / 2, (z0 + z1) / 2, beam[0], beam[1], d - 0.3, beam[2], { ceiling: true, walkable: false });
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        if ((i + j) % 2 && !sparse.has(name)) continue;
        if (sparse.has(name) && (i * 3 + j * 5) % 4) continue;
        const x = x0 + (w * (i + 0.5)) / n, z = z0 + (d * (j + 0.5)) / m;
        if (PANELS.some(([px, pz]) => Math.abs(px - x) < 2 && Math.abs(pz - z) < 1.2)) continue;
        panel(k, x, z, h, 'x', Math.min(2.2, w / n - 0.5));
      }
  }
}

/* ───────────── hol ───────────── */

function hall(k) {
  put(k, 'lab_bio_scanner_gate', 0, 0, 15, 0);
  // Monitory biurka są po stronie lokalnego +Z: patrzą na strażnika pod ścianą, ten patrzy na hol.
  put(k, 'lab_security_desk', -5, 0, 11, -Q);
  put(k, 'off_office_chair', -6.2, 0, 11, Q);
  heart(k);
  put(k, 'run25_tank_jelly', 6.6, 0, 5.4, 0);
  put(k, 'run25_tank_bloom', -6.6, 0, 5.4, 0);
  put(k, 'run25_trap', 6.7, 0, 18.7, PI);
  put(k, 'brc_plant_low', -6, 0, 17.4, 1);
  put(k, 'brc_robot_broken', 2.6, 0, -2.4, 0.6);
  k.deco('brc_roots', -3, 0, -4.2, 0.2);
  against(k, 'hall', 'e', 10.2, 'off_lounge_sofa');
  against(k, 'hall', 'e', 12.3, 'blk_plant');
  against(k, 'hall', 'w', 8.2, 'bw_info_totem');
  put(k, 'run25_trap', 6.45, 0, -4.3, PI);
  k.deco('brc_fungus', -4.6, 0, -1.6, 0.8);
  wallDeco(k, 'hall', 'n', 5.4, 'run25_vines_a');
  for (const z of [4, 12]) box(k, 0, BIG - 0.5, z, 15.6, 0.3, 0.3, 'bio_frame', { ceiling: true, walkable: false });
  wallDecal(k, 'hall', 'e', 0, 5.2, 'run25_screen', 3.2, 1.8);
  wallDecal(k, 'hall', 'w', 0, 5.2, 'run25_screen', 3.2, 1.8);
  wallDecal(k, 'hall', 'w', 9.6, 5.25, 'bio_nature_way', 4.4, 2.2);
  wallDecal(k, 'hall', 'e', 10.2, 5.25, 'run25_chart', 1.7, 2.26);
  box(k, 0, 4.75, -5.7, 4.2, 1.15, 0.14, 'bio_frame', still);
  decal(k, 'bio_sign_eden', 0, 4.75, -5.615, 4, 1, 0);
  light(k, 0, 4.6, -5.15, GREEN, 5, 5);
  for (const z of [16, 0]) strip(k, 0, z, BIG, 'x', '#eef4ff', 7, 11, z === 0 ? { pattern: 'fail', strength: 0.45 } : undefined);
  light(k, 6.2, 1.4, 5.4, BLUE, 5, 6);
  light(k, -6.2, 1.4, 5.4, GREEN, 5, 6);
  alarm(k, -7.7, 4.6, -3);
  entryZone(k);
  npc(k, 'scientist', -6.4, 9.6, Q, 'cowering');
  npc(k, 'scientist', 3.4, -0.6, 2.2, 'dead');
}

/** Śluza wejściowa: herb i pas prowadzący do bramki, natryski po bokach, szafki obsługi, plansze i pnącza nad okładziną. */
function entryZone(k) {
  decal(k, 'off_kurogane_floor_crest', 0, 0.018, 17.8, 3, 3, 0, 'floor');
  for (const z of [13.5, 16.05]) decal(k, 'floor_hazard', 0, 0.0185, z, 3, 0.5, 0, 'floor');
  for (const s of [-1, 1]) put(k, 'lab_decon_shower', s * 2.75, 0, 15, 0);
  against(k, 'hall', 's', 4, 'lab_hazmat_suit_rack');
  against(k, 'hall', 's', -6.3, 'lab_locker_bank');
  put(k, 'lab_locker_bench', 3.8, 0, 17.6, 0);
  k.deco('brc_roots_b', 4.6, 0, 12.6, 0.5);
  k.deco('brc_roots', -3.4, 0, 12.9, 2.7);
  k.deco('brc_fungus', -3, 0, 10.6, 2.1);
  wallDecal(k, 'hall', 's', 0, 5.2, 'bio_hazard_sign', 3, 1.5);
  wallDecal(k, 'hall', 's', -5, 5.2, 'bio_growth_monitor', 3.2, 1.8);
  wallDecal(k, 'hall', 's', 5, 5.2, 'run25_screen', 3.2, 1.8);
  for (const [side, z] of [['w', 17], ['e', 17.2]]) {
    const x = side === 'w' ? ROOMS.hall.r[0] + 0.2 : ROOMS.hall.r[1] - 0.2;
    k.deco('run25_vines_low_a', x, 2.8, z, side === 'w' ? Q : -Q);
  }
  hang(k, -4.6, 13.6, BIG, 0.7);
  hang(k, 5.2, 15.6, BIG, 2.2);
  light(k, 0, BIG - 0.55, 17.4, '#ffd9a0', 9, 8);
}

/** Organizm matka: rozsadzony zbiornik pośrodku holu, punkt centralny i osłona. */
const HEART_Z = 6.2;
function heart(k) {
  k.deco('run25_heart', 0, 0, HEART_Z, 0);
  for (const [w, d] of [[4.5, 1.8], [3.4, 3.4], [1.8, 4.5]]) {
    box(k, 0, 0.25, HEART_Z, w, 0.5, d, 'metal', hidden);
    box(k, 0, 2.3, HEART_Z, w === 4.5 ? w : w * 0.87, 3.6, d * 0.87, 'metal', hidden);
  }
  k.light(0, 5.7, HEART_Z, ALARM, 16, 10, { priority: 10 });
  k.light(2.6, 1.9, HEART_Z + 2.6, GREEN, 12, 9, { floorY: 0, priority: 9 });
  k.light(-2.6, 1.9, HEART_Z - 2.6, '#8a5cff', 12, 9, { floorY: 0, priority: 9 });
  k.fx('drip', 1.8, BIG - 0.4, HEART_Z + 1.6, 0.4);
  k.fx('steam', -2.4, 0.3, HEART_Z + 1.8, 0.4);
}

/* ───────────── laboratoria ───────────── */

function cellLab(k) {
  for (const x of [-25.5, -20.5]) against(k, 'cell', 'n', x, 'brc_microscope_bench');
  put(k, 'brc_microscope_bench', -22, 0, 15, PI);
  against(k, 'cell', 'w', 16, 'lab_chem_fume_hood');
  against(k, 'cell', 'w', 11.4, 'brc_sample_rack_b');
  against(k, 'cell', 's', -26.4, 'bw_sample_fridge');
  against(k, 'cell', 's', -18.4, 'lab_centrifuge_bench');
  against(k, 'cell', 's', -22.4, 'lab_classified_cabinet');
  put(k, 'off_office_chair', -22.4, 0, 13.6, 0.4);
  k.deco('brc_fungus', -24, 0, 12.4, 0.3);
  put(k, 'bw_med_cart', -18, 0, 11, 0.4);
  k.deco('brc_roots_b', -26, 0, 18.2, 0.2);
  wallDeco(k, 'cell', 'w', 17.8, 'run25_vines_low_b');
  wallDecal(k, 'cell', 's', -20.4, 2.3, 'run25_chart', 1.2, 1.6);
  wallDecal(k, 'cell', 'n', -17.8, 1.9, 'bio_growth_monitor', 0.8, 0.45);
  strip(k, -22, 13, H);
  light(k, -25.5, 1.4, 9, GREEN, 2.5, 4, { pattern: 'buzz', strength: 0.3 });
  npc(k, 'scientist', -20.5, 10, PI);
}

function research(k) {
  put(k, 'blk_desk', -12, 0, 18.8, PI);
  put(k, 'off_office_chair', -12, 0, 17.6, 0.3);
  put(k, 'blk_sofa', -14.6, 0, 11, Q);
  put(k, 'off_coffee_machine', -9, 0, 9, -Q);
  against(k, 'research', 'w', 17, 'blk_bookshelf');
  against(k, 'research', 's', -14.6, 'off_filing_cabinet');
  put(k, 'blk_plant', -15.2, 0, 8.9, 0);
  k.deco('blk_papers', -11.4, 0, 13, 0.4);
  wallDecal(k, 'research', 's', -12.6, 2, 'bio_never_life', 0.35, 0.35);
  wallDecal(k, 'research', 'e', 17.6, 1.7, 'bio_never_life', 0.5, 0.5);
  wallDecal(k, 'research', 'w', 13, 1.6, 'bio_run3_memo', 0.45, 0.45);
  against(k, 'research', 'n', -12, 'off_whiteboard_wall', { collide: false });
  against(k, 'research', 'e', 11.5, 'lab_locker_bank');
  put(k, 'blk_dining_table', -12.6, 0, 14.4, 0.2);
  for (const [x, z, yaw] of [[-13.4, 14.4, Q], [-11.8, 14.4, -Q]]) put(k, 'blk_dining_chair', x, 0, z, yaw);
  k.deco('blk_chair_fallen', -10.4, 0, 16.4, 1.2);
  k.deco('blk_bags', -9.2, 0, 19.2, 0.3);
  strip(k, -12, 14, H, 'z', '#fff1d6', 4, 7);
  npc(k, 'scientist', -14.4, 12.4, Q, 'dead');
}

function storage(k) {
  for (const x of [9.8, 12, 14.2]) against(k, 'storage', 's', x, 'brc_sample_rack' + (x === 12 ? '_b' : ''));
  against(k, 'storage', 'n', 14, 'lab_classified_cabinet');
  against(k, 'storage', 'w', 18, 'trm_parcel_shelf');
  against(k, 'storage', 'w', 10.6, 'trm_parcel_shelf_b');
  against(k, 'storage', 'e', 18, 'trm_parcel_shelf_b');
  put(k, 'trm_crate_bio', 10.4, 0, 12.6, 0.2);
  put(k, 'trm_crate_bio', 13.6, 0, 11.6, -0.3);
  put(k, 'trm_crate_secure', 13.4, 0, 16.4, 0.5);
  k.deco('brc_fungus_b', 12, 0, 14.6, 0.6);
  wallDecal(k, 'storage', 'e', 12.6, 1.9, 'bio_hazard_sign', 0.9, 0.6);
  wallDecal(k, 'storage', 's', 10.4, 2.45, 'bio_project_eden', 0.36, 0.48);
  alarm(k, 12, H - 0.3, 9);
  strip(k, 12, 15, H, 'x', '#eef4ff', 3, 6, { pattern: 'buzz', strength: 0.3 });
}

function quarantine(k) {
  put(k, 'lab_decon_shower', 22.5, 0, 9.6, 0);
  for (let x = 20.2; x <= 23.81; x += 0.3) box(k, x, 1.7, 16.4, 0.05, 3.4, 0.05, 'metal', still);
  for (const x of [20.1, 23.9]) box(k, x, H / 2, 16.4, 0.14, H, 0.18, 'bio_frame', still);
  box(k, 22, 3.45, 16.4, 3.8, 0.1, 0.1, 'metal', still);
  put(k, 'pr_bunk', 19.4, 0, 18.6, Q);
  put(k, 'pr_bunk_broken', 25, 0, 18.6, Q);
  put(k, 'bw_treatment_bed', 19.2, 0, 11.4, 0);
  against(k, 'quarantine', 'e', 12, 'lab_hazmat_suit_rack');
  against(k, 'quarantine', 'n', 26.2, 'bw_sample_fridge');
  k.deco('brc_roots_b', 22, 0, 18.4, 0);
  k.deco('brc_fungus', 26, 0, 13, 0.8);
  wallDeco(k, 'quarantine', 'e', 17.6, 'run25_vines_low_a');
  hang(k, 20, 13, H, 0.5);
  for (const x of [18.6, 25.4]) alarm(k, x, H - 0.3, 14);
  alarm(k, 22, H - 0.3, 18);
  npc(k, 'scientist', 19.4, 17.4, Q, 'dead');
  npc(k, 'scientist', 26.6, 10.4, -2.4, 'cowering');
}

function tech(k) {
  for (const z of [-4, -1.4, 1.2]) against(k, 'tech', 'w', z, 'lab_cryo_server_rack');
  put(k, 'city_generator', -18.4, 0, 6.2, 0);
  against(k, 'tech', 'n', -19, 'trm_control_cabinet');
  against(k, 'tech', 's', -24.6, 'brc_root_pipes');
  wallDeco(k, 'tech', 'n', -26, 'run25_vines_low_a');
  wallDeco(k, 'tech', 'w', 5, 'run25_vines_low_b');
  wallDeco(k, 'tech', 's', -26.1, 'run25_vines_low_b');
  hang(k, -24, -1, H, 0.3);
  hang(k, -19, 3, H, 1.2);
  wallDecal(k, 'tech', 'e', -3, 2.75, 'bio_hazard_sign', 0.9, 0.6);
  strip(k, -22, 1, H, 'z', '#cfe0ff', 4, 7, { pattern: 'buzz', strength: 0.35 });
  k.fx('sparks', -18.4, 1.4, 6.2, 0.4);
  against(k, 'tech', 'e', -3, 'lab_hazmat_suit_rack');
  for (const y of [3.24, 3.48]) box(k, -22, y, 7.54, 11.6, 0.14, 0.14, 'metal', still);
  put(k, 'trm_tool_cart', -22, 0, 4.4, 0.5);
  put(k, 'brc_robot_broken', -24.6, 0, 3, 1.8);
  k.fx('steam', -24, 0.6, 7.4, 0.4);
}

function samples(k) {
  for (const z of [-4, -1.8, 3.4, 5.4]) against(k, 'samples', 'w', z, 'bw_sample_fridge');
  against(k, 'samples', 'e', 6, 'brc_sample_rack');
  against(k, 'samples', 'e', -1.5, 'brc_sample_rack_b');
  put(k, 'brc_tank_broken', -11.4, 0, -2.6, 0.3);
  put(k, 'brc_microscope_bench', -12.6, 0, 3.4, 0);
  decal(k, 'oil_stain', -11.4, 0.01, -1.2, 1.8, 1.4, 0.7, 'floor', 0.8);
  k.deco('brc_fungus_b', -10.2, 0, -4.4, 0.2);
  k.deco('blk_shards', -10.6, 0.01, -1.4, 0.5);
  k.deco('brc_fungus', -14.4, 0, -5, 0.6); // pnącze 3,7 m zachodziło na drzwi
  wallDeco(k, 'samples', 'n', -9.9, 'run25_vines_low_b');
  wallDeco(k, 'samples', 's', -10.4, 'run25_vines_low_a');
  hang(k, -13.35, 0.4, H, 0.8);
  hang(k, -10.2, 4.3, H, 2.2);
  strip(k, -12, 1, H, 'z', '#eef4ff', 4, 7);
  light(k, -11.4, 1.2, -2.6, '#8a5cff', 3, 5);
}

function observation(k) {
  put(k, 'lab_mainframe_console', 12, 0, -4.4, 0);
  put(k, 'off_office_chair', 11, 0, -3, PI);
  put(k, 'off_office_chair', 13.4, 0, -2.6, PI + 0.5);
  against(k, 'observation', 'e', 4, 'lab_corkboard_evidence', { collide: false });
  against(k, 'observation', 'w', -1, 'off_office_server_rack');
  against(k, 'observation', 'w', -2.3, 'off_office_server_rack');
  put(k, 'blk_plant', 15.45, 0, 7.45, 0);
  // Obiekt ISKRA: zbiornik obserwacyjny na środku, przed konsolą.
  put(k, 'run25_tank_sleeper', 12, 0, 2.6, PI);
  light(k, 12, 1.6, 1.4, '#8a5cff', 8, 6);
  wallDecal(k, 'observation', 'e', -3, 1.7, 'bio_iskra_terminal', 1.6, 0.9);
  wallDecal(k, 'observation', 'w', -4.3, 1.6, 'bio_growth_monitor', 1, 0.56);
  strip(k, 12, 2, H, 'x', '#dfe6ff', 3.5, 7);
  light(k, 12, 1.4, -4, BLUE, 3, 5);
  npc(k, 'scientist', 14.6, 5.6, -2.4, 'cowering');
  against(k, 'observation', 's', 10, 'lab_classified_cabinet');
  against(k, 'observation', 'w', 5.5, 'bw_sample_fridge');
  k.deco('blk_papers', 12, 0, 1, 0.6);
}

function genetics(k) {
  put(k, 'lab_briefing_holotable', 22, 0, 1, 0);
  k.holo('holo_helixa', 22, 2.4, 1, 1.6, 1.6, 0, COLOR.green);
  for (const x of [18.5, 25.5]) against(k, 'genetics', 'n', x, 'brc_microscope_bench');
  against(k, 'genetics', 'e', 4.6, 'lab_chem_fume_hood');
  against(k, 'genetics', 's', 18.8, 'lab_centrifuge_bench');
  against(k, 'genetics', 's', 26, 'bw_sample_fridge');
  put(k, 'run25_tank_bloom', 18, 0, 6, 0);
  put(k, 'brc_plant_low_b', 26.4, 0, -3.6, 0.4);
  put(k, 'brc_sample_rack_b', 27.5, 0, 6.85, -Q);
  put(k, 'bw_med_cart', 18.4, 0, -3.4, 0.6);
  wallDecal(k, 'genetics', 'e', -0.6, 2.2, 'run25_screen', 2.6, 1.46);
  wallDecal(k, 'genetics', 'e', 1.6, 2.1, 'run25_chart', 1.05, 1.4);
  strip(k, 22, 4, H);
  light(k, 22, 2, 1, GREEN, 4, 6);
  npc(k, 'scientist', 20.4, 2.4, 2, undefined);
}

function greenhouse(k) {
  // Szklarnia: rośliny nietypowych kształtów rozsadzają donice, pnącza i korzenie wchodzą na białe ściany.
  for (const [m, x, z, yaw] of [
    ['bio_banana', -24.4, -16.6, 0], ['bio_palm_low', -9, -17.05, 1.2], ['bio_bamboo', -26.4, -8.6, 0], ['bio_bush_blue', -14, -8.6, 0.6],
  ]) {
    // Ogranicznik rabaty i pień, korona pozostaje przepuszczalna.
    const width = m === 'bio_bamboo' ? 1.65 : 1.16;
    box(k, x, 0.14, z, width, 0.28, width, 'bio_frame', still);
    box(k, x, 0.29, z, width - 0.12, 0.04, width - 0.12, FO, still);
    k.deco(m, x, 0.3, z, yaw);
    const trunk = m === 'bio_bamboo' ? 1.2 : 0.27;
    box(k, x, 0.9, z, trunk, 1.2, trunk, 'metal', { ...hidden, bullets: false });
  }
  for (const [m, x, z] of [
    ['run25_trap', -19, -12], ['brc_plant_tall_b', -12.6, -14.6], ['brc_plant_low', -22.6, -9], ['brc_plant_low_b', -6.6, -9.4], ['run25_trap', -16, -17.4],
  ]) put(k, m, x, 0, z, x);
  for (const [m, x, z, yaw] of [
    ['bio_fern', -20.6, -15, 0], ['bio_fern_lime', -10.6, -11.6, 1], ['brc_roots', -15, -12.4, 0.3], ['brc_roots_b', -22.4, -18.5, 0], ['brc_fungus', -13.4, -18.4, 0],
    ['brc_roots', -7, -14, 2.4], ['brc_fungus', -17.6, -7.4, 2],
  ]) k.deco(m, x, 0, z, yaw);
  for (const [m, x, z] of [['bio_mushrooms', -17, -9.6], ['bio_flowers_violet', -25.6, -12.4], ['bio_flowers_gold', -8, -12.8]]) put(k, m, x, 0, z, 0);
  for (const x of [-22, -15]) {
    k.deco('bio_grow_lamp', x, 0, -13.6, 0);
    box(k, x, 2.5, -13.6, 0.3, 5, 0.3, 'metal', hidden);
  }
  // Pnącza i grzyby na ścianach.
  for (const [side, along, m] of [
    ['n', -25.3, 'run25_vines_a'], ['n', -21.2, 'run25_vines_low_b'], ['n', -10.2, 'run25_vines_a'], ['n', -5.6, 'run25_vines_a'],
    ['w', -17.2, 'run25_vines_a'], ['w', -10.4, 'run25_vines_a'],
    ['s', -25.4, 'run25_vines_a'], ['s', -17.6, 'run25_vines_a'], ['s', -10.1, 'run25_vines_low_b'],
  ]) wallDeco(k, 'greenhouse', side, along, m);
  for (const [x, z, yaw] of [[-24, -9, 0.3], [-18, -15, 1.1], [-14, -10, 2], [-9, -16, 0.7], [-26, -17, 2.4], [-21, -12, 1.6], [-6, -12, 0.2]]) hang(k, x, z, BIG, yaw);
  wallDecal(k, 'greenhouse', 'n', -16, 4.83, 'bio_nature_way', 5.4, 2.7);
  light(k, -22, 4.4, -13.6, '#b9ff8a', 8, 11);
  light(k, -15, 4.4, -13.6, '#b9ff8a', 8, 11);
  light(k, -8, 2.6, -18, '#ffae1a', 3, 6, { pattern: 'buzz', strength: 0.2 });
  k.fx('drip', -18, BIG - 0.3, -10, 0.5);
  k.fx('steam', -24, 0.4, -18.6, 0.5);
  npc(k, 'scientist', -27, -18.6, 0.7, 'dead');
}

/** Zbiornik hodowlany: szklana bryła na cokole, w ramie, z organizmami systemu akwarium w środku. */
function cultureTank(k) {
  const X = 21, Z = -12.6, W = 3.4, D = 2.2, Hh = 3.2, Y0 = 0.45;
  const cy = Y0 + Hh / 2;
  box(k, X, Y0 / 2, Z, W + 0.5, Y0, D + 0.5, 'bio_frame', still);
  box(k, X, Y0 + Hh / 2, Z, W, Hh, D, 'glass_clear', still);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    box(k, X + sx * (W / 2 + 0.07), Y0 + Hh / 2, Z + sz * (D / 2 + 0.07), 0.14, Hh, 0.14, 'metal', still);
  box(k, X, Y0 + Hh + 0.15, Z, W + 0.5, 0.3, D + 0.5, 'bio_frame', { walkable: false });
  for (const sx of [-1, 1]) box(k, X + sx * (W / 2 - 0.1), Y0 + Hh - 0.04, Z, 0.12, 0.05, D - 0.2, 'light_white', still);
  for (const sx of [-1, 1]) box(k, X + sx * 0.8, Y0 + Hh + 0.32, Z, 0.5, 0.06, 0.2, 'neon_green', still);
  box(k, X, 0.2, Z + D / 2 + 0.26, 0.7, 0.16, 0.02, 'neon_green', still);
  light(k, X, Y0 + Hh + 0.55, Z, BLUE, 3, 6);
  decal(k, 'bio_growth_monitor', X - W / 2 - 0.26, 0.26, Z, 0.6, 0.34, -Q);
  k.arena.roomMeta({
    aquariums: [{
      id: 'growth-culture', seed: 2501, position: vec(X, cy, Z), size: { x: W - 0.1, y: Hh - 0.1, z: D - 0.1 },
      waterColor: '#42546c', sandColor: '#243451', habitatCount: 6, bubbleCount: 70, shafts: 2,
      shoals: [
        { species: 'jelly', count: 16, scale: 0.4, speed: 0.12, color: '#a8bdd0', center: { x: 0, y: 0.25, z: 0 }, range: { x: 1.1, y: 0.85, z: 0.4 }, schoolSpread: 1, tailBeatHz: 0.6, tailAmplitude: 0.1 },
        { species: 'jelly', count: 7, scale: 0.55, speed: 0.1, color: '#8a79ba', center: { x: 0, y: 0.3, z: 0 }, range: { x: 0.95, y: 0.55, z: 0.35 }, schoolSpread: 1, tailBeatHz: 0.5, tailAmplitude: 0.12 },
        { species: 'school', count: 60, scale: 0.12, speed: 0.3, color: '#789b70', center: { x: 0, y: -0.5, z: 0 }, range: { x: 1.2, y: 0.5, z: 0.5 }, schoolSpread: 0.6, tailBeatHz: 3, tailAmplitude: 0.15 },
      ],
    }],
  });
}

/** Pomost technologiczny pod południową ścianą sali hodowli: dwa biegi schodów, więc nie ma ślepego końca. */
const WALK = 3.2, WALK_Z = -7.15;
function catwalk(k) {
  const slab = (x0, x1, z0, z1) => k.solid(R(x0, x1, z0, z1), WALK - 0.2, WALK, 'bio_frame', { walkable: true, visible: false });
  slab(10.2, 27.85, -8, -6.17);
  for (let x = 11.2; x < 26; x += 2) {
    k.deco('run25_catwalk', x, WALK, WALK_Z, 0);
    box(k, x, WALK + 0.55, -7.97, 2, 1.1, 0.06, 'metal', hidden);
  }
  box(k, 27.03, WALK - 0.1, WALK_Z, 1.66, 0.2, 1.7, 'bio_frame', still);
  k.p.ramp({ from: vec(3.6, 0, WALK_Z), to: vec(10.2, WALK, WALK_Z), width: 1.7, material: 'metal', visible: false });
  k.deco('run25_steps', 6.9, 0, WALK_Z, PI);
  k.p.ramp({ from: vec(27, 0, -14.6), to: vec(27, WALK, -8), width: 1.7, material: 'metal', visible: false });
  k.deco('run25_steps', 27, 0, -11.3, Q);
  // Szafki pod niskim skosem: nikt nie klinuje się pod biegiem.
  for (let i = 0; i < 7; i++) {
    const from = 0.6 + i * 0.6, top = (WALK * from) / 6.6 - 0.3;
    if (top < 0.1) continue;
    box(k, 3.6 + from + 0.3, top / 2, WALK_Z, 0.6, top, 1.6, 'bio_frame', still);
    box(k, 27, top / 2, -14.6 + from + 0.3, 1.6, top, 0.6, 'bio_frame', still);
  }
  const angle = Math.atan2(WALK, 6.6), length = Math.hypot(WALK, 6.6);
  for (const s of [-1, 1]) {
    k.arena.block({ size: vec(length, 1, 0.06), position: vec(6.9, WALK / 2 + 0.6, WALK_Z + s * 0.8), rotation: vec(0, 0, angle), material: 'metal', ...hidden });
    k.arena.block({ size: vec(0.06, 1, length), position: vec(27 + s * 0.8, WALK / 2 + 0.6, -11.3), rotation: vec(-angle, 0, 0), material: 'metal', ...hidden });
  }
  for (const x of [15.2, 20.2]) box(k, x, (WALK - 0.2) / 2, -7.9, 0.12, WALK - 0.2, 0.12, 'bio_frame', still);
  k.light(14, WALK + 1.6, -7.2, ALARM, 5, 6, { floorY: WALK });
  panel(k, 23, -8.6, BIG, 'z');
  k.light(23, BIG - 0.55, -8.6, GREEN, 5, 7, { floorY: WALK });
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        // Awaryjne chłodzenie organizmu matki: chmura azotu wokół cokołu, odnawia się.
        id: 'mother-coolant', prompt: 'coolant', mode: 'repeat', holdS: 5, cooldownS: 25,
        triggers: [
          { kind: 'switch', look: 'valve', position: vec(-7.7, 1.5, 0.2), yaw: Q },
          { kind: 'switch', look: 'valve', position: vec(7.7, 1.5, 0.2), yaw: -Q },
        ],
        effects: [{ kind: 'zone', element: 'frost', position: vec(0, 0.8, HEART_Z), size: vec(10, 1.6, 10), durationS: 5 }],
      },
      {
        // Suwnica sali hodowli sterowana z pomostu.
        id: 'culture-crane', prompt: 'culturePod', mode: 'once',
        triggers: [{ kind: 'switch', look: 'lever', position: vec(9.2 + 8, WALK + 1.35, -6.29), yaw: PI }],
        effects: [{ kind: 'mover', motion: 'drop', from: vec(9, 5, -12.4), to: vec(9, 1.22, -12.4), size: vec(2.2, 2.43, 2.2), model: 'run25_pod_crane', ropeTopY: BIG, shockM: 3.4 }],
      },
      {
        // Lodówka z surowicą w kwarantannie.
        id: 'serum-fridge', prompt: 'search', mode: 'once',
        triggers: [{ kind: 'switch', look: 'none', position: vec(26.2, 1.1, 8.7), yaw: 0, size: vec(1.2, 2, 1) }],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}

function growth(k) {
  // Sala hodowli: rząd kapsuł pod północną ścianą, szklane zbiorniki, zbiornik z organizmami, pęknięta kapsuła, ściany obrastają pnącza.
  const row = [
    ['lab_cocoon_tall', -1.4], ['lab_cocoon_tall_cryo', 1.1], ['lab_cocoon_tall', 3.4], ['lab_cocoon_tall_cryo', 8.8],
    ['lab_cocoon_breached', 11.4], ['lab_cocoon_tall', 13.8], ['lab_cocoon_tall_cryo', 16.3],
  ];
  for (const [m, x] of row) put(k, m, x, 0, -18.2, 0);
  // Za tą parą kapsuł gracz spadający z góry zostawał w kieszeni bez wyjścia.
  box(k, 2.25, 2.04, -19.02, 2.1, 4.08, 1.24, 'metal', { ...hidden, bullets: false });
  for (const x of [18.8, 20.2]) put(k, 'lab_cocoon_incubator', x, 0, -18.6, 0);
  for (const [m, x] of [['lab_cocoon_tall', 23], ['lab_cocoon_tall_cryo', 24.9]]) put(k, m, x, 0, -18.2, 0);
  catwalk(k);
  put(k, 'run25_tank_sleeper', 23.8, 0, -9.7, 0);
  put(k, 'run25_tank_jelly', 1.6, 0, -8.4, 0);
  put(k, 'run25_tank_bloom', 4.8, 0, -10, 0);
  put(k, 'brc_tank_broken', 18.2, 0, -9.6, 0);
  put(k, 'lab_anomaly_containment_pod', 15, 0, -11.6, 0.3);
  put(k, 'brc_robot_broken', 5.4, 0, -14.2, 2.1);
  put(k, 'run25_trap', 11.6, 0, -9.6, 0.4);
  put(k, 'run25_trap', 0.4, 0, -14.4, 1.2);
  k.deco('brc_roots_b', 10, 0, -14.4, 0.4);
  k.deco('brc_roots', 20, 0, -8.6, 2.6);
  k.deco('brc_fungus_b', 14.6, 0, -9.2, 1.2);
  k.deco('brc_fungus', 3, 0, -13.6, 0.4);
  // Kolektor podwieszony nad kapsułami, bez pionów w świetle wyjścia.
  for (const z of [-18.8, -17.2]) {
    box(k, 10, BIG - 0.55, z, 6, 0.24, 0.24, 'metal', still);
    for (const x of [7.2, 12.8]) box(k, x, BIG - 0.22, z, 0.16, 0.44, 0.16, 'bio_frame', still);
  }
  for (const x of [8.8, 11.4]) box(k, x, BIG - 0.55, -18, 0.18, 0.18, 1.6, 'bio_frame', still);
  for (const [side, along, m] of [
    ['e', -17.6, 'run25_vines_b'], ['n', 9.6, 'run25_vines_low_a'], ['n', 21.4, 'run25_vines_a'],
  ]) wallDeco(k, 'growth', side, along, m);
  for (const [x, z, yaw] of [[3, -11, 0.4], [14, -14.6, 2.1], [18.4, -11.2, 0.6], [-1.4, -9, 1.8], [24.4, -12.4, 2.7], [6.4, -9.6, 1.1]]) hang(k, x, z, BIG, yaw);
  cultureTank(k);
  for (const [x, z] of [[2, -13], [12, -13]]) strip(k, x, z, BIG, 'x', '#dff7e6', 6, 10);
  strip(k, 25, -13, BIG, 'x', '#dff7e6', 6, 10);
  for (const x of [5, 18]) alarm(k, x, BIG - 0.6, -6.4);
  light(k, 23.8, 1.4, -10.8, COLOR.amber, 3, 5, { pattern: 'pulse', strength: 0.3 });
  light(k, 9.8, 1.4, -16, '#8a5cff', 4, 6, { pattern: 'fail', strength: 0.5 });
  wallDecal(k, 'growth', 'e', -11.6, 5.2, 'run25_screen', 3.2, 1.8);
  npc(k, 'scientist', 8, -9.6, 2.6, 'dead');
}

function fauna(k) {
  // Owady i drobne stworzenia: wychodzą z roślin i korzeni, znikają w nich.
  const f = [];
  const crawl = (kind, path, speed, pause, off, scale, color) =>
    f.push({ kind, path: path.map(([x, z, y = 0.02]) => vec(x, y, z)), speedMps: speed, pauseS: pause, offsetS: off, scale, color });
  crawl('beetle', [[-15, -12.4], [-17, -10.6], [-19, -12]], 0.35, 6, 0, 0.8, '#4a3b2c');
  crawl('beetle', [[-23, -18.4], [-20.6, -16.4], [-20.6, -15]], 0.3, 9, 3, 0.7, '#6fa04a');
  crawl('spider', [[10, -14.4], [12, -12.6], [12.6, -8]], 0.6, 8, 2, 0.9, '#2b3038');
  crawl('spider', [[-22, -5.6], [-22, -3], [-24, -1]], 0.5, 12, 5, 0.7, '#4a3b2c');
  crawl('beetle', [[-3, -4.2], [-1, -3], [1.4, -4.4]], 0.3, 10, 1, 0.6, '#b98a2c');
  crawl('snake', [[20, -8.6], [17, -9.4], [14.6, -8.6]], 0.5, 14, 4, 0.7, '#6fa04a');
  crawl('beetle', [[22, 18.4], [24, 16.6], [26, 13]], 0.3, 7, 2, 0.6, '#4a3b2c');
  crawl('beetle', [[-14, -5.4], [-12, -3.6], [-10.6, -4.4]], 0.3, 8, 2, 0.6, '#6fa04a');
  f.push({ kind: 'butterfly', center: vec(-17, 2.6, -13), range: vec(5, 1.2, 3), count: 14, speed: 0.6, scale: 0.6, color: '#ffae1a' });
  f.push({ kind: 'butterfly', center: vec(-9, 2.2, -15), range: vec(2.4, 0.8, 2), count: 8, speed: 0.5, scale: 0.5, color: '#8a5cff' });
  f.push({ kind: 'butterfly', center: vec(12, 3.2, -13), range: vec(3, 1, 2), count: 6, speed: 0.4, scale: 0.4, color: '#fff1d6' });
  k.arena.roomMeta({ fauna: f });
}

export function build(k) {
  shell(k);
  mechanisms(k);
  hall(k);
  cellLab(k);
  research(k);
  storage(k);
  quarantine(k);
  tech(k);
  samples(k);
  observation(k);
  genetics(k);
  greenhouse(k);
  growth(k);
  ceilings(k);
  fauna(k);
  for (const [x, z] of [
    [-26.5, 18.25], [-10.25, 9.5], [14.25, 18.25], [26.5, 16.5], [-26.5, 6.5], [-9.75, 6.5],
    [10, 6], [25.75, 5.75], [-19, -18.4], [-5.5, -18.5], [25.25, -7.5], [-6.5, 19],
  ])
    k.hideSpots.push(vec(x, 0, z));
}
