import { platformSkinM, supportingPlatform } from '../physics/platformMotion';
import { steerVelocity } from './locomotion';
import { motionSet } from './animation/motionSet';
import { advanceGait, type GaitSnapshot } from './enemyAnimation';
import {
  Capsule,
  ColliderDesc,
  QueryFilterFlags,
  Ray,
  RigidBodyDesc,
} from '@dimforge/rapier3d-compat';
import { hitboxPoint, hitZones, sampleHitboxPose } from './hitboxRig';
import { tuning as defaults, type Tuning } from '../core/tuning';
import type { Vec3 } from '../core/math';
import { CollisionGroup, interactionGroups } from '../physics';
import { computeUnstalled, guardFloor } from '../physics/moveGuard';
import type { EnemyDefinition } from './enemySchema';
import type { EnemyDependencies } from './types';
import {
  wallSlamContact,
  type WallSlam,
  type ImpactSource,
} from './enemyWallImpact';
import type { EnemySnapshot } from './types';
import {
  knockdownOffset,
  knockdownClipFrame,
  stunDuration,
  type KnockdownPose,
  type KnockdownTuning,
} from './enemyKnockdown';

export class EnemyBody {
  readonly body;
  private readonly collider;
  private readonly torso;
  private readonly head;
  private readonly extra: import('@dimforge/rapier3d-compat').Collider[] = [];
  private readonly controller;
  private readonly groups = interactionGroups(CollisionGroup.Enemy, 0xffff);
  private readonly impulse = { x: 0, z: 0 };
  private impulseSource: ImpactSource | null = null;
  private readonly velocity = { x: 0, z: 0 };
  private verticalSpeed = 0;
  private stepping = false;
  private knockdownHurtboxes = false;
  private readonly restRadii: number[] = [];
  /** Collidery już usunięte: wróg zginął, być może w trakcie własnego kroku (parowanie, odbicie). */
  private gone = false;

