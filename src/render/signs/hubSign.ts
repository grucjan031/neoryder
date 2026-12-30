import { Color } from 'three';
import type { HubSignIcon, HubSignStyle } from '../../world/hubSignSchema';
import {
  box,
  chamfered,
  dome,
  face,
  place,
  placeShape,
  rect,
  ribbon,
  roundCorners,
  SignBuffer,
  sides,
  slab,
  stripes,
  tube,
} from './signGeometry';
import type { Paint } from './signGeometry';
import {
  ring,
  signFontHas,
  signIcon,
  textShapes,
  tubeText,
} from './signGlyphs';
import type { Pt } from './signGlyphs';

export interface HubSignSpec {
  text: string;
  size: { w: number; h: number };
  color: string;
  style: HubSignStyle;
  icon?: HubSignIcon | undefined;
  hangM?: number | undefined;
  /** Dwa ukośne pociągnięcia farbą zamiast napisu. */
  cross?: boolean | undefined;
}

/** Addytywna plama poświaty za szyldem lub pod lampą (układ szyldu). */
export interface SignHalo {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  color: Color;
}

/** Szyld w układzie lokalnym: środek obrysu w (0, 0), ściana na z = 0, przód w stronę +Z. */
export interface HubSignParts {
  /** Blacha, ramki, farba i czoła skrzynek: przyjmują światło, `lit` dodaje samoświecenie. */
  solid: SignBuffer;
  /** Rurki, świecące litery i żarówki: bez światła, z bloomem. */
  glow: SignBuffer;
  halos: SignHalo[];
}

const hex = (value: string): Color => new Color(value);
const mix = (a: Color, b: Color, t: number): Color => a.clone().lerp(b, t);
const dim = (color: Color, k: number): Color => color.clone().multiplyScalar(k);

const WHITE = hex('#fff1d6');
const INK = hex('#0a0d14');
const STEEL = hex('#4d586c');
const STEEL_DARK = hex('#252d3b');
const BRASS = hex('#a9803a');
const OLIVE = hex('#59604a');
const ENAMEL = hex('#17213a');

/** Odstęp warstw farby i liter od blachy (m): dość, żeby z 20 m nie migotały. */
const LAYER_M = 0.004;
const TUBE_SEGMENTS = 6;

/** Czy punkt leży na łamanej (z tolerancją `gap`). */
const touches = (p: Pt, line: readonly Pt[], gap: number): boolean =>
  line.slice(1).some((b, i) => {
    const a = line[i]!;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.min(
      1,
      Math.max(
        0,
        ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
    return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]) < gap;
  });

class SignMaker {
  readonly solid = new SignBuffer();
  readonly glow = new SignBuffer();
  readonly halos: SignHalo[] = [];
  readonly w: number;
  readonly h: number;
  readonly color: Color;
  /** Jaśniejszy środek światła i głębszy brzeg tej samej barwy. */
  readonly hot: Color;
  readonly deep: Color;

  constructor(readonly spec: HubSignSpec) {
    this.w = spec.size.w;
    this.h = spec.size.h;
    this.color = hex(spec.color);
    this.hot = mix(this.color, WHITE, 0.28);
    this.deep = dim(this.color, 0.72);
  }

  halo(x: number, y: number, w: number, h: number, k: number, z = 0.012): void {
    this.halos.push({ x, y, z, w, h, color: dim(this.color, k) });
  }

  /** Wysokość wersalików i początek napisu mieszczącego się w polu `x0..x1`. */
  fit(
    unitWidth: number,
    x0: number,
    x1: number,
    cap: number,
  ): { cap: number; x: number } {
    const scale = Math.min(cap, (x1 - x0) / Math.max(1e-3, unitWidth));
    return { cap: scale, x: (x0 + x1 - unitWidth * scale) / 2 };
  }

