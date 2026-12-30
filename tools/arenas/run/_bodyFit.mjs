// Dopasowanie bloków ciała do siatki modelu: jedna obwiednia mebla o nieregularnym kształcie stawia
// graczowi niewidzialną ścianę nawet metr od modelu. Modele z listy dostają zamiast niej kilka brył
// policzonych z trójkątów GLB. Bryły leżą zawsze wewnątrz starej obwiedni, więc niczego nie zamykają.
import { existsSync, readFileSync } from 'node:fs';
import { MODEL_DIR, glbTriangles } from '../../maps/glbTriangles.mjs';

const bounds = JSON.parse(
  readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'),
);

const CELL = 0.1;
/** Przerwa w pionie, przez którą przechodzi gracz (kapsuła ma ok. 1,8 m). */
const WALK_GAP = 1.75;
/** Szerokość kapsuły gracza z zapasem. */
const BODY = 0.65;
const MAX_BOXES = 8;
/** Pokrycie, przy którym bryła zostaje bez zmian, oraz pokrycie kończące podział. */
const TIGHT = 0.86;
const DONE = 0.95;
/** Modele, przy których audyt kolizji pokazał powietrze szersze niż ok. 0,55 m wewnątrz obwiedni. */
const LOOSE = new Set(
  `ab_tarp_shelter bio_bamboo bio_banana bio_banana_low bio_bush_blue bio_flowers_gold bio_flowers_violet bio_flowers_blue bio_flowers_amber bio_palm_low blk_sleep_pod
  blm_crt_stack blm_crt_stack_b blm_hacker_desk blm_implant_bench brc_plant_low brc_plant_low_b
  brc_plant_tall_b brc_tank_broken brk_apc brk_band brk_bench_press brk_field_kitchen brk_med_bed
  brk_range_booth brk_ring brk_servery brk_stall_ajar bw_calibration_chair bw_stn_suitcase_pile bw_surgical_robot
  bw_targ_implant_chair bw_targ_noodle_cart bw_targ_parts_stall bw_targ_stool_set bw_targ_tarp_canopy
  bw_targ_tea_counter cave_case_stack cave_work_lamp_single city_antenna city_market_stall_canopy
  city_market_stall_canopy_violet city_stall dc_sofa_u junk_tire_pile lab_anomaly_containment_pod
  lab_bio_scanner_gate lab_centrifuge_bench lab_cocoon_breached lab_cocoon_tall lab_cocoon_tall_cryo
  lab_decon_shower lux_treadmill lux_weight_bench mall_clothes_rack met_ticket_booth met_toilet_stalls
  mtr_portal_wall off_security_turnstile pst_sofa pst_throne res_arc_floor_lamp res_armor_display_stand
  res_drone_charging_dock res_foyer_console res_grand_piano_holo res_holo_globe_stand res_lounge_armchair
  res_luxury_sofa_l res_master_bed_king res_security_console run25_trap trm_agv_lift trm_sort_table
  vlt_scanner wh_conveyor_scanner wh_forklift wh_walker
  run28_lifeboat run28_capstan run28_chip_tower tv_spotlight kz_cargo_bike kz_bike run28_boiler run30_sheets run32_rchair
  run29_sentry run29_charger run29_horse_half run29_horse_mech run29_mascot run29_mascot_broken
  run33_snowglobe kz_rowboat run33_ticketbot run33_head run33_sugar run33_gate run33_doorman
  run29_ticket run29_wagon run29_bumper_a run29_bumper_b run29_bumper_c run29_photo run29_tree run29_spook_car
  run29_control run29_striker run29_ghost run29_gondola_13 run29_horse_a run29_horse_b run29_horse_c
  run30_fountain run30_plunge run30_bucket run30_showers run30_lockers_open run30_turnstile run30_sauna_bench run30_stove run30_mangle run30_boiler
  run30_coal run30_samovar run30_screen run30_barber_chair run30_tub run30_urn run30_reception run30_chimney run30_washer
  run30_hotpool run30_basin run30_vanity run30_masseur run30_stoker run30_exchanger run30_bike_charger run30_price_board run30_shelter run30_skylight
  run31_desk run31_scanner run31_kiosk run31_askdesk_a run31_askdesk_b run31_askdesk_c run31_opsdesk run31_seats run31_workbench run31_tower
  run31_shredder run31_pump run31_exchanger run31_transformer run31_coffee run31_reader run31_cart run31_fuel run31_pipes run31_tank_open run31_tank run31_aisle_1 run31_rack_open
  run32_hopper run32_metro run32_messtable run32_counter run32_gatedesk run32_suits run32_lockers run32_shoebench run32_hamper run32_scrubber
  run32_vacpump run32_sump run32_smokeshed run32_wastebin run32_reels run32_pallet run32_gascab run32_coater run32_fanframe run32_filterbank run32_drums
  run33_desk run33_coats run33_headsets run33_seats run33_cart run33_altar run33_ritual run33_teabag run33_planetnik run33_plush run33_till run33_retouch run33_guard run33_hand run33_postcards run33_ironer run33_nanny run33_pylon run33_worktable run33_projector`.split(/\s+/),
);

