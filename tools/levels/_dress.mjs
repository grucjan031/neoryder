// Oprawa misji: ściany z przęseł, osłony i rekwizyty z modeli, bramy z modeli, światło z oprawą.
// Kolizja rozgrywki zostaje tam, gdzie była: bryła niewidoczna w dawnym obrysie, a widok cofnięty za jej lico.
import { readFileSync } from 'node:fs';

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
export const MODELS = {
  ...read('../../src/world/decorBounds.json'),
  ...read('../../src/data/render/mapModelBounds.json'),
};
/** Proporcje tekstury WebP (szerokość / wysokość) z nagłówka pliku. */
export function aspectOf(folder, name) {
  const b = readFileSync(
    new URL(
      `../../public/assets/textures/${folder}/${name}.webp`,
      import.meta.url,
    ),
  );
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X')
    return (b.readUIntLE(24, 3) + 1) / (b.readUIntLE(27, 3) + 1);
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return ((bits & 0x3fff) + 1) / (((bits >> 14) & 0x3fff) + 1);
  }
  return (b.readUInt16LE(26) & 0x3fff) / (b.readUInt16LE(28) & 0x3fff);
}

const HALF_PI = Math.PI / 2;
const r3 = (n) => Math.round(n * 1000) / 1000;
const v = (x, y, z) => ({ x: r3(x), y: r3(y), z: r3(z) });

/** Bez `--data` generator zapisuje sam poziom: fale, wrogowie i medale misji są strojone w swoich plikach. */
export const LEVEL_ONLY = !process.argv.includes('--data');

export function boundsOf(model) {
  const m = MODELS[model];
  if (!m) throw new Error(`Brak obwiedni modelu ${model}.`);
  return m;
}

/** Naklejki misji leżą na podłogach i pełnych ścianach, więc renderer może je scalić między płaszczyznami. */
export const groundDecals = (level) => {
  for (const decal of level.decals) decal.grounded = true;
};

/** Bok stopy masztu `dol_mast` (m); reflektory nad głową są dużo szersze. */
export const MAST_BASE = 0.8;

