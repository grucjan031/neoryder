import {
  AnimationMixer,
  DataTexture,
  FloatType,
  LoopRepeat,
  Matrix4,
  NearestFilter,
  Object3D,
  Quaternion,
  RGBAFormat,
  SkinnedMesh,
  Vector3,
} from 'three';
import type { AnimationClip, Skeleton } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Tuning } from '../core/tuning';
import { CROWD_CLIPS } from '../world/hubCrowd';
import type { CrowdClip } from '../world/hubCrowd';
import { findArms, solveArm } from './hubArms';
import type { Arm } from './hubArms';
import { HubRifle, hubRifleMaterials } from './hubRifle';
import type { HubRifleModel } from './hubRifle';

/** Kości dopisane za szkieletem: przedmiot trzymany w rękach, broń i podłoże pod postacią. */
export const CROWD_BONES = ['load', 'gun', 'ground'] as const;
export type CrowdBone = (typeof CROWD_BONES)[number];

/** Układ postaci: stopy w zerze, przód +Z, lewa ręka +X (metry). */
interface Rig {
  root: Object3D;
  arms: [Arm, Arm];
  chest: Object3D;
  /** Macierz kości `load` tej klatki. */
  load: Matrix4;
  chestRest: Vector3;
}
type Pose = (rig: Rig, turn: number) => void;
interface Recipe {
  /** Klip bazowy albo dwa grane po kolei. */
  base: string | readonly [string, string];
  /** Ile razy powtórzyć klip bazowy w jednej pętli (rytm rąk wolniejszy niż oddech). */
  repeat?: number;
  /** Zatrzymanie w ostatniej klatce (s). */
  holdS?: number;
  seated?: boolean;
  lying?: boolean;
  /** Chwyt broni: posterunek, marsz albo złożenie się do strzału. */
  rifle?: 'post' | 'march' | 'aim';
  pose?: Pose;
}

const TAU = Math.PI * 2;
/** Biodra siedzącego są za stopami (`Sitting_*` z `npc_anims.glb`). */
const SEAT = new Vector3(-0.002812, 0, 0.333626);
/** Środek leżącego w połowie wzrostu, plecy na materacu. */
const LIE = { half: 0.89, back: 0.11 };
const AIM = { grip: [-0.13, 1.36, 0.2], aim: [0.05, -0.02, 1] } as const;

const wrist = new Vector3();
const finger = new Vector3();
const pole = new Vector3();
const spot = new Vector3();
const spin = new Quaternion();
const one = new Vector3(1, 1, 1);
const forwardAxis = new Vector3(0, 0, 1);
const direction = new Vector3();

type Triple = readonly [number, number, number];
/** Ręka `side` (0 = lewa, 1 = prawa); współrzędna X liczona na zewnątrz ciała. */
function reach(
  { arms, root }: Rig,
  side: 0 | 1,
  to: Triple,
  fingers: Triple,
  elbow: Triple = [0.7, -0.8, -0.3],
): void {
  const s = side === 0 ? 1 : -1;
  root.localToWorld(wrist.set(s * to[0], to[1], to[2]));
  root.localToWorld(finger.set(s * fingers[0], fingers[1], fingers[2]));
  solveArm(
    arms[side],
    wrist,
    finger,
    pole
      .set(s * elbow[0], elbow[1], elbow[2])
      .normalize()
      .transformDirection(root.matrixWorld),
  );
}

/** Kołysanie klatki piersiowej względem pozy spoczynkowej: ładunek idzie za ciałem. */
function sway(rig: Rig): Vector3 {
  rig.root.worldToLocal(rig.chest.getWorldPosition(spot));
  return spot.sub(rig.chestRest);
}

const carry: Pose = (rig) => {
  const { x, y } = sway(rig);
  const h = 0.98 + y;
  rig.load.makeTranslation(x, h, 0.41);
  for (const side of [0, 1] as const) {
    const s = side === 0 ? x : -x;
    reach(rig, side, [0.24 + s, h - 0.1, 0.34], [0.17 + s, h - 0.12, 0.42]);
  }
};

