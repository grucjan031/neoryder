// Zrzuty areny „Złomowisko Kurogane Arms” (boss2) i Złomiarza do oceny wizualnej.
// Użycie: node tools/screens/boss2Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'boss2'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const R = 'boss respawn';
const SHOTS = [
  ['01-spawn', 'tp 0 18 0 4', [R], 400],
  ['02-mech-front', 'tp 0 -1 0 16', [R], 300],
  ['03-mech-side', 'tp 7 -5 70 14', [R], 300],
  ['04-mech-back', 'tp 2 -17 160 14', [R], 300],
  ['05-fire', 'tp 0 0 0 14', [R, 'boss pattern fan'], 1300],
  ['06-shell', 'tp 0 0 0 14', [], 500],
  ['07-stomp', 'tp 1 -3 5 18', [R, 'boss pattern slam'], 900],
  ['08-swarm', 'tp 3 -2 20 22', [R, 'boss pattern swarm'], 1500],
  ['09-swarm-out', 'tp 3 -2 20 22', [], 1200],
  ['10-bots', 'tp 0 4 0 6', [R, 'boss pattern summon'], 2600],
  ['11-malfunction', 'tp 1 -1 5 16', ['boss pattern malfunction'], 1000],
  ['12-stalled', 'tp 1 -1 5 16', [], 1800],
  ['13-wide-north', 'tp 0 19 0 8', [R], 400],
  ['14-east', 'tp -15 2 -90 4', [R], 400],
  ['15-west', 'tp 15 4 90 4', [R], 400],
  ['16-crusher', 'tp 4 -3 -55 6', [R], 400],
  ['18-hulk', 'tp -5 0 135 -14', [R], 400],
  ['19-giant', 'tp -6 12 -38 14', [R], 400],
  ['20-wall-west', 'tp -6 6 80 8', [R], 400],
  ['21-wall-north', 'tp 4 -6 0 -6', [R], 400],
  ['22-wall-east', 'tp 8 6 -90 -4', [R], 400],
  ['23-cars', 'tp 5 2 0 -8', [R], 400],
  ['24-stack', 'tp -12.5 -4.5 0 -5', [R], 400],
  ['17-death', 'tp 0 -1 0 16', [R, 'kill all', 'kill all', 'kill all', 'kill all'], 1500],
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
  const page = await open('scene=room-test&room=boss2&debug=1&seed=boss2-shots');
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
