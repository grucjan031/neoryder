import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { Rng } from '../../src/core/rng';
import { EventBus } from '../../src/core/events';
import { createIndexedDbSaveStore, SAVE_VERSION } from '../../src/core/save';
import { gearConfig, rollGear } from '../../src/progression/gear';
import { MetaManager } from '../../src/progression/meta';
import {
  isMetaUnreadable,
  loadMetaManager,
} from '../../src/progression/metaSave';
import { repairMetaState } from '../../src/progression/metaRepair';
import {
  metaStateSchema,
  rewardCardSchema,
} from '../../src/progression/metaStateSchema';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  rollRunRewardCards,
  runRewardsConfig,
} from '../../src/progression/runRewardCards';
import { rewardCardView } from '../../src/ui/runRewardChoice';
import { RunManager, runStateSchema } from '../../src/world/run';
import { missionCheckpointSchema } from '../../src/world/missionCheckpoint';
import { generateSectorMap } from '../../src/world/sectorMap';
import { kuroganeSector } from '../../src/world/sectors';

it('osobne losowanie, litość, ograniczenia poziomów i ochrona legendy', () => {
  const unlocks = createStarterMetaState().unlocks;
  const state = {
    unlocks,
    outcome: 'victory' as const,
    rewardMult: 1,
    legend: { fragments: {}, pity: 0, force: true },
  };
  for (let i = 0; i < 30; i++) {
    const a = new Rng(i),
      b = new Rng(i);
    expect(
      rollRunRewardCards({ ...state, gear: { pity: 1 } }, a, {
        ...runRewardsConfig,
        gearChance: 0,
      }),
    ).toEqual(rollRunRewardCards(state, b));
    expect(a.getState()).toBe(b.getState());
  }
  const levels = new Set<number>();
  let count = 0;
  for (let i = 0; i < 1000; i++) {
    const outcome = i % 2 ? 'death' : 'victory';
    const cards = rollRunRewardCards(
      { ...state, outcome, rewardMult: 2.5, gear: { pity: 2 } },
      new Rng(i),
      { ...runRewardsConfig, gearChance: 0 },
    );
    expect(cards.some((c) => c.kind === 'legendFragment')).toBe(true);
    const card = cards.find((c) => c.kind === 'gear')!;
    expect(card.item.rarity).toBeLessThanOrEqual(outcome === 'death' ? 3 : 4);
    levels.add(card.item.rarity);
    if (
      rollRunRewardCards(
        { ...state, gear: { pity: 0 } },
        new Rng('chance' + i),
      ).some((c) => c.kind === 'gear')
    )
      count++;
  }
  // Najwyższy stopień kart odcina pospolity sprzęt.
  expect([...levels].sort()).toEqual([2, 3, 4]);
  expect(count).toBeGreaterThan(590);
  expect(count).toBeLessThan(710);
});
it.each([false, true])('odbiór dokładnie raz, pełny schowek %s', (full) => {
  const state = createStarterMetaState();
  const item = rollGear('echo_core', 4, new Rng(1));
  state.pendingRewardChoice = {
    runId: 'abc',
    cards: [{ kind: 'gear', id: 'gear:echo_core', item }],
  };
  const meta = new MetaManager(state);
  if (full) meta.debugGiveGear(null, 1, gearConfig.capacity);
  const before = meta.state;
  const card = meta.pendingRewardChoice!.cards[0]!;
  const view = rewardCardView(card);
  expect(view.rarity).toContain('Legendarny');
  expect(view.description).toContain('Obrażenia');
  expect(view.detail!.includes('NOX')).toBe(full);
  expect(meta.claimRunRewardCard('abc', card.id)).toBeTruthy();
  const after = meta.state;
  expect(after.data - before.data).toBe(full ? gearConfig.salvage[3] : 0);
  if (full) expect(after.gear!.items).toEqual(before.gear!.items);
  else
    expect(after.gear!.items).toEqual([{ ...item, uid: 'g1', locked: false }]);
  expect(meta.claimRunRewardCard('abc', card.id)).toBeNull();
  expect(meta.state).toEqual(after);
});
it('liczy odebrane wybory, także pominięte przedmioty', () => {
  const meta = new MetaManager(createStarterMetaState());
  for (let i = 1; i <= 3; i++) {
    const choice = meta.debugRollRewardChoice();
    expect(meta.state.gear?.pity ?? 0).toBe(i - 1);
    const card = choice.cards.find((c) => (c.kind === 'gear') === (i === 3))!;
    meta.claimRunRewardCard(choice.runId, card.id);
  }
  expect(meta.state.gear?.pity).toBe(0);
});
it('migracja 13 do 14 i izolacja uszkodzeń', async () => {
  const name = 'gear-' + crypto.randomUUID();
  const meta = { ...createStarterMetaState(), data: 123 };
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('saves');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(
        { saveVersion: 13, createdAt: 1, updatedAt: 2, meta },
        'meta',
      );
      tx.oncomplete = () => {
        req.result.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
  });
  const store = createIndexedDbSaveStore(name);
  const loaded = (await store.loadMetaStrict!())!;
  expect(loaded.saveVersion).toBe(SAVE_VERSION);
  expect(loaded.meta).toEqual(meta);
  const manager = new MetaManager(loaded.meta);
  expect(manager.gearItems()).toEqual([]);
  manager.debugGiveGear('fang_core', 5, 3);
  const [first, second, last] = manager.gearItems();
  const gear = {
    items: [first, { ...second, affixes: [{ id: 'bad', roll: -1 }] }, last],
    equipped: { core: 'g1', lens: 'g3', servo: 'g7' },
    nextId: 1,
    pity: 2,
  };
  expect(metaStateSchema.parse({ ...meta, gear }).gear).toEqual({
    items: [first, { ...second, affixes: [] }, last],
    equipped: { core: 'g1' },
    nextId: 4,
    pity: 2,
  });
  expect(repairMetaState({ ...meta, gear: 'bad' })!.data).toBe(123);
});
it('kopia w runie i misji, pełne HP, wyzwanie dnia i czasówka bez sprzętu', () => {
  const manager = new MetaManager(createStarterMetaState());
  manager.debugGiveGear('fang_weave', 5);
  manager.equipGear('g1');
  const gear = manager.runGear();
  const run = new RunManager(new EventBus(), (seed) =>
    generateSectorMap(kuroganeSector, seed),
  );
  const state = run.newRun('eq', 'classic', { gear, baseMaxHealth: 100 });
  expect(state.hp).toBeCloseTo(107);
  const mission = missionCheckpointSchema.parse({
    saveVersion: SAVE_VERSION,
    attemptId: 'a',
    missionId: 'm01-maszty',
    levelId: 'm01-maszty',
    seed: 'eq',
    checkpointId: 'cp',
    objectives: {},
    completedEncounters: [],
    elapsedS: 0,
    completed: false,
    ...manager.missionEquipment(),
  });
  expect(manager.missionEquipment(true).gear).toEqual([]);
  manager.unequipGear('weave');
  gear.length = 0;
  expect(runStateSchema.parse(state).gear).toEqual(manager.gearItems());
  expect(mission.gear).toEqual(manager.gearItems());
  for (const corrupt of [[null, ...manager.gearItems(), { uid: 'x' }], false]) {
    const expected = Array.isArray(corrupt) ? manager.gearItems() : [];
    expect(runStateSchema.parse({ ...state, gear: corrupt }).gear).toEqual(
      expected,
    );
    expect(
      missionCheckpointSchema.parse({ ...mission, gear: corrupt }).gear,
    ).toEqual(expected);
  }
  expect(run.newDailyRun('2026-12-25').gear).toBeUndefined();
  run.dispose();
});

