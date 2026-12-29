import { writeFile } from 'node:fs/promises';
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ExtrudeGeometry,
  CylinderGeometry,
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
export function bladeModel(name, length) {
  const root = new Group();
  root.name = name;
  const blade = new Group();
  blade.name = 'blade';
  blade.position.z = -0.135;
  root.add(blade);
  const tip = new Group();
  tip.name = 'blade_tip';
  tip.position.z = -length;
  blade.add(tip);
  const parts = new Map();
  function add(parent, m, g) {
    const key = parent.name + m.uuid;
    if (!parts.has(key)) parts.set(key, { parent, m, geometries: [] });
    parts.get(key).geometries.push(g.index ? g.toNonIndexed() : g);
  }
  // Przekrój płazu w płaszczyźnie długości i szerokości klingi, w milimetrach.
  function plate(m, points, thickness) {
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
      .translate(0, 0, -thickness / 2)
      .rotateY(Math.PI / 2)
      .scale(0.001, 0.001, 0.001);
    add(blade, m, geo);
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
  async function save() {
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
      new URL('../public/assets/models/' + name + '.glb', import.meta.url),
      new Uint8Array(data),
    );
  }
  return { blade, plate, ring, save };
}

export function alloy(color, emissive = 0) {
  const material = new MeshStandardMaterial({
    color,
    emissive,
    roughness: 0.46,
    metalness: 0.24,
  });
  material.name = 'mat_weapon_ceramic';
  return material;
}
