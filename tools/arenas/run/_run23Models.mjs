// Podziemny czarny rynek (run23): modele z prostych brył. Przód w +Z, tył na min Z.
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const M = 'metal', D = 'brk_dark', G = 'gol_dark', RU = 'rust', W = 'wood', P = 'plastic', CB = 'cable',
  A = 'neon_amber', GR = 'neon_green', V = 'neon_violet', BL = 'neon_blue', LW = 'light_white', T = 'trim',
  F = 'fabric', C = 'pst_cardboard', GL = 'glass_clear', BG = 'pst_glass_brown', GG = 'pst_glass_green';
const make = (name, fn) => () => { const k = kit(); fn(k); return k.finish(name); };
const PI = Math.PI;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** Ekran: obudowa + świecąca tafla (`crt` = głęboka obudowa kineskopu). */
function screen(k, x, y, z, w, h, glow, crt = false, ry = 0) {
  const d = crt ? w * 0.8 : 0.05;
  k.box(crt ? P : D, x, y, z - d / 2 + 0.02, w, h, d, { ry });
  k.box(glow, x, y, z + 0.025, w * 0.84, h * 0.78, 0.01, { ry });
}

/** Lada z blach i desek, 2,4 m, z kasą i drobiazgami. */
function counter(k, seed) {
  const r = rng(seed);
  k.span(pick(r, [RU, G, D]), -1.2, 1.2, 0, 1.0, -0.35, 0.35);
  k.span(W, -1.25, 1.25, 1.0, 1.06, -0.4, 0.4);
  for (let i = 0; i < 4; i++) k.box(pick(r, [T, M, RU]), -0.9 + i * 0.6, 0.55, 0.352, 0.5, 0.7, 0.01, { rz: (r() - 0.5) * 0.06 });
  k.span(D, 0.5, 0.95, 1.06, 1.24, -0.2, 0.15);
  k.box(GR, 0.72, 1.2, 0.152, 0.3, 0.08, 0.01);
  for (let i = 0; i < 5; i++) k.box(pick(r, [P, C, G, M]), -1 + r() * 1.3, 1.1 + r() * 0.04, -0.2 + r() * 0.4, 0.1 + r() * 0.2, 0.06 + r() * 0.12, 0.08 + r() * 0.15, { ry: r() * 3 });
}

/** Regał z elektroniką: płytki, drony, baterie, kable. */
function techShelf(k, seed) {
  const r = rng(seed);
  for (const x of [-1.1, 1.1]) k.span(M, x - 0.03, x + 0.03, 0, 2.3, -0.28, 0.28);
  for (const y of [0.15, 0.7, 1.25, 1.8, 2.28]) k.span(M, -1.13, 1.13, y - 0.025, y + 0.025, -0.3, 0.3);
  for (const y of [0.18, 0.73, 1.28, 1.83]) {
    let x = -1.05;
    while (x < 0.95) {
      const w = 0.12 + r() * 0.3, h = 0.08 + r() * 0.35;
      const m = pick(r, [P, G, D, C, M, T]);
      k.span(m, x, x + w, y, y + h, -0.2, 0.2);
      if (r() < 0.3) k.box(pick(r, [GR, A, BL, LW]), x + w / 2, y + h * 0.6, 0.205, 0.03, 0.03, 0.01);
      x += w + 0.04;
    }
  }
  for (let i = 0; i < 4; i++) k.cyl(CB, -0.9 + i * 0.6, 2.0, 0.31, 0.012, 0.5, { rx: 0.2 }, 5);
}

