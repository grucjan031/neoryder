import { Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';
import { tuning } from '../../core/tuning';
import type { CatchStep } from '../enemyFlinch';
import type { Enemy } from '../types';
import { rifleman, usesGait } from '../enemyAnimation';
import {
  legSampler,
  loadEnemyAnimations,
  maskedClip,
  pitchElbows,
} from './clips';
import { angleDelta } from '../locomotion';
import { Motion, clamp, rad, smooth } from './motion';
import { Leg } from './leg';

const up = new Vector3(0, 1, 0),
  right = new Vector3(1, 0, 0);
const parent = new Quaternion(),
  pelvis = new Quaternion(),
  base = new Quaternion(),
  turn = new Quaternion();
const delta = new Quaternion(),
  part = new Quaternion(),
  local = new Quaternion(),
  pitchRotation = new Quaternion();
const position = new Vector3(),
  forward = new Vector3(),
  lateral = new Vector3();
const names = [
  'DEF-hips',
  'DEF-spine001',
  'DEF-spine002',
  'DEF-spine003',
  'DEF-head',
  ...['L', 'R'].flatMap((s) =>
    ['thigh', 'shin', 'foot', 'toe', 'upper_arm', 'forearm'].map(
      (n) => 'DEF-' + n + s,
    ),
  ),
];

function rotateWorld(node: Object3D, rotation: Quaternion) {
  node.parent!.getWorldQuaternion(parent);
  local.copy(parent).invert().multiply(rotation).multiply(parent);
  node.quaternion.premultiply(local);
}

export class BodyLayers {
  private readonly motion = new Motion();
  private readonly hips: Object3D;
  private readonly spine: Object3D[];
  private readonly arms: Object3D[];
  private readonly elbows: Object3D[];
  private readonly rifle?: Object3D;
  private readonly leftPistol?: Object3D;
  private readonly head: Object3D;
  private readonly gaze: Vector3;
  private readonly legs: Leg[];
  private readonly saved;
  private readonly idle;
  private readonly walk;
  private readonly jog;
  private readonly jogDuration: number;
  private readonly bindInverse: Quaternion;
  private applied = false;
  readonly ranged: boolean;

  static of(model: Object3D, enemy: Enemy, clips: AnimationClip[]) {
    const def = enemy.definition;
    if (
      def.boss?.view ||
      def.chimera ||
      def.model === 'enemy_goliat' ||
      !names.every((name) => model.getObjectByName(name))
    )
      return;
    const find = (name: string) => clips.find((c) => c.name === name);
    const idle = find(rifleman(def) ? 'Pistol_Idle_Loop' : 'Idle_Loop');
    const walk = find('Walk_Loop'),
      jog = find('Jog_Fwd_Loop');
    if (!idle || !walk || !jog) return;
    void loadEnemyAnimations();
    return new BodyLayers(model, enemy, idle, walk, jog);
  }

  private constructor(
    model: Object3D,
    private readonly enemy: Enemy,
    idle: AnimationClip,
    walk: AnimationClip,
    jog: AnimationClip,
  ) {
    const find = (name: string) => model.getObjectByName(name)!;
    this.hips = find('DEF-hips');
    this.bindInverse = this.hips.getWorldQuaternion(new Quaternion()).invert();
    this.head = find('DEF-head');
    this.gaze = new Vector3(0, 0, 1).applyQuaternion(
      this.head.getWorldQuaternion(new Quaternion()).invert(),
    );
    this.spine = names.slice(1, 4).map(find);
    this.arms = ['DEF-upper_armL', 'DEF-upper_armR'].map(find);
    this.elbows = ['DEF-forearmL', 'DEF-forearmR'].map(find);
    this.ranged = rifleman(enemy.definition);
    this.rifle = model.getObjectByName('rifle');
    if (enemy.definition.model === 'enemy_pistolero')
      this.leftPistol = model.getObjectByName('hand_L');
    this.saved = names.map((name) => ({
      node: find(name),
      q: new Quaternion(),
      p: new Vector3(),
      s: new Vector3(),
    }));
    this.legs = [new Leg(model, 1), new Leg(model, -1)];
    this.idle = legSampler(model, idle);
    this.walk = legSampler(model, walk);
    this.jog = legSampler(model, jog);
    this.jogDuration = jog.duration;
    this.save();
    this.idle(0, 1);
    const root = this.hips.parent!.getWorldQuaternion(parent);
    position.copy(this.hips.position).applyQuaternion(root);
    pelvis.copy(root).multiply(this.hips.quaternion);
    for (const leg of this.legs) leg.rest(position, pelvis);
    this.restore();
  }

  clip(source: AnimationClip) {
    return this.ranged &&
      (source.name === 'Pistol_Aim_Neutral' || source.name === 'Pistol_Shoot')
      ? maskedClip(source, 'upper')
      : source;
  }

  active() {
    const b = this.enemy.current;
    return (
      !b.knockdown &&
      !b.controlled &&
      !b.attack &&
      (usesGait(b) ||
        b.state === 'telegraph' ||
        (this.ranged &&
          (b.state === 'aim' ||
            b.state === 'burst' ||
            b.state === 'cooldown' ||
            b.state === 'swing')))
    );
  }

  private save() {
    this.applied = true;
    for (const { node, q, p, s } of this.saved) {
      q.copy(node.quaternion);
      p.copy(node.position);
      s.copy(node.scale);
    }
  }
  restore() {
    if (!this.applied) return;
    this.applied = false;
    for (const { node, q, p, s } of this.saved) {
      node.quaternion.copy(q);
      node.position.copy(p);
      node.scale.copy(s);
    }
  }

  prepare(
    dt: number,
    alpha: number,
    aim: number,
    fullBody = false,
    overlay = false,
  ) {
    const { previous: a, current: b, definition: def } = this.enemy;
    const m = this.motion;
    if (fullBody || (!this.active() && !overlay)) {
      m.reset();
      for (const leg of this.legs) leg.reset();
      return false;
    }
    m.update(
      def,
      dt,
      aim,
      b.position.x - a.position.x,
      b.position.z - a.position.z,
      a.speed + (b.speed - a.speed) * alpha,
      b.move?.kind === 'charge' && b.move.phase === 'run'
        ? (b.move.travelledM ?? b.distance) -
            (b.distance - a.distance) * (1 - alpha)
        : a.distance + (b.distance - a.distance) * alpha,
      b.move?.phase === 'run' && b.move.kind === 'charge'
        ? this.jogDuration
        : undefined,
    );
    return true;
  }
  launch(root: Vector3, dt: number) {
    const m = this.motion;
    const { definition: d, current: b } = this.enemy;
    const run = b.speed > d.moveSpeed * (d.animation?.jogFromSpeedFrac ?? 0.5);
    const scale = this.hips.getWorldScale(position).y;
    for (const leg of this.legs) leg.launch(m, scale, run, root, dt);
  }
  chargeStart() {
    const b = this.enemy.current;
    const run = b.move?.kind === 'charge' && b.move.phase === 'run';
    const gait = tuning.enemies.directionalGait;
    const scale = this.hips.getWorldScale(position).y;
    if (run) {
      // Przenikanie z przyklęku może obniżyć biodra i obie podeszwy.
      this.hips.getWorldPosition(position);
      const floor = b.position.y + gait.chargeHipsM * scale;
      if (position.y < floor) {
        position.y = floor;
        this.hips.position.copy(this.hips.parent!.worldToLocal(position));
      }
    }
    const weight = run
      ? (1 -
          Math.min(
            1,
            Math.max(
              0,
              (b.move!.t -
                (this.jogDuration *
                  tuning.enemies.directionalGait.chargeContact) /
                  (2 * tuning.enemies.enemyMotions.chargeCadence)) /
                tuning.enemies.enemyMotions.chargeLaunchS,
            ),
          )) **
        2
      : 0;
    this.legs[0]!.plantLunge(
      run,
      run,
      weight,
      scale,
      b.bodyYaw ?? b.yaw,
      b.position.y,
      true,
    );
  }
  get phase() {
    return this.motion.phase;
  }
  lunge(active: boolean, time: number) {
    const { current: b, definition: d } = this.enemy;
    if (!d.lunge) return;
    const swing = active && b.state === 'swing';
    const weight = swing
      ? 1
      : active && b.state === 'recovery'
        ? 1 - smooth(Math.min(1, time / tuning.enemies.enemyMotions.readyFadeS))
        : 0;
    if (weight > 0) this.save();
    this.legs[0]!.plantLunge(
      swing,
      b.speed > 0,
      weight,
      d.modelScale ?? 1,
      b.bodyYaw ?? b.yaw,
      b.position.y,
    );
  }
  /** `kick`: klip sam unosi lufę (odrzut). Bez klipu decyduje stan wroga. */
  apply(
    aim: number,
    pitch: number,
    aimWeight?: number,
    dip = 0,
    tilt = 0,
    kick?: boolean,
    guard = false,
    shift?: Vector3,
    step?: CatchStep,
  ) {
    const { definition: def, current: b } = this.enemy;
    const t = tuning.enemies.directionalGait;
    const m = this.motion;
    this.save();
    const hips = this.hips;
    hips.parent!.getWorldQuaternion(parent);
    if (this.ranged && aimWeight === undefined) this.idle(0, 1);
    base.copy(parent).multiply(hips.quaternion);
    const stepping = m.moving || m.weight > 0 || m.turning;
    // Rozstaw stóp na początku i końcu patrolu pochodzi z bieżącej fazy warty.
    const displaced = !!shift?.lengthSq() || !!tilt || dip > 0;
    const liveStance = guard || (!stepping && displaced);
    if (liveStance && (stepping || displaced)) {
      turn.setFromAxisAngle(up, -this.enemyRootYaw(parent)).multiply(parent);
      position.copy(hips.position).applyQuaternion(turn);
      pelvis.copy(turn).multiply(hips.quaternion);
      for (const leg of this.legs) leg.rest(position, pelvis, true);
    }
    if (stepping) {
      this.walk(m.phase, smooth(m.weight));
      this.jog(m.phase, m.jog * smooth(m.weight));
    }
    // Przestrzeń korzenia UAL ma obrócone osie. Zmieniamy azymut w świecie.
    pelvis.copy(parent).multiply(hips.quaternion);
    forward
      .set(0, 0, 1)
      .applyQuaternion(this.bindInverse)
      .applyQuaternion(pelvis);
    const yaw = Math.atan2(forward.x, forward.z);
    const rootYaw = this.enemyRootYaw(parent);
    const sway = angleDelta(rootYaw, yaw);
    const run = m.charge || !m.moving ? 0 : m.jog * smooth(m.weight);
    const cycle = 2 * Math.PI * m.footPhase(1);
    const twist = Math.sin(cycle);
    const target =
      aim +
      clamp(
        angleDelta(aim, m.yaw) +
          sway * (1 - run) +
          t.runYawDeg * rad * twist * run,
        t.hipsDeg * rad,
      );
    turn.setFromAxisAngle(up, target - yaw);
    pelvis.premultiply(turn);
    position.copy(hips.position).applyQuaternion(parent).applyQuaternion(turn);
    if (run) {
      const half =
        (m.stride * t.jogContact) /
        (2 * (def.boss?.modelScale ?? def.modelScale ?? 1));
      const frontal = Math.max(0, Math.cos(m.direction));
      // Przy długim kroku miednica nadąża za nogą podporową. Przed
      // oderwaniem dodatkowo cofamy ją o nadmiar zasięgu zakrocznego.
      const support = Math.sin(2 * cycle);
      const follow = Math.max(0, half - t.runLandingM) * support;
      const pushOff = Math.max(0, half - t.runArcM) * Math.max(0, support);
      const offset = -(follow + pushOff) * frontal;
      const lean =
        t.runLeanM * frontal +
        (1 - frontal) * tuning.enemies.gaitMotion.forwardLeanRad * t.runHipsM;
      const side = position.x * Math.cos(m.yaw) - position.z * Math.sin(m.yaw);
      position.x +=
        (offset * Math.sin(m.travel) +
          lean * Math.sin(rootYaw) +
          frontal * (side * Math.cos(m.yaw) - position.x)) *
        run;
      position.z +=
        (offset * Math.cos(m.travel) +
          lean * Math.cos(rootYaw) -
          frontal * (side * Math.sin(m.yaw) + position.z)) *
        run;
      position.y += (t.runHipsM + t.runBobM * twist ** 4 - position.y) * run;
    }
    if (m.charge && m.moving) {
      position.y =
        t.chargeHipsM +
        t.chargeBobM * Math.sin(2 * Math.PI * m.footPhase(1)) ** 2;
    }
    hips.quaternion.copy(parent.invert()).multiply(pelvis);
    if (tilt)
      pelvis.premultiply(
        turn.setFromAxisAngle(
          forward.set(Math.sin(aim), 0, Math.cos(aim)),
          tilt,
        ),
      );
    if (tilt) hips.quaternion.copy(parent).multiply(pelvis);
    if (stepping || displaced) {
      const scale = hips.getWorldScale(lateral).y;
      if (shift) position.addScaledVector(shift, 1 / scale);
      let drop = 0;
      for (const leg of this.legs)
        drop = Math.max(
          drop,
          leg.plan(
            m,
            position,
            pelvis,
            def.boss?.modelScale ?? def.modelScale ?? 1,
            liveStance,
            scale,
          ),
        );
      const stand = 1 - smooth(m.moving ? m.weight : 0);
      if (step && (step.reach > 0 || step.lift > 0) && stand > 0) {
        // Kroczy stopa, która już jest bliżej kierunku upadku, więc nogi się nie krzyżują.
        if (!step.side)
          step.side =
            this.legs[0]!.along(step.dir) >= this.legs[1]!.along(step.dir)
              ? 1
              : 2;
        drop = Math.max(
          drop,
          this.legs[step.side - 1]!.catchStep(
            step.dir,
            (step.reach * stand) / scale,
            (step.lift * stand) / scale,
          ),
        );
      }
      drop = Math.max(drop, dip / scale);
      position.y -= drop;
      for (const leg of this.legs) leg.solve(pelvis, drop);
    }
    hips.position.copy(position).applyQuaternion(parent);
    // Odwrócenie pełnego obrotu bioder zachowuje również pitch i roll broni.
    delta.copy(base).multiply(pelvis.invert());
    turn.setFromAxisAngle(up, aim - rootYaw);
    delta.premultiply(turn);
    if (run) {
      lateral
        .copy(right)
        .applyQuaternion(this.spine[2]!.getWorldQuaternion(local))
        .applyQuaternion(delta);
      const chest = Math.atan2(-lateral.z, lateral.x);
      delta.premultiply(
        turn.setFromAxisAngle(
          up,
          angleDelta(chest, aim - t.runCounterDeg * rad * twist) * run,
        ),
      );
    }
    const lean = m.lean;
    lateral.set(lean.z, 0, -lean.x);
    if (lateral.lengthSq() > 0)
      delta.premultiply(
        turn.setFromAxisAngle(lateral.normalize(), lean.length()),
      );
    pitch = clamp(pitch, t.pitchDeg * rad) * (aimWeight ?? 1);
    lateral.set(Math.cos(aim), 0, -Math.sin(aim));
    pitchRotation.setFromAxisAngle(lateral, -pitch * t.spinePitchShare);
    delta.premultiply(pitchRotation);
    part.identity().slerp(delta, 1 / this.spine.length);
    for (const bone of this.spine) rotateWorld(bone, part);
    if (aimWeight === 0) return;
    if (this.ranged && this.rifle) {
      // Podrzut ma tylko ta lufa, z której padł strzał.
      const fromLeft = !!(this.leftPistol && b.shotLeft);
      forward
        .set(0, 0, 1)
        .applyQuaternion(
          (fromLeft ? this.leftPistol! : this.rifle).getWorldQuaternion(parent),
        );
      // Klip strzału trwa dłużej niż faza ataku, więc o odrzucie decyduje klip, a nie sam stan.
      const recoil =
        (kick ??
        (b.state === 'burst' ||
          b.state === 'swing' ||
          (b.state === 'cooldown' &&
            b.shotTimeS !== undefined &&
            b.stateTimeS < tuning.enemies.enemyMotions.aimHoldS)))
          ? Math.asin(clamp(forward.y, 1)) - pitch * t.spinePitchShare
          : 0;
      // Sylwetkę z biblioteki dopasowujemy przed domknięciem celowania ramionami.
      const poses = pitchElbows(pitch);
      if (aimWeight === undefined && poses && pitch !== 0) {
        const weight =
          (Math.abs(pitch) / (t.pitchDeg * rad)) * t.elbowPoseShare;
        for (let i = 0; i < this.elbows.length; i++)
          this.elbows[i]!.quaternion.slerp(poses[i]!, weight);
        forward
          .set(0, 0, 1)
          .applyQuaternion(this.rifle.getWorldQuaternion(parent));
      }
      if (fromLeft)
        forward
          .set(0, 0, 1)
          .applyQuaternion(this.rifle.getWorldQuaternion(parent));
      const elevation = pitch + (fromLeft ? 0 : recoil);
      lateral.set(
        Math.sin(aim) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(aim) * Math.cos(elevation),
      );
      turn.setFromUnitVectors(forward.normalize(), lateral);
      if (aimWeight !== undefined && aimWeight < 1)
        turn.slerp(local.identity(), 1 - aimWeight);
      if (this.leftPistol) {
        rotateWorld(this.elbows[1]!, turn);
        const raised = pitch + (fromLeft ? recoil : 0);
        lateral.set(
          Math.sin(aim) * Math.cos(raised),
          Math.sin(raised),
          Math.cos(aim) * Math.cos(raised),
        );
        forward
          .set(0, 0, 1)
          .applyQuaternion(this.leftPistol.getWorldQuaternion(parent));
        turn.setFromUnitVectors(forward.normalize(), lateral);
        if (aimWeight !== undefined && aimWeight < 1)
          turn.slerp(local.identity(), 1 - aimWeight);
        rotateWorld(this.elbows[0]!, turn);
      } else for (const arm of this.arms) rotateWorld(arm, turn);
    } else if (pitch !== 0) {
      turn.setFromAxisAngle(lateral, -pitch * (1 - t.spinePitchShare));
      for (const arm of this.arms) rotateWorld(arm, turn);
    }
    forward
      .copy(this.gaze)
      .applyQuaternion(this.head.getWorldQuaternion(parent));
    lateral.set(
      Math.sin(aim) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(aim) * Math.cos(pitch),
    );
    turn.setFromUnitVectors(forward.normalize(), lateral);
    if (aimWeight !== undefined && aimWeight < 1)
      turn.slerp(local.identity(), 1 - aimWeight);
    rotateWorld(this.head, turn);
  }

  private enemyRootYaw(rig: Quaternion) {
    forward.copy(right).applyQuaternion(rig);
    return Math.atan2(-forward.z, forward.x);
  }
}
