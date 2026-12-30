import { gearRollSchema, gearStateSchema } from './gearSchema';
import { droneSelectionSchema } from '../allies/drone/droneSchema';
import { z } from 'zod';
import { bestiaryTallySchema } from './bestiarySchema';
import { powerLevelsSchema } from '../combat/powers/powerSchema';
import { hideoutStateSchema } from './hideout';
import { coreSlotsSchema } from './coreDefinitions';
import { moduleDefinitions } from './moduleSchema';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';
import { LEGEND_FRAGMENTS, legendaryDefinitions } from './legendarySchema';
import {
  MAX_APPLIED_RUN_IDS,
  MAX_LAST_RUNS,
  type MetaState,
} from '../core/metaTypes';

const count = z.number().int().min(0);
const ids = z.array(z.string().min(1));

export const loadoutChoiceSchema = z
  .object({
    blade: z.string().min(1),
    bladeSkin: z.string().default(''),
    weaponNeon: z.string().default(''),
    weapons: ids.min(1).max(3),
    startHeld: z.enum(['blade', 'gun']).optional(),
    startWeapon: z.string().optional(),
    powers: ids.min(1).max(3),
    skins: z.record(z.string(), z.string()).default({}),
    cores: coreSlotsSchema,
    modules: z.record(z.string().min(1), ids).default({}),
  })
  .refine(
    ({ startWeapon, weapons }) =>
      startWeapon === undefined || weapons.includes(startWeapon),
    {
      path: ['startWeapon'],
      message: 'Broń startowa musi należeć do listy weapons tego zestawu.',
    },
  );

export const runRewardsSchema = z.object({
  xp: count,
  data: count,
});

export const metaRunRecordSchema = z.object({
  runId: z.string().min(1),
  outcome: z.enum(['victory', 'death']),
  elapsedS: z.number().finite().min(0),
  layerReached: count,
  threatLevel: count,
  rewards: runRewardsSchema,
  achievements: ids.optional(),
});

const cardId = z.string().min(1);
/** Stopnie jakości nagrody po runie (`runRewards.json` → `stages`). */
export const REWARD_STAGES = 4;
/** Karty nagrody po runie; nowy rodzaj karty = nowy wariant unii (i `RewardCard` w `metaTypes`). */
export const rewardCardSchema = z.discriminatedUnion('kind', [
  z.object({ id: cardId, kind: z.literal('gear'), item: gearRollSchema }),
  z.object({
    id: cardId,
    kind: z.literal('weapon'),
    weaponId: z.string().refine((id) => weaponDefinitions.has(id)),
  }),
  z.object({
    id: cardId,
    kind: z.literal('module'),
    moduleId: z.string().refine((id) => moduleDefinitions.has(id)),
    fits: ids,
  }),
  z.object({ id: cardId, kind: z.literal('xp'), amount: count }),
  z.object({ id: cardId, kind: z.literal('data'), amount: count }),
  z.object({
    id: cardId,
    kind: z.literal('legendFragment'),
    legendId: z.string().refine((id) => legendaryDefinitions.has(id)),
    index: z
      .number()
      .int()
      .min(0)
      .max(LEGEND_FRAGMENTS - 1),
  }),
]);

export const pendingRewardChoiceSchema = z
  .object({
    runId: z.string().min(1),
    cards: z.array(rewardCardSchema).min(1).max(6),
    stage: z.number().int().min(1).max(REWARD_STAGES).optional(),
    round: z.number().int().min(1).optional(),
    rounds: z.number().int().min(1).optional(),
    next: z.array(z.array(rewardCardSchema).min(1).max(6)).max(3).optional(),
  })
  .refine((choice) => {
    const cards = [...choice.cards, ...(choice.next ?? []).flat()];
    return new Set(cards.map((card) => card.id)).size === cards.length;
  }, 'Powtórzone karty nagrody.');

/** Braki uzupełniają się osobno, żeby jeden zły licznik nie kasował rekordów i nie oddawał nagród drugi raz. */
const rematchRecord = z
  .object({
    bestS: z.number().nonnegative().nullable().default(null),
    bosses: z.int().min(0).max(6).default(0),
  })
  .default({ bestS: null, bosses: 0 });

