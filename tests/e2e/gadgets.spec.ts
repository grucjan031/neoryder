import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

const command = (page: Page, line: string) =>
  page.evaluate((text) => window.__neoryder?.command(text), line);
const query = (page: Page, name: string) =>
  page.evaluate((key) => window.__neoryder?.query(key), name);

const SHOTS = process.env.GADGET_SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

async function openWeaponsTest(page: Page) {
  await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=gadgets-e2e');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'weapons-test',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await page.addStyleTag({ content: '.lil-gui { display: none !important; }' });
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
}

async function fireOnce(page: Page) {
  const before = Number(await query(page, 'shots'));
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const canvas = document.querySelector('canvas')!;
        canvas.dispatchEvent(
          new MouseEvent('mousedown', { button: 0, bubbles: true }),
        );
        const release = () => {
          window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
          resolve();
        };
        requestAnimationFrame(() => requestAnimationFrame(release));
      }),
  );
  await expect
    .poll(() => query(page, 'shots'), { timeout: SIM_TIMEOUT })
    .toBe(before + 1);
}

test('paralizator: klawisz 4, ładunek, paraliż i łańcuch (zrzut błyskawicy)', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openWeaponsTest(page);
  await page.keyboard.press('Digit4');
  await expect
    .poll(() => query(page, 'weapon'), { timeout: SIM_TIMEOUT })
    .toBe('stunner');
  await command(page, 'mod stunnerChainCoil');
  // Wstrzymanie efektu, żeby zrzut (wolny na SwiftShader) złapał łuk w trakcie życia.
  await command(page, 'vfx hold 1');
  await waitSimSteps(page, 5);
  expect(await query(page, 'gadget')).toMatchObject({
    id: 'stunner',
    remainingS: 0,
  });
  await fireOnce(page);
  const gadget = (await query(page, 'gadget')) as { remainingS: number };
  expect(gadget.remainingS).toBeGreaterThan(5);
  const statuses = (await query(page, 'dummyStatuses')) as {
    id: string;
  }[][];
  expect(statuses.some((list) => list.some((s) => s.id === 'stunned'))).toBe(
    true,
  );
  expect(await query(page, 'gadgetVfx')).toMatchObject({ stun: true });
  await shot(page, 'blyskawica-lancuch');
  await command(page, 'vfx hold 0');
  // Ponowny strzał w trakcie odnowienia nic nie robi.
  const shots = await query(page, 'shots');
  await page.keyboard.press('Digit4');
  await waitSimSteps(page, 30);
  expect(await query(page, 'shots')).toBe(shots);
  expect(errors).toEqual([]);
});

test('ER-7: fala EMP w stożku, odnowienie (zrzut fali)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openWeaponsTest(page);
  await page.keyboard.press('Digit4');
  // Komenda zmienia broń w bieżącym slocie, więc najpierw slot 4 musi być już wybrany.
  await expect
    .poll(() => query(page, 'slot'), { timeout: SIM_TIMEOUT })
    .toBe(3);
  await command(page, 'weapon empPistol');
  await expect
    .poll(() => query(page, 'weapon'), { timeout: SIM_TIMEOUT })
    .toBe('empPistol');
  await command(page, 'vfx hold 1');
  await fireOnce(page);
  await expect
    .poll(() => query(page, 'gadgetVfx'))
    .toMatchObject({ emp: true });
  await page.waitForTimeout(500);
  await shot(page, 'fala-emp');
  const gadget = (await query(page, 'gadget')) as { remainingS: number };
  expect(gadget.remainingS).toBeGreaterThan(4);
  expect(errors).toEqual([]);
});