/** Duże modele z własną siatką pocisków: ich ukryte bryły zatrzymują tylko ciała. */
const SHELLS = new Set([
  'bio_dome',
  'brk_arming_gantry',
  'lab_ceiling_manifold',
  'pr_tower',
  'run24_cage',
  'run25_heart',
  'vlt_core',
]);

const cache = new Map();
function points(model) {
  if (!cache.has(model)) {
    const out = [];
    const t = existsSync(`${MODEL_DIR}${model}.glb`) ? glbTriangles(model) : [];
    for (let i = 0; i < t.length; i += 9) {
      const e1 = [t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2]];
      const e2 = [t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]];
      const longest = Math.max(
        Math.hypot(...e1),
        Math.hypot(...e2),
        Math.hypot(e1[0] - e2[0], e1[1] - e2[1], e1[2] - e2[2]),
      );
      const n = Math.min(Math.max(Math.ceil(longest / 0.06), 1), 160);
      for (let a = 0; a <= n; a++)
        for (let b = 0; a + b <= n; b++)
          out.push(
            t[i] + (e1[0] * a + e2[0] * b) / n,
            t[i + 1] + (e1[1] * a + e2[1] * b) / n,
            t[i + 2] + (e1[2] * a + e2[2] * b) / n,
          );
    }
    cache.set(model, out);
  }
  return cache.get(model);
}

function worldPoints(d) {
  const p = points(d.model);
  const s = d.scale ?? 1, cos = Math.cos(d.yaw ?? 0), sin = Math.sin(d.yaw ?? 0);
  const out = new Float64Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    out[i] = d.position.x + (p[i] * cos + p[i + 2] * sin) * s;
    out[i + 1] = d.position.y + p[i + 1] * s;
    out[i + 2] = d.position.z + (p[i + 2] * cos - p[i] * sin) * s;
  }
  return out;
}

function worldBox(d) {
  const { min, max } = bounds[d.model];
  const s = d.scale ?? 1, c = Math.cos(d.yaw ?? 0), n = Math.sin(d.yaw ?? 0);
  const hx = ((max[0] - min[0]) / 2) * s, hz = ((max[2] - min[2]) / 2) * s;
  const mx = ((max[0] + min[0]) / 2) * s, mz = ((max[2] + min[2]) / 2) * s;
  const x = d.position.x + mx * c + mz * n, z = d.position.z + mz * c - mx * n;
  const rx = Math.abs(hx * c) + Math.abs(hz * n), rz = Math.abs(hx * n) + Math.abs(hz * c);
  return [x - rx, x + rx, d.position.y + min[1] * s, d.position.y + max[1] * s, z - rz, z + rz];
}

const skewed = (d) => {
  const turns = (d.yaw ?? 0) / (Math.PI / 2);
  return Math.abs(turns - Math.round(turns)) > 1e-3;
};
/** Blok jest obwiednią modelu. Przy skręconym modelu generatory dają bryłę jak bez skrętu: liczy się środek. */
function sameBox(B, box, d) {
  if (B[2] >= box[3] - 0.1 || B[3] <= box[2] + 0.1) return false;
  if (!skewed(d)) return [0, 1, 4, 5].every((a) => Math.abs(B[a] - box[a]) <= (box[1] - box[0] > 5 ? 0.45 : 0.16));
  const size = Math.max(B[1] - B[0], B[5] - B[4]), span = Math.max(box[1] - box[0], box[5] - box[4]);
  return (
    Math.abs(B[0] + B[1] - box[0] - box[1]) < 0.7 && Math.abs(B[4] + B[5] - box[4] - box[5]) < 0.7 && size > span * 0.6
  );
}

