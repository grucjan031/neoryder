// Modele pustostanu (run20): schody, rumowiska, wrak mebli, legowiska i niespodzianki.
// Strona użytkowa mebli: +Z; tył na min Z (pod `against`).
// node tools/arenas/run/_run20Models.mjs [nazwa…]
import { pathToFileURL } from 'node:url';
import { kit, writeModels } from './_run16ModelKit.mjs';

const RUBBLE = 'pst_rubble';
const CONC = 'pst_floor_concrete',
  PLASTER = 'pst_wall_plaster',
  BRICK = 'pst_wall_brick',
  WOOD = 'pst_floor_wood',
  DARK = 'brk_dark',
  METAL = 'metal',
  RUST = 'rust',
  FABRIC = 'fabric',
  PLASTIC = 'plastic',
  GLASS = 'glass',
  AMBER = 'neon_amber',
  GREEN = 'neon_green',
  WHITE = 'light_white';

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

/** Bieg schodów z betonu 7,2 × 3,6 × 2,4 m: góra w x = 0, dół w x = 7,2; pełne boki i spód. */
export const FLIGHT = { run: 7.2, rise: 3.6, width: 2.4, steps: 20 };
function flight() {
  const k = kit();
  const { run, rise, steps } = FLIGHT;
  const dx = run / steps,
    dy = rise / steps,
    h = 1.2;
  for (let i = 0; i < steps; i++) {
    const x = i * dx,
      top = rise - (i + 1) * dy;
    // Stopnie: wyszczerbione krawędzie co kilka stopni.
    const chip = i % 5 === 2 ? 0.35 : 0;
    k.span(
      CONC,
      x,
      x + dx,
      Math.max(0, top - 0.2),
      top + 0.001,
      -1.2 + chip,
      1.2,
    );
    if (chip)
      k.span(
        CONC,
        x + dx * 0.4,
        x + dx,
        top - 0.12,
        top - 0.02,
        -1.2,
        -1.2 + chip,
      );
  }
  // Policzki: pełny klin pod biegiem, domknięty od spodu.
  const wedge = [
    [0, rise - 0.21],
    [0, rise],
    [run, 0],
    [run - 0.4, 0],
  ];
  for (const s of [-1, 1])
    k.prism(PLASTER, wedge, s < 0 ? -1.2 : 1.18, s < 0 ? -1.18 : 1.2);
  k.loft(
    PLASTER,
    [
      [
        [0, rise - 0.21, 1.2],
        [0, rise - 0.21, -1.2],
      ],
      [
        [run - 0.4, 0, 1.2],
        [run - 0.4, 0, -1.2],
      ],
    ],
    false,
  );
  // Poręcz z rury na słupkach (kilku brak).
  const a = 1.05;
  for (let i = 0; i <= 8; i++) {
    if (i === 3 || i === 6) continue;
    const x = 0.2 + (i * (run - 0.4)) / 8,
      y = rise * (1 - x / run);
    k.cyl(RUST, x, y + h / 2, a, 0.025, h, {}, 6);
  }
  const len = Math.hypot(run, rise),
    tilt = Math.atan2(rise, run);
  k.cyl(
    RUST,
    run / 2,
    rise / 2 + h,
    a,
    0.03,
    len,
    { rz: Math.PI / 2 - tilt },
    8,
  );
  return k.finish();
}

