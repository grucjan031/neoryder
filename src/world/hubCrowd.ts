import { z } from 'zod';
import crowdData from '../data/hub/crowd.json';
import crowdTextData from '../data/hub/crowd.pl.json';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { wrapAngle } from './hubNpcs';
import type { HubFocusBox } from './hubStations';

/** Pozy i czynności tłumu; każda jest wypalana do tekstury kości (`src/scenes/hubCrowdView.ts`). */
export const CROWD_CLIPS = [
  'idle',
  'talk',
  'atEase',
  'work',
  'pick',
  'kneel',
  'crouch',
  'sit',
  'sitTalk',
  'eat',
  'type',
  'phone',
  'read',
  'lie',
  'jab',
  'blade',
  'cheer',
  'aim',
  'guard',
  'hold',
  'walk',
  'jog',
  'march',
  'carry',
  'bear',
  'push',
  'dance',
] as const;
export type CrowdClip = (typeof CROWD_CLIPS)[number];

/** Rekwizyty niesione przez tłum. */
export const CROWD_PROPS = [
  'rifle',
  'crate',
  'sack',
  'bowl',
  'papers',
  'satchel',
  'baton',
  'stretcher',
  'blanket',
  'cart',
] as const;
export type CrowdProp = (typeof CROWD_PROPS)[number];

const finite = z.number().finite();
const positive = finite.positive();
const id = z.string().regex(/^[a-z0-9_]+$/);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const point = { x: finite, y: finite, z: finite };

const person = {
  /** Sylwetka z `casts`. */
  cast: id,
  prop: z.enum(CROWD_PROPS).optional(),
  scale: positive.optional(),
  /** Odcień ubrania (mnożnik jasności i barwy), żeby ta sama sylwetka nie wyglądała na klona. */
  tint: color.optional(),
};

const figureSchema = z
  .object({
    ...person,
    ...point,
    /** Kierunek patrzenia (stopnie, 0 = +Z). */
    yaw: finite,
    clip: z.enum(CROWD_CLIPS),
    group: id,
    /** Najmniejszy stan osobowy ruchu, przy którym ta osoba tu jest. */
    from: z.number().int().nonnegative(),
    /** Faza animacji 0–1; ta sama w szeregu ćwiczących. */
    phase: z.number().min(0).max(1).optional(),
    /** Poza zasięgiem gracza (dach wagonu): bez kolizji i zagadywania. */
    far: z.boolean().optional(),
  })
  .strict();
export type CrowdFigureDef = z.infer<typeof figureSchema>;

