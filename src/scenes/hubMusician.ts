import { Object3D, Vector3 } from 'three';
import type { Tuning } from '../core/tuning';
import { findArms, solveArm } from './hubArms';
import type { Arm } from './hubArms';

const target = new Vector3();
const fingertip = new Vector3();
const pole = new Vector3();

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
  private level = 0;

  private constructor(
    private readonly root: Object3D,
    readonly guitar: Object3D,
    private readonly song: { bpm: number; firstBeatS: number },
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
    song: { bpm: number; firstBeatS: number },
    t: Tuning['hub'],
  ): HubMusician | null {
    const arms = findArms(root);
    if (!arms) return null;
    return new HubMusician(root, guitar, song, t, arms);
  }

  /** Po aktualizacji miksera, przed `skeleton.update()`. */
  pose(dt: number): void {
    const { t, songS } = this;
    const goal = songS === null ? 0 : 1;
    this.level += Math.max(
      -dt / t.concertPoseFadeS,
      Math.min(dt / t.concertPoseFadeS, goal - this.level),
    );
    const { bpm, firstBeatS } = this.song;
    const beats = Math.max(0, (songS ?? 0) - firstBeatS) * (bpm / 60);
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
    fingertip.copy(to.finger);
    fingertip.x += dx;
    fingertip.y += dy;
    guitar.localToWorld(fingertip);
    pole.copy(to.elbow).transformDirection(this.root.matrixWorld);
    solveArm(arm, target, fingertip, pole);
  }

  dispose(): void {
    this.guitar.removeFromParent();
  }
}
