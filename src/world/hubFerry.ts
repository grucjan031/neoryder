import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Trasa łodzi: z tunelu torem północnym, a za pomostem zjazd do krawędzi peronu 1. */
export const FERRY_ROUTE = {
  tunnelX: 35,
  dockX: 16,
  laneZ: -3.5,
  dockZ: -5.1,
  /** Odcinek X, na którym łódź zmienia tor. */
  turnFromX: 21,
  turnToX: 17,
} as const;

/** Żurawik na krawędzi: słup, wysokość ramienia i miejsce spoczynku kleszczy. */
export const FERRY_DAVIT = { x: 17.4, z: -6.6, armY: 2.5 } as const;
const PARK: Vec3 = { x: 16.1, y: 1.15, z: -6.6 };

/** Skrzynki na łodzi (względem jej środka, `y` nad dnem) i ich miejsca na peronie. */
const SLOTS: readonly Vec3[] = [
  { x: -0.66, y: 0.1, z: -0.08 },
  { x: -0.02, y: 0.1, z: -0.08 },
  { x: 0.62, y: 0.1, z: -0.08 },
];
export const FERRY_QUAY: readonly Vec3[] = [
  { x: 15.55, y: 0, z: -6.85 },
  { x: 16.25, y: 0, z: -6.85 },
  { x: 15.9, y: 0.345, z: -6.83 },
];
/** Bryła kolizji rozładowanych skrzynek. */
export const FERRY_STACK = {
  position: { x: 15.9, y: 0.37, z: -6.85 },
  size: { x: 1.36, y: 0.74, z: 0.46 },
} as const;

/** Fazy jednego kursu kleszczy (ułamki `ferryCraneS`). */
const REACH = 0.18;
const DIP = 0.32;
const GRAB = 0.36;
const LIFT = 0.52;
const SWING = 0.76;
const SET = 0.9;

export type FerryPhase = 'arrive' | 'unload' | 'leave';
export type FerrySound = 'pole' | 'dock' | 'winch' | 'crate';

const ease = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

export interface FerryPose {
  boat: Vec3;
  boatYaw: number;
  /** Spód skrzynki, którą trzymają albo mogłyby trzymać kleszcze. */
  tongs: Vec3;
  crates: Vec3[];
  /** 1 = łódź odpychana drągiem, 0 = stoi. */
  poling: number;
}

/** Położenie łodzi na trasie i kąt kadłuba (oś X modelu wzdłuż toru). */
export function ferryTrack(x: number): { z: number; yaw: number } {
  const { laneZ, dockZ, turnFromX, turnToX } = FERRY_ROUTE;
  const u = (turnFromX - x) / (turnFromX - turnToX);
  const z = laneZ + (dockZ - laneZ) * ease(u);
  const slope =
    u <= 0 || u >= 1
      ? 0
      : ((dockZ - laneZ) * 6 * u * (1 - u)) / (turnToX - turnFromX);
  return { z, yaw: -Math.atan(slope) };
}

/**
 * Poranna łódź z zaopatrzeniem: wypływa z tunelu, cumuje przy peronie 1, żurawik przenosi trzy skrzynki,
 * a potem wraca. Dostawa jest jedna na poranek. Stan to wiek kursu; wszystko inne wynika z `pose`.
 */
export class HubFerry {
  private waitS: number;
  private ageS: number | null = null;
  private previousAgeS = 0;
  private strokes = 0;
  delivered = false;

  constructor(
    private readonly waterY: number,
    private readonly t: Tuning['hub'],
    rng: Rng,
    private readonly bus: EventBus,
  ) {
    this.waitS = rng.float(t.ferryFirstS.min, t.ferryFirstS.max);
  }

  get active(): boolean {
    return this.ageS !== null;
  }

  get unloadS(): number {
    return this.t.ferryMoorS * 2 + SLOTS.length * this.t.ferryCraneS;
  }

  get phase(): FerryPhase | null {
    if (this.ageS === null) return null;
    if (this.ageS < this.t.ferryGlideS) return 'arrive';
    return this.ageS < this.t.ferryGlideS + this.unloadS ? 'unload' : 'leave';
  }

  /** Zaczyna kurs od nowa, także gdy skrzynki już stoją. */
  force(): void {
    this.ageS = this.previousAgeS = 0;
    this.strokes = 0;
    this.delivered = false;
  }

