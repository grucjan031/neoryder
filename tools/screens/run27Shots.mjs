// Zrzuty siedziby sekty Krąg Echa (run27) do oceny wizualnej.
// Użycie: node tools/screens/run27Shots.mjs [katalog] [filtr]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, filter = ''] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'maps', 'run27'));
/** `tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X); `pre` — komendy przed ujęciem. */
const SHOTS = [
  ['01-brama', 'tp 0 19 0 2 0', [], 1500],
  ['02-brama-skrzynki', 'tp 1.5 13.5 80 -12 0', [], 600],
  ['03-brama-okna', 'tp 0 12 180 4 0', [], 600],
  ['04-korytarz-zachodni', 'tp -8.6 19.2 0 0 0', [], 600],
  ['05-korytarz-wschodni', 'tp 8.6 19.2 0 0 0', [], 600],
  ['06-foyer', 'tp 0 9.3 0 2 0', [], 600],
  ['07-foyer-kasa', 'tp -3 2.5 -124 -2 0', [], 600],
  ['08-sanktuarium', 'tp 0 -1.2 0 8 0', [], 800],
  ['09-krag-kamien', 'tp 6.5 -1.5 49 -8 0', [], 800],
  ['10-scena', 'tp 0 -10.6 0 12 0', [], 800],
  ['11-ze-sceny', 'tp 0 -18.6 180 -6 1', [], 800],
  ['12-planowanie', 'tp -11 -11 39 -8 0', [], 600],
  ['13-plan-tablica', 'tp -12.4 -15 90 0 0', [], 600],
  ['14-nasluch', 'tp -11 -2.6 67 -6 0', [], 600],
  ['15-kuchnia', 'tp -12 8.4 34 -8 0', [], 600],
  ['16-ukryta-komora', 'tp -12.2 11.6 117 -6 0', [], 600],
  ['17-archiwum', 'tp 15 -11 0 4 0', [], 600],
  ['18-pokoj-twina', 'tp 10.6 -5 -90 -4 0', [], 600],
  ['19-sypialnia', 'tp 11.6 0.8 -126 -8 0', [], 600],
  ['20-rupieciarnia', 'tp 11.4 11.2 -140 -6 0', [], 600],
  ['21-grafik-dyzurow', 'tp -12.6 2.6 15 -8 0', [], 600],
  ['22-oltarzyk-kanea', 'tp -16.4 15 90 -6 0', [], 600],
  ['23-listy-do-kanea', 'tp -3.6 13.2 90 -22 0', [], 600],
  ['24-whiteboard', 'tp -17.2 -15 90 0 0', [], 600],
  ['25-plan-swiata', 'tp -14.6 -17.6 0 2 0', [], 600],
  ['26-wyjscie', 'tp 15 -15.5 0 4 0', [], 600],
  ['27-sanktuarium-tyl', 'tp 5 -13.4 165 6 0', [], 800],
  ['28-zabite-foyer', 'tp 0 12.4 0 0 0', [], 600],
  ['29-korytarz-zachodni-od-polnocy', 'tp -8.6 1.2 180 0 0', [], 600],
  ['30-korytarz-wschodni-od-polnocy', 'tp 8.6 1.2 180 0 0', [], 600],
  ['31-nasluch-odwrotnie', 'tp -18.4 -8.6 -135 -6 0', [], 600],
  ['32-pokoj-twina-odwrotnie', 'tp 16.6 -5 90 -4 0', [], 600],
  ['33-sypialnia-odwrotnie', 'tp 16.4 8.2 38 -6 0', [], 600],
  ['34-rupieciarnia-odwrotnie', 'tp 18 12 135 -6 0', [], 600],
  ['35-kuchnia-odwrotnie', 'tp -18.4 6 -56 -6 0', [], 600],
  ['36-ukryta-komora-odwrotnie', 'tp -16 18.6 -33 -6 0', [], 600],
  ['37-archiwum-odwrotnie', 'tp 15 -18.6 180 0 0', [], 600],
  ['38-foyer-od-sanktuarium', 'tp 0 1.2 180 0 0', [], 600],
  ['39-planowanie-odwrotnie', 'tp -18.4 -19 -137 -6 0', [], 600],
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
    'scene=room-test&room=run27&debug=1&seed=run27-shots',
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
