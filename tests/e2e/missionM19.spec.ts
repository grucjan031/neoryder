import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';
import progression from '../../src/data/meta/progression.json' with { type: 'json' };

test('Pion — od kodów Masztu przez hamulec Idy do odprawy na peronie', async ({
  page,
}) => {
  test.setTimeout(420000);
  const query = (key: string) =>
    page.evaluate((k) => window.__neoryder?.query(k), key);
  const command = (line: string) =>
    page.evaluate((k) => window.__neoryder?.command(k), line);
  await page.addInitScript(() =>
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '.lil-gui {display:none!important}';
      document.head.append(style);
    }),
  );
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command('campaign complete m18-strojenie');
  await expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  type Meta = { cores: number; data: number };
  const before = (await query('meta')) as Meta;
  await command('hub open missions');
  const choice = page.locator('[data-mission="m19-pion"]');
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
  for (const [i, id] of ['start', 'bulwar', 'taras'].entries()) {
    expect(await command('mission stage ' + (i + 1))).toBe('OK');
    await expect
      .poll(() => query('mission'))
      .toMatchObject({ checkpointId: id });
  }
  await command('tp 71 0 -90 0 80');
  await waitSimSteps(page, 5);
  await command('tp 76 0 -90 0 80');
  await waitSimSteps(page, 105);
  expect(await command('lift snap')).toBe('OK');
  await expect
    .poll(async () => JSON.parse(String(await command('lift state')))[2])
    .toMatchObject({ snapped: true });
  expect(await command('mission stage 4')).toBe('OK');
  // Przeskoki etapów zostawiają zaległe kwestie; kwestia Nadii przy śluzie ma grać od razu.
  expect(await command('radio clear')).toBe('Radio wyczyszczone.');
  await command('tp 102.7 0 -90 0 130');
  await expect
    .poll(
      async () => {
        // Po otwarciu podsumowania symulacja stoi — waitSimSteps by nie wrócił.
        if (await page.locator('[data-mission-summary]').isVisible())
          return true;
        await command('kill all');
        // Śluza to przytrzymanie 2 s, potem osobne wyjście; podsumowanie czeka na kwestię Nadii.
        await command('objective done sluza');
        await command('objective done wejscie');
        // Czekamy na kroki symulacji albo na otwarcie podsumowania (wtedy symulacja staje).
        const start = await page.evaluate(() => window.__neoryder?.tick() ?? 0);
        await page.waitForFunction(
          (t) =>
            (window.__neoryder?.tick() ?? 0) > t ||
            !!document.querySelector('[data-mission-summary][open]'),
          start + 20,
          { timeout: SIM_TIMEOUT },
        );
        return page.locator('[data-mission-summary]').isVisible();
      },
      // Podsumowanie czeka na kwestię Nadii (do exitRadioMaxWaitS czasu symulacji),
      // a pod renderem programowym symulacja bywa kilka razy wolniejsza niż zegar.
      { timeout: SIM_TIMEOUT * 2 },
    )
    .toBe(true);
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  const debrief = page.locator('[data-mission-debrief="m19-pion"]');
  await expect(debrief).toBeVisible({ timeout: LOAD_TIMEOUT });
  await debrief.getByRole('button', { name: 'Zakończ rozmowę' }).click();
  await page.reload();
  await expect
    .poll(() => query('meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m19-pion']) },
    });
  const after = (await query('meta')) as Meta;
  expect(after.cores - before.cores).toBe(3 + progression.rewards.coresVictory);
  expect(after.data - before.data).toBeGreaterThanOrEqual(
    120 + progression.rewards.dataVictory,
  );
  await expect
    .poll(() => query('npcs'))
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'ida', clip: 'Sitting_Idle_Loop' }),
      ]),
    );
  expect(await command('hub talk ida')).toMatch(/^Ida: /);
});
