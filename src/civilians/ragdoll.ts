import {
  Capsule,
  ColliderDesc,
  JointData,
  RevoluteImpulseJoint,
  RigidBodyDesc,
  RigidBodyType,
  type World,
  type RigidBody,
  type ImpulseJoint,
} from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import {
  add,
  dot,
  length,
  normalize,
  scale,
  sub,
  vec3,
  type Vec3,
} from '../core/math';
import type { Tuning } from '../core/tuning';
import { CollisionGroup, interactionGroups } from '../physics';
import { segments, type SegmentLine } from './rigPose';

type Params = Tuning['civilians']['ragdoll'];
interface Transform {
  position: Vec3;
  rotation: Vec3 & { w: number };
}
export interface RagdollPose {
  previous: Transform[];
  current: Transform[];
  frozen: boolean;
}
interface Doll {
  bodies: RigidBody[];
  joints: ImpulseJoint[];
  age: number;
  quiet: number;
  pose: RagdollPose;
}
const identity = { x: 0, y: 0, z: 0, w: 1 };
const up = new Vector3(0, 1, 0);
const groups = interactionGroups(
  CollisionGroup.Corpse,
  CollisionGroup.Corpse | CollisionGroup.World,
);

function readTransforms(bodies: RigidBody[]): Transform[] {
  return bodies.map((body) => {
    const { x, y, z } = body.translation();
    const q = body.rotation();
    return {
      position: { x, y, z },
      rotation: { x: q.x, y: q.y, z: q.z, w: q.w },
    };
  });
}

// Każde ciało zaczyna z osiami świata; kapsuła i kotwice zapisują orientację
// z klipu. Dzięki temu obrót ciała jest bezpośrednio zmianą orientacji kości.
export class CivilianRagdolls {
  private dolls: Doll[] = [];

  constructor(
    private readonly world: World,
    private readonly t: Params,
    private readonly physics: Pick<Tuning['physics'], 'maxDynamicBodies'>,
  ) {}

  /** Authored corpses: already resting, with no simulation or entry-time fall. */
  resting(lines: SegmentLine[], feet: Vec3, yaw: number, poseIndex: number, clearance: number): RagdollPose {
    const heading = new Quaternion().setFromAxisAngle(up, yaw);
    const axis = new Vector3(poseIndex === 2 ? 0 : 1, 0, poseIndex === 2 ? 1 : 0)
      .applyQuaternion(heading);
    const rotation = new Quaternion().setFromAxisAngle(axis, poseIndex === 1 ? -Math.PI / 2 : Math.PI / 2);
    const origin = new Vector3().copy(lines[0]!.start);
    const rotated = lines.map(({ start, end }) => ({
      start: new Vector3().copy(start).sub(origin).applyQuaternion(rotation),
      end: new Vector3().copy(end).sub(origin).applyQuaternion(rotation),
    }));
    const floor = Math.min(...rotated.map((line, i) =>
      Math.min(line.start.y, line.end.y) - this.t[`${segments[i]!.type}RadiusM`],
    ));
    const frames = rotated.map(({ start }) => ({
      position: { x: feet.x + start.x, y: feet.y + start.y - floor + clearance, z: feet.z + start.z },
      rotation: { x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w },
    }));
    return { previous: frames, current: frames, frozen: true };
  }

  spawn(
    lines: SegmentLine[],
    velocity: Vec3,
    dir: Vec3 | null,
    knockback: number,
    point: Vec3 | null,
  ): RagdollPose {
    this.trim();
    const frames = lines.map((line) => ({
      position: { ...line.start },
      rotation: { ...identity },
    }));
    const pose: RagdollPose = {
      previous: frames,
      current: frames,
      frozen: false,
    };
    const capacity = this.capacity();
    if (capacity === 0 || this.t.maxActive < 1) {
      pose.frozen = true;
      return pose;
    }
    const active = this.dolls.filter((doll) => !doll.pose.frozen);
    if (active.length >= Math.floor(this.t.maxActive)) this.freeze(active[0]!);
    let recycled: RigidBody[] | undefined;
    if (this.dolls.length >= capacity) {
      const oldest = this.dolls.shift()!;
      this.freeze(oldest);
      recycled = oldest.bodies;
    }
    const bodies = lines.map((line, i) =>
      this.prepareSegment(
        line,
        segments[i]!.type,
        lines[0]!,
        velocity,
        recycled?.[i],
      ),
    );
    const joints = this.connect(lines, bodies);
    this.dolls.push({ bodies, joints, pose, age: 0, quiet: 0 });
    if (dir) this.applyHit(bodies, lines, dir, knockback, point);
    return pose;
  }

  private prepareSegment(
    { start, end }: SegmentLine,
    type: (typeof segments)[number]['type'],
    torso: SegmentLine,
    velocity: Vec3,
    recycled?: RigidBody,
  ): RigidBody {
    const radius = this.t[`${type}RadiusM`];
    const axis = sub(end, start);
    const head = type === 'head';
    const offset = head
      ? scale(normalize(sub(torso.end, torso.start)), radius)
      : scale(axis, 0.5);
    const q = new Quaternion().setFromUnitVectors(
      up,
      head ? up : new Vector3().copy(axis).normalize(),
    );
    const shape = new Capsule(Math.max(0, length(axis) / 2 - radius), radius);
    const body =
      recycled ?? this.world.createRigidBody(RigidBodyDesc.dynamic());
    body.setBodyType(RigidBodyType.Dynamic, true);
    body.setTranslation(start, true);
    body.setRotation(identity, true);
    body.setLinvel(velocity, true);
    body.setAngvel(vec3(), true);
    body.setLinearDamping(this.t.linearDamping);
    body.setAngularDamping(this.t.angularDamping);
    body.setAdditionalSolverIterations(
      Math.max(0, Math.floor(this.t.solverIterations)),
    );
    body.enableCcd(true);
    const collider = recycled
      ? body.collider(0)
      : this.world.createCollider(
          new ColliderDesc(shape).setCollisionGroups(groups),
          body,
        );
    if (recycled) collider.setShape(shape);
    collider.setTranslationWrtParent(offset);
    collider.setRotationWrtParent(q);
    collider.setMass(this.t[`${type}Kg`]);
    collider.setFriction(this.t.friction);
    body.recomputeMassPropertiesFromColliders();
    return body;
  }

