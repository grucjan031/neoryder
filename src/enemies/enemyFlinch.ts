import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';

import type { Enemy } from './types';
import { rad, clamp, smooth } from './animation/motion';
import { heavyFire, motionSet } from './animation/motionSet';

const stepS = 1 / 120;
const slots = 120;
const enum Channel {
  Pitch,
  Twist,
  Roll,
  HeadPitch,
  HeadTwist,
  HeadRoll,
  Hip,
  Left,
  Right,
  Leg,
  ShiftX,
  ShiftZ,
  Shield,
  Count,
}

export class FlinchSprings {
  constructor(private readonly boss = false) {}
  readonly x = new Float64Array(Channel.Count);
  private readonly v = new Float64Array(Channel.Count);
  private readonly delayed = new Float64Array(slots * 3);
  private cursor = 0;
  private remainder = 0;
  age = Infinity;
  private impulse(index: number, value: number) {
    this.v[index]! += value;
  }
  hit(
    pitch: number,
    twist: number,
    roll: number,
    amount: number,
    side: number,
    leg: boolean,
    head: boolean,
    blocked: boolean,
    pushRoll = roll,
  ) {
    const t = tuning.enemies.enemyMotions;
    const power = Math.max(
      this.boss ? t.bossFlinchFloor : t.flinchFloor,
      Math.min(1, amount / tuning.vfx.enemyFlinchReferenceDamage),
    );
    const w = Math.PI * 2 * (this.boss ? t.bossFlinchHz : t.flinchHz);
    const damping = Math.max(0, Math.min(1, t.flinchDamping));
    const impulse =
      power *
      w *
      Math.exp(
        damping === 1
          ? 1
          : (damping * Math.acos(damping)) / Math.sqrt(1 - damping ** 2),
      );
    this.age = 0;
    if (blocked) {
      this.impulse(Channel.Shield, impulse * t.shoulderLimitDeg * rad);
      return;
    }
    const strength = impulse / Math.max(1, Math.hypot(pitch, twist, roll));
    const a =
      strength * tuning.vfx.enemyFlinchAngleDeg * rad * (leg ? t.legFlinch : 1);
    this.impulse(Channel.ShiftX, -pushRoll * impulse * t.hipShiftM);
    this.impulse(Channel.ShiftZ, pitch * impulse * t.hipShiftM);
    this.impulse(Channel.Pitch, a * pitch);
    this.impulse(Channel.Twist, a * twist);
    this.impulse(Channel.Roll, a * roll);
    this.impulse(Channel.Hip, impulse * t.hipDropM);
    if (leg) this.impulse(Channel.Leg, -side * impulse * t.hipTiltDeg * rad);
    else if (side)
      this.impulse(
        side > 0 ? Channel.Left : Channel.Right,
        impulse * t.shoulderLimitDeg * rad,
      );
    const slot =
      (this.cursor + Math.min(slots - 1, Math.round(t.headDelayS / stepS))) %
      slots;
    const h = head
      ? strength * t.headLimitDeg * rad
      : a * tuning.vfx.enemyFlinchHeadMult;
    this.delayed[slot * 3]! += h * pitch;
    this.delayed[slot * 3 + 1]! += h * twist;
    this.delayed[slot * 3 + 2]! += h * roll;
  }
  step(dt: number) {
    if (this.age === Infinity) return;
    const t = tuning.enemies.enemyMotions;
    const w = 2 * Math.PI * (this.boss ? t.bossFlinchHz : t.flinchHz);
    // Dokładny krok tłumionego oscylatora. Normalizacja impulsu w hit()
    // daje zadaną amplitudę również przy dyskretnym próbkowaniu.
    const decay = w * Math.max(0, Math.min(t.flinchDamping, 1));
    const frequency = Math.sqrt(Math.max(0, w * w - decay * decay));
    const envelope = Math.exp(-decay * stepS);
    const c = envelope * Math.cos(frequency * stepS);
    const s =
      envelope * (frequency ? Math.sin(frequency * stepS) / frequency : stepS);
    this.remainder += Math.max(0, dt);
    while (this.remainder + 1e-10 >= stepS) {
      this.age += stepS;
      this.remainder -= stepS;
      if (this.age + 1e-10 >= t.flinchSettleS) {
        this.age = Infinity;
        this.remainder = 0;
        this.x.fill(0);
        this.v.fill(0);
        this.delayed.fill(0);
        return;
      }
      for (let i = 0; i < 3; i++) {
        const index = this.cursor * 3 + i;
        this.impulse(Channel.HeadPitch + i, this.delayed[index]!);
        this.delayed[index] = 0;
      }
      this.cursor = (this.cursor + 1) % slots;
      for (let i = 0; i < Channel.Count; i++) {
        const x = this.x[i]!,
          velocity = this.v[i]!;
        const v = velocity * (c - decay * s) - x * w * w * s;
        const limit =
          i < 3
            ? t.torsoLimitDeg * rad
            : i < 6
              ? t.headLimitDeg * rad
              : i === Channel.Hip
                ? t.hipDropM
                : i === Channel.Leg
                  ? t.hipTiltDeg * rad
                  : i === Channel.ShiftX || i === Channel.ShiftZ
                    ? t.hipShiftM
                    : t.shoulderLimitDeg * rad;
        const next = x * (c + decay * s) + velocity * s;
        this.x[i] = clamp(next, limit);
        this.v[i] = this.x[i] === next ? v : 0;
      }
      for (let i = 0; i <= 3; i += 3) {
        const size = Math.hypot(this.x[i]!, this.x[i + 1]!, this.x[i + 2]!);
        const limit = (i === 0 ? t.torsoLimitDeg : t.headLimitDeg) * rad;
        if (size > limit)
          for (let k = i; k < i + 3; k++) this.x[k]! *= limit / size;
      }
    }
  }
}
/** Krok w kierunku pchnięcia: `side` wybiera warstwa nóg przy oderwaniu stopy. */
export interface CatchStep {
  readonly dir: Vector3;
  side: number;
  reach: number;
  lift: number;
}
export class EnemyFlinch {
  private readonly off?: () => void;
  readonly springs: FlinchSprings;
  private readonly saved = Array.from({ length: 13 }, () => ({
    node: undefined as Object3D | undefined,
    base: new Quaternion(),
  }));
  private count = 0;

