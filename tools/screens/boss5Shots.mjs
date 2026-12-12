// Zrzuty areny „Szczyt” (boss5) do oceny wizualnej.
// Użycie: node tools/screens/boss5Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'boss5'));
/** `tp <x> <z> <yaw> <pitch>` (pitch > 0 = w górę). `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const R = 'boss respawn';
const SHOTS = [
  ['01-spawn', 'tp 0 19 0 -3', [R], 500],
  ['01b-spawn-clear', 'tp 0 19 0 -3', ['__clear'], 1500],
  ['02-center-north', 'tp 0 3 0 -2', [], 300],
  ['03-center-west', 'tp 2 0 90 -3', [], 300],
  ['04-center-east', 'tp -2 0 -90 -3', [], 300],
  ['05-center-south', 'tp 0 -6 180 -4', [], 300],
  ['06-edge-west-abyss', 'tp -24.6 2 92 -30', [], 300],
  ['07-city', 'tp 0 0 -32 1', [], 300],
  ['08-moon-backlight', 'tp -4 16 22 4', [], 300],
  ['09-rocks-close', 'tp -10 -4 40 -8', [], 300],
  ['10-sky', 'tp 0 0 20 28', [], 300],
  ['11-edge-southeast', 'tp 17.4 17.4 -135 -24', [], 300],
  ['12-edge-southwest', 'tp -17.4 17.4 135 -20', [], 300],
  ['13-low-side', 'tp -20 -12 -60 0', [], 300],
  ['14-promo-city-edge', 'tp 11 -21 -30 -4', [], 300],
  ['15-pine-close', 'tp -21 12 120 -25', [], 300],
  ['16-promo-moon-rocks', 'tp 6 6 15 6', [], 300],
  ['20-boss', 'tp 0 1 0 -6', [R], 2600],
  ['21-promo-boss-city', 'tp -5 10 -20 2', [R], 2600],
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
    'scene=room-test&room=boss5&debug=1&seed=boss5-shots',
  );
  await page.waitForTimeout(9000);
  await page.waitForFunction(() => window.__neoryder?.command);
  await page.evaluate(() => window.__neoryder.command('god'));
  // Ujęcia promocyjne: bez interfejsu.
  await page.addStyleTag({
    content: '#hud,.hud,[class*="hud"],[id*="hud"]{display:none!important}',
  });
  for (const [name, cmd, pre = [], waitMs] of SHOTS) {
    if (filter && !name.includes(filter)) continue;
    for (const c of pre) {
      if (c === '__clear') {
        // Ujęcia otoczenia bez bossa: kilka ciosów z przerwami (przejścia faz), aż zniknie.
        for (let i = 0; i < 10; i++) {
          await page.evaluate(() => window.__neoryder.command('kill all'));
          await page.waitForTimeout(900);
        }
        continue;
      }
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