  /** Napis farbą albo świecącym czołem: płaskie kształty na głębokości `z`. */
  flatText(
    target: SignBuffer,
    x0: number,
    x1: number,
    y: number,
    cap: number,
    z: number,
    paint: Paint,
    lit = 0,
  ): { cap: number; x: number; width: number } {
    const text = textShapes(this.spec.text);
    const at = this.fit(text.width, x0, x1, cap);
    const base = y - at.cap / 2;
    for (const shape of text.shapes)
      face(target, placeShape(shape, at.x, base, at.cap), z, paint, lit, [
        base,
        base + at.cap,
      ]);
    return { ...at, width: text.width * at.cap };
  }

  /** Wypukłe litery: ciemny bok z blachy i świecące czoło. */
  channelText(
    x0: number,
    x1: number,
    y: number,
    cap: number,
    z0: number,
    z1: number,
  ): void {
    const text = textShapes(this.spec.text, 0.1);
    const at = this.fit(text.width, x0, x1, cap);
    const base = y - at.cap / 2;
    for (const raw of text.shapes) {
      const shape = placeShape(raw, at.x, base, at.cap);
      sides(this.solid, shape, z0, z1, dim(this.color, 0.3), 0.5);
      face(this.glow, shape, z1, [this.color, this.hot], 0, [
        base,
        base + at.cap,
      ]);
    }
    this.halo(
      at.x + (text.width * at.cap) / 2,
      y,
      text.width * at.cap * 1.25,
      at.cap * 2.6,
      0.26,
      z0 + LAYER_M,
    );
  }

  /** Piktogram z kresek o szerokości `stroke` (ułamek boku) i wypełnień. */
  icon(
    target: SignBuffer,
    cx: number,
    cy: number,
    size: number,
    z: number,
    paint: Paint,
    lit = 0,
    stroke = 0.095,
  ): void {
    if (!this.spec.icon) return;
    const { strokes, fills } = signIcon(this.spec.icon);
    const [x, y] = [cx - size / 2, cy - size / 2];
    const range = [y, y + size] as const;
    for (const line of strokes)
      for (const shape of ribbon(place(line, x, y, size), stroke * size))
        face(target, shape, z, paint, lit, range);
    for (const fill of fills)
      face(target, [place(fill, x, y, size)], z, paint, lit, range);
  }

  rivets(x: number, y: number, z: number, radius: number, paint: Color): void {
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        dome(this.solid, [sx * x, sy * y], z, radius, radius * 0.6, paint, 0.3);
  }

  /** Dwa pręty z obejmami od górnej krawędzi do stropu albo nic. */
  hangers(): void {
    const drop = this.spec.hangM;
    if (!drop) return;
    for (const side of [-1, 1]) {
      const x = side * this.w * 0.36;
      const top = this.h / 2;
      box(
        this.solid,
        [x - 0.014, top - 0.02, 0.012],
        [x + 0.014, top + drop, 0.04],
        STEEL,
        0.18,
      );
      box(
        this.solid,
        [x - 0.05, top - 0.05, 0.002],
        [x + 0.05, top + 0.03, 0.066],
        STEEL_DARK,
        0.25,
      );
    }
  }

  /** Lampa na wysięgniku nad blachą: daszek, świecąca listwa i plama światła na szyldzie. */
  lamp(width: number, z: number): void {
    const y = this.h / 2 + 0.075;
    const warm = mix(this.color, WHITE, 0.6);
    for (const side of [-1, 1])
      box(
        this.solid,
        [side * width * 0.36 - 0.012, this.h / 2 - 0.03, z - 0.02],
        [side * width * 0.36 + 0.012, y + 0.01, z + 0.16],
        STEEL_DARK,
        0.15,
      );
    box(
      this.solid,
      [-width / 2, y, z + 0.08],
      [width / 2, y + 0.05, z + 0.2],
      STEEL,
      0.2,
    );
    box(
      this.glow,
      [-width / 2 + 0.03, y - 0.018, z + 0.1],
      [width / 2 - 0.03, y - 0.002, z + 0.18],
      warm,
    );
    this.halos.push({
      x: 0,
      y: this.h * 0.12,
      z: z + 0.02,
      w: width * 1.5,
      h: this.h * 1.5,
      color: dim(warm, 0.2),
    });
  }

