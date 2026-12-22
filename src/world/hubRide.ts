import { z } from 'zod';
import rideData from '../data/hub/ride.pl.json';
import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

const text = z.string().trim().min(1).max(130);

export const rideSchema = z
  .object({
    speaker: text,
    depart: z.array(text).min(1),
    /** Przystanki w kolejności trasy; `after` otwiera przystanek po misji. */
    stops: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9_]+$/),
            after: z.string().min(1).optional(),
            text,
          })
          .strict(),
      )
      .min(2),
    terminus: z.array(text).min(1),
  })
  .strict();
export type RideTexts = z.infer<typeof rideSchema>;

export const hubRide: RideTexts = rideSchema.parse(rideData);

/**
 * Zapowiedzi jednego kursu: odjazd, dwa przystanki (najnowszy zawsze, drugi z losu) i stacja końcowa.
 * Kolejność trasy zostaje zachowana.
 */
export function planRide(
  texts: RideTexts,
  completed: ReadonlySet<string>,
  rng: Rng,
): string[] {
  const open = texts.stops.filter(
    ({ after }) => after === undefined || completed.has(after),
  );
  const newest = open.length - 1;
  const other = rng.int(0, Math.max(0, newest - 1));
  const stops = [...new Set([other, newest])].map((i) => open[i]!.text);
  return [rng.pick(texts.depart), ...stops, rng.pick(texts.terminus)];
}

const smooth = (u: number): number => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};

/**
 * „Ostatni kurs” w wagonie Tea: skład stoi, a za oknami jedzie tunel. Każdy odcinek ma rozpęd, jazdę
 * i hamowanie, potem głośnik zapowiada przystanek. Widok i dźwięk odczytują prędkość i przebytą drogę.
 */
export class HubRide {
  private ageS = 0;
  private leg: number | null = null;
  private lines: readonly string[] = [];
  private jointM = 0;
  /** Zasłona tunelu za oknami: 0 = widać stację, 1 = tunel. */
  dark = 0;
  previousDark = 0;
  /** Prędkość 0..1 i droga (m) od początku kursu. */
  speed = 0;
  travelM = 0;
  previousTravelM = 0;

  constructor(
    /** Środek wagonu na poziomie podłogi; połowa długości i szerokości wnętrza. */
    readonly car: { center: Vec3; half: { x: number; z: number } },
    private readonly t: Tuning['hub'],
    private readonly bus: EventBus,
  ) {}

  get active(): boolean {
    return this.leg !== null;
  }

  /** Zwraca zapowiedź odjazdu; `null`, gdy kurs już trwa. */
  start(lines: readonly string[]): string | null {
    if (this.active || lines.length < 2) return null;
    this.lines = lines;
    this.leg = 0;
    this.ageS = this.jointM = this.travelM = this.previousTravelM = 0;
    this.emit('rideLever');
    return lines[0]!;
  }

  private inside({ x, y, z }: Vec3): boolean {
    const { center, half } = this.car;
    return (
      Math.abs(x - center.x) < half.x &&
      Math.abs(z - center.z) < half.z &&
      Math.abs(y - center.y) < 1.5
    );
  }

  /** Nowa zapowiedź, `end` po stacji końcowej albo `left`, gdy pasażer wysiadł w biegu. */
  step(dt: number, player: Vec3): { say: string } | 'end' | 'left' | null {
    if (!(dt > 0) || !Number.isFinite(dt)) return null;
    this.previousDark = this.dark;
    this.previousTravelM = this.travelM;
    const t = this.t;
    if (this.leg === null) {
      this.dark = Math.max(0, this.dark - dt / t.rideDarkS);
      return null;
    }
    if (!this.inside(player)) {
      this.leg = null;
      this.speed = 0;
      this.emit('rideBrake');
      return 'left';
    }
    this.dark = Math.min(1, this.dark + dt / t.rideDarkS);
    const before = this.ageS;
    this.ageS += dt;
    const run = this.ageS - (this.leg === 0 ? t.rideDarkS : 0);
    this.speed =
      smooth(run / t.rideAccelS) *
      (1 - smooth((run - t.rideRunS + t.rideBrakeS) / t.rideBrakeS));
    const step = this.speed * t.rideSpeedMS * dt;
    this.travelM += step;
    this.jointM += step;
    if (this.jointM >= t.rideJointM) {
      this.jointM -= t.rideJointM;
      this.emit('rideJoint');
    }
    const end = t.rideRunS + (this.leg === 0 ? t.rideDarkS : 0);
    const brakes = end - t.rideBrakeS;
    if (before < brakes && this.ageS >= brakes) this.emit('rideBrake');
    if (before < end && this.ageS >= end) {
      this.emit('rideChime');
      return { say: this.lines[this.leg + 1]! };
    }
    if (this.ageS < end + t.rideStopS) return null;
    this.leg += 1;
    this.ageS = 0;
    if (this.leg < this.lines.length - 1) return null;
    this.leg = null;
    return 'end';
  }

  private emit(
    kind: 'rideLever' | 'rideJoint' | 'rideBrake' | 'rideChime',
  ): void {
    const { x, y, z } = this.car.center;
    this.bus.emit('hub_toy', { kind, point: { x, y: y + 1, z } });
  }
}
