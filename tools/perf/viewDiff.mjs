import { chromium } from '@playwright/test';
import { PNG } from 'playwright-core/lib/utilsBundle';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { unlockMission } from './viewDiagnosis.mjs';

const missions = /^m(01|02|07|08|13|14|15|16|18|20)-/;
const output = 'perf-report/viewdiff';

export function compare(a, b, threshold) {
  if (a.width !== b.width || a.height !== b.height)
    throw Error('Różne rozmiary obrazów');
  const { width, height } = a;
  if (
    !width ||
    !height ||
    a.data.length !== width * height * 4 ||
    b.data.length !== a.data.length
  )
    throw Error('Niepełny bufor RGBA');
  const map = new PNG({ width, height });
  let exact = 0,
    over = 0,
    overTwo = 0,
    max = 0;
  let left = width,
    right = -1,
    top = height,
    bottom = -1;
  for (let i = 0; i < width * height; i++) {
    let d = 0;
    for (let c = 0; c < 4; c++)
      d = Math.max(d, Math.abs(a.data[4 * i + c] - b.data[4 * i + c]));
    if (!Number.isFinite(d)) throw Error('Nieskończona różnica w pikselu ' + i);
    if (!d) exact++;
    max = Math.max(max, d);
    if (d > 2) overTwo++;
    if (d > threshold) {
      over++;
      left = Math.min(left, i % width);
      right = Math.max(right, i % width);
      top = Math.min(top, Math.floor(i / width));
      bottom = Math.max(bottom, Math.floor(i / width));
    }
    map.data[4 * i] = Math.min(255, Math.ceil(d * 16));
    map.data[4 * i + 3] = 255;
  }
  return {
    map,
    width,
    height,
    threshold,
    exact: (100 * exact) / (width * height),
    within: 100 * (1 - over / (width * height)),
    overPercent: (100 * over) / (width * height),
    overTwoPercent: (100 * overTwo) / (width * height),
    over,
    max,
    bounds: over ? [left, top, right, bottom] : null,
  };
}

export function controlledFrames() {
  localStorage.setItem(
    'neoryder.settings',
    JSON.stringify({ quality: 'medium' }),
  );
  let seed = 12345,
    id = 0,
    time = 0;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const callbacks = new Map();
  performance.now = () => time;
  Date.now = () => 1700000000000 + Math.floor(time);
  window.requestAnimationFrame = (cb) => {
    callbacks.set(++id, cb);
    return id;
  };
  window.cancelAnimationFrame = (key) => callbacks.delete(key);
  const pending = new Set();
  for (const key of ['fetch', 'createImageBitmap']) {
    const original = window[key].bind(window);
    window[key] = (...args) => {
      const request = original(...args);
      pending.add(request);
      request.then(
        () => pending.delete(request),
        () => pending.delete(request),
      );
      return request;
    };
  }
  window.waitForDecodedImages = async () => {
    do {
      await Promise.allSettled([...pending]);
      await new Promise((resolve) => setTimeout(resolve, 0));
    } while (pending.size);
  };
  window.advanceViewFrame = (dt = 1000 / 60) => {
    time += dt;
    for (const [key, cb] of [...callbacks]) {
      if (callbacks.delete(key)) cb(time);
    }
  };
}

