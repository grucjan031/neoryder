import {
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Sphere,
  Vector3,
} from 'three';
import type { Vec3 } from '../../core/math';
import { armPose } from '../../world/arms';
import type { ArmDefinition } from '../../world/arms';
import { carrierPose, conveyorTrack } from '../../world/conveyors';
import type { ConveyorDefinition } from '../../world/conveyors';
import { cloneCityModel } from '../cityModels';
import { riderMeshes } from './spinner';

/** Ramiona dalej od siebie niż tyle (m) dostają osobne kopie, żeby kadr mógł je pominąć. */
const ARM_CELL_M = 14;

const position = new Vector3(),
  rotation = new Quaternion(),
  euler = new Euler(0, 0, 0, 'YXZ'),
  size = new Vector3(),
  matrix = new Matrix4();

/** Kopie jednego modelu, które ruszają się co klatkę; każda część modelu to jedno wywołanie. */
class Swarm {
  private meshes: { copies: InstancedMesh; local: Matrix4 }[] = [];
  private readonly poses: Matrix4[];
  private disposed = false;

  constructor(
    root: Group,
    model: string,
    count: number,
    private readonly scale: number,
    center: Vec3,
    radius: number,
  ) {
    this.poses = Array.from({ length: count }, () => new Matrix4());
    void cloneCityModel(model).then((clone) => {
      if (!clone || this.disposed) return;
      this.meshes = riderMeshes(clone).map(({ mesh, local }) => {
        const copies = new InstancedMesh(mesh.geometry, mesh.material, count);
        copies.name = mesh.name;
        copies.userData = { ...mesh.userData };
        copies.renderOrder = mesh.renderOrder;
        copies.layers.mask = mesh.layers.mask;
        if (!mesh.geometry.boundingSphere)
          mesh.geometry.computeBoundingSphere();
        const own = mesh.geometry.boundingSphere!.clone().applyMatrix4(local);
        // Stała kula całego toru: kopie krążą, a obwiednia zostaje.
        copies.boundingSphere = new Sphere(
          new Vector3(center.x, center.y, center.z),
          radius + (own.center.length() + own.radius) * scale,
        );
        root.add(copies);
        return { copies, local };
      });
      this.flush();
    });
  }

  set(index: number, at: Vec3, yaw: number, pitch = 0, visible = true): void {
    position.copy(at);
    rotation.setFromEuler(euler.set(-pitch, yaw, 0));
    size.setScalar(visible ? this.scale : 0);
    this.poses[index]!.compose(position, rotation, size);
  }

  flush(): void {
    for (const { copies, local } of this.meshes) {
      for (const [i, pose] of this.poses.entries())
        copies.setMatrixAt(i, matrix.multiplyMatrices(pose, local));
      copies.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const { copies } of this.meshes) copies.dispose();
  }
}

interface ArmGroup {
  arms: ArmDefinition[];
  turn: Swarm;
  upper: Swarm;
  fore: Swarm;
  hand: Swarm;
  item?: Swarm;
}

type LineTime = (line: string | undefined) => number;

/** Widok przenośników i ramion robotów; pozy liczą te same funkcje co ruchome bryły pocisków. */
export class MovingModels {
  readonly root = new Group();
  private readonly belts: { def: ConveyorDefinition; swarm: Swarm }[] = [];
  private readonly groups: ArmGroup[] = [];

  constructor(pieces: readonly (ConveyorDefinition | ArmDefinition)[]) {
    this.root.name = 'moving-models';
    const cells = new Map<string, ArmDefinition[]>();
    for (const def of pieces) {
      if (def.kind === 'conveyor') {
        const { points } = conveyorTrack(def);
        const min = new Vector3(Infinity, Infinity, Infinity),
          max = new Vector3(-Infinity, -Infinity, -Infinity);
        for (const p of points) {
          position.copy(p);
          min.min(position);
          max.max(position);
        }
        const swarm = new Swarm(
          this.root,
          def.model,
          def.count,
          def.scale ?? 1,
          new Vector3().addVectors(min, max).multiplyScalar(0.5),
          min.distanceTo(max) / 2,
        );
        this.belts.push({ def, swarm });
        continue;
      }
      const { models: m, position: p } = def;
      const key = [
        m.turn,
        m.upper,
        m.fore,
        m.hand,
        def.item ?? '',
        Math.floor(p.x / ARM_CELL_M),
        Math.floor(p.y / 4),
        Math.floor(p.z / ARM_CELL_M),
      ].join();
      const cell = cells.get(key);
      if (cell) cell.push(def);
      else cells.set(key, [def]);
    }
    for (const arms of cells.values()) {
      const first = arms[0]!;
      const center = new Vector3();
      for (const arm of arms) center.add(position.copy(arm.position));
      center.divideScalar(arms.length);
      const spread = Math.max(
        ...arms.map((arm) => center.distanceTo(position.copy(arm.position))),
      );
      const reach = Math.max(
        ...arms.map((a) => a.shoulderM + a.upperM + a.foreM + a.handM),
      );
      const swarm = (model: string) =>
        new Swarm(this.root, model, arms.length, 1, center, spread + reach);
      this.groups.push({
        arms,
        turn: swarm(first.models.turn),
        upper: swarm(first.models.upper),
        fore: swarm(first.models.fore),
        hand: swarm(first.models.hand),
        ...(first.item ? { item: swarm(first.item) } : {}),
      });
    }
  }

  update(time: LineTime): void {
    for (const { def, swarm } of this.belts) {
      const t = time(def.drive);
      for (let i = 0; i < def.count; i++) {
        const pose = carrierPose(def, t, i);
        swarm.set(i, pose.position, pose.yaw);
      }
      swarm.flush();
    }
    for (const group of this.groups) {
      const { arms, turn, upper, fore, hand, item } = group;
      for (const [i, def] of arms.entries()) {
        const pose = armPose(def, time(def.drive));
        turn.set(i, def.position, pose.yaw);
        upper.set(i, pose.shoulder, pose.yaw, pose.upperPitch);
        fore.set(i, pose.elbow, pose.yaw, pose.forePitch);
        hand.set(i, pose.wrist, pose.handYaw);
        item?.set(
          i,
          { ...pose.wrist, y: pose.wrist.y - def.handM },
          pose.handYaw,
          0,
          pose.holds,
        );
      }
      for (const swarm of [turn, upper, fore, hand, item]) swarm?.flush();
    }
  }

  /** Geometria i materiały należą do cache modeli; tu odpinane są tylko kopie. */
  dispose(): void {
    for (const { swarm } of this.belts) swarm.dispose();
    for (const { turn, upper, fore, hand, item } of this.groups)
      for (const swarm of [turn, upper, fore, hand, item]) swarm?.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