/** Rumowisko-pochylnia ze zawalonego stropu: dół w z = +3,5 (y = 0), góra w z = −3,5 (y = 3,6), szer. 3,2 m. */
export const RAMP = { run: 7, rise: 3.6, width: 3.2 };
function rubbleRamp() {
  const k = kit();
  const r = rng(20);
  const { run, rise, width } = RAMP;
  const w = width / 2;
  const at = (z) => rise * (0.5 - z / run);
  // Bryła: grzbiet o lekko nierównym profilu, boki rozsypane szerzej u dołu.
  const rings = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const z = run / 2 - (i * run) / n;
    const y = Math.max(0, at(z));
    const spread = 0.5 * (1 - i / n) + 0.15;
    rings.push([
      [-w - spread, 0, z],
      [-w + 0.1, y - 0.03, z],
      [w - 0.1, y - 0.03, z],
      [w + spread, 0, z],
    ]);
  }
  // Kolejność punktów od −x do +x: normalne grzbietu w górę (odwrócone znikały w odcinaniu tylnych ścian).
  k.loft(RUBBLE, rings, false);
  k.loft(
    RUBBLE,
    rings.map((ring) => [...ring].reverse()),
    false,
  );
  // Czoło u góry: urwana płyta stropu.
  const tz = -run / 2;
  k.quad(
    BRICK,
    [-w - 0.15, 0, tz],
    [w + 0.15, 0, tz],
    [w - 0.1, rise - 0.03, tz],
    [-w + 0.1, rise - 0.03, tz],
  );
  // Gruz na grzbiecie: płaty betonu, cegły, pręty zbrojeniowe.
  for (let i = 0; i < 26; i++) {
    const z = run / 2 - 0.4 - r() * (run - 0.8);
    const x = (r() - 0.5) * (width - 0.6);
    const y = at(z);
    const s = 0.15 + r() * 0.35;
    k.box(
      r() < 0.6 ? RUBBLE : BRICK,
      x,
      y + s * 0.15,
      z,
      s * 1.6,
      s * 0.35,
      s,
      {
        ry: r() * 3,
        rx: -Math.atan2(rise, run) + (r() - 0.5) * 0.4,
        rz: (r() - 0.5) * 0.4,
      },
    );
  }
  for (let i = 0; i < 7; i++) {
    const z = run / 2 - 1 - r() * (run - 2);
    const side = r() < 0.5 ? -1 : 1;
    k.cyl(
      RUST,
      side * (w + 0.05),
      at(z) + 0.2,
      z,
      0.012,
      1.1,
      { rz: side * (0.6 + r() * 0.5), rx: r() - 0.5 },
      5,
    );
  }
  return k.finish();
}

/** Wyszczerbiony obrys dziury w ścianie szerokości `w` i wysokości `h` (grubość muru 0,4 m). */
function breach(w, h, seed) {
  return () => {
    const k = kit();
    const r = rng(seed);
    const t = 0.24;
    const chunk = (x, y, s) => {
      const m = r() < 0.55 ? BRICK : PLASTER;
      for (const zz of [-t, t])
        k.box(m, x, y, zz, s * (0.8 + r() * 0.8), s * (0.6 + r() * 0.6), 0.12, {
          rz: (r() - 0.5) * 0.6,
        });
    };
    for (let y = 0.15; y < h; y += 0.22) {
      chunk(-w / 2 + 0.04, y, 0.24);
      chunk(w / 2 - 0.04, y, 0.24);
    }
    for (let x = -w / 2; x <= w / 2; x += 0.22) chunk(x, h - 0.04, 0.26);
    // Lico otworu: cegła w przekroju muru.
    k.span(BRICK, -w / 2 - 0.02, -w / 2 + 0.02, 0, h, -0.2, 0.2);
    k.span(BRICK, w / 2 - 0.02, w / 2 + 0.02, 0, h, -0.2, 0.2);
    k.span(BRICK, -w / 2, w / 2, h - 0.02, h + 0.02, -0.2, 0.2);
    // Gruz u stóp po obu stronach.
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++)
        k.box(
          r() < 0.5 ? BRICK : RUBBLE,
          (r() - 0.5) * (w + 0.8),
          0.05,
          s * (0.35 + r() * 0.5),
          0.2 + r() * 0.2,
          0.1,
          0.15 + r() * 0.15,
          { ry: r() * 3 },
        );
    return k.finish();
  };
}

