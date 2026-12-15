// Terminal transportowy Kurogane Arms (run22): modele z prostych brył. Przód w +Z, tył na min Z.
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const M = 'metal',
  D = 'brk_dark',
  G = 'gol_dark',
  Y = 'mtr_yellow',
  B = 'mtr_black',
  RB = 'rubber',
  A = 'neon_amber',
  GR = 'neon_green',
  V = 'neon_violet',
  BL = 'neon_blue',
  LW = 'light_white',
  W = 'wood',
  C = 'pst_cardboard',
  T = 'trim',
  CB = 'cable';
const make = (name, fn) => () => {
  const k = kit();
  fn(k);
  return k.finish(name);
};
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

/** Pas ostrzegawczy z naprzemiennych żółtych i czarnych pól wzdłuż X. */
function stripes(k, x0, x1, y, z, h, d, n = 8) {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++)
    k.box(i % 2 ? B : Y, x0 + w * (i + 0.5), y, z, w, h, d);
}

/** Autonomiczny robot logistyczny: niska platforma z lidarem i pasem świateł. */
function agv(k, load) {
  k.span(G, -0.62, 0.62, 0.08, 0.36, -0.42, 0.42);
  k.span(Y, -0.64, 0.64, 0.3, 0.34, -0.44, 0.44);
  for (const x of [-0.45, 0.45])
    for (const z of [-0.43, 0.43])
      k.cyl(RB, x, 0.09, z, 0.09, 0.08, { rx: PI / 2 }, 12);
  k.box(A, 0, 0.22, 0.425, 0.9, 0.05, 0.01);
  k.box(LW, -0.5, 0.22, 0.425, 0.12, 0.06, 0.012);
  k.box(LW, 0.5, 0.22, 0.425, 0.12, 0.06, 0.012);
  k.cyl(D, 0.42, 0.42, 0.28, 0.07, 0.1, {}, 14);
  k.cyl(BL, 0.42, 0.48, 0.28, 0.05, 0.02, {}, 14);
  k.box(T, -0.3, 0.37, 0, 0.5, 0.04, 0.7);
  if (load) {
    k.span(W, -0.55, 0.55, 0.38, 0.5, -0.4, 0.4);
    k.span(C, -0.5, 0.05, 0.5, 0.95, -0.36, 0.36);
    k.span(C, 0.08, 0.5, 0.5, 0.82, -0.36, 0.1);
    k.span(G, 0.08, 0.5, 0.5, 1.02, 0.12, 0.36);
    k.box(Y, 0.29, 0.86, 0.365, 0.3, 0.06, 0.01);
  }
}

/** Skrzynia transportowa z żebrami, uchwytami i pasem barwnym na froncie. */
function crate(k, w, h, d, band, body = G) {
  k.span(body, -w / 2, w / 2, 0.08, h, -d / 2, d / 2);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12])
    k.span(D, x - 0.06, x + 0.06, 0, 0.1, -d / 2 + 0.05, d / 2 - 0.05);
  for (const x of [-w / 2, w / 2])
    k.span(T, x - 0.03, x + 0.03, 0.08, h + 0.02, -d / 2 - 0.02, d / 2 + 0.02);
  for (const y of [0.1, h - 0.02])
    k.span(
      T,
      -w / 2 - 0.02,
      w / 2 + 0.02,
      y - 0.03,
      y + 0.03,
      -d / 2 - 0.02,
      d / 2 + 0.02,
    );
  if (band) k.box(band, 0, h * 0.25, d / 2 + 0.006, w - 0.2, 0.08, 0.012);
  for (const x of [-w / 2 - 0.035, w / 2 + 0.035])
    k.box(M, x, h * 0.62, 0, 0.04, 0.06, 0.32);
  k.box(D, 0, h + 0.015, 0, w * 0.6, 0.03, d * 0.4);
}

/** Kratownica dachowa 12 m wzdłuż X: pasy, krzyżulce, słupki. */
function truss(k) {
  const L = 12,
    H = 1.4;
  for (const y of [0, H])
    for (const z of [-0.25, 0.25]) k.box(Y, 0, -y, z, L, 0.16, 0.16);
  const n = 8,
    step = L / n;
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + i * step;
    for (const z of [-0.25, 0.25]) k.box(M, x, -H / 2, z, 0.1, H, 0.1);
    k.box(M, x, -H, 0, 0.08, 0.08, 0.5);
    k.box(M, x, 0, 0, 0.08, 0.08, 0.5);
    if (i < n)
      for (const z of [-0.25, 0.25]) {
        const dir = i % 2 ? 1 : -1;
        k.box(M, x + step / 2, -H / 2, z, Math.hypot(step, H), 0.07, 0.07, {
          rz: dir * Math.atan2(H, step),
        });
      }
  }
}

