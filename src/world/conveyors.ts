import type { Vec3 } from '../core/math';
import type { SetPieceDefinition } from './dressingSchema';

export type ConveyorDefinition = Extract<
  SetPieceDefinition,
  { kind: 'conveyor' }
>;

interface Track {
  points: Vec3[];
  /** Droga od początku do każdego punktu. */
  at: number[];
  /** Kierunek jazdy w rzucie na każdym odcinku; pion dziedziczy poprzedni. */
  yaw: number[];
  total: number;
}

const ARC_STEPS = 6;
const tracks = new WeakMap<ConveyorDefinition, Track>();

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
const gap = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

/** Łamana z zaokrąglonymi narożnikami (krzywa Béziera o ramionach `cornerM`). */
function rounded(def: ConveyorDefinition): Vec3[] {
  const { position: o, cornerM: r = 0, closed } = def;
  const path = def.path.map((p) => ({
    x: o.x + p.x,
    y: o.y + p.y,
    z: o.z + p.z,
  }));
  const n = path.length;
  const out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const p = path[i]!;
    const inner = closed || (i > 0 && i < n - 1);
    if (!inner || r <= 0) {
      out.push({ ...p });
      continue;
    }
    const a = path[(i + n - 1) % n]!,
      b = path[(i + 1) % n]!;
    const la = gap(p, a),
      lb = gap(p, b);
    const k = Math.min(r, la / 2, lb / 2);
    const from = mix(p, a, k / la),
      to = mix(p, b, k / lb);
    const straight =
      Math.abs(gap(from, to) - 2 * k) < 1e-4 * Math.max(1, 2 * k);
    if (straight) {
      out.push({ ...p });
      continue;
    }
    for (let s = 0; s <= ARC_STEPS; s++) {
      const t = s / ARC_STEPS;
      out.push(mix(mix(from, p, t), mix(p, to, t), t));
    }
  }
  if (closed) out.push({ ...out[0]! });
  return out;
}

/** Tor przenośnika policzony raz na definicję. */
export function conveyorTrack(def: ConveyorDefinition): Track {
  const known = tracks.get(def);
  if (known) return known;
  const points: Vec3[] = [];
  for (const p of rounded(def))
    if (!points.length || gap(points.at(-1)!, p) > 1e-4) points.push(p);
  const at = [0];
  const yaw: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!;
    at.push(at[i - 1]! + gap(a, b));
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    yaw.push(
      flat > 0.05 * gap(a, b)
        ? Math.atan2(b.x - a.x, b.z - a.z)
        : (yaw.at(-1) ?? NaN),
    );
  }
  const first = yaw.find((v) => !Number.isNaN(v)) ?? 0;
  const track = {
    points,
    at,
    yaw: yaw.map((v) => (Number.isNaN(v) ? first : v)),
    total: at.at(-1)!,
  };
  tracks.set(def, track);
  return track;
}

/** Droga pierwszego nośnika: ciągła albo skokami o jeden odstęp co `beatS`. */
export function conveyorTravel(def: ConveyorDefinition, timeS: number): number {
  const pitch = conveyorTrack(def).total / def.count;
  const beat = timeS / def.beatS + (def.phase ?? 0);
  if (!def.holdShare) return beat * pitch;
  const whole = Math.floor(beat);
  const t = Math.min(1, (beat - whole) / Math.max(0.01, 1 - def.holdShare));
  return (whole + t * t * (3 - 2 * t)) * pitch;
}

export interface CarrierPose {
  position: Vec3;
  yaw: number;
  /** Numer okrążenia: zmiana oznacza przeskok z końca na początek toru. */
  lap: number;
}

/** Położenie nośnika `index` w chwili `timeS`; czysta funkcja wspólna dla widoku i brył pocisków. */
export function carrierPose(
  def: ConveyorDefinition,
  timeS: number,
  index: number,
): CarrierPose {
  const track = conveyorTrack(def);
  const { points, at, total } = track;
  const along = conveyorTravel(def, timeS) + (index * total) / def.count;
  const lap = Math.floor(along / total);
  const s = along - lap * total;
  let lo = 0,
    hi = points.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (at[mid]! <= s) lo = mid;
    else hi = mid - 1;
  }
  const length = at[lo + 1]! - at[lo]!;
  const t = length > 0 ? (s - at[lo]!) / length : 0;
  let yaw = def.yaw ?? 0;
  if (def.face !== 'fixed') {
    const here = track.yaw[lo]!;
    const next = track.yaw[lo + 1] ?? (def.closed ? track.yaw[0]! : here);
    // Skręt rozłożony na odcinek: nośnik nie przeskakuje między kierunkami łuku.
    const turn = Math.atan2(Math.sin(next - here), Math.cos(next - here));
    yaw += here + (Math.abs(turn) < 0.6 ? turn * t : 0);
  }
  return { position: mix(points[lo]!, points[lo + 1]!, t), yaw, lap };
}
