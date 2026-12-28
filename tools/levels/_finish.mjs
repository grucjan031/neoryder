// Wykończenie gotowej geometrii misji: rekwizyty przy ścianach, moduły ścienne i lampy z oprawą.
// Każdy element sprawdza miejsce: bryły, inne modele, cele, spawny, bramy, lasery i szerokość przejścia.
import { boundsOf, dresser } from './_dress.mjs';

const EPS = 0.02;
const hit = (a, b, m = 0) =>
  a.x0 - m < b.x1 - EPS &&
  a.x1 + m > b.x0 + EPS &&
  a.y0 < b.y1 - EPS &&
  a.y1 > b.y0 + EPS &&
  a.z0 - m < b.z1 - EPS &&
  a.z1 + m > b.z0 + EPS;
const aabb = (x, y, z, sx, sy, sz) => ({
  x0: x - sx / 2,
  x1: x + sx / 2,
  y0: y - sy / 2,
  y1: y + sy / 2,
  z0: z - sz / 2,
  z1: z + sz / 2,
});
/** Obrys bryły z obrotem (z zapasem: rzut obróconego prostopadłościanu). */
const blockBox = ({ position: p, size: s, rotation: r }) => {
  if (!r) return aabb(p.x, p.y, p.z, s.x, s.y, s.z);
  const [cx, sx, cy, sy, cz, sz] = [r.x, r.y, r.z].flatMap((a) => [
    Math.abs(Math.cos(a)),
    Math.abs(Math.sin(a)),
  ]);
  const y1 = s.y * cx + s.z * sx,
    z1 = s.y * sx + s.z * cx;
  const x2 = s.x * cy + z1 * sy,
    z2 = s.x * sy + z1 * cy;
  return aabb(p.x, p.y, p.z, x2 * cz + y1 * sz, x2 * sz + y1 * cz, z2);
};

