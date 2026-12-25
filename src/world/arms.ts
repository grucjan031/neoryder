import type { Vec3 } from '../core/math';
import type { SetPieceDefinition } from './dressingSchema';

export type ArmDefinition = Extract<SetPieceDefinition, { kind: 'arm' }>;

/** Kąty i punkty ramienia w układzie świata; `pitch` > 0 unosi człon, model członu biegnie od przegubu ku +Z. */
export interface ArmPose {
  yaw: number;
  shoulder: Vec3;
  elbow: Vec3;
  wrist: Vec3;
  upperPitch: number;
  forePitch: number;
  /** Obrót chwytaka wokół pionu. */
  handYaw: number;
  holds: boolean;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Poza ramienia w chwili `timeS`: przejścia między kluczami w układzie walcowym, łokieć zawsze u góry. */
export function armPose(def: ArmDefinition, timeS: number): ArmPose {
  const { keys, periodS, phase = 0, position: base, yaw: facing = 0 } = def;
  const cycle = (((timeS / periodS + phase) % 1) + 1) % 1;
  let i = keys.length - 1;
  for (let k = 0; k < keys.length; k++) if (keys[k]!.t <= cycle) i = k;
  if (cycle < keys[0]!.t) i = keys.length - 1;
  const a = keys[i]!,
    b = keys[(i + 1) % keys.length]!;
  const span = (b.t - a.t + 1) % 1 || 1;
  const t = smooth(Math.min(1, ((cycle - a.t + 1) % 1) / span));
  const angleA = Math.atan2(a.x, a.z),
    angleB = Math.atan2(b.x, b.z);
  const angle = angleA + turnTo(angleA, angleB) * t;
  const ra = Math.hypot(a.x, a.z),
    rb = Math.hypot(b.x, b.z);
  const { shoulderM, upperM, foreM, handM } = def;
  const h = a.y + (b.y - a.y) * t + handM - shoulderM;
  const wanted = ra + (rb - ra) * t;
  const reach = (upperM + foreM) * 0.999;
  const fold = Math.abs(upperM - foreM) * 1.001;
  const far = Math.hypot(wanted, h);
  const d = Math.min(reach, Math.max(fold, far, 1e-3));
  const lift = Math.atan2(h, wanted);
  const r = d * Math.cos(lift),
    up = d * Math.sin(lift);
  const bend = Math.acos(
    Math.min(
      1,
      Math.max(-1, (upperM ** 2 + d ** 2 - foreM ** 2) / (2 * upperM * d)),
    ),
  );
  const upperPitch = lift + bend;
  const er = upperM * Math.cos(upperPitch),
    ey = upperM * Math.sin(upperPitch);
  const yaw = facing + angle;
  const point = (radius: number, y: number): Vec3 => ({
    x: base.x + Math.sin(yaw) * radius,
    y: base.y + shoulderM + y,
    z: base.z + Math.cos(yaw) * radius,
  });
  return {
    yaw,
    shoulder: point(0, 0),
    elbow: point(er, ey),
    wrist: point(r, up),
    upperPitch,
    forePitch: Math.atan2(up - ey, r - er),
    // Chwytak trzyma kierunek świata, żeby przedmiot nie kręcił się razem z ramieniem.
    handYaw: facing,
    holds: !!a.hold,
  };
}
