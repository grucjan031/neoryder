import { z } from 'zod';

/** Wersja formatu zapisu ducha; niezależna od `SAVE_VERSION`. */
export const GHOST_VERSION = 1;
/** Odstęp próbek w czasie misji (s). Część formatu: zmiana wymaga nowej wersji. */
export const GHOST_SAMPLE_S = 0.1;
/** Liczb na próbkę: dx, dy, dz (cm), obrót (stopnie, różnica), stan. */
export const GHOST_STRIDE = 5;
export const GHOST_STATES = ['idle', 'run', 'slide', 'jump', 'dash'] as const;
export type GhostState = (typeof GHOST_STATES)[number];
/** Górna granica odczytu; limit nagrywania (`tuning.ghost.limitS`) mieści się w niej. */
const MAX_SAMPLES = 36_000;

const index = z.int().nonnegative();
const runSchema = z
  .strictObject({
    ghostVersion: z.literal(GHOST_VERSION),
    missionId: z.string().min(1),
    /** Skrót danych mapy z chwili nagrania. */
    map: z.uint32(),
    /** Czas całej próby (ms). */
    ms: index,
    splits: z.array(z.strictObject({ id: z.string().min(1), ms: index })),
    data: z.array(z.int()).max(MAX_SAMPLES * GHOST_STRIDE),
    /** Próbki poprzedzone skokiem pozycji: duch nie przelatuje do nich po prostej. */
    breaks: z.array(index),
  })
  .refine(
    (run) =>
      run.data.length % GHOST_STRIDE === 0 &&
      run.data.every(
        (v, i) => i % GHOST_STRIDE !== 4 || (v >= 0 && v < GHOST_STATES.length),
      ),
    'Nieprawidłowe próbki.',
  );
export type GhostRun = z.infer<typeof runSchema>;

/** Uszkodzony albo obcy zapis oznacza brak ducha. */
export function decodeGhost(raw: unknown, missionId: string): GhostRun | null {
  const run = runSchema.safeParse(raw);
  return run.success && run.data.missionId === missionId ? run.data : null;
}

export function isFutureGhost(raw: unknown): boolean {
  const version = z.object({ ghostVersion: z.int() }).safeParse(raw);
  return version.success && version.data.ghostVersion > GHOST_VERSION;
}

export const ghostKey = (missionId: string) => `ghost:${missionId}`;

export interface GhostSavePort {
  load(missionId: string): Promise<GhostRun | null>;
  /** Jedna próba na misję; rekord nowszej wersji gry zostaje nietknięty. */
  save(run: GhostRun): Promise<void>;
}
