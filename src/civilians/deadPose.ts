import { Matrix4, Quaternion, Vector3 } from 'three';
import { z } from 'zod';
import data from '../data/civilians/rig/deadPoses.json';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { segments, type SegmentLine } from './rigPose';

/** Kończyna: biegun od osi tułowia w stronę stóp (°), azymut od przodu ku własnej stronie (°), 1 = leży na podłodze. */
const limb = z.tuple([
  z.number().finite().min(0).max(180),
  z.number().finite().min(-180).max(180),
  z.union([z.literal(0), z.literal(1)]),
]);
const LIMBS = [
  'armL',
  'foreL',
  'armR',
  'foreR',
  'thighL',
  'shinL',
  'thighR',
  'shinR',
] as const;
type LimbName = (typeof LIMBS)[number];
const deadPoseSchema = z.object({
  id: z.string().min(1),
  /** Obrót wokół osi tułowia: 0 = twarzą do góry, 180 = twarzą w dół, ±90 = na boku. */
  rollDeg: z.number().finite(),
  headTurnDeg: z.number().finite(),
  headNodDeg: z.number().finite(),
  headTiltDeg: z.number().finite(),
  limbs: z.object(
    Object.fromEntries(LIMBS.map((name) => [name, limb])) as Record<
      LimbName,
      typeof limb
    >,
  ),
});
export type DeadPose = z.infer<typeof deadPoseSchema>;
export const deadPoses: readonly DeadPose[] = z
  .object({ poses: z.array(deadPoseSchema).min(1) })
  .parse(data).poses;

export interface DeadPoseChoice {
  variant: number;
  mirror: boolean;
  /** Kierunek tułowia względem yaw: 0 = głowa w stronę przodu modelu, π = w przeciwną. */
  heading: number;
}

/** Deterministyczny wybór wariantu i kierunku; jedyne źródło losowości to przekazany Rng. */
export function chooseDeadPose(
  rng: Rng,
  t: Pick<Tuning['civilians'], 'deadPose'>,
): DeadPoseChoice {
  const jitter = (t.deadPose.headingJitterDeg * Math.PI) / 180;
  return {
    variant: rng.int(0, deadPoses.length - 1),
    mirror: rng.chance(0.5),
    heading: (rng.chance(0.5) ? Math.PI : 0) + rng.float(-jitter, jitter),
  };
}

export interface DeadFrame {
  position: Vec3;
  rotation: Vec3 & { w: number };
}
export interface DeadLaying {
  frames: DeadFrame[];
  /** Środek tułowia rzucony na podłogę, miejsce plamy. */
  center: Vec3;
}

type Radii = Pick<
  Tuning['civilians']['ragdoll'],
  | 'torsoRadiusM'
  | 'headRadiusM'
  | 'armRadiusM'
  | 'forearmRadiusM'
  | 'thighRadiusM'
  | 'shinRadiusM'
>;
const DEG = Math.PI / 180;
const UP = new Vector3(0, 1, 0);
const vec = (v: Vec3) => new Vector3(v.x, v.y, v.z);

/**
 * Układa szkielet jak po upadku: tułów płasko, głowa na bok, kończyny rozrzucone
 * niesymetrycznie. Miednica zostaje nad `feet`, całość dotyka podłogi `feet.y` bez
 * lewitowania i bez wbijania się. Zwraca klatki w formacie ragdolla (początek segmentu
 * i obrót względem pozy wyjściowej).
 */
