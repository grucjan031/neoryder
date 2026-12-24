import { Group } from 'three';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { cloneCityModel } from '../cityModels';

type Definition = Extract<SetPieceDefinition, { kind: 'spinner' }>;
type Rider = NonNullable<Definition['riders']>[number];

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
  private readonly riders: { node: Group; rider: Rider; index: number }[] = [];
  private disposed = false;

  constructor(private readonly def: Definition) {
    this.root.name = 'spinner';
    this.root.position.copy(def.position);
    this.root.rotation.y = def.yaw ?? 0;
    this.root.scale.setScalar(def.scale ?? 1);
    this.root.add(this.hub);
    this.attach(this.hub, def.model);
    for (const rider of def.riders ?? [])
      for (let index = 0; index < rider.count; index++) {
        const node = new Group();
        this.hub.add(node);
        this.riders.push({ node, rider, index });
        this.attach(node, rider.model);
      }
    this.update(0);
  }

  private attach(parent: Group, model: string): void {
    void cloneCityModel(model).then((clone) => {
      if (clone && !this.disposed) parent.add(clone);
    });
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
  }

  /** Geometria i materiały należą do cache modeli; tu odpinane są tylko kopie. */
  dispose(): void {
    this.disposed = true;
    this.root.removeFromParent();
    this.root.clear();
  }
}
