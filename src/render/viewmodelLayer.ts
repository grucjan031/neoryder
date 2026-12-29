import {
  MathUtils,
  Matrix4,
  Mesh,
  NormalBlending,
  CustomBlending,
  ConstantAlphaFactor,
  OneMinusConstantAlphaFactor,
  type Material,
} from 'three';
import type {
  Camera,
  DepthTexture,
  Vector3,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { tuning } from '../core/tuning';

/** Warstwa Three.js, na której rysowane są ręce i trzymany przedmiot. */
export const VIEWMODEL_LAYER = 1;

/** Obiekty jednego przebiegu, podstawiane za `scene.children` (świat, potem ręce). */
export interface PassLists {
  /** Obiekty do podmiany materiałów i ukrywania przed przebiegiem. */
  readonly objects: Object3D[];
  readonly world: Object3D[];
  readonly hands: Object3D[];
}

const roots = new Map<Object3D, () => number>();

// Materiały są współdzielone ze światem. Zmieniamy mieszanie tylko na czas rysowania rąk.
type BlendState = Pick<Material, 'blendSrc' | 'blendDst' | 'blendAlpha'>;
function fadeHands(
  root: Object3D,
  alpha: number,
  restore: Map<Material, BlendState>,
) {
  const fade = (m: Material) => {
    if (m.transparent || m.blending !== NormalBlending) return;
    const { blendSrc, blendDst, blendAlpha } = m;
    restore.set(m, { blendSrc, blendDst, blendAlpha });
    m.blending = CustomBlending;
    m.blendSrc = ConstantAlphaFactor;
    m.blendDst = OneMinusConstantAlphaFactor;
    m.blendAlpha = alpha;
  };
  root.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    if (Array.isArray(node.material)) node.material.forEach(fade);
    else fade(node.material);
  });
}

/** Rejestruje korzeń viewmodelu: dopóki jakiś istnieje, pipeline robi dodatkowy przebieg. */
export function registerViewmodel(
  root: Object3D,
  opacity = () => 1,
): () => void {
  roots.set(root, opacity);
  return () => {
    roots.delete(root);
  };
}

/** Ustawia warstwę viewmodelu na korzeniu i wszystkich potomkach (także wczytanych później). */
export function applyViewmodelLayer(root: Object3D): void {
  root.traverse((object) => {
    if (object.layers.mask !== 1 << VIEWMODEL_LAYER)
      object.layers.set(VIEWMODEL_LAYER);
  });
}

const savedProjection = new Matrix4();
const savedInverseProjection = new Matrix4();

export function hasViewmodel(): boolean {
  return roots.size > 0;
}

export function viewmodelNear(
  camera: PerspectiveCamera | OrthographicCamera,
): number {
  return 'isPerspectiveCamera' in camera
    ? Math.min(camera.near, Math.max(tuning.camera.viewmodelNearM, 1e-3))
    : camera.near;
}

/** FOV rąk i broni (stopnie): `tuning.camera.viewmodelFov`, a przy 0 bieżący FOV świata. */
export function viewmodelFov(
  camera: PerspectiveCamera | OrthographicCamera,
): number {
  if (!('isPerspectiveCamera' in camera)) return 0;
  const value = tuning.camera.viewmodelFov;
  return value > 0 ? Math.min(Math.max(value, 20), 120) : camera.fov;
}

interface LightScan {
  children: number;
  calls: number;
}
const lightScans = new WeakMap<Scene, LightScan>();
/** Zapasowe ponowne przeszukanie (w wywołaniach przebiegu) na wypadek światła dodanego głębiej w drzewie. */
const LIGHT_RESCAN_CALLS = 180;

/** Wymusza ponowne włączenie warstwy viewmodelu na światłach sceny w następnym przebiegu. */
export function invalidateViewmodelLights(scene: Scene): void {
  lightScans.delete(scene);
}

// Światła są zbierane z tą samą maską warstw co obiekty, więc viewmodel potrzebuje ich na swojej
// warstwie. Przeszukanie drzewa tylko przy pierwszym użyciu, zmianie liczby dzieci sceny
// i okresowo, nie w każdym przebiegu.
export function enableViewmodelLights(scene: Scene): void {
  const scan = lightScans.get(scene);
  // Tło nieba wchodzi do sceny tylko na przebieg koloru: samo z siebie nie wymusza przeszukania.
  const last = scene.children.at(-1);
  const children =
    scene.children.length - (last?.userData.viewmodelScan === false ? 1 : 0);
  if (scan && scan.children === children && ++scan.calls < LIGHT_RESCAN_CALLS)
    return;
  scene.traverse((object) => {
    if ('isLight' in object) object.layers.enable(VIEWMODEL_LAYER);
  });
  lightScans.set(scene, { children, calls: 0 });
}

const anchorInverse = new Matrix4();

