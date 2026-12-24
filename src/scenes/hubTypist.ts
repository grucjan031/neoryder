import { MathUtils, Object3D, Vector3 } from 'three';
import type { Tuning } from '../core/tuning';
import { findArms, solveArm } from './hubArms';
import type { Arm } from './hubArms';

const wrist = new Vector3();
const finger = new Vector3();
const rest = new Vector3();
const pole = new Vector3();

/** Klawiatura przed siedzącym (układ postaci: stopy w zerze, twarz w +Z). */
const KEYS = { x: 0.13, y: 0.875, wristZ: 0.17, fingerZ: 0.27 };

/** Ręce piszące na klawiaturze, nałożone na animację siedzenia. Kosmetyka. */
export class HubTypist {
  private level = 1;
  private time: number;

  private constructor(
    private readonly root: Object3D,
    private readonly arms: [Arm, Arm],
    private readonly t: Tuning['hub'],
    private readonly phase: number,
  ) {
    this.time = phase * 60;
  }

  /** `null`, gdy szkielet nie ma potrzebnych kości. */
  static attach(
    root: Object3D,
    phase: number,
    t: Tuning['hub'],
  ): HubTypist | null {
    const arms = findArms(root);
    return arms ? new HubTypist(root, arms, t, phase) : null;
  }

  /** Po aktualizacji miksera, przed `skeleton.update()`; w rozmowie ręce wracają na kolana. */
  pose(dt: number, busy: boolean): void {
    const { t } = this;
    this.time += dt;
    this.level = MathUtils.damp(this.level, busy ? 1 : 0, t.typeFadeRate, dt);
    if (this.level < 0.01) return;
    // Serie uderzeń z krótkimi namysłami, w innym rytmie u każdego.
    const burst = MathUtils.smoothstep(
      Math.sin(this.time * 0.9 + this.phase * 20) +
        Math.sin(this.time * 0.37 + this.phase * 7),
      -0.9,
      -0.2,
    );
    this.arms.forEach((arm, i) => {
      const side = i === 0 ? 1 : -1;
      const beat = this.time * t.typeHz * Math.PI * 2 + i * 2.1;
      const press = Math.max(0, Math.sin(beat)) * t.typeKeyM * burst;
      const drift =
        Math.sin(this.time * 1.7 + i * 1.3 + this.phase * 9) * 0.03 * burst;
      this.reach(arm, side, drift, press);
    });
  }

  private reach(arm: Arm, side: number, drift: number, press: number): void {
    const { root, level } = this;
    wrist.set(side * KEYS.x + drift, KEYS.y, KEYS.wristZ);
    finger.set(side * (KEYS.x - 0.02) + drift, KEYS.y - press, KEYS.fingerZ);
    root.localToWorld(wrist);
    root.localToWorld(finger);
    wrist.lerp(arm.hand.getWorldPosition(rest), 1 - level);
    finger.lerp(arm.finger.getWorldPosition(rest), 1 - level);
    pole.set(side * 0.7, -1, -0.35).transformDirection(root.matrixWorld);
    solveArm(arm, wrist, finger, pole);
  }
}
