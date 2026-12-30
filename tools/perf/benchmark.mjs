// Pomiar referencyjny wydajności (S1-04): build produkcyjny + vite preview + Playwright na prawdziwym GPU.
// Uruchomienie: npm run perf:bench -- [opcje]  (opis opcji: docs/systems/render.md, „Pomiar referencyjny”).
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { missionRoutes } from './missionRoutes.mjs';
import { missionMarkdown } from './missionMarkdown.mjs';
import { diagnose } from './viewDiagnosis.mjs';

// Progi raportowe R27. Limit wywołań rysowania pochodzi z ADR 0011 D8.
const BUDGET = {
  low1Fps: 50,
  p99Ms: 20,
  playingMs: 8000,
  firstMaxMs: 100,
  calls: 800,
};

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const { values } = parseArgs({
  options: {
    quality: { type: 'string', default: 'medium' },
    seconds: { type: 'string', default: '10' },
    scenario: { type: 'string', default: 'all' },
    mission: { type: 'string' },
    'profile-views': { type: 'string' },
    'compare-builds': { type: 'string' },
    features: { type: 'string' },
    'startup-only': { type: 'boolean' },
    'cpu-only': { type: 'boolean' },
    md: { type: 'boolean' },
    stats: { type: 'boolean', default: false },
    runs: { type: 'string', default: '2' },
    gpu: { type: 'string', default: 'high' },
    'cpu-throttle': { type: 'string', default: '1' },
    uncapped: { type: 'boolean', default: false },
    port: { type: 'string', default: '4174' },
    'idle-threshold': { type: 'string', default: '15' },
    'idle-timeout-min': { type: 'string', default: '20' },
    'no-wait-idle': { type: 'boolean', default: false },
    tag: { type: 'string', default: '' },
    'load-timeout': { type: 'string', default: '45' },
    // Katalog gotowego buildu do porównań przed/po (domyślnie dist/); bez --dist build robi `npm run perf:bench`.
    dist: { type: 'string', default: '' },
  },
});
const SCENARIOS = [
  'hub',
  'combat',
  'heaviest',
  'boss',
  'shatter',
  'transition',
  'arenas',
  'missions',
  'memory',
];
const seconds = Number(values.seconds);
const runs = Number(values.runs);
const throttle = Number(values['cpu-throttle']);
const port = Number(values.port);
if (!Number.isFinite(seconds) || seconds <= 0)
  throw new Error('--seconds musi być dodatnie.');
if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs >= 1.');
if (!['low', 'medium', 'high'].includes(values.quality))
  throw new Error('--quality: low, medium albo high.');
if (!['low', 'high'].includes(values.gpu))
  throw new Error('--gpu: low albo high.');
if (!Number.isFinite(throttle) || throttle < 1)
  throw new Error('--cpu-throttle >= 1.');
const wanted =
  values.scenario === 'all' ? SCENARIOS : values.scenario.split(',');
for (const name of wanted)
  if (!SCENARIOS.includes(name))
    throw new Error(`Nieznany scenariusz: ${name}. Dostępne: ${SCENARIOS}`);

const loadTimeoutMs = Number(values['load-timeout']) * 1000;
const WARMUP_MS = 3000;
const SURVEY_WARMUP_MS = 1000;
const SURVEY_MS = 2000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- obciążenie CPU (inne procesy na tej maszynie) ----------
function cpuSnapshot() {
  let idle = 0;
  let total = 0;
  for (const { times } of cpus()) {
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
}
async function sampleCpuLoad() {
  const samples = [];
  for (let i = 0; i < 3; i++) {
    const a = cpuSnapshot();
    await sleep(1000);
    const b = cpuSnapshot();
    samples.push(100 * (1 - (b.idle - a.idle) / (b.total - a.total)));
  }
  return samples.reduce((x, y) => x + y, 0) / samples.length;
}
function foreignProcesses() {
  try {
    const script =
      "Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(node|vitest|chrome|chromium|msedge|headless_shell)' } | ForEach-Object { '{0}|{1}|{2}|{3}' -f $_.ProcessId, $_.ParentProcessId, $_.Name, ($_.CommandLine -replace '\\s+',' ') }";
    const out = execFileSync('powershell', ['-NoProfile', '-Command', script], {
      encoding: 'utf8',
      timeout: 30_000,
    });
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [pid, ppid, name, ...rest] = line.split('|');
        return {
          pid: Number(pid),
          ppid: Number(ppid),
          name,
          command: rest.join('|').slice(0, 140),
        };
      })
      .filter((p) => p.pid !== process.pid && p.pid !== process.ppid);
  } catch {
    return [];
  }
}
let idleGaveUp = false;
async function waitForIdle(label) {
  const threshold = Number(values['idle-threshold']);
  const deadline = Date.now() + Number(values['idle-timeout-min']) * 60_000;
  let load = await sampleCpuLoad();
  if (values['no-wait-idle'] || idleGaveUp)
    return { label, cpuLoadPct: load, waitedS: 0, timedOut: false };
  const startedAt = Date.now();
  while (load > threshold && Date.now() < deadline) {
    console.log(
      `[idle] obciążenie CPU ${load.toFixed(1)}% > ${threshold}% — czekam 60 s...`,
    );
    await sleep(57_000);
    load = await sampleCpuLoad();
  }
  if (load > threshold) idleGaveUp = true;
  return {
    label,
    cpuLoadPct: load,
    waitedS: Math.round((Date.now() - startedAt) / 1000),
    timedOut: load > threshold,
    foreignProcesses: foreignProcesses(),
  };
}

