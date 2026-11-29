import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';
import progression from '../../src/data/meta/progression.json' with { type: 'json' };

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder?.command(k), line);
test('Kamerton — trzy konsole, Lind i ewakuacja', async ({ page }) => {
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
  await command(page, 'campaign complete m12-sluza');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await command(page, 'hub open missions');
  const choice = page.locator('[data-mission="m13-kamerton"]');
  await expect(choice).toBeEnabled();
  const before = (await query(page, 'meta')) as {
    data: number;
    cores: number;
    stats: { kills: number };
  };
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command(page, 'god');
  await command(page, 'tp 60 0 -90 0 0');
  await page.keyboard.down('e');
  const hud = page.locator('[data-shutdown]');
  await expect(hud).toBeVisible({ timeout: SIM_TIMEOUT });
  await page.keyboard.up('e');
  expect(await command(page, 'shutdown interrupt skrzydlo-wsch')).toBe('true');
  await expect
    .poll(() => query(page, 'mission'))
    .toMatchObject({ bonusStates: { 'bez-przerwan': 'failed' } });
  for (const id of ['skrzydlo-wsch', 'skrzydlo-zach', 'skrzydlo-pln'])
    expect(await command(page, 'shutdown done ' + id)).toBe('true');
  await expect(hud).toBeHidden();
  expect(await command(page, 'mission hala')).toBe('Hala Kalibracji.');
  await command(page, 'tp 177 -15 -90 0 2.4');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { rejestr: 'done' } });
  await command(page, 'tp 178 0 -90 0 0');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ activeEncounters: expect.arrayContaining(['Lind']) });
  await expect
    .poll(
      async () => {
        await command(page, 'kill all');
        return query(page, 'mission');
      },
      { timeout: SIM_TIMEOUT },
    )
    .toMatchObject({ objectives: { lind: 'done' } });
  await command(page, 'tp 181 1.8 -90 0 0');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { dokumenty: 'done' } });
  await command(page, 'tp 201 0 -90 0 0.24');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(
    page.locator('[data-mission-debrief="m13-kamerton"]'),
  ).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page.reload();
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m13-kamerton']) },
    });
  const after = (await query(page, 'meta')) as typeof before;
  expect(after.data - before.data).toBe(
    progression.rewards.dataVictory +
      165 +
      (after.stats.kills - before.stats.kills) *
        progression.rewards.dataPerKill,
  );
  expect(after.cores - before.cores).toBe(progression.rewards.coresVictory + 2);
});
