// Kolizja ciała dla mebli wstawianych jako `decor`: model sam nie zatrzymuje gracza, więc każdy stojący
// mebel z listy dostaje niewidoczny blok dopasowany do siatki. Pociski liczą się z kształtu GLB
// (src/world/bulletBlockers.ts), blok zatrzymuje tylko ciała. Plik z prefiksem `_` nie jest generatorem.
import { readFileSync } from 'node:fs';

const bounds = JSON.parse(
  readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'),
);

/** Bryły w układzie modelu: [x0, x1, y0, y1, z0, z1]; `true` = cała obwiednia. */
const SOLID = {
  dc_bar_stool: true,
  dc_velvet_rope: [[-1.06, 1.06, 0, 1, -0.06, 0.06]],
  vlt_chair: true,
  blk_chair_fallen: true,
  pr_tipped_stool: true,
  pst_rubble_heap: [[-1.05, 1.1, 0, 0.7, -0.95, 0.95]],
  pst_debris_pile: [[-0.75, 0.75, 0, 0.55, -0.55, 0.6]],
  trm_agv: true,
  run24_butler: [[-0.6, 0.55, 0, 0.48, -0.35, 0.5]],
  brk_punch_bag: [[-0.2, 0.2, -3.27, -1.4, -0.2, 0.2]],
  trm_shutter_open: [
    [-2.25, -1.98, 0, 4.2, -0.3, 0.22],
    [1.98, 2.25, 0, 4.2, -0.3, 0.22],
  ],
  bw_stn_scanner_arch: [
    [-0.7, -0.5, 0, 2.5, -0.5, 0.5],
    [0.5, 0.7, 0, 2.5, -0.5, 0.5],
  ],
  dc_bottle_shelf: true,
  res_investigation_board_iskra: true,
  bio_lamp_amber: true,
  bio_lamp_green: true,
  cave_work_lamp_single: [[-0.3, 0.3, 0, 2.1, -0.3, 0.3]],
  res_garage_tool_wall: true,
  blk_walker: true,
  res_cctv_monitor_wall: true,
  lab_corkboard_evidence: true,
  off_whiteboard_wall: true,
  run32_wall_dirty_pipes: [[-1.5, 1.5, 0, 3.5, 0, 0.42]],
  run32_wall_dirty_vent: [[-1.5, 1.5, 0, 3.5, 0, 0.42]],
};

/** Udział rzutu bryły (4×4 punkty na 0,3 m nad spodem) leżący już w bryłach mapy. */
function covered(blocks, c, half, yaw, y) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  let hits = 0;
  for (const u of [-0.75, -0.25, 0.25, 0.75])
    for (const v of [-0.75, -0.25, 0.25, 0.75]) {
      const lx = u * half.x, lz = v * half.z;
      const px = c.x + lx * cos + lz * sin, pz = c.z - lx * sin + lz * cos;
      if (
        blocks.some((b) => {
          const a = b.rotation?.y ?? 0;
          const dx = px - b.position.x, dz = pz - b.position.z;
          return (
            Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= b.size.x / 2 + 0.02 &&
            Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) <= b.size.z / 2 + 0.02 &&
            Math.abs(y - b.position.y) <= b.size.y / 2
          );
        })
      )
        hits++;
    }
  return hits / 16;
}

/**
 * Dodaje brakujące bloki ciała. `extra`: wpisy jak w SOLID dla modeli tej mapy (`false` wyłącza wpis),
 * `skip(decor)`: pojedyncze sztuki bez kolizji (np. poza zasięgiem gracza).
 */
export function bodyBlocks(arena, extra = {}, skip = () => false) {
  const table = { ...SOLID, ...extra };
  const added = [];
  arena.mapGeometry((blocks, decor) => {
    for (const d of decor) {
      const spec = table[d.model];
      if (!spec || skip(d)) continue;
      const m = bounds[d.model];
      const s = d.scale ?? 1, yaw = d.yaw ?? 0;
      const parts = spec === true ? [[m.min[0], m.max[0], m.min[1], m.max[1], m.min[2], m.max[2]]] : spec;
      const own = [];
      for (const [x0, x1, y0, y1, z0, z1] of parts) {
        const lx = ((x0 + x1) / 2) * s, lz = ((z0 + z1) / 2) * s;
        const size = { x: (x1 - x0) * s, y: (y1 - y0) * s, z: (z1 - z0) * s };
        const position = {
          x: d.position.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
          y: d.position.y + ((y0 + y1) / 2) * s,
          z: d.position.z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
        };
        const half = { x: size.x / 2, z: size.z / 2 };
        if (covered(blocks, position, half, yaw, position.y - size.y / 2 + 0.3) > 0.6) continue;
        const turns = yaw / (Math.PI / 2);
        const square = Math.abs(turns - Math.round(turns)) < 1e-3;
        const odd = square && Math.abs(Math.round(turns)) % 2 === 1;
        own.push({
          position,
          size: odd ? { x: size.z, y: size.y, z: size.x } : size,
          ...(square ? {} : { rotation: { x: 0, y: yaw, z: 0 } }),
          material: 'metal',
          visible: false,
          walkable: false,
        });
      }
      added.push(...own);
    }
    return { blocks: [...blocks, ...added], decor };
  });
  return arena;
}
