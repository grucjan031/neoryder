import {
  createIndexedDbSaveStore,
  savedRun,
  SAVE_VERSION,
  SaveRefusedError,
  showSaveWarning,
} from '../core/save';
import type { RunSave, SaveStore } from '../core/save';
import { SaveGuard } from '../core/saveGuard';
import copy from '../data/ui/saveWarnings.pl.json';
import type { RunSavePort } from '../scenes/run';

/**
 * Zapis runu jednej karty gry (`SaveGuard`). Gdy run w bazie zmieniła inna karta, zapis postępu
 * jest odrzucany z komunikatem, a zakończenie runu pomija zapis runu, bo nagrodę zapisuje
 * i pilnuje meta.
 */
export function createRunSavePort(
  store: SaveStore = createIndexedDbSaveStore(),
): RunSavePort {
  const guard = new SaveGuard<RunSave>();
  const load = async () => {
    const saved = await store.loadRun();
    guard.seen(saved);
    return saved;
  };
  return {
    loadSaved: load,
    loadRun: async () => (await load())?.run ?? null,
    loadEnded: async () => (await load())?.ended ?? null,
    saveRun: async (run, ended) => {
      const data: RunSave = {
        saveVersion: SAVE_VERSION,
        seed: run.seed,
        startedAt: run.startedAtMs,
        run,
        ...(ended ? { ended } : {}),
      };
      const own = await guard.write(savedRun(data), (check) =>
        store.saveRun(data, check),
      );
      if (own || ended) return;
      showSaveWarning(copy.conflict);
      throw new SaveRefusedError(copy.conflict);
    },
    clearRun: async () => {
      await guard.write(null, (check) => store.clearRun(check));
    },
  };
}
