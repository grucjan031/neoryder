import { test, expect } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

test('arena: gunner switches weapon slots and swaps blade/gun with R', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(
    '/?scene=arena&debug=1&fx=lite&seed=loadout-e2e&loadout=gunner',
  );
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('arena');
  const weapon = page.locator('.hud__weapon-name');
  await expect(weapon).toHaveText('Karabin');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('loadout')))
    .toBe('gunner');
  await page.evaluate(() => window.__neoryder?.command('god'));
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  // Sloty: 1 — ostrze, 2 — broń główna, 3 — druga broń (preset ma dwie główne).
  await page.keyboard.press('Digit3');
  await expect(weapon).toHaveText('Rozpraszacz', { timeout: SIM_TIMEOUT });
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('weapon')), {
      timeout: SIM_TIMEOUT,
    })
    .toBe('scatter');
  await page.keyboard.press('Digit2');
  await expect(weapon).toHaveText('Karabin', { timeout: SIM_TIMEOUT });
  const weaponBlock = page.locator('.hud__weapon');
  await expect(weaponBlock).not.toHaveClass(/hud__weapon--inactive/);
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('heldItem')))
    .toMatchObject({ held: 'gun', swapping: false });
  await page.keyboard.press('KeyR');
  await expect(weaponBlock).toHaveClass(/hud__weapon--inactive/, {
    timeout: SIM_TIMEOUT,
  });
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('heldItem')))
    .toMatchObject({ held: 'blade', swapping: false });
  await page.keyboard.press('KeyR');
  await expect(weaponBlock).not.toHaveClass(/hud__weapon--inactive/, {
    timeout: SIM_TIMEOUT,
  });
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('heldItem')))
    .toMatchObject({ held: 'gun', swapping: false });
  expect(errors).toEqual([]);
});
