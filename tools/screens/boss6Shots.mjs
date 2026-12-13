// Zrzuty areny „Jaskinia Twina” (boss6) do oceny wizualnej.
// Użycie: node tools/screens/boss6Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'boss6'));
/** `tp <x> <z> <yaw> <pitch>` (pitch > 0 = w górę). `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const R = 'boss respawn';
const SHOTS = [
  ['01-spawn', 'tp 0 18 0 -4', ['__clear'], 1500],
  ['02-center-north-base', 'tp 0 4 0 -6', [], 300],
  ['03-center-west', 'tp 3 0 90 -2', [], 300],
  ['04-center-east', 'tp -3 0 -90 -2', [], 300],
  ['05-north-south-tunnel', 'tp 0 -10 180 -2', [], 300],
  ['06-ceiling', 'tp 0 2 0 55', [], 300],
  ['07-ceiling-wall', 'tp 4 6 -60 30', [], 300],
  ['08-base-desks', 'tp 0 -8 0 -12', [], 300],
  ['09-base-close', 'tp -3 -11 20 -14', [], 300],
  ['10-depot-west', 'tp -6 -4 80 -6', [], 300],
  ['11-workshop-east', 'tp 9 9.5 -100 -8', [], 300],
  ['12-crack-pool', 'tp 2 -2 -30 8', [], 300],
  ['13-corner-ne', 'tp -12 8 -135 -4', [], 300],
  ['14-low-wide', 'tp 14 -4 120 4', [], 300],
  ['15-tunnel', 'tp 0 22 180 -3', [], 300],
  ['16-pool-close', 'tp 4 -4.5 -42 -25', [], 300],
  ['17-promo-base', 'tp 3 -6 15 -4', [], 300],
  ['18-tarp-close', 'tp -13.6 -4.4 70 -20', [], 300],
  ['20-boss', 'tp 0 4 0 -4', [R], 2600],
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
    'scene=room-test&room=boss6&debug=1&seed=boss6-shots',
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