  /** Skrzynka: ramka z blachy i cofnięte czoło; zwraca głębokość czoła. */
  cabinet(depth: number, frame: number, inner: Paint, lit: number): number {
    const [x, y] = [this.w / 2, this.h / 2];
    const outline = chamfered(-x, -y, x, y, Math.min(0.04, this.h * 0.08));
    const hole = rect(-x + frame, -y + frame, x - frame, y - frame);
    const back = !!this.spec.hangM;
    sides(this.solid, [outline], 0, depth, STEEL_DARK, 0.2);
    face(
      this.solid,
      [outline, [...hole].reverse()],
      depth,
      [STEEL_DARK, STEEL],
      0.3,
    );
    sides(this.solid, [[...hole].reverse()], depth - 0.02, depth, INK, 0.1);
    face(this.solid, [hole], depth - 0.02, inner, lit);
    if (back)
      slab(this.solid, outline, 0, 0.001, STEEL_DARK, STEEL_DARK, 0.1, true);
    return depth - 0.02;
  }

  /** Kwadratowe pole piktogramu z lewej; zwraca krawędź, od której zaczyna się napis. */
  iconSpace(margin: number): { size: number; cx: number; textX0: number } {
    const size = this.h - margin * 2;
    if (!this.spec.icon)
      return { size: 0, cx: 0, textX0: -this.w / 2 + margin * 1.6 };
    const cx = -this.w / 2 + margin + size / 2;
    return { size, cx, textX0: cx + size / 2 + margin * 1.4 };
  }

  channel(): void {
    const { w, h } = this;
    const [x, y] = [w / 2, h / 2];
    const plate = 0.045;
    slab(
      this.solid,
      chamfered(-x, -y, x, y, h * 0.14),
      0.01,
      plate,
      [hex('#1b212d'), hex('#39435a')],
      STEEL_DARK,
      0.42,
      true,
    );
    const band = h * 0.13;
    const lower = -y + h * 0.07;
    const edge = x - h * 0.14;
    face(
      this.solid,
      [rect(-edge, lower, edge, lower + band)],
      plate + LAYER_M,
      INK,
      0.2,
    );
    for (const shape of stripes(-edge, lower, edge, lower + band, band * 1.9))
      face(this.solid, shape, plate + LAYER_M * 2, dim(this.color, 0.8), 0.32);
    // Górna listwa z jaśniejszej blachy.
    box(
      this.solid,
      [-x + h * 0.14, y - h * 0.07, plate],
      [x - h * 0.14, y - h * 0.02, plate + 0.018],
      STEEL,
      0.3,
    );
    const mid = (lower + band + y - h * 0.07) / 2;
    const free = y - h * 0.07 - (lower + band);
    let textX0 = -x + h * 0.2;
    if (this.spec.icon) {
      const size = free * 0.86;
      const cx = -x + h * 0.16 + size / 2;
      slab(
        this.solid,
        chamfered(
          cx - size / 2,
          mid - size / 2,
          cx + size / 2,
          mid + size / 2,
          size * 0.16,
        ),
        plate,
        plate + 0.03,
        [this.deep, this.color],
        dim(this.color, 0.3),
        0.85,
      );
      this.icon(this.solid, cx, mid, size * 0.8, plate + 0.036, INK, 0, 0.12);
      textX0 = cx + size / 2 + h * 0.14;
    }
    this.channelText(
      textX0,
      x - h * 0.2,
      mid,
      free * 0.66,
      plate,
      plate + 0.05,
    );
    this.rivets(x - h * 0.075, y - h * 0.17, plate, h * 0.026, STEEL);
  }

