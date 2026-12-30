import {
  AnimationClip,
  AnimationMixer,
  Euler,
  MathUtils,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import type { NpcActivity } from '../world/hubNpcActivities';
import { findArms, solveArm } from './hubArms';

function orient(bone: Object3D, pitch: number, yaw: number): void {
  const parent = bone.parent!.getWorldQuaternion(new Quaternion());
  const turn = new Quaternion().setFromEuler(
    new Euler(MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0, 'YXZ'),
  );
  bone.quaternion
    .premultiply(parent)
    .premultiply(turn)
    .premultiply(parent.invert());
}

/** Jednorazowy wypiek na własnej kopii mieszkańca, przed dodaniem obrotu i skali świata.
 * Pierwsza klatka staje się pozą spoczynkową kopii. Mikser rozmowy przenika z niej i do niej. */
export function bakeNpcActivity(
  body: Object3D,
  base: AnimationClip,
  activity: NpcActivity,
): AnimationClip | undefined {
  const arms = findArms(body);
  const spine = body.getObjectByName('DEF-spine001');
  const neck = body.getObjectByName('DEF-neck');
  const head = body.getObjectByName('DEF-head');
  const hips = body.getObjectByName('DEF-hips');
  if (!arms || !spine || !neck || !head || !hips) return;
  const mixer = new AnimationMixer(body);
  mixer.clipAction(base).play();
  mixer.update(0);
  const bones = [
    spine,
    neck,
    head,
    ...arms.flatMap(({ upper, fore, hand }) => [upper, fore, hand]),
  ];
  const rest = bones.map((bone) => bone.quaternion.clone());
  const hip = hips.getWorldPosition(new Vector3());
  hip.y = 0;
  const poses = activity.keys.map(
    ([, [lean, twist, down, yaw], left, right]) => {
      bones.forEach((bone, i) => bone.quaternion.copy(rest[i]!));
      orient(spine, lean, twist);
      orient(neck, down, yaw);
      for (const [i, arm] of arms.entries()) {
        const target = i === 0 ? left : right;
        if (!target) continue;
        const [x, y, z, dx, dy, dz] = target;
        const wrist = new Vector3(x, y, z).multiplyScalar(0.01).add(hip);
        const finger = new Vector3(dx, dy, dz)
          .setLength(arm.finger.position.length())
          .add(wrist);
        solveArm(arm, wrist, finger, new Vector3(i === 0 ? 1 : -1, -1, -1));
      }
      return bones.map((bone) => bone.quaternion.clone());
    },
  );
  bones.forEach((bone, i) => bone.quaternion.copy(rest[i]!));

  // Poza neutralna utrzymuje nogi i palce. Ostatni odcinek domyka się dokładnie na pierwszym kluczu.
  const tracks = bones.map((bone, index) => {
    const times = [0];
    const values = poses[0]![index]!.toArray();
    const q = new Quaternion();
    for (let k = 0; k < poses.length; k++) {
      const start = activity.keys[k]![0];
      const end = activity.keys[k + 1]?.[0] ?? activity.durationS;
      const a = poses[k]![index]!,
        b = poses[(k + 1) % poses.length]![index]!;
      // Liniowa interpolacja kwaternionów w Three, zagęszczona na łagodnym starcie i hamowaniu.
      for (let i = 1; i <= 8; i++) {
        const u = i / 8;
        times.push(MathUtils.lerp(start, end, u));
        values.push(
          ...q.slerpQuaternions(a, b, MathUtils.smoothstep(u, 0, 1)).toArray(),
        );
      }
    }
    return new QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, values);
  });
  return new AnimationClip(activity.id, activity.durationS, tracks);
}
