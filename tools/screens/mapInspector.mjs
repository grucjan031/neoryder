// Agent testów map (Inkling 2 Mini przez Ollamę): chodzi po mapie w ?scene=map-walk, robi
// zrzuty i pyta model wizyjny, czy na ujęciu widać błąd geometrii lub dekoracji. Gdy uzna,
// że coś jest nie tak, zapisuje do <out>/<mapa>/ zrzut z wypalonymi współrzędnymi, opisem
// i najbliższymi obiektami oraz plik .json z danymi dla agenta, który będzie to poprawiał.
//
// Użycie (serwer `npm run dev` musi działać):
//   node tools/screens/mapInspector.mjs [run1 run2 ...] [--url http://127.0.0.1:5173]
//     [--model inkling-2-mini:26b-a5b-iq4_NL] [--step 7] [--max 60]
//     [--out artifacts/INKLING_BUGS] [--min-confidence 0.6]
//   Bez modelu (sam zrzut + index.json z koordynatami i obiektami w kadrze, arkusze 2×2):
//     node tools/screens/mapInspector.mjs run1 --shots-only [--step 7] [--max 60] [--out artifacts/map_scr]
import { chromium } from 'playwright';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { request } from 'node:http';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const maps = args.filter(
  (a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'),
);
const MAPS = maps.length
  ? maps
  : ['run1', 'run2', 'run3', 'run4', 'run5', 'run6', 'run7', 'run8'];
const URL = flag('url', 'http://127.0.0.1:5173');
const MODEL = flag('model', 'inkling-2-mini:26b-a5b-iq4_NL');
const OLLAMA = flag('ollama', 'http://127.0.0.1:11434');
const STEP = Number(flag('step', '7'));
const MAX = Number(flag('max', '60'));
const OUT = flag(
  'out',
  args.includes('--shots-only')
    ? 'artifacts/map_scr'
    : 'artifacts/INKLING_BUGS',
);
const MIN_CONF = Number(flag('min-confidence', '0.6'));
const SETTLE_MS = Number(flag('settle', '1800'));
// Test 28 XI: bez myślenia Inkling trafia tak samo albo lepiej i jest szybszy; qwen3.5:9b zmyślał błędy.
const THINK_RAW = flag('think', 'false');
const THINK =
  THINK_RAW === 'false' ? false : THINK_RAW === 'true' ? true : THINK_RAW;
const EYE = 1.6;
// Tryb bez modelu: tylko zrzuty z wypalonymi współrzędnymi + index.json, do przeglądu przez innego agenta.
// Cztery kierunki z jednego punktu sklejane w arkusz 2×2 (mniej obrazów do obejrzenia).
const SHOTS_ONLY = args.includes('--shots-only');
const TURN_MS = Number(flag('turn-settle', '600'));

// Wymuszony JSON (format) psuje ocenę tego modelu — prosimy o listę wierszy i parsujemy ją.
const PROMPT = `This is a screenshot from a stylized cyberpunk first-person game level (toon shading, black outlines, dark blue palette with neon accents — this style is intentional).
Inspect the level geometry and props like a QA tester. Look for things that would not make sense in a real building:
doors/doorways blocked by stairs, walls or furniture; furniture or shelves with a gap from the wall or sunk into walls/floor; floating objects; props intersecting each other; missing windows or wall pieces, holes into empty void; stairs/ramps leading nowhere; lights, screens or signs inside walls or floating; mirrored or upside-down text; broken/stretched textures.
Ignore the HUD, the glowing weapon in the foreground, the crosshair and objects cut off by the image border.
List up to 3 most likely problems, one per line:
- [type] (confidence 0-1) <where in image>: <which object, what exactly is wrong>
type = blocked_doorway | not_flush | floating | clipping | missing_geometry | stairs_nowhere | embedded_fixture | texture | nonsense | other
Give low confidence (below 0.5) when unsure. If the view looks completely fine, output exactly: NONE`;

const TYPES = [
  'blocked_doorway',
  'not_flush',
  'floating',
  'clipping',
  'missing_geometry',
  'stairs_nowhere',
  'embedded_fixture',
  'texture',
  'nonsense',
  'other',
];
const LINE =
  /^\s*-\s*\[?([a-z_]+)\]?\s*\(\s*(?:confidence\s*)?([0-9.]+)\s*\)\s*<?([^>:]*)>?\s*:\s*(.+)$/i;

function parseIssues(text) {
  return text
    .split('\n')
    .map((line) => line.match(LINE))
    .filter(Boolean)
    .map(([, type, conf, where, description]) => ({
      type: TYPES.includes(type.toLowerCase()) ? type.toLowerCase() : 'other',
      confidence: Math.max(0, Math.min(1, Number(conf) || 0)),
      where: where.trim() || '-',
      description: description.trim(),
    }));
}

function inside(block, x, y, z, pad = 0.35) {
  const { position: p, size: s } = block;
  return (
    Math.abs(x - p.x) < s.x / 2 + pad &&
    Math.abs(z - p.z) < s.z / 2 + pad &&
    y > p.y - s.y / 2 - 0.1 &&
    y < p.y + s.y / 2 + 0.1
  );
}

function viewpoints(room) {
  const blocks = room.blocks ?? [];
  const floors = blocks.filter(
    (b) => b.walkable && b.size.x >= 2 && b.size.z >= 2 && !b.rotation,
  );
  const points = [];
  const seen = new Set();
  for (const f of floors) {
    const top = f.position.y + f.size.y / 2;
    const nx = Math.max(1, Math.floor(f.size.x / STEP));
    const nz = Math.max(1, Math.floor(f.size.z / STEP));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = f.position.x - f.size.x / 2 + ((i + 0.5) * f.size.x) / nx;
        const z = f.position.z - f.size.z / 2 + ((j + 0.5) * f.size.z) / nz;
        const key = `${Math.round(x / 2)}:${Math.round(top)}:${Math.round(z / 2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        // Wolne miejsce na wysokości stóp i oczu, bez bloku nad głową w zasięgu 2,2 m.
        const blocked = blocks.some(
          (b) =>
            b !== f &&
            (inside(b, x, top + 0.5, z) ||
              inside(b, x, top + EYE, z) ||
              inside(b, x, top + 2.1, z, 0)),
        );
        if (!blocked)
          points.push({ x: +x.toFixed(2), y: top, z: +z.toFixed(2) });
      }
  }
  // Równomierny wybór do limitu, deterministyczny.
  if (points.length <= MAX) return points;
  const stride = points.length / MAX;
  return Array.from({ length: MAX }, (_, i) => points[Math.floor(i * stride)]);
}

const rad = (deg) => (deg * Math.PI) / 180;

/** Obiekty z danych mapy w polu widzenia (±55°, do 12 m) — kandydaci do poprawki. */
function nearby(room, p, yaw) {
  const fx = -Math.sin(rad(yaw)),
    fz = -Math.cos(rad(yaw));
  const eye = { x: p.x, y: p.y + EYE, z: p.z };
  const out = [];
  const consider = (kind, id, pos, extra = {}) => {
    const dx = pos.x - eye.x,
      dz = pos.z - eye.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 12 || Math.abs(pos.y - eye.y) > 6) return;
    if (dist > 0.5 && (dx * fx + dz * fz) / dist < Math.cos(rad(55))) return;
    out.push({
      kind,
      id,
      position: {
        x: +pos.x.toFixed(2),
        y: +pos.y.toFixed(2),
        z: +pos.z.toFixed(2),
      },
      distance: +dist.toFixed(1),
      ...extra,
    });
  };
  room.decor?.forEach((d, i) =>
    consider('decor', d.model, d.position, { index: i, yaw: d.yaw }),
  );
  room.blocks?.forEach((b, i) => {
    if (b.size.x > 10 && b.size.z > 10) return; // posadzki i stropy hali
    consider(
      'block',
      b.material ?? (b.walkable ? 'walkable' : 'block'),
      b.position,
      {
        index: i,
        size: b.size,
        ...(b.rotation ? { rotation: b.rotation } : {}),
        ...(b.walkable ? { walkable: true } : {}),
      },
    );
  });
  room.decals?.forEach((d, i) =>
    consider('decal', d.texture, d.position, { index: i, surface: d.surface }),
  );
  room.doors?.forEach((d) =>
    consider('door', d.id, d.position, { size: d.size }),
  );
  room.signs?.forEach((d, i) =>
    consider('sign', d.texture ?? d.id ?? 'sign', d.position, { index: i }),
  );
  return out.sort((a, b) => a.distance - b.distance).slice(0, 12);
}

function generatorFiles(mapId) {
  const n = mapId.replace(/\D/g, '');
  return [
    `tools/arenas/run/${mapId}.mjs`,
    `tools/arenas/run/_run${n}Rooms.mjs`,
    `tools/arenas/run/_run${n}Dress.mjs`,
    `tools/arenas/run/_run${n}Kit.mjs`,
    `src/data/rooms/${mapId}.json (wynik generatora — nie edytować ręcznie)`,
  ];
}

/** Wypala na kadrze ramkę z danymi błędu; zdejmowana zaraz po zrzucie. */
async function stamp(page, lines) {
  await page.evaluate((text) => {
    const el = document.createElement('pre');
    el.id = 'inkling-stamp';
    el.textContent = text.join('\n');
    Object.assign(el.style, {
      position: 'fixed',
      left: '8px',
      top: '8px',
      zIndex: 99999,
      margin: 0,
      maxWidth: '62%',
      padding: '8px 10px',
      font: '12px/1.35 Consolas, monospace',
      color: '#fff1d6',
      background: 'rgba(10,12,20,0.82)',
      border: '2px solid #ffae1a',
      whiteSpace: 'pre-wrap',
    });
    document.body.appendChild(el);
  }, lines);
}

/** Zapytanie bez limitu czasu (fetch w Node przerywa po 5 min, a ujęcie trwa ~1 min, czasem dłużej). */
function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { method: 'POST', headers: { 'content-type': 'application/json' } },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            if (res.statusCode !== 200 || data.error)
              reject(
                new Error(
                  `Ollama ${res.statusCode}: ${data.error ?? body.slice(0, 200)}`,
                ),
              );
            else resolve(data);
          } catch (e) {
            reject(e);
          }
        });
      },
    );
    req.on('error', reject);
    req.setTimeout(0);
    req.end(JSON.stringify(payload));
  });
}

async function ask(imageBase64) {
  const data = await postJson(`${OLLAMA}/api/chat`, {
    model: MODEL,
    stream: false,
    think: THINK,
    keep_alive: '30m',
    options: { temperature: 0.3, num_ctx: 8192, num_predict: 2500 },
    messages: [{ role: 'user', content: PROMPT, images: [imageBase64] }],
  });
  return parseIssues(data.message?.content ?? '');
}

async function inspectShot(page, mapId, room, dir, shot, p, yaw, findings) {
  await page.evaluate(
    (c) => window.__neoryder.command(c),
    `tp ${p.x} ${p.z} ${yaw} -4 ${p.y}`,
  );
  await page.waitForTimeout(SETTLE_MS);
  // HUD z DOM myli model (paski, ikony mocy) — ukryty tylko na czas zrzutu dla modelu.
  await page
    .addStyleTag({
      content:
        'body > *:not(canvas):not(:has(canvas)){visibility:hidden !important}',
    })
    .then((h) => h.evaluate((el) => (el.id = 'inkling-nohud')));
  const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
  await page.evaluate(() => document.getElementById('inkling-nohud')?.remove());
  const issues = (await ask(buf.toString('base64'))).filter(
    (i) => i.confidence >= MIN_CONF,
  );
  if (!issues.length) return;
  const base = `${mapId}_${String(shot).padStart(3, '0')}_${issues[0].type}`;
  const tp = `tp ${p.x} ${p.z} ${yaw} -4 ${p.y}`;
  const objects = nearby(room, p, yaw);
  await stamp(page, [
    `INKLING BUG  ${mapId}  #${shot}`,
    `gracz: x=${p.x} y=${p.y} z=${p.z}  yaw=${yaw}°  (oczy y=${(p.y + EYE).toFixed(2)})`,
    `odtwórz: ?scene=map-walk&map=${mapId}  →  ${tp}`,
    ...issues.map(
      (i) =>
        `[${i.type} ${i.confidence.toFixed(2)} | ${i.where}] ${i.description}`,
    ),
    'w kadrze:',
    ...objects
      .slice(0, 6)
      .map(
        (o) =>
          `  ${o.kind} ${o.id} (${o.position.x}, ${o.position.y}, ${o.position.z}) ${o.distance} m`,
      ),
  ]);
  await page.waitForTimeout(150);
  writeFileSync(
    join(dir, `${base}.jpg`),
    await page.screenshot({ type: 'jpeg', quality: 85 }),
  );
  writeFileSync(join(dir, `${base}_clean.jpg`), buf);
  await page.evaluate(() => document.getElementById('inkling-stamp')?.remove());
  const finding = {
    id: base,
    map: mapId,
    shot,
    model: MODEL,
    player: p,
    yaw,
    eyeY: +(p.y + EYE).toFixed(2),
    reproduce: { url: `?scene=map-walk&map=${mapId}`, console: tp },
    issues,
    objectsInView: objects,
    generatorFiles: generatorFiles(mapId),
    images: { annotated: `${base}.jpg`, clean: `${base}_clean.jpg` },
    hint:
      'Popraw w generatorze mapy (nie w JSON), potem: node tools/arenas/run/' +
      mapId +
      '.mjs && node tools/levels/mapAudit.mjs ' +
      mapId +
      ' (0/0).',
  };
  writeFileSync(join(dir, `${base}.json`), JSON.stringify(finding, null, 2));
  findings.push({ file: `${base}.jpg`, position: p, yaw, issues, objects });
  console.log(
    `  #${shot} (${p.x}, ${p.y}, ${p.z}) yaw ${yaw}: ${issues.map((i) => i.type).join(', ')}`,
  );
}

