import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const shots = process.env.KLASER_SHOTS;

const query = (page: Page, name: string) =>
  page.evaluate((key) => window.__neoryder?.query(key), name);
const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);

async function shot(page: Page, name: string): Promise<void> {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
}

async function toHub(page: Page, slow = 1): Promise<void> {
  await page.goto(`/?scene=hub&debug=1&fx=lite&klaserSlow=${slow}`);
  await page.addStyleTag({
    content: '.lil-gui, .stats { display: none !important; }',
  });
  await expect
    .poll(async () => (await query(page, 'meta')) != null, {
      timeout: LOAD_TIMEOUT,
    })
    .toBe(true);
}

const phase = (page: Page) =>
  page.getByTestId('klaser').getAttribute('data-phase');

test('karta fragmentu otwiera Klaser, fragment wpasowuje się i zapisuje w meta', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await toHub(page, 6);
  await command(page, 'legend reset');
  await command(page, 'legend give grawiton 16');
  await command(page, 'legend give cisza 16');
  await command(page, 'legend give halny 6');
  await command(page, 'reward legendary');
  const card = page.locator(
    '[data-testid=reward-card][data-kind=legendFragment]',
  );
  await expect(card).toHaveCount(1);
  await shot(page, '00-karta-fragmentu');
  await card.click();

  const klaser = page.getByTestId('klaser');
  await expect(klaser).toBeVisible();
  await page.waitForTimeout(150);
  expect(await phase(page)).toBe('closed');
  await shot(page, '01-ksiega-zamknieta');
  await expect.poll(() => phase(page), { intervals: [40] }).toBe('opening');
  await page.waitForTimeout(3000);
  await shot(page, '02-okladka-w-polowie-obrotu');
  await expect
    .poll(() => phase(page), { timeout: 20000, intervals: [40] })
    .toBe('inserting');
  await page.waitForTimeout(2600);
  await shot(page, '03-lot-1');
  await page.waitForTimeout(500);
  await shot(page, '04-lot-2');
  await page.waitForTimeout(500);
  await shot(page, '05-lot-3');
  await expect.poll(() => phase(page), { timeout: 30000 }).toBe('open');
  await expect(page.getByTestId('klaser-counter')).toHaveText('7 / 16');
  await page.waitForTimeout(600);
  await expect(page.locator('.klaser__trade')).toBeVisible();
  await shot(page, '06-siedem-z-szesnastu');
  const board = page.getByTestId('klaser-board');
  await expect(board.locator('[data-state=owned]')).toHaveCount(7);
  await expect(board.locator('[data-state=missing]')).toHaveCount(9);

  const meta = (await query(page, 'meta')) as {
    legendFragments: Record<string, number[]>;
    legendPity: number;
  };
  expect(meta.legendFragments.halny).toHaveLength(7);
  expect(meta.legendPity).toBe(0);

  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('klaser-name')).toHaveText('Cisza');
  await expect(page.getByTestId('klaser-counter')).toHaveText('16 / 16');
  await page.waitForTimeout(1500);
  await shot(page, '07-cisza-komplet');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('klaser-name')).toHaveText('Grawiton');
  await expect(page.getByTestId('klaser-counter')).toHaveText('16 / 16');
  await shot(page, '08-grawiton-komplet');
  await page.getByTestId('klaser-close').click();
  await expect(klaser).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('komplet 16/16 pokazuje pieczęć i odblokowuje Halnego', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await toHub(page, 3);
  await command(page, 'legend reset');
  await command(page, 'legend give grawiton 16');
  await command(page, 'legend give cisza 16');
  await command(page, 'legend give halny 15');
  await command(page, 'reward legendary');
  await page
    .locator('[data-testid=reward-card][data-kind=legendFragment]')
    .click();
  await expect
    .poll(() => phase(page), { timeout: 30000, intervals: [40] })
    .toBe('completing');
  await page.waitForTimeout(600);
  await shot(page, '09-komplet-przejscie-swietlne');
  await expect.poll(() => phase(page), { timeout: 8000 }).toBe('complete');
  await expect(page.getByTestId('klaser-stamp')).toBeVisible();
  await page.waitForTimeout(700);
  await shot(page, '10-komplet-pieczec');
  const meta = (await query(page, 'meta')) as { unlocks: string[] };
  expect(meta.unlocks).toContain('weapon:halny');
  await page.getByTestId('klaser-arsenal').click();
  await expect(page.getByTestId('klaser')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Klaser przy redukcji ruchu pomija obroty i loty', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toHub(page);
  await command(page, 'legend reset');
  await command(page, 'klaser halny');
  await expect(page.getByTestId('klaser')).toHaveAttribute(
    'data-reduced',
    'true',
  );
  await expect.poll(() => phase(page), { timeout: 3000 }).toBe('open');
  await expect(page.getByTestId('klaser-counter')).toHaveText('0 / 16');
  await expect(
    page.getByTestId('klaser-board').locator('[data-state=owned]'),
  ).toHaveCount(0);
  await shot(page, '11-halny-0-z-16');
  await page.getByTestId('klaser-close').click();
  await expect(page.getByTestId('klaser')).toHaveCount(0);
});

