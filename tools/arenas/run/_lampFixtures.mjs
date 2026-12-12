// Oprawy dla świateł, które oświetlają strop lub ścianę „znikąd” (mapAudit: lampWithoutFixture).
// Światło bez modelu w promieniu FIXTURE_M dostaje lampę sufitową pod najbliższym stropem,
// a samo schodzi tuż pod nią. Światła bez stropu w zasięgu zostają bez zmian.
import { readFileSync } from 'node:fs';

const FIXTURE_M = 0.6;
const MAX_CEILING_GAP_M = 3.2;
const LIGHT_BELOW_FIXTURE_M = 0.15;
const bounds = JSON.parse(
  readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'),
);

function solids(room) {
  const out = room.blocks.map((b) => ({
    x: b.position.x, z: b.position.z, yaw: b.rotation?.y ?? 0,
    min: [-b.size.x / 2, b.position.y - b.size.y / 2, -b.size.z / 2],
    max: [b.size.x / 2, b.position.y + b.size.y / 2, b.size.z / 2],
    block: b.visible !== false,
  }));
  for (const d of room.decor ?? []) {
    const box = bounds[d.model];
    if (!box) continue;
    const k = d.scale ?? 1;
    out.push({
      x: d.position.x, z: d.position.z, yaw: d.yaw ?? 0,
      min: [box.min[0] * k, d.position.y + box.min[1] * k, box.min[2] * k],
      max: [box.max[0] * k, d.position.y + box.max[1] * k, box.max[2] * k],
      block: false,
    });
  }
  return out;
}

function local(s, p) {
  const dx = p.x - s.x, dz = p.z - s.z;
  return [dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), p.y, dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)];
}

function gap(s, p) {
  const l = local(s, p);
  let d2 = 0;
  for (let i = 0; i < 3; i++) {
    const e = Math.max(s.min[i] - l[i], 0, l[i] - s.max[i]);
    d2 += e * e;
  }
  return Math.sqrt(d2);
}

/** Najniższy spód widocznego bloku nad punktem, którego obrys XZ zawiera punkt i całą oprawę. */
function ceilingAbove(all, p, half) {
  let best = Infinity;
  for (const s of all) {
    if (!s.block || s.min[1] <= p.y) continue;
    const ok = [[0, 0], [half[0], half[1]], [-half[0], half[1]], [half[0], -half[1]], [-half[0], -half[1]]].every(([ox, oz]) => {
      const l = local(s, { x: p.x + ox, y: p.y, z: p.z + oz });
      return l[0] >= s.min[0] && l[0] <= s.max[0] && l[2] >= s.min[2] && l[2] <= s.max[2];
    });
    if (ok) best = Math.min(best, s.min[1]);
  }
  return best;
}

/** `model`: lampa sufitowa z mapModelBounds (pivot na spodzie). Zwraca liczbę dodanych opraw. */
export function fixtureFloatingLights(arena, { model, yaw = 0, dryRun = false }) {
  const box = bounds[model];
  if (!box) throw new Error(`Brak obwiedni modelu ${model}`);
  const height = box.max[1] - box.min[1];
  const half = [box.max[0], box.max[2]];
  const room = arena.toRoom();
  const all = solids(room);
  const added = [];
  arena.mapLights((lights) =>
    lights.map((l) => {
      if (l.model) return l;
      if (all.some((s) => gap(s, l.position) <= FIXTURE_M)) return l;
      const ceil = ceilingAbove(all, l.position, half);
      if (!Number.isFinite(ceil) || ceil - l.position.y > MAX_CEILING_GAP_M) return l;
      const fy = ceil - height;
      added.push({ x: l.position.x, y: fy, z: l.position.z });
      return { ...l, position: { ...l.position, y: +(fy - LIGHT_BELOW_FIXTURE_M).toFixed(3) } };
    }),
  );
  if (!dryRun)
    for (const p of added) arena.decor(model, { x: p.x, y: +p.y.toFixed(3), z: p.z }, yaw);
  return added.length;
}
