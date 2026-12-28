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

/**
 * Zajęte komórki podłogi (rzut trójkątów z pasa `from`..`to` nad podłogą), po obrocie o `yaw`.
 * `top` to najwyższy punkt modelu w tym pasie.
 */
function cells(model, scale, from = 0.12, to = REACH, yaw = 0) {
  const tri = glbTriangles(model);
  const used = new Set();
  const step = CELL / scale;
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  let top = 0;
  for (let t = 0; t < tri.length; t += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.slice(t, t + 9);
    if (Math.min(ay, by, cy) * scale > to) continue;
    if (Math.max(ay, by, cy) * scale < from) continue;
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
        if (y * scale > to || y * scale < from) continue;
        const x = ax + (bx - ax) * u + (cx - ax) * v;
        const z = az + (bz - az) * u + (cz - az) * v;
        top = Math.max(top, y * scale);
        used.add(
          `${Math.floor((x * cos + z * sin) / step)},${Math.floor((z * cos - x * sin) / step)}`,
        );
      }
  }
  return {
    top,
    list: [...used].map((key) => key.split(',').map(Number)),
  };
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

/**
 * Najlepsze cięcie w poprzek jednej z osi: tyle podłogi oddają dwa ciasne prostokąty.
 * `ahead` liczy też następne cięcie: bryła w kształcie U nie oddaje nic po pierwszym.
 */
function cut(list, ahead = false) {
  const box = hull(list);
  let best = { saved: 0 };
  for (const axis of [0, 1])
    for (let at = box[axis * 2] + 2; at <= box[axis * 2 + 1] - 2; at++) {
      const a = list.filter((c) => c[axis] < at);
      const b = list.filter((c) => c[axis] >= at);
      if (!a.length || !b.length) continue;
      const saved =
        area(box) -
        area(hull(a)) -
        area(hull(b)) +
        (ahead ? Math.max(cut(a).saved, cut(b).saved) : 0);
      if (saved > best.saved + 1e-6) best = { saved, a, b };
    }
  return best;
}

function split(list, most, least, ahead) {
  let parts = [list];
  while (parts[0].length && parts.length < most) {
    const cuts = parts.map((p) => cut(p, ahead));
    const i = cuts.reduce((m, c, k) => (c.saved > cuts[m].saved ? k : m), 0);
    if (cuts[i].saved < least) break;
    parts = parts.flatMap((p, k) => (k === i ? [cuts[i].a, cuts[i].b] : [p]));
  }
  return parts;
}

/** Pasy wysokości: siedziska, blaty i to, co stoi na blatach (daszek nad głową już nie). */
const LEVELS = [0.55, 1.1, REACH + 0.05];
/** Podest kabiny: niżej gracz po prostu na niego wchodzi. */
const FLOOR_SLAB = 0.2;
/**
 * Bryła mebla piętrami: osobne prostokąty pod siedziskiem, pod blatem i wyżej, już po obrocie o dowolny `yaw`.
 * Zwraca `{ x0, x1, z0, z1, y0, y1 }` względem punktu zaczepienia; `height` to wysokość modelu.
 */
export function layers(model, scale, yaw, height) {
  const key = `${model}|${scale}|${yaw}|warstwy`;
  if (cache.has(key)) return cache.get(key);
  const out = [];
  let floor = 0;
  for (const level of LEVELS) {
    if (height - floor < 0.05) break;
    const last = level === LEVELS.at(-1);
    const { list, top } = cells(
      model,
      scale,
      Math.max(FLOOR_SLAB, floor + 0.03),
      level,
      yaw,
    );
    if (list.length)
      for (const part of split(list, 4, 0.12, true)) {
        const [x0, x1, z0, z1] = hull(part).map((v) => v * CELL);
        const y1 = last ? Math.min(height, 2.6) : top;
        if (y1 - floor > 0.03) out.push({ x0, x1, z0, z1, y0: floor, y1 });
      }
    floor = level;
  }
  cache.set(key, out);
  return out;
}

/**
 * Prostokąty [x0, x1, z0, z1] w metrach, w układzie modelu po przeskalowaniu.
 * `full` to powierzchnia całego obrysu; `null`, gdy zwykłe pudełko wystarcza.
 */
export function footprint(model, scale, full) {
  const key = `${model}|${scale}`;
  if (cache.has(key)) return cache.get(key);
  const parts = split(cells(model, scale).list, MAX_PARTS, MIN_SAVED);
  const result =
    parts[0].length &&
    (parts.length > 1 || full - area(hull(parts[0])) > MIN_SAVED)
      ? parts.map((p) => hull(p).map((v) => v * CELL))
      : null;
  cache.set(key, result);
  return result;
}
