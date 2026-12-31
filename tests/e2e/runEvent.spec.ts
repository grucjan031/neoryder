import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT } from './helpers';

test('zdarzenie na trasie zachowuje wybór po odświeżeniu', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
  const query = (key: string) =>
    page.evaluate((k) => window.__neoryder?.query(k), key);
  const map = () =>
    expect.poll(() => query('screen'), { timeout: LOAD_TIMEOUT }).toBe('map');
  const saved = () => expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=run&debug=1&event=bountyScreen&seed=z1&lang=pl');
  await map();
  await saved();
  const node = page.locator('.sector-map__node[data-node-id="L1N1"]');
  await expect(node).toContainText('Zdarzenie');
  await page.keyboard.press('1');
  await expect(page.locator('.run-event__story')).toContainText(
    'Telebim Orbis',
  );
  expect(await query('room')).toBeFalsy();
  await page.reload();
  await map();
  await node.click();
  await page.locator('[data-choice="raise"]').click();
  await expect(page.locator('.run-event__result')).toContainText('+40% wrogów');
  await saved();
  await page.getByRole('button', { name: 'Dalej' }).click();
  await map();
  await saved();
  await page.reload();
  await map();
  await expect(node).toBeDisabled();
  await expect(page.locator('.run-event__active')).toContainText('+40% wrogów');
  expect(await query('runState')).toMatchObject({
    events: ['bountyScreen'],
    nextFight: { budgetMult: 1.4 },
  });
});

for (const lang of ['pl', 'en']) {
  test(`długi opis zdarzenia mieści się w 1280×720 (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(
      '/?scene=run&debug=1&event=voiceInTheWire&seed=z1&lang=' + lang,
    );
    await page.addStyleTag({
      content: '.lil-gui { display: none !important; }',
    });
    await page
      .locator('.sector-map__node[data-node-id="L1N1"]')
      .click({ timeout: LOAD_TIMEOUT });
    await expect(page.locator('.run-event__option')).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(
      await page
        .locator('.run-screen[data-screen="event"] .run-screen__scroll')
        .evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBe(0);
  });
}