export function finisher(level) {
  const D = dresser(level);
  const decorBox = (d) => {
    const f = D.footprint(
      d.model,
      d.position.x,
      d.position.y,
      d.position.z,
      d.yaw ?? 0,
      d.scale ?? 1,
    );
    return aabb(f.x, f.y, f.z, f.sx, f.sy, f.sz);
  };
  const solids = [
    ...level.blocks.map(blockBox),
    ...level.decor.map(decorBox),
    ...(level.gates ?? []).map((g) => blockBox(g.block)),
  ];
  const around = (p, r, h = 2.6) =>
    aabb(p.x, (p.y ?? 0) + h / 2, p.z, r * 2, h, r * 2);
  /** Miejsca, w których nie wolno niczego postawić. */
  const keep = [
    around(level.playerSpawn, 2),
    ...Object.values(level.objectivePositions ?? {}).map((p) => around(p, 1.9)),
    ...(level.checkpoints ?? []).map((c) => around(c.position, 1.5)),
    ...[
      ...(level.spawnPoints ?? []),
      ...(level.encounters ?? []).flatMap((e) => [
        ...e.spawnPoints,
        ...Object.values(e.deployment ?? {}).flat(),
      ]),
    ].map((p) => around(p, 1.1)),
    ...(level.gates ?? []).map((g) => {
      const b = blockBox(g.block);
      return {
        ...b,
        x0: b.x0 - 1.4,
        x1: b.x1 + 1.4,
        z0: b.z0 - 0.6,
        z1: b.z1 + 0.6,
      };
    }),
    ...(level.hazards ?? [])
      .filter((h) => h.from && h.to)
      .map((h) => ({
        x0: Math.min(h.from.x, h.to.x) - 0.9,
        x1: Math.max(h.from.x, h.to.x) + 0.9,
        y0: Math.min(h.from.y, h.to.y) - 1.6,
        y1: Math.max(h.from.y, h.to.y) + 1.2,
        z0: Math.min(h.from.z, h.to.z) - 0.4,
        z1: Math.max(h.from.z, h.to.z) + 0.4,
      })),
  ];
  const skipped = [];
  const count = { rows: 0, mounts: 0, lamps: 0 };
  const add = (box) => solids.push(box);
  // Kratki, progi i naklejki do 12 cm nie zajmują miejsca: mebel staje na nich.
  const free = (box, { margin = 0, reserve = true } = {}) =>
    !solids.some(
      (s) =>
        (s.y1 - box.y0 > 0.12 || box.y1 - box.y0 < 0.2) && hit(box, s, margin),
    ) && !(reserve && keep.some((k) => hit(box, k)));
  /** Obrys modelu przy ścianie razem z jego położeniem. */
  const seat = (at, model, u, { y, gap, scale, turn }) => {
    const f = D.frame(at);
    const yaw = f.yaw + turn;
    const b = D.footprint(model, 0, 0, 0, yaw, scale);
    const alongX = (at.axis ?? 'x') === 'x';
    const depth = alongX ? b.sz : b.sx;
    const [px, , pz] = f.at(u, 0, gap + depth / 2);
    return {
      x: px - b.x,
      z: pz - b.z,
      yaw,
      depth,
      length: alongX ? b.sx : b.sz,
      box: aabb(px, y + b.y, pz, b.sx, b.sy, b.sz),
    };
  };
  const spec = (item) => (typeof item === 'string' ? { model: item } : item);

  /**
   * Rekwizyty stojące przy ścianie od `from` do `to`. Pozycje listy: nazwa modelu, `{ model, scale, turn, gap, solid }`
   * albo liczba (przerwa w metrach). `aisle` to wymagana wolna szerokość przed meblem.
   */
  const row = (
    at,
    from,
    to,
    items,
    { y = 0, space = 0.35, aisle = 1.5, gap = 0.04 } = {},
  ) => {
    let u = from,
      i = 0,
      placed = 0;
    const tries = items.length;
    while (u < to) {
      const item = items[i % items.length];
      if (typeof item === 'number') {
        u += item;
        i++;
        continue;
      }
      let done = false;
      for (let k = 0; k < tries && !done; k++) {
        const it = spec(items[(i + k) % items.length]);
        if (typeof it === 'number') continue;
        const o = {
          y,
          gap: it.gap ?? gap,
          scale: it.scale ?? 1,
          turn: it.turn ?? 0,
        };
        const probe = seat(at, it.model, 0, o);
        const c = u + probe.length / 2;
        if (c + probe.length / 2 > to) continue;
        const s = seat(at, it.model, c, o);
        // Pas przed meblem: gracz i wróg mijają go bez ocierania się o przeciwległą przeszkodę.
        const ahead = { ...s.box, y0: y + 0.3, y1: y + 1.9 };
        const alongX = (at.axis ?? 'x') === 'x';
        const [lo, hi] = alongX ? ['z0', 'z1'] : ['x0', 'x1'];
        if (at.into > 0) {
          ahead[lo] = s.box[hi] + 0.05;
          ahead[hi] = s.box[hi] + aisle;
        } else {
          ahead[hi] = s.box[lo] - 0.05;
          ahead[lo] = s.box[lo] - aisle;
        }
        if (!free(s.box, { margin: 0.06 }) || !free(ahead, { reserve: false }))
          continue;
        const def =
          it.solid === false
            ? D.put(it.model, s.x, y, s.z, s.yaw, o.scale)
            : D.stand(it.model, s.x, s.z, s.yaw, {
                y,
                scale: o.scale,
                height: it.height,
              });
        it.on?.(def, s);
        add(s.box);
        u = c + probe.length / 2 + space;
        i += k + 1;
        placed++;
        done = true;
      }
      if (!done) u += 0.4;
    }
    count.rows += placed;
    if (!placed) skipped.push(`row ${from}…${to}`);
    return placed;
  };

  /** Płaskie moduły na ścianie co `step` metrów; pozycja listy jak w `row`, dodatkowo `y` i `on`. */
  const mounts = (
    at,
    from,
    to,
    items,
    { y = 2, step = 6, gap = 0.02 } = {},
  ) => {
    let i = 0;
    for (let u = from; u <= to; u += step) {
      for (let k = 0; k < items.length; k++) {
        const it = spec(items[(i + k) % items.length]);
        const o = {
          y: it.y ?? y,
          gap: it.gap ?? gap,
          scale: it.scale ?? 1,
          turn: it.turn ?? 0,
        };
        const low = boundsOf(it.model).min[1] * o.scale;
        const spot = [0, 0.7, -0.7, 1.4, -1.4]
          .map((d) => seat(at, it.model, u + d, { ...o, y: o.y - low }))
          .find((s) => free(s.box, { reserve: o.y < 2 }));
        if (!spot) continue;
        const def = D.put(
          it.model,
          spot.x,
          o.y - low,
          spot.z,
          spot.yaw,
          o.scale,
        );
        it.on?.(def, spot);
        add(spot.box);
        count.mounts++;
        i += k + 1;
        break;
      }
    }
  };

  /** Plakaty i mapy na ścianie; `items`: [nazwa, wysokość, folder]. */
  const posters = (at, us, items, { y = 1.9, out = 0.02 } = {}) => {
    const f = D.frame(at);
    us.forEach((u, i) => {
      const [name, h, folder] = items[i % items.length];
      const [x, py, z] = f.at(u, y, 0.06);
      const box = aabb(x, py, z, 0.3, h * 0.8, 0.3);
      // Ściana sama trafia w obrys plakatu; przeszkodą jest dopiero drobna bryła albo model.
      if (solids.some((s) => hit(box, s) && s.x1 - s.x0 < 8 && s.z1 - s.z0 < 8))
        return;
      f.poster(name, u, y, h, out, folder);
    });
  };

  /** Lampa sufitowa z modelem i światłem; `y` to wysokość sufitu albo belki. */
  const lamp = (
    model,
    x,
    y,
    z,
    color,
    intensity,
    range,
    { yaw = 0, scale = 1, drop = 0.9, extra } = {},
  ) => {
    const b = boundsOf(model);
    const py = y - b.max[1] * scale;
    const f = D.footprint(model, x, py, z, yaw, scale);
    const box = aabb(f.x, f.y, f.z, f.sx, f.sy, f.sz);
    if (!free(box, { reserve: false })) {
      skipped.push(`lamp ${model} ${x},${z}`);
      return false;
    }
    D.put(model, x, py, z, yaw, scale);
    D.light(x, box.y0 - drop, z, color, intensity, range, extra);
    add(box);
    count.lamps++;
    return true;
  };

  /** Wolnostojący rekwizyt; zwraca `false`, gdy nie ma miejsca. */
  const drop = (
    model,
    x,
    z,
    { yaw = 0, y = 0, scale = 1, margin = 1.3, solid = true, height } = {},
  ) => {
    const f = D.footprint(model, x, y, z, yaw, scale);
    const box = aabb(f.x, f.y, f.z, f.sx, f.sy, f.sz);
    const lifted = { ...box, y0: Math.max(box.y0, y + 0.06) };
    if (!free(lifted, { margin })) {
      skipped.push(`${model} ${x},${z}`);
      return false;
    }
    if (solid) D.stand(model, x, z, yaw, { y, scale, height });
    else D.put(model, x, y, z, yaw, scale);
    add(box);
    count.rows++;
    return true;
  };
  return {
    ...D,
    row,
    mounts,
    posters,
    lamp,
    drop,
    free,
    solids,
    keep,
    add,
    count,
    skipped,
  };
}
