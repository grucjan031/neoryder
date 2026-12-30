// Wspólne pomocniki generatora kryjówki „Węzeł Kamienna” (docs/maps/hideout.md).
// Plik z prefiksem `_` nie jest generatorem; punkt wejścia to `build.mjs`.
// Układ: X na wschód, +Z na południe, poziom główny y = 0. Wszystko deterministyczne (bez Math.random).
import { readFileSync } from 'node:fs';
import { footprint, layers } from './_footprint.mjs';

export const PI = Math.PI;
export const Q = Math.PI / 2;

/** Poziomy (metry). Dno niecek −1,6 → główka szyny −1,3 → podłoga wagonu = peron y 0. */
export const Y = {
  floor: 0,
  pit: -1.6,
  rail: -1.3,
  /** Tafla nad podkładami, pod główkami szyn (szyny wystają z wody). */
  water: -1.42,
  /** Po zalaniu z M15 pompy trzymają wodę wyraźnie pod krawędzią peronu. */
  flood: -0.68,
  gallery: 5.5,
  /** Spód żeber sklepienia: żebra stoją na pilastrach 0..3 m, łuk zaczyna się na 8,88, wierzchołek 15. */
  vaultBase: 3,
  vaultSpring: 8.88,
  vaultTop: 15,
  shaftLanding: 7.2,
};

/** Paleta ADR 0006: wyłącznie te barwy w świetle i neonach otoczenia. */
export const C = {
  amber: '#ffae1a',
  green: '#6dff4a',
  violet: '#8a5cff',
  blue: '#3d7bff',
  white: '#fff1d6',
};

export const R = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

const round = (n) => Math.round(n * 1000) / 1000;
/** Kąty z 4 miejscami (π → 3,1416): walidacja lica ściany wymaga |sin| < 1e-4. */
const angle = (n) => Math.round(n * 10000) / 10000;
const v3 = (x, y, z) => ({ x: round(x), y: round(y), z: round(z) });

const bounds = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);
/** Wymiary AABB modelu (z mapModelBounds.json). */
export function dims(model) {
  const m = bounds[model];
  if (!m) throw new Error(`Brak pomiaru modelu ${model}.`);
  return {
    w: m.max[0] - m.min[0],
    h: m.max[1] - m.min[1],
    d: m.max[2] - m.min[2],
  };
}

export function createLayout() {
  return {
    blocks: [],
    decor: [],
    lights: [],
    signs: [],
    panels: [],
    decals: [],
    neonTexts: [],
    ambientFx: [],
    setPieces: [],
    fires: [],
    npcs: [],
    props: [],
    stations: [],
    zones: [],
    rooms: [],
  };
}

/**
 * Świetlówka warsztatowa na łańcuchach (model `kz_tube_*`, bez światła punktowego): `y` = spód oprawy,
 * `top` = strop, `w` = długość oprawy; dłuższe niż 1,9 m to kilka lamp w rzędzie.
 */
export function hangLamp(L, x, y, z, tone, top = y + 1.4, w = 0.9) {
  const n = Math.max(1, Math.round(w / 1.6));
  const scale = round(Math.min(1.15, Math.max(0.55, w / n / 1.3)));
  for (let i = 0; i < n; i++) {
    const cx = x + (w / n) * (i - (n - 1) / 2);
    decor(L, `kz_tube_${tone}`, cx, y, z, 0, { scale });
    const from = y + 0.93 * scale;
    if (top - from < 0.05) continue;
    for (const s of [-1, 1]) {
      const wx = cx + s * 0.42 * scale;
      box(L, wx - 0.01, wx + 0.01, from, top, z - 0.01, z + 0.01, 'rubber');
    }
  }
}

/** Lampion na przewodzie: `y` = spód klosza, `top` = strop albo belka, na której wisi. */
export function hangLantern(L, tone, x, y, z, top) {
  decor(L, `kz_lantern_${tone}`, x, y, z);
  cord(L, x, y + 0.93, z, top);
}

