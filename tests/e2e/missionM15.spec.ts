import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';
import rewards from '../../src/data/meta/progression.json' with { type: 'json' };
test('obrona Kamiennej, ewakuacja i powrót na zalaną stację', async ({
  page,
}) => {
  test.setTimeout(360000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const query = (key: string) =>
    page
      .evaluate((k) => window.__neoryder?.query(k), key)
      .catch(() => undefined);
  const command = (line: string) =>
    page.evaluate((k) => window.__neoryder?.command(k), line);
  // Panel lil-gui w trybie debug zasłania przycisk startu misji.
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command('campaign complete m14-palacz');
  await expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  type Meta = { data: number; cores: number; stats: { kills: number } };
  const before = (await query('meta')) as Meta;
  await command('hub open missions');
  const choice = page.locator('[data-mission="m15-kamienna"]');
  await expect(choice).toBeEnabled();
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command('god');
  for (const [i, encounter] of [
    'wylom',
    'kladka',
    'ekstrakcja',
    'napor',
  ].entries()) {
    await command('mission stage ' + (i + 1));
    await expect
      .poll(() => query('mission'), { timeout: SIM_TIMEOUT })
      .toMatchObject({ activeEncounters: [encounter] });
  }
  await command('flood now');
  await expect
    .poll(() => query('mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ floodElapsedS: 4, activeEncounters: [] });
  await command('tp 21.6 -11.7 0 0 5.5');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(
    page.locator('[data-mission-debrief="m15-kamienna"]'),
  ).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect
    .poll(() => query('meta'))
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m15-kamienna']) },
    });
  const after = (await query('meta')) as Meta;
  expect(after.cores - before.cores).toBe(2 + rewards.rewards.coresVictory);
  expect(after.data - before.data).toBe(
    155 +
      rewards.rewards.dataVictory +
      (after.stats.kills - before.stats.kills) * rewards.rewards.dataPerKill,
  );
  expect(errors).toEqual([]);
});
