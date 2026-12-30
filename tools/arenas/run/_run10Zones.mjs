// Mapa run10 „Skład 7”: konstrukcje i wyposażenie stref H1–H6 (kolizje, modele, spawny).
// Plik z prefiksem `_` nie jest generatorem.
import { createPlacer, spans } from './_run3Kit.mjs';
import { Box3, Euler, Matrix4, Vector3 } from 'three';
import {
  R,
  vec,
  box,
  deck,
  Q,
  dims,
  span,
  rng,
  stairsSolid,
  railing,
  hallWall,
  floor,
  roof,
  truss,
  COLUMN_X,
  COLUMN_Z,
  HOLES,
  X0,
  X1,
  Z0,
  Z1,
  FX,
  FZ,
} from './_run10Kit.mjs';

/** Prostokąty stref (tabela §2 dokumentu); H4 nakłada się na H2/H3, więc kolejność w `zoneOf` ma znaczenie. */
export const ZONES = [
  ['Doki załadunkowe', 'h1', R(-30, 30, 18, 42), 'open'],
  ['Aleje wysokiego składu', 'h2', R(-30, 0, -24, 18), 'high'],
  ['Niski skład', 'h3', R(0, 30, -24, 18), 'dense'],
  ['Obozowisko', 'h4', R(-12, 12, -6, 12), 'open'],
  ['Biuro na antresoli', 'h5', R(-30, -8, -42, -24), 'interior'],
  ['Kapliczka i wyłamana klatka', 'h6', R(0, 30, -42, -24), 'dense'],
];
export function zoneOf(x, z) {
  const inside = (r) =>
    x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
  for (const id of ['h1', 'h5', 'h6', 'h4', 'h2', 'h3']) {
    const zone = ZONES.find((s) => s[1] === id);
    if (inside(zone[2])) return id;
  }
  return 'h3';
}

/** Ogniska: [id, x, y, z, rodzaj, światło]. Rodzaj 'barrel' = beczka, 'pallet' = ognisko z palet. */
export const FIRES = [
  ['f01', -5.2, 0, 27.5, 'barrel', 73],
  ['f02', 5.2, 0, 33.2, 'barrel', 73],
  ['f03', -15, 0, -2.4, 'pallet', 75],
  ['f04', -23.6, 0, 5.4, 'barrel', 73],
  ['f05', 22.6, 0, 5.5, 'barrel', 73],
  ['f06', 10.5, 0, -15, 'pallet', 75],
  ['f07', -2.8, 0, 2.6, 'barrel', 100],
  ['f08', 2.8, 0, 2.6, 'barrel', 100],
  ['f09', 0, 0, 7.4, 'barrel', 100],
  ['f10', -21.5, 0, -31.5, 'barrel', 70],
  ['f11', -25, 4.2, -38.5, 'barrel', 45],
  ['f12', 21, 0, -32, 'barrel', 73],
  ['f13', -23.2, 0, -14, 'barrel', 70],
  ['f14', 4.2, 0, -33.4, 'barrel', 70],
  ['f15', -15.2, 0, -36.4, 'barrel', 67],
];

const GW = 60,
  GH = 84;
export function createCtx(k) {
  const p = createPlacer(k);
  const c = {
    k,
    p,
    rnd: rng(10101),
    keep: [],
    grid: new Uint8Array(GW * GH),
    start: [35, 81],
    all: [],
    flatDecor: [],
  };
  // Każdy blok stojący na posadzce zamyka komórki 1 m, które przecina (jak walidator pokoju).
  const addBlock = k.arena.block;
  k.arena.block = (block) => {
    const bottom = block.position.y - block.size.y / 2,
      top = block.position.y + block.size.y / 2;
    if (bottom <= 1e-6 && top > 1e-6) markRect(c, footprintOf(block));
    c.all.push(block);
    return addBlock(block);
  };
  return c;
}
function footprintOf(b) {
  const yaw = b.rotation?.y ?? 0;
  const quarter =
    !b.rotation?.x && !b.rotation?.z && Math.abs(Math.cos(yaw)) < 1e-5;
  const w = quarter ? b.size.z : b.size.x,
    d = quarter ? b.size.x : b.size.z;
  return {
    minX: b.position.x - w / 2,
    maxX: b.position.x + w / 2,
    minZ: b.position.z - d / 2,
    maxZ: b.position.z + d / 2,
  };
}
function cellsOf(r) {
  const out = [];
  for (
    let ix = Math.max(0, Math.floor(r.minX + 30));
    ix < Math.min(GW, Math.ceil(r.maxX + 30));
    ix++
  )
    for (
      let iz = Math.max(0, Math.floor(r.minZ + 42));
      iz < Math.min(GH, Math.ceil(r.maxZ + 42));
      iz++
    )
      if (
        r.minX < ix - 30 + 1 &&
        r.maxX > ix - 30 &&
        r.minZ < iz - 42 + 1 &&
        r.maxZ > iz - 42
      )
        out.push(iz * GW + ix);
  return out;
}
function markRect(c, r) {
  for (const i of cellsOf(r)) c.grid[i] = 1;
}
/** Zbiór komórek 1 m osiągalnych ze startu (BFS jak w walidatorze pokoju). */
export function reach(c, grid = c.grid) {
  const seen = new Uint8Array(GW * GH);
  const q = [c.start[1] * GW + c.start[0]];
  seen[q[0]] = 1;
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    const ix = cur % GW,
      iz = (cur - ix) / GW;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = ix + dx,
        nz = iz + dz;
      if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue;
      const n = nz * GW + nx;
      if (seen[n] || grid[n]) continue;
      seen[n] = 1;
      q.push(n);
    }
  }
  return { seen, count: q.length };
}
/** Czy kandydat nie odcina żadnego dotąd osiągalnego obszaru siatki 1 m? */
export function keepsConnected(c, rect) {
  const before = reach(c);
  const cells = cellsOf(rect);
  const trial = c.grid.slice();
  let lost = 0;
  for (const i of cells) {
    if (!trial[i] && before.seen[i]) lost++;
    trial[i] = 1;
  }
  const after = reach(c, trial);
  return after.count === before.count - lost;
}

const inRect = (r, x, z, pad = 0) =>
  x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad;

