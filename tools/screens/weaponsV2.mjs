import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const output = process.argv[2] ?? 'artifacts/weapons-v2';
const ids = [
  'rifle',
  'ak94',
  'ar19',
  'scarX',
  'augA9',
  'famasF3',
  'svd30',
  'm260',
  'qbz195',
  'acrX',
  'pistol',
  'blaster',
  'revolver',
  'stunner',
  'emp_pistol',
];
const gadgets = JSON.parse(
  await readFile('tools/blender/weapons_v2_calibration.json', 'utf8'),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.setDefaultTimeout(120000);
  // Dwie definicje podgladowe istnieja tylko w przegladarce podczas sesji zdjeciowej.
  await page.route('**/src/combat/weapons/weaponSchema.ts*', async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    const extra = Object.entries(gadgets)
      .map(
        ([id, data]) =>
          'weaponDefinitions.set(' +
          JSON.stringify(id) +
          ',{...weaponDefinitions.get("pistol"),...' +
          JSON.stringify({ ...data, id, name: id }) +
          '});',
      )
      .join('\n');
    await route.fulfill({ response, body: source + '\n' + extra });
  });
  await page.goto('http://localhost:4231/?scene=weapons-test&debug=1&fx=lite');
  await page.waitForFunction(
    () => window.__neoryder?.sceneId() === 'weapons-test',
    null,
    { timeout: 120000 },
  );
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 640, y: 360 } });
  await page.addStyleTag({ content: '.lil-gui{display:none!important}' });
  const command = (line) =>
    page.evaluate((s) => window.__neoryder.command(s), line);
  for (const id of ids) {
    await command('ads guide off');
    await command('weapon ' + id);
    await page.waitForFunction(
      (id) => window.__neoryder.query('weapon') === id,
      id,
    );
    await page.waitForFunction(
      () =>
        window.__neoryder.query('ads')?.eye &&
        window.__neoryder.query('ads').amount < 0.01,
    );
    const tick = await page.evaluate(() => window.__neoryder.tick());
    await page.waitForFunction((t) => window.__neoryder.tick() > t + 30, tick);
    await page.screenshot({ path: output + '/' + id + '_hip.png' });
    await command('ads guide on');
    await page.mouse.down({ button: 'right' });
    await page.waitForFunction(
      () => window.__neoryder.query('ads').amount > 0.99,
    );
    await page.screenshot({ path: output + '/' + id + '_ads.png' });
    await page.mouse.up({ button: 'right' });
    console.log(id + ' hip + ADS');
  }
} finally {
  await browser.close();
}
