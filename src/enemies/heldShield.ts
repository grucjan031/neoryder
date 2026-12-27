import { Box3, Euler, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';

/** Ogranicza wysokość tarczy do dolnej krawędzi hełmu po obliczeniu pozy ręki. */
export class ShieldHeadClearance {
  private readonly inverse = new Matrix4();
  private readonly matrix = new Matrix4();
  private readonly shieldBox = new Box3();
  private readonly headBox = new Box3();
  private readonly partBox = new Box3();

  constructor(
    private readonly shield: Object3D,
    private readonly head: Object3D,
    private readonly root: Object3D,
    private readonly clearanceM: () => number,
  ) {}

  private bounds(node: Object3D, box: Box3): void {
    box.makeEmpty();
    node.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
      this.matrix.multiplyMatrices(this.inverse, part.matrixWorld);
      box.union(
        this.partBox.copy(part.geometry.boundingBox!).applyMatrix4(this.matrix),
      );
    });
  }

  update(): void {
    if (this.shield.parent !== this.root) return;
    this.shield.updateWorldMatrix(true, true);
    this.head.updateWorldMatrix(true, true);
    this.inverse.copy(this.root.matrixWorld).invert();
    this.bounds(this.shield, this.shieldBox);
    this.bounds(this.head, this.headBox);
    const lowerBy =
      this.shieldBox.max.y - this.headBox.min.y + this.clearanceM();
    if (!(lowerBy > 0)) return;
    this.shield.position.y -= lowerBy;
    this.shield.updateWorldMatrix(false, true);
  }
}

const bodyPoint = new Vector3();
const pointSize = new Vector3();
const cellColumns = 12;
const cellRows = 6;
/** Klony modelu mają wspólną geometrię, więc podział tarczy liczy się raz na model. */
const cellCache = new WeakMap<BufferGeometry, readonly Box3[]>();

/** Przycina wielokąt do półprzestrzeni `sign * p[axis] <= sign * limit`. */
function clip(
  polygon: readonly Vector3[],
  axis: 'x' | 'y',
  limit: number,
  sign: 1 | -1,
): Vector3[] {
  const out: Vector3[] = [];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!;
    const da = sign * (limit - a[axis]);
    const db = sign * (limit - b[axis]);
    if (da >= 0) out.push(a);
    if (da * db < 0) out.push(a.clone().lerp(b, da / (da - db)));
  });
  return out;
}

/**
 * Dzieli tarczę na komórki w płaszczyźnie XY, każdą z własną głębokością. Jedno pudełko
 * wygiętej tarczy ma tył na końcach skrzydeł, daleko za płytą, którą trzyma dłoń.
 */
function shieldCells(shield: Object3D): readonly Box3[] {
  const triangles: Vector3[][] = [];
  const whole = new Box3();
  shield.updateWorldMatrix(true, true);
  const inverse = shield.matrixWorld.clone().invert();
  const meshes: Mesh[] = [];
  shield.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  const key: BufferGeometry | undefined = meshes[0]?.geometry;
  const cached = key && cellCache.get(key);
  if (cached) return cached;
  for (const mesh of meshes) {
    const matrix = inverse.clone().multiply(mesh.matrixWorld);
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    const count = index?.count ?? position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const triangle = [0, 1, 2].map((k) =>
        new Vector3()
          .fromBufferAttribute(position, index ? index.getX(i + k) : i + k)
          .applyMatrix4(matrix),
      );
      triangle.forEach((p) => whole.expandByPoint(p));
      triangles.push(triangle);
    }
  }
  const cells: Box3[] = [];
  const width = (whole.max.x - whole.min.x) / cellColumns;
  const height = (whole.max.y - whole.min.y) / cellRows;
  for (let column = 0; column < cellColumns; column++) {
    const x = whole.min.x + column * width;
    const strip = triangles
      .map((t) => clip(clip(t, 'x', x, -1), 'x', x + width, 1))
      .filter((t) => t.length > 0);
    for (let row = 0; row < cellRows; row++) {
      const y = whole.min.y + row * height;
      const cell = new Box3();
      for (const polygon of strip)
        for (const p of clip(clip(polygon, 'y', y, -1), 'y', y + height, 1))
          cell.expandByPoint(p);
      if (!cell.isEmpty()) cells.push(cell);
    }
  }
  if (key) cellCache.set(key, cells);
  return cells;
}

/**
 * Wypycha tarczę do przodu (+Z układu wroga), gdy sztywne części ciała (płyty pancerza)
 * albo punkty kości (dłoń) wchodzą w nią od tyłu — np. przy wymachu ręki w biegu.
 * Liczą się tylko komórki tarczy, które część ciała przecina w płaszczyźnie XY.
 */
export class ShieldBodyClearance {
  private readonly inverse = new Matrix4();
  private readonly matrix = new Matrix4();
  private readonly partBox = new Box3();
  private readonly meshBox = new Box3();
  private readonly source: readonly Box3[];
  private readonly cells: Box3[];

  constructor(
    private readonly shield: Object3D,
    private readonly root: Object3D,
    private readonly parts: readonly Object3D[],
    private readonly points: readonly Object3D[],
    private readonly clearanceM: () => number,
    private readonly pointRadiusM: () => number,
  ) {
    this.source = shieldCells(shield);
    this.cells = this.source.map(() => new Box3());
  }

