import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import hideout from '../../src/data/hub/hideout.json' with { type: 'json' };
import looks from '../../src/data/hub/looks.pl.json' with { type: 'json' };
import shiftTexts from '../../src/data/hub/shifts.pl.json' with { type: 'json' };
import { LOAD_TIMEOUT, waitSimSteps } from './helpers';

const EYE_M = 1.65;
const command = (page: Page, line: string) =>
  page.evaluate((l) => window.__neoryder?.command(l), line);
const query = (page: Page, name: string) =>
  page.evaluate((n) => window.__neoryder?.query(n), name);
const waitHub = async (page: Page) => {
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'hub',
    null,
    { timeout: LOAD_TIMEOUT },
  );
  await waitSimSteps(page, 5);
};
const openHub = async (page: Page, extra = '') => {
  await page.goto(`/?scene=hub&debug=1&fx=lite&seed=hub-shift${extra}`);
  await waitHub(page);
};
const focusOf = (id: string) =>
  hideout.props.find((prop) => prop.id === id)!.focus.position;
/** Staje w `x`, `z` na poziomie `y` i patrzy w środek pola wskazania rekwizytu. */
const lookAt = async (page: Page, id: string, x: number, z: number, y = 0) => {
  const to = focusOf(id);
  const yaw = Math.atan2(x - to.x, z - to.z);
  const pitch = Math.atan2(to.y - y - EYE_M, Math.hypot(to.x - x, to.z - z));
  const deg = (rad: number) => ((rad * 180) / Math.PI).toFixed(1);
  await command(page, `hub tp ${x} ${z} ${deg(yaw)} ${deg(pitch)} ${y}`);
  await waitSimSteps(page, 3);
};

const SPOTS: Record<string, [number, number, number?]> = {
  look_locks: [3.6, 0.3, 5.5],
  look_greenhouse: [9.2, -9.4, 5.5],
  look_case_board: [-25.6, -10.4],
  look_hook_map: [-25.6, -6.7],
  look_gate: [-47.4, 1.4],
  look_nook: [-48, -3.78],
  look_door3: [-1.6, 7.8],
  look_booth: [-2.3, 9.4],
  look_notices: [-20, 9.2],
  look_charge: [-4, -9.2],
  look_growth: [20.1, 9.2],
  look_fort: [12.4, 9.3],
  look_puppets: [22.4, -10.6, 5.5],
  look_zero: [14.4, -2.65, 5.5],
  look_relics: [10.2, -2.4, 5.5],
  look_xray: [-11.7, 14.8],
  look_limbs: [-13.2, 15.6],
  look_leeches: [-7.6, 19],
  look_skeleton: [-4.4, 17.4],
  look_thanks: [-13.4, 19.6],
  look_card: [-5.4, 17.8],
  look_spikes: [-21, 14.9],
  look_stars: [-16.4, 6.6],
  look_ledger: [-32.2, 2.4],
  look_capes: [-26, 5.85],
  look_scores: [21.9, -11.2],
  look_rat: [5.9, 18.3],
  look_fridge: [9, 19.9],
  look_lost: [-7.1, 4.9, -0.35],
  look_panorama: [-12.2, 5, -0.35],
  look_diorama: [-3, 4.8, -0.35],
  look_boots: [8.75, -8.6],
  look_memorial: [-21, 16.4],
  look_books: [7, 11.2, 5.5],
  look_coats: [-48.3, -7],
  look_lookout: [9.8, 4.5, 2.3],
  look_lantern: [-42.2, 0],
  look_desk: [5.8, 20],
  look_laundry: [1.2, -10.2],
  look_courier: [-26, 8.4],
  look_lesson: [25.8, 8.35],
  look_stock_book: [-22.2, -15.7],
  look_armoury: [-26, -18.7],
  look_jars: [-18.7, -16],
  look_barrels: [-17.4, -17.6],
  look_who_sleeps: [8.6, -18.3],
  look_stove: [18.2, -20.4],
  look_basins: [20.4, -16.1],
  look_letter: [15.05, -17.6],
  look_scar: [-30, 16.35],
  look_rain: [-28.4, 15.6],
  look_strings: [-26.2, 17.7],
  look_marks: [-30.9, 16.2],
  look_present: [-36.3, 22.4, -4.8],
  look_ops: [-44.6, 52, -4.8],
  look_model: [-45.5, 59.8, -4.4],
  look_armor: [-55.2, 31.4, -4.8],
  look_toys: [-45.6, 35.6, -4.8],
  look_leaflet: [-30.6, 45.6, -4.8],
  look_issue: [-30.2, 56.9, -4.8],
  look_menu: [-50.4, 12.2, -4.8],
  look_bulbs: [-37.6, 39.8, -4.8],
  look_triage: [-29.2, 34.8, -4.8],
};

