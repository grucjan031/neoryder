// Scenografia Klubu PULS (run15): wielka kula, łuk DJ-a, bar Orbita, tunel wejścia, szatnia, loże.
// node tools/arenas/run/_run15SetModels.mjs [model…] → public/assets/models/city/dc_*.glb
import { pathToFileURL } from 'node:url';
import {
  CatmullRomCurve3,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const METAL = 'metal',
  TRIM = 'trim',
  DARK = 'container_graphite',
  RUBBER = 'rubber',
  BRASS = 'vlt_brass',
  WALNUT = 'off_wood_slat_wall',
  STONE = 'res_nero_marble',
  LACQUER = 'dc_black_lacquer',
  VELVET = 'dc_velvet_upholstery',
  MIRROR = 'dc_mirror_tiles',
  GLASS = 'glass',
  AMBER = 'neon_amber',
  BLUE = 'neon_blue',
  GREEN = 'neon_green',
  VIOLET = 'neon_violet',
  WHITE = 'light_panel';

const tube = (k, id, points, r, seg = 14, sides = 6) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
      seg,
      r,
      sides,
    ),
  );
const lathe = (k, id, profile, x, y, z, seg = 10) =>
  k.add(
    id,
    new LatheGeometry(
      profile.map(([r, h]) => new Vector2(r, h)),
      seg,
    ),
    { x, y, z },
  );

/** Kula parkietu Ø 2,6 m: rdzeń i luźno ułożone lusterka; środek w (0, 0, 0). */
function giantBall() {
  const k = kit();
  const R = 1.24;
  k.add(DARK, new SphereGeometry(R, 32, 20));
  const rows = 17;
  for (let j = 1; j < rows; j++) {
    const v = (j / rows) * Math.PI;
    const n = Math.max(5, Math.round(38 * Math.sin(v)));
    for (let i = 0; i < n; i++) {
      const u = ((i + (j % 2) * 0.5) / n) * Math.PI * 2;
      const h = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1;
      const id =
        h > 0.93
          ? WHITE
          : h > 0.88
            ? VIOLET
            : h > 0.84
              ? BLUE
              : h > 0.45
                ? TRIM
                : MIRROR;
      const s = 0.196;
      k.box(id, 0, 0, R + 0.03, s, s, 0.03, { rx: 0 });
      const g = k.parts.get(id).at(-1);
      g.rotateX(v - Q);
      g.rotateY(u);
    }
  }
  k.cyl(METAL, 0, 1.3, 0, 0.26, 0.14, {}, 16);
  k.add(TRIM, new TorusGeometry(0.14, 0.035, 8, 18), { y: 1.42 });
  return k.finish();
}

/** Łuk za DJ-em: pięć stopniowanych pierścieni i słupki korektora; 11 × 6,6 m, lico +Z. */
function djArch() {
  const k = kit();
  const cy = 2.1;
  const ring = (id, r0, r1, z0, z1) => {
    const a0 = Math.asin(Math.max(-1, -cy / r1));
    const shape = new Shape();
    const n = 44;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((Math.PI - 2 * a0) * i) / n;
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r1, cy + Math.sin(a) * r1);
    }
    for (let i = n; i >= 0; i--) {
      const a = a0 + ((Math.PI - 2 * a0) * i) / n;
      shape.lineTo(Math.cos(a) * r0, Math.max(0, cy + Math.sin(a) * r0));
    }
    const pts = shape.getPoints().map((p) => [p.x, p.y]);
    k.prism(id, pts, z0, z1);
  };
  const steps = [
    [4.55, 5.05, 0.75, VIOLET],
    [3.9, 4.4, 0.58, BLUE],
    [3.25, 3.75, 0.41, VIOLET],
    [2.6, 3.1, 0.24, AMBER],
  ];
  for (const [r0, r1, z, glow] of steps) {
    ring(LACQUER, r0, r1, 0, z);
    ring(glow, r1 + 0.02, r1 + 0.09, 0.02, z - 0.06);
    ring(TRIM, r1 - 0.05, r1, z, z + 0.02);
  }
  // Słupki korektora między pierścieniami a tarczą.
  k.span(DARK, -2.55, 2.55, 0, 4.4, 0, 0.06);
  for (let i = 0; i < 25; i++) {
    const x = -2.4 + i * 0.2;
    const top = Math.sqrt(Math.max(0.05, 2.5 * 2.5 - x * x));
    const a =
      top *
      (0.25 + 0.65 * Math.abs(Math.sin(i * 0.9 + 0.7) * Math.cos(i * 0.37)));
    k.span(
      i % 6 === 3 ? AMBER : i % 2 ? VIOLET : BLUE,
      x - 0.055,
      x + 0.055,
      cy - Math.min(a, cy - 0.05),
      cy + a,
      0.06,
      0.1,
    );
  }
  return k.finish();
}

