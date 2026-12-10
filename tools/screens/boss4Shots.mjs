// Zrzuty areny „Zainfekowana symulacja” (boss4) i Infernexa do oceny wizualnej.
// Użycie: node tools/screens/boss4Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'boss4'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const R = 'boss respawn';
const SHOTS = [
  ['01-spawn', 'tp 0 20 0 4', [R], 500],
  ['02-arena', 'tp 0 14 0 14', [R], 300],
  ['03-columns', 'tp 14 6 60 8', [R], 300],
  ['04-edge', 'tp -19 -6 -70 2', [R], 300],
  ['05-lava', 'tp 0 -20 180 35', [R], 300],
  ['06-sky', 'tp 0 10 0 -20', [R], 300],
  ['07-risers', 'tp 0 19 0 10', [R], 2500],
  ['08-risers-later', 'tp 0 19 0 10', [], 4000],
  ['09-corner', 'tp 18 12 -130 6', [R], 300],
  ['20-boss', 'tp 0 1 0 6', [R], 300],
  ['21-walk', 'tp 0 12 0 4', [R], 1100],
  ['22-fan', 'tp 0 4 0 8', [R, 'boss pattern fan'], 700],
  ['23-fan-fly', 'tp 0 4 0 8', [], 450],
  ['24-charge', 'tp 3 6 5 6', [R, 'boss pattern charge'], 750],
  ['25-roll', 'tp 8 6 25 4', [], 450],
  ['26-leap', 'tp 0 2 0 8', [R, 'boss pattern leap'], 650],
  ['27-leap-air', 'tp 6 4 25 12', [], 500],
  ['28-pool', 'tp 0 6 0 20', [], 900],
  ['29-wave', 'tp 0 2 0 8', [R, 'boss pattern wave'], 900],
  ['30-wave-ring', 'tp 0 4 0 2', [], 450],
  ['31-sweep', 'tp 0 3 0 8', [R, 'boss pattern sweep'], 900],
  ['32-sweep-fire', 'tp 0 3 0 8', [], 600],
  ['33-sweep-side', 'tp 9 -2 70 8', [], 500],
  ['34-swarm', 'tp 0 1 0 6', [R, 'boss pattern swarm'], 1100],
  ['35-spores', 'tp 0 1 0 6', [], 900],
  ['36-death', 'tp 0 1 0 4', [R, 'kill all', 'kill all', 'kill all'], 1400],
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
    'scene=room-test&room=boss4&debug=1&seed=boss4-shots',
  );
  await page.waitForTimeout(9000);
  await page.waitForFunction(() => window.__neoryder?.command);
  await page.evaluate(() => window.__neoryder.command('god'));
  for (const [name, cmd, pre = [], waitMs] of SHOTS) {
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
