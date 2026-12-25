import type { GearItem, GearState, GearRarity } from '../core/metaTypes';
import type { Rng } from '../core/rng';
import {
  gearConfig,
  gearDefinition,
  gearDefinitions,
  itemPower,
  rollGear,
} from './gear';

export function mergeCost(rarity: GearRarity) {
  return gearConfig.mergeCosts[rarity - 1] ?? 0;
}

export function mergeOutcomes(items: readonly GearItem[]) {
  const rarity = items[0]?.rarity;
  if (
    !rarity ||
    items.length !== mergeCost(rarity) ||
    items.some((i) => i.locked || i.rarity !== rarity) ||
    new Set(items.map((i) => i.uid)).size !== items.length
  )
    throw new Error('Nieprawidłowe składniki łączenia.');
  const defs = items.map((i) => gearDefinition(i.defId));
  return [...gearDefinitions.values()].flatMap(({ id, slot, set }) => {
    const matches =
      defs.filter((d) => d.slot === slot).length *
      defs.filter((d) => d.set === set).length;
    return matches ? [{ defId: id, chance: matches / items.length ** 2 }] : [];
  });
}

export function mergeItems(items: readonly GearItem[], rng: Rng) {
  const outcomes = mergeOutcomes(items);
  let roll = rng.next();
  const pick =
    outcomes.find((o) => (roll -= o.chance) < 0) ??
    outcomes[outcomes.length - 1]!;
  return rollGear(pick.defId, (items[0]!.rarity + 1) as GearRarity, rng);
}

export function autoPick(state: GearState, rarity: GearRarity): string[] {
  const cost = mergeCost(rarity);
  const equipped = new Set(Object.values(state.equipped));
  const candidates = state.items.filter(
    (i) => i.rarity === rarity && !i.locked && !equipped.has(i.uid),
  );
  return candidates.length < cost
    ? []
    : candidates
        .sort((a, b) => itemPower(a) - itemPower(b))
        .slice(0, cost)
        .map((i) => i.uid);
}