/** Front konsoli DJ-a: łamane lustrzane płyty z podświetlonymi szczelinami; 3,6 × 1,15 m. */
function djFront() {
  const k = kit();
  const xs = [-1.8, -1.25, -0.6, 0, 0.6, 1.25, 1.8];
  const top = [0.02, 0.3, 0.12, 0.42, 0.12, 0.3, 0.02];
  const low = [0.1, 0.05, 0.3, 0.12, 0.3, 0.05, 0.1];
  for (let i = 0; i < 6; i++) {
    const [a, b] = [xs[i] + 0.02, xs[i + 1] - 0.02];
    const A = [a, 0.04, low[i]],
      B = [b, 0.04, low[i + 1]],
      C = [b, 1.13, top[i + 1]],
      D = [a, 1.13, top[i]];
    const m = [(a + b) / 2, 0.58, 0.46];
    const tri = (id, p, q, r) => k.quad(id, p, q, r, r);
    tri(i % 2 ? LACQUER : MIRROR, D, C, m);
    tri(VELVET, C, B, m);
    tri(i % 2 ? MIRROR : LACQUER, B, A, m);
    tri(METAL, A, D, m);
    tube(k, i % 2 ? VIOLET : AMBER, [D, m, B], 0.012, 8, 5);
  }
  k.span(LACQUER, -1.82, 1.82, 1.12, 1.17, -0.02, 0.5);
  k.span(VIOLET, -1.8, 1.8, 1.09, 1.12, 0.44, 0.47);
  k.span(DARK, -1.8, 1.8, 0, 0.05, 0, 0.42);
  return k.finish();
}

/** Wisząca kolumna liniowa: siedem modułów w łuku, zaczep w (0, 0, 0), głośniki w +Z. */
function lineArray() {
  const k = kit();
  k.span(METAL, -0.5, 0.5, -0.12, 0, -0.25, 0.25);
  for (const x of [-0.42, 0.42]) k.cyl(TRIM, x, 0.5, 0, 0.015, 1.1, {}, 6);
  let y = -0.16,
    z = 0;
  for (let i = 0; i < 7; i++) {
    const tilt = 0.03 + i * 0.055;
    y -= 0.19;
    const at = { x: 0, y, z: z - i * i * 0.012, rx: tilt };
    k.box(RUBBER, 0, y, at.z, 1.1, 0.35, 0.56, { rx: tilt });
    const f = at.z + 0.285 * Math.cos(tilt);
    const fy = y - 0.285 * Math.sin(tilt);
    k.box(METAL, 0, fy, f, 0.34, 0.3, 0.02, { rx: tilt });
    for (const x of [-0.36, 0.36])
      k.cyl(DARK, x, fy, f, 0.13, 0.03, { rx: Q + tilt }, 16);
    for (const x of [-0.56, 0.56])
      k.box(TRIM, x, y, at.z, 0.02, 0.24, 0.4, { rx: tilt });
    k.box(i === 0 ? AMBER : TRIM, 0.45, fy + 0.13, f + 0.01, 0.08, 0.015, 0.01);
    y -= 0.19;
  }
  return k.finish();
}