async function openWeaponsTest(page: Page): Promise<void> {
  await page.goto('/?scene=weapons-test&debug=1&fx=lite&seed=legend-e2e');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'weapons-test',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await page.addStyleTag({ content: '.lil-gui { display: none !important; }' });
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  // Kliknięcie przechwytujące kursor musi dotrzeć do symulacji przed zmianą na jednorazowy gadżet.
  await waitSimSteps(page, 4);
}

async function pressFire(page: Page): Promise<void> {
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
    .toBeGreaterThan(before);
}

test('Grawiton i Halny działają w scenie weapons-test', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openWeaponsTest(page);
  await command(page, 'weapon grawiton');
  await expect
    .poll(() => query(page, 'weapon'), { timeout: SIM_TIMEOUT })
    .toBe('grawiton');
  await command(page, 'vfx hold 1');
  await pressFire(page);
  await waitSimSteps(page, 40);
  await shot(page, '12a-grawiton-lot');
  await waitSimSteps(page, 80);
  await shot(page, '12b-grawiton-w-akcji');
  await waitSimSteps(page, 100);
  await shot(page, '12c-grawiton-w-akcji');
  await command(page, 'weapon halny');
  await expect
    .poll(() => query(page, 'weapon'), { timeout: SIM_TIMEOUT })
    .toBe('halny');
  await pressFire(page);
  await waitSimSteps(page, 6);
  await shot(page, '13-halny-strzal');
  expect(errors).toEqual([]);
});

test('wymiana fragmentu na Ciszę przetrwa ponowne otwarcie Klasera', async ({
  page,
}) => {
  await toHub(page);
  await command(page, 'legend reset');
  await command(page, 'meta data 200');
  await command(page, 'legend give halny 2');
  await command(page, 'klaser cisza');
  await expect(page.getByTestId('klaser')).toHaveAttribute(
    'data-phase',
    'open',
  );
  await page.locator('[data-from="halny"]').waitFor();
  await page.getByTestId('klaser').evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished));
  });
  await shot(page, 'cisza-wymiana');
  await page.locator('[data-from="halny"]').click();
  await page.getByTestId('klaser-confirm').click();
  await expect(page.getByTestId('klaser-counter')).toHaveText('1 / 16');
  await page.keyboard.press('Escape');
  await toHub(page);
  await command(page, 'klaser halny');
  await expect(page.getByTestId('klaser-counter')).toHaveText('1 / 16');
});

test('Cisza ujawnia gracza po cięciu w pokoju bez wrogów', async ({ page }) => {
  await page.goto(
    '/?scene=room-test&debug=1&fx=lite&blade=cisza&viewmodel=wall',
  );
  await expect
    .poll(() => query(page, 'blade'), { timeout: LOAD_TIMEOUT })
    .toBe('cisza');
  await expect
    .poll(() => query(page, 'concealed'), { timeout: SIM_TIMEOUT })
    .toBe(true);
  await expect(page.locator('.hud__concealed')).toBeVisible();
  await shot(page, 'cisza-ukrycie');
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await page.mouse.down();
  try {
    await expect
      .poll(() => query(page, 'concealed'), { timeout: SIM_TIMEOUT })
      .toBe(false);
  } finally {
    await page.mouse.up();
  }
});
