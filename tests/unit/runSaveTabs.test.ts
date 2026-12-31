import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import {
  createIndexedDbSaveStore,
  createMemorySaveStore,
  SaveRefusedError,
  type SaveStore,
} from '../../src/core/save';
import { createRunSavePort } from '../../src/ui/runSave';
import { RunManager } from '../../src/world/run';

const stores: [string, () => SaveStore][] = [
  ['pamięć', createMemorySaveStore],
  ['IndexedDB', createIndexedDbSaveStore],
];

function start(seed: string, startedAtMs: number) {
  const manager = new RunManager(new EventBus(), {
    now: () => startedAtMs,
    generateMap: () => ({
      sectorId: 'kurogane',
      layers: [[{ id: 'n0', layer: 1, index: 0, type: 'combat', next: [] }]],
    }),
  });
  manager.newRun(seed, 'classic');
  return manager;
}
const run = (seed: string, startedAtMs: number) =>
  start(seed, startedAtMs).serialize();
const summary = (seed: string, startedAtMs: number) =>
  start(seed, startedAtMs).finish('death');

describe.each(stores)('run w dwóch kartach (%s)', (_name, create) => {
  let store: SaveStore;
  beforeEach(async () => {
    store = create();
    await store.clearRun();
    vi.restoreAllMocks();
  });

  it('jedna karta zapisuje, czyta i kasuje bez przeszkód', async () => {
    const port = createRunSavePort(store);
    const first = run('a', 1);
    await port.saveRun(first);
    await port.saveRun({ ...first, credits: 5 });
    await port.saveRun({ ...first, credits: 9 });
    expect((await port.loadRun())!.credits).toBe(9);
    await port.saveRun({ ...first, credits: 11 });
    await port.clearRun();
    expect(await port.loadRun()).toBeNull();
    await port.saveRun(run('b', 2));
    expect((await port.loadRun())!.seed).toBe('b');
  });

  it('karta ze starym runem nie nadpisuje ani nie kasuje runu z drugiej karty', async () => {
    const a = createRunSavePort(store);
    const b = createRunSavePort(store);
    const first = run('a', 1);
    await a.saveRun(first);
    await b.loadRun();
    await b.saveRun(run('b', 2));
    await expect(a.saveRun({ ...first, credits: 5 })).rejects.toBeInstanceOf(
      SaveRefusedError,
    );
    await a.clearRun();
    expect((await store.loadRun())!.run.seed).toBe('b');
    // Druga karta gra dalej, a pierwsza po odczycie (odświeżeniu) znów może pisać.
    await b.saveRun({ ...run('b', 2), credits: 7 });
    const seen = (await a.loadRun())!;
    expect(seen.credits).toBe(7);
    await a.saveRun(seen);
  });

  it('zakończenie runu w odrzuconej karcie nie blokuje nagrody i nie rusza cudzego zapisu', async () => {
    const a = createRunSavePort(store);
    const b = createRunSavePort(store);
    const first = run('a', 1);
    await a.saveRun(first);
    await b.loadRun();
    await b.saveRun(run('b', 2));
    await expect(
      a.saveRun(first, { runId: 'a:1', summary: summary('a', 1) }),
    ).resolves.toBeUndefined();
    await a.clearRun();
    expect((await store.loadRun())!.run.seed).toBe('b');
    expect(await b.loadEnded!()).toBeNull();
  });

  it('ten sam run wznowiony w dwóch kartach: liczy się pierwszy zapis', async () => {
    const first = run('a', 1);
    await createRunSavePort(store).saveRun(first);
    const a = createRunSavePort(store);
    const b = createRunSavePort(store);
    const [inA, inB] = [(await a.loadRun())!, (await b.loadRun())!];
    await a.saveRun({ ...inA, credits: 20 });
    await expect(b.saveRun({ ...inB, credits: 1 })).rejects.toBeInstanceOf(
      SaveRefusedError,
    );
    expect((await store.loadRun())!.run.credits).toBe(20);
  });

  it('run rozliczony i skasowany w jednej karcie nie wraca z drugiej', async () => {
    const first = run('a', 1);
    await createRunSavePort(store).saveRun(first);
    const a = createRunSavePort(store);
    const b = createRunSavePort(store);
    await a.loadRun();
    const inB = (await b.loadRun())!;
    await a.clearRun();
    await expect(b.saveRun(inB)).rejects.toBeInstanceOf(SaveRefusedError);
    expect(await store.loadRun()).toBeNull();
  });

  it('run i jego zakończenie pochodzą z jednego odczytu', async () => {
    const port = createRunSavePort(store);
    await port.saveRun(run('a', 1), { runId: 'a:1', summary: summary('a', 1) });
    const read = vi.spyOn(store, 'loadRun');
    expect(await port.loadSaved!()).toMatchObject({
      run: { seed: 'a' },
      ended: { runId: 'a:1' },
    });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('błąd bazy to nadal błąd, a nie konflikt', async () => {
    const port = createRunSavePort(store);
    vi.spyOn(store, 'saveRun').mockRejectedValue(new Error('brak miejsca'));
    await expect(port.saveRun(run('a', 1))).rejects.toThrow('brak miejsca');
  });
});
