// Siedziba sekty Krąg Echa (run27): opuszczona kamienica z dawnym teatrem. Z zewnątrz ruina, okna i
// przejścia zabite deskami; w głębi zadbane, mroczne sanktuarium Rezonantów. X na wschód, Z na południe.
// Jedna kondygnacja (y = 0, wysokość 3,6), sala teatralna (sanktuarium) wysoka na 7,5 m ze sceną.
import { life } from './_run27Life.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, segmentedWall } from './_run3Kit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const DECOR = JSON.parse(readFileSync(new URL('../../../src/world/decorBounds.json', import.meta.url), 'utf8'));
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2, PI = Math.PI;
const still = { walkable: false }, hidden = { visible: false, walkable: false };

export const START_X = 0, EXIT_X = 15;
const H = 3.6, HS = 7.5, TOP = 8.2, DOOR = 2.7;
const BX = 20, BZ = 20;
const BOARDS = 'ech_boards', PAPER = 'ech_wallpaper', PARQ = 'ech_parquet', SOOT = 'ech_plaster_soot';
const TILE = 'pst_floor_tile', OLDWOOD = 'pst_floor_oak', CEIL = 'pst_ceiling';
/** Pomieszczenia z tapetą nad boazerią (okładzina ścian `lining`). */
const LINED = new Set(['foyer', 'mirror', 'dorm', 'archive', 'plan', 'kitchen', 'sanct']);
const LINE = 0.035;
const WINDOWS = [];
const AMBER = '#ffae1a', CANDLE = '#ffb860', VIOLET = '#8a5cff', INDIGO = '#5b4bd6', COLD = '#7f9cff', WARM = '#fff1d6';

/** Tekstura Codexa `ech_*`, a do czasu jej dostarczenia istniejący zamiennik. */
const has = (folder, id) => existsSync(new URL(`../../../public/assets/textures/${folder}/${id}.webp`, import.meta.url));
const TEX = {
  ech_manifesto: ['posters', 'vlt_rules', 'posters'],
  ech_world_plan: ['posters', 'mtr_map', 'posters'],
  ech_iskra_crossed: ['posters', 'banner_iskra', 'posters'],
  ech_kurogane_target: ['posters', 'trm_kurogane_stencil', 'posters'],
  ech_recruit: ['posters', 'poster_iskra_recruit', 'posters'],
  ech_rota: ['posters', 'brk_roster', 'posters'],
  ech_kane_note: ['posters', 'brk_office_note', 'posters'],
  ech_whiteboard: ['posters', 'res_iskra_investigation_board', 'decals'],
  ech_sigil: ['posters', 'ab_ash_circle', 'decals'],
  ech_keep_out: ['posters', 'ab_graffiti_nie_schodz', 'decals'],
  lux_surveillance_doc: ['posters', 'lux_surveillance_doc', 'posters'],
  ech_screen_feeds: ['screens', 'lux_monitoring', 'screens'],
};
const FOLDER = /^(screen_|lux_monitoring|cmd_city_map)/;
function resolveTex(texture) {
  const t = TEX[texture];
  if (t) return has(t[0], texture) ? [texture, t[0]] : [t[1], t[2] === 'decals' ? undefined : t[2]];
  if (FOLDER.test(texture)) return [texture, 'screens'];
  if (/^(run27_tapestry|brk_|trm_|vlt_|pst_|poster_iskra|banner_|met_iskra|blm_|cmd_)/.test(texture) && has('posters', texture)) return [texture, 'posters'];
  return [texture, undefined];
}

export const ROOMS = {
  gate: { r: [-6, 6, 10, 20], floor: TILE, wall: SOOT, name: 'Brama kamienicy' },
  foyer: { r: [-6, 6, 0, 10], floor: PARQ, wall: PAPER, name: 'Foyer dawnego teatru' },
  wcorr: { r: [-10.5, -6, 0, 20], floor: OLDWOOD, wall: SOOT, name: 'Korytarz zachodni' },
  ecorr: { r: [6, 10.5, 0, 20], floor: OLDWOOD, wall: SOOT, name: 'Korytarz wschodni' },
  sanct: { r: [-9.5, 9.5, -20, 0], floor: PARQ, wall: PAPER, h: HS, name: 'Sanktuarium Kręgu Echa' },
  plan: { r: [-20, -9.5, -20, -10], floor: PARQ, wall: PAPER, name: 'Pokój planowania' },
  surv: { r: [-20, -9.5, -10, 0], floor: OLDWOOD, wall: SOOT, name: 'Pokój nasłuchu' },
  kitchen: { r: [-20, -10.5, 0, 10], floor: TILE, wall: PAPER, name: 'Kuchnia sekty' },
  hidden: { r: [-20, -10.5, 10, 20], floor: OLDWOOD, wall: SOOT, name: 'Ukryta komora' },
  archive: { r: [9.5, 20, -20, -10], floor: PARQ, wall: PAPER, name: 'Archiwum i biblioteka' },
  mirror: { r: [9.5, 20, -10, 0], floor: PARQ, wall: PAPER, name: 'Pokój Twina' },
  dorm: { r: [10.5, 20, 0, 10], floor: OLDWOOD, wall: PAPER, name: 'Sypialnia' },
  store: { r: [10.5, 20, 10, 20], floor: OLDWOOD, wall: SOOT, name: 'Rupieciarnia' },
};

/** Otwór: oś ściany, linia, środek, szerokość, wysokość. */
const O = (axis, at, c, w, kind = 'door', h = DOOR) => ({ axis, at, c, w, kind, h });
const OPENINGS = [
  O('x', 10, 0, 2.4, 'sealed'),
  O('z', -6, 15, 2.2, 'breach'), O('z', 6, 15, 2.2, 'breach'),
  O('z', -6, 5, 2), O('z', 6, 5, 2),
  O('z', -10.5, 5, 2.2, 'breach'), O('z', 10.5, 5, 2), O('z', 10.5, 15, 2.2, 'breach'),
  O('x', 0, 0, 3.2, 'arch', 3.2), O('x', 0, -7.85, 2.5), O('x', 0, 7.85, 2.5),
  O('z', -9.5, -5, 2.2), O('z', -9.5, -12, 2.2), O('z', 9.5, -5, 2.2), O('z', 9.5, -12, 2.2),
  O('x', -10, -15, 2), O('x', 0, -15, 2), O('x', 10, -12.5, 2, 'breach'), O('x', 10, 15, 2),
];
const WALLS = [
  ['x', 10, -6, 6, H], ['x', 0, -9.5, 9.5, HS], ['x', 0, -20, -9.5, H], ['x', 0, 9.5, 20, H],
  ['x', 10, -20, -10.5, H], ['x', 10, 10.5, 20, H], ['x', -10, -20, -9.5, H], ['x', -10, 9.5, 20, H],
  ['z', -6, 0, 20, H], ['z', 6, 0, 20, H], ['z', -10.5, 0, 20, H], ['z', 10.5, 0, 20, H],
  ['z', -9.5, -20, 0, HS], ['z', 9.5, -20, 0, HS],
];
function wallMaterial(axis, at, a, b) {
  // Ściana dzieli dwa pomieszczenia; tapeta tylko wtedy, gdy oba są „zadbane”.
  const mid = (a + b) / 2;
  const probe = (dx, dz) => {
    const x = axis === 'x' ? mid : at + dx, z = axis === 'x' ? at + dz : mid;
    return Object.values(ROOMS).find(({ r }) => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
  };
  const [p, q] = axis === 'x' ? [probe(0, -0.5), probe(0, 0.5)] : [probe(-0.5, 0), probe(0.5, 0)];
  return p && q ? SOOT : SOOT;
}
function wall(k, [axis, at, a, b, top]) {
  const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b && o.kind !== 'sealed-wall');
  segmentedWall(k, axis, at, a, b, 0, top, wallMaterial(axis, at, a, b), cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, 0, o.h]), 0.3);
}

/* ───────────── pomocnicze ───────────── */

function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = bounds(model);
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  if (model === 'bw_stn_seat_row') {
    // Rzędy są zwrócone ku scenie (−Z).
    box(k, x, 0.26, z, 1.94, 0.52, 0.48, 'metal', { ...hidden, bullets: false });
    box(k, x, 0.85, z + 0.21, 1.94, 0.66, 0.14, 'metal', { ...hidden, bullets: false });
    return;
  }
  box(k, x + cx * Math.cos(yaw) + cz * Math.sin(yaw), y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw), odd ? d : w, h, odd ? w : d, 'metal', hidden);
}
const onBound = (side, [x0, x1, z0, z1]) => ({ n: z0 === -BZ, s: z1 === BZ, w: x0 === -BX, e: x1 === BX })[side];
/** Punkt na licu ściany pomieszczenia (cofnięty o `back`) i obrót przodem do wnętrza. */
function spot(room, side, along, back) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const o = (onBound(side, ROOMS[room].r) ? 0 : 0.15) + back + (LINED.has(room) ? LINE : 0);
  return { n: [along, z0 + o, 0], s: [along, z1 - o, PI], w: [x0 + o, along, Q], e: [x1 - o, along, -Q] }[side];
}
function against(k, room, side, along, model, { collide = true, gap = 0.02, y = 0 } = {}) {
  const [x, z, yaw] = spot(room, side, along, -bounds(model).min[2] + gap);
  if (collide) put(k, model, x, y, z, yaw);
  else k.deco(model, x, y, z, yaw);
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1, lit = false) {
  const [tex, folder] = resolveTex(texture);
  k.decals.push({ texture: tex, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity, ...(lit ? { lit } : {}) });
}
function wallDecal(k, room, side, along, y, texture, w, h, opts = {}) {
  const [x, z, yaw] = spot(room, side, along, opts.back ?? 0.015);
  decal(k, texture, x, y, z, w, h, yaw, 'wall', opts.opacity ?? 1, opts.lit ?? false);
}
const floorDecal = (k, texture, x, z, w, h, yaw = 0, opacity = 0.85, y = 0.012) => decal(k, texture, x, y, z, w, h, yaw, 'floor', opacity);
const light = (k, x, y, z, color, power, range, opts = {}) => k.light(x, y, z, color, power, range, { floorY: 0, ...opts });
/** Ciało wyznawcy: leży od pierwszej klatki, bez reakcji i bez plamy krwi (`echoCorpse.bloodless`). */
const corpse = (k, x, z, yaw, y = 0) => k.civilians.push({ id: 'echoCorpse', position: vec(x, y, z), yaw, state: 'dead' });
/** Ślad ostatnich chwil: przewrócony kubek z ciemną plamą i zgaszone świeczki (bez płomienia światła). */
function vigil(k, x, z, yaw) {
  k.deco('blk_mug', x, 0, z, yaw + 2.1);
  k.deco('blk_stain', x + 0.25 * Math.sin(yaw), 0, z + 0.25 * Math.cos(yaw), yaw, 1.3);
}
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