/** Strukturalna walidacja stanu meta do zapisu; zawartość (id odblokowań) sprawdza MetaManager i dane. */
export const metaStateSchema: z.ZodType<MetaState> = z
  .object({
    speedrun: z
      .record(
        z.string(),
        z.object({
          bestS: z.number().nonnegative(),
          medal: z.enum(['gold', 'silver', 'bronze']).nullable(),
          history: z
            .array(
              z.object({ s: z.number().nonnegative(), date: z.iso.datetime() }),
            )
            .max(5),
        }),
      )
      .default({}),
    rematch: z
      .object({ '1': rematchRecord, '2': rematchRecord, '3': rematchRecord })
      .optional(),
    weekly: z
      .object({
        lastClaimedWeek: z
          .string()
          .regex(/^\d{4}-W\d{2}$/)
          .nullable(),
      })
      .default({ lastClaimedWeek: null }),
    allies: z
      .record(
        z.string().min(1),
        z.object({
          xp: count,
          gear: z.string().min(1).nullable(),
          outfit: z.string().default(''),
        }),
      )
      .default({}),
    sideMissions: z
      .object({ accepted: z.array(z.string()), completed: z.array(z.string()) })
      .default({ accepted: [], completed: [] }),
    // Uszkodzone sprawy kryjówki nie unieważniają reszty zapisu meta.
    hubFavors: z.record(z.string().min(1), count).optional().catch(undefined),
    hubRecords: z.record(z.string().min(1), count).optional().catch(undefined),
    bestiary: bestiaryTallySchema.optional(),
    recentRooms: ids.optional().catch(undefined),
    defeatedBosses: ids.optional().catch(undefined),
    hideout: hideoutStateSchema.optional().catch(undefined),
    campaign: z.object({
      completed: ids,
      pendingDebrief: z.string().min(1).nullable(),
      paidBonuses: ids.optional().catch(undefined),
    }),
    xp: count,
    data: count,
    talents: ids,
    drone: droneSelectionSchema.nullable().default(null),
    unlocks: ids,
    // Uszkodzone poziomy spelli wracają do 1, reszta zapisu zostaje.
    powerLevels: powerLevelsSchema.optional().catch(undefined),
    // Uszkodzona nagroda po runie nie unieważnia reszty zapisu meta.
    pendingRewardChoice: pendingRewardChoiceSchema.nullable().catch(null),
    // Klaser: uszkodzone fragmenty nie unieważniają reszty zapisu meta.
    legendFragments: z
      .record(
        z.string().min(1),
        z
          .array(
            z
              .number()
              .int()
              .min(0)
              .max(LEGEND_FRAGMENTS - 1),
          )
          .max(LEGEND_FRAGMENTS),
      )
      .catch({}),
    legendPity: count.catch(0),
    gear: gearStateSchema,
    loadout: loadoutChoiceSchema,
    savedBuilds: z
      .array(
        z.object({
          id: z.number().int().min(1).max(3),
          name: z.string().trim().min(1),
          loadout: loadoutChoiceSchema,
        }),
      )
      .max(3)
      .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length)
      .default([]),
    threat: z.object({ max: count, selected: count }),
    stats: z.object({
      runs: count,
      victories: count,
      deaths: count,
      kills: count,
      bestVictoryS: z.number().finite().min(0).nullable(),
    }),
    lastRuns: z.array(metaRunRecordSchema).max(MAX_LAST_RUNS),
    appliedRunIds: ids.max(MAX_APPLIED_RUN_IDS),
    // Uszkodzone osiągnięcia nie unieważniają reszty zapisu meta.
    achievements: z
      .object({
        unlocked: ids,
        counters: z.record(z.string().min(1), count),
      })
      .catch({ unlocked: [], counters: {} }),
  })
  .refine((state) => state.threat.selected <= state.threat.max, {
    message: 'Wybrany Poziom zagrożenia przekracza maksymalny.',
    path: ['threat', 'selected'],
  });