const bear: Pose = (rig) => {
  const { y } = sway(rig);
  for (const side of [0, 1] as const)
    reach(
      rig,
      side,
      [0.285, 0.8 + y, 0.03],
      [0.28, 0.72 + y, 0.05],
      [0.5, 0, -1],
    );
};

const push: Pose = (rig) => {
  for (const side of [0, 1] as const)
    reach(rig, side, [0.24, 0.98, 0.44], [0.22, 0.96, 0.53]);
};

const atEase: Pose = (rig) => {
  const { y } = sway(rig);
  reach(rig, 0, [0.05, 0.98 + y, -0.2], [-0.03, 0.96 + y, -0.21], [1, 0, -0.4]);
  reach(rig, 1, [0.06, 1.0 + y, -0.23], [-0.02, 0.96 + y, -0.24], [1, 0, -0.4]);
};

/** Ręce skrzyżowane na piersi: prawa na wierzchu, lewa dłoń pod łokciem. */
const folded: Pose = (rig) => {
  const { y } = sway(rig);
  reach(
    rig,
    0,
    [-0.08, 1.2 + y, 0.25],
    [-0.16, 1.22 + y, 0.21],
    [1, -0.5, 0.1],
  );
  reach(
    rig,
    1,
    [-0.06, 1.27 + y, 0.29],
    [-0.14, 1.3 + y, 0.26],
    [1, -0.5, 0.1],
  );
};

/** Dłonie na biodrach, łokcie na boki. */
const hips: Pose = (rig) => {
  const { y } = sway(rig);
  for (const side of [0, 1] as const)
    reach(
      rig,
      side,
      [0.2, 1.03 + y, 0.05],
      [0.13, 1.0 + y, 0.11],
      [1, 0, -0.35],
    );
};

const type: Pose = (rig, turn) => {
  for (const side of [0, 1] as const) {
    const beat = turn * TAU * 7 + side * 2.1;
    const drift = Math.sin(turn * TAU + side * 1.3) * 0.03;
    const press = Math.max(0, Math.sin(beat)) * 0.012;
    reach(
      rig,
      side,
      [0.13 + drift, 0.9, 0.17],
      [0.12 + drift, 0.875 - press, 0.27],
    );
  }
};

const eat: Pose = (rig, turn) => {
  // Miska w lewej dłoni, prawa nosi łyżkę między miską a ustami.
  rig.load.makeTranslation(0.05, 1.02, 0.05);
  reach(rig, 0, [0.14, 0.99, 0.0], [0.05, 0.98, 0.05]);
  const up = Math.max(0, Math.sin(turn * TAU * 2)) ** 0.7;
  reach(
    rig,
    1,
    [0.1 + up * 0.02, 1.09 + up * 0.13, 0.03 - up * 0.06],
    [0.01, 1.07 + up * 0.17, 0.06 - up * 0.08],
  );
};

const phone: Pose = (rig) => {
  const { y } = sway(rig);
  reach(
    rig,
    1,
    [0.145, 1.55 + y, 0.09],
    [0.105, 1.63 + y, 0.07],
    [0.8, -0.7, 0.2],
  );
};

const read: Pose = (rig, turn) => {
  const { y } = sway(rig);
  rig.load.makeRotationX(0.65).setPosition(0.02, 1.14 + y, 0.33);
  reach(rig, 0, [0.15, 1.1 + y, 0.25], [0.08, 1.11 + y, 0.32]);
  // Prawa ręka co chwilę coś odhacza.
  const tick = Math.max(0, Math.sin(turn * TAU * 3)) * 0.02;
  reach(rig, 1, [0.13, 1.17 + y + tick, 0.27], [0.05, 1.19 + y + tick, 0.33]);
};