/** Lampa hali (high-bay) zawieszona na kablu długości `drop`; punkt zaczepienia u góry (y = 0). */
function highbay(k, drop, glow = LW) {
  k.cyl(CB, 0, -drop / 2, 0, 0.012, drop, {}, 5);
  k.cyl(M, 0, -drop - 0.12, 0, 0.12, 0.24, {}, 14);
  k.cyl(D, 0, -drop - 0.38, 0, 0.42, 0.28, {}, 20, 0.16);
  k.cyl(glow, 0, -drop - 0.53, 0, 0.36, 0.02, {}, 20);
  if (glow !== LW) k.cyl(glow, 0, -drop - 0.5, 0, 0.44, 0.03, {}, 20, 0.4);
}

/** Belka świetlna 4 m wzdłuż X zawieszona pod szyną lub sufitem (góra w y = 0), kolorowy pas LED na spodzie. */
function ledBar(k, glow) {
  k.span(D, -2, 2, -0.12, 0, -0.14, 0.14);
  k.span(M, -2, 2, -0.16, -0.12, -0.16, 0.16);
  k.span(glow, -1.9, 1.9, -0.185, -0.16, -0.1, 0.1);
  for (const x of [-1.9, 0, 1.9])
    k.span(T, x - 0.04, x + 0.04, -0.2, -0.16, -0.17, 0.17);
}

/** Oznaczenie na posadzce: ramka ostrzegawcza 1,8 × 1,8 (żółto-czarne pola), wokół słupa. */
function floorFrame(k) {
  const a = 0.9,
    w = 0.14,
    h = 0.014,
    n = 8,
    step = (2 * a) / n,
    inner = (2 * (a - w)) / n;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? B : Y,
      x = -a + step * (i + 0.5),
      z = -a + w + inner * (i + 0.5);
    for (const sz of [-a + w / 2, a - w / 2])
      k.span(c, x - step / 2, x + step / 2, 0, h, sz - w / 2, sz + w / 2);
    for (const sx of [-a + w / 2, a - w / 2])
      k.span(c, sx - w / 2, sx + w / 2, 0, h, z - inner / 2, z + inner / 2);
  }
}

/** Linia pasa ruchu 4 m wzdłuż X, żółta, przerywana co 1 m. */
function floorLine(k) {
  for (let i = 0; i < 4; i++)
    k.span(Y, -2 + i + 0.05, -1 + i - 0.05, 0, 0.014, -0.07, 0.07);
}

/** Przejście dla pieszych 4,4 × 2 m: pasy wzdłuż Z. */
function crosswalk(k) {
  for (let i = 0; i < 9; i++)
    k.span(
      i % 2 ? B : LW,
      -2.2 + i * 0.489,
      -2.2 + (i + 1) * 0.489 - 0.1,
      0,
      0.014,
      -1,
      1,
    );
}

/** Roleta bramy dokowej 4 m: listwy, prowadnice, skrzynka zwoju, opcjonalna szczelina u dołu. */
function shutter(k, open = 0) {
  const w = 4,
    h = 4.4;
  for (const x of [-w / 2 - 0.12, w / 2 + 0.12])
    k.span(Y, x - 0.1, x + 0.1, 0, h + 0.4, -0.1, 0.12);
  k.span(D, -w / 2 - 0.25, w / 2 + 0.25, h, h + 0.55, -0.3, 0.2);
  const y0 = open;
  for (let y = y0; y < h - 0.01; y += 0.22)
    k.span(
      (y / 0.22) % 2 < 1 ? T : M,
      -w / 2,
      w / 2,
      y,
      Math.min(h, y + 0.2),
      -0.04,
      0.04,
    );
  k.span(B, -w / 2, w / 2, y0, y0 + 0.08, -0.06, 0.06);
  stripes(k, -w / 2 - 0.22, w / 2 + 0.22, h + 0.62, 0.21, 0.12, 0.02, 12);
}

