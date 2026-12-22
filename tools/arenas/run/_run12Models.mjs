// Scenografia Wektorium (run12): wieża ekranów, stół antenowy, pierścień lamp, trybuna, żuraw, plany zdjęciowe.
// node tools/arenas/run/_run12Models.mjs [model…] → public/assets/models/city/tv_*.glb
import { pathToFileURL } from 'node:url';
import {
  CatmullRomCurve3,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { kit, writeModels } from './_run16ModelKit.mjs';

const Q = Math.PI / 2;
const METAL = 'metal',
  MACHINE = 'machine',
  DARK = 'container_graphite',
  RUBBER = 'rubber',
  BRASS = 'vlt_brass',
  WALNUT = 'off_wood_slat_wall',
  STONE = 'res_nero_marble',
  VELVET = 'dc_velvet_upholstery',
  AMBER = 'neon_amber',
  BLUE = 'neon_blue',
  GREEN = 'neon_green',
  VIOLET = 'neon_violet',
  WHITE = 'light_panel';

const tube = (k, id, points, r, seg = 18, sides = 8) =>
  k.add(
    id,
    new TubeGeometry(
      new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
      seg,
      r,
      sides,
    ),
  );
const plate = (k, id, x0, x1, y0, y1, z0, z1, c = 0.06) =>
  k.prism(
    id,
    [
      [x0 + c, y0],
      [x1 - c, y0],
      [x1, y0 + c],
      [x1, y1 - c],
      [x1 - c, y1],
      [x0 + c, y1],
      [x0, y1 - c],
      [x0, y0 + c],
    ],
    z0,
    z1,
  );
/** Pierścień w rzucie poziomym (łuk a0…a1), wysokość y0…y1. */
function arc(k, id, r0, r1, y0, y1, a0, a1, cx = 0, cz = 0, n = 28) {
  const shape = new Shape();
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r1, Math.sin(a) * r1);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / n;
    shape.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
  }
  // XY → XZ: obrót o +90° wokół X odwraca głębokość, więc górna krawędź to y1.
  k.add(
    id,
    new ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }),
    {
      rx: Q,
      x: cx,
      y: y1,
      z: cz,
    },
  );
}
const beam = (k, id, a, b, r, sides = 6) => {
  const A = new Vector3(...a),
    B = new Vector3(...b);
  k.add(id, new TubeGeometry(new CatmullRomCurve3([A, B]), 1, r, sides));
};

/** Obraz kontrolny: pasy, wykres albo tarcza; na płaszczyźnie z, licem do +Z. */
function testCard(k, kind, x, y, w, h, z) {
  k.span(DARK, x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z + 0.012);
  const f = z + 0.012,
    t = z + 0.022;
  if (kind === 'bars') {
    [WHITE, AMBER, GREEN, BLUE, VIOLET, 'trim'].forEach((id, i) => {
      const s = (w * 0.94) / 6,
        x0 = x - w * 0.47 + i * s;
      k.span(id, x0, x0 + s - 0.012, y - h * 0.2, y + h * 0.45, f, t);
      k.span(
        [BLUE, DARK, VIOLET, MACHINE, AMBER, WHITE][i],
        x0,
        x0 + s - 0.012,
        y - h * 0.45,
        y - h * 0.24,
        f,
        t,
      );
    });
  } else if (kind === 'wave') {
    for (let i = 0; i < 15; i++) {
      const a =
        h *
        (0.08 + 0.32 * Math.abs(Math.sin(i * 1.31 + 0.4) * Math.cos(i * 0.47)));
      const cx = x - w * 0.43 + (i * w * 0.86) / 14;
      k.span(
        i % 5 === 2 ? AMBER : BLUE,
        cx - w * 0.018,
        cx + w * 0.018,
        y - a,
        y + a,
        f,
        t,
      );
    }
  } else {
    for (const [r, id] of [
      [0.44, WHITE],
      [0.31, AMBER],
      [0.17, WHITE],
    ])
      k.add(id, new TorusGeometry(h * r, h * 0.022, 5, 30), {
        x,
        y,
        z: f + 0.005,
      });
    k.span(WHITE, x - w * 0.47, x + w * 0.47, y - 0.01, y + 0.01, f, t);
    k.span(WHITE, x - 0.01, x + 0.01, y - h * 0.46, y + h * 0.46, f, t);
  }
}

