import { expect, test } from '@playwright/test';
import bulwarSector from '../../src/data/sectors/bulwar.json' with { type: 'json' };
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

test('zestaw wrogów Bulwaru (podgląd sector=bulwar) zostaje po wznowieniu runu', async ({
  page,
}) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const query = (key: string) =>
    page.evaluate((k) => window.__neoryder?.query(k), key);
  const command = (line: string) =>
    page.evaluate((s) => window.__neoryder?.command(s), line);
  await page.goto('/?scene=run&sector=bulwar&seed=bulwar-38&debug=1&fx=lite');
  await expect
    .poll(() => query('map'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({ sectorId: 'bulwar' });
  await expect.poll(() => query('savePending')).toBe(false);
  await page.goto('/?scene=run&continue=1&debug=1&fx=lite');
  await expect
    .poll(() => query('runState'), { timeout: LOAD_TIMEOUT })
    .toMatchObject({ sectorId: 'bulwar', map: { sectorId: 'bulwar' } });
  await expect(page.locator('.sector-map__info')).toHaveText('Seed: bulwar-38');
  expect(await command('god')).toBe('Nieśmiertelność w runie: włączona');
  await page.locator('[data-node-id=L1N1]').click();
  await expect
    .poll(() => query('room'), { timeout: LOAD_TIMEOUT })
    .toEqual(expect.any(String));
  expect(bulwarSector.roomPools.combat).toContain(await query('room'));
  await expect
    .poll(() => query('spawnLog'), { timeout: SIM_TIMEOUT })
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ enemy: 'helixGuard' }),
      ]),
    );
  expect(await query('runError')).toBeNull();
  expect(errors).toEqual([]);
});
