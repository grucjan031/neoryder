// Zrzuty tajnego centrum dowodzenia (run26) do oceny wizualnej.
// Użycie: node tools/screens/run26Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run26'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-hol', 'tp 0 20.5 0 2 0', [], 1500],
  ['02-recepcja', 'tp 3 16 90 -4 0', [], 600],
  ['03-kontrola', 'tp 0 11 0 1 0', [], 600],
  ['04-galeria', 'tp 0 2 0 -14 0', [], 800],
  ['05-sala-z-galerii', 'tp -5 1 -25 -22 0', [], 800],
  ['06-schody', 'tp 8.6 -1 0 -16 -0.3', [], 800],
  ['07-sala-podest', 'tp 0.2 -11 0 4 -4.35', [], 800],
  ['08-sala-holo', 'tp 0 -9 180 6 -3.9', [], 800],
  ['09-sala-ekrany', 'tp 8.6 -12 75 6 -4.8', [], 800],
  ['10-odprawy', 'tp -12 14 90 -2 0', [], 600],
  ['11-monitoring', 'tp -12 3 90 -3 0', [], 600],
  ['12-planowanie', 'tp -12 -8 53 -6 0', [], 600],
  ['13-biuro', 'tp 12 12 -107 -5 0', [], 600],
  ['14-operatorzy', 'tp 12 8 -53 -5 0', [], 600],
  ['15-zbrojownia', 'tp 12 -8 -51 -3 0', [], 600],
  ['16-centrum-miasta', 'tp -12 -12 90 -2 -4.8', [], 800],
  ['17-serwerownia', 'tp -12 -2 90 -2 -4.8', [], 800],
  ['18-komunikacja', 'tp 12 -9 -45 -2 -4.8', [], 800],
  ['19-archiwum', 'tp 12 -3 -90 0 -4.8', [], 800],
  ['20-sekretne-przejscie', 'tp 20 -12 180 -2 -4.8', [], 800],
  ['21-serwery-ukryte', 'tp -22 -3 180 -6 -4.8', [], 800],
  ['22-tablica-iskry', 'tp -22 -14 90 0 0', [], 600],
  ['23-poszukiwany', 'tp -14 6.4 -90 0 0', [], 600],
  ['24-zlosliwy-napis', 'tp 20.2 -19 0 -12 0', [], 600],
  ['25-biurko-dowodcy', 'tp 22 16 -90 -25 0', [], 600],
  ['26-lista-placowek', 'tp 21.4 -15.5 0 6 -4.8', [], 800],
  ['27-notatka-iskry', 'tp 23.5 -1.2 -70 -35 -4.8', [], 800],
  ['28-operacja-archiwum', 'tp 26 -5.4 -90 0 -4.8', [], 800],
  ['29-biuro-szeroko', 'tp 14 19 -80 -8 0', [], 600],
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
    'scene=room-test&room=run26&debug=1&seed=run26-shots',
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
