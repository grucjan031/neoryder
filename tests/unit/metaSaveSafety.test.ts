import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Rng } from '../../src/core/rng';
import type { MetaState } from '../../src/core/metaTypes';
import type { RunSummary } from '../../src/core/runTypes';
import {
  createIndexedDbSaveStore,
  SAVE_VERSION,
  type SaveStore,
} from '../../src/core/save';
import { gearConfig, rollGear } from '../../src/progression/gear';
import { MetaManager } from '../../src/progression/meta';
import {
  claimRewardAndSave,
  loadMetaManager,
  loadMetaManagerStrict,
  saveMetaManager,
  updateMetaManager,
} from '../../src/progression/metaSave';
import { createStarterMetaState } from '../../src/progression/progressionSchema';

let databaseId = 0;
const databaseName = () => `neoryder-safety-${++databaseId}`;

function rawTx<T>(
  name: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('saves');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('saves', mode);
      const inner = run(tx.objectStore('saves'));
      tx.oncomplete = () => {
        db.close();
        resolve(inner.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
const rawPut = (name: string, key: string, value: unknown) =>
  rawTx(name, 'readwrite', (store) => store.put(value, key));
const rawGet = (name: string, key: string) =>
  rawTx(name, 'readonly', (store) => store.get(key) as IDBRequest<unknown>);
const backups = async (name: string) =>
  (await rawTx(name, 'readonly', (store) => store.getAllKeys())).filter(
    (key) => Array.isArray(key) && key[0] === 'corrupt',
  );

const summary = (seed: string): RunSummary => ({
  outcome: 'victory',
  seed,
  loadoutId: 'classic',
  elapsedS: 600,
  kills: 20,
  roomsCleared: 6,
  elitesCleared: 1,
  threatLevel: 0,
  layerReached: 8,
  implants: [],
  damage: { melee: 1, power: 1, gun: 1, other: 0 },
});

/** Gracz z dorobkiem w każdej części profilu. */
function veteran(): MetaState {
  const manager = new MetaManager(createStarterMetaState());
  manager.debugAddXp(900);
  manager.debugAddData(5000);
  manager.buyPower('grab');
  manager.debugGiveGear(null, 1, 4);
  manager.equipGear('g1');
  manager.setHideoutTiers({ hackers: 1 });
  manager.addAllyXp('szron', 40);
  manager.saveBuild(1, 'Pierwszy');
  manager.applyRun(summary('dawny'), 'dawny:1');
  const state = manager.state;
  state.campaign.completed = ['m01-maszty', 'm02-punkt-kontrolny'];
  state.sideMissions = { accepted: ['z01-lewy-prad'], completed: [] };
  state.speedrun = {
    'm01-maszty': {
      bestS: 90,
      medal: 'gold',
      history: [{ s: 90, date: '2026-01-01T10:00:00.000Z' }],
    },
  };
  return MetaManager.restore(state).state;
}

async function seeded(state = veteran()): Promise<string> {
  const name = databaseName();
  await createIndexedDbSaveStore(name).saveMeta({
    saveVersion: SAVE_VERSION,
    createdAt: 100,
    updatedAt: 200,
    meta: state,
  });
  return name;
}
const stateOnDisk = async (name: string) =>
  (await createIndexedDbSaveStore(name).loadMetaStrict!())!.meta;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('dwie karty z tą samą grą', () => {
  it('stara karta nie kasuje nagrody zapisanej w nowszej', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = await seeded();
    const hub = createIndexedDbSaveStore(name);
    const hubMeta = await loadMetaManager(hub);

    const run = createIndexedDbSaveStore(name);
    const runMeta = await loadMetaManagerStrict(run);
    runMeta.applyRun(summary('nowy'), 'nowy:1');
    await saveMetaManager(run, runMeta);
    const rewarded = await stateOnDisk(name);

    // Dochód kryjówki zapisuje się sam co pół minuty, bez udziału gracza.
    hubMeta.debugAddData(3);
    await expect(saveMetaManager(hub, hubMeta)).rejects.toThrow('karcie');
    await expect(saveMetaManager(hub, hubMeta)).rejects.toThrow('karcie');
    expect(await stateOnDisk(name)).toEqual(rewarded);

    // Po odświeżeniu ta sama karta znowu zapisuje.
    const fresh = await loadMetaManager(hub);
    fresh.debugAddData(3);
    await saveMetaManager(hub, fresh);
    expect((await stateOnDisk(name)).data).toBe(rewarded.data + 3);
  });

  it.each(['przed odczytem', 'między odczytem a zapisem'])(
    'cudzy zapis %s zatrzymuje zapis starego stanu',
    async (moment) => {
      const name = await seeded();
      const inner = createIndexedDbSaveStore(name);
      const other = async (): Promise<void> => {
        await updateMetaManager(createIndexedDbSaveStore(name), (meta) => {
          meta.debugAddData(777);
          return true;
        });
      };
      let armed = false;
      const store: SaveStore = {
        ...inner,
        loadMeta: async () => {
          if (armed && moment === 'przed odczytem') await other();
          const saved = await inner.loadMeta();
          if (armed && moment !== 'przed odczytem') await other();
          return saved;
        },
      };
      const manager = await loadMetaManager(store);
      const before = manager.state.data;
      armed = true;
      manager.buyUnlock('weapon:rifle');
      await expect(saveMetaManager(store, manager)).rejects.toThrow('karcie');
      const saved = await stateOnDisk(name);
      expect(saved.data).toBe(before + 777);
      expect(saved.unlocks).not.toContain('weapon:rifle');
    },
  );

  it('kolejka jednej karty zapisuje wszystkie zmiany po kolei', async () => {
    const name = await seeded();
    const store = createIndexedDbSaveStore(name);
    const manager = await loadMetaManager(store);
    const before = manager.state.data;
    const writes: Promise<void>[] = [];
    for (let i = 0; i < 5; i++) {
      manager.debugAddData(1);
      // Zegar stojący w miejscu nie może zmylić kolejności zapisów.
      writes.push(saveMetaManager(store, manager, () => 200));
    }
    await Promise.all(writes);
    expect((await stateOnDisk(name)).data).toBe(before + 5);
  });

  it('ten sam run rozliczony w dwóch kartach płaci raz', async () => {
    const name = await seeded();
    const tabs = [0, 1].map(() => createIndexedDbSaveStore(name));
    const settle = async (store: SaveStore): Promise<void> => {
      const meta = await loadMetaManagerStrict(store);
      if (meta.applyRun(summary('wspólny'), 'wspólny:1').applied)
        await saveMetaManager(store, meta);
    };
    await Promise.allSettled(tabs.map(settle));
    const once = await stateOnDisk(name);
    for (const store of tabs) await settle(store);
    expect(await stateOnDisk(name)).toEqual(once);
    expect(once.stats.runs).toBe(2);
  });
});

describe('błąd odczytu i zapisu', () => {
  it('chwilowy błąd odczytu nie kończy się nadpisaniem profilu stanem startowym', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = await seeded();
    const inner = createIndexedDbSaveStore(name);
    const before = await stateOnDisk(name);
    const store: SaveStore = {
      ...inner,
      loadMeta: vi
        .fn(inner.loadMeta)
        .mockRejectedValueOnce(new Error('baza zajęta')),
    };
    const manager = await loadMetaManager(store);
    expect(manager.state).toEqual(createStarterMetaState());
    manager.setHubRecord('knives', 3);
    await expect(saveMetaManager(store, manager)).rejects.toThrow();
    expect(await stateOnDisk(name)).toEqual(before);
  });

  it('brak miejsca: stary zapis zostaje, a następny udany obejmuje zaległe zmiany', async () => {
    const name = await seeded();
    const store = createIndexedDbSaveStore(name);
    const manager = await loadMetaManager(store);
    const before = await stateOnDisk(name);
    manager.buyUnlock('weapon:rifle');
    const put = vi
      .spyOn(IDBObjectStore.prototype, 'put')
      .mockImplementation(() => {
        throw new DOMException('pełny dysk', 'QuotaExceededError');
      });
    await expect(saveMetaManager(store, manager)).rejects.toThrow('pełny');
    put.mockRestore();
    expect(await stateOnDisk(name)).toEqual(before);
    manager.debugAddData(1);
    await saveMetaManager(store, manager);
    expect(await stateOnDisk(name)).toEqual(manager.state);
  });

  it('tryb prywatny: brak bazy daje stan startowy, a zapis zgłasza błąd', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('niedozwolone', 'SecurityError');
    });
    const store = createIndexedDbSaveStore(databaseName());
    const manager = await loadMetaManager(store);
    expect(manager.state).toEqual(createStarterMetaState());
    await expect(saveMetaManager(store, manager)).rejects.toThrow(
      'niedozwolone',
    );
    await expect(loadMetaManagerStrict(store)).rejects.toThrow('niedozwolone');
  });

  it('karta nagrody po błędzie zapisu: można wybrać inną i dostaje się tylko ją', async () => {
    const state = veteran();
    state.pendingRewardChoice = {
      runId: 'r',
      cards: [
        { id: 'xp:1', kind: 'xp', amount: 50 },
        { id: 'data:1', kind: 'data', amount: 70 },
      ],
    };
    const name = await seeded(state);
    const inner = createIndexedDbSaveStore(name);
    let fail = true;
    const store: SaveStore = {
      ...inner,
      saveMeta: async (...args) => {
        if (fail) throw new Error('dysk');
        await inner.saveMeta(...args);
      },
    };
    const manager = await loadMetaManager(store);
    await expect(
      claimRewardAndSave(store, manager, 'r', 'xp:1'),
    ).rejects.toThrow('dysk');
    expect(manager.pendingRewardChoice?.cards).toHaveLength(2);
    fail = false;
    await claimRewardAndSave(store, manager, 'r', 'data:1');
    await claimRewardAndSave(store, manager, 'r', 'data:1');
    const saved = await stateOnDisk(name);
    expect(saved.xp).toBe(state.xp);
    expect(saved.data).toBe(state.data + 70);
    expect(saved.pendingRewardChoice).toBeNull();
    expect(manager.state).toEqual(saved);
  });
});

