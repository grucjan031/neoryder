import { runGearSchema } from '../progression/gearSchema';
import { z } from 'zod';
import { bestiaryTallySchema } from '../progression/bestiarySchema';
import { powerLevelsSchema } from '../combat/powers/powerSchema';
import { squadStateSchema } from '../allies/roster';
import { echoChargeSchema } from '../progression/coreDefinitions';
import { perkCountersSchema } from '../progression/perks/counters';
import { savedLoadoutSchema } from '../progression/loadout';

export const missionCheckpointSchema = z.object({
  /** Bestiariusz: spotkania i zabójstwa z tego podejścia, jeszcze nierozliczone. */
  bestiary: bestiaryTallySchema.optional().catch(undefined),
  attemptId: z.string().min(1),
  missionId: z.string().min(1),
  levelId: z.string().min(1),
  seed: z.string(),
  checkpointId: z.string().min(1),
  objectives: z.record(z.string(), z.enum(['pending', 'active', 'done'])),
  completedEncounters: z.array(z.string()),
  echoCharge: echoChargeSchema,
  perkCounters: perkCountersSchema.optional(),
  squad: squadStateSchema.optional(),
  raisedAlarms: z.array(z.string()).optional(),
  escort: z
    .object({
      position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
      hp: z.number().finite().nonnegative(),
      state: z.enum(['waiting', 'following', 'holding', 'evacuated', 'dead']),
      hideSpot: z.number().int().nonnegative().optional(),
      alarmHandled: z.boolean(),
    })
    .optional(),
  heardRadio: z.array(z.string()).optional(),
  bonusStates: z.record(z.string(), z.enum(['done', 'failed'])).optional(),
  shutdownInterruptions: z
    .record(z.string(), z.number().int().nonnegative())
    .optional(),
  countdown: z
    .object({
      id: z.string(),
      remainingS: z.number().finite().nonnegative(),
      running: z.boolean(),
    })
    .optional(),
  blackout: z.boolean().optional(),
  chorus: z
    .object({
      clock: z
        .object({
          elapsedS: z.number().nonnegative(),
          periodS: z.number().positive(),
          windowS: z.number().positive(),
          active: z.boolean(),
        })
        .refine(
          (c) => c.elapsedS < c.periodS && c.windowS <= c.periodS,
          'Faza zegara poza zakresem.',
        ),
      parries: z.number().int().nonnegative(),
      warned: z.boolean(),
    })
    .optional(),
  floodElapsedS: z.number().finite().nonnegative().optional(),
  elapsedS: z.number().finite().nonnegative(),
  wipe: z
    .object({
      id: z.string(),
      position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
      elapsedS: z.number().finite().nonnegative(),
    })
    .optional(),
  kills: z.number().int().nonnegative().optional(),
  completed: z.boolean(),
  failed: z.boolean().optional(),
  loadout: savedLoadoutSchema,
  talents: z.array(z.string()),
  gear: runGearSchema,
  powerLevels: powerLevelsSchema.optional(),
  implants: z.array(z.string()),
  threatLevel: z.number().int().nonnegative(),
});
export type MissionCheckpoint = z.infer<typeof missionCheckpointSchema>;
