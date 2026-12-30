// „Złota klatka” (run24): luksusowe piętro Kurogane Arms w nocnej blokadzie. Dwukondygnacyjny hol
// z ptaszarnią i galerią klubową, apartamenty za szkłem (panorama miasta), zaplecze budynku.
// Mosiężne jaskółki na ścianach to kamery programu OKO DOMOWE. X na wschód, Z na południe.
import { readFileSync } from 'node:fs';
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall, spans } from './_run3Kit.mjs';
import { glassFacade } from './_run4Kit.mjs';
import { dressWalls, obstacles } from './_mapWallKit.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
const DECOR = JSON.parse(readFileSync(new URL('../../../src/world/decorBounds.json', import.meta.url), 'utf8'));
const bounds = (m) => BOUNDS[m] ?? DECOR[m];
const Q = Math.PI / 2, PI = Math.PI;
const still = { walkable: false }, hidden = { visible: false, walkable: false };

export const START_X = 0, EXIT_X = -3;
const H = 3.6, HALL_H = 7.2, LOBBY_H = 4.8;
const CONC = 'res_arch_concrete', OAK = 'run24_parquet', RUB = 'dc_rubber_floor_dark',
  NERO = 'res_nero_marble', CARPET = 'res_plush_carpet', WALNUT = 'res_dark_walnut', PAPER = 'run24_wallpaper',
  COFFER = 'run24_ceiling', BLACK = 'cmd_wall_black', SLATE = 'lux_wall_fabric';
const WARM = '#ffc98a';

export const ROOMS = {
  lux: { r: [-30, -8, -20, -6], h: H, floor: OAK, ceil: COFFER, wall: PAPER, name: 'Apartament penthouse' },
  small: { r: [-8, 8, -20, -6], h: H, floor: 'blk_floor_wood', ceil: SLATE, wall: 'blk_wallpaper', name: 'Kawalerka' },
  family: { r: [8, 30, -20, -6], h: H, floor: OAK, ceil: SLATE, wall: PAPER, name: 'Mieszkanie rodzinne' },
  gym: { r: [-30, -18, -6, 8], h: H, floor: RUB, ceil: CONC, wall: BLACK, name: 'Siłownia mieszkańców' },
  commons: { r: [-18, -8, -6, 8], h: H, floor: CARPET, ceil: COFFER, wall: PAPER, name: 'Strefa wspólna' },
  hall: { r: [-8, 8, -6, 8], h: HALL_H, floor: NERO, ceil: COFFER, wall: PAPER, name: 'Hol ptaszarni' },
  corridor: { r: [8, 18, -6, 8], h: H, floor: CARPET, ceil: COFFER, wall: PAPER, name: 'Korytarz apartamentów' },
  reno: { r: [18, 30, -6, 8], h: H, floor: 'pst_floor_concrete', ceil: CONC, wall: 'lux_drywall', name: 'Apartament w remoncie' },
  rec: { r: [-30, -18, 8, 20], h: H, floor: OAK, ceil: COFFER, wall: SLATE, name: 'Strefa rekreacyjna' },
  tech: { r: [-18, -8, 8, 20], h: H, floor: 'blm_floor_plate', ceil: CONC, wall: CONC, name: 'Pomieszczenie techniczne' },
  lobby: { r: [-8, 18, 8, 20], h: LOBBY_H, floor: NERO, ceil: COFFER, wall: PAPER, name: 'Recepcja' },
  admin: { r: [18, 30, 8, 20], h: H, floor: 'off_carpet_tile', ceil: CONC, wall: BLACK, name: 'Biuro OKO DOMOWE' },
};

const O = (axis, at, c, w, y1 = 2.9, y0 = 0) => ({ axis, at, c, w, y0, y1 });
const OPENINGS = [
  O('x', 8, 0, 6, 4), O('z', -8, 17.5, 1.4), O('z', 18, 14.5, 1.6), O('x', 8, 13, 3, 3),
  O('z', -8, 1, 4, 3), O('z', 8, 1, 3, 3), O('x', -6, 0.5, 1.6), O('z', -18, -2.5, 2),
  O('x', -6, -13.5, 1.8), O('x', 8, -24, 2.4), O('z', -18, 14.5, 1.4), O('x', -6, 13.5, 1.6),
  O('z', 18, 2.5, 1.6), O('x', -6, 26.5, 1.4), O('x', 8, 22.5, 1.4), O('x', -6, -24.5, 1.4),
  O('z', -8, 5.6, 2, 2.4, 0.9), O('z', 8, 4.5, 1.6, 2.4, 0.9),
];
const WALLS = [
  ['x', 8, -30, -8, H], ['x', 8, -8, 8, HALL_H], ['x', 8, 8, 18, LOBBY_H], ['x', 8, 18, 30, H],
  ['x', -6, -30, -8, H], ['x', -6, -8, 8, HALL_H], ['x', -6, 8, 30, H],
  ['z', -18, -6, 20, H], ['z', -8, -20, -6, H], ['z', -8, -6, 8, HALL_H], ['z', -8, 8, 20, LOBBY_H],
  ['z', 8, -20, -6, H], ['z', 8, -6, 8, HALL_H], ['z', 18, -6, 8, H], ['z', 18, 8, 20, LOBBY_H],
];

function wall(k, [axis, at, a, b, h]) {
  const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b);
  segmentedWall(k, axis, at, a, b, 0, h, WALNUT, cuts.map((o) => [o.c - o.w / 2, o.c + o.w / 2, o.y0, o.y1]), 0.3);
  // Mosiężno-orzechowe opaski otworów.
  for (const o of cuts) {
    const place = (c, y, w, hh, d, m) =>
      axis === 'x' ? box(k, c, y, at, w, hh, d, m, still) : box(k, at, y, c, d, hh, w, m, still);
    const base = o.y0;
    for (const s of [-1, 1]) {
      place(o.c + s * (o.w / 2 + 0.05), (base + o.y1) / 2, 0.1, o.y1 - base, 0.5, WALNUT);
      place(o.c + s * (o.w / 2 - 0.006), (base + o.y1) / 2, 0.02, o.y1 - base, 0.42, 'vlt_brass');
    }
    place(o.c, o.y1 + 0.06, o.w + 0.2, 0.12, 0.52, WALNUT);
    if (base > 0) place(o.c, base - 0.04, o.w + 0.2, 0.08, 0.52, WALNUT);
  }
}

/** Ściany wewnętrzne pokoju: [strona, oś, położenie lica, od, do, yaw modułu]. */
function sides(room) {
  const [x0, x1, z0, z1] = room.r;
  return [
    ['n', 'x', z0, x0, x1, 0, 1], ['s', 'x', z1, x0, x1, PI, -1],
    ['w', 'z', x0, z0, z1, Q, 1], ['e', 'z', x1, z0, z1, -Q, -1],
  ];
}
const glazed = (side, at) => (side === 'n' && at === -20) || (side !== 's' && Math.abs(at) === 30);
/**
 * Okładzina pokoju: cienkie lico w materiale pokoju i moduły 3 m (`pattern` w pętli) między otworami;
 * resztę odcinka domykają pilastry. `skip`: strony bez modułów, `lift`/`tall`: górna kondygnacja holu.
 */
