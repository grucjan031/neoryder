import { Group, type Object3D } from 'three';
import type { ChassisSnapshot } from './types';

const LEFT = ['wheel_FL', 'wheel_RL'];
const RIGHT = ['wheel_FR', 'wheel_RR'];

const between = (a: number, b: number, t: number): number =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/**
 * Podwozie wieżyczki jezdnej z modelu GLB (tools/blender/turret_rover.py): całość obraca się i pochyla
 * z podłożem, kadłub kołysze się na zawieszeniu, koła kręcą się o przejechaną drogę. Głowica jest dzieckiem
 * kadłuba, ale jej kierunek liczony jest w świecie.
 */
export class RoverChassis {
  readonly root = new Group();
  private readonly left: Object3D[];
  private readonly right: Object3D[];

  private constructor(
    model: Object3D,
    private readonly hull: Object3D,
    readonly headMount: Group,
    private readonly wheelRadiusM: number,
  ) {
    const wheels = (names: string[]): Object3D[] =>
      names.flatMap((name) => model.getObjectByName(name) ?? []);
    this.left = wheels(LEFT);
    this.right = wheels(RIGHT);
    // YXZ: najpierw kierunek jazdy, potem pochylenie wzdłuż niego.
    this.root.rotation.order = 'YXZ';
    this.root.add(model);
  }

  /** Bez kompletu węzłów zwraca null (zostaje bryła zastępcza). */
  static from(model: Object3D, wheelRadiusM: number): RoverChassis | null {
    const hull = model.getObjectByName('hull');
    if (![...LEFT, ...RIGHT].every((name) => model.getObjectByName(name)))
      return null;
    if (!hull) return null;
    const mount = new Group();
    mount.position.y = -hull.position.y;
    hull.add(mount);
    return new RoverChassis(model, hull, mount, wheelRadiusM);
  }

  /** `headYaw` w świecie, już po interpolacji. */
  render(
    a: ChassisSnapshot,
    b: ChassisSnapshot,
    t: number,
    head: Object3D,
    headYaw: number,
  ): void {
    const lerp = (from: number, to: number): number => from + (to - from) * t;
    const yaw = between(a.yaw, b.yaw, t);
    this.root.rotation.set(-lerp(a.grade, b.grade), yaw, 0);
    this.hull.rotation.x = lerp(a.pitch, b.pitch);
    for (const wheel of this.left)
      wheel.rotation.x = lerp(a.left, b.left) / this.wheelRadiusM;
    for (const wheel of this.right)
      wheel.rotation.x = lerp(a.right, b.right) / this.wheelRadiusM;
    head.rotation.y = headYaw - yaw;
  }
}