/** Cienki przewód albo linka w pionie od `y` do `top`. */
export function cord(L, x, y, z, top) {
  if (top - y > 0.04)
    box(L, x - 0.012, x + 0.012, y, top, z - 0.012, z + 0.012, 'rubber');
}

/** Blok z zakresów osi (x0..x1, y0..y1, z0..z1). */
export function box(L, x0, x1, y0, y1, z0, z1, material, opts = {}) {
  if (x1 <= x0 || y1 <= y0 || z1 <= z0)
    throw new Error(`Pusty blok ${[x0, x1, y0, y1, z0, z1]}`);
  const block = {
    size: v3(x1 - x0, y1 - y0, z1 - z0),
    position: v3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
  };
  if (material) block.material = material;
  Object.assign(block, opts);
  L.blocks.push(block);
  return block;
}

/** Blok w prostokącie rzutu. */
export function slab(L, r, y0, y1, material, opts = {}) {
  return box(L, r.x0, r.x1, y0, y1, r.z0, r.z1, material, opts);
}

/** Blok-model `met_*`/`city_*`: kolider = `size`, model stoi spodem na `y0` w środku (x, z). */
export function mblock(L, model, x, y0, z, sx, sy, sz, opts = {}) {
  const block = {
    size: v3(sx, sy, sz),
    position: v3(x, y0 + sy / 2, z),
    model,
  };
  Object.assign(block, opts);
  if (block.yaw !== undefined) block.yaw = angle(block.yaw);
  L.blocks.push(block);
  return block;
}

/** Niewidoczny kolider (np. ściany wagonu, barierki). */
export function collider(L, x0, x1, y0, y1, z0, z1, opts = {}) {
  return box(L, x0, x1, y0, y1, z0, z1, 'metal', { visible: false, ...opts });
}

export function decor(L, model, x, y, z, yaw = 0, extra = {}) {
  dims(model);
  const def = { model, position: v3(x, y, z) };
  if (yaw) def.yaw = angle(yaw);
  Object.assign(def, extra);
  L.decor.push(def);
  return def;
}

export function light(L, x, y, z, color, intensity, range, opts = {}) {
  L.lights.push({ position: v3(x, y, z), color, intensity, range, ...opts });
}

export function neonText(L, text, x, y, z, w, h, yaw, color, opts = {}) {
  L.neonTexts.push({
    text,
    position: v3(x, y, z),
    size: { w, h },
    yaw: angle(yaw),
    color,
    ...opts,
  });
}

export function sign(L, texture, x, y, z, w, h, yaw, opts = {}) {
  L.signs.push({
    kind: 'neon',
    texture,
    position: v3(x, y, z),
    size: { w, h },
    yaw: angle(yaw),
    ...opts,
  });
}

export function panel(L, kind, texture, x, y, z, w, h, yaw, opts = {}) {
  L.panels.push({
    kind,
    texture,
    position: v3(x, y, z),
    size: { w, h },
    yaw: angle(yaw),
    ...opts,
  });
}

/**
 * Poświata bez źródła światła (panel `glow`): `shape` = radial | up | down | soft, barwa z palety `C`,
 * `strength` 0..1. Płaszczyzna patrzy w +Z przy yaw = 0 i jest widoczna tylko od przodu.
 */
export function glow(L, shape, x, y, z, w, h, yaw, tint, strength) {
  panel(L, 'glow', shape, x, y, z, w, h, yaw, { tint, glow: strength });
}

export function decal(L, texture, x, y, z, w, h, yaw, surface, opts = {}) {
  L.decals.push({
    texture,
    position: v3(x, y, z),
    size: { w, h },
    yaw: angle(yaw),
    surface,
    ...opts,
  });
}

export function fx(L, kind, x, y, z, rate) {
  const def = { kind, position: v3(x, y, z) };
  if (rate !== undefined) def.rate = rate;
  L.ambientFx.push(def);
}

/**
 * Ściana biegnąca wzdłuż X (cienka w Z) z otworami `[{ a, b, top }]` (zakres X i wysokość nadproża).
 */
