import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';
const command = (page: Page, line: string) =>
  page.evaluate((s) => window.__neoryder?.command(s), line);
const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key);
async function openBoard(page: Page) {
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await command(page, 'hub open missions');
}
async function complete(page: Page, id: string) {
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  expect(await command(page, 'campaign complete ' + id)).toBe(
    'Zapis kampanii zlecony.',
  );
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await openBoard(page);
}
test('Na czas prowadzi z ukończonej M01 do wyniku i rekordu na tablicy', async ({
  page,
}) => {
  await page.addInitScript(() => {
    let active = -1;
    window.addEventListener('test-pad-button', (event) => {
      active = (event as CustomEvent<number>).detail;
    });
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => {
        const pressed = active;
        active = -1;
        return [
          {
            id: 'Xbox Test',
            index: 0,
            connected: true,
            mapping: 'standard',
            axes: [0, 0, 0, 0],
            timestamp: 0,
            buttons: Array.from({ length: 17 }, (_, index) => ({
              pressed: index === pressed,
              value: Number(index === pressed),
              touched: index === pressed,
            })),
          },
        ];
      },
    });
  });
  const pad = (button: number) =>
    page.evaluate((detail) => {
      window.dispatchEvent(new CustomEvent('test-pad-button', { detail }));
    }, button);
  await complete(page, 'm01-maszty');
  const mission = page.locator('[data-mission="m01-maszty"]');
  const tile = page.locator('.mission-card[data-selection="m01-maszty"]');
  await expect(page.locator('.mission-card')).toHaveAttribute(
    'data-selection',
    'm02-punkt-kontrolny',
  );
  await pad(4);
  await expect(mission).toHaveAttribute('aria-pressed', 'true');
  const race = tile.getByRole('button', { name: 'Na czas · Maszty' });
  await expect(race).toBeVisible();
  await tile.locator('input[type=text]').focus();
  await pad(15);
  await expect(race).toBeFocused();
  await pad(0);
  const clock = page.locator('.mission-goals [data-speedrun-clock]');
  await expect(clock).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect(clock).toContainText(/Do złota 1:\d\d/);
  await waitSimSteps(page, 125);
  await expect(page.locator('.mission-hint')).toHaveCount(0);
  await command(page, 'speedrun finish');
  const summary = page.locator('[data-speedrun-summary]');
  await expect(
    summary.getByRole('heading', { name: 'Na czas: Maszty' }),
  ).toBeVisible();
  await expect(summary.locator('.race-summary__time')).toHaveText(
    /^\d+:\d\d\.\d$/,
  );
  await expect(summary.locator('[data-medal="gold"]')).toHaveText('Złoto');
  await expect(summary).toContainText(
    'Złoto ≤ 2:00 · Srebro ≤ 2:40 · Brąz ≤ 3:35',
  );
  await expect(summary).toContainText('Nagroda za pierwszy medal');
  await expect(summary.getByRole('table')).toContainText('Lokalne top 5');
  const retry = summary.getByRole('button', { name: 'Jeszcze raz' });
  await expect(retry).toBeFocused();
  const reload = page.waitForEvent('framenavigated');
  await retry.click();
  await reload;
  expect(new URL(page.url()).searchParams.get('speedrun')).toBe('1');
  expect(new URL(page.url()).searchParams.get('mission')).toBe('m01-maszty');
  expect(new URL(page.url()).searchParams.get('seed')).toBeTruthy();
  await expect(clock).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect
    .poll(() => query(page, 'mission'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({ checkpointId: 'start' });
  await command(page, 'speedrun finish');
  await expect(summary).toBeVisible();
  await expect(summary.getByRole('table').locator('tbody tr')).toHaveCount(2);
  await expect(summary).not.toContainText('Nagroda za pierwszy medal');
  await summary.getByRole('button', { name: 'Wróć do kryjówki' }).click();
  await page.waitForURL(/scene=hub/);
  await openBoard(page);
  await mission.click();
  await expect(race).toHaveAccessibleDescription(
    /Najlepszy czas \d+:\d\d\.\d · Złoto/,
  );
  const cardBox = (await tile.boundingBox())!;
  const actionBox = (await race.boundingBox())!;
  expect(actionBox.x).toBeGreaterThanOrEqual(cardBox.x);
  expect(actionBox.y).toBeGreaterThanOrEqual(cardBox.y);
  expect(actionBox.x + actionBox.width).toBeLessThanOrEqual(
    cardBox.x + cardBox.width,
  );
  expect(actionBox.y + actionBox.height).toBeLessThanOrEqual(
    cardBox.y + cardBox.height,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const details = (await page.locator('.missions-panel__side').boundingBox())!;
  const cover = (await tile.locator('.mission-card__cover').boundingBox())!;
  expect(details.y).toBeGreaterThanOrEqual(cover.y + cover.height);
  await expect(race).toBeInViewport({ ratio: 1 });
});
test('po finale kafelek tygodnia pokazuje oba mutatory i cel', async ({
  page,
}) => {
  await complete(page, 'm20-cisza');
  const card = page.locator('[data-mode=weekly]');
  await expect(card).toBeEnabled();
  const weekly = (await query(page, 'weekly')) as {
    goal: number;
    mutators: { name: string }[];
  };
  expect(weekly.mutators).toHaveLength(2);
  await card.click();
  const selection = page.locator('.mission-card[data-selection=weekly]');
  for (const m of weekly.mutators)
    await expect(selection).toContainText(m.name);
  await expect(selection).toContainText('Przetrwaj ' + weekly.goal + ' fal');
});