test('każdy ślad mieszkańców da się obejrzeć klawiszem E', async ({ page }) => {
  test.setTimeout(300_000);
  await openHub(page);
  for (const look of looks.looks) {
    const [x, z, y] = SPOTS[look.id]!;
    const { label } = hideout.props.find(({ id }) => id === look.id)!;
    // Ktoś na trasie może na chwilę zasłonić ślad.
    await expect(async () => {
      await lookAt(page, look.id, x, z, y);
      await expect(page.locator('.hub-prompt')).toContainText(label, {
        timeout: 1500,
      });
    }, look.id).toPass({ timeout: 60_000 });
    await page.keyboard.press('KeyE');
    const line = page.locator('.hub-chatter');
    await expect.soft(line, look.id).toContainText(look.name);
    await expect.soft(line, look.id).toContainText(look.lines[0]!);
  }
});

for (const [shift, line, event] of [
  ['evening', 'hub concert', 'concert'],
  ['night', 'hub nighttrain', 'nightTrain'],
  ['dawn', 'hub ferry', 'ferry'],
] as const)
  test(`pora ${shift} ma własne wydarzenie`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openHub(page, `&shift=${shift}`);
    expect(await query(page, 'hubShift')).toBe(shift);
    await command(page, line);
    await waitSimSteps(page, 30);
    expect(await query(page, 'hubEvent')).toBe(event);
    expect(errors).toEqual([]);
  });

test('rzut nożem z linii trafia w tarczę i zapisuje się na tablicy', async ({
  page,
}) => {
  await openHub(page);
  await command(page, 'hub tp 23.7 -6.9 90 -3');
  await waitSimSteps(page, 3);
  await page.keyboard.press('KeyE');
  await waitSimSteps(page, 60);
  expect(await query(page, 'hubKnives')).toBe(1);
});

test('Kronika otwiera się w wagonie, przewraca kartki i zamyka klawiszem Esc bez pauzy', async ({
  page,
}) => {
  await openHub(page, '&campaign=m01-maszty,m06-odlewnia');
  await lookAt(page, 'chronicle', 15.1, -2.4, 5.5);
  await page.keyboard.press('KeyE');
  const book = page.getByTestId('chronicle');
  await expect(book).toBeVisible();
  const last = await book.textContent();
  await page.getByTestId('chronicle-prev').click();
  await expect.poll(() => book.textContent()).not.toBe(last);
  await page.keyboard.press('Escape');
  await expect(book).toBeHidden();
  await expect(
    page.getByRole('dialog', { name: 'Pauza', exact: true }),
  ).toBeHidden();
});

test('guzik uruchamia teatrzyk, a kwestie lalek idą po kolei', async ({
  page,
}) => {
  await openHub(page);
  await lookAt(page, 'puppets', 22.2, -11.4, 5.5);
  const show = async () =>
    (await query(page, 'hubPuppets')) as { line: number | null };
  expect((await show()).line).toBeNull();
  await page.keyboard.press('KeyE');
  for (const line of [0, 1])
    await expect
      .poll(async () => (await show()).line, { timeout: 30_000 })
      .toBe(line);
});

