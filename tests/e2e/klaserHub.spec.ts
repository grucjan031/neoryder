import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

const shots = process.env.KLASER_SHOTS;

const query = (page: Page, name: string) =>
  page.evaluate((key) => window.__neoryder?.query(key), name);
const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);

test('Klaser: księga na stole w kryjówce — podpowiedź, E otwiera, Esc zamyka i wraca sterowanie', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?scene=hub&debug=1&fx=lite&seed=klaser-hub');
  await page.addStyleTag({
    content: '.lil-gui, .stats { display: none !important; }',
  });
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  await waitSimSteps(page, 5);

  // Podejście do stołu przy łuku sali baru, wzrok w stronę księgi.
  await command(page, 'hub tp -5.5 19.2 0 -14');
  await waitSimSteps(page, 5);
  await expect
    .poll(
      async () => (await query(page, 'hubTarget')) as { id: string } | null,
      {
        timeout: SIM_TIMEOUT,
      },
    )
    .toMatchObject({ kind: 'prop', id: 'klaser_table' });
  const prompt = page.locator('.hub-prompt');
  await expect(prompt).toBeVisible();
  await expect(prompt.locator('kbd')).toHaveText('E');
  await expect(prompt).toContainText(/klaser legend/i);
  if (shots)
    await page.screenshot({ path: `${shots}/klaser-stol-podpowiedz.png` });

  await page.keyboard.press('KeyE');
  const dialog = page.locator('dialog.klaser[open]');
  await expect(dialog).toBeVisible();
  await expect(prompt).toBeHidden();
  if (shots)
    await page.screenshot({ path: `${shots}/klaser-stol-otwarty.png` });

  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.klaser')).toHaveCount(0);
  // Sterowanie wraca: podpowiedź znów jest widoczna, a E otwiera księgę ponownie.
  await expect(prompt).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(page.locator('dialog.klaser[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.klaser')).toHaveCount(0);
  expect(errors).toEqual([]);
});
