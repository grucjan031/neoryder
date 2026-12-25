// Zrzuty kryjówki „Węzeł Kamienna” do oceny (docs/maps/hideout.md §8): 10 widoków audytu (`?scene=map-audit`)
// i ujęcia FPP z `hub tp` (pozycje jak w tabeli ujęć w docs/systems/hub.md).
// Użycie: node tools/screens/hideoutShots.mjs [katalog] [audit|fpp|all] [filtr nazwy] [misje|all]
// SHOT_UPGRADES=all|<id>:<0-3>,…: rozbudowa skrzydła i jego ujęcia. SHOT_PORT: stały port serwera Vite.
// Domyślnie: artifacts/maps/hideout/after, all. Uruchamia własny serwer Vite i zamyka go na końcu.
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [outArg, mode = 'all', filter = '', campaign = ''] =
  process.argv.slice(2);
if (!['audit', 'fpp', 'all'].includes(mode))
  throw new Error(
    'Użycie: node tools/screens/hideoutShots.mjs [katalog] [audit|fpp|all] [filtr]',
  );
const output = resolve(outArg ?? join('artifacts', 'maps', 'hideout', 'after'));
/** Ujęcia FPP: `hub tp <x> <z> <yaw> <pitch>` (yaw 0 patrzy w −Z, 90 w −X). */
const FPP = [
  ['fpp-01-spawn', 'hub tp -47.5 0 -90 2'],
  ['fpp-02-workshop', 'hub tp -43.2 -1.5 0 -4'],
  ['fpp-03-equipment', 'hub tp -37.4 -2.5 0 0'],
  ['fpp-04-talents', 'hub tp -37.4 -0.5 180 4'],
  ['fpp-05-upgrades', 'hub tp -43.2 1.5 180 -6'],
  ['fpp-06-forge-back', 'hub tp -35 0 90 0'],
  ['fpp-07-lock', 'hub tp -33 2.5 -60 0'],
  ['fpp-08-hall-gate', 'hub tp -27 0 -90 4'],
  ['fpp-09-missions', 'hub tp -23.8 -7 0 4'],
  ['fpp-10-fire', 'hub tp -10 -7 65 -2'],
  ['fpp-11-containers', 'hub tp 2 -7.6 -60 8'],
  ['fpp-12-p1-east', 'hub tp -6 -8.5 -90 4'],
  ['fpp-13-p1-west', 'hub tp 22 -7.6 90 4'],
  ['fpp-14-water', 'hub tp 0 -7.2 200 -12'],
  ['fpp-15-p2-east', 'hub tp -22 8.5 -90 2'],
  ['fpp-16-p2-west', 'hub tp 24 8.5 90 2'],
  ['fpp-17-arena', 'hub tp 22 -7.6 -110 0'],
  ['fpp-18-stall', 'hub tp -12 8 180 -4'],
  ['fpp-19-bar', 'hub tp -8 -15 -30 -4'],
  ['fpp-20-bar-back', 'hub tp -1.6 -21.6 140 -4'],
  ['fpp-21-bar-tomasz', 'hub tp -3 -17 80 -8'],
  ['fpp-22-server', 'hub tp 2.5 15 200 -4'],
  ['fpp-23-server-back', 'hub tp 5.6 19 -60 -4'],
  ['fpp-24-radio', 'hub tp 6.6 17 -70 -4'],
  ['fpp-25-pumps', 'hub tp 23 15 170 -4'],
  ['fpp-26-memorial', 'hub tp -21 14 180 2'],
  ['fpp-27-under-deck', 'hub tp 17.6 -7.6 -30 -4'],
  ['fpp-28-spawn-left', 'hub tp -47.5 0 -40 0'],
  ['fpp-29-spawn-right', 'hub tp -47.5 0 -140 0'],
  ['fpp-30-deck', 'hub tp 21 -9 80 -6 5.5'],
  ['fpp-31-bridge', 'hub tp 6 0 90 -8 5.5'],
  ['fpp-32-gallery-s', 'hub tp 9.5 11.5 60 -10 5.5'],
  ['fpp-33-p2-shops', 'hub tp 2 8.6 130 0'],
  ['fpp-34-lock-south', 'hub tp -31 -1 180 0'],
  ['fpp-35-from-tunnel', 'hub tp 26 -8 60 6'],
  ['fpp-36-forge-lab', 'hub tp -42 2 140 -2'],
  ['fpp-37-bar-door', 'hub tp -8 -7.8 0 4'],
  ['fpp-38-range', 'hub tp 20.5 -8.6 -40 2'],
  ['fpp-39-memorial-side', 'hub tp -19.6 18 60 0'],
  ['fpp-40-p1-stairs', 'hub tp -8 -9 -70 0'],
  ['fpp-41-p2-gate', 'hub tp -15 8.6 100 4'],
  ['fpp-42-store-door', 'hub tp -26.5 -10 0 2'],
  ['fpp-43-store-guard', 'hub tp -26.6 -15 -35 0'],
  ['fpp-44-store-bays', 'hub tp -23.2 -20.4 -70 -2'],
  ['fpp-45-store-jars', 'hub tp -16.6 -15.4 70 0'],
  ['fpp-46-dorm-door', 'hub tp 18.2 -10.8 0 2'],
  ['fpp-47-dorm-stove', 'hub tp 18.6 -15.2 45 -4'],
  ['fpp-48-dorm-bunks', 'hub tp 14.6 -18.4 90 -2'],
  ['fpp-49-dorm-west', 'hub tp 7.6 -18.4 -90 -2'],
  ['fpp-50-dorm-basins', 'hub tp 16.4 -18 -75 -2'],
  ['fpp-51-guard-gate', 'hub tp -25 -3.9 90 0'],
  ['fpp-52-guard-forge', 'hub tp -46.6 2.6 100 0'],
  ['fpp-53-guard-gallery', 'hub tp 7 -8.6 90 -4 5.5'],
  ['fpp-54-mentor-door', 'hub tp -21.6 15.6 90 0'],
  ['fpp-55-mentor-in', 'hub tp -26.2 16 118 -4'],
  ['fpp-56-mentor-bench', 'hub tp -28.4 17.6 180 -10'],
  ['fpp-57-mentor-tea', 'hub tp -27.4 18.2 -135 -8'],
  ['fpp-58-mentor-scar', 'hub tp -29.6 16.6 90 4'],
];
/** Kamienna Dolna: taras, schody, hala, sale, schody kurierów (ostatnia liczba = podłoga pod stopami). */
FPP.push(
  ['fpp-70-dolna-from-spawn', 'hub tp -47.5 0 180 -2'],
  ['fpp-71-dolna-gate', 'hub tp -47.2 7.6 180 -4'],
  ['fpp-72-dolna-terrace', 'hub tp -47.2 12.6 180 -9'],
  ['fpp-73-dolna-terrace-e', 'hub tp -36 12.6 150 -12'],
  ['fpp-74-dolna-terrace-w', 'hub tp -58.6 12.6 -155 -12'],
  ['fpp-75-dolna-foot', 'hub tp -47.2 23.4 180 4 -4.8'],
  ['fpp-76-dolna-kitchen', 'hub tp -52.4 22.4 28 -2 -4.8'],
  ['fpp-77-dolna-fallen', 'hub tp -40.4 19.6 -95 2 -4.8'],
  ['fpp-78-dolna-camp', 'hub tp -46 24.6 -140 0 -4.8'],
  ['fpp-79-dolna-train', 'hub tp -49.6 24 130 2 -4.8'],
  ['fpp-80-dolna-drill', 'hub tp -47.2 38.6 180 2 -4.8'],
  ['fpp-81-dolna-hq', 'hub tp -47.2 50 180 6 -4.8'],
  ['fpp-82-dolna-hq-back', 'hub tp -47.2 60.6 0 6 -4.4'],
  ['fpp-83-dolna-hospital', 'hub tp -33 34.4 -60 -2 -4.8'],
  ['fpp-84-dolna-press', 'hub tp -33 44.1 -75 0 -4.8'],
  ['fpp-85-dolna-armory', 'hub tp -33 56.5 -65 -2 -4.8'],
  ['fpp-86-dolna-shaft', 'hub tp -34.8 14.6 -90 0 -4.8'],
  ['fpp-87-dolna-shaft-up', 'hub tp -30.1 13.6 0 22 -4.8'],
  ['fpp-88-lock-shaft', 'hub tp -30.1 1 180 -4'],
  ['fpp-89-dolna-camp-back', 'hub tp -39.7 35 0 2 -4.8'],
);
/** Skrzydło zachodnie po rozbudowie (tylko z `SHOT_UPGRADES`). */
const WING = [
  ['fpp-60-wing-gate', 'hub tp -47 0 90 2'],
  ['fpp-61-wing-hall', 'hub tp -52 0 90 0'],
  ['fpp-62-wing-hackers', 'hub tp -53.6 1.6 0 0'],
  ['fpp-63-wing-radio', 'hub tp -53.6 -1.6 180 0'],
  ['fpp-64-wing-miners', 'hub tp -60.2 1.6 0 0'],
  ['fpp-65-wing-drones', 'hub tp -60.2 -1.6 180 0'],
  ['fpp-66-wing-intel', 'hub tp -66.8 1.6 0 0'],
  ['fpp-67-wing-smugglers', 'hub tp -66.8 -1.6 180 0'],
  ['fpp-68-wing-post', 'hub tp -65.4 1.4 85 0'],
  ['fpp-69-guard-balcony', 'hub tp 5.2 -3.4 130 -6 5.5'],
];
/** SHOT_VIEWS: plik JSON z własnymi kadrami [[nazwa, komenda]] zamiast listy. */
const CUSTOM = process.env.SHOT_VIEWS
  ? JSON.parse(readFileSync(process.env.SHOT_VIEWS, 'utf8'))
  : null;
