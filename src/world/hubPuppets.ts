import { z } from 'zod';
import puppetsData from '../data/hub/puppets.pl.json';
import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';

const text = z.string().trim().min(1);

export const PUPPETS = [
  'szron',
  'kurier',
  'maszt',
  'wolan',
  'tomasz',
  'tymon',
] as const;
const puppet = z.enum(PUPPETS);
export type PuppetId = (typeof PUPPETS)[number];

const playSchema = z
  .object({
    id: text,
    /** Sztuka wchodzi do repertuaru po tej misji i zastępuje poprzednią. */
    after: text.optional(),
    title: text,
    cast: z
      .array(
        z.object({ who: puppet, x: z.number().min(-0.45).max(0.45) }).strict(),
      )
      .min(2)
      .max(4),
    lines: z
      .array(
        z
          .object({
            who: puppet,
            /** Ruch w trakcie kwestii; `fall` kładzie lalkę do końca sztuki, `hush` to pauza bez głosu. */
            move: z.enum([
              'none',
              'hop',
              'bow',
              'shake',
              'charge',
              'fall',
              'hush',
            ]),
            text: text.max(90),
          })
          .strict(),
      )
      .min(3)
      .max(10),
  })
  .strict()
  .superRefine((play, ctx) => {
    const cast = new Set(play.cast.map(({ who }) => who));
    for (const { who } of play.lines)
      if (!cast.has(who))
        ctx.addIssue({
          code: 'custom',
          message: `${play.id}: „${who}” mówi, ale nie stoi na scenie.`,
        });
  });
export type PuppetPlay = z.infer<typeof playSchema>;
export type PuppetLine = PuppetPlay['lines'][number];

export const puppetsSchema = z
  .object({
    names: z.record(puppet, text),
    plays: z.array(playSchema).min(1),
  })
  .strict();

export const hubPuppets = puppetsSchema.parse(puppetsData);

/** Najnowsza sztuka, na którą pozwala kampania. */
export function currentPlay(
  plays: readonly PuppetPlay[],
  completed: ReadonlySet<string>,
): PuppetPlay {
  const open = plays.filter(
    ({ after }) => after === undefined || completed.has(after),
  );
  return open.at(-1) ?? plays[0]!;
}

export interface PuppetPose {
  /** Przesunięcie wzdłuż sceny i w górę (m). */
  x: number;
  y: number;
  /** Przechył na bok, ukłon i obrót (rad). */
  tilt: number;
  bow: number;
  turn: number;
}

/** Lalka z pogrzebaczem leży przez całą sztukę: nikt jeszcze nie zdecydował, co z nią. */
const LIES: PuppetId = 'tomasz';

/**
 * Teatrzyk na korbę: po wrzuceniu guzika taśma odtwarza sztukę, a kukiełki poruszają się w takt kwestii.
 * Stan to numer kwestii i jej wiek; widok i dymki odczytują go stąd.
 */
export class HubPuppets {
  /** Numer kwestii; `null` = kurtyna stoi, nikt nie gra. */
  line: number | null = null;
  ageS = 0;
  previousAgeS = 0;

  constructor(
    readonly play: PuppetPlay,
    readonly stage: Vec3,
    private readonly t: Tuning['hub'],
    private readonly bus: EventBus,
  ) {}

  get playing(): boolean {
    return this.line !== null;
  }

  lineDurationS(index: number): number {
    const line = this.play.lines[index]!;
    const { puppetLineBaseS, puppetCharS, puppetHushS } = this.t;
    return line.move === 'hush'
      ? puppetHushS
      : puppetLineBaseS + line.text.length * puppetCharS;
  }

  /** Wrzuca guzik; `null`, gdy sztuka już trwa. */
  start(): PuppetLine | null {
    if (this.playing) return null;
    this.emit('crank');
    return this.enter(0);
  }

  /** `line` = nowa kwestia, `end` = ukłony, `left` = widownia wyszła w trakcie. */
  step(dt: number, player: Vec3): PuppetLine | 'end' | 'left' | null {
    if (this.line === null || !(dt > 0) || !Number.isFinite(dt)) return null;
    this.previousAgeS = this.ageS;
    this.ageS += dt;
    const { x, y, z } = this.stage;
    if (
      Math.hypot(player.x - x, player.y - y, player.z - z) > this.t.puppetLeaveM
    ) {
      this.reset();
      return 'left';
    }
    const next = this.line + 1;
    const last = next === this.play.lines.length;
    if (
      this.ageS <
      this.lineDurationS(this.line) + (last ? this.t.puppetEndS : 0)
    )
      return null;
    if (!last) return this.enter(next);
    this.reset();
    this.emit('clap');
    return 'end';
  }

  /** Ustawienie lalki; `alpha` interpoluje wiek kwestii między krokami. */
  pose(who: PuppetId, alpha = 1): PuppetPose {
    const t = this.t;
    const home = this.play.cast.find((c) => c.who === who)?.x ?? 0;
    const pose: PuppetPose = { x: home, y: 0, tilt: 0, bow: 0, turn: 0 };
    if (who === LIES) {
      pose.tilt = t.puppetFallRad;
      return pose;
    }
    const { line } = this;
    if (line === null) return pose;
    const age = this.previousAgeS + (this.ageS - this.previousAgeS) * alpha;
    const fell = this.play.lines
      .slice(0, line)
      .some((l) => l.who === who && l.move === 'fall');
    if (fell) {
      pose.tilt = t.puppetFallRad;
      return pose;
    }
    const current = this.play.lines[line]!;
    const speaker = this.play.cast.find((c) => c.who === current.who)!.x;
    if (current.who !== who) {
      // Słuchacze zwracają się do mówiącej lalki.
      pose.turn =
        Math.sign(speaker - home) * t.puppetTurnRad * Math.min(1, age / 0.3);
      return pose;
    }
    if (current.move === 'hush') return pose;
    const u = Math.min(1, age / this.lineDurationS(line));
    // Każda mówiąca lalka podskakuje w rytmie słów, dopóki kwestia trwa.
    const talk =
      u < 0.8 ? Math.abs(Math.sin(age * t.puppetTalkHz * Math.PI)) : 0;
    pose.y = talk * t.puppetTalkM;
    const wave = Math.sin(Math.PI * Math.min(1, age / t.puppetMoveS));
    if (current.move === 'hop') pose.y += wave * t.puppetHopM;
    else if (current.move === 'bow') pose.bow = wave * t.puppetBowRad;
    else if (current.move === 'shake')
      pose.tilt =
        Math.sin(age * t.puppetShakeHz * Math.PI * 2) * wave * t.puppetShakeRad;
    else if (current.move === 'charge') {
      const target = this.play.cast.find((c) => c.who === 'maszt')?.x ?? home;
      pose.x += (target - home) * wave * t.puppetChargeReach;
      pose.tilt = -Math.sign(target - home) * wave * t.puppetShakeRad;
    } else if (current.move === 'fall') {
      const k = Math.min(1, age / t.puppetFallS);
      pose.tilt = k * k * t.puppetFallRad;
    }
    return pose;
  }

  private enter(index: number): PuppetLine {
    this.line = index;
    this.ageS = this.previousAgeS = 0;
    const line = this.play.lines[index]!;
    if (line.move !== 'hush')
      this.emit(line.move === 'fall' ? 'puppetFall' : 'puppet');
    return line;
  }

  private reset(): void {
    this.line = null;
    this.ageS = this.previousAgeS = 0;
  }

  private emit(kind: 'crank' | 'puppet' | 'puppetFall' | 'clap'): void {
    this.bus.emit('hub_toy', { kind, point: { ...this.stage } });
  }
}
