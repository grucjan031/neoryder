import {
  Box3,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Sphere,
  Vector3,
} from 'three';
import type { Vec3 } from '../../core/math';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { armPose } from '../../world/arms';
import type { ArmDefinition } from '../../world/arms';
import { carrierPose, conveyorTrack } from '../../world/conveyors';
import type { ConveyorDefinition } from '../../world/conveyors';
import { cloneCityModel } from '../cityModels';
import { shuttlePosition } from '../../world/shuttles';
import type { ShuttleDefinition } from '../../world/shuttles';
import { riderMeshes, spinnerAngle } from './spinner';
import type { SpinnerDefinition } from './spinner';

const position = new Vector3(),
  rotation = new Quaternion(),
  euler = new Euler(0, 0, 0, 'YXZ'),
  size = new Vector3(),
  matrix = new Matrix4(),
  turned = new Quaternion(),
  AXES = {
    x: new Vector3(1, 0, 0),
    y: new Vector3(0, 1, 0),
    z: new Vector3(0, 0, 1),
  };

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

  /** Element z własną osią obrotu: `angle` wokół lokalnej osi `axis` po skręcie `yaw`. */
  spin(
    index: number,
    at: Vec3,
    yaw: number,
    axis: 'x' | 'y' | 'z',
    angle: number,
  ): void {
    position.copy(at);
    rotation.setFromEuler(euler.set(0, yaw, 0));
    turned.setFromAxisAngle(AXES[axis], angle);
    size.setScalar(this.scale);
    this.poses[index]!.compose(position, rotation.multiply(turned), size);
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
  /** Przedmioty w chwytakach; ramiona z różnym ładunkiem dzielą resztę modelu. */
  items: { arms: number[]; swarm: Swarm }[];
}

/** Części maszyn na linii: to samo koło lub ten sam suwak w kilku miejscach. */
export type TwinDefinition = ShuttleDefinition | SpinnerDefinition;

/** Bliźniacze części linii (ten sam model i skala, bez kopii na obwodzie), które warto rysować razem. */
export function twinPieces(
  pieces: readonly SetPieceDefinition[],
): TwinDefinition[][] {
  const groups = new Map<string, TwinDefinition[]>();
  for (const def of pieces) {
    if (def.kind !== 'shuttle' && def.kind !== 'spinner') continue;
    if (!def.drive || (def.kind === 'spinner' && def.riders)) continue;
    const key = `${def.model}:${def.scale ?? 1}`;
    const group = groups.get(key);
    if (group) group.push(def);
    else groups.set(key, [def]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

type LineTime = (line: string | undefined) => number;

/** Widok przenośników i ramion robotów; pozy liczą te same funkcje co ruchome bryły pocisków. */
export class MovingModels {
  readonly root = new Group();
  private readonly belts: { def: ConveyorDefinition; swarm: Swarm }[] = [];
  private readonly groups: ArmGroup[] = [];
  private readonly twins: { defs: TwinDefinition[]; swarm: Swarm }[] = [];

  constructor(
    pieces: readonly (ConveyorDefinition | ArmDefinition)[],
    twins: readonly TwinDefinition[][] = [],
  ) {
    this.root.name = 'moving-models';
    for (const defs of twins) {
      const box = new Box3();
      for (const def of defs) {
        box.expandByPoint(position.copy(def.position));
        if (def.kind === 'shuttle') box.expandByPoint(position.copy(def.to));
      }
      const swarm = new Swarm(
        this.root,
        defs[0]!.model,
        defs.length,
        defs[0]!.scale ?? 1,
        box.getCenter(new Vector3()),
        box.min.distanceTo(box.max) / 2,
      );
      this.twins.push({ defs, swarm });
    }
    const sets = new Map<string, ArmDefinition[]>();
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
      const { models: m } = def;
      const key = [m.turn, m.upper, m.fore, m.hand].join();
      const same = sets.get(key);
      if (same) same.push(def);
      else sets.set(key, [def]);
    }
    // Ramię to kilkanaście części, więc jedna grupa na całą mapę jest tańsza niż dzielenie na kadry.
    for (const arms of sets.values()) {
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
      const swarm = (model: string, count = arms.length) =>
        new Swarm(this.root, model, count, 1, center, spread + reach);
      const held = new Map<string, number[]>();
      for (const [i, { item }] of arms.entries())
        if (item) held.set(item, [...(held.get(item) ?? []), i]);
      this.groups.push({
        arms,
        turn: swarm(first.models.turn),
        upper: swarm(first.models.upper),
        fore: swarm(first.models.fore),
        hand: swarm(first.models.hand),
        items: [...held].map(([model, indices]) => ({
          arms: indices,
          swarm: swarm(model, indices.length),
        })),
      });
    }
  }

  update(time: LineTime): void {
    for (const { defs, swarm } of this.twins) {
      for (const [i, def] of defs.entries()) {
        const t = time(def.drive);
        if (def.kind === 'shuttle')
          swarm.set(i, shuttlePosition(def, t), def.yaw ?? 0);
        else
          swarm.spin(
            i,
            def.position,
            def.yaw ?? 0,
            def.axis,
            spinnerAngle(def, t),
          );
      }
      swarm.flush();
    }
    for (const { def, swarm } of this.belts) {
      const t = time(def.drive);
      for (let i = 0; i < def.count; i++) {
        const pose = carrierPose(def, t, i);
        swarm.set(i, pose.position, pose.yaw);
      }
      swarm.flush();
    }
    for (const group of this.groups) {
      const { arms, turn, upper, fore, hand, items } = group;
      const poses = arms.map((def) => armPose(def, time(def.drive)));
      for (const [i, def] of arms.entries()) {
        const pose = poses[i]!;
        turn.set(i, def.position, pose.yaw);
        upper.set(i, pose.shoulder, pose.yaw, pose.upperPitch);
        fore.set(i, pose.elbow, pose.yaw, pose.forePitch);
        hand.set(i, pose.wrist, pose.handYaw);
      }
      for (const { arms: owners, swarm } of items)
        for (const [slot, i] of owners.entries()) {
          const { wrist, handYaw, holds } = poses[i]!;
          swarm.set(
            slot,
            { ...wrist, y: wrist.y - arms[i]!.handM },
            handYaw,
            0,
            holds,
          );
        }
      for (const swarm of [turn, upper, fore, hand]) swarm.flush();
      for (const { swarm } of items) swarm.flush();
    }
  }

  /** Geometria i materiały należą do cache modeli; tu odpinane są tylko kopie. */
  dispose(): void {
    for (const { swarm } of [...this.belts, ...this.twins]) swarm.dispose();
    for (const { turn, upper, fore, hand, items } of this.groups) {
      for (const swarm of [turn, upper, fore, hand]) swarm.dispose();
      for (const { swarm } of items) swarm.dispose();
    }
    this.root.removeFromParent();
    this.root.clear();
  }
}
