import { expect, test, type Page } from '@playwright/test';
import type { MetaState } from '../../src/core/metaTypes';
import progression from '../../src/data/meta/progression.json' with { type: 'json' };
import runRewards from '../../src/data/meta/runRewards.json' with { type: 'json' };
import mission from '../../src/data/missions/m01-maszty.json' with { type: 'json' };
import { openMissionBriefing, LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

// Panel debug lil-gui (dev) zasłania prawy górny róg; karty tablicy misji bywają pod nim.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
});

// `mission start` przeładowuje stronę; odpytanie w trakcie nawigacji zwraca undefined zamiast wyjątku.
const query = (page: Page, key: string) =>
  page
    .evaluate((name) => window.__neoryder?.query(name), key)
    .catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((text) => window.__neoryder?.command(text), line);
async function killOneEnemy(page: Page) {
  const result = await page.evaluate(() => {
    const game = window.__neoryder!;
    const spawned = game.command('spawn assaulter');
    game.command('kill all');
    return { spawned, kills: game.query('kills') };
  });
  expect(result).toEqual({ spawned: 'Utworzono: 1', kills: 1 });
}

const waitPlaying = (page: Page) =>
  expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');

test('M01: debug start, checkpoint, śmierć, wznowienie i jednokrotny bonus', async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  const before = (await query(page, 'meta')) as MetaState;
  await command(page, 'mission start m01-maszty');
  await waitPlaying(page);
  expect(await page.evaluate(() => window.__neoryder?.sceneId())).toBe(
    'mission',
  );
  expect(await query(page, 'runState')).toBeUndefined();
  await expect(page.locator('[data-mission-direction]')).toContainText(
    'Zniszcz maszt 1',
  );
  expect(await command(page, 'objective done mast-2')).toBe('Cel niedostępny.');
  await command(page, 'god');
  await killOneEnemy(page);
  // Wejście na targ zgłasza `enterSection:targ`; ostrzeżenie taktyczne gra po kwestiach startu.
  await command(page, 'tp 50 0 -90');
  const radio = page.locator('.mission-radio--run');
  await expect(radio).toContainText('Wieżyczka na wprost wejścia.', {
    timeout: SIM_TIMEOUT,
  });
  await expect(radio).toHaveAttribute('data-priority', 'tactical');
  await command(page, 'objective done mast-1');
  await command(page, 'checkpoint po-maszcie-1');
  await command(page, 'tp 116 0 -90');
  await expect
    .poll(
      async () =>
        ((await query(page, 'mission')) as { activeEncounters: string[] })
          .activeEncounters,
      { timeout: SIM_TIMEOUT },
    )
    .toContain('patrol-tunel');
  await command(page, 'encounter clear');
  expect(
    await page.evaluate(() => {
      const game = window.__neoryder!;
      game.command('god');
      game.command('hurt 9999');
      return game.query('screen');
    }),
  ).toBe('respawning');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({
      state: 'playing',
      checkpointId: 'po-maszcie-1',
      objectives: { 'mast-1': 'done' },
    });
  await expect
    .poll(async () =>
      Math.abs(((await query(page, 'playerPos')) as { x: number }).x - 104),
    )
    .toBeLessThan(0.1);
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await expect(page.locator('.hud__death')).toBeHidden();

  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  await command(page, 'hub open missions');
  await page.locator('[data-action="continue-mission"]').click();
  await waitPlaying(page);
  expect(await query(page, 'mission')).toMatchObject({
    checkpointId: 'po-maszcie-1',
    objectives: { 'mast-1': 'done' },
  });
  await command(page, 'god');
  for (const id of ['mast-2', 'helix', 'mast-3'])
    expect(await command(page, `objective done ${id}`)).toBe('Cel ukończony.');
  await command(page, 'checkpoint ewakuacja');
  await command(page, 'objective done exit');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(page.locator('[data-mission-debrief]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page.getByRole('button', { name: 'Zakończ rozmowę' }).click();
  // Jedno zabójstwo gracza w każdej próbie, bez punktów za pokoje i elity.
  const ordinary = {
    xp: progression.rewards.xpVictory,
    data: Math.round(
      progression.rewards.dataVictory + progression.rewards.dataPerKill,
    ),
  };
  // Naszywki Iskry mogą dodać własną nagrodę poza zwykłymi nagrodami i firstClear.
  await expect
    .poll(() => query(page, 'meta'))
    .toMatchObject({ campaign: { completed: ['m01-maszty'] } });
  const firstMeta = (await query(page, 'meta')) as MetaState;
  const afterFirst = firstMeta.data;
  expect(firstMeta.stats.kills - before.stats.kills).toBe(1);
  expect(firstMeta.lastRuns[0]?.rewards).toEqual({
    ...ordinary,
    data: ordinary.data + mission.rewards.firstClear.data,
  });
  expect(afterFirst - before.data).toBeGreaterThanOrEqual(
    ordinary.data + mission.rewards.firstClear.data,
  );

  // Druga próba nie przyznaje firstClear ponownie.
  await command(page, 'mission start m01-maszty');
  await waitPlaying(page);
  await command(page, 'god');
  await killOneEnemy(page);
  for (const id of ['mast-1', 'mast-2', 'helix', 'mast-3', 'exit'])
    await command(page, `objective done ${id}`);
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  const repeat = {
    xp: Math.round(ordinary.xp * runRewards.missionRepeatMult),
    data: Math.round(ordinary.data * runRewards.missionRepeatMult),
  };
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({ data: afterFirst + repeat.data });
  const secondMeta = (await query(page, 'meta')) as MetaState;
  expect(secondMeta.data).toBeGreaterThan(afterFirst);
  expect(secondMeta.stats.kills - firstMeta.stats.kills).toBe(1);
  expect(secondMeta.lastRuns[0]?.rewards).toEqual(repeat);
  expect(errors).toEqual([]);
});

test('tablica: odprawa M01 otwiera scenę mission, kolejne misje czekają na poprzednie', async ({
  page,
}) => {
  test.setTimeout(3 * LOAD_TIMEOUT);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  await command(page, 'hub open missions');
  for (const [id, status] of [
    ['m02-punkt-kontrolny', 'Zablokowana'],
    ['m03-list-przewozowy', 'Zablokowana'],
    ['m04-ladunek-klasy-k', 'Zablokowana'],
    ['m05-adiutant', 'Zablokowana'],
    ['m08-kwarantanna', 'Zablokowana'],
  ] as const) {
    const choice = page.locator(`[data-mission="${id}"]`);
    await expect(choice).toBeDisabled();
    await expect(choice).toContainText(status);
  }
  const foundry = page.locator('[data-mission="m06-odlewnia"]');
  await expect(foundry).toBeDisabled();
  await expect(foundry).not.toContainText('Wkrótce');
  await openMissionBriefing(page, page.locator('[data-mission="m01-maszty"]'));
  await expect(page.locator('[data-mission-briefing]')).toContainText(
    'Trzy maszty w Niecce.',
  );
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await waitPlaying(page);
  await expect(page).toHaveURL(/scene=mission/);
});
