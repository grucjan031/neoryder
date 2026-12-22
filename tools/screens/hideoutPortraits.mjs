// Portrety mieszkańców kryjówki do oceny modeli: gracz staje przed każdym NPC i patrzy mu w twarz.
// Użycie: node tools/screens/hideoutPortraits.mjs [katalog] [filtr id] [odległość m] [misje|all]
import { readdirSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [outArg, filter = '', distArg = '0.8', campaign = ''] =
  process.argv.slice(2);
const output = resolve(outArg ?? 'artifacts/maps/hideout/portraits');
const distance = Number(distArg);
/** Promień kapsuły NPC: bliżej gracz nie podejdzie. */
const missions =
  campaign === 'all'
    ? readdirSync('src/data/missions')
        .filter((f) => /^m\d\d-/.test(f))
        .map((f) => f.replace('.json', ''))
        .join(',')
    : campaign || 'none';
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, open: false, watch: null, hmr: false },
  logLevel: 'error',
});
let browser;
const errors = new Set();
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  await mkdir(output, { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.setDefaultTimeout(240_000);
  page.on('pageerror', (e) => errors.add(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.add(m.text()));
  await page.goto(
    `${base}/?scene=hub&debug=1&seed=hub-shots&campaign=${missions}`,
  );
  await page.waitForFunction(
    () => window.__neoryder?.query('hubNpcHeads')?.[0]?.head.length,
  );
  await page.waitForTimeout(6000);
  await page.addStyleTag({
    content:
      'body *:not(:has(canvas)):not(canvas){visibility:hidden!important}',
  });
  const cmd = (c) => page.evaluate((v) => window.__neoryder.command(v), c);
  await cmd('hub blade off');
  const heads = () =>
    page.evaluate(() => window.__neoryder.query('hubNpcHeads'));
  for (const { id } of await heads()) {
    if (filter && !id.match(filter)) continue;
    for (let i = 0; i < 3; i++) {
      const { yaw, head } = (await heads()).find((n) => n.id === id);
      const x = head[0] + Math.sin(yaw) * distance;
      const z = head[2] + Math.cos(yaw) * distance;
      const level = head[1] > 5.9 ? 5.5 : 0;
      const eye = 1.62 + level;
      const back = (yaw * 180) / Math.PI;
      const pitch =
        (Math.atan2(head[1] + 0.06 - eye, distance) * 180) / Math.PI;
      await cmd(`hub tp ${x} ${z} ${back} ${pitch} ${level}`);
      await page.waitForTimeout(i ? 350 : 1500);
      if (i === 0) await cmd(`hub talk ${id}`);
    }
    await page.screenshot({
      path: join(output, `${id}.png`),
      clip: { x: 340, y: 60, width: 600, height: 600 },
    });
  }
  if (errors.size) console.log([...errors].join('\n').slice(0, 1500));
} finally {
  await browser?.close();
  await server.close();
}
