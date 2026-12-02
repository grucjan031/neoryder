// Odbiór lokalny po npm run build. Izolowany profil Chromium, wejście przez klawiaturę i mysz.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { withBalanceModule } from './balanceCli.mjs';

let fixture, model;
await withBalanceModule(
  '/src/progression/progressionSchema.ts',
  ({ createStarterMetaState }) => {
    fixture = createStarterMetaState();
    fixture.campaign.completed.push('m11-nadajnik');
  },
);
await withBalanceModule(
  '/src/balance/speedrunModel.ts',
  ({ modelSpeedruns }) => {
    model = modelSpeedruns().find((r) => r.id === 'm12-sluza');
  },
);
let saveVersion;
await withBalanceModule('/src/core/save.ts', (m) => {
  saveVersion = m.SAVE_VERSION;
});
const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 0, open: false },
});
let browser;
try {
  browser = await chromium.launch({
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 720, height: 480 } });
  const base = server.resolvedUrls.local[0];
  await page.route('**/fixture', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Próba M12</title>',
    }),
  );
  await page.goto(base + 'fixture');
  await page.evaluate(
    (record) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('neoryder', 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore('saves');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(record, 'meta');
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { saveVersion, createdAt: 0, updatedAt: 0, meta: fixture },
  );
  await page.goto(
    base +
      '?scene=mission&mission=m12-sluza&speedrun=1&debug=1&fx=lite&seed=KAL-Z1',
  );
  const query = (key) => page.evaluate((k) => window.__neoryder?.query(k), key);
  await page.waitForFunction(
    () => window.__neoryder?.query('screen') === 'playing',
    null,
    { timeout: 120000 },
  );
  if (process.argv.includes('--route-only')) {
    console.log(
      'Izolowany pomiar ruchu:',
      await page.evaluate(() => window.__neoryder.command('god')),
    );
  }
  await page
    .getByLabel('Scena NEORYDER')
    .click({ position: { x: 330, y: 260 }, force: true });
  await page.keyboard.down('ShiftLeft');
  const initial = (await query('speedrun')).elapsedS;
  const travel = async (axis, target) => {
    const pos = await query('playerPos');
    const delta = target - pos[axis];
    if (Math.abs(delta) < 0.6) return;
    const key =
      axis === 'x'
        ? delta > 0
          ? 'KeyW'
          : 'KeyS'
        : delta > 0
          ? 'KeyD'
          : 'KeyA';
    await page.keyboard.down(key);
    let last = pos[axis];
    const jump = setInterval(async () => {
      try {
        const p = await query('playerPos');
        if (Math.abs(p[axis] - last) < 0.2) await page.keyboard.press('Space');
        last = p[axis];
      } catch {
        /* Zamknięcie strony kończy próbę. */
      }
    }, 900);
    try {
      await page.waitForFunction(
        ({ axis, target, sign, key }) => {
          const pos = window.__neoryder.query('playerPos');
          const reached =
            (target - pos[axis]) * sign < 0.6 ||
            window.__neoryder.query('screen') !== 'playing';
          if (reached)
            window.dispatchEvent(
              new KeyboardEvent('keyup', { code: key, bubbles: true }),
            );
          return reached;
        },
        { axis, target, sign: Math.sign(delta), key },
        { timeout: 45000 },
      );
    } finally {
      clearInterval(jump);
      await page.keyboard.up(key);
    }
    if ((await query('screen')) !== 'playing')
      throw new Error('Próba zakończona przed celem');
  };
  let interactionS = 0;
  try {
    for (const node of model.path.stops.slice(1)) {
      if (node.id === 'grodz-3') {
        await travel('x', 230);
        await travel('z', 2);
      }
      if (node.id.startsWith('schody-') || node.id === 'cp-po-pierwszej')
        await travel('z', node.point.z);
      await travel('x', node.point.x);
      await travel('z', node.point.z);
      if (!model.timers.some((t) => t.id === node.id)) continue;
      await page.keyboard.up('ShiftLeft');
      await travel('x', node.point.x);
      await travel('z', node.point.z);
      const start = (await query('speedrun')).elapsedS;
      await page.keyboard.down('KeyE');
      try {
        await page.waitForFunction(
          (id) =>
            window.__neoryder.query('mission')?.objectives[id] === 'done' ||
            window.__neoryder.query('screen') !== 'playing',
          node.id,
          { timeout: 30000 },
        );
      } finally {
        await page.keyboard.up('KeyE');
      }
      interactionS += (await query('speedrun')).elapsedS - start;
      await page.keyboard.down('ShiftLeft');
      console.log(node.id, await query('speedrun'));
    }
    if ((await query('mission')).objectives.exit !== 'done')
      throw new Error('Brak ukończenia wyjścia.');
    const measured =
      (await query('speedrun')).elapsedS - initial - interactionS;
    console.log({
      measured,
      model: model.routeS,
      difference: measured - model.routeS,
    });
  } catch (error) {
    console.error(
      'Ostatni odczyt',
      await query('playerPos'),
      await query('playerLook'),
      await query('speedrun'),
      await query('playerHp'),
    );
    throw error;
  }
} finally {
  await browser?.close();
  await server.close();
}
