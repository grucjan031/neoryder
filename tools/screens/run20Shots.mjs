// Zrzuty pustostanu (run20) do oceny wizualnej.
// Użycie: node tools/screens/run20Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run20'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-wejscie', 'tp -7 10.5 0 -4 0', [], 600],
  ['02-korytarz', 'tp -20 0 -90 -4 0', [], 600],
  ['03-oboz', 'tp -17 -3.5 50 -12 0', [], 600],
  ['04-n2', 'tp -9 -3.5 50 -10 0', [], 500],
  ['05-klatka-dol', 'tp -12.8 5 90 8 0', [], 500],
  ['06-bieg-a', 'tp -15 6.6 90 10 0.3', [], 500],
  ['07-podest1', 'tp -22.8 4 -90 15 3.6', [], 500],
  ['08-pietro1', 'tp -22 0 -90 -4 3.6', [], 500],
  ['09-rumowisko-gora', 'tp 12.4 -2.9 0 -25 3.6', [], 500],
  ['10-rumowisko-dol', 'tp 9 -11 160 8 0', [], 500],
  ['11-zawalisko', 'tp -12 -3 10 -25 3.6', [], 500],
  ['12-automat', 'tp 20 -4 -20 -10 3.6', [], 500],
  ['13-s1-oboz', 'tp -3 4 120 -12 3.6', [], 500],
  ['14-dziupla', 'tp -14.8 6.6 90 -8 7.2', [], 500],
  ['15-halina', 'tp -17 -3.4 40 -12 7.2', [], 500],
  ['16-pietro2', 'tp 22 0 90 -4 7.2', [], 500],
  ['17-wc', 'tp -13 10 90 -8 0', [], 500],
  ['18-krasnal', 'tp -18 3.8 90 25 3.6', [], 500],
  ['19-s4-rampa', 'tp 23 3.2 160 -8 3.6', [], 500],
  ['20-blokada', 'tp -4 0.5 -90 -6 0', [], 500],
  ['21-spiacy-parter', 'tp -19 -7 50 -25 0', [], 500],
  ['22-spiacy-pietro', 'tp -21 -6 0 -30 3.6', [], 500],
  ['23-nisza', 'tp -15 3.8 90 -15 0', [], 500],
  ['24-pobudka', 'tp -21 -6 0 -20 3.6', ['civilian alarm'], 6000],
  ['25-pobudka-2', 'tp -16 -5 40 -15 3.6', [], 3000],
  // Zbliżenia do oceny wypełnienia obiektów, żarówek i sufitów.
  ['c1-gruz-blokada', 'tp 7 -0.8 90 -12 0', [], 500],
  ['c2-zarowki-pietro2', 'tp -12 0 90 22 7.2', [], 500],
  ['c3-materac', 'tp -19 -8 53 -30 0', [], 500],
  ['c4-sufit-parter', 'tp 14 0 -90 30 0', [], 500],
  ['c5-sofa', 'tp -5 -2 120 -20 3.6', [], 500],
  ['c6-klatka-gora', 'tp -16 2.8 90 30 7.2', [], 500],
  ['c7-npc-korytarz', 'tp 19 0 90 -8 3.6', [], 500],
  ['c8-gruz-pietro', 'tp -9 0 -90 -12 3.6', [], 500],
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
    'scene=room-test&room=run20&debug=1&seed=run20-shots',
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
