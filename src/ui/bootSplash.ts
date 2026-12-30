import { createIndexedDbSaveStore } from '../core/save';
import type { SaveStore } from '../core/save';
import { tuning } from '../core/tuning';
import { loadMetaManager } from '../progression/metaSave';
import { getLiteFx } from '../render/fxMode';
import {
  pickSplash,
  splashPosition,
  splashUrl,
  unlockedSplashAct,
} from './splash';
import type { SplashAct } from './splash';
import { createLoadingTip } from './loadingTipView';
import { motionReduced } from './theme/applySettings';

export interface BootSplash {
  /** Zdejmuje nakładkę startową (krótkie wygaszenie); wielokrotne wołanie jest bezpieczne. */
  dismiss(): void;
  /** Postęp ładowania 0..1 (etapy startu sceny); bez wywołania pasek jest nieokreślony. */
  setProgress(value: number): void;
}

const FADE_MS = 320;

/**
 * Akt splasharów z meta-zapisu tym samym odczytem co menu i run (`loadMetaManager`). Zapis jest
 * w IndexedDB (tylko asynchronicznie), więc nakładka nie czeka na niego ze startem: brak, błąd
 * albo przekroczenie `tuning.ui.splashMetaTimeoutMs` daje 0 zwycięstw, czyli akt 1.
 */
export function readSplashAct(
  store?: SaveStore,
  timeoutMs: number = tuning.ui.splashMetaTimeoutMs,
): Promise<SplashAct> {
  const read = (async (): Promise<SplashAct> => {
    const meta = await loadMetaManager(store ?? createIndexedDbSaveStore());
    return unlockedSplashAct(
      meta.state.campaign.completed.length
        ? meta.state.campaign.completed
        : meta.state.stats.victories,
    );
  })().catch((): SplashAct => 1);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(1), timeoutMs);
    void read.then((act) => {
      clearTimeout(timer);
      resolve(act);
    });
  });
}

/**
 * Nakładka startowa z `index.html` (`#boot-splash`) pokazuje się, zanim ruszy JS. Tu dokładamy
 * losowy splashart z odblokowanych aktów; w `fx=lite` zostaje samo tło.
 * Do `dismiss()` nakładka przechwytuje zdarzenia, a `#app` jest `inert`; po zdjęciu nic nie blokuje.
 */
export function showBootSplash(
  params: URLSearchParams,
  sceneId: string | null,
  maxAct: SplashAct | Promise<SplashAct> = 1,
): BootSplash {
  const root = document.getElementById('boot-splash');
  if (!root) return { dismiss() {}, setProgress() {} };
  // Nieprzezroczysta nakładka przechwytuje myszy, a ukryty interfejs nie łapie fokusu ani Tab.
  const app = document.getElementById('app');
  if (app) app.inert = true;
  const lite = getLiteFx();
  const bar = root.querySelector<HTMLElement>('.boot-splash__progress');
  let tip: ReturnType<typeof createLoadingTip> | undefined;
  let done = false;
  const key = `${sceneId ?? 'menu'}:${params.get('seed') ?? ''}`;
  const mountArt = (act: SplashAct): void => {
    if (done) return;
    try {
      const entry = pickSplash(act);
      if (!entry) throw new Error('Brak splasharów.');
      const image = document.createElement('img');
      image.className = 'boot-splash__img';
      image.alt = '';
      image.decoding = 'async';
      image.setAttribute('aria-hidden', 'true');
      image.addEventListener('load', () => image.classList.add('is-loaded'));
      image.addEventListener('error', () => {
        image.remove();
        copy.remove();
        tip?.dispose();
        root.classList.remove('boot-splash--art');
      });
      image.style.objectPosition = splashPosition(entry);
      image.src = splashUrl(entry);
      const caption = document.createElement('span');
      caption.className = 'boot-splash__caption';
      caption.setAttribute('aria-hidden', 'true');
      caption.textContent = entry.title;
      const copy = document.createElement('div');
      copy.className = 'loading-copy';
      copy.setAttribute('aria-hidden', 'true');
      tip = createLoadingTip(key);
      copy.append(caption, tip.root);
      root.classList.add('boot-splash--art');
      root.prepend(image);
      root.append(copy);
    } catch (error) {
      console.warn('Nie można wybrać splashartu.', error);
    }
  };
  if (!lite) {
    if (typeof maxAct === 'number') mountArt(maxAct);
    else void maxAct.then(mountArt, () => mountArt(1));
  }
  return {
    setProgress(value) {
      if (done || !bar) return;
      const clamped = Math.min(1, Math.max(0, value));
      bar.classList.remove('is-indeterminate');
      bar.style.setProperty('--boot-progress', String(clamped));
      bar.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
    },
    dismiss() {
      if (done) return;
      done = true;
      bar?.style.setProperty('--boot-progress', '1');
      tip?.dispose();
      if (app) app.inert = false;
      const instant = lite || motionReduced();
      if (instant) {
        root.remove();
        return;
      }
      root.classList.add('boot-splash--out');
      window.setTimeout(() => root.remove(), FADE_MS + 60);
    },
  };
}
