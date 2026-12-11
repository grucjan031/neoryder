// Zrzuty terminalu transportowego (run23) do oceny wizualnej.
// Użycie: node tools/screens/run23Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run23'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-hala-zachod', 'tp -12.5 1 -90 4', [], 1500],
  ['02-hala-wschod', 'tp 12.5 -1 90 4', [], 800],
  ['03-hala-polnoc', 'tp 0 6.5 0 8', [], 600],
  ['04-hala-poludnie', 'tp -4 -3.5 180 4', [], 600],
  ['05-elektronika', 'tp -15.5 -1 45 -6', [], 600],
  ['06-implanty', 'tp -15.5 11 45 -6', [], 600],
  ['07-zejscie', 'tp -15.5 21 60 -4', [], 600],
  ['08-haker', 'tp -15.5 -13 45 -6', [], 600],
  ['09-magazyn', 'tp 3 -9 50 -4', [], 600],
  ['10-zaplecze', 'tp 5 -9 -45 -4', [], 600],
  ['11-ukryte', 'tp 15 -13 -45 -6', [], 600],
  ['12-bron', 'tp 15 -1 -60 -4', [], 600],
  ['13-naprawa', 'tp 15 1 -120 -4', [], 600],
  ['14-noclegownia', 'tp 15 13 -120 -4', [], 600],
  ['15-tunel', 'tp 5 11 -150 -2', [], 600],
  ['16-bar', 'tp 3 11 135 -4', [], 600],
  ['17-bar-lada', 'tp -6 12 180 -2', [], 600],
  ['18-hala-szyldy-pn', 'tp 1 3.5 0 14', [], 600],
  ['19-hala-szyldy-pd', 'tp 1 -3.5 180 14', [], 600],
  ['20-hala-sufit', 'tp 0 3 0 38', [], 600],
  ['21-hala-wschod-sciana', 'tp 7 2 -90 6', [], 600],
  ['22-hala-srodek', 'tp -12 6.5 90 4', [], 600],
  ['23-zejscie-2', 'tp -26 14 -40 -4', [], 600],
  ['24-ukryte-2', 'tp 27 -21 130 -6', [], 600],
  ['25-tunel-2', 'tp 5 21 60 -4', [], 600],
  ['26-bron-2', 'tp 27 -1 150 -6', [], 600],
  ['27-naprawa-2', 'tp 27 11 -145 -6', [], 600],
  ['28-implanty-2', 'tp -15 1 -120 -4', [], 600],
  ['29-magazyn-2', 'tp -13 -9 30 -4', [], 600],
  ['30-noclegownia-2', 'tp 27 21 -130 -6', [], 600],
  ['31-zaplecze-2', 'tp 13 -21 130 -6', [], 600],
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
    'scene=room-test&room=run23&debug=1&seed=run23-shots',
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
