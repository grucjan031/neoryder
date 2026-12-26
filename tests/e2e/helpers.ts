import { expect, type Page } from '@playwright/test';
import type { MetaState } from '../../src/core/metaTypes';

/** Limit dla warunków zależnych od symulacji: na wolnym GPU (CI, SwiftShader) gra zwalnia. */
// Na runnerze CI klatka pokoju trwa kilka sekund, a pętla robi maks. 5 kroków na klatkę
// (np. 1 s opóźnienia nagrody = co najmniej 12 klatek); lokalnie krótszy limit szybciej łapie zawieszenia.
export const SIM_TIMEOUT = process.env.CI ? 120_000 : 60_000;

/** Ładowanie pokoju z modelami .glb na SwiftShaderze może trwać ponad 30 s. */
export const LOAD_TIMEOUT = 90_000;

/**
 * Czeka, aż symulacja wykona `steps` kroków (SIM_DT = 1/60 s), zamiast czekać na czas ścienny.
 * Pętla ogranicza liczbę kroków na klatkę, więc na wolnej maszynie czas symulacji płynie wolniej.
 */
export async function waitSimSteps(page: Page, steps: number): Promise<void> {
  const start = await page.evaluate(() => window.__neoryder?.tick() ?? 0);
  await page.waitForFunction(
    (target) => (window.__neoryder?.tick() ?? 0) >= target,
    start + steps,
    { timeout: SIM_TIMEOUT },
  );
}

/**
 * Odbiera nagrodę po runie, jeśli nakładka wyboru kart jest widoczna (karta 1 + Enter);
 * bez nakładki nic nie robi. Wołać przed kliknięciem przycisków podsumowania runu.
 */
export async function claimRunReward(page: Page): Promise<void> {
  const choice = page.locator('.reward-choice');
  // Nakładka pojawia się razem z nagrodami meta; krótkie oczekiwanie łapie jej opóźnienie.
  const shown = await choice
    .waitFor({ state: 'visible', timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await choice.waitFor({ state: 'detached', timeout: 15_000 });
  // Karta z fragmentem naszywki od razu otwiera Klaser nad podsumowaniem.
  const klaser = page.getByTestId('klaser');
  await expect(async () => {
    if (await klaser.isVisible()) await page.keyboard.press('Escape');
    await expect(klaser).toBeHidden({ timeout: 500 });
  }).toPass({ timeout: 60_000 });
}

/**
 * Meta-postęp zapisany już w IndexedDB. Gra zapisuje w tle, a przeładowanie w trakcie transakcji ją
 * przerywa, więc przed `reload()` czekaj, aż zapis pokaże oczekiwaną wartość.
 */
export function savedMeta(page: Page): Promise<MetaState | undefined> {
  return page.evaluate(
    () =>
      new Promise<MetaState | undefined>((resolve, reject) => {
        const request = indexedDB.open('neoryder');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const get = db
            .transaction('saves', 'readonly')
            .objectStore('saves')
            .get('meta');
          get.onerror = () => reject(get.error);
          get.onsuccess = () => {
            db.close();
            resolve(get.result?.meta);
          };
        };
      }),
  );
}
