import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
} from 'three';
import type { Matrix4 } from 'three';
import type { Pt, SignShape } from './signGlyphs';

/** Barwa powierzchni: jedna albo przejście dół → góra w obrębie bryły. */
export type Paint = Color | readonly [Color, Color];

const shade = new Color();

/** Bufory jednej siatki szyldu: pozycje, normalne, barwy i (dla blachy) samoświecenie. */
export class SignBuffer {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly color: number[] = [];
  readonly lit: number[] = [];

  get triangles(): number {
    return this.position.length / 9;
  }

  tri(
    points: readonly (readonly [number, number, number])[],
    normals: readonly (readonly [number, number, number])[],
    colorAt: (y: number) => Color,
    lit: number,
  ): void {
    points.forEach((p, i) => {
      this.position.push(p[0], p[1], p[2]);
      const n = normals[i] ?? normals[0]!;
      this.normal.push(n[0], n[1], n[2]);
      const c = colorAt(p[1]);
      this.color.push(c.r, c.g, c.b);
      this.lit.push(lit);
    });
  }

  /** Dokleja drugi bufor po przekształceniu do układu wspólnego. */
  append(other: SignBuffer, matrix: Matrix4): void {
    const e = matrix.elements;
    const { position: p, normal: n } = other;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
      const [a, b, c] = [n[i]!, n[i + 1]!, n[i + 2]!];
      this.position.push(
        e[0]! * x + e[4]! * y + e[8]! * z + e[12]!,
        e[1]! * x + e[5]! * y + e[9]! * z + e[13]!,
        e[2]! * x + e[6]! * y + e[10]! * z + e[14]!,
      );
      this.normal.push(
        e[0]! * a + e[4]! * b + e[8]! * c,
        e[1]! * a + e[5]! * b + e[9]! * c,
        e[2]! * a + e[6]! * b + e[10]! * c,
      );
    }
    for (const value of other.color) this.color.push(value);
    for (const value of other.lit) this.lit.push(value);
  }

  toGeometry(withLit: boolean): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute(this.position, 3),
    );
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    if (withLit)
      geometry.setAttribute('lit', new Float32BufferAttribute(this.lit, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const isPair = (paint: Paint): paint is readonly [Color, Color] =>
  Array.isArray(paint);

function painter(paint: Paint, y0: number, y1: number): (y: number) => Color {
  if (!isPair(paint)) return () => paint;
  const [bottom, top] = paint;
  return (y) =>
    shade.lerpColors(
      bottom,
      top,
      Math.min(1, Math.max(0, (y - y0) / Math.max(1e-6, y1 - y0))),
    );
}

const rangeY = (points: readonly Pt[]): [number, number] => [
  Math.min(...points.map((p) => p[1])),
  Math.max(...points.map((p) => p[1])),
];

/** Płaski kształt z otworami na głębokości `z`, przodem do +Z. */
export function face(
  buffer: SignBuffer,
  shape: SignShape,
  z: number,
  paint: Paint,
  lit = 0,
  range: readonly [number, number] = rangeY(shape[0]!),
): void {
  const contour = shape[0]!.map(([x, y]) => new Vector2(x, y));
  const holes = shape.slice(1).map((h) => h.map(([x, y]) => new Vector2(x, y)));
  const points = [...contour, ...holes.flat()];
  const colorAt = painter(paint, range[0], range[1]);
  for (const [a, b, c] of ShapeUtils.triangulateShape(contour, holes) as [
    number,
    number,
    number,
  ][]) {
    const [p, q, r] = [points[a]!, points[b]!, points[c]!];
    // Triangulacja zachowuje kierunek obrysu, ale otwory z danych bywają odwrócone.
    const front =
      (q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y) > 0
        ? [p, q, r]
        : [p, r, q];
    buffer.tri(
      front.map((v) => [v.x, v.y, z] as const),
      [[0, 0, 1]],
      colorAt,
      lit,
    );
  }
}

/** Ściany boczne kształtu między `z0` a `z1` (obrys przeciwnie do zegara, otwory zgodnie). */
export function sides(
  buffer: SignBuffer,
  shape: SignShape,
  z0: number,
  z1: number,
  paint: Paint,
  lit = 0,
): void {
  const colorAt = painter(paint, ...rangeY(shape[0]!));
  for (const contour of shape)
    contour.forEach((a, i) => {
      const b = contour[(i + 1) % contour.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length, 0] as const;
      const [p, q, r, s] = [
        [a[0], a[1], z0],
        [b[0], b[1], z0],
        [b[0], b[1], z1],
        [a[0], a[1], z1],
      ] as const;
      buffer.tri([p, q, r], [n], colorAt, lit);
      buffer.tri([p, r, s], [n], colorAt, lit);
    });
}

export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Prostokąt ze ściętymi rogami (przeciwnie do zegara). */
export const chamfered = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: number,
): Pt[] => [
  [x0 + c, y0],
  [x1 - c, y0],
  [x1, y0 + c],
  [x1, y1 - c],
  [x1 - c, y1],
  [x0 + c, y1],
  [x0, y1 - c],
  [x0, y0 + c],
];

/** Bryła z obrysu: przód, boki i (dla wiszących) tył. */
export function slab(
  buffer: SignBuffer,
  outline: readonly Pt[],
  z0: number,
  z1: number,
  front: Paint,
  side: Paint,
  lit = 0,
  back = false,
): void {
  face(buffer, [outline], z1, front, lit);
  sides(buffer, [outline], z0, z1, side, lit * 0.6);
  if (!back) return;
  const colorAt = painter(side, ...rangeY(outline));
  for (let i = 1; i < outline.length - 1; i++) {
    const [a, b, c] = [outline[0]!, outline[i + 1]!, outline[i]!];
    buffer.tri(
      [a, b, c].map(([x, y]) => [x, y, z0] as const),
      [[0, 0, -1]],
      colorAt,
      lit * 0.5,
    );
  }
}

export const box = (
  buffer: SignBuffer,
  [x0, y0, z0]: readonly [number, number, number],
  [x1, y1, z1]: readonly [number, number, number],
  paint: Paint,
  lit = 0,
): void => slab(buffer, rect(x0, y0, x1, y1), z0, z1, paint, paint, lit, true);

/** Zaokrągla narożniki łamanej (łuk z kilku punktów); zamknięta, gdy pierwszy punkt = ostatni. */
export function roundCorners(points: readonly Pt[], radius: number): Pt[] {
  const closed =
    points.length > 3 &&
    points[0]![0] === points.at(-1)![0] &&
    points[0]![1] === points.at(-1)![1];
  const ringed = closed ? points.slice(0, -1) : points;
  const out: Pt[] = [];
  ringed.forEach((p, i) => {
    const prev = ringed[(i - 1 + ringed.length) % ringed.length]!;
    const next = ringed[(i + 1) % ringed.length]!;
    if (!closed && (i === 0 || i === ringed.length - 1)) {
      out.push(p);
      return;
    }
    const toward = (q: Pt): Pt => {
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const d = Math.min(radius, length / 2) / length;
      return [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d];
    };
    const [a, b] = [toward(prev), toward(next)];
    for (const t of [0, 0.5, 1]) {
      const u = 1 - t;
      out.push([
        u * u * a[0] + 2 * u * t * p[0] + t * t * b[0],
        u * u * a[1] + 2 * u * t * p[1] + t * t * b[1],
      ]);
    }
  });
  if (closed) out.push(out[0]!);
  return out;
}

/** Rurka po płaskiej łamanej: `segments` ścian w przekroju, środek na głębokości `z`. */
export function tube(
  buffer: SignBuffer,
  points: readonly Pt[],
  z: number,
  radius: number,
  paint: Paint,
  lit = 0,
  segments = 6,
  range: readonly [number, number] = rangeY(points),
): void {
  if (points.length < 2) return;
  const closed =
    points.length > 3 &&
    Math.hypot(
      points[0]![0] - points.at(-1)![0],
      points[0]![1] - points.at(-1)![1],
    ) < 1e-6;
  const n = points.length;
  const colorAt = painter(paint, range[0], range[1]);
  // Normalna w płaszczyźnie łamanej w każdym punkcie (dwusieczna sąsiednich odcinków).
  const miters = points.map((_, i): Pt => {
    const a = closed && i === 0 ? points[n - 2]! : points[Math.max(0, i - 1)]!;
    const b =
      closed && i === n - 1 ? points[1]! : points[Math.min(n - 1, i + 1)]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
  });
  const at = (i: number, k: number) => {
    const angle = (k / segments) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [mx, my] = miters[i]!;
    return {
      p: [
        points[i]![0] + mx * c * radius,
        points[i]![1] + my * c * radius,
        z + s * radius,
      ] as const,
      n: [mx * c, my * c, s] as const,
    };
  };
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < segments; k++) {
      const [a, b, c, d] = [
        at(i, k),
        at(i + 1, k),
        at(i + 1, k + 1),
        at(i, k + 1),
      ];
      buffer.tri([a.p, c.p, b.p], [a.n, c.n, b.n], colorAt, lit);
      buffer.tri([a.p, d.p, c.p], [a.n, d.n, c.n], colorAt, lit);
    }
}

