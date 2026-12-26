import type { Vec3 } from '../../core/math';
import type { Rng } from '../../core/rng';
import {
  peekPosition,
  type CoverMapConfig,
  type CoverPoint,
  type PeekSide,
} from './coverMap';

export type CoverPhase =
  | 'travel'
  | 'settle'
  | 'hide'
  | 'peekOut'
  | 'peekHold'
  | 'peekIn'
  | 'blindFire'
  | 'reload'
  | 'leave';

export interface CoverTacticsConfig {
  travelTimeoutS: number;
  settleS: number;
  hideMinS: number;
  hideMaxS: number;
  peekOutS: number;
  /** Najkrótsza zapowiedź przed jakimkolwiek strzałem. */
  minTelegraphS: number;
  peekHoldS: number;
  /** Czas trzymania wychylenia po trafieniu. */
  hitHoldS: number;
  peekInS: number;
  blindFireS: number;
  blindFireChance: number;
  reloadS: number;
  leaveS: number;
  flankReactionS: number;
  maxPeeks: number;
  /** Łączny limit pobytu przy jednym punkcie. */
  maxStayS: number;
}

export interface CoverInput {
  atPoint: boolean;
  arrived: boolean;
  threat: Vec3;
  threatVisibleFromPoint: boolean;
  /** Sekundy od ostatniego trafienia; `Infinity`, gdy go nie było. */
  hitTakenS: number;
  mayShoot: boolean;
  shotsDone: boolean;
  needsReload: boolean;
}

export interface CoverCommand {
  moveTo: Vec3 | null;
  crouch: boolean;
  expose: boolean;
  fire: 'none' | 'aimed' | 'blind';
  done: boolean;
}

/**
 * Cykl jednego wroga przy osłonie. `step` zwraca zawsze ten sam obiekt komendy,
 * więc wołający nie może go przechowywać między krokami.
 */
export class CoverTactics {
  private current: CoverPhase | null = null;
  private target: CoverPoint | null = null;
  private peekSide: PeekSide | null = null;
  private rng: Rng | null = null;
  private peekFeet: Vec3 = { x: 0, y: 0, z: 0 };
  private elapsed = 0;
  private duration = 0;
  private stayS = 0;
  private flankS = 0;
  private peekS = 0;
  private peeks = 0;
  private peekOutS = 0;
  private peekHoldS = 0;
  private hit = false;
  private readonly command: CoverCommand = {
    moveTo: null,
    crouch: false,
    expose: false,
    fire: 'none',
    done: false,
  };

  constructor(
    private readonly config: CoverTacticsConfig,
    private readonly mapConfig: CoverMapConfig,
  ) {}

  get phase(): CoverPhase | null {
    return this.current;
  }
  get point(): CoverPoint | null {
    return this.target;
  }
  get side(): PeekSide | null {
    return this.peekSide;
  }
  get phaseT(): number {
    if (!this.current) return 0;
    return this.duration > 0 ? Math.min(1, this.elapsed / this.duration) : 1;
  }

  /** `timing` dopasowuje wychylenie do broni (zapowiedź i długość serii). */
  start(
    choice: { point: CoverPoint; side: PeekSide },
    rng: Rng,
    timing: { peekOutS?: number; peekHoldS?: number } = {},
  ): void {
    this.peekOutS = timing.peekOutS ?? this.config.peekOutS;
    this.peekHoldS = timing.peekHoldS ?? this.config.peekHoldS;
    this.target = choice.point;
    this.peekSide = choice.side;
    this.rng = rng;
    this.peekFeet = peekPosition(choice.point, choice.side, this.mapConfig);
    this.stayS = this.flankS = this.peeks = 0;
    this.enter('travel', this.config.travelTimeoutS);
  }

  /** Czy ten krok kończy ukrycie i przy `mayShoot` zacznie wychylenie. */
  peekDue(dt: number): boolean {
    return (
      this.current === 'hide' &&
      this.elapsed + dt >= this.duration &&
      this.peeks < this.config.maxPeeks
    );
  }

