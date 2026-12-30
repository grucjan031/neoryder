import { expect, test, type Page } from '@playwright/test';
import { openMissionBriefing, LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder?.command(k), line);

async function launch(page: Page) {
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
  await command(page, 'campaign complete m19-pion');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await command(page, 'hub open missions');
  const choice = page.locator('[data-mission="m20-cisza"]');
  await expect(choice).toBeEnabled();
  await openMissionBriefing(page, choice);
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command(page, 'god');
  await page.getByLabel('Scena NEORYDER').click();
}

test('Cisza — od śluzy do transmisji i powrotu na Kamienną', async ({
  page,
}) => {
  test.setTimeout(360000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await launch(page);
  await command(page, 'cisza phase 1');
  await command(page, 'cisza phase 2');
  await command(page, 'tp 0 0 -90 0 0');
  await page.keyboard.down('e');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { nosnik: 'done' } });
  await page.keyboard.up('e');
  await command(page, 'transfer done');
  await expect
    .poll(() => query(page, 'mission'))
    .toMatchObject({ objectives: { transfer: 'done' } });
  await command(page, 'objective done rdzen');
  // Przeskoki etapów zostawiają zaległe kwestie; rozmowa w biurze ma grać od razu.
  expect(await command(page, 'radio clear')).toBe('Radio wyczyszczone.');
  await command(page, 'tp 17.5 0 -90 0 0');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { transmisja: 'done' } });
  await expect(page.locator('.mission-radio')).toContainText(
    'Koniec przekazu.',
    { timeout: 210000 },
  );
  await expect(page.locator('[data-mission-summary]')).toBeHidden();
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: 240000,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(page.locator('[data-mission-debrief="m20-cisza"]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page.getByRole('button', { name: 'Zakończ rozmowę' }).click();
  await page.reload();
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m20-cisza']) },
    });
  expect(errors).toEqual([]);
});
