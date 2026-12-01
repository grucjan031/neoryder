import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

for (const weapon of ['arcCaster', 'clusterLauncher']) {
  test(weapon + ' trafia grupę jednym strzałem', async ({ page }) => {
    await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=arsenal2');
    await page.waitForFunction(
      () => window.__neoryder?.sceneId() === 'weapons-test',
      null,
      { timeout: LOAD_TIMEOUT },
    );
    await page
      .getByLabel('Scena NEORYDER')
      .click({ position: { x: 640, y: 360 } });
    await page.evaluate(
      (id) => window.__neoryder?.command('weapon ' + id),
      weapon,
    );
    const before = await page.evaluate(
      () => window.__neoryder?.query('dummyHp') as number[],
    );
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const canvas = document.querySelector('canvas')!;
          canvas.dispatchEvent(
            new MouseEvent('mousedown', { button: 0, bubbles: true }),
          );
          const releaseAfterShot = () => {
            if (Number(window.__neoryder?.query('shots')) > 0) {
              window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
              resolve();
            } else requestAnimationFrame(releaseAfterShot);
          };
          requestAnimationFrame(releaseAfterShot);
        }),
    );
    await waitSimSteps(page, 65);
    const after = await page.evaluate(
      () => window.__neoryder?.query('dummyHp') as number[],
    );
    expect(await page.evaluate(() => window.__neoryder?.query('shots'))).toBe(
      1,
    );
    const hits = after.filter((hp, i) => hp < before[i]!);
    if (weapon === 'arcCaster') expect(hits).toHaveLength(3);
    else expect(hits.length).toBeGreaterThan(1);
  });
}
test('warsztat oznacza moduł GEN II na liście i karcie', async ({ page }) => {
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'hub',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await page.addStyleTag({ content: '.lil-gui {display:none!important}' });
  await page.evaluate(() => window.__neoryder?.command('hub open workshop'));
  await page.locator('[data-action="tab"][data-tab="module"]').click();
  const row = page.locator('[data-key="row:module:splitter"]');
  await expect(
    row.locator('.ui-badge').filter({ hasText: 'GEN II' }),
  ).toBeVisible();
  await row.click();
  const card = page.locator('[data-card="module:splitter"]');
  await expect(
    card.locator('.ui-badge').filter({ hasText: 'GEN II' }),
  ).toBeVisible();
  if (process.env.WORKSHOP_SHOTS)
    await card
      .locator('.workshop__card-head')
      .screenshot({ path: process.env.WORKSHOP_SHOTS + '/gen-ii.png' });
});
