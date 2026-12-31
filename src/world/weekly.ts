import { z } from 'zod';
import { Rng } from '../core/rng';
import rules from '../data/modes/weekly.json';
import { arenaMutators, mutatorsCompatible } from './arenaMutators';
import { modeReward } from './speedrun';
import { loadoutDefinitions } from '../progression/loadout';

export const weeklyRules = z
  .strictObject({
    mutatorCount: z.literal(2),
    loadouts: z
      .array(
        z.string().refine((id) => id === 'any' || loadoutDefinitions.has(id)),
      )
      .nonempty(),
    goalWaves: z.array(z.int().positive()).nonempty(),
    reward: modeReward,
  })
  .parse(rules);

export function isoWeek(date = new Date()) {
  const day = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const year = day.getUTCFullYear();
  const week =
    Math.floor((day.getTime() - Date.UTC(year, 0, 1)) / 604800000) + 1;
  return year + '-W' + String(week).padStart(2, '0');
}
export function validWeek(value: string) {
  if (!/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(value)) return false;
  return value <= isoWeek(new Date(value.slice(0, 4) + '-12-28T00:00:00Z'));
}
export function currentWeek(debug: boolean) {
  const override =
    debug &&
    typeof sessionStorage !== 'undefined' &&
    sessionStorage.getItem('weeklyWeek');
  return override && validWeek(override) ? override : isoWeek();
}
export function weeklyChallenge(week: string) {
  if (!validWeek(week)) throw new Error('Niepoprawny tydzień ISO.');
  const key = `weekly:${week}` as const;
  const rng = new Rng(key);
  const goal = rng.pick(weeklyRules.goalWaves);
  // Pierwsza karta potasowanej talii, do niej pierwsza, która może z nią działać.
  const [first, ...rest] = rng.shuffle([...arenaMutators.values()]);
  return {
    week,
    key,
    goal,
    mutators: [
      first!,
      ...rest
        .filter((other) => mutatorsCompatible(first!, other))
        .slice(0, weeklyRules.mutatorCount - 1),
    ],
    loadout: rng.pick(weeklyRules.loadouts),
  };
}
