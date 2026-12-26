import hideout from '../../src/data/hub/hideout.json' with { type: 'json' };
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOAD_TIMEOUT, savedMeta, waitSimSteps } from './helpers';

const command = (page: Page, line: string) =>
  page.evaluate((l) => window.__neoryder?.command(l), line);
const query = (page: Page, name: string) =>
  page.evaluate((n) => window.__neoryder?.query(n), name);
const ready = async (page: Page, scene: string) => {
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe(scene);
  await waitSimSteps(page, 5);
};
const meta = async (page: Page) =>
  JSON.parse(String(await command(page, 'meta state'))) as {
    data: number;
    unlocks: string[];
    powerLevels?: Record<string, number>;
    loadout: { powers: string[] };
  };
const panel = (page: Page) => page.locator('.hub-screen [data-panel=mentor]');
const tile = (page: Page, id: string) =>
  panel(page).locator(`.mentor__tile[data-power=${id}]`);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
});

test('mentor: zakup i ulepszenie klawiaturą przeżywają odświeżenie strony', async ({
  page,
}) => {
  await page.goto('/?scene=hub&debug=1&fx=lite&seed=mentor');
  await ready(page, 'hub');
  await command(page, 'meta xp 900');
  await command(page, 'meta data 700');
  const before = (await meta(page)).data;
  const station = hideout.stations.find(({ id }) => id === 'mentor')!;
  await command(page, `hub tp ${station.position.x} ${station.position.z}`);
  await command(page, 'hub look mentor');
  await expect.poll(() => query(page, 'hubFocus')).toBe('mentor');
  await page.keyboard.press('KeyE');
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('.mentor__tile')).toHaveCount(17);

  // Ostatni spell zajmuje cały dolny wiersz: strzałka w dół trafia na niego z każdej kolumny.
  const tiles = panel(page).locator('.mentor__tile');
  await tiles.nth(14).focus();
  await page.keyboard.press('ArrowDown');
  await expect(tiles.nth(16)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(tiles.nth(12)).toBeFocused();
  await tile(page, 'grab').focus();
  await page.keyboard.press('Enter');
  const buy = panel(page).locator('[data-action=buy]');
  for (const level of [1, 2]) {
    await buy.focus();
    await page.keyboard.press('Enter');
    const modal = page.locator('.ui-modal');
    await expect(modal).toBeVisible();
    await modal.locator('.ui-button--primary').focus();
    await page.keyboard.press('Enter');
    await expect(modal).toBeHidden();
    await expect(
      panel(page).locator(`.mentor__level[data-level="${level}"]`),
    ).toHaveAttribute('data-step', 'current');
    await expect(
      page.locator('.meta-bar [data-stat=data] .meta-bar__stat-value'),
    ).toHaveText(String((await meta(page)).data));
  }
  const bought = await meta(page);
  expect(bought.unlocks).toContain('power:grab');
  expect(bought.powerLevels?.grab).toBe(2);
  expect(bought.loadout.powers).toContain('grab');
  expect(bought.data).toBeLessThan(before);
  await expect
    .poll(async () => (await savedMeta(page))?.data)
    .toBe(bought.data);

  await page.reload();
  await ready(page, 'hub');
  const { data, unlocks, powerLevels, loadout } = bought;
  expect(await meta(page)).toMatchObject({
    data,
    unlocks,
    powerLevels,
    loadout,
  });
});

test('mentor: próba spella w sali prób i powrót do czerpni', async ({
  page,
}) => {
  await page.goto('/?scene=hub&debug=1&fx=lite&seed=mentor&at=mentor');
  await ready(page, 'hub');
  await command(page, 'hub open mentor');
  await tile(page, 'gravityWell').click();
  await panel(page).locator('[data-key="try:3"]').click();
  await page.locator('.ui-modal .ui-button--primary').click();
  await page.waitForURL(/scene=spell-test.*spell=gravityWell.*level=3/);
  await ready(page, 'spell-test');
  await expect(page.locator('.spell-trial')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /kryjówk/i }).click();
  await page.waitForURL(/scene=hub.*at=mentor/);
  await ready(page, 'hub');
  // Próba niczego nie kupuje.
  expect((await meta(page)).unlocks).not.toContain('power:gravityWell');
});

for (const [width, height, uiScale] of [
  [1280, 720, 1],
  [1280, 720, 1.4],
  [1920, 1080, 1],
] as const)
  test(`mentor: panel mieści się w ${width}×${height} przy skali ${uiScale}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      (scale) =>
        localStorage.setItem(
          'neoryder.settings',
          JSON.stringify({ uiScale: scale }),
        ),
      uiScale,
    );
    await page.goto('/?scene=hub&debug=1&fx=lite&seed=mentor');
    await ready(page, 'hub');
    await command(page, 'hub open mentor');
    await expect(panel(page)).toBeVisible();
    for (const id of ['push', 'quantumAllies', 'gravityWell']) {
      const target = tile(page, id);
      await target.click();
      const overflow = await panel(page).evaluate((root) =>
        [root, ...root.querySelectorAll('.mentor__level, .mentor__slot')]
          .filter((node) => node.scrollWidth > node.clientWidth + 1)
          .map((node) => node.className),
      );
      expect(overflow, id).toEqual([]);
      // Zakup jest osiągalny, choćby po przewinięciu szczegółów.
      const buy = panel(page).locator('[data-action=buy]');
      await buy.scrollIntoViewIfNeeded();
      await expect(buy).toBeInViewport();
    }
  });
