// Migotanie wewnątrz modeli: node tools/maps/separateModelSeams.mjs [--dry] [--hanging] <model…>
// Gdy w jednym GLB dwa materiały mają nakładające się lica w jednej płaszczyźnie, mniejszy detal wysuwa się
// o 2 mm (razem ze ściankami, więc bryła zostaje zamknięta). Uruchamiaj po każdym eksporcie z Blendera,
// a po nim bakeDecorShapes. Lampy wiszące spodem w `y = 0` wymagają `--hanging`. Zmienia tylko pozycje wierzchołków i ich zakres, więc jest powtarzalne.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Box3, Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { chunks } from '../review/modelAudit.mjs';
import { MODEL_DIR } from './glbTriangles.mjs';

const LIFT_M = 0.002;
/** Lica bliżej siebie niż tyle z kilkunastu metrów zlewają się w buforze głębi. */
const PLANE_M = 0.0015;
/** Mniejszy wspólny obszar nie zajmuje na ekranie nawet kilku pikseli. */
const MIN_OVERLAP_M2 = 0.0001;
const PASSES = 6;

function readIndices(doc, bin, index, count) {
  if (index === undefined) return Array.from({ length: count }, (_, i) => i);
  const a = doc.accessors[index];
  const view = doc.bufferViews[a.bufferView];
  const [read, bytes] = {
    5121: ['readUInt8', 1],
    5123: ['readUInt16LE', 2],
    5125: ['readUInt32LE', 4],
  }[a.componentType];
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from({ length: a.count }, (_, i) =>
    bin[read](start + i * bytes),
  );
}

/** Siatki sceny: pozycje w układzie modelu, trójkąty i sposób zapisu wierzchołka z powrotem. */
function meshes(doc, bin) {
  const out = [];
  /** Siatka użyta przez kilka węzłów (lustrzane połówki) ma jedną wspólną tablicę przesunięć. */
  const moves = new Map();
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
      const a = doc.accessors[p.attributes.POSITION];
      const view = doc.bufferViews[a.bufferView];
      const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
      const stride = view.byteStride ?? 12;
      const points = Array.from({ length: a.count }, (_, i) =>
        new Vector3(
          bin.readFloatLE(start + i * stride),
          bin.readFloatLE(start + i * stride + 4),
          bin.readFloatLE(start + i * stride + 8),
        ).applyMatrix4(world),
      );
      if (!moves.has(p.attributes.POSITION))
        moves.set(p.attributes.POSITION, new Map());
      out.push({
        accessor: a,
        start,
        stride,
        points,
        material: doc.materials?.[p.material]?.name ?? '',
        indices: readIndices(doc, bin, p.indices, a.count),
        toLocal: new Matrix3().setFromMatrix4(world.clone().invert()),
        open: doc.materials?.[p.material]?.doubleSided === true,
        toWorld: new Matrix3().setFromMatrix4(world),
        moved: moves.get(p.attributes.POSITION),
      });
    }
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const root of doc.scenes[doc.scene ?? 0].nodes)
    visit(root, new Matrix4());
  return out;
}

