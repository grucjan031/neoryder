// Modele stacji Rondo Zenit (run16). Przód modeli: +Z. Strona użytkownika zawsze +Z.
// node tools/arenas/run/_run16Models.mjs → public/assets/models/city/mtr_*.glb
import { Path, Shape } from 'three';
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';
import { train } from './_run16Train.mjs';

const TAU = Math.PI * 2;
/** Wspólne wymiary przekroju: odniesienie to podłoga peronu. */
export const BORE = { r: 2.75, cy: 0.75, z: 3.22, bed: -1.1, length: 38 };
const boreAngle = Math.asin((BORE.bed - BORE.cy) / BORE.r);

/** Czoło tuneli: ściana w płaszczyźnie YZ, lico w stronę +Z po obrocie; szerokość 13 m. */
function portal() {
  const k = kit();
  const top = 4.2,
    half = 6.5,
    bottom = BORE.bed;
  const pts = [];
  pts.push([-half, bottom], [-half, top], [half, top], [half, bottom]);
  // Dolna krawędź od prawej: omija oba otwory łukiem.
  for (const c of [BORE.z, -BORE.z]) {
    const a0 = boreAngle,
      a1 = Math.PI - boreAngle;
    for (let i = 0; i <= 40; i++) {
      const a = a0 + ((a1 - a0) * i) / 40;
      pts.push([c + Math.cos(a) * BORE.r, BORE.cy + Math.sin(a) * BORE.r]);
    }
  }
  k.prism('mtr_wall_panel', pts, -0.4, 0);
  // Stalowe pierścienie i bursztynowa linia skrajni.
  for (const c of [BORE.z, -BORE.z])
    for (const [id, r0, r1, z0, z1] of [
      ['mtr_steel', BORE.r - 0.02, BORE.r + 0.2, -0.02, 0.1],
      ['neon_amber', BORE.r + 0.02, BORE.r + 0.06, 0.09, 0.115],
    ]) {
      const n = 40;
      const a0 = boreAngle,
        span = Math.PI - 2 * boreAngle;
      const at = (r, i, z) => {
        const a = a0 + (span * i) / n;
        return [c + Math.cos(a) * r, Math.max(bottom, BORE.cy + Math.sin(a) * r), z];
      };
      for (let i = 0; i < n; i++) {
        k.quad(id, at(r0, i, z1), at(r1, i, z1), at(r1, i + 1, z1), at(r0, i + 1, z1));
        k.quad(id, at(r1, i, z1), at(r1, i, z0), at(r1, i + 1, z0), at(r1, i + 1, z1));
        k.quad(id, at(r0, i, z0), at(r0, i, z1), at(r0, i + 1, z1), at(r0, i + 1, z0));
      }
    }
  return k.finish();
}

/** Rura tunelu: wylot w z = 0, biegnie w −Z; oś toru w x = 0. */
function tunnel() {
  const k = kit();
  const n = 32,
    len = BORE.length;
  const a0 = boreAngle,
    span = Math.PI - 2 * boreAngle;
  const at = (r, i, z) => {
    const a = a0 + (span * i) / n;
    return [Math.cos(a) * r, BORE.cy + Math.sin(a) * r, z];
  };
  for (let s = 0; s < len; s += 2)
    for (let i = 0; i < n; i++)
      k.quad('mtr_tunnel_lining', at(BORE.r, i, -s - 2), at(BORE.r, i, -s), at(BORE.r, i + 1, -s), at(BORE.r, i + 1, -s - 2));
  const w = Math.cos(a0) * BORE.r;
  k.span('mtr_tunnel_lining', -w, w, BORE.bed - 0.3, BORE.bed, -len, 0);
  for (let z = -1; z > -len; z -= 2) {
    // Łączenie pierścieni obudowy.
    for (let i = 0; i < n; i += 1)
      k.quad('mtr_black', at(BORE.r - 0.012, i, z - 0.04), at(BORE.r - 0.012, i, z + 0.04), at(BORE.r - 0.012, i + 1, z + 0.04), at(BORE.r - 0.012, i + 1, z - 0.04));
  }
  for (const [h, r] of [
    [1.5, 0.045],
    [1.64, 0.035],
    [1.78, 0.045],
  ]) {
    const x = Math.sqrt(BORE.r ** 2 - (h - BORE.cy) ** 2) - 0.08;
    k.cyl('mtr_black', -x, h, -len / 2, r, len, { rx: Math.PI / 2 }, 6);
  }
  for (let z = -3; z > -len; z -= 6) {
    const x = Math.sqrt(BORE.r ** 2 - (2.2 - BORE.cy) ** 2) - 0.1;
    k.box('mtr_steel', x, 2.2, z, 0.12, 0.14, 0.62);
    k.box('light_panel', x - 0.07, 2.2, z, 0.03, 0.08, 0.52);
  }
  const cap = new Shape();
  cap.absarc(0, BORE.cy, BORE.r + 0.05, a0, a0 + span, false);
  k.flat('mtr_black', cap, { z: -len });
  return k.finish();
}

