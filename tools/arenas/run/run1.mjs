import { fitBodies } from './_fitBodies.mjs';
import { finishRun } from './_finishRuns.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { COLOR, R, createRunRoom, vec } from './_runKit.mjs';

const bounds = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);
const quarter = Math.PI / 2;
const guardRoom = R(-24, -6, 14, 30);
const servers = R(-6, 12, 14, 30);
const workshop = R(-24, -8, -8, 14);
const hall = R(-8, 28, -38, 14);

function box(k, x, y, z, w, h, d, material, opts = {}) {
  return k.arena.block({
    position: vec(x, y, z),
    size: vec(w, h, d),
    material,
    ...opts,
  });
}

// Footprints in the current room validator support quarter turns. Keep one GLB
// and its matching local-space collider together, including repeated rack bays.
function prop(k, model, x, z, y = 0, turn = 0, opts = {}) {
  const { min, max } = bounds[model];
  const [w, h, d] = max.map((n, i) => n - min[i]);
  return box(k, x, y + h / 2, z, w, h, d, 'metal', {
    model,
    instance: true,
    ...(turn ? { rotation: vec(0, turn * quarter, 0) } : {}),
    ...opts,
  });
}

function machineProp(k, model, x, z, turn, parts) {
  const yaw = turn * quarter;
  k.deco(model, x, 0, z, yaw);
  for (const [px, y, pz, w, h, d] of parts) {
    box(
      k,
      x + px * Math.cos(yaw) + pz * Math.sin(yaw),
      y,
      z - px * Math.sin(yaw) + pz * Math.cos(yaw),
      w,
      h,
      d,
      'metal',
      { visible: false, ...(turn ? { rotation: vec(0, yaw, 0) } : {}) },
    );
  }
}

/** Instalacja ścienna: bryły obejmują rury i szafki, a nie pustkę między nimi. */
function wallRun(k, x, y, z, turn, scale = 1) {
  const yaw = turn * quarter;
  k.deco('wh_wall_run', x, y, z, yaw, scale);
  for (const [px, py, pz, w, h, d] of [
    [0, 2.63, 0.19, 8, 0.75, 0.38],
    [-2.44, 1.31, 0.19, 1.12, 1.63, 0.38],
    [-1.38, 1.38, 0.16, 0.75, 1, 0.31],
    [1.25, 1.31, 0.19, 1.25, 1.63, 0.38],
    [3.31, 1.12, 0.19, 0.4, 2.25, 0.38],
  ]) {
    const along = turn % 2 !== 0;
    box(
      k,
      x + scale * (px * Math.cos(yaw) + pz * Math.sin(yaw)),
      y + scale * py,
      z + scale * (pz * Math.cos(yaw) - px * Math.sin(yaw)),
      scale * (along ? d : w),
      scale * h,
      scale * (along ? w : d),
      'metal',
      { visible: false, walkable: false },
    );
  }
}

function forklift(k, x, z, turn) {
  machineProp(k, 'wh_forklift', x, z, turn, [
    [-0.475, 0.475, 0, 1.85, 0.95, 1.16],
    [-0.42, 1.44, 0, 1.11, 1.03, 0.97],
    [0.41, 1.04, 0, 0.24, 1.74, 0.68],
    [0.6, 0.345, 0, 0.14, 0.49, 0.83],
    [1, 0.131, -0.3, 0.8, 0.062, 0.1],
    [1, 0.131, 0.3, 0.8, 0.062, 0.1],
  ]);
}

function scanner(k, x, z) {
  machineProp(k, 'wh_conveyor_scanner', x, z, 0, [
    [0, 0.46, 0, 3.6, 0.92, 1.1],
    [-0.2, 1.42, -0.61, 0.76, 1.02, 0.18],
    [-0.2, 1.42, 0.61, 0.76, 1.02, 0.18],
    [-0.2, 2.025, 0, 0.76, 0.35, 1.38],
  ]);
}

function crates(k, model, positions) {
  const s = model === 'crate' ? 1 : 0.5;
  for (const [x, z] of positions)
    box(k, x, s / 2, z, s, s, s, 'container_graphite', { model });
}

function lamp(
  k,
  x,
  underside,
  z,
  color,
  intensity,
  range,
  floorY = 0,
  flicker,
  priority,
) {
  const y = underside - 0.45;
  const lowCeiling = underside - floorY < 3.4;
  const high = underside - floorY > 8;
  k.deco('wh_ceiling_lamp', x, y, z);
  // Keep the source below the housing, away from the ceiling's specular hotspot.
  k.light(
    x,
    y - (high ? 1.5 : lowCeiling ? 0.35 : 1.3),
    z,
    color,
    intensity * (lowCeiling ? 0.3 : high ? 3.1 : 1.15),
    range,
    {
      floorY,
      cone: false,
      groundGlow: false,
      ...(flicker ? { flicker } : {}),
      ...(priority ? { priority } : {}),
    },
  );
}

function mark(k, texture, x, z, w, h, yaw = 0, tint = COLOR.warm, y = 0) {
  const layer =
    {
      floor_arrow: 0.003,
      floor_pallet_bay: 0.003,
      tire_marks: 0.006,
      oil_stain: 0.009,
      crack_floor: 0.012,
      manhole: 0.015,
    }[texture] ?? 0;
  k.decals.push({
    texture,
    position: vec(x, y + layer, z),
    size: { w, h },
    yaw,
    tint,
    surface: 'floor',
    opacity: texture === 'floor_arrow' ? 0.52 : 0.82,
  });
}

/** Plakat na ścianie; `yaw` 0 = przodem do +Z. */
function poster(k, id, x, y, z, yaw, h = 1.5) {
  k.decals.push({
    texture: `wh_poster_${id}`,
    textureFolder: 'posters',
    surface: 'wall',
    position: vec(x, y, z),
    yaw,
    size: { w: h / 1.5, h },
    opacity: 1,
  });
}

function floor(k, rect, material) {
  k.ground(rect, 0, material, { thickness: 1 });
}

function roof(k, rect, h, material = 'metal') {
  k.solid(rect, h, h + 0.4, material, { ceiling: true });
}

// Bury the underside below the floor; the uphill end stays inside its landing.
function closedRamp(k, from, to, width, material = 'tread_plate') {
  const run = Math.hypot(to.x - from.x, to.z - from.z);
  const cosine = run / Math.hypot(run, to.y - from.y);
  // The thin walking plate keeps the navigation footprint at the actual ends.
  const ramp = k.ramp(from, to, width, material);
  const support = k.p.ramp({
    from: { ...from, y: from.y - 0.4 },
    to: { ...to, y: to.y - 0.4 },
    width: width - 0.02,
    material,
    thickness: Math.max(from.y, to.y) / cosine,
  });
  for (const block of support.blocks) block.walkable = false;
  return ramp;
}

// Openings use [start, end, sill, head, fill]. A glazed opening has a sill and
// a transparent pane. Door posts stand outside the clear opening.
function wall(
  k,
  axis,
  at,
  start,
  end,
  height,
  material,
  openings = [],
  thickness = 0.5,
  base = 0,
) {
  const panel = (a, b, low, high, mat, depth, opts = {}) => {
    if (b <= a || high <= low) return;
    const rect =
      axis === 'x'
        ? R(a, b, at - depth / 2, at + depth / 2)
        : R(at - depth / 2, at + depth / 2, a, b);
    k.solid(rect, low, high, mat, opts);
  };
  const segment = (a, b, low, high) =>
    panel(a, b, low, high, material, thickness, { model: 'wall_segment' });
  let cursor = start;
  for (const [a, b, low, high, fill] of openings) {
    segment(cursor, a - 0.16, base, height);
    for (const edge of [a - 0.16, b])
      panel(edge, edge + 0.16, base, height, 'trim', thickness);
    panel(a, b, base, low, material, thickness);
    if (fill) panel(a, b, low, high, fill, 0.16);
    panel(a, b, high, high + 0.18, 'hivis', thickness);
    segment(a, b, high + 0.18, height);
    cursor = b + 0.16;
  }
  segment(cursor, end, base, height);
}

// Open steel guardrails leave the view between the handrail and midrail clear.
function rail(k, axis, at, a, b, y, endY = y) {
  const rise = endY - y;
  const angle = Math.atan2(rise, b - a);
  const piece = (along, h, span, height, depth, mat, slope = 0) =>
    axis === 'x'
      ? box(
          k,
          along,
          h,
          at,
          span,
          height,
          depth,
          mat,
          { walkable: false, ...(slope ? { rotation: vec(0, 0, slope) } : {}) },
        )
      : box(
          k,
          at,
          h,
          along,
          depth,
          height,
          span,
          mat,
          { walkable: false, ...(slope ? { rotation: vec(-slope, 0, 0) } : {}) },
        );
  const length = Math.hypot(b - a, rise);
  const mid = (y + endY) / 2;
  piece((a + b) / 2, mid + 1.065, length, 0.07, 0.08, 'hivis', angle);
  piece((a + b) / 2, mid + 0.53, length, 0.05, 0.06, 'metal', angle);
  if (rise) piece((a + b) / 2, mid + 0.08, length, 0.12, 0.06, 'hivis', angle);
  const spans = Math.ceil((b - a) / 2.5);
  for (let i = 0; i <= spans; i++) {
    const offset = 0.08 + ((b - a - 0.16) * i) / spans;
    piece(
      a + offset,
      y + (rise * offset) / (b - a) + 0.52,
      0.08,
      1.04,
      0.1,
      'trim',
    );
  }
}