const BOTTLES = [
  // Sylwetki: whisky, wino, gin, likier, szejker, karafka.
  {
    p: [
      [0, 0],
      [0.05, 0],
      [0.05, 0.17],
      [0.018, 0.21],
      [0.018, 0.27],
      [0.024, 0.27],
      [0.024, 0.3],
      [0, 0.3],
    ],
    c: [AMBER, WALNUT],
  },
  {
    p: [
      [0, 0],
      [0.038, 0],
      [0.04, 0.2],
      [0.014, 0.27],
      [0.014, 0.35],
      [0, 0.35],
    ],
    c: [GREEN, DARK],
  },
  {
    p: [
      [0, 0],
      [0.055, 0],
      [0.055, 0.13],
      [0.02, 0.16],
      [0.02, 0.22],
      [0.03, 0.22],
      [0.03, 0.25],
      [0, 0.25],
    ],
    c: [BLUE, GLASS],
  },
  {
    p: [
      [0, 0],
      [0.03, 0],
      [0.056, 0.07],
      [0.03, 0.17],
      [0.016, 0.28],
      [0, 0.28],
    ],
    c: [VIOLET, VELVET],
  },
  {
    p: [
      [0, 0],
      [0.034, 0],
      [0.045, 0.16],
      [0.03, 0.2],
      [0.02, 0.24],
      [0, 0.24],
    ],
    c: [TRIM, BRASS],
  },
];
function bottle(k, i, x, y, z, s = 1) {
  const { p, c } = BOTTLES[i % BOTTLES.length];
  const labelRadius = (Math.max(p[1][0], p[2][0]) * 1.15 + 0.002) * s;
  // Szkło w połowie butelek świeci, reszta jest matowa: półka nie wygląda jak rząd kredek.
  const id = c[Math.floor(i / BOTTLES.length) % 2];
  lathe(
    k,
    id,
    p.map(([r, h]) => [r * s * 1.15, h * s]),
    x,
    y,
    z,
    9,
  );
  lathe(
    k,
    i % 3 ? WHITE : TRIM,
    [
      [labelRadius, 0.06 * s],
      [labelRadius, 0.11 * s],
    ],
    x,
    y,
    z,
    9,
  );
}

/** Ściana barowa 4 × 3,3 × 0,5: łukowa wnęka, trzy półki, szafki; lico +Z. */
function backBar() {
  const k = kit();
  k.span(LACQUER, -2, 2, 0, 3.3, -0.25, -0.2);
  for (const s of [-1, 1]) {
    k.span(WALNUT, s > 0 ? 1.72 : -2, s > 0 ? 2 : -1.72, 0, 3.3, -0.2, 0.16);
    k.span(BRASS, s * 1.72 - 0.015, s * 1.72 + 0.015, 0.95, 2.6, 0.15, 0.18);
  }
  // Nadproże wycięte łukiem.
  const arch = [
    [-1.72, 3.3],
    [-1.72, 2.45],
  ];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI - (Math.PI * i) / 18;
    arch.push([Math.cos(a) * 1.7, 2.45 + Math.sin(a) * 0.55]);
  }
  arch.push([1.72, 2.45], [1.72, 3.3]);
  k.prism(WALNUT, arch, -0.2, 0.16);
  tube(
    k,
    AMBER,
    Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI - (Math.PI * i) / 12;
      return [Math.cos(a) * 1.68, 2.45 + Math.sin(a) * 0.53, 0.17];
    }),
    0.018,
    26,
    5,
  );
  // Szafki i blat roboczy.
  k.span(LACQUER, -1.98, 1.98, 0.06, 0.88, -0.2, 0.22);
  k.span(DARK, -1.94, 1.94, 0, 0.06, -0.2, 0.16);
  k.span(STONE, -2, 2, 0.88, 0.93, -0.2, 0.26);
  for (let i = 0; i < 6; i++) {
    const x0 = -1.95 + i * 0.65;
    k.span(i % 2 ? WALNUT : DARK, x0 + 0.02, x0 + 0.63, 0.1, 0.84, 0.22, 0.235);
    k.span(BRASS, x0 + 0.25, x0 + 0.4, 0.74, 0.76, 0.235, 0.26);
  }
  // Szklane półki z podświetloną krawędzią.
  for (const [row, y] of [1.36, 1.84, 2.32].entries()) {
    const w = 1.68;
    k.span(TRIM, -w, w, y - 0.025, y, -0.2, 0.12);
    k.span(row === 1 ? BLUE : AMBER, -w, w, y - 0.045, y - 0.025, -0.19, -0.16);
    for (let b = 0; b < 17; b++) {
      const h = Math.abs(Math.sin(b * 12.9 + row * 78.2) * 43758.5) % 1;
      if (h < 0.08) continue;
      bottle(
        k,
        Math.floor(h * 97),
        -1.55 + b * 0.194 + (h - 0.5) * 0.03,
        y,
        -0.05 + (b % 2) * 0.07,
        0.95 + h * 0.25,
      );
    }
  }
  // Na blacie: szejkery, ekspres i stos szkła.
  for (let i = 0; i < 5; i++)
    bottle(k, 4 + i * 3, -1.4 + i * 0.16, 0.93, 0.02, 1);
  k.span(METAL, 0.45, 1.15, 0.93, 1.26, -0.15, 0.18);
  k.span(TRIM, 0.5, 1.1, 1.02, 1.06, 0.18, 0.22);
  for (const x of [0.65, 0.95]) k.cyl(DARK, x, 1.12, 0.22, 0.035, 0.12, {}, 10);
  k.span(AMBER, 0.52, 0.6, 1.19, 1.21, 0.18, 0.19);
  return k.finish();
}

