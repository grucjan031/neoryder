import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

async function open(page: Page, scene: string) {
  await page.goto(`/?scene=${scene}&debug=1&fx=lite`);
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe(scene);
  await waitSimSteps(page, 2);
}

const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);
const query = (page: Page, key: string) =>
  page.evaluate((value) => window.__neoryder?.query(value), key);

test('warsztat rozlicza XP Szrona i trwale zakłada kupione płyty', async ({
  page,
}) => {
  test.setTimeout(4 * LOAD_TIMEOUT);
  await open(page, 'hub');
  await page.addStyleTag({ content: '.lil-gui { display: none !important; }' });
  await command(page, 'meta data 500');
  await command(page, 'hub open workshop');
  await page.getByRole('tab', { name: 'Drużyna' }).click();
  const card = page.locator('#workshop-pane-squad [data-ally="szron"]');
  await expect(card).toContainText('Poziom 1');
  await command(page, 'ally xp szron 400');
  await expect(card).toContainText('Poziom 3');
  await expect(card.locator('[data-ability="tarczaPolowa"]')).toContainText(
    'Odblokowana',
  );
  const plates = card.getByRole('button', { name: /Płyty balistyczne/ });
  await expect(plates).toContainText('Kup');
  await plates.click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Kup', exact: true })
    .click();
  await expect(plates).toContainText('Załóż');
  await plates.click();
  await expect(plates).toContainText('Zdejmij');
  await page.reload();
  await expect
    .poll(() => query(page, 'allyProgress'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({
      szron: { xp: 400, level: 3, gear: 'plytyBalistyczne' },
    });
});

test('ally-test wywołuje barierę Szrona i oznaczenie wroga przez Nadię', async ({
  page,
}) => {
  test.setTimeout(3 * LOAD_TIMEOUT);
  await open(page, 'ally-test');
  await command(page, 'god');
  await command(page, 'ally waves off');
  await command(page, 'spawn shielder');
  await command(page, 'ally ability szron tarczaPolowa');
  expect(await query(page, 'allyBarrier')).toBe(true);
  await command(page, 'ally ability nadia namiar');
  expect(await query(page, 'allyMarked')).toEqual(
    expect.arrayContaining([expect.any(Number)]),
  );
});
