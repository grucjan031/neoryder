// Skład metra run16: przód +X, peron po stronie +Z, podłoga na y = 0. Wymiary z train.json.
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { AnimationMixer, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { kit } from './_run16ModelKit.mjs';

export const T = JSON.parse(
  readFileSync(new URL('../../../src/data/metro/train.json', import.meta.url), 'utf8'),
);
const L = (T.cars * T.carLengthM + (T.cars - 1) * T.gangwayM) / 2;
const H = T.widthM / 2;
const W = T.wallM;
const CAB = 2;
const centers = Array.from(
  { length: T.cars },
  (_, i) => (i - (T.cars - 1) / 2) * (T.carLengthM + T.gangwayM),
);

/** Pas ściany na jednym boku; s = 1 strona peronu. */
const side = (k, id, s, x0, x1, y0, y1, out = 0, depth = W) => {
  const a = s * (H + out),
    b = s * (H + out - depth);
  k.span(id, x0, x1, y0, y1, Math.min(a, b), Math.max(a, b));
};

function wallPanel(k, s, x0, x1) {
  if (x1 - x0 < 0.01) return;
  side(k, 'mtr_white', s, x0, x1, -0.38, 0.6);
  side(k, 'mtr_yellow', s, x0, x1, 0.6, 0.76);
  side(k, 'mtr_white', s, x0, x1, 0.76, 0.86);
  side(k, 'mtr_white', s, x0, x1, 1.92, T.innerHeightM);
  const n = Math.max(1, Math.round((x1 - x0) / 1.7));
  const step = (x1 - x0) / n;
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step;
    side(k, 'mtr_black', s, Math.max(x0, x - 0.06), Math.min(x1, x + 0.06), 0.86, 1.92);
  }
  side(k, 'glass_clear', s, x0, x1, 0.86, 1.92, -0.04, 0.03);
}

function leaf(k, s, x0, x1, out) {
  const z = s * (H + out);
  const box = (id, a, b, y0, y1, d = 0.045, o = 0) =>
    k.span(id, a, b, y0, y1, Math.min(z + s * o, z + s * (o - d)), Math.max(z + s * o, z + s * (o - d)));
  box('mtr_yellow', x0, x1, 0.015, 0.8);
  box('mtr_yellow', x0, x1, 1.86, T.doorHeightM);
  box('mtr_yellow', x0, x0 + 0.12, 0.8, 1.86);
  box('mtr_yellow', x1 - 0.12, x1, 0.8, 1.86);
  box('glass_clear', x0 + 0.12, x1 - 0.12, 0.8, 1.86, 0.02, -0.012);
}

function bench(k, s, x0, x1) {
  const z0 = s * (H - W),
    z1 = s * (H - W - 0.46);
  const a = Math.min(z0, z1),
    b = Math.max(z0, z1);
  k.span('mtr_steel', x0 + 0.05, x1 - 0.05, 0, 0.3, Math.min(z0, z0 - s * 0.3), Math.max(z0, z0 - s * 0.3));
  k.span('mtr_navy', x0, x1, 0.36, 0.45, a, b);
  k.span('mtr_steel', x0, x1, 0.3, 0.36, a, b);
  const back = [z0, z0 - s * 0.07];
  k.span('mtr_navy', x0, x1, 0.45, 0.88, Math.min(...back), Math.max(...back));
  for (const x of [x0, x1]) k.cyl('mtr_yellow', x, T.innerHeightM / 2, z1, 0.018, T.innerHeightM, {}, 8);
}