/** Tor 8 m wzdłuż X, podsypka nie jest potrzebna: płyta betonowa. Główka szyny na y = 0,17. */
function track() {
  const k = kit();
  for (let x = -3.6; x < 4; x += 0.8) {
    k.box('concrete', x, 0.035, 0, 0.28, 0.07, 2.3);
    for (const s of [-1, 1]) k.box('mtr_black', x, 0.085, s * 0.76, 0.16, 0.04, 0.3);
  }
  for (const s of [-1, 1]) {
    k.span('mtr_steel', -4, 4, 0.14, 0.17, s * 0.76 - 0.035, s * 0.76 + 0.035);
    k.span('mtr_black', -4, 4, 0.06, 0.14, s * 0.76 - 0.012, s * 0.76 + 0.012);
    k.span('mtr_black', -4, 4, 0.05, 0.075, s * 0.76 - 0.07, s * 0.76 + 0.07);
  }
  // Trzecia szyna z żółtą osłoną po stronie −Z (dalej od peronu).
  k.span('mtr_steel', -4, 4, 0.12, 0.22, -1.36, -1.28);
  k.span('mtr_yellow', -4, 4, 0.24, 0.27, -1.43, -1.21);
  for (const x of [-3, -1, 1, 3]) k.box('mtr_black', x, 0.12, -1.42, 0.1, 0.24, 0.08);
  return k.finish();
}

/** Strop środkowy 32 × 28 m z eliptyczną, stopniowaną kopułą; y = 0 to spód stropu. */
function dome() {
  const k = kit();
  const ellipse = (a, b, n = 72) =>
    Array.from({ length: n + 1 }, (_, i) => [Math.cos((TAU * i) / n) * a, Math.sin((TAU * i) / n) * b]);
  const tiers = [
    [13, 9.6, 0, 0.75],
    [10, 7.3, 0.75, 1.5],
    [6.9, 4.9, 1.5, 2.3],
  ];
  const sheet = (outer, inner, y, id) => {
    const s = new Shape();
    if (Array.isArray(outer)) s.absellipse(0, 0, outer[0], outer[1], 0, TAU);
    else s.moveTo(-16, -14).lineTo(16, -14).lineTo(16, 14).lineTo(-16, 14).closePath();
    if (inner) {
      const h = new Path();
      h.absellipse(0, 0, inner[0], inner[1], 0, TAU);
      s.holes.push(h);
    }
    // Kształt XY → sufit widziany od dołu.
    k.flat(id, s, { rx: Math.PI / 2, y });
  };
  sheet(null, tiers[0], 0, 'mtr_ceiling');
  const glow = ['neon_blue', 'neon_violet', 'neon_amber'];
  tiers.forEach(([a, b, y0, y1], i) => {
    const e = ellipse(a, b);
    for (let j = 1; j < e.length; j++) {
      const [x0, z0] = e[j - 1],
        [x1, z1] = e[j];
      k.quad('mtr_white', [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]);
    }
    // Listwa świetlna tuż pod górną krawędzią stopnia.
    const g0 = ellipse(a - 0.05, b - 0.05);
    for (let j = 1; j < g0.length; j++) {
      const [x0, z0] = g0[j - 1],
        [x1, z1] = g0[j];
      k.quad(glow[i], [x0, y1 - 0.2, z0], [x1, y1 - 0.2, z1], [x1, y1 - 0.06, z1], [x0, y1 - 0.06, z0]);
    }
    const next = tiers[i + 1];
    sheet([a + 0.02, b + 0.02], next, y1, 'mtr_white');
  });
  return k.finish();
}

