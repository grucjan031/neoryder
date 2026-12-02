import { z } from 'zod';
import { format, plural } from '../core/i18n';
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
      cores: z.object({ one: z.string(), few: z.string(), many: z.string() }),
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

function coresLabel(n: number): string {
  const forms = achievementText.reward.cores;
  return format(plural(n, forms), { n });
}

/** „10 Danych”, „1 Rdzeń”, „2 Rdzenie” (nagrody mieszane łączone spójnikiem). */
export function rewardLabel(reward: AchievementReward): string {
  const parts: string[] = [];
  if (reward.data)
    parts.push(fill(achievementText.reward.data, { n: reward.data }));
  if (reward.cores) parts.push(coresLabel(reward.cores));
  return parts.join(achievementText.reward.join);
}
