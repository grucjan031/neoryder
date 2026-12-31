import {
  createIndexedDbSaveStore,
  savedRun,
  SAVE_VERSION,
  SaveRefusedError,
  showSaveWarning,
} from '../core/save';
import type { RunSave, SaveStore } from '../core/save';
import copy from '../data/ui/saveWarnings.pl.json';
import type { RunSavePort } from '../scenes/run';

/**
 * Zapis runu jednej karty gry. Gdy w bazie leży run zmieniony przez inną kartę, ta karta go nie
 * nadpisuje ani nie kasuje: zapis postępu jest odrzucany z komunikatem, a zakończenie runu
 * pomija zapis runu, bo nagrodę zapisuje i pilnuje meta.
 */
export function createRunSavePort(
  store: SaveStore = createIndexedDbSaveStore(),
): RunSavePort {
  /** Run ostatnio widziany w bazie przez tę kartę; undefined = jeszcze nie czytała ani nie pisała. */
  let base: string | null | undefined;
  const print = (saved: RunSave | null) => saved && JSON.stringify(saved);
  const load = async () => {
    const saved = await store.loadRun();
    base = print(saved);
    return saved;
  };
  /** Wykonuje zapis albo kasowanie. Zwraca false, gdy w bazie jest run innej karty. */
  const guarded = async (
    operation: (check: (saved: RunSave | null) => void) => Promise<void>,
  ): Promise<boolean> => {
    let foreign = false;
    try {
      await operation((saved) => {
        foreign = base !== undefined && !!saved && print(saved) !== base;
        if (foreign) throw new SaveRefusedError(copy.conflict);
      });
      return true;
    } catch (error) {
      if (foreign) return false;
      throw error;
    }
  };
  return {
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
      if (await guarded((check) => store.saveRun(data, check))) {
        base = print(savedRun(data));
        return;
      }
      if (ended) return;
      showSaveWarning(copy.conflict);
      throw new SaveRefusedError(copy.conflict);
    },
    clearRun: async () => {
      if (await guarded((check) => store.clearRun(check))) base = null;
    },
  };
}