export function wallX(L, x0, x1, z0, z1, y0, y1, material, openings = []) {
  const sorted = [...openings].sort((p, q) => p.a - q.a);
  const parts = [];
  let x = x0;
  for (const o of sorted) {
    if (o.a > x) parts.push(box(L, x, o.a, y0, y1, z0, z1, material));
    if (o.top < y1) box(L, o.a, o.b, o.top, y1, z0, z1, material);
    x = o.b;
  }
  if (x < x1) parts.push(box(L, x, x1, y0, y1, z0, z1, material));
  return parts;
}

/** Ściana biegnąca wzdłuż Z (cienka w X) z otworami `[{ a, b, top }]` (zakres Z). */
export function wallZ(L, z0, z1, x0, x1, y0, y1, material, openings = []) {
  const sorted = [...openings].sort((p, q) => p.a - q.a);
  const parts = [];
  let z = z0;
  for (const o of sorted) {
    if (o.a > z) parts.push(box(L, x0, x1, y0, y1, z, o.a, material));
    if (o.top < y1) box(L, x0, x1, o.top, y1, o.a, o.b, material);
    z = o.b;
  }
  if (z < z1) parts.push(box(L, x0, x1, y0, y1, z, z1, material));
  return parts;
}

/**
 * Okładzina `tiles` na licu bloku-ściany: `face` to kierunek normalnej lica (`n` = −Z, `s` = +Z, `w` = −X, `e` = +X),
 * pas od `y0` do `y1` (w granicach bloku), z marginesem `m` przy krawędziach.
 */
export function facePanel(L, block, face, texture, y0, y1, opts = {}) {
  const m = opts.margin ?? 0.05;
  const { position: p, size: s } = block;
  const bottom = Math.max(y0, p.y - s.y / 2 + m),
    top = Math.min(y1, p.y + s.y / 2 - m);
  const alongX = face === 'n' || face === 's';
  const w = (alongX ? s.x : s.z) - 2 * m;
  if (w < 0.4 || top - bottom < 0.3) return;
  const off = 0.01;
  const pos = {
    x:
      face === 'e'
        ? p.x + s.x / 2 + off
        : face === 'w'
          ? p.x - s.x / 2 - off
          : p.x,
    z:
      face === 's'
        ? p.z + s.z / 2 + off
        : face === 'n'
          ? p.z - s.z / 2 - off
          : p.z,
  };
  const yaw = { s: 0, n: PI, e: Q, w: -Q }[face];
  const rest = Object.fromEntries(
    Object.entries(opts).filter(([k]) => k !== 'margin'),
  );
  panel(
    L,
    'tiles',
    texture,
    pos.x,
    (bottom + top) / 2,
    pos.z,
    round(w),
    round(top - bottom),
    yaw,
    rest,
  );
}

/**
 * Strop z `ceiling: true`: płyta, podciągi i świecące pasy, żeby w FPP strop nie był czarny,
 * a w widoku z góry audytu znikał.
 */
export function ceiling(L, r, y, material, opts = {}) {
  const c = { ceiling: true };
  slab(L, r, y, y + 0.3, material, c);
  const w = r.x1 - r.x0,
    d = r.z1 - r.z0;
  const along = w >= d ? 'x' : 'z';
  const beams =
    opts.beams ?? Math.max(1, Math.round((along === 'x' ? w : d) / 4));
  for (let i = 1; i < beams; i++) {
    const t = i / beams;
    if (along === 'x') {
      const x = r.x0 + w * t;
      box(L, x - 0.15, x + 0.15, y - 0.32, y, r.z0, r.z1, 'metal', c);
    } else {
      const z = r.z0 + d * t;
      box(L, r.x0, r.x1, y - 0.32, y, z - 0.15, z + 0.15, 'metal', c);
    }
  }
  const strip = opts.strip ?? 'light_panel';
  if (strip) {
    const lanes = Math.min(along === 'x' ? d : w) >= 6 ? [0.3, 0.7] : [0.5];
    for (const t of lanes) {
      if (along === 'x') {
        const z = r.z0 + d * t;
        box(
          L,
          r.x0 + 0.8,
          r.x1 - 0.8,
          y - 0.06,
          y,
          z - 0.14,
          z + 0.14,
          strip,
          c,
        );
      } else {
        const x = r.x0 + w * t;
        box(
          L,
          x - 0.14,
          x + 0.14,
          y - 0.06,
          y,
          r.z0 + 0.8,
          r.z1 - 0.8,
          strip,
          c,
        );
      }
    }
  }
}

