import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT } from './helpers';

for (const [id, giver, offer, gate, goals, reaction] of [
  [
    'z01-lewy-prad',
    'iga',
    'robotę',
    'm03-list-przewozowy',
    ['licznik-1', 'licznik-2', 'licznik-3', 'powrot'],
    'obie pompy',
  ],
  [
    'z04-druga-kopia',
    'bajt',
    'robotę',
    'm10-archiwum',
    ['wejscie', 'powielacz', 'transfer'],
    'Kartka z numerami',
  ],
  // Korzysta z geometrii M15, czyli z układu kryjówki: pilnuje, że przebudowa jej nie zepsuła.
  [
    'z06-przed-switem',
    'lena',
    'Zlecenie wpiszę na tablicę',
    'm16-sala-monitorow',
    ['sygnal-1', 'sygnal-2', 'sygnal-3'],
    'Zostawiłam magnetofon',
  ],
] as const) {
  test(id + ' od rozmowy do powrotu', async ({ page }) => {
    const command = (line: string) =>
      page.evaluate((s) => window.__neoryder?.command(s), line);
    const ready = (screen: string) =>
      expect
        .poll(
          () =>
            page
              .evaluate(() => window.__neoryder?.query('screen'))
              .catch(() => undefined),
          { timeout: LOAD_TIMEOUT },
        )
        .toBe(screen);
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = '.lil-gui { display: none !important; }';
        document.head.append(style);
      });
    });
    await page.goto('/?scene=hub&debug=1&fx=lite');
    await expect
      .poll(() => page.evaluate(() => !!window.__neoryder?.query('meta')), {
        timeout: LOAD_TIMEOUT,
      })
      .toBe(true);
    await command('hub campaign ' + gate);
    await page.waitForURL('**/*campaign=*');
    await expect
      .poll(() => page.evaluate(() => !!window.__neoryder?.query('meta')), {
        timeout: LOAD_TIMEOUT,
      })
      .toBe(true);
    await command('hub open missions');
    const card = page.locator('[data-mission="' + id + '"]');
    await expect(card).toBeHidden();
    await command('hub close');
    expect(await command('hub talk ' + giver)).toContain(offer);
    await command('hub open missions');
    await expect(card).toBeVisible();
    if (giver === 'iga') {
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: test.info().outputPath('tablica-zlecen.png'),
      });
    }
    await card.click();
    await expect(page.locator('.mission-card')).toHaveAttribute(
      'data-selection',
      id,
    );
    await page
      .getByRole('button', { name: 'Rozpocznij od odprawy', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Rozpocznij misję', exact: true })
      .click();
    await ready('playing');
    await command('god');
    for (const goal of goals)
      expect(await command('objective done ' + goal)).toBe('Cel ukończony.');
    await page
      .getByRole('button', { name: 'Wróć do kryjówki', exact: true })
      .click({ timeout: LOAD_TIMEOUT });
    await expect(
      page.locator('[data-mission-debrief="' + id + '"]'),
    ).toBeVisible({ timeout: LOAD_TIMEOUT });
    await page.getByRole('button', { name: 'Zakończ rozmowę' }).click();
    await expect(page.locator('[data-mission-debrief]')).toBeHidden();
    expect(await command('hub talk ' + giver)).toContain(reaction);
    expect(
      await page.evaluate(() => window.__neoryder?.query('meta')),
    ).toMatchObject({
      campaign: { completed: [] },
      sideMissions: { accepted: [id], completed: [id] },
    });
  });
}