/** Ujęcie bez HUD-u, z małą etykietą współrzędnych w lewym dolnym rogu. */
async function plainShot(page, p, yaw, label, settle) {
  await page.evaluate(
    (c) => window.__neoryder.command(c),
    `tp ${p.x} ${p.z} ${yaw} -4 ${p.y}`,
  );
  await page.waitForTimeout(settle);
  await page
    .addStyleTag({
      content:
        'body > *:not(canvas):not(:has(canvas)){visibility:hidden !important}',
    })
    .then((h) => h.evaluate((el) => (el.id = 'inkling-nohud')));
  await page.evaluate((text) => {
    const el = document.createElement('div');
    el.id = 'inkling-label';
    el.textContent = text;
    Object.assign(el.style, {
      position: 'fixed',
      left: '6px',
      bottom: '6px',
      zIndex: 99999,
      padding: '3px 7px',
      font: 'bold 15px Consolas, monospace',
      color: '#fff1d6',
      background: 'rgba(10,12,20,0.8)',
      border: '1px solid #ffae1a',
    });
    el.style.setProperty('visibility', 'visible', 'important'); // wygrywa z regułą chowającą HUD
    document.body.appendChild(el);
  }, label);
  const buf = await page.screenshot({ type: 'jpeg', quality: 80 });
  await page.evaluate(() => {
    document.getElementById('inkling-nohud')?.remove();
    document.getElementById('inkling-label')?.remove();
  });
  return buf;
}

