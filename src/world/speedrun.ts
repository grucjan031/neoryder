import { z } from 'zod';
import rules from '../data/modes/speedrun.json';

const seconds = z.number().positive();
export const medals = ['gold', 'silver', 'bronze'] as const;
export type Medal = (typeof medals)[number];
export const modeReward = z.strictObject({
  data: z.int().nonnegative(),
  cores: z.int().nonnegative(),
});
export const speedrun = z
  .strictObject({
    missions: z.record(
      z.string(),
      z
        .strictObject({ gold: seconds, silver: seconds, bronze: seconds })
        .refine((t) => t.gold < t.silver && t.silver < t.bronze),
    ),
    rewards: z.record(z.enum(medals), modeReward),
  })
  .parse(rules);
export function medalAt(id: string, s: number) {
  const thresholds = speedrun.missions[id];
  if (!thresholds || !Number.isFinite(s) || s < 0)
    throw new Error('Niepoprawny wynik próby.');
  return medals.find((m) => s <= thresholds[m]) ?? null;
}
export function raceTime(
  s: number,
  precision: 'tenths' | 'seconds' = 'tenths',
) {
  const ticks = Math.round(s * 10);
  const seconds = Math.floor(ticks / 10);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return precision === 'tenths' ? `${clock}.${ticks % 10}` : clock;
}
