// Zrzuty szlifów B-Z17: Cień, Mignięcie i Iluzjonista obok Szturmowca (8 i 20 m), zapowiedzi, plecy gracza, kopie.
// Użycie: node tools/screens/z17Shots.mjs [dystans|akcja|all] [katalog]
// Uruchamia własny serwer Vite na porcie 4257 i zamyka go na końcu (bez obserwacji plików).
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [mode = 'all', outArg] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'bronie-z17'));
const PORT = 4257;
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
  if (mode === 'dystans' || mode === 'all') {
    // Wróg i Szturmowiec obok siebie, AI zatrzymane tuż po spawnie; 8 m, potem 20 m (gracz cofnięty).
    for (const kind of ['shade', 'blinker', 'illusionist']) {
      const page = await arena(`z17-${kind}`);
      await cmd(page, 'freeze');
      await cmd(page, 'tp -1.6 0 0 0');
      await cmd(page, 'spawn assaulter');
      await cmd(page, 'tp 1.6 0 0 0');
      await cmd(page, `spawn ${kind}`);
      await cmd(page, 'tp 0 0 0 0');
      await page.waitForTimeout(500);
      await shot(page, `${kind}-8m`);
      await cmd(page, 'tp 0 12 0 -2');
      await shot(page, `${kind}-20m`);
      await page.close();
    }
  }
  if (mode === 'akcja' || mode === 'all' || mode === 'kopie') {
    if (mode !== 'kopie') {
      // Cień w ruchu (ukryty) i w zapowiedzi (odsłonięty).
      const page = await arena('z17-shade-move');
      await cmd(page, 'timescale 0.25');
      await cmd(page, 'spawn shade');
      await page.waitForTimeout(3000);
      await cmd(page, 'timescale 0.02');
      await shot(page, 'shade-ruch');
      await cmd(page, 'timescale 0.25');
      let seen = false;
      for (let i = 0; i < 400 && !seen; i++) {
        await page.waitForTimeout(100);
        const moves = await query(page, 'enemyMoves');
        const m = moves.find((x) => x.kind === 'cloak');
        if (m?.phase === 'visible') seen = true;
      }
      await cmd(page, 'hit 1');
      await page.waitForTimeout(300);
      await cmd(page, 'freeze');
      await shot(page, 'shade-odslonienie');
      await page.close();
    }
    if (mode !== 'kopie') {
      // Mignięcie: zapowiedź (zakłócenie) i pojawienie się za plecami (kamera odwrócona).
      const page = await arena('z17-blink');
      await cmd(page, 'timescale 0.1');
      await cmd(page, 'spawn blinker');
      let move = null;
      for (let i = 0; i < 400 && !move; i++) {
        await page.waitForTimeout(100);
        const moves = await query(page, 'enemyMoves');
        move = moves.find((x) => x.kind === 'blink') ?? null;
      }
      console.log('blink', JSON.stringify(move));
      await cmd(page, 'timescale 0.01');
      await shot(page, 'blinker-zapowiedz');
      await cmd(page, 'timescale 0.1');
      for (let i = 0; i < 100; i++) {
        await page.waitForTimeout(50);
        const moves = await query(page, 'enemyMoves');
        const m = moves.find((x) => x.kind === 'blink');
        if (!m || m.phase === 'gone') break;
      }
      await cmd(page, 'timescale 0.01');
      await cmd(page, 'look 180 0');
      await shot(page, 'blinker-za-plecami');
      await page.close();
    }
    {
      const page = await arena('z17-illusionist');
      await cmd(page, 'spawn illusionist');
      await page.waitForTimeout(1500);
      await cmd(page, 'freeze');
      await cmd(page, 'tp 0 8 0 -3');
      await shot(page, 'iluzjonista-kopie');
      await cmd(page, 'tp 0 -4.5 0 -14');
      await shot(page, 'iluzjonista-kopie-blisko');
      await page.close();
    }
  }
  if (diagnostics.length)
    console.log('Diagnostyka:\n' + [...new Set(diagnostics)].join('\n'));
} finally {
  await browser?.close();
  await server.close();
}