/** Stos starych kineskopów i nowych ekranów, wszystkie świecą. */
function crtStack(k, seed) {
  const r = rng(seed);
  k.span(W, -0.9, 0.9, 0, 0.5, -0.4, 0.4);
  const glows = [GR, A, BL, LW, V];
  screen(k, -0.45, 0.78, 0.38, 0.55, 0.45, pick(r, glows), true, 0.1);
  screen(k, 0.42, 0.75, 0.38, 0.5, 0.42, pick(r, glows), true, -0.15);
  screen(k, -0.05, 1.28, 0.3, 0.6, 0.48, pick(r, glows), true, 0.05);
  screen(k, 0.62, 1.32, 0.25, 0.7, 0.4, pick(r, glows), false, -0.3);
  screen(k, -0.7, 1.4, 0.2, 0.5, 0.32, pick(r, glows), false, 0.35);
  for (let i = 0; i < 5; i++) k.cyl(CB, -0.6 + i * 0.3, 0.3, -0.3, 0.015, 0.6, { rz: 0.4 * (i - 2) }, 5);
}

/** Biurko hakera: cztery monitory, klawiatury, kable, puszki. */
function hackerDesk(k) {
  k.span(D, -1.2, 1.2, 0.72, 0.78, -0.4, 0.4);
  for (const x of [-1.12, 1.12]) k.span(M, x - 0.04, x + 0.04, 0, 0.72, -0.35, 0.35);
  screen(k, -0.75, 1.15, -0.22, 0.6, 0.38, GR, false, 0.25);
  screen(k, 0, 1.18, -0.28, 0.7, 0.42, BL);
  screen(k, 0.75, 1.15, -0.22, 0.6, 0.38, A, false, -0.25);
  screen(k, 0, 1.62, -0.3, 0.6, 0.34, GR);
  for (const x of [-0.75, 0, 0.75]) k.span(D, x - 0.04, x + 0.04, 0.78, 0.96, -0.3, -0.24);
  k.span(P, -0.3, 0.3, 0.78, 0.81, -0.02, 0.18);
  k.box(V, 0, 0.812, 0.08, 0.52, 0.004, 0.15);
  for (const [x, z] of [[0.6, 0.15], [0.75, 0.25], [-0.7, 0.2]]) k.cyl(pick(rng(x * 9 + 7), [GG, T, M]), x, 0.85, z, 0.035, 0.12, {}, 10);
  for (let i = 0; i < 6; i++) k.cyl(CB, -0.9 + i * 0.35, 0.4, -0.38, 0.012, 0.75, { rx: 0.1, rz: (i - 3) * 0.1 }, 5);
}

/** Ściana-tablica z bronią (płyta perforowana, karabiny, pistolety, magazynki). */
function weaponWall(k, seed) {
  const r = rng(seed);
  k.span(D, -1.5, 1.5, 0.3, 2.4, -0.05, 0);
  for (let i = 0; i < 4; i++) {
    const y = 1.95 - i * 0.42, l = 0.8 + r() * 0.4, x = -1.1 + (i % 2) * 0.3;
    k.box(G, x + l / 2, y, 0.05, l, 0.08, 0.06);
    k.box(G, x + l * 0.35, y - 0.1, 0.05, 0.08, 0.16, 0.05, { rz: 0.2 });
    k.box(M, x + l - 0.05, y, 0.05, 0.4, 0.035, 0.035);
  }
  for (let i = 0; i < 5; i++) {
    const x = 0.55 + (i % 3) * 0.3, y = 1.8 - Math.floor(i / 3) * 0.45;
    k.box(G, x, y, 0.05, 0.22, 0.07, 0.04);
    k.box(G, x - 0.07, y - 0.08, 0.05, 0.05, 0.13, 0.04, { rz: -0.2 });
  }
  for (let i = 0; i < 6; i++) k.box(pick(r, [M, G, D]), 0.5 + i * 0.15, 0.62, 0.06, 0.05, 0.18, 0.04);
  k.box(A, 0, 2.32, 0.012, 2.6, 0.02, 0.01);
}

/** Bar z blachy: lada, półka z butelkami, rurka neonu. */
function barCounter(k) {
  k.span(RU, -2.4, 2.4, 0, 1.05, -0.4, 0.4);
  k.span(W, -2.5, 2.5, 1.05, 1.12, -0.48, 0.45);
  k.box(V, 0, 0.95, 0.405, 4.6, 0.025, 0.01);
  const r = rng(31);
  for (let i = 0; i < 14; i++) k.cyl(pick(r, [BG, GG, GL]), -2.1 + i * 0.32, 1.25, -0.2 + r() * 0.3, 0.035, 0.26 + r() * 0.1, {}, 8);
  for (const x of [-1.2, 1.6]) k.cyl(M, x, 1.3, 0.1, 0.04, 0.35, {}, 10);
}

