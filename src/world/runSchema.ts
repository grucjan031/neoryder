import { runGearSchema } from '../progression/gearSchema';
import { runEvents, runBoons } from './runEventSchema';
import { z } from 'zod';
import { powerLevelsSchema } from '../combat/powers/powerSchema';
import { echoChargeSchema } from '../progression/coreDefinitions';
import { perkCountersSchema } from '../progression/perks/counters';
import { difficultyIdSchema, type DifficultyId } from './difficulty';
import { modeIdSchema } from './modeSchema';
import {
  NODE_TYPES,
  type MapNode,
  type RunDamageStats,
  type RunState,
  type SectorMap,
} from '../core/runTypes';
import { runAchievementProgressSchema } from '../progression/achievementsSchema';
import { savedLoadoutSchema } from '../progression/loadout';
import { squadStateSchema } from '../allies/roster';
import type { SquadMemberState } from '../allies/roster';

// Schematy stanu runu bez RunManagera: zapis (`core/save`) i menu nie wciągają przez nie trybów, pokoi ani wrogów.
export const mapNodeSchema: z.ZodType<MapNode> = z.object({
  id: z.string().min(1),
  layer: z.number().int().min(1),
  index: z.number().int().nonnegative(),
  // Runy zapisane przed usunięciem zagadek: węzeł staje się zwykłą walką.
  type: z.preprocess(
    (type) => (type === 'puzzle' ? 'combat' : type),
    z.enum(NODE_TYPES),
  ),
  next: z.array(z.string().min(1)),
  fixed: z
    .object({
      roomId: z.string().min(1),
      objectives: z.array(z.string()),
      final: z.boolean().optional(),
    })
    .optional(),
});

export const sectorMapSchema: z.ZodType<SectorMap> = z.object({
  sectorId: z.string().min(1).default('kurogane'),
  layers: z.array(z.array(mapNodeSchema).min(1)).min(1),
});

export const runDamageStatsSchema: z.ZodType<RunDamageStats> = z.object({
  melee: z.number().finite().nonnegative(),
  power: z.number().finite().nonnegative(),
  gun: z.number().finite().nonnegative(),
  other: z.number().finite().nonnegative(),
});

export type CheckpointRunState = RunState & {
  difficulty?: DifficultyId;
  roomCredits?: Record<string, number>;
  /** Drużyna gracza (docs/systems/allies.md): zdrowie członków między pokojami; brak = bez drużyny. */
  squad?: SquadMemberState[];
};

function knownIds(entries: readonly { id: string }[]) {
  return z
    .array(z.string())
    .transform((ids) =>
      [...new Set(ids)].filter((id) =>
        entries.some((entry) => entry.id === id),
      ),
    )
    .optional();
}

export const runStateSchema: z.ZodType<CheckpointRunState> = z
  .object({
    events: knownIds(runEvents),
    boons: knownIds(runBoons),
    nextFight: z
      .object({
        budgetMult: z.number().positive(),
        creditsMult: z.number().positive(),
        rarityUp: z.boolean(),
      })
      .optional(),
    difficulty: difficultyIdSchema.optional(),
    modeId: modeIdSchema.optional(),
    missionId: z.string().min(1).optional(),
    objectives: z
      .record(z.string(), z.enum(['pending', 'active', 'done']))
      .optional(),
    objectiveProgress: z
      .record(z.string(), z.number().finite().min(0).max(1))
      .optional(),
    seed: z.string(),
    recentRooms: z.array(z.string().min(1)).optional().catch(undefined),
    defeatedBosses: z.array(z.string().min(1)).optional().catch(undefined),
    sectorId: z.string().min(1).default('kurogane'),
    loadoutId: z.string().min(1),
    loadout: savedLoadoutSchema,
    talents: z
      .array(z.string().min(1))
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'Powtórzone id talentu w stanie runu.',
      ),
    gear: runGearSchema,
    powerLevels: powerLevelsSchema.optional(),
    threatLevel: z.number().int().nonnegative(),
    startedAtMs: z.number().finite().nonnegative(),
    elapsedS: z.number().finite().nonnegative(),
    map: sectorMapSchema,
    currentNodeId: z.string().min(1).nullable(),
    visited: z.array(z.string().min(1)),
    hp: z.number().finite().nonnegative(),
    energy: z.number().finite().nonnegative(),
    echoCharge: echoChargeSchema,
    perkCounters: perkCountersSchema.optional(),
    credits: z.number().finite().nonnegative(),
    roomCredits: z
      .record(z.string(), z.number().int().nonnegative())
      .optional(),
    squad: squadStateSchema.optional(),
    implantDice: z.int().nonnegative().optional(),
    implantOffer: z
      .object({
        nodeId: z.string().min(1),
        options: z.array(z.string().min(1)).min(1).max(3),
        seen: z.array(z.string().min(1)),
      })
      .refine(
        ({ options, seen }) =>
          new Set(options).size === options.length &&
          new Set(seen).size === seen.length &&
          options.every((id) => seen.includes(id)),
      )
      .optional(),
    implants: z
      .array(z.string().min(1))
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'Powtórzone id implantu w stanie runu.',
      ),
    stats: z.object({
      kills: z.number().int().nonnegative(),
      headshotKills: z.number().int().nonnegative().default(0),
      damage: runDamageStatsSchema,
    }),
    achievementProgress: runAchievementProgressSchema.optional(),
  })
  .superRefine((state, ctx) => {
    const validIds = new Set<string>();
    for (const layer of state.map.layers)
      for (const node of layer) validIds.add(node.id);

    if (
      state.implantOffer &&
      (!validIds.has(state.implantOffer.nodeId) ||
        state.implantOffer.options.some((id) => state.implants.includes(id)))
    )
      ctx.addIssue({
        code: 'custom',
        path: ['implantOffer'],
        message: 'Niepoprawna oferta implantów',
      });
    if (state.currentNodeId !== null && !validIds.has(state.currentNodeId))
      ctx.addIssue({
        code: 'custom',
        path: ['currentNodeId'],
        message: `Nieznany węzeł currentNodeId: ${state.currentNodeId}`,
      });

    for (const id of state.visited) {
      if (!validIds.has(id))
        ctx.addIssue({
          code: 'custom',
          path: ['visited'],
          message: `Nieznany węzeł w visited: ${id}`,
        });
    }
  });