it('odrzuca błędne polecenia, zachowuje licznik po opróżnieniu', () => {
  const meta = new MetaManager(createStarterMetaState());
  meta.debugGiveGear('fang_lens', 3);
  const before = meta.state;
  expect(() => meta.equipGear('g9')).toThrow();
  expect(() => meta.lockGear('g9', true)).toThrow();
  expect(() => meta.debugGiveGear('bad', 1)).toThrow();
  expect(() => meta.debugGiveGear(null, 1, 120)).toThrow();
  expect(meta.state).toEqual(before);
  meta.debugClearGear();
  meta.debugGiveGear('echo_core', 1);
  expect(meta.gearItems()[0]?.uid).toBe('g2');
});

it('naprawia te same dodatki w schowku, na karcie i w kopii runu', () => {
  const manager = new RunManager(new EventBus(), (seed) =>
    generateSectorMap(kuroganeSector, seed),
  );
  const run = manager.newRun('repair', 'classic');
  const base = { uid: 'g1', defId: 'fang_core', locked: true, rarity: 5 };
  const a = { id: 'moveSpeed', roll: 0.4 },
    b = { id: 'maxStamina', roll: 0.7 },
    c = { id: 'staminaRegen', roll: 0.3 };
  const perfect = { ...a, roll: 1 };
  for (const [rarity, affixes, expected] of [
    [5, [a], [perfect]],
    [5, [{ id: a.id }], [perfect]],
    [4, [a, a, b], [a, b]],
    [
      4,
      [null, { id: 'old', roll: 0.4 }, a, { id: 'energyRegen', roll: 1 }],
      [a],
    ],
    [3, [a, b, c], [a, b]],
    [2, [], []],
    [1, [a], []],
    [4, [{ ...a, roll: 2 }, b], [b]],
    [4, null, []],
  ] as const) {
    const item = { ...base, rarity, affixes };
    const gear = { items: [item], equipped: { core: 'g1' } };
    const state = metaStateSchema.parse({
      ...createStarterMetaState(),
      gear,
      pendingRewardChoice: {
        runId: 'abc',
        cards: [{ kind: 'gear', id: 'gear:fang_core', item }],
      },
    });
    const repaired = { ...item, affixes: expected };
    expect(state.gear?.items).toEqual([repaired]);
    expect(state.gear?.equipped).toEqual(gear.equipped);
    expect(state.pendingRewardChoice?.cards[0]).toMatchObject({
      item: { defId: item.defId, rarity, affixes: expected },
    });
    expect(runStateSchema.parse({ ...run, gear: [item] }).gear).toEqual([
      repaired,
    ]);
  }
  for (const bad of [{ uid: 'g0' }, { defId: 'missing' }, { rarity: 6 }]) {
    const item = { ...base, ...bad, affixes: [] };
    if (!('uid' in bad))
      expect(
        rewardCardSchema.safeParse({ kind: 'gear', id: 'gear:fang_core', item })
          .success,
      ).toBe(false);
    expect(
      metaStateSchema.parse({
        ...createStarterMetaState(),
        gear: { items: [item] },
      }).gear?.items,
    ).toEqual([]);
    expect(runStateSchema.parse({ ...run, gear: [item] }).gear).toEqual([]);
  }
  manager.dispose();
});

