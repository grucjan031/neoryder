import { z } from 'zod';
import textData from '../data/ui/achievements.pl.json';
import { ACHIEVEMENT_CATEGORIES } from '../progression/achievementsSchema';
import type { AchievementReward } from '../progression/achievementsSchema';

export const achievementText = z
  .object({
    panel: z.object({
      tabsLabel: z.string(),
      tabTalents: z.string(),
      tabAchievements: z.string(),
      heading: z.string(),
      count: z.string(),
      intro: z.string(),
      categories: z.record(z.enum(ACHIEVEMENT_CATEGORIES), z.string()),
      earned: z.string(),
      missing: z.string(),
      progress: z.string(),
      reward: z.string(),
      noReward: z.string(),
      unlocksPurchase: z.string(),
    }),
    reward: z.object({
      data: z.string(),
      join: z.string(),
    }),
    toast: z.object({ prefix: z.string() }),
    summary: z.object({
      heading: z.string(),
      line: z.string(),
      lineNoReward: z.string(),
    }),
    workshop: z.object({ requires: z.string() }),
  })
  .parse(textData);

export const fill = (
  template: string,
  values: Record<string, string | number>,
): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

/** „10 NOX”; pusty tekst, gdy naszywka nie daje waluty. */
export function rewardLabel(reward: AchievementReward): string {
  return reward.data
    ? fill(achievementText.reward.data, { n: reward.data })
    : '';
}
