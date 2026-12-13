// Zrzuty Twina (boss6): dwie klingi, wir, rzut, rozszczepienie i wyparowanie.
// Użycie: node tools/screens/twinShots.mjs [katalog] [filtr] [zapytanie sceny]
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [
  outArg,
  filter = '',
  query = 'scene=boss-test&boss=twin&debug=1&seed=twin-shots',
] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'twin'));
/** [nazwa, komendy przed ujęciem, czas oczekiwania ms] */
const SHOTS = [
  ['01-throw-tel', ['boss pattern throw'], 250],
  ['02-throw-fly', [], 200],
  ['03-throw-fly2', [], 200],
  ['04-throw-fly3', [], 250],
  ['05-throw-catch', [], 450],
  ['06-idle', [], 1500],
  ['07-combo-tel', ['boss pattern combo'], 350],
  ['08-combo-1', [], 300],
  ['09-combo-4', [], 700],
  ['10-spin-tel', ['boss pattern spin'], 350],
  ['11-spin-1', [], 450],
  ['12-spin-2', [], 400],
  ['13-dash', ['boss pattern dash'], 520],
  ['14-phase2', ['boss phase 2'], 1600],
  ['15-split-tel', ['boss pattern split'], 450],
  ['16-split-0', [], 250],
  ['17-split-1', [], 250],
  ['18-split-2', [], 400],
  ['19-split-3', [], 1000],
  ['20-blink-out', ['boss pattern blink'], 620],
  ['21-blink-cut', [], 450],
  ['22-swap', ['boss pattern swap'], 700],
  ['23-death', ['kill all', 'kill all', 'kill all'], 900],
  ['24-vanish', [], 1200],
  ['25-vanish-end', [], 1200],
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