const laneSchema = z
  .object({
    id,
    group: id,
    /** Zamknięta pętla. */
    points: z
      .array(
        z
          .object({
            ...point,
            stop: z
              .object({
                s: positive,
                clip: z.enum(CROWD_CLIPS).optional(),
                yaw: finite.optional(),
                /** Za ścianą albo za drzwiami: idący znika na czas postoju. */
                hidden: z.boolean().optional(),
                /** Podnosi albo odkłada ładunek; bez niego idzie zwykłym krokiem. */
                cargo: z.enum(['load', 'unload']).optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .min(3),
    speed: positive,
    walkers: z
      .array(
        z
          .object({
            from: z.number().int().nonnegative(),
            /** Miejsce startu na pętli 0–1. */
            at: z.number().min(0).max(1),
            clip: z.enum(CROWD_CLIPS),
            /** Jedna osoba albo sztywny zespół (nosze: dwoje niosących i ranny). */
            team: z
              .array(
                z
                  .object({
                    ...person,
                    clip: z.enum(CROWD_CLIPS).optional(),
                    /** Ranny na noszach: jest tylko wtedy, gdy zespół niesie ładunek. */
                    cargo: z.boolean().optional(),
                    dx: finite.optional(),
                    dy: finite.optional(),
                    dz: finite.optional(),
                  })
                  .strict(),
              )
              .min(1),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type CrowdLaneDef = z.infer<typeof laneSchema>;

const lookSchema = z
  .object({
    accent: z.enum(['amber', 'green', 'violet', 'blue', 'white']),
    look: z
      .object({
        girth: positive,
        torso: z.enum(['none', 'vest', 'apron', 'jacket', 'hoodie', 'coat']),
        prop: z.string().min(1),
        colors: z.object({ outer: color, shirt: color, pants: color }).strict(),
      })
      .strict(),
  })
  .strict();

export const hubCrowdSchema = z
  .object({
    layoutId: z.string().min(1),
    casts: z.record(id, lookSchema),
    figures: z.array(figureSchema),
    lanes: z.array(laneSchema),
  })
  .strict()
  .superRefine(({ casts, figures, lanes }, ctx) => {
    const people = [
      ...figures,
      ...lanes.flatMap(({ walkers }) => walkers.flatMap(({ team }) => team)),
    ];
    for (const { cast } of people)
      if (!casts[cast])
        ctx.addIssue({
          code: 'custom',
          path: ['casts'],
          message: `Nieznana sylwetka: ${cast}.`,
        });
  });
export type HubCrowdDef = z.infer<typeof hubCrowdSchema>;
export const hubCrowd = hubCrowdSchema.parse(crowdData);

const line = z.string().trim().min(1);
export const hubCrowdTextsSchema = z
  .object({
    /** Grupa z `crowd.json` → podpis dymka i kwestie; `late` dochodzą od etapu ruchu. */
    groups: z.array(
      z
        .object({
          id,
          name: line,
          lines: z.array(line).min(3),
          late: z
            .object({
              stage: z.number().int().min(2),
              lines: z.array(line).min(1),
            })
            .strict()
            .optional(),
        })
        .strict(),
    ),
    megaphone: z
      .object({
        name: line,
        lines: z.array(line).min(4),
        late: z
          .object({
            stage: z.number().int().min(2),
            lines: z.array(line).min(1),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();
export type HubCrowdTexts = z.infer<typeof hubCrowdTextsSchema>;
export const hubCrowdTexts = hubCrowdTextsSchema.parse(crowdTextData);

/** Pozy, w których człowiek siedzi, leży albo klęczy: tułów się nie obraca, najwyżej głowa. */
const FIXED: ReadonlySet<CrowdClip> = new Set([
  'sit',
  'sitTalk',
  'eat',
  'type',
  'lie',
  'kneel',
  'crouch',
]);
/** Zajęci: nie odwracają się do gracza. */
const BUSY: ReadonlySet<CrowdClip> = new Set([
  'lie',
  'jab',
  'blade',
  'aim',
  'kneel',
  'dance',
]);
const LOW: ReadonlySet<CrowdClip> = new Set([
  'sit',
  'sitTalk',
  'eat',
  'type',
  'kneel',
  'crouch',
]);

export const crowdHeight = (clip: CrowdClip, scale = 1): number =>
  (clip === 'lie' ? 0.35 : LOW.has(clip) ? 1.3 : 1.78) * scale;

/** Jedna widoczna osoba; widok czyta stan, symulacja go zmienia. */
export interface CrowdPerson {
  readonly id: number;
  readonly cast: string;
  readonly group: string;
  readonly prop: CrowdProp | null;
  readonly scale: number;
  readonly tint: string;
  readonly phase: number;
  readonly far: boolean;
  readonly position: Vec3;
  readonly previous: Vec3;
  baseYaw: number;
  yaw: number;
  previousYaw: number;
  /** Obrót głowy względem tułowia (rad). */
  headYaw: number;
  clip: CrowdClip;
  hidden: boolean;
  /** Rekwizyt jest teraz w rękach. */
  holding: boolean;
  /** Idący: kolizję prowadzi `walker`. */
  readonly walker: CrowdWalker | null;
  readonly focus: HubFocusBox;
}

/** Idący po pętli; stan serializowalny. */
export interface CrowdWalker {
  readonly lane: number;
  readonly def: CrowdLaneDef['walkers'][number];
  /** Odległość od początku pętli (m). */
  s: number;
  segment: number;
  pauseS: number;
  /** Jest w ruchu w tym kroku. */
  moving: boolean;
  loaded: boolean;
  yaw: number;
  readonly position: Vec3;
  readonly people: CrowdPerson[];
}

interface Lane {
  def: CrowdLaneDef;
  /** Odległości punktów od początku i długość całej pętli. */
  marks: number[];
  length: number;
  walkers: CrowdWalker[];
}

const LEVEL_M = 1.4;

function measure(def: CrowdLaneDef): { marks: number[]; length: number } {
  const marks = [0];
  def.points.forEach((p, i) => {
    const q = def.points[(i + 1) % def.points.length]!;
    marks.push(marks[i]! + Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
  });
  return { marks, length: marks.pop()! };
}

/**
 * Tłum Kamiennej Dolnej: stojący na swoich miejscach i idący po pętlach. Bez obiektów Three.js i bez
 * fizyki; kto jest obecny, zależy wyłącznie od stanu osobowego ruchu.
 */
export class HubCrowd {
  readonly people: CrowdPerson[] = [];
  readonly walkers: CrowdWalker[] = [];
  private readonly lanes: Lane[];
  /** Kto właśnie mówi (id osoby) i jak długo jeszcze. */
  speaking: { id: number; left: number } | null = null;
  private readonly said = new Map<string, number>();

  constructor(
    def: HubCrowdDef,
    readonly headcount: number,
    private readonly rng: Rng,
    private readonly tuning: Tuning['hub'],
  ) {
    const add = (
      p: { cast: string; prop?: CrowdProp; scale?: number; tint?: string },
      at: Vec3,
      yawDeg: number,
      clip: CrowdClip,
      group: string,
      extra: { phase?: number; far?: boolean; walker?: CrowdWalker },
    ): CrowdPerson => {
      const yaw = (yawDeg * Math.PI) / 180;
      const scale = p.scale ?? 1;
      const height = crowdHeight(clip, scale);
      const person: CrowdPerson = {
        id: this.people.length,
        cast: p.cast,
        group,
        prop: p.prop ?? null,
        scale,
        tint: p.tint ?? '#ffffff',
        phase: extra.phase ?? rng.next(),
        far: extra.far ?? false,
        position: { ...at },
        previous: { ...at },
        baseYaw: yaw,
        yaw,
        previousYaw: yaw,
        headYaw: 0,
        clip,
        hidden: false,
        holding: true,
        walker: extra.walker ?? null,
        focus: {
          position: { x: at.x, y: at.y + height / 2, z: at.z },
          size: { x: 0.7, y: height, z: 0.7 },
        },
      };
      this.people.push(person);
      return person;
    };
    for (const f of def.figures)
      if (headcount >= f.from)
        add(f, { x: f.x, y: f.y, z: f.z }, f.yaw, f.clip, f.group, f);
    this.lanes = [];
    def.lanes.forEach((laneDef, index) => {
      const lane: Lane = { def: laneDef, ...measure(laneDef), walkers: [] };
      this.lanes.push(lane);
      for (const w of laneDef.walkers) {
        if (headcount < w.from) continue;
        const walker: CrowdWalker = {
          lane: index,
          def: w,
          s: w.at * lane.length,
          segment: 0,
          pauseS: 0,
          moving: true,
          loaded: true,
          yaw: 0,
          position: { x: 0, y: 0, z: 0 },
          people: [],
        };
        this.place(lane, walker);
        const a = laneDef.points[walker.segment]!;
        const b = laneDef.points[(walker.segment + 1) % laneDef.points.length]!;
        walker.yaw = Math.atan2(b.x - a.x, b.z - a.z);
        for (const member of w.team)
          walker.people.push(
            add(
              member,
              walker.position,
              0,
              member.clip ?? w.clip,
              laneDef.group,
              { walker },
            ),
          );
        walker.loaded = this.loadedAt(laneDef, walker.segment);
        this.pose(walker);
        this.formation(walker);
        for (const p of walker.people) {
          Object.assign(p.previous, p.position);
          p.previousYaw = p.yaw;
        }
        lane.walkers.push(walker);
        this.walkers.push(walker);
      }
    });
  }

  /** Czy zespół zaczyna trasę z ładunkiem: rozstrzyga ostatni miniony postój. */
  private loadedAt({ points }: CrowdLaneDef, segment: number): boolean {
    for (let i = 0; i < points.length; i++) {
      const at = (segment - i + points.length) % points.length;
      const cargo = points[at]!.stop?.cargo;
      if (cargo) return cargo === 'load';
    }
    return true;
  }

  /** Punkt pętli dla `walker.s`. */
  private place(lane: Lane, walker: CrowdWalker): void {
    const { marks, length, def } = lane;
    let i = marks.length - 1;
    while (i > 0 && marks[i]! > walker.s) i--;
    walker.segment = i;
    const a = def.points[i]!;
    const b = def.points[(i + 1) % def.points.length]!;
    const span = (marks[i + 1] ?? length) - marks[i]!;
    const t = span > 0 ? (walker.s - marks[i]!) / span : 0;
    walker.position.x = a.x + (b.x - a.x) * t;
    walker.position.y = a.y + (b.y - a.y) * t;
    walker.position.z = a.z + (b.z - a.z) * t;
  }

  private formation(walker: CrowdWalker): void {
    const sin = Math.sin(walker.yaw);
    const cos = Math.cos(walker.yaw);
    walker.people.forEach((person, i) => {
      const { dx = 0, dy = 0, dz = 0 } = walker.def.team[i]!;
      person.position.x = walker.position.x + cos * dx + sin * dz;
      person.position.y = walker.position.y + dy;
      person.position.z = walker.position.z - sin * dx + cos * dz;
      person.yaw = person.baseYaw = walker.yaw;
      person.focus.position.x = person.position.x;
      person.focus.position.y =
        person.position.y + crowdHeight(person.clip, person.scale) / 2;
      person.focus.position.z = person.position.z;
    });
  }

  /** `player` = środek kapsuły; `feet` = wysokość stóp; `others` = mieszkańcy, których się omija. */
  step(
    dt: number,
    player: Vec3,
    feet: number,
    others: readonly Readonly<Vec3>[] = [],
  ): void {
    if (!(dt > 0)) return;
    if (this.speaking && (this.speaking.left -= dt) <= 0) this.speaking = null;
    for (const p of this.people) {
      p.previousYaw = p.yaw;
      if (p.walker) {
        p.previous.x = p.position.x;
        p.previous.y = p.position.y;
        p.previous.z = p.position.z;
      } else this.look(p, dt, player, feet);
    }
    this.lanes.forEach((lane) => {
      for (const walker of lane.walkers)
        this.walk(lane, walker, dt, player, feet, others);
    });
  }

  private look(p: CrowdPerson, dt: number, player: Vec3, feet: number): void {
    const t = this.tuning;
    const dx = player.x - p.position.x;
    const dz = player.z - p.position.z;
    const talking = this.speaking?.id === p.id;
    const near =
      !BUSY.has(p.clip) &&
      Math.hypot(dx, dz) < (talking ? t.crowdTalkM * 2 : t.crowdLookM) &&
      Math.abs(feet - p.position.y) < LEVEL_M;
    const wanted = near ? wrapAngle(Math.atan2(dx, dz) - p.baseYaw) : 0;
    const limit = near && !FIXED.has(p.clip) ? t.crowdTurnMaxRad : 0;
    // Obserwuje głową, a tułów dokłada tylko to, czego głowa nie sięga; rozmówca staje przodem.
    const reach = talking ? 0.2 : t.npcHeadMaxRad;
    const bodyGoal =
      p.baseYaw +
      Math.max(
        -limit,
        Math.min(
          limit,
          Math.sign(wanted) * Math.max(0, Math.abs(wanted) - reach),
        ),
      );
    const step = t.npcTurnSpeedRadS * dt;
    const bodyDelta = wrapAngle(bodyGoal - p.yaw);
    p.yaw += Math.max(-step, Math.min(step, bodyDelta));
    const headGoal = near
      ? Math.max(
          -t.npcHeadMaxRad,
          Math.min(t.npcHeadMaxRad, wrapAngle(p.baseYaw + wanted - p.yaw)),
        )
      : 0;
    p.headYaw += Math.max(-step * 2, Math.min(step * 2, headGoal - p.headYaw));
  }

  private walk(
    lane: Lane,
    walker: CrowdWalker,
    dt: number,
    player: Vec3,
    feet: number,
    others: readonly Readonly<Vec3>[],
  ): void {
    const t = this.tuning;
    const { points } = lane.def;
    walker.moving = false;
    if (walker.pauseS > 0) {
      walker.pauseS -= dt;
      const stop = points[walker.segment]!.stop;
      if (stop?.yaw !== undefined)
        this.turn(walker, (stop.yaw * Math.PI) / 180, dt);
      if (stop?.hidden && walker.pauseS <= 0) {
        // Nie wychodzi graczowi przed nosem.
        const near =
          Math.hypot(
            player.x - walker.position.x,
            player.z - walker.position.z,
          ) < t.crowdDoorM;
        if (near) walker.pauseS = dt;
      }
      if (walker.pauseS <= 0 && stop?.cargo)
        walker.loaded = stop.cargo === 'load';
      this.pose(walker, stop?.clip);
      this.formation(walker);
      return;
    }
    const next = points[(walker.segment + 1) % points.length]!;
    const dx = next.x - walker.position.x;
    const dz = next.z - walker.position.z;
    if (this.blocked(lane, walker, dx, dz, player, feet, others)) {
      this.pose(walker);
      this.formation(walker);
      return;
    }
    walker.moving = true;
    const mark = lane.marks[walker.segment + 1] ?? lane.length;
    const s = walker.s + lane.def.speed * dt;
    if (s >= mark) {
      const arrived = (walker.segment + 1) % points.length;
      walker.s = arrived === 0 ? 0 : mark;
      this.place(lane, walker);
      walker.segment = arrived;
      const { stop } = points[arrived]!;
      if (stop) {
        walker.pauseS = stop.s;
      }
    } else {
      walker.s = s;
      this.place(lane, walker);
      this.turn(walker, Math.atan2(dx, dz), dt);
    }
    this.pose(walker);
    this.formation(walker);
  }

  private turn(walker: CrowdWalker, yaw: number, dt: number): void {
    const step = this.tuning.crowdWalkTurnRadS * dt;
    const delta = wrapAngle(yaw - walker.yaw);
    walker.yaw += Math.max(-step, Math.min(step, delta));
  }

  /** Niosący nie wypuszcza ładunku na postoju, idący po prostu staje. */
  private pose(walker: CrowdWalker, stop?: CrowdClip): void {
    const away =
      walker.pauseS > 0 &&
      this.lanes[walker.lane]!.def.points[walker.segment]!.stop?.hidden ===
        true;
    walker.people.forEach((person, i) => {
      const member = walker.def.team[i]!;
      const full = member.clip ?? walker.def.clip;
      person.holding = walker.loaded || !BURDENED.has(full);
      person.hidden = away || (member.cargo === true && !walker.loaded);
      if (member.cargo) return;
      const move = person.holding ? full : 'walk';
      person.clip = walker.moving ? move : (stop ?? STANDING[move] ?? move);
    });
  }

  /** Ktoś stoi na drodze: gracz, poprzednik z tej samej pętli albo idący z pętli o pierwszeństwie. */
  private blocked(
    lane: Lane,
    walker: CrowdWalker,
    dx: number,
    dz: number,
    player: Vec3,
    feet: number,
    others: readonly Readonly<Vec3>[],
  ): boolean {
    const t = this.tuning;
    const length = Math.hypot(dx, dz) || 1;
    const reach = this.half(walker);
    const ahead = (x: number, z: number, radius: number): boolean => {
      const ox = x - walker.position.x;
      const oz = z - walker.position.z;
      const along = (ox * dx + oz * dz) / length;
      const side = Math.abs(ox * dz - oz * dx) / length;
      return along > 0 && along < reach + radius && side < t.crowdLaneHalfM;
    };
    if (
      Math.abs(feet - walker.position.y) < LEVEL_M &&
      ahead(player.x, player.z, t.crowdYieldM)
    )
      return true;
    for (const other of others)
      if (
        Math.abs(other.y - walker.position.y) < LEVEL_M &&
        ahead(other.x, other.z, t.crowdYieldM)
      )
        return true;
    for (const other of lane.walkers) {
      if (other === walker) continue;
      let gap = other.s - walker.s;
      if (gap < 0) gap += lane.length;
      if (gap < reach + this.half(other) + t.crowdGapM && gap < lane.length / 2)
        return true;
    }
    for (const other of this.walkers) {
      if (other.lane >= walker.lane || other.people[0]?.hidden) continue;
      if (Math.abs(other.position.y - walker.position.y) > LEVEL_M) continue;
      if (
        ahead(
          other.position.x,
          other.position.z,
          this.half(other) + t.crowdGapM,
        )
      )
        return true;
    }
    return false;
  }

  /** Połowa długości zespołu: nosze zajmują więcej miejsca niż jedna osoba. */
  private half(walker: CrowdWalker): number {
    return Math.max(...walker.def.team.map(({ dz = 0 }) => Math.abs(dz)));
  }

  /** Bieżąca prędkość idącego (m/s): z niej wynika tempo kroku. */
  speedOf(walker: CrowdWalker): number {
    return walker.moving ? this.lanes[walker.lane]!.def.speed : 0;
  }

  /** Najbliższa osoba, która może się odezwać do gracza. */
  nearest(player: Vec3, feet: number, radiusM: number): CrowdPerson | null {
    let best: CrowdPerson | null = null;
    let bestM = radiusM;
    for (const p of this.people) {
      if (p.far || p.hidden || p.clip === 'lie') continue;
      if (Math.abs(feet - p.position.y) > LEVEL_M) continue;
      const distance = Math.hypot(
        player.x - p.position.x,
        player.z - p.position.z,
      );
      if (distance < bestM) {
        best = p;
        bestM = distance;
      }
    }
    return best;
  }

  /** Następna kwestia grupy: w losowej kolejności, bez powtórki, dopóki są inne. */
  say(
    person: CrowdPerson,
    stage: number,
    seconds: (text: string) => number,
    texts: HubCrowdTexts = hubCrowdTexts,
  ): { name: string; text: string } | null {
    const group = texts.groups.find((g) => g.id === person.group);
    if (!group) return null;
    const lines = [
      ...group.lines,
      ...(group.late && stage >= group.late.stage ? group.late.lines : []),
    ];
    let turn = this.said.get(group.id);
    turn = turn === undefined ? this.rng.int(0, lines.length - 1) : turn + 1;
    this.said.set(group.id, turn);
    const text = lines[turn % lines.length]!;
    this.speaking = { id: person.id, left: seconds(text) };
    return { name: group.name, text };
  }
}

/** Chody z ładunkiem w rękach: bez niego człowiek idzie zwykłym krokiem. */
const BURDENED: ReadonlySet<CrowdClip> = new Set(['carry', 'bear', 'push']);
const STANDING: Partial<Record<CrowdClip, CrowdClip>> = {
  walk: 'idle',
  jog: 'idle',
  march: 'guard',
  carry: 'hold',
  bear: 'atEase',
  push: 'idle',
};
