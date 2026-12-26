import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import texts from '../../src/data/hub/favors.pl.json' with { type: 'json' };
import hideout from '../../src/data/hub/hideout.json' with { type: 'json' };
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

const EYE_M = 1.65;
const command = (page: Page, line: string) =>
  page.evaluate((l) => window.__neoryder?.command(l), line);
const openHub = async (page: Page) => {
  await page.goto('/?scene=hub&debug=1&fx=lite&seed=hub-favors');
  await page.waitForFunction(
    () => window.__neoryder?.query?.('hubFavors'),
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await waitSimSteps(page, 5);
};
const lookAt = async (
  page: Page,
  to: { x: number; y: number; z: number },
  x: number,
  z: number,
) => {
  const deg = (rad: number) => ((rad * 180) / Math.PI).toFixed(1);
  const yaw = deg(Math.atan2(x - to.x, z - to.z));
  const pitch = deg(Math.atan2(to.y - EYE_M, Math.hypot(to.x - x, to.z - z)));
  await command(page, `hub tp ${x} ${z} ${yaw} ${pitch} 0`);
  await waitSimSteps(page, 3);
};
/** Rozmawia, aż padnie `text` (pierwsze kwestie bywają powitaniem). */
const talkUntil = async (page: Page, npc: string, text: string) => {
  for (let i = 0; i < 12; i++)
    if (String(await command(page, `hub talk ${npc}`)).includes(text)) return;
  throw new Error(`${npc} nie mówi: ${text}`);
};
/** Kroki sprawy zapisane już w IndexedDB: przeładowanie strony w trakcie transakcji ją przerywa. */
const savedSteps = (page: Page, id: string) =>
  page.evaluate(
    (id) =>
      new Promise<number>((resolve, reject) => {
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
            resolve(get.result?.meta.hubFavors?.[id] ?? 0);
          };
        };
      }),
    id,
  );

test('sprawa zęba: rozmowa, przedmiot, rozmowa, ślad po przeładowaniu', async ({
  page,
}) => {
  const favor = texts.favors.find(({ id }) => id === 'zab')!;
  const [ask, find, thank] = favor.steps;
  await openHub(page);
  await talkUntil(page, 'stas', ask!.lines.at(-1)!);
  await expect(page.locator('.hub-favor')).toContainText(ask!.note!);

  const spot = hideout.favors.spots.find(({ id }) => id === 'zab')!;
  await lookAt(page, spot.focus.position, 17.4, 8.2);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.hub-chatter')).toContainText(find!.lines[0]!);
  await expect(page.locator('.hub-favor')).toContainText(find!.note!);

  await lookAt(page, spot.focus.position, 17.4, 9.4);
  await page.keyboard.press('KeyM');
  await expect(page.locator('.hub-map__favors')).toContainText(find!.note!);
  await expect(page.locator('.hub-map__favor-marks path')).toHaveCount(1);
  await page.keyboard.press('KeyM');

  await talkUntil(page, 'stas', thank!.lines.at(-1)!);
  await expect(page.locator('.hub-favor')).toHaveClass(/is-done/);
  await expect.poll(() => savedSteps(page, favor.id)).toBe(favor.steps.length);

  await openHub(page);
  expect(
    await page.evaluate(() => window.__neoryder?.query('hubFavors')),
  ).toMatchObject({ finished: [favor.title] });
  const trace = hideout.favors.traces.find((t) => t.favor === 'zab')!;
  await lookAt(page, trace.focus!.position, 11.6, 9);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.hub-chatter')).toContainText(
    favor.trace.lines[0]!,
  );
});