/**
 * Bieg schodów z pasem ruchomym: góra w x = 0 (y = 5), dół w x = 11 (y = 0).
 * Schody stałe przy ścianie, ruchome od strony hali. `m` = 1: ściana po +Z, −1: po −Z.
 */
const FLIGHT = { run: 11, rise: 5, steps: 29 };
function flight(m) {
  const k = kit();
  const { run, rise, steps } = FLIGHT;
  const Z = (a, b) => (m > 0 ? [a, b] : [-b, -a]);
  const span = (id, x0, x1, y0, y1, a, b) => k.span(id, x0, x1, y0, y1, ...Z(a, b));
  const slope = (x) => rise * (1 - x / run);
  const strip = (id, lo, hi, a, b, x0 = 0, x1 = run) =>
    k.prism(id, [[x0, slope(x0) + lo], [x1, slope(x1) + lo], [x1, slope(x1) + hi], [x0, slope(x0) + hi]], ...Z(a, b));
  const dx = run / steps,
    dy = rise / steps;
  for (let i = 0; i < steps; i++) {
    const x0 = i * dx,
      top = rise - (i + 1) * dy;
    if (top > 0.01) {
      span('mtr_platform_slab', x0, x0 + dx, Math.max(0, top - 0.5), top, 0.02, 2);
      span('mtr_yellow', x0 + dx - 0.05, x0 + dx + 0.004, top - 0.03, top + 0.004, 0.02, 2);
      span('mtr_steel', x0, x0 + dx, Math.max(0, top - 0.4), top - 0.02, -1.5, -0.5);
      span('mtr_black', x0 + 0.02, x0 + dx - 0.03, top - 0.03, top, -1.48, -0.52);
      span('mtr_yellow', x0 + dx - 0.03, x0 + dx + 0.002, top - 0.03, top + 0.002, -1.5, -0.5);
    }
  }
  // Pełny klin pod biegiem: boki i tył zamknięte do podłogi.
  k.prism('mtr_wall_panel', [[0, 0], [run, 0], [0, rise - 0.45]], ...Z(-1.6, 2));
  // Policzki i szklane balustrady schodów ruchomych.
  for (const [a, b] of [
    [-2, -1.5],
    [-0.5, 0.02],
  ]) {
    const mid = (a + b) / 2;
    // Policzek sięga podłogi: bok biegu jest jedną płaszczyzną bez styku.
    k.prism(a < -1 ? 'mtr_wall_panel' : 'mtr_steel', [[0, 0], [run, 0], [run, 0.16], [0, rise + 0.16]], ...Z(a, b));
    strip('glass_clear', 0.16, 0.9, mid - 0.02, mid + 0.02);
    strip('mtr_black', 0.9, 1.0, mid - 0.05, mid + 0.05);
    strip('light_panel', 0.15, 0.22, mid + 0.04, mid + 0.09);
  }
  // Poręcz przy ścianie.
  strip('mtr_steel', 0.92, 0.97, 1.88, 1.94);
  return k.finish();
}

/** Bramka biletowa: korpus 0,36 × 1,7 m w osi Z (kierunek przejścia); pasażer wchodzi od +Z. */
function gate() {
  const k = kit();
  k.span('mtr_steel', -0.18, 0.18, 0, 0.92, -0.8, 0.8);
  k.span('mtr_black', -0.17, 0.17, 0.92, 0.98, -0.82, 0.82);
  k.span('mtr_yellow', -0.185, 0.185, 0.1, 0.86, 0.8, 0.83);
  k.span('mtr_yellow', -0.185, 0.185, 0.1, 0.86, -0.83, -0.8);
  for (const s of [-1, 1]) {
    k.box('neon_green', 0, 0.62, s * 0.835, 0.16, 0.16, 0.012);
    k.box('light_panel', 0, 0.985, s * 0.55, 0.2, 0.012, 0.28);
    // Otwarte skrzydła szklane złożone wzdłuż korpusu.
    k.box('glass_clear', s * 0.2, 0.75, 0, 0.02, 0.95, 0.6);
    k.box('mtr_steel', s * 0.2, 0.75, -0.3, 0.03, 0.97, 0.03);
  }
  return k.finish();
}