/**
 * Pomieszczenie: podłoga z wierzchem y 0, cztery ściany na zewnątrz prostokąta i strop.
 * `doors.n|s|w|e` to listy `{ at, w, h }` (środek wzdłuż ściany, szerokość, wysokość).
 */
export function room(L, r, o) {
  const t = o.t ?? 0.4;
  const h = o.h;
  slab(L, R(r.x0, r.x1, r.z0, r.z1), -0.4, 0, o.floor);
  const op = (list = []) =>
    list.map((d) => ({
      a: d.at - d.w / 2,
      b: d.at + d.w / 2,
      top: d.h ?? 2.8,
    }));
  const walls = { n: [], s: [], w: [], e: [] };
  if (!o.skip?.includes('n'))
    walls.n = wallX(
      L,
      r.x0 - t,
      r.x1 + t,
      r.z0 - t,
      r.z0,
      0,
      h,
      o.wall,
      op(o.doors?.n),
    );
  if (!o.skip?.includes('s'))
    walls.s = wallX(
      L,
      r.x0 - t,
      r.x1 + t,
      r.z1,
      r.z1 + t,
      0,
      h,
      o.wall,
      op(o.doors?.s),
    );
  if (!o.skip?.includes('w'))
    walls.w = wallZ(
      L,
      r.z0,
      r.z1,
      r.x0 - t,
      r.x0,
      0,
      h,
      o.wall,
      op(o.doors?.w),
    );
  if (!o.skip?.includes('e'))
    walls.e = wallZ(
      L,
      r.z0,
      r.z1,
      r.x1,
      r.x1 + t,
      0,
      h,
      o.wall,
      op(o.doors?.e),
    );
  if (o.ceil !== false) ceiling(L, r, h, o.ceilMat ?? 'concrete', o);
  // Okładzina dolnego pasa ścian (lice od strony wnętrza).
  if (o.wainscot)
    for (const [side, face] of [
      ['n', 's'],
      ['s', 'n'],
      ['w', 'e'],
      ['e', 'w'],
    ])
      for (const b of walls[side])
        facePanel(
          L,
          b,
          face,
          o.wainscot,
          0.05,
          o.wainscotTop ?? 1.3,
          o.wainscotOpts ?? {},
        );
  return walls;
}

/**
 * Rampa (pochylnia) z obrotem: górna powierzchnia od (a, ya) do (b, yb) wzdłuż osi `axis`,
 * szerokość `width` wokół `c` w osi poprzecznej. `walkable` dla kolizji gracza.
 */
export function ramp(L, axis, a, ya, b, yb, c, width, opts = {}) {
  const t = opts.thickness ?? 0.3;
  const run = b - a;
  const rise = yb - ya;
  const len = Math.hypot(run, rise);
  const mid = (a + b) / 2;
  const midY = (ya + yb) / 2;
  if (axis === 'z') {
    // Obrót wokół X: dodatni kąt obniża koniec +Z.
    const angle = -Math.atan2(rise, run);
    const ny = Math.cos(angle),
      nz = Math.sin(angle);
    const block = {
      size: v3(width, t, len),
      position: v3(c, midY - (ny * t) / 2, mid - (nz * t) / 2),
      rotation: v3(angle, 0, 0),
      material: opts.material ?? 'tread_plate',
      walkable: true,
    };
    if (opts.visible === false) block.visible = false;
    L.blocks.push(block);
    return block;
  }
  // Obrót wokół Z: dodatni kąt podnosi koniec +X.
  const angle = Math.atan2(rise, run);
  const ny = Math.cos(angle),
    nx = -Math.sin(angle);
  const block = {
    size: v3(len, t, width),
    position: v3(mid - (nx * t) / 2, midY - (ny * t) / 2, c),
    rotation: v3(0, 0, angle),
    material: opts.material ?? 'tread_plate',
    walkable: true,
  };
  if (opts.visible === false) block.visible = false;
  L.blocks.push(block);
  return block;
}