/** Ośmiokątna kopułka (nit, żarówka) wystająca z płaszczyzny `z`. */
export function dome(
  buffer: SignBuffer,
  [cx, cy]: Pt,
  z: number,
  radius: number,
  height: number,
  paint: Color,
  lit = 0,
  count = 6,
): void {
  const rim = (k: number, r: number): Pt => {
    const a = (k / count) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const colorAt = () => paint;
  for (let k = 0; k < count; k++) {
    const [a, b] = [rim(k, radius), rim(k + 1, radius)];
    const [c, d] = [rim(k, radius * 0.6), rim(k + 1, radius * 0.6)];
    const mid = ((k + 0.5) / count) * Math.PI * 2;
    const slope = [Math.cos(mid) * 0.75, Math.sin(mid) * 0.75, 0.66] as const;
    buffer.tri(
      [
        [...a, z],
        [...b, z],
        [...d, z + height],
      ],
      [slope],
      colorAt,
      lit,
    );
    buffer.tri(
      [
        [...a, z],
        [...d, z + height],
        [...c, z + height],
      ],
      [slope],
      colorAt,
      lit,
    );
    buffer.tri(
      [
        [cx, cy, z + height],
        [...c, z + height],
        [...d, z + height],
      ],
      [[0, 0, 1]],
      colorAt,
      lit,
    );
  }
}

/** Pas o stałej szerokości wzdłuż łamanej jako osobne czworokąty (kreski piktogramu, linie). */
export function ribbon(points: readonly Pt[], width: number): SignShape[] {
  const out: SignShape[] = [];
  const h = width / 2;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-6) continue;
    const [ux, uy] = [
      ((b[0] - a[0]) / length) * h,
      ((b[1] - a[1]) / length) * h,
    ];
    // Końce wydłużone o pół szerokości domykają narożniki.
    const [s, e]: [Pt, Pt] = [
      [a[0] - ux * 0.8, a[1] - uy * 0.8],
      [b[0] + ux * 0.8, b[1] + uy * 0.8],
    ];
    out.push([
      [
        [s[0] + uy, s[1] - ux],
        [e[0] + uy, e[1] - ux],
        [e[0] - uy, e[1] + ux],
        [s[0] - uy, s[1] + ux],
      ],
    ]);
  }
  return out;
}

/** Przesunięcie i skala kształtu. */
export const place = (
  points: readonly Pt[],
  x: number,
  y: number,
  scale: number,
): Pt[] => points.map(([px, py]): Pt => [px * scale + x, py * scale + y]);

export const placeShape = (
  shape: SignShape,
  x: number,
  y: number,
  scale: number,
): SignShape => shape.map((contour) => place(contour, x, y, scale));

/** Ukośne pasy ostrzegawcze przycięte do prostokąta. */
export function stripes(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pitch: number,
): SignShape[] {
  const out: SignShape[] = [];
  const h = y1 - y0;
  for (let x = x0 - h; x < x1; x += pitch) {
    const clip = (px: number): number => Math.min(x1, Math.max(x0, px));
    const [a, b] = [x, x + pitch / 2];
    // Pasy przy krawędziach kończą się prosto zamiast wystawać poza blachę.
    if (a < x0 || b + h > x1) continue;
    out.push([
      [
        [clip(a), y0],
        [clip(b), y0],
        [clip(b + h), y1],
        [clip(a + h), y1],
      ],
    ]);
  }
  return out;
}
