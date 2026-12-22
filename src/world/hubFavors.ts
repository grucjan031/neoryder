import { z } from 'zod';
import favorData from '../data/hub/favors.pl.json';
import { campaignVisible } from './hubCampaign';

const line = z.string().trim().min(1).max(130);
const lines = z.array(line).min(1);
const id = z.string().regex(/^[a-z0-9_]+$/);

const stepSchema = z
  .object({
    /** Krok zamyka rozmowa z mieszkańcem… */
    npc: id.optional(),
    /** …albo E na punkcie z `favors.spots` układu. */
    spot: id.optional(),
    label: line.optional(),
    name: line.optional(),
    lines,
    /** Co zrobić po tym kroku; ostatni krok nie ma notatki. */
    note: line.optional(),
  })
  .strict()
  .refine(
    (step) =>
      (step.npc === undefined) !== (step.spot === undefined) &&
      (step.spot !== undefined) === (step.label !== undefined) &&
      (step.spot !== undefined) === (step.name !== undefined),
    'Krok ma mieszkańca albo punkt z etykietą i nazwą.',
  );

export const hubFavorsSchema = z.object({
  ui: z
    .object({
      kicker: line,
      done: line,
      list: line,
      empty: line,
      asleep: line,
      away: line,
    })
    .strict(),
  favors: z
    .array(
      z
        .object({
          id,
          title: line,
          after: z.string().min(1).optional(),
          until: z.string().min(1).optional(),
          /** Ile innych spraw trzeba wcześniej załatwić. */
          requires: z.number().int().positive().optional(),
          steps: z.array(stepSchema).min(2),
          /** Ślad, który zostaje na stacji; miejsca w `favors.traces` układu. */
          trace: z.object({ name: line, lines }).strict(),
        })
        .strict()
        .refine(
          ({ steps }) =>
            steps[0]!.npc !== undefined &&
            steps.every(
              ({ note }, i) =>
                (note === undefined) === (i === steps.length - 1),
            ),
          'Sprawę zaczyna mieszkaniec, a każdy krok poza ostatnim ma notatkę.',
        ),
    )
    .min(1),
});
export type HubFavorTexts = z.infer<typeof hubFavorsSchema>;
export type HubFavorDef = HubFavorTexts['favors'][number];
type HubFavorStep = HubFavorDef['steps'][number];

export const hubFavorTexts: HubFavorTexts = hubFavorsSchema.parse(favorData);

/** Sprawa zamknięta działa w bramkach `after` / `until` tekstów jak misja o tym identyfikatorze. */
export const favorToken = (id: string): string => `sprawa-${id}`;

/** Liczba zamkniętych kroków każdej zaczętej sprawy; stan do zapisu w meta. */
export type HubFavorProgress = Record<string, number>;

export function doneFavorTokens(
  progress: Readonly<HubFavorProgress>,
  favors: readonly HubFavorDef[] = hubFavorTexts.favors,
): string[] {
  return favors
    .filter((f) => (progress[f.id] ?? 0) >= f.steps.length)
    .map((f) => favorToken(f.id));
}

export type HubFavorPhase = 'start' | 'step' | 'done';
export interface HubFavorLine {
  favor: string;
  /** Nazwa punktu; przy mieszkańcu `null`. */
  name: string | null;
  text: string;
  /** Ustawione, gdy ta kwestia zamyka krok. */
  phase: HubFavorPhase | null;
}
export interface HubFavorNote {
  id: string;
  title: string;
  note: string;
  /** Mieszkaniec albo punkt, na którym sprawa stoi. */
  target: { npc: string } | { spot: string };
  /** `asleep`, `away`: krok czeka na inną porę albo na powrót mieszkańca. */
  waits: 'asleep' | 'away' | null;
}

/**
 * Drobne sprawy mieszkańców: rozmowa → przedmiot → rozmowa. Naraz proponuje kilka pierwszych z listy, a zaczęte
 * można kończyć w dowolnej kolejności. Czysty stan bez DOM i Three.js.
 */
export class HubFavors {
  /** Która kwestia bieżącego kroku padnie następna. */
  private readonly turns = new Map<string, number>();
  private readonly defs: readonly HubFavorDef[];

