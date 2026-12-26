import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';

const { values: args } = parseArgs({
  options: {
    enemy: { type: 'string' },
    cases: { type: 'string' },
    cams: { type: 'string' },
    out: { type: 'string' },
    fps: { type: 'string', default: '30' },
    light: { type: 'string', default: 'studio' },
    url: { type: 'string' },
    feet: { type: 'boolean' },
  },
});
const fps = Number(args.fps);
const cases = args.cases?.split(',') ?? [],
  cams = args.cams?.split(',') ?? [];
if (
  !args.out ||
  !args.enemy ||
  !cases.length ||
  !cams.length ||
  ![args.enemy, ...cases].every((id) => /^[\w-]+$/.test(id)) ||
  !cams.every((cam) =>
    ['front', 'side', 'three', 'back', 'player'].includes(cam),
  ) ||
  !['game', 'noir', 'studio'].includes(args.light) ||
  !Number.isInteger(fps) ||
  fps < 1 ||
  fps > 60
)
  throw Error(
    'Użycie: --enemy trooper --cases walk-l,walk-b --cams side,three --out katalog [--fps 1..60] [--light studio|game|noir] [--url adres] [--feet]',
  );

let browser, server, encoder;
let interrupted = false;
async function close() {
  encoder?.kill();
  await Promise.allSettled([browser?.close(), server?.close()]);
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    interrupted = true;
    process.exitCode = 1;
    void close();
  });

async function start() {
  if (args.url) return new URL(args.url);
  server = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    server: {
      host: '127.0.0.1',
      port: 0,
      open: false,
      watch: null,
      hmr: false,
    },
    logLevel: 'error',
  });
  await server.listen();
  return new URL(server.resolvedUrls.local[0]);
}

async function launch() {
  for (const gpu of [true, false]) {
    if (interrupted) throw Error('Przerwano');
    try {
      browser = await chromium.launch({
        headless: true,
        handleSIGINT: false,
        handleSIGTERM: false,
        args: gpu
          ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
          : [
              '--use-gl=angle',
              '--use-angle=swiftshader',
              '--enable-unsafe-swiftshader',
            ],
      });
      const page = await browser.newPage({
        viewport: { width: 640, height: 720 },
      });
      page.setDefaultTimeout(180_000);
      const renderer = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) throw Error('Brak WebGL 2');
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        return gl.getParameter(
          info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
        );
      });
      if (gpu && /swiftshader|basic render|llvmpipe|warp/i.test(renderer))
        throw Error(renderer);
      console.log('Renderer:', renderer);
      page.on('pageerror', (e) => console.error(e.message));
      return page;
    } catch (error) {
      await browser?.close();
      if (!gpu) throw error;
      console.warn('Brak GPU, próba ze SwiftShader:', error.message);
    }
  }
}

async function encode(images, options) {
  if (interrupted) throw Error('Przerwano');
  const child = (encoder = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      ...options,
    ],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
  ));
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) =>
      code === 0 ? resolve() : reject(Error('ffmpeg: ' + code)),
    );
  });
  await Promise.all([done, pipeline(images, child.stdin)]);
  encoder = undefined;
}

function stats(samples) {
  const cm = (x) => (x === null ? '—' : (100 * x).toFixed(2));
  let peak = null,
    depth = null,
    which = '';
  const rows = {};
  for (const foot of ['footL', 'footR']) {
    let contacts = 0,
      slip = 0,
      active = false;
    for (const [i, s] of samples.entries()) {
      const h = s.height[foot],
        a = samples[i - 1]?.bones[foot],
        b = s.bones[foot];
      if (h !== null) depth = Math.max(depth ?? 0, -h);
      const contactM = 0.003;
      const planted = h !== null && h <= contactM;
      if (
        planted &&
        samples[i - 1]?.height[foot] != null &&
        samples[i - 1].height[foot] <= contactM &&
        a &&
        b
      ) {
        if (!active) contacts++;
        active = true;
        slip += Math.hypot(a.x - b.x, a.z - b.z);
      } else active = false;
    }
    rows[foot + ' cm/krok'] = cm(contacts ? slip / contacts : null);
  }
  for (let i = 1; i < samples.length; i++) {
    for (const [name, b] of Object.entries(samples[i].bones)) {
      const a = samples[i - 1].bones[name];
      if (!a || !b) continue;
      const jump = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (peak === null || jump > peak) {
        peak = jump;
        which = name + ' #' + samples[i].frame;
      }
    }
  }
  return {
    ...rows,
    'pod podłogą cm': cm(depth),
    'skok cm': cm(peak),
    kość: which,
  };
}