function grab(targets) {
  const captured = {};
  const canvas = document.querySelector('#app > canvas');
  const gl = canvas.getContext('webgl2');
  const probe = window.__neoryder.query('viewProbe');
  const draws = [];
  const stages = new Map();
  const onTarget = (stage) => {
    stages.set(draws.at(-1)?.target, stage);
    if (!targets.includes(stage)) return;
    const [, , width, height] = gl.getParameter(gl.VIEWPORT);
    const float = stage === 'mask';
    const pixels = float
      ? new Float32Array(width * height * 4)
      : new Uint8Array(width * height * 4);
    gl.readPixels(
      0,
      0,
      width,
      height,
      gl.RGBA,
      float ? gl.FLOAT : gl.UNSIGNED_BYTE,
      pixels,
    );
    if (gl.getError() !== gl.NO_ERROR) throw Error('Błąd odczytu ' + stage);
    const bytes = new Uint8Array(pixels.buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 32768)
      binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    captured[stage] = { width, height, bytes: btoa(binary), float };
  };
  probe.inspectFrame((renderer, world) => {
    const render = renderer.render;
    renderer.render = function (scene, camera) {
      const target = renderer.getRenderTarget();
      const counts = renderer.info.render;
      const calls = counts.calls,
        triangles = counts.triangles;
      let objects = 0;
      scene.traverseVisible((node) => {
        if (node.material && camera.layers.test(node.layers)) objects++;
      });
      render.call(renderer, scene, camera);
      const quad = scene === world ? undefined : scene.children[0]?.material;
      draws.push({
        target,
        stage:
          scene === world
            ? 'color'
            : quad?.uniforms?.stepSize
              ? 'blur'
              : 'composite',
        calls: counts.calls - calls,
        triangles: counts.triangles - triangles,
        objects,
      });
    };
    probe.captureTargets(onTarget);
    try {
      window.advanceViewFrame(0);
    } finally {
      renderer.render = render;
      probe.captureTargets(undefined);
    }
  });
  captured.passes = {};
  for (const draw of draws) {
    const stage = stages.get(draw.target) ?? draw.stage;
    const pass = (captured.passes[stage] ??= {
      calls: 0,
      triangles: 0,
      objects: 0,
    });
    for (const key of Object.keys(pass)) pass[key] += draw[key];
  }
  if (targets.includes('canvas'))
    captured.canvas = canvas.toDataURL('image/png').split(',')[1];
  return captured;
}

function decode(stage, capture) {
  if (stage === 'canvas') return PNG.sync.read(Buffer.from(capture, 'base64'));
  const { width, height, float } = capture;
  const bytes = Buffer.from(capture.bytes, 'base64');
  const raw = float
    ? new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
    : bytes;
  const data = float ? new Float32Array(raw.length) : Buffer.alloc(raw.length);
  for (let y = 0; y < height; y++) {
    const row = raw.subarray(
      (height - 1 - y) * width * 4,
      (height - y) * width * 4,
    );
    data.set(row, y * width * 4);
  }
  if (float) for (let i = 0; i < data.length; i++) data[i] *= 255;
  return { width, height, data };
}

