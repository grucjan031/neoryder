// Zrzuty maszyn B-Z18: rój, Pająk, Mech-strażnik i wieżyczka laserowa obok Szturmowca (8 i 20 m) oraz kluczowe klatki akcji.
// Użycie: node tools/screens/z17Shots.mjs [dystans|akcja|all] [katalog]
// Uruchamia własny serwer Vite na porcie 4258 i zamyka go na końcu (bez obserwacji plików).
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [mode = 'all', outArg] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'bronie-z18'));
const PORT = 4258;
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
    for (const kind of ['swarm', 'spider', 'sentinelMech', 'laserTurret']) {
      const page = await arena(`z18-${kind}`);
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
  if (mode === 'blisko') {
    // Zbliżenia: każdy model z 4,5 m (Mech z 7 m), do oceny sylwetki.
    for (const [kind, z, pitch] of [
      ['swarm', -3.5, 0],
      ['spider', -3.5, -4],
      ['sentinelMech', -1, 6],
      ['laserTurret', -3.5, 0],
    ]) {
      const page = await arena(`z18-close-${kind}`);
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
  if (mode === 'akcja' || mode === 'all') {
    {
      // Rój wokół gracza: kule krążą i atakują po dwie.
      const page = await arena('z18-swarm-act');
      await cmd(page, 'timescale 0.5');
      await cmd(page, 'spawn swarm');
      await page.waitForTimeout(4500);
      await cmd(page, 'timescale 0.02');
      await shot(page, 'swarm-around');
      await cmd(page, 'look 70 -8');
      await shot(page, 'swarm-around-bok');
      await page.close();
    }
    {
      // Pająk w locie (faza air skoku).
      const page = await arena('z18-spider-act');
      await cmd(page, 'timescale 0.2');
      await cmd(page, 'spawn spider');
      const m = await waitMove(
        page,
        (x) => x.kind === 'hop' && x.phase === 'air',
        1500,
        30,
      );
      console.log('hop', JSON.stringify(m));
      await cmd(page, 'timescale 0.01');
      await shot(page, 'spider-hop');
      await page.close();
    }
    {
      // Mech: salwa rakiet i chłodnice od tyłu.
      const page = await arena('z18-mech-act');
      await cmd(page, 'timescale 0.3');
      await cmd(page, 'spawn sentinelMech');
      const m = await waitMove(
        page,
        (x) => x.kind === 'machine' && x.phase === 'salvo',
        2000,
        40,
      );
      console.log('salvo', JSON.stringify(m));
      await page.waitForTimeout(1800);
      await cmd(page, 'timescale 0.01');
      await shot(page, 'mech-salvo');
      await cmd(page, 'freeze');
      await cmd(page, 'tp 2.5 -15 160 -8');
      await shot(page, 'mech-radiators-back');
      await page.close();
    }
    {
      // Wieżyczka laserowa: zapowiedź i wiązka.
      const page = await arena('z18-turret-act');
      await cmd(page, 'timescale 0.4');
      await cmd(page, 'spawn laserTurret');
      const w = await waitMove(
        page,
        (x) => x.kind === 'machine' && x.phase === 'warning',
        1500,
        30,
      );
      console.log('warning', JSON.stringify(w));
      await cmd(page, 'timescale 0.01');
      await shot(page, 'turret-warning');
      await cmd(page, 'timescale 0.4');
      const b = await waitMove(
        page,
        (x) => x.kind === 'machine' && x.phase === 'beam',
        1500,
        30,
      );
      console.log('beam', JSON.stringify(b));
      await page.waitForTimeout(500);
      await cmd(page, 'timescale 0.01');
      await shot(page, 'turret-beam');
      await cmd(page, 'tp -7 -3 -60 -6');
      await shot(page, 'turret-beam-side');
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