  stencil(): void {
    const { w, h } = this;
    const [x, y] = [w / 2, h / 2];
    const plate = 0.03;
    // Barwa szyldu przebija z blachy, żeby zbrojownia i ekwipunek nie wyglądały tak samo.
    const base = mix(OLIVE, dim(this.color, 0.45), 0.25);
    slab(
      this.solid,
      chamfered(-x, -y, x, y, h * 0.1),
      0.006,
      plate,
      [dim(base, 0.62), base],
      dim(base, 0.4),
      0.5,
      true,
    );
    const paint = mix(this.color, WHITE, 0.7);
    // Malowana ramka z przerwami w narożnikach, jak od szablonu.
    const m = h * 0.09;
    const t = h * 0.03;
    const gap = h * 0.2;
    for (const [x0, y0, x1, y1] of [
      [-x + gap, y - m - t, x - gap, y - m],
      [-x + gap, -y + m, x - gap, -y + m + t],
      [-x + m, -y + gap, -x + m + t, y - gap],
      [x - m - t, -y + gap, x - m, y - gap],
    ] as const)
      face(this.solid, [rect(x0, y0, x1, y1)], plate + LAYER_M, paint, 0.5);
    const { size, cx, textX0 } = this.iconSpace(h * 0.2);
    this.icon(this.solid, cx, 0, size, plate + LAYER_M, paint, 0.62, 0.11);
    const at = this.flatText(
      this.solid,
      textX0,
      x - h * 0.24,
      0,
      h * 0.5,
      plate + LAYER_M,
      paint,
      0.62,
    );
    // Mostki szablonu: pionowe przerwy w środku każdej litery z otworem.
    const text = textShapes(this.spec.text);
    for (const shape of text.shapes) {
      for (const hole of shape.slice(1)) {
        const xs = hole.map((p) => p[0]);
        const ys = shape[0]!.map((p) => p[1]);
        const center = (Math.min(...xs) + Math.max(...xs)) / 2;
        const bar = placeShape(
          [
            rect(
              center - 0.035,
              Math.min(...ys) - 0.02,
              center + 0.035,
              Math.max(...ys) + 0.02,
            ),
          ],
          at.x,
          -at.cap / 2,
          at.cap,
        );
        face(this.solid, bar, plate + LAYER_M * 2, dim(base, 0.85), 0.5);
      }
    }
    // Odprysk farby na rogu i cztery śruby.
    face(
      this.solid,
      [
        [
          [x - h * 0.34, -y + h * 0.02],
          [x - h * 0.12, -y + h * 0.02],
          [x - h * 0.02, -y + h * 0.13],
          [x - h * 0.02, -y + h * 0.27],
          [x - h * 0.11, -y + h * 0.17],
          [x - h * 0.2, -y + h * 0.13],
        ],
      ],
      plate + LAYER_M * 2,
      hex('#6b4a2c'),
      0.3,
    );
    this.rivets(x - h * 0.1, y - h * 0.13, plate, h * 0.03, STEEL);
    this.lamp(Math.min(1.2, w * 0.5), plate);
  }

  blueprint(): void {
    const { w, h } = this;
    const frame = h * 0.07;
    const z = this.cabinet(
      0.1,
      frame,
      [dim(this.color, 0.34), dim(this.color, 0.62)],
      0.95,
    );
    const [x, y] = [w / 2 - frame, h / 2 - frame];
    const line = mix(this.color, WHITE, 0.35);
    const step = h * 0.15;
    for (let gx = -Math.floor(x / step) * step; gx < x; gx += step)
      face(
        this.solid,
        [rect(gx - 0.002, -y, gx + 0.002, y)],
        z + LAYER_M,
        dim(line, 0.42),
        0.9,
      );
    for (let gy = -Math.floor(y / step) * step; gy < y; gy += step)
      face(
        this.solid,
        [rect(-x, gy - 0.002, x, gy + 0.002)],
        z + LAYER_M,
        dim(line, 0.42),
        0.9,
      );
    const pale = mix(this.color, hex('#ffffff'), 0.86);
    const { size, cx, textX0 } = this.iconSpace(h * 0.15);
    this.icon(this.glow, cx, 0, size, z + LAYER_M * 2, pale, 0, 0.08);
    const at = this.flatText(
      this.glow,
      textX0,
      x - h * 0.14,
      h * 0.06,
      h * 0.46,
      z + LAYER_M * 2,
      pale,
    );
    // Linia wymiarowa pod napisem.
    const ly = h * 0.06 - at.cap / 2 - h * 0.13;
    const [a, b] = [at.x, at.x + at.width];
    const tick = h * 0.045;
    for (const [x0, y0, x1, y1] of [
      [a, ly - 0.004, b, ly + 0.004],
      [a - 0.004, ly - tick, a + 0.004, ly + tick],
      [b - 0.004, ly - tick, b + 0.004, ly + tick],
    ] as const)
      face(this.solid, [rect(x0, y0, x1, y1)], z + LAYER_M * 2, line, 1);
    for (const [tip, dir] of [
      [a, 1],
      [b, -1],
    ] as const)
      face(
        this.solid,
        [
          dir > 0
            ? [
                [tip, ly],
                [tip + tick * 1.8, ly - tick * 0.6],
                [tip + tick * 1.8, ly + tick * 0.6],
              ]
            : [
                [tip, ly],
                [tip - tick * 1.8, ly + tick * 0.6],
                [tip - tick * 1.8, ly - tick * 0.6],
              ],
        ],
        z + LAYER_M * 2,
        line,
        1,
      );
    this.rivets(w / 2 - frame / 2, h / 2 - frame / 2, 0.1, h * 0.018, STEEL);
    this.halo(0, 0, w * 1.5, h * 2.6, 0.3);
  }