function clad(k, id, pattern, { skip = '', salt = 0 } = {}) {
  const room = ROOMS[id];
  let n = salt;
  for (const [side, axis, at, a, b, yaw, sign] of sides(room)) {
    if (glazed(side, at)) continue;
    const cuts = OPENINGS.filter((o) => o.axis === axis && o.at === at && o.c > a && o.c < b);
    const face = at + sign * inset(side, at);
    if (side === 's' && at === 20 && a < START_X && b > START_X) cuts.push(O('x', at, START_X, 3.1, 3.2));
    const gaps = cuts.map((o) => [o.c - o.w / 2 - 0.1, o.c + o.w / 2 + 0.1, o.y0 ? o.y0 - 0.08 : 0, o.y1 + 0.12]);
    segmentedWall(k, axis, face + sign * 0.01, a + 0.15, b - 0.15, 0, room.h, room.wall, gaps, 0.02);
    if (!pattern || skip.includes(side)) continue;
    const from = a + 0.15, to = b - 0.15;
    const inner = face + sign * 0.02;
    const at3 = (c, y, model) => k.deco(model, axis === 'x' ? c : inner, y, axis === 'x' ? inner : c, yaw);
    const strip = (u, v) => {
      if (v - u < 0.04) return;
      const c = (u + v) / 2, m = inner + sign * 0.03;
      box(k, axis === 'x' ? c : m, H / 2 + 0.17, axis === 'x' ? m : c, axis === 'x' ? v - u : 0.06, H - 0.34, axis === 'x' ? 0.06 : v - u, WALNUT, still);
    };
    for (const [u, v] of spans(from, to, gaps.filter((g) => g[2] < 3).map(([p, q]) => [p, q]))) {
      const count = Math.floor((v - u + 0.001) / 3);
      const rest = (v - u - count * 3) / 2;
      strip(u, u + rest);
      strip(v - rest, v);
      for (let i = 0; i < count; i++) at3(u + rest + 1.5 + i * 3, 0, pattern[n++ % pattern.length]);
    }
    if (room.h === HALL_H) {
      const count = Math.floor((to - from) / 3);
      // Pilastry domykają krótkie pola między pełnymi panelami i narożnikiem.
      const width = (to - from - count * 3) / 2;
      if (width > 0.02) for (const c of [from + width / 2, to - width / 2]) {
        const m = inner + sign * 0.026;
        box(k, axis === 'x' ? c : m, 5.45, axis === 'x' ? m : c,
          axis === 'x' ? width : 0.052, 3.46, axis === 'x' ? 0.052 : width, WALNUT, still);
      }
      for (let i = 0; i < count; i++) at3((from + to) / 2 + (i - (count - 1) / 2) * 3, 3.72, 'run24_wall_tall');
    }
  }
}
function put(k, model, x, y, z, yaw = 0) {
  const { min, max } = bounds(model);
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  k.deco(model, x, y, z, yaw);
  if (model === 'res_ficus_planter') {
    box(k, x, y + 0.27, z, 0.72, 0.54, 0.73, 'metal', { ...hidden, bullets: false });
    box(k, x, y + 1.02, z, 0.24, 0.96, 0.24, 'metal', { ...hidden, bullets: false });
    return;
  }
  if (model === 'res_arc_floor_lamp') {
    const foot = x - 0.58 * Math.cos(yaw);
    box(k, foot, y + 0.06, z, 0.64, 0.12, 0.64, 'metal', hidden);
    box(k, foot, y + 0.93, z, 0.08, 1.62, 0.08, 'metal', hidden);
    box(k, x + 0.6 * Math.cos(yaw), y + 1.7, z, 0.5, 0.26, 0.5, 'metal', hidden);
    return;
  }
  box(k, x + cx * Math.cos(yaw) + cz * Math.sin(yaw), y + (min[1] + max[1]) / 2,
    z - cx * Math.sin(yaw) + cz * Math.cos(yaw), odd ? d : w, h, odd ? w : d, 'metal', hidden);
}
/** Odległość lica ściany od granicy pokoju; mur południowy stoi za granicą z = 20. */
const inset = (side, at) => (side === 's' && at === 20 ? 0 : 0.15);
const CLAD = new Set(['lux', 'family', 'commons', 'hall', 'corridor', 'rec', 'lobby']);
function against(k, room, side, along, model, { y = 0, collide = true, gap = CLAD.has(room) ? 0.13 : 0.03 } = {}) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const back = -bounds(model).min[2] + gap + inset(side, z1);
  const [x, z, yaw] = { n: [along, z0 + back, 0], s: [along, z1 - back, PI], w: [x0 + back, along, Q], e: [x1 - back, along, -Q] }[side];
  if (collide) put(k, model, x, y, z, yaw);
  else k.deco(model, x, y, z, yaw);
}
function decal(k, texture, x, y, z, w, h, yaw = 0, surface = 'wall', opacity = 1) {
  const folder = /^(lux_(tv|evac|monitoring)|screen_|run24_lock)/.test(texture) ? 'screens' : /^(lux|run24)_/.test(texture) ? 'posters' : undefined;
  k.decals.push({ texture, ...(folder ? { textureFolder: folder } : {}), surface, position: vec(x, y, z), yaw, size: { w, h }, opacity });
}
const light = (k, x, y, z, color, power, range, flicker) =>
  k.light(x, y, z, color, power, range, { floorY: 0, ...(flicker ? { flicker } : {}) });
const npc = (k, id, x, z, yaw, state) => k.civilians.push({ id, position: vec(x, 0, z), yaw, ...(state ? { state } : {}) });
const fixtures = [];
/** Oprawa sufitowa: ciemna rama i panel `light_panel` (świeci bez bloomu); `yaw` 0 = wzdłuż osi X. */
function fixture(k, x, z, h, w = 1.8, d = 0.5, alongZ = false) {
  const [fw, fd] = alongZ ? [d, w] : [w, d];
  box(k, x, h - 0.025, z, fw + 0.16, 0.05, fd + 0.16, 'metal', { ceiling: true, walkable: false });
  box(k, x, h - 0.066, z, fw, 0.03, fd, 'light_panel', { ceiling: true, walkable: false });
  fixtures.push([x, z]);
}
/** Oprawa sufitowa z lokalnym światłem punktowym pod nią. */
function ceilingLight(k, x, z, h, color = WARM, power = 5, range = 8, flicker) {
  fixture(k, x, z, h);
  light(k, x, h - 0.55, z, color, power * 0.75, range, flicker);
}
/** Siatka opraw bez światła punktowego (jasność daje hemisfera): uzupełnia pokoje, gdzie budżet świateł jest pełny. */
function fixtureGrid(k, room, nx, nz, margin = 3, skip = 3.2) {
  const [x0, x1, z0, z1] = room.r;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = x0 + margin + ((x1 - x0 - 2 * margin) * (nx === 1 ? 0.5 : i / (nx - 1)));
      const z = z0 + margin + ((z1 - z0 - 2 * margin) * (nz === 1 ? 0.5 : j / (nz - 1)));
      if (fixtures.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < skip)) continue;
      fixture(k, Math.round(x * 2) / 2, Math.round(z * 2) / 2, room.h);
    }
}

/** Żyrandol pierścieniowy pod stropem `h` ze światłem w środku. */
function ringLamp(k, x, z, h, power = 6, range = 8, color = WARM, opts) {
  k.deco('run24_ring_lamp', x, h - 1.2, z, (x * 7 + z) % 3);
  fixtures.push([x, z]);
  k.light(x, h - 1.0, z, color, power, range, { floorY: 0, ...opts });
}
/** Kinkiet na okładzinie: [strona, wzdłuż, y] i słabe światło tylko tam, gdzie jest potrzebne. */
function wallAt(k, room, side, along, y, model, gap = 0.13) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const b = inset(side, z1) + gap;
  const [x, z, yaw] = { n: [along, z0 + b, 0], s: [along, z1 - b, PI], w: [x0 + b, along, Q], e: [x1 - b, along, -Q] }[side];
  k.deco(model, x, y, z, yaw);
  return [x, z];
}
const sconce = (k, room, side, along) => wallAt(k, room, side, along, 1.85, 'run24_sconce', 0.055);
/** Kamera-jaskółka programu OKO DOMOWE. */
const swallowCam = (k, room, side, along, y = 2.65) => wallAt(k, room, side, along, y, 'run24_swallow_cam', 0.05);
function rug(k, x, z, w = 4.5, d = 3, yaw = 0, y = 0.012) {
  decal(k, 'run24_rug', x, y, z, w, d, yaw, 'floor');
}
/** Balustrada z modułów 1 m wzdłuż osi, z niewidoczną kolizją. */
function rail(k, axis, at, a, b, y) {
  const n = Math.max(1, Math.round(b - a)), step = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const c = a + step * (i + 0.5);
    k.deco('run24_rail', axis === 'x' ? c : at, y, axis === 'x' ? at : c, axis === 'x' ? 0 : Q);
  }
  box(k, axis === 'x' ? (a + b) / 2 : at, y + 0.55, axis === 'x' ? at : (a + b) / 2, axis === 'x' ? b - a : 0.1, 1.1, axis === 'x' ? 0.1 : b - a, 'metal', hidden);
}

