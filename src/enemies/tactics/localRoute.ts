import {
  Capsule,
  QueryFilterFlags,
  Ray,
  type World,
} from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import { CollisionGroup, interactionGroups } from '../../physics';
import type { Enemy } from '../types';

const upright = { x: 0, y: 0, z: 0, w: 1 };
const groups = interactionGroups(CollisionGroup.Enemy, CollisionGroup.World);

/** Sceny bez grafu areny. Sprawdza kapsułą obie części obejścia, łącznie z niskimi meblami. */
export class LocalRoute {
  private readonly center = { x: 0, y: 0, z: 0 };
  private readonly delta = { x: 0, y: 0, z: 0 };
  private readonly floor = new Ray(this.center, { x: 0, y: -1, z: 0 });
  private readonly via = { x: 0, y: 0, z: 0 };
  private readonly capsule;
  private readonly lift;
  private retryS = 0;
  private detour = false;
  private blocked = false;

  constructor(
    private readonly world: World,
    enemy: Enemy,
    private readonly t: Tuning['enemies'],
  ) {
    const b = enemy.definition.body!;
    const radius = (b.moveRadius ?? b.radius) + b.controllerOffset;
    this.lift = b.height / 2 + b.controllerOffset;
    this.capsule = new Capsule(b.height / 2 - radius, radius);
  }

  reset(): void {
    this.retryS = 0;
  }

  private stands(p: Vec3): boolean {
    Object.assign(this.center, p);
    this.center.y += this.t.stepHeight;
    return !!this.world.castRay(
      this.floor,
      this.t.stepHeight + this.t.coverGroundProbeM,
      false,
      QueryFilterFlags.EXCLUDE_SENSORS,
      groups,
    );
  }

  private clear(a: Vec3, b: Vec3): boolean {
    Object.assign(this.center, a);
    this.center.y += this.lift;
    this.delta.x = b.x - a.x;
    this.delta.z = b.z - a.z;
    return !this.world.castShape(
      this.center,
      upright,
      this.delta,
      this.capsule,
      0,
      1,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      groups,
    );
  }

  next(from: Vec3, goal: Vec3, dt: number): Vec3 | undefined {
    this.retryS -= dt;
    if (
      this.detour &&
      Math.hypot(this.via.x - from.x, this.via.z - from.z) <
        this.t.tacticArrivalM
    )
      this.reset();
    if (this.retryS > 0)
      return this.blocked ? undefined : this.detour ? this.via : goal;
    this.retryS = this.t.coverCheckS;
    this.detour = false;
    this.blocked = !this.stands(goal);
    if (this.blocked) return;
    if (this.clear(from, goal)) return goal;
    const dx = goal.x - from.x,
      dz = goal.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    const q = this.via;
    q.y = from.y;
    // Ostatni odcinek równolegle do lica osłony.
    q.x = from.x;
    q.z = goal.z;
    if (this.stands(q) && this.clear(from, q) && this.clear(q, goal)) {
      this.detour = true;
      return q;
    }
    for (let i = 1; i <= this.t.coverSamples; i++) {
      const offset =
        (i % 2 ? 1 : -1) * Math.ceil(i / 2) * this.t.cover.map.peekStepM;
      q.x = from.x + dx / 2 + (offset * dz) / length;
      q.z = from.z + dz / 2 - (offset * dx) / length;
      if (this.stands(q) && this.clear(from, q) && this.clear(q, goal)) {
        this.detour = true;
        return q;
      }
    }
    this.blocked = true;
    return;
  }
}