function doorLanding(k, x, z, side) {
  const inner = z + side * 0.5;
  const outer = z + side * 2.5;
  const near = Math.min(inner, outer);
  const far = Math.max(inner, outer);
  floor(k, R(x - 2, x + 2, near, far), 'tread_plate');
  for (const edge of [x - 2.16, x + 2.16])
    k.solid(R(edge - 0.16, edge + 0.16, near, far), 0, 3.2, 'machine');
  k.solid(
    R(x - 2.32, x + 2.32, outer - 0.18, outer + 0.18),
    0,
    3.2,
    'run1_wall_sheet',
  );
  roof(k, R(x - 2.32, x + 2.32, near, far), 3.2);
}

function security(k) {
  floor(k, guardRoom, 'quay_concrete');
  floor(k, R(-17, -13, 30, 31), 'tread_plate');
  doorLanding(k, -15, 30.5, 1);
  roof(k, guardRoom, 5.2, 'overpass_concrete');
  for (const z of [18.8, 23.8, 28.6])
    box(k, -15, 5.08, z, 17.75, 0.24, 0.28, 'machine', { ceiling: true });
  wall(k, 'x', 30.5, -25, -6, 5.2, 'tiles_wall', [[-17, -13, 0, 3]], 1);
  wall(k, 'z', -24.5, 14, 30, 5.2, 'tiles_wall', [], 1);
  wall(k, 'z', -6, 14.25, 30, 7, 'machine', [[18, 22, 0, 2.65]]);
  wall(k, 'x', 14, -24, -8.25, 6.4, 'tiles_wall', [
    [-18, -14, 0, 3.4],
    [-12.7, -8.9, 3.45, 4.86, 'glass_clear'],
  ]);
  prop(k, 'build_site_office', -9.65, 15.8, 0, 0, { walkable: true });
  closedRamp(k, vec(-8, 0, 28.5), vec(-8, 2.591, 22.5), 3);
  k.ground(R(-9.5, -6.5, 17.019, 22.5), 2.591, 'steel_grating', {
    thickness: 0.16,
  });
  for (const z of [17.72, 22.31])
    box(k, -7.88, 2.35, z, 3.74, 0.16, 0.18, 'machine');
  rail(k, 'z', -9.46, 22.5, 28.5, 2.591, 0);
  rail(k, 'z', -9.46, 17.1, 22.5, 2.591);
  rail(k, 'x', 16.96, -12.6, -9.51, 2.591);
  rail(k, 'z', -12.6, 14.68, 16.92, 2.591);
  scanner(k, -15.45, 22);
  for (const [x, z] of [
    [-11.4, 27.1],
    [-20.2, 20.6],
  ])
    prop(k, 'wh_weapon_case_stack', x, z);
  prop(k, 'city_barrier', -13.2, 24.2);
  prop(k, 'city_barrier', -20.4, 24.6);
  // Ładunek śluzy: skrzynie zbrojeniowe w barwach magazynu, bez jasnych skrzyń do rozbicia.
  prop(k, 'trm_crate_bio', -18, 24.1);
  prop(k, 'kz_loot_crates', -16.8, 19.4);
  prop(k, 'kz_loot_crates', -17.7, 22.4, 0, 1);
  prop(k, 'kz_loot_crates', -11.9, 25.7);
  k.deco('wh_wall_terminal', -10.6, 1.15, 17.019);
  prop(k, 'city_holo_projector', -11.5, 21.5);
  k.holo('holo_kurogane', -11.5, 1.45, 21.5, 1.8, 1.8, 0, COLOR.amber);
  k.neon('warsztat', -16, 4.05, 14.27, 2.6, 0.85, 0, COLOR.green, 0);
  lamp(k, -15.45, 4.96, 23.8, COLOR.warm, 28, 13);
  lamp(k, -15, 5.2, 28.1, COLOR.amber, 22, 11, 0, {
    pattern: 'pulse',
    periodS: 2,
  });
  // A flush task strip keeps the low observation landing free of hanging lamps.
  box(k, -10.6, 5.16, 16.3, 1.2, 0.08, 0.16, 'light_panel');
  k.light(-10.6, 4.9, 16.3, COLOR.amber, 3, 5, {
    floorY: 2.591,
    cone: false,
    groundGlow: false,
  });
  lamp(k, -16, 5.2, 16, COLOR.green, 16, 9);
  for (const x of [-18.1, -12.85])
    mark(k, 'floor_lane_line', x, 24.25, 9, 0.5, quarter, COLOR.amber);
  mark(k, 'floor_pallet_bay', -20.2, 20.6, 3.2, 2.8, 0, COLOR.amber);
  mark(k, 'floor_sector_k09', -20.2, 26.6, 3.2, 1.55, quarter);
  mark(k, 'floor_arrow', -16, 24.8, 1.65, 1.8, 0, '#b4a58b');
  mark(k, 'floor_arrow', -7.4, 20, 1.8, 1.8, -quarter, '#a7aab0');
  mark(k, 'floor_stop', -15, 28.9, 3.5, 0.9, Math.PI, COLOR.amber);
  mark(k, 'manhole', -21.9, 18.6, 1.1, 1.1);
}

function power(k) {
  // Flush perimeter inlays leave both the capsule and the floor grid continuous.
  const left = 3.25,
    right = 5.85,
    front = 18.55,
    back = 21.95,
    band = 0.18;
  for (const rect of [
    R(-6, left, 14, 30),
    R(right, 12, 14, 30),
    R(left, right, 14, front),
    R(left, right, back, 30),
    R(left + band, right - band, front + band, back - band),
  ])
    floor(k, rect, 'run1_quay_floor');
  for (const rect of [
    R(left, right, front, front + band),
    R(left, right, back - band, back),
    R(left, left + band, front + band, back - band),
    R(right - band, right, front + band, back - band),
  ])
    floor(k, rect, 'hazard_stripes_worn');
  roof(k, servers, 7);
  wall(k, 'x', 30.5, -6, 13, 7, 'machine', [], 1);
  wall(k, 'z', 12.5, 14, 30, 7, 'smog_soot_wall', [], 1);
  k.deck(R(6.3, 12, 22, 30), 1.6, 'tread_plate');
  closedRamp(k, vec(1.5, 0, 24), vec(6.3, 1.6, 24), 3);
  for (const z of [22.56, 25.44]) rail(k, 'x', z, 1.5, 6.3, 0, 1.6);
  rail(k, 'x', 22.06, 6.35, 7.96, 1.6);
  rail(k, 'z', 6.35, 25.5, 29.7, 1.6);
  prop(k, 'power_transformer', 8.7, 27.45, 1.6);
  rail(k, 'x', 25.44, 6.3, 11.68, 1.6);
  closedRamp(k, vec(9.75, 1.6, 22), vec(9.75, 3.2, 18), 3.5);
  for (const x of [8.05, 11.45]) rail(k, 'z', x, 18, 22, 3.2, 1.6);
  k.ground(R(7.8, 11.7, 15.6, 18), 3.2, 'steel_grating');
  for (const z of [16, 17.7]) {
    box(k, 9.9, 2.7, z, 4.2, 0.2, 0.2, 'machine');
    box(k, 8.05, 1.3, z, 0.2, 2.6, 0.2, 'metal');
  }
  k.ramp(vec(9.75, 3.2, 15.6), vec(9.75, 3.6, 14), 3.5, 'tread_plate');
  for (const x of [8.05, 11.45]) {
    rail(k, 'z', x, 15.6, 18, 3.2);
    rail(k, 'z', x, 14, 15.6, 3.6, 3.2);
  }
  for (const x of [-1.4, 1.8])
    for (const z of [18.3, x < 0 ? 21.2 : 20.8, x < 0 ? 26.6 : 27.2])
      prop(k, 'wh_server_rack', x, z, 0, 1);
  for (const x of [-3.8, 0.2]) prop(k, 'city_generator', x, 28.8);
  k.deco('wh_wall_terminal', 11.99, 4.2, 16.7, -quarter);
  for (const z of [19.5, 25.8]) k.deco('city_ac_unit', -5.74, 3.8, z, quarter);
  for (const x of [-2.6, 1]) k.deco('city_pipe_run', x, 0, 29.99, Math.PI);
  for (const z of [20, 23.4]) k.deco('city_cable_span', 3.13, 6.75, z, 0, 1.77);
  for (const z of [18.5, 26.6]) {
    k.deco('city_vent_grate', -4.7, 0, z);
    k.fx('steam', -4.7, 0.06, z, 0.65);
  }
  k.hazards.push({
    kind: 'electric_field',
    id: 'substation-arc',
    position: vec(4.55, 1, 20.25),
    size: vec(2.2, 2, 3),
    cycle: { onS: 3, offS: 2.5 },
  });
  k.fx('sparks', 2.51, 1, 19.7, 1.2);
  k.fx('drip', -2.6, 5.9, 29.5);
  // The southern beam terminates before the transformer. Both are tied to the slab.
  for (const [z, end] of [
    [18, 7.25],
    [25, 5.4],
  ]) {
    box(k, (-5.75 + end) / 2, 5.4, z, end + 5.75, 0.24, 0.32, 'machine', {
      ceiling: true,
    });
    for (const x of [-4, end - 0.2])
      box(k, x, 6.26, z, 0.12, 1.48, 0.12, 'trim', { ceiling: true });
    lamp(k, 0, 5.28, z, COLOR.blue, 36, 14);
  }
  for (const [x, z, height] of [
    [3.38, 18.68, 2.5],
    [5.72, 21.82, 2.5],
  ]) {
    box(k, x, height / 2, z, 0.22, height, 0.22, 'machine');
    box(k, x, height - 0.16, z, 0.24, 0.13, 0.24, 'neon_violet');
  }
  k.light(3.38, 2.34, 18.81, COLOR.violet, 22, 8, {
    floorY: 0,
    cone: false,
    groundGlow: false,
    flicker: { pattern: 'buzz', strength: 0.22 },
  });
  box(k, 9.85, 6.2, 16.5, 4.3, 0.22, 0.3, 'machine', { ceiling: true });
  lamp(k, 9.7, 6.09, 16.5, COLOR.amber, 40, 12, 3.2);
  for (const x of [-0.85, 0.85])
    mark(k, 'floor_lane_line', x, 22.6, 10.8, 0.45, quarter, COLOR.blue);
  mark(k, 'floor_arrow', 3.4, 16.1, 2, 2);
  mark(k, 'oil_stain', 7.6, 25.8, 2.3, 1.4, 0, COLOR.warm, 1.6);
}

