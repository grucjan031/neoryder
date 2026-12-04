// Own prison props. Geometry is merged per material before GLB export.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  Mesh,
  Group,
  MeshStandardMaterial,
  Box3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { pathToFileURL } from 'node:url';

const colors = {
  metal: '#435169',
  trim: '#8894a8',
  rubber: '#303641',
  fabric: '#65738b',
  plaster: '#c5c6b6',
  hivis: '#d08a1c',
  neon_amber: '#ffae1a',
  light_panel: '#fff1d6',
  neon_blue: '#3d7bff',
};
const materials = new Map();
function material(id) {
  if (!materials.has(id)) {
    const m = new MeshStandardMaterial({
      color: colors[id],
      roughness: 0.65,
      metalness: id === 'metal' ? 0.5 : 0.15,
    });
    m.name = 'mat_' + id;
    if (['neon_amber', 'light_panel', 'neon_blue'].includes(id)) {
      m.emissive.set(colors[id]);
      m.emissiveIntensity = 0.7;
    }
    materials.set(id, m);
  }
  return materials.get(id);
}
function kit() {
  const parts = new Map();
  const add = (g, id, x, y, z, rx = 0, ry = 0, rz = 0) => {
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    if (!parts.has(id)) parts.set(id, []);
    parts.get(id).push(g);
  };
  return {
    box: (x, y, z, w, h, d, id, rx = 0, ry = 0, rz = 0) =>
      add(new BoxGeometry(w, h, d), id, x, y, z, rx, ry, rz),
    cyl: (x, y, z, r, h, id, rx = 0) =>
      add(new CylinderGeometry(r, r, h, 12), id, x, y, z, rx),
    ball: (x, y, z, r, id) => add(new SphereGeometry(r, 12, 8), id, x, y, z),
    ring: (x, y, z, r, t, id, rx = 0) =>
      add(new TorusGeometry(r, t, 6, 20), id, x, y, z, rx),
    finish() {
      const root = new Group();
      for (const [id, geoms] of parts)
        root.add(new Mesh(mergeGeometries(geoms), material(id)));
      return root;
    },
  };
}
function bunk(broken = false) {
  const k = kit();
  for (const x of [-0.54, 0.54])
    for (const z of [-1, 1]) k.box(x, 0.45, z, 0.07, 0.9, 0.07, 'metal');
  for (const y of [0.42, 0.59]) k.box(0, y, 0, 1.18, 0.09, 2.2, 'metal');
  k.box(0, 0.67, 0, 1.1, 0.16, 2.1, 'fabric');
  k.box(0, 0.81, 0.76, 0.72, 0.16, 0.48, 'plaster');
  k.box(0, 0.79, -0.56, 1.1, 0.06, 0.75, 'rubber');
  for (const z of [-0.8, -0.61, -0.42]) k.box(0, 0.827, z, 1.09, 0.025, 0.052, 'plaster');
  for (const z of [-1.04, 1.04]) k.box(0, 0.92, z, 1.15, 0.12, 0.07, 'trim');
  for (const z of [-0.8, 0.8]) k.box(0, 0.31, z, 0.88, 0.15, 0.45, 'rubber');
  const root = k.finish();
  if (broken) {
    root.rotation.z = 0.31;
    root.position.y = 0.12;
    root.updateMatrixWorld(true);
    for (const m of root.children) {
      m.geometry.applyMatrix4(m.matrixWorld);
    }
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
  }
  return root;
}
function camera() {
  const k = kit();
  k.box(0, 0.09, 0, 0.3, 0.18, 0.12, 'metal');
  k.box(0, -0.08, 0.22, 0.11, 0.14, 0.42, 'trim');
  k.box(0, -0.18, 0.49, 0.35, 0.24, 0.55, 'plaster');
  k.box(0, -0.18, 0.78, 0.26, 0.17, 0.04, 'rubber');
  k.cyl(0, -0.18, 0.82, 0.075, 0.05, 'neon_blue', Math.PI / 2);
  k.box(0.12, -0.12, 0.8, 0.025, 0.025, 0.025, 'neon_amber');
  return k.finish();
}
function drone() {
  const k = kit();
  k.ball(0, 0, 0, 0.28, 'metal');
  k.box(0, -0.12, 0.24, 0.33, 0.2, 0.3, 'rubber');
  k.cyl(0, -0.12, 0.42, 0.09, 0.04, 'light_panel', Math.PI / 2);
  for (const s of [-1, 1]) {
    k.box(s * 0.48, 0, 0, 0.6, 0.07, 0.12, 'trim');
    k.ring(s * 0.68, 0.02, 0, 0.31, 0.05, 'metal', Math.PI / 2);
    k.cyl(s * 0.68, 0.02, 0, 0.25, 0.035, 'rubber');
    k.box(s * 0.67, 0.065, 0, 0.44, 0.02, 0.055, 'hivis');
  }
  k.box(0, 0.13, -0.25, 0.25, 0.07, 0.06, 'neon_amber');
  return k.finish();
}
function consoleProp() {
  const k = kit();
  k.box(0, 0.48, 0, 2.2, 0.96, 0.8, 'metal');
  k.box(0, 1.04, -0.05, 2.5, 0.14, 1.05, 'trim');
  for (const x of [-0.7, 0, 0.7]) {
    k.box(x, 1.44, -0.25, 0.64, 0.65, 0.13, 'rubber', -0.15);
    k.box(x, 1.44, -0.16, 0.54, 0.52, 0.025, 'neon_amber', -0.15);
    for (let i = 0; i < 4; i++)
      k.box(
        x - 0.17 + i * 0.11,
        1.37 + i * 0.04,
        -0.136,
        0.045,
        0.2 + i * 0.05,
        0.01,
        'light_panel',
        -0.15,
      );
  }
  k.box(0, 1.14, 0.28, 1.8, 0.035, 0.28, 'rubber');
  k.box(0, 0.69, 0.416, 1.8, 0.06, 0.04, 'hivis');
  return k.finish();
}
function table() {
  const k = kit();
  k.box(0, 0.83, 0, 3.8, 0.16, 1.25, 'metal');
  k.box(0, 0.93, 0, 3.7, 0.04, 1.15, 'trim');
  for (const x of [-1.35, 1.35]) {
    k.box(x, 0.4, 0, 0.14, 0.8, 0.26, 'metal');
    k.box(x, 0.1, 0, 0.13, 0.11, 2.48, 'metal');
    for (const z of [-1.12, 1.12]) {
      k.box(x, 0.24, z, 0.15, 0.44, 0.18, 'trim');
      k.box(x, 0.025, z, 0.38, 0.05, 0.38, 'metal');
      for (const dx of [-0.12,0.12]) k.cyl(x+dx,0.065,z+0.12,0.035,0.035,'trim');
    }
  }
  for (const z of [-1.12,1.12]) {
    k.box(0,0.47,z,3.8,0.12,0.48,'trim');
    for (const dz of [-0.1,0.1]) k.box(0,0.54,z+dz,3.68,0.02,0.11,'fabric');
  }
  for (const x of [-1.2, 0, 1.2]) {
    k.box(x, 0.97, 0, 0.4, 0.035, 0.3, 'plaster');
    k.cyl(x + 0.3, 1.04, 0.2, 0.07, 0.16, 'trim');
  }
  return k.finish();
}
function net() {
  const k = kit();
  for (const x of [-0.94,0.94]) k.box(x,0,0,0.07,0.09,3.12,'rubber');
  for (const z of [-1.52,1.52]) k.box(0,0,z,1.88,0.09,0.08,'metal');
  return k.finish();
}

