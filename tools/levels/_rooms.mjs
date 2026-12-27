// Wnętrza misji liniowych (oś +X): bryły z krawędzi, przęsła, pomieszczenia, ściany poprzeczne z przejściem i bramy.
import { boundsOf } from './_dress.mjs';

const HALF_PI = Math.PI / 2;
const GREEN = '#6dff4a';
const r = (n) => Math.round(n * 1000) / 1000;
const v = (x, y = 0, z = 0) => ({ x: r(x), y: r(y), z: r(z) });

export const module = (model, w, h, extra = {}) => ({
  w: w + 0.02,
  h,
  back: 'metal',
  items: [{ model }],
  ...extra,
});
/** Pełny mur z tym, co na nim wisi. */
export const bare = (w, h, on) => ({ w, h, depth: 0.01, items: [], on });
export const flush = (model, w, h, extra = {}, scale = 1) => ({
  w,
  h,
  back: 'metal',
  items: [{ model, flush: true, scale }],
  ...extra,
});

export function roomKit(level, D) {
  const { box, hull, put, light } = D;
  /** Bryła z krawędzi zamiast środka i wymiarów; `solid` zostawia samą kolizję dla ciał. */
  const span = (x0, x1, y0, y1, z0, z1, material, extra) =>
    box(
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (z0 + z1) / 2,
      x1 - x0,
      y1 - y0,
      z1 - z0,
      material,
      extra,
    );
  const solid = (x0, x1, y0, y1, z0, z1) =>
    span(x0, x1, y0, y1, z0, z1, 'metal', { visible: false, bullets: false });
  /** Bariera, której nie widać i nie przestrzeli się przez nią. */
  const barrier = (x0, x1, y0, y1, z0, z1) =>
    span(x0, x1, y0, y1, z0, z1, 'concrete', { visible: false });
  const floor = (x0, x1, z0, z1, material) => {
    for (let x = x0; x < x1; x += 4)
      span(x, Math.min(x + 4, x1), -1, 0, z0, z1, material);
  };
  /** Wnętrze: ściany z przęseł, listwy, strop i zadaszenie w dawnych wymiarach. */
  function room(
    x0,
    x1,
    half,
    h,
    { north, south, ceiling, inset = [0, 0], ...look },
  ) {
    const walls = [
      [-1, north],
      [1, south],
    ].map(([s, bays]) => {
      hull((x0 + x1) / 2, h / 2, s * (half + 0.5), x1 - x0, h, 1);
      return D.wall({
        face: s * half,
        into: -s,
        from: x0 + inset[0],
        to: x1 - inset[1],
        top: h,
        bays,
        collision: false,
        depth: 0.75,
        upper: look.pier,
        back: look.pier,
        pierMin: 0.3,
        ...look,
      });
    });
    span(
      x0 + inset[0],
      x1 - inset[1],
      h,
      h + 0.6,
      -half - 1,
      half + 1,
      ceiling,
    );
    for (const f of walls) {
      f.slab(x0, x1, 0, 0.14, 0.03, 0, 'trim');
      f.slab(x0, x1, h - 0.16, h, 0.12, 0, 'trim');
    }
    level.rainShelters.push({
      position: v((x0 + x1) / 2, h / 2),
      size: v(x1 - x0, h + 2, 2 * half + 2),
    });
    return walls;
  }
  /**
   * Ściana poprzeczna z przejściem |z| < gap. Kolizja jak dotąd: dwie bryły i nadproże; `faces` to przęsła
   * od strony niższego i wyższego x (`half`: do dokąd sięga widok, `top`: jego wysokość).
   */
  function crossWall(
    x,
    half,
    h,
    { gap = 3.2, clear = 4.2, t = 0.4, faces, from = -1, mark = true, lintel },
  ) {
    for (const s of [-1, 1])
      solid(
        x - t,
        x + t,
        0,
        h,
        Math.min(s * half, s * gap),
        Math.max(s * half, s * gap),
      );
    faces.forEach((face, i) => {
      const { bays, half: wide = half, top = h, ...rest } = face;
      for (const s of [-1, 1])
        D.wall({
          axis: 'z',
          face: x + (i ? t : -t),
          into: i ? 1 : -1,
          from: s < 0 ? -wide : gap,
          to: s < 0 ? -gap : wide,
          top,
          depth: 0.25,
          behind: t - 0.25,
          collision: false,
          pierMin: 0.15,
          upper: rest.pier,
          back: rest.pier,
          ...rest,
          bays: s < 0 ? bays : [...bays].reverse(),
        });
    });
    const top = Math.max(...faces.map((f) => f.top ?? h));
    span(x - t, x + t, clear, top, -gap, gap, lintel ?? faces[0].pier);
    const f = D.frame({ axis: 'z', face: x + from * t, into: from });
    if (!mark) return f;
    for (const s of [-1, 1])
      f.slab(
        s * (gap + 0.12) - 0.12,
        s * (gap + 0.12) + 0.12,
        0,
        clear,
        0.07,
        0,
        'hazard_stripes_worn',
      );
    f.slab(-gap - 0.24, gap + 0.24, clear, clear + 0.16, 0.1, 0, 'trim');
    put(
      'trm_led_bar_green',
      x + from * (t + 0.24),
      clear + 0.06,
      0,
      from * HALF_PI,
      1.45,
    );
    light(x + from * (t + 1.3), clear - 0.5, 0, GREEN, 20, 11);
    return f;
  }
  const gate = (id, x, h, width, after, look, extra) =>
    D.gate(
      id,
      {
        position: v(x, h / 2, 0),
        size: v(0.3, h, width),
        material: 'metal',
      },
      after,
      {
        ...look,
        models: look.models.map(([model, scale, z = 0, back = 0]) => ({
          model,
          position: v(x + back * 0.16, 0, z),
          yaw: back ? HALF_PI : -HALF_PI,
          scale,
        })),
      },
      extra,
    );
  /** Lampa pod stropem razem ze światłem. */
  const ceilingLamp = (model, x, y, z, color, power, range, yaw = 0, extra) => {
    put(model, x, y - boundsOf(model).max[1], z, yaw);
    light(x, y - 0.55, z, color, power, range, extra);
  };

  /** Skrzynia ładunkowa w obrysie osłony (`y` to podłoga): paleta, rama, zamki i etykieta zamiast gładkiej bryły. */
  const crate = (x, y, z, w, h, d, material, label = 'label_stencil') => {
    const part = (dx, y0, y1, dz, sx, sz, mat) =>
      box(x + dx, y + (y0 + y1) / 2, z + dz, sx, y1 - y0, sz, mat);
    part(0, 0, 0.14, 0, w - 0.02, d - 0.02, 'boardwalk_planks');
    part(0, 0.14, h - 0.01, 0, w - 0.08, d - 0.08, material);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        part(
          sx * (w / 2 - 0.05),
          0.14,
          h - 0.005,
          sz * (d / 2 - 0.05),
          0.1,
          0.1,
          'run31_graphite',
        );
    for (const [y0, y1] of [
      [0.16, 0.26],
      [h - 0.1, h],
    ])
      for (const s of [-1, 1]) {
        part(0, y0, y1, s * (d / 2 - 0.04), w - 0.2, 0.08, 'run31_graphite');
        part(s * (w / 2 - 0.04), y0, y1, 0, 0.08, d - 0.2, 'run31_graphite');
      }
    for (const s of [-1, 1])
      level.decals.push({
        texture: label,
        position: v(x + s * w * 0.12, y + h * 0.55, z + s * (d / 2 - 0.028)),
        size: { w: 0.56, h: 0.28 },
        yaw: s > 0 ? 0 : 3.142,
        surface: 'wall',
        textureFolder: 'labels',
        lit: true,
      });
  };

  return {
    span,
    solid,
    barrier,
    floor,
    room,
    crossWall,
    gate,
    ceilingLamp,
    crate,
  };
}