/** Postrzępiony brzeg dziury w stropie `w` × `d` (płyta 0,4 m): góra na y = 0. */
function holeRim(w, d, seed) {
  return () => {
    const k = kit();
    const r = rng(seed);
    const edge = (len, place) => {
      for (let a = -len / 2; a < len / 2; a += 0.3) {
        const s = 0.2 + r() * 0.25;
        place(a + 0.15, s, r);
      }
    };
    // Kawałki płyty zwisające nad otworem i pręty zbrojenia.
    edge(w, (a, s) => {
      for (const zs of [-1, 1]) {
        k.box(
          Math.round(a * 10) % 2 ? RUBBLE : BRICK,
          a,
          -0.1 - r() * 0.1,
          zs * (d / 2 - s / 3),
          0.3,
          0.3 + r() * 0.15,
          s,
          { rx: zs * (r() * 0.4) },
        );
        if (r() < 0.35)
          k.cyl(
            RUST,
            a,
            -0.15,
            zs * (d / 2 - 0.25),
            0.01,
            0.6,
            { rx: Math.PI / 2 - zs * 0.6 },
            4,
          );
      }
    });
    edge(d, (a, s) => {
      for (const xs of [-1, 1]) {
        k.box(
          Math.round(a * 10) % 2 ? RUBBLE : BRICK,
          xs * (w / 2 - s / 3),
          -0.1 - r() * 0.1,
          a,
          s,
          0.3 + r() * 0.15,
          0.3,
          { rz: -xs * (r() * 0.4) },
        );
        if (r() < 0.35)
          k.cyl(
            RUST,
            xs * (w / 2 - 0.25),
            -0.15,
            a,
            0.01,
            0.6,
            { rz: Math.PI / 2 + xs * 0.6 },
            4,
          );
      }
    });
    // Lico przekroju płyty.
    for (const zs of [-1, 1])
      k.span(
        BRICK,
        -w / 2,
        w / 2,
        -0.4,
        0,
        (zs * d) / 2 - 0.01,
        (zs * d) / 2 + 0.01,
      );
    for (const xs of [-1, 1])
      k.span(
        BRICK,
        (xs * w) / 2 - 0.01,
        (xs * w) / 2 + 0.01,
        -0.4,
        0,
        -d / 2,
        d / 2,
      );
    return k.finish();
  };
}

/** Kupa gruzu pod dziurą w stropie. */
function rubbleHeap(seed) {
  return () => {
    const k = kit();
    const r = rng(seed);
    // Pełny kopiec pod gruzem: nierówna kopuła, punkty pierścieni zgodnie z ruchem wskazówek (normalne na zewnątrz).
    const seg = 14;
    const lobes = Array.from({ length: seg }, () => 0.8 + r() * 0.35);
    const rings = [
      [1.5, 0],
      [1.25, 0.2],
      [0.9, 0.42],
      [0.45, 0.58],
      [0.08, 0.64],
    ].map(([rad, y]) =>
      lobes.map((l, i) => {
        const a = (-i / seg) * Math.PI * 2;
        return [
          Math.cos(a) * rad * l,
          y * (0.85 + l * 0.15),
          Math.sin(a) * rad * l,
        ];
      }),
    );
    k.loft(RUBBLE, rings, true);
    k.loft(
      RUBBLE,
      rings.map((ring) => [...ring].reverse()),
      true,
    );
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * 1.4;
      const s = 0.12 + r() * 0.3;
      const y = Math.max(0, 0.5 - d * 0.35);
      k.box(
        r() < 0.6 ? RUBBLE : BRICK,
        Math.cos(a) * d,
        y + s * 0.2,
        Math.sin(a) * d,
        s * 1.5,
        s * 0.5,
        s,
        {
          ry: r() * 3,
          rx: (r() - 0.5) * 0.5,
        },
      );
    }
    k.box(RUBBLE, 0.2, 0.25, -0.1, 1.6, 0.16, 1.2, { rz: 0.3, rx: 0.2 });
    for (let i = 0; i < 5; i++)
      k.cyl(
        RUST,
        (r() - 0.5) * 1.4,
        0.3,
        (r() - 0.5) * 1.4,
        0.01,
        1.2,
        { rz: r() * 2, rx: r() },
        4,
      );
    return k.finish();
  };
}

