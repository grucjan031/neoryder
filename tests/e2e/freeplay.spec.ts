import { expect, test, type Page } from '@playwright/test';
import { continueRoom, LOAD_TIMEOUT } from './helpers';
import darkness from '../../src/data/mutators/darkness.json' with { type: 'json' };
import fast from '../../src/data/mutators/fast-enemies.json' with { type: 'json' };
import ammo from '../../src/data/mutators/limited-ammo.json' with { type: 'json' };
import gravity from '../../src/data/mutators/low-gravity.json' with { type: 'json' };

const command = (page: Page, line: string) =>
  page.evaluate((s) => window.__neoryder?.command(s), line);
const ready = (page: Page, key: string) =>
  expect.poll(() => page.evaluate((k) => window.__neoryder?.query(k), key), {
    timeout: LOAD_TIMEOUT,
  });
async function board(page: Page) {
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await ready(page, 'meta').toBeTruthy();
  await command(page, 'hub open missions');
  return page.locator('[data-mode=freeplay]');
}

test('tablica blokuje freeplay przed ukończeniem kampanii', async ({
  page,
}) => {
  const card = await board(page);
  await expect(card).toBeDisabled();
  await expect(card).toContainText('Po ukończeniu kampanii');
});

test('po finale tablica otwiera freeplay z drużyną, zagrożeniem i dwoma mutatorami', async ({
  page,
}) => {
  await page.goto('/?scene=run&debug=1&fx=lite');
  await ready(page, 'screen').toBe('map');
  expect(await command(page, 'campaign complete m20-cisza')).toBe(
    'Zapis kampanii zlecony.',
  );
  await ready(page, 'savePending').toBe(false);
  const card = await board(page);
  await expect(card).toBeEnabled();
  await card.click();
  await expect(page.locator('.mission-card')).toHaveAttribute(
    'data-selection',
    'freeplay',
  );
  await page.locator('[data-action=start-run]').click();
  await expect(page).toHaveURL(/scene=freeplay/);
  await expect(page.locator('.build-select .squad-picker')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page.locator('[data-loadout=blade]').click();
  await command(page, 'god');
  expect(await command(page, 'endless wave 15')).toBe('Fala 15.');
  const hud = page.locator('.hud__arena-mutator');
  await expect(page.locator('.hud__wave')).toContainText(
    'Zagrożenie III · Rój',
  );
  await expect(hud).toBeVisible();
  const caption = (await hud.textContent()) ?? '';
  expect(
    [darkness, fast, ammo, gravity].filter((m) => caption.includes(m.name)),
  ).toHaveLength(2);
});

for (const [profile, title] of [
  ['freeplay', 'Freeplay: Strefa bez końca'],
  ['endless', 'Nieskończona strefa'],
] as const)
  test(`${profile}: śmierć kończy próbę i zapisuje wyróżniony wynik`, async ({
    page,
  }) => {
    await page.goto(`/?scene=${profile}&debug=1&seed=r11&fx=lite`);
    await page.locator('[data-loadout=blade]').click({ timeout: LOAD_TIMEOUT });
    await command(page, 'timescale 4');
    await continueRoom(page);
    await expect(
      page.locator('.endless-board [aria-current=true]'),
    ).toBeVisible({
      timeout: 180_000,
    });
    const table = page.getByRole('table', { name: 'Lokalna tabela wyników' });
    await expect(table.getByRole('columnheader')).toHaveText([
      '#',
      'Fale',
      'Zagrożenie',
      'Czas',
      'Ekwipunek',
      'Drużyna',
      'Data',
    ]);
    const cells = table.locator('tr[aria-current=true] td');
    await expect(cells.nth(3)).toHaveText(/^\d+:\d{2}$/);
    const time = await cells.nth(3).innerText();
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Miejsce 1 z 10')).toBeVisible();
    await expect(page.getByText('NOWY REKORD')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Jeszcze raz' }),
    ).toBeFocused();
    await page.reload();
    await expect(page.locator('.build-select')).toContainText(
      `Rekord · 0 fal · ${time}`,
      {
        timeout: LOAD_TIMEOUT,
      },
    );
  });