/** Próba ustawienia rekwizytu; zwraca blok albo null, gdy miejsce zajęte lub w zarezerwowanym pasie. */
export function put(c, model, x, z, { y = 0, turn = 0, material } = {}) {
  if (c.keep.some((r) => inRect(r, x, z))) return null;
  // Wokół punktów kamer (zrzuty, start) nic nie leży w promieniu 3 m, chyba że to konstrukcja.
  if (
    !CRITICAL.has(model) &&
    c.avoid?.some(([ax, az]) => Math.hypot(ax - x, az - z) < 3)
  )
    return null;
  const d = dims(model);
  const odd = turn % 2 !== 0;
  const hx = (odd ? d.d : d.w) / 2,
    hz = (odd ? d.w : d.d) / 2;
  const rect = R(x - hx, x + hx, z - hz, z + hz);
  if (rect.minX < -FX || rect.maxX > FX || rect.minZ < -FZ || rect.maxZ > FZ)
    return null;
  if (y === 0 && !keepsConnected(c, rect)) return null;
  try {
    return c.p.prop(model, x, z, y, turn, material ? { material } : {});
  } catch {
    return null;
  }
}
/** Jak `put`, ale brak miejsca to błąd generatora. */
const CRITICAL = new Set([
  'wh_hall_column',
  'wh_pallet_rack',
  'ab_rack_tall_toppled',
  'ab_burn_barrel',
  'ab_pallet_fire',
  'ab_catwalk_collapsed',
  'ab_candle_shrine',
  'ab_cage_fence_torn',
]);
export function must(c, model, x, z, o = {}) {
  const b = put(c, model, x, z, o);
  if (!b) {
    if (CRITICAL.has(model))
      throw new Error(`Brak miejsca na ${model} (${x}, ${z})`);
    console.warn(`pominięto ${model} (${x}, ${z})`);
  }
  return b;
}
/** Dekoracja bez kolizji (płaskie rekwizyty). */
function flat(c, model, x, z, yaw = 0, y = 0) {
  c.flatDecor.push({ model, x, y, z, yaw });
}

/** Sprawdza obrócone obrysy po ustawieniu wszystkich przeszkód i płyt posadzki. */
export function mountFlatDecor(c) {
  // Po mapGeometry lista c.all ma jeszcze pozycje sprzed przesunięcia osłon.
  const { blocks, decor } = c.k.arena.toRoom();
  const solids = blocks.map((b) =>
    new Box3()
      .setFromCenterAndSize(new Vector3(), new Vector3().copy(b.size))
      .applyMatrix4(
        new Matrix4().makeRotationFromEuler(
          new Euler(b.rotation?.x, b.rotation?.y, b.rotation?.z),
        ),
      )
      .translate(new Vector3().copy(b.position)),
  );
  const slabs = blocks.flatMap((b, i) =>
    b.walkable && !b.rotation ? [solids[i]] : [],
  );
  const decorBounds = (model, x, y, z, yaw, scale = 1) => {
    const d = dims(model);
    return new Box3(
      new Vector3(d.cx - d.w / 2, d.y0, d.cz - d.d / 2).multiplyScalar(scale),
      new Vector3(d.cx + d.w / 2, d.y0 + d.h, d.cz + d.d / 2).multiplyScalar(
        scale,
      ),
    )
      .applyMatrix4(new Matrix4().makeRotationY(yaw))
      .translate(new Vector3(x, y, z));
  };
  const placed = decor.map(({ model, position: { x, y, z }, yaw, scale }) =>
    decorBounds(model, x, y, z, yaw, scale),
  );
  for (const { model, x, y, z, yaw } of c.flatDecor) {
    const bounds = decorBounds(model, x, y, z, yaw);
    for (const [dx, dz] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const candidate = bounds.clone().translate(new Vector3(dx, 0, dz));
      const supported = slabs.some(
        ({ min, max }) =>
          Math.abs(max.y - candidate.min.y) < 0.001 &&
          min.x <= candidate.min.x &&
          max.x >= candidate.max.x &&
          min.z <= candidate.min.z &&
          max.z >= candidate.max.z,
      );
      // Dolna płaszczyzna dekoracji może stykać się z posadzką.
      const interior = candidate.clone().expandByScalar(-0.002);
      if (
        !supported ||
        solids.some((solid) => solid.intersectsBox(interior)) ||
        placed.some((other) => other.intersectsBox(interior))
      )
        continue;
      c.k.deco(model, x + dx, y, z + dz, yaw);
      placed.push(candidate);
      break;
    }
  }
}
/** Rezerwacja rzutu konstrukcji na poziomie y. */
export function reserve(c, x0, x1, z0, z1, y = 0) {
  c.p.reserve(R(x0, x1, z0, z1), y);
}
/** Losowe rozmieszczenie `n` sztuk modelu w prostokącie. */
export function scatter(
  c,
  rect,
  model,
  n,
  { y = 0, turns = [0, 1, 2, 3], tries = 40 } = {},
) {
  let placed = 0;
  for (let i = 0; i < n * tries && placed < n; i++) {
    const x = rect.minX + c.rnd() * (rect.maxX - rect.minX);
    const z = rect.minZ + c.rnd() * (rect.maxZ - rect.minZ);
    const turn = turns[Math.floor(c.rnd() * turns.length)];
    if (put(c, model, +x.toFixed(2), +z.toFixed(2), { y, turn })) placed++;
  }
  return placed;
}
/** Rozsyp płaskich dekoracji (kartony, odłamki) z losowym obrotem. */
export function scatterFlat(c, rect, model, n, y = 0) {
  for (let i = 0; i < n; i++) {
    const x = rect.minX + c.rnd() * (rect.maxX - rect.minX);
    const z = rect.minZ + c.rnd() * (rect.maxZ - rect.minZ);
    flat(
      c,
      model,
      +x.toFixed(2),
      +z.toFixed(2),
      +(c.rnd() * Math.PI * 2).toFixed(2),
      y,
    );
  }
}

// ---------------------------------------------------------------- powłoka