/** Telewizor w, h o licu +Z w punkcie z, z kineskopową skrzynią głębokości d. */
function television(k, x, y, z, w, h, d, kind, body) {
  plate(
    k,
    body,
    x - w / 2,
    x + w / 2,
    y - h / 2,
    y + h / 2,
    z - d * 0.45,
    z,
    0.05,
  );
  plate(
    k,
    DARK,
    x - w * 0.4,
    x + w * 0.4,
    y - h * 0.38,
    y + h * 0.38,
    z - d,
    z - d * 0.45,
    0.08,
  );
  plate(
    k,
    METAL,
    x - w * 0.47,
    x + w * 0.47,
    y - h * 0.44,
    y + h * 0.46,
    z,
    z + 0.02,
    0.04,
  );
  if (kind) testCard(k, kind, x, y + h * 0.01, w * 0.88, h * 0.82, z + 0.02);
  else
    k.span(
      DARK,
      x - w * 0.44,
      x + w * 0.44,
      y - h * 0.4,
      y + h * 0.42,
      z + 0.02,
      z + 0.03,
    );
  k.span(
    AMBER,
    x + w * 0.38,
    x + w * 0.41,
    y - h * 0.475,
    y - h * 0.455,
    z,
    z + 0.012,
  );
}

/**
 * Wieża ekranów: cztery strony po cztery odbiorniki, cokół, talerz i maszt.
 * Ekrany bez obrazu kontrolnego (drugi poziom) dostają w grze program stacji.
 */
function screenTower() {
  const k = kit();
  k.cyl(STONE, 0, 0.17, 0, 1.95, 0.34, {}, 8);
  k.cyl(BRASS, 0, 0.36, 0, 1.86, 0.05, {}, 8);
  k.cyl(AMBER, 0, 0.4, 0, 1.6, 0.03, {}, 8);
  k.span(DARK, -0.5, 0.5, 0.36, 5.05, -0.5, 0.5);
  const rows = [
    [0.98, 1.62, 1.1, 0.98],
    [2.2, 2.05, 1.18, 1.06],
    [3.3, 1.5, 0.92, 0.94],
    [4.22, 1.2, 0.76, 0.86],
  ];
  const kinds = [
    ['bars', 'wave', 'disc', 'wave'],
    [null, null, null, null],
    ['disc', 'bars', 'wave', 'bars'],
    ['wave', 'disc', 'bars', 'disc'],
  ];
  const bodies = ['machine', WALNUT, 'trim', DARK];
  for (let side = 0; side < 4; side++) {
    const s = kit();
    rows.forEach(([y, w, h, z], row) => {
      const shift =
        row === 1 ? 0 : (row % 2 ? 1 : -1) * 0.12 * (side % 2 ? -1 : 1);
      television(
        s,
        shift,
        y,
        z,
        w,
        h,
        0.6,
        kinds[row][side],
        bodies[(row + side) % 4],
      );
    });
    // Przewody spływają między odbiornikami do cokołu.
    tube(
      s,
      'cable',
      [
        [0.86, 4.1, 0.5],
        [0.98, 3.2, 0.8],
        [1.12, 1.7, 0.72],
        [1.02, 0.4, 0.95],
      ],
      0.03,
      18,
      6,
    );
    tube(
      s,
      'cable',
      [
        [-0.7, 3.6, 0.6],
        [-0.92, 2.8, 0.9],
        [-1.1, 1.4, 0.8],
        [-0.9, 0.4, 1.05],
      ],
      0.024,
      18,
      6,
    );
    k.merge(s, side * Q);
  }
  k.span(METAL, -0.7, 0.7, 4.66, 4.74, -0.7, 0.7);
  k.cyl(METAL, 0, 5.05, 0, 0.045, 0.75, {}, 8);
  k.add('trim', new SphereGeometry(0.62, 18, 6, 0, Math.PI * 2, 0, 0.95), {
    x: 0.3,
    y: 5.02,
    z: 0.1,
    rx: Math.PI,
    rz: 0.5,
  });
  beam(k, METAL, [0.1, 4.75, 0.05], [0.42, 5.3, 0.12], 0.025);
  k.add(AMBER, new SphereGeometry(0.06, 10, 8), { x: 0.42, y: 5.3, z: 0.12 });
  for (const [x, z, h] of [
    [-0.5, -0.4, 0.8],
    [-0.42, 0.45, 0.55],
  ]) {
    k.cyl(METAL, x, 4.74 + h / 2, z, 0.018, h, {}, 6);
    for (const f of [0.55, 0.75, 0.95])
      k.span(
        'trim',
        x - 0.2 * f,
        x + 0.2 * f,
        4.74 + h * f - 0.012,
        4.74 + h * f + 0.012,
        z - 0.012,
        z + 0.012,
      );
  }
  return k.finish();
}

