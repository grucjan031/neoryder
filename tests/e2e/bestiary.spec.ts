import { expect, test } from '@playwright/test';

test('bestiariusz: otwarcie z menu, stany wpisu i zamknięcie', async ({
  page,
}) => {
  await page.goto('/');
  const open = page.locator('.main-menu button[data-bestiary]');
  await open.click();
  const dialog = page.locator('dialog.bestiary');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.bestiary__progress')).toContainText('0/');
  await expect(dialog.locator('.bestiary__name')).toHaveText('???');
  await expect(dialog.locator('canvas')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(
    dialog.locator('.bestiary-tile[data-id="hunter"]'),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('bestiariusz: parametr debug otwiera album od razu', async ({ page }) => {
  await page.goto('/?bestiary=1&debug=1');
  await expect(page.locator('dialog.bestiary')).toBeVisible();
});
