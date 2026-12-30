import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT } from './helpers';

test('raport po śmierci: każda rada i fokus na „Jeszcze raz”', async ({
  page,
}) => {
  await page.goto('/?scene=arena&debug=1&fx=lite');
  await expect
    .poll(
      () =>
        page
          .evaluate(() => window.__neoryder?.command('god'))
          .catch(() => undefined),
      { timeout: LOAD_TIMEOUT },
    )
    .toContain('Nieśmiertelność');
  for (const [index, rule] of [
    'burst',
    'behind',
    'source',
    'environment',
    'default',
  ].entries()) {
    await page.evaluate(
      (n) => window.__neoryder?.command(`death demo ${n}`),
      index + 1,
    );
    await expect(page.locator('.hud__death .death-report')).toHaveAttribute(
      'data-rule',
      rule,
    );
    await expect(
      page.getByRole('button', { name: 'Jeszcze raz' }),
    ).toBeFocused();
  }
});
