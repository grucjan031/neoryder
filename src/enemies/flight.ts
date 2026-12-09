import type { Vec3 } from '../core/math';

/** Cel lotu: kapsuła gracza (środek, promień, połowa wysokości całkowitej). */
export interface FlightTarget {
  center: Vec3;
  radiusM: number;
  halfHeightM: number;
}

export interface FlightSpec {
  from: Vec3;
  /** Punkt, w który wymierzono; lot trwa jeszcze `overshootM` dalej (hak leci za cel, sieć nie). */
  to: Vec3;
  speedMS: number;
  /** Wysokość łuku nad prostą (0 = lot po prostej). */
  apexM: number;
  overshootM: number;
  hitRadiusM: number;
}

export type FlightResult = 'flying' | 'hit' | 'blocked' | 'landed';

/** Krok próbkowania toru przy sprawdzaniu trafienia, m (pocisk 25 m/s robi ~0,4 m na krok symulacji). */
const SAMPLE_M = 0.2;

/**
 * Lot haka i sieci (B-Z19): pocisk wroga poruszany deterministycznie po prostej (z opcjonalnym łukiem
 * w pionie), bez Rapiera. Trafienie = punkt toru w kapsule celu powiększonej o `hitRadiusM`; przeszkoda
 * (`blocked(a, b)` zwraca true, gdy odcinek jest zasłonięty) i ziemia kończą lot.
 */
export class Flight {
  position: Vec3;
  private travelledM = 0;
  private readonly dir: { x: number; z: number };
  private readonly lengthM: number;
  private readonly flatM: number;

  constructor(private readonly spec: FlightSpec) {
    this.position = { ...spec.from };
    const dx = spec.to.x - spec.from.x;
    const dz = spec.to.z - spec.from.z;
    this.flatM = Math.hypot(dx, dz);
    this.dir =
      this.flatM > 1e-6
        ? { x: dx / this.flatM, z: dz / this.flatM }
        : { x: 0, z: 1 };
    this.lengthM = this.flatM + spec.overshootM;
  }

  /** Położenie po przebyciu `s` metrów w poziomie (wysokość: liniowo do celu plus łuk). */
  pointAt(s: number): Vec3 {
    const u = this.lengthM > 1e-6 ? Math.min(1, s / this.lengthM) : 1;
    const { from, to, apexM } = this.spec;
    const k = this.flatM > 1e-6 ? Math.min(1, s / this.flatM) : 1;
    const lift = apexM > 0 ? 4 * apexM * u * (1 - u) : 0;
    return {
      x: from.x + this.dir.x * s,
      y: from.y + (to.y - from.y) * k + lift,
      z: from.z + this.dir.z * s,
    };
  }

  step(
    dt: number,
    target: FlightTarget | null,
    blocked: (a: Vec3, b: Vec3) => boolean,
  ): FlightResult {
    const end = Math.min(
      this.lengthM,
      this.travelledM + this.spec.speedMS * dt,
    );
    let prev = this.position;
    const steps = Math.max(1, Math.ceil((end - this.travelledM) / SAMPLE_M));
    for (let i = 1; i <= steps; i++) {
      const s = this.travelledM + ((end - this.travelledM) * i) / steps;
      const next = this.pointAt(s);
      if (next.y <= 0.02 || blocked(prev, next)) {
        this.position = next.y <= 0.02 ? { ...next, y: 0.02 } : prev;
        this.travelledM = end;
        return next.y <= 0.02 ? 'landed' : 'blocked';
      }
      if (target && this.touches(next, target)) {
        this.position = next;
        this.travelledM = s;
        return 'hit';
      }
      prev = next;
    }
    this.position = prev;
    this.travelledM = end;
    return end >= this.lengthM - 1e-9 ? 'landed' : 'flying';
  }

  private touches(p: Vec3, t: FlightTarget): boolean {
    const r = t.radiusM + this.spec.hitRadiusM;
    return (
      Math.hypot(p.x - t.center.x, p.z - t.center.z) <= r &&
      Math.abs(p.y - t.center.y) <= t.halfHeightM + this.spec.hitRadiusM
    );
  }
}