/** Skleja 4 kadry (yaw 0/90/180/270) w jeden arkusz 2×2 o rozmiarze 1280×720. */
async function contactSheet(sheetPage, bufs) {
  const imgs = bufs
    .map((b) => `<img src="data:image/jpeg;base64,${b.toString('base64')}">`)
    .join('');
  await sheetPage.setContent(
    `<html><body style="margin:0;background:#000;display:grid;grid-template-columns:1fr 1fr;gap:2px;width:1280px">
     <style>img{width:639px;height:359px;display:block}</style>${imgs}</body></html>`,
  );
  return sheetPage.screenshot({
    type: 'jpeg',
    quality: 82,
    clip: { x: 0, y: 0, width: 1280, height: 720 },
  });
}

const launch = () =>
  chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
let browser = await launch();
const summary = [];

/** Otwiera mapę na świeżej karcie; po awarii przeglądarki uruchamia ją ponownie. */
async function openMap(mapId) {
  if (!browser.isConnected()) browser = await launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  await page.goto(`${URL}/?scene=map-walk&map=${mapId}&debug=1`);
  await page.waitForFunction(() => window.__neoryder, null, {
    timeout: 120000,
  });
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__neoryder.command('god'));
  // Panel lil-gui zasłania prawą część kadru — chowamy go na czas zrzutów.
  await page.addStyleTag({
    content: '.lil-gui, #stats, .stats { display: none !important; }',
  });
  return page;
}