function cab(k, dir) {
  const at = (back, hw, top, bottom) => {
    const x = dir * (L - back);
    const c = Math.min(0.34, hw * 0.25);
    const ring = [
      [x, bottom, -hw],
      [x, Math.max(bottom + 0.1, top - 0.32), -hw],
      [x, top, -hw + c],
      [x, top, hw - c],
      [x, Math.max(bottom + 0.1, top - 0.32), hw],
      [x, bottom, hw],
    ];
    // Kierunek obiegu zależy od końca składu, normalne zawsze na zewnątrz.
    return dir > 0 ? ring : ring.reverse();
  };
  const r = [
    at(CAB, H, T.roofTopM, -0.38),
    at(1.15, H, T.roofTopM - 0.03, -0.38),
    at(0.42, H - 0.1, 1.0, -0.38),
    at(0.06, H - 0.28, 0.72, -0.3),
    at(0, H - 0.36, 0.2, -0.26),
  ];
  k.loft('mtr_white', r.slice(0, 2));
  k.loft('mtr_black', r.slice(1, 3));
  k.loft('mtr_yellow', r.slice(2, 4));
  k.loft('mtr_white', r.slice(3, 5));
  const nose = r[4];
  const order = [...nose].reverse();
  k.quad('mtr_white', order[0], order[1], order[4], order[5]);
  k.quad('mtr_white', order[1], order[2], order[3], order[4]);
  // Boczna szyba maszynisty i żółty pas ciągnący się z wagonu.
  for (const s of [-1, 1]) {
    const a = dir * (L - CAB + 0.15),
      b = dir * (L - 1.2);
    side(k, 'mtr_black', s, Math.min(a, b), Math.max(a, b), 0.95, 1.9, 0.004, 0.02);
    const c = dir * (L - CAB),
      d = dir * (L - 0.95);
    side(k, 'mtr_yellow', s, Math.min(c, d), Math.max(c, d), 0.6, 0.76, 0.02, 0.04);
    // Reflektory i lampy skrajni.
    k.box('light_white', dir * (L - 0.005), 0.12, s * 0.78, 0.05, 0.13, 0.36);
    k.box('mtr_black', dir * (L - 0.02), 0.12, s * 0.78, 0.06, 0.21, 0.46);
  }
  // Wyświetlacz nad szybą: płaszczyzna równoległa do skosu czoła.
  const x0 = L - 1.06,
    x1 = L - 0.93,
    y0 = 2.5,
    y1 = 2.19,
    o = 0.03;
  const p = (x, y, z) => [dir * (x + o), y + o * 0.45, z];
  const z = -dir * 0.62;
  k.quad('screen_mtr_front', p(x1, y1, -z), p(x1, y1, z), p(x0, y0, z), p(x0, y0, -z));
  // Zderzak i sprzęg.
  k.box('mtr_black', dir * (L - 0.25), -0.5, 0, 0.5, 0.3, 2.1);
  k.box('mtr_steel', dir * (L - 0.05), -0.46, 0, 0.3, 0.2, 0.3);
  // Ściana działowa kabiny od strony pasażerów.
  const w = dir * (L - CAB);
  k.span('mtr_steel', Math.min(w, w - dir * 0.08), Math.max(w, w - dir * 0.08), 0, T.innerHeightM, -H + W, H - W);
  const f = w - dir * 0.085;
  k.span('mtr_black', Math.min(f, f - dir * 0.01), Math.max(f, f - dir * 0.01), 1, 1.8, -0.35, 0.35);
}

function roof(k, x0, x1) {
  const ring = (x) => [
    [x, 2.2, -H],
    [x, 2.44, -H + 0.06],
    [x, T.roofTopM - 0.05, -H + 0.36],
    [x, T.roofTopM, -0.7],
    [x, T.roofTopM, 0.7],
    [x, T.roofTopM - 0.05, H - 0.36],
    [x, 2.44, H - 0.06],
    [x, 2.2, H],
  ];
  k.loft('mtr_steel', [ring(x0), ring(x1)], false);
  // Zamknięcia dachu na końcach wagonu.
  for (const [x, flip] of [
    [x0, true],
    [x1, false],
  ]) {
    const r = ring(x);
    for (let i = 0; i < 3; i++) {
      const q = [r[i], r[i + 1], r[6 - i], r[7 - i]];
      k.quad('mtr_black', ...(flip ? q.reverse() : q));
    }
  }
  for (const d of [-4.2, 3.4]) k.box('mtr_steel', (x0 + x1) / 2 + d, T.roofTopM + 0.07, 0, 2.6, 0.16, 1.5);
}

