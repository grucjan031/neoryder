import { it, expect } from 'vitest';
import {
  GEAR_SLOTS,
  type GearItem,
  type GearRarity,
} from '../../src/core/metaTypes';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import {
  gearConfig,
  gearDefinitions,
  rollGear,
  GearSystem,
  resolveGear,
} from '../../src/progression/gear';
import { gearDefinitionSchema } from '../../src/progression/gearSchema';
import {
  mergeCost,
  mergeItems,
  mergeOutcomes,
  autoPick,
} from '../../src/progression/gearCrafting';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';

function item(defId: string, n: number, rarity: GearRarity = 1): GearItem {
  return {
    ...rollGear(defId, rarity, new Rng(n)),
    uid: 'g' + n,
    locked: false,
  };
}
it('32 definicje, cztery sloty każdego zestawu i dodatki bez powtórzeń', () => {
  expect(gearDefinitions.size).toBe(32);
  expect(Object.keys(gearConfig.sets)).toHaveLength(8);
  for (const d of gearDefinitions.values()) {
    expect(gearDefinitionSchema.parse(d)).toEqual(d);
    expect(!!d.trigger).toBe(d.slot === 'core');
    for (const rarity of [1, 2, 3, 4, 5] as const) {
      const { affixes } = item(d.id, 1, rarity);
      expect(affixes).toHaveLength([0, 1, 2, 3, 3][rarity - 1]!);
      expect(new Set(affixes.map((a) => a.id)).size).toBe(affixes.length);
      if (rarity === 5) expect(affixes.every((a) => a.roll === 1)).toBe(true);
    }
  }
});
it.each(Object.keys(gearConfig.sets))(
  'balans %s, źródła i zdejmowanie',
  (set) => {
    const defs = [...gearDefinitions.values()].filter((d) => d.set === set);
    expect(new Set(defs.map((d) => d.slot))).toEqual(new Set(GEAR_SLOTS));
    const stats = new Stats({
      damage: 1,
      maxHealth: 1,
      attackSpeed: 1,
      damageTaken: 1,
    });
    const system = new GearSystem({ stats });
    for (const rarity of [1, 5] as const) {
      const items = defs.map((d, i) => item(d.id, i + 1, rarity));
      system.set(items);
      expect(resolveGear(items).sets[0]?.active).toEqual([2, 4]);
      expect(system.triggers()).toHaveLength(rarity === 5 ? 2 : 1);
      expect(new Set(stats.modifiers().map((m) => m.source))).toEqual(
        new Set([...items.map((i) => 'gear:' + i.uid), 'gear-set:' + set]),
      );
      const power =
        (stats.get('damage') *
          stats.get('attackSpeed') *
          stats.get('maxHealth')) /
        stats.get('damageTaken');
      expect(power).toBeGreaterThanOrEqual(rarity === 1 ? 1.02 : 1.15);
      expect(power).toBeLessThanOrEqual(rarity === 1 ? 1.08 : 1.32);
    }
    system.clear();
    expect(stats.modifiers()).toEqual([]);
    expect(system.triggers()).toEqual([]);
  },
);
it('koszty i bilans sztuk na każdym poziomie', () => {
  expect(([1, 2, 3, 4, 5] as const).map(mergeCost)).toEqual([5, 5, 5, 3, 0]);
  const meta = new MetaManager(createStarterMetaState());
  for (const rarity of [1, 2, 3, 4] as const) {
    meta.debugGiveGear('fang_core', rarity, mergeCost(rarity) + 1);
    const before = meta.state;
    const ids = autoPick(before.gear!, rarity);
    const result = meta.mergeGear(ids);
    expect(result).toEqual(
      new MetaManager(before).mergeGear([...ids].reverse()),
    );
    expect(result.rarity).toBe(rarity + 1);
    expect(result.defId).toBe('fang_core');
    expect(meta.gearItems()).toEqual([
      ...before.gear!.items.filter((i) => !ids.includes(i.uid)),
      result,
    ]);
  }
  const old = meta.state;
  const value = meta.salvageGear([old.gear!.items[0]!.uid]);
  expect(meta.state.data).toBe(old.data + value);
  expect(meta.gearItems()).toEqual(old.gear!.items.slice(1));
});
it.each(['założony', 'blokada', 'duplikat', 'mieszane', 'mityczny', 'brak'])(
  'odrzuca składniki bez zmiany stanu: %s',
  (kind) => {
    const meta = new MetaManager(createStarterMetaState());
    meta.debugGiveGear('fang_core', kind === 'mityczny' ? 5 : 1, 5);
    meta.debugGiveGear('fang_servo', 2);
    const ids = meta
      .gearItems()
      .slice(0, 5)
      .map((i) => i.uid);
    if (kind === 'założony') meta.equipGear('g1');
    if (kind === 'blokada') meta.lockGear('g1', true);
    if (kind === 'duplikat') ids[4] = 'g1';
    if (kind === 'mieszane') ids[4] = 'g6';
    if (kind === 'brak') ids[4] = 'g88';
    const before = meta.state;
    expect(() => meta.mergeGear(ids)).toThrow();
    if (!['mieszane', 'mityczny'].includes(kind))
      expect(() => meta.salvageGear(ids)).toThrow();
    expect(meta.state).toEqual(before);
  },
);
it('niezależne udziały slotów i zestawów, zgodność 5000 wyników', () => {
  const items = [
    'fang_core',
    'fang_core',
    'fang_core',
    'echo_lens',
    'echo_lens',
  ].map((id, i) => item(id, i + 1));
  const preview = mergeOutcomes(items);
  expect(preview.map((o) => o.chance).sort()).toEqual([0.16, 0.24, 0.24, 0.36]);
  expect(preview.reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1);
  const rng = new Rng('merge');
  const results = Array.from(
    { length: 5000 },
    () => mergeItems(items, rng).defId,
  );
  for (const o of preview)
    expect(
      Math.abs(results.filter((id) => id === o.defId).length / 5000 - o.chance),
    ).toBeLessThan(0.02);
});
