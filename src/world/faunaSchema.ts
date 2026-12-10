import { z } from 'zod';

const finite = z.number().finite();
const positive = finite.positive();
const vector = z.object({ x: finite, y: finite, z: finite });

/** Zamknięta paleta: zwierzęta nie mogą nosić barw ról walki (ADR 0006). */
export const faunaColor = z.enum([
  '#3d7bff',
  '#8a5cff',
  '#ffae1a',
  '#fff1d6',
  '#6fa04a',
  '#b98a2c',
  '#4a3b2c',
  '#2b3038',
]);

/** Zwierzę naziemne: co `pauseS` wychodzi z kryjówki i przechodzi trasę, na zmianę w obie strony. */
export const crawlerSchema = z.object({
  kind: z.enum(['snake', 'spider', 'beetle']),
  path: z.array(vector).min(2).max(24),
  speedMps: positive.max(4),
  pauseS: finite.min(0).max(120),
  offsetS: finite.min(0).max(600),
  scale: positive.max(3),
  color: faunaColor,
});

/** Rój motyli krążący wokół punktu. */
export const flutterSchema = z.object({
  kind: z.literal('butterfly'),
  center: vector,
  range: z.object({ x: positive, y: positive, z: positive }),
  count: finite.int().min(1).max(32),
  speed: positive.max(2),
  scale: positive.max(3),
  color: faunaColor,
});

/** Spadające strugi wodospadu: prostokąt `widthM` × `heightM` od górnej krawędzi, lico po +Z przed obrotem. */
export const waterfallSchema = z.object({
  kind: z.literal('waterfall'),
  position: vector,
  yaw: finite.optional(),
  widthM: positive.max(12),
  heightM: positive.max(16),
  count: finite.int().min(1).max(160),
});

export const faunaSchema = z
  .array(
    z.discriminatedUnion('kind', [
      crawlerSchema,
      flutterSchema,
      waterfallSchema,
    ]),
  )
  .max(48);

export type CrawlerDefinition = z.infer<typeof crawlerSchema>;
export type FlutterDefinition = z.infer<typeof flutterSchema>;
export type WaterfallDefinition = z.infer<typeof waterfallSchema>;
export type FaunaDefinition = z.infer<typeof faunaSchema>[number];