/** Deska na licu ściany: `axis` — kierunek deski (x albo z), `tilt` — skos w płaszczyźnie ściany. */
function plank(k, x, y, z, len, axis, tilt = 0, w = 0.19, t = 0.035) {
  const size = axis === 'x' ? [len, w, t] : [t, w, len];
  const rotation = tilt ? (axis === 'x' ? vec(0, 0, tilt) : vec(tilt, 0, 0)) : undefined;
  return k.arena.block({ position: vec(x, y, z), size: vec(...size), material: BOARDS, walkable: false, ...(rotation ? { rotation } : {}) });
}
/** Leżąca deska (płasko na podłodze). */
function floorPlank(k, x, z, len, alongX, y = 0) {
  return k.arena.block({ position: vec(x, y + 0.023, z), size: alongX ? vec(len, 0.04, 0.2) : vec(0.2, 0.04, len), material: BOARDS, walkable: true });
}

let seed = 2701;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/**
 * Zabite deskami okno na licu ściany pomieszczenia: chłodna szyba (światło miasta w szparach),
 * rama i deski, część ukośnie. `glow`: punkt zimnego światła przed oknem.
 */
function boardedWindow(k, room, side, along, { y = 1.05, w = 1.5, h = 1.4, glow = false } = {}) {
  WINDOWS.push({ room, side, a: along - w / 2 - 0.2, b: along + w / 2 + 0.2, y0: y - 0.15, y1: y + h + 0.15 });
  const [x, z] = spot(room, side, along, 0);
  const n = side === 'n' ? [0, 1] : side === 's' ? [0, -1] : side === 'w' ? [1, 0] : [-1, 0];
  const axis = side === 'n' || side === 's' ? 'x' : 'z';
  const at = (d) => [x + n[0] * d, z + n[1] * d];
  // Wnęka okna: ciemna rama i chłodna szyba tuż przed licem.
  const [px, pz] = at(0.03);
  const pane = axis === 'x' ? [w, h, 0.02] : [0.02, h, w];
  box(k, px, y + h / 2, pz, ...pane, 'pst_plaster_blue', still);
  const [fx, fz] = at(0.05);
  for (const [dy, hh] of [[-0.05, 0.1], [h + 0.05, 0.1]])
    box(k, fx, y + dy, fz, ...(axis === 'x' ? [w + 0.3, hh, 0.06] : [0.06, hh, w + 0.3]), 'wood', still);
  for (const s of [-1, 1]) {
    const off = s * (w / 2 + 0.1);
    box(k, axis === 'x' ? fx + off : fx, y + h / 2, axis === 'x' ? fz : fz + off, ...(axis === 'x' ? [0.1, h + 0.2, 0.06] : [0.06, h + 0.2, 0.1]), 'wood', still);
  }
  // Deski: poziome z nierównymi szparami i jedna lub dwie ukośne.
  const count = 5;
  for (let i = 0; i < count; i++) {
    const yy = y + 0.12 + (i * (h - 0.2)) / (count - 1) + (rnd() - 0.5) * 0.05;
    const len = w + 0.25 + rnd() * 0.25;
    const shift = (rnd() - 0.5) * 0.2;
    const [bx, bz] = at(0.1 + (i % 2) * 0.01);
    if (i === 2 && rnd() < 0.4) continue; // brakująca deska: szersza szpara
    plank(k, axis === 'x' ? bx + shift : bx, yy, axis === 'x' ? bz : bz + shift, len, axis, (rnd() - 0.5) * 0.08);
  }
  const [dx, dz] = at(0.15);
  const tilt = (rnd() < 0.5 ? -1 : 1) * (0.62 + rnd() * 0.15);
  plank(k, dx, y + h / 2, dz, Math.hypot(w, h) * 0.95, axis, axis === 'x' ? tilt : -tilt, 0.2);
  if (glow) {
    const [gx, gz] = at(0.45);
    light(k, gx, y + h / 2, gz, COLD, 1.8, 4.5);
  }
}

/**
 * Deski w otworze drzwi. `sealed`: pełne zabicie w płaszczyźnie ściany (przejścia brak).
 * `breach`: wyłamane — belka nad głową, kikuty desek przy ościeżach i deski na podłodze.
 */
function boardDoor(k, o) {
  const [a, b] = [o.c - o.w / 2, o.c + o.w / 2];
  const along = (v, d) => (o.axis === 'x' ? [v, o.at + d] : [o.at + d, v]);
  if (o.kind === 'sealed') {
    for (let i = 0; i < 9; i++) {
      const y = 0.25 + i * 0.29 + (rnd() - 0.5) * 0.04;
      const [x, z] = along(o.c + (rnd() - 0.5) * 0.15, (i % 2 ? 0.05 : -0.05));
      plank(k, x, y, z, o.w + 0.3 + rnd() * 0.2, o.axis, (rnd() - 0.5) * 0.06);
    }
    for (const s of [-1, 1]) {
      const [x, z] = along(o.c, s * 0.1);
      plank(k, x, 1.35, z, Math.hypot(o.w, 2.5) * 0.92, o.axis, s * (o.axis === 'x' ? 0.8 : -0.8), 0.21);
    }
    return;
  }
  for (const s of [-1, 1]) {
    // Belka nad przejściem, z obu stron ściany.
    const [x, z] = along(o.c + (rnd() - 0.5) * 0.2, s * 0.17);
    plank(k, x, o.h - 0.22, z, o.w + 0.5, o.axis, (rnd() - 0.5) * 0.1);
    // Kikuty desek przy ościeżach: wiszą skośnie, wchodzą w światło przejścia najwyżej na 0,15 m.
    for (const [edge, dir] of [[a, -1], [b, 1]]) {
      if (rnd() < 0.35) continue;
      const [sx, sz] = along(edge + dir * 0.28, s * 0.17);
      plank(k, sx, 0.9 + rnd() * 0.9, sz, 0.7 + rnd() * 0.2, o.axis, dir * (0.5 + rnd() * 0.5) * (o.axis === 'x' ? 1 : -1));
    }
  }
  for (let i = 0; i < 2; i++) {
    const [x, z] = along(o.c + (rnd() - 0.5) * 1.2, (i ? 1 : -1) * (0.8 + rnd() * 0.6));
    floorPlank(k, x, z, 0.9 + rnd() * 0.5, (o.axis === 'x') !== (i === 1));
  }
}

/** Gruz i odpadnięty tynk pod ścianą. */
function debris(k, x, z, yaw = 0) {
  put(k, 'pst_debris_pile', x, 0, z, yaw);
}
/** Świeczki: model kapliczki i ciepłe migające światło. */
function candles(k, x, z, yaw = 0, { lamp = true, power = 2.2, range = 4.5, y = 0 } = {}) {
  put(k, 'met_shrine_candles', x, y, z, yaw);
  if (lamp) light(k, x, y + 0.75, z, CANDLE, power, range, { flicker: { pattern: 'fire', strength: 0.35 }, floorY: y });
}
/** Żarówka na kablu pod sufitem z punktem światła. */
function bulb(k, x, z, color = WARM, power = 3, range = 7, top = H, flicker) {
  k.deco('pst_bulb', x, top, z, 0);
  light(k, x, top - 1.5, z, color, power, range, flicker ? { flicker } : {});
}
/** Lampa wisząca (abażur) z punktem światła. */
function pendant(k, x, z, color = WARM, power = 4, range = 8, top = H, opts = {}) {
  k.deco('blk_pendant', x, top, z, 0);
  light(k, x, top - 0.75, z, color, power, range, opts);
}

/* ───────────── bryła ───────────── */

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    k.solid(R(x0, x1, z0, z1), -0.3, 0, room.floor, { walkable: true });
    const top = room.h ?? H;
    k.solid(R(x0, x1, z0, z1), top, top + 0.35, room.h ? 'ech_plaster_soot' : CEIL, { ceiling: true, walkable: false });
  }
  for (const w of WALLS) wall(k, w);
  for (const o of OPENINGS) if (o.kind === 'sealed' || o.kind === 'breach') boardDoor(k, o);
  // Obwód: grube mury kamienicy, drzwi wejścia i wyjścia.
  const cut = (c) => [[c - 1.5, c + 1.5, 0, 3.4]];
  segmentedWall(k, 'x', -BZ - 0.6, -BX - 1.2, BX + 1.2, -0.3, TOP, SOOT, cut(EXIT_X), 1.2);
  segmentedWall(k, 'x', BZ + 0.6, -BX - 1.2, BX + 1.2, -0.3, TOP, SOOT, cut(START_X), 1.2);
  segmentedWall(k, 'z', -BX - 0.6, -BZ, BZ, -0.3, TOP, SOOT, [], 1.2);
  segmentedWall(k, 'z', BX + 0.6, -BZ, BZ, -0.3, TOP, SOOT, [], 1.2);
}
/** Odcinki listwy wzdłuż ściany z pominięciem otworów sięgających wysokości `y`. */
function openSpans(axis, at, a, b, y) {
  let out = [[a, b]];
  for (const o of OPENINGS) {
    if (o.axis !== axis || Math.abs(o.at - at) > 0.05 || o.h < y || o.kind === 'sealed') continue;
    const [g0, g1] = [o.c - o.w / 2, o.c + o.w / 2];
    out = out.flatMap(([s0, s1]) => (g1 <= s0 || g0 >= s1 ? [[s0, s1]] : [[s0, g0], [g1, s1]].filter(([p, q]) => q - p > 0.1)));
  }
  if (axis === 'x' && Math.abs(at - BZ) < 0.01) out = out.flatMap(([s0, s1]) => cutSpan(s0, s1, START_X - 1.5, START_X + 1.5));
  if (axis === 'x' && Math.abs(at + BZ) < 0.01) out = out.flatMap(([s0, s1]) => cutSpan(s0, s1, EXIT_X - 1.5, EXIT_X + 1.5));
  return out;
}
const cutSpan = (s0, s1, g0, g1) => (g1 <= s0 || g0 >= s1 ? [[s0, s1]] : [[s0, g0], [g1, s1]].filter(([p, q]) => q - p > 0.1));