describe('uszkodzone pole nie zeruje profilu', () => {
  const cases: [string, (raw: MetaState) => void, (good: MetaState) => void][] =
    [
      [
        'moduł drona usunięty z gry',
        (m) => (m.drone = { core: 'hunter', weapon: 'wycofany' }),
        (g) => (g.drone = null),
      ],
      [
        'jeden wpis historii runów',
        (m) => m.lastRuns.unshift({ runId: 5 } as never),
        () => {},
      ],
      [
        'jeden sojusznik',
        (m) => (m.allies.widmo = { xp: 'dużo' } as never),
        () => {},
      ],
      [
        'jedna ukończona misja',
        (m) => m.campaign.completed.unshift(null as never),
        () => {},
      ],
      ['ujemny NOX', (m) => (m.data = -5), (g) => (g.data = 0)],
      ['ułamkowe doświadczenie', (m) => (m.xp += 0.5), () => {}],
      [
        'broń startowa spoza zestawu',
        (m) => Object.assign(m.loadout, { startWeapon: 'minigun' }),
        () => {},
      ],
      [
        'jeden stopień rewanży',
        (m) =>
          (m.rematch = {
            '1': { bestS: 300, bosses: 6 },
            '2': { bestS: 400, bosses: 7 },
          } as never),
        (g) =>
          (g.rematch = {
            '1': { bestS: 300, bosses: 6 },
            '2': { bestS: 400, bosses: 0 },
            '3': { bestS: null, bosses: 0 },
          }),
      ],
      [
        'jeden licznik bestiariusza',
        (m) => (m.bestiary = { gunner: 4, hunter: null } as never),
        (g) => (g.bestiary = { gunner: 4 }),
      ],
      [
        'jedna placówka kryjówki',
        (m) =>
          (m.hideout = {
            tiers: { bar: 2, workshop: 'x' },
            carry: 0.5,
            earned: 90,
          } as never),
        (g) => (g.hideout = { tiers: { bar: 2 }, carry: 0.5, earned: 90 }),
      ],
      [
        'jeden poziom mocy',
        (m) => (m.powerLevels = { push: 3, grab: null } as never),
        (g) => (g.powerLevels = { push: 3 }),
      ],
      [
        'jeden fragment legendy',
        (m) => (m.legendFragments = { halny: [0, 1, 'x', 4] } as never),
        (g) => (g.legendFragments = { halny: [0, 1, 4] }),
      ],
      [
        'jeden licznik osiągnięć',
        (m) =>
          (m.achievements = {
            unlocked: ['first_kill'],
            counters: { kills: 12, parries: 'x' },
          } as never),
        (g) =>
          (g.achievements = {
            unlocked: ['first_kill'],
            counters: { kills: 12 },
          }),
      ],
      [
        'jedna przysługa mieszkańca',
        (m) => (m.hubFavors = { iskra: 2, bajt: -1.5 } as never),
        (g) => (g.hubFavors = { iskra: 2, bajt: 0 }),
      ],
      [
        'jedna wypłacona premia misji',
        (m) => (m.campaign.paidBonuses = ['m01-maszty:cichy', null] as never),
        (g) => (g.campaign.paidBonuses = ['m01-maszty:cichy']),
      ],
      [
        'licznik losowań ekwipunku',
        (m) => Object.assign(m.gear!, { pity: 'x' }),
        () => {},
      ],
      [
        'brak statystyk',
        (m) => Reflect.deleteProperty(m, 'stats'),
        (g) => (g.stats = createStarterMetaState().stats),
      ],
    ];

  it.each(cases)('%s', async (_name, damage, expected) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const good = veteran();
    const raw = structuredClone(good);
    damage(raw);
    const name = databaseName();
    const record = {
      saveVersion: SAVE_VERSION,
      createdAt: 100,
      updatedAt: 200,
      meta: raw,
    };
    await rawPut(name, 'meta', record);
    expected(good);

    const store = createIndexedDbSaveStore(name);
    expect((await store.loadMeta())!.meta).toEqual(good);
    expect((await store.loadMetaStrict!())!.meta).toEqual(good);
    // Oryginał zostaje do pierwszego zapisu i ma kopię bezpieczeństwa.
    expect(await rawGet(name, 'meta')).toEqual(record);
    expect((await backups(name)).length).toBeGreaterThan(0);

    const manager = await loadMetaManager(store);
    manager.debugAddData(1);
    await saveMetaManager(store, manager);
    expect((await stateOnDisk(name)).data).toBe(good.data + 1);
  });

  it('uszkodzona historia w zapisie v10 nie zatrzymuje migracji', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const good = veteran();
    const name = databaseName();
    await rawPut(name, 'meta', {
      saveVersion: 10,
      createdAt: 100,
      updatedAt: 200,
      meta: { ...good, lastRuns: [{ runId: 'a', rewards: null }] },
    });
    const saved = (await createIndexedDbSaveStore(name).loadMeta())!.meta;
    expect(saved).toMatchObject({
      xp: good.xp,
      data: good.data,
      campaign: good.campaign,
      lastRuns: [],
    });
  });

  it('zły znacznik czasu nie unieważnia dorobku', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const good = veteran();
    const name = databaseName();
    await rawPut(name, 'meta', {
      saveVersion: SAVE_VERSION,
      createdAt: null,
      updatedAt: 'wczoraj',
      meta: good,
    });
    const store = createIndexedDbSaveStore(name);
    const manager = await loadMetaManager(store);
    expect(manager.state).toEqual(good);
    await saveMetaManager(store, manager);
    expect(await stateOnDisk(name)).toEqual(good);
  });

  it.each([['14'], [undefined], [-1]])(
    'nieczytelny numer wersji (%s) nie zeruje zdrowego profilu',
    async (saveVersion) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const good = veteran();
      const name = databaseName();
      await rawPut(name, 'meta', {
        saveVersion,
        createdAt: 100,
        updatedAt: 200,
        meta: good,
      });
      const store = createIndexedDbSaveStore(name);
      const manager = await loadMetaManager(store);
      expect(manager.state).toEqual(good);
      expect((await backups(name)).length).toBeGreaterThan(0);
      manager.debugAddData(1);
      await saveMetaManager(store, manager);
      expect((await stateOnDisk(name)).data).toBe(good.data + 1);
    },
  );

  it('zapis, z którego nic nie da się odzyskać, nadal jest nieczytelny', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();
    await rawPut(name, 'meta', { saveVersion: SAVE_VERSION, meta: 'zepsute' });
    const store = createIndexedDbSaveStore(name);
    expect(await store.loadMeta()).toBeNull();
    await expect(store.loadMetaStrict!()).rejects.toThrow();
    // Taki rekord wolno zastąpić: oryginał trafia do kopii.
    await saveMetaManager(store, await loadMetaManager(store));
    expect(await stateOnDisk(name)).toEqual(createStarterMetaState());
    expect((await backups(name)).length).toBeGreaterThan(0);
  });
});