/**
 * Przesuwa punkt viewmodelu (np. lufę) tak, by kamera świata rzutowała go tam, gdzie przebieg
 * rąk (przy `viewmodelFov` innym niż FOV świata). Efekty rysowane w warstwie świata zaczynają
 * się wtedy dokładnie przy broni. Zmienia i zwraca podany wektor; macierz kamery musi być aktualna.
 */
export function viewmodelAnchor<T extends Vector3>(
  camera: Camera,
  point: T,
): T {
  if (!('isPerspectiveCamera' in camera)) return point;
  const perspective = camera as PerspectiveCamera;
  const handsFov = viewmodelFov(perspective);
  if (Math.abs(handsFov - perspective.fov) < 1e-3) return point;
  const scale =
    Math.tan(MathUtils.degToRad(perspective.fov) / 2) /
    Math.tan(MathUtils.degToRad(handsFov) / 2);
  point.applyMatrix4(anchorInverse.copy(perspective.matrixWorld).invert());
  point.x *= scale;
  point.y *= scale;
  return point.applyMatrix4(perspective.matrixWorld);
}

/**
 * Rysuje viewmodel na kolorze świata, z czystą głębią. Opcjonalna tekstura
 * głębi zachowuje oba przebiegi do odczytu w postprocessie.
 */
export function renderWithViewmodel(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera | OrthographicCamera,
  viewmodelDepth?: DepthTexture,
  lists?: PassLists,
  colorPass = false,
): void {
  const children = scene.children;
  if (!hasViewmodel()) {
    try {
      if (lists) scene.children = lists.world;
      renderer.render(scene, camera);
    } finally {
      scene.children = children;
    }
    return;
  }
  let restore: Map<Material, BlendState> | undefined;
  const mask = camera.layers.mask;
  const autoClear = renderer.autoClear;
  const background = scene.background;
  const matrixAuto = scene.matrixWorldAutoUpdate;
  const near = camera.near;
  const fov = 'isPerspectiveCamera' in camera ? camera.fov : 0;
  const target = viewmodelDepth ? renderer.getRenderTarget() : null;
  const worldDepth = target?.depthTexture ?? null;
  const shadows = renderer.shadowMap;
  let shadowUpdate = shadows.autoUpdate;
  let shadowNeedsUpdate = shadows.needsUpdate;
  savedProjection.copy(camera.projectionMatrix);
  savedInverseProjection.copy(camera.projectionMatrixInverse);
  try {
    camera.layers.mask = 1;
    if (lists) scene.children = lists.world;
    renderer.render(scene, camera);
    shadowUpdate = shadows.autoUpdate;
    shadowNeedsUpdate = shadows.needsUpdate;
    // Użyj gotowych map świata także do oświetlenia rąk.
    shadows.autoUpdate = false;
    shadows.needsUpdate = false;
    camera.near = viewmodelNear(camera);
    const handsFov = viewmodelFov(camera);
    if (handsFov !== fov && 'isPerspectiveCamera' in camera)
      camera.fov = handsFov;
    if (camera.near !== near || handsFov !== fov)
      camera.updateProjectionMatrix();
    if (lists) scene.children = lists.hands;
    else enableViewmodelLights(scene);
    camera.layers.mask = 1 << VIEWMODEL_LAYER;
    renderer.autoClear = false;
    // Tło z koloru wymusza czyszczenie bufora, a viewmodel ma dojść do istniejącego obrazu.
    scene.background = null;
    // Macierze świata policzył pierwszy render tego przebiegu; drugi nie przechodzi drzewa ponownie.
    scene.matrixWorldAutoUpdate = false;
    if (target && viewmodelDepth) {
      target.depthTexture = viewmodelDepth;
      renderer.setRenderTarget(target);
    }
    renderer.clearDepth();
    if (colorPass) {
      for (const [root, opacity] of roots) {
        const alpha = opacity();
        if (alpha >= 1) continue;
        let parent = root.parent;
        while (parent && parent !== scene) parent = parent.parent;
        if (parent === scene)
          fadeHands(root, alpha, (restore ??= new Map()));
      }
    }
    renderer.render(scene, camera);
  } finally {
    if (restore)
      for (const [material, state] of restore) {
        material.blending = NormalBlending;
        Object.assign(material, state);
      }
    scene.children = children;
    camera.near = near;
    if ('isPerspectiveCamera' in camera) camera.fov = fov;
    camera.projectionMatrix.copy(savedProjection);
    camera.projectionMatrixInverse.copy(savedInverseProjection);
    camera.layers.mask = mask;
    shadows.autoUpdate = shadowUpdate;
    shadows.needsUpdate = shadowNeedsUpdate;
    renderer.autoClear = autoClear;
    scene.background = background;
    scene.matrixWorldAutoUpdate = matrixAuto;
    if (target && target.depthTexture !== worldDepth) {
      target.depthTexture = worldDepth;
      renderer.setRenderTarget(target);
    }
  }
}