/** Biletomat 0,9 × 1,95 × 0,6; ekran na licu +Z (naklejka w danych mapy). */
function ticketMachine() {
  const k = kit();
  k.span('mtr_yellow', -0.45, 0.45, 0.12, 1.95, -0.3, 0.26);
  k.span('mtr_black', -0.43, 0.43, 0, 0.12, -0.28, 0.22);
  k.span('mtr_navy', -0.45, 0.45, 1.68, 1.95, 0.26, 0.3);
  k.span('mtr_black', -0.36, 0.36, 0.92, 1.6, 0.26, 0.285);
  k.span('mtr_steel', -0.36, 0.36, 0.3, 0.84, 0.26, 0.28);
  k.span('mtr_black', -0.24, 0.24, 0.36, 0.52, 0.28, 0.29);
  k.box('mtr_black', 0.2, 0.7, 0.3, 0.16, 0.12, 0.05);
  k.box('neon_green', 0.2, 0.785, 0.29, 0.12, 0.02, 0.02);
  k.box('mtr_black', -0.18, 0.7, 0.285, 0.18, 0.03, 0.02);
  return k.finish();
}

/** Ławka peronowa 2,2 m, siedzi się przodem do +Z. */
function bench() {
  const k = kit();
  for (const x of [-0.85, 0.85]) {
    k.box('mtr_steel', x, 0.21, 0, 0.08, 0.42, 0.42);
    k.box('mtr_steel', x, 0.62, -0.24, 0.06, 0.5, 0.05, { rx: -0.16 });
  }
  for (const z of [-0.17, -0.02, 0.13]) k.box('wood', 0, 0.44, z + 0.04, 2.2, 0.045, 0.13);
  for (const [y, z] of [
    [0.62, -0.235],
    [0.78, -0.262],
  ])
    k.box('wood', 0, y, z, 2.2, 0.12, 0.035, { rx: -0.16 });
  for (const x of [-0.37, 0.37]) k.box('mtr_steel', x, 0.55, 0.03, 0.04, 0.2, 0.36);
  return k.finish();
}

/** Gablota reklamowa 1,36 × 2,3 m, dwustronna; plakaty 1,12 × 1,68 w danych mapy. */
function citylight() {
  const k = kit();
  k.span('mtr_black', -0.6, 0.6, 0, 0.1, -0.22, 0.22);
  k.span('mtr_steel', -0.68, 0.68, 0.1, 2.3, -0.11, 0.11);
  for (const s of [-1, 1]) {
    k.box('light_panel', 0, 1.26, s * 0.112, 1.18, 1.74, 0.008);
    k.box('mtr_navy', 0, 0.24, s * 0.12, 1.36, 0.2, 0.06);
  }
  return k.finish();
}

/** Obudowa tablicy odjazdów 2,6 × 0,75 m na dwóch cięgnach do stropu; `drop` w metrach. */
function boardHousing(drop) {
  return () => {
    const k = kit();
    k.box('mtr_black', 0, 0, 0, 2.6, 0.75, 0.22);
    k.box('mtr_steel', 0, 0.39, 0, 2.64, 0.04, 0.26);
    k.box('mtr_steel', 0, -0.39, 0, 2.64, 0.04, 0.26);
    for (const x of [-0.95, 0.95]) k.cyl('mtr_steel', x, 0.4 + drop / 2, 0, 0.025, drop, {}, 8);
    return k.finish();
  };
}

/** Liniowa oprawa 4 m wzdłuż X na cięgnach; y = 0 to strop. */
function linearLamp(drop) {
  return () => {
    const k = kit();
    k.box('mtr_steel', 0, -drop, 0, 4, 0.1, 0.2);
    k.box('light_panel', 0, -drop - 0.055, 0, 3.94, 0.02, 0.15);
    for (const x of [-1.6, 1.6]) k.cyl('mtr_black', x, -drop / 2, 0, 0.012, drop, {}, 6);
    return k.finish();
  };
}

/** Okrągły słup o podanej wysokości, cokół i świetlny pierścień. */
function column(h, r) {
  return () => {
    const k = kit();
    k.cyl('mtr_white', 0, h / 2, 0, r, h, {}, 28);
    k.cyl('mtr_steel', 0, 0.15, 0, r + 0.04, 0.3, {}, 28);
    k.cyl('mtr_steel', 0, h - 0.1, 0, r + 0.1, 0.2, {}, 28);
    k.cyl('light_panel', 0, h - 0.24, 0, r + 0.05, 0.07, {}, 28);
    return k.finish();
  };
}

