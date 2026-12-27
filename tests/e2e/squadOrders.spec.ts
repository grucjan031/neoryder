import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { SquadOrder } from '../../src/allies/orders';
import type { AllySnapshot } from '../../src/allies/ally';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

const query = <T>(page: Page, name: string) =>
  page.evaluate((n) => window.__neoryder?.query(n), name) as Promise<T>;
const command = (page: Page, line: string) =>
  page.evaluate((l) => window.__neoryder?.command(l), line);
const order = (page: Page) => query<SquadOrder>(page, 'squadOrder');

test('ally-test: celownik wskazuje cel ostrzału, punkt zbiórki i osłonę', async ({
  page,
}) => {
  test.setTimeout(8 * SIM_TIMEOUT);
  await page.goto('/?scene=ally-test&debug=1&fx=lite&seed=orders');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('ally-test');
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 600, y: 400 } });
  await expect
    .poll(() => page.evaluate(() => document.pointerLockElement?.tagName))
    .toBe('CANVAS');
  for (const line of [
    'god',
    'ally waves off',
    'kill all',
    'tp 0 8',
    'look 0 -18',
  ])
    await command(page, line);
  const current = page.locator('.squad-hud__order-current');
  const hint = page.locator('.squad-hud__order-hint');
  await expect(current).toHaveText('Drużyna // za mną');
  await expect(hint.locator('kbd')).toHaveText('T');
  await expect(hint).toHaveText('T Idź tutaj');
  await page.keyboard.press('KeyT');
  await expect.poll(async () => (await order(page)).order).toBe('move');
  const move = await order(page);
  if (move.order !== 'move') throw new Error('Brak punktu zbiórki');
  await expect(current).toHaveText('Drużyna // na pozycję');
  await expect
    .poll(
      async () =>
        Math.max(
          ...(await query<AllySnapshot[]>(page, 'allies')).map((a) =>
            Math.hypot(
              a.position.x - move.point.x,
              a.position.z - move.point.z,
            ),
          ),
        ),
      { timeout: SIM_TIMEOUT },
    )
    .toBeLessThan(3);

  await command(page, 'look 0 85');
  for (const [label, expected] of [
    ['Za mną', 'follow'],
    ['Osłaniaj mnie', 'cover'],
    ['Za mną', 'follow'],
  ]) {
    await expect(hint).toHaveText(`T ${label}`);
    await page.keyboard.press('KeyT');
    await expect.poll(async () => (await order(page)).order).toBe(expected);
  }

  // Nieruchomy cel pozostaje w celowniku między odczytem HUD a naciśnięciem T.
  await command(page, 'timescale 0.15');
  await command(page, 'look 0 -7');
  const kills = await query<number>(page, 'allyKills');
  await command(page, 'spawn turret');
  await expect(hint).toHaveText('T Skup ogień');
  await page.keyboard.press('KeyT');
  await expect.poll(async () => (await order(page)).order).toBe('focus');
  await expect(current).toHaveText('Drużyna // skupiony ogień');
  await command(page, 'timescale 1');
  await expect
    .poll(() => query<number>(page, 'allyKills'), { timeout: 3 * SIM_TIMEOUT })
    .toBe(kills + 1);
  expect(await query(page, 'enemies')).toBe(0);
  // Drużyna porzuca martwy cel w następnym kroku symulacji.
  await expect.poll(() => order(page)).toEqual({ order: 'follow' });
});