export function shell(c) {
  const { k } = c;
  floor(k);
  roof(k);
  for (const z of [...COLUMN_Z, -42 + 0.3, 42 - 0.3].filter(
    (z) => Math.abs(z) < 40 || true,
  ))
    truss(k, z);
  // Ściany.
  hallWall(k, 'x', Z0, 1, [[12, 16, 3.4]], { trimGaps: [[11.5, 16.5]] });
  hallWall(k, 'x', Z1, -1, [[-2, 2, 3.4]], {
    skipRibs: [-24, -12, 12, 24],
    trimGaps: [-24, -12, 0, 12, 24].map((x) => [x - 2.5, x + 2.5]),
  });
  hallWall(k, 'z', X0, 1);
  hallWall(k, 'z', X1, -1, [], { trimGaps: [[-35.9, -30.1]] });
  // Słupy z głowicami, podłużnice między nimi.
  for (const x of COLUMN_X)
    for (const z of COLUMN_Z) {
      must(c, 'wh_hall_column', x, z);
      box(k, x, 10.55, z, 1.5, 0.9, 1.0, 'machine', { ceiling: true });
      // Zasłania fabryczną żółtą tabliczkę „04” modelu: brudna sadzowa łata na licu.
      box(k, x - 0.23, 1.58, z + 0.32, 0.53, 0.76, 0.08, 'machine');
    }
  for (const x of COLUMN_X)
    box(k, x, 10.1, 0, 0.5, 0.45, 82, 'machine', { ceiling: true });
}

// ---------------------------------------------------------------- H1

const dockW = R(-29.7, -9, 38.7, 41.7);
const dockE = R(9, 29.7, 38.7, 41.7);
export function h1(c) {
  const { k } = c;
  for (const [r, stairX, dirX, rampX] of [
    [dockW, -7.08, -1, -27.6],
    [dockE, 7.08, 1, 27.6],
  ]) {
    deck(k, r, 1.2, 'concrete', 1.2);
    reserve(c, r.minX, r.maxX, r.minZ, r.maxZ);
    stairsSolid(k, {
      x: stairX,
      z: 40.2,
      dx: dirX,
      width: 2.4,
      top: 1.2,
      material: 'tread_plate',
    });
    reserve(
      c,
      Math.min(stairX, stairX + dirX * 1.9),
      Math.max(stairX, stairX + dirX * 1.9),
      39,
      41.4,
    );
    k.p.ramp({
      from: vec(rampX, 1.2, 38.7),
      to: vec(rampX, 0, 31.5),
      width: 2.6,
      material: 'concrete',
    });
    reserve(c, rampX - 1.3, rampX + 1.3, 31.5, 38.7);
  }
  // Wejście i brama: dolna krawędź naczepy, wózek, skrzynie.
  // Pas startowy: gracz widzi głąb hali bez przeszkód na osi.
  c.keep.push(R(2, 6.4, 35.5, 42));

  must(c, 'port_container_40_ochre', 19.5, 33.4, { turn: 0 });
  must(c, 'ab_forklift_wreck', -22, 31, { turn: 1 });
  must(c, 'ab_forklift_wreck', 6, 22.5, { turn: 3 });

  // Gruz przy wybitej bramie (X = −12) i osłony.
  must(c, 'ab_debris_pile', -12, 39.5, { y: 1.2 });
  must(c, 'ab_roof_sheet_fallen', -16.5, 34.5);
  must(c, 'ab_roof_sheet_fallen', -12.3, 24.5, { turn: 1 });
  must(c, 'ab_debris_pile', -12.5, 26.8, { turn: 1 });
  for (const [x, z] of [
    [-24, 21.5],
    [-6.5, 27],
    [7, 33.2],
    [25, 22.5],
    [14.5, 21.5],
  ])
    put(c, 'city_crates', x, z, { turn: Math.floor(c.rnd() * 4) });
  must(c, 'city_crates', -14, 28.5, { turn: 1 });
  must(c, 'city_crates', -24.2, 35.4, { turn: 2 });
  must(c, 'city_dumpster', -4, 17.5, { turn: 0 });
  scatter(c, R(-28, 28, 19, 30), 'ab_crate_broken', 7);
  scatter(c, R(-28, 28, 19, 30), 'city_crates', 5);
  scatter(c, R(-28, 28, 20, 36), 'ab_shopping_cart', 5);
  scatter(c, R(-28, 28, 20, 36), 'city_trash_bags', 5);
  scatter(c, R(-26, 26, 20, 31), 'met_rubble_pile', 4);
  scatter(c, R(-28, 28, 20, 36), 'city_barrier', 3, { turns: [0, 2] });
  scatter(c, R(-28, 28, 22, 31), 'wh_weapon_case_stack', 2);
  for (const [x, z, t] of [
    [-28.7, 33, 1],
    [28.6, 26, 3],
    [26.8, 20, 3],
  ])
    put(c, 'city_dumpster', x, z, { turn: t });
  // Palety rozjechane na dokach.
  for (const [x, z] of [
    [-17.6, 40.85],
    [-20.4, 40.85],
    [-15.35, 40.85],
    [15.35, 40.85],
    [17.6, 40.85],
    [20.4, 40.85],
  ])
    put(c, 'ab_crate_broken', x, z, { y: 1.2, turn: Math.floor(c.rnd() * 4) });
  put(c, 'city_crates', -27.6, 40.85, { y: 1.2 });
  put(c, 'city_crates', 27.6, 40.85, { y: 1.2 });
  scatterFlat(c, R(-27, 27, 19, 39), 'ab_cardboard_scatter', 14);
  scatterFlat(c, dockW, 'ab_cardboard_scatter', 3, 1.2);
  scatterFlat(c, dockE, 'ab_cardboard_scatter', 3, 1.2);
}

// ---------------------------------------------------------------- ogień

export function fireModel(c, [, x, y, z, kind]) {
  const model = kind === 'barrel' ? 'ab_burn_barrel' : 'ab_pallet_fire';
  return must(c, model, x, z, { y });
}

// ---------------------------------------------------------------- H2

