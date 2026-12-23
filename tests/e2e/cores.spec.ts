import { expect, test, type Page } from '@playwright/test';
import chain from '../../src/data/powers/chain.json' with { type: 'json' };
import echo from '../../src/data/cores/echo.json' with { type: 'json' };
import overload from '../../src/data/statuses/overload.json' with { type: 'json' };
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

async function open(page: Page, scene: string) {
  await page.goto('/?scene=' + scene + '&debug=1&fx=lite&seed=cores');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe(scene);
}
const command = (page: Page, value: string) =>
  page.evaluate((line) => window.__neoryder?.command(line), value);
const hp = (page: Page) =>
  page.evaluate(() => (window.__neoryder?.query('dummyHp') as number[])[1]);
async function press(page: Page, key: string) {
  await page.keyboard.down(key);
  await waitSimSteps(page, 2);
  await page.keyboard.up(key);
}

test('Fala cięcia trafia manekin oddalony o sześć metrów', async ({ page }) => {
  await open(page, 'melee-test');
  expect(await command(page, 'tp 0 1')).toBe('Przeniesiono gracza.');
  await page.getByLabel('Scena NEORYDER').click();
  expect(await command(page, 'core blade slashWave')).toContain('slashWave');
  await waitSimSteps(page, 30);
  await page.mouse.down();
  await waitSimSteps(page, 55);
  expect(await hp(page)).toBe(100);
  await page.mouse.up();
  await expect.poll(() => hp(page), { timeout: SIM_TIMEOUT }).toBeLessThan(100);
});

test('Echo powtarza trafienie trzeciej mocy z połową obrażeń', async ({
  page,
}) => {
  await open(page, 'push-test');
  expect(await command(page, 'tp 0 -12')).toBe('Przeniesiono gracza.');
  await page.getByLabel('Scena NEORYDER').click();
  await command(page, 'power 2 chain');
  expect(await command(page, 'core power echo')).toContain('echo');
  for (let cast = 0; cast < 2; cast++) {
    await press(page, 'f');
    await waitSimSteps(page, 45);
  }
  await command(page, 'tp 0 -3');
  await press(page, 'e');
  await waitSimSteps(page, 40);
  // Pierwsze trafienie nakłada jeden stos Przeciążenia przed powtórzeniem.
  const repeatedDamage =
    chain.damage * echo.strength * (1 + overload.damageTakenPerStack);
  expect(await hp(page)).toBe(100 - chain.damage - repeatedDamage);
});

test('Zakup i założenie rdzenia w warsztacie przechodzi na strzelnicę', async ({
  page,
}) => {
  await open(page, 'hub');
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await command(page, 'meta data 240');
  await command(page, 'meta data 150');
  await command(page, 'hub open workshop');
  await page.locator('[data-action="tab"][data-tab="unlocks"]').click();
  for (const id of ['slashWave', 'homingMirror'])
    await expect(page.locator(`[data-unlock="core:${id}"]`)).toHaveCount(0);
  await page.locator('[data-key="buy:core:echo"]').click();
  await page.locator('dialog.ui-modal .ui-button--primary').click();
  // Warsztat odrzuca kolejną zmianę, dopóki trwa zapis poprzedniej.
  await expect(page.getByText('Kupiono: Echo.')).toBeVisible();
  await page.locator('[data-action="tab"][data-tab="equipment"]').click();
  await expect(
    page.getByText('Ostrze podstawowe nie przyjmuje ulepszeń'),
  ).toBeVisible();
  const power = page.locator('button[data-core-path="power"]');
  await power.click();
  await page.locator('.ui-select__option[data-value="echo"]').click();
  await expect(power).toContainText('Echo');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('savePending')))
    .toBe(false);
  await open(page, 'range');
  expect(await page.evaluate(() => window.__neoryder?.query('cores'))).toEqual({
    power: 'echo',
  });
});