async function record(page, base, id, cam) {
  const startTime = performance.now();
  const url = new URL(base);
  for (const [key, value] of Object.entries({
    scene: 'anim-test',
    debug: 1,
    stats: 0,
    auto: 0,
    seed: 'anim',
    enemy: args.enemy,
    case: id,
    cam,
    light: args.light,
  }))
    url.searchParams.set(key, value);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__neoryder || document.querySelector('.scene-error'),
  );
  const length = await page.evaluate(() => {
    if (!window.__neoryder)
      throw Error(document.querySelector('.scene-error')?.textContent);
    return window.__neoryder.query('animLength');
  });
  if (!Number.isInteger(length) || length < 1)
    throw Error('Nie udało się otworzyć anim-test');
  const stem = args.enemy + '_' + id + '_' + cam;
  const path = join(args.out, stem);
  const readyTime = performance.now();
  const images = [],
    samples = [],
    frames = [];
  for (let i = 0; ; i++) {
    const frame = Math.round((i * 60) / fps);
    if (frame >= length) break;
    frames.push(frame);
  }
  // Pakiet ogranicza komunikację z Chromium i dodatkowe rendery między próbkami.
  const batchSize = 20;
  for (let offset = 0; offset < frames.length; offset += batchSize) {
    const chunk = await page.evaluate(
      ({ batch, previous, measure }) => {
        const api = window.__neoryder;
        const canvas = document.querySelector('#app > canvas');
        if (canvas.width !== 640 || canvas.height !== 720)
          throw Error(
            'Nieprawidłowy rozmiar: ' + canvas.width + '×' + canvas.height,
          );
        return batch.map((frame) => {
          const result = api.command('anim step ' + (frame - previous));
          previous = frame;
          if (result !== String(frame))
            throw Error('Krok ' + frame + ': ' + result);
          return {
            image: canvas.toDataURL('image/jpeg', 0.97).split(',')[1],
            feet: measure ? api.query('animFeet') : null,
          };
        });
      },
      {
        batch: frames.slice(offset, offset + batchSize),
        previous: frames[offset - 1] ?? 0,
        measure: args.feet,
      },
    );
    for (const { image, feet } of chunk) {
      images.push(Buffer.from(image, 'base64'));
      if (feet) samples.push(feet);
    }
  }
  const encodeTime = performance.now();
  await encode(images, [
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-threads',
    '2',
    path + '.mp4',
  ]);
  const sheet = Array.from({ length: 12 }, (_, i) =>
    Math.round((i * (images.length - 1)) / 11),
  );
  // Wersja ffmpeg dla Windows nie zawsze ma konfigurację fontconfig.
  const font =
    process.platform === 'win32'
      ? "fontfile='/Windows/Fonts/consolab.ttf':"
      : '';
  const labels = sheet.map(
    (n, i) =>
      'drawtext=' +
      font +
      "enable='eq(n," +
      i +
      ")':text='#" +
      frames[n] +
      '   ' +
      (frames[n] / 60).toFixed(3) +
      " s':x=14:y=14:fontsize=26:fontcolor=white:box=1:boxborderw=6:boxcolor=black@0.75",
  );
  await encode(
    sheet.map((i) => images[i]),
    [
      '-vf',
      [...labels, 'tile=6x2:padding=2:color=0x1f2937'].join(','),
      '-frames:v',
      '1',
      '-update',
      '1',
      path + '.png',
    ],
  );
  if (args.feet)
    await writeFile(path + '.json', JSON.stringify(samples, null, 2) + '\n');
  console.log(
    stem,
    images.length + ' kl.',
    ((performance.now() - startTime) / 1000).toFixed(2) + ' s',
    '(wczytanie ' +
      ((readyTime - startTime) / 1000).toFixed(2) +
      ' s, klatki ' +
      ((encodeTime - readyTime) / 1000).toFixed(2) +
      ' s)',
  );
  return args.feet ? { ujęcie: stem, ...stats(samples) } : null;
}
try {
  await mkdir(args.out, { recursive: true });
  const base = await start();
  const page = await launch();
  const results = [];
  for (const id of cases)
    for (const cam of cams) results.push(await record(page, base, id, cam));
  if (args.feet) console.table(results);
} finally {
  await close();
}
