// Porządek na ścianach pustostanu po losowym rozrzuceniu gratów, graffiti i zacieków.
import { readFileSync } from 'node:fs';

const bounds = JSON.parse(
  readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'),
);
const STAIN = /^(leak_streak|met_rust_drips|ab_soot_scorch)$/;
const PAINT = /^pst_(graffiti|poster)/;
/** Meble dalej od ściany niż tyle nie zasłaniają malunku na stałe. */
const NEAR_M = 1;
const MAX_COVERED = 0.35;

/** Pudło świata modelu z obwiedni (dowolny obrót). */
function box(d) {
  const { min, max } = bounds[d.model];
  const s = d.scale ?? 1,
    cos = Math.cos(d.yaw ?? 0),
    sin = Math.sin(d.yaw ?? 0);
  const xs = [],
    zs = [];
  for (const x of [min[0], max[0]])
    for (const z of [min[2], max[2]]) {
      xs.push(d.position.x + (x * cos + z * sin) * s);
      zs.push(d.position.z + (z * cos - x * sin) * s);
    }
  return {
    x: [Math.min(...xs), Math.max(...xs)],
    y: [d.position.y + min[1] * s, d.position.y + max[1] * s],
    z: [Math.min(...zs), Math.max(...zs)],
  };
}

/** Wywołać przed `k.finish`, gdy stoją już wszystkie meble. */
export function tidyWallDecals(k) {
  const { decals } = k;
  let blocks, decor;
  k.arena.mapGeometry((b, d) => {
    [blocks, decor] = [b, d];
    return { blocks: b, decor: d };
  });
  const wall = decals.filter((d) => d.surface === 'wall');
  const flat = (d) => (Math.abs(Math.sin(d.yaw)) > 0.5 ? ['x', 'z'] : ['z', 'x']);
  const sign = (d, n) => Math.sign(n === 'x' ? Math.sin(d.yaw) : Math.cos(d.yaw));
  const span = (d, a) => [d.position[a] - d.size.w / 2, d.position[a] + d.size.w / 2];
  // Naklejki schowane pod tapetą albo leżące dokładnie w jej licu (migotanie) wychodzą przed nią.
  for (const [i, d] of wall.entries()) {
    const [n, a] = flat(d);
    for (const b of blocks) {
      if (b.material !== 'pst_wallpaper' || b.size[n] > 0.1) continue;
      if (Math.abs(b.position[n] - d.position[n]) > 0.03) continue;
      if (Math.abs(b.position.y - d.position.y) > b.size.y / 2) continue;
      if (Math.abs(b.position[a] - d.position[a]) > (b.size[a] + d.size.w) / 2) continue;
      d.position[n] = b.position[n] + sign(d, n) * (b.size[n] / 2 + 0.004 + (i % 8) * 0.0005);
      break;
    }
  }
  const overlap = (d, e) => {
    const [n, a] = flat(d);
    if (flat(e)[0] !== n || sign(d, n) !== sign(e, n)) return 0;
    if (Math.abs(d.position[n] - e.position[n]) > 0.15) return 0;
    const w = Math.min(span(d, a)[1], span(e, a)[1]) - Math.max(span(d, a)[0], span(e, a)[0]);
    const h =
      (d.size.h + e.size.h) / 2 - Math.abs(d.position.y - e.position.y);
    return w > 0 && h > 0 ? Math.min(w, d.size.w) * Math.min(h, d.size.h) : 0;
  };
  const boxes = decor.filter((d) => bounds[d.model]).map(box);
  /** Część malunku stale zasłonięta meblem dosuniętym do ściany. */
  const covered = (d) => {
    const [n, a] = flat(d);
    const s = sign(d, n);
    let hit = 0;
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++) {
        const u = d.position[a] + ((i + 0.5) / 10 - 0.5) * d.size.w;
        const v = d.position.y + ((j + 0.5) / 10 - 0.5) * d.size.h;
        if (
          boxes.some((b) => {
            const near = s > 0 ? b[n][0] - d.position[n] : d.position[n] - b[n][1];
            const far = s > 0 ? b[n][1] - d.position[n] : d.position[n] - b[n][0];
            return (
              far > 0.05 && near < NEAR_M && u > b[a][0] && u < b[a][1] && v > b.y[0] && v < b.y[1]
            );
          })
        )
          hit++;
      }
    return hit / 100;
  };
  const drop = new Set(wall.filter((d) => PAINT.test(d.texture) && covered(d) > MAX_COVERED));
  // Zaciek przecinający malunek wyglądał jak zepsuta naklejka: ustępuje malunkowi.
  const paint = wall.filter((d) => !STAIN.test(d.texture) && !drop.has(d));
  for (const d of wall)
    if (STAIN.test(d.texture) && paint.some((p) => overlap(d, p) > 0.02 * d.size.w * d.size.h))
      drop.add(d);
  decals.splice(0, decals.length, ...decals.filter((d) => !drop.has(d)));
}
