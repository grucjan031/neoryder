import type { Vec3 } from '../core/math';
import type {
  CrawlerDefinition,
  FlutterDefinition,
} from '../world/faunaSchema';

/** Kształt ruchu; liczby kosmetyczne, bez wpływu na rozgrywkę. */
export const SNAKE = {
  segments: 30,
  lengthM: 2.1,
  waveM: 0.11,
  wavesPerM: 0.75,
};
const SAMPLES_PER_SPAN = 10;

export interface Trail {
  points: readonly Vec3[];
  distances: readonly number[];
  lengthM: number;
}

/** Wygładzona trasa (Catmull–Rom) z tablicą długości: stała prędkość na zakrętach. */
export function buildTrail(path: readonly Vec3[]): Trail {
  const points: Vec3[] = [];
  const at = (i: number) => path[Math.min(path.length - 1, Math.max(0, i))]!;
  const spline = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < path.length - 1; i++)
    for (let j = 0; j < SAMPLES_PER_SPAN; j++) {
      const t = j / SAMPLES_PER_SPAN;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      points.push({
        x: spline(a.x, b.x, c.x, d.x, t),
        y: spline(a.y, b.y, c.y, d.y, t),
        z: spline(a.z, b.z, c.z, d.z, t),
      });
    }
  points.push({ ...at(path.length - 1) });
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]!,
      q = points[i]!;
    distances.push(
      distances[i - 1]! + Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z),
    );
  }
  return { points, distances, lengthM: distances.at(-1)! };
}

export interface TrailPose extends Vec3 {
  yaw: number;
}

/** Punkt trasy w odległości `distanceM`; yaw 0 = ruch w stronę +Z. */
export function trailPose(trail: Trail, distanceM: number): TrailPose {
  const d = Math.min(trail.lengthM, Math.max(0, distanceM));
  let lo = 0,
    hi = trail.distances.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (trail.distances[mid]! <= d) lo = mid;
    else hi = mid;
  }
  const a = trail.points[lo]!,
    b = trail.points[hi]!;
  const span = trail.distances[hi]! - trail.distances[lo]!;
  const t = span > 0 ? (d - trail.distances[lo]!) / span : 0;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    yaw: Math.atan2(b.x - a.x, b.z - a.z),
  };
}

export interface CrawlerState {
  /** Droga głowy od początku bieżącego przejścia. */
  headM: number;
  reversed: boolean;
  /** Fałsz, gdy zwierzę siedzi w kryjówce. */
  active: boolean;
}

/** Wąż potrzebuje dodatkowo długości ciała, żeby w całości schować się na końcu trasy. */
export const bodyLength = (def: CrawlerDefinition): number =>
  def.kind === 'snake' ? SNAKE.lengthM * def.scale : 0;

export function crawlerState(
  def: CrawlerDefinition,
  trail: Trail,
  timeS: number,
): CrawlerState {
  const total = trail.lengthM + bodyLength(def);
  const cycleS = total / def.speedMps + def.pauseS;
  const t = timeS + def.offsetS;
  const cycle = Math.floor(t / cycleS);
  const headM = (t - cycle * cycleS) * def.speedMps;
  return {
    headM: Math.min(headM, total),
    reversed: cycle % 2 === 1,
    active: headM < total,
  };
}

/** Pozycja punktu ciała; `null`, gdy ten fragment jest jeszcze lub już w kryjówce. */
export function crawlerPose(
  trail: Trail,
  state: CrawlerState,
  behindM: number,
): TrailPose | null {
  const d = state.headM - behindM;
  if (!state.active || d < 0 || d > trail.lengthM) return null;
  const pose = trailPose(trail, state.reversed ? trail.lengthM - d : d);
  if (state.reversed) pose.yaw += Math.PI;
  return pose;
}

/** Motyl: zamknięty tor wokół środka z własną fazą i trzepotem. */
export function flutterPose(
  def: FlutterDefinition,
  index: number,
  timeS: number,
): TrailPose & { flap: number } {
  const phase = (index * 2.39996) % (Math.PI * 2);
  const pace = def.speed * (0.8 + 0.4 * ((index * 0.618) % 1));
  const a = timeS * pace + phase;
  const x = Math.sin(a) * 0.7 + Math.sin(a * 2.3 + phase) * 0.3;
  const z = Math.cos(a * 0.8 + phase) * 0.7 + Math.sin(a * 1.9) * 0.3;
  const y =
    Math.sin(a * 1.4 + phase * 2) * 0.8 + Math.sin(timeS * 7 + phase) * 0.05;
  const dx = Math.cos(a) * 0.7 + Math.cos(a * 2.3 + phase) * 0.69;
  const dz = -Math.sin(a * 0.8 + phase) * 0.56 + Math.cos(a * 1.9) * 0.57;
  return {
    x: def.center.x + x * def.range.x,
    y: def.center.y + y * def.range.y,
    z: def.center.z + z * def.range.z,
    yaw: Math.atan2(dx * def.range.x, dz * def.range.z),
    flap: 0.2 + 0.95 * (0.5 + 0.5 * Math.sin(timeS * 17 + phase * 5)),
  };
}
