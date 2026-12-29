import { LOAD_TIMEOUT } from './helpers';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import runRewards from '../../src/data/meta/runRewards.json' with { type: 'json' };

const shots = process.env.REWARD_SHOTS;

/** Zrzut po zakończeniu animacji odsłonięcia, bez panelu debug. */
async function shot(page: Page, name: string): Promise<void> {
  await page.addStyleTag({
    content: '.lil-gui, .stats { display: none !important; }',
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${shots}/${name}.png` });
}

const query = (page: Page, name: string) =>
  page.evaluate((key) => window.__neoryder?.query(key), name);
const command = (page: Page, line: string) =>
  page.evaluate((value) => window.__neoryder?.command(value), line);

test('po runie wybierasz 1 z 3 kart, a odblokowanie trafia do zapisu', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?scene=run&loadout=meta&seed=reward-e2e&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command(page, 'run end win');
  await expect.poll(() => query(page, 'screen')).toBe('summary');
  const cards = page.getByTestId('reward-card');
  await expect(cards).toHaveCount(3);
  const pending = (await query(page, 'meta')) as {
    pendingRewardChoice: {
      runId: string;
      cards: { id: string; kind: string }[];
    };
    unlocks: string[];
    xp: number;
    data: number;
    gear?: { items: { defId: string }[] };
  };
  expect(pending.pendingRewardChoice.cards).toHaveLength(3);
  if (shots) await shot(page, 'wybor-nagrody-run');

  const chosen = pending.pendingRewardChoice.cards[1]!;
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('reward-choice')).toHaveCount(0);
  await expect
    .poll(
      async () =>
        ((await query(page, 'meta')) as { pendingRewardChoice: unknown })
          .pendingRewardChoice,
    )
    .toBeNull();
  const after = (await query(page, 'meta')) as typeof pending;
  if (chosen.kind === 'weapon' || chosen.kind === 'module')
    expect(after.unlocks).toContain(chosen.id);
  else if (chosen.kind === 'gear')
    expect(after.gear?.items.map((item) => `gear:${item.defId}`)).toEqual([
      chosen.id,
    ]);
  else expect(after.xp + after.data).toBeGreaterThan(pending.xp + pending.data);
  expect(errors).toEqual([]);
});

test('porażka bez eliminacji w pierwszym pokoju nie daje NOX ani kart, a nieodebrany wybór czeka w kryjówce', async ({
  page,
}) => {
  await page.goto('/?scene=run&loadout=meta&seed=reward-e2e-2&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  const initial = (await query(page, 'meta')) as { data: number };
  await command(page, 'run end lose');
  await expect.poll(() => query(page, 'screen')).toBe('summary');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await expect(page.getByTestId('reward-card')).toHaveCount(0);
  const afterEarly = (await query(page, 'meta')) as {
    data: number;
    pendingRewardChoice: unknown;
  };
  expect(afterEarly.data - initial.data).toBe(
    runRewards.scaling.earlyDeathZeroKillData,
  );
  expect(afterEarly.pendingRewardChoice).toBeNull();

  // Wygrany run tworzy 3 karty nagrody, które czekają w kryjówce do odebrania.
  await page.goto('/?scene=run&loadout=meta&seed=reward-e2e-3&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command(page, 'run end win');
  await expect.poll(() => query(page, 'screen')).toBe('summary');
  await expect(page.getByTestId('reward-card')).toHaveCount(3);
  await expect.poll(() => query(page, 'savePending')).toBe(false);

  await page.goto('/?scene=hub&debug=1&fx=lite');
  await expect(page.getByTestId('reward-card')).toHaveCount(3, {
    timeout: LOAD_TIMEOUT,
  });
  if (shots) await shot(page, 'wybor-nagrody-hub');
  await page.getByTestId('reward-card').first().click();
  await expect(page.getByTestId('reward-choice')).toHaveCount(0);

  await command(page, 'meta unlock all');
  await command(page, 'reward roll');
  const cards = page.getByTestId('reward-card');
  await expect(cards).toHaveCount(3);
  // Wszystko odblokowane: bez broni i dodatków, najwyżej jeden przedmiot, resztę wypełnia zapas.
  const kinds = await cards.evaluateAll((items) =>
    items.map((item) => item.getAttribute('data-kind')),
  );
  expect(kinds).not.toContain('weapon');
  expect(kinds).not.toContain('module');
  expect(kinds.filter((kind) => kind === 'gear').length).toBeLessThan(2);
  expect(kinds.some((kind) => kind === 'xp' || kind === 'data')).toBe(true);
  if (shots) await shot(page, 'wybor-nagrody-wszystko');
  await command(page, 'reward claim 1');
  await expect(page.getByTestId('reward-choice')).toHaveCount(0);
});
