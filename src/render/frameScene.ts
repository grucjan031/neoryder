import {
  AdditiveBlending,
  DoubleSide,
  Frustum,
  Matrix4,
  Skeleton,
} from 'three';
import type {
  BufferGeometry,
  Camera,
  Material,
  Object3D,
  Scene,
  SkinnedMesh,
} from 'three';
import { GlowQuads } from './city/glowQuads';
import { VIEWMODEL_LAYER, enableViewmodelLights } from './viewmodelLayer';
import type { PassLists } from './viewmodelLayer';

type Kind = Object3D & {
  isLight?: boolean;
  isMesh?: boolean;
  isLine?: boolean;
  isPoints?: boolean;
  isSprite?: boolean;
  isLOD?: boolean;
  isGroup?: boolean;
  isClippingGroup?: boolean;
  isSkinnedMesh?: boolean;
  isInstancedMesh?: boolean;
  instanceColor?: unknown;
  morphTargetInfluences?: unknown[];
  count?: number;
  geometry?: BufferGeometry;
};

/**
 * Dodawanie światła bez zapisu głębi nie zależy od kolejności stron, a dwie strony w osobnych
 * przebiegach (domyślne w Three.js) to dwa wywołania i dwa wyszukania programu na obiekt.
 */
function drawBothSidesAtOnce(object: Object3D): void {
  const { material } = object as { material?: Material | Material[] };
  if (!material) return;
  if (Array.isArray(material)) material.forEach(singlePass);
  else singlePass(material);
}

function singlePass(material: Material): void {
  if (
    material.side === DoubleSide &&
    !material.forceSinglePass &&
    material.transparent &&
    material.blending === AdditiveBlending &&
    !material.depthWrite
  )
    material.forceSinglePass = true;
}

let rendering = false;
let frame = 0;
const updated = new WeakMap<Skeleton, number>();

// Renderer liczy i wysyła macierze kości przy każdym `render()`, a przebiegów sceny jest kilka na klatkę.
function updateOncePerFrame(this: Skeleton): void {
  if (rendering) {
    if (updated.get(this) === frame) return;
    updated.set(this, frame);
  }
  Skeleton.prototype.update.call(this);
}

/** Kości zmienione już w trakcie rysowania klatki (leniwa animacja): policz je mimo limitu. */
export function refreshSkeleton(skeleton: Skeleton): void {
  Skeleton.prototype.update.call(skeleton);
}

/**
 * Rodzaj geometrii obiektu, od którego zależy program shadera. Jeden wspólny materiał na wszystkie
 * rodzaje każe rendererowi szukać programu od nowa przy każdej zmianie rodzaju między obiektami.
 */
export function drawKind(object: Object3D): number {
  const node = object as Kind;
  return (
    (node.isSkinnedMesh ? 1 : 0) |
    (node.isInstancedMesh ? 2 : 0) |
    (node.instanceColor ? 4 : 0) |
    (node.morphTargetInfluences?.length ? 8 : 0) |
    (node.isPoints ? 16 : 0) |
    (node.isLine ? 32 : 0) |
    (node.isSprite ? 64 : 0)
  );
}

/**
 * Pusta pula efektów: nic nie narysuje, a w każdym przebiegu kosztuje ustawienie programu i ponowne
 * wysłanie całych buforów. Bufory zmienione w tym czasie wyślą się, gdy pula znów coś pokaże.
 */
const nothingToDraw = (node: Kind): boolean =>
  (node.isInstancedMesh === true && node.count === 0) ||
  node.geometry?.drawRange?.count === 0;

/**
 * Płaskie listy obiektów jednej klatki. Potok stylu rysuje scenę kilka razy, a `renderer.render`
 * za każdym razem przechodzi całe drzewo (tysiące węzłów); widoczność i macierze są w klatce stałe.
 * Listy powstają raz i na czas przebiegu zastępują `scene.children`; `parent` obiektów się nie zmienia.
 */
