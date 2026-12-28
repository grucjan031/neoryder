import { z } from 'zod';
import songData from '../data/audio/concert.json';

/** Nagranie grane na żywo w barze (`loops.json`, rodzaj `concert`): czas i rytm dla sceny oraz rąk muzyka. */
export const concertSongSchema = z
  .object({
    bpm: z.number().positive(),
    /** Chwila pierwszego uderzenia w nagraniu (s). */
    firstBeatS: z.number().nonnegative(),
    /** Do wybrzmienia ostatniego akordu (s). */
    durationS: z.number().positive(),
  })
  .strict();
export type ConcertSong = z.infer<typeof concertSongSchema>;

export const concertSong: ConcertSong = concertSongSchema.parse(songData);