/** Największy prostokąt komórek, w którym każda ma co najmniej `h` niepokrytej wysokości. */
function bestRect(tops, done, nx, nz, levels) {
  let best;
  for (const h of levels) {
    const run = new Int32Array(nx);
    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) run[x] = tops[z * nx + x] >= h - 1e-6 ? run[x] + 1 : 0;
      for (let x0 = 0; x0 < nx; x0++) {
        let depth = Infinity;
        for (let x1 = x0; x1 < nx; x1++) {
          depth = Math.min(depth, run[x1]);
          if (!depth) break;
          let gain = 0;
          for (let zz = z - depth + 1; zz <= z; zz++)
            for (let x = x0; x <= x1; x++) gain += Math.max(h - done[zz * nx + x], 0);
          if (!best || gain > best.gain) best = { gain, h, x0, x1, z0: z - depth + 1, z1: z };
        }
      }
    }
  }
  return best;
}

/**
 * Wnęki, do których kapsuła nie dojdzie z zewnątrz (wnętrze szklanego zbiornika, szpary między nogami),
 * dostają wysokość otaczających ścianek: gracz nie może w nich utknąć, a brył jest mniej.
 */
function fillPockets(low, nx, nz, w, d) {
  const free = (x, z) => {
    for (let j = z; j < z + d; j++)
      for (let i = x; i < x + w; i++)
        if (i >= 0 && j >= 0 && i < nx && j < nz && low[j * nx + i] > 0.45) return false;
    return true;
  };
  const X = nx + w + 1, Z = nz + d + 1;
  const seen = new Uint8Array(X * Z), open = new Uint8Array(nx * nz);
  const queue = [[0, 0]];
  seen[0] = 1;
  while (queue.length) {
    const [a, b] = queue.pop();
    const x = a - w, z = b - d;
    for (let j = Math.max(z, 0); j < Math.min(z + d, nz); j++)
      for (let i = Math.max(x, 0); i < Math.min(x + w, nx); i++) open[j * nx + i] = 1;
    for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]])
      if (p >= 0 && q >= 0 && p < X && q < Z && !seen[q * X + p] && free(p - w, q - d)) {
        seen[q * X + p] = 1;
        queue.push([p, q]);
      }
  }
  const old = low.slice();
  for (let z = 0; z < nz; z++)
    for (let x = 0; x < nx; x++) {
      if (open[z * nx + x]) continue;
      const side = [0, 0, 0, 0];
      for (let i = 0; i <= x; i++) side[0] = Math.max(side[0], old[z * nx + i]);
      for (let i = x; i < nx; i++) side[1] = Math.max(side[1], old[z * nx + i]);
      for (let j = 0; j <= z; j++) side[2] = Math.max(side[2], old[j * nx + x]);
      for (let j = z; j < nz; j++) side[3] = Math.max(side[3], old[j * nx + x]);
      low[z * nx + x] = Math.max(old[z * nx + x], Math.min(...side));
    }
}