function calibration(k) {
  // Recess the test channel into the floor tiling so its grating is flush.
  for (const rect of [
    R(-24, -8, -8, -2),
    R(-24, -8, 0, 14),
    R(-24, -19, -2, 0),
    R(-13, -8, -2, 0),
  ])
    floor(k, rect, 'run1_hall_floor');
  floor(k, R(-19, -13, -2, 0), 'steel_grating');
  roof(k, workshop, 6.4);
  wall(k, 'z', -24.5, -8, 14, 6.4, 'tiles_wall', [], 1);
  wall(k, 'x', -8.5, -25, -8, 6.4, 'run1_wall_sheet', [], 1);
  for (const rect of [
    R(-13, -8, -8, -7),
    R(-13, -8.3, -7, -3),
    R(-13, -8, -3, 3),
  ])
    k.ground(rect, 3, 'steel_grating');
  closedRamp(k, vec(-22, 0, -6.4), vec(-15, 3, -6.4), 2.8);
  rail(k, 'x', -5.04, -22, -15, 0, 3);
  rail(k, 'x', -5.04, -15, -13, 3);
  k.ground(R(-15, -13, -7.8, -4.98), 3, 'steel_grating');
  for (const [x, z] of [
    [-12.75, -7.65],
    [-12.75, 2.72],
    [-8.6, 2.72],
  ])
    box(k, x, 1.3, z, 0.32, 2.6, 0.32, 'machine');
  rail(k, 'z', -12.93, -4.85, 2.93, 3);
  rail(k, 'x', 2.93, -12.85, -8.32, 3);
  for (const [x, z, y, turn] of [
    [-19.5, 7.6, 0, 0],
    [-13, 6, 0, 1],
    [-19.5, 3.2, 0, 2],
    [-10.4, 1.8, 3, 2],
  ])
    prop(k, 'wh_workbench_weapons', x, z, y, turn);
  for (const z of [-2.65, 4.7]) prop(k, 'wh_weapon_case_stack', -22.2, z);
  prop(k, 'city_smog_scrubber', -22.2, 12);
  k.deco('city_pipe_run', -20.22, 0, 13.745, Math.PI, 0.73);
  box(k, -20.65, 3.72, 13.45, 1.08, 0.16, 0.18, 'metal');
  prop(k, 'wh_weapon_case_stack', -16.1, 10.25);
  prop(k, 'city_barrier', -16.1, 11.32);
  k.deco('wh_wall_terminal', -10.5, 3.9, -8);
  for (const x of [-18.8, -13.2]) {
    // Dwie osłony w naturalnej proporcji zamiast jednej rozciągniętej ×2.
    for (const z of [-1.95, -0.05])
      box(k, x, 0.55, z, 0.54, 1.1, 1.86, 'machine', { model: 'cover_low' });
    box(k, x, 1.22, -1, 0.36, 0.24, 0.4, 'hivis');
  }
  k.hazards.push(
    {
      kind: 'laser_gate',
      id: 'calibration-beam',
      from: vec(-18.5, 0.8, -1),
      to: vec(-13.5, 0.8, -1),
      cycle: { onS: 2.8, offS: 1.8 },
    },
    {
      kind: 'explosive_barrel',
      id: 'workshop-cell-1',
      position: vec(-21.5, 0, 1.5),
    },
  );
  crates(k, 'crate', [
    [-14.6, 9.38],
    [-18.1, 9.1],
    [-10.1, 10.7],
  ]);
  crates(k, 'crate_small', [
    [-19, 9.2],
    [-11, 10.1],
    [-11.2, 10.7],
  ]);
  k.fx('sparks', -18.45, 0.8, -1, 0.8);
  k.fx('steam', -22.2, 3.95, 11.8, 0.8);
  lamp(k, -16, 6.4, 7, COLOR.warm, 56, 15, 0, undefined, 5);
  lamp(k, -16, 6.4, -4, COLOR.warm, 56, 15, 0, undefined, 5);
  lamp(k, -16, 6.4, -1, COLOR.amber, 18, 9, 0, {
    pattern: 'pulse',
    periodS: 1.8,
  });
  lamp(k, -10.5, 6.4, -5.5, COLOR.amber, 12, 7, 3);
  for (const z of [-3.2, 1.25]) mark(k, 'floor_hazard', -16, z, 5.2, 0.7, 0);
  for (const z of [8.7, 12.1])
    mark(k, 'floor_lane_line', -13.2, z, 9, 0.55, 0, COLOR.amber);
  mark(k, 'floor_arrow', -11.1, 4.5, 2.15, 2.15, -quarter);
  mark(k, 'floor_stop', -9.25, 4.5, 3, 0.8, -quarter);
  mark(k, 'tire_marks', -11.2, 7.8, 3.2, 2.1, quarter);
  mark(k, 'oil_stain', -19, 7.3, 2.3, 1.4);
  mark(k, 'crack_floor', -21, 4.6, 2.4, 1.3);
}

function hallGalleries(k) {
  const deck = (rect) =>
    k.ground(rect, 3.6, 'steel_grating', { thickness: 0.3 });
  // Leave a notch for the transition from the lower workshop gallery.
  deck(R(-8, -4, -13, -7));
  deck(R(-5.8, -4, -7, -3));
  deck(R(-8, -4, -3, 6));
  closedRamp(k, vec(-8.3, 3, -5), vec(-5.8, 3.6, -5), 4);
  deck(R(24, 28.39, -13, 10));
  deck(R(8, 28.39, 10, 14));
  for (const x of [-6, 26]) {
    closedRamp(k, vec(x, 0, -22), vec(x, 3.6, -13), 3.5, 'tread_plate');
    rail(k, 'z', x + (x < 0 ? 1.71 : -1.71), -22, -13, 0, 3.6);
  }
  rail(k, 'z', 27.71, -22, -13, 0, 3.6);
  for (const x of [-4.07, 24.07]) {
    rail(k, 'z', x, -13, -5.08, 3.6);
    rail(k, 'z', x, -1.92, x < 0 ? 5.95 : 9.95, 3.6);
  }
  rail(k, 'x', 5.94, -7.7, -4.2, 3.6);
  rail(k, 'x', 10.06, 8.08, 23.9, 3.6);
  rail(k, 'z', 8.07, 10.1, 13.72, 3.6);
  for (const [x, z] of [
    [-4.35, -12.5],
    [-4.35, 5.6],
    [24.35, -12.5],
    [24.35, 9.6],
    [8.4, 10.4],
    [17.1, 10.4],
  ])
    box(k, x, 1.65, z, 0.32, 3.3, 0.32, 'machine');

  // Raise the crossing only over the freight lanes. The gallery doors stay at 3.6 m.
  // The collision plate spans the gaps between the individual steel bearing bars.
  const bridgeZ = -3.5,
    high = 5.8,
    width = 3;
  for (const [x0, x1, y0, y1] of [
    [-4, 2, 3.6, high],
    [2, 18, high, high],
    [18, 24, high, 3.6],
  ]) {
    if (y0 === y1) {
      k.ground(
        R(x0 + 0.6, x1 - 0.6, bridgeZ - width / 2, bridgeZ + width / 2),
        high,
        'steel_grating',
        { visible: false, thickness: 0.18 },
      );
      for (const start of [x0, x1 - 0.6])
        k.ground(
          R(start, start + 0.6, bridgeZ - width / 2, bridgeZ + width / 2),
          high,
          'steel_grating',
          { thickness: 0.18 },
        );
      for (let i = 3; i < 77; i++)
        box(
          k,
          x0 + (i + 0.5) * 0.2,
          high - 0.055,
          bridgeZ,
          0.066,
          0.11,
          width,
          'steel_grating',
          { instance: true },
        );
      for (const z of [-4.89, -3.5, -2.11])
        box(k, 10, high - 0.16, z, 16, 0.1, 0.1, 'machine');
    } else {
      k.p.ramp({
        from: vec(x0, y0, bridgeZ),
        to: vec(x1, y1, bridgeZ),
        width,
        material: 'steel_grating',
        thickness: 0.18,
      });
    }
    for (const z of [-4.95, -2.05]) {
      rail(k, 'x', z, x0, x1, y0, y1);
    }
  }
  for (const x of [2, 10, 18]) {
    box(k, x, high - 0.27, bridgeZ, 0.22, 0.12, 3.3, 'machine');
    for (const z of [-5.08, -1.92]) {
      box(
        k,
        x,
        (11.46 + high - 0.31) / 2,
        z,
        0.07,
        11.46 - high + 0.31,
        0.07,
        'metal',
      );
      box(
        k,
        x,
        11.55,
        (z - 7) / 2,
        0.16,
        0.18,
        Math.abs(z + 7) + 0.3,
        'machine',
        { ceiling: true },
      );
    }
  }
}

