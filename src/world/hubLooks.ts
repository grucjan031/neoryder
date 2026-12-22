import { z } from 'zod';
import lookData from '../data/hub/looks.pl.json';
import type { HubShift } from './hubShift';

const lines = z.array(z.string().trim().min(1).max(150)).min(1);

/** Teksty rekwizytów `kind: 'look'`: drobne ślady mieszkańców, które można obejrzeć z bliska. */
export const hubLooksSchema = z.object({
  looks: z
    .array(
      z
        .object({
          id: z.string().regex(/^look_[a-z0-9_]+$/),
          name: z.string().trim().min(1),
          lines,
          /** Kwestie pory; idą przed stałymi. */
          shifts: z
            .object({ evening: lines, night: lines, dawn: lines })
            .partial()
            .strict()
            .optional(),
          /** Kwestie po danej misji; liczy się ostatni spełniony wpis i zastępuje stałe. */
          campaign: z
            .array(z.object({ after: z.string().min(1), lines }).strict())
            .optional(),
          /** Kwestie od danej liczby powrotów na noszach, rosnąco; ostatni spełniony próg zastępuje stałe. */
          deaths: z
            .array(z.object({ min: z.number().int().min(1), lines }).strict())
            .optional(),
        })
        .strict(),
    )
    .min(1),
});
export type HubLookText = z.infer<typeof hubLooksSchema>['looks'][number];

export const hubLooks: readonly HubLookText[] =
  hubLooksSchema.parse(lookData).looks;

/** Liczniki z zapisu, wstawiane w `{runs}`, `{victories}` i `{deaths}`. */
export interface HubLookStats {
  runs: number;
  victories: number;
  deaths: number;
}

/** Kolejne spojrzenia na ten sam przedmiot pokazują następne kwestie, potem od początku. */
export class HubLooks {
  private readonly turns = new Map<string, number>();
  private readonly byId: ReadonlyMap<string, { name: string; lines: string[] }>;

  constructor(
    looks: readonly HubLookText[],
    shift: HubShift,
    completed: ReadonlySet<string>,
    private readonly stats: HubLookStats = {
      runs: 0,
      victories: 0,
      deaths: 0,
    },
  ) {
    this.byId = new Map(
      looks.map((look) => [
        look.id,
        {
          name: look.name,
          lines: [
            ...(look.shifts?.[shift] ?? []),
            ...[
              ...(look.campaign ?? []).filter(({ after }) =>
                completed.has(after),
              ),
              ...(look.deaths ?? []).filter(({ min }) => stats.deaths >= min),
            ].reduce((_, { lines: later }) => later, look.lines),
          ],
        },
      ]),
    );
  }

  /** `null`, gdy przedmiot nie ma tekstu. */
  next(id: string): { name: string; text: string } | null {
    const look = this.byId.get(id);
    if (!look) return null;
    const turn = this.turns.get(id) ?? 0;
    this.turns.set(id, turn + 1);
    return {
      name: look.name,
      text: look.lines[turn % look.lines.length]!.replace(
        /\{(runs|victories|deaths)\}/g,
        (_, key: keyof HubLookStats) => String(this.stats[key]),
      ),
    };
  }
}
