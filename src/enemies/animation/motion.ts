import { Vector3, type Object3D } from 'three';
import { tuning } from '../../core/tuning';
import type { EnemyDefinition } from '../enemySchema';
import { footPhase, stepStride } from '../enemyAnimation';
export {
  footPhase,
  stepStride,
  footTravel,
  footSwing,
  runSupport,
  swingHeight,
} from '../enemyAnimation';
import { angleDelta } from '../locomotion';
import type { GaitSnapshot } from '../enemyAnimation';
import type { BodyLayers } from './bodyLayers';

export const rad = Math.PI / 180;
const mannequinScale = 1.00641867;
/** Skala postaci względem manekina naturalnej wielkości. Obejmuje `modelScale` i szkielety
 * powiększone w samym modelu (Egzekutor, Kolos, szef ochrony), o których dane wroga nie wiedzą. */
export const bodyScale = (hips: Object3D) =>
  hips.getWorldScale(error).y / mannequinScale;
export const clamp = (x: number, limit: number) =>
  Math.max(-limit, Math.min(limit, x));
export const smooth = (x: number) => x * x * (3 - 2 * x);
const acceleration = new Vector3(),
  error = new Vector3(),
  impulse = new Vector3();

export class Motion {
  // BodyLayers wywołuje update synchronicznie. Faza jest wejściem wyłącznie
  // tej próbki, także gdy kilka widoków korzysta z jednej definicji.
  private static sampledPhase?: number;
  static prepare(
    layers: BodyLayers,
    a: GaitSnapshot,
    b: GaitSnapshot,
    dt: number,
    alpha: number,
    aim: number,
    fullBody: boolean,
    overlay: boolean,
  ) {
    const previous = this.sampledPhase;
    const from = a.gaitPhase ?? 0;
    this.sampledPhase =
      b.gaitPhase === undefined
        ? undefined
        : from + (b.gaitPhase - from) * alpha;
    try {
      return layers.prepare(dt, alpha, aim, fullBody, overlay);
    } finally {
      this.sampledPhase = previous;
    }
  }
  direction = 0;
  private lastDistance = 0;
  private started = false;
  private reverse = false;
  private directionWeight = 1;
  private heading = 0;
  private plantedYaw = 0;
  private stepFrom = 0;
  private stepTo = 0;
  private step = 1;
  private readonly velocity = new Vector3();
  private readonly leanRate = new Vector3();
  readonly lean = new Vector3();
  phase = 0;
  stride = 0;
  jog = 0;
  weight = 0;
  yaw = 0;
  travel = 0;
  moving = false;
  charge = false;
  get turning() {
    return this.step < 1;
  }

  reset() {
    this.started = false;
    this.lean.setScalar(0);
    this.leanRate.setScalar(0);
    this.step = 1;
    this.stepFrom = this.stepTo = 0;
    this.moving = false;
    this.phase = this.weight = this.jog = 0;
    this.reverse = false;
  }

