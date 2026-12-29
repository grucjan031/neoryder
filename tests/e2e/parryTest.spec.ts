import { test, expect } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

test('parry-test: wieżyczka strzela wolnymi pociskami, trafienie rani gracza', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?scene=parry-test&debug=1&fx=lite&seed=parry-e2e');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('parry-test');
  // Sprawdzaj każdą klatkę. Rosnący odstęp expect.poll może omijać cały lot pocisku.
  await page.waitForFunction(
    () => Number(window.__neoryder?.query('projectiles')) > 0,
    null,
    { polling: 'raf', timeout: SIM_TIMEOUT },
  );
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('playerHp')), {
      timeout: SIM_TIMEOUT,
    })
    .toBeLessThan(100);
  expect(errors).toEqual([]);
});
