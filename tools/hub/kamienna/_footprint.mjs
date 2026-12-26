// Obrys modelu przy podłodze jako kilka prostokątów: jedno pudełko wokół mebla w kształcie L
// zostawiałoby przy jego narożniku niewidzialną ścianę, na której gracz się zatrzymuje.
import { glbTriangles } from '../../maps/glbTriangles.mjs';

const CELL = 0.1;
/** Wyżej kapsuła gracza już nie sięga. */
const REACH = 1.9;
const MAX_PARTS = 4;
/** Podział ma sens dopiero od tylu metrów kwadratowych odzyskanej podłogi. */
const MIN_SAVED = 0.22;
const cache = new Map();

/** Zajęte komórki podłogi w układzie modelu (rzut trójkątów poniżej zasięgu kapsuły). */
function cells(model, scale) {
  const tri = glbTriangles(model);
  const used = new Set();
  const step = CELL / scale;
  for (let t = 0; t < tri.length; t += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.slice(t, t + 9);
    if (Math.min(ay, by, cy) * scale > REACH) continue;
    if (Math.max(ay, by, cy) * scale < 0.12) continue;
    const longest = Math.max(
      Math.hypot(bx - ax, by - ay, bz - az),
      Math.hypot(cx - ax, cy - ay, cz - az),
      Math.hypot(cx - bx, cy - by, cz - bz),
    );
    const n = Math.max(1, Math.ceil(longest / (step * 0.5)));
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const [u, v] = [i / n, j / n];
        const y = ay + (by - ay) * u + (cy - ay) * v;
        if (y * scale > REACH || y * scale < 0.12) continue;
        const x = ax + (bx - ax) * u + (cx - ax) * v;
        const z = az + (bz - az) * u + (cz - az) * v;
        used.add(`${Math.floor(x / step)},${Math.floor(z / step)}`);
      }
  }
  return [...used].map((key) => key.split(',').map(Number));
}

const hull = (list) =>
  list.reduce(
    (b, [x, z]) => [
      Math.min(b[0], x),
      Math.max(b[1], x + 1),
      Math.min(b[2], z),
      Math.max(b[3], z + 1),
    ],
    [Infinity, -Infinity, Infinity, -Infinity],
  );
const area = (b) => (b[1] - b[0]) * (b[3] - b[2]) * CELL * CELL;

/** Najlepsze cięcie w poprzek jednej z osi: tyle podłogi oddają dwa ciasne prostokąty. */
function cut(list) {
  const box = hull(list);
  let best = { saved: 0 };
  for (const axis of [0, 1])
    for (let at = box[axis * 2] + 2; at <= box[axis * 2 + 1] - 2; at++) {
      const a = list.filter((c) => c[axis] < at);
      const b = list.filter((c) => c[axis] >= at);
      if (!a.length || !b.length) continue;
      const saved = area(box) - area(hull(a)) - area(hull(b));
      if (saved > best.saved + 1e-6) best = { saved, a, b };
    }
  return best;
}

/**
 * Prostokąty [x0, x1, z0, z1] w metrach, w układzie modelu po przeskalowaniu.
 * `full` to powierzchnia całego obrysu; `null`, gdy zwykłe pudełko wystarcza.
 */
export function footprint(model, scale, full) {
  const key = `${model}|${scale}`;
  if (cache.has(key)) return cache.get(key);
  let parts = [cells(model, scale)];
  while (parts[0].length && parts.length < MAX_PARTS) {
    const cuts = parts.map(cut);
    const i = cuts.reduce((m, c, k) => (c.saved > cuts[m].saved ? k : m), 0);
    if (cuts[i].saved < MIN_SAVED) break;
    parts = parts.flatMap((p, k) => (k === i ? [cuts[i].a, cuts[i].b] : [p]));
  }
  const result =
    parts[0].length &&
    (parts.length > 1 || full - area(hull(parts[0])) > MIN_SAVED)
      ? parts.map((p) => hull(p).map((v) => v * CELL))
      : null;
  cache.set(key, result);
  return result;
}
