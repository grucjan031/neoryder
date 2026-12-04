import { z } from 'zod';

const finite = z.number().finite();
const positive = finite.positive();
const vector = z.object({ x: finite, y: finite, z: finite });
const dimensions = z.object({ x: positive, y: positive, z: positive });
// Zamknięta paleta środowiska: nie pozwala danym użyć kolorów ról walki.
export const aquariumColor = z.enum([
  '#10233c',
  '#163744',
  '#243451',
  '#28634e',
  '#658cac',
  '#a8bdd0',
  '#8a79ba',
  '#d2ad64',
  '#fff1d6',
  '#789b70',
  '#42546c',
]);
export const aquariumShoalSchema = z.object({
  species: z.enum([
    'shark',
    'ray',
    'school',
    'jelly',
    'turtle',
    'reef',
    'wrasse',
    'angelfish',
    'butterfly',
  ]),
  count: finite.int().min(1).max(512),
  scale: positive.max(4),
  speed: positive.max(2),
  color: aquariumColor,
  center: vector,
  range: dimensions,
  schoolSpread: finite.min(0).max(1),
  tailBeatHz: positive.max(8),
  tailAmplitude: finite.min(0).max(0.25),
});

export const aquariumSchema = z
  .object({
    id: z.string().min(1),
    seed: finite.int(),
    position: vector,
    size: dimensions,
    waterColor: aquariumColor,
    sandColor: aquariumColor,
    habitatCount: finite.int().min(0).max(240),
    bubbleCount: finite.int().min(0).max(256),
    shafts: finite.int().min(0).max(12),
    substrate: z.boolean().optional(),
    floorCausticsY: finite.optional(),
    shoals: z.array(aquariumShoalSchema).min(1).max(12),
  })
  .superRefine((tank, ctx) => {
    if (tank.shoals.reduce((sum, s) => sum + s.count, 0) > 2048)
      ctx.addIssue({
        code: 'custom',
        path: ['shoals'],
        message: 'Limit 2048 osobników na zbiornik.',
      });
    tank.shoals.forEach((s, i) => {
      for (const axis of ['x', 'y', 'z'] as const)
        if (
          Math.abs(s.center[axis]) + s.range[axis] + s.scale >
          tank.size[axis] / 2
        )
          ctx.addIssue({
            code: 'custom',
            path: ['shoals', i, 'range', axis],
            message: 'Tor z obwiednią zwierzęcia wychodzi poza zbiornik.',
          });
    });
  });
export const aquariumsSchema = z
  .array(aquariumSchema)
  .max(8)
  .refine(
    (tanks) => new Set(tanks.map((t) => t.id)).size === tanks.length,
    'Id zbiorników muszą być unikalne.',
  );
export type AquariumDefinition = z.infer<typeof aquariumSchema>;
export type AquariumShoal = z.infer<typeof aquariumShoalSchema>;