/** Słupek SOS/informacja 0,36 × 2,1; panel na +Z. */
function helpPoint() {
  const k = kit();
  k.span('mtr_steel', -0.2, 0.2, 0, 0.08, -0.16, 0.16);
  k.span('mtr_yellow', -0.17, 0.17, 0.08, 2.1, -0.1, 0.1);
  k.span('mtr_navy', -0.172, 0.172, 1.72, 2.02, -0.105, 0.105);
  k.box('light_panel', 0, 1.87, 0.108, 0.04, 0.2, 0.008);
  k.box('light_panel', 0, 1.87, 0.108, 0.2, 0.04, 0.009);
  k.box('mtr_black', 0, 1.3, 0.105, 0.26, 0.4, 0.02);
  k.cyl('neon_green', 0, 1.2, 0.12, 0.04, 0.02, { rx: Math.PI / 2 }, 14);
  for (const y of [1.36, 1.4, 1.44]) k.box('mtr_steel', 0, y, 0.117, 0.16, 0.012, 0.006);
  return k.finish();
}

function bin() {
  const k = kit();
  for (const [i, id] of ['mtr_yellow', 'mtr_navy', 'mtr_steel'].entries()) {
    const x = (i - 1) * 0.36;
    k.span('mtr_steel', x - 0.17, x + 0.17, 0.04, 0.86, -0.18, 0.18);
    k.span(id, x - 0.17, x + 0.17, 0.86, 0.94, -0.18, 0.18);
    k.span(id, x - 0.12, x + 0.12, 0.6, 0.64, 0.18, 0.185);
    k.span('mtr_black', x - 0.11, x + 0.11, 0.68, 0.8, 0.18, 0.186);
  }
  k.span('mtr_black', -0.52, 0.52, 0, 0.04, -0.16, 0.16);
  return k.finish();
}

/** Zegar dwustronny na wieszaku; y = 0 to strop. 19:04. */
function clock(drop) {
  return () => {
    const k = kit();
    k.cyl('mtr_steel', 0, -drop / 2, 0, 0.025, drop, {}, 8);
    k.cyl('mtr_black', 0, -drop - 0.42, 0, 0.44, 0.16, { rx: Math.PI / 2 }, 32);
    for (const s of [-1, 1]) {
      const z = s * 0.084;
      k.cyl('light_panel', 0, -drop - 0.42, z, 0.39, 0.012, { rx: Math.PI / 2 }, 32);
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12;
        k.box('mtr_black', Math.sin(a) * 0.33, -drop - 0.42 + Math.cos(a) * 0.33, z + s * 0.008, 0.025, 0.07, 0.006, { rz: 0 });
      }
      const hand = (a, len, w) =>
        k.prism(
          'mtr_black',
          [
            [-w, -0.04],
            [w, -0.04],
            [w, len],
            [-w, len],
          ].map(([x, y]) => [
            s * (x * Math.cos(a) + y * Math.sin(a)),
            -drop - 0.42 + (-x * Math.sin(a) + y * Math.cos(a)),
          ]),
          Math.min(z + s * 0.012, z + s * 0.02),
          Math.max(z + s * 0.012, z + s * 0.02),
        );
      hand((TAU * 7.07) / 12, 0.2, 0.018);
      hand((TAU * 4) / 60, 0.3, 0.012);
    }
    return k.finish();
  };
}

