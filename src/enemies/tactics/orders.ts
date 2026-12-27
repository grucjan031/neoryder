import type { Vec3 } from '../../core/math';
import type { Enemy } from '../types';
import type { CampMemory } from './camp';
import type { LocalRoute } from './localRoute';

export class Orders {
  eligible = false;
  lastFlank = false;
  side = 0;
  travelS = 0;
  readonly goal: Vec3 = { x: 0, y: 0, z: 0 };
  moving = false;
  local?: LocalRoute;
  medic?: Enemy;
  originalGoal?: Vec3;
  originalFinal?: boolean;
  moraleS = 0;
  /** Po odwrocie wróg przez ten czas nie ulega kolejnej panice. */
  steadyS = 0;
  fled = false;
  retreat?: Vec3;
  rushing = false;
  visible = false;
  constructor(
    readonly enemy: Enemy,
    readonly camp: CampMemory,
  ) {}

  stop(): void {
    this.enemy.current.role = undefined;
    this.travelS = 0;
    this.side = 0;
  }
}