/** Regał na paczki 2,4 × 2,2 × 0,6 z kartonami różnej wielkości. */
function parcelShelf(k, seed) {
  const r = rng(seed);
  for (const x of [-1.18, 1.18])
    for (const z of [-0.27, 0.27])
      k.span(Y, x - 0.03, x + 0.03, 0, 2.2, z - 0.03, z + 0.03);
  for (const y of [0.1, 0.8, 1.5, 2.15])
    k.span(M, -1.2, 1.2, y - 0.03, y + 0.03, -0.3, 0.3);
  for (const y of [0.13, 0.83, 1.53]) {
    let x = -1.12;
    while (x < 1.05) {
      const w = 0.25 + r() * 0.35,
        h = 0.2 + r() * 0.4,
        d = 0.3 + r() * 0.22;
      if (x + w > 1.14) break;
      if (r() < 0.85)
        k.span(r() < 0.2 ? G : C, x, x + w, y, y + h, -d / 2, d / 2);
      if (r() < 0.25)
        k.box(Y, x + w / 2, y + h * 0.5, d / 2 + 0.004, w * 0.6, 0.05, 0.008);
      x += w + 0.03 + r() * 0.06;
    }
  }
}

/** Paleta z owiniętym folią ładunkiem. */
function wrappedPallet(k, seed) {
  const r = rng(seed);
  k.span(W, -0.6, 0.6, 0, 0.14, -0.5, 0.5);
  for (const x of [-0.5, 0, 0.5])
    k.span(D, x - 0.05, x + 0.05, 0, 0.1, -0.5, 0.5);
  const h = 0.8 + r() * 0.6;
  k.span(C, -0.56, 0.56, 0.14, 0.14 + h, -0.46, 0.46);
  k.span('glass_clear', -0.58, 0.58, 0.14, 0.18 + h, -0.48, 0.48);
  k.box(Y, 0, 0.14 + h * 0.6, 0.485, 0.4, 0.12, 0.01);
  k.span(T, -0.59, 0.59, 0.14 + h * 0.3, 0.17 + h * 0.3, -0.49, 0.49);
}

/** Stół sortowni z rolkami i skanerem nad taśmą (5 m wzdłuż X). */
function sortTable(k) {
  for (const x of [-2.3, 0, 2.3])
    for (const z of [-0.4, 0.4])
      k.span(M, x - 0.04, x + 0.04, 0, 0.82, z - 0.04, z + 0.04);
  k.span(D, -2.5, 2.5, 0.82, 0.9, -0.5, 0.5);
  for (let x = -2.4; x <= 2.4; x += 0.2)
    k.cyl(T, x, 0.93, 0, 0.035, 0.9, { rx: PI / 2 }, 8);
  for (const z of [-0.52, 0.52])
    k.span(Y, -2.5, 2.5, 0.9, 1.0, z - 0.02, z + 0.02);
  for (const x of [-0.6, 0.6])
    k.span(G, x - 0.05, x + 0.05, 0.9, 2.0, -0.55, -0.45);
  k.span(G, -0.7, 0.7, 1.9, 2.1, -0.55, 0.35);
  k.box(GR, 0, 1.885, 0, 1.1, 0.01, 0.06);
  k.span(C, -1.9, -1.45, 0.96, 1.26, -0.2, 0.2);
  k.span(C, 1.2, 1.75, 0.96, 1.18, -0.25, 0.15);
}

/** Słupek odbojowy żółto-czarny. */
function bollard(k) {
  k.cyl(D, 0, 0.03, 0, 0.2, 0.06, {}, 14);
  for (let i = 0; i < 5; i++)
    k.cyl(i % 2 ? B : Y, 0, 0.06 + i * 0.2 + 0.1, 0, 0.13, 0.2, {}, 14);
  k.cyl(T, 0, 1.08, 0, 0.13, 0.04, {}, 14);
}

/** Odbojnik dokowy z gumy na stalowej płycie (front +Z). */
function dockBumper(k) {
  k.span(M, -0.3, 0.3, 0, 0.6, -0.03, 0);
  k.span(RB, -0.25, 0.25, 0.05, 0.55, 0, 0.14);
}

