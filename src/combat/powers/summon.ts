import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import type { PowerWorld } from './powerWorld';

export type SummonState =
  'enter' | 'run' | 'windup' | 'leap' | 'strike' | 'recover' | 'exit';

/**
 * Istota przywołana przez moc: bez kolizji i bez zdrowia, więc nie blokuje gracza i nie ginie.
 * Chodzi po siatce nawigacji pokoju; `previous` służy interpolacji obrazu.
 */
export class Summon {
  /** Stopy. */
  readonly position: Vec3;
  readonly previous: Vec3;
  previousYaw: number;
  state: SummonState = 'enter';
  stateS = 0;
  target: EntityId | null = null;
  retargetS = 0;
  /** Prędkość z ostatniego kroku (animacja biegu). */
  speed = 0;
  cooldownS = 0;
  /** Skok lub szarża: start i cel. */
  readonly from: Vec3 = { x: 0, y: 0, z: 0 };
  readonly to: Vec3 = { x: 0, y: 0, z: 0 };
  private stuckS = 0;
  private readonly anchor: Vec3;

  constructor(
    readonly index: number,
    position: Vec3,
    public yaw: number,
  ) {
    this.position = { ...position };
    this.previous = { ...position };
    this.anchor = { ...position };
    this.previousYaw = yaw;
  }

  capture(): void {
    Object.assign(this.previous, this.position);
    this.previousYaw = this.yaw;
    this.speed = 0;
  }

  enter(state: SummonState): void {
    this.state = state;
    this.stateS = 0;
  }

  turn(yaw: number, dt: number, rate: number): void {
    const delta = Math.atan2(
      Math.sin(yaw - this.yaw),
      Math.cos(yaw - this.yaw),
    );
    this.yaw += Math.max(-rate * dt, Math.min(rate * dt, delta));
  }

  /** Bieg ku punktowi; `false`, gdy istota utknęła i trzeba ją przenieść szczeliną. */
  run(
    goal: Vec3,
    speed: number,
    dt: number,
    world: PowerWorld,
    tuning: Tuning,
  ): boolean {
    const t = tuning.powers;
    let waypoint = world.next(this.position, goal) ?? goal;
    if (flat(this.position, waypoint) < 0.05) waypoint = goal;
    const dx = waypoint.x - this.position.x;
    const dz = waypoint.z - this.position.z;
    const reach = Math.hypot(dx, dz);
    if (reach > 1e-3) {
      const length = Math.min(reach, speed * dt);
      const heading = Math.atan2(dx, dz);
      for (const offset of AVOID) {
        const angle = heading + (this.index % 2 ? -offset : offset);
        const next = {
          x: this.position.x + Math.sin(angle) * length,
          y: this.position.y,
          z: this.position.z + Math.cos(angle) * length,
        };
        if (!this.place(next, world, t)) continue;
        this.speed = length / dt;
        this.turn(angle, dt, t.summonTurnRadS);
        break;
      }
    }
    this.fall(dt, world, tuning);
    this.stuckS += dt;
    if (flat(this.position, this.anchor) > t.summonStuckM) {
      this.stuckS = 0;
      Object.assign(this.anchor, this.position);
    }
    return reach <= 0.3 || this.stuckS < t.summonStuckS;
  }

  private place(next: Vec3, world: PowerWorld, t: Tuning['powers']): boolean {
    const chest = { ...this.position, y: this.position.y + t.summonChestM };
    if (!world.clear(chest, { ...next, y: next.y + t.summonChestM }))
      return false;
    const top = { ...next, y: next.y + t.summonStepM };
    const ground = world.ground(top, t.summonStepM + t.summonDropM);
    if (ground === null) return false;
    Object.assign(this.position, next);
    if (ground > this.position.y) this.position.y = ground;
    return true;
  }

  /** Opada na podłogę po skoku do drona albo z krawędzi. */
  fall(dt: number, world: PowerWorld, tuning: Tuning): void {
    const t = tuning.powers;
    const top = { ...this.position, y: this.position.y + t.summonStepM };
    const ground = world.ground(top, t.summonStepM + t.summonDropM);
    if (ground === null) return;
    this.position.y = Math.max(ground, this.position.y - t.summonFallMps * dt);
  }

  moveTo(position: Vec3): void {
    Object.assign(this.position, position);
    Object.assign(this.anchor, position);
    this.stuckS = 0;
  }

  /** Przeniesienie szczeliną: bez smugi między starym a nowym miejscem. */
  warp(position: Vec3): void {
    this.moveTo(position);
    Object.assign(this.previous, position);
  }
}

const AVOID = [0, Math.PI / 5, -Math.PI / 5, Math.PI / 2.4, -Math.PI / 2.4];

export function flat(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

const RING = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI];

/**
 * Wolne miejsce na podłodze obok gracza, w kierunku `yaw` od niego; bez miejsca zwraca stopy
 * gracza. Miejsce musi być widoczne z ciała gracza, więc istota nie wyjdzie za ścianą.
 */
export function spotNear(
  world: PowerWorld,
  tuning: Tuning,
  yaw: number,
  distanceM: number,
): Vec3 {
  const t = tuning.powers;
  const body = world.body();
  const feet = {
    ...body.position,
    y: body.position.y - body.height / 2,
  };
  for (const reach of [distanceM, distanceM * 0.6])
    for (const offset of RING) {
      const angle = yaw + offset;
      const point = {
        x: feet.x + Math.sin(angle) * reach,
        y: feet.y + t.summonStepM,
        z: feet.z + Math.cos(angle) * reach,
      };
      const ground = world.ground(point, t.summonStepM + 1.5);
      if (ground === null || !world.clear(body.position, point)) continue;
      return { ...point, y: ground };
    }
  const ground = world.ground(body.position, t.summonDropM);
  return { ...feet, y: ground ?? feet.y };
}
