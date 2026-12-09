// Zrzuty partii 6 B-Z20: Kolos, Bastion, Znacznik, Zagłuszacz, Pochłaniacz i Matka roju obok Szturmowca (8 i 20 m) oraz kluczowe klatki akcji.
// Użycie: node tools/screens/z20Shots.mjs [dystans|akcja|all] [katalog]
// Uruchamia własny serwer Vite na porcie 4260 i zamyka go na końcu (bez obserwacji plików).
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [mode = 'all', outArg] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'bronie-z20'));
const PORT = 4260;
const SETTLE_MS = 5000;

const server = await createServer({
  server: {
    host: '127.0.0.1',
    port: PORT,
    strictPort: true,
    open: false,
    watch: null,
    hmr: false,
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
  browser = await chromium.launch({
    headless: true,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
    ],
  });
  await mkdir(output, { recursive: true });
  const open = async (query) => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    page.setDefaultTimeout(240_000);
    page.on('pageerror', (e) => diagnostics.push(e.message));
    await page.goto(`http://127.0.0.1:${PORT}/?${query}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForFunction(
      () => window.__neoryder || document.querySelector('.scene-error'),
    );
    await page.addStyleTag({
      content: '.lil-gui,.stats{display:none!important}',
    });
    return page;
  };
  const cmd = (page, line) =>
    page.evaluate((c) => window.__neoryder.command(c), line);
  const shot = async (page, name) => {
    await page.waitForTimeout(SETTLE_MS);
    const file = join(output, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  };

  const query = (page, name) =>
    page.evaluate((key) => window.__neoryder.query(key), name);
  const arena = async (seed) => {
    const page = await open(
      `scene=arena&debug=1&fx=lite&seed=${seed}&loadout=classic`,
    );
    await page.waitForFunction(
      () => window.__neoryder?.sceneId?.() === 'arena',
      null,
      { timeout: 120000 },
    );
    await cmd(page, 'god');
    await cmd(page, 'kill all');
    await cmd(page, 'tp 0 0 0 0');
    await page.waitForTimeout(1500);
    return page;
  };
  const kinds = [
    'colossus',
    'bastion',
    'spotter',
    'jammer',
    'absorber',
    'broodMother',
  ];
  if (mode === 'dystans' || mode === 'all') {
    // Wróg i Szturmowiec obok siebie, AI zatrzymane tuż po spawnie; 8 m, potem 20 m (gracz cofnięty).
    for (const kind of kinds.filter(
      (k) => !process.env.ONLY || process.env.ONLY.split(',').includes(k),
    )) {
      const page = await arena(`z20-${kind}`);
      await cmd(page, 'freeze');
      await cmd(page, 'tp -2.4 0 0 0');
      await cmd(page, 'spawn assaulter');
      await cmd(page, 'tp 2.4 0 0 0');
      await cmd(page, `spawn ${kind}`);
      await cmd(page, 'tp 0 0 0 0');
      await page.waitForTimeout(500);
      await shot(page, `${kind}-8m`);
      await cmd(page, 'tp 0 12 0 -2');
      await shot(page, `${kind}-20m`);
      await page.close();
    }
  }
  if (mode === 'blisko' || mode === 'all') {
    // Zbliżenia do oceny sylwetki.
    for (const [kind, z, pitch] of [
      ['colossus', -4.5, 0],
      ['bastion', -3.5, 0],
      ['spotter', -3.5, 0],
      ['jammer', -3.5, 0],
      ['absorber', -3.5, 0],
      ['broodMother', -3.5, 0],
    ]) {
      const page = await arena(`z20-close-${kind}`);
      await cmd(page, 'freeze');
      await cmd(page, `spawn ${kind}`);
      await cmd(page, `tp 0 ${z} 0 ${pitch}`);
      await page.waitForTimeout(500);
      await shot(page, `${kind}-blisko`);
      await page.close();
    }
  }
  const waitMove = async (page, test, tries = 600, ms = 50) => {
    for (let i = 0; i < tries; i++) {
      await page.waitForTimeout(ms);
      const moves = await query(page, 'enemyMoves');
      const m = moves.find(test);
      if (m) return m;
    }
    return null;
  };
  if (mode === 'akcja' || mode === 'all' || mode === 'poprawki') {
    const only = process.env.ONLY?.split(',');
    const act = async (seed, kind, test, name, opts = {}) => {
      if (only && !only.includes(name)) return;
      const page = await arena(seed);
      await cmd(page, `timescale ${opts.scale ?? 0.25}`);
      for (const line of opts.pre ?? []) await cmd(page, line);
      await cmd(page, `spawn ${kind}`);
      if (opts.post) {
        await page.waitForTimeout(800);
        for (const line of opts.post) await cmd(page, line);
      }
      if (opts.fire) {
        await page.keyboard.press('Digit2');
        await page.waitForTimeout(600);
        await page.mouse.move(640, 360);
        await page.mouse.down();
      }
      const m = await waitMove(page, test, 2400, 25);
      console.log(name, JSON.stringify(m));
      if (opts.after) await page.waitForTimeout(opts.after);
      await cmd(page, 'timescale 0.01');
      if (opts.cam) await cmd(page, opts.cam);
      if (opts.look) await cmd(page, opts.look);
      await shot(page, name);
      await page.close();
    };
    await act(
      'z20-colossus-a',
      'colossus',
      (x) => x.kind === 'throw',
      'colossus-windup',
      { cam: 'tp 0 0 0 8' },
    );
    await act(
      'z20-colossus-b',
      'colossus',
      (x) => x.kind === 'grenade',
      'colossus-crate',
      { after: 150, cam: 'tp 0 8 0 8' },
    );
    await act(
      'z20-bastion-a',
      'bastion',
      (x) => x.kind === 'zone' && x.phase === 'barrier',
      'bastion-barrier',
      { after: 600, cam: 'tp 4 -3 39 0' },
    );
    await act(
      'z20-spotter-a',
      'spotter',
      (x) => x.kind === 'zone' && x.phase === 'laser',
      'spotter-laser',
      { after: 300 },
    );
    await act(
      'z20-spotter-b',
      'spotter',
      (x) => x.kind === 'zone' && x.phase === 'lock',
      'spotter-lock',
    );
    await act(
      'z20-jammer-a',
      'jammer',
      (x) => x.kind === 'zone' && x.phase === 'nullZone',
      'jammer-dome',
      { scale: 0.5 },
    );
    await act(
      'z20-absorber-a',
      'absorber',
      (x) => x.kind === 'zone' && x.phase === 'absorb',
      'absorber-charge',
      { post: ['freeze', 'hit 25', 'freeze'] },
    );
    await act(
      'z20-absorber-b',
      'absorber',
      (x) => x.kind === 'release',
      'absorber-release',
      { post: ['hit 25'], look: 'look 0 -10' },
    );
    if (!only || only.includes('brood-split')) {
      const page = await arena('z20-brood-a');
      await cmd(page, 'spawn broodMother');
      await page.waitForTimeout(2500);
      await cmd(page, 'timescale 0.3');
      await cmd(page, 'kill all');
      await page.waitForTimeout(350);
      await cmd(page, 'timescale 0.01');
      await shot(page, 'brood-split');
      await page.close();
    }
  }
  if (diagnostics.length)
    console.log(
      ['Diagnostyka:', ...new Set(diagnostics)].join(String.fromCharCode(10)),
    );
} finally {
  await browser?.close();
  await server.close();
}
