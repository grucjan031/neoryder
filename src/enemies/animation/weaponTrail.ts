import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type Object3D,
} from 'three';

export interface TrailTuning {
  /** Jak długo widać ślad po broni (s). */
  lifeS: number;
  opacity: number;
  /** Od którego miejsca broni zaczyna się wstęga (0 = rękojeść, 1 = koniec). */
  innerFrac: number;
}
/** Krawędź broni w układzie dłoni: broń zawsze leży wzdłuż jej osi +Z. */
export interface WeaponEdge {
  hand: Object3D;
  lengthM: number;
}

/** Klatki pamiętane przez smugę; przy 144 Hz wystarcza na 0,1 s. */
const SAMPLES = 16;
/** Broń obraca się nawet o 40° na klatkę, więc odcinki między klatkami są zaokrąglane. */
const STEPS = 5;
const ROWS = (SAMPLES - 1) * STEPS + 1;
const MIN_LENGTH_M = 0.25;
const ROOT_COLOR = new Color(0.8, 0.02, 0.016);
const EDGE_COLOR = new Color(1, 0.075, 0.05);

const material = new MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  toneMapped: false,
});
material.userData.bloom = true;

/** Próbka do rozgrzewki: bez niej programy smugi kompiluje dopiero pierwszy cios wroga (50 ms i więcej). */
export function weaponTrailSample(): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(9), 3),
  );
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(12), 4));
  const mesh = new Mesh(geometry, material);
  mesh.name = 'weapon_trail_sample';
  mesh.userData.noOutline = true;
  return mesh;
}

let sharedIndex: BufferAttribute | undefined;
function rowsIndex(): BufferAttribute {
  if (!sharedIndex) {
    const index: number[] = [];
    for (let i = 0; i < ROWS - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    sharedIndex = new BufferAttribute(new Uint16Array(index), 1);
  }
  return sharedIndex;
}

/** Długość broni z siatek pod dłonią. Pusta dłoń albo coś krótszego niż pałka nie zostawia śladu. */
export function weaponEdge(hand: Object3D | undefined): WeaponEdge | null {
  if (!hand) return null;
  hand.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(hand.matrixWorld).invert();
  const local = new Matrix4();
  const box = new Box3();
  const part = new Box3();
  hand.traverseVisible((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    part.copy(mesh.geometry.boundingBox!);
    box.union(
      part.applyMatrix4(local.multiplyMatrices(inverse, mesh.matrixWorld)),
    );
  });
  return box.isEmpty() || box.max.z < MIN_LENGTH_M
    ? null
    : { hand, lengthM: box.max.z };
}

const spline = (a: number, b: number, c: number, d: number, t: number) =>
  b +
  0.5 *
    t *
    (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/**
 * Ślad za bronią wroga w chwili ciosu: czerwona wstęga z jaśniejszym końcem, węższa im starsza.
 * Pozycje trzyma w układzie świata, więc wypad wroga jej nie ciągnie. Nieaktywna nic nie rysuje.
 */
export class WeaponTrail {
  readonly mesh: Mesh;
  /** Na próbkę: rękojeść xyz, koniec xyz. */
  private readonly points = new Float32Array(SAMPLES * 6);
  private readonly ages = new Float32Array(SAMPLES);
  private readonly position: BufferAttribute;
  private readonly color: BufferAttribute;
  private readonly near = new Vector3();
  private readonly far = new Vector3();
  private count = 0;

  constructor(
    private readonly root: Object3D,
    private readonly edge: WeaponEdge,
    private readonly tune: () => TrailTuning,
  ) {
    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array(ROWS * 6), 3);
    // RGBA: zanik w alfie, bo z niej liczy się też maska poświaty.
    this.color = new BufferAttribute(new Float32Array(ROWS * 8), 4);
    geometry.setAttribute('position', this.position.setUsage(DynamicDrawUsage));
    geometry.setAttribute('color', this.color.setUsage(DynamicDrawUsage));
    geometry.setIndex(rowsIndex());
    geometry.setDrawRange(0, 0);
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'weapon_trail';
    this.mesh.userData.noOutline = true;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    root.add(this.mesh);
  }

  /** `swinging`: broń właśnie tnie. Wołać po ustawieniu pozy i macierzy modelu. */
  update(dt: number, swinging: boolean): void {
    if (!swinging && !this.count) return;
    const { lifeS } = this.tune();
    for (let i = 0; i < this.count; i++) this.ages[i]! += dt;
    // Najnowsza próbka leży na początku, więc stare odpadają z końca.
    while (this.count && this.ages[this.count - 1]! > lifeS) this.count--;
    if (swinging) this.push();
    this.write();
  }

  clear(): void {
    this.count = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }

  private push(): void {
    const { hand, lengthM } = this.edge;
    hand.updateWorldMatrix(true, false);
    this.near
      .set(0, 0, lengthM * this.tune().innerFrac)
      .applyMatrix4(hand.matrixWorld);
    this.far.set(0, 0, lengthM).applyMatrix4(hand.matrixWorld);
    this.points.copyWithin(6, 0, (SAMPLES - 1) * 6);
    this.ages.copyWithin(1, 0, SAMPLES - 1);
    this.near.toArray(this.points, 0);
    this.far.toArray(this.points, 3);
    this.ages[0] = 0;
    this.count = Math.min(SAMPLES, this.count + 1);
  }

  private write(): void {
    const { mesh, points, count } = this;
    mesh.visible = count > 1;
    if (!mesh.visible) return;
    const { lifeS, opacity } = this.tune();
    const place = this.position.array as Float32Array;
    const tint = this.color.array as Float32Array;
    const rows = (count - 1) * STEPS + 1;
    for (let row = 0; row < rows; row++) {
      const i = Math.min(count - 2, Math.floor(row / STEPS));
      const t = row / STEPS - i;
      const a = Math.max(0, i - 1) * 6,
        b = i * 6,
        c = (i + 1) * 6,
        d = Math.min(count - 1, i + 2) * 6;
      const age = Math.min(
        1,
        (this.ages[i]! + (this.ages[i + 1]! - this.ages[i]!) * t) / lifeS,
      );
      const fade = (1 - age) * (1 - age) * opacity;
      const narrow = age * 0.8;
      for (let k = 0; k < 3; k++) {
        const inner = spline(
          points[a + k]!,
          points[b + k]!,
          points[c + k]!,
          points[d + k]!,
          t,
        );
        const outer = spline(
          points[a + k + 3]!,
          points[b + k + 3]!,
          points[c + k + 3]!,
          points[d + k + 3]!,
          t,
        );
        place[row * 6 + k] = inner + (outer - inner) * narrow;
        place[row * 6 + k + 3] = outer;
      }
      ROOT_COLOR.toArray(tint, row * 8);
      EDGE_COLOR.toArray(tint, row * 8 + 4);
      tint[row * 8 + 3] = 0;
      tint[row * 8 + 7] = fade;
    }
    this.position.needsUpdate = this.color.needsUpdate = true;
    mesh.geometry.setDrawRange(0, (rows - 1) * 6);
    // Wstęga żyje w świecie, a siatka wisi pod korzeniem wroga.
    this.root.updateWorldMatrix(true, false);
    mesh.matrix.copy(this.root.matrixWorld).invert();
    mesh.matrixWorldNeedsUpdate = true;
  }
}
