import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { Enemy } from './types';

const RESTING = new Set(['idle', 'chase', 'reposition', 'cooldown']);

export interface StrandedDeps {
  /** Czy gracz nie zobaczy zniknięcia z tego punktu. */
  hidden(point: Vec3): boolean;
  /** Nowe miejsce poza wzrokiem gracza, z którego da się do niego dojść. */
  place(): Vec3 | null;
}

/**
 * Siatka bezpieczeństwa pokoju runu: wróg, który mimo trasy do gracza przez `afterS` nie ruszył się
 * z miejsca, wchodzi od nowa z ukrytego punktu spawnu. Bez niej jeden wróg zaklinowany w meblach
 * blokuje koniec fali. Przyczyny postojów usuwa nawigacja (docs/systems/enemies.md, „Postoje”).
 */
export class StrandedWatch {
  private readonly marks = new Map<EntityId, { at: Vec3; restS: number }>();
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
        !enemy.moveTo ||
        !enemy.routeToPlayer ||
        enemy.definition.kind === 'boss'
      )
        return;
      alive.add(enemy.id);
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
  }
}
