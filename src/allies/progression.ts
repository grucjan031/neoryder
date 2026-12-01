import { z } from 'zod';
import type { AllyProgress } from '../core/metaTypes';
import { Stats, STAT_IDS } from '../core/stats';
import gearData from '../data/allies/gear.json';
import progressionData from '../data/allies/progression.json';
import { allyDefinitions, type AllyDefinition } from './allySchema';
import type { RunOutcome } from '../core/runTypes';

const count = z.number().int().nonnegative();
const modifier = z
  .object({ stat: z.enum(STAT_IDS), value: z.number().finite().min(-1) })
  .strict();
export const allyProgression = z
  .object({
    thresholds: z
      .array(count)
      .length(5)
      .refine(
        (values) =>
          values[0] === 0 &&
          values.every((v, i) => i === 0 || v > values[i - 1]!),
      ),
    xpPerKill: count,
    xpPerOutcome: z.object({ victory: count, death: count }).strict(),
    perLevel: z.array(modifier),
  })
  .strict()
  .parse(progressionData);

const gearSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string().min(1),
    allowed: z.array(z.string().refine((id) => allyDefinitions.has(id))).min(1),
    cost: z.object({ data: count, cores: count }).strict(),
    modifiers: z.array(modifier),
    reviveAfterS: z.number().positive().optional(),
  })
  .strict();
export type AllyGear = z.infer<typeof gearSchema>;
const items = z
  .array(gearSchema)
  .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length)
  .parse(gearData);
export const gearDefinitions: ReadonlyMap<string, AllyGear> = new Map(
  items.map((item) => [item.id, item]),
);

export function gearFor(id: string, gearId: string): AllyGear {
  const gear = gearDefinitions.get(gearId);
  if (!gear?.allowed.includes(id))
    throw new Error('Wyposażenie niedostępne dla tego sojusznika.');
  return gear;
}

export function addAllyXp(
  rows: Record<string, AllyProgress>,
  id: string,
  amount: number,
): void {
  if (!allyDefinitions.has(id)) throw new Error('Nieznany sojusznik.');
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error('XP musi być nieujemną liczbą całkowitą.');
  const progress = (rows[id] ??= { xp: 0, gear: null });
  progress.xp = Math.min(Number.MAX_SAFE_INTEGER, progress.xp + amount);
}

export function setAllyGear(
  rows: Record<string, AllyProgress>,
  id: string,
  gearId: string | null,
  validateOwnership?: (gearId: string) => void,
): void {
  if (!allyDefinitions.has(id)) throw new Error('Nieznany sojusznik.');
  if (gearId !== null) {
    gearFor(id, gearId);
    if (
      Object.entries(rows).some(
        ([other, row]) => other !== id && row.gear === gearId,
      )
    )
      throw new Error('Przedmiot nosi inny sojusznik.');
    validateOwnership?.(gearId);
  }
  const progress = (rows[id] ??= { xp: 0, gear: null });
  progress.gear = gearId;
}

export function allyLevel(xp: number): number {
  return Math.max(
    1,
    allyProgression.thresholds.filter((threshold) => xp >= threshold).length,
  );
}

export function allyOutcomeXp(kills: number, outcome: RunOutcome): number {
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    kills * allyProgression.xpPerKill + allyProgression.xpPerOutcome[outcome],
  );
}

export function allyStats(def: AllyDefinition, progress?: AllyProgress): Stats {
  const stats = new Stats({
    maxHealth: def.hp,
    damage: def.weapon.damage,
    moveSpeed: def.moveSpeed,
    accuracy: def.accuracy,
    engageRange: def.engageRangeM,
    reloadTime: def.weapon.reloadS,
  });
  const levels = allyLevel(progress?.xp ?? 0) - 1;
  if (levels > 0) {
    for (const { stat, value } of allyProgression.perLevel)
      stats.add({
        stat,
        value: value * levels,
        type: 'percent',
        source: 'allyLevel',
      });
  }
  const gear = progress?.gear && gearDefinitions.get(progress.gear);
  if (gear && gear.allowed.includes(def.id)) {
    for (const mod of gear.modifiers)
      stats.add({ ...mod, type: 'percent', source: `allyGear:${gear.id}` });
  }
  return stats;
}