  /** Zwraca true w kroku, w którym łódź dobija. */
  step(dt: number): boolean {
    if (!(dt > 0) || !Number.isFinite(dt)) return false;
    if (this.ageS === null) {
      if (this.delivered) return false;
      this.waitS -= dt;
      if (this.waitS > 0) return false;
      this.force();
    }
    const before = this.ageS!;
    const age = before + dt;
    this.previousAgeS = before;
    this.ageS = age;
    const { ferryGlideS: glide, ferryCraneS: crane } = this.t;
    const crossed = (at: number): boolean => before < at && age >= at;
    if (this.phase !== 'unload') {
      const stroke = Math.floor(age / this.t.ferryStrokeS);
      if (stroke !== this.strokes) this.emit('pole', this.pose().boat);
      this.strokes = stroke;
    }
    const docked = crossed(glide);
    if (docked) this.emit('dock', this.pose().boat);
    for (let i = 0; i < SLOTS.length; i++) {
      const start = glide + this.t.ferryMoorS + i * crane;
      if (crossed(start + GRAB * crane)) this.emit('winch', this.pose().tongs);
      if (crossed(start + SET * crane)) {
        this.emit('crate', FERRY_QUAY[i]!);
        if (i === SLOTS.length - 1) this.delivered = true;
      }
    }
    if (age >= 2 * glide + this.unloadS) this.ageS = null;
    return docked;
  }

  /** Czysta funkcja wieku kursu; `alpha` interpoluje między krokami symulacji. */
  pose(alpha = 1): FerryPose {
    const age =
      this.ageS === null
        ? null
        : this.previousAgeS + (this.ageS - this.previousAgeS) * alpha;
    return this.poseAt(age);
  }

  private poseAt(age: number | null): FerryPose {
    const { ferryGlideS: glide, ferryCraneS: crane, ferryMoorS: moor } = this.t;
    const { tunnelX, dockX } = FERRY_ROUTE;
    const boatAt = (left: number): Vec3 => {
      const x = dockX + (tunnelX - dockX) * left * left;
      return { x, y: this.waterY - this.t.ferryDraughtM, z: ferryTrack(x).z };
    };
    if (age === null) {
      const boat = boatAt(1);
      const crates = this.delivered
        ? FERRY_QUAY.map((spot) => ({ ...spot }))
        : SLOTS.map((slot) => this.onBoat(boat, slot));
      return { boat, boatYaw: 0, tongs: { ...PARK }, crates, poling: 0 };
    }
    const left =
      age < glide
        ? 1 - age / glide
        : Math.min(1, Math.max(0, (age - glide - this.unloadS) / glide));
    const boat = boatAt(left);
    boat.y +=
      Math.sin(age * this.t.ferryBobHz * Math.PI * 2) * this.t.ferryBobM;
    const docked = boatAt(0);
    const work = age - glide - moor;
    let tongs: Vec3 = { ...PARK };
    const crates = SLOTS.map((slot, i) => {
      const from = this.onBoat(docked, slot);
      const to = FERRY_QUAY[i]!;
      const u = (work - i * crane) / crane;
      if (u >= 0 && u < 1) tongs = this.crane(u, i, from, to);
      if (u >= SET) return { ...to };
      return u >= GRAB ? { ...tongs } : this.onBoat(boat, slot);
    });
    // Po ostatniej skrzynce kleszcze wracają na miejsce spoczynku.
    const back = (work - SLOTS.length * crane) / moor;
    if (back >= 0 && back < 1)
      tongs = mix(this.above(FERRY_QUAY[SLOTS.length - 1]!), PARK, ease(back));
    return {
      boat,
      boatYaw: ferryTrack(boat.x).yaw,
      tongs,
      crates,
      poling: left > 0 ? Math.min(1, left * 6) : 0,
    };
  }

  private crane(u: number, i: number, from: Vec3, to: Vec3): Vec3 {
    const rest = i ? this.above(FERRY_QUAY[i - 1]!) : PARK;
    const over = this.above(from);
    if (u < REACH) return mix(rest, over, ease(u / REACH));
    if (u < DIP) return mix(over, from, ease((u - REACH) / (DIP - REACH)));
    if (u < GRAB) return { ...from };
    if (u < LIFT) return mix(from, over, ease((u - GRAB) / (LIFT - GRAB)));
    const high = this.above(to);
    if (u < SWING) return mix(over, high, ease((u - LIFT) / (SWING - LIFT)));
    if (u < SET) return mix(high, to, ease((u - SWING) / (SET - SWING)));
    return mix(to, high, ease((u - SET) / (1 - SET)));
  }

  private above(point: Vec3): Vec3 {
    return { x: point.x, y: PARK.y, z: point.z };
  }

  private onBoat(boat: Vec3, slot: Vec3): Vec3 {
    const yaw = ferryTrack(boat.x).yaw;
    return {
      x: boat.x + slot.x * Math.cos(yaw) + slot.z * Math.sin(yaw),
      y: boat.y + slot.y,
      z: boat.z - slot.x * Math.sin(yaw) + slot.z * Math.cos(yaw),
    };
  }

  private emit(kind: FerrySound, point: Vec3): void {
    this.bus.emit('hub_ferry', { kind, point: { ...point } });
  }
}
