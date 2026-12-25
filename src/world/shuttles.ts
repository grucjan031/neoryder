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

export type SpinnerDefinition = Extract<
  SetPieceDefinition,
  { kind: 'spinner' }
>;

/** Kąt obrotu elementu `spinner` w chwili `timeS`. */
export function spinnerAngle(def: SpinnerDefinition, timeS: number): number {
  const phase = (timeS / def.periodS) * Math.PI * 2;
  return def.swingRad ? def.swingRad * Math.sin(phase) : phase;
}

/** Obrót modelu w chwili `timeS`: najpierw oś lokalna, potem `yaw` całego elementu. */
export function spinnerRotation(def: SpinnerDefinition, timeS: number) {
  const half = spinnerAngle(def, timeS) / 2;
  const s = Math.sin(half),
    w = Math.cos(half);
  const { y, w: c } = yawRotation(def.yaw);
  const ax = def.axis === 'x' ? s : 0,
    ay = def.axis === 'y' ? s : 0,
    az = def.axis === 'z' ? s : 0;
  return {
    x: c * ax + y * az,
    y: c * ay + y * w,
    z: c * az - y * ax,
    w: c * w - y * ay,
  };
}

/**
 * Ruchome bryły pocisków elementów `shuttle` i `spinner` z `blockerTurns`; ciała przechodzą, bo szyna
 * wisi nad głowami albo za barierką.
 */
export class ShuttleBlockers {
  private readonly bodies: { def: ShuttleDefinition; body: RigidBody }[] = [];
  private readonly turning: { def: SpinnerDefinition; body: RigidBody }[] = [];
  private timeS = 0;

  constructor(world: World, pieces: readonly SetPieceDefinition[] = []) {
    for (const def of pieces) {
      if (def.kind === 'spinner' && def.blocksBullets && def.blockerTurns) {
        const shape = movingShape(def.model, def.scale);
        if (!shape) continue;
        const body = world.createRigidBody(
          RigidBodyDesc.kinematicPositionBased()
            .setTranslation(def.position.x, def.position.y, def.position.z)
            .setRotation(spinnerRotation(def, 0)),
        );
        world.createCollider(shape, body);
        this.turning.push({ def, body });
        continue;
      }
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
    for (const { def, body } of this.turning)
      body.setNextKinematicRotation(spinnerRotation(def, this.timeS));
  }
}
