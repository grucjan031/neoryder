import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import type { RunState } from '../../src/core/runTypes';
import { loadoutDefinitions } from '../../src/progression/loadout';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  createIndexedDbSaveStore,
  createMemorySaveStore,
  loadSettings,
  migrate,
  SAVE_VERSION,
  saveSettings,
} from '../../src/core/save';
import { MetaManager } from '../../src/progression/meta';
import type { MetaSave, RunSave, SaveStore } from '../../src/core/save';
import { RunManager } from '../../src/world/run';
import { generateSectorMap } from '../../src/world/sectorMap';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import { watchTraits } from '../../src/enemies/traits/runTraits';
import { planTraits } from '../../src/enemies/traits/plan';

function createSampleRunState(seed = 'test-seed'): RunState {
  const bus = new EventBus();
  const manager = new RunManager(
    bus,
    (s) => generateSectorMap(kuroganeSector, s),
    {
      sector: kuroganeSector,
      now: () => 300,
    },
  );
  manager.newRun(seed, 'classic');
  const firstNode = manager.availableNodes()[0]!;
  manager.selectNode(firstNode.id);
  manager.step(18.5);
  manager.creditKill(2);
  manager.addImplant('overclock');
  bus.emit('damage_dealt', {
    source: 1,
    target: 2,
    amount: 75,
    tags: ['#melee'],
    point: null,
    dir: null,
    knockback: 0,
    killed: true,
  });
  bus.emit('enemy_killed', { id: 2, killer: 1, tags: ['#melee'] });
  manager.completeRoom({ hp: 82, energy: 65 });
  manager.returnToMap();
  const snapshot = manager.serialize();
  manager.dispose();
  return snapshot;
}

const meta: MetaSave = {
  saveVersion: SAVE_VERSION,
  createdAt: 100,
  updatedAt: 200,
  meta: createStarterMetaState(),
};
const run: RunSave = {
  saveVersion: SAVE_VERSION,
  seed: 'test-seed',
  startedAt: 300,
  run: createSampleRunState('test-seed'),
};
let databaseId = 0;
it('zapis v14 bez cech zachowuje stan i odtwarza historię komunikatów', async () => {
  const store = createMemorySaveStore();
  const legacy = structuredClone(run);
  const node = legacy.run.map.layers.flat().find((n) => n.type === 'elite')!;
  legacy.run.visited.push(node.id);
  legacy.run.currentNodeId = node.id;
  expect(legacy.saveVersion).toBe(14);
  await store.saveRun(legacy);
  const loaded = await store.loadRun();
  expect(loaded).toEqual(legacy);
  const state = loaded!.run;
  const bus = new EventBus();
  const messages = vi.fn();
  bus.on('trait_message', messages);
  const tracker = watchTraits(bus, 12, vi.fn(), () => ({
    state,
    sector: kuroganeSector,
  }));
  bus.emit('run_started', { seed: state.seed });
  const trait = planTraits(kuroganeSector, node, state.seed, state.threatLevel)!
    .traits[0]!;
  bus.emit('enemy_trait', { id: 1, trait, phase: 'spawned' });
  expect(messages).not.toHaveBeenCalled();
  bus.emit('enemy_trait', {
    id: 2,
    trait: trait === 'volatile' ? 'leech' : 'volatile',
    phase: 'spawned',
  });
  expect(messages).toHaveBeenCalledTimes(1);
  tracker.dispose();
});
const databaseName = () => `neoryder-test-${++databaseId}`;

it('IndexedDB odtwarza sektor Bulwar i domyślny sektor starego zapisu', async () => {
  const store = createIndexedDbSaveStore(databaseName());
  const saved = structuredClone(run);
  saved.run.map = generateSectorMap(bulwarSector, saved.seed);
  saved.run.sectorId = 'bulwar';
  await store.saveRun(saved);
  expect((await store.loadRun())?.run).toMatchObject({
    sectorId: 'bulwar',
    map: saved.run.map,
  });
  const legacy = structuredClone(run);
  Reflect.deleteProperty(legacy.run, 'sectorId');
  Reflect.deleteProperty(legacy.run.map, 'sectorId');
  await store.saveRun(legacy);
  expect((await store.loadRun())?.run).toMatchObject({
    sectorId: 'kurogane',
    map: { sectorId: 'kurogane' },
  });
});

