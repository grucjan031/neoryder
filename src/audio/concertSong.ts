import { z } from 'zod';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import songData from '../data/audio/concert.json';
import { midiToHz, noteToMidi } from './musicSchema';

const note = z
  .string()
  .refine((n) => Number.isFinite(noteToMidi(n)), 'Nieznana nuta.');
const EIGHTHS_PER_BEAT = 2;

/** Piosenka grana na żywo w barze: chwyty, sposób gry w takcie i nucona melodia (osiem kroków na takt). */
export const concertSongSchema = z
  .object({
    bpm: z.number().positive(),
    beatsPerBar: z.number().int().positive(),
    /** Chwyt = dźwięki strun od najniższej. */
    chords: z.record(z.string(), z.array(note).length(5)),
    bars: z
      .array(
        z
          .object({
            chord: z.string(),
            play: z.enum(['pick', 'strum', 'last']),
            hum: z.string().optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
  .superRefine((song, ctx) =>
    song.bars.forEach((bar, i) => {
      if (!song.chords[bar.chord])
        ctx.addIssue({
          code: 'custom',
          path: ['bars', i, 'chord'],
          message: 'Nieznany chwyt.',
        });
      const steps = bar.hum?.trim().split(/\s+/);
      if (
        steps &&
        (steps.length !== song.beatsPerBar * EIGHTHS_PER_BEAT ||
          steps.some((s) => s !== '.' && !parseHum(s)))
      )
        ctx.addIssue({
          code: 'custom',
          path: ['bars', i, 'hum'],
          message: 'Melodia ma mieć jeden krok na ósemkę: „A3*2” albo „.”.',
        });
    }),
  );
export type ConcertSong = z.infer<typeof concertSongSchema>;

function parseHum(token: string): { hz: number; steps: number } | null {
  const [, name, steps] = /^([A-G][#b]?\d)(?:\*(\d+))?$/.exec(token) ?? [];
  return name
    ? { hz: midiToHz(noteToMidi(name)), steps: Number(steps ?? 1) }
    : null;
}

export const concertSong: ConcertSong = concertSongSchema.parse(songData);

const barSeconds = (song: ConcertSong): number =>
  (60 / song.bpm) * song.beatsPerBar;
export const songDurationS = (song: ConcertSong): number =>
  song.bars.length * barSeconds(song);

export interface PluckEvent {
  atS: number;
  hz: number;
  gain: number;
}
export interface HumEvent {
  atS: number;
  hz: number;
  durationS: number;
}

/** Struna na każdą ósemkę palcowania: bas, trzy górne, bas w kwincie, trzy górne. */
const PICK = [0, 2, 3, 4, 1, 2, 3, 4];
/** Bicie: +1 w dół, −1 w górę, 0 pauza. */
const STRUM = [1, 0, 1, -1, 0, -1, 1, -1];
const STRUM_SPREAD_S = 0.016;

export function songEvents(song: ConcertSong): {
  plucks: PluckEvent[];
  hums: HumEvent[];
} {
  const step = 60 / song.bpm / EIGHTHS_PER_BEAT;
  const plucks: PluckEvent[] = [];
  const hums: HumEvent[] = [];
  song.bars.forEach((bar, index) => {
    const from = index * barSeconds(song);
    const strings = song.chords[bar.chord]!.map((n) => midiToHz(noteToMidi(n)));
    const strum = (atS: number, direction: number, gain: number): void =>
      strings.forEach((hz, i) => {
        // W górę słychać głównie cienkie struny.
        if (direction < 0 && i < 2) return;
        const order = direction > 0 ? i : strings.length - 1 - i;
        plucks.push({ atS: atS + order * STRUM_SPREAD_S, hz, gain });
      });
    if (bar.play === 'pick')
      PICK.forEach((string, i) =>
        plucks.push({
          atS: from + i * step,
          hz: strings[string]!,
          gain: i % 4 === 0 ? 1 : 0.7,
        }),
      );
    else if (bar.play === 'strum')
      STRUM.forEach((direction, i) => {
        if (direction)
          strum(from + i * step, direction, i % 4 === 0 ? 0.62 : 0.42);
      });
    else strum(from, 1, 0.7);
    bar.hum
      ?.trim()
      .split(/\s+/)
      .forEach((token, i) => {
        const parsed = parseHum(token);
        if (parsed)
          hums.push({
            atS: from + i * step,
            hz: parsed.hz,
            durationS: parsed.steps * step,
          });
      });
  });
  return { plucks, hums };
}

/** Czy w tej chwili piosenki ktoś nuci (ruch ust). */
export function isHumming(hums: readonly HumEvent[], atS: number): boolean {
  return hums.some((h) => atS >= h.atS && atS < h.atS + h.durationS);
}

type ConcertTuning = Tuning['audio']['concert'];

/**
 * Struny metodą Karplusa-Stronga, nucenie z trzech składowych i stopa na mocnych częściach taktu.
 * Oddaje sterowanie co porcję próbek, żeby synteza nie zatrzymała klatki.
 */
export function* renderSong(
  song: ConcertSong,
  data: Float32Array,
  sampleRate: number,
  t: ConcertTuning,
  rng: Rng,
): Generator<void, void> {
  const { plucks, hums } = songEvents(song);
  let budget = 0;
  for (const { atS, hz, gain } of plucks) {
    // Uśrednianie dwóch próbek opóźnia falę o pół próbki; bez tej poprawki cienkie struny fałszują.
    const period = Math.max(2, Math.round(sampleRate / hz - 0.5));
    const string = new Float32Array(period);
    let smooth = 0;
    for (let i = 0; i < period; i++) {
      smooth += (rng.float(-1, 1) - smooth) * t.pluckBrightness;
      string[i] = smooth;
    }
    const start = Math.floor(atS * sampleRate);
    const length = Math.min(
      data.length - start,
      Math.floor(t.pluckS * sampleRate),
    );
    const loss = 0.001 ** (1 / (hz * t.pluckDecayS));
    const fade = t.pluckFadeS * sampleRate;
    for (let i = 0; i < length; i++) {
      const k = i % period;
      const value = string[k]!;
      string[k] = loss * 0.5 * (value + string[(k + 1) % period]!);
      data[start + i]! +=
        value * gain * t.pluckGain * Math.min(1, (length - i) / fade);
    }
    if ((budget += length) > 48000) {
      budget = 0;
      yield;
    }
  }
  for (const { atS, hz, durationS } of hums) {
    const start = Math.floor(atS * sampleRate);
    const length = Math.min(
      data.length - start,
      Math.floor(durationS * sampleRate),
    );
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const age = i / sampleRate;
      const vibrato =
        1 +
        t.humVibrato *
          Math.min(1, age / 0.4) *
          Math.sin(2 * Math.PI * t.humVibratoHz * age);
      phase += (2 * Math.PI * hz * vibrato) / sampleRate;
      const env =
        Math.min(1, age / t.humAttackS) *
        Math.min(1, (durationS - age) / t.humReleaseS);
      data[start + i]! +=
        t.humGain *
        env *
        (Math.sin(phase) +
          0.42 * Math.sin(2 * phase) +
          0.16 * Math.sin(3 * phase));
    }
    yield;
  }
  const beat = 60 / song.bpm;
  for (let at = 0; at < songDurationS(song) - beat * 2; at += beat * 2) {
    const start = Math.floor(at * sampleRate);
    for (let i = 0; i < t.stompS * sampleRate; i++) {
      const age = i / sampleRate;
      data[start + i]! +=
        t.stompGain *
        Math.sin(2 * Math.PI * t.stompHz * age) *
        Math.exp(-age / (t.stompS / 5));
    }
  }
}