function sanitaryUnit() {
  const k = kit();
  k.box(0,0.58,-0.13,0.68,1.16,0.32,'metal');
  k.box(0,0.94,0.01,0.72,0.12,0.54,'trim');
  k.cyl(0,1.01,0.06,0.23,0.03,'rubber');
  k.ring(0,1.03,0.06,0.23,0.025,'trim',Math.PI/2);
  k.box(0.17,1.14,-0.12,0.05,0.26,0.05,'trim');
  k.box(0.17,1.25,-0.045,0.05,0.045,0.19,'trim');
  k.cyl(0,0.28,0.27,0.24,0.35,'metal');
  k.cyl(0,0.45,0.3,0.29,0.12,'trim');
  k.cyl(0,0.519,0.3,0.225,0.02,'rubber');
  k.ring(0,0.53,0.3,0.255,0.035,'trim',Math.PI/2);
  return k.finish();
}

function tippedStool() {
  const k = kit();
  k.box(0,0.25,0,0.52,0.5,0.08,'fabric',-0.18);
  for (const x of [-0.18,0.18])
    for (const y of [0.07,0.43]) k.box(x,y,0.22,0.045,0.045,0.48,'trim',-0.12);
  k.cyl(0.67,0.09,0.45,0.09,0.19,'plaster',Math.PI/2);
  k.cyl(0.67,0.09,0.55,0.065,0.018,'rubber',Math.PI/2);
  return k.finish();
}

