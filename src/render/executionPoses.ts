import { tuning } from '../core/tuning';
import type { ExecutionStyle } from '../combat/melee/executionStyle';
import { eulerPose } from './bladePoses';
import type { BladePose } from './bladePoses';
import { bladeGrip } from './handPoses';
export const plungeGripOffsetM = 0.13;
/** Klatka wykończenia: kąty Euler 'YXZ', bo obrót kija liczy pełne koło, a nie najkrótszą drogę. */
export interface ExecutionPose {
  pos: [number, number, number];
  rot: [number, number, number];
}

export const POSE_IDLE: ExecutionPose = {
  pos: bladeGrip.idlePosition,
  rot: bladeGrip.idleRotation,
};
export const OFF_IDLE: ExecutionPose = {
  pos: [
    -POSE_IDLE.pos[0],
    POSE_IDLE.pos[1] - bladeGrip.offhandDropM,
    POSE_IDLE.pos[2],
  ],
  rot: [POSE_IDLE.rot[0], -POSE_IDLE.rot[1], -POSE_IDLE.rot[2]],
};

export interface ExecutionFrame {
  t: number;
  pose: ExecutionPose;
  off?: ExecutionPose;
  ease: 'smooth' | 'out' | 'linear';
}
type Point = [number, number, number];
/**
 * Dłoń w `hand`, klinga celuje w `at`. Przedramię jest sztywne (38 cm wzdłuż lokalnego -Y),
 * więc `roll` dobieramy tak, żeby koniec rękawa wychodził poza kadr, zwykle dołem.
 * Klinga nie musi sięgać celu w metrach: w widoku z oczu ma go przecinać na ekranie.
 */