async function captureMission(browser, base, mission, targets, visitor) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  try {
    await context.addInitScript(controlledFrames);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    const hub = mission.name === 'hub';
    if (!hub) await unlockMission(page, base, mission.name);
    const url = new URL(base);
    url.search = new URLSearchParams({
      scene: hub ? 'hub' : 'mission',
      ...(!hub && { mission: mission.name }),
      debug: '1',
      seed: 'bench',
    });
    await page.goto(url.href);
    await page.waitForFunction(
      (hub) => {
        const g = window.__neoryder;
        if (
          g &&
          (hub ? g.sceneId() === 'hub' : g.query('screen') === 'playing')
        )
          return true;
        window.advanceViewFrame(0);
        return false;
      },
      hub,
      { polling: 50, timeout: 90000 },
    );
    if (!hub) await page.evaluate(() => window.__neoryder.command('god'));
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      window.waitForViewAssets = window.__neoryder
        .query('viewProbe')
        .trackAssetLoads();
    });
    for (const view of mission.route) {
      const chosen = mission.selected.includes(view);
      await page.evaluate(
        async ({ view, hub, chosen }) => {
          const g = window.__neoryder;
          if (!hub && view.yaw === 0) {
            const p = view.cameraPoint;
            const reply = g.command(`tp ${p.x} ${p.z} 0 0 ${p.y}`);
            if (!reply.startsWith('Gracz:')) throw Error(reply);
          }
          if (
            !hub &&
            !g.command('look ' + view.yaw + ' 0').startsWith('Kamera:')
          )
            throw Error('look');
          // Z2: sekunda po obrocie i okno 750 ms lub 2,2 s dla wybranego kadru.
          // Cztery kroki 1/60 na render mieszczą się w limicie pętli gry.
          const ticks = hub ? 180 : chosen ? 192 : 105;
          for (let i = 0; i < ticks; i += 4) {
            window.advanceViewFrame((Math.min(4, ticks - i) * 1000) / 60);
            await window.waitForViewAssets();
            await Promise.resolve();
          }
        },
        { view, hub, chosen },
      );
      if (!chosen) continue;
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => window.waitForDecodedImages());
      if (errors.length) throw Error(errors.join('\n'));
      if (
        !hub &&
        (await page.evaluate(() => window.__neoryder.query('screen'))) !==
          'playing'
      )
        throw Error(
          'Misja opuściła stan playing: ' + mission.name + ' ' + view.id,
        );
      await page.evaluate(() => {
        const g = window.__neoryder;
        g.command('timescale 0');
        g.query('viewProbe').disable('comparison');
        window.advanceViewFrame();
      });
      const result = await page.evaluate(grab, targets);
      await visitor(view, result);
      await page.evaluate(() => {
        window.__neoryder.query('viewProbe').disable('baseline');
        window.__neoryder.command('timescale 1');
      });
      if (view === mission.route.findLast((v) => mission.selected.includes(v)))
        break;
    }
  } finally {
    await context.close();
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      a: { type: 'string' },
      b: { type: 'string' },
      archive: { type: 'string' },
      mission: { type: 'string' },
      targets: { type: 'string', default: 'canvas,mask,normals' },
      out: { type: 'string', default: output },
    },
  });
  const targets = values.targets.split(',');
  if (
    !values.a ||
    !values.b ||
    !values.archive ||
    targets.some((t) => !['canvas', 'normals', 'mask'].includes(t))
  )
    throw Error(
      'Użycie: --a URL --b URL --archive Z1.json [--mission hub] [--targets canvas,mask,normals]',
    );
  const archive = JSON.parse(await readFile(values.archive, 'utf8'));
  const cases = archive.runs[0].results
    .filter((r) => r.views && missions.test(r.name))
    .map((r) => ({
      name: r.name,
      route: r.views,
      selected: [...r.views]
        .sort((a, b) => b.pipeline.gpuMs - a.pipeline.gpuMs)
        .slice(0, 3),
    }));
  const hub = { id: 'hub', yaw: 0 };
  cases.push({ name: 'hub', route: [hub], selected: [hub] });
  const selected = cases.filter(
    (m) => !values.mission || m.name === values.mission,
  );
  if (!selected.length) throw Error('Brak misji');
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const summary = [];
  const passes = [];
  try {
    if (values.mission === 'hub') {
      // W pełnej trasie oba buildy rozgrzewają przeglądarkę przed kryjówką.
      for (const url of [values.a, values.b])
        await captureMission(browser, url, selected[0], [], () => {});
    }
    for (const mission of selected) {
      const baselines = new Map();
      for (const [label, url] of [
        ['A', values.a],
        ['B', values.b],
      ]) {
        await captureMission(
          browser,
          url,
          mission,
          targets,
          async (view, result) => {
            passes.push({
              mission: mission.name,
              id: view.id,
              yaw: view.yaw,
              build: label,
              passes: result.passes,
            });
            for (const stage of targets) {
              const key = [mission.name, view.id, view.yaw, stage].join('-');
              const dir = join(values.out, key);
              await mkdir(dir, { recursive: true });
              const image = decode(stage, result[stage]);
              const png = new PNG(image);
              png.data = Buffer.from(new Uint8ClampedArray(image.data));
              await writeFile(join(dir, label + '.png'), PNG.sync.write(png));
              if (label === 'A') {
                baselines.set(key, image);
                continue;
              }
              const { map, ...metrics } = compare(
                baselines.get(key),
                image,
                stage === 'mask' ? 1 : 2,
              );
              baselines.delete(key);
              await writeFile(join(dir, 'diff.png'), PNG.sync.write(map));
              summary.push({ key, dir, ...metrics });
              console.log(key, metrics.within, metrics.max);
            }
          },
        );
      }
      await writeFile(
        join(values.out, 'passes.json'),
        JSON.stringify(passes, null, 2),
      );
      await writeFile(
        join(values.out, 'results.json'),
        JSON.stringify(summary, null, 2),
      );
    }
  } finally {
    await browser.close();
  }
  if (
    summary.some((s) =>
      s.key.endsWith('-mask') ? s.over > 0 : s.within < 99.9,
    )
  )
    process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
