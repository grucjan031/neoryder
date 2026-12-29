import { Euler, Matrix4, Vector3 } from 'three';
import type { Color, Object3D, Quaternion } from 'three';
import type { FppEquip } from './fppEquip';
import type { Tuning } from '../core/tuning';

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** Oba końce przewodu pozostają na mimośrodach także podczas odbicia. */
function limb(model: Object3D, side: 'top' | 'bottom') {
  const pivot = model.getObjectByName('limb_' + side)!;
  const tip = model.getObjectByName('tip_' + side)!;
  const string = model.getObjectByName('string_' + side)!;
  const sign = side === 'top' ? 1 : -1;
  const axis = new Vector3(0, sign, 0);
  const direction = new Vector3();
  const length = Math.abs(
    pivot.position.y + tip.position.y - string.position.y,
  );
  return (angle: number, anchor: Vector3) => {
    pivot.rotation.x = angle * sign;
    direction
      .copy(tip.position)
      .applyQuaternion(pivot.quaternion)
      .add(pivot.position)
      .sub(anchor);
    string.position.copy(anchor);
    string.scale.set(1.42, direction.length() / length, 1.42);
    string.quaternion.setFromUnitVectors(axis, direction.normalize());
  };
}

export class FppBow {
  private readonly upper;
  private readonly lower;
  private readonly nock;
  private readonly rest;
  private readonly impulse;
  private readonly offset = new Matrix4();
  private readonly rotation = new Euler(0, 0, 0, 'YXZ');
  private tension = 0;
  private released = 0;
  readonly hand = new Matrix4();
  open = 0;

  constructor(
    model: Object3D,
    private readonly motion: Tuning['weapons']['bowMotion'],
  ) {
    this.upper = limb(model, 'top');
    this.lower = limb(model, 'bottom');
    this.nock = model.getObjectByName('nock')!;
    this.rest = this.nock.position.clone();
    this.impulse = model.getObjectByName('impulse')!;
  }

  reset(): void {
    this.tension = this.released = 0;
    this.nock.position.copy(this.rest);
    this.upper(0, this.rest);
    this.lower(0, this.rest);
  }

  release(): void {
    this.released = this.tension;
    this.tension = 0;
  }

  place(
    dt: number,
    age: number,
    aim: number,
    draw: number,
    perfect: boolean,
    pos: Vector3,
    q: Quaternion,
    grip: Matrix4,
    glow: Color,
    equip?: FppEquip,
  ): void {
    const m = this.motion;
    this.tension += (draw - this.tension) * (1 - Math.exp(-dt * m.follow));
    const hold = this.tension + (equip?.bowPull ?? 0);
    const returnPhase = age / m.returnS;
    const followThrough =
      this.released * (1 - smooth((returnPhase - 0.23) / 0.77));
    const spring = Number.isFinite(age)
      ? Math.exp(-age * m.damping) *
        Math.sin(age * m.oscillationRadS) *
        this.released
      : 0;
    const cord =
      hold + this.released * (1 - smooth(age / m.snapS)) - spring * 0.22;
    const lift = Math.max(hold, followThrough);
    const focus = aim + (1 - aim) * lift;
    const flick = Math.sin(Math.PI * Math.min(1, returnPhase));
    pos.set(
      -0.15 + focus * 0.045,
      -0.205 + focus * 0.093 - flick * 0.024,
      -0.49 - 0.12 * lift - aim * 0.04,
    );
    q.setFromEuler(
      this.rotation.set(
        0.08 - focus * 0.04 + spring * 0.06,
        0.78 - focus * 0.18,
        0.49 - focus * 0.19 + flick * 0.085,
        'YXZ',
      ),
    );

    const anchor = this.nock.position.copy(this.rest);
    anchor.z += cord * m.pullM;
    const angle = cord * m.flexRad - (equip?.fold ?? 0);
    this.upper(angle, anchor);
    this.lower(angle, anchor);
    this.impulse.position.copy(anchor);
    this.impulse.visible = age > m.returnS * 0.75;
    this.impulse.scale.z = (anchor.z + 0.054) / (this.rest.z + 0.054);
    this.impulse.scale.x = this.impulse.scale.y =
      (0.65 + hold * 0.65) * smooth((returnPhase - 0.75) * 4);
    glow.multiplyScalar(0.55 + hold * 0.85);
    if (perfect) glow.setRGB(1.7, 1.7, 1.7);

    // Dłoń po zwolnieniu mija cięciwę bokiem i wraca do chwytu po jej wyhamowaniu.
    this.open =
      smooth(returnPhase / 0.15) * (1 - smooth((returnPhase - 0.53) / 0.47));
    this.hand
      .makeTranslation(
        this.rest.x + flick * 0.07,
        this.rest.y - flick * 0.025,
        this.rest.z + (hold + followThrough) * m.pullM + flick * 0.025,
      )
      .multiply(this.offset.makeRotationY(-0.18 + flick * 0.11))
      .multiply(grip);
  }
}