  update(
    def: EnemyDefinition,
    dt: number,
    aim: number,
    dx: number,
    dz: number,
    speed: number,
    distance: number,
    chargeCycleS?: number,
  ) {
    const t = tuning.enemies.directionalGait;
    this.charge = !!chargeCycleS;
    const first = !this.started;
    const moving = speed > 0 && (dx !== 0 || dz !== 0);
    const mix = first ? 1 : Math.min(1, dt / t.blendS);
    if (first) {
      this.plantedYaw = this.yaw = this.heading = aim;
      this.started = true;
    }
    if (moving) {
      const theta = angleDelta(aim, Math.atan2(dx, dz));
      if (Math.abs(theta) > t.reverseDeg * rad) this.reverse = true;
      else if (Math.abs(theta) < (t.reverseDeg - t.hysteresisDeg) * rad)
        this.reverse = false;
      const desired = this.reverse ? -1 : 1;
      this.directionWeight = first
        ? desired
        : this.directionWeight + clamp(desired - this.directionWeight, 2 * mix);
      const turn = angleDelta(0, theta + (this.reverse ? Math.PI : 0));
      const target = aim + clamp(turn, t.hipsDeg * rad);
      const limit = first ? Math.PI : t.pivotDegS * rad * dt;
      this.yaw += clamp(angleDelta(this.yaw, target), limit);
      this.yaw = aim + clamp(angleDelta(aim, this.yaw), t.hipsDeg * rad);
      this.heading += clamp(angleDelta(this.heading, aim + turn), limit);
      this.plantedYaw = this.yaw;
      this.step = 1;
      const threshold = Math.min(1, def.animation?.jogFromSpeedFrac ?? 0.5);
      const run = Math.max(
        0,
        Math.min(
          1,
          (speed / def.moveSpeed - threshold) /
            Math.max(Number.EPSILON, 1 - threshold),
        ),
      );
      this.jog =
        first || this.charge ? run : this.jog + clamp(run - this.jog, mix);
      this.direction = theta;
      this.stride = stepStride(def, this.jog, theta, speed, this.charge);
      if (chargeCycleS)
        this.stride = Math.max(
          this.stride,
          (speed * chargeCycleS) / tuning.enemies.enemyMotions.chargeCadence,
        );
      const delta = first
        ? distance
        : Math.max(0, distance - this.lastDistance);
      const phase =
        !this.charge && Motion.sampledPhase !== undefined
          ? Motion.sampledPhase
          : this.phase + (delta * this.directionWeight) / this.stride;
      this.phase = phase - Math.floor(phase);
    } else {
      const turn = angleDelta(this.plantedYaw, aim);
      if (
        this.step === 1 &&
        (this.moving || Math.abs(turn) > t.turnDeg * rad)
      ) {
        this.stepFrom = this.plantedYaw;
        this.stepTo = this.plantedYaw + turn;
        this.step = 0;
      }
      if (this.step < 1) {
        this.step = Math.min(1, this.step + dt / (2 * t.turnStepS));
        this.plantedYaw =
          this.stepFrom + (this.stepTo - this.stepFrom) * smooth(this.step);
      }
      this.yaw = this.plantedYaw;
    }
    this.lastDistance = distance;
    this.moving = moving;
    this.weight =
      this.charge && moving
        ? 1
        : this.weight + clamp((moving ? 1 : 0) - this.weight, mix);
    this.travel = this.heading;
    acceleration.set(dx, 0, dz).normalize().multiplyScalar(speed);
    if (first) this.velocity.copy(acceleration);
    if (dt <= 0) return;
    // Dokładny krok sprężyny krytycznej przy stałym wymuszeniu na odcinku dt.
    error.subVectors(acceleration, this.velocity).multiplyScalar(1 / dt);
    this.velocity.copy(acceleration);
    const max = t.leanDeg * rad;
    acceleration
      .copy(error)
      .multiplyScalar(max / tuning.enemies.gaitMotion.accelRefMps2)
      .clampLength(0, max);
    const w = t.leanFrequency,
      decay = Math.exp(-w * dt);
    error.subVectors(this.lean, acceleration);
    impulse.copy(this.leanRate).addScaledVector(error, w);
    this.lean
      .copy(acceleration)
      .addScaledVector(error, decay)
      .addScaledVector(impulse, dt * decay)
      .clampLength(0, max);
    this.leanRate.addScaledVector(impulse, -w * dt).multiplyScalar(decay);
  }

  footPhase(side: number) {
    return footPhase(this.phase, this.jog, side);
  }
  turnProgress(side: number) {
    const lead = (this.stepTo - this.stepFrom) * side > 0;
    return Math.max(0, Math.min(1, this.step * 2 - (lead ? 0 : 1)));
  }
  footYaw(side: number) {
    if (this.step === 1) return this.yaw;
    return (
      this.stepFrom +
      (this.stepTo - this.stepFrom) * smooth(this.turnProgress(side))
    );
  }
}