/** Łukowy stół prezenterów: r = 3,1 m, wypukłość do publiczności, blat z podświetloną krawędzią. */
function anchorDesk() {
  const k = kit();
  const a0 = 0.62,
    a1 = Math.PI - 0.62,
    cz = -2.35;
  arc(k, STONE, 2.05, 3.1, 0, 0.12, a0, a1, 0, cz);
  arc(k, WALNUT, 2.75, 2.98, 0.12, 0.98, a0 + 0.02, a1 - 0.02, 0, cz);
  arc(k, BLUE, 2.96, 3.0, 0.14, 0.18, a0 + 0.02, a1 - 0.02, 0, cz);
  arc(k, AMBER, 2.96, 3.01, 0.9, 0.95, a0 + 0.02, a1 - 0.02, 0, cz);
  arc(k, STONE, 2.15, 3.12, 0.98, 1.06, a0 - 0.02, a1 + 0.02, 0, cz);
  arc(k, BRASS, 3.1, 3.14, 0.985, 1.055, a0 - 0.02, a1 + 0.02, 0, cz);
  for (const a of [a0 + 0.06, a1 - 0.06]) {
    const x = Math.cos(a) * 2.5,
      z = cz + Math.sin(a) * 2.5;
    k.box(WALNUT, x, 0.55, z, 0.9, 0.86, 0.12, {
      ry: a < 1.5 ? -a : Math.PI - a,
    });
  }
  // Żebra frontu.
  for (let i = 0; i <= 16; i++) {
    const a = a0 + 0.08 + ((a1 - a0 - 0.16) * i) / 16;
    if (i > 5 && i < 11) continue;
    k.box(
      BRASS,
      Math.cos(a) * 3.0,
      0.54,
      cz + Math.sin(a) * 3.0,
      0.03,
      0.62,
      0.03,
      { ry: -a },
    );
  }
  // Monitory w blacie, kartki, kubek i mikrofony.
  for (const x of [-1.15, 1.15]) {
    k.box(DARK, x, 1.13, 0.05, 0.62, 0.04, 0.4, { rx: 0 });
    k.box(BLUE, x, 1.152, 0.05, 0.54, 0.006, 0.32);
    tube(
      k,
      METAL,
      [
        [x + 0.5, 1.06, 0.1],
        [x + 0.5, 1.3, 0.08],
        [x + 0.42, 1.42, -0.05],
      ],
      0.014,
      10,
      6,
    );
    k.add(RUBBER, new SphereGeometry(0.035, 8, 6), {
      x: x + 0.41,
      y: 1.43,
      z: -0.07,
    });
    k.box('light_white', x - 0.55, 1.072, 0, 0.24, 0.012, 0.32, { ry: 0.2 });
  }
  k.cyl(BRASS, 0.35, 1.12, 0.1, 0.045, 0.11, {}, 12);
  // Strona prezenterów (użytkownika) to +Z, publiczność patrzy od −Z.
  return kit().merge(k, Math.PI).finish();
}

