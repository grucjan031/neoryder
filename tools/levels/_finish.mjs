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
  const box = aabb(p.x, p.y, p.z, x2 * cz + y1 * sz, x2 * sz + y1 * cz, z2);
  // Pochylnia: `passable` zostawia przed nią wolne miejsce.
  if (r.x || r.z) box.sloped = true;
  // Bryła na ukos: jej prostokąt jest większy od niej, więc nie nadaje się na lico pod obraz.
  if ([r.x, r.y, r.z].some((a) => Math.abs(Math.sin(2 * (a ?? 0))) > 0.01))
    box.skew = true;
  return box;
};

export function finisher(level) {
  const base = dresser(level);
  /** Postawione meble z bryłami; `heal` zdejmuje te, które odcięły przejście. */
  const placed = [];
  const D = {
    ...base,
    stand: (model, x, z, ...rest) => {
      const def = base.stand(model, x, z, ...rest);
      placed.push({ def, hull: level.blocks.at(-1), x, z });
      return def;
    },
  };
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
    ...level.blocks.map((b) => ({
      ...blockBox(b),
      soft: b.visible === false,
    })),
    ...level.decor.map((d) => ({ ...decorBox(d), soft: true })),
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
  const groundY = level.playerSpawn.y ?? 0;
  const points = [
    ...(level.spawnPoints ?? []),
    ...Object.values(level.objectivePositions ?? {}),
    ...(level.checkpoints ?? []).map((c) => c.position),
    ...(level.encounters ?? []).flatMap((e) => [
      ...e.spawnPoints,
      ...Object.values(e.deployment ?? {}).flat(),
      ...(e.stealth?.patrols?.flatMap((p) => p.points) ?? []),
    ]),
    ...(level.allies ?? []).map((a) => a.spawn),
    ...(level.escort
      ? [
          level.escort.start,
          level.escort.station,
          ...(level.escort.hideSpots ?? []),
        ]
      : []),
    ...(level.objectiveNpcs ?? []).map((n) => n.spawn),
  ].filter((p) => p && Math.abs((p.y ?? groundY) - groundY) < 0.05);
  keep.push(...points.map((p) => around(p, 1.05)));
  /** Komórki 1 m osiągalne od startu, tak jak liczy je walidacja poziomu. */
  const reach = () => {
    const cells = (list) => {
      const set = new Set();
      for (const b of list)
        for (let x = Math.floor(b.x0 + 1e-3); x < b.x1 - 1e-3; x++)
          for (let z = Math.floor(b.z0 + 1e-3); z < b.z1 - 1e-3; z++)
            set.add(x + ',' + z);
      return set;
    };
    const boxes = level.blocks.map(blockBox);
    const floor = cells(boxes.filter((b) => Math.abs(b.y1 - groundY) < 0.011));
    const wall = cells(
      boxes.filter((b) => b.y0 <= groundY + 0.01 && b.y1 > groundY + 0.01),
    );
    const start = [
      Math.floor(level.playerSpawn.x),
      Math.floor(level.playerSpawn.z),
    ];
    const seen = new Set([start.join()]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const [x, z] = queue[i];
      for (const [nx, nz] of [
        [x - 1, z],
        [x + 1, z],
        [x, z - 1],
        [x, z + 1],
      ]) {
        const k = nx + ',' + nz;
        if (seen.has(k) || !floor.has(k) || wall.has(k)) continue;
        seen.add(k);
        queue.push([nx, nz]);
      }
    }
    return seen;
  };
  const cellOf = (p) => Math.floor(p.x) + ',' + Math.floor(p.z);
  const before = reach();
  const watched = points.filter((p) => before.has(cellOf(p)));
  /** Podświetlana gablota ma pustą, białą szybę: wklej reklamę tam, gdzie nikt jej nie dał. */
  const ADS = [
    'mtr_ad_puls',
    'mtr_ad_helixa',
    'mtr_ad_nereida',
    'mtr_ad_ramen',
  ];
  const fillLightboxes = () => {
    let i = 0;
    for (const d of level.decor) {
      if (d.model !== 'mtr_citylight') continue;
      const { x, y, z } = d.position,
        k = d.scale ?? 1,
        yaw = d.yaw ?? 0;
      const taken = level.decals.some(
        (q) =>
          q.surface === 'wall' &&
          Math.hypot(q.position.x - x, q.position.z - z) < 0.4 &&
          Math.abs(q.position.y - y - 1.26 * k) < 0.6,
      );
      if (taken) continue;
      for (const side of [0, Math.PI]) {
        const face = yaw + side,
          out = 0.125 * k;
        level.decals.push({
          texture: ADS[i++ % ADS.length],
          textureFolder: 'posters',
          position: {
            x: Math.round((x + Math.sin(face) * out) * 1e3) / 1e3,
            y: Math.round((y + 1.26 * k) * 1e3) / 1e3,
            z: Math.round((z + Math.cos(face) * out) * 1e3) / 1e3,
          },
          size: { w: 1.12 * k, h: 1.68 * k },
          yaw: Math.round(face * 1e3) / 1e3,
          surface: 'wall',
          opacity: 1,
          lit: true,
        });
      }
    }
  };
  const heal = () => {
    fillLightboxes();
    let removed = 0;
    for (; placed.length; removed++) {
      const now = reach();
      const lost = watched.find((p) => !now.has(cellOf(p)));
      if (!lost) break;
      const d = (q) => Math.hypot(q.x - lost.x, q.z - lost.z);
      const near = placed.reduce((a, b) => (d(b) < d(a) ? b : a));
      placed.splice(placed.indexOf(near), 1);
      level.decor.splice(level.decor.indexOf(near.def), 1);
      level.blocks.splice(level.blocks.indexOf(near.hull), 1);
    }
    count.healed = removed;
  };
  let strict = false;
  const skipped = [];
  const count = { rows: 0, mounts: 0, lamps: 0 };
  const add = (box) => solids.push(box);
  // Kratki, progi i naklejki do 12 cm nie zajmują miejsca: mebel staje na nich.
  const free = (box, { margin = 0, reserve = true } = {}) =>
    !solids.some(
      (s) =>
        (s.y1 - box.y0 > (strict ? 0.03 : 0.12) || box.y1 - box.y0 < 0.2) &&
        hit(box, s, margin),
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
      if (process.env.WHY) {
        const s = solids.find(
          (q) =>
            (q.y1 - lifted.y0 > 0.12 || lifted.y1 - lifted.y0 < 0.2) &&
            hit(lifted, q, margin),
        );
        const r = (q) =>
          Object.values(q)
            .map((n) => +n.toFixed(1))
            .join(' ');
        console.log(
          model,
          x,
          z,
          s ? 'bryła ' + r(s) : 'strefa ' + r(keep.find((k) => hit(lifted, k))),
        );
      }
      skipped.push(`${model} ${x},${z}`);
      return false;
    }
    if (solid) D.stand(model, x, z, yaw, { y, scale, height });
    else D.put(model, x, y, z, yaw, scale);
    add(box);
    count.rows++;
    return true;
  };
  /** Latarnia: słup z modelu i światło pod oprawą. */
  const post = (
    x,
    z,
    {
      yaw = 0,
      y = 0,
      color = '#ffd3a0',
      intensity = 34,
      range = 16,
      margin = 0.25,
    } = {},
  ) => {
    // Zajęte miejsce: słup przesuwa się wzdłuż drogi zamiast znikać.
    const from = skipped.length;
    const dx = [0, 1, -1, 2, -2, 3, -3].find((d) =>
      drop('city_street_lamp', x + d, z, { yaw, y, margin }),
    );
    if (dx === undefined) return false;
    skipped.length = from;
    x += dx;
    D.light(
      x + Math.sin(yaw) * 0.9,
      y + 3.9,
      z + Math.cos(yaw) * 0.9,
      color,
      intensity,
      range,
    );
    count.lamps++;
    return true;
  };
  /** Zamiana materiałów w zakresie x; `when` zawęża bryły. */
  const repaint = (x0, x1, map, when = () => true) => {
    for (const b of level.blocks)
      if (
        b.position.x >= x0 &&
        b.position.x <= x1 &&
        map[b.material] &&
        when(b)
      )
        b.material = map[b.material];
  };
  /**
   * Meble dosunięte do prawdziwego lica ściany po obu stronach pasa. `axis` to kierunek pasa, `mid` jego środek.
   * Lico wyszukuje sama: pierwsza bryła wysokości ściany za pasem `lane` metrów, na całej długości mebla.
   * Z `hang` rzeczy wiszą na wysokości `hang` i nie dostają bryły.
   */
  const hug = (
    from,
    to,
    items,
    {
      axis = 'x',
      y = 0,
      lane = 3,
      reach = 22,
      space = 1.4,
      aisle = 2,
      sides = [-1, 1],
      mid = 0,
      clear = 0,
      hang,
      max = Infinity,
    } = {},
  ) => {
    const [a0, a1, b0, b1] =
      axis === 'x' ? ['x0', 'x1', 'z0', 'z1'] : ['z0', 'z1', 'x0', 'x1'];
    let placed = 0;
    for (const side of sides) {
      const list = side < 0 ? items : [...items].reverse();
      let u = from,
        i = 0;
      while (u < to && placed < max) {
        let step = 0.5;
        for (let k = 0; k < list.length; k++) {
          const it = spec(list[(i + k) % list.length]);
          const at = { axis, face: 0, into: -side };
          const low =
            hang === undefined
              ? 0
              : boundsOf(it.model).min[1] * (it.scale ?? 1);
          const base = hang === undefined ? y : y + (it.y ?? hang) - low;
          const o = {
            y: base,
            gap: 0,
            scale: it.scale ?? 1,
            turn: it.turn ?? 0,
          };
          const size = seat(at, it.model, 0, o);
          const c = u + size.length / 2;
          if (c + size.length / 2 > to) continue;
          const lo = c - size.length / 2,
            hi = c + size.length / 2;
          const y0 = hang === undefined ? y + 0.3 : size.box.y0,
            y1 = hang === undefined ? y + 1.9 : size.box.y1;
          const wall = solids
            .filter((b) => b[a0] < hi && b[a1] > lo && b.y0 < y1 && b.y1 > y0)
            .map((b) => ({ b, d: side > 0 ? b[b0] - mid : mid - b[b1] }))
            .filter(({ d }) => d >= lane && d <= reach)
            .sort((p, q) => p.d - q.d)[0];
          // Mebel stoi tylko przy wysokiej ścianie, nie przy innym meblu ani barierce.
          if (!wall || wall.b.y1 < y + 2.3) continue;
          if (hang !== undefined && (wall.b.soft || wall.b.skew)) continue;
          // Rzecz wisząca, a w mapach z piętrami także mebel, musi mieć za sobą całe lico: bez drzwi, okien i słupów.
          if (hang !== undefined || strict) {
            const back = solids
              .filter(
                (b) =>
                  b[a0] < hi &&
                  b[a1] > lo &&
                  b.y0 <= y0 + 0.05 &&
                  b.y1 >= (hang === undefined ? y + 2.3 : y1) &&
                  Math.abs((side > 0 ? b[b0] - mid : mid - b[b1]) - wall.d) <
                    0.12,
              )
              .sort((p, q) => p[a0] - q[a0]);
            let end = lo + 0.05;
            for (const b of back)
              if (b[a0] <= end + 0.02) end = Math.max(end, b[a1]);
            if (end < hi - 0.05) continue;
          }
          const face = mid + side * wall.d;
          const s = seat({ ...at, face }, it.model, c, {
            ...o,
            gap: it.gap ?? (hang === undefined ? 0.05 : 0.01),
          });
          if ((side > 0 ? s.box[b0] - mid : mid - s.box[b1]) < clear) continue;
          if (
            !free(s.box, {
              margin: hang === undefined ? 0.02 : 0,
              reserve: hang === undefined,
            })
          )
            continue;
          if (hang === undefined) {
            const ahead = { ...s.box, y0: y + 0.3, y1: y + 1.9 };
            if (side > 0) {
              ahead[b1] = s.box[b0] - 0.05;
              ahead[b0] = s.box[b0] - aisle;
            } else {
              ahead[b0] = s.box[b1] + 0.05;
              ahead[b1] = s.box[b1] + aisle;
            }
            if (
              !free(ahead, { reserve: false }) ||
              !grounded(s.box, y) ||
              !passable([s.box], y)
            )
              continue;
          }
          if (hang !== undefined || it.solid === false)
            D.put(it.model, s.x, base, s.z, s.yaw, o.scale);
          else
            D.stand(it.model, s.x, s.z, s.yaw, {
              y,
              scale: o.scale,
              height: it.height,
            });
          add(s.box);
          placed++;
          i += k + 1;
          step = size.length + space;
          break;
        }
        u += step;
      }
    }
    count.rows += placed;
    if (!placed) skipped.push(`hug ${from}…${to}`);
    return placed;
  };
  /** Czy pod całym meblem jest podłoga na wysokości `y`. */
  const grounded = (box, y) =>
    [
      [box.x0, box.z0],
      [box.x1, box.z0],
      [box.x0, box.z1],
      [box.x1, box.z1],
    ].every(([x, z]) =>
      solids.some(
        (s) =>
          x >= s.x0 - 0.05 &&
          x <= s.x1 + 0.05 &&
          z >= s.z0 - 0.05 &&
          z <= s.z1 + 0.05 &&
          Math.abs(s.y1 - y) < 0.13,
      ),
    );

  /**
   * Małe grupy na pustych połaciach: siatka co `step` m, każda grupa z listy `sets` to [[model, dx, dz, yaw], …].
   * Grupa staje w całości albo wcale; `margin` to wolne przejście dookoła.
   */
  const scatter = (
    x0,
    x1,
    z0,
    z1,
    sets,
    { y = 0, step = 9, margin = 1.5, lane = 0 } = {},
  ) => {
    let n = 0;
    for (let x = x0 + step / 2; x < x1; x += step)
      for (let z = z0 + step / 2; z < z1; z += step) {
        for (let k = 0; k < sets.length * 5; k++) {
          const set = sets[(n + k) % sets.length];
          const [ox, oz] = [
            [0, 0],
            [step / 4, 0],
            [-step / 4, step / 5],
            [0, step / 4],
            [0, -step / 4],
          ][Math.floor(k / sets.length)];
          const parts = set.map(([model, dx, dz, yaw = 0, scale = 1]) => {
            const px = x + ox + dx,
              pz = z + oz + dz;
            const f = D.footprint(model, px, y, pz, yaw, scale);
            return {
              model,
              px,
              pz,
              yaw,
              scale,
              box: aabb(f.x, f.y, f.z, f.sx, f.sy, f.sz),
            };
          });
          const fits = parts.every(
            ({ box }) =>
              (box.z0 > lane || box.z1 < -lane) &&
              free({ ...box, y0: Math.max(box.y0, y + 0.13) }, { margin }) &&
              grounded(box, y),
          );
          if (!fits) continue;
          if (
            !passable(
              parts.map((p) => p.box),
              y,
            )
          )
            continue;
          for (const p of parts) {
            D.stand(p.model, p.px, p.pz, p.yaw, { y, scale: p.scale });
            add(p.box);
            count.rows++;
          }
          n++;
          break;
        }
      }
    if (!n) skipped.push(`scatter ${x0}…${x1}`);
    return n;
  };

  /** Lampy w ciemnych miejscach: pod dachem oprawa sufitowa, pod niebem latarnia. */
  const brighten = (
    x0,
    x1,
    zs,
    {
      y = 0,
      step = 10,
      near = 8,
      color = '#ffd3a0',
      indoor = color,
      intensity = 34,
      range = 15,
      model = 'fus_highbay_light_strip',
      maxDrop = Infinity,
      posts = true,
      max = Infinity,
    } = {},
  ) => {
    let n = 0;
    for (let x = x0 + step / 2; x < x1; x += step)
      for (const z of zs) {
        if (n >= max) return n;
        const lit = level.lights.some(
          (l) =>
            l.intensity >= 12 &&
            Math.abs(l.position.y - y) < 9 &&
            Math.hypot(l.position.x - x, l.position.z - z) < near,
        );
        if (lit) continue;
        const roof = solids
          .filter(
            (b) =>
              b.x0 < x &&
              b.x1 > x &&
              b.z0 < z &&
              b.z1 > z &&
              b.y0 > y + 2.6 &&
              b.y0 < y + 14,
          )
          .sort((p, q) => p.y0 - q.y0)[0];
        const ok = roof
          ? lamp(model, x, roof.y0 - 0.01, z, indoor, intensity, range, {
              scale: 0.6,
              drop: Math.min(maxDrop, Math.max(0.35, roof.y0 - y - 5)),
            })
          : posts &&
            post(x, z, {
              y,
              yaw: z < 0 ? 0 : Math.PI,
              color,
              intensity,
              range,
            });
        if (ok) n++;
      }
    return n;
  };
  /**
   * Tryb dla map z piętrami (runy): mebel nie może rozciąć przejścia, zamknąć kieszeni ani stanąć przy schodach.
   * Sprawdza okno 3 m wokół mebla na siatce 0,25 m z zapasem na promień postaci.
   */
  const beStrict = () => {
    strict = true;
  };
  const passable = (boxes, y) => {
    if (!strict) return true;
    const w = {
      x0: Math.min(...boxes.map((b) => b.x0)) - 3,
      x1: Math.max(...boxes.map((b) => b.x1)) + 3,
      z0: Math.min(...boxes.map((b) => b.z0)) - 3,
      z1: Math.max(...boxes.map((b) => b.z1)) + 3,
    };
    const near = solids.filter(
      (b) => b.x0 < w.x1 && b.x1 > w.x0 && b.z0 < w.z1 && b.z1 > w.z0,
    );
    // Stopnie w górę i w dół oraz pochylnie: 1,3 m wolnego miejsca przed nimi.
    const step = (b) =>
      (b.sloped && b.y0 < y + 1 && b.y1 > y - 1) ||
      (Math.abs(b.y1 - y) > 0.13 &&
        Math.abs(b.y1 - y) < 0.5 &&
        b.x1 - b.x0 < 9 &&
        b.z1 - b.z0 < 9);
    const by = (a, b, m) =>
      a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m;
    if (near.some((s) => step(s) && boxes.some((b) => by(b, s, 1.6))))
      return false;
    const cell = 0.25,
      body = 0.45;
    const nx = Math.ceil((w.x1 - w.x0) / cell),
      nz = Math.ceil((w.z1 - w.z0) / cell);
    const walls = near.filter((b) => b.y0 < y + 1.8 && b.y1 > y + 0.4);
    const floors = near.filter((b) => b.y1 > y - 1.2 && b.y1 < y + 0.4);
    const label = (list) => {
      const free = new Uint8Array(nx * nz);
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          const x = w.x0 + (i + 0.5) * cell,
            z = w.z0 + (k + 0.5) * cell;
          if (!floors.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1))
            continue;
          if (
            list.some(
              (b) =>
                x > b.x0 - body &&
                x < b.x1 + body &&
                z > b.z0 - body &&
                z < b.z1 + body,
            )
          )
            continue;
          free[i * nz + k] = 1;
        }
      const id = new Int32Array(nx * nz);
      let n = 0;
      for (let q = 0; q < id.length; q++) {
        if (!free[q] || id[q]) continue;
        id[q] = ++n;
        const stack = [q];
        while (stack.length) {
          const c = stack.pop(),
            i = Math.floor(c / nz),
            k = c % nz;
          for (const [a, b] of [
            [i - 1, k],
            [i + 1, k],
            [i, k - 1],
            [i, k + 1],
          ]) {
            if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
            const m = a * nz + b;
            if (free[m] && !id[m]) {
              id[m] = n;
              stack.push(m);
            }
          }
        }
      }
      return id;
    };
    const was = label(walls),
      now = label([...walls, ...boxes]);
    const heir = new Map();
    for (let q = 0; q < was.length; q++) {
      if (!was[q] || !now[q]) continue;
      if (!heir.has(was[q])) heir.set(was[q], now[q]);
      else if (heir.get(was[q]) !== now[q]) return false;
    }
    return true;
  };

  /** Miejsce bez rekwizytów: tam sonda znalazła ciasną szczelinę. */
  const avoid = (x, z, r = 1.6, y = 0) => keep.push(around({ x, y, z }, r));
  /**
   * Duże gładkie bryły bez modelu (przegrody w poprzek trasy, przyczółki): plakat na środku i drobiazgi obok,
   * po obu stronach. `hug` ich nie widzi, bo szuka ścian wzdłuż jednego pasa.
   */
  const faces = (x0, x1, items, art, { min = 4, space = 1.6 } = {}) => {
    let n = 0;
    for (const b of [...level.blocks]) {
      const { position: p, size: q } = b;
      if (b.model || b.visible === false || b.ceiling || b.walkable) continue;
      if (Object.values(b.rotation ?? {}).some(Boolean)) continue;
      // Bryły tła poza strefami gry zostają gołe: nikt tam nie podejdzie.
      const inside = level.sections.some(
        ({ zone }) =>
          zone.kind !== 'box' ||
          (Math.abs(p.x - zone.position.x) <= zone.size.x / 2 + 1 &&
            Math.abs(p.z - zone.position.z) <= zone.size.z / 2 + 1),
      );
      if (!inside) continue;
      if (
        p.x < x0 ||
        p.x > x1 ||
        q.y < 2.6 ||
        /neon|light|glass/.test(b.material ?? '')
      )
        continue;
      const y = Math.max(0, p.y - q.y / 2) > 0.3 ? p.y - q.y / 2 : 0;
      for (const [axis, u, w] of [
        ['z', 'z', 'x'],
        ['x', 'x', 'z'],
      ]) {
        if (q[u] < min || q[u] > 24) continue;
        for (const side of [-1, 1]) {
          const at = { axis, face: p[w] + (side * q[w]) / 2, into: side };
          const f = D.frame(at);
          const h = Math.min(2.4, q.y - 1.4);
          const [x, py, z] = f.at(p[u], y + 0.9 + h / 2, 0.08);
          const thin = 0.04,
            wide = h * 0.55;
          const spot =
            axis === 'z'
              ? aabb(x, py, z, thin, h, wide * 2)
              : aabb(x, py, z, wide * 2, h, thin);
          if (h > 1.2 && free(spot, { margin: 0, reserve: false })) {
            f.poster(art[n % art.length], p[u], y + 0.9 + h / 2, h, 0.02);
            add(spot);
            n++;
          }
          hug(p[u] - q[u] / 2, p[u] + q[u] / 2, items, {
            axis,
            y,
            mid: at.face + side * 1.2,
            sides: [-side],
            lane: 1,
            reach: 1.4,
            hang: 1,
            space,
          });
        }
      }
    }
    return n;
  };
  /** Mocniejsze lampy na odcinku; znaczniki i ekrany (słabe światła) zostają bez zmian. */
  const gain = (x0, x1, k, reachK = 1.15) => {
    for (const l of level.lights)
      if (l.position.x >= x0 && l.position.x <= x1 && l.intensity >= 6) {
        l.intensity = Math.round(l.intensity * k);
        l.range = Math.round(l.range * reachK);
      }
  };
  /** Trasa gracza: wzdłuż łamanej zostaje 3,5 m wolnej drogi. */
  const route = (points, y = 0) => {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1],
        [bx, bz] = points[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
      for (let k = 0; k <= n; k++)
        avoid(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 1.75, y);
    }
  };
  return {
    ...D,
    beStrict,
    route,
    faces,
    gain,
    heal,
    avoid,
    hug,
    scatter,
    brighten,
    grounded,
    post,
    repaint,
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
