// Własne dodatki garderoby w pozycji wiązania wspólnego szkieletu.
import { readFile, writeFile } from 'node:fs/promises';
import {
  BoxGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const dir = new URL('../../../public/assets/models/', import.meta.url);
const bytes = await readFile(new URL('npc_civilian.glb', dir));
const { scene } = await new GLTFLoader().parseAsync(
  Uint8Array.from(bytes).buffer,
  '',
);
scene.updateMatrixWorld(true);
const head = scene.getObjectByName('DEF-head');
const chest = scene.getObjectByName('DEF-spine003');

const materials = new Map();
function attach(bone, name, surface, pieces) {
  if (!materials.has(surface)) {
    const m = new MeshStandardMaterial({ roughness: 0.72 });
    m.name = surface;
    materials.set(surface, m);
  }
  const mesh = new Mesh(mergeGeometries(pieces), materials.get(surface));
  mesh.name = name;
  bone.attach(mesh);
}
const oval = (x, y, z, rx, ry, rz) =>
  new SphereGeometry(1, 12, 8).scale(rx, ry, rz).translate(x, y, z);
const bar = (x, y, z, w, h, d, rx = 0, rz = 0) =>
  new BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z);

const face = [];
for (const s of [-1, 1]) {
  face.push(oval(s * 0.037, 1.712, 0.109, 0.013, 0.0045, 0.004));
  face.push(bar(s * 0.039, 1.732, 0.109, 0.036, 0.006, 0.006, 0, s * 0.09));
}
face.push(oval(0, 1.666, 0.117, 0.016, 0.002, 0.003));
attach(head, 'tv_face', 'tv_features', face);
attach(head, 'tv_crop', 'tv_hair', [
  new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, 1.28)
    .scale(0.096, 0.105, 0.12)
    .rotateX(-0.2)
    .translate(0, 1.745, 0),
]);
attach(head, 'tv_bun', 'tv_hair', [oval(0, 1.75, -0.116, 0.057, 0.058, 0.062)]);

attach(head, 'tv_intercom', 'tv_equipment', [
  new TorusGeometry(0.108, 0.009, 8, 24, Math.PI)
    .scale(1, 1.28, 1.5)
    .translate(0, 1.72, -0.004),
  oval(-0.101, 1.71, 0, 0.025, 0.041, 0.035),
  oval(0.101, 1.71, 0, 0.025, 0.041, 0.035),
  bar(0.108, 1.692, 0.057, 0.008, 0.008, 0.1, 0.17),
  bar(0.085, 1.677, 0.11, 0.053, 0.009, 0.008, 0, 0.15),
  oval(0.057, 1.676, 0.111, 0.013, 0.008, 0.009),
]);
attach(chest, 'tv_tie', 'tv_silk', [
  bar(0, 1.46, 0.136, 0.049, 0.044, 0.019, -0.12, 0.68),
  bar(0, 1.363, 0.161, 0.042, 0.16, 0.012, -0.18),
]);
attach(chest, 'tv_lapel', 'tv_equipment', [
  oval(0.084, 1.41, 0.16, 0.012, 0.012, 0.01),
]);
attach(chest, 'tv_pass', 'tv_passcard', [
  bar(0.074, 1.35, 0.147, 0.071, 0.09, 0.012, -0.16, -0.075),
]);
attach(chest, 'tv_pass_line', 'tv_equipment', [
  bar(0.068, 1.376, 0.155, 0.05, 0.012, 0.008, -0.16, -0.075),
]);

globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((data) => {
      this.result = data;
      this.onloadend?.();
    });
  }
};
const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
await writeFile(new URL('npc_tv_crew.glb', dir), Buffer.from(glb));