/**
 * Listwa biegnąca po skosie w płaszczyźnie YZ (np. pas świetlny wzdłuż biegu schodów ruchomych):
 * oś od (za, ya) do (zb, yb), zakres X `x0..x1`, grubość `thickness` prostopadle do skosu. Bez `walkable`.
 */
export function slopeBox(
  L,
  x0,
  x1,
  za,
  ya,
  zb,
  yb,
  thickness,
  material,
  opts = {},
) {
  const run = zb - za,
    rise = yb - ya;
  const block = {
    size: v3(x1 - x0, thickness, Math.hypot(run, rise)),
    position: v3((x0 + x1) / 2, (ya + yb) / 2, (za + zb) / 2),
    rotation: v3(-Math.atan2(rise, run), 0, 0),
    material,
    ...opts,
  };
  L.blocks.push(block);
  return block;
}

/** Stół z blatem 0,88–1,0 m i nogami przy końcach (wolne miejsce na nogi siedzących). */
export function table(L, cx, cz) {
  decor(L, 'met_canteen_table', cx, 0, cz);
  collider(L, cx - 1.5, cx + 1.5, 0.88, 1.0, cz - 0.45, cz + 0.45);
  for (const s of [-1, 1])
    collider(
      L,
      cx + s * 1.25 - 0.06,
      cx + s * 1.25 + 0.06,
      0,
      0.88,
      cz - 0.32,
      cz + 0.32,
    );
}

/**
 * Mebel-model z niewidocznym koliderem pod obrysem (yaw = wielokrotność 90°). `h` = wysokość kolidera
 * (np. sam blat lub siedzisko 0,48 m), `solid: false` = bez kolizji, `inset` = zwężenie kolidera,
 * `fit` = kolizja piętrami po bryle modelu, przy dowolnym `yaw` (meble z oparciem, nadstawką albo daszkiem).
 */
export function furn(L, model, x, y, z, yaw = 0, opts = {}) {
  const { h, scale = 1, solid = true, inset = 0, fit, block, ...extra } = opts;
  decor(L, model, x, y, z, yaw, scale === 1 ? extra : { scale, ...extra });
  if (!solid) return;
  if (fit)
    return layers(model, scale, yaw, dims(model).h * scale).map((p) =>
      collider(
        L,
        x + p.x0,
        x + p.x1,
        y + p.y0,
        y + p.y1,
        z + p.z0,
        z + p.z1,
        block,
      ),
    );
  // Modele ścienne mają punkt zaczepienia z tyłu, dlatego kolider idzie za środkiem AABB.
  const { min, max } = bounds[model];
  const [c, n] = [Math.round(Math.cos(yaw)), Math.round(Math.sin(yaw))];
  const mx = ((min[0] + max[0]) / 2) * scale,
    mz = ((min[2] + max[2]) / 2) * scale;
  const d = dims(model);
  const turned = n !== 0;
  const top = y + (h ?? d.h * scale);
  // Mebel z wnęką albo szerokim daszkiem: kilka pudełek po obrysie zamiast jednego wokół całości.
  const parts = inset ? null : footprint(model, scale, d.w * d.d * scale ** 2);
  if (parts)
    return parts.map(([a, b, e, f]) => {
      const xs = [a * c + e * n, b * c + f * n].sort((p, q) => p - q);
      const zs = [-a * n + e * c, -b * n + f * c].sort((p, q) => p - q);
      return collider(
        L,
        x + xs[0],
        x + xs[1],
        y,
        top,
        z + zs[0],
        z + zs[1],
        block,
      );
    });
  const cx = x + mx * c + mz * n,
    cz = z - mx * n + mz * c;
  const sx = ((turned ? d.d : d.w) * scale) / 2 - inset,
    sz = ((turned ? d.w : d.d) * scale) / 2 - inset;
  return collider(L, cx - sx, cx + sx, y, top, cz - sz, cz + sz, block);
}

