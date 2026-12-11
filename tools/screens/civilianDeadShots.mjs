// Zrzuty martwych cywili (poza i plama krwi) z bliska, pod kątem około -35°.
// Użycie: node tools/screens/civilianDeadShots.mjs [katalog] [pokój=run25] [filtr] [komenda-przed] [odległość] [pitch] [kąty]
// Uruchamia własny serwer Vite (bez HMR) i zamyka go na końcu.
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [
  outArg,
  room = 'run25',
  filter = '',
  pre = '',
  distArg = '2.4',
  pitchArg = '-35',
  angles = '0,120,240',
] = process.argv.slice(2);
const dist = Number(distArg);
const output = resolve(outArg ?? join('artifacts', 'civilian-dead'));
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
    `scene=room-test&room=${room}&debug=1&seed=dead-shots`,
  );
  await page.waitForTimeout(9000);
  await page.waitForFunction(() => window.__neoryder?.command);
  await page.evaluate(() => window.__neoryder.command('god'));
  if (pre)
    console.log(
      pre,
      '→',
      await page.evaluate((c) => window.__neoryder.command(c), pre),
    );
  if (pre.startsWith('civilian kill')) {
    await page.waitForFunction(() =>
      window.__neoryder
        .query('civilians')
        .filter((c) => c.state === 'dead')
        .every((c) => c.ragdoll?.frozen),
    );
  }
  console.log(
    await page.evaluate(() => window.__neoryder.command('civilian status')),
  );
  const bodies = await page.evaluate(() =>
    window.__neoryder.query('civilians').filter((c) => c.state === 'dead'),
  );
  if (!bodies.length)
    throw new Error(
      'Brak martwych cywilów. Użyj komendy wstępnej „civilian kill”.',
    );
  for (const [i, body] of bodies.entries()) {
    const center = body.ragdoll.current[0].position;
    for (const deg of angles.split(',').map(Number)) {
      const name = `${room}-${String(i).padStart(2, '0')}-${deg}`;
      if (filter && !name.includes(filter)) continue;
      const r = (deg * Math.PI) / 180;
      const x = center.x + Math.sin(r) * dist;
      const z = center.z + Math.cos(r) * dist;
      const cmd = `tp ${x.toFixed(2)} ${z.toFixed(2)} ${deg} ${pitchArg} ${body.position.y}`;
      await page.evaluate((c) => window.__neoryder.command(c), cmd);
      await page.waitForTimeout(700);
      const file = join(output, `${name}.png`);
      await page.screenshot({ path: file });
      console.log(file);
    }
  }
  await page.close();
  if (diagnostics.length)
    console.log('Diagnostyka: ' + [...new Set(diagnostics)].join(' | '));
} finally {
  await browser?.close();
  await server.close();
}
