import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Promienie pól tarczy `kz_knife_board` (m) i ich punkty, od środka. */
export const KNIFE_RINGS = [
  { r: 0.05, points: 10 },
  { r: 0.12, points: 8 },
  { r: 0.22, points: 5 },
  { r: 0.34, points: 2 },
  { r: 0.45, points: 1 },
] as const;
/** Pół szerokości filara za tarczą: nóż obok tarczy odbija się od muru. */
const WALL_HALF_M = 0.54;
export const KNIVES_PER_ROUND = 5;

export const knifeScore = (u: number, v: number): number =>
  KNIFE_RINGS.find(({ r }) => Math.hypot(u, v) <= r)?.points ?? 0;

export interface KnifeThrow {
  /** Trafienie w płaszczyźnie tarczy: `u` w prawo, `v` w górę od środka (m). */
  u: number;
  v: number;
  score: number;
  /** Punkt wyrzutu w układzie tarczy (`w` = odległość od lica). */
  from: { u: number; v: number; w: number };
  ageS: number;
  previousAgeS: number;
  /** Przekręcenie wbitego noża (rad). */
  roll: number;
}

export type KnivesOutcome = 'bull' | 'miss' | 'record' | 'good' | 'poor';

/**
 * Noże w filar: pięć rzutów w serii. Dłoń drży, więc liczy się chwila rzutu. Tarcza patrzy w +X, gracz w −X.
 * Zegar symulacji i `Rng` stacji; widok i dźwięk odczytują stan.
 */
export class HubKnives {
  readonly throws: KnifeThrow[] = [];
  private timeS: number;
  private readyS = 0;
  /** Rośnie przy każdej zmianie wyniku: widok przerysowuje wtedy tablicę. */
  revision = 0;

  constructor(
    /** Środek lica tarczy. */
    readonly center: Vec3,
    private readonly t: Tuning['hub'],
    private readonly rng: Rng,
    private readonly bus: EventBus,
    public best = 0,
  ) {
    this.timeS = rng.float(0, 20);
  }

  /** Punkty noży, które już doleciały. */
  get landed(): readonly KnifeThrow[] {
    return this.throws.filter((k) => k.ageS >= this.t.knifeFlightS);
  }

  get total(): number {
    return this.landed.reduce((sum, k) => sum + k.score, 0);
  }

  get finished(): boolean {
    return this.landed.length === KNIVES_PER_ROUND;
  }

  get ready(): boolean {
    return this.readyS <= 0;
  }

  /** Czy oko jest za linią rzutu. */
  behindLine(eye: Vec3): boolean {
    return eye.x - this.center.x >= this.t.knifeLineM;
  }

  /** Punkt celowania z drżeniem dłoni; `null`, gdy wzrok nie trafia w filar albo gracz stoi za blisko. */
  aim(
    eye: Vec3,
    yaw: number,
    pitch: number,
    timeS = this.timeS,
  ): { u: number; v: number } | null {
    const w = eye.x - this.center.x;
    const forward = -Math.sin(yaw) * Math.cos(pitch);
    if (!this.behindLine(eye) || forward > -0.2) return null;
    const k = -w / forward;
    const z = eye.z - Math.cos(yaw) * Math.cos(pitch) * k;
    const y = eye.y + Math.sin(pitch) * k;
    const sway = this.t.knifeSwayM;
    return {
      u:
        this.center.z -
        z +
        sway * (Math.sin(timeS * 1.7) + 0.45 * Math.sin(timeS * 4.1 + 0.6)),
      v:
        y -
        this.center.y +
        sway *
          (Math.sin(timeS * 2.3 + 1.1) + 0.4 * Math.sin(timeS * 5.3 + 2.4)),
    };
  }

  throw(eye: Vec3, yaw: number, pitch: number): boolean {
    if (!this.ready) return false;
    const aim = this.aim(eye, yaw, pitch);
    if (!aim) return false;
    if (this.throws.length === KNIVES_PER_ROUND) {
      this.throws.length = 0;
      this.revision++;
    }
    const score = knifeScore(aim.u, aim.v);
    this.throws.push({
      u: score ? aim.u : Math.max(-WALL_HALF_M, Math.min(WALL_HALF_M, aim.u)),
      v: aim.v,
      score,
      from: {
        u: this.center.z - eye.z + this.t.knifeHand.x,
        v: eye.y - this.center.y + this.t.knifeHand.y,
        w: eye.x - this.center.x - this.t.knifeHand.z,
      },
      ageS: 0,
      previousAgeS: 0,
      roll: this.rng.float(-this.t.knifeRollRad, this.t.knifeRollRad),
    });
    this.readyS =
      this.throws.length === KNIVES_PER_ROUND
        ? this.t.knifeRoundPauseS
        : this.t.knifeCooldownS;
    this.bus.emit('hub_toy', { kind: 'throw', point: { ...eye } });
    return true;
  }

  /** Zdarzenie do skomentowania w kroku, w którym nóż doleciał. */
  step(dt: number): KnivesOutcome | null {
    if (!(dt > 0) || !Number.isFinite(dt)) return null;
    this.timeS += dt;
    this.readyS = Math.max(0, this.readyS - dt);
    let outcome: KnivesOutcome | null = null;
    for (const knife of this.throws) {
      knife.previousAgeS = knife.ageS;
      knife.ageS += dt;
      const flight = this.t.knifeFlightS;
      if (knife.previousAgeS >= flight || knife.ageS < flight) continue;
      this.revision++;
      this.bus.emit('hub_toy', {
        kind: knife.score ? 'stick' : 'clang',
        point: { ...this.center },
      });
      outcome = this.finished
        ? this.close()
        : knife.score === 10
          ? 'bull'
          : knife.score
            ? null
            : 'miss';
    }
    return outcome;
  }

  private close(): KnivesOutcome | null {
    const { total } = this;
    if (total > this.best) {
      this.best = total;
      if (total >= this.t.knifeRecordMin) return 'record';
    }
    if (total >= this.t.knifeGoodMin) return 'good';
    return total <= this.t.knifePoorMax ? 'poor' : null;
  }
}