/** Pierścień oświetleniowy Ø 7,2 m; oś na y = 0, lampy skierowane w dół. */
function halo() {
  const k = kit();
  for (const [r, y] of [
    [3.6, 0.28],
    [3.6, -0.12],
    [3.22, 0.08],
  ])
    k.add('trim', new TorusGeometry(r, 0.045, 7, 56), { rx: Q, y });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2,
      b = ((i + 0.5) / 28) * Math.PI * 2;
    const p = (r, y, t) => [Math.cos(t) * r, y, Math.sin(t) * r];
    beam(k, METAL, p(3.6, 0.28, a), p(3.22, 0.08, b), 0.018, 5);
    beam(k, METAL, p(3.6, -0.12, a), p(3.22, 0.08, b), 0.018, 5);
    beam(k, METAL, p(3.6, -0.12, a), p(3.6, 0.28, b), 0.018, 5);
  }
  arc(k, WHITE, 3.34, 3.5, -0.2, -0.16, 0, Math.PI * 2, 0, 0, 56);
  arc(k, DARK, 3.28, 3.56, -0.16, -0.1, 0, Math.PI * 2, 0, 0, 56);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2,
      x = Math.cos(a) * 3.72,
      z = Math.sin(a) * 3.72;
    k.cyl(METAL, x, -0.22, z, 0.03, 0.24, {}, 6);
    k.cyl(DARK, x, -0.5, z, 0.2, 0.42, {}, 14, 0.13);
    k.cyl(i % 2 ? AMBER : WHITE, x, -0.72, z, 0.17, 0.02, {}, 14);
    k.box(METAL, x, -0.3, z, 0.46, 0.05, 0.06, { ry: -a });
  }
  for (const a of [
    Math.PI / 4,
    (3 * Math.PI) / 4,
    (5 * Math.PI) / 4,
    (7 * Math.PI) / 4,
  ])
    beam(
      k,
      METAL,
      [Math.cos(a) * 3.6, 0.28, Math.sin(a) * 3.6],
      [Math.cos(a) * 3.2, 1.35, Math.sin(a) * 3.2],
      0.02,
      5,
    );
  return k.finish();
}

/** Rząd pięciu foteli widowni, 3,2 m, przodem do +Z. */
function seatRow() {
  const k = kit();
  k.span(METAL, -1.6, 1.6, 0.16, 0.22, -0.06, 0.06);
  for (const x of [-1.5, 0, 1.5])
    k.span(MACHINE, x - 0.04, x + 0.04, 0, 0.2, -0.16, 0.16);
  for (let i = 0; i < 5; i++) {
    const x = -1.28 + i * 0.64;
    k.box(VELVET, x, 0.44, 0.06, 0.54, 0.12, 0.46, { rx: 0.06 });
    k.box(VELVET, x, 0.8, -0.2, 0.54, 0.62, 0.1, { rx: -0.16 });
    k.box(DARK, x, 0.8, -0.265, 0.5, 0.56, 0.03, { rx: -0.16 });
    k.box(BRASS, x, 1.02, -0.305, 0.12, 0.05, 0.01, { rx: -0.16 });
    k.span(MACHINE, x - 0.04, x + 0.04, 0.2, 0.4, -0.05, 0.05);
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.6 + i * 0.64;
    k.span(WALNUT, x - 0.04, x + 0.04, 0.58, 0.63, -0.18, 0.24);
    k.span(METAL, x - 0.02, x + 0.02, 0.22, 0.58, -0.04, 0.02);
  }
  return k.finish();
}

