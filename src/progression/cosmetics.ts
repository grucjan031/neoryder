import { z } from 'zod';
import { allySchema } from '../allies/allySchema';
import { achievementDefinitions } from './achievementsSchema';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const base = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1),
  achievement: z
    .string()
    .refine((id) => achievementDefinitions.has(id), 'Nieznana naszywka'),
});
const fraction = z.number().min(0).max(1);
export const bladeSkinSchema = base
  .extend({
    description: z.string().min(1),
    rarity: z.enum(['standard', 'rzadki', 'elitarny', 'mistrzowski']),
    hilt: color,
    trim: color,
    glow: color,
    core: color.optional(),
    metalness: fraction,
    roughness: fraction,
  })
  .strict();
export const weaponNeonSchema = base
  .extend({
    color,
    pulse: z
      .object({ min: fraction, max: fraction, periodS: z.number().positive() })
      .refine((p) => p.min <= p.max)
      .optional(),
  })
  .strict();
export const allyOutfitSchema = base
  .extend({
    ...allySchema.shape.look.shape,
    ally: z.enum(['nadia', 'szron']),
  })
  .strict();
export type Cosmetic = z.infer<
  typeof bladeSkinSchema | typeof weaponNeonSchema | typeof allyOutfitSchema
>;
export type WeaponNeon = z.infer<typeof weaponNeonSchema>;

function catalog<T extends { id: string }>(
  schema: z.ZodType<T>,
  files: Record<string, unknown>,
): ReadonlyMap<string, T> {
  const result = new Map<string, T>();
  for (const [path, raw] of Object.entries(files)) {
    const item = schema.parse(raw);
    if (!path.endsWith('/' + item.id + '.json') || result.has(item.id))
      throw new Error('Błędny identyfikator kosmetyku: ' + path);
    result.set(item.id, item);
  }
  return result;
}
export const bladeSkins = catalog(
  bladeSkinSchema,
  import.meta.glob('../data/bladeSkins/*.json', {
    eager: true,
    import: 'default',
  }),
);
export const weaponNeons = catalog(
  weaponNeonSchema,
  import.meta.glob('../data/weaponNeons/*.json', {
    eager: true,
    import: 'default',
  }),
);
export const allyOutfits = catalog(
  allyOutfitSchema,
  import.meta.glob('../data/allyOutfits/*.json', {
    eager: true,
    import: 'default',
  }),
);