const UPGRADES = process.env.SHOT_UPGRADES;
/** Wszystkie misje kampanii: tak kryjówkę widzi gracz po M20. */
const ALL_MISSIONS = readdirSync('src/data/missions')
  .filter((f) => /^m\d\d-/.test(f))
  .map((f) => f.replace('.json', ''))
  .join(',');
/** Równoległe strony (GPU przez ANGLE D3D11). */
const WORKERS = Number(process.env.SHOT_WORKERS ?? 3);
/** Czekamy, aż kamera, modele i napisy się ustalą. */
const SETTLE_MS = { load: 7000, audit: 500, fpp: 2200 };

const server = await createServer({
  server: {
    host: '127.0.0.1',
    port: Number(process.env.SHOT_PORT ?? 0),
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
    const queue = (CUSTOM ?? [...FPP, ...(UPGRADES ? WING : [])]).filter(
      ([name]) => !filter || name.match(filter),
    );
    const worker = async () => {
      if (!queue.length) return;
      const page = await open(
        `scene=hub&debug=1&seed=hub-shots&campaign=${campaign === 'all' ? ALL_MISSIONS : campaign || 'none'}${process.env.SHOT_SHIFT ? `&shift=${process.env.SHOT_SHIFT}` : ''}${process.env.SHOT_STRENGTH ? `&strength=${process.env.SHOT_STRENGTH}` : ''}${UPGRADES ? `&upgrades=${UPGRADES}` : ''}`,
      );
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
        // SHOT_CMD: zdarzenie wymuszone przed kadrem, SHOT_WAIT: ile ms po nim.
        if (process.env.SHOT_CMD)
          await page.evaluate(
            (c) => window.__neoryder.command(c),
            process.env.SHOT_CMD,
          );
        await page.waitForTimeout(
          Number(process.env.SHOT_WAIT) || SETTLE_MS.fpp,
        );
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
