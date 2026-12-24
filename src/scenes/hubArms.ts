import { Object3D, Quaternion, Vector3 } from 'three';

const parentWorld = new Quaternion();
const swing = new Quaternion();
const origin = new Vector3();
const current = new Vector3();
const wanted = new Vector3();
const elbow = new Vector3();
const along = new Vector3();

export interface Arm {
  upper: Object3D;
  fore: Object3D;
  hand: Object3D;
  finger: Object3D;
}

/** Kości obu rąk postaci; `null`, gdy szkielet nie ma kompletu. */
export function findArms(root: Object3D): [Arm, Arm] | null {
  const arm = (side: 'L' | 'R'): Arm | null => {
    const bone = (name: string): Object3D | undefined =>
      root.getObjectByName(`DEF-${name}${side}`);
    const upper = bone('upper_arm');
    const fore = bone('forearm');
    const hand = bone('hand');
    const finger = bone('f_middle01');
    return upper && fore && hand && finger
      ? { upper, fore, hand, finger }
      : null;
  };
  const left = arm('L');
  const right = arm('R');
  return left && right ? [left, right] : null;
}

/** Obraca kość najkrótszym łukiem tak, by `tip` leżał w kierunku `goal` (świat). */
function aim(bone: Object3D, tip: Object3D, goal: Vector3): void {
  bone.getWorldPosition(origin);
  tip.getWorldPosition(current).sub(origin).normalize();
  wanted.copy(goal).sub(origin).normalize();
  swing.setFromUnitVectors(current, wanted);
  bone.parent!.getWorldQuaternion(parentWorld);
  bone.quaternion
    .premultiply(parentWorld)
    .premultiply(swing)
    .premultiply(parentWorld.invert())
    .normalize();
  bone.updateMatrixWorld(true);
}

/**
 * Prowadzi rękę do punktów w świecie: nadgarstek i palce. `pole` to kierunek łokcia w świecie
 * (wektor zostaje nadpisany).
 */
export function solveArm(
  arm: Arm,
  wrist: Vector3,
  finger: Vector3,
  pole: Vector3,
): void {
  // Łokieć: przecięcie sfer ramienia i przedramienia po stronie bieguna.
  arm.upper.getWorldPosition(origin);
  const upper = arm.fore.getWorldPosition(current).distanceTo(origin);
  const fore = arm.hand.getWorldPosition(wanted).distanceTo(current);
  along.copy(wrist).sub(origin);
  const reach = Math.min(along.length(), (upper + fore) * 0.995);
  along.normalize();
  pole.addScaledVector(along, -pole.dot(along)).normalize();
  const forward = (upper * upper + reach * reach - fore * fore) / (2 * reach);
  const side = Math.sqrt(Math.max(0, upper * upper - forward * forward));
  elbow
    .copy(origin)
    .addScaledVector(along, forward)
    .addScaledVector(pole, side);
  aim(arm.upper, arm.fore, elbow);
  aim(arm.fore, arm.hand, wrist);
  aim(arm.hand, arm.finger, finger);
}