/** Rozsypany gruz do pokoi (zamiast ciemnego `ab_debris_pile`): 2,3 × 1,6 × 0,7 m, jasne płyty betonu i cegły. */
function debrisPile(seed) {
  return () => {
    const k = kit();
    const r = rng(seed);
    const seg = 12;
    const lobes = Array.from({ length: seg }, () => 0.85 + r() * 0.3);
    const rings = [
      [1, 0],
      [0.82, 0.16],
      [0.55, 0.3],
      [0.25, 0.38],
      [0.05, 0.4],
    ].map(([rad, y]) =>
      lobes.map((l, i) => {
        const a = (-i / seg) * Math.PI * 2;
        return [
          Math.cos(a) * rad * l * 1.1,
          y * (0.85 + l * 0.15),
          Math.sin(a) * rad * l * 0.7,
        ];
      }),
    );
    k.loft(RUBBLE, rings, true);
    k.loft(
      RUBBLE,
      rings.map((ring) => [...ring].reverse()),
      true,
    );
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r());
      const s = 0.14 + r() * 0.26;
      const y = Math.max(0, 0.34 - d * 0.28);
      const m = r();
      k.box(
        m < 0.45 ? RUBBLE : m < 0.8 ? BRICK : RUBBLE,
        Math.cos(a) * d * 1.05,
        y + s * 0.5,
        Math.sin(a) * d * 0.65,
        s * 1.5,
        s * 0.5,
        s,
        { ry: r() * 3, rx: (r() - 0.5) * 0.5 },
      );
    }
    k.box(RUBBLE, 0.15, 0.3, -0.05, 1.1, 0.1, 0.8, { rz: 0.25, rx: 0.15 });
    for (let i = 0; i < 4; i++)
      k.cyl(
        RUST,
        (r() - 0.5) * 1.6,
        0.3,
        (r() - 0.5) * 0.9,
        0.01,
        0.9,
        { rz: (0.9 + r() * 0.5) * (i % 2 ? -1 : 1), rx: r() - 0.5 },
        4,
      );
    return k.finish();
  };
}

/** Materac z kocem i poduszką: głowa w +Z, 0,9 × 1,95 m. */
function mattress(tone, seed) {
  return () => {
    const k = kit();
    const r = rng(seed);
    k.span(tone, -0.45, 0.45, 0, 0.14, -0.97, 0.97);
    k.box(tone, 0, 0.07, 0, 0.92, 0.12, 1.96);
    k.box(FABRIC, 0.05, 0.17, -0.2, 0.86, 0.07, 1.3, {
      ry: (r() - 0.5) * 0.3,
      rz: 0.04,
    });
    k.box(FABRIC, -0.25, 0.2, -0.75, 0.5, 0.1, 0.4, { ry: 0.4 });
    k.box('plaster', 0, 0.2, 0.72, 0.55, 0.1, 0.32, { ry: (r() - 0.5) * 0.3 });
    return k.finish();
  };
}

/** Butelki rozrzucone na podłodze. */
function bottles(seed, n = 9) {
  return () => {
    const k = kit();
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 0.9,
        z = (r() - 0.5) * 0.7;
      const m = r() < 0.5 ? 'pst_glass_green' : 'pst_glass_brown';
      if (r() < 0.45) {
        k.cyl(m, x, 0.12, z, 0.035, 0.24, {}, 8);
        k.cyl(m, x, 0.29, z, 0.013, 0.1, {}, 6);
      } else {
        const ry = r() * 3;
        k.cyl(m, x, 0.035, z, 0.035, 0.24, { rz: Math.PI / 2, ry }, 8);
      }
    }
    return k.finish();
  };
}

