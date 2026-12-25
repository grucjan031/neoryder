import { RigidBodyDesc } from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { movingShape, yawRotation } from './bulletBlockers';
import type { SetPieceDefinition } from './dressingSchema';

export type ShuttleDefinition = Extract<
  SetPieceDefinition,
  { kind: 'shuttle' }
>;

/** Położenie na szynie (0 = `position`, 1 = `to`) w chwili `timeS`: odcinki z łagodnym ruszaniem i postoje między nimi. */
export function shuttleProgress(def: ShuttleDefinition, timeS: number): number {
  const legs = def.stops ?? 1;
  const cycle = (timeS / def.periodS + (def.phase ?? 0)) % 1;
  const back = cycle >= 0.5;
  const along = (back ? cycle - 0.5 : cycle) * 2 * legs;
  const leg = Math.min(legs - 1, Math.floor(along));
  const moving = Math.max(0.01, 1 - (def.holdShare ?? 0.3));
  const t = Math.min(1, (along - leg) / moving);
  const done = (leg + t * t * (3 - 2 * t)) / legs;
  return back ? 1 - done : done;
}

export function shuttlePosition(def: ShuttleDefinition, timeS: number): Vec3 {
  const k = shuttleProgress(def, timeS);
  const { position: a, to: b } = def;
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    z: a.z + (b.z - a.z) * k,
  };
}

/** Ruchome bryły pocisków elementów `shuttle`; ciała przechodzą, bo szyna wisi nad głowami albo za barierką. */
export class ShuttleBlockers {
  private readonly bodies: { def: ShuttleDefinition; body: RigidBody }[] = [];
  private timeS = 0;

  constructor(world: World, pieces: readonly SetPieceDefinition[] = []) {
    for (const def of pieces) {
      if (def.kind !== 'shuttle' || def.blocksBullets === false) continue;
      const shape = movingShape(def.model, def.scale);
      if (!shape) continue;
      const p = shuttlePosition(def, 0);
      const body = world.createRigidBody(
        RigidBodyDesc.kinematicPositionBased()
          .setTranslation(p.x, p.y, p.z)
          .setRotation(yawRotation(def.yaw)),
      );
      world.createCollider(shape, body);
      this.bodies.push({ def, body });
    }
  }

  step(dt: number): void {
    if (dt <= 0) return;
    this.timeS += dt;
    for (const { def, body } of this.bodies)
      body.setNextKinematicTranslation(shuttlePosition(def, this.timeS));
  }
}