/** Żuraw kamerowy: wózek, kolumna, wysięgnik ku +Z (5,2 m) i przeciwwaga. */
function crane() {
  const k = kit();
  for (const [x, z] of [
    [-0.55, -0.55],
    [0.55, -0.55],
    [-0.55, 0.55],
    [0.55, 0.55],
  ]) {
    k.cyl(RUBBER, x, 0.16, z, 0.16, 0.12, { rz: Q }, 14);
    k.cyl('trim', x, 0.16, z, 0.07, 0.14, { rz: Q }, 10);
  }
  plate(k, MACHINE, -0.62, 0.62, 0.2, 0.36, -0.7, 0.7, 0.05);
  k.cyl(DARK, 0, 0.75, 0, 0.13, 0.8, {}, 14, 0.2);
  k.cyl(BRASS, 0, 1.18, 0, 0.17, 0.08, {}, 14);
  const at = (s) => [0, 1.42 + s * 0.42, s];
  for (const x of [-0.1, 0.1])
    for (const dy of [-0.09, 0.09]) {
      const [, y0, z0] = at(-1.6),
        [, y1, z1] = at(4.6);
      beam(k, 'trim', [x, y0 + dy, z0], [x, y1 + dy, z1], 0.022, 6);
    }
  for (let i = 0; i < 16; i++) {
    const s = -1.6 + i * 0.3875,
      [, y0, z0] = at(s),
      [, y1, z1] = at(s + 0.3875);
    for (const x of [-0.1, 0.1])
      beam(k, METAL, [x, y0 - 0.09, z0], [x, y1 + 0.09, z1], 0.012, 4);
    beam(k, METAL, [-0.1, y0 + 0.09, z0], [0.1, y1 + 0.09, z1], 0.012, 4);
  }
  // Przeciwwaga i pulpit operatora.
  const [, wy, wz] = at(-1.6);
  for (const x of [-0.26, 0.26])
    k.span(DARK, x - 0.12, x + 0.12, wy - 0.24, wy + 0.18, wz - 0.25, wz + 0.2);
  plate(
    k,
    MACHINE,
    -0.24,
    0.24,
    wy + 0.26,
    wy + 0.56,
    wz + 0.1,
    wz + 0.15,
    0.03,
  );
  k.span(BLUE, -0.2, 0.2, wy + 0.29, wy + 0.53, wz + 0.09, wz + 0.1);
  beam(k, METAL, [0, wy + 0.1, wz + 0.1], [0, wy + 0.28, wz + 0.12], 0.02);
  // Głowica z kamerą na końcu.
  const [, hy, hz] = at(4.6);
  k.cyl(METAL, 0, hy - 0.18, hz + 0.05, 0.05, 0.36, {}, 10);
  k.span(DARK, -0.17, 0.17, hy - 0.62, hy - 0.34, hz - 0.28, hz + 0.3);
  k.cyl(RUBBER, 0, hy - 0.48, hz + 0.42, 0.11, 0.24, { rx: Q }, 14, 0.14);
  k.cyl('glass', 0, hy - 0.48, hz + 0.545, 0.09, 0.01, { rx: Q }, 14);
  k.span(AMBER, -0.03, 0.03, hy - 0.34, hy - 0.3, hz + 0.2, hz + 0.26);
  tube(
    k,
    'cable',
    [
      [0.12, wy, wz],
      [0.14, 1.3, -0.2],
      [0.13, 2.2, 2.2],
      [0.05, hy - 0.2, hz - 0.1],
    ],
    0.02,
    20,
    5,
  );
  return k.finish();
}

/** Reflektor na statywie, soczewka do +Z na y ≈ 2,3. */
function spotlight() {
  const k = kit();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    beam(
      k,
      METAL,
      [Math.cos(a) * 0.55, 0.03, Math.sin(a) * 0.55],
      [0, 0.85, 0],
      0.022,
    );
    k.cyl(
      RUBBER,
      Math.cos(a) * 0.55,
      0.04,
      Math.sin(a) * 0.55,
      0.05,
      0.08,
      {},
      8,
    );
  }
  k.cyl('trim', 0, 1.2, 0, 0.03, 1.7, {}, 8);
  k.cyl(MACHINE, 0, 1.45, 0, 0.05, 0.12, {}, 8);
  for (const x of [-0.31, 0.31])
    k.span(METAL, x - 0.015, x + 0.015, 2.02, 2.42, -0.04, 0.04);
  k.span(METAL, -0.31, 0.31, 2.0, 2.04, -0.04, 0.04);
  k.cyl(DARK, 0, 2.38, 0, 0.26, 0.5, { rx: Q + 0.18 }, 18, 0.22);
  k.cyl(WHITE, 0, 2.33, 0.25, 0.22, 0.02, { rx: Q + 0.18 }, 18);
  for (const [x, y, w, h, ry, rx] of [
    [-0.36, 2.33, 0.03, 0.42, -0.5, 0],
    [0.36, 2.33, 0.03, 0.42, 0.5, 0],
  ])
    k.box(DARK, x, y, 0.38, w, h, 0.28, { ry, rx });
  k.box(DARK, 0, 2.66, 0.36, 0.5, 0.03, 0.28, { rx: -0.45 });
  k.box(DARK, 0, 2.02, 0.4, 0.5, 0.03, 0.26, { rx: 0.45 });
  tube(
    k,
    'cable',
    [
      [0, 2.2, -0.24],
      [0.08, 1.3, -0.12],
      [0.3, 0.1, -0.3],
      [0.62, 0.02, -0.5],
    ],
    0.014,
    16,
    5,
  );
  return k.finish();
}

