// Zrzuty kryjówki „Węzeł Kamienna” do oceny (docs/maps/hideout.md §8): 10 widoków audytu (`?scene=map-audit`)
// i 45 ujęć FPP z `hub tp` (pozycje jak w tabeli ujęć w docs/systems/hub.md).
// Użycie: node tools/screens/hideoutShots.mjs [katalog] [audit|fpp|all] [filtr nazwy]
// Domyślnie: artifacts/maps/hideout/after, all. Uruchamia własny serwer Vite i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, mode = 'all', filter = ''] = process.argv.slice(2);
if (!['audit', 'fpp', 'all'].includes(mode))
  throw new Error(
    'Użycie: node tools/screens/hideoutShots.mjs [katalog] [audit|fpp|all] [filtr]',
  );
const output = resolve(outArg ?? join('artifacts', 'maps', 'hideout', 'after'));
/** Ujęcia FPP: `hub tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X). */
const FPP = [
  ['fpp-01-spawn', 'hub tp -3.2 12.2 0 2'],
  ['fpp-02-vault-k', 'hub tp -2 8 30 25'],
  ['fpp-03-missions', 'hub tp -4 -7.5 0 2'],
  ['fpp-04-wagon', 'hub tp -9 -8.5 180 -4'],
  ['fpp-05-train-p2', 'hub tp -20 10 20 3'],
  ['fpp-06-p2-west', 'hub tp 10 10 90 3'],
  ['fpp-07-canteen', 'hub tp -27 -18.5 0 -8'],
  ['fpp-08-quarters', 'hub tp -10 -18.5 0 -5'],
  ['fpp-09-radio', 'hub tp 9 -18.5 0 -8'],
  ['fpp-10-power', 'hub tp 20 -18.5 0 -8'],
  ['fpp-11-corridor', 'hub tp -20 -15.5 -90 0'],
  ['fpp-12-market', 'hub tp -20 16 210 -4'],
  ['fpp-13-bar', 'hub tp -4 15.2 180 -6'],
  ['fpp-14-server', 'hub tp 12 15 180 -6'],
  ['fpp-15-escalator', 'hub tp 30 15 180 18'],
  ['fpp-16-arena', 'hub tp 30 -8.5 -80 0'],
  ['fpp-17-portal-w', 'hub tp -32 9.5 45 -6'],
  ['fpp-18-den', 'hub tp -26 9.5 120 -10'],
  ['fpp-19-memorial', 'hub tp -8 28.5 180 0'],
  // Drugie ujęcie każdego pomieszczenia (docs/maps/qa.md, etap B) i ciągi komunikacyjne.
  ['fpp-20-canteen-back', 'hub tp -19 -24.6 65 -4'],
  ['fpp-21-canteen-counter', 'hub tp -26 -24.9 0 -4'],
  ['fpp-22-quarters-back', 'hub tp 1 -24.3 90 -4'],
  ['fpp-23-quarters-medic', 'hub tp -3.6 -24.2 -45 -8'],
  ['fpp-24-radio-back', 'hub tp 5.2 -19 -40 -4'],
  ['fpp-25-power-back', 'hub tp 24.6 -25.4 -215 -6'],
  ['fpp-26-corridor-back', 'hub tp 24 -15.5 90 0'],
  ['fpp-27-toilet', 'hub tp 27 -14.8 -60 -8'],
  ['fpp-28-market-stalls', 'hub tp -26.5 20.5 180 -4'],
  ['fpp-29-market-back', 'hub tp -16 31 45 -3'],
  ['fpp-30-booths', 'hub tp -29.5 25.2 90 -4'],
  ['fpp-31-bar-back', 'hub tp -9 25 -20 -4'],
  ['fpp-32-bar-counter', 'hub tp -1.5 19 -90 -4'],
  ['fpp-33-server-back', 'hub tp 15.4 22.2 90 -4'],
  ['fpp-34-server-racks', 'hub tp 13.5 18.8 -110 -4'],
  ['fpp-35-escalator-side', 'hub tp 25.2 16 200 12'],
  ['fpp-36-p1-east', 'hub tp 12 -9 -90 2'],
  ['fpp-37-p1-west', 'hub tp -14 -9 90 2'],
  ['fpp-38-p2-east', 'hub tp 8 10 -90 2'],
  ['fpp-39-arena-corner', 'hub tp 36 -7.5 45 -4'],
  ['fpp-40-memorial-back', 'hub tp -8 30.4 0 0'],
  ['fpp-41-den-front', 'hub tp -31 8 200 -8'],
  ['fpp-42-trophies', 'hub tp 34 8 -120 0'],
  ['fpp-43-noodles', 'hub tp -25.2 -25.6 25 -22'],
  ['fpp-44-medic', 'hub tp -0.7 -25.8 0 -14'],
  ['fpp-45-stall', 'hub tp -26.5 26.2 150 -8'],
];
/** Równoległe strony (GPU przez ANGLE D3D11). */
const WORKERS = 3;
/** Czekamy, aż kamera, modele i napisy się ustalą. */
const SETTLE_MS = { load: 7000, audit: 500, fpp: 900 };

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
  if (mode !== 'fpp') {
    const page = await open(
      'scene=map-audit&map=hideout&debug=1&seed=map-audit',
    );
    const views = await page.evaluate(() =>
      window.__neoryder.query('auditViews'),
    );
    for (const [index, view] of views.entries()) {
      if (filter && !view.includes(filter)) continue;
      await page.evaluate(
        (v) => window.__neoryder.command('audit view ' + v),
        view,
      );
      await page.waitForFunction(
        (v) => window.__neoryder.query('auditView') === v,
        view,
      );
      await page.waitForTimeout(SETTLE_MS.audit);
      const file = join(
        output,
        `${String(index + 1).padStart(2, '0')}-${view}.png`,
      );
      await page.screenshot({ path: file });
      console.log(file);
    }
    await page.close();
  }
  if (mode !== 'audit') {
    const queue = FPP.filter(([name]) => !filter || name.match(filter));
    const worker = async () => {
      if (!queue.length) return;
      const page = await open('scene=hub&debug=1&seed=hub-shots');
      await page.waitForFunction(() => window.__neoryder?.command);
      await page.waitForTimeout(SETTLE_MS.load);
      // Sama mapa: bez HUD-u i ostrza.
      await page.addStyleTag({
        content:
          'body *:not(:has(canvas)):not(canvas){visibility:hidden!important}',
      });
      await page.evaluate(() => window.__neoryder.command('hub blade off'));
      for (let shot; (shot = queue.shift());) {
        const [name, cmd] = shot;
        await page.evaluate((c) => window.__neoryder.command(c), cmd);
        await page.waitForTimeout(SETTLE_MS.fpp);
        await page.screenshot({ path: join(output, `${name}.png`) });
        console.log(name);
      }
      await page.close();
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
  }
  if (diagnostics.length)
    console.log('Diagnostyka:\n' + [...new Set(diagnostics)].join('\n'));
} finally {
  try {
    await browser?.close();
  } finally {
    await server.close();
  }
}