  constructor(
    private readonly deps: EnemyDependencies,
    private readonly id: number,
    private readonly geometry: NonNullable<EnemyDefinition['body']>,
    position: Vec3,
    private readonly definition?: EnemyDefinition,
  ) {
    const g = geometry;
    const centerY = g.height / 2;
    this.body = deps.world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased()
        .lockRotations()
        .setTranslation(position.x, position.y + centerY, position.z),
    );
    this.collider = deps.world.createCollider(
      ColliderDesc.capsule(
        centerY - (g.moveRadius ?? g.radius),
        g.moveRadius ?? g.radius,
      ).setCollisionGroups(this.groups),
      this.body,
    );
    deps.entities.bindCollider(id, this.collider.handle);
    const torso = deps.world.createCollider(
      ColliderDesc.capsule(g.halfHeight, g.radius)
        .setTranslation(0, g.centerY - centerY, 0)
        .setSensor(true)
        .setCollisionGroups(this.groups),
      this.body,
    );
    const head = deps.world.createCollider(
      ColliderDesc.ball(g.headRadius)
        .setTranslation(0, g.headY - centerY, 0)
        .setSensor(true)
        .setCollisionGroups(this.groups),
      this.body,
    );
    this.torso = torso;
    this.head = head;
    for (const [collider, multiplier] of [
      [torso, g.torsoMultiplier ?? 1],
      [head, g.headMultiplier],
    ] as const) {
      deps.entities.bindCollider(id, collider.handle);
      deps.hurtboxes.add(id, collider, multiplier, collider === head).zone =
        collider === head ? 'head' : 'chest';
    }
    // Własny widok z prymitywów (B-Z18) nie ma szkieletu: strefy kończyn z rigu humanoida odpadają.
    if (definition && definition.kind !== 'turret' && !definition.view) {
      for (const zone of hitZones.slice(2)) {
        const pelvis = zone === 'pelvis';
        const collider = deps.world.createCollider(
          ColliderDesc.capsule(
            g.halfHeight / 2,
            g.radius * (pelvis ? 0.7 : 0.3),
          )
            .setSensor(true)
            .setCollisionGroups(this.groups),
          this.body,
        );
        this.extra.push(collider);
        deps.entities.bindCollider(id, collider.handle);
        deps.hurtboxes.add(
          id,
          collider,
          pelvis ? 1 : defaults.damage.limbMultiplier,
        ).zone = zone;
      }
    }
    const chest = deps.hurtboxes.get(torso.handle);
    if (chest && this.extra.length) chest.headHandle = head.handle;
    for (const sensor of [this.head, this.torso, ...this.extra])
      this.restRadii.push(sensor.radius());
    this.updatePose({
      position,
      yaw: 0,
      speed: 0,
      distance: 0,
      state: 'idle',
      stateTimeS: 0,
    });
    this.controller = deps.world.createCharacterController(g.controllerOffset);
  }

  updatePose(
    snapshot: GaitSnapshot,
    pose: KnockdownPose | null = null,
    restM = 0,
  ): void {
    if (this.gone || !this.definition || !this.extra.length) return;
    if (motionSet(this.definition) || this.definition.chimera)
      advanceGait(this.definition, snapshot, snapshot);
    const frame = sampleHitboxPose(this.definition, snapshot);
    if (!frame) return;
    const scale =
      this.definition.boss?.modelScale ?? this.definition.modelScale ?? 1;
    let yaw = snapshot.bodyYaw ?? snapshot.yaw;
    const clipped =
      snapshot.state === 'stunned' &&
      snapshot.knockdown &&
      motionSet(this.definition);
    if (clipped && snapshot.knockdown) {
      yaw = knockdownClipFrame(
        snapshot.yaw,
        snapshot.knockdown,
        snapshot.stateTimeS,
        stunDuration(this.definition, snapshot),
      ).yaw;
      pose = null;
    }
    if (pose && snapshot.knockdown) {
      const delta =
        Math.atan2(-snapshot.knockdown.x, -snapshot.knockdown.z) - yaw;
      yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * pose.neutralWeight;
    }
    const knock =
      pose && snapshot.knockdown
        ? knockdownOffset(pose, this.geometry.centerY, restM)
        : null;
    // Wrogowie z klipami mają pochylenie w samych klipach i w ruchu miednicy.
    const upright = !!motionSet(this.definition);
    const pitch =
      upright || clipped || knock || snapshot.attack || snapshot.controlled
        ? 0
        : defaults.enemies.gaitMotion.forwardLeanRad *
          Math.min(
            1,
            snapshot.speed /
              Math.max(
                0.001,
                this.definition.chimera?.sprintSpeed ??
                  this.definition.moveSpeed,
              ),
          );
    const point = (index: number) => {
      const p = hitboxPoint(
        frame,
        index,
        scale,
        yaw,
        upright || clipped || knock || snapshot.controlled
          ? 0
          : (snapshot.lean ?? 0),
        pitch,
      );
      if (knock && pose && snapshot.knockdown) {
        const { x, z, retreatM } = snapshot.knockdown;
        const widen = 1 + (1 - pose.squash) * 0.5;
        p.x *= widen;
        p.z *= widen;
        const along = p.x * x + p.z * z;
        const height = p.y * pose.squash;
        const shift =
          knock.forward -
          (retreatM ?? 0) +
          height * knock.sin +
          along * (knock.cos - 1);
        p.x += x * shift;
        p.z += z * shift;
        p.y = knock.up + height * knock.cos - along * knock.sin;
      }
      p.y -= this.geometry.height / 2;
      return p;
    };
    [this.head, this.torso, ...this.extra].forEach((collider, i) => {
      const a = point(i * 6),
        b = point(i * 6 + 3);
      let y = (a.y + b.y) / 2;
      if (clipped) {
        // W leżeniu promień kapsuły nie może wypchnąć jej osi poza kości.
        const clearance = Math.min(a.y, b.y) + this.geometry.height / 2;
        collider.setRadius(
          Math.min(
            this.restRadii[i]!,
            Math.max(this.geometry.controllerOffset, clearance),
          ),
        );
      }
      if (knock || clipped)
        y = Math.max(
          y,
          collider.radius() +
            Math.abs(b.y - a.y) / 2 -
            this.geometry.height / 2,
        );
      collider.setTranslationWrtParent({
        x: (a.x + b.x) / 2,
        y,
        z: (a.z + b.z) / 2,
      });
      if (i === 0) return;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dz = b.z - a.z;
      const length = Math.hypot(dx, dy, dz);
      collider.setHalfHeight(length / 2);
      const norm = Math.hypot(dz, length + dy, dx);
      collider.setRotationWrtParent(
        norm > 1e-8
          ? { x: dz / norm, y: 0, z: -dx / norm, w: (length + dy) / norm }
          : { x: 1, y: 0, z: 0, w: 0 },
      );
    });
  }

  updateKnockdown(
    snapshot: EnemySnapshot,
    pose: KnockdownPose | null,
    tuning: KnockdownTuning,
  ): void {
    if (this.gone) return;
    const g = this.geometry;
    const centerY = g.height / 2;
    const dir = snapshot.knockdown;
    if (dir && this.definition && motionSet(this.definition)) {
      if (!('startYaw' in dir))
        Object.assign(dir, { startYaw: snapshot.bodyYaw ?? snapshot.yaw });
      this.knockdownHurtboxes = true;
      this.updatePose(snapshot);
      return;
    }
    if (!pose || !dir) {
      this.resetHurtboxes();
      this.updatePose(snapshot);
      return;
    }
    const { tilt, sin, cos, up, forward } = knockdownOffset(
      pose,
      g.centerY,
      tuning.lieRestM,
    );
    const headY = g.headY * pose.squash;
    const torsoY = g.centerY * pose.squash;
    const halfHeight = g.halfHeight * pose.squash;
    const extent = Math.max(
      forward + headY * sin + g.headRadius,
      forward + torsoY * sin + Math.abs(sin) * halfHeight + g.radius,
    );
    const { position } = snapshot;
    const hit =
      sin > 0 && extent > 0
        ? this.deps.world.castRay(
            new Ray(
              { ...position, y: position.y + up + headY * cos },
              { x: dir.x, y: 0, z: dir.z },
            ),
            extent,
            true,
            QueryFilterFlags.EXCLUDE_SENSORS,
            interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
            this.collider,
            this.body,
          )
        : null;
    const retreatM = hit ? extent - hit.timeOfImpact : 0;
    snapshot.knockdown = { ...dir, retreatM };
    const shift = forward - retreatM;
    const local = (y: number, verticalRadius: number): Vec3 => ({
      x: dir.x * (shift + y * sin),
      y: Math.max(verticalRadius, up + y * cos) - centerY,
      z: dir.z * (shift + y * sin),
    });
    this.torso.setHalfHeight(halfHeight);
    this.torso.setTranslationWrtParent(
      local(torsoY, Math.abs(cos) * halfHeight + g.radius),
    );
    this.torso.setRotationWrtParent({
      x: dir.z * Math.sin(tilt / 2),
      y: 0,
      z: -dir.x * Math.sin(tilt / 2),
      w: Math.cos(tilt / 2),
    });
    this.head.setTranslationWrtParent(local(headY, g.headRadius));
    this.knockdownHurtboxes = true;
    this.updatePose(snapshot, pose, tuning.lieRestM);
  }

  resetHurtboxes(): void {
    if (this.gone || !this.knockdownHurtboxes) return;
    [this.head, this.torso, ...this.extra].forEach((sensor, i) =>
      sensor.setRadius(this.restRadii[i]!),
    );
    const g = this.geometry;
    this.torso.setHalfHeight(g.halfHeight);
    this.torso.setRotationWrtParent({ x: 0, y: 0, z: 0, w: 1 });
    this.torso.setTranslationWrtParent({
      x: 0,
      y: g.centerY - g.height / 2,
      z: 0,
    });
    this.head.setTranslationWrtParent({
      x: 0,
      y: g.headY - g.height / 2,
      z: 0,
    });
    this.knockdownHurtboxes = false;
  }

  disableCollision(): void {
    if (this.gone) return;
    this.gone = true;
    this.knockdownHurtboxes = false;
    this.deps.hurtboxes.removeEntity(this.id);
    // Samo setEnabled zostawia collider w wynikach zapytań do następnego world.step().
    for (const collider of [
      this.collider,
      this.torso,
      this.head,
      ...this.extra,
    ]) {
      this.deps.entities.unbindCollider(collider.handle);
      this.deps.world.removeCollider(collider, false);
    }
  }

  knockback(
    dir: Vec3,
    impulse: number,
    tuning: Tuning['enemies'],
    source: ImpactSource,
  ): void {
    if (!(impulse > 0)) return;
    if (impulse >= tuning.stunKnockback || dir.y > 0)
      this.verticalSpeed = Math.max(
        this.verticalSpeed,
        Math.min(
          tuning.knockbackMaxLiftSpeed,
          impulse * Math.max(dir.y, tuning.knockbackLiftRatio),
        ),
      );
    const length = Math.hypot(dir.x, dir.z);
    if (length <= Number.EPSILON) return;
    this.impulse.x += (dir.x / length) * impulse;
    this.impulse.z += (dir.z / length) * impulse;
    this.impulseSource = source;
  }

  clearMotion(): void {
    this.velocity.x = this.velocity.z = 0;
    this.impulse.x = this.impulse.z = this.verticalSpeed = 0;
    this.impulseSource = null;
  }

  position(): Vec3 {
    const p = this.body.translation();
    return { x: p.x, y: p.y - this.geometry.height / 2, z: p.z };
  }

  teleport(feet: Vec3): void {
    this.clearMotion();
    const center = { ...feet, y: feet.y + this.geometry.height / 2 };
    this.body.setTranslation(center, true);
    this.body.setNextKinematicTranslation(center);
    this.deps.world.propagateModifiedBodyPositionsToColliders();
  }

  wallAhead(yaw: number, distance: number): boolean {
    return (
      this.deps.world.castRay(
        new Ray(this.body.translation(), {
          x: Math.sin(yaw),
          y: 0,
          z: Math.cos(yaw),
        }),
        distance,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
        this.collider,
        this.body,
      ) !== null
    );
  }

  /** Wolna droga całej sylwetki w kierunku `yaw` (m), najwyżej `length`; widzi też niskie przeszkody. */
  clearAhead(yaw: number, length: number): number {
    const { height, radius, moveRadius } = this.geometry;
    const r = (moveRadius ?? radius) * 0.9;
    const lift = 0.25;
    const center = this.body.translation();
    const hit = this.deps.world.castShape(
      { ...center, y: center.y + lift },
      { x: 0, y: 0, z: 0, w: 1 },
      { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
      new Capsule(Math.max(0.01, height / 2 - r - lift / 2), r),
      0,
      length,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      this.collider,
      this.body,
    );
    return hit ? hit.time_of_impact : length;
  }

  move(
    dt: number,
    vx: number,
    vz: number,
    tuning: Tuning,
  ): { position: Vec3; distance: number; wallSlam: WallSlam | null } {
    if (this.gone)
      return { position: this.position(), distance: 0, wallSlam: null };
    if (!this.stepping) {
      // Wróg wchodzi po stopniach tak jak gracz: nawigacja aren prowadzi go schodami.
      const t = tuning.enemies;
      if (this.deps.stepClimbing) {
        this.controller.enableAutostep(t.stepHeight, t.stepMinWidth, false);
        if (t.snapToGroundDistance > 0)
          this.controller.enableSnapToGround(t.snapToGroundDistance);
      }
      this.stepping = true;
    }
    const waypoint = this.deps.transitWaypoint?.(this.id);
    if (waypoint && dt > 0) {
      const p = this.body.translation(),
        dx = waypoint.x - p.x,
        dz = waypoint.z - p.z;
      const speed = tuning.elevator.navWalkMps;
      const factor = Math.min(
        1 / dt,
        speed / Math.max(Number.EPSILON, Math.hypot(dx, dz)),
      );
      vx = dx * factor;
      vz = dz * factor;
    }
    const scale = this.geometry.locomotionScale;
    if (scale !== undefined) {
      steerVelocity(
        this.velocity,
        vx,
        vz,
        tuning.enemies.accelerationMps2 * scale,
        tuning.enemies.brakingMps2 * scale,
        dt,
      );
      vx = this.velocity.x;
      vz = this.velocity.z;
    }
    this.verticalSpeed += tuning.physics.gravity * dt;
    const center = this.body.translation();
    const separating = new Set<number>();
    // Kontroler nie rozwiązuje penetracji ze spawnu. Pozwól jedynie na ruch
    // od nakładającego się sąsiada; po rozdzieleniu kapsuł wraca zwykła kolizja.
    for (const neighbor of this.deps.getLocalNeighbors?.() ??
      this.deps.getNeighbors?.() ??
      []) {
      if (
        neighbor.id === this.id ||
        !neighbor.definition.body ||
        neighbor.current.state === 'dead'
      )
        continue;
      const x = center.x - neighbor.current.position.x;
      const z = center.z - neighbor.current.position.z;
      const radii = this.geometry.radius + neighbor.definition.body.radius;
      if (
        Math.hypot(x, z) < radii &&
        x * (vx + this.impulse.x) + z * (vz + this.impulse.z) >= 0
      )
        separating.add(neighbor.id);
    }
    const platform = supportingPlatform(
      this.deps.platformFloors,
      center,
      this.geometry.height,
      this.geometry.controllerOffset,
      this.verticalSpeed,
    );
    computeUnstalled(
      this.controller,
      {
        x: (vx + this.impulse.x) * dt,
        y: platform ? 0 : this.verticalSpeed * dt,
        z: (vz + this.impulse.z) * dt,
      },
      (step) =>
        this.controller.computeColliderMovement(
          this.collider,
          step,
          QueryFilterFlags.EXCLUDE_SENSORS,
          this.groups,
          (collider) =>
            collider.handle !== platform?.floorHandle &&
            !separating.has(
              this.deps.entities.byCollider(collider.handle) ?? -1,
            ),
        ),
    );
    const movement = this.controller.computedMovement();
    const landed =
      !platform &&
      guardFloor(
        this.deps.world,
        {
          halfSegment: this.geometry.height / 2 - this.geometry.radius,
          radius: this.geometry.radius,
          offset: this.geometry.controllerOffset,
          member: CollisionGroup.Enemy,
        },
        center,
        movement,
      );
    // Na szwie podestu Rapier może wyczerpać iteracje o płaską podłogę
    // bez ruchu. Przywróć odstęp kapsuły od rzeczywistego punktu styku.
    if (
      waypoint &&
      !platform &&
      this.verticalSpeed <= 0 &&
      !movement.x &&
      !movement.z
    ) {
      const hit = this.controller.computedCollision(0);
      if (hit && hit.normal1.y > 1 - 1e-6)
        movement.y = Math.max(
          movement.y,
          hit.witness1.y +
            this.geometry.height / 2 +
            this.geometry.controllerOffset +
            platformSkinM -
            center.y,
        );
    }
    if (platform)
      movement.y +=
        platform.state.y +
        this.geometry.height / 2 +
        this.geometry.controllerOffset +
        platformSkinM -
        center.y;
    this.body.setNextKinematicTranslation({
      x: center.x + movement.x,
      y: center.y + movement.y,
      z: center.z + movement.z,
    });
    if (
      this.verticalSpeed <= 0 &&
      (platform || landed || this.controller.computedGrounded())
    )
      this.verticalSpeed = 0;
    let wallSlam: WallSlam | null = null;
    if (
      Math.hypot(this.impulse.x, this.impulse.z) >=
      tuning.enemies.wallSlamMinSpeed
    ) {
      for (let i = 0; i < this.controller.numComputedCollisions(); i++) {
        const hit = this.controller.computedCollision(i);
        if (!hit) continue;
        wallSlam = wallSlamContact(
          this.impulse,
          hit.collider,
          hit.witness1,
          hit.normal1,
          this.impulseSource,
          tuning.enemies,
        );
        if (wallSlam) break;
      }
    }
    const damping = Math.exp(-this.geometry.knockbackDamping * dt);
    this.impulse.x *= damping;
    this.impulse.z *= damping;
    return {
      position: {
        x: center.x + movement.x,
        y: center.y + movement.y - this.geometry.height / 2,
        z: center.z + movement.z,
      },
      distance: Math.hypot(movement.x, movement.z),
      wallSlam,
    };
  }

  dispose(): void {
    this.deps.world.removeCharacterController(this.controller);
    this.deps.world.removeRigidBody(this.body);
  }
}