/** Okrągły stolik na beczce z dwoma stołkami. */
function barTable(k, seed) {
  const r = rng(seed);
  k.cyl(RU, 0, 0.45, 0, 0.3, 0.9, {}, 14);
  k.cyl(W, 0, 0.93, 0, 0.55, 0.05, {}, 18);
  for (let i = 0; i < 3; i++) k.cyl(pick(r, [BG, GG]), -0.2 + i * 0.18, 1.02, (r() - 0.5) * 0.3, 0.03, 0.14, {}, 8);
  k.box(LW, 0.25, 0.97, 0.1, 0.12, 0.01, 0.08);
}

/** Prowizoryczna prycza z palet i koca. */
function cot(k, seed) {
  const r = rng(seed);
  k.span(W, -0.5, 0.5, 0, 0.16, -1, 1);
  k.span(D, -0.45, 0.45, 0.16, 0.3, -0.95, 0.95);
  k.span(F, -0.47, 0.47, 0.3, 0.36, -0.6 + r() * 0.2, 0.95);
  k.span(F, -0.3, 0.3, 0.3, 0.42, -0.92, -0.62);
  k.box(C, 0.7, 0.2, 0.6, 0.4, 0.4, 0.4, { ry: r() });
}

/** Regał, który odsuwa się z tajnego przejścia (tył na min Z, uchylony). */
function secretShelf(k) {
  for (const x of [-0.6, 0.6]) k.span(W, x - 0.03, x + 0.03, 0, 2.2, -0.2, 0.2);
  for (const y of [0.05, 0.6, 1.15, 1.7, 2.18]) k.span(W, -0.63, 0.63, y - 0.02, y + 0.02, -0.2, 0.2);
  const r = rng(5);
  for (const y of [0.08, 0.63, 1.18, 1.73]) {
    let x = -0.55;
    while (x < 0.45) { const w = 0.04 + r() * 0.05, h = 0.22 + r() * 0.2; k.span(pick(r, [F, D, C, W]), x, x + w, y, y + h, -0.16, 0.12); x += w + 0.01; }
  }
  k.box(GR, -0.62, 1.1, 0.205, 0.015, 2.1, 0.01);
}

/** Pęk kabli zwisający łukiem (zaczep u góry, y = 0), 6 m wzdłuż X. */
function cableDrape(k, seed) {
  const r = rng(seed);
  for (let c = 0; c < 5; c++) {
    const sag = 0.4 + r() * 0.5, dz = (r() - 0.5) * 0.3, n = 10;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const x0 = -3 + 6 * t0, x1 = -3 + 6 * t1;
      const y0 = -sag * 4 * t0 * (1 - t0), y1 = -sag * 4 * t1 * (1 - t1);
      const len = Math.hypot(x1 - x0, y1 - y0);
      k.cyl(c === 2 ? A : CB, (x0 + x1) / 2, (y0 + y1) / 2, dz, 0.014, len, { rz: PI / 2 + Math.atan2(y1 - y0, x1 - x0) }, 5);
    }
  }
}

/** Pionowa rura neonowa na wsporniku (dekor). */
function neonTube(k, color) {
  k.span(M, -0.03, 0.03, 0, 2.4, -0.05, 0);
  k.cyl(color, 0, 1.2, 0.05, 0.025, 2.2, {}, 8);
}

