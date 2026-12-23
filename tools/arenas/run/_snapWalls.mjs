// Dosuwa meble przyścienne tyłem do ściany. Szafy, regały i lady stawiane „na oko”
// zostawiały za plecami 0,2–0,7 m szpary, które wyglądały jak meble na środku pokoju.
import { readFileSync } from 'node:fs';

const BOUNDS = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);

/** Meble, których plecy (lokalne −Z) mają dotykać ściany. */
const WALL_FURNITURE = new Set([
  'ab_candle_shrine',
  'bw_lab_analyzer_bench',
  'bw_sample_fridge',
  'bw_stn_lost_found_shelf',
  'bw_targ_drawer_wall',
  'bw_targ_shrine',
  'bw_waiting_seats',
  'city_vending',
  'fus_junction_box',
  'fus_quantum_server_rack',
  'lab_chem_fume_hood',
  'lab_classified_cabinet',
  'lab_cryo_server_rack',
  'lab_hazmat_suit_rack',
  'lab_locker_bank',
  'lab_prototype_weapon_rack',
  'mall_electronics_shelf',
  'off_coffee_machine',
  'off_filing_cabinet',
  'off_lounge_sofa',
  'off_office_printer',
  'off_office_server_rack',
  'res_bookshelf_wall',
  'res_cctv_monitor_wall',
  'res_coat_closet',
  'res_decor_shelf',
  'res_dining_credenza',
  'res_kitchen_cabinet_bank',
  'res_tactical_gun_cabinet',
  'res_trophy_case_tall',
  'res_wine_rack_wall',
  'wh_server_rack',
  'wh_workbench_weapons',
]);

/** Większa szpara to celowe ustawienie, mniejsza nie razi. */
const GAP = { min: 0.04, max: 0.8, left: 0.01 };
const STRETCHED = new Set(['wall_segment', 'pillar', 'cover_low']);

/** AABB modelu o początku (x, y, z) po obrocie wokół Y. */
function modelBox(model, x, y, z, yaw, scale = 1) {
  const m = BOUNDS[model];
  if (!m) return null;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const box = {
    min: [Infinity, y + m.min[1] * scale, Infinity],
    max: [-Infinity, y + m.max[1] * scale, -Infinity],
  };
  for (const lx of [m.min[0] * scale, m.max[0] * scale])
    for (const lz of [m.min[2] * scale, m.max[2] * scale]) {
      const wx = x + lx * c + lz * s,
        wz = z + lz * c - lx * s;
      box.min[0] = Math.min(box.min[0], wx);
      box.max[0] = Math.max(box.max[0], wx);
      box.min[2] = Math.min(box.min[2], wz);
      box.max[2] = Math.max(box.max[2], wz);
    }
  return box;
}

/** AABB prostopadłościanu z obrotem Eulera XYZ. */
function solidBox({ position: p, size, rotation: r = { x: 0, y: 0, z: 0 } }) {
  const [a, b] = [Math.cos(r.x), Math.sin(r.x)];
  const [c, d] = [Math.cos(r.y), Math.sin(r.y)];
  const [e, f] = [Math.cos(r.z), Math.sin(r.z)];
  const rows = [
    [c * e, -c * f, d],
    [a * f + b * e * d, a * e - b * f * d, -b * c],
    [b * f - a * e * d, b * e + a * f * d, a * c],
  ];
  const half = [size.x / 2, size.y / 2, size.z / 2];
  const at = [p.x, p.y, p.z];
  const ext = rows.map((row) =>
    row.reduce((sum, v, i) => sum + Math.abs(v) * half[i], 0),
  );
  return {
    min: at.map((v, i) => v - ext[i]),
    max: at.map((v, i) => v + ext[i]),
  };
}

const overlap = (a, b, slack = 0.01) =>
  [0, 1, 2].every(
    (i) => a.min[i] < b.max[i] - slack && a.max[i] > b.min[i] + slack,
  );

/**
 * Wołać przed `k.finish()`. Przesuwa mebel, jego bryły kolizji i rzeczy, które na nim stoją.
 * `skip`: modele zostawione na tej mapie. `SNAP_LOG=1` wypisuje przesunięcia.
 */