/* ───────────── brama i korytarze (ruina) ───────────── */

function gate(k) {
  const room = 'gate';
  // Skrzynki pocztowe (sejf depozytowy jako rząd skrytek) i stos nieodebranych listów do Kane'a.
  against(k, room, 'w', 12.4, 'vlt_deposit');
  k.deco('blk_papers', -5.1, 0, 14.6, 0.4);
  for (let i = 0; i < 6; i++) box(k, -5.25 + (i % 2) * 0.05, 0.02 + i * 0.04, 14.0 + (i % 3) * 0.04, 0.34, 0.04, 0.24, 'vlt_paper', { walkable: false });
  floorDecal(k, 'off_scattered_contracts', -4.2, 13.5, 1.4, 1.0, 0.3, 0.9);
  decal(k, 'ech_kane_note', -5.29, 1.35, 13.0, 0.7, 0.35, Q, 'wall', 1, true);
  // Zawalona klatka schodowa na górę, zabita deskami.
  k.deco('pst_rubble_heap', 4.64, 0, 11.38, 0, 0.64);
  // Z obrzeża sterty na środek można wejść także w pościgu.
  const rubble = { visible: false, walkable: true, bullets: false };
  box(k, 4.64, 0.1, 11.38, 1.6, 0.2, 1.44, 'metal', rubble);
  box(k, 4.61, 0.3, 11.34, 1.22, 0.2, 0.76, 'metal', rubble);
  against(k, room, 'e', 18.2, 'pst_cabinet');
  put(k, 'blk_stroller', -3.2, 0, 11.0, 0.5);
  put(k, 'blk_bicycle', -3.6, 0, 19.6, 0.05);
  put(k, 'city_trash_bags', 2.4, 0, 19.2, 0.2);

  debris(k, 1.8, 11.2, 0.2);
  k.arena.qaIgnore('modelInPassage', 'pst_debris_pile', { x: 1.8, z: 11.2 }, 'Przejście bramy do foyer jest zabite deskami (atrapa, kind sealed); gruz przed nim to dekoracja ruiny, nie zastawia drogi.');
  put(k, 'ab_crate_broken', 3.2, 0, 16.6, 0.5);
  put(k, 'pst_sofa', -5.0, 0, 18.4, Q);
  against(k, room, 'e', 11.9, 'blk_meter', { collide: false, y: 1.5 });
  against(k, room, 'e', 17.2, 'blk_noticeboard', { collide: false, y: 1.3 });
  k.deco('pst_bottles', 0.9, 0, 12.6, 0.4);
  k.deco('blk_shoes', -4.9, 0, 10.9, 0.3);
  put(k, 'pst_crt', 2.4, 0, 14.4, 2.6);
  wallDecal(k, room, 'n', -4.0, 2.3, 'leak_streak', 1.2, 2.0);
  wallDecal(k, room, 'n', 4.2, 1.6, 'ab_graffiti_spiral', 1.4, 1.4);
  floorDecal(k, 'oil_stain', -2.0, 13.0, 1.4, 1.0, 0.7, 0.6);
  // Zabite przejście do foyer z napisem ostrzegawczym.
  // Tablica z dykty przybita na deski: naklejka ma jedno płaskie podłoże.
  k.arena.block({ position: vec(0, 1.45, 10.135), size: vec(2.4, 1.3, 0.03), material: BOARDS, walkable: false });
  decal(k, 'ech_keep_out', 0, 1.45, 10.16, 2.2, 1.1, 0, 'wall', 1, true);
  // Na ścianie południowej są oba zabite okna: graffiti chowało się za deskami i zostaje tylko na wschodzie.
  wallDecal(k, room, 'w', 18.0, 1.6, 'poster_torn2', 1.0, 1.4);
  wallDecal(k, room, 'e', 13.0, 1.98, 'pst_graffiti_b', 1.5, 0.75);
  wallDecal(k, room, 'e', 18.85, 1.55, 'ab_graffiti_oni_sluchaja', 1.8, 1.2);
  floorDecal(k, 'crack_floor', -1.2, 16.4, 3, 3, 0.5, 0.7);
  floorDecal(k, 'puddle2', 1.6, 17.6, 2.2, 1.6, 0, 0.6);
  boardedWindow(k, room, 's', -3.6, { glow: true });
  boardedWindow(k, room, 's', 3.6);
  // Środek bramy: koksownik z płomieniem, palety, przewrócony wózek.
  put(k, 'ab_burn_barrel', 0.4, 0, 14.4, 0.3);
  k.fx('fire', 0.4, 1.0, 14.4, 0.8);
  light(k, 0.4, 1.6, 14.4, AMBER, 6, 8, { flicker: { pattern: 'fire', strength: 0.35 } });
  put(k, 'cave_pallet', -1.7, 0, 16.7, 0.25);
  put(k, 'cave_pallet', -1.6, 0.143, 16.75, 0.4);
  put(k, 'cave_pallet', 1.8, 0, 13.0, 1.3);
  put(k, 'ab_shopping_cart', -1.6, 0, 12.6, 2.3);
  k.deco('ab_ceiling_lamp_broken', 0, H - 0.4, 17.2, 0.3);
  bulb(k, -2.4, 13.6, WARM, 2.6, 7, H, { pattern: 'fail', strength: 0.4 });

}

function corridor(k, room, x0, x1) {
  const west = room === 'wcorr';
  const cx = (x0 + x1) / 2;
  const inner = west ? 'e' : 'w', outer = west ? 'w' : 'e';
  // Pas przy ścianie wewnętrznej (do ~1,8 m) na graty; przy zewnętrznej zostaje wolny przejazd.
  const band = (d) => (west ? -6.15 - d : 6.15 + d);
  // Ruina: gruz, kaloryfery, porzucone meble, łuszczący się tynk, graffiti z dawnych lat.
  against(k, room, outer, 18.4, 'pst_radiator', { collide: false, y: 0.1 });
  against(k, room, inner, 10.6, 'pst_radiator', { collide: false, y: 0.1 });
  put(k, 'pst_debris_pile', band(0.82), 0, 12.6, west ? Q : -Q);
  put(k, 'pst_table_flipped', band(0.55), 0, 8.2, west ? -Q : Q);
  against(k, room, inner, 19.2, west ? 'blk_wall_shelf' : 'blk_noticeboard', { collide: false, y: 1.3 });
  wallDecal(k, room, outer, 11.6, 1.6, west ? 'pst_graffiti_b' : 'pst_graffiti_a', 2.0, 1.0);
  // Rytm gratów przy ścianie wewnętrznej: skrzynie, kable, świeczki (wolny pas 1 m przy zewnętrznej).
  // Skrzynia za strefą drzwi do sanktuarium (wolna szerokość przejścia).
  put(k, 'trm_crate_bio', band(0.62), 0, 1.75, Q);
  k.deco('blk_cables', band(0.7), 0, 10.4, west ? 0.3 : 2.6);
  candles(k, band(0.36), 17.4, west ? -Q : Q, { lamp: false });
  wallDecal(k, room, inner, 17.0, 1.7, west ? 'poster_torn1' : 'poster_torn3', 1.0, 1.4);
  wallDecal(k, room, outer, 12.8, 2.6, 'leak_streak', 1.0, 1.9);
  floorDecal(k, 'crack_floor', cx, 4.0, 2.6, 2.6, west ? 0.8 : 2.1, 0.6);
  floorDecal(k, 'ab_glass_shards', cx + (west ? -0.6 : 0.6), 17.0, 1.2, 1.0, 0.3, 0.8);
  // Sekta znaczy bezpieczną drogę świeczkami w stronę sanktuarium.
  for (const [z, lamp] of [[7.0, false], [3.3, true]]) candles(k, band(0.36), z, west ? -Q : Q, { lamp, power: 1.8, range: 4 });
  floorDecal(k, 'ab_ash_circle', cx, 1.4, 1.4, 1.4, 0.4, 0.5);
  if (west) {
    put(k, 'trm_crate_bio', band(0.62), 0, 19.2, Q);
    // Zabite „drzwi” do ukrytej komory (atrapa od strony korytarza) z ostrzeżeniem.
    const [px, pz] = spot(room, 'w', 15, 0.06);
    for (let i = 0; i < 7; i++) plank(k, px, 0.3 + i * 0.32, pz + (rnd() - 0.5) * 0.12, 1.3 + rnd() * 0.3, 'z', (rnd() - 0.5) * 0.08);
    plank(k, px + 0.03, 1.2, pz, 2.4, 'z', 0.75, 0.21);
    decal(k, 'ech_keep_out', px + 0.06, 1.3, pz, 1.4, 0.7, Q, 'wall', 1, true);
  } else {
    put(k, 'blk_coat_rack', band(0.3), 0, 19.3, Q);
    wallDecal(k, room, inner, 2.4, 1.55, 'ech_recruit', 0.9, 1.2, { lit: true });
  }
  bulb(k, cx, 15.6, WARM, 6, 9, H, { pattern: 'buzz', strength: 0.3 });
  bulb(k, cx, 9.8, west ? VIOLET : AMBER, 5, 8);
  bulb(k, cx, 3.6, CANDLE, 6, 8.5);
  wallDecal(k, room, outer, 7.2, 1.95, 'run27_tapestry_echo', 1.35, 2.4, { lit: true });
}

/* ───────────── foyer ───────────── */

