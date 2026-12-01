import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Box3, Matrix4, Quaternion, Vector3, Color } from 'three';

const root = 'public/assets/models';
export function modelFiles(dir = root) {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? modelFiles(join(dir, e.name))
        : e.name.endsWith('.glb')
          ? [join(dir, e.name)]
          : [],
    )
    .sort();
}
export const modelId = (file) =>
  'model/' + relative(root, file).split(sep).join('/');
export function chunks(bytes) {
  if (bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2)
    throw new Error('Niepoprawny nagłówek GLB');
  const end = 20 + bytes.readUInt32LE(12);
  return {
    doc: JSON.parse(bytes.toString('utf8', 20, end)),
    bin: bytes.subarray(end + 8),
  };
}
const size = (doc, p) =>
  doc.accessors[p.indices ?? p.attributes.POSITION].count;
function faces(doc, p) {
  const n = size(doc, p);
  return (p.mode ?? 4) === 4
    ? Math.floor(n / 3)
    : [5, 6].includes(p.mode)
      ? Math.max(0, n - 2)
      : 0;
}
function primitives(doc) {
  return (doc.nodes ?? []).flatMap(
    (n) => doc.meshes?.[n.mesh]?.primitives ?? [],
  );
}
export function modelCost(doc) {
  const parts = primitives(doc);
  const colors = (doc.materials ?? []).flatMap((m) =>
    [m.emissiveFactor, m.pbrMetallicRoughness?.baseColorFactor]
      .filter(Boolean)
      .map((c) => '#' + new Color(c[0], c[1], c[2]).getHexString()),
  );
  return {
    triangles: parts.reduce((v, p) => v + faces(doc, p), 0),
    draws: parts.length,
    colors,
  };
}
export function catalogCosts() {
  return Object.fromEntries(
    modelFiles().map((file) => {
      const name = basename(file, '.glb'),
        bytes = readFileSync(file),
        cost = modelCost(chunks(bytes).doc);
      if (!modelId(file).startsWith('model/city/'))
        cost.bounds = inspectModel(bytes, name).bounds;
      return [name, cost];
    }),
  );
}
// Wysokości w metrach, liczba trójkątów dla pojedynczej instancji.
export const categories = {
  bw: [0.05, 18, 40000],
  city: [0.03, 30, 40000],
  fus: [0.05, 45, 80000],
  lab: [0.04, 16, 40000],
  dock: [0.05, 26, 60000],
  power: [0.06, 45, 80000],
  build: [0.05, 50, 80000],
  enemy: [0.08, 8, 60000],
  weapon: [0.02, 2.5, 30000],
  other: [0.02, 50, 80000],
};
const pivotTolerance = 0.08,
  inwardLimit = 0.45;
