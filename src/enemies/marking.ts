import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';

export type MarkParams = NonNullable<EnemyDefinition['mark']>;

/** Czy odległość pozioma `distanceM` mieści się w paśmie oznaczania. */
export function inMarkBand(p: MarkParams, distanceM: number): boolean {
  return distanceM >= p.minRangeM && distanceM <= p.maxRangeM;
}

/**
 * Oznaczanie celu laserem (Znacznik, B-Z20): licznik ciągłego kontaktu. Utrata kontaktu (brak linii wzroku,
 * poza pasmem, ogłuszenie) zeruje go od razu; po `lockS` kontakt jest „zablokowany” (`locked`).
 */
export class MarkTracker {
  contactS = 0;
  private refreshS = 0;

  constructor(private readonly params: MarkParams) {}

  /** Postęp blokady 0..1. */
  get progress(): number {
    return Math.min(1, this.contactS / this.params.lockS);
  }

  get locked(): boolean {
    return this.contactS + 1e-9 >= this.params.lockS;
  }

  reset(): void {
    this.contactS = 0;
    this.refreshS = 0;
  }

  /**
   * Krok: `contact` = pasmo + linia wzroku + wróg zdolny działać. Zwraca true, gdy w tym kroku należy
   * (od)nowić status oznaczenia: raz po zablokowaniu, potem co `refreshEveryS`, dopóki kontakt trwa.
   */
  step(dt: number, contact: boolean, refreshEveryS = 0.5): boolean {
    if (!contact) {
      this.reset();
      return false;
    }
    this.contactS += dt;
    if (!this.locked) return false;
    this.refreshS -= dt;
    if (this.refreshS > 0) return false;
    this.refreshS = refreshEveryS;
    return true;
  }
}

/** Punkt na piersi celu (do końca lasera). */
export function chestOf(position: Vec3, heightM = 1.8): Vec3 {
  return { x: position.x, y: position.y + heightM * 0.15, z: position.z };
}
