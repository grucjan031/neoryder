// node tools/screens/r28Debuts.mjs [katalog] [misja lub typ]
// R28, 10342930. Współrzędne XYZ. Gra losuje punkt z puli danego starcia.
// NN | typ | misja | starcie | fala | środek / rozmiar strefy | punkty spawnu
// | 1 | hunter | m01-maszty | oslona-pierwszego | m01MastOne #1 | 56,2,0 / 20,8,36 | 62,0,4 · 64,0,7 · 67,0,3 · 69,0,6 |
// | 2 | bladeDancer | m02-punkt-kontrolny | patrol-kordon | m02Patrol #1 | 190,2,0 / 30,8,28 | 181,0,-4 · 177,0,4 · 184,0,2 |
// | 3 | shotgunner | m03-list-przewozowy | patrol-nabrzeze | m03Quay #1 | 40,2,0 / 16,8,36 | 58,0,-4 · 63,0,3 · 61,0,6 · 65,0,0 |
// | 4 | leaper | m05-adiutant | tylna-straz | m05RearGuard #1 | 50,3,0 / 18,12,32 | 60,0,0 · 64,0,2 · 66,0,-2 |
// | 5 | flamer | m06-odlewnia | patrol-sluza | m06Sluza #1 | 14,2,0 / 12,8,10 | 25,0,-3 · 26,0,2.5 · 31,0,-2 · 31,0,2.5 |
// | 6 | crusher | m06-odlewnia | piece | m06Piece #1 | 44,2,0 / 12,8,24 | 62,0,-5.5 · 64,0,5.5 · 70,0,-5 · 72.5,0,5.5 · 53,0,4 · 55,0,-4 |
// | 7 | poisoner | m08-kwarantanna | kordon | m08Kordon #1 | 23,2,0 / 28,8,28 | 26,0,-3 · 29,0,3 · 24,0,0 |
// | 8 | heavyGunner | m09-brat | kordon | m09Kordon #1 | 16,2,0 / 12,8,36 | 32,0,-2 · 38,0,2 |
// | 9 | signaler | m09-brat | kontrola | m09Kontrola #1 | 58,2,0 / 12,8,36 | 74,0,-3 · 80,0,0 |
// | 10 | carapace | m10-archiwum | alarm-pasaz | m10Patrol #1 | 62,5,1 / 54,18,9 | 82,0,2 · 88,0,-2 |
// | 11 | spotter | m11-nadajnik | patrol | m11Patrol #1 | 31,3,0 / 8,12,12 | 51,0,-3 · 54,0,3 |
// | 12 | warden | m11-nadajnik | agregaty | m11Guard #1 | 70,3,0 / 8,12,12 | 84,0,-3 |
// | 13 | laserTurret | m12-sluza | inspekcja | m12Filtry #1 | 26,3,0 / 8,14,24 | 45,0,6 · 61,0,-6 |
// | 14 | shieldDrone | m12-sluza | straz | m12Pomost #1 | 71,3,0 / 8,14,24 | 82,2.4,-3 · 94,2.4,-3 |
// | 15 | spider | m14-palacz | uliczka | m14Uliczka #1 | 28,3,0 / 24,14,16 | 25,0,-3 · 35,0,4 |
// | 16 | bastion | m14-palacz | obstawa | m14Nastawnia #1 | 112,3,0 / 32,14,22 | 121,0,4 · 118,0,-5 |
// | 17 | jammer | m15-kamienna | napor | m15Zastawka #1 | 0,3,0 / 100,24,80 | 42,-1.6,2 · -40,-1.6,2 |
// | 18 | caller | m17-przerwa-w-dostawie | tama-obstawa | m17TamaObstawa #1 | 0,0,50 / 26,12,20 | -1,-3,50 · 1,-3,54 · 0,-3,51 |
// | 19 | colossus | m17-przerwa-w-dostawie | huty-patrol | m17HutyPatrol #1 | 25,1,0 / 30,14,5 | 23.5,0,0 · 32.5,0,0.6 |
// | 20 | ram | m17-przerwa-w-dostawie | bulwar-patrol | m17BulwarPatrol #1 | 0,1,-25 / 5,14,30 | 0,1.4,-23.5 · 0.6,2.3,-32.5 |
// | 21 | monk | m20-cisza | anteny | m20Anteny #2 | -58.5,5,0 / 21,14,12 | -60,0,-3 · -51,0,-4 |
// | 22 | sentinelMech | m20-cisza | bufor | m20Bufor #1 | -41,5,0 / 14,14,13 | -43,0,4 · -38,0,-3 |
import { readFileSync, realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer, searchForWorkspaceRoot } from 'vite';