  lightbox(): void {
    const { w, h } = this;
    const frame = h * 0.07;
    const glass = mix(this.color, WHITE, 0.28);
    const z = this.cabinet(0.12, frame, [this.color, glass], 1);
    const [x, y] = [w / 2 - frame, h / 2 - frame];
    // Ciemny pas linii metra z przystankami u dołu.
    const band = h > 0.4 ? h * 0.13 : 0;
    if (band) {
      face(this.solid, [rect(-x, -y, x, -y + band)], z + LAYER_M, INK, 0.1);
      const stops = Math.max(3, Math.round(w / 0.55));
      for (let i = 0; i < stops; i++)
        face(
          this.solid,
          [
            ring(
              -x + ((i + 0.5) / stops) * x * 2,
              -y + band / 2,
              band * 0.24,
              10,
            ).slice(0, -1),
          ],
          z + LAYER_M * 2,
          i ? this.color : WHITE,
          1,
        );
    }
    const mid = band / 2;
    let textX0 = -x + h * 0.14;
    if (this.spec.icon) {
      const r = (h - frame * 2 - band) * 0.42;
      const cx = -x + r + h * 0.08;
      face(
        this.solid,
        [ring(cx, mid, r, 24).slice(0, -1)],
        z + LAYER_M,
        INK,
        0.1,
      );
      this.icon(this.solid, cx, mid, r * 1.36, z + LAYER_M * 2, glass, 1, 0.12);
      textX0 = cx + r + h * 0.12;
    }
    this.flatText(
      this.solid,
      textX0,
      x - h * 0.14,
      mid,
      h * (band ? 0.46 : 0.52),
      z + LAYER_M,
      INK,
      0.1,
    );
    this.halo(0, 0, w * 1.5, h * 2.8, 0.42);
  }

  /** Rurka z ciemnymi elektrodami na końcach i uchwytami do blachy. */
  neonStroke(
    line: readonly Pt[],
    all: readonly (readonly Pt[])[],
    z: number,
    r: number,
    corner: number,
  ): void {
    const closed =
      line.length > 3 &&
      line[0]![0] === line.at(-1)![0] &&
      line[0]![1] === line.at(-1)![1];
    const rounded = roundCorners(line, corner);
    tube(this.glow, rounded, z, r, this.hot, 0, TUBE_SEGMENTS);
    if (closed) return;
    for (const [end, near] of [
      [rounded[0]!, rounded[1]!],
      [rounded.at(-1)!, rounded.at(-2)!],
    ] as const) {
      // Kreska dochodząca do innej rurki łączy się z nią: elektrodę ma tylko wolny koniec.
      if (all.some((other) => other !== line && touches(end, other, r)))
        continue;
      const length = Math.hypot(near[0] - end[0], near[1] - end[1]) || 1;
      const k = Math.min(r * 0.9, length) / length;
      tube(
        this.solid,
        [
          end,
          [end[0] + (near[0] - end[0]) * k, end[1] + (near[1] - end[1]) * k],
        ],
        z,
        r * 1.2,
        STEEL_DARK,
        0.2,
        5,
      );
      box(
        this.solid,
        [end[0] - r * 0.6, end[1] - r * 0.6, 0.02],
        [end[0] + r * 0.6, end[1] + r * 0.6, z],
        STEEL_DARK,
        0.2,
      );
    }
  }

