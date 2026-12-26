// Wspólny zestaw map run28–run30: pokoje na kilku poziomach, ściany z otworami i opaskami, meble przy
// ścianach, plansze, biegi schodów i poręcze. Konfiguracja opisuje rzut, funkcje zwracają gotowe akcje mapy.
// Plik z prefiksem `_` nie jest generatorem. X na wschód, Z na południe, yaw 0 = przód modelu ku +Z.
import { readFileSync } from 'node:fs';
import { R, vec } from './_runKit.mjs';
import { box, segmentedWall, spans } from './_run3Kit.mjs';

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const BOUNDS = {
  ...read('../../../src/world/decorBounds.json'),
  ...read('../../../src/data/render/mapModelBounds.json'),
};
export const Q = Math.PI / 2,
  PI = Math.PI;
export const still = { walkable: false },
  hidden = { visible: false, walkable: false, bullets: false };
/** Granica mapy: zatrzymuje ciała, przepuszcza pociski. */
export const border = { visible: false, walkable: false, bullets: false };
export const bounds = (model) => {
  if (!BOUNDS[model]) throw new Error(`Brak obwiedni modelu ${model}`);
  return BOUNDS[model];
};

/**
 * `cfg`: `rooms` {id: {r:[x0,x1,z0,z1], y, h, floor, ceil, wall, name}}, `walls` [[oś, położenie, od, do, y0, y1, materiał?]],
 * `backing` podkład pod pojedynczym modułem (bez niego audyt bierze przerwę między pasami za przejście),
 * `dado` (id) => {low, band}: lamperia i pas na szerokich pasach między modułami zamiast gładkiej ramy,
 * `openings` [{axis, at, c, w, y, h, sill}], `core`/`frame`/`inlay` materiały ściany, opasek i listew, `thickness`.
 */
