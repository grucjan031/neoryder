// Zrzuty terminalu transportowego (run25) do oceny wizualnej.
// Użycie: node tools/screens/run25Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run25'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-hol', 'tp 0 18 0 4', [], 1500],
  ['02-hol-polnoc', 'tp 2 3 10 8', [], 800],
  ['03-komorkowa', 'tp -17 9 135 -4', [], 600],
  ['04-badacze', 'tp -9 9 130 -4', [], 600],
  ['05-magazyn', 'tp 9 9 -130 -4', [], 600],
  ['06-kwarantanna', 'tp 17 9 -130 -2', [], 600],
  ['07-techniczne', 'tp -17 -5 120 -4', [], 600],
  ['08-probki', 'tp -9 7 40 -6', [], 600],
  ['09-obserwacja', 'tp 14 6 20 0', [], 600],
  ['10-genetyka', 'tp 17 -5 -120 -4', [], 600],
  ['11-szklarnia', 'tp -5 -7 70 10', [], 800],
  ['12-szklarnia-srodek', 'tp -24 -7 -120 8', [], 800],
  ['13-hodowla', 'tp 0 -16 -90 6', [], 800],
  ['14-hodowla-zbiornik', 'tp 17 -12.6 -90 2', [], 800],
  ['15-szklarnia-polnoc', 'tp -17 -9 0 8', [], 800],
  ['16-hodowla-poludnie', 'tp 12 -16 180 6', [], 800],
  ['17-probki-polnoc', 'tp -12 5 0 4', [], 600],
  ['18-zaplecze-polnoc', 'tp -22 5 0 4', [], 600],
  ['19-kapsuly', 'tp 12 -9 0 4', [], 800],
  ['20-hol-wschod', 'tp -5 8 -90 4', [], 800],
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
    'scene=room-test&room=run25&debug=1&seed=run25-shots',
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
