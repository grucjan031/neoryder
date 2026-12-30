import {
  AmbientLight,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { syncMaterials } from '../../render/materials';
import { PreviewStage } from './previewStage';

const FOV_DEG = 28;
const PITCH_DEG = 8;
const DRAG_RAD_PER_PX = 0.01;
const AUTO_DEG_S = 14;
const AUTO_AFTER_S = 2.5;
const HUMAN_M = 1.8;

export interface BestiaryPreviewLike {
  readonly element: HTMLElement;
  show(id: string | null, silhouette: boolean): void;
  /** Obrót w radianach (prawa gałka, strzałki). */
  rotate(radians: number): void;
  dispose(): void;
}

/** Płaska sylwetka człowieka 1,8 m do porównania rozmiarów. */
function humanSilhouette(): Mesh {
  const shape = new Shape();
  const half: [number, number][] = [
    [0.03, 0],
    [0.19, 0],
    [0.17, 0.08],
    [0.13, 0.5],
    [0.14, 0.86],
    [0.2, 0.88],
    [0.24, 0.8],
    [0.29, 0.82],
    [0.27, 1.38],
    [0.2, 1.49],
    [0.07, 1.53],
  ];
  shape.moveTo(0, 0.82);
  for (const [x, y] of half) shape.lineTo(x, y);
  shape.lineTo(-0.07, 1.53);
  for (const [x, y] of [...half].reverse()) shape.lineTo(-x, y);
  shape.closePath();
  const head = new Shape();
  head.absellipse(0, HUMAN_M - 0.135, 0.105, 0.135, 0, Math.PI * 2);
  return new Mesh(
    new ShapeGeometry([shape, head], 24),
    new MeshBasicMaterial({
      color: '#5d6b84',
      transparent: true,
      opacity: 0.55,
    }),
  );
}

function pedestal(): Group {
  const group = new Group();
  const disc = new Mesh(
    new CircleGeometry(1, 64),
    new MeshStandardMaterial({
      color: new Color('#0a0d14'),
      roughness: 0.9,
      metalness: 0,
    }),
  );
  const ring = new Mesh(
    new RingGeometry(0.965, 1, 96),
    new MeshBasicMaterial({ color: '#ffb547' }),
  );
  const inner = new Mesh(
    new RingGeometry(0.72, 0.73, 96),
    new MeshBasicMaterial({
      color: '#ffb547',
      transparent: true,
      opacity: 0.3,
    }),
  );
  for (const mesh of [disc, ring, inner]) mesh.rotation.x = -Math.PI / 2;
  ring.position.y = 0.006;
  inner.position.y = 0.004;
  group.add(disc, ring, inner);
  return group;
}

/**
 * Obracany model 3D: jeden własny renderer na ekran, przeciąganie myszą, wolny obrót po chwili
 * bezczynności (wyłączony przy ograniczonym ruchu).
 */
export class BestiaryPreview implements BestiaryPreviewLike {
  readonly element = document.createElement('canvas');
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV_DEG, 1, 0.05, 200);
  private readonly stage = new PreviewStage();
  private readonly floor = pedestal();
  private readonly human = humanSilhouette();
  private frame = 0;
  private last = 0;
  private idleS = 0;
  private dragX: number | null = null;
  private heightM = HUMAN_M;
  private radiusM = 0.6;
  private snap = true;
  private width = 0;
  private height = 0;

  constructor(private readonly reduceMotion: boolean) {
    this.renderer = new WebGLRenderer({
      canvas: this.element,
      alpha: true,
      antialias: true,
    });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = SRGBColorSpace;
    const key = new DirectionalLight('#fff1dc', 2.6);
    key.position.set(2.5, 4, 4);
    const fill = new DirectionalLight('#6ea8ff', 1.3);
    fill.position.set(-4, 1.5, 1);
    const rim = new DirectionalLight('#ad92ff', 2);
    rim.position.set(1, 3, -4);
    this.scene.add(
      key,
      fill,
      rim,
      new AmbientLight('#8aa0c8', 0.9),
      this.floor,
      this.human,
      this.stage.root,
    );
    syncMaterials();
    this.element.addEventListener('pointerdown', (event) => {
      this.dragX = event.clientX;
      this.element.setPointerCapture?.(event.pointerId);
    });
    this.element.addEventListener('pointermove', (event) => {
      if (this.dragX === null) return;
      this.rotate((event.clientX - this.dragX) * DRAG_RAD_PER_PX);
      this.dragX = event.clientX;
    });
    for (const type of ['pointerup', 'pointercancel'])
      this.element.addEventListener(type, () => (this.dragX = null));
    this.frame = requestAnimationFrame(this.tick);
  }

  show(id: string | null, silhouette: boolean): void {
    this.stage.show(id, silhouette);
    this.idleS = 0;
    this.heightM = HUMAN_M;
    this.radiusM = 0.6;
    this.snap = true;
    this.element.dataset.enemy = id ?? '';
  }

  rotate(radians: number): void {
    this.stage.root.rotation.y += radians;
    this.idleS = 0;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.stage.dispose();
    for (const root of [this.floor, this.human])
      root.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        (node.material as MeshBasicMaterial).dispose();
      });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.element.remove();
  }

  private readonly tick = (time: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = this.last ? Math.min(0.05, (time - this.last) / 1000) : 0;
    this.last = time;
    const { clientWidth: width, clientHeight: height } = this.element;
    if (!width || !height) return;
    this.idleS += dt;
    if (!this.reduceMotion && this.dragX === null && this.idleS > AUTO_AFTER_S)
      this.stage.root.rotation.y += (AUTO_DEG_S * Math.PI * dt) / 180;
    this.stage.update(dt);
    this.fit(width, height, dt);
    this.renderer.render(this.scene, this.camera);
  };

  /** Kadr mieści wroga i sylwetkę człowieka obok, na wspólnej podłodze. */
  private fit(width: number, height: number, dt: number): void {
    const size = this.stage.measure();
    if (size) {
      // Ruch bezczynności i obrót zmieniają bryłę: kadr idzie za nią łagodnie i tylko rośnie.
      const ease = this.snap ? 1 : Math.min(1, dt * 4);
      this.heightM +=
        (Math.max(HUMAN_M, size.heightM) - this.heightM) *
        (size.heightM > this.heightM || this.snap ? ease : 0);
      this.radiusM +=
        (Math.max(0.6, size.radiusM) - this.radiusM) *
        (size.radiusM > this.radiusM || this.snap ? ease : 0);
      this.snap = false;
    }
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.renderer.setSize(width, height, false);
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const humanX = -(this.radiusM + 0.4);
    this.human.position.set(humanX, 0, 0);
    const left = humanX - 0.3;
    const right = this.radiusM;
    const centerX = (left + right) / 2;
    const tan = Math.tan((FOV_DEG * Math.PI) / 360);
    const distance = Math.max(
      (this.heightM * 0.6) / tan,
      ((right - left) * 0.51) / (tan * this.camera.aspect),
    );
    const pitch = (PITCH_DEG * Math.PI) / 180;
    const targetY = this.heightM * 0.48;
    this.camera.position.set(
      centerX,
      targetY + Math.sin(pitch) * distance,
      Math.cos(pitch) * distance + this.radiusM * 0.5,
    );
    this.camera.lookAt(centerX, targetY, 0);
    this.floor.scale.setScalar(this.radiusM * 0.9 + 0.2);
  }
}

export function canCreateBestiaryPreview(): boolean {
  return typeof WebGL2RenderingContext !== 'undefined';
}
