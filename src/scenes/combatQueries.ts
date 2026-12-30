import { observerPose } from '../enemies/perception';
import type { EnemyManager } from '../enemies/manager';
import type { World } from '@dimforge/rapier3d-compat';
import { Euler, Quaternion } from 'three';
import { struckHurtbox, type Hurtboxes } from '../combat/damage';
import { queryBladeArc, queryBladeSpin } from '../combat/melee/bladeQueries';
import type { HitShape } from '../combat/melee/bladeSchema';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import {
  CollisionGroup,
  interactionGroups,
  shotObstacles,
  type initPhysics,
} from '../physics';
import type { PlayerController } from '../player/playerController';

export class CombatQueries {
  private readonly tmpEuler = new Euler(0, 0, 0, 'YXZ');
  private readonly tmpQuat = new Quaternion();

  constructor(
    private readonly rapier: Awaited<ReturnType<typeof initPhysics>>,
    private readonly world: World,
    private readonly hurtboxes: Hurtboxes,
    private readonly player: PlayerController,
    private readonly tuning: Tuning,
  ) {}

  seenBy(
    enemies: EnemyManager,
    rangeM: number,
    halfAngleDeg: number,
    hidden: boolean,
  ): boolean {
    const { origin } = this.aim();
    const cos = Math.cos((halfAngleDeg * Math.PI) / 180);
    let seen = false;
    enemies.forEach((enemy) => {
      const { current, definition, perception } = enemy;
      if (seen || enemy.removed || current.state === 'dead') return;
      if (!hidden && perception) {
        seen = perception.sees(
          observerPose(enemy),
          this.player.getState().position,
        );
        return;
      }
      const { position, yaw } = current;
      const dx = origin.x - position.x,
        dz = origin.z - position.z;
      const flat = Math.hypot(dx, dz);
      if (flat > rangeM || Math.sin(yaw) * dx + Math.cos(yaw) * dz < flat * cos)
        return;
      const body = definition.body;
      const eyeY =
        position.y + (body ? body.centerY + body.height / 2 - body.radius : 0);
      const dy = origin.y - eyeY;
      const d = Math.hypot(flat, dy);
      if (d > rangeM) return;
      seen =
        d === 0 ||
        this.castWall(
          { x: position.x, y: eyeY, z: position.z },
          { x: dx / d, y: dy / d, z: dz / d },
          d,
        ) === null;
    });
    return seen;
  }

  castBeam(origin: Vec3, dir: Vec3, rangeM: number) {
    const ray = new this.rapier.Ray(origin, dir);
    const hit = this.world.castRayAndGetNormal(
      ray,
      rangeM,
      true,
      undefined,
      interactionGroups(
        CollisionGroup.PlayerProjectile,
        CollisionGroup.Enemy | shotObstacles,
      ),
      undefined,
      undefined,
      (collider) => {
        const box = this.hurtboxes.get(collider.handle);
        return box
          ? box.entity !== this.player.id
          : !collider.isSensor() &&
              ((collider.collisionGroups() >>> 16) & shotObstacles) !== 0;
      },
    );
    const distance = hit?.timeOfImpact ?? rangeM;
    const box = hit && struckHurtbox(this.world, this.hurtboxes, ray, hit);
    return {
      target: box?.entity ?? null,
      ...(box?.headshot ? { headshot: true } : {}),
      distance,
      point: {
        x: origin.x + dir.x * distance,
        y: origin.y + dir.y * distance,
        z: origin.z + dir.z * distance,
      },
    };
  }

  aim(): { origin: Vec3; dir: Vec3 } {
    const s = this.player.getState();
    const t = this.tuning.player;
    const cosP = Math.cos(s.pitch);
    return {
      origin: {
        x: s.position.x,
        y: s.position.y + s.height / 2 - (t.capsuleHeight - t.eyeHeight),
        z: s.position.z,
      },
      dir: {
        x: -Math.sin(s.yaw) * cosP,
        y: Math.sin(s.pitch),
        z: -Math.cos(s.yaw) * cosP,
      },
    };
  }

  queryArc(reach: number, width: number, shape: HitShape = 'arc') {
    const { origin, dir } = this.aim();
    if (shape === 'spin')
      return queryBladeSpin(this.world, this.hurtboxes, origin, reach);
    const s = this.player.getState();
    this.tmpEuler.set(s.pitch, s.yaw, 0, 'YXZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    return queryBladeArc(
      this.world,
      this.hurtboxes,
      {
        x: origin.x + dir.x * reach * 0.5,
        y: origin.y + dir.y * reach * 0.5,
        z: origin.z + dir.z * reach * 0.5,
      },
      {
        x: this.tmpQuat.x,
        y: this.tmpQuat.y,
        z: this.tmpQuat.z,
        w: this.tmpQuat.w,
      },
      reach,
      width,
    );
  }

  castDebrisWall(
    origin: Vec3,
    dir: Vec3,
    max: number,
  ): { distance: number; normal: Vec3 } | null {
    const hit = this.world.castRayAndGetNormal(
      new this.rapier.Ray(origin, dir),
      max,
      false,
      undefined,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return hit
      ? {
          distance: hit.timeOfImpact,
          normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
        }
      : null;
  }

  castWall(
    origin: Vec3,
    dir: Vec3,
    max: number,
    ignoreCollider?: number,
  ): number | null {
    const hit = this.world.castRay(
      new this.rapier.Ray(origin, dir),
      max,
      true,
      undefined,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      undefined,
      undefined,
      ignoreCollider === undefined
        ? undefined
        : (collider) => collider.handle !== ignoreCollider,
    );
    return hit ? hit.timeOfImpact : null;
  }
}
