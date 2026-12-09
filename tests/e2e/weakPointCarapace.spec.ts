import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT, waitSimSteps } from './helpers';

const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);

const weakSeen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __weakSeen: number }).__weakSeen);

/** Seria krótkich strzałów w kierunku `yaw`, z poprawką celu po odrzucie. */
async function burst(page: Page, aim: string, shots: number): Promise<void> {
  for (let i = 0; i < shots; i++) {
    await page.mouse.down();
    await waitSimSteps(page, 6);
    await page.mouse.up();
    await command(page, aim);
    await waitSimSteps(page, 10);
  }
}

// B-Z16: Pancernik trafiony w plecy daje znacznik słabego punktu (klasa hud__hitmarker--weak),
// a z przodu (osłonięty tarczą) nie. Scena `ai-test` nie ma HUD ani broni palnej, więc używamy areny
// (`spawn`, `tp`, `freeze`, karabin, HUD): wróg po `freeze` stoi, więc nie obraca się w stronę gracza.
test('Pancernik: strzał w plecy pokazuje znacznik słabego punktu, z przodu nie', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?scene=arena&debug=1&fx=lite&seed=weak-e2e&loadout=gunner');
  await expect
    .poll(() => page.evaluate(() => window.__neoryder?.sceneId()), {
      timeout: LOAD_TIMEOUT,
    })
    .toBe('arena');
  await page.addStyleTag({
    content: '.lil-gui, .stats { display: none !important; }',
  });
  await command(page, 'god');
  // Znacznik trwa ułamek sekundy: obserwator zlicza każde pojawienie się klasy.
  await page.evaluate(() => {
    const w = window as unknown as { __weakSeen: number };
    w.__weakSeen = 0;
    new MutationObserver(() => {
      const node = document.querySelector('.hud__hitmarker');
      if (node?.classList.contains('hud__hitmarker--weak')) w.__weakSeen += 1;
    }).observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['class'],
    });
  });
  await command(page, 'kill all');
  await command(page, 'freeze');
  await command(page, 'tp 0 0 0 0');
  await waitSimSteps(page, 10);
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await page.keyboard.press('Digit2');
  // Pancernik staje 8 m przed graczem (−Z), przodem do niego (+Z).
  await command(page, 'spawn carapace');
  await waitSimSteps(page, 10);

  // Z przodu tarcza wchłania strzał: bez znacznika słabego punktu.
  await command(page, 'look 0 -3');
  await burst(page, 'look 0 -3', 3);
  expect(await weakSeen(page)).toBe(0);

  // Za plecami: 2,5 m za wrogiem, celownik na rdzeń (pasmo 0,6–1,25 m).
  await command(page, 'tp 0 -10.5 180 -13');
  await waitSimSteps(page, 20);
  const start = Date.now();
  while ((await weakSeen(page)) === 0 && Date.now() - start < SIM_TIMEOUT)
    await burst(page, 'look 180 -13', 1);
  expect(await weakSeen(page)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
