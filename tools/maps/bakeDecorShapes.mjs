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
/** Pudełko dalej niż tyle od siatki widać już jako kulę zatrzymaną w powietrzu. */
const GAP_M = 0.2;
/** Od takiego udziału promieni model (skosy, łuki) dostaje własną siatkę zamiast pudełek. */
const GAP_SHARE = 0.02;
/**
 * Zaokrąglenie wierzchołków dokładnej siatki (jednostki zapisu) i limit trójkątów, przy którym
 * wystarcza. Od 3 do 10 cm dla rekwizytów; 15–25 cm tylko dla wielkich skorup (kopuła, jaskinia).
 */
const EXACT_GRIDS = [
  [6, 1200],
  [10, 1200],
  [15, 1200],
  [20, 2500],
  [30, 4000],
  [50, Infinity],
];
/** Modele z drobną rzeźbą, której siatka 15 cm już nie oddaje: gęstsze zaokrąglenie mimo liczby trójkątów. */
const FINE_GRIDS = {
  run30_fountain: 15,
  run31_core: 5,
  run31_kerb: 4,
  run31_roof: 8,
  run31_basin: 15,
  run31_ring_a: 10,
  run31_ring_b: 10,
  run31_ring_c: 10,
  run31_ring_d: 10,
  run33_ramp: 3,
  run33_dome: 15,
  run33_crane: 8,
  run33_nest: 10,
  run33_glass: 8,
  run33_basia: 8,
  run33_skydome: 15,
  run33_glasshouse: 10,
  run33_tram: 10,
  run33_truck: 10,
  run33_book: 8,
  run33_head: 8,
};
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
  let far02 = 0;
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
    if (baked && baked.timeOfImpact < (real?.timeOfImpact ?? far * 2) - GAP_M) {
      const at = ray.pointAt(baked.timeOfImpact);
      const near = mesh.projectPoint(at, false)?.point;
      if (
        near &&
        Math.hypot(near.x - at.x, near.y - at.y, near.z - at.z) > GAP_M
      )
        far02++;
    }
  }
  shape.free();
  return { blocked: blocked / RAYS, leaked: leaked / RAYS, gap: far02 / RAYS };
}

/** Siatka modelu ze scalonymi wierzchołkami: `v` w jednostkach zapisu, `f` po trzy indeksy. */
function exactMesh(tri, model) {
  if (FINE_GRIDS[model]) return weldedMesh(tri, FINE_GRIDS[model]);
  let mesh;
  for (const [grid, limit] of EXACT_GRIDS) {
    mesh = weldedMesh(tri, grid);
    if (mesh.f.length / 3 <= limit) break;
  }
  return mesh;
}
function weldedMesh(tri, grid) {
  const index = new Map();
  const v = [];
  const f = [];
  const known = new Set();
  for (let t = 0; t < tri.length; t += 9) {
    const face = [0, 3, 6].map((o) => {
      const p = [0, 1, 2].map(
        (k) => Math.round(tri[t + o + k] / UNIT_M / grid) * grid,
      );
      const key = p.join();
      if (!index.has(key)) {
        index.set(key, v.length / 3);
        v.push(...p);
      }
      return index.get(key);
    });
    const key = [...face].sort((a, b) => a - b).join();
    if (new Set(face).size < 3 || known.has(key)) continue;
    known.add(key);
    f.push(...face);
  }
  return { v, f };
}

/** Modele pokoi i misji. Reszta (Kryjówka, nieużywane) dostaje tylko zgrubne pudełka, żeby plik był mały. */
const combat = new Set(
  ['src/data/rooms', 'src/data/levels'].flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => {
        const map = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
        return [
          ...(map.decor ?? []),
          ...(map.blocks ?? []),
          ...(map.setPieces ?? []),
        ].flatMap((item) => item.model ?? Object.values(item.models ?? {}));
      }),
  ),
);
const COARSE_BUDGETS = [12, 24];
/** Modele Kryjówki, przy których zgrubne pudełka zatrzymywały kule nawet metr od łuku albo stopni. */
const hubPrecise = new Set([
  'dol_armor',
  'dol_mapwall',
  'dol_press',
  'dol_relief',
  'dol_stairs',
  'dol_tent_a',
  'dol_tent_b',
  'dol_vault',
]);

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
  const precise = combat.has(model) || hubPrecise.has(model);
  const budgets = precise ? BUDGETS : COARSE_BUDGETS;
  let best;
  // Kraty, siatki i skosy dostają drugie podejście z drobniejszą siatką wokseli.
  for (const fine of precise ? [false, true] : [false]) {
    if (best && best.blocked <= FALSE_HITS) break;
    for (const [i, boxes] of decorBoxes(tri, budgets, fine).entries()) {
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
      if (e.blocked <= FALSE_HITS || boxes.length < budgets[i] * 0.8) break;
    }
  }
  mesh.free();
  if (precise && (best.gap >= GAP_SHARE || FINE_GRIDS[model]))
    return {
      model,
      exact: true,
      blocked: 0,
      leaked: 0,
      boxes: exactMesh(tri, model),
    };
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
  const exact = results.filter((r) => r.exact);
  console.log(
    `Dokładne siatki: ${exact.length}, ${exact.reduce((n, r) => n + r.boxes.f.length / 3, 0)} trójkątów.`,
  );
  const count = results.reduce((n, r) => n + (r.boxes.length ?? 0), 0);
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