function runway(k) {
  const craneX = 6,
    craneZ = -12;
  for (const side of [-1, 1]) {
    const railX = craneX + side * 7.68;
    const columnX = railX + side * 0.26;
    for (const z of [-37, -31, -25, -19, -14.5, -7, -1, 5, 8]) {
      machineProp(k, 'wh_hall_column', columnX, z, side < 0 ? 0 : 2, [
        [-0.15, 5, 0, 0.62, 10, 0.58],
        [-0.2, 0.1, 0, 1.06, 0.2, 0.84],
      ]);
      box(k, columnX + side * 0.23, 10.69, z, 0.48, 1.38, 0.46, 'metal');
    }
    for (const z of [-35, -29, -23, -17, -11, -5, 1, 7])
      prop(k, 'wh_crane_rail', railX, z, 8.2);
  }
  // Shallow transverse trusses clear the entire crane envelope at 10.9 m.
  for (const z of [-37, -31, -25, -19, -14.5, -7, -1, 5, 8]) {
    box(k, 10, 11.46, z, 36, 0.16, 0.34, 'machine', { ceiling: true });
    box(k, 10, 12.43, z, 36, 0.14, 0.28, 'metal', { ceiling: true });
    for (let i = 0; i < 12; i++) {
      const dy = i % 2 === 0 ? 0.97 : -0.97;
      box(k, -6.5 + 3 * i, 11.945, z, Math.hypot(3, dy), 0.105, 0.15, 'trim', {
        ceiling: true,
        rotation: vec(0, 0, Math.atan2(dy, 3)),
      });
    }
  }
  prop(k, 'wh_overhead_crane', craneX, craneZ, 8.5);
  // Lampy ostrzegawcze suwnicy; ładunek jest częścią mechanizmu `crane-drop`.
  for (const x of [3.4, 8.6])
    lamp(k, x, 8.5, craneZ + 1.2, COLOR.amber, 22, 12);
}

/** Zrzut kontenera z suwnicy i rozłącznik rozdzielni. */
function mechanisms(k) {
  const size = bounds.port_container_20_graphite;
  const dim = vec(
    size.max[0] - size.min[0],
    size.max[1],
    size.max[2] - size.min[2],
  );
  const half = size.max[1] / 2;
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'crane-drop',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(-8, 4.95, -12),
            yaw: quarter,
          },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(5.5, 1.35, -20.381),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(6, 5.5 + half, -12),
            to: vec(6, half + 0.01, -12),
            size: dim,
            model: 'port_container_20_graphite',
            ropeTopY: 8.5,
            shockM: 4,
          },
        ],
      },
      {
        id: 'substation-breaker',
        prompt: 'power',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(3.1, 1.35, 30),
            yaw: Math.PI,
          },
        ],
        effects: [
          {
            kind: 'hazards',
            ids: ['substation-arc', 'calibration-beam'],
            action: 'off',
          },
          { kind: 'lights', area: { x0: -6, x1: 12, z0: 14, z1: 30 } },
        ],
      },
    ],
  });
}

/** Prototyp mecha spięty na lawecie: cel transportu i punkt centralny hali. */
function walker(k) {
  const x = 20.6,
    z = 7.4;
  k.deco('wh_walker', x, 0, z, -quarter);
  // Laweta, nogi, słupy bramy, tors, ramiona i głowica osobno: strzał między nimi przechodzi.
  for (const [x0, x1, y0, y1, z0, z1] of [
    [-1.65, 1.65, 0, 0.72, -3.1, 3.1],
    [-1.25, -0.25, 0.72, 2.6, -1.8, 1.15],
    [0.35, 1.35, 0.72, 2.6, -1.8, 1.15],
    [-1.65, -1.3, 0.72, 2.6, -1.85, -1.35],
    [1.35, 1.7, 0.72, 2.6, -1.85, -1.35],
    [-1.65, 1.7, 0.72, 1.6, 1.6, 2.2],
    [-1.65, -1.3, 1.6, 5.8, 1.6, 2],
    [1.35, 1.7, 1.6, 5.8, 1.6, 2],
    [-1.65, 1.7, 5.4, 5.8, 1.6, 2],
    [-1.65, 1.35, 2.6, 4.2, -1.05, 0.95],
    [-1.65, -0.9, 2.6, 4.2, -2.2, -1.05],
    [0.9, 1.45, 2.6, 4.2, -2, -1.05],
    [-1.65, 1.65, 4.2, 5.1, -0.6, 1.1],
    [-0.85, 0.9, 4.2, 5.1, -1.6, -0.6],
    [-0.8, 0.9, 5.1, 5.8, -1.2, 1.2],
  ])
    box(
      k,
      x + (x0 + x1) / 2,
      (y0 + y1) / 2,
      z + (z0 + z1) / 2,
      x1 - x0,
      y1 - y0,
      z1 - z0,
      'metal',
      { visible: false, walkable: false },
    );
  for (const dx of [-3.1, 1.6])
    postLamp(k, x + dx, z - 4.7, 3.5, COLOR.amber, 22, 9);
}

// Wire-mesh wall of the deposit cage: grating panels between posts with door gaps.
function mesh(k, axis, at, a, b, gaps = [], h = 2.5, corners = true) {
  const runs = [];
  let cursor = a;
  for (const [g0, g1] of [...gaps, [b, b]]) {
    if (g0 > cursor) runs.push([cursor, g0]);
    cursor = g1;
  }
  const put = (mid, y, len, height, depth, material) =>
    axis === 'x'
      ? box(k, mid, y, at, len, height, depth, material)
      : box(k, at, y, mid, depth, height, len, material);
  for (const [s, e] of runs) {
    const n = Math.ceil((e - s) / 1.6);
    for (let i = 0; i <= n; i++)
      if (corners || !((i === 0 && s === a) || (i === n && e === b)))
        put(s + ((e - s) * i) / n, (h + 0.1) / 2, 0.1, h + 0.1, 0.1, 'machine');
    for (let i = 0; i < n; i++) {
      const p0 = s + ((e - s) * i) / n + 0.06,
        p1 = s + ((e - s) * (i + 1)) / n - 0.06;
      put(
        (p0 + p1) / 2,
        (h + 0.25) / 2,
        p1 - p0,
        h - 0.25,
        0.04,
        'steel_grating',
      );
      put((p0 + p1) / 2, 0.125, p1 - p0, 0.25, 0.06, 'machine');
      put((p0 + p1) / 2, h + 0.04, p1 - p0, 0.08, 0.08, 'hivis');
    }
  }
  for (const [g0, g1] of gaps)
    put((g0 + g1) / 2, h - 0.05, g1 - g0, 0.2, 0.14, 'hazard');
}

// Roller belt on a solid frame with a rubber top; cases ride on it.
function belt(k, x0, x1, z, cases = []) {
  const mid = (x0 + x1) / 2,
    len = x1 - x0;
  const model =
    len > 3.1 ? 'wh_belt_long' : len > 2.4 ? 'wh_belt' : 'wh_belt_short';
  k.deco(model, mid, 0, z);
  box(k, mid, 0.45, z, len, 0.9, 1.1, 'metal', { visible: false });
  for (const [x, mat] of cases) {
    box(k, x, 1.1, z, 0.5, 0.5, 0.5, mat);
    box(k, x, 1.365, z, 0.52, 0.03, 0.12, 'hivis', { walkable: false });
  }
}

// Slim post lamp: the arm and the visible lamp head carry the light.
function postLamp(k, x, z, y, color, intensity, range) {
  k.deco('wh_task_lamp', x, 0, z);
  box(k, x, 1.7, z, 0.4, 3.4, 0.4, 'metal', { visible: false });
  k.light(x + 0.75, y - 0.35, z, color, intensity * 1.3, range, { floorY: 0 });
}

