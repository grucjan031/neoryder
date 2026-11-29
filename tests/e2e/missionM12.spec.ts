import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';
import progression from '../../src/data/meta/progression.json' with { type: 'json' };

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder?.command(k), line);
test('Śluza — lasery, zalanie, trzy grodzie i trwałe rozliczenie', async ({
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
  await command(page, 'campaign complete m11-nadajnik');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await command(page, 'hub open missions');
  const choice = page.locator('[data-mission="m12-sluza"]');
  await expect(choice).toBeEnabled();
  const before = (await query(page, 'meta')) as { data: number; cores: number };
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  const clock = page.locator('[data-countdown]');
  await expect(clock).toBeHidden();
  await command(page, 'god');
  const visit = async (id: string, x: number, z: number, y = 0) => {
    await command(page, 'tp ' + x + ' ' + z + ' -90 0 ' + y);
    await expect
      .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
      .toMatchObject({ objectives: { [id]: 'done' } });
  };
  await visit('filtr-lewy', 32, -6);
  await expect
    .poll(() => query(page, 'hazards'))
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'laser-f1', phase: 'off', alive: false }),
      ]),
    );
  await command(page, 'tp 71 0 -90 0 0');
  await expect(clock).toBeVisible();
  await command(page, 'encounter clear');
  await command(page, 'tp 88 3 -90 0 0');
  await command(page, 'god');
  const hp = Number(await query(page, 'playerHp'));
  await expect
    .poll(() => query(page, 'hazards'), { timeout: 120000 })
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'flood-a', contacts: 1 }),
      ]),
    );
  await expect
    .poll(async () => Number(await query(page, 'playerHp')))
    .toBeLessThan(hp);
  await command(page, 'god');
  await visit('grodz-1', 106, -3, 2.4);
  await visit('terminal-dyzurow', 200, -9, 2.4);
  await visit('grodz-2', 222, 6, 3.6);
  await visit('grodz-3', 232, 2);
  await expect(clock).toBeHidden();
  await visit('zamek', 257, 0);
  await command(page, 'tp 240 0 -90 0 0');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(page.locator('[data-mission-debrief="m12-sluza"]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page.reload();
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m12-sluza']) },
    });
  const after = (await query(page, 'meta')) as typeof before;
  expect(after.data - before.data).toBe(progression.rewards.dataVictory + 115);
  expect(after.cores - before.cores).toBe(progression.rewards.coresVictory + 1);
});
