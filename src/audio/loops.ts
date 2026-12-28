import { z } from 'zod';
import data from '../data/audio/loops.json';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { ambienceKindSchema } from './ambienceSchema';
import type { AmbienceKind } from './ambienceSchema';
import type { AmbienceGraph } from './ambienceSynth';
import type { AudioBackend } from './synth';

const loopSchema = z
  .object({
    file: z.string().regex(/^[\w-]+\.(mp3|ogg|wav)$/),
    /** Długość powtarzanego odcinka (s), bez marginesów na obu końcach pliku. */
    lengthS: z.number().finite().positive(),
    /** Wyrównanie do poziomu syntezy tego samego rodzaju. */
    gain: z.number().finite().positive(),
    /** Utwór grany raz od wskazanego miejsca, a nie pętla. */
    once: z.literal(true).optional(),
  })
  .strict();
export type RecordedLoop = z.infer<typeof loopSchema>;

export const loopsSchema = z
  .object({
    ambience: z.partialRecord(
      z.enum([...ambienceKindSchema.options, 'train']),
      loopSchema,
    ),
    voices: z.object({ blade: loopSchema, drone: loopSchema }).strict(),
  })
  .strict();
export type LoopDefinition = z.infer<typeof loopsSchema>;
export type LoopId = AmbienceKind | 'train' | keyof LoopDefinition['voices'];

export function loadLoops(raw: unknown = data): LoopDefinition {
  return loopsSchema.parse(raw);
}

/** Nagrane pętle: każdy plik pobierany najwyżej raz i dopiero na żądanie. */
export class LoopLibrary {
  private readonly buffers = new Map<LoopId, AudioBuffer>();
  private readonly pending = new Map<LoopId, Promise<boolean>>();

  constructor(
    private readonly ctx: AudioBackend,
    private readonly def: LoopDefinition,
    private readonly t: Tuning['audio'],
    private readonly load: ((file: string) => Promise<ArrayBuffer>) | null,
  ) {}

  recording(id: LoopId): RecordedLoop | undefined {
    return id === 'blade' || id === 'drone'
      ? this.def.voices[id]
      : this.def.ambience[id];
  }

  get(id: LoopId): AudioBuffer | undefined {
    return this.buffers.get(id);
  }

  /** true = nagranie gotowe; false = brak pliku lub błąd (gra synteza). */
  request(id: LoopId): Promise<boolean> {
    const known = this.pending.get(id);
    if (known) return known;
    const loop = this.recording(id);
    const { ctx, load } = this;
    const result =
      loop && load && ctx.decodeAudioData
        ? load(loop.file)
            .then((bytes) => ctx.decodeAudioData!(bytes))
            .then((buffer) => {
              this.buffers.set(id, buffer);
              return true;
            })
            .catch(() => false)
        : Promise.resolve(false);
    this.pending.set(id, result);
    return result;
  }

  /** Graf pętli w tym samym kształcie co synteza; null, gdy pliku jeszcze nie ma. */
  create(id: LoopId, out: AudioNode, rng: Rng, atS = 0): RecordedGraph | null {
    const loop = this.recording(id);
    const buffer = this.buffers.get(id);
    if (!loop || !buffer) return null;
    const { ctx } = this;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = !loop.once;
    source.loopStart = this.t.loopMarginS;
    source.loopEnd = this.t.loopMarginS + loop.lengthS;
    const trim = ctx.createGain();
    trim.gain.setValueAtTime(loop.gain, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    const pan = ctx.createStereoPanner();
    source.connect(trim);
    trim.connect(gain);
    gain.connect(pan);
    pan.connect(out);
    // Losowe miejsce startu: dwa źródła tego samego rodzaju nie grają w jednej fazie.
    source.start(
      now,
      loop.once ? atS : this.t.loopMarginS + rng.float(0, loop.lengthS),
    );
    return {
      gain,
      pan,
      source,
      dispose: () => {
        try {
          source.stop();
        } catch {
          // Źródło mogło się już zakończyć.
        }
        for (const node of [source, trim, gain, pan]) node.disconnect();
      },
    };
  }
}

export interface RecordedGraph extends AmbienceGraph {
  source: AudioBufferSourceNode;
}