/** Teatralna kurtyna 4 × 5,2 m: fałdy, listwa i obciążenie; lico +Z. */
function curtain() {
  const k = kit();
  const shape = new Shape();
  const n = 72;
  const wave = (t) =>
    0.13 + 0.1 * Math.sin(t * Math.PI * 22) + 0.025 * Math.sin(t * Math.PI * 9);
  for (let i = 0; i <= n; i++)
    shape[i ? 'lineTo' : 'moveTo'](-2 + (4 * i) / n, wave(i / n));
  shape.lineTo(2, 0);
  shape.lineTo(-2, 0);
  k.add(VELVET, new ExtrudeGeometry(shape, { depth: 5, bevelEnabled: false }), {
    rx: Q,
    y: 5.05,
  });
  k.span(DARK, -2, 2, 5.05, 5.2, 0, 0.3);
  k.span(BRASS, -2, 2, 5.03, 5.06, 0.28, 0.31);
  return k.finish();
}

/** Zielony horyzont: ściana, wyoblenie i podłoga 3,6 × 2,4 m, z tyłu stelaż ze sklejki. */
function greenScreen() {
  const k = kit();
  const GREEN_PAINT = 'tv_chroma';
  const r = 0.7,
    x = 1.8;
  const profile = [
    [0.05, 3.3],
    [0.05, r + 0.04],
  ];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Q;
    profile.push([0.05 + r + Math.cos(a) * r, 0.04 + r + Math.sin(a) * r]);
  }
  profile.push([2.4, 0.04]);
  for (let i = 0; i < profile.length - 1; i++) {
    const [z0, y0] = profile[i],
      [z1, y1] = profile[i + 1];
    k.quad(GREEN_PAINT, [-x, y1, z1], [x, y1, z1], [x, y0, z0], [-x, y0, z0]);
  }
  k.span('formwork_plywood', -x, x, 0, 3.32, -0.04, 0.04);
  k.span('formwork_plywood', -x, x, 0, 0.035, 0, 2.42);
  for (const s of [-1, 1]) {
    k.span('formwork_plywood', s * x - 0.03, s * x + 0.03, 0, 0.9, -0.04, 0.5);
    k.span(METAL, s * 1.5 - 0.03, s * 1.5 + 0.03, 0, 3.3, -0.1, -0.04);
  }
  for (const [px, pz] of [
    [-0.5, 1.6],
    [0.6, 1.3],
  ]) {
    k.box('trim', px, 0.047, pz, 0.32, 0.006, 0.05, { ry: 0.78 });
    k.box('trim', px, 0.049, pz, 0.32, 0.006, 0.05, { ry: -0.78 });
  }
  return k.finish();
}