/** Lampa Orbity: planeta w dwóch pochylonych pierścieniach; środek w (0, 0, 0), linka do +5,6 m. */
function orbitLamp() {
  const k = kit();
  k.add(WHITE, new SphereGeometry(0.3, 20, 14));
  k.add(BRASS, new TorusGeometry(0.31, 0.02, 6, 28), { rx: Q });
  k.add(BLUE, new TorusGeometry(0.72, 0.022, 6, 44), { rx: Q - 0.38, rz: 0.2 });
  k.add(BRASS, new TorusGeometry(0.62, 0.03, 6, 44), { rx: Q - 0.38, rz: 0.2 });
  k.add(VIOLET, new TorusGeometry(0.92, 0.014, 6, 48), {
    rx: Q + 0.3,
    rz: -0.35,
  });
  for (const [a, r, id] of [
    [0.6, 0.72, AMBER],
    [3.4, 0.92, TRIM],
  ]) {
    k.add(id, new SphereGeometry(0.07, 10, 8), {
      x: Math.cos(a) * r,
      y: r === 0.72 ? Math.sin(a) * 0.28 : -0.2,
      z: Math.sin(a) * r * 0.9,
    });
  }
  k.cyl(BRASS, 0, 0.36, 0, 0.07, 0.14, {}, 12);
  k.cyl(DARK, 0, 3, 0, 0.014, 5.2, {}, 6);
  return k.finish();
}

/** Zestaw na ladę: wieża piwna, taca z drinkami, miska cytryn, butelki; 1,5 × 0,45 m. */
function barClutter() {
  const k = kit();
  tube(
    k,
    BRASS,
    [
      [-0.55, 0, 0],
      [-0.55, 0.3, 0],
      [-0.3, 0.42, 0],
      [-0.05, 0.3, 0],
      [-0.05, 0, 0],
    ],
    0.035,
    24,
    10,
  );
  for (const x of [-0.45, -0.3, -0.15]) {
    k.cyl(TRIM, x, 0.36, 0.07, 0.014, 0.12, { rx: Q }, 8);
    k.span(LACQUER, x - 0.02, x + 0.02, 0.4, 0.55, 0.03, 0.07);
  }
  k.span(METAL, -0.6, 0, 0, 0.02, -0.05, 0.2);
  k.cyl(TRIM, 0.35, 0.012, 0.02, 0.2, 0.024, {}, 22);
  const glass = [
    [0.012, 0],
    [0.032, 0],
    [0.006, 0.02],
    [0.006, 0.09],
    [0.055, 0.17],
    [0.05, 0.17],
    [0.004, 0.1],
  ];
  for (const [x, z, id] of [
    [0.27, 0.05, AMBER],
    [0.42, 0.08, VIOLET],
    [0.36, -0.08, GREEN],
  ]) {
    lathe(k, TRIM, glass, x, 0.024, z, 12);
    lathe(
      k,
      id,
      [
        [0, 0.1],
        [0.04, 0.148],
        [0, 0.149],
      ],
      x,
      0.024,
      z,
      12,
    );
  }
  bottle(k, 0, 0.66, 0, -0.08, 1.05);
  bottle(k, 2, 0.75, 0, 0.06, 1.05);
  bottle(k, 9, 0.12, 0, -0.12, 1);
  return k.finish();
}

/** Żebro tunelu wejścia: sześciokątna rama 6 × 3,95 m z neonem od środka. */
function portalRib() {
  const k = kit();
  const outer = [
    [-3, 0],
    [3, 0],
    [3.25, 1.9],
    [2.2, 3.95],
    [-2.2, 3.95],
    [-3.25, 1.9],
  ];
  const inner = [
    [-2.7, 0],
    [2.7, 0],
    [2.93, 1.9],
    [2.0, 3.65],
    [-2.0, 3.65],
    [-2.93, 1.9],
  ];
  // Bez progu na podłodze: obrys od prawej stopy przez strop do lewej.
  const band = (id, a, b, z0, z1) => {
    for (const i of [1, 2, 3, 4]) {
      const j = i + 1;
      k.prism(id, [a[i], a[j % 6], b[j % 6], b[i]], z0, z1);
    }
    k.prism(id, [a[5], a[0], b[0], b[5]], z0, z1);
  };
  band(LACQUER, outer, inner, -0.16, 0.16);
  const lerp = (t) =>
    inner.map((p, i) => [
      p[0] + (outer[i][0] - p[0]) * t,
      p[1] + (outer[i][1] - p[1]) * t,
    ]);
  band(VIOLET, lerp(0.02), lerp(-0.1), -0.03, 0.03);
  for (const s of [-1, 1]) {
    band(
      TRIM,
      lerp(0.95),
      lerp(0.85),
      s > 0 ? 0.16 : -0.18,
      s > 0 ? 0.18 : -0.16,
    );
    band(
      AMBER,
      lerp(0.45),
      lerp(0.38),
      s > 0 ? 0.16 : -0.17,
      s > 0 ? 0.17 : -0.16,
    );
  }
  return k.finish();
}