function category(name) {
  if (
    /blade|blaster|launcher|crossbow|pistol|revolver|rifle|scatter|^smg$/.test(
      name,
    )
  )
    return 'weapon';
  const prefix = name.split('_')[0];
  return Object.hasOwn(categories, prefix) ? prefix : 'other';
}
function reader(doc, bin, id) {
  const a = doc.accessors[id],
    v = doc.bufferViews[a.bufferView];
  const spec = {
    5120: [1, 'readInt8'],
    5121: [1, 'readUInt8'],
    5122: [2, 'readInt16LE'],
    5123: [2, 'readUInt16LE'],
    5125: [4, 'readUInt32LE'],
    5126: [4, 'readFloatLE'],
  }[a.componentType];
  const stride =
    v.byteStride ?? spec[0] * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  return (i, k = 0) =>
    bin[spec[1]](
      (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + stride * i + k * spec[0],
    );
}
export function inspectModel(bytes, name) {
  const { doc, bin } = chunks(bytes),
    cat = category(name),
    [min, max, budget] = categories[cat];
  const findings = [],
    add = (rule, path, value) =>
      findings.push({ rule, path, value, severity: 'warn' });
  const costs = modelCost(doc),
    bounds = new Box3(),
    parts = [];
  const joints = new Set((doc.skins ?? []).flatMap((s) => s.joints));
  function visit(i, parent) {
    const n = doc.nodes[i],
      world = n.matrix
        ? new Matrix4().fromArray(n.matrix)
        : new Matrix4().compose(
            new Vector3(...(n.translation ?? [0, 0, 0])),
            new Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
            new Vector3(...(n.scale ?? [1, 1, 1])),
          );
    world.premultiply(parent);
    if (
      n.mesh === undefined &&
      !n.children?.length &&
      !joints.has(i) &&
      n.camera === undefined &&
      !n.extensions
    )
      add('emptyNode', 'nodes[' + i + ']', n.name ?? i);
    for (const [j, p] of (doc.meshes?.[n.mesh]?.primitives ?? []).entries()) {
      const path = 'nodes[' + i + '].primitives[' + j + ']',
        a = doc.accessors[p.attributes.POSITION],
        read = reader(doc, bin, p.attributes.POSITION);
      const points = Array.from({ length: a.count }, (_, idx) =>
        new Vector3(read(idx), read(idx, 1), read(idx, 2)).applyMatrix4(world),
      );
      for (const pt of points) bounds.expandByPoint(pt);
      parts.push({ points, p });
      const m = doc.materials?.[p.material];
      for (const tex of [
        m?.pbrMetallicRoughness?.baseColorTexture,
        m?.pbrMetallicRoughness?.metallicRoughnessTexture,
        m?.normalTexture,
        m?.emissiveTexture,
        m?.occlusionTexture,
      ].filter(Boolean)) {
        if (p.attributes['TEXCOORD_' + (tex.texCoord ?? 0)] === undefined) {
          add('missingUV', path, tex.texCoord ?? 0);
          break;
        }
      }
    }
    for (const child of n.children ?? []) visit(child, world);
  }
  for (const i of doc.scenes?.[doc.scene ?? 0]?.nodes ?? [])
    visit(i, new Matrix4());
  const center = bounds.getCenter(new Vector3()),
    dimensions = bounds.getSize(new Vector3()).toArray();
  let inward = 0,
    total = 0;
  const normal = new Vector3(),
    tmp = new Vector3(),
    out = new Vector3();
  for (const { points, p } of parts) {
    const idx =
      p.indices === undefined ? (i) => i : reader(doc, bin, p.indices);
    for (let i = 0; i < faces(doc, p); i++) {
      const strip = p.mode === 5,
        fan = p.mode === 6;
      const a = points[idx(fan ? 0 : strip ? i + (i % 2) : 3 * i)],
        b = points[idx(fan ? i + 1 : strip ? i + 1 - (i % 2) : 3 * i + 1)],
        c = points[idx(strip || fan ? i + 2 : 3 * i + 2)];
      normal.subVectors(b, a).cross(tmp.subVectors(c, a));
      if (normal.lengthSq() < 1e-16) continue;
      total++;
      if (normal.dot(out.subVectors(a, center)) < 0) inward++;
    }
  }
  if (!bounds.isEmpty() && Math.abs(bounds.min.y) > pivotTolerance)
    add('pivot', 'bounds.min.y', bounds.min.y);
  if (dimensions[1] < min || dimensions[1] > max)
    add('scale', 'height', dimensions[1]);
  if (costs.triangles > budget) add('triangles', 'meshes', costs.triangles);
  if (total && inward / total > inwardLimit)
    add('inwardNormals', 'meshes', inward / total);
  if (!['enemy', 'weapon'].includes(cat) && !/^fx_|^effect_/.test(name))
    for (const hex of new Set(costs.colors)) {
      const [r, g, b] = [1, 3, 5].map(
        (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
      );
      const h = new Color(r, g, b).getHSL({});
      const value = Math.max(r, g, b);
      if (
        value >= 0.5 &&
        (value - Math.min(r, g, b)) / value >= 0.55 &&
        [358.4, 186.1, 311.6].some(
          (c) =>
            Math.min(Math.abs(h.h * 360 - c), 360 - Math.abs(h.h * 360 - c)) <=
            13,
        )
      )
        add('forbiddenColor', 'materials', hex);
    }
  return {
    category: cat,
    bounds: bounds.isEmpty()
      ? undefined
      : { min: bounds.min.toArray(), max: bounds.max.toArray() },
    dimensions,
    triangles: costs.triangles,
    inwardFraction: total ? inward / total : 0,
    findings,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const counts = {},
    files = modelFiles();
  for (const f of files) {
    const result = inspectModel(readFileSync(f), basename(f, '.glb'));
    for (const v of result.findings) counts[v.rule] = (counts[v.rule] ?? 0) + 1;
  }
  console.log(JSON.stringify({ models: files.length, counts }, null, 2));
}
