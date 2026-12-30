import { expect, test } from '@playwright/test';
import {
  continueRoom,
  LOAD_TIMEOUT,
  SIM_TIMEOUT,
  waitSimSteps,
  claimRunReward,
  passRunEvent,
} from './helpers';

const URL = '/?scene=run&seed=bot-1&loadout=classic&debug=1&fx=lite';

test('bot: cała mapa z cheatami do zwycięstwa nad bossem', async ({ page }) => {
  // Osiem warstw przy renderowaniu programowym przekracza 120 s.
  // Lokalnie ok. 2 min; na runnerze CI zakładamy do 3x wolniej.
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(URL);
  const query = (name: string) =>
    page.evaluate((key) => window.__neoryder?.query(key), name);
  const command = (text: string) =>
    page.evaluate((cmd) => window.__neoryder?.command(cmd), text);

  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  const layers = ((await query('map')) as { layers: unknown[][] }).layers
    .length;
  const started = Date.now();
  for (let layer = 0; layer < layers; layer++) {
    await expect
      .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
      .toBe('map');
    await page.keyboard.press('Digit1');
    // Gotowość pokoju i `run clear` w jednym evaluate: między osobnymi zapytaniami
    // pętla w fx=lite liczy do 60 kroków na klatkę, więc na wolnym runnerze wrogowie
    // zdążali zabić gracza, zanim bot wyczyścił pokój.
    let entered: { screen: string; room: unknown } | null = null;
    await expect
      .poll(
        async () =>
          (entered = await page.evaluate(() => {
            const game = window.__neoryder;
            if (!game || game.query('loading') !== false) return null;
            const screen = String(game.query('screen'));
            if (!/^(room|shop|rest|event)$/.test(screen)) return null;
            const room = game.query('room');
            if (screen === 'room' && !/^boss\d+$/.test(String(room)))
              game.command('run clear');
            return { screen, room };
          })),
        { timeout: LOAD_TIMEOUT },
      )
      .not.toBeNull();
    const { screen, room } = entered!;
    if (/^boss\d+$/.test(String(room))) break;
    if (screen === 'room') {
      await continueRoom(page);
      await expect
        .poll(() => query('screen'), { timeout: SIM_TIMEOUT })
        .toBe('reward');
      await page.keyboard.press('Digit1');
    } else if (screen === 'event') {
      await passRunEvent(page);
    } else {
      await page.keyboard.press('Enter');
    }
  }
  expect(await query('room')).toMatch(/^boss\d+$/);
  await command('god');
  for (let i = 0; i < 3; i++) {
    await waitSimSteps(page, 75);
    await command('kill all');
  }
  await continueRoom(page);
  await expect.poll(() => query('screen')).toBe('summary');
  await expect(page.getByText('Zwycięstwo', { exact: true })).toBeVisible();
  const state = (await query('runState')) as { visited: string[] };
  expect(state.visited).toHaveLength(layers);
  await expect(page.locator('.run-screen')).toContainText(
    new RegExp(`Pokoje: ${layers} `),
  );
  expect(await query('runError')).toBeNull();
  expect(errors).toEqual([]);
  console.log(
    `bot: przejście w ${((Date.now() - started) / 1000).toFixed(1)} s`,
  );
});

test('bot: śmierć -> podsumowanie porażki -> Menu', async ({ page }) => {
  test.setTimeout(2 * LOAD_TIMEOUT + SIM_TIMEOUT);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(URL);
  const query = (name: string) =>
    page.evaluate((key) => window.__neoryder?.query(key), name);
  await expect
    .poll(() => query('screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await page.keyboard.press('Digit1');
  await expect
    .poll(() => query('loading'), { timeout: LOAD_TIMEOUT })
    .toBe(false);
  await page.evaluate(() => window.__neoryder?.command('hurt 9999'));
  await continueRoom(page);
  await expect.poll(() => query('screen')).toBe('summary');
  await expect(page.getByText('Porażka', { exact: true })).toBeVisible();
  await claimRunReward(page);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Kryjówka' })).toBeVisible();
  expect(errors).toEqual([]);
});