async function shootMap(mapId, room, dir) {
  const pts = viewpoints(room);
  console.log(`${mapId}: ${pts.length} punktów × 4 kierunki (tylko zrzuty)`);
  // Świeża przeglądarka na każdą mapę: Chromium z software renderingiem puchnie przez godziny.
  await browser.close().catch(() => {});
  browser = await launch();
  let page = await openMap(mapId);
  let sheetPage = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const index = [];
  for (const [i, p] of pts.entries()) {
    const n = String(i + 1).padStart(3, '0');
    const file = `${mapId}_p${n}.jpg`;
    if (existsSync(join(dir, file))) continue;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const bufs = [];
        // Po teleporcie pełne czekanie, przy obrocie w miejscu krótsze (scena już załadowana).
        for (const yaw of [0, 90, 180, 270])
          bufs.push(
            await plainShot(
              page,
              p,
              yaw,
              `${mapId} p${n}  x=${p.x} y=${p.y} z=${p.z}  yaw=${yaw}`,
              yaw === 0 ? SETTLE_MS : TURN_MS,
            ),
          );
        if (sheetPage.isClosed())
          sheetPage = await browser.newPage({
            viewport: { width: 1280, height: 720 },
          });
        writeFileSync(join(dir, file), await contactSheet(sheetPage, bufs));
        break;
      } catch (e) {
        console.error(
          `  ${mapId} p${n} próba ${attempt}: ${e.message.split('\n')[0]}`,
        );
        await page.close().catch(() => {});
        page = await openMap(mapId).catch(async () => {
          await browser.close().catch(() => {});
          browser = await launch();
          return openMap(mapId);
        });
      }
    }
    index.push({
      file,
      point: `p${n}`,
      player: p,
      layout:
        'arkusz 2×2: lewy górny yaw 0, prawy górny 90, lewy dolny 180, prawy dolny 270',
      reproduce: {
        url: `?scene=map-walk&map=${mapId}`,
        console: [0, 90, 180, 270].map(
          (y) => `tp ${p.x} ${p.z} ${y} -4 ${p.y}`,
        ),
      },
      objectsInView: Object.fromEntries(
        [0, 90, 180, 270].map((y) => [y, nearby(room, p, y).slice(0, 8)]),
      ),
    });
    console.log(`  p${n} (${p.x}, ${p.y}, ${p.z})`);
  }
  await page.close();
  await sheetPage.close().catch(() => {});
  const prev = existsSync(join(dir, 'index.json'))
    ? JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).points
    : [];
  const merged = [
    ...prev.filter((a) => !index.some((b) => b.file === a.file)),
    ...index,
  ].sort((a, b) => a.file.localeCompare(b.file));
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify(
      { map: mapId, generatorFiles: generatorFiles(mapId), points: merged },
      null,
      2,
    ),
  );
  summary.push(`${mapId}: ${merged.length} arkuszy`);
}

