import { z } from 'zod';
import { droneModules } from '../allies/drone/droneSchema';
import {
  bladeDefinitions,
  isAvailableBlade,
} from '../combat/melee/bladeSchema';
import { powerDefinitions } from '../combat/powers/definitions';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';
import { skinDefinitions } from './skinSchema';
import unlocksData from '../data/meta/unlocks.json';
import { coreDefinitions } from './coreDefinitions';
import { moduleDefinitions } from './moduleSchema';

export const SLOT_IDS = ['power2'] as const;
/** Dawne sloty broni (przed slotami 1/2/3); zostają w starych zapisach, warsztat ich nie pokazuje. */
export const LEGACY_SLOT_UNLOCKS: readonly string[] = [
  'slot:weapon2',
  'slot:weapon3',
];

/** Id odblokowania: `weapon:<id>` | `power:<id>` | `blade:<id>` | `slot:power2`; przedmiot musi istnieć w danych. */
export const unlockIdSchema = z.string().superRefine((id, ctx) => {
  const separator = id.indexOf(':');
  const kind = id.slice(0, separator);
  const name = id.slice(separator + 1);
  const known =
    separator > 0 &&
    ((kind === 'weapon' && weaponDefinitions.has(name)) ||
      (kind === 'skin' && skinDefinitions.has(name)) ||
      (kind === 'power' && powerDefinitions.has(name)) ||
      (kind === 'blade' && bladeDefinitions.has(name)) ||
      (kind === 'core' && coreDefinitions.has(name)) ||
      (kind === 'module' && moduleDefinitions.has(name)) ||
      (kind === 'drone' && name === 'base') ||
      (kind === 'droneModule' && droneModules.has(name)) ||
      (kind === 'slot' && (SLOT_IDS as readonly string[]).includes(name)));
  if (!known)
    ctx.addIssue({ code: 'custom', message: `Nieznane odblokowanie: ${id}` });
});

const costAmount = z.number().int().min(0);

export const unlockSchema = z
  .object({
    id: unlockIdSchema,
    cost: z
      .object({ data: costAmount.optional(), cores: costAmount.optional() })
      .strict()
      .refine(
        (cost) => cost.data !== undefined || cost.cores !== undefined,
        'Koszt wymaga Danych lub Rdzeni.',
      ),
    minLevel: z.number().int().min(1).optional(),
    /** Id osiągnięcia, bez którego odblokowania nie da się kupić (S4b-01). */
    requiresAchievement: z.string().min(1).optional(),
  })
  .strict();
export type UnlockDefinition = z.infer<typeof unlockSchema>;

export const unlocksSchema = z
  .array(unlockSchema)
  .refine(
    (list) => new Set(list.map((u) => u.id)).size === list.length,
    'Powtórzone id odblokowania.',
  );

export function loadUnlocks(data: unknown): UnlockDefinition[] {
  return unlocksSchema.parse(data);
}

export function loadUnlockDefinitions(
  data: unknown,
): ReadonlyMap<string, UnlockDefinition> {
  return new Map(loadUnlocks(data).map((unlock) => [unlock.id, unlock]));
}

export function isAvailableUnlock(id: string): boolean {
  return (
    !id.startsWith('blade:') || isAvailableBlade(id.slice('blade:'.length))
  );
}

export function isWorkshopOffer(
  id: string,
  unlocks: readonly string[],
  blades: ReadonlyMap<
    string,
    { hidden: boolean; upgradeable?: boolean }
  > = bladeDefinitions,
): boolean {
  if (!isAvailableUnlock(id)) return false;
  if (
    !id.startsWith('core:') ||
    coreDefinitions.get(id.slice('core:'.length))?.path !== 'blade'
  )
    return true;
  for (const [key, blade] of blades)
    if (
      !blade.hidden &&
      blade.upgradeable !== false &&
      unlocks.includes(`blade:${key}`)
    )
      return true;
  return false;
}

export const unlockDefinitions = loadUnlockDefinitions([
  ...unlocksData,
  ...[...coreDefinitions.values()].map(({ id, cost, achievement }) => ({
    id: `core:${id}`,
    cost,
    requiresAchievement: achievement,
  })),
]);