function foyer(k) {
  const room = 'foyer';
  // Dawne foyer teatru zamienione na „recepcję” sekty: wieszak z szatami, księga gości, kasa biletowa.
  k.deco('met_ticket_booth', 3.7, 0, 7.4, -Q);
  wallDecal(k, room, 'e', 3.2, 2.9, 'ech_recruit', 0.9, 1.2, { lit: true });
  put(k, 'dc_coat_rack', -4.6, 0, 8.9, PI);
  put(k, 'dc_velvet_rope', -2.65, 0, 1.6, 0);
  put(k, 'dc_velvet_rope', 2.65, 0, 1.6, 0);
  put(k, 'blk_side_table', -4.9, 0, 2.6, Q);
  k.deco('blk_papers', -4.9, 0.55, 2.6, 1.2);
  k.deco('blk_table_lamp', -4.95, 0.55, 2.15, 0);
  light(k, -4.95, 1.0, 2.15, CANDLE, 2.2, 4.5);
  put(k, 'blk_plant', -5.2, 0, 0.75, 0);
  put(k, 'blk_plant', 5.2, 0, 0.75, 0);
  k.deco('vlt_rug', 0, 0, 5.2, Q);
  wallDecal(k, room, 'n', -3.6, 2.0, 'ech_manifesto', 1.2, 1.6, { lit: true });
  wallDecal(k, room, 'n', 3.6, 2.0, 'vlt_mosaic', 1.3, 1.3, { lit: true });
  against(k, room, 'w', 7.4, 'blk_frame', { collide: false, y: 1.5 });
  against(k, room, 'w', 2.4, 'blk_frame', { collide: false, y: 1.6 });
  against(k, room, 'n', -3.6, 'vlt_sconce', { collide: false, y: 3.1 });
  against(k, room, 'n', 3.6, 'vlt_sconce', { collide: false, y: 3.1 });
  pendant(k, -2.6, 5.2, CANDLE, 8, 9);
  pendant(k, 2.6, 5.2, CANDLE, 8, 9);
  light(k, 0, 3.0, 0.6, VIOLET, 5, 7);
  for (const z of [4.9, 6.6]) wallDecal(k, room, 'w', z === 4.9 ? 8.9 : 0.9, 2.1, 'run27_tapestry_echo', 1.1, 1.96, { lit: true });

}

/* ───────────── sanktuarium ───────────── */

const STAGE = { z0: -20, z1: -14.5, top: 1.0 };
function sanctuary(k) {
  const room = 'sanct';
  // Scena teatru z dwoma biegami schodków po bokach; portal sceny i ciężkie fioletowe kotary.
  k.solid(R(-9.35, 9.35, STAGE.z0, STAGE.z1), 0, STAGE.top, PARQ, { walkable: true });
  for (const [a, b] of [[-9.35, -6], [-4, 4], [6, 9.35]]) box(k, (a + b) / 2, STAGE.top - 0.08, STAGE.z1 + 0.04, b - a, 0.1, 0.08, 'trim', still);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const top = (STAGE.top * (4 - i)) / 5;
      k.solid(R(s > 0 ? 4 : -6, s > 0 ? 6 : -4, STAGE.z1, STAGE.z1 + 0.5 * (i + 1)), 0, top, PARQ, { walkable: true });
    }
  }
  // Portal sceny: pilastry, nadproże ze złotą listwą, kotary.
  for (const s of [-1, 1]) {
    box(k, s * 7.6, STAGE.top + 2.9, STAGE.z1 - 0.25, 0.7, 5.8, 0.5, 'res_dark_walnut', still);
    box(k, s * 7.6, STAGE.top + 2.9, STAGE.z1 + 0.02, 0.08, 5.8, 0.04, 'trim', still);
    for (let i = 0; i < 4; i++) box(k, s * (6.95 - i * 0.28), STAGE.top + 2.6, STAGE.z1 - 0.5 - (i % 2) * 0.12, 0.3, 5.2, 0.12 + (i % 2) * 0.05, 'fabric', still);
  }
  box(k, 0, STAGE.top + 5.6, STAGE.z1 - 0.25, 15.9, 1.0, 0.5, 'res_dark_walnut', still);
  box(k, 0, STAGE.top + 5.08, STAGE.z1 + 0.02, 15.9, 0.08, 0.04, 'trim', still);
  for (let i = 0; i < 13; i++) box(k, -6.0 + i, STAGE.top + 4.75, STAGE.z1 - 0.55, 0.92, 0.6, 0.1, 'fabric', still);
  // Tył sceny: wielki manifest, sztandary, mównica Starszego, kandelabry.
  wallDecal(k, room, 'n', -3.4, 4.15, 'ech_manifesto', 2.55, 3.4, { lit: false, opacity: 0.95 });
  against(k, room, 'n', 0, 'pst_throne', { y: STAGE.top });
  light(k, 0, STAGE.top + 2.3, -19.3, CANDLE, 3, 5, { floorY: STAGE.top });
  for (const s of [0, 1]) {
    box(k, s * 3.4, STAGE.top + 2.7, -19.8, 1.4, 4.6, 0.06, 'fabric', still);
    wallDecal(k, room, 'n', s * 3.4, STAGE.top + 3.1, 'ech_sigil', 1.2, 1.2, { back: 0.24 });
  }
  for (const s of [-1, 1]) {
    box(k, s * 5.6, STAGE.top + 0.02, -18.4, 0.6, 0.04, 0.6, 'wood', { walkable: true });
    candles(k, s * 5.6, -18.4, 0, { y: STAGE.top + 0.04, power: 3.2, range: 7 });
  }
  put(k, 'brk_lectern', 0, STAGE.top, -16.0, 0);
  k.deco('blk_papers', 0, STAGE.top + 1.45, -16.0, 0.1, 0.5);
  for (const x of [-2.4, 2.4]) put(k, 'res_dining_chair', x, STAGE.top, -18.4, 0);
  // Krąg rytualny (odsłonięty) i Kamień: bryła ciemnej skały z fioletowymi żyłami pośrodku.
  floorDecal(k, 'ech_sigil', 0, -7.2, 8.0, 8.0, 0, 1, 0.015);
  stone(k, 0, -7.2);
  // Wyznawca, który padł u stóp Kamienia; świeczki wokół kręgu zgasły razem z nim.
  corpse(k, 1.0, -5.0, 0.5); // w przejściu między rzędami foteli a Kamieniem
  vigil(k, -0.3, -2.8, -0.4);
  light(k, 0, 2.2, -7.2, VIOLET, 12, 13, { priority: 4, flicker: { pattern: 'pulse', strength: 0.25 } });
  k.deco('vlt_ring_lamp', 0, HS, -7.2, 0);
  light(k, 0, 5.0, -7.2, INDIGO, 5, 14, { priority: 2 });
  // Stołki na obwodzie kręgu (poza znakiem), front zostaje otwarty na łuk wejścia.
  const ring = 5.0, deg = PI / 180;
  for (const [d, who] of [[70, 'a'], [-70, 'a'], [110, 'o'], [-110, 'o'], [145, 'a'], [-145, 'a']]) {
    const x = Math.sin(d * deg) * ring, z = -7.2 + Math.cos(d * deg) * ring;
    if (who === 'o') put(k, 'res_ottoman', x, 0, z, 0);
  }
  for (const d of [90, -90, 127, -127, 162, -162]) {
    const x = Math.sin(d * deg) * 4.45, z = -7.2 + Math.cos(d * deg) * 4.45;
    candles(k, x, z, face(x, z, 0, -7.2), { lamp: false });
  }
  // Rzędy dawnych foteli teatralnych z tyłu sali (część połamana).
  for (const z of [-3.9, -2.3]) for (const x of [-5.6, -3.4, 3.4, 5.6]) {
    if (z === -2.3 && x === 5.6) {
      put(k, 'blk_chair_fallen', x, 0, z, 0.6);
      continue;
    }
    put(k, 'bw_stn_seat_row', x, 0, z, PI);
  }
  // Loże teatralne na ścianach bocznych (balustrady pod sufitem) z kotarami.
  for (const s of [-1, 1]) {
    for (const z of [-11, -5.5]) {
      const x = s * (9.35 - 0.55);
      box(k, x, 4.0, z, 1.1, 0.2, 3.2, 'res_dark_walnut', still);
      box(k, s * (9.35 - 1.08), 4.5, z, 0.06, 0.8, 3.2, 'res_dark_walnut', still);
      box(k, s * (9.35 - 1.12), 4.5, z, 0.02, 0.06, 3.2, 'trim', still);
      box(k, s * (9.35 - 1.12), 4.86, z, 0.02, 0.06, 3.2, 'trim', still);
      box(k, s * (9.35 - 0.1), 5.4, z, 0.06, 2.6, 3.0, 'fabric', still);
      k.deco('vlt_sconce', s * 9.31, 5.2, z - 1.8, s > 0 ? -Q : Q);
    }
  }
  // Sztandary i plakaty na ścianach bocznych, świece przy wejściach.
  for (const [side, along] of [['w', -2.4], ['e', -2.4]]) wallDecal(k, room, side, along, 2.2, 'ech_sigil', 1.0, 1.0, { lit: true });
  wallDecal(k, room, 'w', -15.6, 2.1, 'ech_iskra_crossed', 2.0, 1.0, { lit: true });
  wallDecal(k, room, 'e', -15.6, 2.1, 'ech_kurogane_target', 1.5, 1.5, { lit: true });
  for (const x of [-3.2, 3.2]) candles(k, x, -0.75, PI, { lamp: false });
  // Długie sztandary między lożami i kinkiety z tyłu sali.
  for (const s of [-1, 1]) {
    box(k, s * 9.3, 3.6, -8.25, 0.06, 5.4, 1.5, 'fabric', still);
    decal(k, 'run27_tapestry_echo', s * 9.26, 3.55, -8.25, 1.44, 2.56, s > 0 ? -Q : Q, 'wall', 1, true);
    decal(k, 'ech_sigil', s * 9.26, 5.5, -8.25, 0.9, 0.9, s > 0 ? -Q : Q, 'wall', 1, true);
    k.deco('vlt_sconce', s * 9.31, 2.6, -1.6, s > 0 ? -Q : Q);
    light(k, s * 9.0, 2.6, -1.6, CANDLE, 3, 7);
  }
  // Żyrandol (wisząca lampa) i światła: fioletowa poświata, bursztyn świec, zimne światło przez szpary.
  k.deco('res_chandelier_linear', 0, HS - 0.45, -3.6, 0);
  light(k, 0, HS - 0.6, -3.6, CANDLE, 5, 11, { priority: 2 });
  light(k, 0, STAGE.top + 3.6, -19.5, AMBER, 6, 10, { priority: 2, floorY: STAGE.top });
  for (const s of [-1, 1]) for (const z of [-11, -5.5]) light(k, s * 8.6, 4.6, z, VIOLET, 3, 8);
}

