// Miniatury broni, ostrzy i dodatków: modele z gry → public/assets/ui/items/<rodzaj>-<id>.webp.
// Użycie: node tools/ui/weaponThumbs.mjs [id...]   (serwer Vite i przeglądarka zamykają się same)
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${ROOT}public/assets/ui/items/`;
const only = process.argv.slice(2);
const ids = async (dir) =>
  (await readdir(`${ROOT}src/data/${dir}`))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -5));

const server = await createServer({
  root: ROOT,
  logLevel: 'error',
  server: { port: 4977, strictPort: true, hmr: false, watch: null },
});
await server.listen();
const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error('BŁĄD', error.message));
  await page.route('**/thumbs.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' }),
  );
  await page.goto('http://localhost:4977/thumbs.html');
  const jobs = [
    ...(await ids('weapons')).map((id) => ['weapon', id]),
    ...(await ids('blades')).map((id) => ['blade', id]),
    ...(await ids('modules')).map((id) => ['module', id]),
  ].filter(([, id]) => only.length === 0 || only.includes(id));
  await mkdir(OUT, { recursive: true });
  await page.addScriptTag({
    type: 'module',
    url: '/tools/ui/weaponThumbsPage.ts',
  });
  await page.waitForFunction(() => window.renderItemThumb, null, {
    timeout: 60_000,
  });
  for (const [kind, id] of jobs) {
    const url = await page.evaluate(
      ([kind, id]) => window.renderItemThumb(kind, id),
      [kind, id],
    );
    if (!url) {
      console.log('pominięto', kind, id);
      continue;
    }
    const data = Buffer.from(url.split(',')[1], 'base64');
    await writeFile(`${OUT}${kind}-${id}.webp`, data);
    console.log(kind, id, data.length);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