/** Piramida z butelek (niespodzianka). */
function bottlePyramid() {
  const k = kit();
  const d = 0.075;
  for (let row = 0; row < 5; row++) {
    const n = 5 - row;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = (i - (n - 1) / 2) * d,
          z = (j - (n - 1) / 2) * d,
          y = row * 0.33;
        const m =
          (i + j + row) % 3 === 0 ? 'pst_glass_brown' : 'pst_glass_green';
        k.cyl(m, x, y + 0.12, z, 0.034, 0.24, {}, 6);
        k.cyl(m, x, y + 0.28, z, 0.013, 0.08, {}, 4);
        k.span(
          WOOD,
          x - d / 2,
          x + d / 2,
          y + 0.32,
          y + 0.33,
          z - d / 2,
          z + d / 2,
        );
      }
  }
  return k.finish();
}

/** Zabite deskami okno na licu ściany zewnętrznej: 1,6 × 1,5 m, tył na z = 0. */
function boardedWindow(seed) {
  return () => {
    const k = kit();
    const r = rng(seed);
    k.span(DARK, -0.8, 0.8, 0, 1.5, 0, 0.02);
    k.span(GLASS, -0.7, 0.7, 0.1, 1.4, 0.02, 0.03);
    for (const [x0, x1, y0, y1] of [
      [-0.88, -0.78, -0.05, 1.55],
      [0.78, 0.88, -0.05, 1.55],
      [-0.88, 0.88, -0.1, 0],
      [-0.88, 0.88, 1.5, 1.6],
    ])
      k.span(PLASTER, x0, x1, y0, y1, 0, 0.08);
    // Parapet.
    k.span(CONC, -0.95, 0.95, -0.14, -0.06, 0, 0.22);
    for (let i = 0; i < 5; i++) {
      const y = 0.15 + i * 0.3 + (r() - 0.5) * 0.06;
      k.box(WOOD, (r() - 0.5) * 0.1, y, 0.07, 1.7 + r() * 0.2, 0.18, 0.025, {
        rz: (r() - 0.5) * 0.18,
      });
    }
    return k.finish();
  };
}

/** Stary żeliwny kaloryfer pod oknem. */
function radiator() {
  const k = kit();
  for (let i = 0; i < 12; i++)
    k.span(RUST, -0.6 + i * 0.1, -0.6 + i * 0.1 + 0.07, 0.1, 0.7, 0.02, 0.16);
  k.span(RUST, -0.62, 0.62, 0.62, 0.66, 0.06, 0.12);
  k.span(RUST, -0.62, 0.62, 0.14, 0.18, 0.06, 0.12);
  k.cyl(RUST, -0.68, 0.15, 0.09, 0.015, 0.3, { rz: Math.PI / 2 }, 6);
  return k.finish();
}

/** Muszla klozetowa; `duck`: gumowa kaczka na desce (niespodzianka). */
function toilet(duck) {
  return () => {
    const k = kit();
    k.cyl('plaster', 0, 0.2, 0.25, 0.17, 0.4, {}, 14, 0.13);
    k.cyl('plaster', 0, 0.41, 0.28, 0.2, 0.04, {}, 14);
    k.span('plaster', -0.2, 0.2, 0.4, 0.8, 0, 0.18);
    k.span(DARK, -0.2, 0.2, 0.8, 0.83, 0, 0.18);
    if (duck) {
      k.box('neon_amber', 0, 0.5, 0.28, 0.12, 0.09, 0.16);
      k.box('neon_amber', 0, 0.58, 0.34, 0.08, 0.08, 0.08);
      k.box('hivis', 0, 0.57, 0.4, 0.04, 0.02, 0.05);
    }
    return k.finish();
  };
}

/** Rozbita umywalka na wspornikach. */
function sink() {
  const k = kit();
  k.span('plaster', -0.3, 0.3, 0.72, 0.86, 0, 0.45);
  k.span('plaster', -0.3, -0.02, 0.62, 0.72, 0.02, 0.45);
  k.box('plaster', 0.18, 0.05, 0.55, 0.25, 0.1, 0.2, { ry: 0.7 });
  k.cyl(METAL, 0, 0.95, 0.06, 0.015, 0.2, {}, 6);
  k.cyl(RUST, 0.2, 0.35, 0.08, 0.02, 0.7, {}, 6);
  return k.finish();
}

