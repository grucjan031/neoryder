import {
  CircleGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import type { Enemy } from './types';

const RED = 0xff3028;
const groundLiftM = 0.05;
/** Diody ładunku: pozycje względem stóp w układzie wroga (x w bok, y w górę, z do przodu). */
const lampSpots: readonly [number, number, number][] = [
  [-0.16, 1.32, -0.3],
  [0.16, 1.32, -0.3],
  [-0.2, 1.28, 0.3],
  [0, 1.22, 0.33],
  [0.2, 1.28, 0.3],
  [-0.42, 1.5, 0.02],
  [0.42, 1.5, 0.02],
];
/** Częstotliwość migania diod (Hz) na początku i na końcu zapalnika. */
const lampHzFrom = 5;
const lampHzTo = 22;

/**
 * Zapowiedzi mechanik specjalnych Szturmowca (B-Z11) rysowane na ziemi i na modelu: czerwony krąg
 * wybuchu z migającymi diodami (Kamikadze), krąg lądowania (Skoczek) i linia szarży (Taran).
 * Czyta tylko `current.move` z symulacji; nie ma własnego stanu rozgrywki.
 */
export class MoveTelegraphView {
  private readonly zone = new Group();
  private readonly lamps = new Group();
  private readonly ring: Mesh;
  private readonly fill: Mesh;
  private readonly line: Mesh;
  private readonly lampMeshes: Mesh[] = [];
  private readonly ringMaterial = this.basic(1);
  private readonly fillMaterial = this.basic(0.2);
  private readonly lineMaterial = this.basic(0.3);
  private readonly lampMaterial = this.basic(1);
  private readonly geometries: {
    dispose(): void;
  }[] = [];
  private readonly inverse = new Matrix4();
  private readonly world = new Matrix4();
  private readonly spin = new Matrix4();
  private readonly point = new Vector3();

  constructor(
    private readonly enemy: Enemy,
    private readonly root: Object3D,
  ) {
    const ring = new RingGeometry(0.93, 1, 56);
    const fill = new CircleGeometry(1, 40);
    const line = new PlaneGeometry(1, 1);
    const lamp = new SphereGeometry(0.065, 8, 6);
    this.geometries.push(ring, fill, line, lamp);
    this.ring = this.flat(ring, this.ringMaterial);
    this.fill = this.flat(fill, this.fillMaterial);
    this.line = this.flat(line, this.lineMaterial);
    this.zone.matrixAutoUpdate = false;
    this.zone.visible = false;
    this.zone.add(this.fill, this.ring, this.line);
    for (const [x, y, z] of lampSpots) {
      const mesh = new Mesh(lamp, this.lampMaterial);
      mesh.position.set(x, y, z);
      mesh.userData.noOutline = true;
      this.lampMeshes.push(mesh);
      this.lamps.add(mesh);
    }
    this.lamps.visible = false;
    root.add(this.zone, this.lamps);
  }

  private basic(opacity: number): MeshBasicMaterial {
    return new MeshBasicMaterial({
      color: RED,
      transparent: true,
      opacity,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
  }

  private flat(
    geometry: PlaneGeometry | RingGeometry | CircleGeometry,
    m: MeshBasicMaterial,
  ): Mesh {
    const mesh = new Mesh(geometry, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.userData.noOutline = true;
    mesh.renderOrder = 2;
    return mesh;
  }

  /** Ustawia strefę w świecie (środek, obrót wokół Y) niezależnie od obrotu korzenia wroga. */
  private place(x: number, y: number, z: number, yaw: number): void {
    this.root.updateWorldMatrix(true, false);
    this.inverse.copy(this.root.matrixWorld).invert();
    this.world.makeTranslation(this.point.set(x, y, z));
    this.spin.makeRotationY(yaw);
    this.world.multiply(this.spin);
    this.zone.matrix.copy(this.inverse).multiply(this.world);
    this.zone.matrixWorldNeedsUpdate = true;
  }

  render(alpha: number): void {
    const { previous: a, current: b } = this.enemy;
    const move = b.move;
    const alive = b.state !== 'dead' && !this.enemy.removed;
    if (!move || !alive) {
      this.zone.visible = false;
      this.lamps.visible = false;
      return;
    }
    const t = Math.max(0, Math.min(1, alpha));
    const x = a.position.x + (b.position.x - a.position.x) * t;
    const y = a.position.y + (b.position.y - a.position.y) * t;
    const z = a.position.z + (b.position.z - a.position.z) * t;
    const progress = Math.min(1, move.t / Math.max(move.durationS, 1e-6));
    const windup = move.phase === 'windup';
    this.ring.visible = this.fill.visible = false;
    this.line.visible = false;
    this.lamps.visible = false;
    this.zone.visible = false;
    if (move.kind === 'fuse') {
      const radius = move.radiusM ?? 1;
      this.place(x, y + groundLiftM, z, 0);
      this.zone.visible = this.ring.visible = this.fill.visible = true;
      this.ring.scale.setScalar(radius);
      this.fill.scale.setScalar(radius * (0.25 + 0.75 * progress));
      this.ringMaterial.opacity = 0.55 + 0.45 * progress;
      this.fillMaterial.opacity = 0.1 + 0.3 * progress;
      this.lamps.visible = true;
      const hz = lampHzFrom + (lampHzTo - lampHzFrom) * progress;
      const on = Math.sin(move.t * hz * Math.PI * 2) > -0.2;
      for (const lamp of this.lampMeshes) lamp.visible = on;
      return;
    }
    if (move.kind === 'leap' && move.to && (windup || move.phase === 'air')) {
      const radius = move.radiusM ?? 1;
      this.place(move.to.x, move.to.y + groundLiftM, move.to.z, 0);
      this.zone.visible = this.ring.visible = this.fill.visible = true;
      this.ring.scale.setScalar(radius);
      // Kółko zapełnia się do chwili wybicia; w locie krąg jest pełny i stały.
      const filled = windup ? progress : 1;
      this.fill.scale.setScalar(radius * Math.max(0.15, filled));
      this.ringMaterial.opacity = windup ? 0.5 + 0.5 * progress : 1;
      this.fillMaterial.opacity = windup ? 0.12 + 0.2 * progress : 0.45;
      return;
    }
    if (
      move.kind === 'charge' &&
      move.dir &&
      (windup || move.phase === 'run')
    ) {
      const length = move.lengthM ?? 10;
      const yaw = Math.atan2(move.dir.x, move.dir.z);
      this.place(
        x + (move.dir.x * length) / 2,
        y + groundLiftM,
        z + (move.dir.z * length) / 2,
        yaw,
      );
      this.zone.visible = this.line.visible = true;
      // Płaszczyzna leży w XZ; długość wzdłuż lokalnego Z po obrocie o -90° wokół X.
      this.line.scale.set(0.9, length, 1);
      this.lineMaterial.opacity = windup ? 0.2 + 0.5 * progress : 0.18;
    }
  }

  dispose(): void {
    this.zone.removeFromParent();
    this.lamps.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    this.ringMaterial.dispose();
    this.fillMaterial.dispose();
    this.lineMaterial.dispose();
    this.lampMaterial.dispose();
  }
}