export function layDead(
  lines: SegmentLine[],
  feet: Vec3,
  yaw: number,
  choice: DeadPoseChoice,
  radii: Radii,
  clearance: number,
): DeadLaying {
  const pose = deadPoses[choice.variant % deadPoses.length]!;
  const mirror = choice.mirror ? -1 : 1;
  const radius = (i: number) => radii[`${segments[i]!.type}RadiusM`];
  const start = lines.map((l) => vec(l.start));
  const end = lines.map((l) => vec(l.end));

  // Układ ciała stojącego: b1 wzdłuż tułowia ku głowie, b2 do przodu, b3 w bok.
  const b1 = end[0]!.clone().sub(start[0]!).normalize();
  const b2 = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  b2.addScaledVector(b1, -b2.dot(b1)).normalize();
  const b3 = new Vector3().crossVectors(b1, b2);
  const leftSign = Math.sign(start[2]!.clone().sub(start[4]!).dot(b3)) || 1;

  const heading = yaw + choice.heading;
  const dir = new Vector3(Math.sin(heading), 0, Math.cos(heading));
  const roll = pose.rollDeg * DEG * mirror;
  const normal = UP.clone()
    .multiplyScalar(Math.cos(roll))
    .addScaledVector(new Vector3().crossVectors(dir, UP), Math.sin(roll));
  const side = new Vector3().crossVectors(dir, normal);
  const standing = new Matrix4().makeBasis(b1, b2, b3);
  const lying = new Matrix4().makeBasis(dir, normal, side);
  const torsoRot = new Quaternion().setFromRotationMatrix(
    lying.multiply(standing.transpose()),
  );

  const hips = new Vector3(feet.x, 0, feet.z);
  const newStart = start.map(() => new Vector3());
  const newEnd = start.map(() => new Vector3());
  const rot = start.map(() => new Quaternion());
  const place = (i: number, from: Vector3, q: Quaternion, vector: Vector3) => {
    newStart[i]!.copy(from);
    newEnd[i]!.copy(from).add(vector);
    rot[i]!.copy(q);
  };

  // Tułów i głowa wyznaczają wysokość podłogi względem miednicy.
  const torsoVec = end[0]!.clone().sub(start[0]!).applyQuaternion(torsoRot);
  place(0, hips, torsoRot, torsoVec);
  const headFrom = hips
    .clone()
    .add(start[1]!.clone().sub(start[0]!).applyQuaternion(torsoRot));
  const axis = (v: Vector3) => v.clone().applyQuaternion(torsoRot);
  const headRot = new Quaternion()
    .setFromAxisAngle(axis(b1), pose.headTurnDeg * DEG * mirror)
    .multiply(
      new Quaternion().setFromAxisAngle(axis(b3), pose.headNodDeg * DEG),
    )
    .multiply(
      new Quaternion().setFromAxisAngle(
        axis(b2),
        pose.headTiltDeg * DEG * mirror,
      ),
    )
    .multiply(torsoRot);
  const headUp = b1.clone().applyQuaternion(headRot);
  place(1, headFrom, headRot, headUp.clone().multiplyScalar(radius(1)));
  // Środek kuli głowy to koniec odcinka; reszta to kapsuły między początkiem a końcem.
  const bottom = (i: number) =>
    (i === 1 ? newEnd[i]!.y : Math.min(newStart[i]!.y, newEnd[i]!.y)) -
    radius(i);
  const base = clearance - Math.min(bottom(0), bottom(1));
  for (const i of [0, 1]) {
    newStart[i]!.y += base;
    newEnd[i]!.y += base;
  }
  hips.y += base;

  // Kończyny: kierunek z danych, leżące opierają się o podłogę (feet.y = 0 w tej obróbce).
  const names: LimbName[] = [...LIMBS];
  const swap = (name: LimbName): LimbName =>
    choice.mirror
      ? ((name.endsWith('L')
          ? name.slice(0, -1) + 'R'
          : name.slice(0, -1) + 'L') as LimbName)
      : name;
  for (const [n, name] of names.entries()) {
    const i = [2, 3, 4, 5, 6, 7, 8, 9][n]!;
    const [theta, phi, rests] = pose.limbs[swap(name)];
    const left = name.endsWith('L');
    const sideSign = left ? leftSign : -leftSign;
    const t = theta * DEG,
      p = phi * DEG * sideSign;
    const wanted = new Vector3()
      .addScaledVector(b1, -Math.cos(t))
      .addScaledVector(b2, Math.sin(t) * Math.cos(p))
      .addScaledVector(b3, Math.sin(t) * Math.sin(p))
      .applyQuaternion(torsoRot);
    const parent = segments[i]!.parent;
    const from =
      parent === 0
        ? hips
            .clone()
            .add(start[i]!.clone().sub(start[0]!).applyQuaternion(torsoRot))
        : newEnd[parent]!.clone();
    const length = end[i]!.distanceTo(start[i]!);
    // Koniec kończyny nigdy nie schodzi pod podłogę; leżąca opiera się o nią końcem.
    const reach = Math.min(0.98, (radius(i) + clearance - from.y) / length);
    const y = rests ? Math.max(-0.98, reach) : Math.max(wanted.y, reach);
    const flat = Math.hypot(wanted.x, wanted.z);
    if (y !== wanted.y && flat > 1e-4) {
      const scale = Math.sqrt(1 - y * y) / flat;
      wanted.set(wanted.x * scale, y, wanted.z * scale);
    }
    const old = end[i]!.clone().sub(start[i]!).normalize();
    const carried = old.clone().applyQuaternion(torsoRot);
    const swing = new Quaternion().setFromUnitVectors(carried, wanted);
    place(i, from, swing.multiply(torsoRot), wanted.multiplyScalar(length));
  }

  let lowest = Infinity;
  for (let i = 0; i < start.length; i++) lowest = Math.min(lowest, bottom(i));
  const lift = Math.max(0, clearance - lowest);
  const frames = start.map((_, i) => ({
    position: {
      x: newStart[i]!.x,
      y: feet.y + newStart[i]!.y + lift,
      z: newStart[i]!.z,
    },
    rotation: {
      x: rot[i]!.x,
      y: rot[i]!.y,
      z: rot[i]!.z,
      w: rot[i]!.w,
    },
  }));
  const mid = newStart[0]!.clone().add(newEnd[0]!).multiplyScalar(0.5);
  return { frames, center: { x: mid.x, y: feet.y, z: mid.z } };
}