/** Ława z wierzchem 0,48 m. */
export function bench(L, cx, cz) {
  furn(L, 'met_canteen_bench', cx, 0, cz);
}

/** Beczka z ogniem: niewidoczny blok `barrel` (kolizja, kotwica `fires`) i model z żarem. */
export function fireBarrel(L, x, y, z) {
  box(L, x - 0.45, x + 0.45, y, y + 0.95, z - 0.45, z + 0.45, 'rust', {
    shape: 'barrel',
    visible: false,
  });
  decor(L, 'kz_fire_barrel', x, y, z, 0.6);
}

/** Stalowy słup-dwuteownik `kz_column_*` z koliderem; `h` to 3.2, 4.2 albo 5.25 m. */
export function column(L, x, z, h, yaw = 0) {
  decor(L, `kz_column_${String(h).replace('.', '')}`, x, 0, z, yaw);
  collider(L, x - 0.15, x + 0.15, 0, h, z - 0.15, z + 0.15);
}

/** Barierka z modułów `kz_rail` (2 m) od `a` do `b` wzdłuż osi, z niewidocznym koliderem. */
export function railBars(L, axis, a, b, y, at) {
  const len = b - a;
  // Moduły skalują się o kilka procent, żeby stykały się bez zakładek.
  const n = Math.max(1, Math.round(len / 2));
  const scale = round(len / (2 * n));
  for (let i = 0; i < n; i++) {
    const p = a + (len / n) * (i + 0.5);
    if (axis === 'x') decor(L, 'kz_rail', p, y, at, 0, { scale });
    else decor(L, 'kz_rail', at, y, p, Q, { scale });
  }
  if (axis === 'x') collider(L, a, b, y, y + 1.1, at - 0.04, at + 0.04);
  else collider(L, at - 0.04, at + 0.04, y, y + 1.1, a, b);
}

/** Wpis siedzącego NPC (pozycja na siedzisku, wierzch 0,48 m). */
export const SEAT = {
  heightM: 0.48,
  offset: { x: -0.002812, y: -0.48, z: 0.333626 },
};

export function pt(x, z, y) {
  const p = { x: round(x), z: round(z) };
  if (y !== undefined) p.y = round(y);
  return p;
}

/**
 * Okładzina ściany od strony wnętrza z przęseł `kz_wall_bay` (blacha falista, słupek, korytko z kablami).
 * `side` jak w `room`, `skip` to odcinki bez okładziny (otwory). Przęsła skalują się do wysokości `h`.
 */
export function steelwork(L, r, side, h, skip = []) {
  const alongX = side === 'n' || side === 's';
  const [a, b] = alongX ? [r.x0, r.x1] : [r.z0, r.z1];
  const face = { n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[side];
  const yaw = { n: 0, s: PI, w: Q, e: -Q }[side];
  const free = [];
  let from = a;
  for (const [s0, s1] of [...skip].sort((p, q) => p[0] - q[0])) {
    if (s0 > from) free.push([from, s0]);
    from = s1;
  }
  if (from < b) free.push([from, b]);
  for (const [s0, s1] of free) {
    const n = Math.ceil((s1 - s0) / ((h / 3) * 2) - 0.01);
    const step = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const c = s0 + step * (i + 0.5);
      const model = i % 3 === 1 ? 'kz_wall_bay' : 'kz_wall_bay_plain';
      const scale = round(step / 2);
      if (alongX) decor(L, model, c, 0, face, yaw, { scale });
      else decor(L, model, face, 0, c, yaw, { scale });
    }
  }
}