  private connect(lines: SegmentLine[], bodies: RigidBody[]) {
    const joints: ImpulseJoint[] = [];
    segments.forEach(({ parent, type }, i) => {
      if (parent < 0) return;
      const line = lines[i]!,
        upper = lines[parent]!;
      const anchor = sub(line.start, upper.start);
      let desc = JointData.spherical(anchor, vec3());
      let limits: [number, number] | undefined;
      if (type === 'forearm' || type === 'shin') {
        const a = new Vector3().copy(sub(upper.end, upper.start)).normalize();
        const b = new Vector3().copy(sub(line.end, line.start)).normalize();
        const axis = new Vector3().crossVectors(a, b);
        if (!axis.lengthSq()) {
          // Przy pełnym wyproście oś poprzeczną wyznaczają nasady ud.
          axis.copy(sub(lines[6]!.start, lines[8]!.start)).normalize();
          if (type === 'forearm') axis.negate();
        } else axis.normalize();
        const bend = a.angleTo(b);
        const maxDeg =
          type === 'shin' ? this.t.kneeFlexDeg : this.t.elbowFlexDeg;
        limits = [-bend, (maxDeg * Math.PI) / 180 - bend];
        desc = JointData.revolute(anchor, vec3(), axis);
      }
      const joint = this.world.createImpulseJoint(
        desc,
        bodies[parent]!,
        bodies[i]!,
        true,
      );
      joint.setContactsEnabled(false);
      if (limits && joint instanceof RevoluteImpulseJoint)
        joint.setLimits(...limits);
      joints.push(joint);
    });
    return joints;
  }

  private applyHit(
    bodies: RigidBody[],
    lines: SegmentLine[],
    dir: Vec3,
    knockback: number,
    point: Vec3 | null,
  ) {
    let index = 0,
      contact = lines[0]!.end;
    if (point) {
      let nearest = Infinity;
      for (const [i, line] of lines.entries()) {
        const axis = sub(line.end, line.start);
        const along = Math.max(
          0,
          Math.min(
            1,
            dot(sub(point, line.start), axis) / (dot(axis, axis) || 1),
          ),
        );
        const hit = add(line.start, scale(axis, along));
        const distance = length(sub(point, hit));
        if (distance <= nearest) {
          index = i;
          nearest = distance;
          contact = hit;
        }
      }
    }
    const impulse = Math.min(
      this.t.maxImpulseNs,
      this.t.baseImpulseNs + Math.max(0, knockback) * this.t.impactScale,
    );
    const direction = normalize(dir);
    const local = Math.min(1, Math.max(0, this.t.localImpulseFraction));
    const totalMass = bodies.reduce((sum, body) => sum + body.mass(), 0);
    for (const body of bodies)
      body.applyImpulse(
        scale(direction, (impulse * (1 - local) * body.mass()) / totalMass),
        true,
      );
    bodies[index]!.applyImpulseAtPoint(
      scale(direction, impulse * local),
      contact,
      true,
    );
  }

  private capacity(reserve = 0) {
    const otherBodies =
      this.world.bodies.len() - this.dolls.length * segments.length;
    const budget = Math.min(
      this.t.maxBodies,
      this.physics.maxDynamicBodies - otherBodies - reserve,
    );
    return Math.max(0, Math.floor(budget / segments.length));
  }

  private freeze(doll: Doll) {
    if (doll.pose.frozen) return;
    doll.pose.current = readTransforms(doll.bodies);
    doll.pose.previous = doll.pose.current;
    doll.pose.frozen = true;
    for (const joint of doll.joints)
      this.world.removeImpulseJoint(joint, false);
    doll.joints.length = 0;
    for (const body of doll.bodies)
      body.setBodyType(RigidBodyType.Fixed, false);
  }

  trim(reserve = 0) {
    const active = this.dolls.filter((d) => !d.pose.frozen);
    for (
      let i = 0;
      i < active.length - Math.max(0, Math.floor(this.t.maxActive));
      i++
    )
      this.freeze(active[i]!);
    while (this.dolls.length > this.capacity(reserve)) {
      const doll = this.dolls.shift()!;
      this.freeze(doll);
      for (const body of doll.bodies) this.world.removeRigidBody(body);
    }
  }

  capture(dt: number) {
    if (!(dt > 0) || !this.dolls.length) return;
    this.trim();
    for (const doll of this.dolls) {
      if (doll.pose.frozen) continue;
      doll.pose.previous = doll.pose.current;
      doll.pose.current = readTransforms(doll.bodies);
      doll.age += dt;
      const settled = doll.bodies.every(
        (body) =>
          body.isSleeping() ||
          (length(body.linvel()) <= this.t.settleSpeedMps &&
            length(body.angvel()) <= this.t.settleSpinRadS),
      );
      doll.quiet = settled ? doll.quiet + dt : 0;
      if (doll.age >= this.t.maxSimS || doll.quiet >= this.t.settleS)
        this.freeze(doll);
    }
  }

  dispose() {
    for (const doll of this.dolls)
      for (const body of doll.bodies) this.world.removeRigidBody(body);
    this.dolls = [];
  }
}