  tubes(): void {
    const { w, h } = this;
    const text = tubeText(this.spec.text);
    if (!text) {
      this.enamel();
      return;
    }
    const [x, y] = [w / 2, h / 2];
    const back = 0.022;
    // Przydymiona płyta: rurki odcinają się od jasnej ściany i od pustki pod galerią.
    slab(
      this.solid,
      chamfered(-x, -y, x, y, h * 0.2),
      0.004,
      back,
      [dim(this.color, 0.012), dim(this.color, 0.03)],
      dim(this.color, 0.3),
      0.6,
      true,
    );
    const z = back + 0.05;
    const { size, cx, textX0 } = this.iconSpace(h * 0.17);
    const at = this.fit(text.width, textX0, x - h * 0.26, h * 0.5);
    const base = -at.cap / 2 - h * 0.01;
    const r = Math.min(0.034, at.cap * 0.078);
    const lines = text.strokes.map((line) => place(line, at.x, base, at.cap));
    for (const line of lines) this.neonStroke(line, lines, z, r, at.cap * 0.1);
    if (this.spec.icon) {
      const { strokes, fills } = signIcon(this.spec.icon);
      const drawn = strokes.map((line) =>
        place(line, cx - size / 2, -size / 2, size),
      );
      for (const line of drawn)
        tube(
          this.glow,
          roundCorners(line, size * 0.05),
          z,
          r * 0.85,
          this.hot,
          0,
          TUBE_SEGMENTS,
        );
      for (const fill of fills)
        face(
          this.glow,
          [place(fill, cx - size / 2, -size / 2, size)],
          z + r,
          this.hot,
        );
    }
    // Szyny pod literami i puszka transformatora z przewodem.
    for (const ry of [base + at.cap * 0.2, base + at.cap * 0.8])
      box(
        this.solid,
        [at.x - 0.03, ry - 0.006, back],
        [at.x + text.width * at.cap + 0.03, ry + 0.006, back + 0.014],
        STEEL_DARK,
        0.3,
      );
    if (!this.spec.hangM && h >= 0.34) {
      const cable: Pt[] = [
        [x - h * 0.3, y],
        [x - h * 0.3, y + 0.1],
        [x - h * 0.05, y + 0.16],
        [x - h * 0.05, y + 0.34],
      ];
      tube(this.solid, roundCorners(cable, 0.06), 0.02, 0.011, INK, 0.1, 5);
      box(
        this.solid,
        [x - h * 0.3 - 0.06, y - 0.03, 0.004],
        [x - h * 0.3 + 0.06, y + 0.05, 0.05],
        STEEL,
        0.25,
      );
    }
    this.rivets(x - h * 0.13, y - h * 0.24, back, h * 0.02, STEEL);
    this.halo(0, 0, w * 1.15, h * 1.7, 0.07, back + LAYER_M);
    this.halo(0, 0, w * 1.6, h * 3, 0.16);
  }

