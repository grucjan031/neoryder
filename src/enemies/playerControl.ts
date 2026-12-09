import type { DamageSystem } from '../combat/damage';
import type { EntityId, EventBus } from '../core/events';

/** `net`: unieruchomienie (ruch 0), przecinane ciosem wręcz; `slow`: krótkie spowolnienie (np. fala Miażdżyciela). */
export type ControlKind = 'net' | 'slow';

interface Entry {
  kind: ControlKind;
  remainingS: number;
  source: EntityId | null;
}

const sourceOf = (kind: ControlKind): string => `enemyControl:${kind}`;

/**
 * Kontrola gracza przez wrogów (B-Z19): sieć Łapacza i spowolnienie fali. Działa wyłącznie przez
 * modyfikator `moveSpeed` w `Stats` gracza (bez nowego API w `src/player/`): `mult` 0 zatrzymuje chód,
 * strzelanie i cięcie zostają. Liczy czas niezależnie od wroga, który efekt nałożył (ginie z nim sieć
 * tylko przez wygaśnięcie albo cios wręcz). Cios wręcz gracza (`melee_swing`) przecina sieć od razu.
 */
export class PlayerControl {
  private readonly active = new Map<EntityId, Map<ControlKind, Entry>>();
  private readonly off: (() => void)[];

  constructor(
    bus: EventBus,
    private readonly damage: DamageSystem,
  ) {
    this.off = [
      bus.on('melee_swing', ({ attacker }) => {
        this.cut(attacker, 'net');
      }),
      bus.on('player_died', ({ id }) => this.clearTarget(id)),
      bus.on('entity_despawned', ({ id }) => this.clearTarget(id)),
    ];
  }

  /** Nakłada efekt (odnawia, jeśli trwa). Zwraca false, gdy cel nie ma `Stats`. */
  apply(
    target: EntityId,
    kind: ControlKind,
    scale: number,
    durationS: number,
    source: EntityId | null,
  ): boolean {
    const stats = this.damage.stats(target);
    if (!stats || !(durationS > 0)) return false;
    stats.removeBySource(sourceOf(kind));
    stats.add({
      stat: 'moveSpeed',
      type: 'mult',
      value: scale,
      source: sourceOf(kind),
    });
    let map = this.active.get(target);
    if (!map) {
      map = new Map();
      this.active.set(target, map);
    }
    const current = map.get(kind);
    map.set(kind, {
      kind,
      remainingS: Math.max(durationS, current?.remainingS ?? 0),
      source,
    });
    return true;
  }

  has(target: EntityId, kind: ControlKind): boolean {
    return this.active.get(target)?.has(kind) ?? false;
  }

  remaining(target: EntityId, kind: ControlKind): number {
    return this.active.get(target)?.get(kind)?.remainingS ?? 0;
  }

  /** Zdejmuje efekt przed czasem (cios przecinający sieć). Zwraca true, gdy coś zdjęto. */
  cut(target: EntityId, kind: ControlKind): boolean {
    const map = this.active.get(target);
    if (!map?.delete(kind)) return false;
    if (map.size === 0) this.active.delete(target);
    this.damage.stats(target)?.removeBySource(sourceOf(kind));
    return true;
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    for (const [target, map] of [...this.active])
      for (const entry of [...map.values()]) {
        entry.remainingS -= dt;
        if (entry.remainingS <= 1e-6) this.cut(target, entry.kind);
      }
  }

  clear(): void {
    for (const target of [...this.active.keys()]) this.clearTarget(target);
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
    this.clear();
  }

  private clearTarget(target: EntityId): void {
    for (const kind of [...(this.active.get(target)?.keys() ?? [])])
      this.cut(target, kind);
  }
}
