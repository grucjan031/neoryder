// Zrzuty terminalu transportowego (run22) do oceny wizualnej.
// Użycie: node tools/screens/run22Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run22'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-wejscie', 'tp -18 22 0 -4', [], 1500],
  ['02-hala', 'tp -10 8 -47 4', [], 800],
  ['03-doki', 'tp 12 2 17 2', [], 600],
  ['04-plac', 'tp 30 8 0 3', [], 600],
  ['05-kontrola', 'tp 4 22 54 -6', [], 600],
  ['06-magazyn', 'tp 8 11 -128 0', [], 600],
  ['07-tajne', 'tp 30 11.6 180 -6', [], 600],
  ['08-operatorzy', 'tp -22.5 -2.5 -129 -4', [], 600],
  ['09-techniczne', 'tp -13 -6 29 -6', [], 600],
  ['10-warsztat', 'tp -25 -5 31 -6', [], 600],
  ['11-biuro', 'tp -25 -3 138 -6', [], 600],
  ['12-szatnia', 'tp -25 11 135 -6', [], 600],
  ['13-hala-wschod', 'tp 22 -14 90 2', [], 600],
  ['14-hala-doki-wzdluz', 'tp -10 -21 -90 1', [], 600],
  ['15-plac-alejka', 'tp 30 -22 180 1', [], 600],
  ['16-techniczne-wschod', 'tp -13 -19 90 -4', [], 600],
  ['17-biuro-drzwi', 'tp -30 -3.2 180 -3', [], 600],
  ['18-szatnia-drzwi', 'tp -25 20 90 -3', [], 600],
  ['19-warsztat-drzwi', 'tp -25 -14 90 -3', [], 600],
  ['20-operatorzy-drzwi', 'tp -18 9.4 0 -3', [], 600],
  ['21-kontrola-wschod', 'tp -10 17 -90 -4', [], 600],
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
    'scene=room-test&room=run22&debug=1&seed=run22-shots',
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
