// Wypala kształty kolizji pocisków modeli dekoracji: node tools/maps/bakeDecorShapes.mjs [model…]
// Bez argumentów cały katalog; z argumentami podmienia tylko podane modele. Wynik: src/world/decorShapes.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import R from '@dimforge/rapier3d-compat';
import { decorBoxes } from './decorShape.mjs';
import { glbTriangles, MODEL_DIR } from './glbTriangles.mjs';

const OUT = 'src/world/decorShapes.json';
/** Jednostka zapisu: 5 mm. */
const UNIT_M = 0.005;
const BUDGETS = [12, 24, 48, 120];
/** Największy budżet kosztuje czas wczytania, więc należy się tylko kratom i siatkom. */
const LAST_BUDGET_FROM = 0.12;
/** Tyle promieni „obok modelu” może trafić w kształt; powyżej próbujemy większego budżetu. */
const FALSE_HITS = 0.06;
const RAYS = 1000;

function trimeshWorld(points) {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  if (points.length)
    world.createCollider(
      R.ColliderDesc.trimesh(
        points,
        Uint32Array.from({ length: points.length / 3 }, (_, i) => i),
      ),
    );
  world.step();
  return world;
}
function boxWorld(boxes) {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  for (const b of boxes)
    world.createCollider(
      R.ColliderDesc.cuboid(
        Math.max(1e-4, (b[3] - b[0]) / 2),
        Math.max(1e-4, (b[4] - b[1]) / 2),
        Math.max(1e-4, (b[5] - b[2]) / 2),
      ).setTranslation((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2),
    );
  world.step();
  return world;
}

/** Udział promieni przez obrys modelu, które mijają siatkę, a trafiają w kształt (i odwrotnie). */
function error(mesh, boxes, min, max) {
  const shape = boxWorld(boxes);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let blocked = 0;
  let leaked = 0;
  const far = Math.hypot(...max.map((v, k) => v - min[k])) + 1;
  for (let i = 0; i < RAYS; i++) {
    const p = min.map((v, k) => v + (max[k] - v) * rnd());
    const yaw = rnd() * Math.PI * 2;
    const pitch = (rnd() - 0.5) * 0.8;
    const d = {
      x: Math.cos(yaw) * Math.cos(pitch),
      y: Math.sin(pitch),
      z: Math.sin(yaw) * Math.cos(pitch),
    };
    const ray = new R.Ray(
      { x: p[0] - d.x * far, y: p[1] - d.y * far, z: p[2] - d.z * far },
      d,
    );
    const real = mesh.castRay(ray, far * 2, true);
    const baked = shape.castRay(ray, far * 2, true);
    if (!real && baked) blocked++;
    if (real && !baked) leaked++;
  }
  shape.free();
  return { blocked: blocked / RAYS, leaked: leaked / RAYS };
}

function bake(model) {
  const tri = glbTriangles(model);
  if (!tri.length) return { model, boxes: [], blocked: 0, leaked: 0 };
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i++) {
    min[i % 3] = Math.min(min[i % 3], tri[i]);
    max[i % 3] = Math.max(max[i % 3], tri[i]);
  }
  const mesh = trimeshWorld(tri);
  let best;
  // Kraty, siatki i skosy dostają drugie podejście z drobniejszą siatką wokseli.
  for (const fine of [false, true]) {
    if (best && best.blocked <= FALSE_HITS) break;
    for (const [i, boxes] of decorBoxes(tri, BUDGETS, fine).entries()) {
      if (
        i === BUDGETS.length - 1 &&
        best &&
        best.blocked < LAST_BUDGET_FROM &&
        boxes.length > BUDGETS[i - 1]
      )
        break;
      const e = error(mesh, boxes, min, max);
      if (!best || e.blocked < best.blocked - 0.015)
        best = { model, boxes, ...e };
      if (e.blocked <= FALSE_HITS || boxes.length < BUDGETS[i] * 0.8) break;
    }
  }
  mesh.free();
  return {
    ...best,
    boxes: best.boxes.map((b) => b.map((v) => Math.round(v / UNIT_M))),
  };
}

if (!isMainThread) {
  await R.init();
  parentPort.on('message', (model) => parentPort.postMessage(bake(model)));
  parentPort.postMessage(null);
} else {
  const asked = process.argv.slice(2);
  const queue = asked.length
    ? [...asked]
    : readdirSync(MODEL_DIR)
        .filter((f) => f.endsWith('.glb'))
        .map((f) => f.slice(0, -4));
  const shapes =
    asked.length && existsSync(OUT)
      ? JSON.parse(readFileSync(OUT, 'utf8'))
      : {};
  const results = [];
  const started = Date.now();
  const threads = Math.min(8, availableParallelism(), queue.length);
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url));
          worker.on('error', reject);
          worker.on('message', (result) => {
            if (result) {
              results.push(result);
              if (results.length % 200 === 0)
                console.log(
                  `${results.length} modeli, ${Math.round((Date.now() - started) / 1000)} s`,
                );
            }
            const next = queue.shift();
            if (next) worker.postMessage(next);
            else void worker.terminate().then(resolve);
          });
        }),
    ),
  );
  for (const r of results) shapes[r.model] = r.boxes;
  const lines = Object.keys(shapes)
    .sort()
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(shapes[k])}`);
  writeFileSync(OUT, `{\n${lines.join(',\n')}\n}\n`);
  const count = results.reduce((n, r) => n + r.boxes.length, 0);
  console.log(
    `${results.length} modeli, ${count} pudełek, średnio ${(count / results.length).toFixed(1)}.`,
  );
  const show = (title, key) => {
    const list = results
      .filter((r) => r[key] > 0.08)
      .sort((a, b) => b[key] - a[key]);
    console.log(
      `${title} > 8%: ${list.length}` +
        list
          .slice(0, 40)
          .map(
            (r) =>
              ` ${r.model} ${(r[key] * 100).toFixed(0)}% (${r.boxes.length})`,
          )
          .join(','),
    );
  };
  show('Zablokowane obok modelu', 'blocked');
  show('Przestrzały przez model', 'leaked');
}