/** Relief „fala dźwiękowa” 4 × 2,6 m: pionowe lamele i podświetlone szczeliny; lico +Z. */
function soundWave() {
  const k = kit();
  k.span(LACQUER, -2, 2, 0, 2.6, 0, 0.04);
  k.span(VIOLET, -1.96, 1.96, 1.28, 1.32, 0.04, 0.05);
  for (let i = 0; i < 32; i++) {
    const x = -1.92 + i * 0.124;
    const a =
      0.12 +
      1.08 * Math.abs(Math.sin(i * 0.41) * (0.55 + 0.45 * Math.cos(i * 1.7)));
    const d = 0.1 + 0.1 * Math.abs(Math.cos(i * 0.41));
    k.span(
      i % 4 === 1 ? BRASS : WALNUT,
      x - 0.036,
      x + 0.036,
      1.3 - a,
      1.3 + a,
      0.04,
      d,
    );
    if (i % 4 === 3)
      k.span(
        i % 8 === 3 ? BLUE : VIOLET,
        x + 0.044,
        x + 0.066,
        1.3 - a * 0.8,
        1.3 + a * 0.8,
        0.04,
        0.07,
      );
  }
  k.span(TRIM, -2, 2, 0, 0.03, 0.04, 0.08);
  k.span(TRIM, -2, 2, 2.57, 2.6, 0.04, 0.08);
  return k.finish();
}

/** Płaszcz na wieszaku; ramiona wzdłuż Z, środek w x. */
function coat(k, id, x, top, len, w, open) {
  const ring = (y, a, b) =>
    Array.from({ length: 10 }, (_, i) => {
      const t = (i / 10) * Math.PI * 2;
      return [x + Math.cos(t) * a, y, Math.sin(t) * b];
    });
  k.loft(id, [
    ring(top, 0.025, 0.05),
    ring(top - 0.05, 0.05, w * 0.72),
    ring(top - 0.14, 0.075, w),
    ring(top - len * 0.5, 0.07, w * 0.86),
    ring(top - len, 0.085 + open * 0.02, w * 1.08),
    ring(top - len, 0.01, 0.01),
  ]);
  for (const s of [-1, 1])
    tube(
      k,
      id,
      [
        [x, top - 0.1, s * w * 0.85],
        [x + 0.01, top - len * 0.38, s * (w + 0.05)],
        [x + 0.02, top - len * 0.68, s * w * 1.02],
      ],
      0.05,
      8,
      7,
    );
  tube(
    k,
    TRIM,
    [
      [x, top - 0.01, 0],
      [x, top + 0.06, 0],
      [x, top + 0.1, 0.025],
    ],
    0.006,
    6,
    4,
  );
}

