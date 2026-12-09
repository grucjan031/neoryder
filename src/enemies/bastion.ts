import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { CollisionGroup, interactionGroups } from '../physics';
import type { EnemyDefinition } from './enemySchema';
import type { AllyView } from './types';

export type BarrierParams = NonNullable<EnemyDefinition['barrier']>;

/** Pozycja i obrót wroga w konwencji Strzelca: przód = (sin yaw, cos yaw), prawo = (cos yaw, -sin yaw). */
export interface BastionPose {
  position: Vec3;
  yaw: number;
}

/** Punkt w układzie wroga (x w prawo, y w górę, z do przodu) przeliczony na świat. */
export function toWorld(pose: BastionPose, local: Vec3): Vec3 {
  const { position: p, yaw } = pose;
  return {
    x: p.x + Math.cos(yaw) * local.x + Math.sin(yaw) * local.z,
    y: p.y + local.y,
    z: p.z - Math.sin(yaw) * local.x + Math.cos(yaw) * local.z,
  };
}

/** Środek łuku bariery (poziomo) w świecie. */
export function barrierCenter(pose: BastionPose, standoffM: number): Vec3 {
  return toWorld(pose, { x: 0, y: 0, z: standoffM });
}

/** Czy `point` leży w wycinku `frontDeg` przed wrogiem (kąt od osi przodu ≤ połowa wycinka). */
export function inFront(
  pose: BastionPose,
  point: Vec3,
  frontDeg: number,
): boolean {
  const dx = point.x - pose.position.x;
  const dz = point.z - pose.position.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return true;
  const cos = (dx * Math.sin(pose.yaw) + dz * Math.cos(pose.yaw)) / length;
  return cos >= Math.cos((frontDeg * Math.PI) / 360) - 1e-9;
}

/** Punkt emitera w świecie. */
export function emitterPoint(pose: BastionPose, p: BarrierParams): Vec3 {
  return toWorld(pose, p.emitter);
}

/** Czy trafienie w `point` wpada w kulę emitera (promień z danych). */
export function hitsEmitter(
  pose: BastionPose,
  p: BarrierParams,
  point: Vec3,
): boolean {
  const e = emitterPoint(pose, p);
  return (
    Math.hypot(point.x - e.x, point.y - e.y, point.z - e.z) <= p.emitter.radiusM
  );
}

/** Czy ten sojusznik jest strzelcem, którego Bastion ma osłaniać (nie bossem, nie sobą, nie innym Bastionem). */
export function isGuardable(ally: AllyView, selfId: number, selfDef: string) {
  return (
    ally.id !== selfId &&
    !ally.boss &&
    ally.defId !== selfDef &&
    (ally.kind === 'gunner' || ally.kind === 'sniper')
  );
}

/**
 * Pozycja strażnicza: `guardM` przed najbliższym strzelcem w zasięgu `rangeM`, na linii strzelec–gracz,
 * czyli między graczem a strzelcem. Null, gdy nie ma kogo osłaniać.
 */
export function guardGoal(
  self: BastionPose,
  selfId: number,
  selfDef: string,
  allies: readonly AllyView[],
  player: Vec3,
  p: BarrierParams,
): Vec3 | null {
  let best: AllyView | null = null;
  let bestD = Infinity;
  for (const ally of allies) {
    if (!isGuardable(ally, selfId, selfDef)) continue;
    const d = Math.hypot(
      ally.position.x - self.position.x,
      ally.position.z - self.position.z,
    );
    if (d <= p.allyRangeM && d < bestD) {
      best = ally;
      bestD = d;
    }
  }
  if (!best) return null;
  const dx = player.x - best.position.x;
  const dz = player.z - best.position.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return null;
  return {
    x: best.position.x + (dx / length) * p.guardAllyM,
    y: self.position.y,
    z: best.position.z + (dz / length) * p.guardAllyM,
  };
}

const groups = interactionGroups(
  CollisionGroup.BulletBlocker,
  CollisionGroup.PlayerProjectile,
);

/**
 * Bariera Bastionu (B-Z20). Łuk z `segments` prostopadłościanów na kinematycznym ciele (nie czujnik),
 * w grupie `BulletBlocker`, widziany tylko przez pociski gracza: wrogie strzały i LOS wrogów go ignorują.
 * Kierunkowość: ciało jest włączone tylko, gdy gracz leży w wycinku `frontDeg` przed wrogiem (z boku i od
 * tyłu pociski przechodzą). Emiter ma własne HP; zniszczony wyłącza barierę na `downS`.
 */
