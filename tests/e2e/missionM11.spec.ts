import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';
import progression from '../../src/data/meta/progression.json' with { type: 'json' };

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder?.command(k), line);
async function status(page: Page) {
  return JSON.parse(String(await command(page, 'uplink status'))) as {
    state: string;
    nodes: { id: string; state: string; hp: number }[];
  };
}
test('Nadajnik — odblokowanie, start, ręczna naprawa i trwałe rozliczenie', async ({
  page,
}) => {
  test.setTimeout(360000);
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command(page, 'campaign complete m10-archiwum');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await command(page, 'hub open missions');
  const choice = page.locator('[data-mission="m11-nadajnik"]');
  await expect(choice).toBeEnabled();
  const before = (await query(page, 'meta')) as { data: number; cores: number };
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command(page, 'god');
  await command(page, 'tp 43 3 -90');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { bufor: 'done' } });
  await command(page, 'checkpoint przed-masztem');
  await command(page, 'tp 120 0 -90');
  await page.keyboard.down('e');
  await expect
    .poll(async () => (await status(page)).state, { timeout: SIM_TIMEOUT })
    .toBe('running');
  await page.keyboard.up('e');
  expect(await command(page, 'uplink down polnocny')).toContain('wyłączony');
  expect((await status(page)).nodes[0]?.state).toBe('down');
  await command(page, 'tp 120 -20 -90');
  await page.keyboard.down('e');
  await expect
    .poll(async () => (await status(page)).nodes[0]?.state, {
      timeout: SIM_TIMEOUT,
    })
    .toBe('up');
  await page.keyboard.up('e');
  await command(page, 'uplink skip 1');
  await command(page, 'checkpoint przed-placem');
  await command(page, 'tp 199 0 -90');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(
    page.locator('[data-mission-debrief="m11-nadajnik"]'),
  ).toBeVisible({ timeout: LOAD_TIMEOUT });
  await page.reload();
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m11-nadajnik']) },
    });
  const after = (await query(page, 'meta')) as typeof before;
  expect(after.data - before.data).toBe(progression.rewards.dataVictory + 115);
  expect(after.cores - before.cores).toBe(progression.rewards.coresVictory + 2);
});
