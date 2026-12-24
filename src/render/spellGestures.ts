import { z } from 'zod';
import data from '../data/hands/spellGestures.json';
import { handPoses } from './handPoses';
import type { HandPose } from './handPoses';

const number = z.number().finite();
const vector = z.tuple([number, number, number]);
const key = z.strictObject({
  /** Układ kamery: metry i radiany YXZ, jak spoczynek w `fppOffhand.ts`. */
  pos: vector,
  rot: vector,
  pose: z.enum(Object.keys(handPoses) as [HandPose, ...HandPose[]]),
});
const fraction = z.number().min(0).max(1);
export const spellGestureSchema = z
  .strictObject({
    /** Mnożnik `hands.castS`. */
    scale: z.number().positive(),
    /** Zamach, potem wyrzut. */
    wind: key,
    out: key,
    /** Części czasu gestu: koniec zamachu, szczyt wyrzutu i początek powrotu. */
    windEnd: fraction,
    outAt: fraction,
    holdUntil: fraction,
    /** Ręka zostaje wyciągnięta, dopóki trzyma cel (Chwyt). */
    sustain: z.boolean().optional(),
  })
  .refine((g) => g.windEnd < g.outAt && g.outAt <= g.holdUntil, {
    message: 'Kolejność faz gestu: windEnd < outAt <= holdUntil',
  });
export type SpellGesture = z.infer<typeof spellGestureSchema>;

export const spellGestures: ReadonlyMap<string, SpellGesture> = new Map(
  Object.entries(z.record(z.string(), spellGestureSchema).parse(data)),
);