/** Szatnia: podwójny regał 3 m z płaszczami, półką na kaski i numerkami; lico +Z. */
function cloakRack() {
  const k = kit();
  k.span(WALNUT, -1.6, 1.6, 0.1, 2.5, -0.34, -0.3);
  for (const x of [-1.6, 0, 1.6])
    k.span(LACQUER, x - 0.03, x + 0.03, 0, 2.5, -0.32, 0.26);
  k.span(LACQUER, -1.6, 1.6, 0, 0.1, -0.32, 0.26);
  k.span(LACQUER, -1.6, 1.6, 2.02, 2.07, -0.32, 0.26);
  k.span(LACQUER, -1.6, 1.6, 2.46, 2.5, -0.32, 0.26);
  k.cyl(BRASS, 0, 1.86, 0, 0.018, 3.14, { rz: Q }, 10);
  k.span(AMBER, -1.55, 1.55, 2.0, 2.02, 0.2, 0.22);
  const cloth = [
    'fabric',
    VELVET,
    'plastic',
    'paint',
    LACQUER,
    'fabric',
    'hivis',
    VELVET,
  ];
  for (let i = 0; i < 16; i++) {
    const x = (i < 8 ? -1.44 : 0.14) + (i % 8) * 0.185;
    if (i === 5 || i === 12) {
      k.span(BRASS, x - 0.02, x + 0.02, 1.68, 1.78, 0.02, 0.03);
      continue;
    }
    coat(
      k,
      cloth[(i * 5) % 8],
      x,
      1.76,
      0.95 + ((i * 7) % 4) * 0.13,
      0.19 + ((i * 3) % 3) * 0.015,
      i % 3,
    );
    if (i % 2) k.span(WHITE, x - 0.02, x + 0.02, 1.5, 1.56, 0.215, 0.225);
  }
  for (const [x, id] of [
    [-1.2, 'plastic'],
    [-0.7, AMBER],
    [0.4, LACQUER],
    [1.15, 'hivis'],
  ]) {
    k.add(id === AMBER ? 'machine' : id, new SphereGeometry(0.15, 14, 9), {
      x,
      y: 2.2,
      z: 0,
    });
    k.span(DARK, x - 0.11, x + 0.11, 2.15, 2.23, 0.07, 0.155);
  }
  return k.finish();
}

/** Żyrandol loży: dziewięć szklanych rur na mosiężnej tarczy; zaczep u góry. */
function vipLamp() {
  const k = kit();
  k.cyl(DARK, 0, -0.03, 0, 0.42, 0.06, {}, 28);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = i ? 0.14 + i * 0.03 : 0;
    const len = 0.28 + ((i * 5) % 4) * 0.1;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    k.cyl(DARK, x, -0.06 - len / 4, z, 0.006, len / 2, {}, 5);
    k.cyl(BRASS, x, -0.06 - len / 2, z, 0.035, 0.06, {}, 10);
    k.cyl(
      i % 3 === 1 ? AMBER : WHITE,
      x,
      -0.08 - len * 0.5 - 0.15,
      z,
      0.055,
      0.28,
      {},
      10,
    );
  }
  return k.finish();
}

/** Szampan na stolik: kubełek z lodem, kieliszki i popielniczka; 0,8 × 0,4 m. */
function champagne() {
  const k = kit();
  lathe(
    k,
    TRIM,
    [
      [0, 0],
      [0.09, 0],
      [0.13, 0.22],
      [0.14, 0.22],
      [0.14, 0.235],
      [0.115, 0.235],
      [0.08, 0.02],
    ],
    0,
    0,
    0,
    18,
  );
  for (let i = 0; i < 9; i++)
    k.box(
      WHITE,
      Math.cos(i * 2.1) * 0.07,
      0.21 + (i % 3) * 0.012,
      Math.sin(i * 2.1) * 0.07,
      0.04,
      0.04,
      0.04,
      { ry: i, rx: i * 0.7 },
    );
  lathe(
    k,
    'paint',
    [
      [0, 0.06],
      [0.045, 0.06],
      [0.047, 0.24],
      [0.016, 0.33],
      [0.016, 0.42],
      [0, 0.42],
    ],
    0.02,
    0,
    0.02,
    12,
  );
  k.cyl(BRASS, 0.02, 0.4, 0.02, 0.019, 0.08, {}, 10);
  for (const [x, z] of [
    [-0.3, 0.08],
    [-0.24, -0.1],
    [0.29, 0.1],
    [0.34, -0.07],
  ]) {
    lathe(
      k,
      TRIM,
      [
        [0.004, 0],
        [0.035, 0.002],
        [0.005, 0.014],
        [0.005, 0.1],
        [0.024, 0.14],
        [0.02, 0.23],
        [0.017, 0.23],
      ],
      x,
      0,
      z,
      10,
    );
    lathe(
      k,
      AMBER,
      [
        [0, 0.12],
        [0.019, 0.145],
        [0.017, 0.195],
        [0, 0.196],
      ],
      x,
      0,
      z,
      8,
    );
  }
  return k.finish();
}

