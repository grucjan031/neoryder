import {
  AmbientLight,
  Box3,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Object3D } from 'three';
import { bladeDefinitions } from '../../src/combat/melee/bladeSchema';
import {
  weaponDefinitions,
  weaponModelOf,
} from '../../src/combat/weapons/weaponSchema';
import {
  moduleDefinitions,
  moduleFitsWeapon,
} from '../../src/progression/moduleSchema';
import { FppBlade } from '../../src/render/fppBlade';
import { attachModuleVisuals } from '../../src/render/weaponModuleVisuals';
import { loadWeaponScene } from '../../src/render/weaponModelLoader';

/** Strona narzędzia `weaponThumbs.mjs`: jeden kontekst WebGL dla wszystkich miniatur. */
const W = 384;
const H = 192;
/** Próbkowanie: rysunek w podwójnej wielkości, kontur komiksowy, zmniejszenie. */
const SS = 2;
const INK = 7;
const MARGIN = 14;

const renderer = new WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(W * SS, H * SS, false);
renderer.setClearColor(0, 0);
const scene = new Scene();
const camera = new PerspectiveCamera(16, W / H, 0.01, 50);
const key = new DirectionalLight('#fff1dc', 3.6);
key.position.set(2, 3, 3);
const rim = new DirectionalLight('#7fb0ff', 2.6);
rim.position.set(-3, 1.2, -2);
const ambient = new AmbientLight('#a9bbe0', 1.8);
scene.add(key, rim, ambient);

const solid = (root: Object3D): Box3 => {
  const box = new Box3();
  root.updateWorldMatrix(true, true);
  root.traverse((node) => {
    if (node instanceof Mesh && node.visible && !node.userData.noOutline)
      box.expandByObject(node);
  });
  return box;
};

async function gun(id: string): Promise<Object3D | null> {
  const name = weaponModelOf(id);
  if (!name) return null;
  const model = await loadWeaponScene(name).catch(() => null);
  model?.traverse((node) => {
    if (node.name === 'laser_beam') node.visible = false;
  });
  return model;
}

/** Sam dodatek: broń pod spodem znika, zostaje to, co kupuje gracz. */
async function moduleOnly(id: string): Promise<Object3D | null> {
  const module = moduleDefinitions.get(id);
  if (!module) return null;
  const host = [...weaponDefinitions.values()].find(
    (weapon) => weaponModelOf(weapon.id) && moduleFitsWeapon(module, weapon.id),
  );
  const model = host && (await gun(host.id));
  if (!model) return null;
  attachModuleVisuals(model, [id]);
  const keep = new Set<Object3D>();
  model.traverse((node) => {
    if (node.userData.moduleSlot === module.slot)
      node.traverse((child) => keep.add(child));
  });
  model.traverse((node) => {
    if (
      node instanceof Mesh &&
      (!keep.has(node) ||
        (node.name === 'module_mount' && module.slot === 'optic'))
    ) {
      node.layers.disableAll();
      keep.delete(node);
    }
  });
  model.userData.keep = keep;
  return keep.size > 0 ? model : null;
}

async function blade(id: string): Promise<Object3D | null> {
  const def = bladeDefinitions.get(id);
  if (!def) return null;
  const view = new FppBlade(def);
  await view.load(true, def);
  const hands = (view as unknown as { hands: Record<string, Group> }).hands;
  const root = new Group();
  const main = hands.main!.children[0]!.clone(true);
  root.add(main);
  if (def.offhand) {
    const off = main.clone(true);
    off.position.set(0, 0.14, 0.12);
    root.add(off);
  }
  // Krótsza klinga niż w grze: na liście liczy się rękojeść i kolor, nie długość kreski.
  const glow = new MeshBasicMaterial({ color: def.element?.glow ?? '#00e5ff' });
  const light: Object3D[] = [];
  root.traverse((node) => {
    node.visible = true;
    if (node.name !== 'blade' && node.name !== 'blade_back') return;
    if (def.mist || node.userData.flameEdge || node.userData.arcEdge) return;
    node.scale.z *= def.doubleEnded ? 0.4 : def.offhand ? 0.7 : 0.5;
    node.scale.x *= def.doubleEnded ? 3.2 : 1.7;
    node.scale.y *= def.doubleEnded ? 3.2 : 1.7;
    node.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      light.push(child);
      if (!/core/.test(child.name)) child.material = glow;
    });
  });
  root.userData.light = light;
  root.userData.glow = def.element?.glow ?? '#00e5ff';
  return root;
}