function shell(k) {
  for (const room of Object.values(ROOMS)) {
    const [x0, x1, z0, z1] = room.r;
    deck(k, R(x0, x1, z0, z1), 0, room.floor);
    k.solid(R(x0 + 0.02, x1 - 0.02, z0 + 0.02, z1 - 0.02), room.h, room.h + 0.4, room.ceil, { ceiling: true, walkable: false });
  }
  for (const w of WALLS) wall(k, w);
  clad(k, 'lobby', ['run24_wall_slat', 'run24_wall', 'run24_wall_niche', 'run24_wall']);
  clad(k, 'hall', ['run24_wall', 'run24_wall_niche', 'run24_wall_slat']);
  clad(k, 'lux', ['run24_wall_niche', 'run24_wall_slat', 'run24_wall_slat', 'run24_wall']);
  clad(k, 'family', ['run24_wall', 'run24_wall_niche', 'run24_wall'], { salt: 1 });
  clad(k, 'commons', ['run24_wall_slat', 'run24_wall']);
  clad(k, 'corridor', ['run24_wall', 'run24_wall_niche', 'run24_wall']);
  clad(k, 'rec', ['run24_wall_slat', 'run24_wall_slat', 'run24_wall_niche']);
  for (const id of ['small', 'gym', 'reno', 'tech', 'admin']) clad(k, id);
  // Szklane fasady na miasto: północ, zachód, wschód. Wyjście ewakuacyjne w północnej.
  glassFacade(k, 'x', -20.1, -30, 30, 0, H, -1, [[EXIT_X - 1.6, EXIT_X + 1.6, 0, H]]);
  glassFacade(k, 'z', -30.1, -20, 20, 0, H, -1);
  glassFacade(k, 'z', 30.1, -20, 20, 0, H, 1);
  box(k, EXIT_X - 1.35, H / 2, -20.1, 0.5, H, 0.4, CONC, still);
  box(k, EXIT_X + 1.35, H / 2, -20.1, 0.5, H, 0.4, CONC, still);
  box(k, EXIT_X, H - 0.3, -20.1, 2.2, 0.6, 0.4, CONC, still);
  for (let x = -27; x <= 27; x += 3) if (Math.abs(x - EXIT_X) > 2) box(k, x, H / 2, -20.02, 0.1, H, 0.18, 'metal', still);
  for (let z = -17; z <= 17; z += 3) for (const x of [-30.02, 30.02]) box(k, x, H / 2, z, 0.18, H, 0.1, 'metal', still);
  for (const [x, z, w, d] of [[0, -20.06, 60, 0.28], [-30.06, 0, 0.28, 40], [30.06, 0, 0.28, 40]]) {
    box(k, x, 0.06, z, w, 0.12, d, 'metal', still);
    box(k, x, H + 0.2, z, w, 0.44, d, CONC, still);
  }
  // Południe: ściana pełna z wejściem.
  segmentedWall(k, 'x', 20.15, -30, 30, 0, LOBBY_H, CONC, [[START_X - 1.1, START_X + 1.1, 0, 3]], 0.3);
  k.neon('res_bunker_exit', EXIT_X, 3.27, -19.85, 1.2, 0.35, 0, COLOR.green, 0); // nad bryłą drzwi (wys. 3 m)
}

/* ───────────── recepcja i hol ───────────── */

function lobby(k) {
  // Wejście patrzy przez szeroki otwór prosto na ptaszarnię; lada na wschód od osi.
  put(k, 'off_reception_desk', 7.2, 0, 13.0, 0);
  put(k, 'off_office_chair', 7.2, 0, 11.3, 0);
  wallArt(k, 'lobby', 'n', 5.6, 3.95, 'run24_lockdown', 2.1, 1.18);
  k.neon('hotel', 9.6, 3.95, 8.26, 2.6, 0.7, 0, COLOR.amber, 0);
  against(k, 'lobby', 'n', -5.4, 'res_zen_water_wall');
  rug(k, 0, 16.9, 4.8, 3.2, Q);
  rug(k, 0, 11.4, 4.8, 3.2, Q);
  rug(k, 7.2, 15.7, 4.2, 2.8);
  // Poczekalnia zachodnia: portret założyciela nad sofą.
  against(k, 'lobby', 'w', 13.4, 'off_lounge_sofa');
  put(k, 'res_coffee_table_marble', -5.0, 0, 13.4, Q);
  put(k, 'res_lounge_armchair', -4.7, 0, 11.2, -0.35);
  put(k, 'res_side_table', -7.0, 0, 15.6, 0);
  k.deco('res_table_lamp', -7.0, 0.57, 15.6, 0);
  put(k, 'res_ficus_planter', -7.0, 0, 11.0, 0);
  portrait(k, 'run24_portrait', 'lobby', 'w', 13.4, 2.45, 1.5, 2.0);
  // Loża wschodnia przy windzie.
  against(k, 'lobby', 'e', 11, 'res_elevator_shaft_door');
  against(k, 'lobby', 'e', 13.05, 'res_elevator_call_panel', { collide: false });
  put(k, 'off_lounge_sofa', 13.6, 0, 18.9, PI);
  put(k, 'res_coffee_table_marble', 13.6, 0, 17.1, 0);
  put(k, 'res_lounge_armchair', 11.2, 0, 17.2, Q);
  put(k, 'res_winter_garden_planter', 16.4, 0, 19.2, PI);
  against(k, 'lobby', 's', 9.2, 'res_foyer_console');
  against(k, 'lobby', 's', -4.6, 'res_winter_garden_planter');
  wallArt(k, 'lobby', 's', 13.6, 2.5, 'run24_mural', 2.7, 1.8);
  // Pośpiech ewakuacji i lokaj przewrócony z ostatnią tacą.
  k.deco('run24_butler', 2.9, 0, 17.0, 0.5);
  k.deco('run24_debris', -2.6, 0.012, 16.6, 0.7);
  k.deco('run24_debris', 9.6, 0.012, 10.2, 2.1);
  k.deco('lux_suitcase', 10.0, 0, 14.8, 0.7);
  k.deco('lux_suitcase', -2.4, 0, 18.4, 0.5);
  k.deco('lux_suitcase', 14.9, 0, 11.6, 1.0);
  k.deco('blk_bags', -2.2, 0, 10.2, 1.9);
  k.deco('blk_shoes', 4.6, 0, 18.9, 1.1);
  for (const [x, p] of [[7.2, 9], [14, 6]]) ringLamp(k, x, 14, LOBBY_H, p, 9.5);
  k.light(-6.6, 2.0, 9.4, COLOR.blue, 5, 5, { floorY: 0 });
  fixtures.push([0, 14]);
  k.light(0, 3.1, 14, WARM, 14, 10, { floorY: 0, priority: 8 });
  sconce(k, 'lobby', 's', -7.0);
  sconce(k, 'lobby', 's', 2.6);
  sconce(k, 'lobby', 's', 6.4);
  swallowCam(k, 'lobby', 'w', 9.2);
  swallowCam(k, 'lobby', 's', 5.0, 3.0);
  npc(k, 'luxResident', 9.4, 11.2, 0.6);
  npc(k, 'luxResident', 12.4, 14.2, -2.2);
}