/* ───────────── pomieszczenia zachodnie ───────────── */

function planning(k) {
  const room = 'plan';
  // Stół z planem przejęcia świata, mapa, tablica „v14”, cele: Kurogane i przekreślona ISKRA.
  put(k, 'off_conference_table', -14.6, 0, -15.6, 0);
  for (const x of [-16.6, -14.6, -12.6]) {
    put(k, 'res_dining_chair', x, 0, -17.1, 0);
    put(k, 'res_dining_chair', x, 0, -14.1, PI);
  }
  floorDecal(k, 'off_scattered_contracts', -15.9, -16.3, 0.72, 0.44, 0.1, 1, 0.814);
  k.deco('blk_pizza', -12.65, 0.81, -15.05, 0.2);
  k.deco('blk_pizza', -12.65, 0.94, -15.05, 0.5);
  k.deco('blk_mug', -16.2, 0.815, -15.2, 0);
  k.deco('blk_mug', -14.0, 0.815, -16.0, 1.2);
  k.deco('blk_table_lamp', -17.0, 0.815, -15.9, 0);
  light(k, -17.0, 1.7, -15.9, CANDLE, 2.6, 5);
  wallDecal(k, room, 'n', -14.6, 2.05, 'ech_world_plan', 4.0, 2.0, { lit: true, back: 0.06 });
  box(k, -14.6, 2.05, -19.93, 4.2, 2.2, 0.04, 'wood', still);
  wallDecal(k, room, 'w', -15.0, 1.9, 'ech_whiteboard', 3.2, 1.6, { back: 0.07 });
  box(k, -19.93, 1.9, -15.0, 0.06, 2.0, 3.4, 'trim', still);
  wallDecal(k, room, 's', -17.6, 1.9, 'ech_iskra_crossed', 1.9, 0.95, { lit: true });
  wallDecal(k, room, 's', -12.2, 1.9, 'ech_kurogane_target', 1.4, 1.4, { lit: true });
  against(k, room, 'e', -17.6, 'lab_corkboard_evidence', { collide: false, y: 0.9 });
  put(k, 'res_holo_globe_stand', -18.8, 0, -11.4, 0.4);
  against(k, room, 'n', -10.6, 'blk_bookshelf');
  against(k, room, 'n', -18.7, 'blk_bookshelf');
  k.deco('vlt_rug', -14.6, 0, -15.6, 0, 0.8);
  put(k, 'blk_wastebasket', -10.3, 0, -13.4, 0);
  k.deco('blk_papers', -11.2, 0, -11.2, 2.1);
  pendant(k, -14.6, -15.6, CANDLE, 5, 9, H, { priority: 1.5 });
  light(k, -18.8, 2.0, -11.4, VIOLET, 2.4, 5);
}

function surveillance(k) {
  const room = 'surv';
  // Inwigilacja: ściany kineskopów z podglądem miasta, kable, podsłuch, słuchawki.
  against(k, room, 'w', -7.6, 'blm_crt_stack');
  against(k, room, 'w', -5.0, 'blm_crt_stack_b');
  against(k, room, 'w', -2.4, 'blm_crt_stack');
  for (const z of [-7.6, -5.0, -2.4]) wallDecal(k, room, 'w', z, 2.45, 'ech_screen_feeds', 1.8, 0.9);
  // Stanowisko hakera na zachód od drzwi do pokoju planowania (x −16…−14).
  against(k, room, 'n', -18.4, 'blm_hacker_desk');
  wallDecal(k, room, 'n', -18.4, 2.45, 'ech_screen_feeds', 2.0, 1.0);
  put(k, 'off_office_chair', -18.4, 0, -8.4, PI);
  for (const [x, z, yaw] of [[-17.6, -4.4, Q], [-17.6, -6.8, Q]]) put(k, 'pst_crt', x, 0, z, yaw);
  put(k, 'brk_prep_table', -13.0, 0, -4.6, Q);
  k.deco('blk_radio', -13.0, 1.01, -4.0, -Q);
  k.deco('blk_headset', -12.9, 1.2, -5.0, 0.4);
  k.deco('blk_mug', -13.1, 1.2, -5.5, 0);
  put(k, 'brk_chair', -14.0, 0, -4.6, Q);
  put(k, 'pst_crt', -11.0, 0, -8.6, -Q);
  k.deco('blk_cables', -15.6, 0, -6.0, 0.2);
  k.deco('blk_cables', -12.4, 0, -1.4, 1.4);
  k.deco('blk_cables', -17.8, 0, -1.4, 0.3);
  against(k, room, 's', -10.4, 'off_office_server_rack');
  against(k, room, 's', -12.4, 'cave_case_stack');
  against(k, room, 'e', -8.3, 'lab_corkboard_evidence', { collide: false, y: 0.9 });
  wallDecal(k, room, 'n', -12.0, 2.2, 'lux_surveillance_doc', 0.9, 1.2, { lit: true });
  boardedWindow(k, room, 'w', -0.9, { y: 1.3, w: 1.1, h: 1.0 });
  light(k, -18.6, 1.5, -5.0, COLD, 4, 7, { flicker: { pattern: 'buzz', strength: 0.25 } });
  light(k, -18.4, 1.9, -9.0, COLD, 3, 6);
  bulb(k, -13.4, -4.6, '#6dff4a', 2.2, 6);
}

function kitchen(k) {
  const room = 'kitchen';
  // Kuchnia sekty: piętrzące się naczynia (Kane nie przyszedł na zmywanie), pizza, grafik dyżurów.
  // Zabudowa po obu stronach drzwi do pokoju nasłuchu (x −16…−14).
  against(k, room, 'n', -18.7, 'blk_kitchen');
  against(k, room, 'n', -16.8, 'blk_fridge');
  against(k, room, 'n', -12.6, 'blk_kitchen');
  against(k, room, 'n', -11.0, 'pst_sink');
  wallDecal(k, room, 'n', -16.8, 1.4, 'ech_rota', 0.5, 0.67, { back: 0.77, lit: true });
  wallDecal(k, room, 'n', -11.25, 1.6, 'ech_rota', 0.9, 1.2, { lit: true });
  // Wieża brudnych talerzy i garnków przy zlewie.
  for (let i = 0; i < 9; i++) box(k, -12.7 + (i % 2) * 0.02, 0.938 + i * 0.025, 0.55, 0.32, 0.025, 0.32, 'blk_white', { walkable: false });
  k.deco('blk_pot', -13.5, 0.93, 0.52, 0.2);
  k.deco('blk_pot', -18.2, 0.93, 0.5, 0.2);
  k.deco('blk_pot', -18.9, 0.93, 0.52, 1.1);
  k.deco('blk_mug', -17.7, 0.925, 0.45, 0);
  put(k, 'brk_mess_table', -15.2, 0, 5.2, 0);
  for (const [x, z, yaw] of [[-16.4, 4.0, 0], [-14.0, 4.0, 0], [-16.4, 6.4, PI], [-14.0, 6.4, PI]]) put(k, 'blk_dining_chair', x, 0, z, yaw);
  for (const [x, y, z] of [[-15.6, 0.785, 5.2], [-15.6, 0.915, 5.2], [-15.6, 1.045, 5.2]]) k.deco('blk_pizza', x, y, z, 0.3);
  k.deco('blk_pot', -14.4, 0.785, 5.4, 0);
  k.deco('blk_mug', -14.0, 0.785, 4.9, 0);
  k.deco('blk_mug', -16.6, 0.785, 5.5, 2);
  // Stos pudełek po pizzy pod ścianą i worki śmieci.
  for (let i = 0; i < 7; i++) k.deco('blk_pizza', -19.45, i * 0.129, 8.7 + (i % 2) * 0.03, i * 0.2);
  for (let i = 0; i < 4; i++) k.deco('blk_pizza', -18.9, i * 0.129, 9.35, i * 0.4);

  put(k, 'blk_wastebasket', -11.0, 0, 2.4, 0);
  against(k, room, 'w', 3.4, 'blk_wall_shelf', { collide: false, y: 1.5 });
  against(k, room, 'w', 5.8, 'blk_wall_clock', { collide: false, y: 2.2 });
  against(k, room, 's', -18.0, 'blk_wall_unit');
  boardedWindow(k, room, 'w', 7.6, { glow: true });
  // Przejście do ukrytej komory za „przypadkiem” odsuniętą szafką.
  put(k, 'pst_cabinet', -14.4, 0, 9.2, PI);
  pendant(k, -15.2, 5.2, WARM, 5, 9);
  light(k, -16.0, 1.6, 0.6, CANDLE, 2.5, 5);
}