/** Bryły [x0, x1, y0, y1, z0, z1] wpisane w obwiednię `B` i obejmujące punkty modelu. */
function split(cloud, B) {
  const nx = Math.max(Math.round((B[1] - B[0]) / CELL), 1), nz = Math.max(Math.round((B[5] - B[4]) / CELL), 1);
  const dx = (B[1] - B[0]) / nx, dz = (B[5] - B[4]) / nz;
  const cells = Array.from({ length: nx * nz }, () => []);
  for (let i = 0; i < cloud.length; i += 3) {
    const x = Math.floor((cloud[i] - B[0]) / dx), z = Math.floor((cloud[i + 2] - B[4]) / dz);
    const y = cloud[i + 1];
    if (x < 0 || z < 0 || x >= nx || z >= nz || y < B[2] - 0.02 || y > B[3] + 0.02) continue;
    cells[z * nx + x].push(y);
  }
  // Warstwa przy ziemi: słup od spodu obwiedni do pierwszej przerwy, w której mieści się gracz.
  const low = new Float64Array(nx * nz), high = [];
  cells.forEach((ys, i) => {
    ys.sort((a, b) => a - b);
    let y = B[2], k = 0;
    while (k < ys.length && ys[k] - y < WALK_GAP) y = Math.max(y, ys[k++]);
    low[i] = Math.min(y, B[3]) - B[2];
    if (low[i] < 0.12) low[i] = 0;
    if (k < ys.length) high.push([i, ys[k], ys[ys.length - 1]]);
  });
  fillPockets(low, nx, nz, Math.ceil(BODY / dx), Math.ceil(BODY / dz));
  const boxes = [];
  const cover = (tops, y0) => {
    const total = tops.reduce((a, b) => a + b, 0);
    const levels = [...new Set([...tops].filter((h) => h > 0).map((h) => Math.floor(h / 0.12) * 0.12))].filter((h) => h > 0);
    const done = new Float64Array(tops.length);
    let covered = 0;
    while (levels.length && boxes.length < MAX_BOXES && covered < total * DONE) {
      const r = bestRect(tops, done, nx, nz, levels);
      if (!r || r.gain < 0.18) break;
      let top = Infinity;
      for (let z = r.z0; z <= r.z1; z++)
        for (let x = r.x0; x <= r.x1; x++) {
          done[z * nx + x] = Math.max(done[z * nx + x], r.h);
          top = Math.min(top, tops[z * nx + x]);
        }
      covered += r.gain;
      boxes.push([B[0] + r.x0 * dx, B[0] + (r.x1 + 1) * dx, y0, y0 + top, B[4] + r.z0 * dz, B[4] + (r.z1 + 1) * dz]);
    }
  };
  const full = nx * nz * (B[3] - B[2]);
  const fill = low.reduce((a, b) => a + b, 0) / full;
  cover(low, B[2]);
  // Nadwieszenia (ramiona, belki, daszki) wyżej niż gracz: osobne bryły od ich spodu.
  if (high.length) {
    const y0 = Math.min(...high.map((h) => h[1]));
    const tops = new Float64Array(nx * nz);
    for (const [i, , y1] of high) tops[i] = y1 - y0;
    cover(tops, y0);
  }
  return { boxes, fill };
}

const round = (v) => +v.toFixed(3);
const boxOf = (base, q) => ({
  ...base,
  position: { x: round((q[0] + q[1]) / 2), y: round((q[2] + q[3]) / 2), z: round((q[4] + q[5]) / 2) },
  size: { x: round(q[1] - q[0]), y: round(q[3] - q[2]), z: round(q[5] - q[4]) },
});
/** Blok z modelem o stałej skali jako dekoracja w tym samym miejscu. */
function asDecor(b) {
  const { min, max } = bounds[b.model];
  const yaw = b.rotation?.y ?? 0;
  const mx = (min[0] + max[0]) / 2, mz = (min[2] + max[2]) / 2;
  return {
    model: b.model,
    position: {
      x: round(b.position.x - mx * Math.cos(yaw) - mz * Math.sin(yaw)),
      y: round(b.position.y - (min[1] + max[1]) / 2),
      z: round(b.position.z - mz * Math.cos(yaw) + mx * Math.sin(yaw)),
    },
    yaw,
  };
}

/** Obrócony blok z put() ma lokalne wymiary modelu i środek przesunięty względem jego początku. */
function matchesRotated(b, d) {
  const yaw = b.rotation.y;
  if (d.yaw !== yaw) return false;
  const { min, max } = bounds[d.model];
  const scale = d.scale ?? 1;
  const mid = (i) => (min[i] + max[i]) * scale / 2;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const close = (a, v) => Math.abs(a - v) < 0.001;
  return (
    close(b.position.x, d.position.x + mid(0) * cos + mid(2) * sin) &&
    close(b.position.z, d.position.z + mid(2) * cos - mid(0) * sin) &&
    close(b.position.y, d.position.y + mid(1)) &&
    ['x', 'y', 'z'].every((axis, i) => close(b.size[axis], (max[i] - min[i]) * scale))
  );
}