function stairFlight() {
  const k = kit();
  for (let i = 0; i < 30; i++) {
    k.box(0, (i + 0.5) * 0.16 - 0.055, -(i + 0.5) / 3, 3, 0.11, 1 / 3, 'metal');
    k.box(
      0,
      (i + 0.5) * 0.16 + 0.003,
      -(i + 0.5) / 3 + 0.145,
      2.92,
      0.018,
      0.035,
      'metal',
    );
    if (i % 5 === 0) k.box(1.13, (i + 0.5) * 0.16 + 0.015, -(i + 0.5) / 3 + 0.135, 0.32, 0.012, 0.04, 'neon_amber');
  }
  return k.finish();
}

export async function buildPrisonModels() {
  // GLTFExporter requires this browser API; Node's Blob supplies arrayBuffer.
  globalThis.FileReader ??= class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((data) => {
        this.result = data;
        this.onloadend?.();
      });
    }
  };
  const out = new URL('../../../public/assets/models/city/', import.meta.url);
  mkdirSync(out, { recursive: true });
  const boundsPath = new URL(
    '../../../src/data/render/mapModelBounds.json',
    import.meta.url,
  );
  let boundsText = readFileSync(boundsPath, 'utf8');
  for (const [name, root] of Object.entries({
    pr_bunk: bunk(),
    pr_bunk_broken: bunk(true),
    pr_camera: camera(),
    pr_drone: drone(),
    pr_console: consoleProp(),
    pr_mess_table: table(),
    pr_safety_net: net(),
    pr_sanitary_unit: sanitaryUnit(),
    pr_tipped_stool: tippedStool(),
    pr_stair_flight: stairFlight(),
  })) {
    const bytes = await new GLTFExporter().parseAsync(root, { binary: true });
    writeFileSync(new URL(name + '.glb', out), Buffer.from(bytes));
    const bounds = new Box3().setFromObject(root);
    const xyz = (v) => v.toArray().map((n) => Number(n.toFixed(4)));
    const measurement = {
      min: xyz(bounds.min),
      max: xyz(bounds.max),
      materials: root.children.map((m) => m.material.name).sort(),
    };
    const entry = `  "${name}": ${JSON.stringify(measurement)}`;
    const existing = new RegExp(`^  "${name}": .*?(,?)$`, 'm');
    if (existing.test(boundsText))
      boundsText = boundsText.replace(existing, (_, comma) => entry + comma);
    else
      boundsText =
        boundsText.trimEnd().replace(/\n}$/, ',\n' + entry + '\n}') + '\n';
    console.log(name, bounds.min.toArray(), bounds.max.toArray());
  }
  writeFileSync(boundsPath, boundsText);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await buildPrisonModels();