const GALLERY = 3.7;
function hall(k) {
  // Ptaszarnia: punkt centralny mapy i osłona.
  const cz = 2.8;
  k.deco('run24_cage', 0, 0, cz, 0);
  for (const [w, d] of [[4.2, 1.7], [3.2, 3.2], [1.7, 4.2]]) box(k, 0, 0.4, cz, w, 0.8, d, NERO, hidden);
  for (const [w, d] of [[3.36, 1.28], [2.56, 2.56], [1.28, 3.36]]) box(k, 0, 2.7, cz, w, 3.8, d, 'metal', { ...hidden, bullets: false });
  k.light(0, 2.4, cz, COLOR.amber, 26, 12, { floorY: 0, priority: 12 });
  k.light(0, 5.9, cz, WARM, 10, 9, { priority: 6 });
  fixtures.push([0, cz]);
  // Rzeźba kinetyczna: spłoszone stado między klatką a muralem.
  for (const [x, z, yaw, low] of [[1.1, 1.0, 2.9, 0], [-1.4, -0.4, 3.5, 1], [2.4, -0.8, 2.6, 1], [-0.2, -1.9, 3.1, 0], [-3.0, 0.6, 4.0, 0], [3.4, 1.4, 2.2, 0], [-2.0, 5.8, 5.4, 1], [2.6, 5.9, 0.7, 0]])
    k.deco(low ? 'run24_swallow_b' : 'run24_swallow_a', x, HALL_H - (low ? 1.7 : 0.9), z, yaw);
  // Antresola klubowa: skrzydło północne, zachodnie i podest biegu.
  const slab = (x0, x1, z0, z1) => {
    k.solid(R(x0, x1, z0, z1), GALLERY - 0.3, GALLERY, OAK, { walkable: true });
    box(k, (x0 + x1) / 2, GALLERY - 0.32, (z0 + z1) / 2, x1 - x0 - 0.1, 0.04, z1 - z0 - 0.1, COFFER, { ceiling: true, walkable: false });
  };
  slab(-7.85, 7.85, -5.85, -3.0);
  slab(-7.85, -5.2, -3.0, 5.0);
  slab(-3.2, -1.2, -3.0, -1.1);
  k.p.ramp({ from: vec(6.4, 0, -2.05), to: vec(-1.2, GALLERY, -2.05), width: 1.8, material: NERO, visible: false });
  k.deco('run24_stair', 2.6, 0, -2.05, 0);
  // Zabudowa pod biegiem: schodkowe bryły, żeby nikt nie klinował się pod niskim skosem.
  for (let i = 0; i < 6; i++) {
    const x0 = 2.4 + i * 0.6, top = GALLERY * (1 - (x0 + 1.8) / 7.6) - 0.3;
    if (top > 0.1) box(k, x0 + 0.3, top / 2, -2.05, 0.6, top, 1.84, WALNUT, hidden);
  }
  for (const s of [-1, 1]) {
    const angle = -Math.atan2(GALLERY, 7.6);
    k.arena.block({ size: vec(8.2, 1.0, 0.08), position: vec(2.55, GALLERY / 2 + 0.62, -2.05 + s * 0.94), rotation: vec(0, 0, angle), material: 'metal', ...hidden });
  }
  rail(k, 'x', -3.0, -5.2, -3.2, GALLERY);
  rail(k, 'x', -3.0, -1.15, 7.85, GALLERY);
  rail(k, 'z', -3.2, -3.0, -1.1, GALLERY);
  rail(k, 'x', -1.1, -3.2, -1.2, GALLERY);
  rail(k, 'z', -5.2, -3.0, 5.0, GALLERY);
  rail(k, 'x', 5.0, -7.85, -5.2, GALLERY);
  const up = { y: GALLERY };
  against(k, 'hall', 'n', -4.6, 'res_bookshelf_wall', up);
  against(k, 'hall', 'n', -7.0, 'blk_floor_lamp', up);
  wallArt(k, 'hall', 'n', 0, 5.55, 'run24_mural', 4.2, 2.8);
  put(k, 'res_lounge_armchair', 1.9, GALLERY, -4.9, 0.4);
  put(k, 'res_side_table', 0, GALLERY, -5.2, 0);
  k.deco('res_table_lamp', 0, GALLERY + 0.57, -5.2, 0);
  put(k, 'res_lounge_armchair', -1.9, GALLERY, -4.9, -0.4);
  against(k, 'hall', 'w', -1.2, 'res_decor_shelf', up);
  against(k, 'hall', 'w', 2.4, 'res_foyer_console', up);
  portrait(k, 'run24_portrait', 'hall', 'w', 2.4, 5.9, 1.2, 1.6);
  put(k, 'res_holo_globe_stand', -6.7, GALLERY, 4.0, 0);
  wallAt(k, 'hall', 'n', 3.97, GALLERY + 0.6, 'run24_safe', 0.13);
  rug(k, 0, -4.4, 4.2, 2.2, 0, GALLERY + 0.012);
  k.light(3.0, GALLERY + 1.3, -4.9, WARM, 7, 6, { floorY: GALLERY });
  k.light(-6.8, GALLERY + 1.7, 0.6, COLOR.violet, 5, 6, { floorY: GALLERY });
  // Parter: narożne loże zwrócone ku klatce, donice, posągi.
  against(k, 'hall', 's', 6.1, 'off_lounge_sofa');
  put(k, 'res_luxury_sofa_l', -5.3, 0, 6.5, PI);
  put(k, 'res_bonsai_pedestal', 6.7, 0, 3.4, 0);
  put(k, 'res_abstract_sculpture', -6.9, 0, -2.0, Q);
  against(k, 'hall', 'n', -5.4, 'res_ficus_planter');
  against(k, 'hall', 'n', 3.2, 'res_foyer_console');
  against(k, 'hall', 'n', 6.4, 'res_ficus_planter');
  wallArt(k, 'hall', 'n', -5.9, 1.95, 'lux_resident_art', 0.95, 1.3);
  k.deco('lux_suitcase', 2.9, 0, 6.9, 2.2);
  k.deco('run24_debris', -2.2, 0.012, 6.9, 0.4);
  k.deco('run24_debris', 5.2, 0.012, 1.0, 1.9);
  wallAt(k, 'hall', 'n', 1.75, 0, 'lux_smart_lock', 0.1);
  for (const x of [-4.2, 2.0]) sconce(k, 'hall', 'n', x);
  sconce(k, 'hall', 's', -4.4);
  sconce(k, 'hall', 's', 4.4);
  k.light(-3.6, 2.2, -5.2, WARM, 5, 6, { floorY: 0 });
  swallowCam(k, 'hall', 'e', 3.6, 3.0);
  swallowCam(k, 'hall', 'w', -3.6, 3.0);
  npc(k, 'luxResident', -3.4, 4.9, PI, 'cowering');
}

/** Obraz w ramie na okładzinie (`y` środka). */
function wallArt(k, room, side, along, y, texture, w, h) {
  const [x0, x1, z0, z1] = ROOMS[room].r;
  const at = (d) => ({ n: [along, z0 + d, 0], s: [along, z1 - d, PI], w: [x0 + d, along, Q], e: [x1 - d, along, -Q] })[side];
  const b = inset(side, z1) + 0.075;
  const [x, z, yaw] = at(b);
  const flat = side === 'n' || side === 's';
  box(k, x, y, z, flat ? w + 0.16 : 0.08, h + 0.16, flat ? 0.08 : w + 0.16, texture === 'lux_watch_sleep' ? WALNUT : 'vlt_brass', still);
  const [px, pz] = at(b + 0.046);
  decal(k, texture, px, y, pz, w, h, yaw);
}
const portrait = (k, texture, room, side, along, y, w, h) => wallArt(k, room, side, along, y, texture, w, h);

/* ───────────── mieszkania ───────────── */

