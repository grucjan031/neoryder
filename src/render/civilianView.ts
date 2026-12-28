import { tuning } from '../core/tuning';
import {
  AnimationMixer,
  CapsuleGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshToonMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from 'three';
import type { AnimationAction, Material, Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Civilian } from '../civilians/civilian';
import type { CivilianDefinition } from '../civilians/civilianSchema';
import type { Tuning } from '../core/tuning';
import { incomingWeight, motionFade, segments } from '../civilians/rigPose';
import type { Motion } from '../civilians/rigPose';
import type { RagdollPose } from '../civilians/ragdoll';
import { gradientMap } from './materials';
import { inOutfit, loadBody, loadClips } from './npcAssets';
import { NpcFigure, loadFaces } from './npcFigure';

/** Kości dziedziczą ruch segmentów względem pozy z chwili trafienia. */
export class CivilianView {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly actions = new Map<string, AnimationAction>();
  private readonly materials: Material[] = [];
  private skins: SkinnedMesh[] = [];
  private figure?: NpcFigure;
  private readonly fallback: Mesh;
  private mixer?: AnimationMixer;
  private bindings?: ({ bone: Object3D; initial: Quaternion } | undefined)[];
  private frozen?: RagdollPose;
  private readonly point = new Vector3();
  private readonly parentRotation = new Quaternion();
  private readonly nextRotation = new Quaternion();
  private disposed = false;
  private readonly rotation = new Quaternion();
  private swayS = 0;

  constructor(
    private readonly def: CivilianDefinition,
    private readonly variant: number,
    private readonly tuning: Tuning,
  ) {
    const t = tuning.civilians;
    this.root.name = 'civilian:' + this.def.id;
    this.root.add(this.body);
    const material = new MeshToonMaterial({ color: '#e3e1d9', gradientMap });
    this.materials.push(material);
    this.fallback = new Mesh(
      new CapsuleGeometry(t.radiusM, t.bodyHeightM - 2 * t.radiusM),
      material,
    );
    this.fallback.position.y = t.bodyHeightM / 2;
    this.body.add(this.fallback);
  }

  async load(): Promise<void> {
    const outfit = this.def.clothingVariants[this.variant]!;
    const [template, clips, faces] = await Promise.all([
      loadBody(this.def.model),
      loadClips(),
      outfit.face ? loadFaces() : null,
    ]);
    if (this.disposed || !template) return;
    const instance = clone(template);
    const unused: Object3D[] = [];
    const colors: Record<string, string> = {
      mat_npc_outer: outfit.coatColor,
      mat_npc_pants: outfit.pantsColor,
      mat_npc_accent: outfit.accent,
      mat_npc_skin: this.tuning.hub.npcSkinColor,
      mat_npc_boots: this.tuning.hub.npcBootsColor,
      ...outfit.materialColors,
    };
    const materials = new Map<string, Material>();
    instance.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      if (!inOutfit(node.name, outfit.parts)) {
        unused.push(node);
        return;
      }
      const name = (node.material as Material).name;
      let material = materials.get(name);
      if (!material) {
        material = new MeshToonMaterial({
          color: new Color(colors[name] ?? outfit.coatColor),
          gradientMap,
          side: DoubleSide,
        });
        materials.set(name, material);
        this.materials.push(material);
      }
      node.material = material;
      if (node instanceof SkinnedMesh) {
        node.frustumCulled = false;
        this.skins.push(node);
      }
    });
    for (const node of unused) node.removeFromParent();
    const figure = NpcFigure.build(instance, faces, outfit.face);
    if (figure) {
      this.figure = figure;
      this.skins = figure.skins;
    }
    this.fallback.visible = false;
    this.frozen = undefined;
    this.bindings = undefined;
    this.body.add(instance);
    this.mixer = new AnimationMixer(instance);
    for (const clip of clips)
      if (
        [
          'Idle_Loop',
          'Idle_Talking_Loop',
          'Dance_Loop',
          'Jog_Fwd_Loop',
          'Crouch_Idle_Loop',
          'Hands_Up_Loop',
          'Cower_Loop',
          'Prone_Loop',
        ].includes(clip.name)
      )
        this.actions.set(clip.name, this.mixer.clipAction(clip));
  }

  private animate(motion: Motion, offset: number): void {
    const weight = incomingWeight(
      motion,
      motionFade(motion, this.tuning.civilians),
      offset,
    );
    for (const [clip, action] of this.actions) {
      const current = clip === motion.clip;
      const outgoing = clip === motion.outgoing?.clip;
      action.enabled = current || outgoing;
      if (!action.enabled) continue;
      const time = current ? motion.time : motion.outgoing!.time;
      action.play().setEffectiveWeight(current ? weight : 1 - weight);
      action.time = Math.max(0, time + offset) % action.getClip().duration;
    }
    this.mixer?.update(0);
  }

  render(civilian: Civilian, alpha: number): void {
    const a = civilian.previous,
      b = civilian.current,
      doll = civilian.ragdoll;
    if (doll && this.frozen === doll) return;
    const fraction = doll ? 1 : alpha;
    this.root.position.set(
      a.position.x + (b.position.x - a.position.x) * fraction,
      a.position.y + (b.position.y - a.position.y) * fraction,
      a.position.z + (b.position.z - a.position.z) * fraction,
    );
    let yawDelta = b.yaw - a.yaw;
    yawDelta -= Math.PI * 2 * Math.round(yawDelta / (Math.PI * 2));
    this.body.rotation.y = a.yaw + yawDelta * fraction;
    // Run20: obudzony pijak chwieje się na nogach.
    const sway =
      b.state === 'groggy' && !doll ? tuning.civilians.drunkSwayRad : 0;
    this.swayS += civilian.lastDt;
    this.body.rotation.z = Math.sin(this.swayS * 1.9) * sway;
    this.body.rotation.x = Math.sin(this.swayS * 1.3 + 1) * sway * 0.6;
    this.figure?.animate(
      this.swayS,
      b.state === 'idle' && this.def.idleClip === 'Idle_Talking_Loop',
      b.state === 'asleep' || b.state === 'dead',
    );
    if (doll) this.figure?.sleep.wake();
    else if (this.figure?.sleep.awake() === false) return;
    if (!doll) {
      this.animate(civilian.motion, (fraction - 1) * civilian.lastDt);
    } else {
      if (!this.bindings) {
        this.animate(civilian.motion, 0);
        this.bindings = segments.map(({ bone: name }) => {
          const bone = this.body.getObjectByName('DEF-' + name);
          return bone
            ? { bone, initial: bone.getWorldQuaternion(new Quaternion()) }
            : undefined;
        });
      }
      for (const [i, binding] of this.bindings.entries()) {
        const previous = doll.previous[i]!,
          current = doll.current[i]!;
        if (!binding && (i !== 0 || !this.fallback.visible)) continue;
        this.rotation
          .copy(previous.rotation)
          .slerp(this.nextRotation.copy(current.rotation), alpha);
        this.point.copy(previous.position).lerp(current.position, alpha);
        const node = binding?.bone ?? this.fallback;
        const parent = node.parent!;
        node.position.copy(parent.worldToLocal(this.point));
        if (binding) this.rotation.multiply(binding.initial);
        node.quaternion
          .copy(parent.getWorldQuaternion(this.parentRotation).invert())
          .multiply(this.rotation);
      }
      if (doll.frozen) this.frozen = doll;
    }
    // Ragdoll może odjechać od korzenia dalej, niż sięga stała kula postaci.
    this.figure?.setCulled(!doll);
  }

  dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    if (this.mixer) this.mixer.uncacheRoot(this.mixer.getRoot());
    for (const skeleton of new Set(this.skins.map((skin) => skin.skeleton)))
      skeleton.dispose();
    for (const material of this.materials) material.dispose();
    this.figure?.dispose();
    this.fallback.geometry.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
