import { QueryFilterFlags } from '@dimforge/rapier3d-compat';
import type { World } from '@dimforge/rapier3d-compat';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { CollisionGroup, interactionGroups } from '../physics';
import type { Enemy } from './types';

/** Tyle promienia sylwetki może wejść w bryłę, zanim uznamy, że wróg w niej tkwi. */
const BURIED_FRACTION = 0.5;

/** Czy środek sylwetki wroga (albo jej półkul) leży w nieruchomej bryle świata. */
export function buriedInWorld(world: World, enemy: Enemy): boolean {
  const { body, drone } = enemy.definition;
  const { position } = enemy.current;
  const radius = drone?.radiusM ?? body?.moveRadius ?? body?.radius;
  if (radius === undefined) return false;
  const heights =
    body && !drone
      ? [radius, body.height / 2, Math.max(radius, body.height - radius)]
      : [0];
  return heights.some((y) => {
    const point = { ...position, y: position.y + y };
    const hit = world.projectPoint(
      point,
      true,
      QueryFilterFlags.ONLY_FIXED | QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    if (!hit) return false;
    const { x, y: hy, z } = hit.point;
    return (
      hit.isInside ||
      Math.hypot(point.x - x, point.y - hy, point.z - z) <
        radius * BURIED_FRACTION
    );
  });
}

const RESTING = new Set(['idle', 'chase', 'reposition', 'cooldown']);

export interface StrandedDeps {
  /** Czy gracz nie zobaczy zniknięcia z tego punktu. */
  hidden(point: Vec3): boolean;
  /** Nowe miejsce poza wzrokiem gracza, z którego da się do niego dojść. */
  place(): Vec3 | null;
  /** Czy wróg tkwi w bryle (`buriedInWorld`). */
  buried?(enemy: Enemy): boolean;
  /** Poniżej tej wysokości nie ma już mapy: wróg wypadł z pokoju. */
  bottomY?: number;
}

/**
 * Siatka bezpieczeństwa pokoju runu: wróg, który mimo trasy do gracza przez `afterS` nie ruszył się
 * z miejsca, wchodzi od nowa z ukrytego punktu spawnu. Bez niej jeden wróg zaklinowany w meblach
 * blokuje koniec fali. Wróg tkwiący w bryle przez `buriedS` wchodzi od nowa także na oczach gracza:
 * nie da się go trafić, a sam nie wyjdzie. Przyczyny postojów usuwa nawigacja (docs/systems/enemies.md, „Postoje”).
 */
export class StrandedWatch {
  private readonly marks = new Map<EntityId, { at: Vec3; restS: number }>();
  private readonly buriedS = new Map<EntityId, number>();
  private checkS = 0;
  /** Ile razy przestawiono wroga (debug, testy). */
  moved = 0;

  constructor(
    private readonly t: Tuning['enemies']['stranded'],
    private readonly deps: StrandedDeps,
  ) {}

  step(
    dt: number,
    enemies: { forEach(cb: (enemy: Enemy) => void): void },
  ): void {
    this.checkS += dt;
    if (this.checkS < this.t.checkS) return;
    const elapsed = this.checkS;
    this.checkS = 0;
    const alive = new Set<EntityId>();
    enemies.forEach((enemy) => {
      const { position, state } = enemy.current;
      if (
        enemy.removed ||
        state === 'dead' ||
        !enemy.moveTo ||
        enemy.definition.stationary ||
        enemy.definition.kind === 'boss'
      )
        return;
      alive.add(enemy.id);
      if (
        this.rescueFallen(enemy) ||
        this.rescueBuried(enemy, elapsed) ||
        !enemy.routeToPlayer
      )
        return;
      const mark = this.marks.get(enemy.id);
      if (
        !mark ||
        !RESTING.has(state) ||
        enemy.current.controlled ||
        Math.hypot(position.x - mark.at.x, position.z - mark.at.z) >
          this.t.radiusM ||
        // Zaklinowany dron podskakuje między pułapami trasy; to nie jest droga.
        Math.abs(position.y - mark.at.y) > this.t.climbM
      ) {
        this.marks.set(enemy.id, { at: { ...position }, restS: 0 });
        return;
      }
      mark.restS += elapsed;
      if (mark.restS < this.t.afterS || !this.deps.hidden(position)) return;
      const to = this.deps.place();
      if (!to || !this.deps.hidden(to)) return;
      enemy.moveTo(to);
      this.marks.delete(enemy.id);
      this.moved++;
    });
    for (const id of this.marks.keys())
      if (!alive.has(id)) this.marks.delete(id);
    for (const id of this.buriedS.keys())
      if (!alive.has(id)) this.buriedS.delete(id);
  }

  /** Wróg pod mapą spada bez końca i nie da się go zabić, więc fala nigdy się nie kończy. */
  private rescueFallen(enemy: Enemy): boolean {
    const { bottomY } = this.deps;
    if (bottomY === undefined || enemy.current.position.y >= bottomY)
      return false;
    const to = this.deps.place();
    if (!to) return false;
    enemy.moveTo!(to);
    this.marks.delete(enemy.id);
    this.buriedS.delete(enemy.id);
    this.moved++;
    return true;
  }

  private rescueBuried(enemy: Enemy, elapsedS: number): boolean {
    const { move, controlled } = enemy.current;
    if (move || controlled || !this.deps.buried?.(enemy)) {
      this.buriedS.delete(enemy.id);
      return false;
    }
    const seconds = (this.buriedS.get(enemy.id) ?? 0) + elapsedS;
    this.buriedS.set(enemy.id, seconds);
    if (seconds < this.t.buriedS) return false;
    const to = this.deps.place();
    if (!to) return false;
    enemy.moveTo!(to);
    this.buriedS.delete(enemy.id);
    this.marks.delete(enemy.id);
    this.moved++;
    return true;
  }
}