/** Rozbebeszona kanapa ze sprężynami. */
function sofaWreck() {
  const k = kit();
  const r = rng(5);
  k.span(WOOD, -1.0, 1.0, 0.1, 0.4, -0.45, 0.45);
  k.span(FABRIC, -1.0, 1.0, 0.4, 0.95, -0.45, -0.2);
  for (const s of [-1, 1])
    k.span(
      FABRIC,
      s * 1.0 - 0.15,
      s * 1.0 + (s < 0 ? 0.15 : -0.0),
      0.35,
      0.68,
      -0.45,
      0.45,
    );
  k.span(FABRIC, -0.85, -0.05, 0.4, 0.52, -0.2, 0.42);
  for (let i = 0; i < 6; i++)
    k.cyl(
      METAL,
      0.2 + (i % 3) * 0.22,
      0.47,
      -0.1 + Math.floor(i / 3) * 0.25,
      0.06,
      0.12,
      {},
      6,
    );
  for (let i = 0; i < 4; i++)
    k.box(FABRIC, (r() - 0.5) * 1.6, 0.03, 0.6 + r() * 0.3, 0.2, 0.05, 0.15, {
      ry: r() * 3,
    });
  for (const x of [-0.9, 0.9])
    for (const z of [-0.38, 0.38])
      k.span(WOOD, x - 0.04, x + 0.04, 0, 0.1, z - 0.04, z + 0.04);
  return k.finish();
}

/** Przewrócony stół i połamane krzesło. */
function tableFlipped() {
  const k = kit();
  k.span(WOOD, -0.7, 0.7, 0, 0.8, -0.03, 0.03);
  for (const x of [-0.6, 0.6])
    for (const y of [0.1, 0.7])
      k.span(WOOD, x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0.03, 0.72);
  k.span(WOOD, -0.2, 0.2, 0, 0.04, 0.6, 1.0);
  k.box(WOOD, 0.4, 0.2, 0.9, 0.04, 0.45, 0.04, { rz: 1.1 });
  k.box(WOOD, -0.1, 0.3, 0.85, 0.04, 0.6, 0.04, { rx: 0.4 });
  return k.finish();
}

/** Skrzydło drzwi leżące płasko. */
function doorLeaf() {
  const k = kit();
  k.span(WOOD, -0.42, 0.42, 0, 0.04, -1.0, 1.0);
  k.span('pst_cardboard', -0.38, 0.38, 0.04, 0.05, -0.95, -0.1);
  k.span('pst_cardboard', -0.38, 0.38, 0.04, 0.05, 0.05, 0.95);
  k.cyl(METAL, 0.35, 0.07, 0.05, 0.015, 0.06, {}, 6);
  return k.finish();
}

/** Automat z grą: ekran tli się zielenią (niespodzianka). */
function arcade() {
  const k = kit();
  k.span(DARK, -0.38, 0.38, 0, 1.0, -0.35, 0.3);
  k.span(DARK, -0.38, 0.38, 1.0, 1.85, -0.35, 0.05);
  k.span(DARK, -0.38, 0.38, 1.6, 1.85, 0.05, 0.25);
  k.prism(
    DARK,
    [
      [-0.35, 1.0],
      [0.3, 1.0],
      [0.3, 1.1],
      [0.05, 1.1],
    ],
    -0.38,
    0.38,
  );
  k.box(GREEN, 0, 1.32, 0.09, 0.58, 0.44, 0.02, { rx: -0.15 });
  k.span(AMBER, -0.36, 0.36, 1.66, 1.82, 0.25, 0.26);
  k.cyl('hivis', -0.12, 1.15, 0.15, 0.025, 0.1, {}, 8);
  for (const x of [0.06, 0.14, 0.22])
    k.cyl('plastic', x, 1.13, 0.14, 0.02, 0.03, {}, 8);
  k.span(METAL, -0.08, 0.08, 0.55, 0.75, 0.3, 0.31);
  for (const s of [-1, 1])
    k.span(
      'neon_violet',
      s * 0.38 - 0.01,
      s * 0.38 + 0.01,
      0.05,
      1.8,
      -0.3,
      0.28,
    );
  return k.finish();
}

