import { createIndexedDbSaveStore } from '../core/save';
import type { MetaState } from '../core/metaTypes';

let pending: Promise<MetaState | undefined> | undefined;
/** Wspólny odczyt dla modeli ładowanych równocześnie. Następna scena pobiera aktualny wybór. */
export function readCosmeticSelection(): Promise<MetaState | undefined> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(undefined);
  return (pending ??= createIndexedDbSaveStore()
    .loadMeta()
    .then((save) => save?.meta)
    .catch(() => undefined)
    .finally(() => {
      pending = undefined;
    }));
}
