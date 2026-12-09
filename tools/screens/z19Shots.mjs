// Zrzuty partii 6 B-Z19: Łańcuchowiec, Mnich, Szczur, Miażdżyciel, Miotacz i Łapacz obok Szturmowca (8 i 20 m) oraz kluczowe klatki akcji.
// Użycie: node tools/screens/z19Shots.mjs [dystans|akcja|all] [katalog]
// Uruchamia własny serwer Vite na porcie 4259 i zamyka go na końcu (bez obserwacji plików).
import { realpathSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

const [mode = 'all', outArg] = process.argv.slice(2);
const output = resolve(outArg ?? join('artifacts', 'bronie-z19'));
const PORT = 4259;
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
  const kinds = ['chainer', 'monk', 'tunnelRat', 'crusher', 'flamer', 'netter'];
  if (mode === 'dystans' || mode === 'all') {
    // Wróg i Szturmowiec obok siebie, AI zatrzymane tuż po spawnie; 8 m, potem 20 m (gracz cofnięty).
    for (const kind of kinds) {
      const page = await arena(`z19-${kind}`);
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
      ['chainer', -3.5, 0],
      ['monk', -3.5, 0],
      ['tunnelRat', -4.5, -6],
      ['crusher', -2.5, 0],
      ['flamer', -3.5, 0],
      ['netter', -3.5, 0],
    ]) {
      const page = await arena(`z19-close-${kind}`);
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
  const yawTo = (x, z) => (Math.atan2(-x, -z) * 180) / Math.PI;
  if (mode === 'akcja' || mode === 'all' || mode === 'ogien') {
    if (mode !== 'ogien') {
      // Łańcuchowiec: zapowiedź (linia, wirujący hak), hak w locie, przyciąganie.
      const page = await arena('z19-chainer-act');
      await cmd(page, 'timescale 0.25');
      await cmd(page, 'spawn chainer');
      for (const [phase, name] of [
        ['windup', 'chainer-windup'],
        ['hook', 'chainer-hook'],
        ['pull', 'chainer-pull'],
      ]) {
        const m = await waitMove(
          page,
          (x) => x.kind === 'pull' && x.phase === phase,
          1500,
          25,
        );
        console.log(name, JSON.stringify(m));
        await cmd(page, 'timescale 0.01');
        await shot(page, name);
        await cmd(page, 'timescale 0.25');
      }
      await page.close();
    }
    if (mode !== 'ogien') {
      // Mnich: zryw w bok w chwili, gdy gracz na niego celuje.
      const page = await arena('z19-monk-act');
      await cmd(page, 'timescale 0.2');
      await cmd(page, 'spawn monk');
      const m = await waitMove(
        page,
        (x) => x.kind === 'dodge' && x.phase === 'run',
        1500,
        25,
      );
      console.log('dodge', JSON.stringify(m));
      await cmd(page, 'timescale 0.01');
      await shot(page, 'monk-dodge');
      await page.close();
    }
    if (mode !== 'ogien') {
      // Szczur: znacznik włazu z iskrami i wyjście.
      const page = await arena('z19-rat-act');
      await cmd(page, 'timescale 0.25');
      await cmd(page, 'spawn tunnelRat');
      const m = await waitMove(
        page,
        (x) => x.kind === 'burrow' && x.phase === 'gone',
        1500,
        25,
      );
      console.log('hatch', JSON.stringify(m));
      await cmd(page, 'timescale 0.01');
      if (m) await cmd(page, `look ${yawTo(m.x, m.z).toFixed(1)} -20`);
      await shot(page, 'rat-hatch');
      await page.close();
    }
    if (mode !== 'ogien') {
      // Miażdżyciel: krąg zapowiedzi i pierścień fali.
      const page = await arena('z19-crusher-act');
      await cmd(page, 'timescale 0.3');
      await cmd(page, 'spawn crusher');
      for (const [phase, name] of [
        ['windup', 'crusher-windup'],
        ['wave', 'crusher-wave'],
      ]) {
        const m = await waitMove(
          page,
          (x) => x.kind === 'shockwave' && x.phase === phase,
          2000,
          25,
        );
        console.log(name, JSON.stringify(m));
        if (phase === 'wave') await page.waitForTimeout(250);
        await cmd(page, 'timescale 0.01');
        await cmd(page, 'look 0 -22');
        await shot(page, name);
        await cmd(page, 'timescale 0.3');
      }
      await page.close();
    }
    if (mode === 'akcja' || mode === 'all' || mode === 'ogien') {
      // Miotacz: stożek ognia.
      const page = await arena('z19-flamer-act');
      await cmd(page, 'timescale 0.3');
      await cmd(page, 'spawn flamer');
      const m = await waitMove(
        page,
        (x) => x.kind === 'reach' && x.phase === 'flame',
        2000,
        25,
      );
      console.log('flame', JSON.stringify(m));
      await page.waitForTimeout(400);
      await cmd(page, 'timescale 0.01');
      await shot(page, 'flamer-flame');
      await page.close();
    }
    if (mode !== 'ogien') {
      // Łapacz: zapowiedź i sieć w locie.
      const page = await arena('z19-netter-act');
      await cmd(page, 'timescale 0.25');
      await cmd(page, 'spawn netter');
      for (const [phase, name] of [
        ['netWindup', 'netter-windup'],
        ['netFlight', 'netter-net'],
      ]) {
        const m = await waitMove(
          page,
          (x) => x.kind === 'reach' && x.phase === phase,
          2000,
          20,
        );
        console.log(name, JSON.stringify(m));
        await cmd(page, 'timescale 0.01');
        await shot(page, name);
        await cmd(page, 'timescale 0.25');
      }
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