test('warsztat i run: slot 4 w Arsenale, ikona gadżetu z pierścieniem w HUD', async ({
  page: initialPage,
}) => {
  let page = initialPage;
  test.setTimeout(10 * LOAD_TIMEOUT);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  await waitSimSteps(page, 5);
  await page.addStyleTag({ content: '.lil-gui { display: none !important; }' });
  await command(page, 'meta xp 5000');
  await command(page, 'meta data 2000');
  await command(page, 'meta data 500');
  await command(page, 'hub open workshop');
  await expect(page.locator('.hub-screen .workshop')).toBeVisible();
  await page.locator('[data-action="tab"][data-tab="weapon"]').click();

  const buyAndEquip = async (id: string, label: string) => {
    await page.locator(`[data-key="row:weapon:${id}"]`).click();
    const card = page.locator(`[data-card="weapon:${id}"]`);
    await expect(card).toHaveAttribute('data-status', 'buyable');
    const action = card.locator('[data-action="card"]');
    await action.click();
    await page.locator('dialog.ui-modal .ui-button--primary').click();
    await expect(card).toHaveAttribute('data-status', 'owned');
    await expect(action).toHaveText(label);
    await action.click();
    await expect(card).toHaveAttribute('data-equipped', 'true');
  };
  await buyAndEquip('rifle', 'Załóż w slot 2');
  await buyAndEquip('stunner', 'Załóż w slot 4');
  const strip = page.locator('[data-key="strip:gadget"]').first();
  await expect(strip).toContainText('Paralizator PZ-10');
  await expect(strip).toContainText('4');
  const section = page.locator('[data-section="gadget"]');
  await expect(section).toContainText('Paralizator PZ-10');
  // Panel przebudowuje się drugi raz po zapisie, więc element bywa podmieniony w trakcie przewijania.
  if (SHOTS) await section.evaluate((node) => node.scrollIntoView());
  await shot(page, 'arsenal-slot-4');

  await expect.poll(() => query(page, 'savePending')).not.toBe(true);
  await page.waitForTimeout(500);
  const context = page.context();
  await page.close();
  page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/?scene=run&loadout=meta&seed=gadget-e2e&debug=1&fx=lite');
  await page.waitForTimeout(15_000);
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'run',
    null,
    { timeout: 4 * LOAD_TIMEOUT },
  );
  await expect
    .poll(() => query(page, 'screen'), { timeout: 3 * LOAD_TIMEOUT })
    .toBe('map');
  await page.locator('.run-screen [data-node-id]').first().click();
  await expect
    .poll(() => query(page, 'screen'), { timeout: 3 * LOAD_TIMEOUT })
    .toBe('room');
  const state = (await query(page, 'runState')) as {
    loadout: { weapons: string[] };
  };
  expect(state.loadout.weapons).toEqual(['rifle', 'blaster', 'stunner']);
  const hud = page.locator('.hud__gadget');
  await expect(hud).toBeVisible({ timeout: SIM_TIMEOUT });
  await expect(hud).toHaveAttribute('data-ready', 'true');
  await expect(hud.locator('.hud__gadget-name')).toHaveText(
    'Paralizator PZ-10',
  );
  await command(page, 'god');
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await page.keyboard.press('Digit4');
  // Klik przed zmianą broni trafiłby w poprzedni slot, a gadżet zostałby gotowy.
  await expect(hud).toHaveClass(/hud__gadget--active/, {
    timeout: SIM_TIMEOUT,
  });
  await waitSimSteps(page, 30);
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    canvas.dispatchEvent(
      new MouseEvent('mousedown', { button: 0, bubbles: true }),
    );
    requestAnimationFrame(() =>
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })),
    );
  });
  await expect(hud).toHaveAttribute('data-ready', 'false', {
    timeout: SIM_TIMEOUT,
  });
  await expect(hud.locator('.hud__gadget-time')).toContainText('s');
  await page.addStyleTag({ content: '.lil-gui { display: none !important; }' });
  await shot(page, 'hud-pierscien');
  if (SHOTS)
    await page
      .locator('.hud__weapon')
      .screenshot({ path: `${SHOTS}/hud-gadzet-blok.png` });
  expect(errors).toEqual([]);
});