export class FrameScene {
  /** Kolor: cały widoczny świat (lustro i woda robią w tym przebiegu zdjęcie sceny z innej kamery). */
  readonly color: PassLists = { objects: [], world: [], hands: [] };
  /** Normalne i poświata: tylko obiekty w kadrze i ręce. */
  readonly view: PassLists = {
    objects: [],
    world: [],
    hands: this.color.hands,
  };
  private readonly reflected: Object3D[] = [];
  /**
   * Odbicia w posadzce: widoczny świat bez rąk i bez tego, co ma `userData.noMirror`
   * (dalecy ludzie niczym nie świecą, a w rozmytym odbiciu ich nie widać).
   */
  readonly mirror: PassLists = {
    objects: this.reflected,
    world: this.reflected,
    hands: [],
  };
  private readonly frustum = new Frustum();
  private readonly projection = new Matrix4();

  /** `flat = false` (rozgrzewka) zostawia całe drzewo, razem z ukrytymi obiektami do kompilacji. */
  begin(scene: Scene, camera: Camera, flat = true): void {
    if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
    enableViewmodelLights(scene);
    this.clear();
    frame++;
    rendering = true;
    if (!flat) {
      scene.traverse(drawBothSidesAtOnce);
      for (const child of scene.children) this.shared(child);
      return;
    }
    this.frustum.setFromProjectionMatrix(
      this.projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
      camera.coordinateSystem,
      camera.reversedDepth,
    );
    for (const child of scene.children) this.visit(child, camera);
  }

  end(): void {
    rendering = false;
    this.clear();
  }

  private clear(): void {
    this.color.world.length = 0;
    this.reflected.length = 0;
    this.color.hands.length = 0;
    this.view.world.length = 0;
    this.view.objects.length = 0;
  }

  private visit(object: Object3D, camera: Camera, dry = false): void {
    // `culled`: scena wie, że zasłania go ściana; `visible` zostaje w rękach modułu, do którego należy.
    if (!object.visible || object.userData.culled === true) return;
    const node = object as Kind;
    const { children } = node;
    dry ||= node.userData.noMirror === true;
    if (node.isMesh || node.isSprite || node.isPoints || node.isLine) {
      if (!children.length && nothingToDraw(node)) return;
      drawBothSidesAtOnce(node);
      if (node.isSkinnedMesh) {
        const { skeleton } = object as SkinnedMesh;
        if (skeleton && skeleton.update !== updateOncePerFrame)
          skeleton.update = updateOncePerFrame;
      }
      if (children.length) {
        this.shared(node);
        return;
      }
      const hands = node.layers.isEnabled(VIEWMODEL_LAYER);
      if (hands) this.color.hands.push(node);
      let inView = false;
      if (node.layers.mask & ~(1 << VIEWMODEL_LAYER)) {
        this.color.world.push(node);
        if (!dry) this.reflected.push(node);
        inView = !node.frustumCulled || node.intersectsFrustum(this.frustum);
        if (inView) this.view.world.push(node);
      }
      if (hands || inView) this.view.objects.push(node);
      if (inView && node instanceof GlowQuads) node.prepareView(camera);
      return;
    }
    if (node.isLight) {
      node.layers.enable(VIEWMODEL_LAYER);
      this.shared(node);
      return;
    }
    // Poddrzewa z własną kolejnością lub regułami rysowania zostają dla renderera w całości.
    if (
      node.isLOD ||
      node.isClippingGroup ||
      (node.isGroup && node.renderOrder !== 0) ||
      node.userData.noOutline === true
    ) {
      this.shared(node);
      return;
    }
    for (let i = 0; i < children.length; i++)
      this.visit(children[i]!, camera, dry);
  }

  private shared(object: Object3D): void {
    this.color.world.push(object);
    this.reflected.push(object);
    this.color.hands.push(object);
    this.view.world.push(object);
    this.view.objects.push(object);
  }
}

/** Grupy z tym samym materiałem zastępczym rysuje jedno wywołanie: pojedynczy materiał pomija podział geometrii. */
export function oneMaterial<T extends Material>(materials: T[]): T | T[] {
  const first = materials[0];
  return first && materials.every((material) => material === first)
    ? first
    : materials;
}

/** Jak `scene.traverseVisible`, ale po liście z klatki. */
export function eachVisible(
  objects: readonly Object3D[],
  visit: (object: Object3D) => void,
): void {
  for (let i = 0; i < objects.length; i++) {
    const object = objects[i]!;
    if (object.children.length) object.traverseVisible(visit);
    else if (object.visible) visit(object);
  }
}