/** Pawilon handlowy 4 × 2,9 × 2,6; okno sprzedaży na +Z, sprzedawca po −Z lady. */
function kiosk(kind) {
  return () => {
    const k = kit();
    const trim = kind === 'food' ? 'mtr_yellow' : 'mtr_white';
    k.span('mtr_rubber', -2, 2, 0, 0.06, -1.3, 1.1);
    k.span('mtr_black', -2, 2, 0.06, 2.9, -1.3, -1.2);
    for (const s of [-1, 1]) k.span('mtr_steel', Math.min(s * 2, s * 1.9), Math.max(s * 2, s * 1.9), 0.06, 2.9, -1.2, 1.1);
    k.span('mtr_steel', -2, 2, 2.78, 2.9, -1.2, 1.1);
    k.span('mtr_black', -2, 2, 2.2, 2.9, 1.1, 1.2);
    k.span(trim, -2.02, 2.02, 2.16, 2.22, 1.08, 1.22);
    k.span('light_panel', -1.7, 1.7, 2.72, 2.78, -0.3, -0.1);
    k.span('mtr_steel', -1.9, 1.9, 0.06, 1, 0.7, 1.1);
    k.span('wood', -1.96, 1.96, 1, 1.06, 0.6, 1.22);
    k.span(trim, -1.9, 1.9, 0.2, 0.26, 1.1, 1.115);
    for (const y of [1.15, 1.6, 2.05]) k.span('mtr_steel', -1.85, 1.85, y, y + 0.03, -1.2, -0.9);
    if (kind === 'food') {
      // Piec, witryna z zapiekankami, sosy.
      k.span('mtr_steel', -1.7, -0.7, 1.06, 1.5, 0.64, 1);
      k.span('neon_amber', -1.6, -0.8, 1.14, 1.36, 1, 1.008);
      k.span('glass_clear', 0.1, 1.6, 1.06, 1.46, 0.98, 1);
      k.span('glass_clear', 0.1, 1.6, 1.44, 1.46, 0.66, 1);
      for (let i = 0; i < 5; i++) {
        k.box('wood', 0.28 + i * 0.29, 1.1, 0.82, 0.14, 0.06, 0.3);
        k.box('mtr_yellow', 0.28 + i * 0.29, 1.135, 0.82, 0.1, 0.02, 0.26);
      }
      for (const [i, id] of ['mtr_white', 'mtr_yellow', 'mtr_navy'].entries()) {
        k.cyl(id, -0.45 + i * 0.13, 1.16, 0.92, 0.04, 0.2, {}, 10);
        k.cyl(id, -0.45 + i * 0.13, 1.29, 0.92, 0.012, 0.06, {}, 8);
      }
      for (const y of [1.18, 1.63, 2.08])
        for (let i = 0; i < 12; i++)
          k.cyl(['mtr_yellow', 'mtr_white', 'mtr_steel'][i % 3], -1.7 + i * 0.31, y + 0.1, -1.04, 0.06, 0.2, {}, 10);
    } else {
      // Wiadra z bukietami na ladzie, półkach i przed pawilonem.
      const bouquet = (x, y, z, i, s = 1) => {
        k.cyl('mtr_steel', x, y + 0.14 * s, z, 0.12 * s, 0.28 * s, {}, 12, 0.09 * s);
        const id = ['mtr_yellow', 'mtr_white', 'dc_velvet_upholstery'][i % 3];
        for (let f = 0; f < 7; f++) {
          const a = (TAU * f) / 7 + i,
            r = f ? 0.1 * s : 0;
          const h = y + (0.5 + (f % 3) * 0.05) * s;
          k.cyl('container_olive', x + Math.cos(a) * r * 0.7, (y + 0.26 * s + h) / 2, z + Math.sin(a) * r * 0.7, 0.008, h - y - 0.26 * s, {}, 5);
          k.cyl(id, x + Math.cos(a) * r, h, z + Math.sin(a) * r, 0.05 * s, 0.06 * s, {}, 7, 0.02 * s);
        }
      };
      for (let i = 0; i < 6; i++) bouquet(-1.6 + i * 0.64, 1.06, 0.85, i, 0.9);
      for (const y of [1.18, 1.63]) for (let i = 0; i < 8; i++) bouquet(-1.65 + i * 0.47, y, -1.04, i + 1, 0.7);
    }
    return k.finish();
  };
}