/** Akwarium loży 3,2 × 1,75 × 0,5 m: podświetlone tło, rośliny i ławica; lico +Z. */
function aquarium() {
  const k = kit();
  k.span(LACQUER, -1.6, 1.6, 0, 0.6, -0.25, 0.25);
  k.span(BRASS, -1.6, 1.6, 0.6, 0.63, -0.25, 0.26);
  k.span(LACQUER, -1.6, 1.6, 1.62, 1.75, -0.25, 0.25);
  k.span(WHITE, -1.5, 1.5, 1.6, 1.62, -0.1, 0.1);
  for (const x of [-1.6, 1.56])
    k.span(LACQUER, x, x + 0.04, 0.6, 1.65, -0.25, 0.25);
  k.span('dc_aqua', -1.56, 1.56, 0.63, 1.62, -0.24, -0.22);
  k.span('plaster', -1.56, 1.56, 0.63, 0.69, -0.22, 0.2);
  for (let i = 0; i < 9; i++) {
    const x = -1.35 + i * 0.33 + (i % 2) * 0.06;
    const h = 0.25 + ((i * 7) % 5) * 0.11;
    tube(
      k,
      i % 3 ? 'paint' : GREEN,
      [
        [x, 0.68, -0.1],
        [x + 0.05, 0.68 + h * 0.5, -0.08],
        [x - 0.03, 0.68 + h, -0.12],
      ],
      0.022,
      8,
      5,
    );
    if (i % 3 === 0)
      k.add('concrete', new SphereGeometry(0.1 + (i % 2) * 0.05, 7, 5), {
        x: x + 0.15,
        y: 0.72,
        z: 0.02,
      });
  }
  for (let i = 0; i < 11; i++) {
    const x = -1.3 + ((i * 0.77) % 2.6),
      y = 0.95 + ((i * 0.37) % 0.55),
      d = i % 3 ? 1 : -1,
      s = 0.8 + (i % 3) * 0.25;
    const id = i % 4 === 1 ? WHITE : AMBER;
    const z = -0.08 + (i % 4) * 0.06;
    k.loft(
      id,
      [-0.08, -0.03, 0.03, 0.075, 0.085].map((t, j) => {
        const r = [0.004, 0.034, 0.04, 0.018, 0.003][j] * s;
        return Array.from({ length: 6 }, (_, q) => {
          const a = (q / 6) * Math.PI * 2 * d;
          return [
            x + t * s * d,
            y + Math.cos(a) * r,
            z + Math.sin(a) * r * 0.45,
          ];
        });
      }),
    );
    k.box(id, x - 0.1 * s * d, y, z, 0.05 * s, 0.07 * s, 0.006);
  }
  return k.finish();
}

/** Rama podestu go-go: cztery rury, pierścień światła i poręcz; 1,8 × 1,8 × 2,9 m. */
function goFrame() {
  const k = kit();
  for (const [x, z] of [
    [-0.82, -0.82],
    [0.82, -0.82],
    [-0.82, 0.82],
    [0.82, 0.82],
  ]) {
    k.cyl(TRIM, x, 1.4, z, 0.028, 2.8, {}, 10);
    k.cyl(METAL, x, 0.03, z, 0.08, 0.06, {}, 12);
  }
  k.add(LACQUER, new TorusGeometry(1.12, 0.07, 8, 40), { rx: Q, y: 2.82 });
  k.add(BLUE, new TorusGeometry(1.03, 0.02, 6, 40), { rx: Q, y: 2.8 });
  for (const a of [0, Q])
    k.box(METAL, 0, 2.86, 0, 2.2, 0.05, 0.05, { ry: a + Math.PI / 4 });
  return k.finish();
}

/** Skrzynia transportowa na kółkach 2,4 × 1,2 × 0,9 m. */
function flightCase() {
  const k = kit();
  for (const [x0, x1, id] of [
    [-1.2, -0.02, 'plastic'],
    [0.02, 1.2, LACQUER],
  ]) {
    k.span(id, x0 + 0.02, x1 - 0.02, 0.16, 1.18, -0.43, 0.43);
    for (const y of [0.16, 0.8, 1.18])
      for (const z of [-0.44, 0.44])
        k.span(TRIM, x0, x1, y - 0.025, y + 0.025, z - 0.015, z + 0.015);
    for (const x of [x0 + 0.02, x1 - 0.02])
      for (const z of [-0.44, 0.44])
        k.span(TRIM, x - 0.025, x + 0.025, 0.14, 1.2, z - 0.015, z + 0.015);
    for (const x of [x0 + 0.02, x1 - 0.02])
      for (const y of [0.16, 1.18])
        for (const z of [-0.43, 0.43]) k.box(METAL, x, y, z, 0.09, 0.09, 0.09);
    const c = (x0 + x1) / 2;
    for (const z of [-0.445, 0.445]) {
      k.span(METAL, c - 0.14, c + 0.14, 0.9, 1.05, z - 0.012, z + 0.012);
      k.span(DARK, c - 0.09, c + 0.09, 0.96, 0.99, z - 0.03, z + 0.03);
      k.span(METAL, c + 0.3, c + 0.4, 0.74, 0.88, z - 0.015, z + 0.015);
    }
    k.span(AMBER, c - 0.4, c - 0.22, 0.5, 0.56, 0.43, 0.437);
    for (const dx of [-0.42, 0.42])
      for (const z of [-0.3, 0.3])
        k.cyl(RUBBER, c + dx, 0.07, z, 0.07, 0.05, { rz: Q }, 12);
  }
  tube(
    k,
    RUBBER,
    [
      [-0.9, 1.2, -0.1],
      [-0.5, 1.23, 0.2],
      [-0.2, 1.21, -0.15],
      [-0.6, 1.23, -0.25],
      [-0.95, 1.22, 0.1],
    ],
    0.022,
    24,
    6,
  );
  return k.finish();
}

