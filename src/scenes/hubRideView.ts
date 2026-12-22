import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import type { HubRide } from '../world/hubRide';
import { radialTexture } from './hubNightTrainView';

/** Oś nastawnika względem środka podłogi wagonu (model `kz_home_desk`). */
export const RIDE_LEVER = { x: -5.73, y: 0.98, z: -0.3 };
/** Makieta względem środka podłogi wagonu; tor jak `LOOP` w `kz_diorama.py`. */
const DIORAMA = { x: 4.2, y: 0.824, z: -0.68 };
const TRAIN_SCALE = 1.5;
const LOOP = { half: 0.78, radius: 0.31 };

/** Punkt i kierunek jazdy na torze makiety po drodze `s` (m). */
export function loopPose(s: number): { x: number; z: number; yaw: number } {
  const { half, radius } = LOOP;
  const straight = half * 2;
  const arc = Math.PI * radius;
  let rest = MathUtils.euclideanModulo(s, 2 * (straight + arc));
  const back = rest >= straight + arc;
  if (back) rest -= straight + arc;
  const sign = back ? -1 : 1;
  if (rest < straight)
    return {
      x: sign * (rest - half),
      z: sign * radius,
      yaw: back ? Math.PI : 0,
    };
  const angle = (rest - straight) / radius;
  return {
    x: sign * (half + radius * Math.sin(angle)),
    z: sign * radius * Math.cos(angle),
    yaw: angle + (back ? Math.PI : 0),
  };
}

const WALL_GAP_M = 0.29;
const WALL_H_M = 2.6;
const LAMP_COLORS = ['#ffae1a', '#fff1d6', '#3d7bff', '#ffae1a', '#6dff4a'];
const CABLES = 3;