/** Krasnal ogrodowy w fioletowej czapce (niespodzianka). */
function gnome() {
  const k = kit();
  k.cyl('neon_blue', 0, 0.16, 0, 0.13, 0.32, {}, 10, 0.15);
  k.cyl('plaster', 0, 0.38, 0, 0.1, 0.14, {}, 10);
  k.cyl('neon_violet', 0, 0.55, -0.02, 0.0, 0.26, { rx: -0.2 }, 10, 0.11);
  k.cyl('plaster', 0, 0.3, 0.06, 0.08, 0.16, {}, 8, 0.02);
  k.box('fabric', 0, 0.39, 0.1, 0.04, 0.03, 0.04);
  k.cyl('wood', 0, 0.02, 0, 0.17, 0.04, {}, 10);
  return k.finish();
}

/** Tron z kartonów z koroną z kapsli (niespodzianka): przodem do +Z. */
function throne() {
  const k = kit();
  k.span('pst_cardboard', -0.55, 0.55, 0, 0.5, -0.4, 0.4);
  k.span('pst_cardboard', -0.55, 0.55, 0.5, 1.7, -0.4, -0.2);
  for (const s of [-1, 1])
    k.span(
      'pst_cardboard',
      s * 0.55 - (s > 0 ? 0.18 : 0),
      s * 0.55 + (s < 0 ? 0.18 : 0),
      0.5,
      0.85,
      -0.4,
      0.4,
    );
  k.span(FABRIC, -0.4, 0.4, 0.5, 0.58, -0.2, 0.36);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.box(
      AMBER,
      Math.cos(a) * 0.12,
      1.82,
      -0.3 + Math.sin(a) * 0.12,
      0.05,
      0.1,
      0.05,
      { ry: -a },
    );
  }
  k.cyl(AMBER, 0, 1.76, -0.3, 0.13, 0.03, {}, 12);
  return k.finish();
}

/** Telewizor kineskopowy na skrzynce; ekran śnieży bielą. */
function crtTv() {
  const k = kit();
  k.span('pst_cardboard', -0.35, 0.35, 0, 0.45, -0.3, 0.3);
  k.span(PLASTIC, -0.3, 0.3, 0.45, 0.95, -0.25, 0.22);
  k.span(PLASTIC, -0.2, 0.2, 0.5, 0.9, -0.45, -0.25);
  k.span(WHITE, -0.22, 0.18, 0.52, 0.86, 0.22, 0.23);
  k.cyl(METAL, 0.1, 1.15, -0.1, 0.006, 0.45, { rz: 0.5 }, 4);
  k.cyl(METAL, -0.1, 1.15, -0.1, 0.006, 0.45, { rz: -0.5 }, 4);
  return k.finish();
}

/** Goła żarówka na kablu: zaczep na y = 0 (strop), żarówka 1,2 m niżej. */
function bulb() {
  const k = kit();
  k.cyl(DARK, 0, -0.6, 0, 0.006, 1.2, {}, 4);
  k.cyl(DARK, 0, -1.22, 0, 0.022, 0.06, {}, 8);
  k.cyl(WHITE, 0, -1.3, 0, 0.04, 0.1, {}, 10, 0.03);
  return k.finish();
}

