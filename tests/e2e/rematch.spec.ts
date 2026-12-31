import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT } from './helpers';

const command = (page: Page, line: string) =>
  page.evaluate((s) => window.__neoryder?.command(s), line);
const view = (page: Page) =>
  page.evaluate(
    () =>
      window.__neoryder?.query('rematch') as
        { phase: string; index: number; bosses: number } | undefined,
  );
const phase = (page: Page) =>
  expect.poll(async () => (await view(page))?.phase, {
    timeout: LOAD_TIMEOUT,
  });

test('tablica blokuje rewanże bez pierwszego zwycięstwa', async ({ page }) => {
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('meta')), {
      timeout: LOAD_TIMEOUT,
    })
    .toBeTruthy();
  await command(page, 'hub open missions');
  const card = page.locator('[data-mode=rematch]');
  await expect(card).toBeDisabled();
  await expect(card).toContainText('Pierwsze zwycięstwo');
});

test('sześć walk, wybór implantu i podsumowanie', async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto('/?scene=rematch&tier=2&debug=1&fx=lite&loadout=classic');
  await phase(page).toBe('fight');
  await command(page, 'god');
  for (let index = 0; index < 6; index++) {
    await phase(page).toBe('fight');
    await expect(page.locator('.rematch-hud__counter')).toHaveText(
      `Rewanż ${index + 1}/6`,
    );
    await expect
      .poll(
        async () => {
          await command(page, 'kill all');
          return (await view(page))?.bosses;
        },
        { timeout: LOAD_TIMEOUT },
      )
      .toBe(index + 1);
    if (index === 5) break;
    await phase(page).toBe('choice');
    await page.locator('.endless-screen .run-screen__card').first().click();
  }
  // Komendy robią z próby trening; nagrodę i rekord sprawdza tests/unit/rematch.test.ts.
  const summary = page.locator('[data-rematch-summary=practice]');
  await expect(summary).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect(summary).toContainText('Pokonani bossowie: 6/6');
  await expect(summary).toContainText('Próba treningowa');
  await expect(summary).not.toContainText('NOX');
});
