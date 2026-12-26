import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

const command = (page: Page, line: string) =>
  page.evaluate((s) => window.__neoryder?.command(s), line);
const query = (page: Page, key: string) =>
  page.evaluate((s) => window.__neoryder?.query(s), key);

async function openStation(page: Page, station: string) {
  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
  await page.addStyleTag({ content: '.lil-gui { display:none !important }' });
  await command(page, `hub open ${station}`);
}

/** Wróg schodzi z linii strzału, więc celownik prowadzi jego tułów. */
async function aimAtEnemy(page: Page) {
  await page.evaluate(() => {
    const game = window.__neoryder!;
    type Point = { x: number; y: number; z: number };
    const { targets } = game.query('botTargets') as { targets: Point[] };
    const eye = game.query('playerPos') as Point;
    const target = targets[0];
    if (!target) return;
    const dx = target.x - eye.x;
    const dz = target.z - eye.z;
    // `playerPos` to środek kapsuły, oczy są 0,75 m wyżej; cel jest 0,35 m pod środkiem głowy.
    const dy = target.y - 0.35 - (eye.y + 0.75);
    const deg = 180 / Math.PI;
    const yaw = Math.atan2(-dx, -dz) * deg;
    const pitch = Math.atan2(dy, Math.hypot(dx, dz)) * deg;
    game.command(`look ${yaw} ${pitch}`);
  });
}

test('wejście z poligonu, pomiar trafień i walka ze strzelcem', async ({
  page,
}) => {
  await openStation(page, 'arena');
  const enteredAt = Date.now();
  await page.getByRole('button', { name: /Strzelnica/ }).click();
  await expect(page.getByTestId('range-hud')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await command(page, 'look 0 0');
  await waitSimSteps(page, 5);
  const info = (await query(page, 'renderInfo')) as { calls: number };
  console.log(`Strzelnica, fx=lite, 1280×720, calls=${info.calls}`);
  expect(info.calls).toBeGreaterThan(0);
  await page.mouse.down();
  await expect(page.getByTestId('range-hud')).toContainText(/DPS\s+[1-9]/, {
    timeout: SIM_TIMEOUT,
  });
  await page.mouse.up();
  console.log(
    `Od wyboru strzelnicy do dodatniego DPS: ${((Date.now() - enteredAt) / 1000).toFixed(1)} s`,
  );
  await command(page, 'tp 8 -6 0 0 0');
  await command(page, 'range spawn gunner');
  await expect.poll(() => query(page, 'enemies')).toBe(1);
  await page.mouse.down();
  try {
    await expect
      .poll(
        async () => {
          await aimAtEnemy(page);
          return query(page, 'kills');
        },
        { timeout: SIM_TIMEOUT, intervals: [100] },
      )
      .toBe(1);
  } finally {
    await page.mouse.up();
  }

  await page.keyboard.press('Escape');
  const pause = page.getByRole('dialog', { name: 'Pauza', exact: true });
  const returnLabel = 'Wróć do kryjówki';
  await pause.getByRole('button', { name: returnLabel, exact: true }).click();
  const confirmation = page.getByRole('dialog', {
    name: 'Wrócić do kryjówki?',
    exact: true,
  });
  await confirmation
    .getByRole('button', { name: returnLabel, exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('hub');
});

test('zapis i przywrócenie wyposażenia po porównaniu w warsztacie', async ({
  page,
}) => {
  await openStation(page, 'workshop');
  await command(page, 'meta unlock all');
  const tab = (id: string) =>
    page.locator(`[data-action="tab"][data-tab="${id}"]`).click();
  await tab('builds');
  const name = page.locator('[data-key="build-name-1"]');
  await name.fill('');
  await name.pressSequentially('Energia');
  await page.locator('[data-key="build-save-1"]').click();
  await expect(page.locator('[data-key="build-apply-1"]')).toBeEnabled();
  await expect(page.locator('#workshop-pane-builds h3').last()).toContainText(
    'Energia',
  );
  await tab('weapon');
  await page.locator('[data-key="row:weapon:rifle"]').click();
  await page.locator('[data-card="weapon:rifle"] [data-action="card"]').click();
  await expect(page.locator('[data-card="weapon:rifle"]')).toHaveAttribute(
    'data-equipped',
    'true',
  );
  await tab('builds');
  await page.locator('[data-key="build-compare-1"]').click();
  await expect(page.locator('#workshop-pane-builds h4').last()).toContainText(
    '→ —',
  );
  await page.locator('[data-key="build-apply-1"]').click();
  await expect(page.locator('#workshop-pane-builds h4')).toHaveCount(1);
  await tab('weapon');
  await expect(page.locator('[data-card="weapon:rifle"]')).toHaveAttribute(
    'data-equipped',
    'false',
  );
});
