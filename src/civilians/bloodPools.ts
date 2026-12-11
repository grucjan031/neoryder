import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

export interface BloodPool {
  x: number;
  y: number;
  z: number;
  rotation: number;
  sizeM: number;
  stretch: number;
  /** Ujemny wiek to opóźnienie przed wzrostem. */
  ageS: number;
  growS: number;
  supported: boolean;
  /** Zmienia się przy ponownym użyciu miejsca w puli. */
  serial: number;
}
export type BloodSpec = Pick<
  BloodPool,
  'x' | 'y' | 'z' | 'rotation' | 'sizeM' | 'stretch'
>;

/** Stały bufor kołowy plam: najstarsza zostaje nadpisana, nic nie jest alokowane w trakcie gry. */
export class BloodPools {
  private readonly pools: BloodPool[] = [];
  private next = 0;
  private serial = 0;

  constructor(private readonly t: Tuning['civilians']['blood']) {}

  /** `grown`: plama od razu w pełnym rozmiarze (ciała z danych mapy). */
  add(spec: BloodSpec, grown: boolean): BloodPool {
    const capacity = Math.max(1, Math.floor(this.t.maxPools));
    const pool = this.pools[this.next % capacity] ?? ({} as BloodPool);
    Object.assign(pool, spec, {
      ageS: grown ? this.t.growS : -this.t.startDelayS,
      growS: this.t.growS,
      supported: grown,
      serial: ++this.serial,
    });
    this.pools[this.next % capacity] = pool;
    this.next = (this.next + 1) % capacity;
    return pool;
  }

  step(dt: number): void {
    for (const pool of this.pools)
      if (pool.supported && pool.ageS < pool.growS)
        pool.ageS = Math.min(pool.growS, pool.ageS + dt);
  }

  list(): readonly BloodPool[] {
    return this.pools;
  }
}

/** Ułamek pełnego rozmiaru: szybki początek, łagodne domknięcie. */
export function bloodGrowth(pool: Pick<BloodPool, 'ageS' | 'growS'>): number {
  const x = Math.min(1, Math.max(0, pool.ageS / pool.growS));
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

/** Obrót, rozmiar i rozciągnięcie plamy; jedyne źródło losowości to przekazany Rng. */
export function chooseBlood(
  rng: Rng,
  t: Tuning['civilians']['blood'],
): Pick<BloodSpec, 'rotation' | 'sizeM' | 'stretch'> {
  return {
    rotation: rng.float(0, Math.PI * 2),
    sizeM: rng.float(t.sizeMinM, t.sizeMaxM),
    stretch: rng.float(t.stretchMin, t.stretchMax),
  };
}
