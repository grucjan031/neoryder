import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

test('łuk napina się bez strzału, zwalnia impuls i nie gromadzi ciepła', async ({
  page,
}) => {
  await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=pulseBow');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'weapons-test',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await waitSimSteps(page, 8);
  await page.evaluate(() => {
    const game = window.__neoryder!;
    game.command('weapon pulseBow');
    game.command('mod bowNova');
    game.command('mod bowReflex');
  });
  await waitSimSteps(page, 15);
  const state = () =>
    page.evaluate(() => {
      const query = (key: string) => window.__neoryder?.query(key);
      return {
        shots: query('shots'),
        draw: query('draw'),
        heat: query('heat'),
        hp: query('dummyHp') as number[],
      };
    });
  const before = await state();
  expect(before.shots).toBe(0);
  await page.mouse.down({ button: 'right' });
  await page.mouse.down();
  await waitSimSteps(page, 60);
  expect(await state()).toEqual({ ...before, draw: 1 });
  await page.mouse.up();
  await waitSimSteps(page, 15);
  const after = await state();
  expect(after).toMatchObject({ shots: 1, draw: 0, heat: 0 });
  expect(after.hp[0]!).toBeLessThan(before.hp[0]!);
  expect(after.hp[1]!).toBeLessThan(before.hp[1]!);
  await page.mouse.up({ button: 'right' });
  await page.mouse.down();
  await waitSimSteps(page, 50);
  expect(await state()).toMatchObject({ shots: 1, draw: 1, heat: 0 });
  await page.mouse.up();
  await waitSimSteps(page, 5);
  expect(await state()).toMatchObject({ shots: 2, draw: 0, heat: 0 });
});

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
    await waitSimSteps(page, 8);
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

test('Paralaksa ponawia trafienie, a ruch ładuje salwę Pędnika', async ({
  page,
}) => {
  await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=cycles');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'weapons-test',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await waitSimSteps(page, 12);
  const select = async (id: string) => {
    await page.evaluate((id) => window.__neoryder!.command('weapon ' + id), id);
    await waitSimSteps(page, 12);
  };
  const query = (key: string) =>
    page.evaluate((key) => window.__neoryder!.query(key), key);
  await select('parallax');
  const hp = ((await query('dummyHp')) as number[])[0]!;
  await page.mouse.down();
  await waitSimSteps(page, 4);
  await page.mouse.up();
  await waitSimSteps(page, 32);
  expect(await query('shots')).toBe(1);
  expect(((await query('dummyHp')) as number[])[0]).toBeCloseTo(
    Math.max(0, hp - 83.2),
    1,
  );
  await select('kineticScatter');
  expect(await query('spread')).toBe(6);
  await page.keyboard.down('KeyD');
  await waitSimSteps(page, 85);
  await page.keyboard.up('KeyD');
  await waitSimSteps(page, 32);
  expect(await query('spread')).toBeCloseTo(2.7);
  await page.mouse.down();
  await waitSimSteps(page, 5);
  await page.mouse.up();
  expect(await query('shots')).toBe(1);
  expect(await query('spread')).toBeCloseTo(6);
});

test('Krosno łączy dwa trafienia w ścianę i utrzymuje nić po zmianie broni', async ({
  page,
}) => {
  await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=loom');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'weapons-test',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await waitSimSteps(page, 10);
  await page.evaluate(() => window.__neoryder!.command('weapon loom'));
  const wires = () =>
    page.evaluate(() => window.__neoryder!.query('tripwires'));
  for (const count of [0, 1]) {
    await page.keyboard.down('KeyD');
    await waitSimSteps(page, 22);
    await page.keyboard.up('KeyD');
    await waitSimSteps(page, 15);
    await page.mouse.down();
    await waitSimSteps(page, 4);
    await page.mouse.up();
    await waitSimSteps(page, 15);
    expect(await wires()).toBe(count);
  }
  await page.evaluate(() => window.__neoryder!.command('weapon pistol'));
  await waitSimSteps(page, 10);
  expect(await wires()).toBe(1);
});
