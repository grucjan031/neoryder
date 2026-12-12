// Zrzuty bloku przy Kwiatowej (run21) do oceny wizualnej.
// Użycie: node tools/screens/run21Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run21'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-start', 'tp -14 6 0 -3', [], 800],
  ['02-korytarz', 'tp -15 0 -90 -3', [], 500],
  ['03-korytarz-2', 'tp 15 0 90 -3', [], 500],
  ['04-drzwi-71', 'tp -8 0.8 0 -20', [], 500],
  ['05-gracz', 'tp -8 -2.4 0 -8', [], 500],
  ['06-gracz-pokoj', 'tp -10 -5.9 20 -10', [], 500],
  ['07-gracz-lazienka', 'tp -6 -5.9 -20 -12', [], 500],
  ['08-drzwi-72', 'tp 8 0.8 0 -20', [], 500],
  ['09-starsi', 'tp 8 -2.4 0 -8', [], 500],
  ['10-starsi-pokoj', 'tp 6 -5.9 -20 -10', [], 500],
  ['11-starsi-2', 'tp 10 -5.9 20 -10', [], 500],
  ['12-drzwi-73', 'tp -8 -0.8 180 -20', [], 500],
  ['13-rodzina', 'tp -8 2.4 180 -8', [], 500],
  ['14-rodzina-dziecko', 'tp -10 5.9 160 -10', [], 500],
  ['15-rodzina-2', 'tp -6 5.9 200 -10', [], 500],
  ['16-smart', 'tp 8 2.4 180 -8', [], 500],
  ['17-smart-2', 'tp 6 5.9 160 -10', [], 500],
  ['18-smart-3', 'tp 10 5.9 200 -10', [], 500],
  ['19-wyjscie', 'tp 14 -2 0 -3', [], 500],
  ['20-przerazeni', 'tp -8 -3 0 -12', ['civilian alarm'], 3000],
  ['21-noir-korytarz', 'tp -12.8 0 -90 -4', [], 800],
  ['22-kabina-71', 'tp -6.4 -6.3 -35 -12', [], 800],
  ['23-herbata-72', 'tp 8 -2.4 -35 -10', [], 800],
  ['24-dom-73', 'tp -8.3 2.4 -155 -10', [], 800],
  ['25-winda', 'tp 3.5 0.6 90 -4', [], 800],
  ['26-biurko-71', 'tp -7 -2.4 -75 -14', [], 800],
  ['27-fotel-72', 'tp 8.6 -2.6 125 -12', [], 800],
  ['28-dzieci-73', 'tp -9.5 2.6 -25 -14', [], 800],
  ['29-mundur-74', 'tp 7.5 2.4 25 -10', [], 800],
  ['30-korytarz-srodek', 'tp -2 0 90 -6', [], 800],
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
  const page = await open(
    'scene=room-test&room=run21&debug=1&seed=run21-shots',
  );
  await page.waitForTimeout(9000);
  await page.waitForFunction(() => window.__neoryder?.command);
  await page.evaluate(() => window.__neoryder.command('god'));
  for (const [name, cmd, pre = [], waitMs] of SHOTS) {
    await page.evaluate(() => window.__neoryder.command('kill all'));
    if (filter && !name.includes(filter)) continue;
    for (const c of pre) {
      const r = await page.evaluate((x) => window.__neoryder.command(x), c);
      console.log(c, '→', r);
    }
    await page.evaluate((c) => window.__neoryder.command(c), cmd);
    await page.waitForTimeout(waitMs ?? 3000);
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
