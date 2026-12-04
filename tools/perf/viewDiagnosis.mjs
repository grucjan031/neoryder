import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { SourceMap } from 'node:module';
import { traceEvidence } from './traceEvidence.mjs';

const FEATURES = [
  'ink',
  'bloom',
  'reflections',
  'shadows',
  'weather',
  'postFx',
  'composite',
  'rim',
  'panorama',
  'VFX',
  'civilians',
  'lights',
  'cityLights',
  'surfaces',
];
const TRACE = /^m(08|14|19)-/;
const PROFILE = /^m(01|02|07|08|13|14|15|16|18|20)-/;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function comparisonTable(rows, builds) {
  const stages = ['pipeline', 'color', 'normals', 'bloomMask', 'composite'];
  const table = [
    '| Widok | ' + stages.join(' | ') + ' | Calls | Trójkąty |',
    '|---|---|---|---|---|---|---|---|',
  ];
  const ms = (value) => (Number.isFinite(value) ? value.toFixed(2) : 'brak');
  for (const a of rows.filter((row) => row.base === builds[0])) {
    const b = rows.find(
      (row) =>
        row.base === builds[1] &&
        row.mission === a.mission &&
        row.id === a.id &&
        row.yaw === a.yaw,
    );
    if (!b) throw Error('Brak pary dla ' + a.mission + ' ' + a.id);
    const cells = stages.map((stage) =>
      [a, b]
        .map((row) => {
          const sample = row.stages[stage];
          return ms(sample?.cpuMs) + '/' + ms(sample?.gpuMs);
        })
        .join(' → '),
    );
    for (const key of ['calls', 'triangles'])
      cells.push(
        [a, b].map((row) => Math.round(row.renderInfo[key])).join(' → '),
      );
    table.push(
      '| ' +
        [a.mission + ' ' + a.id + ' ' + a.yaw + '°', ...cells].join(' | ') +
        ' |',
    );
  }
  return (
    'CPU/GPU w ms, build A → B. Calls i trójkąty uśrednione w oknie próbki.\n\n' +
    table.join('\n') +
    '\n'
  );
}

export async function unlockMission(page, base, mission) {
  const { requires } = JSON.parse(
    await readFile(
      new URL('../../src/data/missions/' + mission + '.json', import.meta.url),
      'utf8',
    ),
  );
  if (!requires.length) return;
  const url = new URL(base);
  url.search = 'scene=run&debug=1&seed=bench';
  await page.goto(url.href);
  await page.waitForFunction(
    () => {
      window.advanceViewFrame?.(0);
      return window.__neoryder?.query('screen') === 'map';
    },
    undefined,
    { polling: 50, timeout: 90000 },
  );
  for (const id of requires) {
    const reply = await page.evaluate(
      (id) => window.__neoryder.command('campaign complete ' + id),
      id,
    );
    if (reply !== 'Zapis kampanii zlecony.') throw Error(reply);
    await page.waitForFunction(
      () => window.__neoryder.query('savePending') === false,
      undefined,
      { polling: 50 },
    );
  }
}

async function cpuProfile(cdp, dir) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
  await wait(3000);
  const { profile } = await cdp.send('Profiler.stop');
  await writeFile(join(dir, 'm20.cpuprofile'), JSON.stringify(profile));
  const sums = new Map(),
    maps = new Map();
  let sampledMs = 0;
  for (const [i, id] of profile.samples.entries()) {
    const ms = Math.min(3000 - sampledMs, profile.timeDeltas[i] / 1000);
    sums.set(id, (sums.get(id) ?? 0) + ms);
    sampledMs += ms;
    if (sampledMs >= 3000) break;
  }
  const parents = new Map(),
    nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  for (const n of profile.nodes)
    for (const id of n.children ?? []) parents.set(id, n.id);
  async function label(n) {
    const f = n.callFrame,
      file = basename(f.url);
    if (/\.js$/.test(file) && !maps.has(file)) {
      try {
        maps.set(
          file,
          new SourceMap(
            JSON.parse(
              await readFile(join('dist/assets', file + '.map'), 'utf8'),
            ),
          ),
        );
      } catch {
        maps.set(file, null);
      }
    }
    const original = maps.get(file)?.findEntry(f.lineNumber, f.columnNumber);
    return original?.originalSource
      ? (original.name || f.functionName || '(anonimowa)') +
          ' @ ' +
          original.originalSource +
          ':' +
          (original.originalLine + 1)
      : (f.functionName || '(anonimowa)') +
          (file ? ' @ ' + file + ':' + (f.lineNumber + 1) : '');
  }
  const rows = new Map();
  for (const [id, ms] of sums) {
    let node = nodes.get(id);
    const name = await label(node);
    let pipeline = false;
    while (node) {
      if (/outline\.ts/.test(await label(node))) pipeline = true;
      node = nodes.get(parents.get(node.id));
    }
    const r = rows.get(name) ?? { name, ms: 0, pipelineMs: 0 };
    r.ms += ms;
    if (pipeline) r.pipelineMs += ms;
    rows.set(name, r);
  }
  return {
    rows: [...rows.values()].sort((a, b) => b.ms - a.ms),
    duration: (profile.endTime - profile.startTime) / 1000,
    sampledMs,
  };
}