export const RACK_ROWS = { A: -26, B: -20, C: -10, D: -3 };
export function h2(c) {
  const { k } = c;
  const rows = {
    // Ok. 40% modułów padło: w ich miejscu leżą przewrócone regały (poniżej), reszta stoi.
    A: [-14, -10, -6, 2, 6],
    B: [15],
    C: [-5, 15],
    D: [-23, -19, -15, -11, -7],
  };
  for (const [row, zs] of Object.entries(rows))
    for (const z of zs) {
      const x = row === 'D' && (z === -11 || z === -7) ? -2.72 : RACK_ROWS[row];
      must(c, 'wh_pallet_rack', x, z, { turn: 1 });
    }
  // Domino: dwa przewrócone regały w alei B–C; pierwszy z wejściem na 1,6 m.
  const top1 = must(c, 'ab_rack_tall_toppled', -15, -15);
  top1.walkable = true;
  // Wrapper bloków trzyma oryginał, więc znacznik `walkable` (to nie osłona) trzeba dopisać także tam.
  c.all.findLast(
    (b) =>
      b.model === 'ab_rack_tall_toppled' &&
      b.position.x === -15 &&
      b.position.z === -15,
  ).walkable = true;
  // Blacha wyznacza ciąg od rampy do stanowiska; od wschodu bez poręczy, żeby wrogowie weszli na cały regał.
  deck(k, R(-17.8, -13.7, -17.48, -12.5), 1.62, 'corrugated', 0.06);
  // Zachodnia poręcz odcina skok na sąsiednie leżące regały.
  railing(k, 'z', -17.8, -17.48, -12.5, 1.62);
  // Zamknięcie narożnika i lewego boku rampy. Bez tej poręczy można
  // zejść na skrzynię i przejść po grzbietach kolejnych regałów.
  railing(k, 'x', -12.5, -17.8, -16.3, 1.62, { skipStart: true });
  const rampRun = 12.5 - 6.6;
  const slope = Math.atan2(1.62, rampRun);
  for (const height of [0.55, 1.05])
    box(k, -16.3, 0.81 + height, -9.55, 0.06, 0.06, Math.hypot(1.62, rampRun), 'trim', {
      rotation: vec(slope, 0, 0),
    });
  for (const t of [0, 1 / 3, 2 / 3])
    box(k, -16.3, 1.62 * t + 0.54, -6.6 - rampRun * t, 0.08, 1.08, 0.08, 'metal');
  railing(k, 'x', -17.48, -17.8, -13.7, 1.62, {
    skipStart: true,
    skipEnd: true,
  });
  // Regały, które runęły wzdłuż rzędu (dwa moduły = 8 m): leżą na posadzce jako osłony 1,6 m.
  for (const [x, z] of [
    [-23.4, -20.1],
    [-23.4, 13.1],
    [-20, -7],
    [-20, 5],
    [-10, 5],
  ])
    must(c, 'ab_rack_tall_toppled', x, z, { turn: 1 });
  // Osłony po bokach rampy, żeby przy leżącym regale nie powstał pusty kwadrat.
  put(c, 'city_crates', -12.4, -10.8, { turn: 1 });
  put(c, 'city_crates', -17.9, -11.7, { turn: 0 });
  put(c, 'city_crates', -12.6, -23.4, { turn: 2 });
  put(c, 'city_crates', -18.6, -22.6, { turn: 1 });
  // Zniszczenia obok stojących regałów: niskie uszkodzone regały, rozbite skrzynie i gruz.
  for (const [row, zs] of Object.entries(rows))
    zs.forEach((z, i) => {
      if (i % 2) return;
      const side = RACK_ROWS[row] < -15 ? 1 : -1;
      put(
        c,
        i % 4 === 0 ? 'ab_rack_low_damaged' : 'ab_crate_broken',
        RACK_ROWS[row] + side * 1.9,
        z,
        {
          turn: i % 3,
        },
      );
      put(c, 'ab_debris_pile', RACK_ROWS[row] - side * 1.9, z + 1.2, {
        turn: i % 4,
      });
    });
  // Oparty regał w alei C–D: kolizje ciała wzdłuż ram i półek; pociski zatrzymuje siatka GLB.
  const lean = dims('ab_rack_tall_leaning');
  const lx = -6.34,
    lz = -9;
  c.p.reserve(
    R(lx - lean.w / 2, lx + lean.w / 2, lz - lean.d / 2, lz + lean.d / 2),
    0,
  );
  k.deco('ab_rack_tall_leaning', lx, 0, lz, 0);
  const rackBeam = (x0, y0, x1, y1, z, thickness, depth) =>
    box(
      k,
      lx + (x0 + x1) / 2,
      (y0 + y1) / 2,
      lz + z,
      Math.hypot(x1 - x0, y1 - y0),
      thickness,
      depth,
      'metal',
      {
        rotation: vec(0, 0, Math.atan2(y1 - y0, x1 - x0)),
        visible: false,
        bullets: false,
      },
    );
  for (const z of [-2.4, 0, 2.4]) {
    rackBeam(-2.87, 0.89, 1.72, 7.42, z, 0.12, 0.12);
    rackBeam(-1.69, 0.06, 2.9, 6.59, z, 0.12, 0.12);
    rackBeam(-1.66, 0.09, -1.47, 2.91, z, 0.09, 0.08);
    rackBeam(-1.47, 2.91, 1.44, 4.46, z, 0.09, 0.08);
    rackBeam(1.44, 4.46, 1.68, 7.36, z, 0.09, 0.08);
  }
  for (const [x0, y0, x1, y1] of [
    [-2.12, 1.89, -0.99, 1.1],
    [-0.51, 4.19, 0.62, 3.4],
    [1.37, 6.87, 2.5, 6.08],
  ]) {
    for (const z of [-1.825, -0.915, 0, 1.155, 1.92])
      rackBeam(x0, y0, x1, y1, z, 0.1, 0.095);
    // Trawersy wzdłuż Z zamykają krawędzie półek, pozostawiając wolny środek tunelu.
    for (const [x, y] of [
      [x0 + 0.015, y0 + 0.015],
      [x1 + 0.015, y1 + 0.015],
    ])
      box(k, lx + x, y, lz, 0.15, 0.085, 4.8, 'metal', {
        rotation: vec(0, 0, Math.atan2(y1 - y0, x1 - x0)),
        visible: false,
        bullets: false,
      });
  }
  for (const z of [0.62, 0.85, 1.32, 1.55])
    rackBeam(-1.96, 2.02, -0.91, 1.29, z, 0.1, 0.18);
  // Rampa z blachy na przewrócony regał (y = 1,62).
  k.p.ramp({
    from: vec(-15, 0, -6.6),
    to: vec(-15, 1.62, -12.5),
    width: 2.6,
    material: 'corrugated',
    thickness: 0.14,
  });
  reserve(c, -16.3, -13.7, -12.5, -3.4);
  scatter(c, R(-25.2, -20.8, -23, 17), 'city_crates', 6);
  scatter(c, R(-25.2, -20.8, -23, 17), 'ab_crate_broken', 6);
  scatter(c, R(-25.2, -20.8, -23, 17), 'ab_rack_low_damaged', 2, {
    turns: [0],
  });
  scatter(c, R(-19.2, -10.8, -24, 17), 'ab_crate_broken', 7);
  scatter(c, R(-19.2, -10.8, -24, 17), 'ab_debris_pile', 3);
  scatter(c, R(-19.2, -10.8, -24, 17), 'city_crates', 3);
  scatter(c, R(-9.2, -4.2, -24, -12), 'city_crates', 3);
  scatter(c, R(-9.2, -4.2, 12, 17), 'ab_crate_broken', 2);
  scatter(c, R(-29, -26.8, -24, 17), 'ab_crate_broken', 3, { turns: [0, 1] });
  scatter(c, R(-29, -26.8, -24, 17), 'city_trash_bags', 3);
  scatter(c, R(-29, -26.8, -24, 17), 'ab_shopping_cart', 2);
  scatterFlat(c, R(-26, -4, -23, 17), 'ab_cardboard_scatter', 9);
  scatter(c, R(-26, -4, -23, 17), 'ab_roof_sheet_fallen', 3);
}