export function placeKit(k, cfg) {
  const {
    rooms,
    openings = [],
    walls = [],
    core,
    frame,
    inlay,
    thickness = 0.3,
    backing = false,
    dado,
  } = cfg;
  const half = thickness / 2;
  const cutsOf = (axis, at, a, b, y0, y1) =>
    openings.filter(
      (o) =>
        o.axis === axis &&
        o.at === at &&
        o.c > a &&
        o.c < b &&
        o.y < y1 - 0.05 &&
        o.y + o.h > y0 + 0.05,
    );

  function wall([axis, at, a, b, y0, y1, material = core]) {
    const cuts = cutsOf(axis, at, a, b, y0, y1);
    segmentedWall(
      k,
      axis,
      at,
      a,
      b,
      y0,
      y1,
      material,
      cuts.map((o) => [
        o.c - o.w / 2,
        o.c + o.w / 2,
        o.y + (o.sill ?? 0),
        Math.min(o.y + o.h, y1),
      ]),
      thickness,
    );
    for (const o of cuts) {
      if (o.bare) continue;
      const deep = thickness + 0.2,
        lo = o.y + (o.sill ?? 0),
        hi = o.y + o.h;
      const place = (c, y, w, h, d, m) =>
        axis === 'x'
          ? box(k, c, y, at, w, h, d, m, still)
          : box(k, at, y, c, d, h, w, m, still);
      for (const s of [-1, 1]) {
        // 6 mm przed czołem ściany: opaska i mur w jednej płaszczyźnie migotałyby w każdym przejściu.
        place(
          o.c + s * (o.w / 2 + 0.047),
          (lo + hi) / 2,
          0.106,
          hi - lo,
          deep,
          frame,
        );
        place(
          o.c + s * (o.w / 2 - 0.006),
          (lo + hi) / 2,
          0.02,
          hi - lo,
          0.07,
          inlay,
        );
      }
      place(o.c, hi + 0.054, o.w + 0.2, 0.12, deep + 0.02, frame);
      if (o.sill) place(o.c, lo - 0.034, o.w + 0.2, 0.08, deep + 0.02, frame);
    }
  }

  /** Podłogi i stropy pokoi; `holes` {id: [prostokąty otworów w podłodze]}. */
  function slabs({ holes = {}, thick = 0.4, noCeil = [] } = {}) {
    for (const [id, room] of Object.entries(rooms)) {
      const [x0, x1, z0, z1] = room.r;
      if (room.floor)
        k.p.slab({
          rect: R(x0, x1, z0, z1),
          y: room.y,
          holes: holes[id] ?? [],
          material: room.floor,
          thickness: thick - 0.02,
        });
      if (room.ceil && !noCeil.includes(id))
        ceiling(room.r, room.y + room.h, room.ceil, holes[`${id}^`] ?? []);
    }
  }
  function ceiling([x0, x1, z0, z1], y, material, holes = [], thick = 0.02) {
    // Podsufitka jest cienka: leży pod płytą wyższej kondygnacji albo pod osobnym dachem.
    k.p.slab({
      rect: R(x0 + 0.02, x1 - 0.02, z0 + 0.02, z1 - 0.02),
      y: y + thick,
      holes,
      material,
      thickness: thick,
      ceiling: true,
      walkable: false,
    });
  }

  const faces = (r) => {
    const [x0, x1, z0, z1] = r;
    return [
      ['n', 'x', z0, x0, x1, 0, 1],
      ['s', 'x', z1, x0, x1, PI, -1],
      ['w', 'z', x0, z0, z1, Q, 1],
      ['e', 'z', x1, z0, z1, -Q, -1],
    ];
  };
  const insetOf = (room, side) =>
    typeof room.inset === 'object'
      ? (room.inset[side] ?? half)
      : (room.inset ?? half);
  const cladded = new Map();
  /**
   * Okładzina: cienkie lico w materiale pokoju i moduły (`pattern` w pętli, szerokość `unit`) między otworami.
   * `skip` strony bez niczego, `plain` strony tylko z licem, `y`/`h` pas inny niż cały pokój.
   */
  function clad(
    id,
    pattern,
    { skip = '', plain = '', unit = 3, y, h, salt = 0, depth = 0.13 } = {},
  ) {
    const room = rooms[id];
    const y0 = y ?? room.y,
      high = h ?? room.h;
    let n = salt;
    for (const [side, axis, at, a, b, yaw, sign] of faces(room.r)) {
      if (skip.includes(side)) continue;
      const face = at + sign * insetOf(room, side);
      const gaps = cutsOf(axis, at, a, b, y0, y0 + high).map((o) => [
        o.c - o.w / 2 - 0.1,
        o.c + o.w / 2 + 0.1,
        o.sill ? o.y + o.sill - 0.08 : o.y,
        o.y + o.h + 0.12,
      ]);
      if (room.wall)
        segmentedWall(
          k,
          axis,
          face + sign * 0.01,
          a + half,
          b - half,
          y0,
          y0 + high,
          room.wall,
          gaps,
          0.02,
        );
      if (!pattern || plain.includes(side)) continue;
      cladded.set(`${id}:${side}`, depth);
      const inner = face + sign * 0.02;
      const strip = (u, v) => {
        if (v - u < 0.04) return;
        const c = (u + v) / 2,
          m = inner + sign * 0.03;
        box(
          k,
          axis === 'x' ? c : m,
          y0 + high / 2,
          axis === 'x' ? m : c,
          axis === 'x' ? v - u : 0.06,
          high,
          axis === 'x' ? 0.06 : v - u,
          dado ? room.wall : frame,
          still,
        );
        // Szerszy odcinek dostaje ramkę i wypełnienie w materiale ściany albo lamperię jak w modułach.
        const plate = (y, w, tall, d, mat) => {
          const mm = inner + (sign * d) / 2;
          box(
            k,
            axis === 'x' ? c : mm,
            y,
            axis === 'x' ? mm : c,
            axis === 'x' ? w : d,
            tall,
            axis === 'x' ? d : w,
            mat,
            still,
          );
        };
        const wide = v - u;
        if (dado) {
          const { low, band } = dado(id);
          plate(y0 + 0.105, wide - 0.028, 0.19, 0.092, frame);
          plate(y0 + 0.82, wide - 0.036, 1.24, 0.075, low);
          plate(y0 + 1.56, wide - 0.044, 0.22, 0.085, band);
          for (const y of [1.44, 1.68])
            plate(y0 + y, wide - 0.012, 0.035, 0.115, inlay);
          plate(y0 + high - 0.14, wide - 0.02, 0.16, 0.12, room.wall);
          if (wide > 0.5) {
            const mid = (1.86 + high - 0.38) / 2,
              tall = high - 0.38 - 1.86;
            plate(y0 + mid, wide - 0.26, tall, 0.072, inlay);
            plate(y0 + mid, wide - 0.34, tall - 0.08, 0.08, room.wall);
          }
        } else if (wide > 0.5 && room.wall)
          for (const [d, cut, mat] of [
            [0.075, 0.13, inlay],
            [0.09, 0.17, room.wall],
          ])
            plate(
              y0 + high / 2 + 0.05,
              wide - 2 * cut,
              high - 0.3 - 2 * cut,
              d,
              mat,
            );
      };
      for (const [u, v] of spans(
        a + half,
        b - half,
        gaps.map(([p, q]) => [p, q]),
      )) {
        const count = Math.floor((v - u + 0.001) / unit);
        const rest = (v - u - count * unit) / 2;
        strip(u, u + rest);
        strip(v - rest, v);
        if (backing && count === 1) {
          const c = (u + v) / 2,
            m = inner + sign * 0.018;
          box(
            k,
            axis === 'x' ? c : m,
            y0 + high / 2,
            axis === 'x' ? m : c,
            axis === 'x' ? unit : 0.028,
            high,
            axis === 'x' ? 0.028 : unit,
            room.wall,
            still,
          );
        }
        for (let i = 0; i < count; i++) {
          const c = u + rest + unit * (i + 0.5);
          k.deco(
            pattern[n++ % pattern.length],
            axis === 'x' ? c : inner,
            y0,
            axis === 'x' ? inner : c,
            yaw,
          );
        }
      }
    }
  }

  /**
   * Okładzina elewacji: moduły na zewnętrznym licu ściany między otworami. `out` = -1 (ku ujemnym) albo 1;
   * reszty odcinka domyka pas `filler`.
   */
  function outer(
    axis,
    at,
    a,
    b,
    y,
    h,
    pattern,
    out,
    { unit = 3, filler = core, salt = 0, deep = 0.08 } = {},
  ) {
    const face = at + out * half;
    const yaw = axis === 'x' ? (out > 0 ? 0 : PI) : out > 0 ? Q : -Q;
    const gaps = cutsOf(axis, at, a, b, y, y + h).map((o) => [
      o.c - o.w / 2 - 0.1,
      o.c + o.w / 2 + 0.1,
      o,
    ]);
    let n = salt;
    const strip = (u, v, y0, y1) => {
      if (v - u < 0.02 || y1 - y0 < 0.02) return;
      const c = (u + v) / 2,
        m = face + (out * deep) / 2;
      box(
        k,
        axis === 'x' ? c : m,
        (y0 + y1) / 2,
        axis === 'x' ? m : c,
        axis === 'x' ? v - u : deep,
        y1 - y0,
        axis === 'x' ? deep : v - u,
        filler,
        still,
      );
    };
    for (const [u, v] of spans(
      a,
      b,
      gaps.map(([p, q]) => [p, q]),
    )) {
      const count = Math.floor((v - u + 0.001) / unit),
        rest = (v - u - count * unit) / 2;
      strip(u, u + rest, y, y + h);
      strip(v - rest, v, y, y + h);
      for (let i = 0; i < count; i++) {
        const c = u + rest + unit * (i + 0.5);
        k.deco(
          pattern[n++ % pattern.length],
          axis === 'x' ? c : face,
          y,
          axis === 'x' ? face : c,
          yaw,
        );
      }
    }
    for (const [u, v, o] of gaps) {
      strip(u, v, o.y + o.h + 0.12, y + h);
      if (o.sill) strip(u, v, y, o.y + o.sill - 0.08);
    }
  }

  const footprint = (model, x, y, z, yaw, scale = 1) => {
    const { min, max } = bounds(model);
    const cx = ((min[0] + max[0]) / 2) * scale,
      cz = ((min[2] + max[2]) / 2) * scale;
    const w = (max[0] - min[0]) * scale,
      h = (max[1] - min[1]) * scale,
      d = (max[2] - min[2]) * scale;
    const turns = yaw / Q,
      square = Math.abs(turns - Math.round(turns)) < 1e-3;
    const odd = square && Math.abs(Math.round(turns)) % 2 === 1;
    return {
      position: vec(
        x + cx * Math.cos(yaw) + cz * Math.sin(yaw),
        y + ((min[1] + max[1]) / 2) * scale,
        z - cx * Math.sin(yaw) + cz * Math.cos(yaw),
      ),
      size: odd ? vec(d, h, w) : vec(w, h, d),
      ...(square ? {} : { rotation: vec(0, yaw, 0) }),
    };
  };
  /** Mebel z niewidoczną bryłą ciała (obwiednia; nieregularne modele poprawia `fitBodies`). */
  function put(model, x, z, yaw = 0, y = 0, scale) {
    k.deco(model, x, y, z, yaw, scale);
    k.arena.block({
      ...footprint(model, x, y, z, yaw, scale),
      material: 'metal',
      ...hidden,
    });
  }
  /** Miejsce przy ścianie pokoju: `along` wzdłuż ściany, `out` odległość od lica. */
  function spot(id, side, along, out = 0) {
    const room = rooms[id],
      [x0, x1, z0, z1] = room.r;
    const d = insetOf(room, side) + 0.02 + out;
    return {
      n: [along, z0 + d, 0],
      s: [along, z1 - d, PI],
      w: [x0 + d, along, Q],
      e: [x1 - d, along, -Q],
    }[side];
  }
  const gapOf = (id, side) => cladded.get(`${id}:${side}`) ?? 0.02;
  /** Mebel plecami do ściany; `y` względem podłogi pokoju. */
  function against(
    id,
    side,
    along,
    model,
    { y = 0, collide = true, gap = gapOf(id, side), scale } = {},
  ) {
    const [x, z, yaw] = spot(
      id,
      side,
      along,
      gap - bounds(model).min[2] * (scale ?? 1),
    );
    if (collide) put(model, x, z, yaw, rooms[id].y + y, scale);
    else k.deco(model, x, rooms[id].y + y, z, yaw, scale);
    return [x, z];
  }
  /** Rzecz ścienna (tył modelu w z = 0) na wysokości `y` nad podłogą pokoju. */
  function hang(id, side, along, y, model, { gap = 0.06, scale } = {}) {
    const [x, z, yaw] = spot(id, side, along, gap);
    k.deco(model, x, rooms[id].y + y, z, yaw, scale);
    return [x, z];
  }
  /** Plansza w przestrzeni; `folder` pusty = dekal. */
  function print(
    texture,
    x,
    y,
    z,
    w,
    h,
    yaw = 0,
    { surface = 'wall', folder = 'posters', opacity = 1 } = {},
  ) {
    k.decals.push({
      texture,
      ...(folder ? { textureFolder: folder } : {}),
      surface,
      position: vec(x, y, z),
      yaw,
      size: { w, h },
      opacity,
    });
  }
  /** Oprawiona plansza na ścianie pokoju; `y` środka nad podłogą pokoju. */
  function art(
    id,
    side,
    along,
    y,
    texture,
    w,
    h,
    {
      frame: rim = inlay,
      folder = 'posters',
      gap = gapOf(id, side) - 0.055,
      border: edge = 0.08,
    } = {},
  ) {
    const flat = side === 'n' || side === 's';
    const [x, z] = spot(id, side, along, gap + 0.04);
    const base = rooms[id].y + y;
    if (rim)
      box(
        k,
        x,
        base,
        z,
        flat ? w + 2 * edge : 0.08,
        h + 2 * edge,
        flat ? 0.08 : w + 2 * edge,
        rim,
        still,
      );
    const [px, pz, yaw] = spot(id, side, along, gap + (rim ? 0.086 : 0.02));
    print(texture, px, base, pz, w, h, yaw, { folder });
  }
  /** Neon na ścianie pokoju w ciemnej ramie konstrukcyjnej (ramę dodaje renderer). */
  function sign(
    id,
    side,
    along,
    y,
    texture,
    w,
    h,
    tint,
    flicker = 0,
    gap = gapOf(id, side) + 0.08,
  ) {
    const [x, z, yaw] = spot(id, side, along, gap);
    k.neon(texture, x, rooms[id].y + y, z, w, h, yaw, tint, flicker);
  }

  /** Światło z podłogą plamy na poziomie pokoju. */
  const light = (x, y, z, color, power, range, { floorY = 0, ...opts } = {}) =>
    k.light(x, y, z, color, power, range, { floorY, ...opts });

  /**
   * Bieg schodów z widocznych stopni wzdłuż osi: `from` niżej, `to` wyżej; `base` do tej wysokości bieg jest zabudowany.
   * Stopnie są chodliwe, krawędź ma jasny nosek.
   */
  function flight(
    from,
    to,
    width,
    {
      material,
      side = frame,
      nose = inlay,
      base = from.y,
      stepRise = 0.2,
      rails = [],
      railMaterial = inlay,
    } = {},
  ) {
    const alongX = Math.abs(to.x - from.x) > 0.01;
    const run = alongX ? to.x - from.x : to.z - from.z,
      dir = Math.sign(run),
      length = Math.abs(run);
    const count = Math.round((to.y - from.y) / stepRise),
      rise = (to.y - from.y) / count,
      depth = length / count;
    const place = (s, y, across, h, d, m, opts, off = 0) => {
      const p = (alongX ? from.x : from.z) + dir * s;
      return alongX
        ? box(k, p, y, from.z + off, d, h, across, m, opts)
        : box(k, from.x + off, y, p, across, h, d, m, opts);
    };
    for (let i = 0; i < count; i++) {
      const top = from.y + rise * (i + 1),
        s = depth * (i + 0.5);
      place(s, top - 0.09, width, 0.18, depth, material, { walkable: true });
      place(
        s - depth / 2 - 0.004,
        top - 0.032,
        width - 0.06,
        0.06,
        0.02,
        nose,
        { walkable: true },
      );
      if (top - 0.18 - base > 0.03)
        place(
          s,
          (top - 0.18 + base) / 2,
          width - 0.02,
          top - 0.18 - base,
          depth,
          side,
          { walkable: true },
        );
    }
    const angle = Math.atan2(to.y - from.y, length) * dir;
    const rotation = alongX ? vec(0, 0, angle) : vec(-angle, 0, 0);
    const slope = Math.hypot(length, to.y - from.y);
    for (const s of rails) {
      const off = s * (width / 2 - 0.05),
        midY = (from.y + to.y) / 2;
      const at = (h, d, y, m, opts) =>
        k.arena.block({
          size: alongX ? vec(slope, h, d) : vec(d, h, slope),
          position: alongX
            ? vec((from.x + to.x) / 2, midY + y, from.z + off)
            : vec(from.x + off, midY + y, (from.z + to.z) / 2),
          rotation,
          material: m,
          ...opts,
        });
      at(0.07, 0.09, 1.12, railMaterial, still);
      at(1.1, 0.08, 0.62, 'metal', hidden);
      const posts = Math.max(2, Math.round(length / 1.1));
      for (let i = 0; i <= posts; i++) {
        const t = (0.12 + ((length - 0.24) * i) / posts) / length;
        const y = from.y + (to.y - from.y) * t;
        place(length * t, y + 0.58, 0.05, 1.08, 0.05, railMaterial, still, off);
      }
    }
  }
  /** Balustrada z modułów wzdłuż osi, z niewidoczną kolizją. */
  function rail(
    model,
    axis,
    at,
    a,
    b,
    y,
    { unit = 2, high = 1.1, thick = 0.1, collide = true } = {},
  ) {
    const n = Math.max(1, Math.round((b - a) / unit)),
      step = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const c = a + step * (i + 0.5);
      k.arena.decor(
        model,
        axis === 'x' ? vec(c, y, at) : vec(at, y, c),
        axis === 'x' ? 0 : Q,
      );
    }
    if (collide)
      box(
        k,
        axis === 'x' ? (a + b) / 2 : at,
        y + high / 2,
        axis === 'x' ? at : (a + b) / 2,
        axis === 'x' ? b - a : thick,
        high,
        axis === 'x' ? thick : b - a,
        'metal',
        hidden,
      );
  }
  /** Niewidoczna granica mapy na odcinku [a, b] od `y0` do `y1`. */
  function edge(axis, at, a, b, y0, y1, thick = 0.3) {
    box(
      k,
      axis === 'x' ? (a + b) / 2 : at,
      (y0 + y1) / 2,
      axis === 'x' ? at : (a + b) / 2,
      axis === 'x' ? b - a : thick,
      y1 - y0,
      axis === 'x' ? thick : b - a,
      'metal',
      border,
    );
  }
  const npc = (id, x, z, yaw, state, y = 0) =>
    k.civilians.push({
      id,
      position: vec(x, y, z),
      yaw,
      ...(state ? { state } : {}),
    });

  return {
    outer,
    wall,
    walls: () => walls.forEach(wall),
    slabs,
    ceiling,
    clad,
    put,
    against,
    hang,
    print,
    art,
    sign,
    light,
    flight,
    rail,
    edge,
    npc,
    spot,
    footprint,
  };
}
export { box };
