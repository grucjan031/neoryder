import { z } from 'zod';

export const freeplayUnlocked = (completed: readonly string[]) =>
  completed.includes('m20-cisza');

const ENDLESS_VERSION = 2;
const limit = 10;
const scoreSchema = z.strictObject({
  wave: z.int().nonnegative(),
  elapsedS: z.number().nonnegative(),
});
const entrySchema = scoreSchema.extend({
  threatTier: z.int().positive().nullable(),
  date: z.iso.datetime().nullable(),
  seed: z.string().nullable(),
  build: z
    .strictObject({
      weapons: z.array(z.string()),
      powers: z.array(z.string()),
      blade: z.string(),
    })
    .nullable(),
  squad: z.array(z.string()),
  mutators: z.array(z.string()),
});
const boardSchema = z.array(entrySchema).max(limit);
const recordSchema = z.strictObject({
  endlessVersion: z.literal(ENDLESS_VERSION),
  boards: z
    .object({ endless: boardSchema, freeplay: boardSchema })
    .catchall(boardSchema)
    .refine((b) =>
      Object.keys(b).every(
        (k) =>
          k === 'endless' ||
          k === 'freeplay' ||
          /^weekly:\d{4}-W\d{2}$/.test(k),
      ),
    ),
});
export type EndlessScore = z.infer<typeof scoreSchema>;
export type EndlessEntry = z.infer<typeof entrySchema>;
export type EndlessBoards = z.infer<typeof recordSchema>['boards'];
export type ProfileId = 'endless' | 'freeplay' | `weekly:${string}`;
export interface BoardResult {
  board: EndlessEntry[];
  rank: number | null;
}

function entry(score: EndlessScore | EndlessEntry): EndlessEntry {
  return entrySchema.parse({
    date: null,
    seed: null,
    build: null,
    threatTier: null,
    squad: [],
    mutators: [],
    ...score,
  });
}

export function decodeEndless(raw: unknown) {
  const boards: EndlessBoards = { endless: [], freeplay: [] };
  const record = recordSchema.safeParse(raw);
  if (record.success)
    return { status: 'ok', boards: record.data.boards } as const;
  const legacy = z
    .strictObject({ endlessVersion: z.literal(1), best: scoreSchema })
    .safeParse(raw);
  if (legacy.success) boards.endless.push(entry(legacy.data.best));
  if (legacy.success || raw == null) return { status: 'ok', boards } as const;
  const version = z.object({ endlessVersion: z.int() }).safeParse(raw);
  return {
    status:
      version.success && version.data.endlessVersion > ENDLESS_VERSION
        ? 'future'
        : 'corrupt',
    boards,
  } as const;
}

export function insertEndless(
  boards: EndlessBoards,
  profile: ProfileId,
  score: EndlessScore | EndlessEntry,
) {
  const candidate = entry(score);
  const sorted = [...(boards[profile] ?? []), candidate].sort(
    (a, b) => b.wave - a.wave || a.elapsedS - b.elapsedS,
  );
  const board = sorted.slice(0, limit);
  return {
    record: {
      endlessVersion: ENDLESS_VERSION,
      boards: { ...boards, [profile]: board },
    },
    result: {
      board,
      rank: board.includes(candidate) ? board.indexOf(candidate) + 1 : null,
    },
  };
}
