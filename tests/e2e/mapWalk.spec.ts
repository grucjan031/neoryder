import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

// Kadry kontrolne audytu z 29 XII, z rzeczywistą kapsułą gracza.
for (const [map, x, z, yaw, pitch, floor] of [
  ['run12', -5, 15.8, 0, 14, 0],
  ['run13', -0.6, -34.2, 58, -6, 0],
  ['run14', 2.2, 11.8, -43, -10, 0],
  ['run15', 14.2, -0.8, -125, -12, 0.45],
  ['run16', -2.2, 7.6, -51, -16, -5],
  ['run17', 25.5, 13.5, 180, -4, 0],
  ['run18', 3.5, -10.3, 0, -5, 3.6],
  ['run19', 7.2, -8.5, 48, -3, 0],
  ['run20', 12.2, -7.2, 39, -14, 7.2],
  ['run21', 6.9, 6.3, 174, -4, 0],
  ['run22', 14.5, 15.7, 0, 0, 0],
  ['run23', 20.12, -19.08, -9, -5, 0],
  ['run24', 2.63, -3.97, -27, -4, 3.7],
  ['run25', -16.08, -10.85, 0, 18, 0],
  ['run26', -25.43, -1.23, 90, 0, 0],
  ['run27', -3.02, -7.38, 0, 12, 0],
] as const) {
  test(`${map} — stabilne podłoże w punkcie audytu`, async ({ page }) => {
    await page.goto(`/?scene=map-walk&map=${map}&debug=1&fx=lite`);
    await expect
      .poll(() => page.evaluate(() => window.__neoryder?.query('walkMap')), {
        timeout: LOAD_TIMEOUT,
      })
      .toBe(map);
    await waitSimSteps(page, 10);
    const cmd = `tp ${x} ${z} ${yaw} ${pitch} ${floor}`;
    expect(await page.evaluate((c) => window.__neoryder!.command(c), cmd)).toBe(
      `Gracz: ${x}, ${z}`,
    );
    await waitSimSteps(page, 60);
    const p = (await page.evaluate(() =>
      window.__neoryder!.query('playerPos'),
    )) as { x: number; y: number; z: number };
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.5);
    expect(p.y).toBeGreaterThanOrEqual(floor);
    expect(p.y).toBeLessThan(floor + 1.5);
    await page.screenshot({ path: `test-results/map-walk-${map}.png` });
  });
}

// TODO: tymczasowy test zakładki „Testy map” — usunąć razem z nią po audycie map.
test('menu → Testy map → mapa: gracz na ziemi, bez wrogów', async ({
  page,
}) => {
  await page.goto('/?debug=1&fx=lite');
  await page.getByRole('button', { name: 'Testy map' }).click();
  await expect(page.getByRole('heading', { name: 'Testy map' })).toBeVisible();
  await expect(page.locator('[data-map-id="m01-maszty"]')).toBeVisible();
  await expect(page.locator('[data-map-id="bossRoom"]')).toBeVisible();
  await page.locator('[data-map-id="bossRoom"]').click();
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('walkMap')), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('bossRoom');
  await waitSimSteps(page, 90);
  expect(await page.evaluate(() => window.__neoryder!.query('enemies'))).toBe(
    0,
  );
  const pos = (await page.evaluate(() =>
    window.__neoryder!.query('playerPos'),
  )) as { y: number };
  expect(pos.y).toBeLessThan(2);
  await page.screenshot({ path: 'test-results/map-walk-bossRoom.png' });
});

test('misja m01-maszty ładuje się bez wrogów', async ({ page }) => {
  await page.goto('/?scene=map-walk&map=m01-maszty&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.query('walkMap')), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('m01-maszty');
  await waitSimSteps(page, 300);
  expect(await page.evaluate(() => window.__neoryder!.query('enemies'))).toBe(
    0,
  );
  const pos = (await page.evaluate(() =>
    window.__neoryder!.query('playerPos'),
  )) as { y: number };
  expect(pos.y).toBeLessThan(2);
  await page.screenshot({ path: 'test-results/map-walk-m01.png' });
});

for (const expanded of [false, true]) {
  const variant = expanded ? 'hideout-expanded' : 'hideout';
  test(variant + ' — przejście przy namiotach obozu', async ({ page }) => {
    const params = expanded ? '&upgrades=all&strength=384' : '&strength=0';
    await page.goto('/?scene=hub&debug=1&fx=lite' + params);
    await expect
      .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
        timeout: LOAD_TIMEOUT,
      })
      .toBe('hub');
    await waitSimSteps(page, 10);
    await page.evaluate(() =>
      window.__neoryder!.command('hub tp -39.2 23 180 0 -4.8'),
    );
    await waitSimSteps(page, 30);
    await page.screenshot({
      path: 'test-results/map-walk-' + variant + '.png',
    });
    await page.keyboard.down('w');
    await waitSimSteps(page, 90);
    await page.keyboard.up('w');
    const p = (await page.evaluate(() =>
      window.__neoryder!.query('playerPos'),
    )) as { x: number; y: number; z: number };
    expect(p.z).toBeGreaterThan(27);
    expect(p.y).toBeCloseTo(-3.9, 0);
  });
}
