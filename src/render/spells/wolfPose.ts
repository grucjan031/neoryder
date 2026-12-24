import type { SummonState } from '../../combat/powers/summon';

export const WOLF_LEGS = ['FL', 'FR', 'HL', 'HR'] as const;
export type WolfLeg = (typeof WOLF_LEGS)[number];

/** Obroty stawów (rad) wokół osi X; dodatni pochyla przód w dół i cofa kończynę. */
export interface WolfPose {
  bodyY: number;
  bodyPitch: number;
  spine: number;
  chest: number;
  neck: number;
  head: number;
  jaw: number;
  tail: number;
  tailSway: number;
  legs: Record<
    WolfLeg,
    { upper: number; lower: number; foot: number; paw: number }
  >;
}

export function wolfPose(): WolfPose {
  const leg = () => ({ upper: 0, lower: 0, foot: 0, paw: 0 });
  return {
    bodyY: 0,
    bodyPitch: 0,
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    jaw: 0,
    tail: 0,
    tailSway: 0,
    legs: { FL: leg(), FR: leg(), HL: leg(), HR: leg() },
  };
}

/** Długość pełnego cyklu galopu (m): łapy nie ślizgają się po podłodze. */
export const WOLF_STRIDE_M = 2.7;
/** Przesunięcia faz: tylne odbijają się prawie razem, przednie lądują jedna po drugiej. */
const PHASE: Record<WolfLeg, number> = { HL: 0, HR: 0.09, FL: 0.46, FR: 0.58 };

/**
 * Poza docelowa wilka. `phase` liczy cykle kroku, `t` czas w stanie, `k` postęp skoku 0–1,
 * `pace` 0 (stoi) – 1 (galop).
 */
export function targetWolfPose(
  out: WolfPose,
  state: SummonState,
  phase: number,
  timeS: number,
  k: number,
  pace: number,
): WolfPose {
  const breath = Math.sin(timeS * 3.1);
  out.bodyY = breath * 0.006;
  out.bodyPitch = 0;
  out.spine = out.chest = 0;
  out.neck = 0.12 + breath * 0.02;
  out.head = -0.05;
  out.jaw = 0.1;
  out.tail = -0.1;
  out.tailSway = Math.sin(timeS * 2.3) * 0.16;
  for (const id of WOLF_LEGS) {
    const leg = out.legs[id];
    leg.upper = leg.lower = leg.foot = leg.paw = 0;
    if (pace <= 0) continue;
    const front = id[0] === 'F';
    const a = (phase + PHASE[id]) * Math.PI * 2;
    const swing = Math.sin(a) * pace;
    const lift = Math.max(0, -Math.cos(a)) * pace;
    if (front) {
      leg.upper = swing * 0.82 - 0.08 * pace;
      leg.lower = -lift * 0.75;
      leg.foot = lift * 1.55;
      leg.paw = lift * 0.6 - swing * 0.35;
    } else {
      leg.upper = swing * 0.78 - 0.1 * pace;
      leg.lower = lift * 1.0;
      leg.foot = -lift * 0.85 + Math.max(0, swing) * 0.35;
      leg.paw = lift * 0.55 - swing * 0.3;
    }
  }
  if (pace > 0) {
    const a = phase * Math.PI * 2;
    out.bodyY += (0.035 + Math.sin(a + 1.9) * 0.075) * pace;
    out.bodyPitch = Math.sin(a + 0.6) * 0.11 * pace;
    out.spine = Math.sin(a + 0.2) * 0.2 * pace;
    out.chest = -Math.sin(a + 0.2) * 0.12 * pace;
    out.neck = 0.28 * pace - Math.sin(a + 0.6) * 0.12 * pace;
    out.head = -0.2 * pace;
    out.jaw = 0.22 * pace;
    out.tail = 0.42 * pace + Math.sin(a + 2.6) * 0.16 * pace;
    out.tailSway *= 0.5;
  }
  if (state === 'windup') {
    out.bodyY = -0.21;
    out.bodyPitch = -0.1;
    out.neck = 0.3;
    out.head = -0.3;
    out.jaw = 0.34;
    out.tail = 0.55;
    for (const id of WOLF_LEGS) {
      const leg = out.legs[id];
      if (id[0] === 'F') {
        leg.upper = 0.5;
        leg.lower = -1.05;
        leg.foot = 0.55;
      } else {
        leg.upper = -0.55;
        leg.lower = 1.1;
        leg.foot = -0.75;
        leg.paw = 0.2;
      }
    }
  } else if (state === 'leap') {
    // Wyciągnięty jak strzała, przed lądowaniem przednie łapy sięgają celu.
    const reach = Math.sin(Math.min(1, k * 1.35) * Math.PI * 0.5);
    out.bodyY = 0;
    out.bodyPitch = -0.2 * (1 - k) + 0.24 * k;
    out.spine = -0.08;
    out.neck = 0.42;
    out.head = -0.22;
    out.jaw = 0.25 + reach * 0.45;
    out.tail = 0.5;
    for (const id of WOLF_LEGS) {
      const leg = out.legs[id];
      const late = id[1] === 'R' ? 0.16 : 0;
      if (id[0] === 'F') {
        leg.upper = -1.15 * reach + late;
        leg.lower = -0.3;
        leg.foot = 0.45 - reach * 0.3;
        leg.paw = -0.2;
      } else {
        leg.upper = 1.0 * reach - late;
        leg.lower = 0.15;
        leg.foot = 0.35;
        leg.paw = 0.5;
      }
    }
  } else if (state === 'strike' || state === 'recover') {
    out.bodyY = -0.1;
    out.bodyPitch = 0.16;
    out.neck = 0.35;
    out.head = 0.12 + Math.sin(timeS * 34) * 0.1;
    out.jaw = 0.02;
    out.tail = 0.3;
    for (const id of WOLF_LEGS) {
      const leg = out.legs[id];
      if (id[0] === 'F') {
        leg.upper = -0.42;
        leg.lower = -0.2;
        leg.foot = 0.35;
      } else {
        leg.upper = -0.3;
        leg.lower = 0.55;
        leg.foot = -0.35;
      }
    }
  }
  return out;
}

const SCALARS = [
  'bodyY',
  'bodyPitch',
  'spine',
  'chest',
  'neck',
  'head',
  'jaw',
  'tail',
  'tailSway',
] as const;
const JOINTS = ['upper', 'lower', 'foot', 'paw'] as const;

/** Wygładza przejścia między stanami; `rate` w 1/s. */
export function blendWolfPose(
  current: WolfPose,
  target: WolfPose,
  dt: number,
  rate: number,
): void {
  const k = 1 - Math.exp(-dt * rate);
  for (const key of SCALARS) current[key] += (target[key] - current[key]) * k;
  for (const id of WOLF_LEGS)
    for (const joint of JOINTS)
      current.legs[id][joint] +=
        (target.legs[id][joint] - current.legs[id][joint]) * k;
}
