import { droneSelectionSchema } from '../allies/drone/droneSchema';
import { z } from 'zod';
import {
  bladeDefinitions,
  DEFAULT_BLADE_ID,
} from '../combat/melee/bladeSchema';
import {
  weaponCategoryOf,
  weaponDefinitions,
} from '../combat/weapons/weaponSchema';
import {
  normalizeWeaponOrder,
  repairWeaponLoadout,
} from '../combat/weapons/weaponSlots';
import { powerDefinitions } from '../combat/powers/definitions';
import { coreSlotsSchema } from './coreDefinitions';
import { sanitizeModules } from './moduleSchema';

export function repairBladeLoadout<
  T extends { blade: string; cores?: z.infer<typeof coreSlotsSchema> },
>(loadout: T): T {
  const blade = bladeDefinitions.get(loadout.blade)?.hidden
    ? DEFAULT_BLADE_ID
    : loadout.blade;
  if (loadout.cores?.blade && !bladeDefinitions.get(blade)?.upgradeable) {
    const cores = { ...loadout.cores };
    delete cores.blade;
    return { ...loadout, blade, cores };
  }
  return blade === loadout.blade ? loadout : { ...loadout, blade };
}

const uniqueIds = (ids: string[]): boolean => new Set(ids).size === ids.length;

export const loadoutSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    blade: z
      .string()
      .refine((id) => bladeDefinitions.has(id), 'Nieznane ostrze'),
    startHeld: z.enum(['blade', 'gun']).default('blade'),
    startWeapon: z.string().optional(),
    drone: droneSelectionSchema.optional(),
    weapons: z
      .array(
        z.string().refine((id) => weaponDefinitions.has(id), 'Nieznana broń'),
      )
      .min(1)
      .max(3)
      .refine(uniqueIds, 'Powtórzone id broni')
      // Sloty 2 i 3: zapis runu sprzed slotów mógł mieć trzy bronie — zostaje główna i podręczna.
      // Gotowe zestawy mogą mieć dwie bronie główne (jak z perkiem `dualPrimary`).
      .transform((ids) =>
        normalizeWeaponOrder(
          repairWeaponLoadout(ids, weaponCategoryOf, true),
          weaponCategoryOf,
        ),
      ),
    powers: z
      .array(
        z.string().refine((id) => powerDefinitions.has(id), 'Nieznana moc'),
      )
      .min(1)
      .max(2)
      .refine(uniqueIds, 'Powtórzone id mocy'),
    tags: z.array(z.string().startsWith('#')),
    bladeSkin: z.string().optional(),
    weaponNeon: z.string().optional(),
    skins: z.record(z.string(), z.string()).optional(),
    cores: coreSlotsSchema,
    modules: z.record(z.string().min(1), z.array(z.string())).optional(),
  })
  .refine(
    ({ startWeapon, weapons }) =>
      startWeapon === undefined || weapons.includes(startWeapon),
    {
      path: ['startWeapon'],
      message: 'Broń startowa musi należeć do listy weapons tego zestawu.',
    },
  )
  .transform((loadout) =>
    repairBladeLoadout(
      loadout.modules === undefined
        ? loadout
        : {
            ...loadout,
            modules: sanitizeModules(loadout.weapons, loadout.modules),
          },
    ),
  );

type NormalizedLoadout = z.infer<typeof loadoutSchema>;
/** Wyposażenie podane przez scenę może pochodzić ze starszej definicji. */
export type Loadout = Omit<NormalizedLoadout, 'cores'> &
  Partial<Pick<NormalizedLoadout, 'cores'>>;
export const savedLoadoutSchema: z.ZodType<Loadout> = loadoutSchema;

export function startWeaponIndex({
  startHeld,
  startWeapon,
  weapons,
}: Loadout): number {
  if (startHeld !== 'gun' || startWeapon === undefined) return 0;
  return Math.max(0, weapons.indexOf(startWeapon));
}

export function loadLoadout(data: unknown): Loadout {
  return loadoutSchema.parse(data);
}

export function loadLoadoutDefinitions(
  data: readonly unknown[],
): ReadonlyMap<string, Loadout> {
  const definitions = new Map<string, Loadout>();
  for (const raw of data) {
    const definition = loadLoadout(raw);
    if (definitions.has(definition.id))
      throw new Error(`Powtórzone id ekwipunku: ${definition.id}`);
    definitions.set(definition.id, definition);
  }
  return definitions;
}

const modules = import.meta.glob('../data/loadouts/*.json', {
  eager: true,
  import: 'default',
});
export const loadoutDefinitions = loadLoadoutDefinitions(
  Object.values(modules),
);
