import { hashSeed } from '../../core/rng';

/**
 * Geometria puzzli Klasera: siatka `cols × rows` na planszy `width × height`. Kształt wypustek
 * zależy tylko od `pieceSeed` (deterministyczny); sąsiednie krawędzie są komplementarne, a krawędzie
 * zewnętrzne proste. Czysta funkcja (bez DOM) — testowalna w Vitest.
 */
export interface PuzzleGeometry {
  seed: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
}

type Cubic = [number, number, number, number, number, number];
interface Segment {
  /** Prosta (L) albo sześcienna krzywa Béziera (C) w układzie lokalnym krawędzi (t, n). */
  line?: [number, number];
  curve?: Cubic;
}

/** Jedna krawędź w układzie lokalnym: t ∈ [0, 1] wzdłuż, n = wysunięcie w jednostkach długości. */
function edgeSegments(
  seed: number,
  kind: 'h' | 'v',
  a: number,
  b: number,
): Segment[] {
  const rng = hashSeed(`${seed}:${kind}:${a}:${b}`);
  const sign = rng & 1 ? 1 : -1;
  const shift = (((rng >>> 1) % 81) - 40) / 1000;
  const head = 0.92 + ((rng >>> 8) % 17) / 100;
  const s = sign;
  const t = (value: number) => value + shift;
  const n = (value: number) => value * s * head;
  return [
    { line: [t(0.36), 0] },
    { curve: [t(0.42), 0, t(0.36), n(0.06), t(0.4), n(0.1)] },
    { curve: [t(0.3), n(0.26), t(0.7), n(0.26), t(0.6), n(0.1)] },
    { curve: [t(0.64), n(0.06), t(0.58), 0, t(0.64), 0] },
    { line: [1, 0] },
  ];
}

const flat: Segment[] = [{ line: [1, 0] }];

/** Punkty (bezwzględne) segmentów krawędzi kanonicznej `from → to`; `reversed` — przebieg odwrotny. */
function emit(
  segments: Segment[],
  from: [number, number],
  to: [number, number],
  normal: [number, number],
  reversed: boolean,
): string {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const map = (t: number, n: number): string =>
    `${round(from[0] + dx * t + normal[0] * n * length)} ${round(from[1] + dy * t + normal[1] * n * length)}`;
  const parts: string[] = [];
  for (const segment of reversed ? reverse(segments) : segments) {
    if (segment.line) parts.push(`L${map(segment.line[0], segment.line[1])}`);
    else if (segment.curve) {
      const [a, b, c, d, e, f] = segment.curve;
      parts.push(`C${map(a, b)} ${map(c, d)} ${map(e, f)}`);
    }
  }
  return parts.join('');
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Ta sama krawędź przebiegnięta w przeciwnym kierunku (końce segmentów stają się początkami). */
function reverse(segments: Segment[]): Segment[] {
  let previous: [number, number] = [0, 0];
  const absolute = segments.map((segment) => {
    const start = previous;
    const end = (segment.line ?? [segment.curve![4], segment.curve![5]]) as [
      number,
      number,
    ];
    previous = end;
    return { segment, start, end };
  });
  return absolute.reverse().map(({ segment, start }) =>
    segment.line
      ? { line: [start[0], start[1]] as [number, number] }
      : {
          curve: [
            segment.curve![2],
            segment.curve![3],
            segment.curve![0],
            segment.curve![1],
            start[0],
            start[1],
          ] as Cubic,
        },
  );
}

/**
 * Ścieżka SVG fragmentu (kolumna `col`, wiersz `row`) we współrzędnych planszy. Wypustka wystaje
 * z jednego z dwóch sąsiadów wzdłuż wspólnej krawędzi; ścieżka zamknięta (Z).
 */
export function piecePath(
  geometry: PuzzleGeometry,
  col: number,
  row: number,
): string {
  const { seed, cols, rows, width, height } = geometry;
  const cw = width / cols;
  const ch = height / rows;
  const x0 = col * cw;
  const y0 = row * ch;
  const x1 = x0 + cw;
  const y1 = y0 + ch;
  const topSegments = row === 0 ? flat : edgeSegments(seed, 'h', col, row);
  const bottomSegments =
    row === rows - 1 ? flat : edgeSegments(seed, 'h', col, row + 1);
  const leftSegments = col === 0 ? flat : edgeSegments(seed, 'v', col, row);
  const rightSegments =
    col === cols - 1 ? flat : edgeSegments(seed, 'v', col + 1, row);
  // Normalna „w dół” / „w prawo” dla krawędzi kanonicznych (lewo→prawo, góra→dół).
  return [
    `M${round(x0)} ${round(y0)}`,
    emit(topSegments, [x0, y0], [x1, y0], [0, 1], false),
    emit(rightSegments, [x1, y0], [x1, y1], [1, 0], false),
    emit(bottomSegments, [x0, y1], [x1, y1], [0, 1], true),
    emit(leftSegments, [x0, y0], [x0, y1], [1, 0], true),
    'Z',
  ].join('');
}

/** Współrzędne (kolumna, wiersz) fragmentu o danym indeksie 0..cols·rows−1. */
export function pieceCell(
  index: number,
  cols: number,
): { col: number; row: number } {
  return { col: index % cols, row: Math.floor(index / cols) };
}

/** Środek komórki fragmentu na planszy. */
export function pieceCenter(
  geometry: PuzzleGeometry,
  index: number,
): { x: number; y: number } {
  const { col, row } = pieceCell(index, geometry.cols);
  return {
    x: ((col + 0.5) * geometry.width) / geometry.cols,
    y: ((row + 0.5) * geometry.height) / geometry.rows,
  };
}