async function rawSave(
  name: string,
  key: string,
  data: unknown,
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('saves');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(data, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

async function rawRead(name: string, key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('saves');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('saves', 'readonly');
      const getReq = tx.objectStore('saves').get(key);
      tx.oncomplete = () => {
        db.close();
        resolve(getReq.result as unknown);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

afterEach(() => vi.restoreAllMocks());

describe('migrate', () => {
  it('stosuje kolejne migracje i nie mutuje wejścia', () => {
    const original = { saveVersion: 0, name: 'a', nested: { value: 1 } };
    const result = migrate(
      original,
      [
        (data) => ({ ...data, name: 'b' }),
        (data) => ({ ...data, added: true }),
      ],
      2,
    );
    expect(result).toEqual({
      saveVersion: 2,
      name: 'b',
      nested: { value: 1 },
      added: true,
    });
    expect(original.saveVersion).toBe(0);
    expect(migrate(result, [], 2)).toEqual(result);
  });
  it('odrzuca nowszą/nieprawidłową wersję i brakującą migrację', () => {
    expect(() => migrate({ saveVersion: 2 }, [], 1)).toThrow('nowszej');
    expect(() => migrate({ saveVersion: 0 }, [], 1)).toThrow('Brak migracji');
    expect(() => migrate({ saveVersion: -1 }, [], 1)).toThrow('Nieprawidłowa');
    expect(() => migrate({}, [], 1)).toThrow();
  });
});

describe.each([
  ['pamięć', () => createMemorySaveStore()],
  ['IndexedDB', () => createIndexedDbSaveStore(databaseName())],
] as const)('SaveStore: %s', (_name, create: () => SaveStore) => {
  it('oddziela meta i run, kopiuje dane i kasuje tylko run', async () => {
    const store = create();
    expect(await store.loadMeta()).toBeNull();
    expect(await store.loadRun()).toBeNull();
    const input = { ...meta };
    await store.saveMeta(input);
    input.updatedAt = 999;
    const runInput = structuredClone(run);
    await store.saveRun(runInput);
    runInput.run.hp = 1;
    runInput.run.visited.push('mutated');
    expect(await store.loadMeta()).toEqual(meta);
    expect(await store.loadRun()).toEqual(run);
    const loaded = await store.loadMeta();
    if (loaded) loaded.updatedAt = 888;
    const loadedRun = await store.loadRun();
    if (loadedRun) {
      loadedRun.run.credits = 9999;
      loadedRun.run.implants.push('mutated');
    }
    expect(await store.loadMeta()).toEqual(meta);
    expect(await store.loadRun()).toEqual(run);
    await store.clearRun();
    expect(await store.loadRun()).toBeNull();
    expect(await store.loadMeta()).toEqual(meta);
  });

  it('wykonuje pełny round-trip RunState przez RunManager.serialize i restore', async () => {
    const store = create();
    const state = createSampleRunState('roundtrip-seed');
    const savePayload: RunSave = {
      saveVersion: SAVE_VERSION,
      seed: state.seed,
      startedAt: state.startedAtMs,
      run: state,
    };

    await store.saveRun(savePayload);
    const loaded = await store.loadRun();
    expect(loaded).not.toBeNull();
    expect(loaded?.saveVersion).toBe(SAVE_VERSION);
    expect(loaded?.run).toEqual(state);

    const bus = new EventBus();
    const restoredManager = new RunManager(bus, (s) =>
      generateSectorMap(kuroganeSector, s),
    );
    const restoredState = restoredManager.restore(loaded!.run);
    expect(restoredState).toEqual(state);
    expect(restoredManager.serialize()).toEqual(state);
    expect(restoredManager.screen).toBe('map');
    restoredManager.dispose();
  });

  it('odrzuca zapis niezgodny z bieżącym schematem', async () => {
    const store = create();
    // Funkcje fabryki zwracają Promise, walidacja może odrzucić także synchronicznie.
    await expect(async () =>
      store.saveMeta({ ...meta, saveVersion: SAVE_VERSION + 1 }),
    ).rejects.toThrow();
    await expect(async () =>
      store.saveRun({
        ...run,
        run: { ...run.run, implants: ['dup', 'dup'] },
      }),
    ).rejects.toThrow();
    await expect(async () =>
      store.saveRun({
        ...run,
        run: { ...run.run, currentNodeId: 'L99N99' },
      }),
    ).rejects.toThrow();
  });
});

/** Migracja 11→12 dopisuje puste poziomy spelli do starszych zapisów. */
const migrated = <T extends { meta: object }>(save: T): T => ({
  ...save,
  meta: { ...save.meta, powerLevels: {} },
});

describe('IndexedDB i migracje v1 -> v2 -> v3', () => {
  it('migruje meta v7 bez przyznawania drona', async () => {
    const name = databaseName();
    const old = structuredClone(meta);
    delete old.meta.drone;
    await rawSave(name, 'meta', { ...old, saveVersion: 7 });
    expect(await createIndexedDbSaveStore(name).loadMeta()).toEqual({
      ...meta,
      saveVersion: SAVE_VERSION,
      meta: { ...old.meta, drone: null, powerLevels: {} },
    });
  });
  it('odczytuje dane przez inną instancję i migruje meta z wersji 0 oraz 1 bez zmian', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name0 = databaseName();
    await rawSave(name0, 'meta', {
      saveVersion: 0,
      createdAt: 100,
      updatedAt: 200,
    });
    expect(await createIndexedDbSaveStore(name0).loadMeta()).toEqual(
      migrated(meta),
    );

    const name1 = databaseName();
    await rawSave(name1, 'meta', {
      saveVersion: 1,
      createdAt: 100,
      updatedAt: 200,
    });
    expect(await createIndexedDbSaveStore(name1).loadMeta()).toEqual(
      migrated(meta),
    );

    await createIndexedDbSaveStore(name1).saveRun(run);
    expect(await createIndexedDbSaveStore(name1).loadRun()).toEqual(run);
    expect(warning).not.toHaveBeenCalled();
  });

  it('traktuje zapis runu v1 (oraz v0) bez stanu RunState jako brak runu (null) i pozwala zapisać nowy run v2', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();
    await rawSave(name, 'meta', {
      saveVersion: 1,
      createdAt: 100,
      updatedAt: 200,
    });
    await rawSave(name, 'run', {
      saveVersion: 1,
      seed: 'legacy-seed',
      startedAt: 300,
    });

    const store = createIndexedDbSaveStore(name);
    expect(await store.loadRun()).toBeNull();
    expect(await store.loadMeta()).toEqual(migrated(meta));
    expect(warning).not.toHaveBeenCalled();

    // Po migracji v1 -> null można normalnie zapisać lub wyczyścić run v2
    await store.saveRun(run);
    expect(await store.loadRun()).toEqual(run);

    // Szkielet v0 runu również migruje do braku runu
    const name0 = databaseName();
    await rawSave(name0, 'run', {
      saveVersion: 0,
      seed: 'v0-seed',
      startedAt: 150,
    });
    expect(await createIndexedDbSaveStore(name0).loadRun()).toBeNull();
    expect(warning).not.toHaveBeenCalled();
  });

  it('odrzuca nowszy zapis z ostrzeżeniem, pozostawiając dane nietknięte bez nadpisania i kasowania', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();
    const futureRun = { ...run, saveVersion: 99 };
    const futureMeta = { ...meta, saveVersion: 99 };
    await rawSave(name, 'run', futureRun);
    await rawSave(name, 'meta', futureMeta);
    const store = createIndexedDbSaveStore(name);
    expect(await store.loadRun()).toBeNull();
    expect(await store.loadMeta()).toBeNull();
    await expect(store.saveRun(run)).rejects.toThrow('nowszej');
    await expect(store.saveMeta(meta)).rejects.toThrow('nowszej');
    await expect(store.clearRun()).rejects.toThrow('nowszej');
    expect(warning).toHaveBeenCalled();
    // Brak zmiany danych pozwala ponownie stwierdzić konflikt wersji; surowy zapis w bazie jest nietknięty.
    expect(await store.loadRun()).toBeNull();
    await expect(store.saveRun(run)).rejects.toThrow('nowszej');
    expect(await rawRead(name, 'run')).toEqual(futureRun);
    expect(await rawRead(name, 'meta')).toEqual(futureMeta);
  });

  it('uszkodzony zapis meta lub run zwraca null i ostrzeżenie', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();

    // Uszkodzony meta v1
    await rawSave(name, 'meta', { saveVersion: 1, createdAt: 'invalid' });
    expect(await createIndexedDbSaveStore(name).loadMeta()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(1);

    // Uszkodzony run v2 bez pola run
    await rawSave(name, 'run', {
      saveVersion: 2,
      seed: 'test',
      startedAt: 300,
    });
    expect(await createIndexedDbSaveStore(name).loadRun()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(2);

    // Uszkodzony run v2 z niepoprawnym RunState (nieznany węzeł currentNodeId)
    await rawSave(name, 'run', {
      ...run,
      run: { ...run.run, currentNodeId: 'INVALID_NODE' },
    });
    expect(await createIndexedDbSaveStore(name).loadRun()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(3);

    // Uszkodzony run v2 z powtórzonym implantem
    await rawSave(name, 'run', {
      ...run,
      run: { ...run.run, implants: ['impA', 'impA'] },
    });
    expect(await createIndexedDbSaveStore(name).loadRun()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(4);

    // Uszkodzony run v1 (błędne typy pól szkieletu)
    await rawSave(name, 'run', {
      saveVersion: 1,
      seed: 12345,
      startedAt: 'invalid',
    });
    expect(await createIndexedDbSaveStore(name).loadRun()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(5);
  });
});

describe('zapis v3: meta-progres F4', () => {
  it('migruje v10 do bieżącej: przelicza portfel i historię na NOX, zachowując rdzenie GEN II', async () => {
    const name = databaseName();
    const state = createStarterMetaState();
    state.unlocks.push('core:echo');
    state.loadout.cores = { power: 'echo' };
    state.savedBuilds = [
      { id: 1, name: 'Echo', loadout: structuredClone(state.loadout) },
    ];
    const legacy = {
      ...state,
      data: 120,
      cores: 4,
      lastRuns: [
        {
          runId: 'v10:1',
          outcome: 'victory' as const,
          elapsedS: 300,
          layerReached: 8,
          threatLevel: 0,
          rewards: { xp: 340, data: 45, cores: 2 },
        },
        {
          runId: 'v10:2',
          outcome: 'death' as const,
          elapsedS: 10,
          layerReached: 1,
          threatLevel: 0,
          rewards: { xp: 25, data: 5, cores: 0 },
        },
      ],
    };
    await rawSave(name, 'meta', {
      saveVersion: 10,
      createdAt: 100,
      updatedAt: 200,
      meta: legacy,
    });
    const store = createIndexedDbSaveStore(name);
    const loaded = (await store.loadMetaStrict!())!;
    expect(loaded).toEqual({
      saveVersion: SAVE_VERSION,
      createdAt: 100,
      updatedAt: 200,
      meta: {
        ...state,
        powerLevels: {},
        data: 220,
        lastRuns: legacy.lastRuns.map((record, i) => ({
          ...record,
          rewards: { xp: record.rewards.xp, data: i === 0 ? 95 : 5 },
        })),
      },
    });
    expect(loaded.meta).not.toHaveProperty('cores');
    for (const record of loaded.meta.lastRuns)
      expect(record.rewards).not.toHaveProperty('cores');
    expect(loaded.meta.loadout.cores).toEqual({ power: 'echo' });
    expect(loaded.meta.savedBuilds?.[0]?.loadout.cores).toEqual({
      power: 'echo',
    });
    await store.saveMeta(loaded);
    expect(await store.loadMetaStrict!()).toEqual(loaded);
    const saved = await rawRead(name, 'meta');
    expect(saved).toEqual(loaded);
  });

  /** Id z dawnych czterech drzewek (wersja 12), w tym hybrydowe. */
  const OLD_TALENTS = [
    'bladeRoot',
    'bladeDashCut',
    'resonanceRoot',
    'gunnerRoot',
    'gunnerDualPrimary',
    'hybridStormDancer',
    'hybridDoubleJump',
  ];

  it('migruje meta v12 do v13: stare talenty znikają, punkty wracają, reszta bez zmian', async () => {
    const name = databaseName();
    const state = createStarterMetaState();
    Object.assign(state, { xp: 2600, data: 321, powerLevels: { push: 2 } });
    state.unlocks.push('weapon:rifle', 'weapon:sniper', 'power:push');
    state.unlocks = [...new Set(state.unlocks)];
    // Dwie bronie główne dawał perk `gunnerDualPrimary`.
    state.loadout.weapons = ['rifle', 'sniper'];
    state.appliedRunIds = ['a', 'b'];
    await rawSave(name, 'meta', {
      saveVersion: 12,
      createdAt: 100,
      updatedAt: 200,
      meta: { ...state, talents: OLD_TALENTS },
    });
    const store = createIndexedDbSaveStore(name);
    const loaded = (await store.loadMetaStrict!())!;
    expect(loaded).toEqual({
      saveVersion: SAVE_VERSION,
      createdAt: 100,
      updatedAt: 200,
      meta: { ...state, talents: [] },
    });
    const manager = new MetaManager(loaded.meta);
    expect(manager.level).toBeGreaterThan(5);
    expect(manager.spentPoints).toBe(0);
    expect(manager.freePoints).toBe(manager.level - 1);
    expect(manager.state.data).toBe(321);
    expect(manager.powerLevel('push')).toBe(2);
    // Bez perka zostaje jedna broń główna; druga jest dalej kupiona.
    expect(manager.state.loadout.weapons).toEqual(['rifle']);
    expect(manager.state.unlocks).toContain('weapon:sniper');
    manager.buyTalent('resCapacitor');
    await store.saveMeta({ ...loaded, meta: manager.serialize() });
    expect((await store.loadMetaStrict!())!.meta.talents).toEqual([
      'resCapacitor',
    ]);
  });

  it('migruje trwający run i punkt kontrolny misji v12 ze starymi talentami', async () => {
    const name = databaseName();
    const state = createSampleRunState('talents-v12');
    await rawSave(name, 'run', {
      saveVersion: 12,
      seed: 'talents-v12',
      startedAt: 300,
      run: { ...state, talents: OLD_TALENTS },
    });
    const store = createIndexedDbSaveStore(name);
    const loaded = (await store.loadRun())!;
    expect(loaded.run).toEqual({ ...state, talents: [] });
    const manager = new RunManager(new EventBus(), (s) =>
      generateSectorMap(kuroganeSector, s),
    );
    expect(manager.restore(loaded.run)).toEqual({ ...state, talents: [] });
    manager.dispose();

    const missionName = databaseName();
    const mission = {
      attemptId: 'a',
      missionId: 'm01-maszty',
      levelId: 'm01-maszty',
      seed: 's',
      checkpointId: 'po-maszcie-1',
      objectives: { 'mast-1': 'done' },
      completedEncounters: ['patrol-wejscie'],
      elapsedS: 42,
      completed: false,
      loadout: loadoutDefinitions.get('classic')!,
      implants: ['overclock'],
      threatLevel: 2,
    };
    await rawSave(missionName, 'mission', {
      ...mission,
      implants: ['overclockPlus'],
      saveVersion: 12,
      talents: OLD_TALENTS,
    });
    expect(
      await createIndexedDbSaveStore(missionName).loadMission!(),
    ).toMatchObject({ ...mission, saveVersion: SAVE_VERSION, talents: [] });
  });

  it.each([
    [['weapon:blaster', 'power:push', 'power:grab', 'slot:power2'], 200],
    [['weapon:blaster', 'power:push', 'power:grab'], 0],
  ])(
    'migruje v11 do v12: moce zostają na poziomie 1, zwrot za drugi slot (%j → +%i)',
    async (unlocks, refund) => {
      const name = databaseName();
      const state = createStarterMetaState();
      state.data = 40;
      state.unlocks.push(
        ...unlocks.filter((id) => !state.unlocks.includes(id)),
      );
      state.loadout.powers = ['push', 'grab'];
      state.savedBuilds = [
        { id: 1, name: 'Moc', loadout: structuredClone(state.loadout) },
      ];
      await rawSave(name, 'meta', {
        saveVersion: 11,
        createdAt: 100,
        updatedAt: 200,
        meta: state,
      });
      const { meta: loaded } =
        (await createIndexedDbSaveStore(name).loadMetaStrict!())!;
      expect(loaded).toEqual({
        ...state,
        data: 40 + refund,
        unlocks: state.unlocks.filter((id) => id !== 'slot:power2'),
        powerLevels: {},
      });
      const manager = new MetaManager(loaded);
      expect(manager.powerSlots).toBe(2);
      expect(manager.powerLevel('grab')).toBe(1);
      expect(manager.powerLevel('fireball')).toBe(0);
      expect(manager.state.loadout.powers).toEqual(['push', 'grab']);
    },
  );

  const progressed = (): MetaSave => {
    const state = createStarterMetaState();
    state.xp = 340;
    state.data = 170;
    state.talents = ['melPerfectParry'];
    state.unlocks.push('weapon:rifle');
    state.threat = { max: 2, selected: 1 };
    state.stats = {
      runs: 1,
      victories: 1,
      deaths: 0,
      kills: 25,
      bestVictoryS: 812.5,
    };
    state.lastRuns = [
      {
        runId: 'seed:300',
        outcome: 'victory',
        elapsedS: 812.5,
        layerReached: 8,
        threatLevel: 1,
        rewards: { xp: 340, data: 170 },
      },
    ];
    state.appliedRunIds = ['seed:300'];
    return { ...meta, meta: state };
  };

  it('round-trip MetaSave v3 w magazynie pamięciowym i IndexedDB zachowuje cały stan meta', async () => {
    for (const store of [
      createMemorySaveStore(),
      createIndexedDbSaveStore(databaseName()),
    ]) {
      expect(await store.loadMeta()).toBeNull();
      await store.saveMeta(progressed());
      expect(await store.loadMeta()).toEqual(progressed());
    }
  });

  it('odrzuca MetaSave bez pola meta albo z niespójnym stanem', async () => {
    const store = createMemorySaveStore();
    const withoutMeta: Record<string, unknown> = { ...progressed() };
    delete withoutMeta.meta;
    await expect(async () =>
      store.saveMeta(withoutMeta as unknown as MetaSave),
    ).rejects.toThrow();
    const broken = progressed();
    broken.meta.threat = { max: 1, selected: 2 };
    await expect(async () => store.saveMeta(broken)).rejects.toThrow();
  });

  it('migruje meta v2 -> v3 do stanu startowego z danych', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();
    await rawSave(name, 'meta', {
      saveVersion: 2,
      createdAt: 100,
      updatedAt: 200,
    });
    const loaded = await createIndexedDbSaveStore(name).loadMeta();
    expect(loaded).toEqual({
      saveVersion: SAVE_VERSION,
      createdAt: 100,
      updatedAt: 200,
      meta: { ...createStarterMetaState(), powerLevels: {} },
    });
    expect(loaded?.meta.unlocks).toEqual([
      'blade:plasmaBlade',
      'weapon:blaster',
      'weapon:pistol',
      'power:push',
    ]);
    expect(warning).not.toHaveBeenCalled();
  });

  it('migruje run v2 -> v3: ekwipunek z presetu, talents [] i threatLevel 0', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();
    const legacyState: Record<string, unknown> = {
      ...createSampleRunState('legacy-v2'),
    };
    for (const key of ['loadout', 'talents', 'threatLevel'])
      delete legacyState[key];
    await rawSave(name, 'run', {
      saveVersion: 2,
      seed: 'legacy-v2',
      startedAt: 300,
      run: { ...legacyState, loadoutId: 'bladeDancer' },
    });
    const loaded = await createIndexedDbSaveStore(name).loadRun();
    expect(loaded?.saveVersion).toBe(SAVE_VERSION);
    expect(loaded?.run.loadout).toEqual(loadoutDefinitions.get('bladeDancer'));
    expect(loaded?.run.talents).toEqual([]);
    expect(loaded?.run.threatLevel).toBe(0);
    expect(loaded?.run.loadoutId).toBe('bladeDancer');
    expect(warning).not.toHaveBeenCalled();
  });

  it('run v2 z nieznanym presetem jest nieczytelny (null z ostrzeżeniem), a szkielet v1 nadal daje null bez ostrzeżenia', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = databaseName();
    const legacyState: Record<string, unknown> = {
      ...createSampleRunState('x'),
    };
    delete legacyState.loadout;
    await rawSave(name, 'run', {
      saveVersion: 2,
      seed: 'x',
      startedAt: 1,
      run: { ...legacyState, loadoutId: 'missing' },
    });
    expect(await createIndexedDbSaveStore(name).loadRun()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(1);

    const v1 = databaseName();
    await rawSave(v1, 'run', { saveVersion: 1, seed: 's', startedAt: 1 });
    expect(await createIndexedDbSaveStore(v1).loadRun()).toBeNull();
    expect(warning).toHaveBeenCalledTimes(1);
  });
});

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    key: (index) => [...values.keys()][index] ?? null,
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe('settings', () => {
  it('zapisuje ustawienia i wraca do domyślnych przy błędnym JSON, brakujących lub błędnych danych', () => {
    const storage = memoryStorage();
    const defaults = loadSettings(storage);
    expect(defaults).toEqual({
      accessibility: {
        soundCaptions: false,
        captionSize: '100',
        captionBackground: 'dim',
        toggleSprint: false,
        toggleBlock: false,
      },
      autoReplay: true,
      autoResolution: true,
      smoothEdges: true,
      mouseSensitivity: 1,
      fov: 90,
      masterVolume: 1,
      sfxVolume: 1,
      musicVolume: 0.7,
      uiVolume: 0.7,
      uiScale: 1,
      reduceMotion: false,
      invertY: false,
      screenShake: 1,
      flashes: true,
      cameraTilt: true,
      missionHints: true,
      speedrunGhost: true,
      minimap: { enabled: true, size: 'medium', rotate: true },
      seenMissionHints: {},
      quality: 'medium',
      bindings: {},
      gamepad: {
        sensitivityX: 1,
        sensitivityY: 1,
        invertY: false,
        aimAssist: true,
        vibration: true,
        vibrationStrength: 1,
        bindings: {},
      },
    });
    const settings = {
      ...defaults,
      mouseSensitivity: 2,
      fov: 80,
      masterVolume: 0.5,
    };
    saveSettings(settings, storage);
    expect(loadSettings(storage)).toEqual(settings);
    storage.setItem('neoryder.settings', '{broken');
    expect(loadSettings(storage)).toEqual(defaults);
    storage.setItem('neoryder.settings', '{"masterVolume":0.3}');
    expect(loadSettings(storage)).toEqual({
      ...defaults,
      masterVolume: 0.3,
      quality: 'high',
    });
    storage.setItem('neoryder.settings', '{"fov":-1}');
    expect(loadSettings(storage)).toEqual({
      ...defaults,
      fov: 60,
      quality: 'high',
    });
  });
  it('działa przy braku/dostępie odmówionym do localStorage', () => {
    expect(loadSettings().fov).toBe(90);
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    saveSettings(loadSettings());
    expect(warning).toHaveBeenCalled();
  });
});

it('migruje implanty z v15 bez utraty kart przy kolizji rang', async () => {
  const name = databaseName();
  const state = createSampleRunState();
  delete state.implantDice;
  await rawSave(name, 'run', {
    ...run,
    saveVersion: 15,
    run: {
      ...state,
      implants: [
        'overclock',
        'overclockPlus',
        'servoTendonsApex',
        'cryoVentsRare',
        'stormSynapseEpic',
      ],
    },
  });
  const loaded = await createIndexedDbSaveStore(name).loadRun();
  expect(loaded?.saveVersion).toBe(SAVE_VERSION);
  expect(loaded?.run).toMatchObject({
    ...state,
    implants: expect.any(Array),
    implantDice: 2,
  });
  expect(new Set(loaded?.run.implants).size).toBe(5);
  expect(loaded?.run.implants).toEqual(
    expect.arrayContaining([
      'overclock',
      'servoTendons',
      'cryoVents',
      'stormSynapse',
    ]),
  );
});

it('zachowuje nierozliczony wynik i identyczną listę implantów po migracji', async () => {
  const name = databaseName();
  const state = createSampleRunState();
  delete state.implantDice;
  state.implants = ['mirrorCoilPlus', 'mirrorCoil', 'servoTendonsEpic'];
  const summary = {
    outcome: 'victory',
    seed: state.seed,
    loadoutId: state.loadoutId,
    elapsedS: state.elapsedS,
    kills: state.stats.kills,
    damage: state.stats.damage,
    roomsCleared: 7,
    elitesCleared: 2,
    threatLevel: 1,
    layerReached: 7,
    implants: state.implants,
  };
  await rawSave(name, 'run', {
    ...run,
    saveVersion: 15,
    run: state,
    ended: { runId: 'legacy', summary },
  });
  const loaded = await createIndexedDbSaveStore(name).loadRun();
  expect(loaded?.run.implants).toHaveLength(3);
  expect(loaded?.run.implants).toEqual(
    expect.arrayContaining(['mirrorCoil', 'servoTendons']),
  );
  expect(loaded?.ended).toMatchObject({
    runId: 'legacy',
    summary: { ...summary, implants: loaded?.run.implants },
  });
});