/** Kotary po bokach okien i kraty blokady na wybranych przęsłach fasady. */
function windows(k, side, curtains, bars = []) {
  const at = side === 'n' ? [(c) => [c, -19.86], 0] : side === 'w' ? [(c) => [-29.86, c], Q] : [(c) => [29.86, c], -Q];
  for (const c of curtains) k.deco('run24_curtain', at[0](c)[0], 0, at[0](c)[1], at[1]);
  for (const c of bars) {
    const [x, z] = at[0](c);
    k.deco('run24_bars', x + (side === 'w' ? 0.05 : side === 'e' ? -0.05 : 0), 0, z + (side === 'n' ? 0.05 : 0), at[1]);
  }
}

function luxApartment(k) {
  // Penthouse: salon z widokiem, jadalnia, wyspa, sypialnia za szkłem i wanna przy oknie.
  put(k, 'res_luxury_sofa_l', -21.6, 0, -11.0, PI);
  put(k, 'res_coffee_table_marble', -21.6, 0, -13.2, 0);
  rug(k, -21.6, -13.2, 5.4, 3.6);
  put(k, 'res_lounge_armchair', -23.6, 0, -15.0, 0.5);
  put(k, 'res_lounge_armchair', -19.7, 0, -15.0, -0.5);
  put(k, 'res_grand_piano_holo', -20.6, 0, -18.0, 0.25);
  against(k, 'lux', 's', -22.4, 'res_tv_acoustic_wall');
  decal(k, 'lux_tv_prison', -22.4, 1.7, -6.88, 2.6, 1.46, PI);
  put(k, 'res_kitchen_island', -13.4, 0, -11.6, 0);
  against(k, 'lux', 'e', -10.9, 'res_kitchen_cabinet_bank');
  against(k, 'lux', 'e', -13.9, 'res_smart_fridge');
  for (const x of [-14.6, -13.2, -11.9]) put(k, 'res_bar_stool', x, 0, -10.4, PI);
  k.deco('lux_meal', -13.6, 0.96, -11.6, 0.2);
  put(k, 'res_dining_table_long', -15.2, 0, -16.6, Q);
  for (const x of [-16.8, -15.2, -13.6]) {
    put(k, 'res_dining_chair', x, 0, -17.95, 0);
    if (x !== -15.2) put(k, 'res_dining_chair', x, 0, -15.25, PI);
  }
  k.deco('blk_chair_fallen', -15.0, 0, -14.6, 0.7);
  k.deco('lux_meal', -16.2, 0.855, -16.6, 0.1);
  k.deco('lux_meal', -14.2, 0.855, -16.5, 1.4);
  // Sypialnia: łóżko w osi zachodniego okna.
  put(k, 'res_master_bed_king', -28.2, 0, -10.6, Q);
  put(k, 'res_nightstand', -29.2, 0, -12.4, Q);
  put(k, 'res_nightstand', -29.2, 0, -8.8, Q);
  k.deco('res_table_lamp', -29.2, 0.6, -12.4, 0);
  against(k, 'lux', 's', -28.0, 'res_wardrobe_glass');
  for (const z of [-13.2, -9.2]) box(k, -25.6, 1.75, z, 0.1, 3.5, 0.1, 'vlt_brass', still);
  box(k, -25.6, 1.75, -11.2, 0.06, 3.5, 3.9, 'glass_clear', still);
  put(k, 'res_freestanding_tub', -28.3, 0, -17.6, Q);
  put(k, 'res_ottoman', -26.4, 0, -16.0, 0.3);
  put(k, 'res_ficus_planter', -29.0, 0, -15.4, 0);
  // Kolekcja Iskry: gablota i kolaż.
  wallArt(k, 'lux', 's', -16.4, 1.95, 'lux_iskra_collage', 2.4, 1.2);
  against(k, 'lux', 's', -18.4, 'res_wine_rack_wall');
  against(k, 'lux', 'e', -7.9, 'res_decor_shelf');
  put(k, 'res_ficus_planter', -9.4, 0, -18.8, 0);
  put(k, 'res_arc_floor_lamp', -18.6, 0, -10.6, PI);
  k.deco('lux_suitcase', -17.0, 0, -8.6, 0.4);
  k.deco('run24_debris', -24.2, 0.012, -8.7, 0.8);
  windows(k, 'n', [-29.2, -22.6, -18.0, -11.4], [-13.5, -27.0]);
  windows(k, 'w', [-7.2, -13.6]);
  ringLamp(k, -21.6, -13.2, H, 16, 11);
  ringLamp(k, -13.4, -11.6, H, 12, 9);
  ringLamp(k, -15.2, -16.6, H, 9, 8);
  k.light(-28.8, 1.4, -11.6, COLOR.violet, 9, 6, { floorY: 0 });
  sconce(k, 'lux', 's', -24.6);
  sconce(k, 'lux', 's', -14.2);
  swallowCam(k, 'lux', 'e', -16.4);
  swallowCam(k, 'lux', 's', -25.4);
  npc(k, 'luxResident', -24.3, -17.4, PI - 0.3); // przy oknie
}

function smallFlat(k) {
  put(k, 'blk_bed', -6.3, 0, -17.6, Q);
  put(k, 'blk_desk', 4.6, 0, -19.2, 0);
  put(k, 'blk_gaming_chair', 4.6, 0, -18.2, PI);
  against(k, 'small', 'e', -13, 'blk_smart_kitchen');
  put(k, 'blk_fridge', 7.4, 0, -9.8, -Q);
  put(k, 'blk_sofa', -2.6, 0, -11.2, PI);
  put(k, 'blk_side_table', -2.6, 0, -12.9, 0);
  k.deco('blk_tv_wall', -2.6, 1.4, -6.17, PI);
  k.deco('blk_laundry', -3.8, 0, -15.6, 0.5);
  k.deco('blk_clutter', 1.4, 0, -15.6, 1.2);
  put(k, 'blk_plant', -7.3, 0, -10.6, 0);
  put(k, 'lux_window_seat', 1.6, 0, -19.4, 0);
  k.deco('blk_rug_mat', -2.6, 0.01, -12.6, 0.1);
  put(k, 'blk_wall_unit', -5.6, 0, -6.6, PI);
  put(k, 'blk_coat_rack', 6, 0, -6.45, PI);
  put(k, 'lux_boxes', -6.5, 0, -13.4, 0.4);
  put(k, 'blk_floor_lamp', -7.3, 0, -19.3, 0);
  decal(k, 'lux_watch_sleep', -7.82, 1.9, -17.6, 2.2, 1.1, Q);
  decal(k, 'lux_resident_art', 7.82, 1.8, -16.6, 1, 1.35, -Q);
  put(k, 'blk_dining_table', 3.4, 0, -12.8);
  put(k, 'blk_dining_chair', 3.4, 0, -13.8, 0);
  put(k, 'blk_dining_chair', 3.4, 0, -11.8, PI);
  k.deco('lux_meal', 3.4, 0.8, -12.8, 0.4);
  against(k, 'small', 'e', -18.3, 'blk_bookshelf');
  k.deco('lux_suitcase', 5.6, 0, -8.0, 2.4);
  k.deco('blk_groceries', 4.0, 0, -9.0, 0.3);
  k.deco('blk_shoes', 2.4, 0, -6.9, 0.9);
  k.deco('blk_pot', 6.4, 0, -12.9, 0);
  k.deco('blk_mug', 3.7, 0.8, -12.4, 0);
  k.deco('blk_papers', 0.2, 0, -17.4, 1.2);
  // Lokator uciekł z klatki: wycinek kraty wygięty i drabinka z pościeli przy szybie.
  windows(k, 'n', [-7.2, 7.2]);
  light(k, -2.6, 1.5, -7.0, COLOR.violet, 9, 7);
  k.light(4.6, 1.2, -18.8, COLOR.blue, 7, 5, { floorY: 0 });
  ceilingLight(k, 3.4, -12.2, H, WARM, 16, 10, { pattern: 'buzz', strength: 0.25 });
  k.light(-6.0, 1.8, -16.6, WARM, 13, 8.5, { floorY: 0 });
  // Regał z życiem lokatora dzieli kawalerkę na sypialnię i kuchnię.
  put(k, 'run24_wall_flat', -2.9, 0, -14.6, Q);
  put(k, 'run24_wall_flat', -2.94, 0, -14.6, -Q);
  rug(k, 3.4, -12.6, 4.6, 3.2);
  swallowCam(k, 'small', 's', -0.9);
  npc(k, 'luxResident', 1.6, -18.7, PI);
}

