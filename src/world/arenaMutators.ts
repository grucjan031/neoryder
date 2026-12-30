import { z } from 'zod';
import type { Rng } from '../core/rng';
import { implantTriggerSchema } from '../progression/implantSchema';

const multiplier = z.number().positive();
const mutatorId = z.string().regex(/^[a-z][a-z0-9-]*$/);
/** Granice mnożników z jawnym celem. */
const scale = z.number().min(0.25).max(3);

const effectSchema = z.union([
  z.discriminatedUnion('stat', [
    z.strictObject({
      stat: z.literal('gravityScale'),
      value: multiplier.lt(1),
    }),
    z.strictObject({ stat: z.literal('moveSpeed'), value: multiplier.gt(1) }),
    z.strictObject({
      stat: z.literal('ammoCapacity'),
      value: z.int().positive(),
    }),
    z.strictObject({
      stat: z.literal('arenaLightScale'),
      value: multiplier.lt(1),
    }),
  ]),
  // Tylko statystyki, które symulacja naprawdę czyta po danej stronie.
  z.discriminatedUnion('target', [
    z.strictObject({
      target: z.literal('player'),
      stat: z.enum([
        'damage',
        'damageTaken',
        'maxHealth',
        'moveSpeed',
        'dashCooldown',
        'energyRegen',
        'coolingRate',
      ]),
      value: scale,
    }),
    z.strictObject({
      target: z.literal('enemies'),
      stat: z.enum(['maxHealth', 'damage', 'moveSpeed', 'attackSpeed']),
      value: scale,
    }),
  ]),
]);
export type ArenaEffect = z.infer<typeof effectSchema>;

export const arenaMutatorSchema = z.strictObject({
  id: mutatorId.refine((id) => id !== 'seed'),
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  effect: effectSchema,
  also: z.array(effectSchema).min(1).optional(),
  triggers: z.array(implantTriggerSchema).min(1).optional(),
  /** Id mutatorów, z którymi ten nie tworzy pary. Działa w obie strony. */
  excludes: z.array(mutatorId).min(1).optional(),
});

export type ArenaMutator = z.infer<typeof arenaMutatorSchema>;

/** Wszystkie efekty mutatora: główny i dodatkowe. */
export function mutatorEffects(mutator: ArenaMutator): ArenaEffect[] {
  return [mutator.effect, ...(mutator.also ?? [])];
}

/** Czy dwa mutatory mogą działać razem. */
export function mutatorsCompatible(a: ArenaMutator, b: ArenaMutator): boolean {
  return !a.excludes?.includes(b.id) && !b.excludes?.includes(a.id);
}

export function loadArenaMutators(raws: readonly unknown[]): ArenaMutator[] {
  const loaded = raws.map((raw) => arenaMutatorSchema.parse(raw));
  loaded.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const ids = new Set(loaded.map(({ id }) => id));
  if (loaded.length === 0 || ids.size !== loaded.length)
    throw new Error(
      'Katalog mutatorów areny jest pusty albo zawiera powtórzone id.',
    );
  for (const { id, excludes } of loaded)
    for (const other of excludes ?? [])
      if (other === id || !ids.has(other))
        throw new Error(`Mutator ${id}: błędne wykluczenie ${other}.`);
  return loaded;
}

const modules = import.meta.glob('../data/mutators/*.json', {
  eager: true,
  import: 'default',
});

const catalog = loadArenaMutators(Object.values(modules));
export const arenaMutators: ReadonlyMap<string, ArenaMutator> = new Map(
  catalog.map((definition) => [definition.id, definition]),
);

export function rollArenaMutator(rng: Rng): ArenaMutator {
  return rng.fork('arena-mutator').pick(catalog);
}