  marquee(): void {
    const { w, h } = this;
    const [x, y] = [w / 2, h / 2];
    const plate = 0.05;
    slab(
      this.solid,
      chamfered(-x, -y, x, y, h * 0.16),
      0.006,
      plate,
      [dim(BRASS, 0.7), BRASS],
      dim(BRASS, 0.45),
      0.55,
      true,
    );
    const rim = h * 0.17;
    slab(
      this.solid,
      chamfered(-x + rim, -y + rim, x - rim, y - rim, h * 0.09),
      plate - 0.001,
      plate + 0.006,
      [hex('#14172b'), hex('#242a4c')],
      INK,
      0.6,
    );
    const bulb = (px: number, py: number): void => {
      dome(this.solid, [px, py], plate, h * 0.052, 0.008, dim(BRASS, 0.5), 0.4);
      dome(
        this.glow,
        [px, py],
        plate + 0.008,
        h * 0.036,
        h * 0.03,
        mix(this.color, hex('#ffd08a'), 0.5),
        0,
      );
    };
    const spread = (from: number, to: number, pitch: number): number[] => {
      const count = Math.max(1, Math.round((to - from) / pitch));
      return Array.from(
        { length: count + 1 },
        (_, i) => from + ((to - from) * i) / count,
      );
    };
    const inset = rim * 0.5;
    for (const bx of spread(-x + rim, x - rim, h * 0.21)) {
      bulb(bx, y - inset);
      bulb(bx, -y + inset);
    }
    for (const by of spread(-y + rim * 1.6, y - rim * 1.6, h * 0.21)) {
      bulb(-x + inset, by);
      bulb(x - inset, by);
    }
    const face0 = plate + 0.006;
    const { size, cx, textX0 } = this.iconSpace(rim + h * 0.08);
    this.icon(
      this.solid,
      cx,
      0,
      size,
      face0 + LAYER_M,
      [BRASS, hex('#f0c070')],
      0.95,
      0.11,
    );
    this.channelText(
      textX0 - h * 0.12,
      x - rim - h * 0.1,
      0,
      h * 0.4,
      face0,
      face0 + 0.03,
    );
    this.halo(0, 0, w * 1.5, h * 2.6, 0.2);
  }

  enamel(): void {
    const { w, h } = this;
    const [x, y] = [w / 2, h / 2];
    const plate = 0.024;
    const cut = Math.min(0.05, h * 0.12);
    const base = mix(ENAMEL, dim(this.color, 0.4), 0.22);
    slab(
      this.solid,
      chamfered(-x, -y, x, y, cut),
      0.004,
      plate,
      [dim(base, 0.75), mix(base, WHITE, 0.07)],
      dim(base, 0.6),
      0.75,
      true,
    );
    // Kremowa lamówka emaliowanej tabliczki.
    const m = h * 0.07;
    const t = Math.max(0.006, h * 0.035);
    const cream = mix(WHITE, this.color, 0.12);
    face(
      this.solid,
      [
        chamfered(-x + m, -y + m, x - m, y - m, cut * 0.8),
        chamfered(
          -x + m + t,
          -y + m + t,
          x - m - t,
          y - m - t,
          cut * 0.7,
        ).reverse(),
      ],
      plate + LAYER_M,
      cream,
      0.62,
    );
    let textX0 = -x + h * 0.26;
    if (this.spec.icon) {
      const r = h * 0.3;
      const cx = -x + h * 0.19 + r;
      face(
        this.solid,
        [ring(cx, 0, r, 22).slice(0, -1)],
        plate + LAYER_M,
        [this.deep, this.color],
        0.9,
      );
      this.icon(this.solid, cx, 0, r * 1.36, plate + LAYER_M * 2, INK, 0, 0.12);
      textX0 = cx + r + h * 0.16;
    } else if (w / h > 2) {
      const bar = h * 0.08;
      face(
        this.solid,
        [rect(-x + h * 0.2, -y + h * 0.24, -x + h * 0.2 + bar, y - h * 0.24)],
        plate + LAYER_M,
        this.color,
        0.9,
      );
      textX0 = -x + h * 0.4;
    }
    this.flatText(
      this.solid,
      textX0,
      x - h * 0.24,
      0,
      h * (w / h > 2 ? 0.46 : 0.6),
      plate + LAYER_M,
      cream,
      0.95,
    );
    if (h > 0.25 && w > 0.6)
      this.rivets(x - m * 1.9, y - m * 1.9, plate, h * 0.022, STEEL);
  }

