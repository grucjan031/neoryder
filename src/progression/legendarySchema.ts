import { z } from 'zod';
import { bladeDefinitions } from '../combat/melee/bladeSchema';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';

/** Liczba fragmentów legendy: siatka 4×4. */
export const LEGEND_FRAGMENTS = 16;

export const legendKinds = ['rifle', 'blade', 'gadget'] as const;
export type LegendKind = (typeof legendKinds)[number];

/**
 * Legendarna broń zdobywana z fragmentów w Klaserze (`src/data/legendaries/*.json`).
 * `unlock` to id odblokowania nadawane po komplecie; `available: false` (broń jeszcze nie
 * istnieje w danych) wyłącza legendę z losowania kart, a Klaser pokazuje stronę „Wkrótce”.
 */
export const legendarySchema = z
  .strictObject({
    id: z.string().min(1),
    name: z.string().min(1),
    kind: z.enum(legendKinds),
    unlock: z.string().regex(/^(weapon|blade):[\w-]+$/),
    fragments: z.literal(LEGEND_FRAGMENTS),
    grid: z.tuple([z.literal(4), z.literal(4)]),
    splash: z.string().startsWith('assets/legendary/'),
    pieceSeed: z.number().int().min(0),
    blurb: z.string().min(1),
    /** Dodatkowe odblokowania po komplecie (np. skin legendarnego wykończenia). */
    extraUnlocks: z.array(z.string().min(1)).default([]),
    available: z.boolean().default(true),
  })
  .superRefine((legend, ctx) => {
    if (!legend.available) return;
    const [type, name] = legend.unlock.split(':') as [string, string];
    const exists =
      type === 'weapon'
        ? weaponDefinitions.has(name)
        : bladeDefinitions.has(name);
    if (!exists)
      ctx.addIssue({
        code: 'custom',
        message: `Legenda ${legend.id}: nieznane odblokowanie ${legend.unlock}`,
      });
  });
export type LegendaryDefinition = z.infer<typeof legendarySchema>;

export function loadLegendaryDefinitions(
  entries: Record<string, unknown>,
): ReadonlyMap<string, LegendaryDefinition> {
  const definitions = new Map<string, LegendaryDefinition>();
  for (const [path, raw] of Object.entries(entries).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const legend = legendarySchema.parse(raw);
    if (
      path.split('/').pop() !== `${legend.id}.json` ||
      definitions.has(legend.id)
    )
      throw new Error(`Błędny identyfikator legendy: ${path}`);
    definitions.set(legend.id, legend);
  }
  return definitions;
}

export const legendaryDefinitions = loadLegendaryDefinitions(
  import.meta.glob('../data/legendaries/*.json', {
    eager: true,
    import: 'default',
  }),
);

/** Legendy dostępne w losowaniu kart (po id). */
export function availableLegends(): LegendaryDefinition[] {
  return [...legendaryDefinitions.values()].filter(
    (legend) => legend.available,
  );
}
