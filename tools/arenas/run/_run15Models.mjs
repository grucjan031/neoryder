// Own club props for run15 (klub PULS). Geometry is merged per material before GLB export.
// node tools/arenas/run/_run15Models.mjs → public/assets/models/city/dc_*.glb + mapModelBounds.json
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
  metal: '#3d475c',
  chrome: '#aab4c8',
  mirror: '#d6deef',
  lacquer: '#16181f',
  rubber: '#262b34',
  velvet: '#4b3a7a',
  fabric: '#2c3346',
  coat_a: '#3a3f52',
  coat_b: '#4d4058',
  coat_c: '#5a5040',
  glass_amber: '#c98a2a',
  glass_green: '#4f9a3c',
  glass_violet: '#6a4fc0',
  neon_amber: '#ffae1a',
  neon_violet: '#8a5cff',
  neon_blue: '#3d7bff',
  light_panel: '#fff1d6',
};
const emissive = new Set([
  'neon_amber',
  'neon_violet',
  'neon_blue',
  'light_panel',
  'glass_amber',
  'glass_green',
  'glass_violet',
]);
const materials = new Map();
function material(id) {
  if (!materials.has(id)) {
    const shiny = ['chrome', 'mirror', 'lacquer'].includes(id);
    const m = new MeshStandardMaterial({
      color: colors[id],
      roughness: shiny ? 0.18 : 0.7,
      metalness: id === 'mirror' ? 0.9 : shiny || id === 'metal' ? 0.55 : 0.1,
    });
    // Nazwy materiałów muszą istnieć w rejestrze stylu gry (render/materials.ts).
    const alias = {
      chrome: 'trim',
      mirror: 'dc_mirror_tiles',
      velvet: 'dc_velvet_upholstery',
      coat_a: 'fabric',
      coat_b: 'dc_velvet_upholstery',
      coat_c: 'plastic',
      glass_amber: 'neon_amber',
      glass_green: 'neon_green',
      glass_violet: 'neon_violet',
    };
    m.name = 'mat_' + (alias[id] ?? id);
    if (emissive.has(id)) {
      m.emissive.set(colors[id]);
      m.emissiveIntensity = id.startsWith('glass') ? 0.45 : 0.8;
    }
    if (id === 'mirror') {
      m.emissive.set('#8a96b4');
      m.emissiveIntensity = 0.25;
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
    cyl: (x, y, z, r, h, id, rx = 0, seg = 14, r2 = r) =>
      add(new CylinderGeometry(r, r2, h, seg), id, x, y, z, rx),
    ball: (x, y, z, r, id, w = 12, h = 8) =>
      add(new SphereGeometry(r, w, h), id, x, y, z),
    ring: (x, y, z, r, t, id, rx = 0, ry = 0) =>
      add(new TorusGeometry(r, t, 6, 24), id, x, y, z, rx, ry),
    finish() {
      const root = new Group();
      for (const [id, geoms] of parts)
        root.add(new Mesh(mergeGeometries(geoms), material(id)));
      return root;
    },
  };
}

/** Kula lustrzana: pręt od sufitu (origin na górze pręta, kula 2,1 m niżej). */
function mirrorBall() {
  const k = kit();
  k.cyl(0, -0.6, 0, 0.025, 1.2, 'chrome');
  k.cyl(0, -1.22, 0, 0.09, 0.08, 'metal');
  // Low-poly faceted sphere reads as mirror tiles under flat shading.
  k.ball(0, -1.95, 0, 0.72, 'mirror', 18, 12);
  k.ring(0, -1.95, 0, 0.73, 0.012, 'chrome', Math.PI / 2);
  return k.finish();
}

function barStool() {
  const k = kit();
  k.cyl(0, 0.015, 0, 0.22, 0.03, 'chrome', 0, 18);
  k.cyl(0, 0.38, 0, 0.035, 0.72, 'chrome');
  k.ring(0, 0.3, 0, 0.17, 0.012, 'chrome', Math.PI / 2);
  k.cyl(0, 0.76, 0, 0.2, 0.09, 'velvet', 0, 18);
  k.ring(0, 0.715, 0, 0.2, 0.01, 'neon_violet', Math.PI / 2);
  return k.finish();
}

/** Kanapa VIP w kształcie U, otwarta na +Z; 3,2 × 2,4 m. */
function sofaU() {
  const k = kit();
  const seat = (x, z, w, d) => {
    k.box(x, 0.16, z, w, 0.32, d, 'lacquer');
    k.box(x, 0.4, z, w - 0.04, 0.16, d - 0.04, 'velvet');
  };
  seat(0, -0.85, 3.2, 0.7);
  seat(-1.25, 0.35, 0.7, 1.7);
  seat(1.25, 0.35, 0.7, 1.7);
  k.box(0, 0.62, -1.12, 3.2, 0.62, 0.16, 'velvet');
  k.box(-1.52, 0.62, 0.2, 0.16, 0.62, 2.0, 'velvet');
  k.box(1.52, 0.62, 0.2, 0.16, 0.62, 2.0, 'velvet');
  for (const x of [-1.2, -0.4, 0.4, 1.2])
    k.ball(x, 0.75, -1.04, 0.035, 'chrome', 6, 4);
  k.box(0, 0.94, -1.12, 3.2, 0.04, 0.18, 'lacquer');
  k.box(0, 0.04, -1.18, 3.1, 0.02, 0.03, 'neon_violet');
  return k.finish();
}

function loungeTable() {
  const k = kit();
  k.box(0, 0.2, 0, 1.0, 0.36, 0.5, 'lacquer');
  k.box(0, 0.4, 0, 1.3, 0.05, 0.72, 'lacquer');
  k.box(0, 0.372, 0.36, 1.26, 0.012, 0.012, 'neon_amber');
  k.box(0, 0.372, -0.36, 1.26, 0.012, 0.012, 'neon_amber');
  return k.finish();
}

function cocktailTable() {
  const k = kit();
  k.cyl(0, 0.02, 0, 0.3, 0.04, 'metal', 0, 18);
  k.cyl(0, 0.55, 0, 0.05, 1.05, 'chrome');
  k.cyl(0, 1.08, 0, 0.42, 0.04, 'lacquer', 0, 24);
  k.ring(0, 1.06, 0, 0.42, 0.012, 'neon_amber', Math.PI / 2);
  return k.finish();
}

/** Kolumna głośnikowa 1,1 × 2,4 × 0,9; przód +Z. */
function speaker() {
  const k = kit();
  k.box(0, 1.2, 0, 1.1, 2.4, 0.9, 'rubber');
  k.box(0, 1.2, 0.452, 1.04, 2.32, 0.01, 'fabric');
  for (const [y, r] of [
    [0.55, 0.34],
    [1.32, 0.34],
    [1.95, 0.16],
  ]) {
    k.cyl(0, y, 0.46, r, 0.04, 'metal', Math.PI / 2, 20);
    k.cyl(0, y, 0.48, r * 0.45, 0.03, 'rubber', Math.PI / 2, 14);
    k.ring(0, y, 0.47, r, 0.018, 'chrome', 0);
  }
  k.box(0, 2.25, 0.46, 0.5, 0.03, 0.01, 'neon_blue');
  return k.finish();
}

/** Konsola DJ-a 2,6 × 1,05 × 0,9; przód (widownia) +Z. */
function djConsole() {
  const k = kit();
  k.box(0, 0.5, 0, 2.6, 1.0, 0.9, 'lacquer');
  k.box(0, 1.03, -0.05, 2.5, 0.06, 0.78, 'metal');
  k.box(0, 0.55, 0.455, 2.5, 0.04, 0.01, 'neon_violet');
  k.box(0, 0.25, 0.455, 2.5, 0.03, 0.01, 'neon_blue');
  for (const x of [-0.82, 0.82]) {
    k.box(x, 1.09, -0.05, 0.7, 0.06, 0.6, 'rubber');
    k.cyl(x, 1.13, -0.05, 0.25, 0.025, 'metal', 0, 24);
    k.cyl(x, 1.15, -0.05, 0.04, 0.02, 'light_panel', 0, 10);
    k.ring(x, 1.14, -0.05, 0.25, 0.008, 'neon_amber', Math.PI / 2);
  }
  k.box(0, 1.1, -0.05, 0.6, 0.08, 0.5, 'rubber');
  for (let i = 0; i < 4; i++)
    k.box(-0.18 + i * 0.12, 1.15, -0.05, 0.03, 0.02, 0.32, 'neon_amber');
  k.box(0, 1.42, -0.38, 0.55, 0.36, 0.03, 'light_panel', -0.35);
  return k.finish();
}

/** Regał zaplecza baru 4 × 2,4 × 0,4 z butelkami; przód +Z. */
function bottleShelf() {
  const k = kit();
  k.box(0, 1.2, -0.17, 4, 2.4, 0.06, 'lacquer');
  const glass = ['glass_amber', 'glass_green', 'glass_violet', 'glass_amber'];
  for (const [i, y] of [0.85, 1.4, 1.95].entries()) {
    k.box(0, y, 0, 4, 0.04, 0.4, 'chrome');
    k.box(0, y + 0.03, 0.19, 4, 0.012, 0.012, 'neon_amber');
    for (let b = 0; b < 15; b++) {
      const x = -1.82 + b * 0.26 + ((b * 7 + i * 3) % 5) * 0.012;
      const tall = 0.24 + ((b * 5 + i) % 4) * 0.04;
      const id = glass[(b + i * 2) % glass.length];
      k.cyl(x, y + 0.02 + tall / 2, 0.02, 0.045, tall, id, 0, 8);
      k.cyl(x, y + 0.02 + tall + 0.05, 0.02, 0.014, 0.1, id, 0, 6);
    }
  }
  k.box(0, 0.4, 0.02, 4, 0.8, 0.36, 'lacquer');
  k.box(0, 0.78, 0.2, 4, 0.02, 0.02, 'neon_violet');
  return k.finish();
}

/** Słupki z liną aksamitną, 1,8 m szerokości wzdłuż X. */
function velvetRope() {
  const k = kit();
  for (const x of [-0.9, 0.9]) {
    k.cyl(x, 0.02, 0, 0.16, 0.04, 'chrome', 0, 16);
    k.cyl(x, 0.48, 0, 0.03, 0.92, 'chrome');
    k.ball(x, 0.96, 0, 0.05, 'chrome', 8, 6);
  }
  k.box(0, 0.86, 0, 1.8, 0.05, 0.05, 'velvet');
  k.box(0, 0.8, 0, 0.9, 0.05, 0.05, 'velvet');
  return k.finish();
}

/** Wieszak szatni z płaszczami, 3 m wzdłuż X. */
function coatRack() {
  const k = kit();
  for (const x of [-1.45, 1.45]) k.box(x, 0.9, 0, 0.05, 1.8, 0.05, 'chrome');
  k.box(0, 1.78, 0, 3, 0.04, 0.04, 'chrome');
  const coats = ['coat_a', 'coat_b', 'coat_c', 'coat_a', 'coat_b'];
  for (let i = 0; i < 11; i++) {
    const x = -1.3 + i * 0.26;
    const id = coats[(i * 3) % coats.length];
    const len = 0.85 + ((i * 7) % 4) * 0.08;
    k.box(
      x,
      1.74 - len / 2,
      0,
      0.09,
      len,
      0.48,
      id,
      0,
      0,
      ((i % 3) - 1) * 0.04,
    );
  }
  return k.finish();
}

/** Ruchoma głowa reflektora pod kratownicą (origin = mocowanie). */
function movingHead() {
  const k = kit();
  k.box(0, -0.06, 0, 0.32, 0.12, 0.22, 'metal');
  k.box(0, -0.3, 0, 0.05, 0.36, 0.28, 'metal');
  k.cyl(0, -0.42, 0.05, 0.13, 0.3, 'rubber', Math.PI / 2.6, 14);
  k.cyl(0, -0.49, 0.2, 0.1, 0.02, 'light_panel', Math.PI / 2.6, 14);
  return k.finish();
}

export const MODELS = {
  dc_mirror_ball: mirrorBall,
  dc_bar_stool: barStool,
  dc_sofa_u: sofaU,
  dc_lounge_table: loungeTable,
  dc_cocktail_table: cocktailTable,
  dc_speaker: speaker,
  dc_dj_console: djConsole,
  dc_bottle_shelf: bottleShelf,
  dc_velvet_rope: velvetRope,
  dc_coat_rack: coatRack,
  dc_moving_head: movingHead,
};

export async function buildClubModels() {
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
  for (const [name, make] of Object.entries(MODELS)) {
    const root = make();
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
    console.log(name, xyz(bounds.min), xyz(bounds.max));
  }
  writeFileSync(boundsPath, boundsText);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await buildClubModels();
