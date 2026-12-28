import { Euler, Quaternion, Vector3 } from 'three';
import { bladeGrip } from './handPoses';

/** Poza ostrza w układzie kamery: rękojeść i obrót przedmiotu (klinga w -Z). */
export interface BladePose {
  pos: Vector3;
  rot: Quaternion;
}

type Triple = [number, number, number];

const Z = new Vector3(0, 0, 1);
/** Skąd przychodzi przedramię prawej ręki: okolice łokcia w układzie kamery. */
const ELBOW = new Vector3(0.42, -0.5, 0.06);
/** Kierunek przedramienia w układzie ostrza przy prostym nadgarstku (gniazdo `socket_blade`). */
const FOREARM = new Vector3(0, 0, 1).applyQuaternion(
  new Quaternion(-0.5, -0.5, 0.5, 0.5).invert(),
);

export function eulerPose(pos: Triple, rot: Triple): BladePose {
  return {
    pos: new Vector3(...pos),
    rot: new Quaternion().setFromEuler(new Euler(...rot, 'YXZ')),
  };
}

/**
 * Poza z położenia rękojeści i kierunku klingi. Obrót wokół klingi wynika z ręki: dłoń staje tak,
 * żeby przedramię szło od łokcia, a nadgarstek zginał się jak najmniej.
 */
export function aimPose(pos: Triple, dir: Triple): BladePose {
  const at = new Vector3(...pos);
  const rot = new Quaternion().setFromUnitVectors(
    new Vector3(0, 0, -1),
    new Vector3(...dir).normalize(),
  );
  const arm = ELBOW.clone().sub(at).normalize();
  arm.applyQuaternion(rot.clone().invert());
  const roll = Math.atan2(arm.y, arm.x) - Math.atan2(FOREARM.y, FOREARM.x);
  rot.multiply(new Quaternion().setFromAxisAngle(Z, roll));
  return { pos: at, rot };
}

export function mixPose(a: BladePose, b: BladePose, t: number): BladePose {
  return {
    pos: a.pos.clone().lerp(b.pos, t),
    rot: a.rot.clone().slerp(b.rot, t),
  };
}

export function mirrorPose(p: BladePose): BladePose {
  return {
    pos: new Vector3(-p.pos.x, p.pos.y, p.pos.z),
    rot: new Quaternion(p.rot.x, -p.rot.y, -p.rot.z, p.rot.w),
  };
}

/** Cięcie: zamach, środek łuku i koniec. Środek prowadzi klingę przed graczem, nie po cięciwie. */
export interface Swing {
  start: BladePose;
  middle: BladePose;
  end: BladePose;
}

function swing(
  start: [Triple, Triple],
  middle: [Triple, Triple],
  end: [Triple, Triple],
): Swing {
  return {
    start: aimPose(...start),
    middle: aimPose(...middle),
    end: aimPose(...end),
  };
}

export function mirrorSwing(s: Swing): Swing {
  return {
    start: mirrorPose(s.start),
    middle: mirrorPose(s.middle),
    end: mirrorPose(s.end),
  };
}

/** Łuk przez trzy pozy: położenie po krzywej, obrót przez środek. */
export function swingAt(s: Swing, t: number): BladePose {
  const u = 1 - t;
  const pos = new Vector3()
    .addScaledVector(s.start.pos, u * (u - t))
    .addScaledVector(s.middle.pos, 4 * u * t)
    .addScaledVector(s.end.pos, t * (t - u));
  const rot =
    t < 0.5
      ? s.start.rot.clone().slerp(s.middle.rot, t * 2)
      : s.middle.rot.clone().slerp(s.end.rot, t * 2 - 1);
  return { pos, rot };
}

/** Rozpęd po cięciu: klinga idzie jeszcze kawałek dalej w tę samą stronę, zanim wróci. */
export function followThrough(s: Swing, amount: number): BladePose {
  const past = s.middle.rot.clone().invert().premultiply(s.end.rot);
  const turn = new Quaternion().slerp(past, amount);
  return {
    pos: s.end.pos.clone().lerp(s.middle.pos, -amount),
    rot: s.end.rot.clone().premultiply(turn),
  };
}

