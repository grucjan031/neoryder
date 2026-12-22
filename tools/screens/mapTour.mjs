// Obchód mapy oczami gracza: arkusze 2×2 (cztery kierunki) z równomiernie rozłożonych punktów, do których
// gracz naprawdę doszedł (wynik `node tools/maps/playerProbe.mjs <id> --out <katalog>`).
// Użycie: node tools/screens/mapTour.mjs <id...> --probe <katalog> [--out katalog] [--points 10]
//   Wybrane kadry: --at "x,z,yaw[,pitch[,y]];..." (pojedyncze zrzuty 1280×720 zamiast obchodu)
//   Z bossem i falami: --live (scena room-test zamiast map-walk)
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    probe: { type: 'string' },
    out: { type: 'string', default: 'artifacts/maps/tour' },
    points: { type: 'string', default: '0' },
    at: { type: 'string' },
    live: { type: 'boolean' },
    pre: { type: 'string' },
    wait: { type: 'string', default: '700' },
    prefix: { type: 'string', default: 'v' },
  },
});

/** Najdalszy punkt od już wybranych: równe pokrycie także małych pomieszczeń i pięter. */
function viewpoints(walked, count) {
  const own = new Set(
    walked.map((p) => `${Math.floor(p.x)}:${Math.floor(p.z)}`),
  );
  // Punkty z wolnym otoczeniem: kadr spod ściany pokazuje tylko ścianę.
  const open = walked.filter((p) => {
    let n = 0;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        if (own.has(`${Math.floor(p.x) + dx}:${Math.floor(p.z) + dz}`)) n++;
    return n >= 7;
  });
  const pool = open.length > 20 ? open : walked;
  const out = [pool[0]];
  const dist = (a, b) =>
    Math.hypot(a.x - b.x, a.z - b.z) +
    4 * Math.max(0, Math.abs(a.y - b.y) - 0.5);
  while (out.length < count && out.length < pool.length) {
    let best = pool[0];
    let bestD = -1;
    for (const p of pool) {
      const d = Math.min(...out.map((o) => dist(o, p)));
      if (d > bestD) [best, bestD] = [p, d];
    }
    out.push(best);
  }
  return out;
}

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, open: false, watch: null, hmr: false },
  logLevel: 'error',
});
let browser;
const diagnostics = new Set();
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  for (const id of positionals) {
    const dir = resolve(values.out, id);
    await mkdir(dir, { recursive: true });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    page.setDefaultTimeout(240_000);
    page.on('pageerror', (e) => diagnostics.add(`${id}: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') diagnostics.add(`${id}: ${m.text()}`);
    });
    await page.goto(
      values.live
        ? `${base}/?scene=room-test&room=${id}&debug=1&seed=tour`
        : `${base}/?scene=map-walk&map=${id}&debug=1`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.waitForFunction(
      () =>
        window.__neoryder?.command || document.querySelector('.scene-error'),
    );
    const failure = await page.evaluate(
      () => document.querySelector('.scene-error')?.textContent ?? null,
    );
    if (failure) {
      diagnostics.add(`${id}: scena nie startuje: ${failure}`);
      await page.close();
      continue;
    }
    await page.addStyleTag({
      content: values.live
        ? '.lil-gui{display:none!important}'
        : 'body > *:not(canvas):not(:has(canvas)):not(#tour){visibility:hidden!important}.lil-gui{display:none!important}',
    });
    const cmd = (c) => page.evaluate((x) => window.__neoryder.command(x), c);
    await page.waitForTimeout(6000);
    await cmd('god');
    await cmd('viewmodel off');
    for (const c of values.pre?.split(';') ?? [])
      console.log(c, '→', await cmd(c.trim()));
    const shot = async (p, yaw, pitch = -4) => {
      await cmd(`tp ${p.x} ${p.z} ${yaw} ${pitch} ${p.y}`);
      await page.waitForTimeout(Number(values.wait));
      await page.evaluate((t) => {
        let el = document.getElementById('tour');
        if (!el) {
          el = document.createElement('div');
          el.id = 'tour';
          el.style.cssText =
            'position:fixed;left:4px;bottom:4px;z-index:99999;font:bold 16px Consolas;color:#fff1d6;background:#0a0c14cc;padding:2px 6px';
          document.body.append(el);
        }
        el.textContent = t;
      }, `${id} (${p.x}, ${p.y}, ${p.z}) ${yaw}°`);
      return page.screenshot({ type: 'jpeg', quality: 86 });
    };
    if (values.at) {
      const { writeFile } = await import('node:fs/promises');
      for (const [i, spec] of values.at.split(';').entries()) {
        const [x, z, yaw = 0, pitch = -4, y = 0] = spec.split(',').map(Number);
        const file = join(
          dir,
          `${values.prefix}${String(i + 1).padStart(2, '0')}.jpg`,
        );
        await writeFile(file, await shot({ x, y, z }, yaw, pitch));
        console.log(file);
      }
      await page.close();
      continue;
    }
    const probeFile = join(values.probe ?? '', `${id}.json`);
    if (!existsSync(probeFile)) throw new Error(`Brak ${probeFile}`);
    const { walked } = JSON.parse(readFileSync(probeFile, 'utf8'));
    const count =
      Number(values.points) ||
      Math.max(6, Math.min(16, Math.round(walked.length / 130)));
    const sheet = await browser.newPage({
      viewport: { width: 1600, height: 900 },
    });
    for (const [i, p] of viewpoints(walked, count).entries()) {
      const shots = [];
      for (const yaw of [0, 90, 180, 270]) shots.push(await shot(p, yaw));
      await sheet.setContent(
        `<body style="margin:0;background:#000;display:grid;grid-template-columns:1fr 1fr;gap:2px"><style>img{width:799px;display:block}</style>${shots
          .map(
            (b) => `<img src="data:image/jpeg;base64,${b.toString('base64')}">`,
          )
          .join('')}</body>`,
      );
      const file = join(dir, `p${String(i + 1).padStart(2, '0')}.jpg`);
      await sheet.screenshot({ path: file, type: 'jpeg', quality: 84 });
      console.log(file, p.x, p.y, p.z);
    }
    await sheet.close();
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
if (diagnostics.size) {
  console.log('Błędy konsoli:\n' + [...diagnostics].join('\n'));
  process.exitCode = 1;
}
