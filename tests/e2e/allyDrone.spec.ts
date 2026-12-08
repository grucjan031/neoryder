import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);
const shot = (page: Page, name: string) =>
  page.screenshot({ path: 'artifacts/bronie-z5/' + name + '.png' });
async function open(page: Page, scene: string) {
  await page.goto('/?scene=' + scene + '&debug=1&fx=lite&seed=b-z5');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe(scene);
  await page.addStyleTag({ content: '.lil-gui {display:none!important}' });
  await waitSimSteps(page, 2);
}
test('zakup, trzy rdzenie, działanie w pokoju i zestrzelenie', async ({
  page,
}) => {
  test.setTimeout(8 * LOAD_TIMEOUT);
  await open(page, 'hub');
  await command(page, 'meta xp 200');
  await command(page, 'meta data 500');
  await command(page, 'hub open workshop');
  await page.locator('[data-tab="drone"][role="tab"]').click();
  await page.locator('button[data-key="drone:base"]').click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Kup', exact: true })
    .click();
  await expect(page.locator('button[data-key="drone:base"]')).toBeDisabled();
  await command(page, 'meta unlock all');
  await page.locator('[role="tab"][data-tab="squad"]').click();
  await page.locator('[role="tab"][data-tab="drone"]').click();
  for (const role of ['hunter', 'gunship', 'medic']) {
    const core = page.locator('button[data-key="droneModule:' + role + '"]');
    if (role !== 'hunter') await core.click();
    await expect(core).toBeDisabled();
    await shot(page, 'warsztat-' + role);
  }
  await open(page, 'drone-test');
  expect(JSON.parse(String(await command(page, 'drone status'))).role).toBe(
    'medic',
  );
  for (const role of ['hunter', 'gunship', 'medic']) {
    await command(page, 'drone role ' + role);
    if (role === 'medic') await command(page, 'hurt 45');
    await page.waitForFunction(
      () => {
        const api = window.__neoryder;
        const state = JSON.parse(String(api?.command('drone status')));
        if (!state?.activeBeam) return false;
        const pos = api?.query('playerPos') as {
          x: number;
          y: number;
          z: number;
        };
        const end = state.beam ?? state.position;
        const mid = {
          x: (end.x + state.position.x) / 2,
          y: (end.y + state.position.y) / 2,
          z: (end.z + state.position.z) / 2,
        };
        const dx = mid.x - pos.x;
        const dz = mid.z - pos.z;
        const yaw = (Math.atan2(-dx, -dz) * 180) / Math.PI;
        const pitch =
          (Math.atan2(mid.y - (pos.y + 1.6), Math.hypot(dx, dz)) * 180) /
          Math.PI;
        api?.command('look ' + yaw + ' ' + pitch);
        api?.command('timescale 0.02');
        return true;
      },
      undefined,
      { timeout: LOAD_TIMEOUT },
    );
    await shot(page, 'akcja-' + role);
    await command(page, 'timescale 1');
  }
  expect(JSON.parse(String(await command(page, 'drone kill')))).toMatchObject({
    hp: 0,
    role: 'medic',
  });
  await expect(page.locator('.squad-hud')).toContainText('Naprawa');
});
