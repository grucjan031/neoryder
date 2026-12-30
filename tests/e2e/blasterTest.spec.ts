import { test, expect } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

test('pistolet oddaje jeden strzał po krótkim kliknięciu i wraca z ADS', async ({
  page,
}) => {
  await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=B5');
  const query = (key: string) =>
    page.evaluate((k) => window.__neoryder?.query(k), key);
  await expect
    .poll(() => query('weapon'), { timeout: LOAD_TIMEOUT })
    .toBe('pistol');
  await page.addStyleTag({ content: '.lil-gui { display:none !important }' });
  await page.getByLabel('Scena NEORYDER').click();
  await waitSimSteps(page, 20);
  const before = (await query('shots')) as number;
  await page.mouse.down({ button: 'right' });
  await expect.poll(() => query('ads')).toMatchObject({ amount: 1 });
  await page.mouse.click(640, 360);
  await waitSimSteps(page, 20);
  expect(await query('shots')).toBe(before + 1);
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => query('ads')).toMatchObject({ amount: 0 });
});

test('blaster-test fires at dummies and exposes overheat without console errors', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?scene=blaster-test&debug=1&fx=lite&seed=blaster-e2e');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('blaster-test');
  await expect(page.getByLabel('Scena NEORYDER')).toBeVisible();
  await expect(page.getByLabel('Ciepło blastera')).toBeVisible();
  const before = await page.evaluate(
    () => window.__neoryder?.query('dummyHp') as number[],
  );
  await page.evaluate(() => window.__neoryder?.command('fire 3'));
  await waitSimSteps(page, 40);
  const after = await page.evaluate(
    () => window.__neoryder?.query('dummyHp') as number[],
  );
  expect(after.reduce((sum, hp) => sum + hp, 0)).toBeLessThan(
    before.reduce((sum, hp) => sum + hp, 0),
  );
  expect(await page.evaluate(() => window.__neoryder?.query('shots'))).toBe(3);
  expect(
    await page.evaluate(() => {
      window.__neoryder?.command('overheat');
      return window.__neoryder?.query('overheated');
    }),
  ).toBe(true);
  await testInfo.attach('blaster-test', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  expect(errors).toEqual([]);
});