/** Ognisko w beczce z kratką i garnkiem. */
function canFire() {
  const k = kit();
  k.cyl(RUST, 0, 0.45, 0, 0.3, 0.9, {}, 14);
  k.cyl(DARK, 0, 0.9, 0, 0.29, 0.02, {}, 14);
  for (let i = 0; i < 6; i++)
    k.span(RUST, -0.32, 0.32, 0.91, 0.93, -0.25 + i * 0.1, -0.23 + i * 0.1);
  k.cyl(METAL, 0.05, 1.0, 0.02, 0.1, 0.13, {}, 10);
  for (let i = 0; i < 5; i++)
    k.box(
      AMBER,
      Math.cos(i * 1.3) * 0.18,
      0.4,
      Math.sin(i * 1.3) * 0.18,
      0.06,
      0.06,
      0.02,
      { ry: i },
    );
  return k.finish();
}

/** Kartonowe legowisko pod ścianą: rozłożone kartony i szmaty. */
function cardboardBed() {
  const k = kit();
  const r = rng(77);
  for (let i = 0; i < 4; i++)
    k.box(
      'pst_cardboard',
      (r() - 0.5) * 0.3,
      0.01 + i * 0.006,
      -0.6 + i * 0.45,
      0.85 + r() * 0.2,
      0.012,
      0.6,
      { ry: (r() - 0.5) * 0.3 },
    );
  k.box(FABRIC, 0.1, 0.06, 0.1, 0.7, 0.08, 0.9, { ry: 0.2 });
  k.box('pst_cardboard', -0.35, 0.25, -0.95, 0.7, 0.5, 0.45, { ry: 0.1 });
  return k.finish();
}

/** Graffiti nie ma modelu: to dekale. Szafka kuchenna bez drzwiczek. */
function cabinetWreck() {
  const k = kit();
  k.span(WOOD, -0.9, 0.9, 0, 0.88, -0.3, 0.28);
  k.span(DARK, -0.85, 0.85, 0.1, 0.8, 0.26, 0.29);
  k.span(CONC, -0.92, 0.92, 0.88, 0.92, -0.32, 0.32);
  k.box(WOOD, 0.4, 0.3, 0.55, 0.42, 0.6, 0.02, { rx: -1.2, ry: 0.3 });
  k.span(METAL, -0.6, -0.1, 0.92, 0.95, -0.25, 0.15);
  return k.finish();
}

export const BREACHES = [
  [2, 2.2],
  [3, 2.6],
];
export const HOLES = [
  [4.8, 7.6],
  [2.6, 3],
  [3.2, 3],
];
const sizeId = (a, b) =>
  `${String(a).replace('.', '_')}x${String(b).replace('.', '_')}`;
export const breachId = (w, h) => `pst_breach_${sizeId(w, h)}`;
export const holeId = (w, d) => `pst_hole_${sizeId(w, d)}`;

export const MODELS = {
  pst_flight: flight,
  pst_rubble_ramp: rubbleRamp,
  pst_rubble_heap: rubbleHeap(3),
  pst_rubble_heap_b: rubbleHeap(9),
  pst_debris_pile: debrisPile(5),
  pst_mattress: mattress('pst_mattress', 1),
  pst_mattress_b: mattress('pst_mattress', 2),
  pst_bottles: bottles(11),
  pst_bottles_b: bottles(12, 6),
  pst_bottle_pyramid: bottlePyramid,
  pst_window: boardedWindow(1),
  pst_window_b: boardedWindow(2),
  pst_radiator: radiator,
  pst_toilet: toilet(false),
  pst_toilet_duck: toilet(true),
  pst_sink: sink,
  pst_sofa: sofaWreck,
  pst_table_flipped: tableFlipped,
  pst_door_leaf: doorLeaf,
  pst_arcade: arcade,
  pst_gnome: gnome,
  pst_throne: throne,
  pst_crt: crtTv,
  pst_bulb: bulb,
  pst_can_fire: canFire,
  pst_cardboard_bed: cardboardBed,
  pst_cabinet: cabinetWreck,
  ...Object.fromEntries(
    BREACHES.map(([w, h], i) => [breachId(w, h), breach(w, h, 30 + i)]),
  ),
  ...Object.fromEntries(
    HOLES.map(([w, d], i) => [holeId(w, d), holeRim(w, d, 40 + i)]),
  ),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
