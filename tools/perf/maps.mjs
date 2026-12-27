// Pomiar wydajności wszystkich map na buildzie produkcyjnym i porównanie obrazu dwóch buildów.
// Opis: docs/systems/render.md, „Pomiar map”.
//   node tools/perf/maps.mjs                              pełny przebieg na dist/ (mapy, bossowie, kryjówka, misje)
//   node tools/perf/maps.mjs --quick                      sześć najcięższych, ok. 1 minuty
//   node tools/perf/maps.mjs --dist perf-report/base,dist --runs 3     na zmianę A B A B
//   node tools/perf/maps.mjs --dist perf-report/base,dist --shots      różnica obrazu tych samych kadrów
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import {
  appendFile,
  mkdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { PNG } from 'playwright-core/lib/utilsBundle';
import { compare, controlledFrames } from './viewDiff.mjs';
import { unlockMission } from './viewDiagnosis.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const { values } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    maps: { type: 'string' },
    quality: { type: 'string', default: 'high' },
    runs: { type: 'string', default: '1' },
    quick: { type: 'boolean', default: false },
    shots: { type: 'boolean', default: false },
    combat: { type: 'string', default: '8' },
    throttle: { type: 'string', default: '1' },
    gpu: { type: 'string', default: 'high' },
    port: { type: 'string', default: '4230' },
    out: { type: 'string', default: 'perf-report' },
    tag: { type: 'string', default: 'mapy' },
    size: { type: 'string', default: '1920x1080' },
    views: { type: 'string' },
    profile: { type: 'boolean', default: false },
    extra: { type: 'string', default: '' },
    resume: { type: 'boolean', default: false },
    lock: { type: 'string', default: '' },
    'wait-for': { type: 'string', default: '' },
  },
});
const ALL = [
  ...Array.from({ length: 30 }, (_, i) => `run${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `boss${i + 1}`),
  'hub',
  'm01-maszty',
  'm07-nocny-dyzur',
  'm14-palacz',
];
const QUICK = ['run14', 'run20', 'run27', 'run30', 'boss5', 'hub'];
const [width, height] = values.size.split('x').map(Number);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// Wspólna karta graficzna: `--lock <plik>` istnieje tylko w trakcie pomiaru jednej mapy, a przed nią
// narzędzie czeka, aż zniknie `--wait-for <plik>` innego programu (starszy niż 10 min to martwy ślad).
const GAP_MS = 4000;
const STALE_MS = 600_000;
async function takeGpu() {
  for (;;) {
    if (values['wait-for']) {
      const busy = await stat(values['wait-for']).catch(() => null);
      if (busy && Date.now() - busy.mtimeMs < STALE_MS) {
        await sleep(500);
        continue;
      }
    }
    if (values.lock) await writeFile(values.lock, String(process.pid));
    if (!values['wait-for']) return;
    // Drugi program mógł zająć kartę między sprawdzeniem a założeniem znacznika.
    const late = await stat(values['wait-for']).catch(() => null);
    if (!late || Date.now() - late.mtimeMs >= STALE_MS) return;
    await releaseGpu();
  }
}
/** Drugi program może akurat czytać znacznik; Windows zgłasza wtedy EBUSY. */
async function releaseGpu() {
  for (let tries = 0; values.lock; tries++)
    try {
      return await rm(values.lock, { force: true });
    } catch (error) {
      if (tries >= 20) throw error;
      await sleep(100);
    }
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    if (values.lock) rmSync(values.lock, { force: true });
    process.exit(1);
  });

/** Punkty kadrów: start i miejsca wejścia wrogów, najdalsze od siebie; zawsze te same dla obu buildów. */
function spread(points, count) {
  const out = [points[0]];
  const distance = (a, b) =>
    Math.hypot(a.x - b.x, a.z - b.z) + 4 * Math.abs((a.y ?? 0) - (b.y ?? 0));
  while (out.length < Math.min(count, points.length)) {
    let best, far;
    for (const p of points) {
      const d = Math.min(...out.map((o) => distance(o, p)));
      if (far === undefined || d > far) [best, far] = [p, d];
    }
    if (far < 1) break;
    out.push(best);
  }
  return out;
}

async function describe(id) {
  const count = Number(values.views ?? (values.quick ? 3 : 6));
  if (id === 'hub') {
    const hub = JSON.parse(
      await readFile(join(ROOT, 'src/data/hub/hideout.json')),
    );
    return {
      id,
      query: 'scene=hub',
      tp: 'hub tp',
      points: spread(
        [
          { ...hub.playerSpawn, y: 0 },
          { x: 0, y: 0, z: 2 },
          ...hub.rooms.map(({ rect }) => ({
            x: (rect.x0 + rect.x1) / 2,
            y: 0,
            z: (rect.z0 + rect.z1) / 2,
          })),
        ],
        count,
      ),
    };
  }
  if (/^m\d\d-/.test(id)) {
    const level = JSON.parse(
      await readFile(join(ROOT, `src/data/levels/${id}.json`)),
    );
    return {
      id,
      query: `scene=mission&mission=${id}`,
      tp: 'tp',
      points: spread(
        [level.playerSpawn, ...level.checkpoints.map((c) => c.position)],
        count,
      ),
      mission: true,
    };
  }
  const room = JSON.parse(
    await readFile(join(ROOT, `src/data/rooms/${id}.json`)),
  );
  return {
    id,
    query: `scene=room-test&room=${id}&loadout=classic`,
    tp: 'tp',
    points: spread(
      [room.playerSpawn, ...(room.spawnPoints ?? [])].map((p) => ({
        x: p.x,
        y: p.y ?? 0,
        z: p.z,
      })),
      count,
    ),
    combat: true,
  };
}
async function serve(dist, port) {
  const child = spawn(
    process.execPath,
    [
      join(ROOT, 'node_modules/vite/bin/vite.js'),
      'preview',
      '--configLoader',
      'runner',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
      '--outDir',
      resolve(ROOT, dist),
    ],
    { cwd: ROOT, stdio: 'ignore' },
  );
  const base = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(base)).ok) return { child, base, name: basename(dist) };
    } catch {
      // serwer jeszcze nie słucha
    }
    await sleep(200);
  }
  child.kill();
  throw new Error(`Serwer ${dist} nie odpowiada.`);
}

/** Liczniki pracy GPU wykonywanej w trakcie gry: kompilacje i wysyłanie tekstur po zdjęciu ekranu ładowania. */
function instrument() {
  const counters = (window.__work = { links: 0, uploads: 0, uploadMs: 0 });
  const proto = WebGL2RenderingContext.prototype;
  const link = proto.linkProgram;
  proto.linkProgram = function (...args) {
    counters.links++;
    return link.apply(this, args);
  };
  for (const name of [
    'texImage2D',
    'texSubImage2D',
    'compressedTexSubImage2D',
  ]) {
    const original = proto[name];
    proto[name] = function (...args) {
      const start = performance.now();
      const result = original.apply(this, args);
      counters.uploads++;
      counters.uploadMs += performance.now() - start;
      return result;
    };
  }
}

/**
 * Identyfikatory Three.js losują z tego samego `Math.random` co cząsteczki. Build z inną liczbą obiektów
 * miałby więc inne iskry i krople; osobny strumień zostawia w różnicy tylko prawdziwe zmiany obrazu.
 */
async function separateUuids(context) {
  await context.addInitScript(() => {
    let seed = 54321;
    globalThis.uuidRandom = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  await context.route('**/assets/*.js', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /Math\.random\(\)\*4294967295/g,
      '(globalThis.uuidRandom??Math.random)()*4294967295',
    );
    await route.fulfill({ response, body });
  });
}

async function open(browser, base, map, controlled) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  if (controlled) await context.addInitScript(controlledFrames);
  else await context.addInitScript(instrument);
  await context.addInitScript((quality) => {
    localStorage.setItem(
      'neoryder.settings',
      JSON.stringify({ quality, autoResolution: false }),
    );
  }, values.quality);
  if (controlled) await separateUuids(context);
  const page = await context.newPage();
  page.setDefaultTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  if (Number(values.throttle) > 1)
    await cdp.send('Emulation.setCPUThrottlingRate', {
      rate: Number(values.throttle),
    });
  if (map.mission) await unlockMission(page, base, map.id);
  const start = Date.now();
  await page.goto(
    `${base}?${map.query}&debug=1&stats=0&seed=mapy${values.extra}`,
  );
  await page.waitForFunction(
    (mission) => {
      const g = window.__neoryder;
      if (g && (!mission || g.query('screen') === 'playing')) return true;
      window.advanceViewFrame?.(0);
      return false;
    },
    map.mission === true,
    controlled ? { polling: 30 } : { polling: 'raf' },
  );
  return { context, page, cdp, errors, loadMs: Date.now() - start };
}

/** Kadry przy zatrzymanym czasie: bez wrogów, więc obciążenie zależy tylko od mapy. */
async function measureViews(page, map) {
  return page.evaluate(
    async ({ map, yaws }) => {
      const g = window.__neoryder;
      const frames = (n) =>
        new Promise((done) => {
          const next = () => (n-- > 0 ? requestAnimationFrame(next) : done());
          next();
        });
      g.command('god');
      g.command('timescale 0');
      const views = [];
      for (const p of map.points)
        for (const yaw of yaws) {
          const reply = g.command(
            `${map.tp} ${p.x} ${p.z} ${yaw} 0 ${p.y ?? 0}`,
          );
          if (!reply.startsWith('Gracz')) throw Error(reply);
          await frames(15);
          // Inne procesy tylko wydłużają pomiar, więc liczy się najlepsze z krótkich okien.
          const deltas = [];
          for (let i = 0; i < 40; i++) {
            const t0 = performance.now();
            await frames(1);
            deltas.push(performance.now() - t0);
          }
          deltas.sort((a, b) => a - b);
          const frameMs = deltas.slice(0, 20).reduce((x, y) => x + y, 0) / 20;
          let p1;
          const s = {};
          for (let i = 0; i < 4; i++) {
            g.command('profile on');
            await frames(14);
            p1 = structuredClone(g.query('frameProfile'));
            g.command('profile off');
            for (const [stage, { cpuMs, gpuMs }] of Object.entries(p1.stages)) {
              const best = (s[stage] ??= { cpuMs, gpuMs });
              best.cpuMs = Math.min(best.cpuMs, cpuMs);
              if (gpuMs !== null)
                best.gpuMs = Math.min(best.gpuMs ?? Infinity, gpuMs);
            }
          }
          views.push({
            x: p.x,
            y: p.y ?? 0,
            z: p.z,
            yaw,
            frameMs,
            cpu: s.sceneRender.cpuMs + s.pipeline.cpuMs + s.step.cpuMs,
            gpu: s.pipeline.gpuMs ?? 0,
            calls: p1.counters.calls,
            triangles: p1.counters.triangles,
            programs: p1.counters.programs,
            lights: p1.counters.lights,
            stages: Object.fromEntries(
              Object.entries(s).map(([k, v]) => [k, [v.cpuMs, v.gpuMs]]),
            ),
          });
        }
      g.command('timescale 1');
      return views;
    },
    { map, yaws: values.quick ? [0, 180] : [0, 90, 180, 270] },
  );
}

/** Walka w najcięższym kadrze: fale wrogów, strzały i cięcia; liczy się rozkład czasu klatek. */
async function measureCombat(page, cdp, map, view, ms) {
  await page.evaluate(
    ({ map, view }) => {
      const g = window.__neoryder;
      g.command(`${map.tp} ${view.x} ${view.z} ${view.yaw} 0 ${view.y}`);
      g.command('wave 2');
    },
    { map, view },
  );
  await page.mouse.click(width / 2, height / 2);
  await sleep(1500);
  await page.mouse.down();
  const played = page.evaluate(
    async ({ ms }) => {
      const g = window.__neoryder;
      const before = { ...window.__work };
      const heapStart = performance.memory?.usedJSHeapSize ?? 0;
      const deltas = [];
      let enemies = 0;
      let last = performance.now();
      const start = last;
      await new Promise((done) => {
        const frame = () => {
          const now = performance.now();
          deltas.push(now - last);
          last = now;
          enemies = Math.max(enemies, Number(g.query('enemies') ?? 0) || 0);
          if (now - start < ms) requestAnimationFrame(frame);
          else done();
        };
        requestAnimationFrame(frame);
      });
      g.command('profile on');
      await new Promise((done) => setTimeout(done, 1200));
      const profiled = structuredClone(g.query('frameProfile'));
      g.command('profile off');
      const sorted = deltas.slice(1).sort((a, b) => a - b);
      const at = (q) =>
        sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
      const s = profiled.stages;
      const info = g.query('renderInfo');
      return {
        frames: sorted.length,
        meanMs: sorted.reduce((a, b) => a + b, 0) / sorted.length,
        p50Ms: at(0.5),
        p99Ms: at(0.99),
        maxMs: sorted.at(-1),
        over17: sorted.filter((d) => d > 16.7).length,
        over33: sorted.filter((d) => d > 33.3).length,
        links: window.__work.links - before.links,
        uploads: window.__work.uploads - before.uploads,
        uploadMs: window.__work.uploadMs - before.uploadMs,
        heapMb: (performance.memory?.usedJSHeapSize ?? 0) / 1048576,
        heapGrowthMb:
          ((performance.memory?.usedJSHeapSize ?? 0) - heapStart) / 1048576,
        enemies,
        step: s.step.cpuMs,
        sceneRender: s.sceneRender.cpuMs,
        pipeline: s.pipeline.cpuMs,
        gpu: s.pipeline.gpuMs,
        calls: profiled.counters.calls,
        triangles: profiled.counters.triangles,
        geometries: info.geometries,
        textures: info.textures,
      };
    },
    { ms },
  );
  // Różne ataki w trakcie okna: strzał, cięcie, moce, skok i doskok.
  const keys = ['Digit2', 'KeyQ', 'Space', 'Digit1', 'KeyE', 'ShiftLeft'];
  for (let i = 0; i * 600 < ms - 600; i++) {
    await sleep(600);
    await page.keyboard.press(keys[i % keys.length]);
  }
  await page.mouse.up();
  return played;
}

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2
    ? s[(s.length - 1) / 2]
    : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

async function shotsOf(browser, base, map, dir, label) {
  const { context, page, errors } = await open(browser, base, map, true);
  const files = [];
  try {
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      window.waitForViewAssets = window.__neoryder
        .query('viewProbe')
        .trackAssetLoads();
      window.__neoryder.command('god');
    });
    let n = 0;
    for (const p of map.points)
      for (const yaw of [0, 90, 180, 270]) {
        await page.evaluate(
          async ({ map, p, yaw }) => {
            const g = window.__neoryder;
            g.command('timescale 0');
            g.command(`${map.tp} ${p.x} ${p.z} ${yaw} 0 ${p.y ?? 0}`);
            for (let i = 0; i < 6; i++) {
              window.advanceViewFrame(1000 / 60);
              await window.waitForViewAssets();
            }
            await window.waitForDecodedImages();
          },
          { map, p, yaw },
        );
        const data = await page.evaluate(() => {
          window.advanceViewFrame(0);
          return document
            .querySelector('#app > canvas')
            .toDataURL('image/png')
            .split(',')[1];
        });
        const file = join(dir, `${map.id}-${n++}-${label}.png`);
        await writeFile(file, Buffer.from(data, 'base64'));
        files.push(file);
      }
  } finally {
    await context.close();
  }
  if (errors.length) console.log(`${map.id} ${label}: ${errors.join('; ')}`);
  return files;
}

async function compareShots(browser, servers, maps) {
  const dir = resolve(ROOT, values.out, `kadry-${values.tag}`);
  await mkdir(dir, { recursive: true });
  const rows = [];
  for (const map of maps) {
    const sets = [];
    for (const [i, server] of servers.entries())
      sets.push(
        await shotsOf(browser, server.base, map, dir, i === 0 ? 'A' : 'B'),
      );
    for (const [i, a] of sets[0].entries()) {
      const { map: image, ...m } = compare(
        PNG.sync.read(await readFile(a)),
        PNG.sync.read(await readFile(sets[1][i])),
        8,
      );
      if (m.max > 2)
        await writeFile(
          a.replace(/A\.png$/, 'diff.png'),
          PNG.sync.write(image),
        );
      rows.push({ map: map.id, i, ...m });
    }
    const own = rows.filter((r) => r.map === map.id);
    console.log(
      `${map.id}: najgorszy kadr ${Math.max(...own.map((r) => r.overTwoPercent)).toFixed(4)}% pikseli > 2/255, ${Math.max(...own.map((r) => r.overPercent)).toFixed(4)}% > 8/255, max ${Math.max(...own.map((r) => r.max))}`,
    );
  }
  await writeFile(join(dir, 'wynik.json'), JSON.stringify(rows, null, 1));
}

const ids = values.maps ? values.maps.split(',') : values.quick ? QUICK : ALL;
// Zegar karty: przy lekkiej scenie sterownik go obniża, więc ta sama praca trwa dłużej. Bez niego
// milisekundy GPU dwóch map nie dają się porównać. Karty bez `nvidia-smi` zostawiają pole puste.
let clocks = [];
const smi =
  values.gpu === 'low'
    ? null
    : spawn(
        'nvidia-smi',
        [
          '--query-gpu=clocks.gr',
          '--format=csv,noheader,nounits',
          '-lms',
          '200',
        ],
        { stdio: ['ignore', 'pipe', 'ignore'] },
      );
smi?.on('error', () => {});
smi?.stdout.on('data', (data) => {
  for (const mhz of String(data).split('\n'))
    if (+mhz) clocks.push(+mhz / 1000);
});
const maps = [];
for (const id of ids) maps.push(await describe(id));
const servers = [];
let browser;
const name = `${values.tag}-${values.quality}${Number(values.throttle) > 1 ? `-cpu${values.throttle}x` : ''}${values.gpu === 'low' ? '-igpu' : ''}`;
const journal = resolve(ROOT, values.out, `${name}.jsonl`);
await mkdir(resolve(ROOT, values.out), { recursive: true });
if (!values.resume && !values.shots) await writeFile(journal, '');
const rows = values.resume
  ? (await readFile(journal, 'utf8').catch(() => ''))
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  : [];
try {
  for (const [i, dist] of values.dist.split(',').entries())
    servers.push(await serve(dist, Number(values.port) + i));
  browser = await chromium.launch({
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-precise-memory-info',
      ...(values.shots
        ? []
        : ['--disable-gpu-vsync', '--disable-frame-rate-limit']),
      ...(values.gpu === 'low' ? ['--force_low_power_gpu'] : []),
    ],
  });
  if (values.shots) await compareShots(browser, servers, maps);
  else
    for (const map of maps)
      for (let run = 0; run < Number(values.runs); run++)
        for (const [index, server] of run % 2
          ? [...servers.entries()].reverse()
          : [...servers.entries()]) {
          const build = `${index}:${server.name}`;
          const same = (r) =>
            r.map === map.id && r.build === build && r.run === run;
          if (rows.some(same)) continue;
          let context;
          await takeGpu();
          try {
            const session = await open(browser, server.base, map, false);
            const { page, cdp, errors, loadMs } = session;
            context = session.context;
            clocks = [];
            const views = await measureViews(page, map);
            const clockGhz = clocks.length ? mean(clocks) : null;
            const cost = (v) => Math.max(v.cpu, v.gpu) + 0.001 * v.calls;
            const reference = rows.find((r) => r.map === map.id);
            const worst = reference
              ? views.find((_, i) => i === reference.worstIndex)
              : views.reduce((a, b) => (cost(b) > cost(a) ? b : a));
            if (values.profile) await cdpProfile(cdp, page, map, worst);
            const combat =
              map.combat && Number(values.combat) > 0
                ? await measureCombat(
                    page,
                    cdp,
                    map,
                    worst,
                    Number(values.combat) * 1000 * (values.quick ? 0.5 : 1),
                  )
                : null;
            const row = {
              map: map.id,
              build,
              run,
              loadMs,
              clockGhz,
              views,
              worst,
              worstIndex: views.indexOf(worst),
              combat,
              errors,
              avg: Object.fromEntries(
                ['frameMs', 'cpu', 'gpu', 'calls', 'triangles'].map((k) => [
                  k,
                  mean(views.map((v) => v[k])),
                ]),
              ),
            };
            rows.push(row);
            // Mapa po mapie na dysk: przerwany pomiar wznawia ta sama komenda z `--resume`.
            await appendFile(journal, JSON.stringify(row) + '\n');
            const f = (v, d = 2) => (v ?? 0).toFixed(d);
            console.log(
              `${map.id.padEnd(12)} ${row.build.padEnd(12)} śr. ${f(row.avg.frameMs)} ms (CPU ${f(row.avg.cpu)} GPU ${f(row.avg.gpu)}${clockGhz ? ` przy ${f(clockGhz)} GHz` : ''}, ${f(row.avg.calls, 0)} wyw., ${f(row.avg.triangles / 1e6)} mln) | max ${f(worst.frameMs)} ms (CPU ${f(worst.cpu)} GPU ${f(worst.gpu)}, ${f(worst.calls, 0)} wyw.)` +
                (combat
                  ? ` | walka p50 ${f(combat.p50Ms)} p99 ${f(combat.p99Ms)} max ${f(combat.maxMs, 0)}, >16,7: ${combat.over17}, link ${combat.links}, tekstury ${combat.uploads}/${f(combat.uploadMs, 0)} ms, wrogowie ${combat.enemies}`
                  : '') +
                ` | start ${f(loadMs / 1000, 1)} s${errors.length ? ` | BŁĘDY ${errors.length}: ${errors[0].slice(0, 200)}` : ''}`,
            );
          } catch (error) {
            console.log(
              `${map.id} ${build}: pominięta, ${String(error).split('\n')[0]}`,
            );
          } finally {
            await context?.close().catch(() => {});
            await releaseGpu();
          }
          if (values.lock) await sleep(GAP_MS);
        }
} finally {
  await browser?.close();
  for (const { child } of servers) child.kill();
  smi?.kill();
}

async function cdpProfile(cdp, page, map, view) {
  await page.evaluate(
    async ({ map, view }) => {
      const g = window.__neoryder;
      g.command(`${map.tp} ${view.x} ${view.z} ${view.yaw} 0 ${view.y}`);
      await new Promise((done) => setTimeout(done, 300));
      g.command('timescale 0');
    },
    { map, view },
  );
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await sleep(3000);
  const { profile } = await cdp.send('Profiler.stop');
  await page.evaluate(() => window.__neoryder.command('timescale 1'));
  const file = resolve(ROOT, values.out, `${values.tag}-${map.id}.cpuprofile`);
  await mkdir(resolve(ROOT, values.out), { recursive: true });
  await writeFile(file, JSON.stringify(profile));
}

if (!values.shots) {
  const table = [];
  for (const map of maps)
    for (const [index, server] of servers.entries()) {
      const own = rows.filter(
        (r) => r.map === map.id && r.build === `${index}:${server.name}`,
      );
      if (!own.length) continue;
      const summary = (pick, digits = 2) => {
        const list = own.map(pick).filter((v) => v !== null && v !== undefined);
        if (!list.length) return '—';
        const m = median(list).toFixed(digits);
        return list.length > 1
          ? `${m} (${Math.min(...list).toFixed(digits)}–${Math.max(...list).toFixed(digits)})`
          : m;
      };
      table.push(
        `| ${map.id} | ${server.name} | ${summary((r) => r.avg.frameMs)} | ${summary((r) => r.avg.cpu)} | ${summary((r) => r.avg.gpu)} | ${summary((r) => r.clockGhz)} | ${summary((r) => r.avg.calls, 0)} | ${summary((r) => r.worst.frameMs)} | ${summary((r) => r.worst.cpu)} | ${summary((r) => r.worst.gpu)} | ${summary((r) => r.worst.calls, 0)} | ${summary((r) => r.combat?.p50Ms)} | ${summary((r) => r.combat?.p99Ms)} | ${summary((r) => r.combat?.maxMs, 0)} | ${summary((r) => r.combat?.links, 0)} | ${summary((r) => r.loadMs / 1000, 1)} |`,
      );
    }
  const dir = resolve(ROOT, values.out);
  await mkdir(dir, { recursive: true });
  const header =
    '| Mapa | Build | Klatka śr. ms | CPU śr. | GPU śr. | Zegar GPU, GHz | Wywołania śr. | Klatka max ms | CPU max | GPU max | Wywołania max | Walka p50 | p99 | max | Kompilacje | Start s |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
  await writeFile(join(dir, `${name}.md`), header + table.join('\n') + '\n');
  await writeFile(join(dir, `${name}.json`), JSON.stringify(rows, null, 1));
  console.log('\n' + header + table.join('\n'));
}
