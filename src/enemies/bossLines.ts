import { z } from 'zod';
import data from '../data/ui/bossLines.pl.json';

const lines = z.array(z.string().min(1));
const chance = z.number().finite().min(0).max(1);
/** Kwestie bossa w walce (boss5, boss6): napisy na ekranie (`boss_line`). */
const bossLinesSchema = z.object({
  /** Mówiący w napisie; klucz nagrania liczy się z tej nazwy (voiceLines.ts). */
  speaker: z.string().min(1),
  /** Przerwa między docinkami w walce, losowana z przedziału. */
  intervalS: z
    .tuple([z.number().positive(), z.number().positive()])
    .refine(([a, b]) => a <= b),
  /** Najkrótszy odstęp między dowolnymi kwestiami. */
  minGapS: z.number().nonnegative(),
  chance: z.object({ deflect: chance, knocked: chance, parried: chance }),
  intro: lines.min(1),
  taunt: lines.min(1),
  deflect: lines,
  knocked: lines,
  parried: lines,
  /** Kwestie przy wejściu w fazę 2, 3, … */
  phase: z.array(lines),
  death: z.string().min(1),
  /** Boss6: rozszczepienie, powrót połowy i jej zniszczenie przez gracza. */
  split: lines.optional(),
  merge: lines.optional(),
  echoLost: lines.optional(),
});
export type BossLines = z.infer<typeof bossLinesSchema>;

const all = z.record(z.string(), bossLinesSchema).parse(data);

export function bossLines(key: string): BossLines {
  const found = all[key];
  if (!found) throw new Error(`Brak kwestii bossa: ${key}`);
  return found;
}
