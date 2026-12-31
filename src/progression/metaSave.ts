import type { EventBus } from '../core/events';
import copy from '../data/ui/saveWarnings.pl.json';
import { SAVE_VERSION, SaveRefusedError, showSaveWarning } from '../core/save';
import type { MetaSave, SaveStore } from '../core/save';
import { MetaManager } from './meta';
import type { MetaRules } from './meta';
import { createStarterMetaState } from './progressionSchema';

/**
 * `updatedAt` zapisu, na którym opiera się stan w tej karcie (null = zapisu nie było albo był
 * nieczytelny). Inny znacznik w bazie oznacza, że zapisała go inna karta, a stan tutaj jest stary.
 */
const bases = new WeakMap<SaveStore, number | null>();
const unreadable = new WeakSet<SaveStore>();

/** Ostatni odczyt rzucił błąd: stan w karcie to tylko stan startowy, profil gracza leży w bazie nietknięty. */
export const isMetaUnreadable = (store: SaveStore): boolean =>
  unreadable.has(store);

/** Znacznik zawsze rośnie, także przy cofniętym zegarze i dwóch zapisach w jednej milisekundzie. */
export const nextStamp = (now: number, saved: MetaSave | null): number =>
  saved ? Math.max(now, saved.updatedAt + 1) : now;

/**
 * Wczytuje `MetaManager` z zapisu. Brak zapisu daje stan startowy z danych. Zapis nieczytelny
 * (uszkodzony, nowszej wersji, błąd bazy) też daje stan startowy z ostrzeżeniem w konsoli, ale
 * niczego nie nadpisuje: `saveMetaManager` odmówi zapisu, jeśli w bazie jest jednak czytelny stan.
 */
export async function loadMetaManager(
  store: SaveStore,
  bus?: EventBus,
  rules?: MetaRules,
): Promise<MetaManager> {
  try {
    bases.set(store, null);
    unreadable.delete(store);
    const save = await store.loadMeta();
    if (save) {
      const manager = MetaManager.restore(save.meta, bus, rules);
      bases.set(store, save.updatedAt);
      return manager;
    }
    // Zapis nowszej wersji albo nie do odzyskania też daje null (komunikat pokazał już odczyt).
    // Ścisły odczyt odróżnia go od braku zapisu.
    await store.loadMetaStrict?.().catch(() => unreadable.add(store));
  } catch (error) {
    unreadable.add(store);
    showSaveWarning(copy.unreadable);
    console.warn('Nie można wczytać meta-progresu; stan startowy.', error);
  }
  return new MetaManager(
    createStarterMetaState(rules?.progression.starter),
    bus,
    rules,
  );
}

/**
 * Jak `loadMetaManager`, ale do rozliczania nagród: brak zapisu daje stan startowy (wolno go
 * zapisać), a zapis nieczytelny albo błąd bazy rzuca, żeby nie nadpisać meta gracza.
 */
export async function loadMetaManagerStrict(
  store: SaveStore,
  bus?: EventBus,
  rules?: MetaRules,
): Promise<MetaManager> {
  const save = store.loadMetaStrict
    ? await store.loadMetaStrict()
    : await store.loadMeta();
  bases.set(store, save?.updatedAt ?? null);
  if (save) return MetaManager.restore(save.meta, bus, rules);
  return new MetaManager(
    createStarterMetaState(rules?.progression.starter),
    bus,
    rules,
  );
}

const queues = new WeakMap<SaveStore, Promise<void>>();

/** Rozliczenie na ostatnim zatwierdzonym zapisie. W IndexedDB zmiany z kart gry są serializowane. */
export async function updateMetaManager(
  store: SaveStore,
  change: (manager: MetaManager) => boolean,
): Promise<MetaManager> {
  let result!: MetaManager;
  let base: number | null = null;
  const apply = (saved: MetaSave | null): MetaSave | null => {
    result = saved
      ? MetaManager.restore(saved.meta)
      : new MetaManager(createStarterMetaState());
    base = saved?.updatedAt ?? null;
    if (!change(result)) return null;
    const now = Date.now();
    base = nextStamp(now, saved);
    return {
      saveVersion: SAVE_VERSION,
      createdAt: saved?.createdAt ?? now,
      updatedAt: base,
      meta: result.serialize(),
    };
  };
  const previous = queues.get(store) ?? Promise.resolve();
  const write = previous.then(async () => {
    if (store.updateMeta) await store.updateMeta(apply);
    else {
      const next = apply(await (store.loadMetaStrict?.() ?? store.loadMeta()));
      if (next !== null) await store.saveMeta(next);
    }
    bases.set(store, base);
  });
  queues.set(
    store,
    write.catch(() => undefined),
  );
  await write;
  return result;
}

/**
 * Zapisuje bieżący stan `MetaManager` w bieżącej `SAVE_VERSION` (zachowuje `createdAt` istniejącego
 * zapisu, ustawia `updatedAt`). Migawka stanu powstaje w chwili wywołania, a zapisy do jednego
 * `SaveStore` idą po kolei, więc starszy stan nie nadpisze nowszego. Gdy postęp zapisała w
 * międzyczasie inna karta, zapis jest odrzucany z komunikatem. Błąd zapisu odrzuca obietnicę.
 */
export function saveMetaManager(
  store: SaveStore,
  manager: MetaManager,
  now: () => number = Date.now,
): Promise<void> {
  const meta = manager.serialize();
  const previous = queues.get(store) ?? Promise.resolve();
  const write = previous.then(async () => {
    const existing = await store.loadMeta().catch(() => null);
    const stamp = nextStamp(now(), existing);
    const base = bases.get(store);
    await store.saveMeta(
      {
        saveVersion: SAVE_VERSION,
        createdAt: existing?.createdAt ?? stamp,
        updatedAt: stamp,
        meta,
      },
      (saved) => {
        if (base === undefined || (saved?.updatedAt ?? null) === base) return;
        showSaveWarning(copy.conflict);
        throw new SaveRefusedError(copy.conflict);
      },
    );
    bases.set(store, stamp);
  });
  queues.set(
    store,
    write.catch(() => undefined),
  );
  return write;
}

/**
 * Odbiera kartę nagrody i zapisuje. `manager` zmienia się dopiero po udanym zapisie kopii, więc po
 * błędzie wybór dalej czeka i można wskazać inną kartę.
 */
export async function claimRewardAndSave(
  store: SaveStore,
  manager: MetaManager,
  runId: string,
  cardId: string,
): Promise<void> {
  const draft = MetaManager.restore(manager.serialize());
  draft.claimRunRewardCard(runId, cardId);
  await saveMetaManager(store, draft);
  manager.claimRunRewardCard(runId, cardId);
}