function hiddenRoom(k) {
  const room = 'hidden';
  // Ukryta komora: ołtarzyk fanów Kane'a, skarbiec sekty (12 kredytów i pizza), zapasowy „Kamień”.
  // Pusty tron „zarezerwowany dla Kane'a” z karteczką nad nim; świece i znaki Kręgu.
  against(k, room, 'w', 15.0, 'pst_throne');
  wallDecal(k, room, 'w', 15.0, 2.45, 'ech_kane_note', 1.2, 0.6, { lit: true });
  light(k, -19.0, 2.0, 15.0, CANDLE, 4, 6.5, { priority: 1.5, flicker: { pattern: 'fire', strength: 0.4 } });
  put(k, 'ab_candle_shrine', -19.4, 0, 12.6, Q);
  put(k, 'ab_candle_shrine', -19.4, 0, 17.4, Q);
  for (const z of [12.6, 17.4]) wallDecal(k, room, 'w', z, 2.15, 'ech_sigil', 0.86, 0.86);
  light(k, -19.0, 1.2, 12.6, CANDLE, 2, 4, { flicker: { pattern: 'fire', strength: 0.4 } });
  light(k, -19.0, 1.2, 17.4, CANDLE, 2, 4, { flicker: { pattern: 'fire', strength: 0.4 } });
  candles(k, -17.6, 13.4, Q, { lamp: false });
  candles(k, -17.6, 16.6, Q, { lamp: false });
  put(k, 'trm_crate_secure', -11.4, 0, 18.9, 0.1);
  k.deco('blk_pizza', -11.4, 1.0, 18.9, 0.3);
  k.deco('blk_mug', -11.0, 1.0, 18.6, 0);
  put(k, 'cave_case_stack', -14.0, 0, 19.1, PI);
  // Po posłaniu da się chodzić (także wrogom): pełna bryła dawała graczowi miejsce poza ich zasięgiem.
  k.deco('ab_mattress_camp', -15.4, 0, 12.4, 0.1);
  box(k, -15.4, 0.1, 12.4, 2.1, 0.2, 1.9, 'fabric', { visible: false, walkable: true });
  k.deco('nat_boulder_c', -12.0, 0, 12.6, 1.2, 0.45);
  box(k, -12.0, 0.28, 12.6, 0.55, 0.56, 0.55, 'concrete', hidden);
  light(k, -12.0, 0.8, 12.6, VIOLET, 1.6, 3);
  floorDecal(k, 'ech_sigil', -16.4, 15.0, 2.4, 2.4, 0.4, 0.75);
  wallDecal(k, room, 's', -13.6, 1.2, 'off_scattered_contracts', 1.0, 0.7, { lit: true });
  put(k, 'blk_parts_chest', -18.6, 0, 19.55, PI);
  k.deco('blk_bags', -12.6, 0, 19.6, 0.2);
  wallDecal(k, room, 'n', -16.8, 1.8, 'ab_graffiti_tally', 1.0, 0.8);
  wallDecal(k, room, 'e', 13.0, 1.7, 'ab_graffiti_eyes', 1.2, 0.9);
  wallDecal(k, room, 's', -11.8, 2.2, 'ech_world_plan', 1.4, 0.7, { lit: true });
  boardedWindow(k, room, 's', -16.2, { glow: true });
  boardedWindow(k, room, 'w', 18.4, { y: 1.2, w: 1.0, h: 1.0 });
  // Skarbiec sekty pod ścianą wschodnią: regał z „funduszem” i skrzynka na pizzę.
  against(k, room, 'e', 17.2, 'blk_bookshelf');
  against(k, room, 'e', 13.2, 'lux_boxes');
  put(k, 'brk_footlocker', -11.3, 0, 15.6, Q);
  k.deco('blk_pizza', -11.3, 0.5, 15.6, 0.4);
  k.deco('blk_mug', -11.2, 0.5, 15.1, 0);
  wallDecal(k, room, 'e', 15.6, 1.6, 'ech_rota', 0.6, 0.8, { lit: true });
  light(k, -11.0, 1.9, 17.2, CANDLE, 2, 4.5);
  bulb(k, -14.2, 16.4, CANDLE, 2, 6, H, { pattern: 'fail', strength: 0.35 });
  // Ostatni strażnik tronu: zmarł na czuwaniu przed pustym tronem, obok kubek i świeczki.
  corpse(k, -15.0, 15.8, 2.2);
  vigil(k, -13.9, 16.9, 0.6);
}

/* ───────────── pomieszczenia wschodnie ───────────── */

function archive(k) {
  const room = 'archive';
  // Biblioteka: regały pod sufit po obu stronach środkowej alejki do wyjścia, katalog kartkowy,
  // pulpit do czytania, drabina, stosy ksiąg. Alejka x 13,2…16,8 prowadzi do drzwi wyjścia (x = 15).
  for (const x of [11.4, 18.4]) against(k, room, 'n', x, 'res_bookshelf_wall');
  for (const x of [11.6, 18.4]) put(k, 'res_bookshelf_wall', x, 0, -15.6, 0);
  put(k, 'lux_ladder', 17.6, 0, -18.7, Q);
  against(k, room, 'e', -17.6, 'vlt_card_catalog');
  put(k, 'vlt_reading_desk', 17.4, 0, -12.6, 0);
  put(k, 'vlt_chair', 17.4, 0, -11.5, PI);

  light(k, 18.4, 1.9, -12.8, CANDLE, 3, 5.5);
  for (const [x, z] of [[10.5, -18.6], [10.5, -14.4], [19.3, -14.6]]) put(k, 'lux_boxes', x, 0, z, Q);
  wallDecal(k, room, 's', 18.2, 1.9, 'ech_manifesto', 0.9, 1.2, { lit: true });
  wallDecal(k, room, 'w', -17.8, 1.8, 'vlt_portrait_founder', 1.0, 1.3, { lit: true });
  k.deco('vlt_rug', 15.0, 0, -14.4, Q, 0.6);
  pendant(k, 15.0, -15.6, CANDLE, 4, 8);
  light(k, 15.0, 2.4, -19.2, VIOLET, 2.4, 5);
  k.deco('vlt_sconce', 19.95, 2.4, -11.6, -Q);
}

function mirrorRoom(k) {
  const room = 'mirror';
  // Pokój Twina: wszystko podwójne i symetryczne względem osi z = −5 (drzwi pośrodku ściany, lustro naprzeciw).
  const Z = -5;
  against(k, room, 'e', Z, 'res_oneway_mirror', { collide: false });
  k.deco('vlt_rug', 15.2, 0, Z, Q);
  for (const s of [-1, 1]) {
    const side = s > 0 ? 's' : 'n';
    put(k, 'blk_bed', 18.6, 0, Z + s * 3.6, -Q);
    against(k, room, side, 12.0, 'res_coat_closet');
    against(k, room, side, 15.3, 'blk_dining_table');
    const [, dz] = spot(room, side, 15.3, 0.38);
    k.deco('blk_mug', 14.98, 0.78, dz, 0.6);
    k.deco('blk_papers', 15.55, 0.78, dz, 0.2);
    put(k, 'blk_dining_chair', 15.25, 0, Z + s * 3.55, s > 0 ? 0 : PI);
    put(k, 'blk_armchair', 13.4, 0, Z + s * 2.0, s > 0 ? PI : 0);
    put(k, 'blk_side_table', 12.4, 0, Z + s * 2.0, 0);
    k.deco('blk_mug', 12.25, 0.55, Z + s * 2.0, PI / 2);
    k.deco('blk_table_lamp', 12.6, 0.55, Z + s * 2.1, 0);
    against(k, room, side, 17.1, 'blk_frame', { collide: false, y: 1.5 });
    against(k, room, side, 13.6, 'blk_wall_clock', { collide: false, y: 2.5 });
    wallDecal(k, room, side, 18.75, 1.85, 'ech_recruit', 0.8, 1.07, { lit: true });
    wallDecal(k, room, side, 15.4, 2.35, 'ech_sigil', 0.5, 0.5, { lit: true });
    light(k, 12.6, 1.0, Z + s * 2.1, CANDLE, 2.2, 4.5);
    put(k, 'blk_suitcase', 19.6, 0, Z + s * 1.7, -Q);
  }
  pendant(k, 16.2, Z, WARM, 4, 8);
  for (const s of [-1, 1]) wallDecal(k, room, 'e', Z + s * 2.9, 1.7, 'vlt_portrait_founder', 1.0, 1.3, { lit: true });
  light(k, 19.4, 2.1, Z, VIOLET, 2.6, 5);
}

function dorm(k) {
  const room = 'dorm';
  // Sypialnia: materace w rzędzie, piętrowe łóżka, suszarka z szatami, budziki, świeczki.
  for (const z of [1.75, 4.4, 7.2]) put(k, 'pst_mattress', 18.8, 0, z, Q);
  put(k, 'brk_bunk_messy', 11.3, 0, 8.6, 0);
  put(k, 'blk_bunk', 13.2, 0, 8.6, 0);
  put(k, 'blk_drying_rack', 12.4, 0, 9.45, 0);
  put(k, 'dc_coat_rack', 14.6, 0, 0.6, 0);
  put(k, 'blk_suitcase', 19.6, 0, 9.4, 0.2);
  k.deco('blk_rug_mat', 15.8, 0, 4.4, Q);
  candles(k, 19.4, 3.0, -Q, { lamp: false });
  candles(k, 19.4, 5.8, -Q, { power: 1.8, range: 4.5 });
  wallDecal(k, room, 'e', 4.4, 2.3, 'ech_sigil', 0.9, 0.9, { lit: true });
  wallDecal(k, room, 'n', 17.6, 1.8, 'ech_rota', 0.72, 0.96, { lit: true });
  wallDecal(k, room, 'w', 1.6, 1.7, 'ech_recruit', 0.8, 1.07, { lit: true });
  against(k, room, 'n', 12.0, 'blk_coat_rack');
  boardedWindow(k, room, 'e', 8.9, { y: 1.3, w: 1.0, h: 1.0, glow: true });
  pendant(k, 15.4, 4.4, CANDLE, 3.6, 8);
  for (const z of [1.75, 4.4, 7.2]) put(k, 'brk_footlocker', 17.3, 0, z, Q);
  k.deco('blk_table_lamp', 17.3, 0.5, 4.4, 0);
  k.deco('blk_mug', 17.25, 0.5, 1.65, 0);
  k.deco('blk_radio', 17.3, 0.5, 7.4, Q);
  put(k, 'pst_mattress_b', 12.6, 0, 3.4, 0.08);
  put(k, 'pst_mattress_b', 14.2, 0, 3.6, -0.1);
  k.deco('blk_bags', 12.1, 0.25, 2.6, 0.3);
  k.deco('blk_laundry', 15.2, 0, 6.6, 0.6);
  k.deco('blk_shoes', 16.6, 0, 2.6, 0.2);
  k.deco('blk_shoes', 16.5, 0, 6.1, 1.4);
  against(k, room, 'w', 6.6, 'blk_wall_clock', { collide: false, y: 2.3 });
  against(k, room, 's', 18.0, 'blk_wall_shelf', { collide: false, y: 1.5 });
  for (const x of [11.0, 13.2]) k.deco('blk_bags', x, 0, 7.2, 0.4);
  // Sznur na pranie z szatami i ręcznikami, prywatne drobiazgi, świeczki na skrzyniach.
  box(k, 16.0, 2.32, 5.0, 0.045, 0.045, 9.7, 'wood', still);
  for (const [z, w, h] of [[0.9, 0.5, 0.7], [1.6, 0.4, 0.5], [2.4, 0.55, 0.8], [6.3, 0.6, 0.9], [7.1, 0.35, 0.45], [8.6, 0.5, 0.65]]) {
    box(k, 16, 2.32 - h / 2, z, 0.04, h, w, 'fabric', still);
    for (const edge of [-1, 1])
      box(k, 16, 2.32, z + edge * w * 0.36, 0.07, 0.13, 0.04, 'wood', still);
  }
  for (const z of [1.95, 4.8, 6.95]) {
    box(k, 17.35, 0.55, z, 0.06, 0.1, 0.06, 'light_white', still);
    box(k, 17.35, 0.62, z, 0.025, 0.04, 0.025, 'neon_amber', still);
  }
  candles(k, 12.6, 0.62, 0, { lamp: false });
  k.deco('blk_schoolbag', 10.95, 0, 1.1, 0.5);
  k.deco('blk_papers', 18.6, 0.25, 4.0, 0.7);
  k.deco('blk_headset', 18.9, 0.17, 4.7, 2.0);
  k.deco('blk_cans', 12.3, 0, 7.5, 0.3);
  put(k, 'blk_basket', 16.4, 0, 9.4, 0.2);
  wallDecal(k, room, 'e', 7.2, 1.9, 'ech_recruit', 0.9, 1.2);
}