async function traceStart(page, cdp) {
  const events = [];
  cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
  await page.addInitScript(() => {
    const rows = [];
    window.__startupRows = rows;
    const calls = [];
    window.__startupGL = calls;
    for (const method of [
      'createProgram',
      'compileShader',
      'linkProgram',
      'getProgramInfoLog',
      'getShaderInfoLog',
      'texImage2D',
      'texSubImage2D',
      'compressedTexImage2D',
      'bufferData',
      'bufferSubData',
    ]) {
      const prototype = WebGL2RenderingContext.prototype;
      const original = prototype[method];
      prototype[method] = function (...args) {
        if (
          !window.__neoryder ||
          (rows.length && performance.now() - rows[0].at > 3100)
        )
          return original.apply(this, args);
        const start = performance.now();
        try {
          return original.apply(this, args);
        } finally {
          calls.push([method, start, performance.now() - start]);
        }
      };
    }
    const tick = () => {
      const debug = window.__neoryder;
      if (debug?.query('screen') === 'playing') {
        performance.mark('r27-frame-' + rows.length);
        rows.push({
          at: performance.now(),
          programs: debug.query('viewProbe').programs(),
        });
      }
      if (!rows.length || performance.now() - rows[0].at < 3300)
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await cdp.send('Tracing.start', {
    categories:
      'devtools.timeline,blink.user_timing,v8,gpu,disabled-by-default-gpu.service,disabled-by-default-devtools.timeline,disabled-by-default-v8.cpu_profiler',
    transferMode: 'ReportEvents',
  });
  return async () => {
    const end = new Promise((resolve) =>
      cdp.once('Tracing.tracingComplete', resolve),
    );
    await cdp.send('Tracing.end');
    await end;
    const { frames, gl } = await page.evaluate(() => ({
      frames: window.__startupRows,
      gl: window.__startupGL,
    }));
    const marks = events
      .filter((e) => e.name.startsWith('r27-frame-') && e.ph !== 'e')
      .sort((a, b) => a.ts - b.ts);
    if (marks.length < 2) throw Error('Brak znaczników śladu');
    let index = 1;
    for (
      let i = 2;
      i < marks.length && marks[i - 1].ts - marks[0].ts < 3e6;
      i++
    )
      if (marks[i].ts - marks[i - 1].ts > marks[index].ts - marks[index - 1].ts)
        index = i;
    const a = marks[index - 1],
      b = marks[index];
    const slices = events
      .filter((e) => e.ph === 'X' && e.ts < b.ts && e.ts + e.dur > a.ts)
      .map((e) => ({
        name: e.name,
        ms: (Math.min(e.ts + e.dur, b.ts) - Math.max(e.ts, a.ts)) / 1000,
        pid: e.pid,
        tid: e.tid,
        main: e.tid === a.tid && e.pid === a.pid,
      }))
      .sort((x, y) => y.ms - x.ms);
    const glCosts = {};
    for (const [method, , ms] of gl.filter(
      ([, t]) => t >= frames[index - 1].at && t < frames[index].at,
    )) {
      const r = (glCosts[method] ??= { count: 0, ms: 0 });
      r.count++;
      r.ms += ms;
    }
    return {
      events,
      summary: {
        ms: (b.ts - a.ts) / 1000,
        index,
        glCosts,
        programs: [
          frames[0],
          frames[index - 1],
          frames[index],
          frames.findLast((f) => f.at - frames[0].at <= 3000),
        ],
        slices: slices.slice(0, 100),
        start: a.ts,
        end: b.ts,
        tid: a.tid,
        pid: a.pid,
      },
    };
  };
}

export async function diagnose(options, api) {
  const features = options.features
    ? [...new Set(options.features.split(','))]
    : FEATURES;
  for (const feature of features)
    if (!FEATURES.includes(feature))
      throw Error('Nieznana funkcja: ' + feature);
  const archive = JSON.parse(await readFile(options['profile-views'], 'utf8'));
  const selected = options.mission?.split(',');
  const recordProfiles = !options.features || options['startup-only'];
  const cases = archive.runs[0].results.filter(
    (r) =>
      r.views &&
      (!options['cpu-only'] || r.name.startsWith('m20-')) &&
      (!options['startup-only'] || TRACE.test(r.name)) &&
      (PROFILE.test(r.name) || (recordProfiles && TRACE.test(r.name))) &&
      (!selected || selected.includes(r.name)),
  );
  if (!cases.length) throw Error('Brak pasujących misji w archiwum');
  if (options['compare-builds']) {
    const builds = options['compare-builds'].split(',');
    if (builds.length !== 2 || new Set(builds).size !== 2)
      throw Error('Podaj dwa różne adresy buildów A i B.');
    const browser = await api.launch();
    const rows = [];
    const dir = await mkdtemp(join(tmpdir(), 'neoryder-z3-timing-'));
    console.log('Pomiary A/B:', dir);
    try {
      for (const original of cases.filter((r) => PROFILE.test(r.name))) {
        const selected = [...original.views]
          .sort((a, b) => b.pipeline.gpuMs - a.pipeline.gpuMs)
          .slice(0, 3);
        for (const base of builds) {
          const { page, context } = await api.openPage(
            browser,
            base,
            original,
            options.quality,
            false,
          );
          try {
            await unlockMission(page, base, original.name);
            const url = new URL(base);
            url.search = new URLSearchParams({
              scene: 'mission',
              mission: original.name,
              debug: '1',
              seed: 'bench',
            });
            await page.goto(url.href);
            await page.waitForFunction(
              () => window.__neoryder?.query('screen') === 'playing',
            );
            const graphics = await api.graphicsInfo(page);
            if (!/RTX 3060 Laptop/i.test(graphics.gpu?.renderer))
              throw Error('GPU: ' + graphics.gpu?.renderer);
            await api.command(page, 'god');
            for (const v of original.views) {
              if (v.yaw === 0) {
                const p = v.cameraPoint;
                const reply = await api.command(
                  page,
                  `tp ${p.x} ${p.z} 0 0 ${p.y}`,
                );
                if (!reply.startsWith('Gracz:')) throw Error(reply);
              }
              await api.command(page, 'look ' + v.yaw + ' 0');
              await page.waitForTimeout(1000);
              if (!selected.includes(v)) {
                await page.waitForTimeout(750);
                continue;
              }
              const sample = await api.measureInPage(page, 2200, null);
              if (
                !Number.isFinite(sample.stages.pipeline?.gpuMs) ||
                (await page.evaluate(() =>
                  window.__neoryder.query('screen'),
                )) !== 'playing'
              )
                throw Error('Brak poprawnej próbki');
              await api.command(page, 'timescale 0');
              const counts = await page.evaluate(() =>
                window.__neoryder.query('viewProbe').snapshot(),
              );
              const enemyInfo = /^m(01|13)-/.test(original.name)
                ? await page.evaluate(() =>
                    window.__neoryder.query('viewProbe').enemyDistances?.(),
                  )
                : undefined;
              rows.push({
                mission: original.name,
                id: v.id,
                yaw: v.yaw,
                base,
                stages: sample.stages,
                renderInfo: sample.renderInfo,
                counts,
                enemyInfo,
              });
              await writeFile(join(dir, 'timings.json'), JSON.stringify(rows));
              console.log(
                original.name,
                v.id,
                v.yaw,
                base,
                sample.stages.pipeline,
              );
              await api.command(page, 'timescale 1');
              if (
                v === original.views.findLast((view) => selected.includes(view))
              )
                break;
            }
          } finally {
            await context.close();
          }
        }
      }
    } finally {
      await browser.close();
    }
    await writeFile(join(dir, 'timings.md'), comparisonTable(rows, builds));
    return dir;
  }
  const dir = await mkdtemp(join(tmpdir(), 'neoryder-r27-'));
  console.log('Próbki robocze:', dir);
  const definitions = await api.missionRoutes(
    cases.map((r) => r.name).join(','),
  );
  const server = await api.startPreview();
  let browser;
  try {
    browser = await api.launch();
    for (const original of cases) {
      const def = definitions.find((d) => d.name === original.name);
      const { context, page } = await api.openPage(
        browser,
        server.base,
        def,
        options.quality,
        true,
        options.stats,
      );
      try {
        await api.prepareMissionPage(page);
        await api.openMissionHub(page, server.base, def);
        await page.waitForTimeout(3000);
        const cdp = await context.newCDPSession(page);
        const trace =
          recordProfiles && TRACE.test(def.name)
            ? await traceStart(page, cdp)
            : null;
        await api.startMission(page, def.name);
        await api.command(page, 'god');
        if (trace) {
          await page.waitForFunction(
            () =>
              window.__startupRows?.at(-1)?.at -
                window.__startupRows?.[0]?.at >=
              3000,
          );
          const { events, summary } = await trace();
          await writeFile(
            join(dir, def.name + '-trace.json'),
            JSON.stringify({ traceEvents: events }),
          );
          await writeFile(
            join(dir, def.name + '-start.json'),
            JSON.stringify(summary),
          );
        }
        if (options['startup-only'] || !PROFILE.test(def.name)) continue;
        const graphics = await api.graphicsInfo(page);
        if (!/RTX 3060 Laptop/i.test(graphics.gpu?.renderer ?? ''))
          throw Error('Nieoczekiwany GPU: ' + graphics.gpu?.renderer);
        const top = [...original.views]
          .sort((a, b) => b.pipeline.gpuMs - a.pipeline.gpuMs)
          .slice(0, 3);
        // Przejazd w kolejności z Z1 zachowuje wyzwalanie spotkań i punktów kontrolnych.
        for (const v of original.views) {
          const p = v.cameraPoint;
          if (v.yaw === 0)
            await api.command(page, `tp ${p.x} ${p.z} 0 0 ${p.y}`);
          await api.command(page, 'look ' + v.yaw + ' 0');
          await page.waitForTimeout(1000);
          if (!top.includes(v) || (options['cpu-only'] && v !== top[0])) {
            await page.waitForTimeout(750);
            continue;
          }
          const rank = top.indexOf(v) + 1;
          let cpu = null;
          if (rank === 1 && def.name.startsWith('m20-')) {
            await api.command(page, 'profile on');
            try {
              cpu = await cpuProfile(cdp, dir);
              cpu.frame = await page.evaluate(() =>
                window.__neoryder.query('frameProfile'),
              );
            } finally {
              await api.command(page, 'profile off');
            }
            if (options['cpu-only']) {
              await writeFile(
                join(dir, 'cpu.json'),
                JSON.stringify({ id: v.id, yaw: v.yaw, p, cpu }),
              );
              break;
            }
          }
          const live = await api.measureInPage(page, 2200, null);
          await api.command(page, 'timescale 0');
          const counts = await page.evaluate(() => ({
            ...window.__neoryder.query('viewProbe').snapshot(),
            player: window.__neoryder.query('playerPos'),
            look: window.__neoryder.query('playerLook'),
          }));
          const samples = [];
          const order = [
            'baseline',
            ...features,
            ...features.toReversed(),
            'baseline',
          ];
          for (const feature of order) {
            await page.evaluate(
              (feature) =>
                window.__neoryder.query('viewProbe').disable(feature),
              feature,
            );
            await page.waitForTimeout(350);
            const raw = await api.measureInPage(page, 2200, null);
            if (
              !Number.isFinite(raw.stages.pipeline?.gpuMs) ||
              (await page.evaluate(() => window.__neoryder.query('screen'))) !==
                'playing'
            )
              throw Error(
                'Nieprawidłowa próbka ' + [def.name, v.id, v.yaw, feature],
              );
            samples.push({ feature, ...raw.stages.pipeline });
          }
          await api.command(page, 'timescale 1');
          await writeFile(
            join(dir, def.name + '-' + rank + '.json'),
            JSON.stringify({
              id: v.id,
              yaw: v.yaw,
              p,
              rank,
              counts,
              live,
              cpu,
              samples,
            }),
          );
          console.log(def.name, rank, v.id, v.yaw);
          if (v === original.views.findLast((x) => top.includes(x))) break;
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser?.close();
    server.child.kill();
  }
  for (const { name } of cases.filter(
    (def) => recordProfiles && TRACE.test(def.name),
  )) {
    const evidence = await traceEvidence(dir, name);
    await writeFile(
      join(dir, name + '-evidence.json'),
      JSON.stringify(evidence),
    );
  }
  return dir;
}