// North-west: stilted foreman booth with a window on the hall, ramp access.
function foremanBooth(k) {
  const top = 3.6;
  k.ground(R(-8, -3, -38, -33), top, 'steel_grating', { thickness: 0.3 });
  closedRamp(k, vec(-6.2, 0, -24.5), vec(-6.2, top, -33), 3.5, 'tread_plate');
  rail(k, 'z', -4.49, -33, -24.5, top, 0);
  rail(k, 'z', -3.05, -38, -33, top);
  rail(k, 'x', -33.05, -4.45, -3.05, top);
  for (const [x, z] of [
    [-7.8, -37.8],
    [-3.2, -37.8],
    [-3.2, -33.2],
    [-7.8, -33.4],
  ])
    box(k, x, 1.65, z, 0.34, 3.3, 0.34, 'machine');
  for (const z of [-33.2, -37.8])
    box(k, -5.5, 3.2, z, 4.8, 0.14, 0.14, 'machine');
  wall(
    k,
    'z',
    -4.5,
    -38,
    -34.6,
    6.6,
    'machine',
    [[-37.4, -35.2, 4.5, 5.8, 'glass_clear']],
    0.3,
    top,
  );
  wall(
    k,
    'x',
    -34.6,
    -8,
    -4.5,
    6.6,
    'machine',
    [[-7.5, -5.5, top, 5.75]],
    0.3,
    top,
  );
  k.solid(R(-8, -4.5, -38, -34.6), 6.6, 6.8, 'machine');
  prop(k, 'kz_hacker_desk', -6.3, -37.35, top);
  prop(k, 'off_office_chair', -6.3, -36.35, top, 2);
  prop(k, 'kz_snacks', -4.95, -35.05, top, 3);
  poster(k, 'robot', -7.98, top + 1.5, -35.2, quarter, 1.2);
  lamp(k, -6.33, 6.6, -36.375, COLOR.warm, 17, 8, top);
  lamp(k, -5.5, 3.3, -36.05, COLOR.amber, 8, 5);
  mark(k, 'floor_hazard', -6.2, -23.8, 3.4, 0.7, 0);
  mark(k, 'floor_lane_line', -6.2, -26.8, 4.5, 0.4, quarter, COLOR.amber);
}

// Two sorting lines with scanner gates, a walking lane between them.
function sortingLine(k) {
  belt(k, -3, -0.2, -28, [[-2.1, 'container_ochre']]);
  scanner(k, 1.6, -28);
  belt(k, 3.4, 6.25, -28, [
    [4.6, 'container_graphite'],
    [5.4, 'container_ochre'],
  ]);
  box(k, 6.3, 0.45, -28, 0.1, 0.9, 0.98, 'hazard');
  belt(k, -2.6, 0.8, -34.4, [[-1.4, 'container_graphite']]);
  scanner(k, 2.6, -34.4);
  belt(k, 4.4, 6.45, -34.4, [[5.2, 'container_ochre']]);
  box(k, 6.5, 0.45, -34.4, 0.1, 0.9, 0.98, 'hazard');
  prop(k, 'wh_weapon_case_stack', 7.15, -27.35);
  prop(k, 'wh_weapon_case_stack', 7.35, -34.4);
  postLamp(k, -1.0, -30.6, 3.3, COLOR.warm, 14, 7);
  postLamp(k, 5.3, -29.4, 3.3, COLOR.amber, 12, 7);
  prop(k, 'city_barrier', 8.3, -31, 0, 0);
  prop(k, 'city_barrier', 11.7, -31, 0, 0);
  mark(k, 'floor_hazard', 1.6, -26.7, 4.4, 0.6, 0);
  mark(k, 'floor_hazard', 2.6, -35.7, 4.4, 0.6, 0);
  mark(k, 'floor_lane_line', -4.15, -31.2, 2.9, 0.45, 0, COLOR.amber);
}

// Open dock lane to the exit: cones, bollards, lane lines, high-bay lamps.
function dockLane(k) {
  for (const [x, z] of [
    [7.6, -35.6],
    [12.4, -35.6],
    [7.9, -32.8],
    [12.1, -32.8],
  ])
    k.deco('city_traffic_cone', x, 0, z);
  for (const x of [7.5, 12.5]) prop(k, 'port_bollard', x, -37.2);
  for (const z of [-30, -25.6])
    mark(k, 'floor_arrow', 10, z, 1.8, 2.1, 0, '#b4a58b');
  mark(k, 'floor_hazard', 10.1, -34.4, 3.4, 0.7, 0);
  mark(k, 'floor_lane_line', 7.2, -31, 14, 0.45, quarter, COLOR.green);
  mark(k, 'floor_lane_line', 12.8, -31, 14, 0.45, quarter, COLOR.green);
  mark(k, 'tire_marks', 10, -33, 3.2, 2.2, quarter);
  mark(k, 'manhole', 9, -23.3, 1.1, 1.1);
  lamp(k, 6, 11.38, -25, COLOR.warm, 52, 22);
  lamp(k, 0, 11.38, -31, COLOR.warm, 50, 22);
  lamp(k, 10, 11.38, -31, COLOR.warm, 52, 22);
  lamp(k, -3.25, 11.38, -25, COLOR.warm, 40, 20);
}

// Weapons deposit cage: an island of cover behind wire mesh.
function depositCage(k) {
  const x0 = 15,
    x1 = 18.2,
    z0 = -38,
    z1 = -31.6;
  // Dach powyżej skoku z balustrady podnośnika: niżej gracz stałby na nim poza zasięgiem wrogów.
  const h = 4;
  mesh(k, 'z', x0, z0, z1, [[-35.9, -34]], h);
  mesh(k, 'z', x1, z0, z1, [], h);
  mesh(k, 'x', z1, x0, x1, [[16, 17.6]], h, false);
  box(
    k,
    (x0 + x1) / 2,
    h + 0.13,
    (z0 + z1) / 2,
    x1 - x0,
    0.06,
    z1 - z0,
    'steel_grating',
  );
  prop(k, 'wh_weapon_case_stack', 17.5, -35.1, 0, 1);
  prop(k, 'wh_workbench_weapons', 16.05, -33.1, 0, 1);
  k.arena.block({
    position: vec(17.4, 0.5, -33.1),
    size: vec(1, 1, 1),
    model: 'crate',
    material: 'container_graphite',
  });
  k.arena.block({
    position: vec(17.4, 1.25, -33.1),
    size: vec(0.5, 0.5, 0.5),
    model: 'crate_small',
    material: 'container_graphite',
  });
  box(k, 16.6, h + 0.08, -34.8, 1.1, 0.06, 0.16, 'light_panel');
  k.light(16.6, h - 0.1, -34.8, COLOR.amber, 7, 7, {
    floorY: 0,
    cone: false,
    groundGlow: false,
  });
  mark(k, 'floor_pallet_bay', 16.6, -34.8, 3, 5.4, 0, COLOR.amber);
  mark(k, 'floor_stop', 16.8, -30.6, 3.2, 0.8, 0, COLOR.amber);
}

// Container canyon between a two-high stack and the trailer.
function containerYard(k) {
  prop(k, 'port_container_20_olive', 20, -34.9, 0, 1);
  prop(k, 'port_container_20_graphite', 20, -28.8, 0, 1);
  prop(k, 'port_container_20_ochre', 20, -34.9, 2.591, 1);
  // Drugi poziom także tu: z podnośnika dałoby się wskoczyć na dach i strzelać bezkarnie.
  prop(k, 'port_container_20_navy', 20, -28.8, 2.591, 1);
  lamp(k, 23.8, 11.38, -31, COLOR.warm, 40, 20);
  mark(k, 'floor_lane_line', 23.9, -31.5, 11, 0.5, quarter, COLOR.amber);
  mark(k, 'floor_hazard', 23.9, -25.3, 2.4, 0.6, 0);
}

