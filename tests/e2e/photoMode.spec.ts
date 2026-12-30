import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key).catch(() => undefined);
const tick = (page: Page) => page.evaluate(() => window.__neoryder!.tick());

/** Wymiary i liczba różnych kolorów w siatce próbek pobranego pliku. */
const inspect = (page: Page, file: Buffer) =>
  page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const colors = new Set<string>();
    for (let x = 0; x < 32; x++)
      for (let y = 0; y < 18; y++)
        colors.add(
          ctx
            .getImageData(
              Math.floor(((x + 0.5) * image.width) / 32),
              Math.floor(((y + 0.5) * image.height) / 18),
              1,
              1,
            )
            .data.join(),
        );
    return { width: image.width, height: image.height, colors: colors.size };
  }, file.toString('base64'));

test('tryb foto: pauza, przelot, zdjęcie, powrót do pauzy i gry', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto('/?scene=range&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'replayChecksum'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  await waitSimSteps(page, 90);

  await page.keyboard.press('Escape');
  const pause = page.locator('.pause-menu');
  await expect(pause).toBeVisible();
  const before = {
    tick: await tick(page),
    state: await query(page, 'replayChecksum'),
  };
  const photoButton = pause.getByRole('button', { name: 'Tryb foto' });
  await photoButton.click();
  const mode = page.locator('dialog.photo-mode');
  await expect(mode).toBeVisible();
  await expect(pause).toBeHidden();
  await expect(page.getByTestId('range-hud')).toBeHidden();

  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');

  // Ani kliknięcie w obraz, ani utrata fokusu nie wznawiają gry.
  await page.mouse.click(400, 200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(mode).toBeVisible();
  await expect(pause).toBeHidden();

  // Kadr 1:1: Pełny → 16:9 → 21:9 → 1:1.
  const frame = page.getByTestId('photo-frame');
  await frame.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(frame).toContainText('1:1');

  const download = page.waitForEvent('download');
  await mode.getByRole('button', { name: 'Zrób zdjęcie' }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toMatch(
    /^neoryder-range-\d{8}-\d{6}\.png$/,
  );
  await expect(mode.locator('p[role="status"]')).toHaveText('Zapisano zdjęcie');
  const canvas = await page.evaluate(() => {
    const node = document.querySelector<HTMLCanvasElement>('.game-canvas')!;
    return { width: node.width, height: node.height };
  });
  const photo = await inspect(page, readFileSync(await saved.path()));
  expect(photo.width).toBe(canvas.height);
  expect(photo.height).toBe(canvas.height);
  expect(photo.colors).toBeGreaterThan(8);

  await page.keyboard.press('KeyH');
  await expect(page.locator('.photo-mode__panel')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('.photo-mode__panel')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(mode).toBeHidden();
  await expect(pause).toBeVisible();
  expect(await tick(page)).toBe(before.tick);
  expect(await query(page, 'replayChecksum')).toBe(before.state);

  await pause.getByRole('button', { name: 'Wznów' }).click();
  await expect(pause).toBeHidden();
  await expect(page.getByTestId('range-hud')).toBeVisible();
  await waitSimSteps(page, 30);
});