it.each(Array.from({ length: 11 }, (_, i) => i + 4))(
  'zapis w wersji %i dochodzi do bieżącej bez utraty dorobku',
  async (version) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const good = veteran();
    const name = databaseName();
    await rawPut(name, 'meta', {
      saveVersion: version,
      createdAt: 100,
      updatedAt: 200,
      meta: good,
    });
    const saved = (await createIndexedDbSaveStore(name).loadMetaStrict!())!;
    expect(saved.saveVersion).toBe(SAVE_VERSION);
    expect(saved.meta).toMatchObject({
      xp: good.xp,
      data: good.data,
      unlocks: good.unlocks,
      campaign: good.campaign,
      loadout: good.loadout,
      savedBuilds: good.savedBuilds,
      gear: good.gear,
      stats: good.stats,
      appliedRunIds: good.appliedRunIds,
    });
    expect(warn).not.toHaveBeenCalled();
  },
);

describe('zakupy i ekwipunek', () => {
  it('drugie kliknięcie zakupu nie pobiera NOX, a brak środków nie daje towaru', () => {
    const manager = new MetaManager(veteran());
    const buys: [string, () => void][] = [
      ['weapon:rifle', () => manager.buyUnlock('weapon:rifle')],
      ['drone:base', () => manager.buyUnlock('drone:base')],
      ['power:shockwave', () => manager.buyPower('shockwave')],
    ];
    for (const [id, buy] of buys) {
      manager.debugAddXp(20000);
      manager.debugAddData(5000);
      buy();
      const paid = manager.state;
      expect(paid.unlocks.filter((entry) => entry === id)).toHaveLength(1);
      expect(buy).toThrow();
      expect(manager.state).toEqual(paid);
    }
    const poor = manager.state;
    poor.data = 0;
    const broke = new MetaManager(poor);
    const before = broke.state;
    expect(() => broke.buyUnlock('weapon:shotgun')).toThrow();
    expect(() => broke.upgradePower('shockwave')).toThrow();
    expect(() => broke.buyHideoutUpgrade('hackers')).toThrow();
    expect(broke.state).toEqual(before);
  });

  it('łączenie i rozbiórka drugi raz tych samych przedmiotów nic nie zmieniają, także przy pełnym schowku', () => {
    const manager = new MetaManager(createStarterMetaState());
    manager.debugGiveGear(null, 1, gearConfig.capacity);
    const uids = manager
      .gearItems()
      .slice(0, gearConfig.mergeCosts[0])
      .map(({ uid }) => uid);
    manager.mergeGear(uids);
    const merged = manager.state;
    expect(merged.gear!.items).toHaveLength(
      gearConfig.capacity - uids.length + 1,
    );
    expect(() => manager.mergeGear(uids)).toThrow();
    expect(() => manager.salvageGear(uids)).toThrow();
    expect(manager.state).toEqual(merged);
    const [first] = manager.gearItems();
    manager.salvageGear([first!.uid]);
    const salvaged = manager.state;
    expect(() => manager.salvageGear([first!.uid])).toThrow();
    expect(manager.state).toEqual(salvaged);
  });

  it('przedmiot z karty przy pełnym schowku zamienia się w NOX', () => {
    const base = new MetaManager(createStarterMetaState());
    base.debugGiveGear(null, 1, gearConfig.capacity);
    const state = base.state;
    const item = rollGear(state.gear!.items[0]!.defId, 2, new Rng('karta'));
    state.pendingRewardChoice = {
      runId: 'r',
      cards: [{ id: 'gear:1', kind: 'gear', item }],
    };
    const manager = new MetaManager(state);
    manager.claimRunRewardCard('r', 'gear:1');
    expect(manager.claimRunRewardCard('r', 'gear:1')).toBeNull();
    expect(manager.state.data).toBe(state.data + gearConfig.salvage[1]!);
    expect(manager.gearItems()).toHaveLength(gearConfig.capacity);
  });
});