  cancel(): void {
    this.current = null;
    this.target = null;
    this.peekSide = null;
    this.elapsed = this.duration = 0;
  }

  step(dt: number, input: CoverInput): CoverCommand {
    if (this.current) this.advance(dt, input);
    return this.emit(input);
  }

  private enter(phase: CoverPhase, duration: number): void {
    this.current = phase;
    this.duration = duration;
    this.elapsed = 0;
  }

  private hide(): void {
    const { hideMinS, hideMaxS } = this.config;
    this.enter('hide', this.rng!.float(hideMinS, hideMaxS));
  }

  private advance(dt: number, input: CoverInput): void {
    const c = this.config;
    this.elapsed += dt;
    const over = this.elapsed >= this.duration;
    const phase = this.current;
    if (phase === 'leave') {
      if (over) this.cancel();
      return;
    }
    if (phase === 'travel') {
      if (input.atPoint || input.arrived) this.enter('settle', c.settleS);
      else if (over) this.cancel();
      return;
    }
    this.stayS += dt;
    if (phase === 'settle' || phase === 'hide' || phase === 'reload') {
      this.flankS = input.threatVisibleFromPoint ? this.flankS + dt : 0;
      if (this.flankS >= c.flankReactionS || this.stayS >= c.maxStayS) {
        this.enter('leave', c.leaveS);
        return;
      }
    }
    switch (phase) {
      case 'settle':
        if (over) this.hide();
        break;
      case 'reload':
        if (over) this.hide();
        break;
      case 'hide':
        if (!over || this.flankS > 0) break;
        if (input.needsReload) this.enter('reload', c.reloadS);
        else if (this.peeks >= c.maxPeeks) this.enter('leave', c.leaveS);
        else if (input.mayShoot) {
          this.peeks++;
          if (this.rng!.chance(c.blindFireChance))
            this.enter('blindFire', c.blindFireS);
          else {
            this.hit = false;
            this.peekS = 0;
            this.enter('peekOut', Math.max(this.peekOutS, c.minTelegraphS));
          }
        }
        break;
      case 'peekOut':
      case 'peekHold':
        this.peekS += dt;
        if (input.hitTakenS <= this.peekS && !this.hit) {
          this.hit = true;
          if (phase === 'peekHold')
            this.duration = Math.min(this.duration, this.elapsed + c.hitHoldS);
        }
        if (phase === 'peekOut') {
          if (over)
            this.enter(
              'peekHold',
              this.hit ? Math.min(c.hitHoldS, this.peekHoldS) : this.peekHoldS,
            );
        } else if (
          this.elapsed >= this.duration ||
          input.shotsDone ||
          input.needsReload
        )
          this.enter('peekIn', c.peekInS);
        break;
      case 'peekIn':
        if (over) this.hide();
        break;
      case 'blindFire':
        if (
          over ||
          input.needsReload ||
          (input.shotsDone && this.elapsed > c.minTelegraphS)
        )
          this.hide();
        break;
    }
  }

  private emit(input: CoverInput): CoverCommand {
    const out = this.command;
    out.moveTo = null;
    out.crouch = false;
    out.expose = false;
    out.fire = 'none';
    out.done = this.current === null;
    const point = this.target;
    if (!this.current || !point) return out;
    const low = point.height === 'low';
    const armed = input.mayShoot && !input.needsReload;
    switch (this.current) {
      case 'travel':
        out.moveTo = point.position;
        break;
      case 'leave':
        break;
      case 'peekOut':
      case 'peekHold':
        out.moveTo = this.peekFeet;
        out.expose = true;
        if (this.current === 'peekHold' && armed && !input.shotsDone)
          out.fire = 'aimed';
        break;
      default:
        out.moveTo = input.atPoint ? null : point.position;
        out.crouch = low;
        if (
          this.current === 'blindFire' &&
          armed &&
          this.elapsed >= this.config.minTelegraphS
        )
          out.fire = 'blind';
    }
    return out;
  }
}
