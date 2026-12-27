import {
  Quaternion,
  Vector3,
  LoopOnce,
  type Object3D,
  type AnimationMixer,
  type AnimationAction,
  type AnimationClip,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { tuning } from '../../core/tuning';
import type { Enemy } from '../types';
import {
  isStance,
  motionSet,
  MotionSample,
  type MotionName,
} from './motionSet';
import metadata from '../../data/enemyMotions.json';
import { bodyScale, rad } from './motion';

export const motionClips = new Map<string, AnimationClip>();
let pending: Promise<void> | undefined;
export function loadMotions() {
  return (pending ??= new GLTFLoader()
    .loadAsync('/assets/models/enemy_motions.glb')
    .then(({ animations }) => {
      for (const clip of animations) motionClips.set(clip.name, clip);
    })
    .catch(() => {
      /* Pozostają klipy modelu. */
    }));
}
const grip = new Quaternion(0.0604, 0.57441, -0.58178, 0.57267).normalize();

export function prepareMotions(
  model: Object3D,
  enemy: Enemy,
  mixer: AnimationMixer,
  actions: Map<string, AnimationAction>,
) {
  const set = motionSet(enemy.definition);
  if (!set || !model.getObjectByName('DEF-hips')) return;
  if (set === 'rifle' && !model.getObjectByName('rifle')) return;
  if (set === 'pistols') {
    const right = model.getObjectByName('hand_R');
    const left = model.getObjectByName('hand_L');
    if (!right || !left) return;
    const { x, y, z, w } = right.quaternion;
    left.quaternion.set(x, -y, -z, w);
  }
  if (
    set === 'melee' ||
    set === 'twin' ||
    set === 'hammer' ||
    set === 'boss' ||
    set === 'shield'
  ) {
    const hand = model.getObjectByName('hand_R');
    if (
      !hand ||
      !(hand.getObjectByName('baton') || hand.getObjectByName('blade_hilt'))
    )
      return;
    if (
      hand.quaternion.angleTo(grip) <=
      tuning.enemies.enemyMotions.gripToleranceDeg * rad
    )
      hand.quaternion.set(-0.08847, -0.05965, -0.66682, 0.73754).normalize();
    else console.warn('Nieznany chwyt', enemy.definition.model);
  }
  for (const [name, clip] of motionClips) {
    if (
      name in metadata &&
      (set === 'rifle'
        ? name.startsWith('Rifle_') || name.startsWith('Launcher_')
        : set === 'pistols'
          ? /^(Pistols_|Knockdown|Stagger_|Death_|Rifle_(Idle_Loop|Alert)|Melee_Shaken_Loop)/.test(
              name,
            )
          : !/^(Rifle_|Pistols_|Launcher_)/.test(name))
    ) {
      const action = mixer.clipAction(clip);
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.setEffectiveTimeScale(0);
      actions.set(name, action);
    }
  }
  return new MotionPlayer(model);
}

const isRifleShot = (clip: MotionName | undefined) =>
  clip === 'Rifle_Fire' || clip === 'Launcher_Fire';
function fadeDuration(
  last: MotionName | undefined,
  clip: MotionName | undefined,
) {
  const t = tuning.enemies.enemyMotions;
  if (clip === last && isStance(clip)) return t.guardFadeS;
  if (clip?.endsWith('Knockdown')) return tuning.vfx.enemyKnockdown.clipFadeS;
  if (clip?.endsWith('_Alert') && !last?.endsWith('_Idle_Loop'))
    return t.alertReadyFadeS;
  if (
    last?.endsWith('_Idle_Loop') &&
    (!clip || clip.endsWith('_Ready_Loop') || clip === 'Rifle_Run_Loop')
  )
    return t.guardFadeS;
  if (clip === 'Pistols_Ready_Loop') return t.pistolsFadeS;
  if (clip === 'Support_Build_Loop' || last === 'Support_Build_Loop')
    return t.buildFadeS;
  if (clip?.includes('Shaken') || last?.includes('Shaken'))
    return t.shakenFadeS;
  if (clip?.includes('Death_')) return t.deathFadeS;
  if (clip?.startsWith('Pistols_Fire')) return 0;
  if (isRifleShot(clip)) return t.fireFadeS;
  if (clip === 'Melee_Ready_Loop' || last === 'Melee_Ready_Loop')
    return t.readyFadeS;
  return t.reactionFadeS;
}

// Przenikanie od ostatniej narysowanej pozy obejmuje IK i warstwy.
// Bufory powstają raz, również gdy przerywamy odrzut kolejnym strzałem.
export class MotionPlayer {
  readonly sample = new MotionSample();
  private readonly bones;
  private readonly hips;
  private readonly elbow;
  private readonly elbowRest = new Quaternion();
  private supported = false;
  private readonly fingers: Object3D[] = [];
  private readonly pivot = new Vector3();
  private readonly contact = new Vector3();
  private readonly axis = new Vector3();
  private readonly parent = new Quaternion();
  private readonly from = new Vector3();
  private readonly target = new Vector3();
  private elapsed = 0;
  private span = 0;
  private applied = false;
  private drawn = false;
  private last?: MotionName;
  private lastShot = Infinity;
  private lastTime = 0;
  private armSpan = 0;
  private keepStride = false;
  constructor(model: Object3D) {
    this.hips = model.getObjectByName('DEF-hips')!;
    this.elbow = model.getObjectByName('DEF-forearmL');
    this.elbow?.traverse((node) => {
      if (node.name.startsWith('DEF-') && node !== this.elbow)
        this.fingers.push(node);
    });
    const bones: {
      node: Object3D;
      from: Quaternion;
      target: Quaternion;
      arm: boolean;
      leg: boolean;
    }[] = [];
    model.traverse((node) => {
      if (node.name.startsWith('DEF-'))
        bones.push({
          node,
          from: new Quaternion(),
          target: new Quaternion(),
          arm: /arm|hand|thumb|f_|shoulder/.test(node.name),
          leg: /hips|thigh|shin|foot|toe/.test(node.name),
        });
    });
    this.bones = bones;
  }
  before(forceAim: boolean, walking = false) {
    const { clip, time } = this.sample;
    const firing = isRifleShot(clip) || !!clip?.startsWith('Pistols_Fire');
    // Zmiana stanu zaczyna tę samą pętlę postawy od początku, w innym miejscu oddechu.
    const restart =
      (firing && time < this.lastShot) ||
      (isStance(clip) && time < this.lastTime);
    const aligned =
      (this.last === 'Pistols_Raise' && clip === 'Pistols_Aim_Loop') ||
      (this.last === 'Pistols_Ready_Loop' && clip === 'Pistols_Raise') ||
      ((this.last === 'Rifle_Raise' || this.last === 'Rifle_Cover_Raise') &&
        clip === 'Rifle_Aim_Loop') ||
      (this.last === 'Rifle_Ready_Loop' && clip === 'Rifle_Raise') ||
      (this.last === 'Rifle_Aim_Loop' && isRifleShot(clip));
    if (
      this.drawn &&
      !forceAim &&
      !aligned &&
      (clip !== this.last || restart) &&
      (clip || this.last)
    ) {
      const t = tuning.enemies.enemyMotions;
      this.span = fadeDuration(this.last, clip);
      this.keepStride =
        walking &&
        ((!!this.last?.endsWith('_Ready_Loop') &&
          (!clip || clip === 'Rifle_Run_Loop')) ||
          (!!clip?.endsWith('_Ready_Loop') &&
            (!this.last || this.last === 'Rifle_Run_Loop')));
      this.elapsed = 0;
      this.armSpan = clip?.includes('Death_') ? t.armInertiaS : this.span;
      this.from.copy(this.hips.position);
      for (const bone of this.bones) bone.from.copy(bone.node.quaternion);
    }
    this.last = clip;
    this.lastShot = firing ? time : Infinity;
    this.lastTime = time;
    if (this.supported && this.elbow) {
      this.elbow.quaternion.copy(this.elbowRest);
      this.supported = false;
    }
    if (this.applied) {
      this.hips.position.copy(this.target);
      for (const bone of this.bones) bone.node.quaternion.copy(bone.target);
      this.applied = false;
    }
  }
  after(dt: number) {
    this.blend(dt);
    this.drawn = true;
  }
  /** Podparcie lewej dłoni. Obrót przedramienia zachowuje długość kości
   * i ruch tułowia, nawet gdy zgięte palce sięgają poniżej podłoża. */
  groundKnockdown(model: Object3D, floor: number) {
    const height = this.hips.getWorldPosition(this.pivot).y - floor;
    model.position.y = Math.min(
      0,
      tuning.vfx.enemyKnockdown.clipGuardHipM * bodyScale(this.hips) - height,
    );
    const elbow = this.elbow;
    if (!elbow) return;
    elbow.updateWorldMatrix(true, true);
    this.pivot.setFromMatrixPosition(elbow.matrixWorld);
    let lowest = floor;
    for (const finger of this.fingers) {
      this.axis.setFromMatrixPosition(finger.matrixWorld);
      if (this.axis.y < lowest) {
        lowest = this.axis.y;
        this.contact.copy(this.axis);
      }
    }
    if (lowest >= floor) return;
    this.contact.sub(this.pivot);
    const length = this.contact.length();
    const angle =
      Math.asin(Math.max(-1, (floor - this.pivot.y) / length)) -
      Math.asin(this.contact.y / length);
    elbow.getWorldQuaternion(this.parent).invert();
    this.axis
      .set(-this.contact.z, 0, this.contact.x)
      .normalize()
      .applyQuaternion(this.parent);
    this.elbowRest.copy(elbow.quaternion);
    this.supported = true;
    elbow.rotateOnAxis(this.axis, angle);
  }
  private blend(dt: number) {
    if (this.elapsed >= Math.max(this.span, this.armSpan)) return;
    this.elapsed += dt;
    const linear = this.span > 0 ? Math.min(1, this.elapsed / this.span) : 1;
    const u = this.armSpan > this.span ? 1 - (1 - linear) ** 2 : linear;
    this.applied = true;
    this.target.copy(this.hips.position);
    if (!this.keepStride) this.hips.position.lerp(this.from, 1 - u);
    for (const bone of this.bones) {
      bone.target.copy(bone.node.quaternion);
      if (this.keepStride && bone.leg) continue;
      const w =
        this.armSpan > this.span && bone.arm
          ? Math.min(1, this.elapsed / this.armSpan)
          : u;
      bone.node.quaternion.slerp(bone.from, 1 - w);
    }
  }
}
