import { z } from 'zod';

/** Stany muzyki (poza „off”, który oznacza ciszę). */
export const MUSIC_LOOPS = ['calm', 'combat', 'boss'] as const;
/**
 * Warianty spokoju wybierane szafą grającą w kryjówce (kolejno: calm, calmRain, calmDawn, calmWaltz;
 * indeks = numer utworu szafy).
 */
export const CALM_VARIANTS = ['calmRain', 'calmDawn', 'calmWaltz'] as const;
export const JUKEBOX_LOOPS = ['calm', ...CALM_VARIANTS] as const;
export const ALL_MUSIC_LOOPS = [
  ...MUSIC_LOOPS,
  ...CALM_VARIANTS,
  'act1Calm',
  'act2Calm',
  'act2Combat',
  'act3Calm',
  'act3Combat',
  'stealth',
  'menu',
  'club',
  'clubCombat',
  'act1Combat',
] as const;
export type MusicLoopId = (typeof ALL_MUSIC_LOOPS)[number];
export type MusicState = MusicLoopId | 'off';

export const musicPaletteSchema = z
  .object({
    calm: z.enum(ALL_MUSIC_LOOPS),
    combat: z.enum(ALL_MUSIC_LOOPS),
    boss: z.enum(ALL_MUSIC_LOOPS),
    stealth: z.enum(ALL_MUSIC_LOOPS),
  })
  .strict();
export type MusicPalette = z.infer<typeof musicPaletteSchema>;
/** Muzyka pokoju (`roomSchema.music`): własne pętle i strefa, w której słychać je wyraźnie. */
export const roomMusicSchema = musicPaletteSchema
  .partial()
  .extend({
    /** Poza prostokątem (m) muzyka cichnie za ścianami: pełny filtr po `fadeM`. */
    clearZone: z
      .object({
        minX: z.number(),
        maxX: z.number(),
        minZ: z.number(),
        maxZ: z.number(),
        fadeM: z.number().positive(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type RoomMusic = z.infer<typeof roomMusicSchema>;
export const actPalettesSchema = z
  .object({
    '1': musicPaletteSchema,
    '2': musicPaletteSchema,
    '3': musicPaletteSchema,
  })
  .strict();

/**
 * Utwór z public/assets/music/. Muzyka gra wyłącznie z plików, nigdy z syntezy.
 * Pierwszy przebieg gra od początku pliku; w chwili `loopEndS` drugi egzemplarz wchodzi od
 * `loopStartS` i przenika się z wybrzmieniem pierwszego przez `loopFadeS`.
 */
export const recordingSchema = z
  .object({
    file: z.string().regex(/^[\w-]+\.(mp3|ogg|m4a|wav)$/),
    /** Wyrównanie głośności utworu. */
    gain: z.number().finite().positive().max(8).default(1),
    loopStartS: z.number().finite().nonnegative().default(0),
    /** Brak = koniec pliku. */
    loopEndS: z.number().finite().positive().optional(),
    loopFadeS: z.number().finite().positive().max(8).default(1),
    /** Utwory o tej samej nazwie grają w jednej fazie: przejście trafia w to samo miejsce taktu. */
    sync: z.string().min(1).optional(),
  })
  .strict()
  .refine((r) => r.loopEndS === undefined || r.loopEndS > r.loopStartS + 1, {
    message: 'pętla nagrania musi trwać ponad sekundę',
  });
export type MusicRecording = z.infer<typeof recordingSchema>;

export const musicLoopSchema = z
  .object({
    /** Nagrania tego stanu; przy kilku kolejne wejścia biorą kolejne (pierwsze z seeda). */
    recordings: z.array(recordingSchema).min(1),
  })
  .strict();
export type MusicLoop = z.infer<typeof musicLoopSchema>;

export const musicSchema = z
  .object({
    /** Czas crossfade'u między pętlami (s). */
    fadeS: z.number().finite().min(0.2).max(6),
    loops: z
      .object({
        calm: musicLoopSchema,
        combat: musicLoopSchema,
        boss: musicLoopSchema,
        calmRain: musicLoopSchema,
        calmDawn: musicLoopSchema,
        calmWaltz: musicLoopSchema,
        act1Calm: musicLoopSchema,
        act2Calm: musicLoopSchema,
        act2Combat: musicLoopSchema,
        act3Calm: musicLoopSchema,
        act3Combat: musicLoopSchema,
        stealth: musicLoopSchema,
        menu: musicLoopSchema,
        club: musicLoopSchema,
        clubCombat: musicLoopSchema,
      })
      .strict(),
  })
  .strict()
  .transform((def) => ({
    ...def,
    loops: { ...def.loops, act1Combat: def.loops.combat },
  }));
export type MusicDefinition = z.infer<typeof musicSchema>;

export function loadMusic(data: unknown): MusicDefinition {
  return musicSchema.parse(data);
}

/** Punkty pętli przycięte do długości pliku i sposób przenikania na styku. */
export interface RecordingSpan {
  startS: number;
  endS: number;
  fadeS: number;
  /** Ile przed `endS` wchodzi drugi egzemplarz (0 = dokładnie w `endS`). */
  leadS: number;
}

export function recordingSpan(
  r: MusicRecording,
  durationS: number,
): RecordingSpan {
  const endS = Math.min(r.loopEndS ?? durationS, durationS);
  const startS = Math.min(r.loopStartS, Math.max(0, endS - 1));
  const fadeS = Math.min(r.loopFadeS, (endS - startS) / 2);
  const tailS = durationS - endS;
  if (tailS >= fadeS) return { startS, endS, fadeS, leadS: 0 };
  // Za końcem pętli brakuje dźwięku: przenikanie kończy się w `endS`, a drugi egzemplarz
  // wchodzi o tyle wcześniej w pliku, żeby takty nadal się zgadzały.
  if (startS >= fadeS) return { startS, endS, fadeS, leadS: fadeS };
  // Plik bez zapasu z obu stron: tylko tyle przenikania, ile jest materiału.
  const lead = startS > tailS;
  const shortS = Math.max(0.01, startS, tailS);
  return { startS, endS, fadeS: shortS, leadS: lead ? shortS : 0 };
}
