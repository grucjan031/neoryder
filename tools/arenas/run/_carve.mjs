// Przebicie otworu w gotowej geometrii: bloki osiowe przecinające objętość dzielone są na części
// poza nią (lewo/prawo/góra/przód/tył), modele w otworze usuwane. Podłogi (góra ≤ min.y + 0,02) zostają.
import { readFileSync } from 'node:fs';

const bounds = JSON.parse(
  readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'),
);
const EPS = 0.005;

function overlaps(a0, a1, b0, b1) {
  return a0 < b1 - EPS && a1 > b0 + EPS;
}

/** Części pudełka [lo, hi] poza objętością [min, max] (dzielenie oś po osi). */
function subtract(lo, hi, min, max) {
  const parts = [];
  const cur = { lo: [...lo], hi: [...hi] };
  for (let i = 0; i < 3; i++) {
    if (cur.lo[i] < min[i] - EPS) {
      const p = { lo: [...cur.lo], hi: [...cur.hi] };
      p.hi[i] = min[i];
      parts.push(p);
      cur.lo[i] = min[i];
    }
    if (cur.hi[i] > max[i] + EPS) {
      const p = { lo: [...cur.lo], hi: [...cur.hi] };
      p.lo[i] = max[i];
      parts.push(p);
      cur.hi[i] = max[i];
    }
  }
  return parts;
}

/** `keep`: modele zostające w otworze (np. samo okno, rolety). */
export function carveOpening(arena, { min, max, keep }) {
  arena.mapGeometry((blocks, decor) => {
    const out = [];
    let thinCount = 0;
    for (const b of blocks) {
      const lo = ['x', 'y', 'z'].map((k) => b.position[k] - b.size[k] / 2);
      const hi = ['x', 'y', 'z'].map((k) => b.position[k] + b.size[k] / 2);
      const hit = [0, 1, 2].every((i) => overlaps(lo[i], hi[i], min[i], max[i]));
      if (!hit || hi[1] <= min[1] + 0.02) {
        out.push(b);
        continue;
      }
      if (b.model || (b.rotation && Math.abs(b.rotation.y ?? 0) > 1e-6)) continue;
      // Cienkie okładziny (szkło, listwy, lamperia): bez resztek nad otworem, krótkie resztki znikają,
      // a końce chowają się w ościeżnicy z rozstawem, by lica warstw nie pokrywały się.
      const thin = Math.min(b.size.x, b.size.z) < 0.2;
      const inset = thin ? 0.02 + 0.012 * (thinCount++ % 6) : 0;
      const cutMin = [min[0] - inset, min[1], min[2] - inset];
      const cutMax = [max[0] + inset, thin ? Infinity : max[1], max[2] + inset];
      for (const p of subtract(lo, hi, cutMin, cutMax)) {
        if (thin && Math.max(p.hi[0] - p.lo[0], p.hi[2] - p.lo[2]) < 1) continue;
        const size = [0, 1, 2].map((i) => p.hi[i] - p.lo[i]);
        if (size.some((v) => v < 0.01)) continue;
        out.push({
          ...b,
          position: { x: (p.lo[0] + p.hi[0]) / 2, y: (p.lo[1] + p.hi[1]) / 2, z: (p.lo[2] + p.hi[2]) / 2 },
          size: { x: size[0], y: size[1], z: size[2] },
        });
      }
    }
    const kept = decor.filter((d) => {
      const box = bounds[d.model];
      if (!box || keep?.test(d.model)) return true;
      const k = d.scale ?? 1;
      const r = Math.max(Math.abs(box.min[0]), box.max[0], Math.abs(box.min[2]), box.max[2]) * k;
      return !(
        overlaps(d.position.x - r, d.position.x + r, min[0], max[0]) &&
        overlaps(d.position.y + box.min[1] * k, d.position.y + box.max[1] * k, min[1], max[1]) &&
        overlaps(d.position.z - r, d.position.z + r, min[2], max[2])
      );
    });
    return { blocks: out, decor: kept };
  });
}
