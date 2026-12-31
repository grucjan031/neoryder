import { z } from 'zod';
import { GEAR_SLOTS, type GearState, type GearItem } from '../core/metaTypes';
import { STAT_IDS } from '../core/stats';
import { implantModifierSchema, implantTriggerSchema } from './implantSchema';
import config from '../data/meta/gear.json';
import labels from '../data/ui/gearEffects.pl.json';

const id = z.string().min(1);
const positive = z.number().int().positive();
const bonus = z.object({ modifiers: z.array(implantModifierSchema).min(1) });
export const gearConfig = z
  .object({
    capacity: positive,
    mergeCosts: z.array(positive).length(4),
    salvage: z.array(positive).length(5),
    affixCounts: z.array(z.number().int().nonnegative()).length(5),
    affixScale: z.array(z.number().positive()).length(5),
    weights: z.record(id, z.number()),
    affixes: z.array(
      z
        .object({
          id,
          stat: z.enum(STAT_IDS),
          type: z.literal('percent'),
          min: z.number(),
          max: z.number(),
        })
        .refine((a) => Math.abs(a.min) <= Math.abs(a.max)),
    ),
    sets: z.record(
      id,
      z.object({
        name: id,
        two: bonus,
        four: z.object({ trigger: implantTriggerSchema }),
      }),
    ),
  })
  .parse(config);
for (const [key, { name }] of Object.entries(labels.sets))
  gearConfig.sets[key]!.name = name;
export const gearAffixes = new Map(gearConfig.affixes.map((a) => [a.id, a]));
export const gearDefinitionSchema = z
  .object({
    id,
    name: id,
    description: id,
    slot: z.enum(GEAR_SLOTS),
    set: id.refine((s) => Object.hasOwn(gearConfig.sets, s)),
    main: z.object({
      stat: z.enum(STAT_IDS),
      type: z.literal('percent'),
      values: z
        .array(z.number())
        .length(5)
        .refine((v) =>
          v.every((x, i) => !i || Math.abs(x) > Math.abs(v[i - 1]!)),
        ),
    }),
    affixPool: z
      .array(id.refine((k) => gearAffixes.has(k)))
      .min(Math.max(...gearConfig.affixCounts))
      .refine((v) => new Set(v).size === v.length),
    trigger: implantTriggerSchema.optional(),
    triggerV: implantTriggerSchema.optional(),
    triggerFromRarity: z.literal(4).optional(),
  })
  .strict()
  .refine(
    (d) =>
      (d.slot === 'core') === !!d.trigger &&
      !!d.trigger === !!d.triggerFromRarity &&
      !!d.trigger === !!d.triggerV,
  );
const files = import.meta.glob('../data/gear/*.json', {
  eager: true,
  import: 'default',
});
const defs = Object.values(files)
  .map((raw) => gearDefinitionSchema.parse(raw))
  .sort((a, b) => a.id.localeCompare(b.id));
for (const { stat } of [...gearConfig.affixes, ...defs.map((d) => d.main)]) {
  const weight = gearConfig.weights[stat];
  if (
    !weight ||
    weight < 0 !== (stat === 'damageTaken' || stat === 'dashCooldown')
  )
    throw new Error('Błędna waga statystyki ekwipunku ' + stat);
}
export const gearDefinitions = new Map(defs.map((d) => [d.id, d]));
if (
  gearDefinitions.size !== defs.length ||
  Object.keys(gearConfig.sets).some((set) =>
    GEAR_SLOTS.some(
      (slot) =>
        defs.filter((d) => d.set === set && d.slot === slot).length !== 1,
    ),
  )
)
  throw new Error('Niekompletny lub powtórzony zestaw ekwipunku.');
export function gearDefinition(key: string) {
  const def = gearDefinitions.get(key);
  if (!def) throw new Error('Nieznany przedmiot ekwipunku.');
  return def;
}
export const gearRaritySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
const roll = z.object({
  defId: id.refine((key) => gearDefinitions.has(key)),
  rarity: gearRaritySchema,
  affixes: z.array(z.unknown()).catch([]),
});
const affix = z.object({ id, roll: z.unknown().optional() });
function repair<T extends z.infer<typeof roll>>(item: T) {
  const available = new Set(gearDefinition(item.defId).affixPool);
  const affixes: GearItem['affixes'] = [];
  for (const raw of item.affixes) {
    if (affixes.length >= gearConfig.affixCounts[item.rarity - 1]!) break;
    const parsed = affix.safeParse(raw);
    if (!parsed.success) continue;
    const { id, roll } = parsed.data;
    const value = item.rarity === 5 ? 1 : roll;
    if (
      typeof value !== 'number' ||
      !(value >= 0 && value <= 1) ||
      !available.delete(id)
    )
      continue;
    affixes.push({ id, roll: value });
  }
  return { ...item, affixes };
}
export const gearRollSchema = roll.transform(repair);
const uid = z
  .string()
  .regex(/^g[1-9]\d*$/)
  .refine((s) => Number.isSafeInteger(Number(s.slice(1)) + 1));
export const gearItemSchema = roll
  .extend({ uid, locked: z.boolean().catch(false) })
  .transform(repair);
const items = z.array(z.unknown()).transform((raw) => {
  const seen = new Set<string>();
  const result: GearItem[] = [];
  for (const value of raw) {
    const item = gearItemSchema.safeParse(value);
    if (item.success && !seen.has(item.data.uid)) {
      seen.add(item.data.uid);
      result.push(item.data);
    }
  }
  return result;
});
export const runGearSchema = items
  .catch([])
  .transform((list) => {
    const slots = new Set<string>();
    return list.filter((item) => {
      const slot = gearDefinition(item.defId).slot;
      if (slots.has(slot)) return false;
      slots.add(slot);
      return true;
    });
  })
  .optional();
/** Czy odczyt pominął przedmiot, jego cechę albo blokadę (schemat robi to po cichu). */
export function gearLost(raw: unknown, parsed?: GearState): boolean {
  const list = z.object({ items: z.array(z.unknown()) }).safeParse(raw);
  if (!list.success) return false;
  const kept = parsed?.items ?? [];
  if (list.data.items.length !== kept.length) return true;
  return kept.some((item, index) => {
    const { affixes, locked } = Object(list.data.items[index]) as {
      affixes?: unknown;
      locked?: unknown;
    };
    return (
      !Array.isArray(affixes) ||
      affixes.length !== item.affixes.length ||
      (locked !== undefined && locked !== item.locked)
    );
  });
}
export const gearStateSchema = z
  .object({
    items,
    nextId: positive.default(1),
    pity: z.number().int().nonnegative().default(0),
    equipped: z.record(z.string(), z.unknown()).default({}),
  })
  .transform((s): GearState => {
    const equipped: GearState['equipped'] = {};
    let nextId = s.nextId;
    for (const item of s.items) {
      nextId = Math.max(nextId, Number(item.uid.slice(1)) + 1);
      const slot = gearDefinition(item.defId).slot;
      if (s.equipped[slot] === item.uid) equipped[slot] = item.uid;
    }
    return { ...s, equipped, nextId };
  })
  .optional();
