import { test, expect, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';
import pending from './data/localizationZ2.json' with { type: 'json' };
import residents from '../../src/data/hub/npcs.pl.json' with { type: 'json' };

async function englishScreen(
  page: Page,
  screen: Exclude<keyof typeof pending, 'chatterScreens'>,
) {
  const text = await page.locator('body').innerText();
  let ui = text;
  for (const line of pending[screen])
    ui = ui.replaceAll(line, '').replaceAll(line.toUpperCase(), '');
  if (pending.chatterScreens.includes(screen)) {
    for (const conversation of residents.conversations) {
      for (const { text } of conversation.lines) ui = ui.replaceAll(text, '');
    }
  }
  expect
    .soft(
      ui.split('\n').filter((line) => /[ąćęłńóśźż]/iu.test(line)),
      screen,
    )
    .toEqual([]);
}
const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);

test('angielski interfejs od menu przez odprawę do pauzy w misji', async ({
  page,
}) => {
  const shot = async (name: string) => {
    if (process.env.R26_SHOTS)
      await page.screenshot({
        path: process.env.R26_SHOTS + '/' + name + '.png',
      });
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en&fx=lite');
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
  await englishScreen(page, 'menu');
  await shot('menu');
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const tab of [
    'Gameplay',
    'Graphics',
    'Audio',
    'Keyboard controls',
    'Gamepad controls',
    'Accessibility',
  ]) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await englishScreen(page, 'settings');
    if (tab === 'Gameplay') await shot('settings');
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Hideout' }).click();
  await expect(page).toHaveURL(/scene=hub/);
  await page.waitForSelector('canvas', { timeout: LOAD_TIMEOUT });
  await englishScreen(page, 'hub');
  const url = new URL(page.url());
  url.searchParams.set('debug', '1');
  await page.goto(url.href);
  // Panel deweloperski służy wyłącznie do dojścia do stacji i zakończenia misji.
  await page.addStyleTag({ content: '.lil-gui { display:none!important }' });
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'hub',
    undefined,
    { timeout: LOAD_TIMEOUT },
  );
  await waitSimSteps(page, 5);
  await englishScreen(page, 'hub');
  await command(page, 'hub open missions');
  const mission = page.locator('[data-mission="m01-maszty"]');
  await expect(mission).toBeVisible();
  await englishScreen(page, 'board');
  await shot('board');
  await mission.click();
  await expect(page.locator('[data-mission-briefing]')).toBeVisible();
  await englishScreen(page, 'briefing');
  await page
    .getByRole('button', { name: 'Start mission', exact: true })
    .click();
  await page.waitForFunction(
    () => window.__neoryder?.query('screen') === 'playing',
    undefined,
    { timeout: LOAD_TIMEOUT },
  );
  await page.addStyleTag({ content: '.lil-gui { display:none!important }' });
  await command(page, 'god');
  await waitSimSteps(page, 120);
  await expect(page.locator('.mission-hint')).toContainText('Move');
  await englishScreen(page, 'hud');
  await shot('hud');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Resume', exact: true }),
  ).toBeVisible();
  await englishScreen(page, 'pause');
  await expect(page.locator('.pause-menu')).toContainText('ISKRA // PAUSED');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  for (const id of ['mast-1', 'mast-2', 'helix', 'mast-3', 'exit'])
    await command(page, 'objective done ' + id);
  await expect(page.locator('[data-mission-summary]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await expect(page.locator('[data-mission-summary]')).toContainText(
    'Mission complete',
  );
  await shot('summary');
});

test('potwierdzenie zmiany języka przeładowuje menu w obie strony', async ({
  page,
}) => {
  await page.goto('/?fx=lite');
  for (const [settings, option, confirm, lang] of [
    ['Ustawienia', 'English', 'Potwierdź', 'en'],
    ['Settings', 'Polski', 'Confirm', 'pl'],
  ]) {
    await page.getByRole('button', { name: settings }).click();
    await page.locator('[data-setting="language"]').click();
    await page.getByRole('option', { name: option, exact: true }).click();
    if (lang === 'en') {
      await page
        .getByRole('dialog')
        .last()
        .getByRole('button', { name: 'Anuluj', exact: true })
        .click();
      await expect(page.locator('[data-setting="language"]')).toHaveText(
        'Polski',
      );
      await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
      await page.locator('[data-setting="language"]').click();
      await page.getByRole('option', { name: option, exact: true }).click();
    }
    await Promise.all([
      page.waitForNavigation(),
      page
        .getByRole('dialog')
        .last()
        .getByRole('button', { name: confirm, exact: true })
        .click(),
    ]);
    await expect(page.locator('html')).toHaveAttribute('lang', lang!);
    expect(
      await page.evaluate(() => localStorage.getItem('neoryder:lang')),
    ).toBe(lang);
    await expect(
      page.getByRole('button', {
        name: lang === 'en' ? 'Settings' : 'Ustawienia',
      }),
    ).toBeVisible();
  }
});