// Trailer docked along the east wall, walkable through the open rear.
function trailerBay(k) {
  const x0 = 25.2,
    x1 = 27.6,
    z0 = -37.6,
    z1 = -27;
  k.ground(R(x0, x1, z0, z1), 1.2, 'tread_plate', { thickness: 0.2 });
  k.solid(R(x0, x1, z0, z1), 0, 1, 'container_graphite');
  box(k, 26.4, 0.85, -32.3, 0.3, 0.35, 10.5, 'machine');
  for (const x of [25.05, 27.7])
    for (const z of [-29.5, -30.8]) box(k, x, 0.5, z, 0.3, 1, 1, 'rubber');
  for (const x of [25.5, 27.3]) box(k, x, 0.5, -35, 0.15, 1, 0.15, 'machine');
  for (const [a, b] of [
    [x0, x0 + 0.12],
    [x1 - 0.12, x1],
  ])
    k.solid(R(a, b, z0, z1), 1.2, 3.5, 'run1_wall_sheet');
  k.solid(R(x0, x1, z0, z0 + 0.15), 1.2, 3.5, 'run1_wall_sheet');
  k.solid(R(x0, x1, z0, z1), 3.5, 3.62, 'machine');
  k.solid(R(x0 + 0.12, x1 - 0.12, z1 - 0.12, z1), 3.38, 3.5, 'hazard');
  // The door canopy covers the upper part of the ramp, where a jump could reach the roof.
  k.solid(R(x0, x1, z1, -25.1), 3.5, 3.62, 'machine');
  for (const x of [x0 + 0.06, x1 - 0.06])
    box(k, x, 1.75, -25.19, 0.12, 3.5, 0.12, 'machine');
  k.ramp(vec(26.4, 0, -23.6), vec(26.4, 1.2, z1), 2.2, 'tread_plate');
  prop(k, 'wh_weapon_case_stack', 26.4, -36.6, 1.2, 1);
  box(k, 27.15, 1.45, -35.1, 0.5, 0.5, 0.5, 'container_ochre');
  // Szczelina między przenośnikiem a ścianą: gracz by wszedł, wróg nie.
  box(k, 27.99, 1.74, -32.4, 0.78, 3.48, 10.3, 'container_graphite');
  box(k, 26.4, 3.45, -25.2, 1.1, 0.1, 0.16, 'light_panel', { walkable: false });
  k.light(26.4, 3.12, -25.2, COLOR.amber, 12, 7, {
    floorY: 1.2 * (25.2 - 23.6) / (-z1 - 23.6),
    groundGlow: false,
  });
  // Wnętrze naczepy świeci samo: jest za wąskie na lampę w przepisowej odległości od ścian.
  for (const z of [-35.5, -31.5, -28.5])
    box(k, 26.4, 3.43, z, 1.1, 0.08, 0.16, 'light_panel');
  for (const x of [x0 + 0.15, x1 - 0.15])
    box(k, x, 3.3, -32.3, 0.05, 0.06, 9.8, 'light_panel');
  for (const z of [-36.5, -32, -28.5])
    box(k, 25.14, 3.0, z, 0.08, 0.14, 0.3, 'neon_amber');
  mark(k, 'floor_stop', 23.7, -24, 1.8, 0.7, 0, COLOR.amber);
  mark(k, 'oil_stain', 26.4, -24.6, 2.4, 1.6);
}

// Scissor lift raised to 1.6 m with a pallet on top, reached by a ramp.
function scissorLift(k) {
  k.ramp(vec(10.6, 0, -28.1), vec(15, 1.6, -28.1), 2, 'tread_plate');
  for (const z of [-29.06, -27.14]) rail(k, 'x', z, 10.6, 15, 0, 1.6);
  k.ground(R(15, 18.2, -29.2, -27), 1.6, 'tread_plate', { thickness: 0.2 });
  box(k, 16.6, 0.125, -28.1, 2.8, 0.25, 2.1, 'machine');
  for (const z of [-28.95, -27.25]) {
    box(k, 16.6, 0.8, z, 2.6, 0.1, 0.12, 'hivis', {
      rotation: vec(0, 0, 0.395),
    });
    box(k, 16.6, 0.8, z + 0.2, 2.6, 0.1, 0.12, 'hivis', {
      rotation: vec(0, 0, -0.395),
    });
  }
  rail(k, 'x', -29.12, 15.1, 18.1, 1.6);
  rail(k, 'x', -27.08, 15.1, 18.1, 1.6);
  rail(k, 'z', 18.12, -29.1, -27.1, 1.6);
  prop(k, 'kz_loot_crates', 17.5, -28.5, 1.6);
  box(k, 15.6, 2.35, -29.05, 0.1, 1.5, 0.1, 'machine');
  box(k, 15.6, 3.2, -29.05, 0.22, 0.22, 0.22, 'neon_amber');
  k.light(15.6, 3.2, -28.9, COLOR.amber, 14, 7, {
    floorY: 1.6,
    cone: false,
    groundGlow: false,
    flicker: { pattern: 'pulse', periodS: 1.4 },
  });
  mark(k, 'floor_hazard', 16.6, -26.78, 3.2, 0.42, 0);
}

// A toppled rack; its load is strewn across the floor.
function spilledRack(k) {
  // Regał leży płasko: wejdzie na niego i gracz, i wróg.
  k.arena.block({
    position: vec(17.6, 0.55, -23.8),
    size: vec(2.4, 1.1, 3.4),
    rotation: vec(0, quarter, 0),
    model: 'ab_rack_low_toppled',
    material: 'metal',
    instance: true,
  });
  prop(k, 'trm_crate_secure', 20.2, -23.6, 0, 1);
  crates(k, 'crate_small', [
    [15.2, -23.2],
    [19, -22.3],
  ]);
  prop(k, 'trm_crate_long', 16.4, -26.1);
  mark(k, 'oil_stain', 17.4, -24.2, 3.4, 2.2);
  mark(k, 'crack_floor', 18, -23, 2.6, 1.3);
  mark(k, 'floor_hazard', 17.5, -21.5, 6, 0.6, 0);
}

// Forklift charging stalls under the east gallery, nose to the lanes.
function chargingStation(k) {
  for (const z of [1.8, 6.2]) {
    forklift(k, 25.75, z, 1);
    box(k, 26.72, 0.7, z, 0.3, 1.4, 0.4, 'machine');
    box(k, 26.72, 1.5, z, 0.32, 0.18, 0.26, 'neon_amber');
    k.light(26.45, 1.62, z, COLOR.amber, 3, 4, {
      floorY: 0,
      groundGlow: false,
    });
    mark(k, 'floor_pallet_bay', 25.75, z, 1.7, 3.3, 0, COLOR.amber);
  }
  mark(k, 'floor_stop', 24.5, 4, 3.2, 0.8, -quarter, COLOR.amber);
}

function northYard(k) {
  foremanBooth(k);
  sortingLine(k);
  dockLane(k);
  depositCage(k);
  containerYard(k);
  trailerBay(k);
  scissorLift(k);
  spilledRack(k);
  chargingStation(k);
}

/** Instalacje, plakaty i wyposażenie ścian: bez nich blachy hali i kafle śluzy są puste. */
function fittings(k) {
  const run = (x, y, z, turn) => k.deco('wh_wall_run', x, y, z, turn * quarter);
  const ceiling = (x, y, z, turn = 0) =>
    k.deco('wh_ceiling_run', x, y, z, turn * quarter);
  // Śluza ochrony.
  for (const z of [18, 26]) wallRun(k, -24, 0.2, z, 1);
  for (const z of [18, 26]) ceiling(-20.6, 5.2, z, 1);
  ceiling(-10.4, 5.2, 26, 1);
  k.deco('res_cctv_monitor_wall', -21.3, 1.15, 14.26);
  prop(k, 'lab_security_desk', -21.3, 16.6, 0, 2);
  prop(k, 'lab_locker_bank', -22.6, 29.6, 0, 2);
  poster(k, 'helmet', -20.4, 2.3, 29.98, Math.PI);
  poster(k, 'days', -18.6, 2.3, 29.98, Math.PI);
  poster(k, 'hands', -11.6, 2.3, 29.98, Math.PI);
  // Rozdzielnia.
  run(12, 3.2, 25, 3);
  run(-1.6, 3, 30, 2);
  run(7.4, 3.3, 30, 2);
  run(-5.75, 2.8, 26, 1);
  ceiling(-2, 7, 21.4);
  ceiling(6, 7, 21.4);
  for (const x of [-4.9, -3.3]) prop(k, 'kz_switchgear', x, 14.7);
  poster(k, 'hands', -1.2, 2.2, 14.27, 0);
  // Warsztat.
  wallRun(k, -24, 0.2, 9.9, 1);
  run(-24, 2.6, -3.9, 1);
  for (const z of [10, 2]) ceiling(-20.4, 6.4, z, 1);
  ceiling(-11.4, 6.4, 9.6, 1);
  for (const z of [0, 2.4])
    prop(k, 'res_tactical_gun_cabinet', -23.55, z, 0, 1);
  prop(k, 'kz_tool_wall', -8.52, 11.9, 0, 3);
  prop(k, 'kz_ammo_bench', -12.6, 13.35, 0, 2);
  poster(k, 'days', -8.27, 2.3, 9, -quarter);
  // Hala: bramy doków, bok naczepy, instalacje nad galerią i pod stropem.
  k.deco('wh_gate_08', 0.4, 0, -38);
  k.deco('wh_gate_10', 24.95, 0, -38);
  box(k, 23.6, 2.3, -37.8, 2.9, 4.6, 0.4, 'metal', { visible: false });
  // Słupki chroniące ościeża bram.
  for (const x of [-2.55, 3.4, 22])
    box(k, x, 0.55, -37.3, 0.3, 1.1, 0.4, 'metal', {
      visible: false,
      walkable: false,
    });
  k.deco('wh_trailer_side', 25.2, 0, -32.3, -quarter);
  for (const z of [-30, -21.6, -13.2]) run(-8, 6.7, z, 1);
  wallRun(k, 18, 3.6, 13.75, 2);
  box(k, 0.4, 2.3, -37.8, 5.4, 4.6, 0.4, 'metal', { visible: false });
  poster(k, 'hands', 23.3, 5.3, 13.73, Math.PI, 1.8);
  k.deco('wh_carousel', 16.3, 0, -37.08);
  box(k, 16.3, 3.8, -37.2, 3.3, 7.6, 1.6, 'metal', {
    visible: false,
    walkable: false,
  });
  // Koniec wschodniej galerii: podręczny magazyn i hydrant.
  prop(k, 'kz_parts_shelf', 26.7, 13.42, 3.6, 2);
  k.deco('kz_hose_reel', 28, 4.7, 11.8, -quarter);
  // Ściana warsztatu nad antresolą.
  k.deco('wh_wall_run', -16, 3.35, -8, 0, 0.72);
  poster(k, 'helmet', -12.1, 4.6, -7.98, 0);
  for (const z of [4.6, -10.4]) {
    wallRun(k, 28, 3.6, z, 3);
  }
  // Instalacje pod galerią kończą się przed ładowarkami wózków.
  for (const z of [-9.6, -3, 10.1]) {
    wallRun(k, 28, 0.1, z, 3, 0.8);
    k.deco('wh_ceiling_lamp', 26, 2.85, z);
    // Światło należy do pasa pod galerią: z hali nie zabiera miejsca innym lampom.
    k.light(26, 2.1, z, COLOR.warm, 22, 11, {
      floorY: 0,
      cone: false,
      groundGlow: false,
      priority: 2,
      visibleFrom: { x0: 20.5, x1: 28.4, z0: -21, z1: 13.7 },
    });
  }
  // Żebra blachy pocięłyby plakat, dlatego wisi na płycie.
  for (const [id, z] of [
    ['helmet', -11.9],
    ['hands', 6.1],
  ]) {
    box(k, 27.96, 1.9, z, 0.3, 1.75, 1.25, 'machine', { walkable: false });
    poster(k, id, 27.8, 1.9, z, -quarter);
  }
  prop(k, 'wh_weapon_case_stack', 27.1, -17.4, 0, 1);
  // Paletyzator PP-4 między liniami sortowania.
  k.deco('wh_palletizer', 2.2, 0, -31.1);
  // Osłona strefy robota domyka szczeliny przy taśmach: gracz by się w nich schował przed wrogami.
  mesh(k, 'x', -28.76, 0, 4.4, [], 1.8);
  mesh(k, 'z', 0, -30.4, -28.68, [], 1.8, false);
  mesh(k, 'z', 4.4, -29.9, -28.68, [], 1.8, false);
  box(k, 2.2, 0.5, -33.46, 4.5, 1, 0.66, 'machine');
  for (const [x, z, w, h, d] of [
    [2.2, -31.4, 1.9, 4, 2],
    [0.85, -29.75, 1.4, 1.6, 0.9],
    [3.6, -29.75, 1.4, 0.7, 0.9],
    [2.2, -33, 4.5, 1.9, 0.14],
    [0, -31.75, 0.14, 1.9, 2.5],
    [4.4, -31.75, 0.14, 1.9, 2.5],
    [4.4, -30.14, 0.46, 1.1, 0.4],
  ])
    box(k, x, h / 2, z, w, h, d, 'metal', { visible: false, walkable: false });
  poster(k, 'robot', 12.6, 5.3, 13.73, Math.PI, 1.8);
  poster(k, 'helmet', 12.78, 2.2, -37.98, 0, 1.18);
}

