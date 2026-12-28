import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT } from './helpers';
test('zmiana cechy resetuje próbę', async ({ page }) => {
  await page.addInitScript(() =>
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    }),
  );
  await page.goto('/?scene=trait-test&trait=warded&debug=1');
  const read = () => page.evaluate(() => window.__neoryder?.query('traits'));
  await expect
    .poll(read, { timeout: LOAD_TIMEOUT })
    .toMatchObject([{ trait: 'warded' }]);
  await page.evaluate(() => window.__neoryder?.command('trait commander'));
  await expect.poll(read).toMatchObject([{ trait: 'commander' }]);
});