const work: Pose = (rig, turn) => {
  // Obie dłonie nad blatem: jedna trzyma, druga pracuje.
  const a = Math.sin(turn * TAU * 4);
  const b = Math.cos(turn * TAU * 4);
  reach(rig, 0, [0.2, 1.06, 0.36], [0.13, 1.03, 0.43]);
  reach(
    rig,
    1,
    [0.12 + a * 0.05, 1.09 + b * 0.02, 0.36 + b * 0.05],
    [0.04 + a * 0.05, 1.05 + b * 0.02, 0.42 + b * 0.05],
  );
};

const blade: Pose = (rig, turn) => {
  // Zamach znad głowy, cięcie, powrót; dalej chwila w gardzie.
  const swing =
    turn < 0.35 ? turn / 0.35 : turn < 0.48 ? 1 - (turn - 0.35) / 0.13 : 0;
  const k = swing * swing * (3 - 2 * swing);
  const h = 1.12 + k * 0.5;
  const z = 0.42 - k * 0.3;
  for (const side of [0, 1] as const)
    reach(
      rig,
      side,
      [side ? -0.02 : 0.06, h - (side ? 0 : 0.09), z],
      [side ? -0.08 : -0.02, h + 0.02 - (side ? 0 : 0.09), z + 0.06],
      [1, -0.3, 0],
    );
  direction.set(0, 0.62 + k * 0.4, 0.78 - k * 1.3).normalize();
  spin.setFromUnitVectors(forwardAxis, direction);
  rig.load.compose(wrist.set(0.02, h - 0.02, z + 0.04), spin, one);
};

const cheer: Pose = (rig, turn) => {
  const up = Math.abs(Math.sin(turn * TAU * 2));
  reach(
    rig,
    1,
    [0.3, 1.72 + up * 0.16, 0.1],
    [0.29, 1.8 + up * 0.17, 0.11],
    [1, -0.2, 0],
  );
};

const RECIPES: Readonly<Record<CrowdClip, Recipe>> = {
  idle: { base: 'Idle_Loop' },
  talk: { base: 'Idle_Talking_Loop' },
  atEase: { base: 'Idle_Loop', pose: atEase },
  folded: { base: 'Idle_Loop', pose: folded },
  hips: { base: 'Idle_Loop', pose: hips },
  work: { base: 'Idle_Loop', repeat: 2, pose: work },
  pick: { base: 'PickUp_Table', holdS: 1.1 },
  kneel: { base: 'Fixing_Kneeling' },
  crouch: { base: 'Crouch_Idle_Loop' },
  sit: { base: 'Sitting_Idle_Loop', seated: true },
  sitTalk: { base: 'Sitting_Talking_Loop', seated: true },
  eat: { base: 'Sitting_Idle_Loop', repeat: 3, seated: true, pose: eat },
  type: { base: 'Sitting_Idle_Loop', repeat: 2, seated: true, pose: type },
  phone: { base: 'Idle_Loop', pose: phone },
  read: { base: 'Idle_Loop', repeat: 2, pose: read },
  lie: { base: 'Idle_Loop', lying: true },
  jab: { base: ['Punch_Jab', 'Punch_Cross'], holdS: 0.35 },
  blade: { base: 'Sword_Idle', pose: blade },
  cheer: { base: 'Idle_Loop', pose: cheer },
  aim: { base: 'Idle_Loop', rifle: 'aim' },
  guard: { base: 'Idle_Loop', rifle: 'post' },
  hold: { base: 'Idle_Loop', pose: carry },
  walk: { base: 'Walk_Loop' },
  jog: { base: 'Jog_Fwd_Loop' },
  march: { base: 'Walk_Loop', rifle: 'march' },
  carry: { base: 'Walk_Loop', pose: carry },
  bear: { base: 'Walk_Loop', pose: bear },
  push: { base: 'Walk_Loop', pose: push },
  dance: { base: 'Dance_Loop' },
};

