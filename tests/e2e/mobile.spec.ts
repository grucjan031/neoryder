import { expect, test } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

test.use({
  viewport: { width: 844, height: 390 },
  hasTouch: true,
  isMobile: true,
});

test('telefon: gałka, kamera, atak i pauza działają dotykiem, HUD nie nachodzi na przyciski', async ({
  page,
}) => {
  test.setTimeout(4 * LOAD_TIMEOUT);
  await page.goto('/?scene=tutorial&debug=1&fx=lite');
  const controls = page.locator('.touch-controls');
  await expect(controls).toBeVisible({ timeout: LOAD_TIMEOUT });
  await expect(page.locator('.pointer-lock-hint')).toHaveCount(0);

  const boxes = await page.evaluate(() =>
    [
      '.hud__vitals',
      '.minimap',
      '.hud__weapon',
      '.hud__power',
      ...[
        'attack',
        'block',
        'jump',
        'dash',
        'crouch',
        'swap',
        'bladeThrow',
        'pause',
      ].map((id) => `[data-touch-button="${id}"]`),
    ].flatMap((selector) => {
      const node = document.querySelector(selector);
      if (!node || node.getClientRects().length === 0) return [];
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return [{ selector, left, top, right, bottom }];
    }),
  );
  expect(boxes.length).toBeGreaterThanOrEqual(11);
  for (const [i, a] of boxes.entries()) {
    expect(a.left, a.selector).toBeGreaterThanOrEqual(0);
    expect(a.right, a.selector).toBeLessThanOrEqual(844);
    expect(a.bottom, a.selector).toBeLessThanOrEqual(390);
    for (const b of boxes.slice(i + 1))
      expect(
        a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1,
        `${a.selector} nachodzi na ${b.selector}`,
      ).toBe(false);
  }

  const player = () =>
    page.evaluate(() => {
      const game = window.__neoryder!;
      return {
        ...(game.query('playerPos') as { x: number; z: number }),
        yaw: (game.query('playerLook') as { yawDeg: number }).yawDeg,
      };
    });
  const before = await player();
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    ...points: [id: number, x: number, y: number][]
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([id, x, y]) => ({ id, x, y })),
    });
  await touch('touchStart', [1, 120, 300]);
  await touch('touchMove', [1, 120, 240]);
  await touch('touchStart', [1, 120, 240], [2, 560, 150]);
  await touch('touchMove', [1, 120, 240], [2, 660, 150]);
  await waitSimSteps(page, 40);
  const moved = await player();
  expect(Math.hypot(moved.x - before.x, moved.z - before.z)).toBeGreaterThan(
    0.5,
  );
  expect(Math.abs(moved.yaw - before.yaw)).toBeGreaterThan(15);
  await touch('touchEnd');

  await page.locator('[data-touch-button="pause"]').tap();
  await expect(page.locator('.pause-menu[open]')).toBeVisible();
  await expect(controls).toBeHidden();
  await page.locator('.pause-menu__list button').first().tap();
  await expect(controls).toBeVisible({ timeout: SIM_TIMEOUT });
});
