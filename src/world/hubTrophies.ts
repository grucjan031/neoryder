import { z } from 'zod';
import type { MetaState } from '../core/metaTypes';

const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z0-9_-]+$/);

export const TROPHY_MEDAL_TIERS = ['bronze', 'silver', 'gold'] as const;
export type TrophyMedal = (typeof TROPHY_MEDAL_TIERS)[number];
export const TROPHY_CATEGORIES = ['boss', 'medal', 'side'] as const;
export type TrophyCategory = (typeof TROPHY_CATEGORIES)[number];

/** Warunek odblokowania pamiątki: wynika wyłącznie ze stanu meta-progresu. */
export const trophyUnlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('mission'), id }),
  z.strictObject({
    type: z.literal('speedrunMedal'),
    id,
    /** Najniższy medal, od którego pamiątka jest zdobyta; widok pokazuje najwyższy zdobyty. */
    tier: z.enum(TROPHY_MEDAL_TIERS),
  }),
  z.strictObject({ type: z.literal('sideMission'), id }),
]);
export type TrophyUnlock = z.infer<typeof trophyUnlockSchema>;

export const trophyDefSchema = z.strictObject({
  id,
  category: z.enum(TROPHY_CATEGORIES),
  title: text,
  description: text,
  unlock: trophyUnlockSchema,
});
export type TrophyDef = z.infer<typeof trophyDefSchema>;

const CATEGORY_OF_UNLOCK: Record<TrophyUnlock['type'], TrophyCategory> = {
  mission: 'boss',
  speedrunMedal: 'medal',
  sideMission: 'side',
};

export const trophyDataSchema = z
  .strictObject({
    text: z.strictObject({
      heading: text,
      intro: text,
      count: text,
      locked: text,
      lockedHint: text,
      earned: text,
      categories: z.strictObject({ boss: text, medal: text, side: text }),
      medals: z.strictObject({ gold: text, silver: text, bronze: text }),
    }),
    trophies: z.array(trophyDefSchema).min(1),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.trophies.forEach((trophy, index) => {
      if (seen.has(trophy.id))
        ctx.addIssue({
          code: 'custom',
          path: ['trophies', index, 'id'],
          message: `Powtórzona pamiątka: ${trophy.id}.`,
        });
      seen.add(trophy.id);
      if (CATEGORY_OF_UNLOCK[trophy.unlock.type] !== trophy.category)
        ctx.addIssue({
          code: 'custom',
          path: ['trophies', index, 'category'],
          message: 'Kategoria nie pasuje do typu warunku.',
        });
    });
  });
export type TrophyData = z.infer<typeof trophyDataSchema>;

export function loadTrophies(data: unknown): TrophyData {
  return trophyDataSchema.parse(data);
}

export type TrophyMetaView = Pick<
  MetaState,
  'campaign' | 'speedrun' | 'sideMissions'
>;

export interface TrophyStatus {
  def: TrophyDef;
  earned: boolean;
  /** Najwyższy zdobyty medal (tylko pamiątki medalowe). */
  medal: TrophyMedal | null;
}

const rank = (medal: TrophyMedal | null): number =>
  medal ? TROPHY_MEDAL_TIERS.indexOf(medal) + 1 : 0;

/**
 * Debug: `hub trophies all` odblokowuje wszystkie pamiątki w widoku bez zmiany zapisu.
 * Czyszczone przy zamknięciu sceny kryjówki.
 */
export const trophyDebug = { unlockAll: false };

export function trophyStatus(
  def: TrophyDef,
  meta: TrophyMetaView,
  forceAll = trophyDebug.unlockAll,
): TrophyStatus {
  const unlock = def.unlock;
  let earned: boolean;
  let medal: TrophyMedal | null = null;
  if (unlock.type === 'mission')
    earned = meta.campaign.completed.includes(unlock.id);
  else if (unlock.type === 'sideMission')
    earned = meta.sideMissions?.completed.includes(unlock.id) ?? false;
  else {
    medal = meta.speedrun[unlock.id]?.medal ?? null;
    earned = rank(medal) >= rank(unlock.tier);
  }
  if (forceAll && !earned) {
    earned = true;
    if (unlock.type === 'speedrunMedal') medal = 'gold';
  }
  return { def, earned, medal: earned ? medal : null };
}

export function evaluateTrophies(
  defs: readonly TrophyDef[],
  meta: TrophyMetaView,
  forceAll = trophyDebug.unlockAll,
): TrophyStatus[] {
  return defs.map((def) => trophyStatus(def, meta, forceAll));
}
