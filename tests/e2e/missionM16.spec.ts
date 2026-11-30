import { expect, test } from '@playwright/test';
import rewards from '../../src/data/meta/progression.json' with { type: 'json' };
import level from '../../src/data/levels/m16-sala-monitorow.json' with { type: 'json' };
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

test('Sala monitorów — eskorta, transfer planów i powrót na Kamienną', async ({
  page,
}) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const query = (key: string) =>
    page
      .evaluate((k) => window.__neoryder?.query(k), key)
      .catch(() => undefined);
  const command = (line: string) =>
    page.evaluate((k) => window.__neoryder?.command(k), line);
  type Meta = { data: number; cores: number; stats: { kills: number } };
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
  await command('campaign complete m15-kamienna');
  await expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  const before = (await query('meta')) as Meta;
  await command('hub open missions');
  const choice = page.locator('[data-mission="m16-sala-monitorow"]');
  await expect(choice).toBeEnabled();
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command('god');
  for (const [i, checkpoint] of level.checkpoints.entries()) {
    expect(await command('mission stage ' + (i + 1))).toBe('OK');
    await expect
      .poll(() => query('mission'), { timeout: SIM_TIMEOUT })
      .toMatchObject({
        checkpointId: checkpoint.id,
      });
  }
  expect(await command('mission stage 5')).toBe('OK');
  await expect(page.getByText(/^Bajt: \d+%$/)).toBeVisible({
    timeout: SIM_TIMEOUT,
  });
  await expect
    .poll(() => query('mission'), { timeout: 180_000 })
    .toMatchObject({
      objectives: { sala: 'done', pobieranie: 'done' },
      raisedAlarms: [],
    });
  const exit = level.objectivePositions.szyb;
  await command(`tp ${exit.x} ${exit.z} 0 0 ${exit.y}`);
  await command('escort tp');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(
    page.locator('[data-mission-debrief="m16-sala-monitorow"]'),
  ).toBeVisible({ timeout: LOAD_TIMEOUT });
  await page.reload();
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m16-sala-monitorow']) },
    });
  const after = (await query('meta')) as Meta;
  expect(after.cores - before.cores).toBe(2 + rewards.rewards.coresVictory);
  expect(after.data - before.data).toBe(
    95 +
      35 +
      rewards.rewards.dataVictory +
      (after.stats.kills - before.stats.kills) * rewards.rewards.dataPerKill,
  );
  expect(errors).toEqual([]);
});
