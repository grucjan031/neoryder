import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';
import rewards from '../../src/data/meta/progression.json' with { type: 'json' };
test('trzy podstacje, zaciemnienie i powrót szybem do kryjówki', async ({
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
  await command('campaign complete m16-sala-monitorow');
  await expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  type Meta = { data: number; cores: number; stats: { kills: number } };
  const before = (await query('meta')) as Meta;
  await command('hub open missions');
  const choice = page.locator('[data-mission="m17-przerwa-w-dostawie"]');
  await expect(choice).toBeEnabled();
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command('god');
  for (const stage of [1, 2, 3, 4]) {
    expect(await command('mission stage ' + stage)).toBe('OK');
    await expect
      .poll(() => query('mission'), { timeout: SIM_TIMEOUT })
      .toMatchObject({
        checkpointId: stage === 1 ? 'start' : 'szyna-' + (stage - 1),
        blackout: stage === 4,
      });
    expect(JSON.parse(String(await command('countdown status'))).running).toBe(
      stage === 2 || stage === 3,
    );
  }
  await command('tp -7 0 0 0 0.16');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(
    page.locator('[data-mission-debrief="m17-przerwa-w-dostawie"]'),
  ).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect
    .poll(() => query('meta'))
    .toMatchObject({
      campaign: {
        completed: expect.arrayContaining(['m17-przerwa-w-dostawie']),
      },
    });
  const after = (await query('meta')) as Meta;
  expect(after.cores - before.cores).toBe(2 + rewards.rewards.coresVictory);
  expect(after.data - before.data).toBe(
    100 +
      30 +
      rewards.rewards.dataVictory +
      (after.stats.kills - before.stats.kills) * rewards.rewards.dataPerKill,
  );
  await page.locator('[data-mission-debrief] button').last().click();
  await expect(page.locator('[data-mission-debrief]')).toHaveCount(0);
  await command('hub open missions');
  await expect(choice).toBeVisible();
  expect(errors).toEqual([]);
});
