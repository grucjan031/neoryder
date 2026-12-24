import { z } from 'zod';
import mentorData from '../data/hub/mentor.pl.json';
import { powerDefinitions } from '../combat/powers/definitions';
import type { NpcTexts } from './hubNpcs';

const line = z.string().trim().min(1);
const lines = z.array(line).min(1);

const mentorTextsSchema = z
  .object({
    /** Mieszkaniec, który uczy spelli. */
    npc: z.string().min(1),
    /** Rozdziały jego historii, rosnąco po poziomie gracza; pierwszy od poziomu 1. */
    stages: z
      .array(
        z
          .object({
            id: z.string().min(1),
            minLevel: z.number().int().min(1),
            title: line,
            /** Wspomnienia: każde mówi raz, po kolei, zanim wróci do zwykłych kwestii. */
            memories: lines,
            /** Zwykłe kwestie tego rozdziału. */
            idle: lines,
          })
          .strict(),
      )
      .min(6),
    /** Kwestia przy zakupie i przy ostatnim ulepszeniu każdego spella. */
    spells: z.record(
      z.string().min(1),
      z.object({ buy: line, master: line }).strict(),
    ),
    /** Kwestie przy ulepszeniu do poziomu II. */
    upgrade: lines,
    /** Brak NOX i za niski poziom gracza. */
    poor: lines,
    low: lines,
  })
  .strict();
export type MentorTexts = z.infer<typeof mentorTextsSchema>;
export type MentorStage = MentorTexts['stages'][number];

export function loadMentorTexts(data: unknown): MentorTexts {
  const texts = mentorTextsSchema.parse(data);
  if (texts.stages[0]!.minLevel !== 1)
    throw new Error('Historia mentora musi zaczynać się od poziomu 1.');
  texts.stages.forEach(({ id, minLevel }, i) => {
    if (i > 0 && minLevel <= texts.stages[i - 1]!.minLevel)
      throw new Error(`Rozdział mentora poza kolejnością: ${id}.`);
  });
  for (const id of Object.keys(texts.spells))
    if (!powerDefinitions.has(id))
      throw new Error(`Kwestia mentora do nieznanego spella: ${id}.`);
  for (const id of powerDefinitions.keys())
    if (!texts.spells[id])
      throw new Error(`Brak kwestii mentora do spella: ${id}.`);
  return texts;
}

export const mentorTexts = loadMentorTexts(mentorData);

/** Klucz licznika usłyszanych wspomnień w `MetaState.hubRecords`. */
export const MENTOR_RECORD = 'mentor';

/** Ostatni rozdział dostępny na tym poziomie gracza. */
export function mentorStage(level: number, texts = mentorTexts): MentorStage {
  return (
    texts.stages.filter((stage) => stage.minLevel <= level).at(-1) ??
    texts.stages[0]!
  );
}

/** Wspomnienia odsłonięte do tego poziomu, w kolejności opowiadania. */
export const mentorMemories = (
  level: number,
  texts = mentorTexts,
): readonly string[] =>
  texts.stages
    .filter((stage) => stage.minLevel <= level)
    .flatMap((stage) => stage.memories);

/** Ile wspomnień gracz zna po usłyszeniu tej kwestii; `null`, gdy to nie wspomnienie. */
export function memoryHeard(
  level: number,
  text: string,
  texts = mentorTexts,
): number | null {
  const index = mentorMemories(level, texts).indexOf(text);
  return index < 0 ? null : index + 1;
}

/**
 * Rozmowa z mentorem zależy od poziomu gracza: najpierw po kolei nieusłyszane wspomnienia,
 * potem zwykłe kwestie bieżącego rozdziału i stałe.
 */
export function applyMentorTexts(
  texts: NpcTexts,
  level: number,
  heard: number,
  mentor = mentorTexts,
): NpcTexts {
  const pending = mentorMemories(level, mentor).slice(Math.max(0, heard));
  const { idle } = mentorStage(level, mentor);
  return {
    ...texts,
    npcs: texts.npcs.map((npc) =>
      npc.id === mentor.npc
        ? {
            ...npc,
            lines: [...pending, ...idle, ...npc.lines],
            fresh: pending.length ? 1 : idle.length + (npc.fresh ?? 0),
          }
        : npc,
    ),
  };
}

export type MentorMoment =
  | { kind: 'idle' | 'poor' | 'low' }
  | { kind: 'learned'; power: string; level: number };

/** Co mówi mentor w panelu spelli; `pick` wybiera wariant z puli. */
export function mentorComment(
  moment: MentorMoment,
  level: number,
  pick: (count: number) => number,
  texts = mentorTexts,
): string {
  if (moment.kind === 'learned') {
    const spell = texts.spells[moment.power]!;
    if (moment.level === 1) return spell.buy;
    if (moment.level === 3) return spell.master;
  }
  const pool =
    moment.kind === 'learned'
      ? texts.upgrade
      : moment.kind === 'idle'
        ? mentorStage(level, texts).idle
        : texts[moment.kind];
  return pool[pick(pool.length) % pool.length]!;
}
