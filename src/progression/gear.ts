import type { GearItem, GearRoll, GearRarity } from '../core/metaTypes';
import type { Rng } from '../core/rng';
import { Stats, type StatModifier } from '../core/stats';
import type { ImplantTrigger } from './implantSchema';
import { gearAffixes, gearConfig, gearDefinition } from './gearSchema';
export { gearConfig, gearDefinitions, gearDefinition } from './gearSchema';

export function rollGear(
  defId: string,
  rarity: GearRarity,
  rng: Rng,
): GearRoll {
  const pool = gearDefinition(defId).affixPool;
  const ids = rng
    .shuffle([...pool])
    .slice(0, gearConfig.affixCounts[rarity - 1]);
  return {
    defId,
    rarity,
    affixes: ids.map((id) => ({ id, roll: rarity === 5 ? 1 : rng.next() })),
  };
}

export function gearModifiers(item: GearRoll, source: string): StatModifier[] {
  const { main } = gearDefinition(item.defId);
  return [
    {
      stat: main.stat,
      type: main.type,
      value: main.values[item.rarity - 1]!,
      source,
    },
    ...item.affixes.map(({ id, roll }) => {
      const { stat, type, min, max } = gearAffixes.get(id)!;
      return {
        stat,
        type,
        value:
          (min + (max - min) * roll) * gearConfig.affixScale[item.rarity - 1]!,
        source,
      };
    }),
  ];
}

export function itemPower(item: GearRoll): number {
  return Math.round(
    gearModifiers(item, '').reduce(
      (sum, m) => sum + m.value * gearConfig.weights[m.stat]!,
      0,
    ),
  );
}

export function gearTrigger(item: GearRoll) {
  const def = gearDefinition(item.defId);
  return item.rarity === 5
    ? def.triggerV
    : item.rarity === def.triggerFromRarity
      ? def.trigger
      : undefined;
}

export function resolveGear(items: readonly GearItem[]) {
  const modifiers: StatModifier[] = [];
  const triggers: { sourceId: string; trigger: ImplantTrigger }[] = [];
  const counts = new Map<string, number>();
  const slots = new Set<string>();
  for (const item of items) {
    const def = gearDefinition(item.defId);
    if (slots.has(def.slot)) throw new Error('Powtórzony slot ekwipunku.');
    slots.add(def.slot);
    const sourceId = 'gear:' + item.uid;
    modifiers.push(...gearModifiers(item, sourceId));
    const trigger = gearTrigger(item);
    if (trigger) triggers.push({ sourceId, trigger });
    counts.set(def.set, (counts.get(def.set) ?? 0) + 1);
  }
  const sets = Array.from(counts, ([setId, pieces]) => {
    const source = 'gear-set:' + setId;
    const set = gearConfig.sets[setId]!;
    const active: (2 | 4)[] = [];
    for (const threshold of [2, 4] as const) {
      if (pieces < threshold) continue;
      active.push(threshold);
      const bonus = threshold === 2 ? set.two : set.four;
      if ('trigger' in bonus)
        triggers.push({ sourceId: source, trigger: bonus.trigger });
      else modifiers.push(...bonus.modifiers.map((m) => ({ ...m, source })));
    }
    return { setId, pieces, active };
  });
  return { modifiers, triggers, sets };
}

export class GearSystem {
  private readonly stats: readonly Stats[];
  private current = resolveGear([]);
  constructor(
    private readonly options: {
      stats: Stats | readonly Stats[];
      onChange?: () => void;
    },
  ) {
    this.stats =
      options.stats instanceof Stats ? [options.stats] : options.stats;
  }
  set(items: readonly GearItem[]) {
    const next = resolveGear(items);
    const sources = new Set(this.current.modifiers.map((m) => m.source));
    for (const stats of this.stats) {
      for (const source of sources) stats.removeBySource(source);
      for (const modifier of next.modifiers) stats.add(modifier);
    }
    this.current = next;
    this.options.onChange?.();
  }
  triggers() {
    return this.current.triggers;
  }
  clear() {
    this.set([]);
  }
}
