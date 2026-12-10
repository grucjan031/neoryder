// Zrzuty areny „Laboratorium GOLIAT” (boss3) i mutanta do oceny wizualnej.
// Użycie: node tools/screens/boss3Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'boss3'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const R = 'boss respawn';
const SHOTS = [
  ['01-spawn', 'tp 0 23 0 4', [R], 500],
  ['02-hall', 'tp 0 15 0 12', [R], 300],
  ['03-chamber', 'tp 5 -8 25 14', [R], 300],
  ['04-tanks-west', 'tp -16 6 70 10', [R], 300],
  ['05-tanks-east', 'tp 16 -10 -100 10', [R], 300],
  ['06-tank-close', 'tp -22.5 -6 90 10', [R], 300],
  ['07-south', 'tp 0 -6 180 12', [R], 300],
  ['08-cells', 'tp 21 -15 0 4', [R], 300],
  ['09-servers', 'tp -17 -15 35 4', [R], 300],
  ['10-surgery', 'tp -14 21.5 110 2', [R], 300],
  ['11-analytics', 'tp 10 21.5 -110 2', [R], 300],
  ['12-control', 'tp 6 24.6 40 -4 4.6', [R], 300],
  ['13-gallery', 'tp -20 23 -45 -8 4.6', [R], 300],
  ['14-ceiling', 'tp 8 6 50 45', [R], 300],
  ['20-boss', 'tp 0 -4 0 8', [R], 300],
  ['21-run', 'tp 0 14 0 4', [R], 900],
  ['22-swipe', 'tp 0 -6 0 12', [R, 'boss pattern swipe'], 350],
  ['23-swipe-hit', 'tp 0 -6 0 12', [], 350],
  ['24-charge', 'tp 2 6 5 6', [R, 'boss pattern charge'], 700],
  ['25-charge-run', 'tp 8 6 25 4', [], 450],
  ['26-leap', 'tp 0 0 0 8', [R, 'boss pattern leap'], 650],
  ['27-leap-air', 'tp 6 4 25 12', [], 500],
  ['28-wave', 'tp 0 0 0 8', [R, 'boss pattern wave'], 800],
  ['29-wave-ring', 'tp 0 2 0 2', [], 500],
  ['30-fire', 'tp 0 2 0 8', [R, 'boss pattern fan'], 600],
  ['31-fire-fly', 'tp 5 3 25 6', [], 500],
  ['32-summon', 'tp 0 -2 0 8', [R, 'boss pattern summon'], 700],
  ['33-death', 'tp 0 -2 0 2', [R, 'kill all', 'kill all', 'kill all'], 1600],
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
    'scene=room-test&room=boss3&debug=1&seed=boss3-shots',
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