/** Baza z surowym rekordem profilu, którego gra sama by nie zapisała. */
async function rawProfile(name: string, record: unknown) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('saves');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  const run = <T>(
    mode: IDBTransactionMode,
    action: (saves: IDBObjectStore) => IDBRequest<T>,
  ) =>
    new Promise<T>((resolve, reject) => {
      const request = action(
        db.transaction('saves', mode).objectStore('saves'),
      );
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  await run('readwrite', (saves) => saves.put(record, 'meta'));
  const keys = await run('readonly', (saves) => saves.getAllKeys());
  expect(keys).toEqual(['meta']);
  return {
    store: createIndexedDbSaveStore(name),
    copies: async () =>
      (await run('readonly', (saves) => saves.getAllKeys())).filter(
        (key) => Array.isArray(key) && key[0] === 'corrupt',
      ).length,
  };
}

it('uszkodzony przedmiot nie znika po cichu: reszta zostaje, a oryginał ma kopię', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const good = {
    uid: 'g1',
    defId: 'fang_core',
    rarity: 2,
    affixes: [{ id: 'moveSpeed', roll: 0.4 }],
    locked: true,
  };
  const record = (items: unknown[]) => ({
    saveVersion: SAVE_VERSION,
    createdAt: 1,
    updatedAt: 1,
    meta: { ...createStarterMetaState(), gear: { items, equipped: {} } },
  });
  const healthy = await rawProfile('gear-healthy', record([good]));
  await healthy.store.loadMeta();
  expect(await healthy.copies()).toBe(0);
  for (const [index, bad] of [
    { rarity: 9 },
    { defId: 'missing' },
    { locked: 'tak' },
    { affixes: null },
  ].entries()) {
    const { store, copies } = await rawProfile(
      `gear-broken-${index}`,
      record([good, { ...good, uid: 'g2', ...bad }]),
    );
    const loaded = await store.loadMeta();
    expect(loaded?.meta.gear?.items[0]).toEqual(good);
    expect(await copies()).toBe(1);
    const manager = await loadMetaManager(store);
    expect(isMetaUnreadable(store)).toBe(false);
    expect(manager.gearItems()[0]).toEqual(good);
  }
});

it('profil z nowszej wersji gry liczy się jako nieczytelny, a brak profilu nie', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { store } = await rawProfile('profile-future', {
    saveVersion: SAVE_VERSION + 1,
    meta: createStarterMetaState(),
  });
  await loadMetaManager(store);
  expect(isMetaUnreadable(store)).toBe(true);
  const empty = createIndexedDbSaveStore('profile-none');
  await loadMetaManager(empty);
  expect(isMetaUnreadable(empty)).toBe(false);
});