export function snapToWalls(k, { skip = [], keep = [] } = {}) {
  const log = process.env.SNAP_LOG ? console.log : () => {};
  k.arena.mapGeometry((blocks, decor) => {
    const entries = [];
    for (const [i, b] of blocks.entries()) {
      const fitted = b.model && !STRETCHED.has(b.model);
      const box = fitted
        ? modelBox(
            b.model,
            b.position.x,
            b.position.y - b.size.y / 2,
            b.position.z,
            b.rotation?.y ?? 0,
          )
        : solidBox(b);
      if (box) entries.push({ item: b, box, fitted, name: `blocks[${i}]` });
    }
    for (const [i, d] of decor.entries()) {
      const { x, y, z } = d.position;
      const box = modelBox(d.model, x, y, z, d.yaw ?? 0, d.scale ?? 1);
      if (box)
        entries.push({ item: d, box, fitted: true, name: `decor[${i}]` });
    }
    const flat = [...k.decals, ...k.signs];
    for (const entry of entries) {
      const { item, box, fitted } = entry;
      if (!fitted || !WALL_FURNITURE.has(item.model)) continue;
      if (skip.includes(item.model)) continue;
      if (
        keep.some(
          ([x, z]) =>
            Math.hypot(item.position.x - x, item.position.z - z) < 0.3,
        )
      )
        continue;
      const yaw = item.rotation?.y ?? item.yaw ?? 0;
      const back = [-Math.sin(yaw), -Math.cos(yaw)];
      const axis =
        Math.abs(back[0]) > 0.99 ? 0 : Math.abs(back[1]) > 0.99 ? 2 : -1;
      if (axis < 0) continue;
      const sign = Math.sign(back[axis / 2]);
      const side = 2 - axis;
      const face = sign > 0 ? box.max[axis] : box.min[axis];
      const mid = (box.min[1] + box.max[1]) / 2;
      const distance = (other) =>
        sign > 0 ? other.min[axis] - face : face - other.max[axis];
      const walls = entries.filter(({ item: w, box: b }) => {
        if (w === item || w.visible === false || !w.size) return false;
        if (w.model && !STRETCHED.has(w.model)) return false;
        if (b.max[1] - b.min[1] < 1.6 || b.max[side] - b.min[side] < 0.6)
          return false;
        const shared =
          Math.min(b.max[side], box.max[side]) -
          Math.max(b.min[side], box.min[side]);
        return (
          b.min[1] < mid &&
          b.max[1] > mid &&
          shared > 0.6 * (box.max[side] - box.min[side])
        );
      });
      const gap = Math.min(
        Infinity,
        ...walls.map((w) => distance(w.box)).filter((d) => d > -0.05),
      );
      const front = Math.min(
        Infinity,
        ...walls
          .map(({ box: b }) =>
            sign > 0
              ? box.min[axis] - b.max[axis]
              : b.min[axis] - box.max[axis],
          )
          .filter((d) => d > -0.05),
      );
      if (front < 0.9)
        log(
          `  PRZODEM DO ŚCIANY: ${item.model} (${item.position.x}, ${item.position.y}, ${item.position.z}) ${front.toFixed(2)}`,
        );
      if (gap < GAP.min || gap > GAP.max) continue;
      const riders = entries.filter(({ item: r, box: b }) => {
        if (r === item) return false;
        const x = (b.min[0] + b.max[0]) / 2,
          z = (b.min[2] + b.max[2]) / 2;
        return (
          x > box.min[0] &&
          x < box.max[0] &&
          z > box.min[2] &&
          z < box.max[2] &&
          b.min[1] > box.min[1] - 0.02 &&
          b.max[1] < box.max[1] + 0.7 &&
          b.max[0] - b.min[0] < box.max[0] - box.min[0] + 0.3 &&
          b.max[2] - b.min[2] < box.max[2] - box.min[2] + 0.3
        );
      });
      let shift = gap - GAP.left;
      // Pilastry, rury i sąsiednie meble zostają na miejscu: mebel staje przed nimi.
      const swept = { min: [...box.min], max: [...box.max] };
      if (sign > 0) swept.max[axis] += shift;
      else swept.min[axis] -= shift;
      let blocker = null;
      for (const other of entries) {
        if (other.item === item || riders.includes(other)) continue;
        if (!overlap(swept, other.box) || overlap(box, other.box)) continue;
        const free = distance(other.box) - 0.005;
        if (free < shift) {
          shift = free;
          blocker = other;
        }
      }
      const by = blocker
        ? ` (${blocker.item.model ?? blocker.item.material})`
        : '';
      if (shift < GAP.min) {
        if (gap > 0.1)
          log(
            `  stoi: ${item.model} (${item.position.x}, ${item.position.z}) szpara ${gap.toFixed(2)}${by}`,
          );
        continue;
      }
      const key = axis === 0 ? 'x' : 'z';
      const move = sign * shift;
      const near = flat.filter(
        ({ position: p, surface }) =>
          surface !== 'floor' &&
          p.x > box.min[0] - 0.05 &&
          p.x < box.max[0] + 0.05 &&
          p.z > box.min[2] - 0.05 &&
          p.z < box.max[2] + 0.05 &&
          p.y > box.min[1] &&
          p.y < box.max[1] + 0.3,
      );
      for (const target of [entry, ...riders]) {
        target.item.position[key] += move;
        target.box.min[axis] += move;
        target.box.max[axis] += move;
      }
      for (const { position } of near) position[key] += move;
      log(
        `  ${item.model} (${item.position.x.toFixed(2)}, ${item.position.y.toFixed(1)}, ${item.position.z.toFixed(2)}) ${key}${move > 0 ? '+' : ''}${move.toFixed(2)}${by}` +
          (riders.length
            ? `; z nim ${riders.map((r) => r.item.model ?? r.item.material).join(', ')}`
            : '') +
          (near.length ? `; naklejki ${near.length}` : ''),
      );
    }
    return { blocks, decor };
  });
}

/**
 * Dopisuje do `seen` (z `obstacles()`) naklejki i szyldy ścienne z głębokością modułu boazerii.
 * `obstacles()` daje im 10 cm, więc moduł odsunięty od ściany potrafił stanąć przed plakatem.
 */
export function reserveWallPrints(k, seen, depth = 0.8) {
  for (const d of [...k.decals, ...k.signs]) {
    if (d.surface === 'floor' || !d.size || d.kind === 'holo') continue;
    const { x, y, z } = d.position;
    const flat = Math.abs(Math.sin(d.yaw ?? 0)) < 0.5;
    const hx = (flat ? d.size.w : depth) / 2,
      hz = (flat ? depth : d.size.w) / 2;
    seen.things.push({
      x0: x - hx,
      x1: x + hx,
      y0: y - d.size.h / 2,
      y1: y + d.size.h / 2,
      z0: z - hz,
      z1: z + hz,
    });
  }
  return seen;
}