/** Działo CO₂: butla na wózku i dysza skierowana na parkiet (+Z). */
function co2Cannon() {
  const k = kit();
  k.span(METAL, -0.24, 0.24, 0.05, 0.1, -0.24, 0.24);
  for (const x of [-0.2, 0.2])
    k.cyl(RUBBER, x, 0.06, -0.2, 0.06, 0.04, { rz: Q }, 12);
  lathe(
    k,
    'machine',
    [
      [0, 0.1],
      [0.12, 0.1],
      [0.13, 0.14],
      [0.13, 0.66],
      [0.07, 0.78],
      [0.04, 0.8],
      [0, 0.8],
    ],
    0,
    0,
    -0.08,
    16,
  );
  k.cyl(BLUE, 0, 0.5, -0.08, 0.133, 0.05, {}, 16);
  k.cyl(BRASS, 0, 0.84, -0.08, 0.035, 0.1, {}, 10);
  tube(
    k,
    RUBBER,
    [
      [0.03, 0.86, -0.08],
      [0.2, 0.9, 0.02],
      [0.14, 0.72, 0.16],
      [0, 0.72, 0.14],
    ],
    0.02,
    14,
    6,
  );
  k.cyl(TRIM, 0, 0.8, 0.22, 0.05, 0.3, { rx: 1.0 }, 12, 0.09);
  k.cyl(DARK, 0, 0.88, 0.34, 0.075, 0.04, { rx: 1.0 }, 12, 0.095);
  k.span(METAL, -0.03, 0.03, 0.1, 0.75, 0.08, 0.13);
  return k.finish();
}

/** Lustro toaletowe 3,4 × 1,2 m z oprawą żarówkową; lico +Z. */
function mirrorRow() {
  const k = kit();
  k.span(LACQUER, -1.7, 1.7, 0, 1.2, 0, 0.05);
  for (let i = 0; i < 3; i++) {
    const x0 = -1.62 + i * 1.09;
    k.span(MIRROR, x0, x0 + 1.05, 0.08, 1.12, 0.05, 0.06);
    k.quad(
      TRIM,
      [x0 + 0.2, 1.1, 0.063],
      [x0 + 0.42, 1.1, 0.063],
      [x0 + 0.2, 0.1, 0.063],
      [x0 - 0.02 + 0.03, 0.1, 0.063],
    );
  }
  for (let i = 0; i < 4; i++)
    for (const y of [0.25, 0.6, 0.95])
      k.add(WHITE, new SphereGeometry(0.035, 8, 6), {
        x: -1.64 + i * 1.093,
        y,
        z: 0.08,
      });
  return k.finish();
}

export const MODELS = {
  dc_giant_ball: giantBall,
  dc_dj_arch: djArch,
  dc_dj_front: djFront,
  dc_line_array: lineArray,
  dc_back_bar: backBar,
  dc_orbit_lamp: orbitLamp,
  dc_bar_clutter: barClutter,
  dc_portal_rib: portalRib,
  dc_sound_wave: soundWave,
  dc_cloak_rack: cloakRack,
  dc_vip_lamp: vipLamp,
  dc_champagne: champagne,
  dc_go_frame: goFrame,
  dc_aquarium: aquarium,
  dc_flight_case: flightCase,
  dc_co2_cannon: co2Cannon,
  dc_mirror_row: mirrorRow,
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const only = process.argv.slice(2);
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(([n]) => !only.length || only.includes(n)),
    ),
  );
}