/** Makieta nocnej panoramy 6,4 × 3,6 m: warstwy wieżowców z dykty, tył z zastrzałami. */
function skylineFlat() {
  const k = kit();
  plate(k, 'tv_dusk', -3.2, 3.2, 0.1, 3.7, 0, 0.05, 0.02);
  const layer = (z, id, windows, seeds) => {
    seeds.forEach(([x, w, h], n) => {
      k.span(id, x - w / 2, x + w / 2, 0.1, h, z, z + 0.05);
      for (let c = 0; c < Math.floor(w / 0.17); c++)
        for (let r = 0; r < Math.floor((h - 0.5) / 0.22); r++) {
          if ((c * 7 + r * 5 + n * 3) % 4) continue;
          const wx = x - w / 2 + 0.1 + c * 0.17,
            wy = 0.42 + r * 0.22;
          k.span(
            windows[(c + r + n) % windows.length],
            wx,
            wx + 0.07,
            wy,
            wy + 0.1,
            z + 0.05,
            z + 0.058,
          );
        }
    });
  };
  layer(
    0.07,
    'machine',
    [WHITE, BLUE],
    [
      [-2.6, 0.7, 2.3],
      [-1.5, 0.6, 2.9],
      [-0.4, 0.8, 2.1],
      [0.8, 0.6, 3.1],
      [1.9, 0.8, 2.5],
      [2.8, 0.6, 2.0],
    ],
  );
  layer(
    0.17,
    DARK,
    [AMBER, WHITE, AMBER],
    [
      [-2.9, 0.5, 1.5],
      [-2.05, 0.7, 1.9],
      [-0.95, 0.7, 1.6],
      [0.25, 0.6, 2.0],
      [1.35, 0.7, 1.4],
      [2.4, 0.8, 1.8],
    ],
  );
  k.cyl(WHITE, -0.75, 3.1, 0.06, 0.28, 0.02, { rx: Q }, 24);
  k.span('formwork_plywood', -3.2, 3.2, 0, 0.1, -0.05, 0.32);
  for (const x of [-3.24, 3.24])
    k.span(WALNUT, x - 0.06, x + 0.06, 0, 3.8, -0.05, 0.32);
  k.span(WALNUT, -3.3, 3.3, 3.7, 3.84, -0.05, 0.32);
  for (const x of [-2.4, 0, 2.4])
    k.span('formwork_plywood', x - 0.05, x + 0.05, 0, 3.7, -0.12, 0);
  return k.finish();
}

/** Wózek z monitorem podglądu i czytnikiem tekstu. */
function monitorCart() {
  const k = kit();
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.28, 0.28])
      k.cyl(RUBBER, x, 0.07, z, 0.07, 0.05, { rz: Q }, 10);
    k.span(METAL, x - 0.025, x + 0.025, 0.12, 1.5, -0.03, 0.03);
    k.span(METAL, x - 0.025, x + 0.025, 0.12, 0.18, -0.32, 0.32);
  }
  for (const y of [0.45, 0.85])
    k.span(MACHINE, -0.46, 0.46, y, y + 0.04, -0.28, 0.28);
  plate(k, DARK, -0.66, 0.66, 1.15, 1.95, 0.02, 0.1, 0.05);
  testCard(k, 'wave', 0, 1.55, 1.2, 0.68, 0.1);
  plate(k, DARK, -0.3, 0.3, 0.49, 0.78, -0.2, 0.24, 0.03);
  for (let i = 0; i < 5; i++)
    k.span(
      [GREEN, AMBER, BLUE][i % 3],
      -0.24 + i * 0.1,
      -0.2 + i * 0.1,
      0.6,
      0.63,
      0.24,
      0.25,
    );
  tube(
    k,
    'cable',
    [
      [0.3, 1.2, -0.02],
      [0.4, 0.8, -0.2],
      [0.1, 0.5, -0.3],
      [-0.3, 0.05, -0.45],
    ],
    0.018,
    16,
    5,
  );
  return k.finish();
}

/** Krąg planu Ø 9,6 m na podłodze: polerowany kamień, mosiądz i świecąca obwódka. */
function stageDisc() {
  const k = kit();
  k.cyl(STONE, 0, 0.012, 0, 4.5, 0.024, {}, 56);
  arc(k, BLUE, 4.5, 4.58, 0, 0.03, 0, Math.PI * 2, 0, 0, 56);
  arc(k, BRASS, 4.62, 4.8, 0, 0.026, 0, Math.PI * 2, 0, 0, 56);
  arc(k, BRASS, 3.3, 3.34, 0.02, 0.029, 0, Math.PI * 2, 0, 0, 56);
  return k.finish();
}

const MODELS = {
  tv_stage_disc: stageDisc,
  tv_screen_tower: screenTower,
  tv_anchor_desk: anchorDesk,
  tv_halo: halo,
  tv_seat_row: seatRow,
  tv_crane: crane,
  tv_spotlight: spotlight,
  tv_curtain: curtain,
  tv_green_screen: greenScreen,
  tv_skyline_flat: skylineFlat,
  tv_monitor_cart: monitorCart,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeModels(
    Object.fromEntries(
      Object.entries(MODELS).filter(
        ([id]) => process.argv.length < 3 || process.argv.includes(id),
      ),
    ),
  );
