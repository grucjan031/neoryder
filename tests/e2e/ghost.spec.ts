import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder?.command(k), line);
const URL = '/?scene=mission&mission=m01-maszty&speedrun=1&debug=1&fx=lite';

async function launch(page: Page) {
  await page.goto(URL);
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
}

test('Na czas: duch z trasy i duch z rekordu po ponownym starcie', async ({
  page,
}) => {
  test.setTimeout(240000);
  await launch(page);
  expect(await query(page, 'ghost')).toMatchObject({ best: null });
  await command(page, 'speedrun finish');
  await expect
    .poll(() => query(page, 'screen'), { timeout: SIM_TIMEOUT })
    .toBe('summary');
  await launch(page);
  expect(await query(page, 'ghost')).toMatchObject({ track: true });
  await command(page, 'ghost fake 3');
  await expect
    .poll(() => query(page, 'ghost'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ visible: true });
});