function bogie(k, x) {
  k.box('mtr_black', x, -0.5, 0, 2.5, 0.2, 2.1);
  for (const dx of [-0.85, 0.85]) {
    for (const s of [-1, 1]) {
      k.cyl('mtr_steel', x + dx, -0.51, s * 0.76, 0.42, 0.12, { rx: Math.PI / 2 }, 20);
      k.cyl('mtr_black', x + dx, -0.51, s * 0.95, 0.16, 0.24, { rx: Math.PI / 2 }, 12);
    }
    k.cyl('mtr_black', x + dx, -0.51, 0, 0.08, 1.6, { rx: Math.PI / 2 }, 8);
  }
}

const skins = ['lind_skin'];
const outfits = [
  { top: 'mtr_navy', pants: 'mtr_black', tie: 'mtr_yellow', hair: 'tv_crop' },
  { top: 'mtr_black', pants: 'mtr_black', tie: 'mtr_navy', hair: 'tv_bun' },
  { top: 'mtr_steel', pants: 'mtr_navy', tie: 'mtr_navy', hair: 'tv_crop' },
];
/** Siedzący pasażerowie: poza klipu zapisana w siatce, bez szkieletów w grze. */
async function passengers(k, seats) {
  const dir = new URL('../../../public/assets/models/', import.meta.url);
  const load = async (file) =>
    new GLTFLoader().parseAsync(Uint8Array.from(await readFile(new URL(file, dir))).buffer, '');
  const { scene } = await load('npc_tv_crew.glb');
  const { animations } = await load('npc_anims.glb');
  const clip = animations.find((c) => c.name === 'Sitting_Idle_Loop');
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const v = new Vector3();
  for (const [i, seat] of seats.entries()) {
    const o = outfits[i % outfits.length];
    mixer.setTime((i * 0.37) % clip.duration);
    scene.updateMatrixWorld(true);
    const hips = scene.getObjectByName('DEF-hips') ?? scene.getObjectByName('DEF-spine');
    const hip = hips.getWorldPosition(new Vector3());
    const wear = {
      civ_skin: skins[0],
      civ_pants: o.pants,
      civ_boots: 'mtr_black',
      top_jacket: o.top,
      tv_face: 'mtr_black',
      tv_crop: 'mtr_black',
      ...(o.hair === 'tv_bun' ? { tv_bun: 'mtr_black' } : {}),
      tv_tie: o.tie,
    };
    scene.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const part = Object.keys(wear).find((p) => mesh.name === p || mesh.name.startsWith(`${p}_`));
      if (!part || mesh.name.startsWith('tv_pass')) return;
      const id = /shirt/.test(mesh.material.name) ? 'mtr_white' : wear[part];
      if (mesh.isSkinnedMesh) mesh.skeleton.update();
      const src = mesh.geometry;
      const index = src.index ? [...src.index.array] : [...Array(src.attributes.position.count).keys()];
      const points = [];
      const c = Math.cos(seat.yaw),
        n = Math.sin(seat.yaw);
      for (const j of index) {
        mesh.getVertexPosition(j, v);
        v.applyMatrix4(mesh.matrixWorld);
        const x = v.x - hip.x,
          z = v.z - hip.z;
        points.push(seat.x + x * c + z * n, v.y - hip.y + seat.y, seat.z - x * n + z * c);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(points, 3));
      g.computeVertexNormals();
      k.add(id, g);
    });
  }
}