for (const mapId of MAPS) {
  const room = JSON.parse(
    readFileSync(join('src/data/rooms', `${mapId}.json`), 'utf8'),
  );
  const dir = join(OUT, mapId);
  if (SHOTS_ONLY) {
    mkdirSync(dir, { recursive: true });
    await shootMap(mapId, room, dir);
    continue;
  }
  mkdirSync(dir, { recursive: true });
  if (existsSync(join(dir, 'report.md'))) {
    console.log(`${mapId}: już sprawdzona (report.md) — pomijam`);
    continue;
  }
  // Wznowienie: ostatnie ukończone ujęcie i zapisane wcześniej zgłoszenia.
  const progressFile = join(dir, 'progress.json');
  const done = existsSync(progressFile)
    ? (JSON.parse(readFileSync(progressFile, 'utf8')).lastShot ?? 0)
    : 0;
  const findings = readdirSync(dir)
    .filter(
      (f) =>
        f.endsWith('.json') && f !== 'progress.json' && f !== 'report.json',
    )
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    .map((f) => ({
      file: f.images.annotated,
      position: f.player,
      yaw: f.yaw,
      issues: f.issues,
      objects: f.objectsInView,
    }));
  let page = await openMap(mapId);
  const pts = viewpoints(room);
  console.log(
    `${mapId}: ${pts.length} punktów × 4 kierunki${done ? `, wznawiam od ujęcia ${done + 1}` : ''}`,
  );
  let shot = 0;
  for (const p of pts) {
    for (const yaw of [0, 90, 180, 270]) {
      shot++;
      if (shot <= done) continue;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await inspectShot(page, mapId, room, dir, shot, p, yaw, findings);
          break;
        } catch (e) {
          console.error(
            `  ${mapId} #${shot} próba ${attempt}: ${e.message.split('\n')[0]}`,
          );
          await page.close().catch(() => {});
          page = await openMap(mapId).catch(async () => {
            browser = await launch();
            return openMap(mapId);
          });
        }
      }
      writeFileSync(progressFile, JSON.stringify({ lastShot: shot }));
    }
  }
  await page.close();
  writeFileSync(
    join(dir, 'report.json'),
    JSON.stringify(
      { map: mapId, model: MODEL, shots: shot, findings },
      null,
      2,
    ),
  );
  const md = [
    `# Inspekcja mapy ${mapId}`,
    '',
    `Model: \`${MODEL}\`, ujęć: ${shot}, zgłoszeń: ${findings.length}.`,
    `Odtworzenie ujęcia: \`?scene=map-walk&map=${mapId}\`, w konsoli \`tp x z yaw -4 floorY\`.`,
    '',
    ...findings.flatMap((f) => [
      `## ${f.file}`,
      `Pozycja: \`tp ${f.position.x} ${f.position.z} ${f.yaw} -4 ${f.position.y}\``,
      '',
      ...f.issues.map(
        (i) =>
          `- **${i.type}** (${i.confidence.toFixed(2)}, ${i.where}): ${i.description}`,
      ),
      ...f.objects
        .slice(0, 5)
        .map(
          (o) =>
            `  - w kadrze: ${o.kind} \`${o.id}\` (${o.position.x}, ${o.position.y}, ${o.position.z}), ${o.distance} m`,
        ),
      '',
      `![](${f.file})`,
      '',
    ]),
  ];
  writeFileSync(join(dir, 'report.md'), md.join('\n'));
  summary.push(`${mapId}: ${findings.length} zgłoszeń / ${shot} ujęć`);
}
await browser.close();
console.log(summary.join('\n'));