/** Kanał wentylacyjny okrągły, 4 m wzdłuż X, z obejmami; zaczep u góry (y = 0). */
function duct(k) {
  k.cyl(M, 0, -0.45, 0, 0.38, 4, { rz: PI / 2 }, 18);
  for (const x of [-1.6, 0, 1.6]) {
    k.cyl(T, x, -0.45, 0, 0.405, 0.06, { rz: PI / 2 }, 18);
    k.box(M, x, -0.03, 0, 0.05, 0.06, 0.9);
    for (const z of [-0.42, 0.42]) k.box(M, x, -0.25, z, 0.03, 0.5, 0.03);
  }
}

/** Walizka projektu ISKRA na stelażu, fioletowe szwy świetlne. */
function iskraCase(k) {
  for (const x of [-0.45, 0.45])
    k.span(M, x - 0.03, x + 0.03, 0, 0.7, -0.25, 0.25);
  k.span(M, -0.5, 0.5, 0.68, 0.72, -0.3, 0.3);
  k.span(G, -0.48, 0.48, 0.72, 1.08, -0.27, 0.27);
  k.box(V, 0, 0.9, 0.276, 0.86, 0.015, 0.01);
  k.box(V, 0, 1.081, 0, 0.86, 0.01, 0.015);
  k.box(V, -0.481, 0.9, 0, 0.01, 0.015, 0.5);
  k.box(V, 0.481, 0.9, 0, 0.01, 0.015, 0.5);
  k.box(D, 0, 0.9, 0.28, 0.16, 0.1, 0.02);
  for (const x of [-0.3, 0.3]) k.box(M, x, 1.12, 0, 0.05, 0.06, 0.14);
}

/** Podnośnik warsztatowy z uniesionym robotem i zdjętą obudową. */
function agvLift(k) {
  k.span(D, -1.2, 1.2, 0, 0.08, -1, 1);
  stripes(k, -1.2, 1.2, 0.09, 1.01, 0.02, 0.02, 10);
  for (const x of [-0.9, 0.9]) {
    k.span(Y, x - 0.08, x + 0.08, 0.08, 1.3, -0.08, 0.08);
    k.span(M, x - 0.06, x + 0.06, 1.2, 1.3, -0.7, 0.7);
  }
  k.span(G, -0.62, 0.62, 1.3, 1.52, -0.42, 0.42);
  k.span(D, -0.4, 0.3, 1.52, 1.62, -0.3, 0.3);
  for (let i = 0; i < 6; i++)
    k.cyl(
      i % 2 ? CB : 'neon_amber',
      -0.5 + i * 0.12,
      1.4,
      0.45,
      0.012,
      0.3,
      { rx: 0.6 + i * 0.1 },
      5,
    );
  k.span(Y, 0.7, 1.3, 0, 0.04, 0.3, 0.75);
  k.span(G, 0.75, 1.25, 0.04, 0.3, 0.35, 0.7);
}

/** Wózek narzędziowy. */
function toolCart(k) {
  for (const x of [-0.35, 0.35])
    for (const z of [-0.22, 0.22])
      k.cyl(RB, x, 0.05, z, 0.05, 0.04, { rx: PI / 2 }, 8);
  k.span(Y, -0.4, 0.4, 0.1, 0.95, -0.25, 0.25);
  for (const y of [0.3, 0.52, 0.74])
    k.span(D, -0.38, 0.38, y - 0.01, y + 0.01, 0.25, 0.26);
  for (const y of [0.32, 0.54, 0.76])
    k.box(T, 0, y + 0.08, 0.262, 0.2, 0.025, 0.01);
  k.span(M, -0.42, 0.42, 0.95, 0.98, -0.27, 0.27);
  k.span(D, -0.3, -0.05, 0.98, 1.06, -0.1, 0.1);
  k.cyl(M, 0.2, 1.02, 0, 0.02, 0.35, { rz: PI / 2 }, 6);
}

/** Szafa sterownicza z lampkami (techniczne). */
function controlCabinet(k, seed) {
  const r = rng(seed);
  k.span(G, -0.6, 0.6, 0, 2, -0.3, 0.3);
  k.span(D, -0.56, 0.56, 0.1, 1.9, 0.3, 0.32);
  for (let i = 0; i < 10; i++) {
    const c = [A, GR, LW, BL][Math.floor(r() * 4)];
    k.box(
      c,
      -0.4 + (i % 5) * 0.2,
      1.6 - Math.floor(i / 5) * 0.12,
      0.325,
      0.05,
      0.05,
      0.01,
    );
  }
  k.box(Y, 0, 1.15, 0.325, 0.5, 0.18, 0.01);
  k.box(B, 0, 1.15, 0.33, 0.12, 0.12, 0.01);
  k.span(M, 0.45, 0.5, 0.8, 1.1, 0.32, 0.36);
  k.span(CB, -0.2, 0.2, 2, 2.5, -0.15, 0.05);
}