function store(k) {
  const room = 'store';
  // Rupieciarnia: tu sekta zbija deski i maluje ostrzeżenia; stosy desek, puszki farby, warsztat.
  for (let i = 0; i < 8; i++) box(k, 18.2, 0.04 + i * 0.07, 13.2 + (i % 2) * 0.05, 1.2 + (i % 3) * 0.1, 0.06, 3.0, BOARDS, { walkable: false });
  for (let i = 0; i < 5; i++) {
    const x = 11.0 + i * 0.22;
    const lean = 0.25 + (i % 2) * 0.06;
    k.arena.block({ position: vec(x, 1.25, 19.55 - lean), size: vec(0.19, 2.5, 0.035), material: BOARDS, walkable: false, rotation: vec(-lean / 1.2, 0, 0) });
  }
  put(k, 'cave_workbench', 14.6, 0, 19.4, PI);
  put(k, 'lux_paint_cans', 16.8, 0, 19.3, PI);
  put(k, 'trm_tool_cart', 12.8, 0, 16.4, 0.4);
  put(k, 'lux_ladder', 19.3, 0, 19.0, -Q);
  put(k, 'lux_scaffold', 18.4, 0, 11.15, 0);
  // Niedokończona tablica „NIE WCHODZIĆ” na kozłach.
  box(k, 13.0, 0.85, 12.6, 2.2, 0.06, 1.1, BOARDS, { walkable: false });
  for (const x of [12.2, 13.8]) box(k, x, 0.41, 12.6, 0.1, 0.82, 1.0, 'wood', still);
  decal(k, 'ech_keep_out', 13.0, 0.89, 12.6, 1.9, 0.95, 0, 'floor', 1);
  k.deco('lux_paint_cans', 14.6, 0, 12.4, 0.8);
  debris(k, 12.9, 14.5, 0);
  k.deco('lux_plastic_sheet', 12.6, 0, 10.2, 0);
  wallDecal(k, room, 'n', 17.0, 1.9, 'pst_graffiti_c', 2.0, 1.0);
  wallDecal(k, room, 'w', 18.0, 1.6, 'ech_keep_out', 1.2, 0.6, { lit: true });
  boardedWindow(k, room, 's', 17.4, { glow: true });
  boardedWindow(k, room, 'e', 16.8, { y: 1.2, w: 1.2, h: 1.1 });
  put(k, 'cave_work_lamp_single', 11.0, 0, 11.0, -2.4);
  k.neon('warsztat', 19.83, 2.7, 13.0, 2.0, 1.0, -Q, COLOR.green, { pattern: 'buzz', strength: 0.3 });
  light(k, 11.6, 1.8, 12.4, WARM, 4, 7);
  bulb(k, 15.4, 16.0, WARM, 2.2, 6, H, { pattern: 'buzz', strength: 0.25 });
}


/* ───────────── Kamień ───────────── */

/** Blok obrócony wokół osi Y; zwraca funkcję mapującą lokalne (x, z) na świat. */
function rotBox(k, x, y, z, w, h, d, yaw, material, extra = {}) {
  k.arena.block({ position: vec(x, y, z), size: vec(w, h, d), material, walkable: false, rotation: vec(extra.tiltX ?? 0, yaw, extra.tiltZ ?? 0) });
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  return (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
}
/** Kamień Kręgu: nieregularne bloki ciemnej skały, fioletowe żyły, świeczki i ofiary dookoła. */
function stone(k, cx, cz) {
  rotBox(k, cx, 0.09, cz, 2.1, 0.18, 1.9, 0.2, 'vlt_floor_stone');
  const main = rotBox(k, cx, 0.95, cz, 1.0, 1.6, 0.8, 0.35, 'res_nero_marble');
  rotBox(k, cx + 0.05, 1.86, cz - 0.04, 0.7, 0.3, 0.55, 0.9, 'res_nero_marble', { tiltZ: 0.18 });
  rotBox(k, cx + 0.78, 0.55, cz + 0.32, 0.45, 0.9, 0.4, -0.5, 'vlt_dark', { tiltZ: -0.22 });
  rotBox(k, cx - 0.74, 0.42, cz - 0.42, 0.55, 0.5, 0.5, 0.95, 'vlt_dark', { tiltX: 0.12 });
  rotBox(k, cx - 0.3, 0.3, cz + 0.72, 0.35, 0.24, 0.3, -0.3, 'res_nero_marble');
  // Żyły światła na licach głównej bryły (obie strony) i szczelina na wierzchu.
  for (const [lx, h, y] of [[-0.18, 1.1, 0.95], [0.22, 0.7, 1.2], [0.05, 0.4, 0.55]]) {
    for (const side of [1, -1]) {
      const [x, z] = main(lx * side, 0.41 * side);
      k.arena.block({ position: vec(x, y, z), size: vec(0.045, h, 0.02), material: 'neon_violet', walkable: false, rotation: vec(0, 0.35, 0.08 * side) });
    }
  }
  for (const side of [1, -1]) {
    const [x, z] = main(0.51 * side, 0.05);
    k.arena.block({ position: vec(x, 0.9, z), size: vec(0.02, 0.9, 0.05), material: 'neon_violet', walkable: false, rotation: vec(0.1, 0.35, 0) });
  }
  // Krąg świeczek na posadzce (woskowe słupki z płomykami) i ofiary.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * PI + 0.1;
    const r = 1.45 + (i % 2) * 0.12, hh = 0.1 + (i % 3) * 0.06;
    const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    box(k, x, hh / 2, z, 0.06, hh, 0.06, 'light_white', still);
    box(k, x, hh + 0.025, z, 0.025, 0.045, 0.025, 'neon_amber', still);
  }
  k.deco('blk_pot', cx + 0.8, 0.18, cz - 0.5, 0.3);
  k.deco('blk_mug', cx - 0.85, 0.18, cz + 0.35, 1.1);
  k.deco('blk_papers', cx + 0.62, 0.18, cz + 0.72, 0.4);
  k.deco('blk_tea_tray', cx - 0.25, 0.18, cz - 0.75, 2.1);
  decal(k, 'vlt_portrait_founder', cx + 0.15, 0.185, cz + 0.72, 0.22, 0.28, 0.5, 'floor', 1, true);
  floorDecal(k, 'ab_ash_circle', cx, cz, 2.8, 2.8, 0.4, 0.45, 0.19);
}

/* ───────────── runda 2: okładziny ścian, sufity ───────────── */

/** Ściany pomieszczenia: linia osi (dla otworów), lico, zakres wzdłuż ściany i zwrot do wnętrza. */
function roomSides(key) {
  const [x0, x1, z0, z1] = ROOMS[key].r;
  const off = (v, b) => (Math.abs(v) === b ? 0 : 0.15);
  const ix0 = x0 + off(x0, BX), ix1 = x1 - off(x1, BX), iz0 = z0 + off(z0, BZ), iz1 = z1 - off(z1, BZ);
  return [
    { side: 'n', axis: 'x', at: z0, face: iz0, n: 1, a: ix0, b: ix1 },
    { side: 's', axis: 'x', at: z1, face: iz1, n: -1, a: ix0, b: ix1 },
    { side: 'w', axis: 'z', at: x0, face: ix0, n: 1, a: iz0, b: iz1 },
    { side: 'e', axis: 'z', at: x1, face: ix1, n: -1, a: iz0, b: iz1 },
  ];
}
/** Płyta przy licu ściany: odcinek [a, b], wysokość [y0, y1], odsunięcie `o0` i grubość `d`. */
function facePanel(k, w, a, b, y0, y1, o0, d, mat) {
  if (b - a < 0.05 || y1 - y0 < 0.02) return;
  const c = w.face + w.n * (o0 + d / 2);
  if (w.axis === 'x') box(k, (a + b) / 2, (y0 + y1) / 2, c, b - a, y1 - y0, d, mat, still);
  else box(k, c, (y0 + y1) / 2, (a + b) / 2, d, y1 - y0, b - a, mat, still);
}
const cutOut = (spans, g0, g1) => spans.flatMap(([s0, s1]) => cutSpan(s0, s1, g0, g1));
function wallOpenings(w) {
  return OPENINGS.filter((o) => o.axis === w.axis && Math.abs(o.at - w.at) < 0.05 && o.c > w.a - 0.5 && o.c < w.b + 0.5);
}

