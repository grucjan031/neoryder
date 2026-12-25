import { Group, InstancedMesh, Matrix4, Mesh, Sphere } from 'three';
import type { Object3D } from 'three';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { cloneCityModel } from '../cityModels';

export type SpinnerDefinition = Extract<
  SetPieceDefinition,
  { kind: 'spinner' }
>;
type Definition = SpinnerDefinition;
type Rider = NonNullable<Definition['riders']>[number];

interface RiderPart {
  copies: InstancedMesh;
  local: Matrix4;
}

const copyMatrix = new Matrix4();

/** Siatki modelu z macierzami względem jego początku. */
export function riderMeshes(model: Object3D): { mesh: Mesh; local: Matrix4 }[] {
  model.updateMatrixWorld(true);
  const found: { mesh: Mesh; local: Matrix4 }[] = [];
  model.traverseVisible((node) => {
    if (node instanceof Mesh)
      found.push({ mesh: node, local: node.matrixWorld.clone() });
  });
  return found;
}

export interface RiderPose {
  x: number;
  y: number;
  z: number;
  /** Obrót kopii wokół lokalnej osi elementu. */
  turn: number;
}

/** Kąt obrotu elementu w chwili `timeS`. */
export function spinnerAngle(def: Definition, timeS: number): number {
  const phase = (timeS / def.periodS) * Math.PI * 2;
  return def.swingRad ? def.swingRad * Math.sin(phase) : phase;
}

/** Pozycja kopii w układzie obracanej piasty; `angle` to bieżący kąt piasty. */
export function riderPose(
  axis: Definition['axis'],
  rider: Rider,
  index: number,
  angle: number,
): RiderPose {
  const a = (rider.phaseRad ?? 0) + (index / rider.count) * Math.PI * 2;
  const u = rider.radiusM * Math.cos(a),
    v = rider.radiusM * Math.sin(a);
  const turn = rider.upright ? -angle : 0;
  if (axis === 'z') return { x: u, y: v, z: 0, turn };
  if (axis === 'x') return { x: 0, y: u, z: v, turn };
  const bob = rider.bobM
    ? rider.bobM * Math.sin(angle * (rider.bobsPerTurn ?? 3) + a * 2)
    : 0;
  return { x: u, y: (rider.heightM ?? 0) + bob, z: v, turn: -a };
}

/** Obracany model miasta z opcjonalnymi kopiami na obwodzie (koło, karuzela, ruletka). */
export class Spinner {
  readonly root = new Group();
  private readonly hub = new Group();
  private readonly riders: {
    node: Group;
    rider: Rider;
    index: number;
    parts: RiderPart[];
  }[] = [];
  private disposed = false;
  readonly line?: string;

  constructor(private readonly def: Definition) {
    if (def.drive) this.line = def.drive;
    this.root.name = 'spinner';
    this.root.position.copy(def.position);
    this.root.rotation.y = def.yaw ?? 0;
    this.root.scale.setScalar(def.scale ?? 1);
    this.root.add(this.hub);
    this.attach(this.hub, def.model);
    for (const rider of def.riders ?? []) {
      const parts: RiderPart[] = [];
      for (let index = 0; index < rider.count; index++) {
        const node = new Group();
        this.hub.add(node);
        this.riders.push({ node, rider, index, parts });
        if (rider.count === 1) this.attach(node, rider.model);
      }
      if (rider.count > 1) this.attachCopies(rider, parts);
    }
    this.update(0);
  }

  private attach(parent: Group, model: string): void {
    void cloneCityModel(model).then((clone) => {
      if (clone && !this.disposed) parent.add(clone);
    });
  }

  /** Kopie na obwodzie dzielą model, więc każda jego część to jedno wywołanie na całe koło. */
  private attachCopies(rider: Rider, parts: RiderPart[]): void {
    void cloneCityModel(rider.model).then((clone) => {
      if (!clone || this.disposed) return;
      for (const { mesh, local } of riderMeshes(clone)) {
        const copies = new InstancedMesh(
          mesh.geometry,
          mesh.material,
          rider.count,
        );
        copies.name = mesh.name;
        copies.userData = { ...mesh.userData };
        copies.renderOrder = mesh.renderOrder;
        copies.layers.mask = mesh.layers.mask;
        if (!mesh.geometry.boundingSphere)
          mesh.geometry.computeBoundingSphere();
        const own = mesh.geometry.boundingSphere!.clone().applyMatrix4(local);
        // Stała kula całego obwodu: kopie krążą, a obwiednia zostaje.
        copies.boundingSphere = new Sphere(
          undefined,
          Math.hypot(rider.radiusM, (rider.heightM ?? 0) + (rider.bobM ?? 0)) +
            own.center.length() +
            own.radius,
        );
        parts.push({ copies, local });
        this.hub.add(copies);
      }
      this.placeCopies();
    });
  }

  private placeCopies(): void {
    for (const { node, index, parts } of this.riders) {
      if (!parts.length) continue;
      node.updateMatrix();
      for (const { copies, local } of parts) {
        copies.setMatrixAt(
          index,
          copyMatrix.multiplyMatrices(node.matrix, local),
        );
        copies.instanceMatrix.needsUpdate = true;
      }
    }
  }

  update(timeS: number): void {
    const { axis } = this.def;
    const angle = spinnerAngle(this.def, timeS);
    this.hub.rotation[axis] = angle;
    for (const { node, rider, index } of this.riders) {
      const pose = riderPose(axis, rider, index, angle);
      node.position.set(pose.x, pose.y, pose.z);
      node.rotation[axis] = pose.turn;
    }
    this.placeCopies();
  }

  /** Geometria i materiały należą do cache modeli; tu odpinane są tylko kopie. */
  dispose(): void {
    this.disposed = true;
    for (const { parts } of this.riders)
      for (const { copies } of parts) copies.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
