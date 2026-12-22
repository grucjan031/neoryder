// Budowa GLB stacji Rondo Zenit: części łączone według materiału, zapis i pomiar obwiedni.
import { format } from 'prettier';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const materials = new Map();
function material(id) {
  if (!materials.has(id)) {
    const m = new MeshStandardMaterial({ color: '#8b93a3' });
    m.name = `mat_${id}`;
    materials.set(id, m);
  }
  return materials.get(id);
}
const plain = (g) => {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes))
    if (!['position', 'normal', 'uv'].includes(name)) out.deleteAttribute(name);
  if (!out.attributes.uv)
    out.setAttribute(
      'uv',
      new Float32BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2),
    );
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
};

export function kit() {
  const parts = new Map();
  const k = {
    add(id, g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
      g.rotateX(rx);
      g.rotateY(ry);
      g.rotateZ(rz);
      g.translate(x, y, z);
      if (!parts.has(id)) parts.set(id, []);
      parts.get(id).push(plain(g));
      return k;
    },
    /** Prostopadłościan po granicach osi: czytelne styki bez szczelin. */
    span: (id, x0, x1, y0, y1, z0, z1) =>
      k.add(id, new BoxGeometry(x1 - x0, y1 - y0, z1 - z0), {
        x: (x0 + x1) / 2,
        y: (y0 + y1) / 2,
        z: (z0 + z1) / 2,
      }),
    box: (id, x, y, z, w, h, d, rot = {}) =>
      k.add(id, new BoxGeometry(w, h, d), { x, y, z, ...rot }),
    cyl: (id, x, y, z, r, h, rot = {}, seg = 16, r2 = r) =>
      k.add(id, new CylinderGeometry(r, r2, h, seg), { x, y, z, ...rot }),
    /** Czworokąt a-b-c-d przeciwnie do ruchu wskazówek, z UV 0..1. */
    quad(id, a, b, c, d) {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.setAttribute('uv', new Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2));
      g.computeVertexNormals();
      return k.add(id, g);
    },
    /** Wielokąt w płaszczyźnie XY wyciągnięty od z0 do z1. */
    prism(id, points, z0, z1) {
      const g = new ExtrudeGeometry(new Shape(points.map(([x, y]) => ({ x, y }))), {
        depth: z1 - z0,
        bevelEnabled: false,
      });
      return k.add(id, g, { z: z0 });
    },
    flat: (id, shape, rot = {}) => k.add(id, new ShapeGeometry(shape, 48), rot),
    /** Powłoka z przekrojów o tej samej liczbie punktów [x, y, z]; `closed` domyka obwód. */
    loft(id, rings, closed = true) {
      for (let i = 1; i < rings.length; i++) {
        const a = rings[i - 1],
          b = rings[i];
        const n = closed ? a.length : a.length - 1;
        for (let j = 0; j < n; j++) {
          const m = (j + 1) % a.length;
          k.quad(id, a[j], a[m], b[m], b[j]);
        }
      }
      return k;
    },
    parts,
    /** Dokłada części innego zestawu obrócone o `ry` wokół osi Y. */
    merge(other, ry = 0) {
      for (const [id, geoms] of other.parts)
        for (const g of geoms) k.add(id, g.clone(), { ry });
      return k;
    },
    finish(name) {
      const root = new Group();
      if (name) root.name = name;
      for (const [id, geoms] of parts) root.add(new Mesh(mergeGeometries(geoms), material(id)));
      return root;
    },
  };
  return k;
}

export async function writeModels(models) {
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
  const boundsPath = new URL('../../../src/data/render/mapModelBounds.json', import.meta.url);
  const table = JSON.parse(readFileSync(boundsPath, 'utf8'));
  for (const [name, make] of Object.entries(models)) {
    const root = await make();
    const bytes = await new GLTFExporter().parseAsync(root, { binary: true });
    writeFileSync(new URL(`${name}.glb`, out), Buffer.from(bytes));
    const bounds = new Box3().setFromObject(root);
    const xyz = (v) => v.toArray().map((n) => Number(n.toFixed(4)));
    const used = new Set();
    let triangles = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      used.add(o.material.name);
      triangles += o.geometry.attributes.position.count / 3;
    });
    table[name] = { min: xyz(bounds.min), max: xyz(bounds.max), materials: [...used].sort() };
    console.log(name, xyz(bounds.min), xyz(bounds.max), `${triangles} tri`, `${(bytes.byteLength / 1024) | 0} KB`);
  }
  writeFileSync(boundsPath, await format(JSON.stringify(table, null, 2), { parser: 'json', singleQuote: true }));
}