async function render(kind: string, id: string): Promise<string | null> {
  const model = await (kind === 'weapon'
    ? gun(id)
    : kind === 'blade'
      ? blade(id)
      : moduleOnly(id));
  if (!model) return null;
  const pivot = new Group();
  pivot.add(model);
  scene.add(pivot);
  let box = new Box3();
  const keep = model.userData.keep as Set<Object3D> | undefined;
  if (keep) {
    model.updateWorldMatrix(true, true);
    for (const node of keep)
      if (node instanceof Mesh && !node.userData.noOutline)
        box.expandByObject(node);
  } else box = solid(model);
  model.position.sub(box.getCenter(new Vector3()));
  const radius = box.getSize(new Vector3()).length() / 2 || 0.1;
  // Lufa w lewo i lekko w górę: wszystkie pozycje na liście patrzą w tę samą stronę.
  pivot.rotation.set(kind === 'blade' ? 0 : 0.16, Math.PI / 2 + 0.3, 0, 'XYZ');
  if (kind === 'module' && moduleDefinitions.get(id)?.slot === 'optic') {
    const scope = moduleDefinitions.get(id)?.visual.shape === 'scope';
    pivot.rotation.set(0.13, scope ? 1.15 : 0.43, 0, 'XYZ');
  }
  if (kind === 'weapon' && model.getObjectByName('nock'))
    pivot.rotateOnWorldAxis(new Vector3(0, 0, 1), -1.16);
  if (kind === 'blade') pivot.rotation.y = Math.PI / 2;
  camera.position.set(0, 0, radius / Math.tan((8 * Math.PI) / 180));
  camera.lookAt(0, 0, 0);
  key.intensity = kind === 'module' ? 9 : 3.6;
  ambient.intensity = kind === 'module' ? 5 : 1.8;
  renderer.render(scene, camera);

  const raw = document.createElement('canvas');
  raw.width = W * SS;
  raw.height = H * SS;
  const pen = raw.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(renderer.domElement, 0, 0);
  const { data } = pen.getImageData(0, 0, raw.width, raw.height);
  let [x0, y0, x1, y1] = [raw.width, raw.height, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]! < 24) continue;
    const at = (i - 3) / 4;
    const x = at % raw.width;
    const y = (at - x) / raw.width;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  // Poświata klingi: sama klinga w osobnym rysunku, rozmyta pod konturem.
  const light = model.userData.light as Object3D[] | undefined;
  let halo: HTMLCanvasElement | null = null;
  if (light) {
    model.traverse((node) => {
      if (node instanceof Mesh && !light.includes(node)) node.visible = false;
    });
    renderer.render(scene, camera);
    halo = document.createElement('canvas');
    halo.width = raw.width;
    halo.height = raw.height;
    halo.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  }
  scene.remove(pivot);
  if (x1 <= x0) return null;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const k = Math.min(
    (W - 2 * MARGIN) / (x1 - x0),
    (H - 2 * MARGIN) / (y1 - y0),
  );
  const draw = (
    target: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    from = raw,
  ) =>
    target.drawImage(
      from,
      x0,
      y0,
      x1 - x0 + 1,
      y1 - y0 + 1,
      (W - (x1 - x0) * k) / 2 + dx,
      (H - (y1 - y0) * k) / 2 + dy,
      (x1 - x0) * k,
      (y1 - y0) * k,
    );
  // Czarny kontur jak w grze: sylwetka rozsunięta po okręgu.
  for (let a = 0; a < 24; a++)
    draw(
      g,
      Math.cos((a / 24) * Math.PI * 2) * (INK / SS),
      Math.sin((a / 24) * Math.PI * 2) * (INK / SS),
    );
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#05070b';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  draw(g, 0, 0);
  if (halo) {
    g.globalCompositeOperation = 'destination-over';
    g.shadowColor = model.userData.glow as string;
    g.shadowBlur = 14;
    for (let i = 0; i < 3; i++) draw(g, 0, 0, halo);
    g.shadowBlur = 0;
    g.globalCompositeOperation = 'source-over';
  }
  return out.toDataURL('image/webp', 0.86);
}

(window as unknown as { renderItemThumb: typeof render }).renderItemThumb =
  render;
