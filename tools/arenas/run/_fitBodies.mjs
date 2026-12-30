// Dopasowuje bryły ciał do siatki modeli. Pudełko bloku (AABB modelu) bywa szersze od siatki
// o 0,5–1 m i zatrzymuje gracza w powietrzu; dekoracje ścienne w ogóle nie mają bryły.
// Kształty: `python tools/arenas/run/bakeBodyShapes.py model…` → `_bodyShapes.json`.
import { readFileSync } from 'node:fs';

const SHAPES = JSON.parse(
  readFileSync(new URL('./_bodyShapes.json', import.meta.url), 'utf8'),
);
/** Rdzeń bloku nie może wystawać z siatki, a blok musi mieć dodatni rozmiar. */
const CORE_MIN = 0.1;

/**
 * Rodziny o stałych proporcjach: blok z takim modelem musi mieć jego wymiary (test roomBlockModelFit),
 * więc zamiast zmniejszać blok, zamieniamy go na dekorację z samymi bryłami ukrytymi.
 */
const FIXED_SIZE = /^(city|mall|bw)_/;

// Modele współdzielone z innymi mapami. Dopasowanie włączamy tylko w sprawdzonych układach.
const OPTIONAL = new Set([
  'bw_stn_queue_post_set',
  'off_office_chair',
  'off_office_planter',
  'res_security_console',
]);

const round = (v) => Math.round(v * 1e4) / 1e4;

/** Największe pudełko o środku w osi modelu, które mieści się w jednej z brył stojących na ziemi. */
function coreOf(shape) {
  let best = { x: CORE_MIN, y: CORE_MIN, z: CORE_MIN },
    volume = 0;
  for (const [x0, y0, z0, x1, y1, z1] of shape) {
    if (y0 > 0.1) continue;
    const x = 2 * Math.min(-x0, x1),
      z = 2 * Math.min(-z0, z1);
    if (x < CORE_MIN || z < CORE_MIN || x * z * y1 <= volume) continue;
    volume = x * z * y1;
    best = { x: round(x), y: round(y1), z: round(z) };
  }
  return best;
}

/** Bryły ukryte modelu o początku (x, y, z) i obrocie `yaw`; pociski zatrzymuje siatka modelu. */
function bodies(shape, x, y, z, yaw, scale = 1) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return shape.map(([x0, y0, z0, x1, y1, z1]) => {
    const lx = (x0 + x1) / 2,
      lz = (z0 + z1) / 2;
    return {
      size: {
        x: round((x1 - x0) * scale),
        y: round((y1 - y0) * scale),
        z: round((z1 - z0) * scale),
      },
      position: {
        x: round(x + (lx * c + lz * s) * scale),
        y: round(y + ((y0 + y1) / 2) * scale),
        z: round(z + (lz * c - lx * s) * scale),
      },
      ...(Math.abs(yaw) > 1e-9 ? { rotation: { x: 0, y: yaw, z: 0 } } : {}),
      material: 'metal',
      visible: false,
      walkable: false,
      bullets: false,
    };
  });
}

/**
 * Bloki z modelem z `_bodyShapes.json` dostają bryły według siatki, a dekoracje z listy `decor` – własne bryły.
 * Wołać tuż przed `k.finish()`, po `snapToWalls`. `skip`: modele, które mają zostać przy pudełku.
 */
export function fitBodies(
  k,
  {
    skip = [],
    only,
    include = [],
    decor = [],
    includeDecor = () => false,
  } = {},
) {
  const added = [];
  k.arena.mapGeometry((all, props) => {
    const own = [];
    const blocks = all.filter((b) => {
      const shape = SHAPES[b.model];
      if (
        !shape ||
        (OPTIONAL.has(b.model) && !include.includes(b.model)) ||
        (only && !only.includes(b.model)) ||
        skip.includes(b.model) ||
        b.rotation?.x ||
        b.rotation?.z
      )
        return true;
      const bottom = b.position.y - b.size.y / 2;
      added.push(
        ...bodies(
          shape,
          b.position.x,
          bottom,
          b.position.z,
          b.rotation?.y ?? 0,
        ).map((body) =>
          // Po wierzchu bloku `walkable` chodzą też wrogowie; wąskie kratownice zostają przeszkodą.
          b.walkable && Math.min(body.size.x, body.size.z) > 1
            ? { ...body, walkable: true }
            : body,
        ),
      );
      if (FIXED_SIZE.test(b.model)) {
        own.push({
          model: b.model,
          position: { ...b.position, y: round(bottom) },
          yaw: b.rotation?.y ?? 0,
        });
        return false;
      }
      const core = coreOf(shape);
      b.size = { ...core };
      b.position = { ...b.position, y: round(bottom + core.y / 2) };
      return true;
    });
    for (const d of [...props, ...(k.decor ?? [])])
      if (decor.includes(d.model) || includeDecor(d)) {
        const shape = SHAPES[d.model];
        if (!shape) throw new Error(`Brak kształtu ciała: ${d.model}`);
        const p = d.position;
        added.push(...bodies(shape, p.x, p.y, p.z, d.yaw ?? 0, d.scale ?? 1));
      }
    return { blocks, decor: [...props, ...own] };
  });
  for (const b of added) k.arena.block(b);
  return added.length;
}