/** Boazeria z desek, listwa, tapeta z odpadniętymi płatami (odsłonięty okopcony tynk), gzyms, opaski drzwi. */
function lining(k, key) {
  const top = ROOMS[key].h ?? H;
  for (const w of roomSides(key)) {
    const spans = openSpans(w.axis, w.at, w.a, w.b, 0);
    const wins = WINDOWS.filter((v) => v.room === key && v.side === w.side);
    for (const [a, b] of spans) {
      facePanel(k, w, a, b, 0, 1.1, 0.005, LINE - 0.005, BOARDS);
      facePanel(k, w, a, b, 0, 0.14, 0, 0.05, 'wood');
      // Listwa kończy się na opasce drzwi (bez wspólnych lic).
      const cased = (t) => wallOpenings(w).some((o) => o.kind !== 'breach' && o.kind !== 'sealed' && Math.min(Math.abs(o.c - o.w / 2 - t), Math.abs(o.c + o.w / 2 - t)) < 0.01);
      facePanel(k, w, a + (cased(a) ? 0.12 : 0), b - (cased(b) ? 0.12 : 0), 1.08, 1.16, 0, 0.06, 'trim');
      let paper = [[a, b]];
      for (const v of wins) paper = cutOut(paper, v.a, v.b);
      for (const [p0, p1] of paper) {
        // Płaty odpadniętej tapety: postrzępiony ubytek z tynkiem i listwami na ciągłej okładzinie.
        facePanel(k, w, p0, p1, 1.16, top - 0.2, 0.005, LINE - 0.005, PAPER);
        for (let t = p0 + 0.6; t < p1 - 1.4; t += 2.2 + rnd() * 2.5) {
          if (rnd() >= 0.55) continue;
          const along = t + 0.45, size = 1.25 + rnd() * 0.75, y = 1.95 + rnd() * 0.5;
          const [x, z, yaw] = spot(key, w.side, along, 0.008);
          const near = (q, r) => Math.hypot(q.x - x, q.z - z) < r && Math.abs(q.y - y) < 1.3;
          if (along - size / 2 < p0 || along + size / 2 > p1) continue;
          if (k.decals.some((q) => q.surface === 'wall' && near(q.position, size / 2 + q.size.w / 2 - 0.1))) continue;
          decal(k, `run27_peel_${'abc'[Math.floor(rnd() * 3)]}`, x, y, z, size, size, yaw);
        }
      }
      for (const v of wins) {
        const [g0, g1] = [Math.max(a, v.a), Math.min(b, v.b)];
        if (g1 <= g0) continue;
        facePanel(k, w, g0, g1, 1.16, v.y0, 0.005, LINE - 0.005, PAPER);
        facePanel(k, w, g0, g1, v.y1, top - 0.2, 0.005, LINE - 0.005, PAPER);
      }
      facePanel(k, w, a, b, top - 0.2, top, 0, 0.1, 'trim');
    }
    // Nad otworami tapeta i gzyms, wokół otworów drewniane opaski.
    for (const o of wallOpenings(w)) {
      if (o.kind === 'sealed') continue;
      const [g0, g1] = [Math.max(w.a, o.c - o.w / 2), Math.min(w.b, o.c + o.w / 2)];
      if (g1 <= g0) continue;
      if (o.h < top - 0.2) facePanel(k, w, g0, g1, o.h, top - 0.2, 0.005, LINE - 0.005, PAPER);
      facePanel(k, w, g0, g1, top - 0.2, top, 0, 0.1, 'trim');
      if (o.kind !== 'breach') {
        facePanel(k, w, g0 - 0.12, g0, 0, o.h + 0.12, 0, 0.075, 'wood');
        facePanel(k, w, g1, g1 + 0.12, 0, o.h + 0.12, 0, 0.075, 'wood');
        facePanel(k, w, g0, g1, o.h, o.h + 0.12, 0, 0.075, 'wood');
      }
    }
  }
}

/** Łaty desek przybite do ścian w ruinie (z dala od otworów i okien). */
function wallPatches(k, key, count = 2) {
  for (const w of roomSides(key)) {
    let spans = openSpans(w.axis, w.at, w.a, w.b, 0);
    for (const v of WINDOWS.filter((q) => q.room === key && q.side === w.side)) spans = cutOut(spans, v.a - 0.3, v.b + 0.3);
    spans = spans.filter(([a, b]) => b - a > 2);
    for (let i = 0; i < count && spans.length; i++) {
      const [a, b] = spans[Math.floor(rnd() * spans.length)];
      const c = a + 0.8 + rnd() * (b - a - 1.6);
      const y = 0.7 + rnd() * 1.1;
      const n = 3 + Math.floor(rnd() * 3);
      const vertical = rnd() < 0.5;
      const at = w.face + w.n * (0.02 + (i % 2) * 0.01);
      // Łata nie zakrywa plakatu, graffiti ani szyldu na tej samej ścianie (losowanie bez zmian).
      const taken = k.decals.some((q) => {
        if (q.surface !== 'wall') return false;
        const [along0, across] = w.axis === 'x' ? [q.position.x, q.position.z] : [q.position.z, q.position.x];
        return Math.abs(across - w.face) < 0.2 && Math.abs(along0 - c) < q.size.w / 2 + 0.85 && Math.abs(q.position.y - y - 0.4) < q.size.h / 2 + 0.75;
      });
      for (let j = 0; j < n; j++) {
        const along = vertical ? c + (j - n / 2) * 0.21 : c + (rnd() - 0.5) * 0.1;
        const yy = vertical ? y + 0.4 : y + j * 0.21;
        const len = vertical ? 1.0 + rnd() * 0.5 : 1.1 + rnd() * 0.5;
        const tilt = vertical ? Q + (rnd() - 0.5) * 0.08 : (rnd() - 0.5) * 0.06;
        const [x, z] = w.axis === 'x' ? [along, at] : [at, along];
        if (!taken) plank(k, x, yy, z, len, w.axis, w.axis === 'x' ? tilt : -tilt);
      }
    }
  }
}

/** Belki stropowe (z pominięciem opraw lamp), zacieki i odpadnięty tynk z widocznym deskowaniem stropu. */
function ceilings(k) {
  const decor = k.arena.toRoom().decor ?? [];
  const hanging = decor.filter((d) => /pendant|bulb|lamp|ring|chandelier|sconce/.test(d.model) && d.position.y > 2);
  for (const room of Object.values(ROOMS)) {
    if (room.h) continue;
    const [x0, x1, z0, z1] = room.r;
    const ruin = room.wall === SOOT;
    const alongX = x1 - x0 < z1 - z0; // belki w poprzek krótszego wymiaru
    const [a0, a1] = alongX ? [z0, z1] : [x0, x1];
    const n = Math.max(2, Math.round((a1 - a0) / 2.4));
    for (let i = 1; i < n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      if (hanging.some((d) => Math.abs((alongX ? d.position.z : d.position.x) - t) < 0.55 && d.position.x > x0 && d.position.x < x1 && d.position.z > z0 && d.position.z < z1)) continue;
      if (alongX) box(k, (x0 + x1) / 2, H - 0.11, t, x1 - x0 - 0.3, 0.22, 0.2, ruin ? BOARDS : 'wood', still);
      else box(k, t, H - 0.11, (z0 + z1) / 2, 0.2, 0.22, z1 - z0 - 0.3, ruin ? BOARDS : 'wood', still);
    }
    // Zacieki na suficie (naklejka podłogowa jest dwustronna, widać ją od spodu).
    for (let i = 0; i < (ruin ? 2 : 1); i++) {
      const x = x0 + 1.2 + rnd() * (x1 - x0 - 2.4), z = z0 + 1.2 + rnd() * (z1 - z0 - 2.4);
      decal(k, i ? 'ab_soot_scorch' : 'res_drain_stain', x, H - 0.025, z, 1.6 + rnd(), 1.2 + rnd(), rnd() * PI, 'floor', 0.55);
    }
    if (ruin) {
      const x = x0 + 1.5 + rnd() * (x1 - x0 - 3), z = z0 + 1.5 + rnd() * (z1 - z0 - 3);
      for (let j = 0; j < 5; j++) box(k, x + (j - 2) * 0.22, H - 0.012, z, 0.18, 0.02, 1.1 + rnd() * 0.3, BOARDS, still);
      floorDecal(k, 'crack_floor', x, z, 1.4, 1.2, rnd() * PI, 0.5);
    }
  }
}

/** Sanktuarium: pilastry teatralne, sztankiety z reflektorami, zacieki. */
function sanctuaryArchitecture(k) {
  const pil = (x, z, alongX, s) => {
    const [w, d] = alongX ? [0.5, 0.24] : [0.24, 0.5];
    const [ox, oz] = alongX ? [0, s * (LINE + 0.12)] : [s * (LINE + 0.12), 0];
    box(k, x + ox, (HS - 0.2) / 2, z + oz, w, HS - 0.2, d, 'res_dark_walnut', still);
    box(k, x + ox, HS - 0.45, z + oz, alongX ? 0.72 : 0.36, 0.22, alongX ? 0.36 : 0.72, 'trim', still);
    box(k, x + ox, 0.15, z + oz, alongX ? 0.64 : 0.32, 0.3, alongX ? 0.32 : 0.64, 'trim', still);
  };
  for (const sx of [-1, 1]) for (const z of [-3.2, -13.6, -17.2]) pil(sx * 9.35, z, false, -sx);
  for (const x of [-4.2, 4.2]) pil(x, -0.15, true, -1);
  for (const z of [-13.6, -10.0, -4.4]) {
    box(k, 0, 6.7, z, 15, 0.08, 0.08, 'metal', still);
    for (const x of [-5, 5]) box(k, x, 7.1, z, 0.03, 0.76, 0.03, 'metal', still);
    // Środkiem sztankietu nad sceną idzie lina Dzwonu Echa.
    for (const x of [-6, -3, 0, 3, 6]) if (x || z !== -13.6) k.deco('dc_moving_head', x, 6.66, z, PI);
  }
  light(k, 2.4, 6.0, -13.0, AMBER, 5, 10, { priority: 1.5 });
  for (const [x, z] of [[-6, -15.5], [5.5, -2.5], [-3, -10.5]]) decal(k, 'res_drain_stain', x, HS - 0.025, z, 2.4, 1.6, rnd() * PI, 'floor', 0.5);
}

export function build(k) {
  shell(k);
  gate(k);
  corridor(k, 'wcorr', -10.5, -6);
  corridor(k, 'ecorr', 6, 10.5);
  foyer(k);
  sanctuary(k);
  planning(k);
  surveillance(k);
  kitchen(k);
  hiddenRoom(k);
  archive(k);
  mirrorRoom(k);
  dorm(k);
  store(k);
  for (const key of LINED) lining(k, key);
  for (const key of ['gate', 'surv', 'hidden', 'store']) wallPatches(k, key, 1);
  for (const key of ['wcorr', 'ecorr']) wallPatches(k, key, 2);
  sanctuaryArchitecture(k);
  ceilings(k);
  life(k);
  for (const [x, z] of [
    [-4.7, 10.6], [-4.6, 16.2], [-8.6, 19.2], [8.6, 0.9], [-19.0, -19.0], [-19.2, -0.8], [-9.8, 9.2],
    [-9.8, 19.0], [18.6, -18.2], [12.2, 6.0], [9.8, 19.0], [8.6, -13.0], [-8.8, -13.6],
  ])
    k.hideSpots.push(vec(x, 0, z));
}
export { COLOR };