// ---------------------------------------------------------------- H3

export function h3(c) {
  const lowRows = [15.5, 24.5];
  for (const x of lowRows) {
    let z = -22;
    let i = 0;
    while (z < 15) {
      const gap = i % 5 === 3;
      if (!gap) {
        const toppled = (i + (x > 20 ? 1 : 0)) % 2 === 0;
        put(
          c,
          toppled ? 'ab_rack_low_toppled' : 'ab_rack_low_damaged',
          x,
          z + 1.8,
        );
      }
      z += gap ? 3.2 : 4.15;
      i++;
    }
  }
  must(c, 'ab_forklift_wreck', 6, -13, { turn: 0 });
  must(c, 'port_container_20_ochre', 5, -21, { turn: 0 });
  must(c, 'city_dumpster', 28.6, -24.8, { turn: 1 });
  scatter(c, R(1, 28, -23, 17), 'ab_crate_broken', 12);
  scatter(c, R(1, 28, -23, 17), 'city_crates', 8);
  scatter(c, R(1, 28, -23, 17), 'ab_shopping_cart', 5);
  scatter(c, R(1, 28, -23, 17), 'city_trash_bags', 4);
  scatter(c, R(1, 28, -23, 17), 'met_rubble_pile', 4);
  scatter(c, R(25.8, 29.5, -23, 17), 'ab_debris_pile', 3, { turns: [0, 1] });
  scatter(c, R(25.8, 29.5, -23, 17), 'city_dumpster', 2, { turns: [1, 3] });
  scatter(c, R(1, 14, -23, -7), 'wh_weapon_case_stack', 3);
  scatterFlat(c, R(1, 29, -23, 17), 'ab_cardboard_scatter', 16);
  scatter(c, R(12, 28, -23, 6), 'ab_roof_sheet_fallen', 2);
}

// ---------------------------------------------------------------- H4

export function h4(c) {
  const { k } = c;
  for (const [m, x, z, t] of [
    // Plandeki przy słupach północnej linii obozu, namioty po bokach.
    ['ab_tarp_shelter', -2.5, 11, 1],
    ['ab_tarp_shelter', 11, 8.8, 1],
    ['hw_camp_tent_dome', 8.4, -3, 3],
    ['hw_camp_tent_dome', -8.6, -2.8, 1],
    // Sześć materacy wokół trzech ognisk (trójkąt ok. 5,6 m).
    ['ab_mattress_camp', -6, 0.2, 0],
    ['ab_mattress_camp', -5.6, 5.6, 1],
    ['ab_mattress_camp', 5.6, 5.4, 1],
    ['ab_mattress_camp', 6, 0.4, 0],
    ['ab_mattress_camp', 0, -3.3, 0],
    ['ab_mattress_camp', 3.6, 10.2, 2],
    // Wózki z dobytkiem, siedziska, skrzynki.
    ['ab_shopping_cart', -4.6, 4.4, 1],
    ['ab_shopping_cart', 4.4, 4.2, 3],
    ['ab_shopping_cart', -1.8, 5.9, 2],
    ['ab_shopping_cart', 7.6, 1.8, 0],
    ['ab_shopping_cart', -7.4, 3.2, 1],
    ['res_dining_chair', -2.8, 0.5, 2],
    ['res_dining_chair', 2.8, 0.5, 2],
    ['res_dining_chair', -4.9, 2.4, 1],
    ['res_dining_chair', 4.9, 2.7, 3],
    ['res_dining_chair', -1.3, 6.5, 2],
    ['res_dining_chair', 1.3, 6.6, 2],
    ['bw_stn_bench', -2.8, 4.5, 0],
    ['bw_stn_bench', 2.8, 4.5, 0],
    ['city_crates', -9.6, 2.6, 0],
    ['city_crates', 9.6, 2.2, 1],
    ['ab_crate_broken', -0.8, 2.2, 0],
    ['ab_crate_broken', 4.6, -4.4, 0],
    ['ab_crate_broken', -3.4, -4.3, 0],
    ['city_trash_bags', -9.5, 5.2, 0],
    ['city_trash_bags', 9, 6.2, 1],
    ['ab_debris_pile', -4.4, 11.6, 0],
    ['wh_workbench_weapons', -11, 10.2, 1],
  ])
    put(c, m, x, z, { turn: t });
  // Linki z praniem rozpięte między słupami (z = 0 i z = 12): dobytek obozowiczów, nad głowami (≥ 2,25 m).
  for (const columnZ of [0, 12])
    for (const x of [-10, 0]) {
      // Półka I‑profilu ma pełny przekrój przy z = ±0,24 m.
      const z = columnZ + 0.24;
      const x0 = x + 0.02;
      const x1 = x + 9.52;
      box(k, (x0 + x1) / 2, 2.75, z, x1 - x0, 0.04, 0.04, 'trim');
      for (const f of [0.2, 0.5, 0.8]) {
        box(k, x0 + (x1 - x0) * f, 2.45 + f * 0.12, z, 0.5, 0.56 - f * 0.24, 0.03, f < 0.5 ? 'fabric' : 'rubber');
      }
    }
  scatter(c, R(-11, 11, -5, 11.5), 'ab_crate_broken', 3);
  scatterFlat(c, R(-11, 11, -5, 11.5), 'ab_cardboard_scatter', 9);
}

// ---------------------------------------------------------------- H5

