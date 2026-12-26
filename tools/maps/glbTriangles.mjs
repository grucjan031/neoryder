import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { chunks } from '../review/modelAudit.mjs';

export const MODEL_DIR = 'public/assets/models/city/';

/**
 * Materiały miękkie albo niematerialne: kula przelatuje przez liście, płatki i taflę wody,
 * a zatrzymują ją pień, donica i skała.
 */
export const SOFT_MATERIALS =
  /^(mat_bio_(leaf|petal|water|foam)|mat_canal_water|nat_pine$|nat_lichen)/;

const READERS = {
  5120: ['readInt8', 1],
  5121: ['readUInt8', 1],
  5122: ['readInt16LE', 2],
  5123: ['readUInt16LE', 2],
  5125: ['readUInt32LE', 4],
  5126: ['readFloatLE', 4],
};

function accessor(doc, bin, index, width) {
  const a = doc.accessors[index];
  const view = doc.bufferViews[a.bufferView];
  const [read, bytes] = READERS[a.componentType];
  const stride = view.byteStride ?? bytes * width;
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Float64Array(a.count * width);
  for (let i = 0; i < a.count; i++)
    for (let k = 0; k < width; k++)
      out[i * width + k] = bin[read](start + i * stride + k * bytes);
  return out;
}

/** Trójkąty GLB w układzie modelu, bez tekstur (działa w Node). Zwraca `[ax, ay, az, bx, …]`. */
export function glbTriangles(model, { soft = false } = {}) {
  const out = [];
  for (const part of glbParts(model))
    if (soft || !SOFT_MATERIALS.test(part.material))
      for (const v of part.triangles) out.push(v);
  return new Float32Array(out);
}

/** Te same trójkąty osobno dla każdego materiału: `[{ material, doubleSided, triangles }]`. */
export function glbParts(model) {
  const { doc, bin } = chunks(readFileSync(`${MODEL_DIR}${model}.glb`));
  const parts = new Map();
  const v = new Vector3();
  const visit = (index, parent) => {
    const node = doc.nodes[index];
    const local = node.matrix
      ? new Matrix4().fromArray(node.matrix)
      : new Matrix4().compose(
          new Vector3(...(node.translation ?? [0, 0, 0])),
          new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
          new Vector3(...(node.scale ?? [1, 1, 1])),
        );
    const world = parent.clone().multiply(local);
    for (const p of doc.meshes?.[node.mesh]?.primitives ?? []) {
      if ((p.mode ?? 4) !== 4) continue;
      const { name: material = '', doubleSided = false } =
        doc.materials?.[p.material] ?? {};
      if (!parts.has(material))
        parts.set(material, { material, doubleSided, triangles: [] });
      const out = parts.get(material).triangles;
      const position = accessor(doc, bin, p.attributes.POSITION, 3);
      const order =
        p.indices === undefined
          ? Array.from({ length: position.length / 3 }, (_, i) => i)
          : accessor(doc, bin, p.indices, 1);
      for (const i of order) {
        v.fromArray(position, i * 3).applyMatrix4(world);
        out.push(v.x, v.y, v.z);
      }
    }
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const root of doc.scenes[doc.scene ?? 0].nodes)
    visit(root, new Matrix4());
  return [...parts.values()];
}
