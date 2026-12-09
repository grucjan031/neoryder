import { stunDuration } from './enemyKnockdown';
import { z } from 'zod';
import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';
import {
  gaitClipTime,
  gaitWeights,
  usesGait,
  rifleman,
  selectEnemyAnimation,
} from './enemyAnimation';
import type { EnemySnapshot } from './types';

export const hitZones = [
  'head',
  'chest',
  'pelvis',
  'armL',
  'armR',
  'legL',
  'legR',
] as const;
export type HitZone = (typeof hitZones)[number];
const schema = z.object({
  hz: z.literal(30),
  zones: z.tuple([
    z.literal('head'),
    z.literal('chest'),
    z.literal('pelvis'),
    z.literal('armL'),
    z.literal('armR'),
    z.literal('legL'),
    z.literal('legR'),
  ]),
  clips: z.record(
    z.string(),
    z.object({
      duration: z.number().positive(),
      frames: z.array(z.array(z.number().finite()).length(42)).min(1),
    }),
  ),
});
const sources = import.meta.glob<string>('../data/hitboxes/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const rigs = new Map<string, z.infer<typeof schema>>();
export function sampleHitboxPose(
  def: EnemyDefinition,
  state: EnemySnapshot,
): number[] | undefined {
  const name = def.model ?? (rifleman(def) ? 'enemy_gunner' : 'enemy_trooper');
  let rig = rigs.get(name);
  if (!rig) {
    const source = sources['../data/hitboxes/' + name + '.json'];
    if (!source) return;
    rig = schema.parse(JSON.parse(source));
    rigs.set(name, rig);
  }
  const names = [
    rifleman(def) ? 'Pistol_Idle_Loop' : 'Idle_Loop',
    'Walk_Loop',
    'Jog_Fwd_Loop',
  ];
  if (usesGait(state) && names.every((name) => rig.clips[name])) {
    const weights = gaitWeights(
      state.speed,
      def.chimera?.sprintSpeed ?? def.moveSpeed,
      def.animation?.jogFromSpeedFrac ?? 0.5,
    );
    const frame = new Array<number>(42).fill(0);
    for (const [index, name] of names.entries()) {
      if (!weights[index]) continue;
      const clip = rig.clips[name]!;
      const t =
        gaitClipTime(
          def,
          name,
          clip.duration,
          state.distance,
          state.stateTimeS,
        ) * rig.hz;
      const a = clip.frames[Math.floor(t)]!,
        b = clip.frames[Math.min(Math.ceil(t), clip.frames.length - 1)]!;
      for (let j = 0; j < frame.length; j++)
        frame[j] =
          frame[j]! + (a[j]! + (b[j]! - a[j]!) * (t % 1)) * weights[index]!;
    }
    return frame;
  }
  const selection = selectEnemyAnimation(def, state);
  const knocked =
    state.state === 'stunned' && !!state.knockdown && !!rig.clips.Knockdown;
  const clip =
    (knocked ? rig.clips.Knockdown : rig.clips[selection.clip]) ??
    Object.values(rig.clips)[0];
  if (!clip) return;
  const segment = selection.segment;
  const elapsed =
    state.state === 'burst'
      ? (state.shotTimeS ?? state.stateTimeS)
      : state.stateTimeS;
  let t = elapsed;
  if (knocked)
    t = Math.min(
      clip.duration,
      (elapsed * clip.duration) / stunDuration(def, state),
    );
  else if (segment)
    t =
      clip.duration *
      (segment.from +
        (segment.to - segment.from) * Math.min(1, elapsed / segment.spanS));
  else if (selection.moving)
    t =
      (state.distance * clip.duration) /
      (def.animation?.strideM ?? def.moveSpeed);
  else if (selection.durationS) t *= clip.duration / selection.durationS;
  t =
    knocked || selection.once ? Math.min(t, clip.duration) : t % clip.duration;
  const i = Math.floor(t * rig.hz);
  const a = clip.frames[i]!,
    b = clip.frames[Math.min(i + 1, clip.frames.length - 1)]!;
  return a.map((v, j) => v + (b[j]! - v) * (t * rig.hz - i));
}

export function hitboxPoint(
  frame: number[],
  index: number,
  scale: number,
  yaw: number,
  lean: number,
  pitch = 0,
): Vec3 {
  const x = frame[index]! * scale,
    y = frame[index + 1]! * scale,
    z = frame[index + 2]! * scale;
  const side = x * Math.cos(lean) - y * Math.sin(lean);
  const vertical = x * Math.sin(lean) + y * Math.cos(lean);
  const forward = z * Math.cos(pitch) + vertical * Math.sin(pitch);
  return {
    x: side * Math.cos(yaw) + forward * Math.sin(yaw),
    y: vertical * Math.cos(pitch) - z * Math.sin(pitch),
    z: forward * Math.cos(yaw) - side * Math.sin(yaw),
  };
}