  letters(): void {
    const { w, h } = this;
    const x = w / 2;
    let textX0 = -x;
    if (this.spec.icon) {
      const size = h * 0.74;
      const { strokes, fills } = signIcon(this.spec.icon);
      const cx = -x + size / 2;
      for (const line of strokes)
        tube(
          this.glow,
          place(line, cx - size / 2, -size / 2, size),
          0.06,
          size * 0.045,
          this.hot,
          0,
          TUBE_SEGMENTS,
        );
      for (const fill of fills) {
        const shape = [place(fill, cx - size / 2, -size / 2, size)];
        sides(this.solid, shape, 0.03, 0.09, dim(this.color, 0.3), 0.5);
        face(this.glow, shape, 0.09, [this.color, this.hot]);
      }
      textX0 = cx + size / 2 + h * 0.16;
    }
    // Dwie szyny niosące litery.
    for (const ry of [-h * 0.16, h * 0.16])
      box(
        this.solid,
        [textX0, ry - 0.012, 0],
        [x, ry + 0.012, 0.022],
        STEEL_DARK,
        0.2,
      );
    this.channelText(textX0, x, 0, h * 0.6, 0.03, 0.09);
    this.halo(0, 0, w * 1.4, h * 2.6, 0.22, 0.006);
  }

  paint(): void {
    const { w, h } = this;
    const z = 0.006;
    const chalk = mix(this.color, WHITE, 0.3);
    if (this.spec.cross) {
      for (const sign of [-1, 1])
        for (const [k, dy] of [
          [1, 0],
          [0.45, h * 0.13],
        ] as const)
          for (const shape of ribbon(
            [
              [-w / 2 + h * 0.2, sign * -h * 0.22 + dy],
              [w / 2 - h * 0.35, sign * h * 0.22 + dy * 0.4],
            ],
            h * 0.16 * k,
          ))
            face(this.solid, shape, z + (sign > 0 ? LAYER_M : 0), chalk, 0.7);
      return;
    }
    const { size, cx, textX0 } = this.iconSpace(h * 0.1);
    this.icon(this.solid, cx, 0, size, z, chalk, 0.75, 0.12);
    const at = this.flatText(
      this.solid,
      textX0,
      w / 2,
      0,
      h * 0.62,
      z,
      chalk,
      0.75,
    );
    // Pociągnięcie pędzla pod napisem.
    const under = -at.cap / 2 - h * 0.1;
    face(
      this.solid,
      [
        [
          [at.x - h * 0.06, under - h * 0.035],
          [at.x + at.width * 0.7, under - h * 0.05],
          [at.x + at.width + h * 0.1, under + h * 0.01],
          [at.x + at.width * 0.6, under + h * 0.02],
          [at.x, under + h * 0.03],
        ],
      ],
      z,
      dim(chalk, 0.8),
      0.7,
    );
  }

  led(): void {
    const { w, h } = this;
    const frame = Math.min(0.03, h * 0.09);
    const z = this.cabinet(0.07, frame, [hex('#05070c'), hex('#0d1220')], 0.8);
    const { size, cx, textX0 } = this.iconSpace(h * 0.2);
    this.icon(this.glow, cx, 0, size, z + LAYER_M, this.color, 0, 0.12);
    this.flatText(
      this.glow,
      textX0,
      w / 2 - h * 0.24,
      0,
      h * 0.46,
      z + LAYER_M,
      this.color,
    );
    this.halo(0, 0, w * 1.3, h * 2.2, 0.14);
  }
}

/** Buduje szyld z geometrii: bez płótna i bez własnych tekstur, więc litery są ostre z każdej odległości. */
export function buildHubSign(spec: HubSignSpec): HubSignParts {
  const known =
    signFontHas(spec.text) || spec.cross
      ? spec
      : { ...spec, text: spec.text.replace(/[^\p{L}\p{N} .,:·-]/gu, '') };
  const maker = new SignMaker(known);
  maker.hangers();
  switch (known.style) {
    case 'channel':
      maker.channel();
      break;
    case 'stencil':
      maker.stencil();
      break;
    case 'blueprint':
      maker.blueprint();
      break;
    case 'lightbox':
      maker.lightbox();
      break;
    case 'tube':
      maker.tubes();
      break;
    case 'marquee':
      maker.marquee();
      break;
    case 'letters':
      maker.letters();
      break;
    case 'paint':
      maker.paint();
      break;
    case 'led':
      maker.led();
      break;
    case 'enamel':
      maker.enamel();
      break;
  }
  return { solid: maker.solid, glow: maker.glow, halos: maker.halos };
}