export function h5(c) {
  const { k } = c;
  // Antresola y = 4,2: pokład 0,3 m, belki i słupy podpierające.
  const dk = R(-30, -12, -42, -27);
  deck(k, dk, 4.2, 'boardwalk_planks', 0.3);
  const beamXs = [-29.4, -24, -18, -12.5];
  for (const z of [-41.3, -34, -27.6])
    for (const [lo, hi] of spans(
      -29.7,
      -12,
      beamXs.map((x) => [x - 0.15, x + 0.15]),
    ))
      box(k, (lo + hi) / 2, 3.78, z, hi - lo, 0.24, 0.3, 'trim');
  for (const x of beamXs) box(k, x, 3.78, -34.6, 0.3, 0.24, 14.2, 'trim');
  for (const x of [-24, -18, -12.5])
    for (const z of [-34.5, -28.2]) {
      box(k, x, 1.95, z, 0.34, 3.9, 0.34, 'metal');
      c.p.reserve(R(x - 0.5, x + 0.5, z - 0.5, z + 0.5), 0);
    }
  // Schody: z południa (od H4) i od wschodu (od H6).
  stairsSolid(k, {
    x: -16,
    z: -20.6,
    dz: -1,
    width: 2.2,
    top: 4.2,
    guards: [-1, 1],
  });
  reserve(c, -17.3, -14.7, -27, -20.5);
  stairsSolid(k, {
    x: -5.6,
    z: -33,
    dx: -1,
    width: 2.4,
    top: 4.2,
    guards: [-1, 1],
  });
  reserve(c, -12, -5.5, -34.4, -31.6);
  // Balustrady: południowa krawędź (z przerwą na schody i pomost), wschodnia (z przerwą na schody).
  railing(k, 'x', -27, -28, -17.2, 4.2);
  railing(k, 'x', -27, -14.8, -12, 4.2, { skipEnd: true });
  railing(k, 'z', -12, -42, -35.3, 4.2);
  railing(k, 'z', -12, -31.7, -27, 4.2);
  // Biuro 10 × 8 m w narożniku; okna wybite (otwory bez szyb).
  const wallY0 = 4.2,
    wallY1 = 7.2;
  const wallSpan = (axis, at, a, b, openings) => {
    const cuts = [...openings].sort((u, v) => u[0] - v[0]);
    let cur = a;
    const bands = [];
    for (const [lo, hi, y0, y1] of cuts) {
      if (lo > cur) bands.push([cur, lo, wallY0, wallY1]);
      if (y0 > wallY0) bands.push([lo, hi, wallY0, y0]);
      if (y1 < wallY1) bands.push([lo, hi, y1, wallY1]);
      cur = hi;
    }
    if (cur < b) bands.push([cur, b, wallY0, wallY1]);
    bands.forEach(([lo, hi, y0, y1], i) => {
      const mat = i % 2 ? 'rust' : 'corrugated';
      if (axis === 'x') span(k, lo, hi, y0, y1, at - 0.1, at + 0.1, mat);
      else span(k, at - 0.1, at + 0.1, y0, y1, lo, hi, mat);
    });
  };
  wallSpan('x', -34, -29.9, -20, [
    [-29, -26.6, 5.3, 6.5],
    [-25.8, -24.4, 5.3, 6.5],
    [-23.4, -21.8, 4.2, 6.5],
  ]);
  wallSpan('z', -20, -41.9, -34, [[-40.6, -37.4, 5.2, 6.5]]);
  span(k, -29.9, -19.9, 7.2, 7.45, -41.9, -33.9, 'corrugated', {
    ceiling: true,
  });
  // Wysoki fartuch blachy osłania nieużytkowy dach od strony tarasu.
  span(k, -29.9, -19.9, 7.45, 9.0, -34.1, -33.9, 'corrugated', {
    ceiling: true,
  });
  span(k, -20.1, -19.9, 7.45, 9.0, -41.9, -34.1, 'corrugated', {
    ceiling: true,
  });
  // Wyposażenie biura (poziom 4,2).
  for (const [m, x, z, t] of [
    ['off_executive_desk', -26.75, -40.95, 2],
    ['off_office_chair', -26.8, -39.2, 1],
    ['off_filing_cabinet', -28.8, -37.3, 1],
    ['off_filing_cabinet', -22.6, -41.2, 0],
    ['off_filing_cabinet', -20.9, -41.2, 0],
    ['wh_server_rack', -28.75, -40.86, 1],
    ['ab_crate_broken', -22.2, -36.2, 0],
    ['city_trash_bags', -28.9, -35.2, 0],
  ])
    put(c, m, x, z, { y: 4.2, turn: t });
  must(c, 'port_container_20_olive', -6.5, -28, { turn: 0 });
  // Taras przed biurem.
  for (const [m, x, z, t] of [
    ['ab_crate_broken', -26.5, -30.5, 0],
    ['ab_debris_pile', -17, -39, 0],
    ['city_crates', -13.2, -38, 0],
    ['ab_mattress_camp', -17.8, -32.5, 0],
    ['ab_shopping_cart', -23.5, -29.6, 1],
    ['city_trash_bags', -15.2, -29, 0],
    ['wh_weapon_case_stack', -19, -29.1, 2],
    ['ab_crate_broken', -15, -36, 1],
  ])
    put(c, m, x, z, { y: 4.2, turn: t });
  // Pod antresolą: ognisko i rupiecie (poziom 0).
  for (const [m, x, z, t] of [
    ['ab_mattress_camp', -26.5, -32.5, 0],
    ['city_crates', -28.6, -28.6, 0],
    ['ab_crate_broken', -22.2, -38.6, 0],
    ['wh_workbench_weapons', -26.8, -40.5, 0],
    ['ab_shopping_cart', -18.5, -31.2, 1],
    ['city_trash_bags', -16.5, -37, 0],
    ['ab_forklift_wreck', -14.4, -40.2, 1],
    ['ab_debris_pile', -21.5, -26.2, 0],
    ['ab_crate_broken', -10.3, -29.4, 0],
    ['city_crates', -10.2, -38.4, 0],
    ['ab_crate_broken', -10.2, -26.8, 1],
  ])
    put(c, m, x, z, { y: 0, turn: t });
  scatter(c, R(-29, -9, -41, -25), 'ab_crate_broken', 3);
  scatterFlat(c, R(-29, -9, -41, -25), 'ab_cardboard_scatter', 7);
  scatterFlat(c, R(-29, -13, -41, -28), 'ab_cardboard_scatter', 4, 4.2);
}

