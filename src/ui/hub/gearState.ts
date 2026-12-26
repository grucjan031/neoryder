import {
  GEAR_SLOTS,
  type GearItem,
  type GearRarity,
  type GearSlot,
} from '../../core/metaTypes';
import type { StatId, StatModifier } from '../../core/stats';
import { gearDefinition, itemPower, resolveGear } from '../../progression/gear';
import { mergeCost } from '../../progression/gearCrafting';
import type { MetaManager } from '../../progression/meta';

export const slotOf = (item: GearItem): GearSlot =>
  gearDefinition(item.defId).slot;

/** Założony na końcu nazwy to stan, nie kolejność: najlepsze przedmioty zawsze na górze. */
export function stash(
  manager: MetaManager,
  filter: GearSlot | 'all',
): GearItem[] {
  return manager
    .gearItems()
    .filter((item) => filter === 'all' || slotOf(item) === filter)
    .sort(
      (a, b) =>
        b.rarity - a.rarity ||
        itemPower(b) - itemPower(a) ||
        a.uid.localeCompare(b.uid, 'en', { numeric: true }),
    );
}

export function equippedBySlot(
  manager: MetaManager,
): Partial<Record<GearSlot, GearItem>> {
  return Object.fromEntries(
    manager.runGear().map((item) => [slotOf(item), item]),
  );
}

/** Przedmioty, które wolno zużyć: bez założonych i zablokowanych. */
export function mergeable(
  manager: MetaManager,
  rarity: GearRarity,
): GearItem[] {
  const worn = new Set(manager.runGear().map((item) => item.uid));
  return stash(manager, 'all').filter(
    (item) => item.rarity === rarity && !item.locked && !worn.has(item.uid),
  );
}

export function canMerge(manager: MetaManager, rarity: GearRarity): boolean {
  const cost = mergeCost(rarity);
  return cost > 0 && mergeable(manager, rarity).length >= cost;
}

/** Statystyki, w których mniejsza wartość jest lepsza. */
const LOWER_IS_BETTER: ReadonlySet<StatId> = new Set<StatId>([
  'damageTaken',
  'dashCooldown',
]);

export interface GearTotal extends StatModifier {
  trend: 'better' | 'worse' | 'same';
}

function totals(items: readonly GearItem[]): Map<string, StatModifier> {
  const sum = new Map<string, StatModifier>();
  for (const mod of resolveGear(items).modifiers) {
    const key = `${mod.stat}:${mod.type}`;
    const old = sum.get(key);
    sum.set(key, { ...mod, source: '', value: (old?.value ?? 0) + mod.value });
  }
  return sum;
}

export function gearTotals(items: readonly GearItem[]): StatModifier[] {
  return [...totals(items).values()].filter(
    ({ value }) => Math.abs(value) > 1e-9,
  );
}

/** Co się zmieni po założeniu przedmiotu, razem z premiami zestawów. */
export function swapEffect(manager: MetaManager, item: GearItem): GearTotal[] {
  const worn = manager.runGear();
  const before = totals(worn);
  const after = totals([
    ...worn.filter((other) => slotOf(other) !== slotOf(item)),
    item,
  ]);
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((key) => {
    const mod = (after.get(key) ?? before.get(key))!;
    const value = (after.get(key)?.value ?? 0) - (before.get(key)?.value ?? 0);
    if (Math.abs(value) < 5e-5) return [];
    const good = value > 0 !== LOWER_IS_BETTER.has(mod.stat);
    return [
      { ...mod, value, trend: good ? ('better' as const) : ('worse' as const) },
    ];
  });
}

/** Zestawy liczone osobno dla slotu i zestawu, tak samo jak w `mergeOutcomes`. */
export function mergeOdds(items: readonly GearItem[]): {
  slots: { id: GearSlot; chance: number }[];
  sets: { id: string; chance: number }[];
} {
  const count = <T extends string>(ids: T[]) =>
    [...new Set(ids)]
      .map((id) => ({
        id,
        chance: ids.filter((other) => other === id).length / ids.length,
      }))
      .sort((a, b) => b.chance - a.chance);
  return {
    slots: count(items.map(slotOf)),
    sets: count(items.map((item) => gearDefinition(item.defId).set)),
  };
}

export { GEAR_SLOTS };