function familyFlat(k) {
  put(k, 'res_dining_table_long', 14, 0, -13.4, Q);
  for (const x of [12.4, 14, 15.6]) put(k, 'res_dining_chair', x, 0, -14.75, 0);
  for (const x of [12.4, 15.6]) put(k, 'res_dining_chair', x, 0, -12.05, PI);
  k.deco('lux_meal', 13.0, 0.855, -13.4, 0);
  k.deco('lux_meal', 15.2, 0.855, -13.3, 2.9);
  k.deco('blk_chair_fallen', 14.2, 0, -11.4, 0.8);
  rug(k, 14, -13.4, 5.6, 3.7);
  put(k, 'res_kitchen_island', 26.0, 0, -15.4, 0);
  // Ścianka instalacyjna oddziela wysoką zabudowę od przeszklenia.
  box(k, 26.65, 1.8, -19.77, 5.94, H, 0.14, WALNUT, still);
  put(k, 'res_kitchen_cabinet_bank', 25.6, 0, -19.3, 0);
  put(k, 'res_smart_fridge', 28.6, 0, -19.2, 0);
  for (const x of [25, 26.6]) put(k, 'res_bar_stool', x, 0, -14.1, PI);
  // Kącik dzieci: piętrowe łóżko, zabawki i fort z rozwieszonych koców.
  put(k, 'blk_bunk', 27.9, 0, -7.7, PI);
  k.deco('blk_toys', 25.2, 0, -9.0, 0.6);
  k.deco('blk_robot', 24.2, 0, -8.0, 2.1);
  k.deco('blk_toys', 26.6, 0, -10.6, 1.0);
  k.deco('blk_rug_mat', 25.8, 0.01, -9.6, 0.2);
  put(k, 'off_lounge_sofa', 20.4, 0, -11.2, PI);
  put(k, 'res_coffee_table_marble', 20.4, 0, -13.2, 0);
  put(k, 'res_ottoman', 18.2, 0, -15.0, 0.3);
  put(k, 'res_lounge_armchair', 20.4, 0, -15.4, 0);
  against(k, 'family', 's', 20.6, 'res_tv_acoustic_wall');
  decal(k, 'lux_evac_alert', 20.6, 1.7, -6.88, 2.4, 1.35, PI);
  against(k, 'family', 'w', -16, 'blk_aquarium');
  against(k, 'family', 's', 11.2, 'blk_bookshelf');
  against(k, 'family', 's', 16.9, 'res_dining_credenza');
  put(k, 'res_arc_floor_lamp', 17.6, 0, -18.8, 0);
  put(k, 'res_ficus_planter', 29.0, 0, -12.4, 0);
  put(k, 'blk_plant', 9.4, 0, -19.0, 0);
  k.deco('blk_shoes', 16.2, 0, -8.0, 0.3);
  k.deco('lux_suitcase', 17.6, 0, -8.2, 3.1);
  k.deco('blk_bags', 23.4, 0, -12.6, 0.5);
  k.deco('run24_debris', 11.2, 0.012, -9.4, 0.5);
  put(k, 'lux_desk_terminal', 9.0, 0, -8.8, Q);
  windows(k, 'n', [11.4, 15.9, 20.4, 23.2], [18.0]);
  windows(k, 'e', [-6.9, -17.6], [-10.5]);
  ringLamp(k, 14, -13.4, H, 14, 10);
  ringLamp(k, 26, -15.4, H, 12, 9);
  ceilingLight(k, 20.4, -10.4, H, WARM, 5, 6.5, { pattern: 'fail', strength: 0.4 });
  k.light(26.8, 1.8, -9.0, COLOR.violet, 7, 6, { floorY: 0 });
  sconce(k, 'family', 's', 15.0);
  sconce(k, 'family', 's', 23.2);
  swallowCam(k, 'family', 'w', -12.0);
  swallowCam(k, 'family', 's', 25.6);
  npc(k, 'luxResident', 10.2, -8.8, -Q); // próbuje skorzystać z terminalu
  npc(k, 'luxResident', 24.8, -10.6, -Q, 'cowering'); // ukrywa się przy forcie dzieci
}

function renovation(k) {
  put(k, 'lux_scaffold', 25.6, 0, 6.9, 0);
  put(k, 'lux_scaffold', 28.9, 0, -2.4, Q);
  put(k, 'lux_ladder', 20, 0, -2, 0.4);
  k.deco('lux_paint_cans', 22.6, 0, 1, 0.3);
  k.deco('lux_plastic_sheet', 26.5, 0, 0.2, Q);
  k.deco('lux_plastic_sheet', 21.4, 0, 4.6, 0);
  put(k, 'lux_boxes', 28.6, 0, 6.6, -Q);
  put(k, 'lux_boxes', 19.6, 0, 6.8, 0.2);
  put(k, 'lux_boxes', 21.0, 0, -4.8, 0.3);
  put(k, 'res_kitchen_island', 24.6, 0, -3.6, 0);
  k.deco('lux_paint_cans', 27.5, 0, -4.7, PI);
  k.deco('blk_cable_tray', 24, H - 0.4, 1, 0);
  k.deco('blm_cable_drape', 24, H, 3, 0);
  decal(k, 'lux_surveillance_doc', 18.19, 1.3, 5.4, 0.36, 0.48, Q);
  // Pod tynkiem: nowe gniazda kamer czekają w skrzynkach, jedna jaskółka zwisa już ze ściany.
  for (const [x, y] of [[19.6, 2.3], [23.6, 2.3], [27.8, 2.3]]) {
    box(k, x, y, -5.8, 0.5, 0.4, 0.06, 'brk_dark', still);
    box(k, x, y, -5.765, 0.12, 0.12, 0.02, 'neon_amber', still);
  }
  swallowCam(k, 'reno', 'n', 21.6, 1.9);
  k.deco('lux_paint_cans', 19.6, 0, -4.2, 1.1);
  k.deco('lux_paint_cans', 28.0, 0, 3.6, 0.2);
  k.deco('blk_bags', 20.4, 0, 2.6, 0.8);
  k.deco('blk_wastebasket', 27.2, 0, 7.4, 0);
  // Lampy budowlane na statywach zamiast oświetlenia sufitowego.
  for (const [x, z, yaw] of [[22.6, -1.6, 0.6], [28.6, 1.6, -1.2]]) {
    put(k, 'blk_floor_lamp', x, 0, z, yaw);
    k.light(x, 1.6, z, '#ffd9a0', 12, 8.5, { floorY: 0, flicker: { pattern: 'buzz', strength: 0.2 } });
  }
  windows(k, 'e', [], [4.5, -4.5]);
  k.fx('drip', 21, H - 0.2, 4, 0.3);
}