// ---------- serwer preview ----------
async function startPreview() {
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
      ...(values.dist ? ['--outDir', values.dist] : []),
    ],
    { cwd: ROOT, stdio: 'ignore' },
  );
  let exited = false;
  child.on('exit', () => (exited = true));
  const base = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 100; i++) {
    if (exited) throw new Error(`vite preview nie wystartował (port ${port}).`);
    try {
      if ((await fetch(base)).ok) return { child, base };
    } catch {
      // serwer jeszcze nie słucha
    }
    await sleep(200);
  }
  child.kill();
  throw new Error('vite preview nie odpowiada.');
}

// ---------- statystyki ----------
function frameStats(deltas) {
  const n = deltas.length;
  if (n === 0) return null;
  const sum = deltas.reduce((a, b) => a + b, 0);
  const sorted = [...deltas].sort((a, b) => b - a);
  const worst = Math.max(1, Math.ceil(n * 0.01));
  const worstMean = sorted.slice(0, worst).reduce((a, b) => a + b, 0) / worst;
  return {
    frames: n,
    avgFps: (1000 * n) / sum,
    low1Fps: 1000 / worstMean,
    p99Ms: sorted[Math.min(n - 1, Math.floor(n * 0.01))],
    over33: deltas.filter((d) => d > 33.3).length,
    over50: deltas.filter((d) => d > 50).length,
    maxMs: sorted[0],
  };
}

// Klatki w pierwszych 3 s po „scena gotowa” (ekran ładowania zdjęty, pętla gry biegnie).
const FIRST_MS = 3000;
function firstSecondsStats(probe) {
  if (probe.readyAt === null) return null;
  const entries = probe.frames.filter(
    ([t, dt]) => t > probe.readyAt && t - dt < probe.readyAt + FIRST_MS,
  );
  const inWindow = entries.map(([, d]) => d);
  if (!inWindow.length) return null;
  const sorted = [...inWindow].sort((a, b) => b - a);
  // Koniec ostatniej klatki > 50 ms w oknie: od tej chwili gra jest płynna (czas od startu strony).
  const lastSlow = entries.filter(([, d]) => d > 50).at(-1);
  return {
    timeToSmoothMs: lastSlow ? lastSlow[0] : probe.readyAt,
    frames: inWindow.length,
    maxMs: sorted[0],
    top5Ms: sorted.slice(0, 5),
    over50: inWindow.filter((d) => d > 50).length,
    over100: inWindow.filter((d) => d > 100).length,
    timeToReadyMs: probe.readyAt,
  };
}

// ---------- definicje przypadków ----------
async function listJson(dir) {
  return (await readdir(join(ROOT, dir)))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));
}
const roomCase = (scenario, name, room, extra = {}) => ({
  scenario,
  name,
  query: `scene=room-test&room=${room}&loadout=classic&seed=bench`,
  ready: 'sceneId',
  expectScene: 'room-test',
  commands: ['god'],
  ...extra,
});

// Funkcja uruchamiana w stronie: czeka na gotowość sceny.
const READY = {
  sceneId: (expectScene) => window.__neoryder?.sceneId() === expectScene,
  run: () => {
    const g = window.__neoryder;
    return !!g && g.query('loading') === false && g.query('screen') === 'room';
  },
  playing: () => {
    const g = window.__neoryder;
    return !!g && g.query('screen') === 'playing';
  },
  boss: () => {
    const g = window.__neoryder;
    return g?.sceneId() === 'room-test' && g.query('boss') != null;
  },
};

async function openPage(
  browser,
  base,
  def,
  quality,
  withProbe,
  stats = values.stats,
) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  if (!stats)
    await context.addInitScript(() => {
      const url = new URL(location.href);
      if (url.protocol.startsWith('http') && url.searchParams.has('debug')) {
        url.searchParams.set('stats', '0');
        history.replaceState(null, '', url);
      }
    });
  await context.addInitScript((quality) => {
    try {
      const raw = localStorage.getItem('neoryder.settings');
      const settings = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        'neoryder.settings',
        JSON.stringify({ ...settings, quality }),
      );
    } catch {
      // zapis ustawień nie blokuje pomiaru
    }
  }, quality);
  if (withProbe) {
    // Gotowość sceny wykrywa sama strona (w pętli rAF), żeby długa klatka tuż po gotowości nie wypadła z okna.
    const readySrc = String((def.ready && READY[def.ready]) ?? READY.playing);
    await context.addInitScript(
      ({ readySrc, expectScene }) => {
        const ready = (0, eval)(`(${readySrc})`);
        const probe = { frames: [], readyAt: null, last: undefined };
        window.__bp = probe;
        // Czas wykonania wywołania, nie znacznik rAF: po długim zadaniu rAF podaje starszy czas vsync.
        const loop = () => {
          const now = performance.now();
          if (probe.last !== undefined)
            probe.frames.push([now, now - probe.last]);
          probe.first ??= now;
          probe.last = now;
          if (probe.readyAt === null) {
            try {
              if (ready(expectScene)) probe.readyAt = now;
            } catch {
              // scena jeszcze się nie wczytała
            }
          }
          if (probe.readyAt === null || now < probe.readyAt + 5000)
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      },
      { readySrc, expectScene: def.expectScene },
    );
  }
  const page = await context.newPage();
  page.setDefaultTimeout(loadTimeoutMs);
  const issues = { pageErrors: [], consoleErrors: [], consoleWarnings: [] };
  page.on('pageerror', (e) => issues.pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') issues.consoleErrors.push(m.text());
    else if (m.type() === 'warning') issues.consoleWarnings.push(m.text());
  });
  if (throttle > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  }
  return { context, page, issues };
}