  private weight = 1;
  private readonly boss: boolean;
  private readonly gun: boolean;
  private bossLeg = false;
  private snapAge = Infinity;
  private snapStrength = 0;
  private snapPitch = 0;
  private snapRoll = 0;
  private stepAge = Infinity;
  private stepRest = 0;
  private load = 0;
  private stepScale = 1;
  private bracing = false;
  private lastShot = Infinity;
  /** Zgarbienie po serii trafień, 0–1. */
  private slump = 0;
  private slumpGoal = 0;
  /** Waga postaci bez wagi stanu: ta zmienia się skokiem. */
  private slumpScale = 1;
  readonly step: CatchStep = {
    dir: new Vector3(),
    side: 0,
    reach: 0,
    lift: 0,
  };
  private yaw = 0;
  private readonly axis = new Vector3();
  private readonly worldAxis = new Vector3();
  private readonly parentAxis = new Vector3();
  private readonly parentRotation = new Quaternion();
  private readonly rotation = new Quaternion();

  headshot = false;
  constructor(
    id: EntityId,
    bus?: EventBus,
    private readonly enemy?: Enemy,
  ) {
    this.boss = !!enemy?.definition.boss;
    this.gun = !!enemy && motionSet(enemy.definition) === 'rifle';
    this.springs = new FlinchSprings(this.boss);
    if (!bus) return;
    const block = (amount: number) =>
      this.springs.hit(0, 0, 0, amount, 1, false, false, true);
    const unblock = bus.on('melee_blocked', (e) => {
      if (e.defender === id && enemy?.current.shieldUp) block(e.amount);
    });
    const unhit = bus.on('damage_dealt', (e) => {
      if (e.target !== id || e.killed || e.tags.includes('#status')) return;
      const b = enemy?.current;
      if (e.blocked && b?.shieldUp) {
        block(e.blocked);
        return;
      }
      if (e.amount <= 0) return;
      this.load += e.amount / tuning.vfx.enemyFlinchReferenceDamage;
      this.sag();
      const yaw = b?.bodyYaw ?? b?.yaw ?? this.yaw;
      this.setDirection(e.dir, yaw);
      const body = enemy?.definition.body;
      const h = e.point && b ? e.point.y - b.position.y : undefined;
      const lateral =
        e.point && b
          ? (e.point.x - b.position.x) * Math.cos(yaw) -
            (e.point.z - b.position.z) * Math.sin(yaw)
          : 0;
      const twist = body ? clamp(lateral / body.radius, 1) : 0;
      const side = Math.sign(twist);
      const leg = !!body && h !== undefined && h < body.centerY;
      this.headshot =
        !!e.headshot ||
        (!!body && h !== undefined && h >= body.headY - body.headRadius);
      this.bossLeg = leg;
      // W serii pozostaje dotychczasowe sumowanie impulsów wszystkich stref.
      if (
        this.headshot &&
        enemy &&
        !this.boss &&
        !b?.knockdown &&
        enemy.definition.id !== 'colossus' &&
        enemy.definition.id !== 'crusher' &&
        this.springs.age === Infinity &&
        this.snapAge === Infinity
      ) {
        this.snapAge = 0;
        this.snapStrength = Math.max(
          tuning.enemies.enemyMotions.flinchFloor,
          Math.min(1, e.amount / tuning.vfx.enemyFlinchReferenceDamage),
        );
        this.snapPitch = this.pitch;
        this.snapRoll = this.roll;
        return;
      }
      this.springs.hit(
        this.pitch,
        twist,
        leg && side ? -side : this.roll,
        e.amount,
        side,
        leg,
        this.headshot,
        false,
        this.roll,
      );
    });
    this.off = () => {
      unblock();
      unhit();
    };
  }
  private sinceHit = Infinity;
  private sag() {
    const s = tuning.enemies.enemyMotions.slump;
    this.sinceHit = 0;
    this.slumpGoal = Math.max(
      this.slumpGoal,
      clamp(Math.max(0, this.load - s.fromLoad) / (s.fullLoad - s.fromLoad), 1),
    );
  }
  /** Rusza dopiero po ostatnim trafieniu, żeby nie osłabiać odrzutów w serii. */
  private stepSlump(dt: number) {
    const s = tuning.enemies.enemyMotions.slump;
    this.sinceHit += dt;
    if (this.sinceHit > s.delayS + s.inS + s.holdS) this.slumpGoal = 0;
    const free = this.free;
    const goal = free && this.sinceHit > s.delayS ? this.slumpGoal : 0;
    const rate = dt / (goal > this.slump ? s.inS : free ? s.outS : s.breakS);
    this.slump += clamp(goal - this.slump, rate);
  }
  private get free() {
    const state = this.enemy?.current.state;
    return state === 'chase' || state === 'idle' || state === 'reposition';
  }
  sample(dt: number, yaw: number, reduced = false) {
    this.yaw = yaw;
    const t = tuning.enemies.enemyMotions;
    this.stepRest = Math.max(0, this.stepRest - dt);
    this.brace(reduced);
    this.stepSlump(Math.max(0, dt));
    if (
      this.springs.age === Infinity &&
      this.snapAge === Infinity &&
      this.stepAge === Infinity
    ) {
      this.load = 0;
      if (!this.slump) return 0;
    }
    this.springs.step(dt);
    this.snapAge += Math.max(0, dt);
    if (this.snapAge >= t.flinchSettleS) this.snapAge = Infinity;
    const state = this.enemy?.current.state;
    this.weight = 1;
    if (state === 'swing') this.weight = this.boss ? 0 : t.swingFlinch;
    else if (state === 'telegraph') this.weight = t.telegraphFlinch;
    else if (
      this.snapAge === Infinity &&
      !this.boss &&
      (state === 'aim' || state === 'burst' || state === 'cooldown')
    ) {
      if (state === 'aim') this.weight = t.telegraphFlinch;
      this.weight *= Math.max(0, 1 - this.springs.age / t.aimHoldS);
    }
    const def = this.enemy?.definition;
    if (this.boss && !this.bossLeg) this.weight *= t.bossFlinch;
    else if (this.boss || def?.id === 'colossus') this.weight *= t.heavyFlinch;
    if (reduced) this.weight *= t.reducedFlinch;
    this.slumpScale =
      (this.boss
        ? t.bossFlinch
        : def?.id === 'colossus' || def?.id === 'crusher'
          ? t.heavyFlinch
          : 1) * (reduced ? t.reducedFlinch : 1);
    // Wygaszamy odrzut przy kontakcie i wracamy do sprężyny w recovery.
    if (def && this.enemy) {
      const time = this.enemy.current.stateTimeS;
      if (state === 'swing')
        this.weight *= Math.max(0, 1 - time / def.swingActiveS);
      if (state === 'recovery')
        this.weight *= Math.min(1, time / t.reactionFadeS);
    }
    this.catchBalance(dt, reduced);
    // Bryły zastępcze i drony mają krótki czas reakcji z poprzedniego widoku.
    if (this.springs.age >= tuning.vfx.enemyFlinchDurationS) return 0;
    const x = this.springs.x;
    return (
      (this.weight * (x[0]! * this.pitch + x[2]! * this.roll)) /
      (tuning.vfx.enemyFlinchAngleDeg * rad)
    );
  }
  /** Ciężki strzał cofa strzelca o półkrok, tą samą drogą co krok po trafieniu.
   * Przy osłonie nie: tam nogi prowadzi wychylenie i klęk. */
  private brace(reduced: boolean) {
    const shot = this.enemy?.current.shotTimeS ?? Infinity;
    const fired = shot < this.lastShot;
    this.lastShot = shot;
    if (!fired || this.stepAge !== Infinity || this.enemy?.current.cover)
      return;
    if (!heavyFire.has(this.enemy!.definition.id)) return;
    const t = tuning.enemies.enemyMotions;
    this.step.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.step.side = 0;
    this.stepAge = 0;
    this.bracing = true;
    this.stepScale = t.catchStep.recoilScale * (reduced ? t.reducedFlinch : 1);
  }
  private catchBalance(dt: number, reduced: boolean) {
    const t = tuning.enemies.enemyMotions;
    const c = t.catchStep;
    const step = this.step;
    const free = this.bracing || this.free;
    if (this.stepAge === Infinity) {
      if (!free || this.stepRest > 0 || this.load < c.minLoad) return;
      const push = this.push();
      if (push.length() < c.triggerM) return;
      step.dir.copy(push).normalize();
      step.side = 0;
      this.stepAge = 0;
      this.stepScale =
        (this.boss
          ? c.bossScale
          : this.enemy?.definition.id === 'colossus' ||
              this.enemy?.definition.id === 'crusher'
            ? c.heavyScale
            : 1) * (reduced ? t.reducedFlinch : 1);
    } else this.stepAge += Math.max(0, dt);
    const back = c.outS + c.holdS;
    // Atak przerywa oczekiwanie, ale stopa i tak wraca krokiem, a nie poślizgiem.
    if (!free && this.stepAge > c.outS)
      this.stepAge = Math.max(this.stepAge, back);
    const out = clamp(this.stepAge / c.outS, 1);
    const home = clamp(Math.max(0, this.stepAge - back) / c.backS, 1);
    step.reach = c.reachM * this.stepScale * (smooth(out) - smooth(home));
    step.lift =
      c.liftM *
      this.stepScale *
      Math.sin(Math.PI * (home > 0 ? home : out)) ** 2;
    if (home === 1) {
      this.stepAge = Infinity;
      this.stepRest = c.restS;
      step.reach = step.lift = 0;
      this.bracing = false;
    }
  }
  private readonly shift = new Vector3();
  /** Pchnięcie bioder w świecie, przed wagą stanu. */
  private push() {
    const x = this.springs.x;
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    const push = this.bodyFollow * tuning.enemies.enemyMotions.headshot.shiftM;
    const dx = x[Channel.ShiftX]! - this.snapRoll * push,
      dz = x[Channel.ShiftZ]! + this.snapPitch * push;
    return this.shift
      .set(dx * c + dz * s, 0, dz * c - dx * s)
      .clampLength(0, tuning.enemies.enemyMotions.hipShiftM);
  }
  get displacement() {
    return this.push()
      .multiplyScalar(this.weight)
      .addScaledVector(
        this.step.dir,
        this.step.reach * tuning.enemies.enemyMotions.catchStep.hipShare,
      );
  }
  get drop() {
    return (
      (Math.max(0, this.springs.x[Channel.Hip]!) +
        this.bodyFollow * tuning.enemies.enemyMotions.headshot.dipM) *
        this.weight +
      this.sagging * tuning.enemies.enemyMotions.slump.dropM
    );
  }
  get tilt() {
    return this.springs.x[Channel.Leg]! * this.weight;
  }
  private get sagging() {
    return smooth(this.slump) * this.slumpScale;
  }
  get active() {
    return (
      this.slump > 0 ||
      ((this.springs.age !== Infinity || this.snapAge !== Infinity) &&
        this.weight > 0)
    );
  }
  private get bodyFollow() {
    const t = tuning.enemies.enemyMotions.headshot;
    const u = (this.snapAge - t.bodyDelayS) / t.bodyPeakS;
    return u > 0 && u < 5
      ? this.snapStrength * Math.sin((Math.PI * (u < 1 ? u : (5 - u) / 4)) / 2)
      : 0;
  }
  applyRig(
    torso: Object3D | undefined,
    head: Object3D | undefined,
    left: Object3D | undefined,
    right: Object3D | undefined,
  ) {
    const x = this.springs.x;
    const t = tuning.enemies.enemyMotions;
    const snap = t.headshot;
    const follow = this.bodyFollow;
    const body = follow * snap.torsoDeg * rad;
    const pitch = x[0]! + this.snapPitch * body;
    const roll = x[2]! + this.snapRoll * body;
    this.rotate(torso, pitch, x[1]!, roll);
    // Głowa ma własny opóźniony impuls w świecie. Cofnij odziedziczony obrót.
    if (torso) this.rotate(head, -pitch, -x[1]!, -roll);
    const u = this.snapAge / snap.peakS;
    const kick =
      u < 2
        ? snap.headDeg * Math.sin((Math.PI * u) / 2)
        : u < 5
          ? -snap.reboundDeg * Math.sin((Math.PI * (u - 2)) / 3)
          : 0;
    const gain = this.boss && !this.bossLeg ? t.bossHeadMult : 1;
    this.rotate(
      head,
      gain * x[3]! + kick * rad * this.snapPitch * this.snapStrength,
      gain * x[4]!,
      gain * x[5]! + kick * rad * this.snapRoll * this.snapStrength,
    );
    const sag = this.sagging * rad;
    if (sag) {
      this.lean(torso, sag * t.slump.torsoDeg);
      this.lean(head, sag * t.slump.headDeg);
      // Broń bossa zostaje w swoim torze: bark oddaje pochylenie tułowia.
      const arm = this.boss
        ? -t.slump.torsoDeg
        : this.gun
          ? -t.slump.torsoDeg * t.slump.gunHold
          : t.slump.armDeg;
      this.lean(left, sag * arm);
      this.lean(right, sag * arm);
    }
    if (this.boss && !this.bossLeg) {
      this.bossArm(left, x[Channel.Left]!, 1);
      this.bossArm(right, x[Channel.Right]!, -1);
      return;
    }
    if (follow) {
      const down = snap.armDeg * rad * follow - this.snapPitch * body;
      this.rotate(left, down, 0, -this.snapRoll * body);
      this.rotate(right, down, 0, -this.snapRoll * body);
    }
    this.rotate(
      left,
      clamp(
        x[Channel.Left]! + x[Channel.Shield]!,
        tuning.enemies.enemyMotions.shoulderLimitDeg * rad,
      ),
      0,
      0,
    );
    this.rotate(right, x[Channel.Right]!, 0, 0);
  }
  // Bark poddaje się trafieniu, przedramię utrzymuje kierunek długiego ostrza.
  private bossArm(arm: Object3D | undefined, angle: number, side: number) {
    if (!arm) return;
    const elbow = arm.getObjectByName(
      side > 0 ? 'DEF-forearmL' : 'DEF-forearmR',
    );
    const x = this.springs.x;
    const amount =
      angle ||
      (!x[Channel.Left] && !x[Channel.Right]
        ? Math.hypot(x[0]!, x[1]!, x[2]!)
        : 0);
    const a = amount * tuning.enemies.enemyMotions.bossShoulderMult * side;
    this.rotate(arm, this.roll * a, 0, -this.pitch * a);
    if (elbow) {
      this.rotate(elbow, -this.roll * a, 0, this.pitch * a);
      this.rotate(elbow, -x[0]!, -x[1]!, -x[2]!);
    }
  }
  private lean(node: Object3D | undefined, angle: number) {
    if (!node) return;
    this.worldAxis.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.apply(node, angle);
  }
  private rotate(node: Object3D | undefined, x: number, y: number, z: number) {
    const n = Math.hypot(x, y, z);
    if (!node || !n) return;
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    this.worldAxis.set(x * c + z * s, y, z * c - x * s).multiplyScalar(1 / n);
    this.apply(node, n * this.weight);
  }
  setDirection(dir: Vec3 | null, yaw: number): void {
    const x = dir?.x ?? 0;
    const z = dir?.z ?? 0;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    if (Math.hypot(x, z) > Number.EPSILON) {
      this.axis.set(x * s + z * c, 0, z * s - x * c).normalize();
    } else this.axis.set(-1, 0, 0);
    this.worldAxis.set(
      this.axis.x * c + this.axis.z * s,
      0,
      this.axis.z * c - this.axis.x * s,
    );
  }

  get pitch(): number {
    return this.axis.x;
  }
  get roll(): number {
    return this.axis.z;
  }

  apply(node: Object3D | undefined, radians: number): void {
    if (!node || !radians) return;
    const saved = this.saved[this.count++]!;
    saved.node = node;
    saved.base.copy(node.quaternion);
    this.parentAxis.copy(this.worldAxis);
    if (node.parent)
      this.parentAxis.applyQuaternion(
        node.parent.getWorldQuaternion(this.parentRotation).invert(),
      );
    node.quaternion.premultiply(
      this.rotation.setFromAxisAngle(this.parentAxis, radians),
    );
  }

  restore(): void {
    while (this.count) {
      const { node, base } = this.saved[--this.count]!;
      node!.quaternion.copy(base);
    }
  }

  dispose(): void {
    this.off?.();
  }
}