/** Stół warsztatowy z rozebranym implantem (ręka) i lampą lupą. */
function implantBench(k) {
  k.span(T, -1, 1, 0.85, 0.9, -0.4, 0.4);
  for (const x of [-0.95, 0.95]) k.span(M, x - 0.03, x + 0.03, 0, 0.85, -0.35, 0.35);
  k.cyl(M, -0.2, 0.96, 0, 0.05, 0.6, { rz: PI / 2 }, 10);
  k.cyl(G, 0.18, 0.96, 0, 0.04, 0.25, { rz: PI / 2 }, 10);
  for (let i = 0; i < 4; i++) k.box(M, 0.35 + i * 0.03, 0.96, -0.06 + i * 0.04, 0.12, 0.02, 0.02, { ry: 0.3 * i });
  k.box(A, -0.2, 0.96, 0.052, 0.3, 0.01, 0.005);
  k.cyl(M, 0.7, 1.2, -0.3, 0.015, 0.6, {}, 6);
  k.cyl(M, 0.6, 1.5, -0.15, 0.015, 0.4, { rx: 0.9 }, 6);
  k.cyl(D, 0.5, 1.45, 0.05, 0.12, 0.05, { rx: 0.5 }, 14);
  k.cyl(LW, 0.5, 1.43, 0.06, 0.1, 0.01, { rx: 0.5 }, 14);
  for (let i = 0; i < 5; i++) k.box(pick(rng(i + 3), [GR, BL, M, P]), -0.8 + i * 0.12, 0.92, 0.25, 0.08, 0.04, 0.05);
}

/** Mapa-stół ruchu oporu z kartkami. */
function planTable(k) {
  k.span(W, -1, 1, 0.75, 0.8, -0.6, 0.6);
  for (const x of [-0.92, 0.92]) for (const z of [-0.52, 0.52]) k.span(W, x - 0.04, x + 0.04, 0, 0.75, z - 0.04, z + 0.04);
  const r = rng(77);
  for (let i = 0; i < 7; i++) k.box(i === 3 ? 'neon_white' : LW, -0.6 + r() * 1.2, 0.805, -0.4 + r() * 0.8, 0.21, 0.004, 0.3, { ry: (r() - 0.5) * 0.8 });
  k.box(V, 0.3, 0.812, 0.1, 0.06, 0.01, 0.06);
  k.cyl('pst_glass_brown', -0.7, 0.88, 0.4, 0.03, 0.15, {}, 8);
}

export const models = {
  blm_counter: make('blm_counter', (k) => counter(k, 3)),
  blm_counter_b: make('blm_counter_b', (k) => counter(k, 8)),
  blm_tech_shelf: make('blm_tech_shelf', (k) => techShelf(k, 4)),
  blm_tech_shelf_b: make('blm_tech_shelf_b', (k) => techShelf(k, 12)),
  blm_crt_stack: make('blm_crt_stack', (k) => crtStack(k, 2)),
  blm_crt_stack_b: make('blm_crt_stack_b', (k) => crtStack(k, 9)),
  blm_hacker_desk: make('blm_hacker_desk', hackerDesk),
  blm_weapon_wall: make('blm_weapon_wall', (k) => weaponWall(k, 6)),
  blm_bar: make('blm_bar', barCounter),
  blm_bar_table: make('blm_bar_table', (k) => barTable(k, 1)),
  blm_bar_table_b: make('blm_bar_table_b', (k) => barTable(k, 7)),
  blm_cot: make('blm_cot', (k) => cot(k, 2)),
  blm_cot_b: make('blm_cot_b', (k) => cot(k, 5)),
  blm_secret_shelf: make('blm_secret_shelf', secretShelf),
  blm_cable_drape: make('blm_cable_drape', (k) => cableDrape(k, 3)),
  blm_cable_drape_b: make('blm_cable_drape_b', (k) => cableDrape(k, 11)),
  blm_neon_tube_amber: make('blm_neon_tube_amber', (k) => neonTube(k, A)),
  blm_neon_tube_violet: make('blm_neon_tube_violet', (k) => neonTube(k, V)),
  blm_neon_tube_green: make('blm_neon_tube_green', (k) => neonTube(k, GR)),
  blm_implant_bench: make('blm_implant_bench', implantBench),
  blm_plan_table: make('blm_plan_table', planTable),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(models);