// ---------------------------------------------------------------- pomost zachodni

export function catwalk(c) {
  const { k } = c;
  // Północny odcinek pomostu: z antresoli (z = −27) do z = −16, zejście schodami na południe.
  deck(k, R(-30, -28, -27, -16), 4.2, 'scaffold_planks', 0.25);
  stairsSolid(k, { x: -29, z: -9.6, dz: -1, width: 2, top: 4.2, guards: [-1] });
  reserve(c, -30, -28, -16, -9.5);
  railing(k, 'z', -28, -26.9, -16, 4.2);
  // Południowy odcinek: z = −1,9 … 1,5 i zejście na południe.
  deck(k, R(-30, -28, -1.9, 1.5), 4.2, 'scaffold_planks', 0.25);
  stairsSolid(k, { x: -29, z: 7.9, dz: -1, width: 2, top: 4.2, guards: [-1] });
  reserve(c, -30, -28, 0, 8.1);
  railing(k, 'z', -28, -1.9, 1.5, 4.2);
  railing(k, 'x', -1.9, -30, -28, 4.2, { skipEnd: true });
  // Zawalony środek leży na posadzce.
  must(c, 'ab_catwalk_collapsed', -28.02, -5.65, { turn: 0 });
  // Deski na wraku i zsunięty podest: na stos wejdzie też wróg, więc nie jest bezpieczną półką.
  deck(k, R(-29.36, -26.68, -7.65, -2.78), 1.885, 'scaffold_planks', 0.04);
  k.p.ramp({
    from: vec(-28.2, 0, 0.3),
    to: vec(-28.2, 1.885, -2.78),
    width: 1.8,
    material: 'scaffold_planks',
    thickness: 0.1,
  });
  reserve(c, -29.1, -27.3, -2.78, 0.6);
}

// ---------------------------------------------------------------- H6

const CAGE_PANELS = [
  [5.2, -40.4, 0],
  [8.5, -40.4, 0],
  [3.4, -37.8, 1],
  [8.5, -37.2, 3],
];

export function h6(c) {
  const { k } = c;
  // Klatka depozytowa: ogrodzenie z rozcięciami wokół skrzyń broni.
  for (const [x, z, turn] of CAGE_PANELS) {
    const yaw = turn * Q;
    const d = dims('ab_cage_fence_torn');
    const [hx, hz] = (turn % 2 ? [d.d, d.w] : [d.w, d.d]).map((v) => v / 2);
    const footprint = R(x - hx, x + hx, z - hz, z + hz);
    c.p.reserve(footprint);
    markRect(c, footprint);
    k.deco('ab_cage_fence_torn', x, 0, z, yaw);
    const proxy = (dx, y, dz, w, h, depth, angle = 0) =>
      box(
        k,
        x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
        y,
        z - dx * Math.sin(yaw) + dz * Math.cos(yaw),
        w,
        h,
        depth,
        'metal',
        { rotation: vec(0, yaw + angle, 0), visible: false, bullets: false },
      );
    proxy(0, 2.48, 0, 3, 0.059, 0.063);
    for (const side of [-1, 1]) {
      proxy(side * 1.13, 1.24, 0, 0.74, 2.4, 0.05);
      proxy(side * 1.5, 0.035, 0, 0.18, 0.07, 0.18);
      // Rozcięta siatka odgina się najmocniej przy posadzce.
      for (let band = 0; band < 4; band++) {
        const y = 0.345 + band * 0.6;
        const bend = 1 - ((y - 0.045) / 2.39) ** 2;
        const atX = side * 0.48 * bend;
        const atZ = (side > 0 ? 0.54 : -0.4212) * bend;
        const edgeX = side * 0.76;
        proxy(
          (atX + edgeX) / 2,
          y,
          atZ / 2,
          Math.hypot(edgeX - atX, atZ),
          0.6,
          0.09,
          Math.atan2(atZ * side, Math.abs(edgeX - atX)),
        );
      }
    }
  }
  for (const [m, x, z, t] of [
    ['wh_weapon_case_stack', 5.8, -38.4, 0],
    ['wh_weapon_case_stack', 7.8, -38.0, 1],
    ['wh_workbench_weapons', 6.4, -35.4, 2],
    ['ab_crate_broken', 4.4, -36.2, 0],
  ])
    put(c, m, x, z, { turn: t });
  put(c, 'ab_roof_sheet_fallen', 10.6, -39.5, { turn: 1 });
  // Kapliczka przy ścianie wschodniej: krzesło przodem do ściany, świece, rozsypane dary.
  must(c, 'ab_candle_shrine', 28.4, -34.6, { turn: 1 });
  must(c, 'met_shrine_candles', 28.9, -37.6, { turn: 3 });
  must(c, 'met_shrine_candles', 28.9, -31.6, { turn: 3 });
  // Ściana kapliczki zostaje czysta: nic nie zasłania napisów.
  c.keep.push(R(23.5, 29.7, -41, -26));
  for (const [m, x, z, t] of [
    ['ab_mattress_camp', 20.5, -38.6, 1],
    ['city_trash_bags', 26.4, -29.2, 0],
    ['ab_crate_broken', 23.5, -26.2, 0],
    ['city_crates', 19, -28.2, 0],
    ['ab_debris_pile', 17, -37.8, 0],
    ['wh_weapon_case_stack', 12.2, -29, 1],
    ['ab_forklift_wreck', 19.5, -39.4, 0],
    ['ab_shopping_cart', 21.2, -34.6, 1],
    ['ab_shopping_cart', 14.4, -33.6, 0],
    ['city_dumpster', 28.9, -26.4, 1],
    ['ab_rack_low_toppled', 3.4, -29, 1],
  ])
    put(c, m, x, z, { turn: t });
  c.keep.push(R(11, 17, -41, -38.8));
  scatter(c, R(0.5, 29, -41, -25), 'ab_crate_broken', 5);
  scatter(c, R(0.5, 29, -41, -25), 'city_crates', 3);
  scatter(c, R(0.5, 29, -41, -25), 'met_rubble_pile', 3);
  scatterFlat(c, R(0.5, 29, -41, -25), 'ab_cardboard_scatter', 8);
  void k;
}

