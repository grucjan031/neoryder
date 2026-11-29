import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

test('hub-setpieces: tablica, snop światła i woda renderują się bez błędów', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?scene=hub-setpieces&debug=1&fx=lite&seed=setpieces-e2e');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub-setpieces');
  await waitSimSteps(page, 30);
  await expect(page.locator('#app > canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