export function dresser(level) {
  const seen = new Map();
  /** Kolejny element listy; każda lista ma własny licznik, więc układ jest powtarzalny. */
  const next = (list) => {
    const i = seen.get(list) ?? 0;
    seen.set(list, i + 1);
    return list[i % list.length];
  };

  const box = (x, y, z, sx, sy, sz, material = 'metal', extra = {}) => {
    const block = {
      position: v(x, y, z),
      size: v(sx, sy, sz),
      material,
      ...extra,
    };
    level.blocks.push(block);
    return block;
  };
  /** Niewidoczna bryła dla ciał; kule zatrzymuje dopiero kształt modelu. */
  const hull = (x, y, z, sx, sy, sz, extra = {}) =>
    box(x, y, z, sx, sy, sz, 'metal', {
      visible: false,
      bullets: false,
      ...extra,
    });
  const put = (model, x, y, z, yaw = 0, scale = 1, extra = {}) => {
    boundsOf(model);
    const def = {
      model,
      position: v(x, y, z),
      ...(yaw ? { yaw: r3(yaw) } : {}),
      ...(scale !== 1 ? { scale } : {}),
      ...extra,
    };
    level.decor.push(def);
    return def;
  };
  /** Obrys modelu po obrocie: środek i wymiary w osiach mapy. */
  const footprint = (model, x, y, z, yaw = 0, scale = 1) => {
    const { min, max } = boundsOf(model);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const mx = ((min[0] + max[0]) / 2) * scale,
      mz = ((min[2] + max[2]) / 2) * scale;
    const w = (max[0] - min[0]) * scale,
      d = (max[2] - min[2]) * scale;
    return {
      x: x + mx * c + mz * s,
      y: y + ((min[1] + max[1]) / 2) * scale,
      z: z - mx * s + mz * c,
      sx: w * Math.abs(c) + d * Math.abs(s),
      sy: (max[1] - min[1]) * scale,
      sz: w * Math.abs(s) + d * Math.abs(c),
    };
  };
  /**
   * Model stojący na podłodze razem z bryłą dla ciał w jego obrysie. `base` zwęża bryłę do stopy słupa,
   * gdy obrys poszerzają elementy nad głową (np. reflektory masztu).
   */
  const stand = (
    model,
    x,
    z,
    yaw = 0,
    { y = 0, scale = 1, height, base } = {},
  ) => {
    const def = put(model, x, y, z, yaw, scale);
    const f = footprint(model, x, y, z, yaw, scale);
    const h = height ?? f.sy;
    if (base) hull(x, y + h / 2, z, base, h, base);
    else hull(f.x, y + h / 2, f.z, f.sx, h, f.sz);
    return def;
  };
  const light = (x, y, z, color, intensity, range, extra = {}) =>
    level.lights.push({
      position: v(x, y, z),
      color,
      intensity,
      range,
      ...extra,
    });
  const decal = (texture, x, z, w, h, yaw = 0, opacity, extra = {}) =>
    level.decals.push({
      texture,
      position: v(x, extra.y ?? 0.012, z),
      size: { w, h },
      yaw: r3(yaw),
      surface: 'floor',
      ...(opacity ? { opacity } : {}),
      ...(extra.lit === false ? {} : { lit: true }),
      ...(extra.folder ? { textureFolder: extra.folder } : {}),
      ...(extra.tint ? { tint: extra.tint } : {}),
    });

  /** Malowana linia na posadzce: model bez bryły, więc nie przeszkadza ani graczowi, ani siatce przejść. */
  const line = (x0, z0, x1, z1, y = 0) => {
    const { min, max } = boundsOf('trm_floor_line');
    const w = max[0] - min[0],
      len = Math.hypot(x1 - x0, z1 - z0),
      n = Math.ceil(len / w - 0.05);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      put(
        'trm_floor_line',
        x0 + (x1 - x0) * k,
        y,
        z0 + (z1 - z0) * k,
        -Math.atan2(z1 - z0, x1 - x0),
        r3(len / n / w),
      );
    }
  };
  const outline = (x, z, sx, sz) => {
    for (const s of [-1, 1]) {
      line(x - sx / 2, z + (s * sz) / 2, x + sx / 2, z + (s * sz) / 2);
      line(x + (s * sx) / 2, z - sz / 2, x + (s * sx) / 2, z + sz / 2, 0.002);
    }
  };

  /**
   * Układ wzdłuż ściany. `axis`: kierunek ściany, `face`: współrzędna lica kolizji,
   * `into`: zwrot w głąb pomieszczenia (+1 albo −1).
   */
  const frame = ({ axis = 'x', face, into }) => {
    const alongX = axis === 'x';
    const yaw = alongX
      ? into > 0
        ? 0
        : Math.PI
      : into > 0
        ? HALF_PI
        : -HALF_PI;
    // Lokalne +X modelu po obrocie: w prawo patrząc od strony pomieszczenia.
    const right = alongX ? into : -into;
    return {
      yaw,
      right,
      /** Punkt: `u` wzdłuż ściany, `out` metrów przed licem (ujemne = w głąb muru). */
      at: (u, y, out) =>
        alongX ? [u, y, face + into * out] : [face + into * out, y, u],
      slab(u0, u1, y0, y1, out0, out1, material, extra) {
        const [cx, cy, cz] = this.at(
          (u0 + u1) / 2,
          (y0 + y1) / 2,
          (out0 + out1) / 2,
        );
        const len = u1 - u0,
          th = Math.abs(out1 - out0);
        return box(
          cx,
          cy,
          cz,
          alongX ? len : th,
          y1 - y0,
          alongX ? th : len,
          material,
          extra,
        );
      },
      /** Element na ścianie: `u` to środek, tył modelu `out` metrów przed licem. */
      mount(model, u, y, out, scale = 1, turn = 0) {
        const [x, py, z] = this.at(u, y, out);
        return put(model, x, py, z, yaw + turn, scale);
      },
      sign(kind, texture, u, y, w, h, tint, out = 0.05, extra = {}) {
        const [x, py, z] = this.at(u, y, out);
        level.signs.push({
          kind,
          texture,
          position: v(x, py, z),
          size: { w, h },
          yaw: r3(yaw),
          tint,
          ...extra,
        });
      },
      paint(texture, u, y, w, h, opacity = 1, out = 0.012, extra = {}) {
        const [x, py, z] = this.at(u, y, out);
        level.decals.push({
          texture,
          position: v(x, py, z),
          size: { w, h },
          yaw: r3(yaw),
          surface: 'wall',
          opacity,
          lit: true,
          ...extra,
        });
      },
      /** Plakat, tablica albo mural o wysokości `h` i własnych proporcjach. */
      poster(texture, u, y, h, out = 0.014, folder = 'posters', extra = {}) {
        this.paint(
          texture,
          u,
          y,
          r3(h * aspectOf(folder, texture)),
          h,
          1,
          out,
          {
            ...(folder === 'decals' ? {} : { textureFolder: folder }),
            ...extra,
          },
        );
      },
      lamp(model, u, y, out, color, intensity, range, extra = {}) {
        this.mount(model, u, y, 0.01 - boundsOf(model).min[2]);
        const [x, py, z] = this.at(u, y + (extra.dy ?? -0.1), out);
        light(x, py, z, color, intensity, range);
      },
    };
  };

  /**
   * Ściana z przęseł. Lico kolizji zostaje w `face`; za nim, w niszy o głębokości `depth`, stoją moduły.
   * `bays`: kolejność przęseł, każde `{ w, h, items: [{ model, u, y, out, scale, flush, proud }], back, upper, on(frame, u, n) }`.
   * `flush` dosuwa lico modelu do ściany (drzwi, kraty), `proud` pozwala żebrom wystawać z niej o tyle metrów.
   * Resztę długości przejmują filary. Zwraca układ ściany.
   */
  const wall = ({
    axis = 'x',
    face,
    into,
    from,
    to,
    base = 0,
    top,
    bays,
    depth = 0.75,
    behind = 0.4,
    pier = 'concrete',
    pierMin = 0.4,
    group = 1,
    back = 'run1_wall_sheet',
    upper = 'run1_wall_sheet',
    thickness = 2,
    collision = true,
    clear = [],
  }) => {
    const f = frame({ axis, face, into });
    if (collision)
      f.slab(from, to, base, top, 0, -thickness, 'concrete', {
        visible: false,
        bullets: false,
      });
    // Otwory (bramy, przegrody) dzielą ścianę na odcinki pełnego muru i przęseł.
    const spans = [];
    let cursor = from;
    for (const [a, b] of [...clear].sort((p, q) => p[0] - q[0])) {
      if (a > cursor) spans.push([cursor, a]);
      f.slab(
        Math.max(a, from),
        Math.min(b, to),
        base,
        top,
        0,
        -depth - behind,
        pier,
      );
      cursor = Math.max(cursor, b);
    }
    if (cursor < to) spans.push([cursor, to]);
    let n = 0;
    for (const [a, b] of spans) {
      const length = b - a;
      const picked = [];
      let used = 0;
      while (bays.length) {
        const bay = bays[(n + picked.length) % bays.length];
        const piers = Math.ceil((picked.length + 1) / group) + 1;
        if (used + bay.w + piers * pierMin > length + 1e-6) break;
        picked.push(bay);
        used += bay.w;
      }
      const piers = picked.length ? Math.ceil(picked.length / group) + 1 : 1;
      const width = (length - used) / piers;
      let u = a;
      const column = () => {
        f.slab(u, u + width, base, top, 0, -depth - behind, pier);
        u += width;
      };
      column();
      picked.forEach((bay, i) => {
        const h = Math.min(bay.h, top - base);
        // Nisza tylko tak głęboka, jak moduł: gracz staje przy ścianie, a nie przed pustym wgłębieniem.
        const reach = (item) => {
          const b = boundsOf(item.model),
            k = item.scale ?? 1;
          return item.flush
            ? 0.06 + (b.max[2] - b.min[2]) * k
            : b.max[2] * k + 0.03 - (item.proud ?? 0);
        };
        const fitted = (bay.items ?? []).filter((i) => i.out === undefined);
        const deep =
          bay.depth ??
          (fitted.length
            ? Math.min(depth, Math.max(0.2, ...fitted.map(reach)))
            : depth);
        f.slab(
          u,
          u + bay.w,
          base,
          base + h,
          -deep,
          -depth - behind,
          bay.back ?? back,
        );
        if (base + h < top - 0.01)
          f.slab(
            u,
            u + bay.w,
            base + h,
            top,
            0,
            -depth - behind,
            bay.upper ?? upper,
          );
        const mid = u + bay.w / 2;
        for (const item of bay.items ?? [])
          f.mount(
            item.model,
            mid + (item.u ?? 0) * f.right,
            base + (item.y ?? 0),
            item.out ??
              (item.flush
                ? -0.06 - boundsOf(item.model).max[2] * (item.scale ?? 1)
                : 0.004 - deep),
            item.scale,
            item.turn,
          );
        bay.on?.(f, mid, n, base);
        u += bay.w;
        n++;
        if ((i + 1) % group === 0 || i === picked.length - 1) column();
      });
    }
    return f;
  };

  /**
   * Rekwizyt tyłem do ściany, z bryłą dla ciał. `at` jak w `frame`; `gap` to luz od lica, `turn` obrót o ćwierć.
   */
  const against = (
    model,
    at,
    u,
    { gap = 0.03, scale = 1, turn = 0, y = 0, solid = true, base } = {},
  ) => {
    const f = frame(at);
    const yaw = f.yaw + turn;
    const b = footprint(model, 0, 0, 0, yaw, scale);
    const alongX = (at.axis ?? 'x') === 'x';
    const depth = alongX ? b.sz : b.sx;
    const [px, , pz] = f.at(u, 0, gap + depth / 2);
    return solid
      ? stand(model, px - b.x, pz - b.z, yaw, { y, scale, base })
      : put(model, px - b.x, y, pz - b.z, yaw, scale);
  };

  /**
   * Przegroda w poprzek korytarza z przejazdem `|z| < gap`. Kolizja: dwie bryły po bokach i nadproże;
   * lica z obu stron obłożone przęsłami jak ściana.
   */
  const partition = ({
    x,
    half,
    gap = 3,
    top,
    clearY = 4,
    faces,
    lintel = 'concrete',
    thickness = 1,
  }) => {
    for (const s of [-1, 1])
      hull(x, top / 2, (s * (half + gap)) / 2, thickness, top, half - gap);
    box(x, (top + clearY) / 2, 0, thickness, top - clearY, gap * 2, lintel);
    for (const into of [-1, 1]) {
      const look = into < 0 ? faces.front : (faces.back ?? faces.front);
      for (const s of [-1, 1])
        wall({
          axis: 'z',
          face: x + (into * thickness) / 2,
          into,
          from: s < 0 ? -half : gap,
          to: s < 0 ? -gap : half,
          top,
          depth: 0.3,
          behind: thickness / 2 - 0.3,
          collision: false,
          ...look,
          bays: s < 0 ? look.bays : [...look.bays].reverse(),
        });
    }
    return frame({ axis: 'z', face: x - thickness / 2, into: -1 });
  };

  /**
   * Grodź między odcinkami różnej szerokości. Kolizja pełna do `height`, widok tylko do `top` lic, więc nad nią widać
   * miasto. `halves` i `faces`: strona niższego x, potem wyższego; `from` mówi, z której strony nadchodzi gracz.
   * Zwraca układ lica od strony gracza.
   */
  const bulkhead = ({
    x,
    halves,
    gap = 3,
    clearY = 5,
    height = 12,
    faces,
    from = -1,
  }) => {
    const half = Math.max(...halves);
    for (const s of [-1, 1])
      hull(x, height / 2, (s * (half + gap)) / 2, 1, height, half - gap);
    hull(x, (height + clearY) / 2, 0, 1, height - clearY, gap * 2);
    faces.forEach(({ bays, ...rest }, i) => {
      for (const s of [-1, 1])
        wall({
          axis: 'z',
          face: x + (i ? 0.5 : -0.5),
          into: i ? 1 : -1,
          from: s < 0 ? -halves[i] : gap,
          to: s < 0 ? -gap : halves[i],
          depth: 0.3,
          behind: 0.2,
          collision: false,
          pierMin: 0.25,
          ...rest,
          bays: s < 0 ? bays : [...bays].reverse(),
        });
    });
    const top = Math.max(...faces.map((f) => f.top));
    const near = faces[from < 0 ? 0 : 1];
    box(x, (clearY + top) / 2, 0, 0.98, top - clearY, gap * 2, near.pier);
    // Ościeża z taśmą i zielona listwa: z daleka widać, którędy dalej.
    const f = frame({ axis: 'z', face: x + from * 0.5, into: from });
    for (const s of [-1, 1])
      f.slab(
        s * (gap + 0.12) - 0.12,
        s * (gap + 0.12) + 0.12,
        0,
        clearY,
        0.09,
        0,
        'hazard_stripes_worn',
      );
    f.slab(-gap - 0.24, gap + 0.24, clearY, clearY + 0.2, 0.1, 0, 'trim');
    put(
      'trm_led_bar_green',
      x + from * 0.74,
      clearY + 0.12,
      0,
      from * HALF_PI,
      r3(gap * 0.45),
    );
    light(x + from * 1.5, clearY - 0.5, 0, '#6dff4a', 24, 12);
    return f;
  };

  /** Osłona o niezmienionej kolizji: bryła zostaje dla ciał, widok to modele albo stos drobnych brył. */
  const cover = (x, z, sx, sy, sz, build, y = 0) => {
    hull(x, y + sy / 2, z, sx, sy, sz);
    build({ x, y, z, sx, sy, sz, put, box });
  };

  /** Brama: `block` to kolizja (jak dotąd), `look` to modele. */
  const gate = (id, block, after, look, extra = {}) =>
    level.gates.push({ id, block, after, ...(look ? { look } : {}), ...extra });

  return {
    level,
    next,
    box,
    hull,
    put,
    stand,
    footprint,
    light,
    decal,
    line,
    outline,
    frame,
    wall,
    against,
    partition,
    bulkhead,
    cover,
    gate,
  };
}