  private bounds(node: Object3D, box: Box3): void {
    box.makeEmpty();
    node.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
      this.matrix.multiplyMatrices(this.inverse, part.matrixWorld);
      box.union(
        this.meshBox.copy(part.geometry.boundingBox!).applyMatrix4(this.matrix),
      );
    });
  }

  /** O ile tarcza musi się odsunąć, żeby tył zasłanianych komórek minął `box`. */
  private push(box: Box3): number {
    let push = 0;
    for (const cell of this.cells)
      if (
        box.max.x > cell.min.x &&
        box.min.x < cell.max.x &&
        box.max.y > cell.min.y &&
        box.min.y < cell.max.y
      )
        push = Math.max(push, box.max.z - cell.min.z);
    return push;
  }

  update(): void {
    if (this.shield.parent !== this.root || !this.cells.length) return;
    this.root.updateWorldMatrix(true, true);
    this.inverse.copy(this.root.matrixWorld).invert();
    this.matrix.multiplyMatrices(this.inverse, this.shield.matrixWorld);
    this.cells.forEach((cell, i) =>
      cell.copy(this.source[i]!).applyMatrix4(this.matrix),
    );
    const clearance = this.clearanceM();
    let pushBy = 0;
    const consider = () => {
      this.partBox.max.z += clearance;
      pushBy = Math.max(pushBy, this.push(this.partBox));
    };
    for (const part of this.parts) {
      this.bounds(part, this.partBox);
      if (!this.partBox.isEmpty()) consider();
    }
    const r = this.pointRadiusM();
    for (const point of this.points) {
      bodyPoint
        .setFromMatrixPosition(point.matrixWorld)
        .applyMatrix4(this.inverse);
      this.partBox.setFromCenterAndSize(bodyPoint, pointSize.setScalar(2 * r));
      consider();
    }
    if (!(pushBy > 0)) return;
    this.shield.position.z += pushBy;
    this.shield.updateMatrix();
    this.shield.updateWorldMatrix(false, true);
  }
}

export interface ShieldHold {
  bone: string;
  position: { x: number; y: number; z: number };
  rotationDeg: { x: number; y: number; z: number };
  /** 0..1: jaka część obrotu kości (względem pozy odniesienia) przenosi się na tarczę. */
  rotationFollow: number;
}

const rad = Math.PI / 180;
const rootInverse = new Matrix4();
const boneInRoot = new Matrix4();
const bonePosition = new Vector3();
const boneRotation = new Quaternion();
const boneScale = new Vector3();
const partial = new Quaternion();
const identity = new Quaternion();
const offset = new Vector3();

/**
 * Tarcza trzymana w ręce Tarczownika. `hold` opisuje, gdzie tarcza stoi względem `root`
 * (układ wroga: +Z przód, +X lewa strona, metry) w pozie odniesienia szkieletu; od tej
 * chwili jej środek podąża za kością dłoni/przedramienia, a obrót dziedziczy `rotationFollow`
 * obrotu kości (1 = sztywne przypięcie, mniej = tarcza nie koziołkuje przy podnoszeniu ręki).
 * Tarcza należy do `root`, nie do kości; `update()` wywołuj po aktualizacji szkieletu.
 */
export class HeldShield {
  private readonly bone: Object3D;
  private readonly offset = new Vector3();
  private readonly referenceInverse = new Quaternion();
  private readonly holdRotation: Quaternion;

  private constructor(
    private readonly shield: Object3D,
    private readonly root: Object3D,
    private readonly hold: ShieldHold,
    bone: Object3D,
  ) {
    this.bone = bone;
    this.holdRotation = new Quaternion().setFromEuler(
      new Euler(
        hold.rotationDeg.x * rad,
        hold.rotationDeg.y * rad,
        hold.rotationDeg.z * rad,
      ),
    );
    this.capture();
    root.add(shield);
    this.update();
  }

  /** Wymaga zaktualizowanych macierzy szkieletu w pozie odniesienia; null, gdy brak kości. */
  static mount(
    shield: Object3D,
    root: Object3D,
    hold: ShieldHold,
  ): HeldShield | null {
    const bone = root.getObjectByName(hold.bone);
    return bone ? new HeldShield(shield, root, hold, bone) : null;
  }

  private sample(): void {
    this.root.updateWorldMatrix(true, false);
    rootInverse.copy(this.root.matrixWorld).invert();
    boneInRoot.multiplyMatrices(rootInverse, this.bone.matrixWorld);
    boneInRoot.decompose(bonePosition, boneRotation, boneScale);
  }

  private capture(): void {
    this.root.updateWorldMatrix(true, true);
    this.sample();
    const { x, y, z } = this.hold.position;
    this.offset.set(x - bonePosition.x, y - bonePosition.y, z - bonePosition.z);
    this.referenceInverse.copy(boneRotation).invert();
  }

  update(): void {
    this.sample();
    partial
      .copy(identity)
      .slerp(
        boneRotation.multiply(this.referenceInverse),
        this.hold.rotationFollow,
      );
    offset.copy(this.offset).applyQuaternion(partial).add(bonePosition);
    this.shield.position.copy(offset);
    this.shield.quaternion.copy(partial).multiply(this.holdRotation);
    this.shield.updateMatrix();
    this.shield.matrixWorld.multiplyMatrices(
      this.root.matrixWorld,
      this.shield.matrix,
    );
  }
}
