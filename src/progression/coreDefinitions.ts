import { z } from 'zod';
import slashWaveData from '../data/cores/slashWave.json';
import homingMirrorData from '../data/cores/homingMirror.json';
import echoData from '../data/cores/echo.json';
import feedbackLoopData from '../data/cores/feedbackLoop.json';

const common = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  cost: z.object({
    data: z.number().int().nonnegative(),
    cores: z.number().int().nonnegative(),
  }),
  achievement: z.string().min(1).optional(),
});
const positive = z.number().positive();
const fraction = positive.max(1);
export const slashWave = common
  .extend({
    id: z.literal('slashWave'),
    path: z.literal('blade'),
    range: positive,
    speed: positive,
    width: positive,
    damageScale: positive,
    cooldown: positive,
  })
  .parse(slashWaveData);
export const homingMirror = common
  .extend({
    id: z.literal('homingMirror'),
    path: z.literal('blade'),
    coneDegrees: positive.max(360),
    damageScale: positive,
  })
  .parse(homingMirrorData);
export const echo = common
  .extend({
    id: z.literal('echo'),
    path: z.literal('power'),
    casts: positive.int(),
    delay: positive,
    strength: fraction,
  })
  .parse(echoData);
export const feedbackLoop = common
  .extend({
    id: z.literal('feedbackLoop'),
    path: z.literal('power'),
    refund: fraction,
    cooldownReduction: positive,
  })
  .parse(feedbackLoopData);

const definitions = [slashWave, homingMirror, echo, feedbackLoop];
export type CoreDefinition = (typeof definitions)[number];
export type CorePath = CoreDefinition['path'];
export const coreDefinitions: ReadonlyMap<string, CoreDefinition> = new Map(
  definitions.map((core) => [core.id, core]),
);

export const echoChargeSchema = z
  .number()
  .int()
  .nonnegative()
  .lt(echo.casts)
  .optional();

const slot = (path: CorePath) =>
  z
    .string()
    .refine(
      (id) => coreDefinitions.get(id)?.path === path,
      'Nieznany rdzeń lub niewłaściwy slot.',
    )
    .optional();
export const coreSlotsSchema = z
  .object({ blade: slot('blade'), power: slot('power') })
  .default({});
