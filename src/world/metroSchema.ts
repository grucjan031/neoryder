import { z } from 'zod';
import trainData from '../data/metro/train.json';

const finite = z.number().finite();
const positive = z.number().finite().positive();
const vec3 = z.object({ x: finite, y: finite, z: finite });

/** Wymiary składu: wspólne dla kolizji (metro.ts) i modelu GLB (`_run16Train.mjs`). */
export const metroTrainSchema = z
  .object({
    cars: positive.int(),
    carLengthM: positive,
    gangwayM: positive,
    widthM: positive,
    wallM: positive,
    innerHeightM: positive,
    roofTopM: positive,
    chassisDepthM: positive,
    doorX: z.array(finite).min(1),
    doorWidthM: positive,
    doorHeightM: positive,
  })
  .strict();
export const metroTrain = metroTrainSchema.parse(trainData);
export const metroTrainLengthM =
  metroTrain.cars * metroTrain.carLengthM +
  (metroTrain.cars - 1) * metroTrain.gangwayM;

/** Środki wagonów wzdłuż składu. */
export const metroCarCenters = Array.from(
  { length: metroTrain.cars },
  (_, i) =>
    (i - (metroTrain.cars - 1) / 2) *
    (metroTrain.carLengthM + metroTrain.gangwayM),
);

/**
 * Ruch metra w pokoju. Tory biegną wzdłuż X. `direction` 1 jedzie w stronę +X i ma peron
 * po stronie +Z, −1 odwrotnie (ten sam model obrócony o 180°).
 */
export const metroSchema = z
  .object({
    model: z.string().regex(/^[a-z0-9_]+$/),
    /** Wysokość peronu i podłogi wagonu. */
    floorY: finite,
    /** Środek składu podczas postoju. */
    stopX: finite,
    /** Droga od ukrycia w tunelu do miejsca postoju. */
    approachM: positive,
    tracks: z
      .array(
        z
          .object({
            id: z.string().min(1),
            destination: z.string().min(1),
            accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            z: finite,
            direction: z.union([z.literal(1), z.literal(-1)]),
            /** Chwila pierwszego zatrzymania od startu pokoju. */
            firstStopS: z.number().finite().nonnegative(),
          })
          .strict(),
      )
      .min(1)
      .refine(
        (tracks) => new Set(tracks.map((t) => t.id)).size === tracks.length,
        'Powtórzone id toru.',
      ),
    /** Tablice z odliczaniem do odjazdu lub przyjazdu. */
    boards: z.array(
      z
        .object({
          track: z.string().min(1),
          position: vec3,
          yaw: finite,
          size: z.object({ w: positive, h: positive }),
        })
        .strict(),
    ),
  })
  .strict()
  .refine(
    (m) => m.boards.every((b) => m.tracks.some((t) => t.id === b.track)),
    'Tablica wskazuje nieznany tor.',
  );
export type MetroDefinition = z.infer<typeof metroSchema>;
export type MetroTrack = MetroDefinition['tracks'][number];