/** Pulpit dyspozytora 3 × 1 m: operator siedzi po +Z, monitory przy −Z ekranem do operatora. */
function controlDesk() {
  const k = kit();
  k.span('mtr_steel', -1.5, 1.5, 0.7, 0.76, -0.5, 0.5);
  for (const x of [-1.45, 0, 1.45]) k.span('mtr_black', x - 0.04, x + 0.04, 0, 0.7, -0.45, 0.4);
  k.span('mtr_navy', -1.5, 1.5, 0.15, 0.7, -0.5, -0.46);
  for (const x of [-1, 0, 1]) {
    k.box('mtr_black', x, 0.82, -0.25, 0.26, 0.12, 0.16);
    k.box('mtr_black', x, 1.12, -0.26, 0.86, 0.5, 0.04);
    k.box(x ? 'neon_blue' : 'neon_amber', x, 1.2, -0.236, 0.7, 0.03, 0.006);
    for (const [i, w] of [0.6, 0.42, 0.66].entries())
      k.box('light_panel', x - 0.36 + w / 2, 1.1 - i * 0.07, -0.236, w, 0.02, 0.006);
    k.box('mtr_black', x, 0.772, 0.12, 0.46, 0.024, 0.17);
  }
  k.cyl('mtr_yellow', 0.55, 0.81, 0.2, 0.04, 0.1, {}, 12);
  return k.finish();
}

/** Teczka stojąca obok pasażera, 0,42 × 0,36 × 0,11. */
function briefcase() {
  const k = kit();
  k.span('wood', -0.21, 0.21, 0.01, 0.3, -0.055, 0.055);
  k.span('mtr_black', -0.215, 0.215, 0.18, 0.2, -0.058, 0.058);
  for (const x of [-0.06, 0.06]) k.box('mtr_black', x, 0.32, 0, 0.018, 0.05, 0.018);
  k.box('mtr_black', 0, 0.345, 0, 0.14, 0.018, 0.022);
  for (const x of [-0.13, 0.13]) k.box('mtr_yellow', x, 0.19, 0.06, 0.03, 0.04, 0.006);
  return k.finish();
}

/** Oznakowanie krawędzi peronu, 8 m wzdłuż X; tor po −Z, krawędź w z = 0. Same płaszczyzny, bez boków. */
function edgeMarking() {
  const k = kit();
  const strip = (id, x0, x1, z0, z1, y) =>
    k.quad(id, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
  strip('mtr_white', -4, 4, 0, 0.2, 0.006);
  strip('mtr_yellow', -4, 4, 0.6, 0.75, 0.006);
  strip('mtr_rubber', -4, 4, 0.78, 1.18, 0.006);
  for (let x = -3.9; x < 4; x += 0.2)
    for (let z = 0.84; z < 1.15; z += 0.14)
      strip('mtr_white', x - 0.03, x + 0.03, z - 0.03, z + 0.03, 0.01);
  return k.finish();
}

/** Płaska listwa dylatacyjna nad stykiem płyt; same płaszczyzny, oś w z = 0. */
const joint = (w, d) => () => {
  const k = kit();
  const strip = (id, z0, z1, y) =>
    k.quad(id, [-w / 2, y, z1], [w / 2, y, z1], [w / 2, y, z0], [-w / 2, y, z0]);
  strip('mtr_steel', -d / 2, d / 2, 0.006);
  for (const s of [-1, 1]) strip('mtr_black', s * d * 0.36 - 0.02, s * d * 0.36 + 0.02, 0.01);
  return k.finish();
};

export const MODELS = {
  mtr_joint_hall: joint(14, 1.1),
  mtr_joint_bridge: joint(4.88, 0.7),
  mtr_edge: edgeMarking,
  mtr_briefcase: briefcase,
  mtr_train: train,
  mtr_portal_wall: portal,
  mtr_tunnel: tunnel,
  mtr_track: track,
  mtr_dome: dome,
  mtr_flight_a: () => flight(1),
  mtr_flight_b: () => flight(-1),
  mtr_gate: gate,
  mtr_ticket_machine: ticketMachine,
  mtr_bench: bench,
  mtr_citylight: citylight,
  mtr_board_low: boardHousing(0.8),
  mtr_board_high: boardHousing(7.2),
  mtr_lamp_low: linearLamp(0.25),
  mtr_lamp_high: linearLamp(5.6),
  mtr_column_tall: column(12.1, 0.4),
  mtr_column_low: column(4.6, 0.3),
  mtr_help_point: helpPoint,
  mtr_bin: bin,
  mtr_clock_low: clock(0.5),
  mtr_kiosk_food: kiosk('food'),
  mtr_kiosk_flowers: kiosk('flowers'),
  mtr_control_desk: controlDesk,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(([id]) => process.argv.length < 3 || process.argv.includes(id)),
    ),
  );
