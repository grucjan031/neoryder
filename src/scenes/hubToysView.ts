import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Material } from 'three';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { gradientMap } from '../render/materials';
import { BILLIARD_COLORS, BILLIARD_TABLE } from '../world/hubBilliard';
import type { HubBilliard } from '../world/hubBilliard';
import type { HubBoats } from '../world/hubBoats';

const UP = new Vector3(0, 1, 0);
const matrix = new Matrix4();
const spot = new Vector3();
const spin = new Quaternion();
const size = new Vector3();
const T = BILLIARD_TABLE;
const CUE_LENGTH_M = 1.35;

/** Bile, linia celowania i kij: jedna siatka instancji, bez świateł. */
export class HubBilliardView {
  readonly root = new Group();
  private readonly balls: InstancedMesh;
  private readonly line: Mesh;
  private readonly cue: Mesh;
  private readonly resources: (BufferGeometry | Material)[] = [];
  private strokeS = Infinity;
  private strokeYaw = 0;
  private readonly strokeFrom = new Vector3();

  constructor(
    private readonly sim: HubBilliard,
    private readonly t: Tuning['hub'],
  ) {
    this.root.name = 'hub-billiard';
    this.root.position.set(sim.center.x, sim.center.y, sim.center.z);
    this.root.scale.setScalar(T.scale);
    const ball = new SphereGeometry(T.ballR, 16, 12);
    const paint = new MeshToonMaterial({ color: '#ffffff', gradientMap });
    this.balls = new InstancedMesh(ball, paint, BILLIARD_COLORS.length);
    this.balls.name = 'hub-billiard-balls';
    this.balls.instanceMatrix.setUsage(DynamicDrawUsage);
    this.balls.frustumCulled = false;
    BILLIARD_COLORS.forEach((color, i) =>
      this.balls.setColorAt(i, new Color(color)),
    );
    const dash = new PlaneGeometry(1, 0.008);
    dash.rotateX(-Math.PI / 2);
    dash.translate(0.5, 0, 0);
    const chalk = new MeshBasicMaterial({
      color: t.billiardAimColor,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.line = new Mesh(dash, chalk);
    this.line.userData.noOutline = true;
    const stick = new CylinderGeometry(0.006, 0.014, CUE_LENGTH_M, 10);
    stick.rotateZ(-Math.PI / 2);
    // Czubek kija leży w zerze, drzewce odchodzi w −X i lekko się unosi.
    stick.translate(-CUE_LENGTH_M / 2, 0, 0);
    stick.rotateZ(-0.1);
    const wood = new MeshToonMaterial({ color: '#8a6236', gradientMap });
    this.cue = new Mesh(stick, wood);
    this.line.visible = this.cue.visible = false;
    this.resources.push(ball, paint, dash, chalk, stick, wood);
    this.root.add(this.balls, this.line, this.cue);
  }

  /** Ruch kija po uderzeniu; wołać w chwili `strike`. */
  stroke(yaw: number): void {
    const cue = this.sim.balls[0]!;
    this.strokeFrom.set(cue.x, T.topY + T.ballR, cue.z);
    this.strokeYaw = yaw;
    this.strokeS = 0;
  }

  /** `aimYaw` = kierunek patrzenia, gdy stół jest w celowniku; `null` chowa linię i kij. */
  update(alpha: number, dt: number, aimYaw: number | null): void {
    this.strokeS += dt;
    spin.identity();
    this.sim.balls.forEach((ball, i) => {
      spot.set(
        MathUtils.lerp(ball.previousX, ball.x, alpha),
        T.topY + T.ballR,
        MathUtils.lerp(ball.previousZ, ball.z, alpha),
      );
      size.setScalar(ball.potted === null ? 1 : 0);
      this.balls.setMatrixAt(i, matrix.compose(spot, spin, size));
    });
    this.balls.instanceMatrix.needsUpdate = true;
    const aiming = aimYaw !== null && this.sim.ready;
    this.line.visible = aiming;
    const stroking = this.strokeS < this.t.billiardStrokeS;
    this.cue.visible = aiming || stroking;
    if (aiming) {
      const from = this.sim.balls[0]!;
      const to = this.sim.aim(aimYaw);
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      this.line.position.set(from.x, T.topY + 0.004, from.z);
      this.line.rotation.y = aimYaw + Math.PI / 2;
      this.line.scale.x = Math.max(0.001, length);
      this.placeCue(
        spot.set(from.x, T.topY + T.ballR, from.z),
        aimYaw,
        this.t.billiardCueGapM,
      );
    } else if (stroking) {
      const k = this.strokeS / this.t.billiardStrokeS;
      this.placeCue(
        this.strokeFrom,
        this.strokeYaw,
        this.t.billiardCueGapM * (k - 0.35) * 1.5,
      );
    }
  }

  private placeCue(at: Vector3, yaw: number, gap: number): void {
    const back = T.ballR + gap;
    this.cue.position.set(
      at.x + Math.sin(yaw) * back,
      at.y + 0.004,
      at.z + Math.cos(yaw) * back,
    );
    this.cue.rotation.y = yaw + Math.PI / 2;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.balls.dispose();
    for (const resource of this.resources) resource.dispose();
  }
}

/** Łódka złożona z kartki: burty, dziób, rufa i środkowy trójkąt (m, dziób w +X). */
export function createPaperBoatGeometry(): BufferGeometry {
  const L = 0.17;
  const W = 0.062;
  const p = {
    bow: [L, 0.085, 0],
    stern: [-L, 0.085, 0],
    keelA: [L * 0.52, 0, 0],
    keelB: [-L * 0.52, 0, 0],
    left: [0, 0.055, W],
    right: [0, 0.055, -W],
    top: [0, 0.155, 0],
    foldA: [L * 0.44, 0.05, 0],
    foldB: [-L * 0.44, 0.05, 0],
  } as const;
  const triangles: (keyof typeof p)[][] = [
    ['bow', 'left', 'keelA'],
    ['keelA', 'left', 'keelB'],
    ['keelB', 'left', 'stern'],
    ['bow', 'keelA', 'right'],
    ['keelA', 'keelB', 'right'],
    ['keelB', 'stern', 'right'],
    // Środkowy żagielek to dwie strony tej samej zakładki.
    ['foldA', 'top', 'left'],
    ['top', 'foldB', 'left'],
    ['foldA', 'right', 'top'],
    ['top', 'right', 'foldB'],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array(triangles.flatMap((t) => t.flatMap((k) => [...p[k]]))),
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function haloTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++)
    gradient.addColorStop(i / 8, `rgba(255,255,255,${0.9 * (1 - i / 8) ** 3})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/** Łódki czekające na wieku skrzynki: przesunięcie od środka pola (m), obrót i skala. */
const WAITING = [
  { x: -0.24, z: 0.13, yaw: 0.2, scale: 0.85 },
  { x: 0.06, z: 0.1, yaw: -0.5, scale: 0.75 },
  { x: -0.2, z: -0.12, yaw: -0.15, scale: 0.95 },
] as const;

/** Łódki na wodzie: papier, płomyk, odblask i poświata świeczki jako siatki instancji. */
export class HubBoatsView {
  readonly root = new Group();
  private readonly paper: InstancedMesh;
  private readonly flame: InstancedMesh;
  private readonly halo: InstancedMesh;
  /** Poświata wokół płomyka, zwrócona do kamery. */
  private readonly aura: InstancedMesh;
  private readonly glow: Color;
  private readonly shade = new Color();
  private readonly texture = haloTexture();
  private readonly resources: (BufferGeometry | Material)[] = [];
  private time = 0;

  constructor(
    private readonly sim: HubBoats,
    private readonly t: Tuning['hub'],
    /** Środek wieka skrzynki z łódkami. */
    private readonly stand: Vec3,
  ) {
    this.root.name = 'hub-boats';
    this.glow = new Color(t.boatCandleColor);
    const mesh = (
      geometry: BufferGeometry,
      material: Material,
      count = t.boatMax,
    ) => {
      const instanced = new InstancedMesh(geometry, material, count);
      instanced.instanceMatrix.setUsage(DynamicDrawUsage);
      instanced.frustumCulled = false;
      this.resources.push(geometry, material);
      this.root.add(instanced);
      return instanced;
    };
    this.paper = mesh(
      createPaperBoatGeometry(),
      new MeshToonMaterial({
        color: '#d9cba4',
        emissive: '#5e3d16',
        gradientMap,
        side: DoubleSide,
      }),
      t.boatMax + WAITING.length,
    );
    const wick = new SphereGeometry(0.016, 8, 8);
    wick.scale(1, 1.9, 1);
    this.flame = mesh(
      wick,
      new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    );
    const plane = new PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    const light = () =>
      new MeshBasicMaterial({
        color: '#ffffff',
        map: this.texture,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
    this.halo = mesh(plane, light());
    this.aura = mesh(new PlaneGeometry(1, 1), light());
    for (const glowing of [this.flame, this.halo, this.aura])
      glowing.userData.noOutline = true;
  }

  update(alpha: number, dt: number, facing: Quaternion | null): void {
    this.time += dt;
    const { boats } = this.sim;
    const count = Math.min(boats.length, this.t.boatMax);
    for (let i = 0; i < count; i++) {
      const boat = boats[i]!;
      const yaw = MathUtils.lerp(boat.previousYaw, boat.yaw, alpha);
      spot.lerpVectors(
        boat.previous as Vector3,
        boat.position as Vector3,
        alpha,
      );
      const flicker =
        boat.light *
        (0.86 +
          0.09 * Math.sin(this.time * 11 + boat.phase * 5) +
          0.05 * Math.sin(this.time * 23 + boat.phase * 9));
      spin.setFromAxisAngle(UP, yaw);
      this.paper.setMatrixAt(
        i,
        matrix.compose(spot, spin, size.setScalar(this.t.boatScale)),
      );
      const { y } = spot;
      spot.y = y + 0.125 * this.t.boatScale;
      spot.x += Math.cos(yaw) * 0.055 * this.t.boatScale;
      spot.z -= Math.sin(yaw) * 0.055 * this.t.boatScale;
      this.flame.setMatrixAt(
        i,
        matrix.compose(
          spot,
          spin,
          size.set(1, flicker, 1).multiplyScalar(this.t.boatScale),
        ),
      );
      this.shade.copy(this.glow).multiplyScalar(boat.light * 1.6);
      this.flame.setColorAt(i, this.shade);
      this.aura.setMatrixAt(
        i,
        matrix.compose(
          spot,
          facing ?? spin,
          size.setScalar(this.t.boatAuraM * (0.92 + 0.08 * flicker)),
        ),
      );
      this.shade.copy(this.glow).multiplyScalar(flicker * 0.55);
      this.aura.setColorAt(i, this.shade);
      spot.y = y + 0.012;
      this.halo.setMatrixAt(
        i,
        matrix.compose(
          spot,
          spin,
          size.setScalar(this.t.boatGlowM * (0.9 + 0.1 * flicker)),
        ),
      );
      this.shade.copy(this.glow).multiplyScalar(flicker * 0.75);
      this.halo.setColorAt(i, this.shade);
    }
    for (const mesh of [this.paper, this.flame, this.halo, this.aura]) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    WAITING.forEach(({ x, z, yaw, scale }, i) => {
      spot.set(this.stand.x + x, this.stand.y, this.stand.z + z);
      spin.setFromAxisAngle(UP, yaw);
      this.paper.setMatrixAt(
        count + i,
        matrix.compose(spot, spin, size.setScalar(scale)),
      );
    });
    this.paper.count = count + WAITING.length;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const mesh of [this.paper, this.flame, this.halo, this.aura])
      mesh.dispose();
    for (const resource of this.resources) resource.dispose();
    this.texture?.dispose();
  }
}
