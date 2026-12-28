import { writeFile } from 'node:fs/promises';
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ExtrudeGeometry,
  CylinderGeometry,
  BoxGeometry,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Eksporter Three używa FileReader także przy zapisie binarnym w Node.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const root = new Group();
root.name = 'cisza';
const blade = new Group();
blade.name = 'blade';
blade.position.z = -0.135;
root.add(blade);
const tip = new Group();
tip.name = 'blade_tip';
tip.position.z = -1.05;
blade.add(tip);
const mat = (name, color) =>
  Object.assign(new MeshStandardMaterial({ color }), { name });
const steel = mat('mat_weapon_ceramic', 0x465269);
const dark = mat('mat_weapon_ceramic', 0x121623);
const bright = mat('mat_weapon_ceramic', 0xb7cbe1);
const neon = mat('mat_player_cyan', 0x36eeff);
const gold = mat('mat_cassette_amber', 0xffb54a);
const parts = new Map();
function add(parent, m, g) {
  const key = parent.name + m.uuid;
  if (!parts.has(key)) parts.set(key, { parent, m, geometries: [] });
  parts.get(key).geometries.push(g.index ? g.toNonIndexed() : g);
}
// Przekrój płazu w płaszczyźnie długości i szerokości klingi, w milimetrach.
function plate(m, points, thickness, x = 0, parent = blade) {
  const shape = new Shape();
  for (const [i, [z, y]] of points.entries())
    shape[i ? 'lineTo' : 'moveTo'](z, y);
  shape.closePath();
  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelSegments: 1,
    bevelSize: 0.6,
    bevelThickness: 0.6,
  });
  geo
    .translate(0, 0, x - thickness / 2)
    .rotateY(Math.PI / 2)
    .scale(0.001, 0.001, 0.001);
  add(parent, m, geo);
}
plate(
  dark,
  [
    [0, -36],
    [810, -31],
    [1050, 29],
    [1004, 37],
    [180, 39],
    [151, 31],
    [0, 38],
  ],
  15,
);
plate(
  bright,
  [
    [0, -36],
    [810, -31],
    [1050, 29],
    [1000, 10],
    [828, -40],
    [0, -47],
  ],
  8,
);
plate(
  neon,
  [
    [0, -47],
    [828, -40],
    [1000, 10],
    [1050, 29],
    [830, -33],
    [0, -39],
  ],
  10,
);
plate(
  steel,
  [
    [12, 21],
    [172, 13],
    [921, 17],
    [1004, 37],
    [179, 39],
    [143, 29],
    [12, 37],
  ],
  18,
);
plate(
  steel,
  [
    [12, -30],
    [90, -29],
    [147, 26],
    [28, 31],
  ],
  24,
);
plate(
  neon,
  [
    [86, -30],
    [96, -30],
    [152, 26],
    [142, 26],
  ],
  26,
);
plate(
  neon,
  [
    [180, 1],
    [202, -9],
    [712, -5],
    [773, 3],
    [210, 1],
  ],
  17,
);
plate(
  bright,
  [
    [216, 32],
    [245, 21],
    [849, 24],
    [878, 30],
  ],
  20,
);
for (let i = 0; i < 5; i++) {
  const a = 118 + i * 17;
  plate(
    i === 0 ? gold : steel,
    [
      [a, -29],
      [a + 9, -29],
      [a + 29, -9],
      [a + 20, -9],
    ],
    19,
  );
}
for (let i = 0; i < 10; i++) {
  const z = 320 + 45 * i;
  plate(
    dark,
    [
      [z, 39],
      [z + 19, 39],
      [z + 10, 29],
      [z - 9, 29],
    ],
    21,
  );
}
function ring(z, r, len, m) {
  add(
    root,
    m,
    new CylinderGeometry(r, r, len, 12)
      .rotateX(Math.PI / 2)
      .translate(0, 0, z)
      .scale(0.001, 0.001, 0.001),
  );
}
ring(0, 19, 252, dark);
for (let i = -4; i <= 4; i++) ring(i * 19, 21, 15, steel);
for (const s of [-1, 1]) {
  ring(s * 102, 23, 9, neon);
  ring(s * 119, 26, 22, dark);
  ring(s * 133, 24, 7, bright);
}
plate(
  dark,
  [
    [85, -22],
    [135, -102],
    [159, -102],
    [137, -18],
    [163, 75],
    [136, 75],
    [88, 24],
  ],
  46,
  0,
  root,
);
plate(
  steel,
  [
    [119, -67],
    [138, -95],
    [153, -95],
    [129, -15],
    [153, 71],
    [139, 71],
    [111, 12],
  ],
  48,
  0,
  root,
);
plate(
  neon,
  [
    [124, -46],
    [137, -70],
    [119, -4],
    [137, 59],
    [125, 48],
    [109, -4],
  ],
  50,
  0,
  root,
);
for (const s of [-1, 1]) {
  const pin = (x, r, m) =>
    add(
      root,
      m,
      new CylinderGeometry(r, r, 3, 8)
        .rotateZ(Math.PI / 2)
        .translate(x * s, 0, -118)
        .scale(0.001, 0.001, 0.001),
    );
  pin(26, 18, dark);
  pin(28, 12, neon);
  pin(30, 8, steel);
  add(
    root,
    gold,
    new BoxGeometry(0.003, 0.007, 0.026).translate(s * 0.024, 0, 0.117),
  );
}
for (const { parent, m, geometries } of parts.values()) {
  const mesh = new Mesh(mergeGeometries(geometries), m);
  mesh.name =
    parent === blade
      ? 'edge_' + parent.children.length
      : 'hilt_' + parent.children.length;
  parent.add(mesh);
}
const data = await new GLTFExporter().parseAsync(root, {
  binary: true,
  trs: true,
});
await writeFile(
  new URL('../public/assets/models/cisza.glb', import.meta.url),
  new Uint8Array(data),
);
