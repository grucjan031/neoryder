import { Object3D, Quaternion, Vector3 } from 'three';
import type { Tuning } from '../core/tuning';

const parentWorld = new Quaternion();
const swing = new Quaternion();
const origin = new Vector3();
const current = new Vector3();
const wanted = new Vector3();
const target = new Vector3();
const elbow = new Vector3();
const pole = new Vector3();
const along = new Vector3();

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

interface Arm {
  upper: Object3D;
  fore: Object3D;
  hand: Object3D;
  finger: Object3D;
}

/** Punkty gitary `kz_acoustic` w jej układzie: nadgarstki, palce i kierunki łokci (układ postaci). */
const FRET = {
  wrist: new Vector3(0.44, 0.1, 0.09),
  finger: new Vector3(0.45, 0.225, 0.05),
  elbow: new Vector3(0.45, -1, 0.1),
};
const STRUM = {
  wrist: new Vector3(-0.1, 0.31, 0.15),
  finger: new Vector3(0.02, 0.2, 0.08),
  elbow: new Vector3(-0.9, -0.35, -0.3),
};

/** Siedzący muzyk: gitara na udzie i ręce prowadzone do strun po animacji siedzenia. */
export class HubMusician {
  private readonly left: Arm;
  private readonly right: Arm;
  /** Wiek piosenki (s); `null` = trzyma gitarę i nie gra. */
  songS: number | null = null;
  singing = false;
  private level = 0;

  private constructor(
    private readonly root: Object3D,
    readonly guitar: Object3D,
    private readonly beatS: number,
    private readonly t: Tuning['hub'],
    arms: [Arm, Arm],
  ) {
    [this.left, this.right] = arms;
    const { x, y, z } = t.concertGuitar.position;
    guitar.position.set(x, y, z);
    guitar.rotation.set(
      t.concertGuitar.pitch,
      t.concertGuitar.yaw,
      t.concertGuitar.roll,
    );
    root.add(guitar);
  }

  /** `null`, gdy szkielet nie ma potrzebnych kości. */
  static attach(
    root: Object3D,
    guitar: Object3D,
    beatS: number,
    t: Tuning['hub'],
  ): HubMusician | null {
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
    if (!left || !right) return null;
    return new HubMusician(root, guitar, beatS, t, [left, right]);
  }

  /** Po aktualizacji miksera, przed `skeleton.update()`. */
  pose(dt: number): void {
    const { t, songS } = this;
    const goal = songS === null ? 0 : 1;
    this.level += Math.max(
      -dt / t.concertPoseFadeS,
      Math.min(dt / t.concertPoseFadeS, goal - this.level),
    );
    const beats = (songS ?? 0) / this.beatS;
    this.guitar.updateMatrixWorld(true);
    // Lewa ręka zmienia chwyt co takt, prawa bije w ósemkach.
    const grip =
      Math.sin(Math.floor(beats / 4) * 2.4) * t.concertGripM * this.level;
    this.reach(this.left, FRET, grip, 0);
    this.reach(
      this.right,
      STRUM,
      0,
      Math.cos(beats * Math.PI * 2) * t.concertStrumM * this.level,
    );
  }

  private reach(
    arm: Arm,
    to: { wrist: Vector3; finger: Vector3; elbow: Vector3 },
    dx: number,
    dy: number,
  ): void {
    const { guitar } = this;
    target.copy(to.wrist);
    target.x += dx;
    target.y += dy;
    guitar.localToWorld(target);
    // Łokieć: przecięcie sfer ramienia i przedramienia po stronie bieguna.
    arm.upper.getWorldPosition(origin);
    const upper = arm.fore.getWorldPosition(current).distanceTo(origin);
    const fore = arm.hand.getWorldPosition(wanted).distanceTo(current);
    along.copy(target).sub(origin);
    const reach = Math.min(along.length(), (upper + fore) * 0.995);
    along.normalize();
    pole.copy(to.elbow).transformDirection(this.root.matrixWorld);
    pole.addScaledVector(along, -pole.dot(along)).normalize();
    const forward = (upper * upper + reach * reach - fore * fore) / (2 * reach);
    const side = Math.sqrt(Math.max(0, upper * upper - forward * forward));
    elbow
      .copy(origin)
      .addScaledVector(along, forward)
      .addScaledVector(pole, side);
    aim(arm.upper, arm.fore, elbow);
    aim(arm.fore, arm.hand, target);
    target.copy(to.finger);
    target.x += dx;
    target.y += dy;
    aim(arm.hand, arm.finger, guitar.localToWorld(target));
  }

  dispose(): void {
    this.guitar.removeFromParent();
  }
}