async function waitReady(page, def) {
  const fn = READY[def.ready];
  await page.waitForFunction(fn, def.expectScene, { timeout: loadTimeoutMs });
  if (def.waitFor)
    await page.waitForFunction(def.waitFor, undefined, { timeout: 60_000 });
}

function graphicsInfo(page) {
  return page.evaluate(() => {
    const gl = document.querySelector('#app canvas')?.getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return {
      userAgent: navigator.userAgent,
      gpu: ext
        ? {
            vendor: String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)),
            renderer: String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),
          }
        : null,
    };
  });
}

// Pomiar w stronie: pętla rAF z czasami klatek, próbkowanie profilera i liczników.
async function measureInPage(page, ms, killAtMs) {
  return page.evaluate(
    async ({ ms, killAtMs }) => {
      const debug = window.__neoryder;
      const heap = () => performance.memory?.usedJSHeapSize ?? null;
      const counters = () => ({
        enemies: Number(debug.query('enemies') ?? 0) || 0,
        bodies: Number(debug.query('bodies') ?? 0) || 0,
        debris: Number(debug.query('debris') ?? 0) || 0,
      });
      const heapBefore = heap();
      debug.command('profile on');
      const deltas = [];
      const stageSum = {};
      let stageN = 0;
      let callsSum = 0;
      let trisSum = 0;
      let maxCalls = 0;
      let maxTriangles = 0;
      let infoN = 0;
      let renderInfoMem = null;
      let profileMeta = null;
      const peak = { enemies: 0, bodies: 0, debris: 0 };
      let killIndex = null;
      const sampleProfile = () => {
        const p = debug.query('frameProfile');
        if (p && p.frames > 0) {
          for (const [stage, t] of Object.entries(p.stages)) {
            const s = (stageSum[stage] ??= { cpu: 0, gpu: 0, gpuN: 0 });
            s.cpu += t.cpuMs;
            if (t.gpuMs !== null) {
              s.gpu += t.gpuMs;
              s.gpuN++;
            }
          }
          stageN++;
          profileMeta = {
            gpuAvailable: p.gpuAvailable,
            counters: { ...p.counters },
            frameMs: p.frameMs,
          };
        }
        const c = counters();
        for (const k of Object.keys(peak)) peak[k] = Math.max(peak[k], c[k]);
      };
      const start = performance.now();
      let last = start;
      let lastSample = start;
      await new Promise((resolve) => {
        const frame = (now) => {
          deltas.push(now - last);
          last = now;
          const info = debug.query('renderInfo');
          if (info) {
            callsSum += info.calls;
            trisSum += info.triangles;
            maxCalls = Math.max(maxCalls, info.calls);
            maxTriangles = Math.max(maxTriangles, info.triangles);
            infoN++;
            renderInfoMem = {
              geometries: info.geometries,
              textures: info.textures,
            };
          }
          if (
            killAtMs !== null &&
            killIndex === null &&
            now - start >= killAtMs
          ) {
            debug.command('kill all');
            killIndex = deltas.length;
          }
          if (now - lastSample >= 500) {
            sampleProfile();
            lastSample = now;
          }
          if (now - start < ms || deltas.length < 2)
            requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      sampleProfile();
      debug.command('profile off');
      const stages = {};
      for (const [stage, s] of Object.entries(stageSum))
        stages[stage] = {
          cpuMs: s.cpu / stageN,
          gpuMs: s.gpuN ? s.gpu / s.gpuN : null,
        };
      return {
        deltas: deltas.slice(1),
        killIndex: killIndex === null ? null : killIndex - 1,
        heapBefore,
        heapAfter: heap(),
        stages,
        profileMeta,
        renderInfo: infoN
          ? {
              calls: callsSum / infoN,
              triangles: trisSum / infoN,
              maxCalls,
              maxTriangles,
              ...renderInfoMem,
            }
          : null,
        countersLast: counters(),
        countersPeak: peak,
      };
    },
    { ms, killAtMs },
  );
}

async function runStandard(browser, base, def, ms, warmupMs) {
  const { context, page, issues } = await openPage(
    browser,
    base,
    def,
    values.quality,
    true,
  );
  try {
    await page.goto(`${base}?${def.query}&debug=1`);
    await waitReady(page, def);
    for (const c of def.commands ?? [])
      await page.evaluate((line) => window.__neoryder.command(line), c);
    await page.waitForTimeout(Math.max(warmupMs, FIRST_MS + 500));
    const first = firstSecondsStats(
      await page.evaluate(() => ({
        frames: window.__bp.frames,
        readyAt: window.__bp.readyAt,
      })),
    );
    const raw = await measureInPage(page, ms, def.killAtMs ?? null);
    const result = {
      stats: frameStats(raw.deltas),
      first3s: first,
      stages: raw.stages,
      renderInfo: raw.renderInfo,
      heapBeforeMB: raw.heapBefore && raw.heapBefore / 1048576,
      heapAfterMB: raw.heapAfter && raw.heapAfter / 1048576,
      countersLast: raw.countersLast,
      countersPeak: raw.countersPeak,
      ...(await graphicsInfo(page)),
      gpuTimerAvailable: raw.profileMeta?.gpuAvailable ?? null,
    };
    if (raw.killIndex !== null) {
      const after = raw.deltas.slice(raw.killIndex);
      result.afterKill = frameStats(after);
    }
    return { ...result, issues };
  } catch (e) {
    e.issues = issues;
    throw e;
  } finally {
    await context.close();
  }
}

const command = (page, line) =>
  page.evaluate((line) => window.__neoryder.command(line), line);
const heapMB = (page) =>
  page.evaluate(() => performance.memory.usedJSHeapSize / 1048576);

async function prepareMissionPage(page) {
  await page.addInitScript(() => {
    const url = new URL(location.href);
    if (
      ['mission', 'hub'].includes(url.searchParams.get('scene')) &&
      !url.searchParams.has('seed')
    ) {
      url.searchParams.set('seed', 'bench');
      history.replaceState(null, '', url);
    }
    document.addEventListener(
      'webglcontextlost',
      (event) => {
        if (event.target === document.querySelector('#app > canvas'))
          window.__benchContextLost = true;
      },
      true,
    );
  });
}

async function startMission(page, id, timeout = loadTimeoutMs) {
  const started = await page.evaluate((id) => {
    const now = performance.timeOrigin + performance.now();
    const reply = window.__neoryder.command('mission start ' + id);
    if (reply !== 'Start misji.') throw Error(reply);
    return now;
  }, id);
  await page.waitForURL((url) => url.searchParams.get('mission') === id, {
    timeout,
  });
  await page.waitForFunction(READY.playing, undefined, { timeout });
  return started;
}

async function openMissionHub(page, base, def) {
  if (def.requires?.length) {
    await page.goto(`${base}?scene=run&debug=1&seed=bench`);
    await page.waitForFunction(
      () => window.__neoryder?.query('screen') === 'map',
    );
    for (const id of def.requires) {
      const reply = await command(page, 'campaign complete ' + id);
      if (reply !== 'Zapis kampanii zlecony.') throw Error(reply);
      await page.waitForFunction(
        () => window.__neoryder.query('savePending') === false,
      );
    }
  }
  const hub = new URL(base);
  hub.search = 'scene=hub&debug=1&seed=bench';
  if (def.contract) hub.searchParams.set('campaign', def.contract.after);
  await page.goto(hub.href);
  await waitReady(page, { ready: 'sceneId', expectScene: 'hub' });
  if (def.contract) {
    await command(page, 'hub talk ' + def.contract.contact);
    await page.waitForFunction(
      (id) =>
        window.__neoryder.query('meta')?.sideMissions?.accepted.includes(id),
      def.name,
    );
  }
}

async function measureRoute(page, stops) {
  const views = [];
  const deltas = [];
  for (const { id, label, point, cameraPoint = point } of stops) {
    const tp = await command(
      page,
      `tp ${cameraPoint.x} ${cameraPoint.z} 0 0 ${cameraPoint.y}`,
    );
    if (!tp.startsWith('Gracz:')) throw Error(tp);
    for (const yaw of [0, 90, 180, 270]) {
      const look = await command(page, `look ${yaw} 0`);
      if (!look.startsWith('Kamera:')) throw Error(look);
      await page.waitForTimeout(1000);
      let timeout;
      try {
        const raw = await Promise.race([
          measureInPage(page, 750, null),
          new Promise((_, reject) => {
            timeout = setTimeout(
              () => reject(Error('Brak klatek rAF: ' + id)),
              loadTimeoutMs,
            );
          }),
        ]);
        const screen = await page.evaluate(() =>
          window.__benchContextLost
            ? 'webglcontextlost'
            : window.__neoryder.query('screen'),
        );
        if (screen !== 'playing') throw Error(`${id} (${yaw}°): ${screen}`);
        const pipeline = raw.stages.pipeline;
        if (!pipeline || !raw.renderInfo || !raw.deltas.length)
          throw Error('Brak próbek: ' + id);
        views.push({
          id,
          label,
          point,
          cameraPoint,
          yaw,
          pipeline,
          calls: raw.renderInfo.maxCalls,
          triangles: raw.renderInfo.maxTriangles,
          deltas: raw.deltas,
        });
        deltas.push(...raw.deltas);
      } finally {
        clearTimeout(timeout);
      }
    }
  }
  const gpuViews = views.filter((view) => view.pipeline.gpuMs !== null);
  const metric = gpuViews.length ? 'gpuMs' : 'cpuMs';
  const worstView = (gpuViews.length ? gpuViews : views).reduce((a, b) =>
    a.pipeline[metric] >= b.pipeline[metric] ? a : b,
  );
  return {
    views,
    worstView: { ...worstView, deltas: undefined, metric },
    stats: frameStats(deltas),
    ...(await graphicsInfo(page)),
    maxCalls: Math.max(...views.map((v) => v.calls)),
    maxTriangles: Math.max(...views.map((v) => v.triangles)),
  };
}

async function runTransition(browser, base, def) {
  if (def.error) throw Error(def.error);
  const id = def.name ?? 'm01-maszty';
  const { context, page, issues } = await openPage(
    browser,
    base,
    def,
    values.quality,
    true,
  );
  try {
    if (def.route) await prepareMissionPage(page);
    await openMissionHub(page, base, def);
    await page.waitForTimeout(WARMUP_MS);
    const t0 = await startMission(
      page,
      id,
      def.route ? loadTimeoutMs : 150_000,
    );
    if (def.route) {
      const reply = await command(page, 'god');
      if (!reply.includes('włączona')) throw Error(reply);
      if (['z03-karta-tymona', 'z05-bez-numeru'].includes(id)) {
        const result = await command(page, 'mission nofail on');
        if (result !== 'OK') throw Error(result);
      }
    }
    const heapBeforeMB = def.route ? await heapMB(page) : null;
    await page.waitForFunction(
      (ms) =>
        window.__bp.readyAt !== null &&
        window.__bp.last >= window.__bp.readyAt + ms,
      def.route ? FIRST_MS : 5000,
      { timeout: loadTimeoutMs },
    );
    const probe = await page.evaluate(() => ({
      origin: performance.timeOrigin,
      frames: window.__bp.frames,
      readyAt: window.__bp.readyAt,
      first: window.__bp.first,
    }));
    const loading = probe.frames
      .filter(([t]) => t <= probe.readyAt)
      .map(([, d]) => d);
    const after = probe.frames
      .filter(([t]) => t > probe.readyAt)
      .map(([, d]) => d);
    const firstFrameMs = probe.origin + probe.first - t0;
    return {
      transition: {
        route: `hub -> mission ${id} (przeładowanie strony)`,
        timeToFirstFrameMs: firstFrameMs,
        timeToPlayingMs: probe.origin + probe.readyAt - t0,
        longestFramesWhileLoadingMs: [...loading]
          .sort((a, b) => b - a)
          .slice(0, 5),
        loadingFrames: loading.length,
      },
      first3s: firstSecondsStats(probe),
      stats: frameStats(after),
      ...(def.route
        ? {
            ...(await measureRoute(page, def.route)),
            ...(['z03-karta-tymona', 'z05-bez-numeru'].includes(id) && {
              routeEnd: await page.evaluate(() => {
                const { state, raisedAlarms, escort } =
                  window.__neoryder.query('mission');
                return { state, raisedAlarms, escortHp: escort?.hp };
              }),
            }),
            heapBeforeMB,
            heapAfterMB: await heapMB(page),
          }
        : {}),
      issues,
    };
  } catch (e) {
    e.issues = issues;
    throw e;
  } finally {
    await context.close();
  }
}

async function runMemory(browser, base) {
  const { context, page, issues } = await openPage(
    browser,
    base,
    {},
    values.quality,
    false,
  );
  const cycles = [];
  const result = {
    mode: 'Przeładowanie strony w obie strony. Pomiar startu kryjówki po powrocie.',
    cycles,
    issues,
  };
  try {
    await prepareMissionPage(page);
    await page.goto(`${base}?scene=hub&debug=1&seed=bench`);
    await waitReady(page, { ready: 'sceneId', expectScene: 'hub' });
    for (let cycle = 1; cycle <= 4; cycle++) {
      await startMission(page, 'm01-maszty');
      await page.waitForTimeout(5000);
      await page.keyboard.press('Escape');
      const back = { name: 'Wróć do kryjówki', exact: true };
      await page.locator('.pause-menu[open]').getByRole('button', back).click();
      await page.locator('.ui-modal[open]').getByRole('button', back).click();
      await waitReady(page, { ready: 'sceneId', expectScene: 'hub' });
      await page.waitForFunction(
        () => window.__neoryder.query('renderInfo')?.calls > 0,
      );
      await page.waitForTimeout(1000);
      cycles.push(
        await page.evaluate((cycle) => {
          window.gc();
          const { geometries, textures } =
            window.__neoryder.query('renderInfo');
          return {
            cycle,
            heapBytes: performance.memory.usedJSHeapSize,
            geometries,
            textures,
          };
        }, cycle),
      );
    }
    result.growth = Object.fromEntries(
      ['heapBytes', 'geometries', 'textures'].map((key) => [
        key,
        cycles[3][key] - cycles[0][key],
      ]),
    );
    return { ...result, ...(await graphicsInfo(page)) };
  } catch (error) {
    return { ...result, error: error.message };
  } finally {
    await context.close();
  }
}

// ---------- główny przebieg ----------
function buildCases(roomIds, conquestArenas, locked) {
  return {
    hub: [
      {
        scenario: 'hub',
        name: 'hub',
        query: 'scene=hub&seed=bench',
        ready: 'sceneId',
        expectScene: 'hub',
        commands: [],
      },
    ],
    combat: [
      roomCase('combat', 'combatYard', 'combatYard', {
        commands: ['god', 'spawn assaulter 3', 'spawn gunner 3'],
      }),
    ],
    boss: [
      roomCase('boss', 'boss1', 'boss1', {
        ready: 'boss',
      }),
    ],
    shatter: [
      roomCase('shatter', 'combatYard', 'combatYard', {
        commands: ['god', 'spawn assaulter 10', 'spawn gunner 10'],
        killAtMs: 2000,
      }),
    ],
    arenas: [
      ...(locked.includes('conquest') ? [] : conquestArenas).map((arena) => ({
        scenario: 'arenas',
        name: `conquest:${arena}`,
        query: `scene=conquest&arena=${arena}&loadout=classic&seed=bench`,
        ready: 'run',
        expectScene: 'run',
        commands: ['god'],
      })),
      ...['assault', 'heist']
        .filter((mode) => !locked.includes(mode))
        .map((mode) => ({
          scenario: 'arenas',
          name: `${mode}`,
          query: `scene=run&mode=${mode}&loadout=classic&seed=bench`,
          ready: 'run',
          commands: ['god'],
        })),
      {
        scenario: 'arenas',
        name: 'mission:m01-maszty',
        query: 'scene=mission&mission=m01-maszty&seed=bench',
        ready: 'playing',
        commands: ['god'],
      },
    ],
    survey: roomIds.map((room) =>
      roomCase('heaviest', room, room, { ready: 'sceneId' }),
    ),
  };
}

function launchArgs() {
  const args = [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-precise-memory-info',
  ];
  if (values.gpu === 'low') args.push('--force_low_power_gpu');
  if (wanted.includes('memory')) args.push('--js-flags=--expose-gc');
  if (values.uncapped)
    args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
  return args;
}

const pct = (a, b) =>
  a && b ? (100 * Math.abs(a - b)) / Math.max(a, b) : null;
const f1 = (v) => (v === null || v === undefined ? '-' : Number(v).toFixed(1));

let report_skipped = [];
async function main() {
  const allRooms = await listJson('src/data/rooms');
  // room-test wymaga punktów spawnu.
  const roomIds = [];
  const skippedRooms = [];
  for (const id of allRooms) {
    const room = JSON.parse(
      await readFile(join(ROOT, `src/data/rooms/${id}.json`), 'utf8'),
    );
    (room.spawnPoints?.length ? roomIds : skippedRooms).push(id);
  }
  const conquest = JSON.parse(
    await readFile(join(ROOT, 'src/data/modes/conquest.json'), 'utf8'),
  );
  const { locked } = JSON.parse(
    await readFile(join(ROOT, 'src/data/modes/locked.json'), 'utf8'),
  );
  report_skipped = skippedRooms;
  const cases = buildCases(roomIds, conquest.arenas ?? [], locked);
  if (wanted.includes('missions'))
    cases.missions = await missionRoutes(values.mission);
  const { child, base } = await startPreview();
  const report = {
    date: new Date().toISOString(),
    options: {
      quality: values.quality,
      seconds,
      runs,
      gpu: values.gpu,
      cpuThrottle: throttle,
      uncapped: values.uncapped,
      scenarios: wanted,
      missions: cases.missions?.map((def) => def.name),
      viewport: '1920x1080@1',
    },
    idleChecks: [],
    gpuInfo: null,
    userAgent: null,
    surveyRanking: null,
    skippedRooms: [],
    runs: [],
  };
  let heaviestId = null;
  try {
    for (let run = 1; run <= runs; run++) {
      report.idleChecks.push(await waitForIdle(`run ${run}`));
      const idle = report.idleChecks.at(-1);
      console.log(
        `[run ${run}] obciążenie CPU przed pomiarem: ${idle.cpuLoadPct.toFixed(1)}%${idle.timedOut ? ' (PRZEKROCZONY limit czekania)' : ''}`,
      );
      let browser;
      try {
        browser = await chromium.launch({ args: launchArgs() });
      } catch (error) {
        report.launchError = String(error.message);
        process.exitCode = 1;
        break;
      }
      const runResult = { run, results: [] };
      const record = (def, data) => {
        runResult.results.push({
          scenario: def.scenario,
          name: def.name,
          ...data,
        });
        if (data.gpu && !report.gpuInfo) report.gpuInfo = data.gpu;
        if (data.userAgent && !report.userAgent)
          report.userAgent = data.userAgent;
        const s = data.stats;
        if (data.growth) {
          console.log(
            `  memory/${def.name}: 4 cykle, przyrost sterty ${f1(data.growth.heapBytes / 1048576)} MB, geometrie ${data.growth.geometries}, tekstury ${data.growth.textures}`,
          );
          return;
        }
        console.log(
          `  ${def.scenario}/${def.name}: ${s ? `${f1(s.avgFps)} FPS, 1%low ${f1(s.low1Fps)}, p99 ${f1(s.p99Ms)} ms, >33ms: ${s.over33}` : 'BRAK DANYCH'}${data.error ? ` BŁĄD: ${data.error}` : ''}`,
        );
      };
      const safe = async (def, fn) => {
        const idleCase = await waitForIdle(`${def.scenario}/${def.name}`);
        report.idleChecks.push(idleCase);
        try {
          const data = await fn();
          data.cpuLoadBeforePct = idleCase.cpuLoadPct;
          record(def, data);
        } catch (e) {
          record(def, {
            error: String(e?.message ?? e),
            cpuLoadBeforePct: idleCase.cpuLoadPct,
            issues: e?.issues ?? {
              pageErrors: [],
              consoleErrors: [],
              consoleWarnings: [],
            },
          });
        }
      };
      try {
        for (const name of wanted) {
          if (name === 'heaviest') {
            if (run === 1 || heaviestId === null) {
              const ranking = [];
              for (const def of cases.survey) {
                await safe(def, () =>
                  runStandard(browser, base, def, SURVEY_MS, SURVEY_WARMUP_MS),
                );
                const r = runResult.results.at(-1);
                r.scenario = 'survey';
                const stageCost = r.stages
                  ? Object.values(r.stages).reduce(
                      (a, t) => a + (t.gpuMs ?? t.cpuMs),
                      0,
                    )
                  : 0;
                ranking.push({
                  room: def.name,
                  meanFrameMs: r.stats ? 1000 / r.stats.avgFps : null,
                  p99Ms: r.stats?.p99Ms ?? null,
                  maxMs: r.stats?.maxMs ?? null,
                  stageCostMs: stageCost,
                  calls: r.renderInfo?.calls ?? null,
                  triangles: r.renderInfo?.triangles ?? null,
                });
              }
              // Najcięższy = najwyższy sumaryczny koszt etapów (GPU, a bez zapytań CPU); przy równości średni czas klatki.
              ranking.sort(
                (a, b) =>
                  b.stageCostMs - a.stageCostMs ||
                  (b.meanFrameMs ?? 0) - (a.meanFrameMs ?? 0),
              );
              heaviestId = ranking[0]?.room ?? null;
              if (run === 1) report.surveyRanking = ranking;
              console.log(`[przegląd pokoi] najcięższy: ${heaviestId}`);
            }
            if (heaviestId)
              await safe({ scenario: 'heaviest', name: heaviestId }, () =>
                runStandard(
                  browser,
                  base,
                  roomCase('heaviest', heaviestId, heaviestId, {
                    commands: ['god', 'spawn assaulter 3', 'spawn gunner 3'],
                  }),
                  seconds * 1000,
                  WARMUP_MS,
                ),
              );
          } else if (name === 'missions') {
            for (const def of cases.missions)
              await safe(def, () => runTransition(browser, base, def));
          } else if (name === 'memory') {
            await safe({ scenario: name, name: 'm01-maszty' }, () =>
              runMemory(browser, base),
            );
          } else if (name === 'transition') {
            await safe({ scenario: 'transition', name: 'hub->mission' }, () =>
              runTransition(browser, base, {}),
            );
          } else {
            for (const def of cases[name])
              await safe(def, () =>
                runStandard(browser, base, def, seconds * 1000, WARMUP_MS),
              );
          }
        }
      } finally {
        await browser.close();
      }
      report.runs.push(runResult);
    }
  } finally {
    child.kill();
  }
  return report;
}

function printTables(report) {
  const rows = [];
  const first = report.runs[0]?.results ?? [];
  for (const r of first.filter(
    (x) => x.scenario !== 'survey' && x.scenario !== 'memory',
  )) {
    const others = report.runs
      .slice(1)
      .map((run) =>
        run.results.find((x) => x.scenario === r.scenario && x.name === r.name),
      );
    const diff = others.length
      ? Math.max(
          ...others.map((o) => pct(r.stats?.avgFps, o?.stats?.avgFps) ?? 0),
        )
      : null;
    const top = Object.entries(r.stages ?? {})
      .sort((a, b) => (b[1].gpuMs ?? b[1].cpuMs) - (a[1].gpuMs ?? a[1].cpuMs))
      .slice(0, 3)
      .map(
        ([k, t]) =>
          `${k} ${f1(t.cpuMs)}/${t.gpuMs === null ? '-' : f1(t.gpuMs)}`,
      )
      .join(', ');
    rows.push({
      scenariusz: `${r.scenario}/${r.name}`,
      'avg FPS': f1(r.stats?.avgFps),
      '1% low': f1(r.stats?.low1Fps),
      'p99 ms': f1(r.stats?.p99Ms),
      '>33ms': r.stats?.over33 ?? '-',
      '>50ms': r.stats?.over50 ?? '-',
      'max ms': f1(r.stats?.maxMs),
      'gotowa po ms': f1(r.first3s?.timeToReadyMs),
      'płynna po ms': f1(r.first3s?.timeToSmoothMs),
      'max 3 s ms': f1(r.first3s?.maxMs),
      '>100ms 3 s': r.first3s?.over100 ?? '-',
      calls: r.renderInfo ? Math.round(r.renderInfo.calls) : '-',
      tris: r.renderInfo ? Math.round(r.renderInfo.triangles) : '-',
      'top CPU/GPU ms': top,
      'różnica FPS %': diff === null ? '-' : f1(diff),
    });
  }
  if (rows.length) console.table(rows);
  if (report.surveyRanking)
    console.table(
      report.surveyRanking.map((r) => ({
        pokój: r.room,
        'klatka ms': f1(r.meanFrameMs),
        'p99 ms': f1(r.p99Ms),
        'max ms': f1(r.maxMs),
        'koszt etapów ms': f1(r.stageCostMs),
        calls: r.calls === null ? '-' : Math.round(r.calls),
        tris: r.triangles === null ? '-' : Math.round(r.triangles),
      })),
    );
}

if (values['profile-views']) {
  const dir = await diagnose(values, {
    missionRoutes,
    startPreview,
    openPage,
    prepareMissionPage,
    openMissionHub,
    startMission,
    command,
    measureInPage,
    graphicsInfo,
    launch: () => chromium.launch({ args: launchArgs() }),
  });
  if (values.md && !values['compare-builds']) {
    const { viewMarkdown } = await import('./viewMarkdown.mjs');
    const report = await viewMarkdown(dir);
    const startup = [];
    for (const file of (await readdir(dir)).filter((name) =>
      name.endsWith('-evidence.json'),
    )) {
      const { ms, programs, self } = JSON.parse(
        await readFile(join(dir, file), 'utf8'),
      );
      startup.push(
        `- ${file.replace('-evidence.json', '')}: ${ms.toFixed(1)} ms, programy ${programs.map((p) => p.programs).join(' → ')}. ${self
          .slice(0, 3)
          .map(([name, t]) => name + ' ' + t.toFixed(1) + ' ms')
          .join(', ')}.`,
      );
    }
    const path = join(
      ROOT,
      'perf-report',
      `profile-views-${new Date().toISOString().replace(/[:.]/g, '-')}.md`,
    );
    await mkdir(join(ROOT, 'perf-report'), { recursive: true });
    await writeFile(
      path,
      [
        '# Profil widoków misji',
        'Próbki i ślady: ' + dir,
        startup.join('\n'),
        report.markdown,
      ]
        .filter(Boolean)
        .join('\n\n') + '\n',
      'utf8',
    );
    console.log('Raport widoków:', path);
  }
  process.exitCode = 0;
} else {
  const report = await main();
  if (report.launchError) console.error(report.launchError);
  report.skippedRooms = report_skipped;
  const software = /swiftshader|llvmpipe|software/i.test(
    `${report.gpuInfo?.renderer ?? ''} ${report.gpuInfo?.vendor ?? ''}`,
  );
  report.softwareRenderer = software;
  const tag = [
    `gpu-${values.gpu}`,
    values.uncapped ? 'uncapped' : 'vsync',
    throttle > 1 ? `cpu${throttle}x` : '',
    values.quality,
    values.tag,
  ]
    .filter(Boolean)
    .join('-');
  const dir = join(ROOT, 'perf-report');
  await mkdir(dir, { recursive: true });
  const path = join(
    dir,
    `bench-${tag}-${report.date.replace(/[:.]/g, '-')}.json`,
  );
  await writeFile(path, JSON.stringify(report, null, 2) + '\n', 'utf8');
  if (values.md) {
    const mdPath = join(
      dir,
      `missions-${tag}-${report.date.replace(/[:.]/g, '-')}.md`,
    );
    await writeFile(mdPath, missionMarkdown(report, BUDGET), 'utf8');
    console.log(`Markdown: ${mdPath}`);
  }
  printTables(report);
  console.log(
    `GPU: ${report.gpuInfo?.renderer ?? '?'} (${report.gpuInfo?.vendor ?? '?'})`,
  );
  if (software)
    console.error(
      'UWAGA: renderer programowy (SwiftShader) — wynik nie jest pomiarem GPU!',
    );
  console.log(`Raport: ${path}`);
  const issues = report.runs.flatMap((run) =>
    run.results.flatMap((r) =>
      [
        ...(r.issues?.pageErrors ?? []).map(() => 'pageerror'),
        ...(r.issues?.consoleErrors ?? []).map(() => 'error'),
      ].map((k) => `${run.run}:${r.scenario}/${r.name}:${k}`),
    ),
  );
  if (issues.length)
    console.log(
      `Błędy konsoli/strony w ${issues.length} miejscach (szczegóły w JSON).`,
    );
}