test('do wagonu Tea wchodzi się z peronu, a nastawnik rusza „ostatni kurs”', async ({
  page,
}) => {
  await openHub(page);
  const pos = async () =>
    (await query(page, 'playerPos')) as { x: number; y: number; z: number };
  const ride = async () =>
    (await query(page, 'hubRide')) as { active: boolean; speed: number };
  const walk = async (key: string, done: (z: number) => boolean) => {
    await page.keyboard.down(key);
    await expect
      .poll(async () => done((await pos()).z), { timeout: 20_000 })
      .toBe(true);
    await page.keyboard.up(key);
  };
  await command(page, 'hub tp -8.4 7.6 0 0');
  await waitSimSteps(page, 5);
  const platform = (await pos()).y;
  await walk('KeyW', (z) => z < 4.9);
  await waitSimSteps(page, 30);
  expect((await pos()).y).toBeCloseTo(platform - 0.35, 1);
  await lookAt(page, 'ride', -11.8, 4.1, -0.35);
  await page.keyboard.press('KeyE');
  await expect
    .poll(async () => (await ride()).speed, { timeout: 30_000 })
    .toBeGreaterThan(0.5);
  // Wyjście na peron w biegu przerywa kurs.
  await command(page, 'hub tp -8.4 4.7 0 0 -0.35');
  await walk('KeyS', (z) => z > 6.4);
  await expect.poll(async () => (await ride()).active).toBe(false);
  expect((await pos()).y).toBeCloseTo(platform, 1);
});

test('automat: skok zaczyna bieg, przód zmienia tor, E odchodzi', async ({
  page,
}) => {
  await openHub(page);
  await lookAt(page, 'arcade', -0.4, 15.2);
  const game = async () =>
    (await query(page, 'hubArcade')) as { phase: string; lane: number };
  await page.keyboard.press('KeyE');
  await expect.poll(() => query(page, 'hubSeat')).toBe('arcade');
  await waitSimSteps(page, 60);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await game()).phase).toBe('play');
  await page.keyboard.press('KeyW');
  await expect.poll(async () => (await game()).lane).toBe(1);
  expect(await query(page, 'hubSeat')).toBe('arcade');
  await page.keyboard.press('KeyE');
  await expect.poll(() => query(page, 'hubSeat')).toBeNull();
  expect((await game()).phase).toBe('title');
});

test('uderzenie kijem rozbija bile na stole w barze', async ({ page }) => {
  await openHub(page);
  const before = await query(page, 'hubBilliard');
  await lookAt(page, 'billiard', -5.4, -17.42);
  await page.keyboard.press('KeyE');
  await waitSimSteps(page, 60);
  expect(await query(page, 'hubBilliard')).not.toEqual(before);
});

test('drzemka na wolnej pryczy przesuwa zegar stacji o jedną porę', async ({
  page,
}) => {
  await openHub(page);
  expect(await query(page, 'hubShift')).toBe('evening');
  for (const next of ['night', 'dawn', 'evening']) {
    await lookAt(page, 'bunk_free', 20.9, -9.6, 5.5);
    await page.keyboard.press('KeyE');
    await expect
      // Zapytanie w trakcie przejścia na nową porę trafia w zamykaną stronę.
      .poll(() => query(page, 'hubShift').catch(() => null), {
        timeout: LOAD_TIMEOUT,
      })
      .toBe(next);
    await waitHub(page);
    const text = shiftTexts.shifts.find(({ id }) => id === next)!;
    await expect(page.locator('.hub-shift')).toContainText(text.caption, {
      timeout: LOAD_TIMEOUT,
    });
  }
});

test('przejście przez bramkę w śluzie obraca trójnóg i liczy wyjście', async ({
  page,
}) => {
  await openHub(page);
  await command(page, 'hub tp -30.5 -1 -90 0');
  await waitSimSteps(page, 3);
  const before = Number(await query(page, 'hubTurnstiles'));
  await page.keyboard.down('KeyW');
  await expect
    .poll(async () => Number(await query(page, 'hubTurnstiles')), {
      timeout: 30_000,
    })
    .toBe(before + 1);
  await page.keyboard.up('KeyW');
});

test('leżak pod niebem z żarówek podnosi wzrok przy siadaniu', async ({
  page,
}) => {
  await openHub(page);
  await lookAt(page, 'seat_stars', -15.6, 8.3);
  await page.keyboard.press('KeyE');
  await expect
    .poll(
      async () =>
        ((await query(page, 'playerLook')) as { pitch: number }).pitch,
      {
        timeout: 30_000,
      },
    )
    .toBeGreaterThan(0.6);
});
