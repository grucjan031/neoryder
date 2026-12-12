// Zrzuty Kane'a (boss5): model, ostrze, ruchy pojedynkowe i wyparowanie.
// Użycie: node tools/screens/kaneShots.mjs [katalog] [filtr] [zapytanie sceny]
// Domyślnie arena boss5; bez niej np. `scene=boss-test&boss=kane&debug=1`.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [
  outArg,
  filter = '',
  query = 'scene=room-test&room=boss5&debug=1&seed=kane-shots',
] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'kane'));
/** [nazwa, komendy przed ujęciem, czas oczekiwania ms] */
const SHOTS = [
  ['01-intro', [], 1800],
  ['02-idle', [], 1500],
  ['03-combo-tel', ['boss pattern combo'], 350],
  ['04-combo-1', [], 300],
  ['05-combo-3', [], 700],
  ['06-dash', ['boss pattern dash'], 520],
  ['07-dash-2', [], 220],
  ['08-blink-out', ['boss pattern blink'], 620],
  ['09-blink-in', [], 250],
  ['10-blink-cut', [], 300],
  ['11-fan', ['boss pattern fan'], 620],
  ['12-push', ['boss pattern push'], 560],
  ['13-phase2', ['boss phase 2'], 1600],
  ['13-sweep', ['boss pattern sweep'], 1000],
  ['14-sweep-on', [], 700],
  ['15-wave', ['boss pattern wave'], 900],
  ['16-phase3', ['boss phase 3'], 1600],
  ['16-rain', ['boss pattern rain'], 1300],
  ['17-rain-hit', [], 500],
  ['18-death', ['kill all', 'kill all', 'kill all'], 900],
  ['19-vanish', [], 1500],
  ['20-vanish-end', [], 1200],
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
  const page = await open(query);
  await page.waitForTimeout(7000);
  await page.waitForFunction(() => window.__neoryder?.command);
  await page.evaluate(() => window.__neoryder.command('god'));
  for (const [name, pre = [], waitMs] of SHOTS) {
    if (filter && !name.includes(filter)) continue;
    for (const c of pre) {
      const r = await page.evaluate((x) => window.__neoryder.command(x), c);
      console.log(c, '→', r);
    }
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