function gym(k) {
  for (const z of [-4.2, -1.8, 0.6]) put(k, 'lux_treadmill', -28.4, 0, z, Q);
  put(k, 'lux_weight_bench', -22.4, 0, -2.2, 0);
  put(k, 'lux_weight_bench', -22.4, 0, 1.8, 0);
  against(k, 'gym', 'e', 4.4, 'lux_dumbbell_rack');
  against(k, 'gym', 's', -27, 'lux_dumbbell_rack');
  put(k, 'lux_rower', -25.4, 0, 5.6, 0);
  put(k, 'lux_rower', -23.6, 0, 5.6, 0);
  // Lustrzana ściana z listwą światła: sala wydaje się dwa razy głębsza.
  for (const [x, w] of [[-27.4, 4.4], [-21.5, 2.2]]) {
    box(k, x, 1.65, -5.81, w, 2.6, 0.03, 'dc_mirror_tiles', still);
    box(k, x, 3.02, -5.79, w, 0.05, 0.06, 'neon_green', still);
    box(k, x, 0.3, -5.8, w, 0.06, 0.05, 'vlt_brass', still);
  }
  for (const z of [-4.6, 6.6]) k.deco('blm_neon_tube_green', -18.19, 0, z, -Q);
  decal(k, 'lux_monitoring', -24, 3.31, 7.81, 1.08, 0.54, PI);
  put(k, 'res_ottoman', -19.6, 0, 1.6, 0.2);
  put(k, 'blk_fridge', -18.75, 0, 7.4, PI);
  k.deco('blk_mat', -25.6, 0, -2.4, 0.1);
  k.deco('blk_mat', -21, 0, 4.2, 1.5);
  k.deco('blk_bags', -19.2, 0, -5, 0.4);
  k.deco('blk_wastebasket', -22.3, 0, 7.5, 0);
  k.deco('blk_mug', -19.6, 0.44, 1.6, 0);
  ceilingLight(k, -26.4, -1.6, H, '#d9ffcf', 8, 8);
  ceilingLight(k, -22, 4.6, H, '#d9ffcf', 14, 9.5);
  light(k, -19.4, 1.6, -4.4, COLOR.green, 7, 6);
  fixtureGrid(k, ROOMS.gym, 2, 2, 3);
  wallArt(k, 'gym', 's', -20.7, 1.95, 'run24_mural', 3.0, 2.0);
  swallowCam(k, 'gym', 's', -22.2);
}

function commons(k) {
  put(k, 'off_lounge_sofa', -12.4, 0, 6.9, PI);
  put(k, 'res_lounge_armchair', -15.4, 0, 4.6, Q);
  put(k, 'res_lounge_armchair', -9.6, 0, 4.8, -Q);
  put(k, 'res_coffee_table_marble', -12.4, 0, 4.8, 0);
  rug(k, -12.4, 4.6, 4.8, 3.2);
  k.deco('blk_mug', -12.8, 0.49, 4.8, 0);
  against(k, 'commons', 'w', 1.4, 'off_coffee_machine');
  against(k, 'commons', 'w', 4.4, 'blk_aquarium');
  against(k, 'commons', 'n', -10.2, 'res_decor_shelf');
  against(k, 'commons', 's', -16.0, 'res_bookshelf_wall');
  put(k, 'lux_holo_screen_violet', -9.996, 0, -3.2, -Q);
  box(k, -10.01, 1.6, -3.2, 0.03, 0.84, 1.44, 'brk_dark', still);
  decal(k, 'lux_monitoring', -10.03, 1.6, -3.2, 1.36, 0.77, -Q);
  decal(k, 'lux_monitoring', -9.99, 1.6, -3.2, 1.36, 0.77, Q);
  put(k, 'res_holo_globe_stand', -13.4, 0, -1.6, 0);
  k.deco('run24_debris', -11.6, 0.012, 0.4, 0.5);
  k.deco('lux_suitcase', -15.4, 0, -4.4, 1.4);
  ringLamp(k, -12.6, 4.4, H, 7, 7.5);
  k.light(-13.2, 2.2, -2.2, COLOR.violet, 7, 6.5, { floorY: 0 });
  sconce(k, 'commons', 'n', -15.6);
  sconce(k, 'commons', 'e', -4.4);
  swallowCam(k, 'commons', 'n', -12.4);
}

function recreation(k) {
  put(k, 'lux_billiard', -24, 0, 13.6, 0);
  // Lampa nad stołem bilardowym: podłużny klosz z mosiądzu.
  box(k, -24, 2.35, 13.6, 2.2, 0.12, 0.6, 'vlt_brass', still);
  box(k, -24, 2.28, 13.6, 2.0, 0.03, 0.46, 'light_white', still);
  for (const x of [-24.8, -23.2]) box(k, x, 3.0, 13.6, 0.02, 1.2, 0.02, 'metal', still);
  fixtures.push([-24, 13.6]);
  k.light(-24, 2.1, 13.6, WARM, 14, 7, { floorY: 0 });
  put(k, 'res_whisky_bar_counter', -27.0, 0, 17.2, 0);
  put(k, 'dc_bottle_shelf', -27.0, 0, 19.7, PI);
  for (const x of [-28, -27, -26]) put(k, 'res_bar_stool', x, 0, 16.0, 0);
  put(k, 'res_sauna_cabin', -20.0, 0, 18.7, PI);
  put(k, 'res_pool_lounger', -28.8, 0, 10.2, PI);
  put(k, 'res_wine_barrel_rack', -29.2, 0, 13.4, Q);
  k.deco('pst_bottles', -24.6, 0.88, 14.0, 0.3);
  put(k, 'res_luxury_sofa_l', -21.4, 0, 10.0, 0);
  put(k, 'dc_cocktail_table', -19.4, 0, 12.6, 0);
  decal(k, 'lux_resistance_note', -18.19, 1.25, 12.2, 0.28, 0.28, -Q);
  put(k, 'res_ficus_planter', -23.0, 0, 19.0, 0);
  k.light(-27.0, 2.0, 18.4, COLOR.amber, 10, 6.5, { floorY: 0 });
  k.light(-21, 2.2, 9.4, COLOR.violet, 6, 6, { floorY: 0 });
  sconce(k, 'rec', 'e', 16.4);
  sconce(k, 'rec', 'n', -21.4);
  windows(k, 'w', [8.6, 18.9]);
  swallowCam(k, 'rec', 'n', -25.0);
  npc(k, 'luxResident', -22.2, 15.8, 0, 'dead');
}

function tech(k) {
  for (const z of [10, 11.5, 13]) against(k, 'tech', 'w', z, 'off_office_server_rack');
  put(k, 'city_generator', -11, 0, 18.6, 0);
  put(k, 'trm_control_cabinet', -9, 0, 10, -Q);
  k.deco('city_pipe_run', -14, 0, 19.7, PI);
  k.deco('city_pipe_run', -16.6, 0, 19.7, PI);
  k.deco('blk_cable_tray', -11.2, H - 0.4, 14, Q);
  k.deco('blk_cable_tray', -15.4, H - 0.4, 14, Q);
  k.deco('blk_meter', -8.2, 1.2, 15.2, -Q);
  decal(k, 'lux_surveillance_doc', -17.8, 1.4, 17.9, 0.45, 0.6, Q);
  against(k, 'tech', 'n', -16.4, 'off_office_server_rack');
  against(k, 'tech', 'n', -15.1, 'off_office_server_rack');
  against(k, 'tech', 'e', 13.0, 'res_garage_tool_wall', { collide: false });
  // Gniazdo: ładowarka dronów i półka zapasowych jaskółek.
  put(k, 'res_drone_charging_dock', -13.0, 0, 14.4, 0);
  for (const [z, y] of [[15.9, 1.5], [16.5, 1.95], [17.1, 1.4]]) wallAt(k, 'tech', 'w', z, y, 'run24_swallow_cam', 0.05);
  k.deco('blk_fire_cabinet', -8.22, 1.2, 16.4, -Q);
  k.deco('blk_wastebasket', -9.0, 0, 15.6, 0);
  ceilingLight(k, -13, 12, H, '#cfe0ff', 15, 10, { pattern: 'buzz', strength: 0.3 });
  light(k, -16.6, 1.6, 12.0, COLOR.green, 9, 6.5);
  light(k, -11, 1.8, 17.2, COLOR.amber, 7, 5.5);
  k.fx('steam', -14, 0.6, 19.4, 0.4);
}

