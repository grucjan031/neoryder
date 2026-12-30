import { expect, test, type Page } from '@playwright/test';
import m16 from '../../src/data/levels/m16-sala-monitorow.json' with { type: 'json' };
import m18 from '../../src/data/levels/m18-strojenie.json' with { type: 'json' };
import { openMissionBriefing, LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

const ids = [
  'm15-kamienna',
  'm16-sala-monitorow',
  'm17-przerwa-w-dostawie',
  'm18-strojenie',
  'm19-pion',
  'm20-cisza',
] as const;
type MissionId = (typeof ids)[number];

const poll = (page: Page, key: string, timeout = SIM_TIMEOUT) =>
  expect.poll(
    () =>
      page
        .evaluate((k) => window.__neoryder?.query(k), key)
        .catch(() => undefined),
    { timeout, message: key },
  );
async function command(page: Page, line: string) {
  const result = await page.evaluate(
    (s) => window.__neoryder?.command(s),
    line,
  );
  expect(result, line).toBeDefined();
  expect(result, line).not.toMatch(/Nieznana komenda|Błąd komendy|Użycie:/);
  return result;
}

async function board(page: Page, finished: number) {
  await command(page, 'hub open missions');
  await expect(page.locator('[data-mission-list]')).toBeVisible();
  for (const [index, id] of ids.entries()) {
    const card = page.locator(`[data-mission="${id}"]`);
    if (index > finished) {
      await expect(card).toBeDisabled();
      await expect(card).toContainText('Zablokowana');
    } else {
      await expect(card).toBeEnabled();
      if (index < finished) await expect(card).toContainText('Ukończona');
      else await expect(card).toHaveAttribute('data-state', 'available');
    }
  }
}

async function finishMission(page: Page, id: MissionId) {
  const run = (line: string) => command(page, line);
  switch (id) {
    case 'm15-kamienna':
      expect(await run('mission stage 4')).toBe('OK');
      expect(await run('flood now')).toBe('OK');
      await poll(page, 'mission').toMatchObject({
        floodElapsedS: 4,
        activeEncounters: [],
      });
      await run('tp 21.6 -11.7 0 0 5.5');
      break;
    case 'm16-sala-monitorow':
    case 'm18-strojenie': {
      expect(await run('mission stage 5')).toBe('OK');
      if (id === 'm16-sala-monitorow') {
        await run('timescale 4');
        await poll(page, 'mission', 180_000).toMatchObject({
          objectives: { pobieranie: 'done' },
        });
      }
      const exit =
        id === 'm16-sala-monitorow'
          ? m16.objectivePositions.szyb
          : m18.objectivePositions.winda;
      await run(`tp ${exit.x} ${exit.z} 0 0 ${exit.y}`);
      expect(await run('escort tp')).toBe('OK');
      break;
    }
    case 'm17-przerwa-w-dostawie':
      expect(await run('mission stage 4')).toBe('OK');
      await run('tp -7 0 0 0 0.16');
      break;
    case 'm19-pion':
      expect(await run('mission stage 4')).toBe('OK');
      await run('radio clear');
      await run('tp 102.7 0 -90 0 130');
      await expect
        .poll(
          async () => {
            if (await page.locator('[data-mission-summary][open]').isVisible())
              return true;
            await run('kill all');
            await run('objective done sluza');
            return (await run('objective done wejscie')) === 'Cel ukończony.';
          },
          { timeout: SIM_TIMEOUT * 2 },
        )
        .toBe(true);
      break;
    case 'm20-cisza':
      expect(await run('cisza phase 3')).toBe('OK');
      expect(await run('objective done rdzen')).toBe('Cel ukończony.');
      await run('radio clear');
      await run('tp 17.5 0 -90 0 0');
      await poll(page, 'mission').toMatchObject({
        objectives: { transmisja: 'done' },
      });
      await run('radio clear');
      break;
  }
}

async function barrel(page: Page, lit: boolean) {
  await page.keyboard.press('KeyG');
  await command(page, 'hub tp -4 -16.4');
  await poll(page, 'audioState').toBe('running');
  await poll(page, 'hubAmbience').not.toEqual([]);
  const fire = expect.arrayContaining([
    expect.objectContaining({ kind: 'fire' }),
  ]);
  if (lit) await poll(page, 'hubAmbience').toEqual(fire);
  else await poll(page, 'hubAmbience').not.toEqual(fire);
}

test('Akt III na jednym zapisie od Kamiennej do epilogu', async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui { display: none !important; }';
      document.head.append(style);
    });
  });
  await page.goto('/?scene=run&debug=1&fx=lite');
  await poll(page, 'screen', LOAD_TIMEOUT).toBe('map');
  const completed = ['m14-palacz'];
  expect(await command(page, 'campaign complete m14-palacz')).toBe(
    'Zapis kampanii zlecony.',
  );
  await poll(page, 'savePending').toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await poll(page, 'meta', LOAD_TIMEOUT).toMatchObject({
    campaign: { completed },
  });

  for (const [index, id] of ids.entries()) {
    await test.step(id, async () => {
      if (id === 'm20-cisza') {
        await poll(page, 'npcs').toContainEqual(
          expect.objectContaining({ id: 'ida', x: 8.5, z: -7 }),
        );
        await barrel(page, false);
      }
      await board(page, index);
      await openMissionBriefing(page, page.locator(`[data-mission="${id}"]`));
      await expect(page.locator('[data-mission-briefing]')).toBeVisible();
      const seed = `akt3-${id}`;
      await page.locator('.missions-panel__seed input').fill(seed);
      await page
        .getByRole('button', { name: 'Rozpocznij misję', exact: true })
        .click();
      await poll(page, 'screen', LOAD_TIMEOUT).toBe('playing');
      const params = new URL(page.url()).searchParams;
      expect(params.get('mission')).toBe(id);
      expect(params.get('seed')).toBe(seed);
      await command(page, 'god');
      await finishMission(page, id);
      const summary = page.locator(`[data-mission-summary="${id}"][open]`);
      await expect(summary).toBeVisible({ timeout: LOAD_TIMEOUT });
      if (id === 'm20-cisza')
        await expect(summary).toContainText('Kampania ukończona');
      await summary.getByRole('button', { name: 'Wróć do kryjówki' }).click();
      const debrief = page.locator(`[data-mission-debrief="${id}"][open]`);
      await expect(debrief).toBeVisible({ timeout: LOAD_TIMEOUT });
      await debrief.getByRole('button', { name: 'Zakończ rozmowę' }).click();
      await expect(debrief).toBeHidden({ timeout: LOAD_TIMEOUT });
      completed.push(id);
      await poll(page, 'meta').toMatchObject({
        campaign: { completed, pendingDebrief: null },
      });
    });
  }

  await test.step('Epilog po przeładowaniu zapisu', async () => {
    await page.reload();
    await poll(page, 'meta', LOAD_TIMEOUT).toMatchObject({
      campaign: { completed, pendingDebrief: null },
    });
    await board(page, ids.length);
    await command(page, 'hub close');
    await barrel(page, true);
    await poll(page, 'npcs').toContainEqual(
      expect.objectContaining({ id: 'ida', x: -8.56, z: -18.95 }),
    );
    // Najpierw Bajt reaguje na powrót, potem przewija stałe kwestie z kampanii.
    const epilogue = 'Miasto widziało wszystko na żywo';
    await expect
      .poll(() => command(page, 'hub talk bajt'), {
        intervals: [100],
        timeout: SIM_TIMEOUT,
      })
      .toContain(epilogue);
    await expect(page.getByText(epilogue, { exact: false })).toBeVisible();
  });
  expect(errors).toEqual([]);
});
