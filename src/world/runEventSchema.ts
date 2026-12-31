import { z } from 'zod';
import { RARITIES } from '../core/runTypes';
import type { Stats } from '../core/stats';
import boonData from '../data/runBoons.json';
import { implantModifierSchema } from '../progression/implantSchema';

const text = z.string().trim().min(1);
const positive = z.number().finite().positive();
const count = positive.int();
function unique(items: { id: string }[]) {
  return new Set(items.map((item) => item.id)).size === items.length;
}

const boonSchema = z
  .object({
    id: text,
    name: text,
    tone: z.enum(['good', 'mixed', 'bad']),
    modifiers: z.array(implantModifierSchema.strict()).min(1),
  })
  .strict();

export const runBoons = z
  .object({
    boons: z.array(boonSchema).refine(unique, 'Powtórzone id skutku'),
  })
  .strict()
  .parse(boonData).boons;

export function applyBoons(stats: Stats, ids: readonly string[] = []): void {
  for (const boon of runBoons) {
    if (!ids.includes(boon.id)) continue;
    const source = `boon:${boon.id}`;
    stats.removeBySource(source);
    for (const modifier of boon.modifiers) stats.add({ ...modifier, source });
  }
}

const requires = z
  .object({
    credits: count.optional(),
    implants: count.optional(),
    upgradable: z.literal(true).optional(),
    healthAbove: z.number().min(0).lt(1).optional(),
    tag: text.optional(),
    count: count.optional(),
  })
  .strict()
  .refine((req) => !!req.tag === !!req.count, 'Tag wymaga liczby implantów');

const effect = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('credits'), amount: z.number().int() }).strict(),
  z
    .object({ kind: z.literal('health'), fraction: z.number().min(-1).max(1) })
    .strict(),
  z.object({ kind: z.literal('implant'), rarity: z.enum(RARITIES) }).strict(),
  z.object({ kind: z.literal('loseImplant') }).strict(),
  z.object({ kind: z.literal('upgradeImplant') }).strict(),
  z
    .object({
      kind: z.literal('boon'),
      id: text.refine(
        (id) => runBoons.some((b) => b.id === id),
        'Nieznany skutek',
      ),
    })
    .strict(),
  z
    .object({
      kind: z.literal('nextFight'),
      budgetMult: positive.optional(),
      creditsMult: positive.optional(),
      rarityUp: z.boolean().optional(),
    })
    .strict(),
]);
export type EventEffect = z.infer<typeof effect>;

const outcome = z
  .object({ weight: positive, text, effects: z.array(effect) })
  .strict();
const choice = z
  .object({
    id: text,
    label: text,
    requires: requires.optional(),
    outcomes: z.array(outcome).min(1),
  })
  .strict()
  .refine(
    ({ outcomes, requires: req }) =>
      outcomes.every(({ effects }) => {
        let cost = 0,
          lost = 0;
        for (const entry of effects) {
          if (entry.kind === 'credits' && entry.amount < 0)
            cost -= entry.amount;
          if (entry.kind === 'loseImplant') lost++;
          if (entry.kind === 'upgradeImplant' && !req?.upgradable) return false;
        }
        return cost <= (req?.credits ?? 0) && lost <= (req?.implants ?? 0);
      }),
    'Warunki opcji nie pokrywają kosztów lub wymagań ulepszenia',
  );
export type EventChoice = z.infer<typeof choice>;

export const runEventSchema = z
  .object({
    id: text,
    title: text,
    text,
    sectors: z.array(text).min(1).optional(),
    minLayer: count.optional(),
    choices: z
      .array(choice)
      .min(2)
      .max(3)
      .refine(unique, 'Powtórzone id opcji')
      .refine(
        (items) => items.some((item) => !item.requires),
        'Brak opcji bez warunków',
      ),
  })
  .strict();
export type RunEvent = z.infer<typeof runEventSchema>;
export const runEventsSchema = z
  .array(runEventSchema)
  .min(1)
  .refine(unique, 'Powtórzone id zdarzenia');
const modules = import.meta.glob('../data/runEvents/*.json', {
  eager: true,
  import: 'default',
});
export const runEvents = runEventsSchema
  .parse(Object.values(modules))
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
