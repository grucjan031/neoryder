import { expect, test, type Page } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readFile } from 'node:fs/promises';
import { waitSimSteps, LOAD_TIMEOUT } from './helpers';
const query = (page: Page, key: string) =>
  page.evaluate((k) => window.__neoryder?.query(k), key);
const command = (page: Page, line: string) =>
  page.evaluate((k) => window.__neoryder!.command(k), line);
async function start(page: Page) {
  await page.goto('/?scene=run&debug=1&fx=lite');
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('map');
  await command(page, 'campaign complete m11-nadajnik');
  await expect.poll(() => query(page, 'savePending')).toBe(false);
  await page.goto(
    '/?scene=mission&mission=m12-sluza&seed=r24-m12&fx=lite&debug=1',
  );
  await expect
    .poll(() => query(page, 'screen'), { timeout: LOAD_TIMEOUT })
    .toBe('playing');
}
async function capture(page: Page, long: boolean) {
  await start(page);
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 350, y: 250 } });
  await page.keyboard.down('w');
  await waitSimSteps(page, long ? 400 : 65);
  await page.mouse.move(370, 245);
  await page.mouse.move(383, 242);
  await page.keyboard.up('w');
  await page.keyboard.down('d');
  await page.keyboard.press('Space');
  await page.keyboard.press('r');
  await waitSimSteps(page, 30);
  await page.mouse.down();
  await waitSimSteps(page, long ? 400 : 5);
  await page.mouse.up();
  await page.keyboard.up('d');
  await page.keyboard.down('a');
  await waitSimSteps(page, long ? 400 : 5);
  await page.keyboard.up('a');
  const final = await page.evaluate(() => {
    const api = window.__neoryder!;
    api.command('replay stop');
    return {
      pos: api.query('playerPos'),
      hp: api.query('playerHp'),
      mission: api.query('mission'),
    };
  });
  const download = page.waitForEvent('download');
  await command(page, 'replay export');
  const path = await (await download).path();
  return { final, json: await readFile(path!, 'utf8') };
}
async function play(page: Page, json: string) {
  await page.reload();
  await expect
    .poll(() => query(page, 'replay'), { timeout: LOAD_TIMEOUT })
    .toBeTruthy();
  const chooser = page.waitForEvent('filechooser');
  await command(page, 'replay load');
  await (
    await chooser
  ).setFiles({
    name: 'test.neoreplay.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  });
  await expect
    .poll(() => query(page, 'replay'))
    .toMatchObject({ loaded: true });
  await command(page, 'replay play 4');
  await expect
    .poll(() => query(page, 'replay').catch(() => null), { timeout: 120000 })
    .toMatchObject({ state: 'finished', speed: 4 });
}
test('M12 odtwarza eksport w ×4 i osiąga ten sam stan', async ({
  page: source,
  browser,
}, info) => {
  const { final, json } = await capture(source, true);
  const url = new URL('/?scene=sandbox&fx=lite&debug=1', source.url());
  await source.close();
  const page = await browser.newPage();
  await page.goto(url.href);
  const stats = JSON.parse(json);
  console.info('M12 replay', {
    steps: stats.steps,
    checksums: stats.checksums.length,
    bytes: Buffer.byteLength(json),
  });
  expect(stats.steps).toBeGreaterThanOrEqual(1200);
  expect(stats.checksums.length).toBeGreaterThanOrEqual(20);
  await play(page, json);
  await expect(page.locator('.replay-badge')).toContainText('ODTWARZANIE');
  expect(await query(page, 'replay')).toMatchObject({ divergence: null });
  const pos = (await query(page, 'playerPos')) as Record<string, number>;
  for (const [axis, value] of Object.entries(
    final.pos as Record<string, number>,
  ))
    expect(Math.abs(pos[axis]! - value)).toBeLessThanOrEqual(0.01);
  expect(await query(page, 'playerHp')).toEqual(final.hp);
  expect(await query(page, 'mission')).toMatchObject({
    objectives: (final.mission as { objectives: unknown }).objectives,
  });
  await page.screenshot({ path: info.outputPath('odtwarzanie.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  const badge = await page.locator('.replay-badge').boundingBox();
  const goals = await page.locator('.mission-goals').boundingBox();
  expect(badge!.y).toBeGreaterThan(goals!.y + goals!.height);
  await page.screenshot({ path: info.outputPath('odtwarzanie-telefon.png') });
  await page.context().close();
});
test('M12 sygnalizuje pierwszą różnicę po zmianie seeda', async ({ page }) => {
  const { json } = await capture(page, false);
  const file = JSON.parse(json);
  file.header.seed += '-zmiana';
  await play(page, JSON.stringify(file));
  expect(await query(page, 'replay')).toMatchObject({
    divergence: {
      step: file.checksums[0].step,
      expected: file.checksums[0].value,
    },
  });
});

test('plik bota zachowuje zgodność przez pierwsze 10 sekund', async ({
  page,
}, info) => {
  const path = info.outputPath('m12.neoreplay.json');
  await mkdir(info.outputDir, { recursive: true });
  await promisify(execFile)(process.execPath, ['tests/bot/m12.mjs', path]);
  await page.goto('/?scene=sandbox&fx=lite&debug=1');
  await play(page, await readFile(path, 'utf8'));
  expect(await query(page, 'replay')).toMatchObject({ divergence: null });
});
