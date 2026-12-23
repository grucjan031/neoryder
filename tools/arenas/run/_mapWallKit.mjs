// Zabudowa gołych ścian gotowymi modułami: szuka wolnych odcinków tam, gdzie za modułem jest pełna ściana,
// a przed nim nie ma mebli, plansz, szyldów, wyłączników ani otworów. Wywołuj po całym umeblowaniu.
import { readFileSync } from 'node:fs';
import { vec } from './_runKit.mjs';

/** Mural, plakat lub ekran na ścianie z katalogu `posters` (albo innego `folder`). */
export function wallArt(k, texture, x, y, z, w, h, yaw, folder = 'posters') {
  k.decals.push({
    texture,
    textureFolder: folder,
    surface: 'wall',
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const MODELS = {
  ...read('../../../src/world/decorBounds.json'),
  ...read('../../../src/data/render/mapModelBounds.json'),
};
const Q = Math.PI / 2;
const YAW = { n: 0, s: Math.PI, w: Q, e: -Q };

const aabb = (p, size, yaw = 0) => {
  const c = Math.abs(Math.cos(yaw)),
    s = Math.abs(Math.sin(yaw));
  const hx = (size.x * c + size.z * s) / 2,
    hz = (size.x * s + size.z * c) / 2;
  return {
    x0: p.x - hx,
    x1: p.x + hx,
    z0: p.z - hz,
    z1: p.z + hz,
    y0: p.y - size.y / 2,
    y1: p.y + size.y / 2,
  };
};
const cross = (a, b, m = 0) =>
  a.x0 < b.x1 + m &&
  a.x1 > b.x0 - m &&
  a.z0 < b.z1 + m &&
  a.z1 > b.z0 - m &&
  a.y0 < b.y1 &&
  a.y1 > b.y0;

/** Przeszkody pokoju w chwili wywołania (bryły, dekoracje, plansze, szyldy, mechanizmy). */
export function obstacles(k) {
  const room = k.arena.toRoom();
  const blocks = room.blocks.map((b) => ({
    ...aabb(b.position, b.size, b.rotation?.y ?? 0),
    solid:
      b.visible !== false && !b.rotation && !/glass/.test(b.material ?? ''),
    ceiling: b.ceiling,
  }));
  const things = [];
  for (const d of [...(room.decor ?? []), ...(k.decor ?? [])]) {
    const m = MODELS[d.model];
    if (!m) continue;
    const s = d.scale ?? 1,
      yaw = d.yaw ?? 0;
    const cx = ((m.min[0] + m.max[0]) / 2) * s,
      cz = ((m.min[2] + m.max[2]) / 2) * s;
    things.push(
      aabb(
        {
          x: d.position.x + cx * Math.cos(yaw) + cz * Math.sin(yaw),
          y: d.position.y + ((m.min[1] + m.max[1]) / 2) * s,
          z: d.position.z - cx * Math.sin(yaw) + cz * Math.cos(yaw),
        },
        {
          x: (m.max[0] - m.min[0]) * s,
          y: (m.max[1] - m.min[1]) * s,
          z: (m.max[2] - m.min[2]) * s,
        },
        yaw,
      ),
    );
  }
  for (const d of [...k.decals, ...k.signs])
    if (d.surface !== 'floor' && d.size)
      things.push(
        aabb(d.position, { x: d.size.w, y: d.size.h, z: 0.1 }, d.yaw ?? 0),
      );
  for (const m of room.mechanisms ?? [])
    for (const t of m.triggers)
      things.push(aabb(t.position, { x: 0.8, y: 0.9, z: 0.8 }));
  for (const p of [
    ...(room.hideSpots ?? []),
    ...k.hideSpots,
    ...(room.spawnPoints ?? []).map((s) => s.position ?? s),
    ...k.hazards.flatMap((h) => h.position ?? [h.from, h.to]),
    ...k.civilians.map((c) => c.position),
  ])
    things.push(
      aabb({ x: p.x, y: p.y + 1, z: p.z }, { x: 0.7, y: 1.8, z: 0.7 }),
    );
  // Szyb windy razem z miejscem przed drzwiami.
  for (const e of room.elevators ?? [])
    for (const stop of e.stops)
      things.push({
        x0: e.x - e.width / 2 - 1,
        x1: e.x + e.width / 2 + 1,
        z0: e.z - e.depth / 2 - 1,
        z1: e.z + e.depth / 2 + 1,
        y0: stop.y,
        y1: stop.y + 3,
      });
  return { blocks, things };
}

/**
 * `room`: `{ r: [x0,x1,z0,z1], y?, inset }`; `inset` to odległość lica ściany od krawędzi rzutu
 * (liczba albo `{n,s,w,e}`), `modules`: nazwy modeli z tyłem w z = 0; `reach`: jak głęboko za modułem
 * szukać pełnej ściany (więcej, gdy przed licem są lamperie i pilastry); `accept(obrys)`: dodatkowy warunek mapy. Zwraca liczbę modułów.
 */
export function dressWalls(
  k,
  room,
  modules,
  {
    width = 3,
    height = 3.6,
    depth = 0.4,
    pitch = width,
    skip = '',
    seen = obstacles(k),
    start = 0,
    limit = 99,
    clearance = 0.12,
    reach = 0.08,
    accept = () => true,
  } = {},
) {
  const [x0, x1, z0, z1] = room.r,
    y = room.y ?? 0;
  let n = start,
    placed = 0;
  for (const side of ['n', 'e', 's', 'w']) {
    if (skip.includes(side)) continue;
    const inset =
      typeof room.inset === 'object' ? room.inset[side] : room.inset;
    const alongX = side === 'n' || side === 's';
    const [a, b] = alongX ? [x0, x1] : [z0, z1];
    const face = { n: z0, s: z1, w: x0, e: x1 }[side],
      sign = side === 'n' || side === 'w' ? 1 : -1;
    const rect = (u0, u1, d0, d1, lo, hi) => {
      const p = face + sign * (inset + d0),
        q = face + sign * (inset + d1);
      const lo2 = Math.min(p, q),
        hi2 = Math.max(p, q);
      return alongX
        ? { x0: u0, x1: u1, z0: lo2, z1: hi2, y0: lo, y1: hi }
        : { x0: lo2, x1: hi2, z0: u0, z1: u1, y0: lo, y1: hi };
    };
    // Zapas 0,55 m po bokach trzyma moduły z dala od ościeży.
    const backed = (c) => {
      for (let u = c - width / 2 - 0.55; u <= c + width / 2 + 0.6; u += 0.23)
        for (const h of [0.3, 1.2, 2.2, height - 0.15]) {
          const probe = rect(
            u - 0.02,
            u + 0.02,
            -reach,
            -0.03,
            y + h,
            y + h + 0.02,
          );
          if (!seen.blocks.some((o) => o.solid && cross(probe, o)))
            return false;
        }
      return true;
    };
    const open = (c) => {
      const zone = rect(
        c - width / 2,
        c + width / 2,
        0.03,
        depth + clearance,
        y + 0.12,
        y + height,
      );
      return ![...seen.blocks, ...seen.things].some((o) => cross(zone, o));
    };
    for (let c = a + inset + width / 2 + 0.05; c <= b - inset - width / 2;) {
      if (placed >= limit) return placed;
      if (
        !open(c) ||
        !backed(c) ||
        !accept(rect(c - width / 2, c + width / 2, 0, depth, y, y + height))
      ) {
        c += 0.25;
        continue;
      }
      const model = modules[n++ % modules.length];
      const m = MODELS[model];
      if (!m) throw new Error(`Brak obwiedni modułu ${model}.`);
      const at = face + sign * (inset + 0.005);
      const [x, z] = alongX ? [c, at] : [at, c];
      k.deco(model, x, y, z, YAW[side]);
      const thick = m.max[2];
      if (thick > 0.2) {
        const mid = at + (sign * thick) / 2;
        const w = m.max[0] - m.min[0] - 0.04,
          h = m.max[1] - Math.max(0, m.min[1]);
        k.arena.block({
          position: vec(alongX ? c : mid, y + h / 2, alongX ? mid : c),
          size: vec(alongX ? w : thick, h, alongX ? thick : w),
          material: 'metal',
          visible: false,
          walkable: false,
        });
      }
      seen.things.push(
        rect(c - width / 2, c + width / 2, 0, depth, y, y + height),
      );
      placed++;
      c += pitch;
    }
  }
  return placed;
}
