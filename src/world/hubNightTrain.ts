import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Tor północny w kanale: główka szyny, wyjazd z tunelu i miejsce postoju pod kładką. */
export const NIGHT_TRAIN_TRACK = {
  y: -1.3,
  z: -3.5,
  tunnelX: 35,
  stopX: 9.4,
} as const;

export type NightTrainPhase = 'arrive' | 'hold' | 'leave';

/**
 * Drezyna bez świateł (noc w kryjówce): wytacza się z tunelu, staje pod kładką, zapala latarnię
 * i odjeżdża. Nikt nią nie jedzie. Zegar symulacji; render i dźwięk odczytują stan.
 */
export class HubNightTrain {
  private remainingS: number;
  private ageS: number | null = null;
  private jointX = 0;
  x: number = NIGHT_TRAIN_TRACK.tunnelX;
  previousX: number = NIGHT_TRAIN_TRACK.tunnelX;

  constructor(
    private readonly rng: Rng,
    private readonly t: Tuning['hub'],
    private readonly bus: EventBus,
  ) {
    this.remainingS = rng.float(t.nightTrainFirstS.min, t.nightTrainFirstS.max);
  }

  get active(): boolean {
    return this.ageS !== null;
  }

  get phase(): NightTrainPhase | null {
    if (this.ageS === null) return null;
    if (this.ageS < this.t.nightTrainRollS) return 'arrive';
    return this.ageS < this.t.nightTrainRollS + this.t.nightTrainHoldS
      ? 'hold'
      : 'leave';
  }

  /** Jasność latarni 0..1: zapala się dopiero na postoju. */
  get lantern(): number {
    if (this.ageS === null) return 0;
    const age = this.ageS - this.t.nightTrainRollS;
    const fade = this.t.nightTrainLanternFadeS;
    return Math.max(
      0,
      Math.min(1, age / fade - 1, (this.t.nightTrainHoldS - age) / fade),
    );
  }

  get position(): Vec3 {
    return { x: this.x, y: NIGHT_TRAIN_TRACK.y, z: NIGHT_TRAIN_TRACK.z };
  }

  force(): void {
    this.ageS = 0;
    this.x = this.previousX = this.jointX = NIGHT_TRAIN_TRACK.tunnelX;
    this.remainingS = this.rng.float(
      this.t.nightTrainIntervalS.min,
      this.t.nightTrainIntervalS.max,
    );
  }

  /** Zwraca true w kroku, w którym drezyna staje. */
  step(dt: number): boolean {
    if (!(dt > 0) || !Number.isFinite(dt)) return false;
    this.remainingS -= dt;
    if (this.remainingS <= 0 && this.ageS === null) this.force();
    if (this.ageS === null) return false;
    const before = this.phase;
    this.ageS += dt;
    const { tunnelX, stopX } = NIGHT_TRAIN_TRACK;
    const { nightTrainRollS: roll, nightTrainHoldS: hold } = this.t;
    this.previousX = this.x;
    // Hamuje do postoju, a odjeżdża z rozpędem: ta sama parabola w obie strony.
    const left =
      this.ageS < roll
        ? 1 - this.ageS / roll
        : Math.max(0, (this.ageS - roll - hold) / roll);
    this.x = stopX + (tunnelX - stopX) * left * left;
    if (Math.abs(this.x - this.jointX) >= this.t.nightTrainJointM) {
      this.jointX = this.x;
      this.emit('joint');
    }
    if (left >= 1) {
      this.ageS = null;
      return false;
    }
    const stopped = before === 'arrive' && this.phase === 'hold';
    if (stopped) this.emit('stop');
    return stopped;
  }

  private emit(kind: 'joint' | 'stop'): void {
    this.bus.emit('hub_night_train', { kind, point: this.position });
  }
}
