import { z } from 'zod';
import arcadeData from '../data/hub/arcade.pl.json';
import type { EventBus, GameEvents } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

const text = z.string().trim().min(1).max(30);

export const arcadeSchema = z
  .object({
    title: text,
    press: text,
    controls: text,
    over: text,
    record: text,
    score: text,
    you: text,
    /** Nazwy odcinków rury; ostatnia trwa do końca. */
    stages: z.array(text).min(1),
    rows: z
      .array(
        z
          .object({ name: text, score: z.number().int().nonnegative() })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type ArcadeTexts = z.infer<typeof arcadeSchema>;

export const hubArcade: ArcadeTexts = arcadeSchema.parse(arcadeData);

/** Tory: 0 = dno rury, 1 = kabel pośrodku, 2 = strop. */
export const ARCADE_LANES = 3;
export type ArcadeThingKind = 'spark' | 'grate' | 'drone' | 'nut' | 'helmet';
export interface ArcadeThing {
  kind: ArcadeThingKind;
  lane: number;
  /** Położenie wzdłuż rury (piksele od początku biegu). */
  at: number;
}
export type ArcadePhase = 'title' | 'play' | 'over';
export interface ArcadeControls {
  up: boolean;
  down: boolean;
  start: boolean;
}
type ToyKind = GameEvents['hub_toy']['kind'];

const HAZARDS = ['spark', 'grate', 'drone'] as const;
const isHazard = (kind: ArcadeThingKind): boolean =>
  (HAZARDS as readonly string[]).includes(kind);

/**
 * „Nit w rurze”: gra na automacie Bajta. Szczur biegnie sam, gracz przeskakuje między trzema torami.
 * Każda przeszkoda zostawia wolny tor, do którego da się zdążyć. Kask przyjmuje jedno uderzenie.
 */
export class HubArcade {
  phase: ArcadePhase = 'title';
  things: ArcadeThing[] = [];
  /** Droga (px), tor docelowy i płynne położenie szczura między torami. */
  distance = 0;
  previousDistance = 0;
  lane = 0;
  y = 0;
  previousY = 0;
  nuts = 0;
  helmet = true;
  /** Czas od zmiany fazy i pozostała nietykalność po uderzeniu (s). */
  phaseS = 0;
  safeS = 0;
  newRecord = false;
  private nextAt = 0;
  private freeLane = 0;

  constructor(
    readonly point: Vec3,
    private readonly t: Tuning['hub'],
    private readonly rng: Rng,
    private readonly bus: EventBus,
    public best = 0,
  ) {}

  get speed(): number {
    const { arcadeSpeed: s } = this.t;
    return Math.min(s.max, s.start + s.gainPerPx * this.distance);
  }

  get score(): number {
    return (
      Math.floor(this.distance / this.t.arcadePxPerPoint) +
      this.nuts * this.t.arcadeNutPoints
    );
  }

  /** Numer odcinka rury. */
  get stage(): number {
    return Math.floor(this.distance / this.t.arcadeStagePx);
  }

  private emit(kind: ToyKind): void {
    this.bus.emit('hub_toy', { kind, point: this.point });
  }

  private begin(): void {
    this.phase = 'play';
    this.things = [];
    this.distance = this.previousDistance = 0;
    this.lane = this.freeLane = 0;
    this.y = this.previousY = 0;
    this.nuts = 0;
    this.helmet = true;
    this.phaseS = this.safeS = 0;
    this.newRecord = false;
    this.nextAt = this.t.arcadeViewPx;
    this.emit('arcadeStart');
  }

  /** Gracz odszedł od automatu: bieg przepada, wraca tablica. */
  leave(): void {
    if (this.phase === 'title') return;
    this.phase = 'title';
    this.phaseS = 0;
    this.things = [];
  }

  /** `record` albo `over`, gdy właśnie skończył się bieg. */
  step(dt: number, input: ArcadeControls): 'record' | 'over' | null {
    if (!(dt > 0) || !Number.isFinite(dt)) return null;
    this.previousDistance = this.distance;
    this.previousY = this.y;
    this.phaseS += dt;
    const { t } = this;
    if (this.phase !== 'play') {
      if (
        input.start &&
        (this.phase === 'title' || this.phaseS >= t.arcadeRetryS)
      )
        this.begin();
      return null;
    }
    const wanted = Math.max(
      0,
      Math.min(
        ARCADE_LANES - 1,
        this.lane + (input.up ? 1 : 0) - (input.down ? 1 : 0),
      ),
    );
    if (wanted !== this.lane) {
      this.lane = wanted;
      this.emit('arcadeMove');
    }
    const hop = dt / t.arcadeLaneS;
    this.y += Math.max(-hop, Math.min(hop, this.lane - this.y));
    this.distance += this.speed * dt;
    this.safeS = Math.max(0, this.safeS - dt);
    while (this.nextAt < this.distance + t.arcadeViewPx) this.spawn();
    const ahead = this.things.filter(
      ({ at }) => at > this.distance - t.arcadeViewPx / 2,
    );
    this.things = ahead.filter((thing) => !this.touch(thing));
    if (this.phase === 'play') return null;
    this.phaseS = 0;
    const score = this.score;
    this.newRecord = score > this.best;
    if (this.newRecord) this.best = score;
    this.emit('arcadeOver');
    return this.newRecord ? 'record' : 'over';
  }

  /** `true`, gdy rzecz znika po zetknięciu. */
  private touch({ kind, lane, at }: ArcadeThing): boolean {
    const { t } = this;
    if (
      this.phase !== 'play' ||
      Math.abs(at - this.distance) > t.arcadeReachPx ||
      Math.abs(lane - this.y) > t.arcadeReachLanes
    )
      return false;
    if (!isHazard(kind)) {
      if (kind === 'nut') this.nuts++;
      else this.helmet = true;
      this.emit(kind === 'nut' ? 'arcadeNut' : 'arcadeHelmet');
      return true;
    }
    if (this.safeS > 0) return false;
    if (this.helmet) {
      this.helmet = false;
      this.safeS = t.arcadeSafeS;
      this.emit('arcadeHit');
      return true;
    }
    this.phase = 'over';
    return false;
  }

  /** Kolumna przeszkód: wolny tor leży najwyżej jeden tor od poprzedniego. */
  private spawn(): void {
    const { rng, t } = this;
    const at = this.nextAt;
    const free = Math.max(
      0,
      Math.min(ARCADE_LANES - 1, this.freeLane + rng.int(-1, 1)),
    );
    this.freeLane = free;
    const others = [0, 1, 2].filter((lane) => lane !== free);
    const both = rng.chance(Math.min(0.85, 0.25 + 0.15 * this.stage));
    const blocked = both ? others : [rng.pick(others)];
    for (const lane of blocked) {
      const kinds = HAZARDS.slice(0, Math.min(3, 2 + this.stage));
      this.things.push({ kind: rng.pick(kinds), lane, at });
    }
    if (!this.helmet && rng.chance(t.arcadeHelmetChance))
      this.things.push({ kind: 'helmet', lane: free, at });
    else if (rng.chance(t.arcadeNutChance))
      this.things.push({ kind: 'nut', lane: free, at });
    // Odstęp w czasie, więc szybszy bieg nie zabiera miejsca na zmianę toru.
    const { max, min, perStage } = t.arcadeGapS;
    const gapS = Math.max(min, max - perStage * this.stage);
    this.nextAt = at + this.speed * gapS * rng.float(1, 1.35);
  }
}