/** Świetliki: chłodna poświata nocy tnie bursztyn lamp wysokiego składowania. */
function skylights(k) {
  for (const [x, z] of [
    [6, 2],
    [21.4, 1.2],
    [2.6, -27.8],
    [16.4, -22],
  ]) {
    k.deco('kz_skylight', x, 11.88, z);
    k.setPieces.push({
      kind: 'lightShaft',
      position: vec(x, 5.95, z),
      size: vec(3, 11.9, 3),
      color: '#b4c2f0',
      intensity: 0.9,
    });
    k.light(x, 5.4, z, COLOR.blue, 24, 9, { groundGlow: false, floorY: 0 });
  }
}

function dispatch(k) {
  floor(k, R(-8, 28.39, -38, -16), 'quay_concrete');
  floor(k, R(8, 12, -39, -38), 'tread_plate');
  doorLanding(k, 10, -38.5, -1);
  for (const [left, right, mat] of [
    [-8, 2, 'run1_hall_floor'],
    [2, 10, 'concrete'],
    [10, 28.39, 'run1_hall_floor'],
  ])
    floor(k, R(left, right, -16, 14), mat);
  roof(k, R(-8, 28.39, -38, 14), 12.5);
  wall(k, 'x', -38.5, -9, 29, 12.5, 'run1_wall_sheet', [[8, 12, 0, 3]], 1);
  k.solid(R(28, 28.73, -38, 12), 10, 12.5, 'run1_wall_sheet', {
    model: 'wall_segment',
  });
  // The liner is recessed behind the relief of the visible shell panels.
  k.solid(R(28.39, 28.73, -38, 12), 0, 10, 'run1_wall_sheet');
  wall(k, 'z', 28.5, 12, 14, 12.5, 'run1_wall_sheet', [], 1);
  wall(k, 'z', -8.5, -38, -8.25, 12.5, 'run1_wall_sheet', [], 1);
  wall(k, 'z', -8, -8.25, 14, 12.5, 'run1_wall_sheet', [
    [-7.01, -2.99, 2.67, 6.2],
    [-2, 1.25, 3.25, 5.05, 'glass_clear'],
    [2, 7, 0, 3.45],
  ]);
  wall(k, 'x', 14, -8, 29, 12.5, 'run1_wall_sheet', [
    [1, 5, 0, 3.45],
    [7.9, 11.65, 3.15, 6.25],
  ]);
  // The shutter is raised on the tall hall face of the workshop opening.
  k.deco('city_shutter', -7.747, 3.65, 4.5, quarter);
  for (const z of [-33, -27, -21, -15, -9, -3, 3, 9]) {
    k.deco('port_warehouse_shell_panel', 28.73, 0, z, -quarter);
  }
  hallGalleries(k);
  runway(k);
  northYard(k);

  for (const x of [0, 12])
    for (const z of [-17, -13, -9, 4, 8])
      for (const side of [-1, 1])
        prop(k, 'wh_pallet_rack', x + 0.6 * side, z, 0, side);
  for (const [x, z, turn] of [
    [4.2, 3.6, 0],
    [19.6, -1.8, 1],
    [16.5, -21, 2],
  ])
    forklift(k, x, z, turn);
  prop(k, 'city_crates', 5.2, -1.4);
  prop(k, 'city_barrier', 5.25, -2.283);
  crates(k, 'crate', [[6.5, -1.5]]);
  for (const [x, color] of [
    [0, COLOR.amber],
    [12, COLOR.green],
  ]) {
    box(k, x, 4.25, -7.03, 1.96, 0.94, 0.14, 'machine');
    k.neon('arrow', x, 4.25, -6.94, 1.8, 0.78, 0, color, 0);
  }
  for (const z of [-20.2, -16.6]) k.deco('city_pipe_run', -8, 0, z, quarter);
  prop(k, 'port_container_40_navy', 2.25, -21.6);
  walker(k);
  prop(k, 'port_container_20_navy', 20.5, -13.719, 0, 0, { walkable: true });
  prop(k, 'build_precast_stack', 19, -8.2, 0, 0, { walkable: true });
  for (const x of [17.53, 23.47]) rail(k, 'z', x, -14.9, -12.54, 2.591);
  rail(k, 'x', -14.89, 17.57, 23.43, 2.591);
  rail(k, 'x', -12.54, 17.57, 18.59, 2.591);
  rail(k, 'x', -12.54, 21.41, 23.43, 2.591);
  rail(k, 'z', 16.06, -9.34, -7.06, 1.6);
  rail(k, 'x', -7.06, 16.1, 21.96, 1.6);
  rail(k, 'x', -9.34, 16.1, 18.56, 1.6);
  rail(k, 'x', -9.34, 21.44, 21.96, 1.6);
  k.ramp(vec(26.5, 0, -8.2), vec(22, 1.6, -8.2), 2.2, 'tread_plate');
  for (const z of [-9.26, -7.14]) rail(k, 'x', z, 22, 26.5, 1.6, 0);
  k.p.ramp({
    from: vec(20, 1.6, -9.403),
    to: vec(20, 2.591, -12.5),
    width: 2.8,
    thickness: 0.16,
    material: 'tread_plate',
  });
  for (const x of [18.64, 21.36]) rail(k, 'z', x, -12.5, -9.403, 2.591, 1.6);
  for (const [x, z] of [
    [7.5, 2],
    [2.9, -6],
    [18.9, 2.3],
    [21.4, -18.2],
    [9.1, 12.2],
    [-3.7, 11.6],
  ])
    prop(k, 'wh_weapon_case_stack', x, z);
  for (const [x, z] of [
    [15.2, 12.2],
    [17.6, 11.6],
    [-2.5, 3.2],
    [20.7, -16.5],
  ])
    prop(k, 'city_crates', x, z);
  for (const [x, z] of [
    [0, 10.55],
    [12, -20.1],
    [12, 11.1],
    [0, -19.45],
  ])
    prop(k, 'city_barrier', x, z);
  for (const [x, z] of [
    [6.65, -18.5],
    [15.75, -16.5],
  ])
    prop(k, 'city_highway_barrier', x, z);
  crates(k, 'crate', [
    [5.8, 11],
    [6.8, 11],
    [16.2, 10.2],
    [22, 1.7],
    [15.3, -9.25],
    [7.6, -8.2],
  ]);
  crates(k, 'crate_small', [
    [5.8, 12.2],
    [7, 12.2],
    [15.7, 11.1],
    [22.9, 1.3],
    [7.1, -7.3],
  ]);
  k.hazards.push(
    {
      kind: 'explosive_barrel',
      id: 'hall-fuel-south',
      position: vec(6, 0, 9.5),
    },
    {
      kind: 'explosive_barrel',
      id: 'hall-fuel-north',
      position: vec(14.5, 0, -18.5),
    },
  );
  for (const [x, z] of [
    [-3.25, -14.5],
    [-3.25, 5],
    [16.5, -14.5],
    [18, 5],
  ])
    lamp(k, x, 11.38, z, COLOR.warm, 45, 22);
  for (const z of [5, -19])
    lamp(k, 6, 11.38, z, COLOR.warm, 58, 24, 0, undefined, 6);
  for (const x of [2.5, 22.2]) {
    box(k, x, 8.65, -36.5, 0.3, 0.24, 3, 'machine', { ceiling: true });
    lamp(k, x, 8.53, -35.4, COLOR.warm, 17, 16);
  }
  for (const x of [5.5, 15.75]) {
    box(k, x, 5.53, -3.5, 1.85, 0.12, 0.64, 'machine');
    lamp(k, x, 5.47, -3.5, COLOR.warm, 44, 14);
  }
  // Shelf-front task lights face the central aisle below the high-bay wash.
  for (const x of [1.2, 10.8]) {
    const side = x === 1.2 ? 1 : -1;
    for (const z of [2.08, -14.92]) {
      box(k, x + side * 0.49, 4.05, z, 1.14, 0.12, 0.48, 'machine');
      box(k, x + side * 0.91, 3.94, z, 0.23, 0.1, 0.44, 'light_white');
      k.light(x + side * 1.04, 3.88, z, COLOR.warm, 8, 7, {
        floorY: 0,
        groundGlow: false,
      });
    }
  }
  for (const x of [-6.05, 26]) {
    lamp(k, x, 3.3, 1.5, COLOR.warm, 6, 5);
    lamp(k, x, 11.38, -7, COLOR.blue, 22, 14, 3.6);
  }
  // Segments A B C D F G of a seven-segment nine, with slight gaps at the bends.
  // The digit is scaled up so it reads from the far end of the hall.
  const gs = 1.35,
    gy = 3.9,
    gap = 0.7 * gs;
  for (const y of [gy, gy + gap, gy + 2 * gap])
    box(k, 10, y, -37.93, 1.03 * gs, 0.12 * gs, 0.14, 'neon_green');
  for (const [x, y] of [
    [10 - 0.56 * gs, gy + 1.5 * gap],
    [10 + 0.56 * gs, gy + 1.5 * gap],
    [10 + 0.56 * gs, gy + 0.5 * gap],
  ])
    box(k, x, y, -37.93, 0.12 * gs, 0.56 * gs, 0.14, 'neon_green');
  box(k, 10, 6.55, -36.98, 4.7, 0.24, 2.04, 'machine');
  lamp(k, 10, 6.43, -36.35, COLOR.green, 19, 9);
  k.deco('wh_wall_terminal', 21.8, 1.3, 13.75, Math.PI);
  for (const [x, z] of [
    [-3.7, -17.5],
    [21.5, -22.3],
    [8.2, 4.8],
  ]) {
    k.deco('city_vent_grate', x, 0, z);
    k.fx('steam', x, 0.08, z, 0.6);
  }
  k.fx('sparks', -1.68, 8.84, -12.9, 0.7);
  k.fx('drip', -1.68, 8.2, 2.7, 0.5);
  for (const x of [2.2, 9.8, 15.1, 22.8])
    for (const z of [-13.2, -3.3, 6.6])
      mark(k, 'floor_lane_line', x, z, 9.85, 0.65, quarter, COLOR.amber);
  for (const [x, z, w] of [
    [18.9, 2.3, 3.05],
    [9.1, 12.2, 3.05],
    [20.6, 7.4, 3.7],
  ])
    mark(k, 'floor_pallet_bay', x, z, w, 3.25, 0, '#c0a877');
  mark(k, 'oil_stain', 7.5, 2, 2.2, 1.2);
  mark(k, 'tire_marks', 21.4, -18.2, 3.1, 1.8, quarter);
  mark(k, 'crack_floor', -3.7, 11.6, 2.6, 1.3);
  for (const [x, z] of [
    [6, -14],
    [6, -10],
    [10, -19.8],
  ])
    mark(k, 'floor_hazard', x, z, 6.4, 0.7, 0);
  for (const [x, z] of [
    [6, 5.3],
    [6, -3.6],
    [10, -21.1],
  ])
    mark(k, 'floor_arrow', x, z, 1.8, 2.1, 0, '#b4a58b');
  for (const [x, z] of [
    [-3.4, 4.5],
    [16.6, -20.8],
    [5.2, 8],
    [22, -3.2],
  ])
    mark(k, 'tire_marks', x, z, 3.8, 2.2, quarter);
  for (const [x, z] of [
    [4.2, 3.6],
    [16.5, -21],
  ])
    mark(k, 'oil_stain', x, z, 3, 1.75);
  mark(k, 'floor_stop', 10, -36.6, 3.8, 0.8, 0, COLOR.green);
  mark(k, 'floor_sector_k09', 6, -17, 3.2, 1.4, 0, COLOR.green);
  mark(k, 'crack_floor', -5, 8.6, 2.4, 1.2);
  mark(k, 'manhole', 20.2, -20.5, 1.1, 1.1);
}

