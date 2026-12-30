import { expect, test, type Page, type Locator } from '@playwright/test';
import data from '../../src/data/ui/soundCaptions.json' with { type: 'json' };
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

async function activate(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let n = 0; n < 100; n++) {
    if (await target.evaluate((node) => node === document.activeElement)) {
      await page.keyboard.press('Enter');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error('Fokus nie dotarł do ' + target);
}
/** Obwódka elementu z fokusem i jego znacznik. */
const focusRing = (page: Page) =>
  page.evaluate(() => {
    const node = document.activeElement!;
    const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(node);
    return { tag: node.tagName, outlineStyle, outlineWidth, boxShadow };
  });
const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key);
const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);

test('Klawiatura od menu do misji i ustawień pauzy', async ({ page }) => {
  await page.goto('/?debug=1&fx=lite');
  const hideout = page.getByRole('button', { name: 'Kryjówka', exact: true });
  await expect(hideout).toBeVisible();
  await page.keyboard.press('Tab');
  // Menu z klawiatury pokazuje fokus, a płótno gry (niżej) nie.
  const menuRing = await focusRing(page);
  expect(menuRing.tag).not.toBe('CANVAS');
  // Przyciski menu rysują fokus cieniem do wewnątrz, bo ścięte rogi przycięłyby outline.
  expect(menuRing.boxShadow).toContain('3px inset');
  await activate(page, hideout);
  await page.waitForURL(/scene=hub/);
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  await page.keyboard.press('m');
  await activate(
    page,
    page
      .locator('.hub-map')
      .getByRole('button', { name: 'MISJE', exact: true }),
  );
  await expect(page.locator('.hub-screen')).toBeVisible();

  await activate(
    page,
    page.getByRole('button', { name: 'Rozpocznij od odprawy', exact: true }),
  );
  await activate(
    page,
    page.getByRole('button', { name: 'Rozpocznij misję', exact: true }),
  );
  await page.waitForURL(/scene=mission/);
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  const start = await query(page, 'playerPos');
  const look = await query(page, 'playerLook');
  await page.keyboard.down('w');
  await page.keyboard.down('ArrowRight');
  await waitSimSteps(page, 120);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('w');
  await page.locator('canvas[tabindex]').focus();
  await page.keyboard.press('w');
  expect(await focusRing(page)).toMatchObject({
    tag: 'CANVAS',
    outlineStyle: 'none',
  });
  expect(await query(page, 'playerPos')).not.toEqual(start);
  expect(await query(page, 'playerLook')).not.toEqual(look);
  await page.keyboard.press('Escape');
  await activate(
    page,
    page.locator('.pause-menu').getByRole('button', { name: 'Ustawienia' }),
  );
  await page.keyboard.press('End');
  const toggle = page.getByRole('switch', { name: 'Napisy dźwięków' });
  await activate(page, toggle);
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  await page.keyboard.press('Escape');
  await expect(page.locator('.pause-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pause-menu')).toBeHidden();
});

test('Na czas i powrót z podsumowania przez Escape', async ({ page }) => {
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command(page, 'campaign complete m01-maszty');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'meta'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await command(page, 'hub open missions');
  await expect(
    page.locator('[data-mission="m02-punkt-kontrolny"]'),
  ).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-mission="m01-maszty"]')).toBeFocused();
  await activate(page, page.getByRole('button', { name: 'Na czas · Maszty' }));
  await expect(page.locator('[data-speedrun-clock]')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  expect(await command(page, 'speedrun finish')).toBe('Koniec próby.');
  await expect(page.locator('[data-speedrun-summary]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForURL(/scene=hub/);
});

test('Plan kryjówki, zakładki warsztatu i osiągnięcia z klawiatury', async ({
  page,
}) => {
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  const map = page.locator('.hub-map');
  const station = page.locator('.hub-screen');
  await page.keyboard.press('m');
  await activate(
    page,
    map.getByRole('button', { name: 'WARSZTAT', exact: true }),
  );
  await activate(page, station.getByRole('tab', { selected: true }));
  await page.keyboard.press('Home');
  for (const id of [
    'weapon',
    'module',
    'equipment',
    'unlocks',
    'builds',
    'squad',
  ]) {
    await expect(station.getByRole('tab', { selected: true })).toHaveAttribute(
      'data-tab',
      id,
    );
    await page.keyboard.press('ArrowDown');
  }
  await page.keyboard.press('Escape');
  await expect(station).toBeHidden();
  await page.keyboard.press('m');
  await activate(
    page,
    map.getByRole('button', { name: 'TALENTY', exact: true }),
  );
  await activate(page, station.getByRole('tab', { selected: true }));
  await page.keyboard.press('End');
  await expect(station.getByRole('tab', { selected: true })).toHaveAttribute(
    'data-tab',
    'achievements',
  );
  await page.keyboard.press('Tab');
  await expect(station.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Escape');
  await expect(station).toBeHidden();
  await page.keyboard.press('m');
  await activate(
    page,
    map.getByRole('button', { name: 'REZONANS', exact: true }),
  );
  const tiles = station.locator('.mentor__tile');
  await tiles.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tiles.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(station).toBeHidden();
});

for (const scene of ['freeplay', 'endless']) {
  test(`Escape wraca z wyboru zestawu do kryjówki w ${scene}`, async ({
    page,
  }) => {
    await page.goto(`/?scene=${scene}&debug=1&fx=lite`);
    const back = page.getByRole('button', { name: 'Wróć do kryjówki' });
    await expect(back).toBeVisible({ timeout: LOAD_TIMEOUT });
    await page.keyboard.press('Escape');
    await page.waitForURL(/scene=hub/);
  });
}

test('Alarm przy wyciszonej grze', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'neoryder.settings',
      JSON.stringify({
        masterVolume: 0,
        accessibility: { soundCaptions: true, captionSize: '100' },
      }),
    ),
  );
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  for (const id of [
    'm01-maszty',
    'm02-punkt-kontrolny',
    'm03-list-przewozowy',
    'm04-ladunek-klasy-k',
    'm06-odlewnia',
  ])
    await command(page, 'campaign complete ' + id);
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto('/?scene=mission&mission=m07-nocny-dyzur&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
  expect(await command(page, 'alarm przychodnia')).toBe('Alarm ogłoszony.');
  await expect(page.locator('.sound-captions')).toContainText(data.alarm.text);
});
