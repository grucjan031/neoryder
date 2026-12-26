import { z } from 'zod';
import data from '../../data/balance/fighterKits.json';
import type { GearRarity, MetaState } from '../../core/metaTypes';
import { Rng } from '../../core/rng';
import type { PowerLevel } from '../../combat/powers/powerSchema';
import { gearDefinition, rollGear } from '../../progression/gear';
import { gearRaritySchema } from '../../progression/gearSchema';
import { powerShop } from '../../progression/powerShop';
import {
  createStarterMetaState,
  progression,
} from '../../progression/progressionSchema';
import { talentIndex } from '../../progression/talentSchema';
import { PATHS, type PathId } from './profile';

/** Sprzęt postaci bota: brak, typowy dla poziomu albo komplet V (górna granica). */
export const GEAR_KITS = ['none', 'typical', 'max'] as const;
export type GearKit = (typeof GEAR_KITS)[number];

const from = <T extends z.ZodTypeAny>(value: T) =>
  z.array(z.tuple([z.number().int().min(1), value])).min(1);
const kitsSchema = z.object({
  /** Zagrożenie, na którym zwykle gra się z danym poziomem postaci. */
  threatByLevel: z.record(z.string(), z.number().int().min(0).max(10)),
  paths: z.record(
    z.enum(PATHS),
    z.object({
      tags: z.array(z.string()),
      talents: z.array(z.string()),
      blades: from(z.string()),
      weapons: from(z.array(z.string())),
      powers: from(z.array(z.string())),
      /** Przedmioty i ich poziomy; źródło: `npm run balance:gear`. */
      gear: from(z.array(z.tuple([z.string(), gearRaritySchema]))),
      gearMax: z.array(z.string()),
    }),
  ),
});
export const fighterKits = kitsSchema.parse(data);

const pick = <T>(steps: readonly (readonly [number, T])[], level: number): T =>
  steps.reduce((best, step) => (step[0] <= level ? step : best))[1];

/** Zapis postaci danego poziomu i ścieżki: talenty po kolei za punkty, spelle na poziomie dostępnym w sklepie. */
export function kitMeta(
  path: PathId,
  level: number,
  threat: number,
  gear: GearKit = 'none',
): MetaState {
  const kit = fighterKits.paths[path];
  const meta = createStarterMetaState();
  meta.xp = progression.levels.xpToNext
    .slice(0, level - 1)
    .reduce((sum, xp) => sum + xp, 0);
  let points = level - 1;
  for (const id of kit.talents) {
    const cost = talentIndex.get(id)?.node.cost;
    if (cost === undefined) throw new Error(`Zestaw bota: brak perka ${id}.`);
    if (cost > points) break;
    points -= cost;
    meta.talents.push(id);
  }
  const blade = pick(kit.blades, level);
  const weapons = pick(kit.weapons, level);
  const slots = meta.talents.includes('resThirdPower') ? 3 : 2;
  const powers = pick(kit.powers, level).slice(0, slots);
  meta.unlocks = [
    ...new Set([
      ...meta.unlocks,
      `blade:${blade}`,
      ...weapons.map((id) => `weapon:${id}`),
      ...powers.map((id) => `power:${id}`),
    ]),
  ];
  meta.powerLevels = Object.fromEntries(
    powers.map((id) => {
      const levels = powerShop.get(id)?.upgrades ?? [];
      const reached = levels.filter((entry) => entry.minLevel <= level).length;
      return [id, (1 + reached) as PowerLevel];
    }),
  );
  meta.loadout = { ...meta.loadout, blade, weapons, powers, modules: {} };
  meta.threat = { max: threat, selected: threat };
  const worn: readonly (readonly [string, GearRarity])[] =
    gear === 'none'
      ? []
      : gear === 'max'
        ? kit.gearMax.map((id) => [id, 5] as const)
        : pick(kit.gear, level);
  if (worn.length)
    meta.gear = {
      items: worn.map(([id, rarity], i) => ({
        ...rollGear(id, rarity, new Rng(`kit:${id}:${rarity}`)),
        uid: `g${i + 1}`,
        locked: false,
      })),
      equipped: Object.fromEntries(
        worn.map(([id], i) => [gearDefinition(id).slot, `g${i + 1}`]),
      ),
      nextId: worn.length + 1,
      pity: 0,
    };
  return meta;
}
