// Obwiednie modeli natury z Blendera (nat_*.glb) do src/data/render/mapModelBounds.json.
// node tools/arenas/run/_natBounds.mjs — czyta JSON z GLB (min/max akcesorów POSITION z transformacjami węzłów).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';

const root = (p) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const dir = root('public/assets/models/city');
const boundsPath = root('src/data/render/mapModelBounds.json');
const bounds = JSON.parse(readFileSync(boundsPath, 'utf8'));
const r4 = (v) => Math.round(v * 10000) / 10000;

for (const file of readdirSync(dir).filter((f) => /^nat_.*\.glb$/.test(f))) {
  const buf = readFileSync(`${dir}/${file}`);
  const len = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  const box = new Box3();
  const materials = new Set();
  const visit = (index, parent) => {
    const node = gltf.nodes[index];
    const local = new Matrix4();
    if (node.matrix) local.fromArray(node.matrix);
    else
      local.compose(
        new Vector3(...(node.translation ?? [0, 0, 0])),
        new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
        new Vector3(...(node.scale ?? [1, 1, 1])),
      );
    const world = parent.clone().multiply(local);
    if (node.mesh !== undefined)
      for (const prim of gltf.meshes[node.mesh].primitives) {
        const acc = gltf.accessors[prim.attributes.POSITION];
        const b = new Box3(new Vector3(...acc.min), new Vector3(...acc.max));
        box.union(b.applyMatrix4(world));
        if (prim.material !== undefined)
          materials.add(gltf.materials[prim.material].name);
      }
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const n of gltf.scenes[gltf.scene ?? 0].nodes) visit(n, new Matrix4());
  const id = file.replace(/\.glb$/, '');
  bounds[id] = {
    min: box.min.toArray().map(r4),
    max: box.max.toArray().map(r4),
    materials: [...materials].map((m) =>
      m.startsWith('mat_') ? m : `mat_${m}`,
    ),
  };
  console.log(
    id,
    bounds[id].min,
    bounds[id].max,
    bounds[id].materials.join(','),
  );
}
const lines = Object.entries(bounds).map(
  ([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`,
);
writeFileSync(boundsPath, `{\n${lines.join(',\n')}\n}\n`);
