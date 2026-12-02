import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

test('warsztat zachowuje skórkę ostrza, neon i strój Szrona', async ({
  page,
}) => {
  test.setTimeout(6 * LOAD_TIMEOUT);
  const command = (line: string) =>
    page.evaluate((s) => window.__neoryder?.command(s), line);
  const open = async (unlock: boolean) => {
    await expect
      .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
        timeout: LOAD_TIMEOUT,
      })
      .toBe('hub');
    await waitSimSteps(page, 5);
    await page.addStyleTag({ content: '.lil-gui {display:none!important}' });
    if (unlock) await command('meta unlock all');
    await command('hub open workshop');
  };
  await page.goto('/?scene=hub&debug=1&fx=lite');
  for (const first of [true, false]) {
    if (!first) await page.reload();
    await open(first);
    for (const [tab, key] of [
      ['equipment', 'bladeSkin:lod'],
      ['weapon', 'weaponNeon:puls'],
      ['squad', 'outfit:szron:kamienna'],
    ] as const) {
      await page.locator('[data-key="tab:' + tab + '"]').click();
      if (tab === 'weapon')
        await page.locator('[data-key="row:weapon:blaster"]').click();
      const choice = page.locator('[data-key="' + key + '"]');
      if (first) await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
  }
});