  constructor(
    favors: readonly HubFavorDef[],
    completed: ReadonlySet<string>,
    /** Mieszkańcy na stacji: `true` = śpi. */
    private readonly residents: ReadonlyMap<string, boolean>,
    readonly progress: HubFavorProgress,
    private readonly maxOpen: number,
  ) {
    this.defs = favors.filter(
      (favor) => campaignVisible(favor, completed) || this.stepsDone(favor) > 0,
    );
  }

  private stepsDone(favor: HubFavorDef): number {
    return Math.min(this.progress[favor.id] ?? 0, favor.steps.length);
  }

  isDone(id: string): boolean {
    const favor = this.defs.find((f) => f.id === id);
    return !!favor && this.stepsDone(favor) === favor.steps.length;
  }

  /** Zaczęte, a potem pierwsze wolne z listy, razem najwyżej `maxOpen` (zaczęte liczą się zawsze). */
  private open(): HubFavorDef[] {
    const done = this.defs.filter((f) => this.isDone(f.id)).length;
    const active = this.defs.filter(
      (f) => this.stepsDone(f) > 0 && !this.isDone(f.id),
    );
    const offers = this.defs.filter(
      (f) =>
        this.stepsDone(f) === 0 &&
        done >= (f.requires ?? 0) &&
        f.steps.every(({ npc }) => !npc || this.residents.has(npc)),
    );
    return [
      ...active,
      ...offers.slice(0, Math.max(0, this.maxOpen - active.length)),
    ];
  }

  private current(favor: HubFavorDef): HubFavorStep {
    return favor.steps[this.stepsDone(favor)]!;
  }

  private forNpc(npc: string): HubFavorDef | undefined {
    if (this.residents.get(npc) !== false) return undefined;
    return this.open().find((favor) => this.current(favor).npc === npc);
  }

  /** Mieszkaniec ma coś do powiedzenia w sprawie (znacznik nad głową). */
  waitsFor(npc: string): boolean {
    return this.forNpc(npc) !== undefined;
  }

  talk(npc: string): HubFavorLine | null {
    const favor = this.forNpc(npc);
    return favor ? this.say(favor) : null;
  }

  /** Punkty, na których stoją zaczęte sprawy. */
  spots(): { id: string; label: string }[] {
    return this.open().flatMap((favor) => {
      const { spot, label } = this.current(favor);
      return spot && label ? [{ id: spot, label }] : [];
    });
  }

  useSpot(id: string): HubFavorLine | null {
    const favor = this.open().find((f) => this.current(f).spot === id);
    return favor ? this.say(favor) : null;
  }

  private say(favor: HubFavorDef): HubFavorLine {
    const step = this.current(favor);
    const turn = this.turns.get(favor.id) ?? 0;
    const line: HubFavorLine = {
      favor: favor.id,
      name: step.name ?? null,
      text: step.lines[turn]!,
      phase: null,
    };
    if (turn + 1 < step.lines.length) {
      this.turns.set(favor.id, turn + 1);
      return line;
    }
    this.turns.delete(favor.id);
    const done = this.stepsDone(favor) + 1;
    this.progress[favor.id] = done;
    line.phase =
      done === favor.steps.length ? 'done' : done === 1 ? 'start' : 'step';
    return line;
  }

  /** Zaczęte sprawy z podpowiedzią, co dalej. */
  notes(): HubFavorNote[] {
    return this.defs
      .filter((f) => this.stepsDone(f) > 0 && !this.isDone(f.id))
      .map((favor) => {
        const step = this.current(favor);
        const asleep = step.npc ? this.residents.get(step.npc) : false;
        return {
          id: favor.id,
          title: favor.title,
          note: favor.steps[this.stepsDone(favor) - 1]!.note!,
          target: step.npc ? { npc: step.npc } : { spot: step.spot! },
          waits: asleep === undefined ? 'away' : asleep ? 'asleep' : null,
        };
      });
  }

  /** Tytuły zamkniętych spraw, w kolejności z danych. */
  get finished(): { id: string; title: string }[] {
    return this.defs
      .filter((f) => this.isDone(f.id))
      .map(({ id, title }) => ({ id, title }));
  }

  stepOf(id: string): number {
    return this.progress[id] ?? 0;
  }

  /** Tylko debug: ustawia postęp sprawy. */
  set(id: string, step: number): boolean {
    const favor = this.defs.find((f) => f.id === id);
    if (!favor) return false;
    this.turns.delete(id);
    this.progress[id] = Math.max(0, Math.min(step, favor.steps.length));
    return true;
  }
}
