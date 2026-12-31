import { z } from 'zod';

const id = z.string().min(1);
const text = z.string().min(1);
const thresholds = z.object({
  normal: z.number().int().positive(),
  elite: z.number().int().positive(),
  boss: z.number().int().positive(),
});

export const bestiaryRulesSchema = z.object({
  /** Zabójstwa odsłaniające kontrę, odporności i słabości. */
  identified: thresholds,
  /** Zabójstwa odsłaniające opis ze świata i liczby. */
  studied: thresholds,
  /** Wrogowie, których śmierć przychodzi bez sprawcy (gniazdo roju ginie z ostatnią kulą). */
  countsWithoutKiller: z.array(id),
});
export type BestiaryRules = z.infer<typeof bestiaryRulesSchema>;

export const bestiaryEntrySchema = z.object({
  id,
  /** Tylko dla wrogów bez nazwy w `boss.name`, `defeat.causes` i `range.enemies`. */
  name: text.optional(),
  /** Klucz w `defeat.causes`, gdy różni się od identyfikatora wroga. */
  nameKey: id.optional(),
  family: id,
  faction: id,
  line: text,
  counter: text,
  lore: text,
});
export type BestiaryEntry = z.infer<typeof bestiaryEntrySchema>;

export const bestiaryEntriesSchema = z.object({
  entries: z.array(bestiaryEntrySchema),
  /** Wrogowie pomocniczy bez wpisu, z powodem. */
  hidden: z.array(z.object({ id, reason: text })),
});

const label = z.object({ id, label: text });
export const bestiaryFamiliesSchema = z.object({
  families: z.array(label),
  factions: z.array(label),
});

/** Zabójstwa według identyfikatora wroga; 0 = tylko spotkany. */
export const bestiaryTallySchema = z.record(id, z.number().int().min(0));
export type BestiaryTally = z.infer<typeof bestiaryTallySchema>;
