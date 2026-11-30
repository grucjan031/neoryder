import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';
import progression from '../../src/data/meta/progression.json' with { type: 'json' };

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder?.command(k), line);
interface Meta {
  data: number;
  cores: number;
  stats: { kills: number };
}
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
  await command(page, 'campaign complete m13-kamerton');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  const before = (await query(page, 'meta')) as Meta;
  await command(page, 'hub open missions');
  const choice = page.locator('[data-mission="m14-palacz"]');
  await expect(choice).toBeEnabled();
  await choice.click();
  await page
    .getByRole('button', { name: 'Rozpocznij misję', exact: true })
    .click();
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  await command(page, 'god');
  return before;
}
test('Palacz — po wyczyszczeniu tabletu misja kończy się porażką', async ({
  page,
}) => {
  test.setTimeout(180000);
  await launch(page);
  await page.evaluate(() => {
    window.__neoryder?.command('tablet drop');
    window.__neoryder?.command('tablet wipe 0');
  });
  await expect(page.getByRole('dialog')).toContainText('Tablet wyczyszczony', {
    timeout: SIM_TIMEOUT,
  });
});
test('Palacz — zasadzka, przejęcie rozkazu i nagrody na Kamiennej', async ({
  page,
}) => {
  test.setTimeout(360000);
  const before = await launch(page);
  await command(page, 'tp 46 4 -90 0 0');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { 'przekaznik-a': 'done' } });
  await command(page, 'tp 56 1.8 -90 0 0');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ objectives: { czujnik: 'done' } });
  await command(page, 'objective done punkt-a');
  await command(page, 'checkpoint przed-wezlem');
  await command(page, 'tp 145 0 -90 0 0');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ activeEncounters: expect.arrayContaining(['zasadzka']) });
  await command(page, 'encounter clear');
  await expect
    .poll(() => query(page, 'mission'), { timeout: SIM_TIMEOUT })
    .toMatchObject({ activeEncounters: expect.arrayContaining(['dowodca']) });
  await expect
    .poll(
      async () => {
        await command(page, 'kill all');
        return query(page, 'mission');
      },
      { timeout: SIM_TIMEOUT },
    )
    .toMatchObject({ objectives: { dowodca: 'done' } });
  await expect(page.locator('[data-countdown]')).toContainText(
    'Czyszczenie tabletu',
  );
  const { position: p } = JSON.parse(
    String(await command(page, 'tablet status')),
  );
  await command(page, `tp ${p.x} ${p.z} -90 0 ${p.y}`);
  await expect
    .poll(() => query(page, 'mission'))
    .toMatchObject({
      objectives: { tablet: 'done' },
      bonusStates: { 'szybki-zrzut': 'done' },
    });
  await expect(page.locator('[data-countdown]')).toBeHidden();
  await command(page, 'tp 189 0 -90 0 0');
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
    .click();
  await expect(page.locator('[data-mission-debrief="m14-palacz"]')).toBeVisible(
    { timeout: LOAD_TIMEOUT },
  );
  await page.reload();
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      campaign: { completed: expect.arrayContaining(['m14-palacz']) },
    });
  const after = (await query(page, 'meta')) as Meta;
  expect(after.cores - before.cores).toBe(3 + progression.rewards.coresVictory);
  expect(after.data - before.data).toBe(
    165 +
      progression.rewards.dataVictory +
      (after.stats.kills - before.stats.kills) *
        progression.rewards.dataPerKill,
  );
});