// Ostatnia kolumna to wejście w kolejności argumentów tp (X, Z, podłoga Y).
// prettier-ignore
const DEBUTS = [
  ['hunter', 'm01-maszty', 'oslona-pierwszego', 'm01MastOne', 1, [56,2,0], [20,8,36], [[62,0,4],[64,0,7],[67,0,3],[69,0,6]], [47,0]],
  ['bladeDancer', 'm02-punkt-kontrolny', 'patrol-kordon', 'm02Patrol', 1, [190,2,0], [30,8,28], [[181,0,-4],[177,0,4],[184,0,2]], [204,0]],
  ['shotgunner', 'm03-list-przewozowy', 'patrol-nabrzeze', 'm03Quay', 1, [40,2,0], [16,8,36], [[58,0,-4],[63,0,3],[61,0,6],[65,0,0]], [33,0]],
  ['leaper', 'm05-adiutant', 'tylna-straz', 'm05RearGuard', 1, [50,3,0], [18,12,32], [[60,0,0],[64,0,2],[66,0,-2]], [42,0]],
  ['flamer', 'm06-odlewnia', 'patrol-sluza', 'm06Sluza', 1, [14,2,0], [12,8,10], [[25,0,-3],[26,0,2.5],[31,0,-2],[31,0,2.5]], [9,0]],
  ['crusher', 'm06-odlewnia', 'piece', 'm06Piece', 1, [44,2,0], [12,8,24], [[62,0,-5.5],[64,0,5.5],[70,0,-5],[72.5,0,5.5],[53,0,4],[55,0,-4]], [39,0]],
  ['poisoner', 'm08-kwarantanna', 'kordon', 'm08Kordon', 1, [23,2,0], [28,8,28], [[26,0,-3],[29,0,3],[24,0,0]], [10,0]],
  ['heavyGunner', 'm09-brat', 'kordon', 'm09Kordon', 1, [16,2,0], [12,8,36], [[32,0,-2],[38,0,2]], [11,0]],
  ['signaler', 'm09-brat', 'kontrola', 'm09Kontrola', 1, [58,2,0], [12,8,36], [[74,0,-3],[80,0,0]], [53,0]],
  ['carapace', 'm10-archiwum', 'alarm-pasaz', 'm10Patrol', 1, [62,5,1], [54,18,9], [[82,0,2],[88,0,-2]], [36,0]],
  ['spotter', 'm11-nadajnik', 'patrol', 'm11Patrol', 1, [31,3,0], [8,12,12], [[51,0,-3],[54,0,3]], [28,0]],
  ['warden', 'm11-nadajnik', 'agregaty', 'm11Guard', 1, [70,3,0], [8,12,12], [[84,0,-3]], [67,0]],
  ['laserTurret', 'm12-sluza', 'inspekcja', 'm12Filtry', 1, [26,3,0], [8,14,24], [[45,0,6],[61,0,-6]], [23,0]],
  ['shieldDrone', 'm12-sluza', 'straz', 'm12Pomost', 1, [71,3,0], [8,14,24], [[82,2.4,-3],[94,2.4,-3]], [68,0]],
  ['spider', 'm14-palacz', 'uliczka', 'm14Uliczka', 1, [28,3,0], [24,14,16], [[25,0,-3],[35,0,4]], [17,0]],
  ['bastion', 'm14-palacz', 'obstawa', 'm14Nastawnia', 1, [112,3,0], [32,14,22], [[121,0,4],[118,0,-5]], [97,0]],
  ['jammer', 'm15-kamienna', 'napor', 'm15Zastawka', 1, [0,3,0], [100,24,80], [[42,-1.6,2],[-40,-1.6,2]], [-22,-10]],
  ['caller', 'm17-przerwa-w-dostawie', 'tama-obstawa', 'm17TamaObstawa', 1, [0,0,50], [26,12,20], [[-1,-3,50],[1,-3,54],[0,-3,51]], [0,41,-3]],
  ['colossus', 'm17-przerwa-w-dostawie', 'huty-patrol', 'm17HutyPatrol', 1, [25,1,0], [30,14,5], [[23.5,0,0],[32.5,0,0.6]], [11,0]],
  ['ram', 'm17-przerwa-w-dostawie', 'bulwar-patrol', 'm17BulwarPatrol', 1, [0,1,-25], [5,14,30], [[0,1.4,-23.5],[0.6,2.3,-32.5]], [0,-11,0.2]],
  ['monk', 'm20-cisza', 'anteny', 'm20Anteny', 2, [-58.5,5,0], [21,14,12], [[-60,0,-3],[-51,0,-4]], [-68,0]],
  ['sentinelMech', 'm20-cisza', 'bufor', 'm20Bufor', 1, [-41,5,0], [14,14,13], [[-43,0,4],[-38,0,-3]], [-47,0]],
].map(([type, mission, encounter, wave, round, center, size, spawns, entry], i) => ({
  number: String(i + 1).padStart(2, '0'), type, mission, encounter, wave, round, center, size, spawns, entry,
}));