/** Barierka segmentowa 2 m żółta. */
function railing(k) {
  for (const x of [-0.95, 0.95])
    k.span(Y, x - 0.03, x + 0.03, 0, 1.05, -0.03, 0.03);
  for (const y of [0.5, 1.02])
    k.span(Y, -1, 1, y - 0.025, y + 0.025, -0.025, 0.025);
  k.span(B, -0.92, 0.92, 0.1, 0.14, -0.02, 0.02);
}

/** Tablica z wydrukami i listami przewozowymi (płaska, do ściany). */
function noticeBoard(k) {
  k.span(D, -0.9, 0.9, 0, 1, -0.03, 0);
  k.span(T, -0.85, 0.85, 0.05, 0.95, 0, 0.01);
  const r = rng(7);
  for (let i = 0; i < 9; i++) {
    const x = -0.7 + (i % 3) * 0.55 + r() * 0.08,
      y = 0.2 + Math.floor(i / 3) * 0.28;
    k.box(i === 4 ? Y : LW, x, y, 0.014, 0.28, 0.2, 0.004, {
      rz: (r() - 0.5) * 0.15,
    });
  }
}

export const models = {
  trm_agv: make('trm_agv', (k) => agv(k, false)),
  trm_agv_loaded: make('trm_agv_loaded', (k) => agv(k, true)),
  trm_crate_secure: make('trm_crate_secure', (k) => crate(k, 1.6, 1.0, 1.0, A)),
  trm_crate_bio: make('trm_crate_bio', (k) => crate(k, 1.2, 1.0, 1.0, GR, D)),
  trm_crate_long: make('trm_crate_long', (k) => crate(k, 2.4, 0.8, 0.9, null)),
  trm_iskra_case: make('trm_iskra_case', iskraCase),
  trm_truss: make('trm_truss', truss),
  trm_highbay: make('trm_highbay', (k) => highbay(k, 2.2)),
  trm_highbay_short: make('trm_highbay_short', (k) => highbay(k, 0.4)),
  trm_highbay_amber: make('trm_highbay_amber', (k) => highbay(k, 2.2, A)),
  trm_highbay_blue: make('trm_highbay_blue', (k) => highbay(k, 2.2, BL)),
  trm_led_bar_amber: make('trm_led_bar_amber', (k) => ledBar(k, A)),
  trm_led_bar_blue: make('trm_led_bar_blue', (k) => ledBar(k, BL)),
  trm_led_bar_green: make('trm_led_bar_green', (k) => ledBar(k, GR)),
  trm_led_bar_violet: make('trm_led_bar_violet', (k) => ledBar(k, V)),
  trm_floor_frame: make('trm_floor_frame', floorFrame),
  trm_floor_line: make('trm_floor_line', floorLine),
  trm_crosswalk: make('trm_crosswalk', crosswalk),
  trm_shutter: make('trm_shutter', (k) => shutter(k, 0)),
  trm_shutter_open: make('trm_shutter_open', (k) => shutter(k, 3.3)),
  trm_parcel_shelf: make('trm_parcel_shelf', (k) => parcelShelf(k, 3)),
  trm_parcel_shelf_b: make('trm_parcel_shelf_b', (k) => parcelShelf(k, 11)),
  trm_pallet_wrapped: make('trm_pallet_wrapped', (k) => wrappedPallet(k, 5)),
  trm_pallet_wrapped_b: make('trm_pallet_wrapped_b', (k) =>
    wrappedPallet(k, 9),
  ),
  trm_sort_table: make('trm_sort_table', sortTable),
  trm_bollard: make('trm_bollard', bollard),
  trm_dock_bumper: make('trm_dock_bumper', dockBumper),
  trm_duct: make('trm_duct', duct),
  trm_agv_lift: make('trm_agv_lift', agvLift),
  trm_tool_cart: make('trm_tool_cart', toolCart),
  trm_control_cabinet: make('trm_control_cabinet', (k) => controlCabinet(k, 4)),
  trm_railing: make('trm_railing', railing),
  trm_notice_board: make('trm_notice_board', noticeBoard),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(models);