export const POSE_IDLE = eulerPose(
  bladeGrip.idlePosition,
  bladeGrip.idleRotation,
);
export const TWO_HAND_IDLE = eulerPose(
  bladeGrip.twoHandPosition,
  bladeGrip.twoHandRotation,
);
/** Garda: ostrze ukośnie przez kadr (rękojeść z prawego dołu, czubek w lewym górnym), środek wolny. */
export const POSE_BLOCK = eulerPose([0.17, -0.22, -0.4], [0.5, 0.89, 1.0]);
export const TWO_HAND_DASH = eulerPose(...bladeGrip.twoHandDash);
export const TWO_HAND_BROKEN = eulerPose(...bladeGrip.twoHandBroken);
export const TWO_HAND_BLOCK = eulerPose(
  bladeGrip.twoHandBlockPosition,
  bladeGrip.twoHandBlockRotation,
);
/** Lewa dłoń bliźniaczych ostrzy: niżej, między bronią palną a środkiem ekranu. */
export const OFF_IDLE = mirrorPose(POSE_IDLE);
OFF_IDLE.pos.y -= bladeGrip.offhandDropM;
/**
 * Poza obrotu 360°; sam obrót to kąt wokół pionowej osi kamery. Przechył w prawo:
 * przedramię wchodzi z prawej krawędzi, nie przecina środka ekranu.
 */
export const SPIN_POSE = eulerPose([0.3, -0.24, -0.48], [0.05, 0, 1.2]);
/** Dash-cięcie: klinga wystawiona w bok, tnie samym pędem. */
export const DASH_POSE = aimPose([0.3, -0.2, -0.5], [0.72, 0.2, -0.66]);
/** Rozbita garda: ostrze odrzucone w dół i na bok. */
export const BROKEN_POSE = aimPose([0.34, -0.3, -0.42], [0.66, 0.3, -0.69]);
/** Dłoń zaraz po rzucie, wyciągnięta za ostrzem. */
export const THROW_POSE = aimPose([0.12, -0.17, -0.66], [-0.1, 0.55, -0.82]);

// Przy oburęcznym prowadzeniu klingi skręt całego chwytu wynika z obu ramion.
export const TWO_HAND_SWINGS: Record<string, Swing> = Object.fromEntries(
  Object.entries(bladeGrip.twoHandSwings).map(
    ([name, [start, middle, end]]) => [
      name,
      {
        start: eulerPose(...start),
        middle: eulerPose(...middle),
        end: eulerPose(...end),
      },
    ],
  ),
);
export const SWINGS: Record<string, Swing> = {
  1: swing(
    [
      [0.36, -0.12, -0.44],
      [0.5, 0.86, 0.02],
    ],
    [
      [0.12, -0.17, -0.58],
      [0.06, 0.3, -0.95],
    ],
    [
      [-0.22, -0.27, -0.5],
      [-0.84, 0.06, -0.54],
    ],
  ),
  2: swing(
    [
      [-0.22, -0.26, -0.44],
      [-0.86, 0.32, -0.4],
    ],
    [
      [0.04, -0.17, -0.58],
      [-0.02, 0.34, -0.94],
    ],
    [
      [0.36, -0.2, -0.48],
      [0.78, 0.34, -0.52],
    ],
  ),
  3: swing(
    [
      [0.24, 0.04, -0.38],
      [0.14, 0.92, 0.36],
    ],
    [
      [0.13, -0.08, -0.56],
      [0, 0.5, -0.86],
    ],
    [
      [0.05, -0.32, -0.54],
      [-0.16, -0.06, -0.98],
    ],
  ),
  heavy: swing(
    [
      [0.34, 0.03, -0.36],
      [0.4, 0.86, 0.32],
    ],
    [
      [0.14, -0.06, -0.6],
      [0.02, 0.42, -0.9],
    ],
    [
      [-0.1, -0.33, -0.52],
      [-0.56, -0.08, -0.82],
    ],
  ),
  execution: swing(
    [
      [0.42, -0.02, -0.4],
      [0.7, 0.7, -0.1],
    ],
    [
      [0.12, -0.12, -0.62],
      [0.04, 0.22, -0.97],
    ],
    [
      [-0.2, -0.3, -0.53],
      [-0.74, -0.04, -0.67],
    ],
  ),
  // Kontra: pchnięcie prosto w sparowanego przeciwnika.
  riposte: swing(
    [
      [0.3, -0.25, -0.22],
      [-0.12, 0.16, -0.98],
    ],
    [
      [0.17, -0.21, -0.5],
      [-0.1, 0.13, -0.98],
    ],
    [
      [0.08, -0.18, -0.74],
      [-0.05, 0.1, -0.99],
    ],
  ),
};