const [dir = 'artifacts/maps/r28', filter = ''] = process.argv.slice(2);
const output = resolve(dir);
const selected = DEBUTS.filter(
  ({ mission, type }) =>
    !filter ||
    [mission, mission.slice(0, 3), type].some(
      (id) => id.toLowerCase() === filter.toLowerCase(),
    ),
);
if (!selected.length) throw new Error('Nieznana misja lub typ: ' + filter);
const data = (folder, id) =>
  JSON.parse(readFileSync(`src/data/${folder}/${id}.json`, 'utf8'));

async function open(page, query, screen) {
  await page.goto(
    `${server.resolvedUrls.local[0]}?scene=${query}&debug=1&fx=lite&seed=r28-debuts`,
    {
      waitUntil: 'domcontentloaded',
    },
  );
  await page.waitForFunction(
    (state) =>
      window.__neoryder?.query('screen') === state ||
      document.querySelector('.scene-error'),
    screen,
  );
  const error = await page.evaluate(
    () => document.querySelector('.scene-error')?.textContent,
  );
  if (error) throw new Error(error);
}

async function prepare(page, d, level) {
  const { requires } = data('missions', d.mission);
  if (requires.length) {
    await open(page, 'run', 'map');
    for (const id of requires) {
      await page.evaluate(
        (id) => window.__neoryder.command('campaign complete ' + id),
        id,
      );
      await page.waitForFunction(
        () => window.__neoryder.query('savePending') === false,
      );
    }
  }
  await open(page, 'mission&mission=' + d.mission, 'playing');
  await page.addStyleTag({ content: '.lil-gui{display:none!important}' });
  await page.evaluate(() => window.__neoryder.command('god'));
  await page.waitForTimeout(1500);

  const { after } = level.encounters.find((e) => e.id === d.encounter);
  if (after?.kind === 'encounter') {
    const { x, z } = level.encounters.find((e) => e.id === after.id).zone
      .position;
    await page.evaluate(
      ([x, z]) => window.__neoryder.command(`tp ${x} ${z} -90 0 0`),
      [x, z],
    );
    await page.waitForFunction(
      (id) => window.__neoryder.query('mission').activeEncounters.includes(id),
      after.id,
      { timeout: 20000 },
    );
    await page.evaluate(() => window.__neoryder.command('encounter clear'));
    await page.waitForFunction(
      (id) =>
        window.__neoryder.query('mission').completedEncounters.includes(id),
      after.id,
      { timeout: 20000 },
    );
  }
}