/** Podział w osiach modelu zachowuje orientację i nie rozszerza narożników na przejścia. */
function rotatedParts(b, d, cuts) {
  const scale = d.scale ?? 1;
  const key = d.model + ':' + scale;
  if (!cuts.has(key)) {
    const local = { model: d.model, scale, position: { x: 0, y: 0, z: 0 } };
    const cloud = scale === 1 ? points(d.model) : worldPoints(local);
    const cut = split(cloud, worldBox(local));
    cuts.set(key, cut.fill <= TIGHT ? cut.boxes : []);
  }
  const parts = cuts.get(key);
  if (!parts.length) return [b];
  const cos = Math.cos(d.yaw), sin = Math.sin(d.yaw);
  return parts.map((q) => {
    const box = boxOf(b, q);
    const x = (q[0] + q[1]) / 2, z = (q[4] + q[5]) / 2;
    box.position = {
      x: round(d.position.x + x * cos + z * sin),
      y: round(d.position.y + (q[2] + q[3]) / 2),
      z: round(d.position.z + z * cos - x * sin),
    };
    return box;
  });
}

/**
 * Dopasowuje obwiednie modeli, także obrócone wokół osi Y. `keep(decor)`: sztuki,
 * które zostają przy pełnej obwiedni (np. ruchome cele mechanizmów). Parametr extra
 * pozwala dopasować także modele współdzielone, tylko na wybranej mapie.
 */
export function fitBodies(arena, keep = () => false, extra = () => false) {
  const loose = (model) => LOOSE.has(model) || extra(model);
  arena.mapGeometry((blocks, decor) => {
    const bodies = decor.filter((d) => loose(d.model) && bounds[d.model] && !keep(d));
    const out = [], models = [];
    const cuts = new Map();
    for (const b of blocks) {
      const p = b.position, s = b.size;
      const B = [p.x - s.x / 2, p.x + s.x / 2, p.y - s.y / 2, p.y + s.y / 2, p.z - s.z / 2, p.z + s.z / 2];
      if (b.model && b.instance && loose(b.model)) {
        const own = asDecor(b);
        const parts = split(worldPoints(own), worldBox(own));
        if (parts.boxes.length && parts.fill <= TIGHT) {
          models.push(own);
          const base = { material: b.material, visible: false, walkable: false };
          out.push(...parts.boxes.map((q) => boxOf(base, q)));
          continue;
        }
      }
      const plain = b.visible === false && b.walkable !== true && !b.model;
      if (plain && b.rotation) {
        const match = !b.rotation.x && !b.rotation.z && bodies.find((d) => matchesRotated(b, d));
        if (match) out.push(...rotatedParts(b, match, cuts));
        else out.push(b);
        continue;
      }
      const hit = plain && bodies.find((d) => sameBox(B, worldBox(d), d));
      if (hit && skewed(hit)) {
        // Rzut skręconego modelu zamiast bryły nieskręconej: narożniki mebla też mają ciało.
        const w = worldBox(hit);
        for (const a of [0, 1, 4, 5]) B[a] = w[a];
      }
      const cut = hit && split(worldPoints(hit), B);
      if (hit && !worldPoints(hit).length) {
        // Same liście: pień zamiast pełnej obwiedni, a kule lecą przez liście.
        const trunk = (v) => round(Math.min(v, 0.5));
        out.push({
          ...b,
          position: { ...b.position, x: hit.position.x, z: hit.position.z },
          size: { x: trunk(s.x), y: s.y, z: trunk(s.z) },
          bullets: false,
        });
        continue;
      }
      if (!cut || !cut.boxes.length || cut.fill > TIGHT) {
        out.push(b);
        continue;
      }
      out.push(...cut.boxes.map((q) => boxOf(b, q)));
    }
    const shells = decor.filter((d) => SHELLS.has(d.model)).map(worldBox);
    const inShell = ({ position: p, size: s }) =>
      shells.some((w) => {
        const part = (c, len, a) => Math.max(Math.min(c + len / 2, w[a + 1]) - Math.max(c - len / 2, w[a]), 0) / len;
        return part(p.x, s.x, 0) * part(p.y, s.y, 2) * part(p.z, s.z, 4) >= 0.5;
      });
    return {
      blocks: out.map((b) =>
        b.visible === false && !b.walkable && b.bullets === undefined && inShell(b) ? { ...b, bullets: false } : b,
      ),
      decor: [...decor, ...models],
    };
  });
  return arena;
}