export class Bastion {
  private readonly body: RigidBody;
  private emitterHp: number;
  private downLeftS = 0;
  private blocking = false;
  private disposed = false;
  /** Rozbłyski w punktach trafień pocisków gracza w barierę (tylko wygląd). */
  readonly hits: { at: Vec3; ageS: number }[] = [];

  constructor(
    private readonly world: World,
    readonly params: BarrierParams,
  ) {
    this.emitterHp = params.emitter.hp;
    this.body = world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased().setEnabled(false),
    );
    const n = params.segments;
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const x = (u * params.widthM) / 2;
      const z = params.standoffM - params.sagM * u * u;
      const slope = ((-2 * params.sagM * u) / params.widthM) * 2;
      const angle = -Math.atan(slope);
      const half = (params.widthM / n / 2) * 1.12 * Math.sqrt(1 + slope ** 2);
      world.createCollider(
        ColliderDesc.cuboid(half, params.heightM / 2, params.thicknessM / 2)
          .setTranslation(x, params.heightM / 2, z)
          .setRotation({
            x: 0,
            y: Math.sin(angle / 2),
            z: 0,
            w: Math.cos(angle / 2),
          })
          .setCollisionGroups(groups),
        this.body,
      );
    }
  }

  /** Bariera stoi (emiter cały), niezależnie od tego, czy gracz stoi z przodu. */
  get up(): boolean {
    return this.downLeftS <= 0 && !this.disposed;
  }

  /** Bariera aktualnie zatrzymuje pociski gracza. */
  get active(): boolean {
    return this.blocking;
  }

  get downS(): number {
    return this.downLeftS;
  }

  /** Zdrowie emitera 0..1. */
  get emitterHealth(): number {
    return Math.max(0, this.emitterHp / this.params.emitter.hp);
  }

  /**
   * Trafienie `amount` w `point`: jeśli wpada w kulę emitera, odejmuje HP emitera. Zwraca true, gdy
   * to trafienie zniszczyło emiter (bariera znika na `downS`).
   */
  hit(pose: BastionPose, point: Vec3, amount: number): boolean {
    if (!this.up || !hitsEmitter(pose, this.params, point)) return false;
    this.emitterHp -= amount;
    if (this.emitterHp > 0) return false;
    this.emitterHp = 0;
    this.downLeftS = this.params.downS;
    return true;
  }

  /**
   * Zapamiętuje trafienie pocisku gracza w świat w punkcie `point`, jeśli leży na łuku bariery
   * (do 0,5 m od łuku, w jego szerokości i wysokości). Zwraca true, gdy to trafienie w barierę.
   */
  flash(pose: BastionPose, point: Vec3): boolean {
    if (!this.blocking) return false;
    const p = this.params;
    const dx = point.x - pose.position.x;
    const dz = point.z - pose.position.z;
    const x = Math.cos(pose.yaw) * dx - Math.sin(pose.yaw) * dz;
    const z = Math.sin(pose.yaw) * dx + Math.cos(pose.yaw) * dz;
    const u = (2 * x) / p.widthM;
    if (Math.abs(u) > 1.1) return false;
    const arc = p.standoffM - p.sagM * u * u;
    const y = point.y - pose.position.y;
    if (Math.abs(z - arc) > 0.5 || y < -0.2 || y > p.heightM + 0.3)
      return false;
    if (this.hits.length >= 6) this.hits.shift();
    this.hits.push({ at: { ...point }, ageS: 0 });
    return true;
  }

  /** Pozycjonuje łuk i włącza go, gdy stoi i gracz jest z przodu. */
  step(dt: number, pose: BastionPose, player: Vec3 | null): void {
    if (this.disposed) return;
    for (const h of this.hits) h.ageS += dt;
    while (this.hits.length > 0 && this.hits[0]!.ageS > 0.6) this.hits.shift();
    if (this.downLeftS > 0) {
      this.downLeftS = Math.max(0, this.downLeftS - dt);
      if (this.downLeftS === 0) this.emitterHp = this.params.emitter.hp;
    }
    const want =
      this.up && player !== null && inFront(pose, player, this.params.frontDeg);
    if (want) {
      const q = {
        x: 0,
        y: Math.sin(pose.yaw / 2),
        z: 0,
        w: Math.cos(pose.yaw / 2),
      };
      this.body.setTranslation(pose.position, true);
      this.body.setRotation(q, true);
      this.body.setNextKinematicTranslation(pose.position);
      this.body.setNextKinematicRotation(q);
    }
    if (want !== this.blocking) {
      this.blocking = want;
      this.body.setEnabled(want);
    }
  }

  /** Zdejmuje barierę (śmierć wroga). */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.blocking = false;
    this.world.removeRigidBody(this.body);
  }
}
