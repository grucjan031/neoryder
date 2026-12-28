import { z } from 'zod';
import { STAT_IDS } from '../../core/stats';
const n = z.number().finite().positive(),
  fraction = n.max(1),
  text = z.string().min(1);
export const traitSchema = z.object({
  id: text,
  name: text,
  description: text,
  glyph: text,
  weight: n,
  minLayer: n.int(),
  costMult: n,
  healthMult: n,
  exclude: z.array(text).optional(),
  modifiers: z
    .array(
      z.object({
        stat: z.enum(STAT_IDS),
        type: z.enum(['flat', 'percent', 'mult']),
        value: z.number().finite(),
        source: text,
      }),
    )
    .optional(),
  effect: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('volatile'),
      delayS: n,
      radiusM: n,
      playerDamage: n,
      enemyDamage: n,
    }),
    z.object({
      kind: z.literal('selfRepair'),
      delayS: n,
      rate: fraction,
      cap: fraction,
    }),
    z.object({ kind: z.literal('warded'), delayS: n, fraction, stunS: n }),
    z.object({ kind: z.literal('overclocked') }),
    z.object({ kind: z.literal('leech'), energy: n, fraction }),
    z.object({
      kind: z.literal('beacon'),
      threshold: fraction,
      delayS: n,
      count: n.int(),
      enemy: text,
    }),
    z.object({ kind: z.literal('commander'), radiusM: n, mult: fraction }),
  ]),
});
export type Trait = z.infer<typeof traitSchema>;
export const traits = new Map(
  Object.values(
    import.meta.glob<unknown>('../../data/eliteTraits/*.json', {
      eager: true,
      import: 'default',
    }),
  ).map((raw) => {
    const t = traitSchema.parse(raw);
    return [t.id, t];
  }),
);
export function trait(id: string) {
  const t = traits.get(id);
  if (!t) throw new Error('Nieznana cecha ' + id);
  return t;
}