export async function train() {
  const k = kit();
  const left = kit(),
    right = kit();
  const half = T.carLengthM / 2;
  const dw = T.doorWidthM / 2;
  const seats = [];
  for (const [i, c] of centers.entries()) {
    const x0 = i === 0 ? c - half + CAB : c - half;
    const x1 = i === T.cars - 1 ? c + half - CAB : c + half;
    k.span('mtr_rubber', x0, x1, -0.1, 0, -H + 0.02, H - 0.02);
    k.span('mtr_white', x0, x1, T.innerHeightM - 0.03, T.innerHeightM, -H + W, H - W);
    for (const z of [-0.62, 0.62])
      k.span('light_panel', x0 + 0.2, x1 - 0.2, T.innerHeightM - 0.06, T.innerHeightM - 0.03, z - 0.1, z + 0.1);
    k.span('mtr_black', c - half + 0.5, c + half - 0.5, -0.8, -0.1, -0.85, 0.85);
    roof(k, x0, x1);
    for (const dx of [-5.4, 5.4]) bogie(k, c + dx);
    const cuts = T.doorX.map((d) => c + d);
    for (const s of [-1, 1]) {
      let from = x0;
      for (const d of cuts) {
        wallPanel(k, s, from, d - dw);
        side(k, 'mtr_white', s, d - dw, d + dw, T.doorHeightM, T.innerHeightM);
        side(k, 'mtr_steel', s, d - dw, d + dw, -0.38, 0);
        // Listwa progu i lampka nad drzwiami.
        side(k, 'neon_amber', s, d - 0.2, d + 0.2, 2.15, 2.19, 0.012, 0.02);
        for (const e of [-1, 1]) {
          const a = d + e * dw;
          side(k, 'mtr_black', s, Math.min(a, a + e * 0.05), Math.max(a, a + e * 0.05), 0, T.doorHeightM, 0.004, W + 0.01);
        }
        if (s > 0) {
          leaf(left, s, d - dw, d, 0.05);
          leaf(right, s, d, d + dw, 0.05);
        } else {
          leaf(k, s, d - dw, d - 0.005, 0.02);
          leaf(k, s, d + 0.005, d + dw, 0.02);
        }
        from = d + dw;
      }
      wallPanel(k, s, from, x1);
      for (const [a, b] of [
        [cuts[0] + dw + 0.25, cuts[1] - dw - 0.25],
        [cuts[1] + dw + 0.25, cuts[2] - dw - 0.25],
      ]) {
        bench(k, s, a, b);
        const mid = (a + b) / 2;
        const place = (off) =>
          seats.push({ x: mid + off, y: 0.56, z: s * (H - W - 0.24), yaw: s > 0 ? Math.PI : 0 });
        if ((i * 2 + (a > c ? 1 : 0) + (s > 0 ? 1 : 0)) % 2 === 0) place(-0.75);
        if ((i + (a > c ? 1 : 0)) % 2 === 0 && s < 0) place(0.6);
      }
    }
    for (const d of cuts) k.cyl('mtr_yellow', d, T.innerHeightM / 2, 0, 0.02, T.innerHeightM, {}, 10);
    for (const z of [-0.55, 0.55])
      k.cyl('mtr_yellow', (x0 + x1) / 2, 2.02, z, 0.016, x1 - x0 - 0.4, { rz: Math.PI / 2 }, 8);
    if (i < T.cars - 1) {
      // Przejście międzywagonowe: pełny mieszek, środek otwarty.
      const a = c + half - 0.02,
        b = a + T.gangwayM + 0.04;
      k.span('mtr_rubber', a, b, -0.1, 0, -H + 0.2, H - 0.2);
      k.span('mtr_black', a, b, 2.15, 2.5, -H + 0.16, H - 0.16);
      for (const s of [-1, 1])
        for (let r = 0; r < 4; r++) {
          const inset = r % 2 ? 0.2 : 0.12;
          const z = s * (H - inset);
          const w = (b - a) / 4;
          k.span('mtr_black', a + r * w, a + (r + 1) * w, -0.4, 2.2, Math.min(z, z - s * 0.28), Math.max(z, z - s * 0.28));
        }
    }
  }
  cab(k, 1);
  cab(k, -1);
  await passengers(k, seats);
  const root = k.finish('metro_train');
  root.add(left.finish('doors_left'), right.finish('doors_right'));
  return root;
}
