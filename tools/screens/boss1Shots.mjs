// Zrzuty areny bossa „Wnętrze symulacji” (boss1) do oceny wizualnej.
// Użycie: node tools/screens/boss1Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'boss1'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-spawn', 'tp 0 15 0 4'],
  ['02-core', 'tp 0 13 0 38'],
  ['03-edge-north', 'tp 0 -17.5 0 -4'],
  ['04-edge-east', 'tp 17.5 0 -90 2'],
  ['05-abyss', 'tp 0 -18.5 0 -45'],
  ['06-boss-close', 'tp 0 -2 0 8'],
  ['07-phase2', 'tp 0 14 0 10', ['boss phase 2']],
  ['08-phase3', 'tp 6 12 20 12', ['boss phase 3']],
  ['09-phase3-edge', 'tp -16 -8 -120 -2'],
];
const server = await createServer({
  server: {
    host: '127.0.0.1',
    port: 0,
    open: false,
    // Bez obserwacji plików i HMR: zmiana danych w trakcie zrzutów (np. równoległa edycja tekstów) nie przeładuje strony.
    watch: null,
    hmr: false,
    // W worktree `node_modules` bywa łączem (junction) do repozytorium głównego: Vite rozwiązuje je do
    // ścieżki spoza katalogu projektu i odmawia fontów (403). Dopuszczamy rzeczywistą ścieżkę node_modules.
    fs: {
      allow: [
        searchForWorkspaceRoot(process.cwd()),
        realpathSync(resolve('node_modules')),
      ],
    },
  },
  logLevel: 'error',
});
let browser;
const diagnostics = [];
try {
  await server.listen();
  const address = server.httpServer.address();
  if (!address || typeof address === 'string')
    throw new Error('Vite nie przydzielił portu TCP.');
  const base = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  await mkdir(output, { recursive: true });
  const open = async (query) => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(240_000);
    page.on('pageerror', (e) => diagnostics.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') diagnostics.push(m.text());
    });
    page.on('response', (r) => {
      if (r.status() >= 400) diagnostics.push(`HTTP ${r.status()}: ${r.url()}`);
    });
    await page.goto(`${base}/?${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => window.__neoryder || document.querySelector('.scene-error'),
    );
    const failure = await page.evaluate(
      () => document.querySelector('.scene-error')?.textContent ?? null,
    );
    if (failure) throw new Error(failure);
    // Panel lil-gui (debug) zasłania kadr.
    await page.addStyleTag({ content: '.lil-gui{display:none!important}' });
    return page;
  };
  const page = await open('scene=room-test&room=boss1&debug=1&seed=boss1-shots');
  await page.waitForTimeout(9000);
  await page.waitForFunction(() => window.__neoryder?.command);
  await page.evaluate(() => window.__neoryder.command('god'));
  for (const [name, cmd, pre = []] of SHOTS) {
    if (filter && !name.includes(filter)) continue;
    for (const c of pre) {
      const r = await page.evaluate((x) => window.__neoryder.command(x), c);
      console.log(c, '→', r);
    }
    await page.evaluate((c) => window.__neoryder.command(c), cmd);
    await page.waitForTimeout(pre.length ? 2500 : 3000);
    const file = join(output, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  await page.close();
  if (diagnostics.length)
    console.log('Diagnostyka: ' + [...new Set(diagnostics)].join(' | '));
} finally {
  await browser?.close();
  await server.close();
}
