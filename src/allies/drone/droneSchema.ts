import { z } from 'zod';
import base from '../../data/allyDrone/drone.json';

export const roleSchema = z.enum(['hunter', 'gunship', 'medic']);
const positive = z.number().positive();
export const droneBase = z
  .object({
    hp: positive,
    speed: positive,
    heightM: positive,
    orbitM: positive,
    orbitRadS: positive,
    radiusM: positive,
    rangeM: positive,
    respawnS: positive,
    healThreshold: z.number().min(0).max(1),
    projectileSpeed: positive,
    defaultCore: roleSchema,
  })
  .strict()
  .parse(base);

export const droneModuleSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string().min(1),
    slot: z.enum(['core', 'weapon', 'utility']),
    role: roleSchema.optional(),
    stats: z
      .object({
        damage: positive.optional(),
        intervalS: positive.optional(),
        markS: positive.optional(),
        heal: positive.optional(),
        tagMultipliers: z.record(z.string(), positive).optional(),
        hpScale: positive.optional(),
        rangeScale: positive.optional(),
        repairScale: positive.optional(),
      })
      .strict(),
  })
  .strict();
export const droneModules = new Map<
  string,
  z.infer<typeof droneModuleSchema>
>();
for (const raw of Object.values(
  import.meta.glob('../../data/allyDrone/modules/*.json', {
    eager: true,
    import: 'default',
  }),
)) {
  const mod = droneModuleSchema.parse(raw);
  if (droneModules.has(mod.id))
    throw new Error(`Powtórzony moduł drona: ${mod.id}`);
  droneModules.set(mod.id, mod);
}
export const droneSelectionSchema = z
  .object({
    core: roleSchema,
    weapon: z.string().optional(),
    utility: z.string().optional(),
  })
  .strict()
  .refine(
    (selection) =>
      (['weapon', 'utility'] as const).every((slot) => {
        const id = selection[slot];
        if (id === undefined) return true;
        const mod = droneModules.get(id);
        return mod?.slot === slot && (!mod.role || mod.role === selection.core);
      }),
    'Moduł nie pasuje do konfiguracji drona.',
  );
export type DroneSelection = z.infer<typeof droneSelectionSchema>;

export function resolveDrone(selection: DroneSelection) {
  const { core, weapon, utility } = droneSelectionSchema.parse(selection);
  const stats = {
    ...droneModules.get(core)!.stats,
    ...droneModules.get(weapon ?? '')?.stats,
    ...droneModules.get(utility ?? '')?.stats,
  };
  return {
    ...droneBase,
    ...stats,
    hp: droneBase.hp * (stats.hpScale ?? 1),
    rangeM: droneBase.rangeM * (stats.rangeScale ?? 1),
    respawnS: droneBase.respawnS * (stats.repairScale ?? 1),
  };
}