function toward(hand: Point, at: Point, roll: number): ExecutionPose {
  const x = at[0] - hand[0],
    y = at[1] - hand[1],
    z = at[2] - hand[2];
  return {
    pos: hand,
    rot: [Math.asin(y / Math.hypot(x, y, z)), Math.atan2(-x, -z), roll],
  };
}
const mirror = ({ pos, rot }: ExecutionPose): ExecutionPose => ({
  pos: [-pos[0], pos[1], pos[2]],
  rot: [rot[0], -rot[1], -rot[2]],
});
function frames(
  style: ExecutionStyle,
  start: ExecutionPose,
  hit: ExecutionPose,
  last: ExecutionPose,
  exit: ExecutionPose,
  off?: ExecutionPose[],
): ExecutionFrame[] {
  const timing = tuning.melee.executeStyles[style];
  const hitT = timing.contactS / timing.durationS;
  const releaseT = (timing.contactS + timing.holdS) / timing.durationS;
  return [
    { t: 0, pose: start, off: off?.[0], ease: 'smooth' },
    { t: hitT, pose: hit, off: off?.[1], ease: 'out' },
    { t: releaseT, pose: last, off: off?.[2], ease: 'smooth' },
    { t: (1 + releaseT) / 2, pose: exit, off: off?.[3], ease: 'out' },
    { t: 1, pose: POSE_IDLE, off: OFF_IDLE, ease: 'smooth' },
  ];
}
const scissors = [
  toward([0.5, -0.16, -0.38], [1.2, 0.3, -1.2], 1),
  toward([0.36, -0.24, -0.5], [-0.2, 0.1, -1.3], -0.4),
  toward([0.33, -0.24, -0.5], [-0.26, 0.1, -1.25], -0.5),
  toward([0.46, -0.28, -0.42], [1.1, 0, -1.25], 1),
] as const;
const whirl = toward([0.1, -0.31, -0.56], [0, 0, -1.8], 0);
export const executionPoses: Record<ExecutionStyle, ExecutionFrame[]> = {
  pierce: frames(
    'pierce',
    toward([0.36, -0.34, -0.36], [0, -0.05, -2], 0.7),
    toward([0.15, -0.35, -0.57], [0, 0.08, -1.8], 0.25),
    toward([0.14, -0.37, -0.6], [0, 0.08, -1.8], -0.2),
    toward([0.32, -0.36, -0.4], [0.05, -0.1, -2], 0.7),
  ),
  cleave: frames(
    'cleave',
    toward([0.42, -0.16, -0.38], [0.7, 1.2, -1.1], 1.5),
    toward([0.3, -0.27, -0.5], [-0.12, 0.05, -1.6], -0.3),
    toward([0.24, -0.3, -0.5], [-0.2, -0.02, -1.6], -0.4),
    toward([-0.22, -0.4, -0.46], [-0.95, -0.75, -1.4], -0.6),
  ),
  behead: frames(
    'behead',
    toward([0.5, -0.16, -0.38], [1.4, 0.35, -1.1], 1),
    toward([0.38, -0.24, -0.47], [-0.14, 0.2, -1.7], -0.3),
    toward([0.33, -0.24, -0.47], [-0.2, 0.2, -1.7], -0.4),
    toward([-0.3, -0.24, -0.46], [-1.5, 0.05, -1], -0.8),
  ),
  // Chwyt po prawej, klinga skosem na środek: ręce nie zasłaniają leżącego.
  plunge: frames(
    'plunge',
    toward([0.36, -0.04, -0.42], [0, -0.8, -1.15], 0.3),
    toward([0.34, -0.2, -0.56], [-0.06, -0.72, -1.45], 0.4),
    toward([0.33, -0.23, -0.57], [-0.07, -0.74, -1.46], 0.4),
    toward([0.36, -0.12, -0.44], [0.02, -0.8, -1.2], 0.4),
  ),
  rip: frames(
    'rip',
    toward([0.24, -0.48, -0.42], [0.1, -1.3, -1.15], 0.4),
    toward([0.15, -0.38, -0.55], [0, 0.03, -1.6], -0.1),
    toward([0.15, -0.37, -0.53], [0, 0.08, -1.6], -0.1),
    toward([0.27, -0.28, -0.4], [0.51, 0.56, -0.89], 1.2),
  ),
  scissors: frames('scissors', ...scissors, scissors.map(mirror)),
  // Kij obraca się poziomo w dłoni: najpierw tnie przednia klinga, po pół obrotu tylna.
  whirl: frames(
    'whirl',
    toward([0.12, -0.3, -0.56], [1, -0.1, -1], 0.4),
    whirl,
    {
      pos: whirl.pos,
      rot: [-whirl.rot[0], whirl.rot[1] + Math.PI, 0],
    },
    { pos: [0.12, -0.3, -0.54], rot: [0, 4.7, 0.2] },
  ),
};
// Węzły kontaktu i puszczenia są przeliczane po zmianie czasów w panelu.
export function sampleExecution(
  out: ExecutionPose,
  style: ExecutionStyle,
  time: number,
  contactS: number,
  endS: number,
  durationS: number,
  off = false,
) {
  const frames = executionPoses[style];
  const hitT = frames[1]!.t,
    releaseT = frames[2]!.t;
  const t =
    time < contactS
      ? (hitT * time) / contactS
      : time < endS
        ? hitT + ((releaseT - hitT) * (time - contactS)) / (endS - contactS)
        : releaseT +
          (1 - releaseT) * Math.min(1, (time - endS) / (durationS - endS));
  let i = 1;
  while (i < frames.length - 1 && frames[i]!.t < t) i++;
  const a = frames[i - 1]!,
    b = frames[i]!;
  const from = off ? (a.off ?? OFF_IDLE) : a.pose,
    to = off ? (b.off ?? OFF_IDLE) : b.pose;
  const u = (t - a.t) / (b.t - a.t),
    k =
      b.ease === 'out'
        ? u * (2 - u)
        : b.ease === 'smooth'
          ? u * u * (3 - 2 * u)
          : u;
  for (let j = 0; j < 3; j++) {
    out.pos[j] = from.pos[j]! + (to.pos[j]! - from.pos[j]!) * k;
    const delta = to.rot[j]! - from.rot[j]!;
    out.rot[j] =
      from.rot[j]! +
      (style === 'whirl' && i === frames.length - 1 && j === 1
        ? delta + 2 * Math.PI
        : delta) *
        k;
  }
  return out;
}

/** Poza wykończenia w układzie wspólnym z resztą ruchów ostrza. */
export function executionPose(
  style: ExecutionStyle,
  time: number,
  contactS: number,
  endS: number,
  durationS: number,
  off = false,
): BladePose {
  const pose: ExecutionPose = { pos: [0, 0, 0], rot: [0, 0, 0] };
  sampleExecution(pose, style, time, contactS, endS, durationS, off);
  return eulerPose(pose.pos, pose.rot);
}
