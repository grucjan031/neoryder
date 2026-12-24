import { z } from 'zod';
import respectData from '../data/hub/respect.pl.json';
import type { HubNpcDef } from './hubSchema';
import { npcConversationSchema } from './hubNpcs';
import type { NpcTexts } from './hubNpcs';

const line = z.string().trim().min(1);
const id = z.string().min(1);

const respectSchema = z
  .object({
    /** Progi poważania, rosnąco po poziomie gracza; pierwszy od poziomu 1. */
    tiers: z
      .array(
        z
          .object({
            id,
            minLevel: z.number().int().min(1),
            /** Napis po wejściu do kryjówki z nowym progiem. */
            title: line,
            caption: line,
          })
          .strict(),
      )
      .min(5),
    /** Kwestia mieszkańca na próg; brak progu = obowiązuje ostatnia wcześniejsza. */
    npcs: z.array(z.object({ id, lines: z.record(id, line) }).strict()),
    /** Słowo rzucone graczowi w przejściu. */
    greets: z.array(z.object({ id, npc: id, tier: id, text: line }).strict()),
    /** Podsłuchane rozmowy o graczu, tylko w swoim progu. */
    conversations: z.array(
      z
        .object({
          id,
          tier: id,
          npcs: npcConversationSchema.shape.npcs,
          radiusM: npcConversationSchema.shape.radiusM,
          lines: npcConversationSchema.shape.lines,
        })
        .strict(),
    ),
  })
  .strict();
export type HubRespect = z.infer<typeof respectSchema>;

export function loadHubRespect(data: unknown): HubRespect {
  const respect = respectSchema.parse(data);
  const { tiers } = respect;
  if (tiers[0]!.minLevel !== 1)
    throw new Error('Pierwszy próg poważania musi zaczynać się od poziomu 1.');
  tiers.forEach((tier, i) => {
    if (i > 0 && tier.minLevel <= tiers[i - 1]!.minLevel)
      throw new Error(`Próg poważania poza kolejnością: ${tier.id}.`);
  });
  const known = new Set(tiers.map((tier) => tier.id));
  for (const tier of [
    ...respect.npcs.flatMap((npc) => Object.keys(npc.lines)),
    ...respect.greets.map((greet) => greet.tier),
    ...respect.conversations.map((talk) => talk.tier),
  ])
    if (!known.has(tier)) throw new Error(`Nieznany próg poważania: ${tier}.`);
  return respect;
}

export const hubRespect = loadHubRespect(respectData);

/** Klucze w `MetaState.hubRecords`: ostatni pokazany próg i ostatni próg usłyszany od mieszkańca. */
export const RESPECT_RECORD = 'respect';
export const respectRecord = (npc: string): string =>
  `${RESPECT_RECORD}:${npc}`;

/** Indeks progu (0 = obcy) dla poziomu gracza. */
export const respectTier = (level: number, respect = hubRespect): number =>
  Math.max(0, respect.tiers.filter((t) => t.minLevel <= level).length - 1);

/** Kwestia mieszkańca o graczu i próg, z którego pochodzi. */
export function respectLine(
  npc: string,
  tier: number,
  respect = hubRespect,
): { tier: number; text: string } | null {
  const own = respect.npcs.find((entry) => entry.id === npc)?.lines;
  for (let i = tier; own && i >= 0; i--) {
    const text = own[respect.tiers[i]!.id];
    if (text) return { tier: i, text };
  }
  return null;
}

/** Słowa rzucane w przejściu w tym progu. */
export const respectGreets = (
  tier: number,
  respect = hubRespect,
): { npc: string; text: string }[] =>
  respect.greets.filter((greet) => greet.tier === respect.tiers[tier]!.id);

/**
 * Dokłada kwestie o graczu. Nowy próg mieszkaniec komentuje od razu (`records` nie ma go jeszcze
 * zapisanego), później ta kwestia zostaje w puli. Śpiący milczą.
 */
export function applyRespectTexts(
  texts: NpcTexts,
  npcs: readonly HubNpcDef[],
  level: number,
  records: Readonly<Record<string, number>>,
  respect = hubRespect,
): NpcTexts {
  const tier = respectTier(level, respect);
  const awake = new Set(
    npcs.filter(({ asleep }) => !asleep).map((npc) => npc.id),
  );
  return {
    ...texts,
    npcs: texts.npcs.map((npc) => {
      const own = awake.has(npc.id) ? respectLine(npc.id, tier, respect) : null;
      if (!own) return npc;
      if ((records[respectRecord(npc.id)] ?? 0) <= own.tier)
        return { ...npc, lines: [own.text, ...npc.lines], fresh: 1 };
      const at = npc.fresh ?? npc.lines.length;
      return {
        ...npc,
        lines: [...npc.lines.slice(0, at), own.text, ...npc.lines.slice(at)],
        ...(npc.fresh !== undefined && { fresh: npc.fresh + 1 }),
      };
    }),
    conversations: [
      ...(texts.conversations ?? []),
      ...respect.conversations
        .filter(
          (talk) =>
            talk.tier === respect.tiers[tier]!.id &&
            talk.npcs.every((npc) => awake.has(npc)),
        )
        .map(({ id, npcs: ids, radiusM, lines }) => ({
          id,
          npcs: ids,
          lines,
          ...(radiusM !== undefined && { radiusM }),
        })),
    ],
  };
}