function corridor(k) {
  for (const x of [11.4, 17.0]) wallAt(k, 'corridor', 'n', x, 0, 'lux_smart_lock', 0.1);
  wallAt(k, 'corridor', 'e', 3.7, 0, 'lux_smart_lock', 0.1);
  against(k, 'corridor', 'w', -3, 'res_ficus_planter');
  against(k, 'corridor', 'e', -3.4, 'res_foyer_console');
  against(k, 'corridor', 'e', 5.9, 'res_ficus_planter');
  against(k, 'corridor', 'n', 9.3, 'mall_bench');
  wallArt(k, 'corridor', 'e', -3.4, 2.5, 'run24_portrait', 0.9, 1.2);
  wallArt(k, 'corridor', 'w', -3.2, 2.45, 'lux_resident_art', 0.9, 1.2);
  for (const z of [-3.2, 1.0, 5.2]) rug(k, 13, z, 3.9, 2.6, Q);
  k.deco('lux_suitcase', 10.6, 0, 6.2, 2.4);
  k.deco('lux_suitcase', 15.6, 0, -1.6, 1.2);
  k.deco('run24_debris', 13.6, 0.02, 4.8, 1.4);
  k.deco('blk_bags', 16.4, 0, 4.4, 0.8);
  wallArt(k, 'corridor', 'e', 0.2, 1.95, 'lux_watch_sleep', 1.7, 0.85);
  ringLamp(k, 13, -2.6, H, 7, 7);
  ringLamp(k, 13, 4.4, H, 7, 7, WARM, { flicker: { pattern: 'fail', strength: 0.5 } });
  for (const [side, at] of [['n', 14.8], ['w', 6.6], ['s', 10.4], ['s', 15.6], ['e', -5.2]]) sconce(k, 'corridor', side, at);
  swallowCam(k, 'corridor', 'n', 13.4);
  swallowCam(k, 'corridor', 's', 14.4);
  npc(k, 'luxResident', 13.2, 3, -0.5); // ucieka na widok zagrożenia
}

function admin(k) {
  // Centrum OKO DOMOWE: konsola twarzą do ściany ekranów, na planszach sypialnie lokatorów.
  put(k, 'res_security_console', 24, 0, 11.4, 0);
  against(k, 'admin', 'n', 22.0, 'res_cctv_monitor_wall', { collide: false });
  against(k, 'admin', 'n', 26.2, 'res_cctv_monitor_wall', { collide: false });
  decal(k, 'lux_monitoring', 24.4, 3.0, 8.22, 2.0, 1.1, 0);
  put(k, 'off_office_chair', 24, 0, 12.8, PI);
  against(k, 'admin', 'e', 17, 'off_filing_cabinet');
  put(k, 'blk_desk', 21.4, 0, 18.4, PI);
  put(k, 'off_office_chair', 21.4, 0, 17.2, 0.4);
  put(k, 'blk_desk', 26.4, 0, 15.4, PI);
  put(k, 'off_office_chair', 26.4, 0, 14.2, 0.3);
  decal(k, 'lux_surveillance_doc', 18.19, 1.4, 13.1, 0.36, 0.48, Q);
  against(k, 'admin', 's', 23.3, 'off_office_printer');
  against(k, 'admin', 's', 28.6, 'off_coffee_machine');
  against(k, 'admin', 'w', 11.6, 'off_whiteboard_wall', { collide: false, y: 0.9 });
  k.deco('blk_wastebasket', 27.8, 0, 14.4, 0);
  k.deco('run24_debris', 21.6, 0.012, 13.6, 0.9);
  k.deco('blk_papers', 24.4, 0, 16.4, 0.7);
  ceilingLight(k, 24, 15.4, H, '#d6e2ff', 16, 10);
  light(k, 22, 1.8, 9.4, COLOR.blue, 9, 6);
  light(k, 26.4, 1.8, 9.4, COLOR.green, 7, 5.5);
  windows(k, 'e', [], [13.5]);
  // Tablica podglądu pięter na południowej ścianie.
  decal(k, 'lux_monitoring', 25.9, 2.3, 19.97, 3.9, 2.18, PI);
  k.light(25.9, 2.2, 18.4, COLOR.violet, 9, 6.5, { floorY: 0 });
  for (const x of [19.4, 28.8]) swallowCam(k, 'admin', 'n', x, 2.6);
  npc(k, 'luxResident', 28.6, 11.0, PI + 0.5, 'cowering');
}

/* ───────────── elementy interaktywne ───────────── */

function mechanisms(k) {
  const shelf = bounds('res_bookshelf_wall');
  const depth = shelf.max[2] - shelf.min[2], tall = shelf.max[1];
  const back = -6 + 0.15 + 0.15 + 0.12 + depth / 2; // przed skrytką
  k.arena.roomMeta({
    mechanisms: [
      {
        // Żyrandol recepcji: spada na środek holu wejściowego i zostaje jako osłona.
        id: 'chandelier', prompt: 'chandelier', mode: 'once',
        triggers: [{ kind: 'switch', look: 'lever', position: vec(3.7, 1.35, 8.3), yaw: 0 }],
        effects: [
          { kind: 'mover', motion: 'drop', from: vec(0, 3.85, 14), to: vec(0, 0.76, 14), size: vec(2.8, 1.5, 2.8), model: 'run24_chandelier', ropeTopY: LOBBY_H, shockM: 3.2 },
          { kind: 'lights', area: { x0: -1, x1: 1, z0: 13, z1: 15 }, stun: false },
        ],
      },
      {
        // Biblioteka antresoli: regał odsłania skrytkę założyciela.
        id: 'founder-stash', prompt: 'bookcase', mode: 'once',
        triggers: [{ kind: 'switch', look: 'button', position: vec(2.7, GALLERY + 1.35, -5.7), yaw: 0 }],
        effects: [
          { kind: 'mover', from: vec(4.9, GALLERY + tall / 2, back), to: vec(6.2, GALLERY + tall / 2, back), size: vec(shelf.max[0] - shelf.min[0], tall, depth), model: 'res_bookshelf_wall', moveS: 1.6 },
          { kind: 'supply', heal: true, energy: true },
        ],
      },
      {
        // Biuro OKO DOMOWE: główny wyłącznik holu i korytarza.
        id: 'house-eye', prompt: 'lightsOff', promptOn: 'lightsOn', mode: 'toggle',
        triggers: [{ kind: 'switch', look: 'breaker', position: vec(18.2, 1.35, 13), yaw: Q }],
        effects: [{ kind: 'lights', area: { x0: -8, x1: 18, z0: -6, z1: 20 } }],
      },
    ],
  });
}

// Kawalerka, siłownia, zaplecze i biuro: moduły ścian w miejscach, które zostały wolne po umeblowaniu.
function dressRooms(k) {
  const seen = obstacles(k);
  for (const [id, modules, opts] of [
    ['small', ['run24_wall_flat'], { limit: 3 }],
    ['gym', ['run24_wall_gym'], { skip: 'n' }],
    ['tech', ['run24_wall_tech'], {}],
    ['admin', ['run24_wall_files'], {}],
    ['reno', ['run24_wall_tech'], { limit: 1 }],
  ]) {
    const n = dressWalls(k, { r: ROOMS[id].r, inset: 0.19 }, modules, {
      width: 2.96, height: 3.2, depth: 0.55, pitch: 3.05, reach: 0.14, seen, ...opts,
    });
    if (process.env.MAP_DEBUG) console.log(id, n);
  }
}

export function build(k) {
  mechanisms(k);
  fixtures.length = 0;
  shell(k);
  for (const room of [lobby, hall, luxApartment, smallFlat, familyFlat, renovation, gym, commons, recreation, tech, corridor, admin]) room(k);
  for (const [x, z] of [
    [-24.6, -7.65], [-9.4, -17.4], [22.4, -18.6], [-28.85, 6.6], [-9.4, 6.6], [15.6, 6.6],
    [28.6, 4.95], [-27.85, 12.1], [-9.4, 16.8], [28.6, 9.6], [-6.85, 18.6], [10.4, -3.9],
  ])
    k.hideSpots.push(vec(x, 0, z));
  dressRooms(k);
}