/** Tunel za oknami: czarne ściany, przelatujące lampy i falujące kable. Widać go tylko od środka wagonu. */
export class HubRideView {
  readonly root = new Group();
  private readonly wall = new MeshBasicMaterial({
    color: '#04050b',
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly glow = new MeshBasicMaterial({
    map: radialTexture(),
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  private readonly cable = new MeshBasicMaterial({
    color: '#3a3f63',
    transparent: true,
    depthWrite: false,
  });
  private readonly plane = new PlaneGeometry(1, 1);
  private readonly lamps: InstancedMesh;
  private readonly cables: Mesh[] = [];
  private readonly walls: Mesh[] = [];
  private readonly lever = new Group();
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private leverRad = 0;
  private readonly toy = new Group();
  private toyM = 0;

  constructor(
    private readonly ride: HubRide,
    private readonly t: Tuning['hub'],
  ) {
    const { center, half } = ride.car;
    this.root.name = 'hub-ride';
    this.root.position.set(center.x, center.y, center.z);
    this.lever.position.set(RIDE_LEVER.x, RIDE_LEVER.y, RIDE_LEVER.z);
    this.lever.rotation.order = 'YXZ';
    const length = half.x * 2 + 1.6;
    for (const side of [-1, 1]) {
      const wall = this.quad(this.wall, length, WALL_H_M);
      wall.position.set(0, WALL_H_M / 2, side * (half.z + WALL_GAP_M));
      wall.rotation.y = side < 0 ? 0 : Math.PI;
      this.walls.push(wall);
      for (let i = 0; i < CABLES; i++) {
        const cable = this.quad(this.cable, length, 0.025);
        cable.position.set(0, 0, side * (half.z + WALL_GAP_M - 0.008));
        cable.rotation.y = wall.rotation.y;
        cable.userData.index = i;
        cable.renderOrder = 2;
        this.cables.push(cable);
      }
    }
    // Czoło: tunel przed kabiną.
    const front = this.quad(this.wall, half.z * 2 + 1, WALL_H_M);
    front.position.set(-half.x - 0.29, WALL_H_M / 2, 0);
    front.rotation.y = Math.PI / 2;
    this.walls.push(front);
    this.lamps = new InstancedMesh(
      this.plane,
      this.glow,
      2 * t.rideLampCount + t.rideFrontLamps,
    );
    this.lamps.frustumCulled = false;
    this.lamps.renderOrder = 3;
    this.lamps.userData.noOutline = true;
    const color = new Color();
    for (let i = 0; i < this.lamps.count; i++)
      this.lamps.setColorAt(i, color.set(LAMP_COLORS[i % LAMP_COLORS.length]!));
    this.root.add(this.lamps);
    this.update(1, 0);
  }

  private quad(material: MeshBasicMaterial, w: number, h: number): Mesh {
    const mesh = new Mesh(this.plane, material);
    mesh.scale.set(w, h, 1);
    mesh.userData.noOutline = true;
    mesh.renderOrder = 1;
    this.root.add(mesh);
    return mesh;
  }

  async load(parent: Object3D): Promise<void> {
    const [model, toy] = await Promise.all([
      cloneCityModel('kz_home_lever'),
      cloneCityModel('kz_home_minitrain'),
    ]);
    if (model) this.lever.add(model);
    if (toy) this.toy.add(toy);
    this.toy.scale.setScalar(TRAIN_SCALE);
    // Korba i kolejka z makiety zostają widoczne także wtedy, gdy tunel jest zgaszony.
    const holder = new Group();
    holder.position.copy(this.root.position);
    holder.add(this.lever, this.toy);
    parent.add(holder);
  }

  update(alpha: number, dt: number): void {
    const { ride, t } = this;
    this.leverRad = MathUtils.damp(
      this.leverRad,
      ride.active ? t.rideLeverRad * (0.35 + 0.65 * ride.speed) : 0,
      t.rideLeverRate,
      dt,
    );
    this.lever.rotation.y = -this.leverRad;
    this.toyM += dt * t.dioramaSpeedMS;
    const pose = loopPose(this.toyM);
    this.toy.position.set(DIORAMA.x + pose.x, DIORAMA.y, DIORAMA.z + pose.z);
    this.toy.rotation.y = pose.yaw;
    const dark = MathUtils.lerp(ride.previousDark, ride.dark, alpha);
    this.root.visible = dark > 0;
    if (!this.root.visible) return;
    this.wall.opacity = dark;
    // Pełna zasłona zapisuje głębię, żeby tusz nie rysował stacji zza tunelu.
    this.wall.depthWrite = dark >= 1;
    for (const wall of this.walls) wall.userData.noOutline = dark < 1;
    this.cable.opacity = dark * 0.8;
    this.glow.opacity = dark;
    const travel = MathUtils.lerp(ride.previousTravelM, ride.travelM, alpha);
    const { half } = ride.car;
    const span = t.rideLampCount * t.rideLampGapM;
    const stretch = 1 + ride.speed * t.rideStreak;
    for (let i = 0; i < t.rideLampCount; i++)
      for (const side of [0, 1]) {
        // Skład jedzie na zachód, więc tunel ucieka na wschód.
        const x =
          MathUtils.euclideanModulo(
            i * t.rideLampGapM + side * 1.7 + travel,
            span,
          ) -
          span / 2;
        const z = (side ? 1 : -1) * (half.z + WALL_GAP_M - 0.014);
        this.matrix.makeScale(0.55 * stretch, 0.55, 1);
        this.matrix.setPosition(x, 1.32 + ((i * 7) % 3) * 0.1, z);
        this.lamps.setMatrixAt(i * 2 + side, this.matrix);
      }
    // Przed kabiną światła rosną z głębi i uciekają na boki.
    for (let i = 0; i < t.rideFrontLamps; i++) {
      const u = MathUtils.euclideanModulo(
        i / t.rideFrontLamps + travel / t.rideFrontDepthM,
        1,
      );
      const near = u * u * u;
      const size = 0.04 + near * 0.5;
      const side = i % 2 ? 1 : -1;
      this.matrix.makeRotationY(Math.PI / 2);
      this.matrix.scale(this.scale.set(size, size, 1));
      this.matrix.setPosition(
        -half.x - 0.27,
        1.3 + near * 0.45,
        side * (0.05 + near * half.z),
      );
      this.lamps.setMatrixAt(2 * t.rideLampCount + i, this.matrix);
    }
    this.lamps.instanceMatrix.needsUpdate = true;
    for (const cable of this.cables) {
      const i = cable.userData.index as number;
      cable.position.y =
        1.05 + i * 0.16 + Math.abs(Math.sin(travel * 0.22 + i * 0.5)) * 0.22;
    }
  }

  dispose(): void {
    this.plane.dispose();
    this.wall.dispose();
    this.cable.dispose();
    this.glow.map?.dispose();
    this.glow.dispose();
    this.lamps.dispose();
  }
}
