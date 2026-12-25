import { z } from 'zod';
import crowdData from '../data/hub/crowd.json';
import crowdTextData from '../data/hub/crowd.pl.json';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import {
  easeShift,
  freshPassing,
  keepOff,
  mustHalt,
  passAside,
  standAside,
} from './hubGiveWay';
import type { FreeFloor, Passing, Shift } from './hubGiveWay';
import { wrapAngle } from './hubNpcs';
import { lookDirection, rayAabbDistance } from './hubStations';
import type { HubFocusBox } from './hubStations';

/** Pozy i czynności tłumu; każda jest wypalana do tekstury kości (`src/scenes/hubCrowdView.ts`). */
export const CROWD_CLIPS = [
  'idle',
  'talk',
  'atEase',
  'folded',
  'hips',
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

/** Stoją luzem, więc robią graczowi miejsce; reszta jest przy robocie albo przy meblu. */
const LOOSE: ReadonlySet<CrowdClip> = new Set([
  'idle',
  'talk',
  'atEase',
  'folded',
  'hips',
  'phone',
  'read',
  'cheer',
  'guard',
]);
/** Krok w bok ma sens tylko z pustymi rękami albo z bronią; z kartkami w dłoniach osoba przesuwa się w swojej pozie. */
const stepClip = (p: CrowdPerson): CrowdClip | null =>
  p.prop === 'rifle'
    ? 'march'
    : p.prop === null || p.prop === 'satchel'
      ? 'walk'
      : null;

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
  /** Prędkość w kierunku, w którym patrzy (m/s, ujemna = cofa się): z niej wynika tempo kroku. */
  strideMs: number;
  /** Stojący luzem: jego miejsce, poza i chwilowe odsunięcie przed graczem. */
  readonly stand: {
    readonly home: Vec3;
    readonly clip: CrowdClip;
    readonly shift: Shift;
  } | null;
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
  /** Punkt na trasie; `position` jest od niego odsunięte, gdy ktoś mija gracza. */
  readonly base: Vec3;
  readonly shift: Shift;
  readonly passing: Passing;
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
        strideMs: 0,
        stand:
          !extra.walker && !extra.far && LOOSE.has(clip)
            ? { home: { ...at }, clip, shift: { x: 0, z: 0 } }
            : null,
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
          base: { x: 0, y: 0, z: 0 },
          shift: { x: 0, z: 0 },
          passing: freshPassing(),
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
    walker.base.x = a.x + (b.x - a.x) * t;
    walker.base.y = a.y + (b.y - a.y) * t;
    walker.base.z = a.z + (b.z - a.z) * t;
    this.settle(walker);
  }

  private settle({ position, base, shift }: CrowdWalker): void {
    position.x = base.x + shift.x;
    position.y = base.y;
    position.z = base.z + shift.z;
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

  /**
   * `player` = środek kapsuły; `feet` = wysokość stóp; `others` = mieszkańcy, których się omija; `free` mówi,
   * ile jest miejsca obok (bez niego wszędzie jest wolno).
   */
  step(
    dt: number,
    player: Vec3,
    feet: number,
    others: readonly Readonly<Vec3>[] = [],
    free: FreeFloor<CrowdPerson> = (_who, _from, _dx, _dz, reach) => reach,
  ): void {
    if (!(dt > 0)) return;
    if (this.speaking && (this.speaking.left -= dt) <= 0) this.speaking = null;
    for (const p of this.people) {
      p.previousYaw = p.yaw;
      if (p.walker) {
        p.previous.x = p.position.x;
        p.previous.y = p.position.y;
        p.previous.z = p.position.z;
      } else {
        this.look(p, dt, player, feet);
        this.makeRoom(p, dt, player, feet, free);
      }
    }
    this.lanes.forEach((lane) => {
      for (const walker of lane.walkers) {
        const { s, segment, pauseS, shift, yaw } = walker;
        const { x, z } = shift;
        this.walk(lane, walker, dt, player, feet, others, free);
        if (this.clearOfPlayer(walker, dt, player, feet, free)) continue;
        // Nie ma dokąd się odsunąć: cały krok przepada.
        Object.assign(walker, { s, segment, pauseS, yaw, moving: false });
        shift.x = x;
        shift.z = z;
        this.place(lane, walker);
        walker.segment = segment;
        this.pose(walker);
        this.formation(walker);
      }
    });
  }

  /** Stojący luzem cofa się o krok, gdy gracz podchodzi za blisko, i wraca, gdy odejdzie. */
  private makeRoom(
    p: CrowdPerson,
    dt: number,
    player: Vec3,
    feet: number,
    free: FreeFloor<CrowdPerson>,
  ): void {
    const { stand, position, previous } = p;
    if (!stand) return;
    previous.x = position.x;
    previous.z = position.z;
    const { home, shift } = stand;
    const near =
      Math.hypot(player.x - home.x, player.z - home.z) <
      this.tuning.crowdClearM + this.tuning.crowdReturnM;
    if (!near && shift.x === 0 && shift.z === 0) return;
    const target =
      Math.abs(feet - home.y) < LEVEL_M
        ? standAside(home, shift, player, this.tuning, (dx, dz, reach) =>
            free(p, home, dx, dz, reach),
          )
        : { x: 0, z: 0 };
    const moved = easeShift(shift, target, this.tuning.crowdStepMs * dt);
    position.x = p.focus.position.x = home.x + shift.x;
    position.z = p.focus.position.z = home.z + shift.z;
    this.stride(p, position.x - previous.x, position.z - previous.z, dt);
    const left = Math.hypot(target.x - shift.x, target.z - shift.z);
    p.clip =
      moved > 0 && left > 0.02 ? (stepClip(p) ?? stand.clip) : stand.clip;
  }

  /** Tempo kroku z drogi przebytej w tym takcie: przód, tył albo krok w bok. */
  private stride(p: CrowdPerson, dx: number, dz: number, dt: number): void {
    const forward = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw);
    const speed = Math.hypot(dx, dz) / dt;
    p.strideMs = forward < -0.2 * speed * dt ? -speed : speed;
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
    free: FreeFloor<CrowdPerson>,
  ): void {
    const t = this.tuning;
    const { points } = lane.def;
    const lead = walker.people[0]!;
    const level = Math.abs(feet - walker.base.y) < LEVEL_M;
    const room = (
      from: Readonly<Vec3>,
      dx: number,
      dz: number,
      reach: number,
    ): number => free(lead, from, dx, dz, reach);
    walker.moving = false;
    if (walker.pauseS > 0) {
      const aside =
        level && !lead.hidden && STEADY.has(lead.clip)
          ? standAside(walker.base, walker.shift, player, t, (dx, dz, reach) =>
              room(walker.base, dx, dz, reach),
            )
          : { x: 0, z: 0 };
      easeShift(walker.shift, aside, t.crowdStepMs * dt);
      this.settle(walker);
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
      // Ładunek zmienia właściciela w trakcie postoju, a nie w chwili ruszenia.
      if (
        stop?.cargo &&
        walker.pauseS <= Math.min(stop.s / 2, t.crowdCargoS[stop.cargo])
      )
        walker.loaded = stop.cargo === 'load';
      this.pose(walker, stop?.clip);
      this.formation(walker);
      return;
    }
    const next = points[(walker.segment + 1) % points.length]!;
    const dx = next.x - walker.base.x;
    const dz = next.z - walker.base.z;
    const straightM = Math.hypot(dx, dz);
    const hx = straightM > 1e-6 ? dx / straightM : Math.sin(walker.yaw);
    const hz = straightM > 1e-6 ? dz / straightM : Math.cos(walker.yaw);
    const half = this.half(walker);
    let halt = false;
    let lateral = 0;
    if (level) {
      const plan = passAside(
        walker.base,
        hx,
        hz,
        player,
        walker.passing,
        {
          lookM: half + t.crowdAsideLookM + lane.def.speed,
          behindM: half + t.crowdClearM + 0.2,
          straightM,
        },
        t,
        room,
      );
      lateral = plan.lateral;
      const now = walker.shift.x * hz - walker.shift.z * hx;
      const at =
        (player.x - walker.base.x) * hz - (player.z - walker.base.z) * hx;
      halt = mustHalt(plan, now, at, walker.passing, half, t);
    } else walker.passing.halted = false;
    // Zagadnięty przystaje i słucha; biegnący kurier odpowiada w biegu.
    const asked =
      walker.def.clip !== 'jog' &&
      walker.people.some(({ id }) => id === this.speaking?.id);
    const [fromX, fromZ] = [walker.shift.x, walker.shift.z];
    easeShift(
      walker.shift,
      asked && level
        ? standAside(walker.base, walker.shift, player, t, (x, z, reach) =>
            room(walker.base, x, z, reach),
          )
        : { x: hz * lateral, z: -hx * lateral },
      t.crowdStepMs * dt,
    );
    const vx = (walker.shift.x - fromX) / dt;
    const vz = (walker.shift.z - fromZ) / dt;
    const sideMs = Math.hypot(vx, vz);
    if (halt || asked || this.blocked(lane, walker, hx, hz, others)) {
      this.settle(walker);
      walker.moving = sideMs > 0.2;
      if (walker.moving && half === 0)
        this.turn(walker, Math.atan2(vx, vz), dt);
      else if (asked)
        this.turn(
          walker,
          Math.atan2(
            player.x - walker.position.x,
            player.z - walker.position.z,
          ),
          dt,
        );
      this.pose(walker, undefined, sideMs);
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
      this.turn(
        walker,
        // Długi zespół idzie bokiem: obrót wprowadziłby jego koniec prosto na gracza.
        half > 0
          ? Math.atan2(hx, hz)
          : Math.atan2(hx * lane.def.speed + vx, hz * lane.def.speed + vz),
        dt,
      );
    }
    this.pose(walker, undefined, Math.hypot(lane.def.speed, sideMs));
    this.formation(walker);
  }

  /** Po kroku nikt z zespołu nie jest za blisko gracza; `false` = krok trzeba cofnąć. */
  private clearOfPlayer(
    walker: CrowdWalker,
    dt: number,
    player: Vec3,
    feet: number,
    free: FreeFloor<CrowdPerson>,
  ): boolean {
    const { passing, people, base, shift, position } = walker;
    const t = this.tuning;
    let ok = true;
    if (Math.abs(feet - base.y) < LEVEL_M && !people[0]!.hidden) {
      const gap = (p: Vec3): number =>
        Math.hypot(p.x - player.x, p.z - player.z);
      const nearest = people.reduce((a, b) =>
        gap(b.position) < gap(a.position) ? b : a,
      );
      if (gap(nearest.position) < t.crowdKeepM) {
        ok = keepOff(
          base,
          shift,
          {
            x: nearest.position.x - position.x,
            z: nearest.position.z - position.z,
          },
          gap(nearest.previous),
          player,
          t.crowdStepMs * dt,
          t,
          (dx, dz, reach) => free(people[0]!, base, dx, dz, reach),
        );
        if (ok) {
          this.settle(walker);
          this.formation(walker);
        }
      }
    }
    passing.stuckS = passing.halted || !ok ? passing.stuckS + dt : 0;
    return ok;
  }

  private turn(walker: CrowdWalker, yaw: number, dt: number): void {
    const step = this.tuning.crowdWalkTurnRadS * dt;
    const delta = wrapAngle(yaw - walker.yaw);
    walker.yaw += Math.max(-step, Math.min(step, delta));
  }

  /** Niosący nie wypuszcza ładunku na postoju, idący po prostu staje. */
  private pose(walker: CrowdWalker, stop?: CrowdClip, speedMs = 0): void {
    const away =
      walker.pauseS > 0 &&
      this.lanes[walker.lane]!.def.points[walker.segment]!.stop?.hidden ===
        true;
    walker.people.forEach((person, i) => {
      const member = walker.def.team[i]!;
      const full = member.clip ?? walker.def.clip;
      person.holding = walker.loaded || !BURDENED.has(full);
      person.hidden = away || (member.cargo === true && !walker.loaded);
      person.strideMs = walker.moving ? speedMs : 0;
      if (member.cargo) return;
      const move = person.holding ? full : 'walk';
      // Skrzynia w rękach: dopóki jej nie odstawi, stoi z nią, a nie sięga pustą dłonią do półki.
      const still =
        move === 'carry' ? STANDING.carry! : (stop ?? STANDING[move] ?? move);
      person.clip = walker.moving ? move : still;
    });
  }

  /** Ktoś inny niż gracz stoi na drodze: mieszkaniec, poprzednik z pętli albo idący z pętli o pierwszeństwie. */
  private blocked(
    lane: Lane,
    walker: CrowdWalker,
    hx: number,
    hz: number,
    others: readonly Readonly<Vec3>[],
  ): boolean {
    const t = this.tuning;
    const reach = this.half(walker);
    const ahead = (x: number, z: number, radius: number): boolean => {
      const ox = x - walker.position.x;
      const oz = z - walker.position.z;
      const along = ox * hx + oz * hz;
      const side = Math.abs(ox * hz - oz * hx);
      return along > 0 && along < reach + radius && side < t.crowdLaneHalfM;
    };
    for (const other of others)
      if (
        Math.abs(other.y - walker.position.y) < LEVEL_M &&
        ahead(other.x, other.z, t.crowdGapM)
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

  /** Połowa długości zespołu: nosze i pchany wózek zajmują więcej miejsca niż jedna osoba. */
  private half(walker: CrowdWalker): number {
    return Math.max(
      walker.def.clip === 'push' ? CART_M : 0,
      ...walker.def.team.map(({ dz = 0 }) => Math.abs(dz)),
    );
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

  /** Osoba w zasięgu rozmowy, na którą gracz patrzy (kąty w radianach). */
  aimed(
    eye: Vec3,
    yaw: number,
    pitch: number,
    feet: number,
    radiusM: number,
  ): CrowdPerson | null {
    const direction = lookDirection(yaw, pitch);
    let best: CrowdPerson | null = null;
    let bestM = Infinity;
    for (const p of this.people) {
      if (p.far || p.hidden || p.clip === 'lie') continue;
      if (Math.abs(feet - p.position.y) > LEVEL_M) continue;
      if (Math.hypot(eye.x - p.position.x, eye.z - p.position.z) > radiusM)
        continue;
      const distance = rayAabbDistance(
        eye,
        direction,
        p.focus,
        this.tuning.focusPaddingM,
      );
      if (distance === null || distance >= bestM) continue;
      best = p;
      bestM = distance;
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
/** Od środka pchającego do przodu wózka (m). */
const CART_M = 1.5;
/** Na postoju z taką pozą można zejść graczowi z drogi. */
const STEADY: ReadonlySet<CrowdClip> = new Set([...LOOSE, 'hold']);
const STANDING: Partial<Record<CrowdClip, CrowdClip>> = {
  walk: 'idle',
  jog: 'idle',
  march: 'guard',
  carry: 'hold',
  bear: 'atEase',
  push: 'idle',
};
