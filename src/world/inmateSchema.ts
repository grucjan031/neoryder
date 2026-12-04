import { z } from 'zod';

const finite = z.number().finite();
export const inmateSchema = z
  .object({
    id: z.string().min(1),
    cell: finite.int().min(1).max(36),
    position: z.object({ x: finite, y: finite, z: finite }).strict(),
    yaw: finite,
    pose: z.enum(['sit', 'pace', 'glass', 'rest', 'exercise', 'lean', 'dead']),
    seed: finite.int(),
    outfit: z.enum(['slate', 'olive', 'sand']),
    paceRadiusM: finite.min(0).max(1),
    speed: finite.min(0.1).max(2),
  })
  .strict();
export const inmatesSchema = z
  .array(inmateSchema)
  .max(36)
  .refine(
    (defs) =>
      new Set(defs.map((d) => d.id)).size === defs.length &&
      new Set(defs.map((d) => d.cell)).size === defs.length,
    'Każda cela i identyfikator więźnia muszą być unikalne.',
  );
export type InmateDefinition = z.infer<typeof inmateSchema>;
