import { z } from 'zod';
import { flickerSchema } from '../../world/dressingSchema';

const coordinate = z.number().finite();
const point = z.strictObject({ x: coordinate, y: coordinate, z: coordinate });
const extent = z.number().finite().positive();
const tint = z.enum(['#fff1d6', '#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff']);

export const hideoutAmbienceSchema = z.strictObject({
  layoutId: z.string().min(1),
  train: z
    .strictObject({ from: point, to: point, light: point, color: tint })
    .refine(
      ({ from, to }) => from.x > to.x && from.y === to.y && from.z === to.z,
      'Reflektory portalu E muszą zbliżać się na zachód po osi toru.',
    ),
  dust: z
    .array(
      z.strictObject({
        top: point,
        size: z.strictObject({ x: extent, y: extent, z: extent }),
      }),
    )
    .min(1),
  steam: z
    .array(
      z.strictObject({
        position: point,
        kind: z.enum(['pipe', 'fire']),
      }),
    )
    .min(1),
  drips: z
    .array(
      z
        .strictObject({ from: point, waterY: coordinate })
        .refine(
          ({ from, waterY }) => from.y > waterY,
          'Źródło kropli musi być ponad taflą wody.',
        ),
    )
    .min(1),
  lamps: z
    .array(
      z.strictObject({
        position: point,
        pattern: flickerSchema.shape.pattern,
      }),
    )
    .min(2)
    .max(3),
});

export type HideoutAmbienceDef = z.infer<typeof hideoutAmbienceSchema>;