// botTargets podaje id i położenie głowy, ale pomija typ. Tylko w tej karcie
// obserwujemy wynik istniejącej metody spawnu. Nie wymuszamy typu ani pozycji.
async function observe(d) {
  const game = window.__neoryder;
  const { RoomScene } = await import('/src/scenes/roomScene.ts');
  const original = RoomScene.prototype.spawnEncounterEnemy;
  const ids = new Map();
  RoomScene.prototype.spawnEncounterEnemy = function (kind, point, ...rest) {
    const id = original.call(this, kind, point, ...rest);
    if (id !== null) ids.set(id, { kind, point: { ...point } });
    return id;
  };
  try {
    const [x, z, y = 0] = d.entry;
    const start = performance.now();
    if (d.type === 'jammer') game.command('mission stage 4');
    game.command(`tp ${x} ${z} 0 0 ${y}`);
    let cleared = false;
    while (performance.now() - start < 20000) {
      const { positions } = game.query('botTargets');
      const active = game
        .query('mission')
        .activeEncounters.includes(d.encounter);
      if (active && d.round === 2 && !cleared && ids.size >= d.firstCount) {
        game.command('kill all');
        cleared = true;
      }
      for (const [id, { kind, point }] of ids) {
        const head = positions.get(id);
        if (!active || kind !== d.type || !head) continue;
        const targets = game.query('botView').encounterTargets[d.encounter];
        if (
          !targets?.some(
            (p) => p.x === head.x && p.y === head.y && p.z === head.z,
          )
        )
          continue;
        game.command('timescale 0.01');
        return {
          appeared: true,
          id,
          spawn: point,
          position: { ...head, y: head.y - d.headY },
          timeMs: Math.round(performance.now() - start),
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return {
      appeared: false,
      position: null,
      timeMs: null,
      note: 'nie pojawił się',
      observed: [...ids.values()],
      missionState: game.query('mission'),
    };
  } finally {
    RoomScene.prototype.spawnEncounterEnemy = original;
  }
}

// Szukaj podłogi i miejsca na kapsułę po obu stronach osi wejścia.
// Na wąskim pomoście potrzebny bywa skos wzdłuż przejścia.
function cameraViews(level, target, [x, z], frontal) {
  const angle = Math.atan2(z - target.z, x - target.x);
  const views = [];
  // W Hucie dwa załomy zasłaniają patrol. Podejdź za drugi, gdy cel jest blisko.
  const distances = frontal ? [8, 7, 6, 5, 4, 3] : [8, 7, 9, 6];
  const angles = frontal
    ? [0, 5, 10, 15]
    : [90, 75, 105, 60, 120, 45, 135, 30, 150, 15, 165, 10, 170];
  for (const distance of distances) {
    for (const degrees of angles) {
      for (const sign of degrees === 0 ? [1] : [-1, 1]) {
        const a = angle + (sign * degrees * Math.PI) / 180;
        const px = target.x + distance * Math.cos(a),
          pz = target.z + distance * Math.sin(a);
        const blocks = level.blocks.filter(
          ({ position: p, size: s }) =>
            Math.abs(px - p.x) < s.x / 2 + 0.35 &&
            Math.abs(pz - p.z) < s.z / 2 + 0.35,
        );
        for (const { position: p, size: s } of blocks) {
          const floor = p.y + s.y / 2;
          if (
            Math.abs(floor - target.y) > 4 ||
            Math.abs(px - p.x) > s.x / 2 ||
            Math.abs(pz - p.z) > s.z / 2
          )
            continue;
          if (
            blocks.some(
              ({ position: b, size: h }) =>
                b.y - h.y / 2 < floor + 1.85 && b.y + h.y / 2 > floor + 0.12,
            )
          )
            continue;
          views.push([px, pz, floor]);
        }
      }
    }
  }
  return views;
}

async function capture(page, d) {
  const level = data('levels', d.mission);
  const enemy = data('enemies', d.type);
  const headY = enemy.body?.headY ?? 0;
  const firstCount = data('waves', d.wave).waves[0].groups.reduce(
    (sum, g) => sum + g.count,
    0,
  );
  await prepare(page, d, level);
  const result = await page.evaluate(observe, { ...d, headY, firstCount });
  const [x, y, z] = d.spawns[0];
  const target = result.position ?? { x, y, z };
  const aim = { ...target, y: target.y + (enemy.body?.centerY ?? 0) };
  const files = [];
  for (const shot of process.env.R28_SINGLE === '1' ? ['a'] : ['a', 'b']) {
    const views =
      shot === 'a' && d.type !== 'colossus'
        ? [d.entry]
        : cameraViews(level, target, d.entry, shot === 'a');
    if (!views.length) {
      if (shot === 'a') throw new Error('Brak wolnego miejsca na kadr a');
      result.warning =
        'Brak podłogi dla kadru b, użyto kamery bocznej na wysokości celu';
      views.push([target.x, target.z + 8, target.y]);
    }
    const camera = await page.evaluate(
      ({ views, aim, id }) => {
        const game = window.__neoryder;
        const place = ([x, z, y = 0]) => {
          const yaw = (Math.atan2(x - aim.x, z - aim.z) * 180) / Math.PI;
          const pitch =
            (Math.atan2(aim.y - y - 1.65, Math.hypot(x - aim.x, z - aim.z)) *
              180) /
            Math.PI;
          game.command(`tp ${x} ${z} ${yaw} ${pitch} ${y}`);
        };
        for (const view of views) {
          place(view);
          const { targets, positions } = game.query('botTargets');
          if (targets.includes(positions.get(id)))
            return { view, visible: true };
          if (!id) break;
        }
        place(views[0]);
        return { view: views[0], visible: false };
      },
      { views, aim, id: result.id },
    );
    await page.waitForTimeout(450);
    const file = `${d.number}-${d.mission}-${d.type}-${shot}.png`;
    await page.screenshot({ path: join(output, file) });
    files.push({ file, ...camera });
    console.log(file, result.note ?? result.timeMs + ' ms');
  }
  return { ...result, files };
}

const server = await createServer({
  server: {
    host: '127.0.0.1',
    port: 0,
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
const index = [];
try {
  await server.listen();
  browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  await mkdir(output, { recursive: true });
  for (const d of selected) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(240000);
    page.on('pageerror', (e) => console.error(d.type, e.message));
    try {
      index.push({ ...d, ...(await capture(page, d)) });
    } catch (error) {
      console.error(d.type, error);
      index.push({ ...d, error: error.message });
      process.exitCode = 1;
    } finally {
      await page.close();
      await writeFile(
        join(output, 'index.json'),
        JSON.stringify(index, null, 2) + '\n',
      );
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