export interface CrowdTrack {
  /** Pierwszy wiersz klipu w teksturze i liczba klatek pętli. */
  row: number;
  frames: number;
  durationS: number;
  /** Prędkość marszu wynikająca z kroku (m/s); 0 = klip w miejscu. */
  strideMs: number;
}

export interface CrowdBake {
  /** Po trzy teksele na kość (wiersze macierzy 3×4), po wierszu na klatkę. */
  texture: DataTexture;
  tracks: Readonly<Record<CrowdClip, CrowdTrack>>;
  bones: readonly string[];
}

const MOVING: ReadonlySet<CrowdClip> = new Set([
  'walk',
  'jog',
  'march',
  'carry',
  'bear',
  'push',
]);

/** Prędkość, przy której stopa podporowa stoi w miejscu: jej ruch wstecz względem ciała. */
function strideSpeed(
  feet: readonly (readonly [number, number])[][],
  frameS: number,
): number {
  let distance = 0;
  let time = 0;
  const count = feet[0]!.length;
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    const planted = feet[0]![i]![0] <= feet[1]![i]![0] ? 0 : 1;
    const step = feet[planted]![i]![1] - feet[planted]![next]![1];
    if (step <= 0) continue;
    distance += step;
    time += frameS;
  }
  return time > 0 ? distance / time : 0;
}

/**
 * Wypala pozy tłumu do tekstury macierzy kości. Szkielet jest wspólny dla wszystkich sylwetek, więc jedna
 * tekstura wystarcza dla całego tłumu, a karta graficzna skóruje każdą instancję osobno.
 */