/** Największy pusty kwadrat (bez osłon ≥ 0,8 m) jak w teście nawigacji; zwraca [środek x, z, bok]. */
function emptiest(c) {
  const covers = c.all
    .filter(
      (b) =>
        !b.walkable &&
        !b.ceiling &&
        b.visible !== false &&
        b.size.y >= 0.8 &&
        b.position.y - b.size.y / 2 <= 1.2 &&
        b.position.y + b.size.y / 2 > 0.8,
    )
    .map((b) => {
      const f = footprintOf(b);
      return {
        x: (f.minX + f.maxX) / 2,
        z: (f.minZ + f.maxZ) / 2,
        hx: (f.maxX - f.minX) / 2,
        hz: (f.maxZ - f.minZ) / 2,
      };
    });
  let prev = new Uint16Array(121);
  let best = [0, 0, 0];
  for (let j = 0; j < 168; j++) {
    const row = new Uint16Array(121);
    for (let i = 1; i <= 120; i++) {
      const x = -30 + (i - 0.5) * 0.5,
        z = -42 + (j + 0.5) * 0.5;
      if (
        covers.some(
          (b) =>
            Math.abs(x - b.x) <= b.hx + 0.2 && Math.abs(z - b.z) <= b.hz + 0.2,
        )
      )
        continue;
      row[i] = 1 + Math.min(row[i - 1], prev[i], prev[i - 1]);
      if (row[i] > best[2]) best = [x, z, row[i]];
    }
    prev = row;
  }
  return [
    best[0] - (best[2] * 0.5) / 2 + 0.25,
    best[1] - (best[2] * 0.5) / 2 + 0.25,
    best[2] * 0.5,
  ];
}
/** Dokłada osłony w największych pustych kwadratach, aż żaden nie przekroczy 8 m. */
export function fillHoles(c) {
  for (let n = 0; n < 40; n++) {
    const [cx, cz, side] = emptiest(c);
    if (side <= 8) return n;
    let placed = false;
    const offsets = [[0, 0]];
    for (let r = 0.5; r <= 5.5; r += 0.5)
      for (let a = 0; a < 12; a++)
        offsets.push([
          r * Math.cos((a * Math.PI) / 6),
          r * Math.sin((a * Math.PI) / 6),
        ]);
    for (const model of [
      n % 3 === 0 ? 'city_dumpster' : 'city_crates',
      'city_crates',
      'ab_rack_low_damaged',
    ]) {
      for (const [dx, dz] of offsets) {
        if (
          put(c, model, +(cx + dx).toFixed(2), +(cz + dz).toFixed(2), {
            turn: n % 4,
          })
        ) {
          placed = true;
          break;
        }
      }
      if (placed) break;
    }
    if (!placed)
      throw new Error(
        `Pusty kwadrat ${side} m przy (${cx}, ${cz}) bez miejsca na osłonę`,
      );
  }
  return 40;
}

/**
 * Plądrowanie i ząb czasu w otwartych miejscach: dokłada rozbite skrzynie, gruz, wózki i blachy
 * tam, gdzie najbliższy rekwizyt jest dalej niż `radius` (łączność siatki 1 m pilnuje `put`).
 */
export function fillBare(c, radius = 3.3) {
  const step = 1.5;
  const pts = [];
  for (let x = -27.5; x <= 27.5; x += step)
    for (let z = -39.5; z <= 39.5; z += step) pts.push({ x, z, d: Infinity });
  const solid = c.all.filter(
    (b) =>
      (b.model || Math.min(b.size.x, b.size.z) >= 0.5) &&
      b.size.y < 4 &&
      !b.ceiling &&
      b.position.y - b.size.y / 2 <= 0.01 &&
      Math.max(b.size.x, b.size.z) < 20,
  );
  const touch = (x, z) => {
    for (const q of pts) q.d = Math.min(q.d, Math.hypot(q.x - x, q.z - z));
  };
  for (const b of solid) touch(b.position.x, b.position.z);
  for (const [x, z] of CAGE_PANELS) touch(x, z);
  const kinds = [
    'ab_crate_broken',
    'ab_debris_pile',
    'ab_shopping_cart',
    'city_crates',
    'ab_roof_sheet_fallen',
    'ab_crate_broken',
    'ab_debris_pile',
    'met_rubble_pile',
  ];
  let placed = 0;
  for (let n = 0; n < 600; n++) {
    let best = null;
    for (const q of pts) if (!best || q.d > best.d) best = q;
    if (!best || best.d <= radius) break;
    const model = kinds[n % kinds.length];
    let b = null;
    for (const [dx, dz] of [
      [0, 0],
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
      [1.0, 1.0],
      [-1.0, -1.0],
    ]) {
      b = put(c, model, +(best.x + dx).toFixed(2), +(best.z + dz).toFixed(2), {
        turn: n % 4,
      });
      if (b) break;
    }
    if (b) {
      placed++;
      touch(b.position.x, b.position.z);
    } else best.d = 0; // miejsce niedostępne (pas startowy, łączność): pomijamy
  }
  // Płaskie kartony i szczątki tam, gdzie wolno (także w pasie startowym, bez kolizji).
  for (let i = 0; i < 70; i++) {
    const x = -27 + c.rnd() * 54,
      z = -39 + c.rnd() * 78;
    if (
      c.p.free(x, z, 0, 0.9) &&
      !c.avoid?.some(([ax, az]) => Math.hypot(ax - x, az - z) < 3)
    )
      flat(
        c,
        i % 5 === 0 ? 'ab_roof_sheet_fallen' : 'ab_cardboard_scatter',
        +x.toFixed(2),
        +z.toFixed(2),
        +(c.rnd() * 6.28).toFixed(2),
      );
  }
  return placed;
}

export function furnish(c) {
  shell(c);
  c.keep = [];
  // Ogniska stoją pierwsze: reszta rekwizytów układa się wokół nich.
  for (const f of FIRES) fireModel(c, f);
  h1(c);
  catwalk(c);
  h5(c);
  h2(c);
  h3(c);
  h4(c);
  h6(c);
  fillBare(c);
  fillHoles(c);
  // Linia wzroku od bramy do H2 i luka na zachodnim przedpolu rampy.
  c.p.prop('met_switchgear', -1.65, 24.7, 0, 0);
  c.p.prop('met_switchgear', 5.15, 24.5, 0, 0);
  c.p.prop('met_switchgear', 8.45, 23.8, 0, 0);
  c.p.prop('city_crates', -13.1, 34.5, 0, 0);
  void Q;
  void HOLES;
  void FX;
  void FZ;
}