/** Płaskie płaty: trójkąty jednego kawałka siatki o wspólnej płaszczyźnie. */
function patches(mesh, meshIndex) {
  const { points, indices } = mesh;
  const weld = new Map();
  const key = (p) =>
    `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
  const corner = points.map((p) => {
    const k = key(p);
    if (!weld.has(k)) weld.set(k, weld.size);
    return weld.get(k);
  });
  const parent = Array.from({ length: weld.size }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let t = 0; t < indices.length; t += 3)
    for (const k of [1, 2])
      parent[find(corner[indices[t + k]])] = find(corner[indices[t]]);
  // Kawałek z krawędzią użytą raz to otwarta blacha: materiał dwustronny widać na niej z obu stron.
  const edges = new Map();
  for (let t = 0; t < indices.length; t += 3)
    for (const k of [0, 1, 2]) {
      const [a, b] = [indices[t + k], indices[t + ((k + 1) % 3)]].map(
        (i) => corner[i],
      );
      const id = a < b ? `${a},${b}` : `${b},${a}`;
      edges.set(id, [(edges.get(id)?.[0] ?? 0) + 1, find(a)]);
    }
  const sheets = new Set(
    [...edges.values()].filter(([n]) => n === 1).map(([, piece]) => piece),
  );
  const out = new Map();
  const ab = new Vector3();
  const ac = new Vector3();
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => points[indices[t + k]]);
    const normal = ab.subVectors(b, a).cross(ac.subVectors(c, a)).clone();
    const area = normal.length() / 2;
    if (area < 1e-8) continue;
    normal.normalize();
    const d = normal.dot(a);
    const id = `${find(corner[indices[t]])}:${normal
      .toArray()
      .map((v) => Math.round(v * 500))
      .join(',')}:${Math.round(d / PLANE_M)}`;
    const patch = out.get(id) ?? {
      mesh: meshIndex,
      material: mesh.material,
      normal,
      d,
      area: 0,
      triangles: [],
      corners: new Set(),
      piece: find(corner[indices[t]]),
      open: mesh.open && sheets.has(find(corner[indices[t]])),
    };
    patch.area += area;
    patch.triangles.push([a, b, c]);
    for (const k of [0, 1, 2]) patch.corners.add(corner[indices[t + k]]);
    out.set(id, patch);
  }
  const list = [...out.values()];
  if (mesh.open)
    for (const patch of out.values())
      if (sheets.has(patch.piece))
        list.push({
          ...patch,
          normal: patch.normal.clone().negate(),
          d: -patch.d,
          flipped: true,
        });
  return { list, corner };
}

/** Wspólne pole dwóch trójkątów w płaszczyźnie `normal` (obcinanie wielokąta). */
function overlap(one, two, u, v) {
  const flat = (tri) => tri.map((p) => [p.dot(u), p.dot(v)]);
  const cross = (a, b, p) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  let shape = flat(one);
  const clip = flat(two);
  if (cross(clip[0], clip[1], clip[2]) < 0) clip.reverse();
  for (let i = 0; i < 3 && shape.length; i++) {
    const [a, b] = [clip[i], clip[(i + 1) % 3]];
    const next = [];
    for (let k = 0; k < shape.length; k++) {
      const [p, q] = [shape[k], shape[(k + 1) % shape.length]];
      const [sp, sq] = [cross(a, b, p), cross(a, b, q)];
      if (sp >= 0) next.push(p);
      if (sp * sq < 0) {
        const t = sp / (sp - sq);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    shape = next;
  }
  let area = 0;
  for (let k = 0; k < shape.length; k++) {
    const [p, q] = [shape[k], shape[(k + 1) % shape.length]];
    area += p[0] * q[1] - p[1] * q[0];
  }
  return Math.abs(area) / 2;
}

function shared(one, two) {
  const u = new Vector3(
    ...(Math.abs(one.normal.y) < 0.9 ? [0, 1, 0] : [1, 0, 0]),
  )
    .cross(one.normal)
    .normalize();
  const v = new Vector3().crossVectors(one.normal, u);
  let sum = 0;
  for (const a of one.triangles)
    for (const b of two.triangles) {
      sum += overlap(a, b, u, v);
      if (sum > MIN_OVERLAP_M2) return true;
    }
  return false;
}

/** Zwraca `{ bytes, lifted }`: nowy plik i listę wysuniętych płatów. */
export function separateModelSeams(bytes, { hanging = false } = {}) {
  const { doc, bin: source } = chunks(bytes);
  const bin = Buffer.from(source);
  const list = meshes(doc, bin);
  const middle = new Box3()
    .setFromPoints(list.flatMap((mesh) => mesh.points))
    .getCenter(new Vector3());
  const lifted = [];
  let corners = [];
  const lift = (patch) => {
    const mesh = list[patch.mesh];
    const shift = patch.normal
      .clone()
      .multiplyScalar(LIFT_M)
      .applyMatrix3(mesh.toLocal);
    const twins = list.filter((other) => other.moved === mesh.moved);
    const world = twins.map((other) =>
      shift.clone().applyMatrix3(other.toWorld),
    );
    for (const [i, c] of corners[patch.mesh].entries()) {
      if (!patch.corners.has(c)) continue;
      mesh.moved.set(i, (mesh.moved.get(i) ?? new Vector3()).add(shift));
      for (const [k, other] of twins.entries()) other.points[i].add(world[k]);
    }
    lifted.push(`${patch.material} ${patch.area.toFixed(4)} m²`);
  };
  for (let pass = 0; pass < PASSES; pass++) {
    const byPlane = new Map();
    const steps = [];
    corners = [];
    for (const [i, mesh] of list.entries()) {
      const { list: flat, corner } = patches(mesh, i);
      corners.push(corner);
      for (const patch of flat) {
        // Spodów stojących na podłodze nikt nie widzi, a wysunięte weszłyby pod posadzkę.
        if (!hanging && patch.normal.y < -0.99 && Math.abs(patch.d) < 0.01)
          continue;
        // Próg równo z posadzką migotałby z nią na każdej mapie.
        if (!pass && patch.normal.y > 0.99 && Math.abs(patch.d) < PLANE_M)
          steps.push(patch);
        const cell = Math.round(patch.d / 0.01);
        for (const c of [cell - 1, cell, cell + 1]) {
          const k = `${patch.normal.toArray().map((x) => Math.round(x * 50))}:${c}`;
          if (!byPlane.has(k)) byPlane.set(k, []);
          byPlane.get(k).push(patch);
        }
      }
    }
    const raise = new Set(steps);
    for (const group of byPlane.values()) {
      if (new Set(group.map((p) => p.material)).size < 2) continue;
      for (let i = 1; i < group.length; i++)
        for (let k = 0; k < i; k++) {
          const [a, b] = [group[i], group[k]];
          if (
            a.material === b.material ||
            Math.abs(a.d - b.d) > PLANE_M ||
            a.normal.dot(b.normal) < 0.9999 ||
            // Blachę widoczną z obu stron wysuwa się tylko na zewnątrz modelu.
            ((a.flipped || b.flipped) && b.d <= middle.dot(b.normal)) ||
            (a.flipped && b.flipped) ||
            raise.has(a) ||
            raise.has(b) ||
            !shared(a, b)
          )
            continue;
          // Zamierzona nakładka zostaje na wierzchu; przy remisie wygrywa mniejszy detal.
          const gap = a.d - b.d;
          raise.add(
            Math.abs(gap) > PLANE_M / 4
              ? gap > 0
                ? a
                : b
              : a.area < b.area
                ? a
                : b,
          );
        }
    }
    if (!raise.size) break;
    for (const patch of raise) lift(patch);
  }
  const done = new Set();
  for (const { accessor, start, stride, moved } of list) {
    if (!moved.size || done.has(accessor)) continue;
    done.add(accessor);
    for (const [i, shift] of moved)
      for (const k of [0, 1, 2]) {
        const at = start + i * stride + k * 4;
        bin.writeFloatLE(bin.readFloatLE(at) + shift.getComponent(k), at);
      }
    for (const k of [0, 1, 2]) {
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i < accessor.count; i++) {
        const value = bin.readFloatLE(start + i * stride + k * 4);
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
      accessor.min[k] = low;
      accessor.max[k] = high;
    }
  }
  let json = Buffer.from(JSON.stringify(doc));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + json.length + bin.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(bin.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  return { bytes: Buffer.concat([head, json, binHead, bin]), lifted };
}

if (process.argv[1]?.endsWith('separateModelSeams.mjs')) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { dry: { type: 'boolean' }, hanging: { type: 'boolean' } },
  });
  if (!positionals.length)
    throw new Error('Użycie: node tools/maps/separateModelSeams.mjs <model…>');
  for (const model of positionals) {
    const file = `${MODEL_DIR}${model}.glb`;
    const { bytes, lifted } = separateModelSeams(readFileSync(file), values);
    console.log(
      `${model}: wysunięte lica ${lifted.length}${lifted.length ? ` (${[...new Set(lifted.map((l) => l.split(' ')[0]))].join(', ')})` : ''}`,
    );
    if (lifted.length && !values.dry) writeFileSync(file, bytes);
  }
}
