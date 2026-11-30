import { expect, test } from '@playwright/test';
import level from '../../src/data/levels/m18-strojenie.json' with { type: 'json' };
import progression from '../../src/data/meta/progression.json' with { type: 'json' };
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

test('Strojenie — rdzeń na wozie, ewakuacja Tymona i odprawa na Kamiennej', async ({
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
  await command('campaign complete m17-przerwa-w-dostawie');
  await expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  const before = (await query('meta')) as Meta;
  expect(await query('npcs')).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ id: 'tymon' })]),
  );
  await command('hub open missions');
  const choice = page.locator('[data-mission="m18-strojenie"]');
  await expect(choice).toBeEnabled();
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command('god');
  await page.getByLabel('Scena NEORYDER').click();
  for (const [i, checkpoint] of level.checkpoints.slice(0, 4).entries()) {
    expect(await command('mission stage ' + (i + 1))).toBe('OK');
    await expect
      .poll(() => query('mission'), { timeout: SIM_TIMEOUT })
      .toMatchObject({ checkpointId: checkpoint.id });
  }
  const core = level.chorusRelay.position;
  await command('hold blade');
  await command(`tp ${core.x - 1.65} ${core.z} -90 0 0`);
  expect(JSON.parse(String(await command('chorus state')))).toMatchObject({
    active: true,
  });
  await command('relay open');
  await expect
    .poll(
      async () => {
        const state = (await query('chorus')) as
          { active: boolean } | undefined;
        if (!state?.active) return state;
        await page.mouse.down();
        await waitSimSteps(page, 2);
        await page.mouse.up();
        await waitSimSteps(page, 27);
        return query('chorus');
      },
      { timeout: SIM_TIMEOUT },
    )
    .toMatchObject({ active: false });
  await expect
    .poll(() => query('mission'))
    .toMatchObject({
      objectives: { tymon: 'done', przekaznik: 'done' },
      checkpointId: level.checkpoints.at(-1)!.id,
    });
  await expect
    .poll(() => query('escort'))
    .toMatchObject({ state: 'following' });
  expect(await command('mission stage 5')).toBe('OK');
  const exit = level.objectivePositions.winda;
  await command(`tp ${exit.x} ${exit.z} 0 0 ${exit.y}`);
  await waitSimSteps(page, 2);
  await expect(page.locator('[data-mission-summary]')).toBeHidden();
  expect(await command('escort tp')).toBe('OK');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  const debrief = page.locator('[data-mission-debrief="m18-strojenie"]');
  await expect(debrief).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect(debrief.locator('[data-speaker="mira"]')).toBeVisible();
  const tymon = debrief.locator('[data-speaker="tymon"]');
  await expect
    .poll(async () => {
      if (!(await tymon.count()))
        await debrief.getByRole('button', { name: /^Dalej/ }).click();
      return tymon.count();
    })
    .toBe(1);
  await debrief.getByRole('button', { name: 'Zakończ rozmowę' }).click();
  await page.reload();
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m18-strojenie']) },
    });
  const after = (await query('meta')) as Meta;
  await expect
    .poll(() => query('npcs'))
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'tymon', clip: 'Sitting_Idle_Loop' }),
      ]),
    );
  expect(await command('hub talk tymon')).toMatch(/^Tymon: /);
  expect(after.cores - before.cores).toBe(2 + progression.rewards.coresVictory);
  expect(after.data - before.data).toBe(
    110 +
      progression.rewards.dataVictory +
      (after.stats.kills - before.stats.kills) *
        progression.rewards.dataPerKill,
  );
  expect(errors).toEqual([]);
});
