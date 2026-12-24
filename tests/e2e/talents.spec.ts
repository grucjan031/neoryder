import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

// Panel debug lil-gui (dev) zasłania prawy dolny róg; ekrany stacji mają tam przyciski.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
});

const query = (page: Page, name: string) =>
  page.evaluate((key) => window.__neoryder?.query(key), name);
const command = (page: Page, line: string) =>
  page.evaluate((text) => window.__neoryder?.command(text), line);

async function open(page: Page, url: string, scene: string): Promise<void> {
  await page.goto(url);
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe(scene);
  await waitSimSteps(page, 5);
}
const owned = async (page: Page) =>
  ((await query(page, 'meta')) as { talents: string[] }).talents;

test('talenty: zakup samą klawiaturą, zmiana zakładki, reset i układ w obu rozdzielczościach', async ({
  page,
}) => {
  await open(page, '/?scene=hub&debug=1', 'hub');
  await command(page, 'meta xp 1500');
  await command(page, 'hub open talents');
  const panel = page.locator('.hub-screen .talents-panel');
  await expect(panel).toBeVisible();

  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(size);
    const scrolls = await panel.locator('.talents-panel__trees').evaluate(
      // Wszystkie trzy ścieżki widoczne bez przewijania.
      (node) => node.scrollHeight - node.clientHeight,
    );
    expect(scrolls).toBeLessThanOrEqual(1);
    await expect(panel.locator('.talents-node:visible')).toHaveCount(15);
  }

  const first = panel.locator('[data-node-id=resCapacitor]');
  await first.focus();
  await page.keyboard.press('Enter');
  const buy = panel.locator('[data-action=buy-talent]');
  await expect(buy).toBeVisible();
  if ((await first.getAttribute('data-state')) !== 'bought') {
    await buy.focus();
    await page.keyboard.press('Enter');
  }
  await expect.poll(() => owned(page)).toEqual(['resCapacitor']);
  await expect(first).toHaveAttribute('data-state', 'bought');
  await expect(panel.locator('[data-node-id=resFlow]')).toHaveAttribute(
    'data-state',
    'available',
  );

  await page.keyboard.press('e');
  await expect(
    panel.getByRole('tab', { name: /Strzelec/, selected: true }),
  ).toBeVisible();

  await panel.locator('.talents-panel__reset').click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Resetuj' })
    .click();
  await expect.poll(() => owned(page)).toEqual([]);
});

test('perk-test: perk włączany komendą działa i pokazuje znacznik', async ({
  page,
}) => {
  await open(page, '/?scene=perk-test&debug=1&foes=dummies', 'perk-test');
  expect(await query(page, 'perks')).toEqual([]);
  await command(page, 'perk resThirdPower');
  await command(page, 'perk resMindShield');
  expect(await query(page, 'perks')).toEqual([
    'resThirdPower',
    'resMindShield',
  ]);
  await waitSimSteps(page, 5);
  await page.locator('canvas').first().click();
  // Trzeci spell pod C, a rzut włącza Tarczę umysłu.
  await page.keyboard.down('c');
  await waitSimSteps(page, 10);
  await page.keyboard.up('c');
  await expect(
    page.locator('.perk-hud__chip[data-perk=resMindShield]'),
  ).toBeVisible();
  await command(page, 'perk none');
  expect(await query(page, 'perks')).toEqual([]);
});