/** Stos płyt na przekładkach w obrysie osłony. */
export const slabStack =
  (material = 'rail_sleeper_concrete', layers = 4) =>
  ({ x, y, z, sx, sy, sz, box }) => {
    const alongX = sx >= sz;
    const gap = 0.05,
      h = sy / layers - gap;
    for (let i = 0; i < layers; i++) {
      const base = y + i * (h + gap);
      const shift = [0, 0.05, -0.04, 0.03][i % 4];
      for (const s of [-1, 1])
        box(
          x + (alongX ? s * sx * 0.32 : 0),
          base + gap / 2,
          z + (alongX ? 0 : s * sz * 0.32),
          alongX ? 0.12 : sx * 0.94,
          gap,
          alongX ? sz * 0.94 : 0.12,
          'scaffold_planks',
        );
      box(
        x + (alongX ? shift : 0),
        base + gap + h / 2,
        z + (alongX ? 0 : shift),
        sx - 0.12 - (i % 2) * 0.1,
        h,
        sz - 0.06 - (i % 3) * 0.05,
        material,
      );
    }
  };

/** Modele ustawione obok siebie w obrysie osłony: `[model, dx, dz, yaw, dy, scale]`. */
export const pile =
  (...items) =>
  ({ x, y, z, put }) => {
    for (const [model, dx = 0, dz = 0, yaw = 0, dy = 0, scale = 1] of items)
      put(model, x + dx, y + dy, z + dz, yaw, scale);
  };