export default function generate() {
  const k = createRunRoom({
    id: 'run1',
    name: 'Magazyn Kurogane Arms',
    weather: 'kuroganeWarehouse',
    openingPad: 0,
    theme: 'kuroganeWarehouse',
    bounds: R(-24, 28, -38, 30),
    startX: -15,
    exitX: 10,
  });
  k.arena.arenaMeta({ navigationCellM: 0.5, navigationClearanceM: 0.4 });
  security(k);
  power(k);
  calibration(k);
  dispatch(k);
  fittings(k);
  mechanisms(k);
  skylights(k);
  k.arena.roomMeta({
    doors: [
      ['entry', -15, 30.5],
      ['exit', 10, -38.5],
    ].map(([role, x, z]) => ({
      id: role,
      role,
      position: vec(x, 1.5, z),
      size: vec(4, 3, 1),
    })),
  });
  for (const [x, z] of [
    [-20, 12.2],
    [-3, 22.7],
    [0, 26],
    [0, 17],
    [-20, 10],
    [-12.65, 3.85],
    [-22.7, -4.1],
    [-3, 9],
    [6, 6],
    [16, 8],
    [-3, -5],
    [17, -5],
    [5, -16],
    [19, -20],
    [6.3, -31.9],
    [23.5, -31],
    [11.5, -24.2],
  ])
    k.arena.spawn(vec(x, 0, z));
  // Nocna zmiana magazynu: pracownicy przy stołach z bronią, skrzyniach i wózku; przy alarmie chowają się za regałami.
  k.civilians.push({
    id: 'terminalWorker',
    position: vec(-19.5, 0, 1.85),
    yaw: 0,
  });
  k.civilians.push({
    id: 'terminalWorker',
    position: vec(-14.4, 0, 10.9),
    yaw: -1.57,
  });
  k.civilians.push({
    id: 'terminalWorker',
    position: vec(9.05, 0, -34.4),
    yaw: -1.57,
  });
  k.civilians.push({
    id: 'terminalWorker',
    position: vec(18.9, 0, 3.8),
    yaw: 3.14,
  });
  k.civilians.push({
    id: 'terminalWorker',
    position: vec(24.8, 0, 4),
    yaw: -1.57,
  });
  k.civilians.push({
    id: 'terminalWorker',
    position: vec(-9.65, 0, 17.92),
    yaw: 3.14,
  });
  for (const [x, z] of [
    [-2.1, -13],
    [9.9, -17],
    [14.1, -13],
    [2.25, -23.72],
    [23.4, 9.2],
    [17.6, 13.13],
    [-2.5, 1.67],
    [-11.5, 20.3],
  ])
    k.hideSpots.push(vec(x, 0, z));
  k.finish({
    points: [
      ['A', -19, 0, 18],
      ['B', 0, 0, 17],
      ['C', 6, 0, 6],
    ],
    zones: [
      ['Śluza ochrony', guardRoom, 'interior'],
      ['Rozdzielnia', servers, 'dense'],
      ['Warsztat kalibracji', workshop, 'interior'],
      ['Hala składowania', hall, 'high'],
    ],
    maxAlive: 10,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 22 },
  });
  k.arena.arenaMeta({ navigationCellM: 0.5 });
  // Kieszeń za stołem i kratą: gracz wskakiwał i nie mógł wyjść, teraz stoi tam skrzynia.
  box(k, 4.8, 0.7, -29.0, 0.68, 1.4, 0.86, 'container_graphite');
  box(k, 4.8, 1.41, -29.0, 0.7, 0.04, 0.12, 'hivis');
  finishRun(k.arena, 'run1');
  fitBodies(k, { only: ['wh_pallet_rack', 'power_transformer', 'kz_hacker_desk', 'wh_workbench_weapons'] });
  return k.arena;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run1.json', import.meta.url),
    ),
  );
