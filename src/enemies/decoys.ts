import type { Rng } from '../core/rng';
import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';
import type { Enemy } from './types';

export type DecoysDefinition = NonNullable<EnemyDefinition['decoys']>;

/** Trzy miejsca formacji: prawdziwy wróg stoi w pierwszym, `radiusM` od środka formacji. */
export function formationSlots(
  here: Vec3,
  radiusM: number,
  angle: number,
): Vec3[] {
  const centre = {
    x: here.x - Math.sin(angle) * radiusM,
    z: here.z - Math.cos(angle) * radiusM,
  };
  const slots: Vec3[] = [];
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * Math.PI * 2) / 3;
    slots.push({
      x: centre.x + Math.sin(a) * radiusM,
      y: here.y,
      z: centre.z + Math.cos(a) * radiusM,
    });
  }
  return slots;
}

export interface DecoyHost {
  /** Cel w zasięgu kontaktu i w linii wzroku. */
  contact: boolean;
  here: Vec3;
  /** Podłoże w miejscu, do którego da się dojść od prawdziwego; `null`, gdy nie ma gdzie stanąć. */
  stand(point: Vec3): Vec3 | null;
  spawn(id: string, position: Vec3): Enemy | undefined;
  /** Prawdziwy wróg przeskakuje na wylosowane miejsce. */
  moveTo(point: Vec3): void;
}

/**
 * Kopie-hologramy Iluzjonisty (B-Z17). Pierwsza partia przy pierwszym kontakcie, kolejne co `intervalS`;
 * żywych kopii nigdy więcej niż `maxCopies`. Miejsca (prawdziwy + kopie) tasuje `Rng`, więc po
 * utworzeniu nie wiadomo, które z trzech jest prawdziwe.
 */
export class DecoyMaster {
  private timerS = 0;
  private started = false;
  private readonly copies: Enemy[] = [];
  /** Ile razy rozstawiono formację (testy i debug). */
  waves = 0;

  constructor(
    private readonly cfg: DecoysDefinition,
    private readonly rng: Rng,
  ) {}

  alive(): number {
    for (let i = this.copies.length - 1; i >= 0; i--) {
      const c = this.copies[i]!;
      if (c.removed || c.current.state === 'dead') this.copies.splice(i, 1);
    }
    return this.copies.length;
  }

  /** Żywe kopie (podgląd dla testów i widoku). */
  living(): readonly Enemy[] {
    this.alive();
    return this.copies;
  }

  /** Zwraca true, gdy właśnie rozstawiono formację. */
  step(dt: number, host: DecoyHost): boolean {
    this.timerS = Math.max(0, this.timerS - dt);
    if (!host.contact) return false;
    if (this.started && this.timerS > 0) return false;
    const missing = Math.min(this.cfg.count, this.cfg.maxCopies - this.alive());
    this.started = true;
    this.timerS = this.cfg.intervalS;
    if (missing <= 0) return false;
    const angle = this.rng.float(0, Math.PI * 2);
    const slots = formationSlots(host.here, this.cfg.radiusM, angle);
    // Pierwsze miejsce to dotychczasowa pozycja prawdziwego; pozostałe muszą być do zajęcia.
    const usable = slots.flatMap((slot, i) => {
      const feet = i === 0 ? slot : host.stand(slot);
      return feet ? [feet] : [];
    });
    const copies = Math.min(missing, usable.length - 1);
    if (copies <= 0) return false;
    // Tylko tyle miejsc, ilu uczestników: prawdziwy + `copies` kopii.
    const places = this.rng.shuffle(usable.slice(0, copies + 1));
    const real = places[0]!;
    if (real !== slots[0]) host.moveTo(real);
    for (let i = 1; i < places.length; i++) {
      const copy = host.spawn(this.cfg.decoyId, places[i]!);
      if (copy) this.copies.push(copy);
    }
    this.waves++;
    return true;
  }
}
