import data from '../data/civilians/rig/poses.json';
import type { Vec3 } from '../core/math';

export type CivilianClip = keyof typeof data.clips;
export interface Motion {
  clip: CivilianClip;
  time: number;
  outgoing?: { clip: CivilianClip; time: number };
}

/** Przejście do leżenia i z leżenia trwa dłużej niż zwykła zmiana klipu. */
export const motionFade = (
  motion: Motion,
  t: { animFadeS: number; proneFadeS: number },
): number =>
  motion.clip === 'Prone_Loop' || motion.outgoing?.clip === 'Prone_Loop'
    ? t.proneFadeS
    : t.animFadeS;

export function advanceMotion(
  motion: Motion,
  clip: CivilianClip,
  dt: number,
  fade: number,
): void {
  if (motion.clip !== clip) {
    motion.outgoing = { clip: motion.clip, time: motion.time };
    motion.clip = clip;
    motion.time = 0;
  }
  motion.time += dt;
  if (motion.outgoing) {
    motion.outgoing.time += dt;
    if (motion.time >= fade) delete motion.outgoing;
  }
}

export function incomingWeight(
  motion: Motion,
  fade: number,
  offset = 0,
): number {
  return motion.outgoing && fade > 0
    ? Math.max(0, Math.min(1, (motion.time + offset) / fade))
    : 1;
}

// Kolejność rodzic przed dzieckiem służy również do ustawiania kości w widoku.
export const segments = [
  { bone: 'hips', end: 'head', type: 'torso', parent: -1 },
  { bone: 'head', end: 'head', type: 'head', parent: 0 },
  { bone: 'upper_armL', end: 'forearmL', type: 'arm', parent: 0 },
  { bone: 'forearmL', end: 'handL', type: 'forearm', parent: 2 },
  { bone: 'upper_armR', end: 'forearmR', type: 'arm', parent: 0 },
  { bone: 'forearmR', end: 'handR', type: 'forearm', parent: 4 },
  { bone: 'thighL', end: 'shinL', type: 'thigh', parent: 0 },
  { bone: 'shinL', end: 'footL', type: 'shin', parent: 6 },
  { bone: 'thighR', end: 'shinR', type: 'thigh', parent: 0 },
  { bone: 'shinR', end: 'footR', type: 'shin', parent: 8 },
] as const;

export interface SegmentLine {
  start: Vec3;
  end: Vec3;
}

function sample(clip: CivilianClip, time: number) {
  const { frames, duration } = data.clips[clip];
  const phase = ((time % duration) / duration) * frames.length;
  const index = Math.floor(phase);
  const a = frames[index]!,
    b = frames[(index + 1) % frames.length]!;
  return a.map((n, i) => n + (b[i]! - n) * (phase - index));
}

export function sampleRig(
  motion: Motion,
  fade: number,
  feet: Vec3,
  yaw: number,
): SegmentLine[] {
  const frame = sample(motion.clip, motion.time);
  if (motion.outgoing) {
    const from = sample(motion.outgoing.clip, motion.outgoing.time);
    const weight = incomingWeight(motion, fade);
    for (let i = 0; i < frame.length; i++)
      frame[i] = from[i]! + (frame[i]! - from[i]!) * weight;
  }
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const joint = (name: string) => {
    const i = data.bones.indexOf(name) * 3;
    const x = frame[i]! / 1000,
      y = frame[i + 1]! / 1000,
      z = frame[i + 2]! / 1000;
    return {
      x: feet.x + cos * x + sin * z,
      y: feet.y + y,
      z: feet.z - sin * x + cos * z,
    };
  };
  return segments.map(({ bone, end }) => ({
    start: joint(bone),
    end: joint(end),
  }));
}