export function bakeCrowd(
  template: Object3D,
  clips: readonly AnimationClip[],
  rifle: HubRifleModel | null,
  tuning: Tuning['hub'],
): CrowdBake | null {
  const body = clone(template);
  let skeleton: Skeleton | undefined;
  body.traverse((node) => {
    if (!skeleton && node instanceof SkinnedMesh) skeleton = node.skeleton;
  });
  const arms = findArms(body);
  const chest = body.getObjectByName('DEF-spine003');
  const feet = ['L', 'R'].map((s) => body.getObjectByName(`DEF-foot${s}`));
  if (!skeleton || !arms || !chest || !feet[0] || !feet[1]) return null;
  const { bones, boneInverses } = skeleton;
  const rest = bones.map((bone) => ({
    bone,
    position: bone.position.clone(),
    quaternion: bone.quaternion.clone(),
    scale: bone.scale.clone(),
  }));
  const legs = rest.filter(({ bone }) => /^DEF-(thigh|shin)/.test(bone.name));
  const root = new Object3D();
  root.add(body);
  root.updateMatrixWorld(true);
  const chestRest = new Vector3();
  const materials = hubRifleMaterials();
  const guns = rifle && {
    carry: HubRifle.attach(body, rifle, materials, tuning),
    aim: HubRifle.attach(body, rifle, materials, {
      ...tuning,
      rifleCarry: {
        ...tuning.rifleCarry,
        post: { grip: [...AIM.grip], aim: [...AIM.aim] },
      },
    }),
  };
  const gunMeshes = body.children
    .filter(({ name }) => name === 'hubRifleHolder')
    .map((holder) => holder.getObjectByName('hubRifle')!);
  const mixer = new AnimationMixer(body);
  const fps = tuning.crowdBakeFps;
  const width = (bones.length + CROWD_BONES.length) * 3;
  const rows: Float32Array[] = [];
  const tracks = {} as Record<CrowdClip, CrowdTrack>;
  const bone = new Matrix4();
  const gun = new Matrix4();
  const ground = new Matrix4();
  const rig: Rig = { root, arms, chest, load: new Matrix4(), chestRest };
  const pose = (clip: AnimationClip, time: number): void => {
    mixer.stopAllAction();
    for (const r of rest) {
      r.bone.position.copy(r.position);
      r.bone.quaternion.copy(r.quaternion);
      r.bone.scale.copy(r.scale);
    }
    const action = mixer.clipAction(clip).setLoop(LoopRepeat, Infinity);
    action.reset().play();
    action.time = Math.min(time, clip.duration - 1e-4);
    mixer.update(0);
  };
  const idle = clips.find(({ name }) => name === 'Idle_Loop');
  if (!idle) return null;
  pose(idle, 0);
  root.updateMatrixWorld(true);
  root.worldToLocal(chest.getWorldPosition(chestRest));

  for (const name of CROWD_CLIPS) {
    const recipe = RECIPES[name];
    const names = [recipe.base].flat();
    const parts = names.map((n) => clips.find((clip) => clip.name === n));
    if (parts.some((part) => !part)) return null;
    const sources = parts as AnimationClip[];
    const once = sources.reduce((sum, { duration }) => sum + duration, 0);
    const moveS = once * (recipe.repeat ?? 1);
    const durationS = moveS + (recipe.holdS ?? 0);
    const frames = Math.max(2, Math.round(durationS * fps));
    const steps: [number, number][][] = [[], []];
    const row = rows.length;
    for (let i = 0; i < frames; i++) {
      const time = (i / frames) * durationS;
      let local = time < moveS ? time % once : once;
      let source = sources[0]!;
      for (const part of sources) {
        source = part;
        if (local <= part.duration) break;
        if (part !== sources.at(-1)) local -= part.duration;
      }
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      if (recipe.lying) {
        root.rotation.x = -Math.PI / 2;
        root.position.set(0, LIE.back, LIE.half);
      } else if (recipe.seated) root.position.copy(SEAT);
      root.updateMatrixWorld(true);
      pose(source, local);
      if (recipe.lying)
        for (const { bone: leg, quaternion } of legs)
          leg.quaternion.copy(quaternion);
      root.updateMatrixWorld(true);
      rig.load.identity();
      gun.identity();
      recipe.pose?.(rig, time / durationS);
      if (recipe.rifle && guns) {
        const which = recipe.rifle === 'aim' ? 'aim' : 'carry';
        // Długi krok wygładzania: poza od razu dochodzi do celu.
        guns[which]?.pose(1e3, false, recipe.rifle === 'march');
        root.updateMatrixWorld(true);
        gun.copy(gunMeshes[which === 'aim' ? 1 : 0]!.matrixWorld);
      }
      const line = new Float32Array(width * 4);
      const put = (index: number, matrix: Matrix4): void => {
        const e = matrix.elements;
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 4; c++)
            line[(index * 3 + r) * 4 + c] = e[c * 4 + r]!;
      };
      bones.forEach((b, k) =>
        put(k, bone.multiplyMatrices(b.matrixWorld, boneInverses[k]!)),
      );
      // Ładunek liczony w układzie postaci; u siedzącego razem z siedziskiem.
      put(bones.length, bone.multiplyMatrices(root.matrixWorld, rig.load));
      put(bones.length + 1, gun);
      put(bones.length + 2, ground);
      rows.push(line);
      feet.forEach((foot, k) => {
        foot!.getWorldPosition(spot);
        steps[k]!.push([spot.y, spot.z]);
      });
    }
    tracks[name] = {
      row,
      frames,
      durationS,
      strideMs: MOVING.has(name) ? strideSpeed(steps, durationS / frames) : 0,
    };
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(body);
  guns?.carry?.dispose();
  guns?.aim?.dispose();
  for (const material of Object.values({ ...materials })) material.dispose();
  const data = new Float32Array(width * 4 * rows.length);
  rows.forEach((line, i) => data.set(line, i * width * 4));
  const texture = new DataTexture(
    data,
    width,
    rows.length,
    RGBAFormat,
    FloatType,
  );
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  texture.name = 'hub-crowd-bones';
  return {
    texture,
    tracks,
    bones: [...bones.map(({ name }) => name), ...CROWD_BONES],
  };
}
