import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/**
 * Wieczorny koncert w barze: piosenka zaczyna się, gdy minie przerwa i ktoś jest w pobliżu sceny.
 * Stan to wiek piosenki; dźwięk, poza muzyka i komentarze odczytują go stąd.
 */
export class HubConcert {
  ageS: number | null = null;
  private waitS: number;
  private near = false;

  constructor(
    readonly stage: Vec3,
    readonly durationS: number,
    private readonly t: Tuning['hub'],
    private readonly rng: Rng,
    private readonly bus: EventBus,
  ) {
    this.waitS = rng.float(t.concertFirstS.min, t.concertFirstS.max);
  }

  get playing(): boolean {
    return this.ageS !== null;
  }

  /** Komenda debug: gra od razu, bez czekania na gracza. */
  force(): void {
    if (!this.playing) this.start();
  }

  step(dt: number, player: Vec3): 'start' | 'end' | null {
    if (!(dt > 0) || !Number.isFinite(dt)) return null;
    const { x, y, z } = this.stage;
    const near =
      Math.hypot(player.x - x, player.y - y, player.z - z) <=
      this.t.concertHeardM;
    if (this.ageS === null) {
      this.near = near;
      this.waitS -= dt;
      if (this.waitS > 0 || !near) return null;
      this.start();
      return 'start';
    }
    if (near !== this.near) {
      this.near = near;
      this.emit(near ? 'near' : 'far');
    }
    this.ageS += dt;
    if (this.ageS < this.durationS) return null;
    this.ageS = null;
    this.waitS = this.rng.float(this.t.concertGapS.min, this.t.concertGapS.max);
    this.emit('end');
    return near ? 'end' : null;
  }

  private start(): void {
    this.ageS = 0;
    this.emit('start');
  }

  private emit(phase: 'start' | 'near' | 'far' | 'end'): void {
    this.bus.emit('hub_concert', { phase, point: { ...this.stage } });
  }
}
