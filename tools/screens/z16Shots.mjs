// Zrzuty szlifów B-Z16: księga Klasera na stole w kryjówce, mina Minerki z 6 m, Rakietnik i Minerka z 20 m.
// Użycie: node tools/screens/z16Shots.mjs [klaser|mina|dystans|all] [katalog]
// Uruchamia własny serwer Vite na porcie 4256 i zamyka go na końcu (bez obserwacji plików).
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [mode = 'all', outArg] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'bronie-z16'));
const PORT = 4256;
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

  if (mode === 'klaser' || mode === 'all') {
    const page = await open('scene=hub&debug=1&fx=lite&seed=z16-klaser');
    await page.waitForTimeout(8000);
    await cmd(page, 'hub tp -3.2 12.2 152 -6');
    await shot(page, 'klaser-wejscie');
    await cmd(page, 'hub tp -4.9 14.5 160 -22');
    await shot(page, 'klaser-2m');
    await cmd(page, 'hub tp -5.5 15.2 180 -38');
    await shot(page, 'klaser-blisko');
    await page.close();
  }
  const query = (page, name) =>
    page.evaluate((key) => window.__neoryder.query(key), name);
  const arena = async (seed) => {
    const page = await open(
      `scene=arena&debug=1&fx=lite&seed=${seed}&loadout=gunner`,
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
  if (mode === 'mina' || mode === 'all') {
    // Mina Minerki z 6 m na nocnej arenie: czekamy na uzbrojon� min�, zatrzymujemy AI i ustawiamy kamer�.
    const page = await arena('z16-mine');
    await cmd(page, 'spawn minelayer');
    let mine = null;
    for (let i = 0; i < 120 && !mine; i++) {
      await page.waitForTimeout(1000);
      const moves = await query(page, 'enemyMoves');
      mine =
        moves.find((m) => m.kind === 'mine' && m.phase === 'armed') ?? null;
    }
    if (!mine) throw new Error('Minerka nie po�o�y�a miny.');
    await cmd(page, 'freeze');
    console.log('mina', JSON.stringify(mine));
    await cmd(page, `tp ${mine.x} ${mine.z + 6} 0 -6`);
    await shot(page, 'mina-6m');
    await cmd(page, `tp ${mine.x} ${mine.z + 2.5} 0 -25`);
    await shot(page, 'mina-2m');
    await page.close();
  }
  if (mode === 'dystans' || mode === 'all') {
    // Rakietnik i Minerka z 20 m: AI zatrzymane tu� po `spawn`, gracz cofni�ty o 12 m od wroga (8 m z przodu).
    for (const kind of ['rocketeer', 'minelayer']) {
      const page = await arena(`z16-${kind}`);
      await cmd(page, 'freeze');
      await cmd(page, `spawn ${kind}`);
      await cmd(page, 'tp 0 12 0 -2');
      await shot(page, `${kind}-20m`);
      await page.close();
    }
  }
  if (diagnostics.length)
    console.log('Diagnostyka:\n' + [...new Set(diagnostics)].join('\n'));
} finally {
  await browser?.close();
  await server.close();
}
