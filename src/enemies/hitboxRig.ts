import { stunDuration } from './enemyKnockdown';
import { tuning } from '../core/tuning';
import { angleDelta } from './locomotion';
import {
  stepStride,
  footPhase,
  footSwing,
  footTravel,
  runSupport,
  swingHeight,
  type GaitSnapshot,
} from './enemyAnimation';
import {
  deathActor,
  isStance,
  motionSet,
  MotionSample,
} from './animation/motionSet';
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
function loadRig(name: string) {
  let rig = rigs.get(name);
  if (!rig) {
    const source = sources['../data/hitboxes/' + name + '.json'];
    if (!source) return;
    rig = schema.parse(JSON.parse(source));
    rigs.set(name, rig);
  }
  return rig;
}
/** Powiększenie szkieletu zapisane w samym modelu (Egzekutor, Kolos, szef ochrony), o którym
 * `modelScale` nie wie. Wspólny wypiek `enemy_motions` i kroki są w wymiarach zwykłego manekina. */
const sizes = new Map<string, number>();
function rigSize(def: EnemyDefinition) {
  if (!def.model || !motionSet(def)) return 1;
  let size = sizes.get(def.model);
  if (size === undefined) {
    const pelvis = (name: string) =>
      loadRig(name)?.clips.Walk_Loop?.frames[0]![13];
    const own = pelvis(def.model),
      base = pelvis('enemy_trooper');
    size = own && base ? own / base : 1;
    sizes.set(def.model, size);
  }
  return size;
}
function enlarge(frame: number[], size: number) {
  if (size !== 1) for (let i = 0; i < 42; i++) frame[i]! *= size;
  return frame;
}
// Klatka wchodzi i wychodzi w wymiarach zwykłego manekina.
// Miednica idzie tak jak w BodyLayers.apply i niesie tułów z głową. Końce nóg są celami tej
// samej kinematyki, co w Leg.plan, bez rozwiązywania kolan po stronie symulacji.
function walkingLegs(
  def: EnemyDefinition,
  b: GaitSnapshot,
  frame: number[],
  /** Rozstaw stóp daje bieżący klip postawy, a nie spoczynek modelu. */
  stance = false,
) {
  const t = tuning.enemies.directionalGait;
  if (
    b.heading === undefined ||
    !(b.speed > 0 || (b.gaitStopS ?? Infinity) < 2 * t.turnStepS) ||
    !motionSet(def)
  )
    return;
  const rig = loadRig(def.model!);
  const walk = rig?.clips.Walk_Loop,
    run = rig?.clips.Jog_Fwd_Loop;
  if (!walk || !run) return;
  const theta = angleDelta(b.yaw, b.heading);
  const rad = Math.PI / 180;
  const reverse = b.backwards ?? Math.abs(theta) > t.reverseDeg * rad;
  const travel = angleDelta(
    b.bodyYaw ?? b.yaw,
    b.heading + (reverse ? Math.PI : 0),
  );
  const yaw =
    angleDelta(b.bodyYaw ?? b.yaw, b.yaw) +
    Math.max(
      -t.hipsDeg * rad,
      Math.min(t.hipsDeg * rad, angleDelta(0, theta + (reverse ? Math.PI : 0))),
    );
  const threshold = def.animation?.jogFromSpeedFrac ?? 0.5;
  const jog =
    threshold >= 1
      ? 0
      : Math.min(
          1,
          Math.max(0, (b.speed / def.moveSpeed - threshold) / (1 - threshold)),
        );
  const size = rigSize(def);
  const scale = (def.boss?.modelScale ?? def.modelScale ?? 1) * size;
  const charge = b.move?.kind === 'charge';
  let stride = stepStride(def, jog, theta, b.speed, charge);
  if (b.move?.kind === 'charge')
    stride = Math.max(
      stride,
      (b.speed * run.duration) / tuning.enemies.enemyMotions.chargeCadence,
    );
  const distance = b.move?.travelledM ?? b.distance;
  const phaseTotal =
    (!charge ? b.gaitPhase : undefined) ??
    ((reverse ? -1 : 1) * distance) / stride;
  const cycle = phaseTotal - Math.floor(phaseTotal);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const at = (clip: typeof walk, k: number) => {
    const u = cycle * clip.duration * rig!.hz,
      i = Math.floor(u);
    const a = clip.frames[i]![k]!,
      z = clip.frames[i + 1]![k]!;
    return (a + (z - a) * (u - i)) / size;
  };
  const sample = (k: number) => at(walk, k) * (1 - jog) + at(run, k) * jog;
  const wave = 2 * Math.PI * footPhase(cycle, jog, 1);
  const support = Math.sin(2 * wave);
  const half = (stride * t.jogContact) / (2 * scale);
  const follow =
    Math.max(0, half - t.runLandingM) * support +
    Math.max(0, half - t.runArcM) * Math.max(0, support);
  const frontal = Math.max(0, Math.cos(theta));
  const idle =
    rig?.clips[rifleman(def) ? 'Pistol_Idle_Loop' : 'Idle_Loop']?.frames[0];
  const w = charge ? 1 : (b.gaitWeight ?? 1);
  const blend = w * w * (3 - 2 * w);
  const runWeight = charge ? 0 : jog * blend;
  const lean =
    t.runLeanM * frontal +
    (1 - frontal) * tuning.enemies.gaitMotion.forwardLeanRad * t.runHipsM;
  const px = sample(12),
    py = sample(13),
    pz = sample(14);
  const hipX = px * c + pz * s,
    hipZ = pz * c - px * s;
  const pelvis = [
    hipX +
      runWeight *
        (frontal * (px * c - hipX) - follow * frontal * Math.sin(travel)),
    charge
      ? t.chargeHipsM + t.chargeBobM * Math.sin(wave) ** 2
      : py + runWeight * (t.runHipsM + t.runBobM * Math.sin(wave) ** 4 - py),
    hipZ +
      runWeight *
        (lean -
          follow * frontal * Math.cos(travel) -
          frontal * (px * s + hipZ)),
  ].map((v, k) => frame[12 + k]! + (v - frame[12 + k]!) * blend);
  const shift = pelvis.map((v, k) => v - frame[12 + k]!);
  let drop = 0;
  for (let i = 30; i <= 36; i += 6) {
    const side = i === 30 ? 1 : -1;
    const phase = footPhase(cycle, jog, side),
      swing = footSwing(phase, jog, charge);
    const along =
      (footTravel(phase, swing, charge, stride / scale, theta) * stride) /
      scale;
    const x = sample(i) - px,
      z = sample(i + 2) - pz;
    frame[i] = pelvis[0]! + x * c + z * s;
    frame[i + 1] = pelvis[1]! + sample(i + 1) - py;
    frame[i + 2] = pelvis[2]! + z * c - x * s;
    const rest = [3, 4, 5].map((k) =>
      stance || !idle ? frame[i + k]! : idle[i + k]! / size,
    );
    frame[i + 3] = side * t.stanceM * c + along * Math.sin(travel);
    frame[i + 4] =
      t.ankleHeightM +
      swingHeight(swing, charge) *
        (charge
          ? t.chargeLiftM
          : t.walkLiftM + (t.jogLiftM - t.walkLiftM) * jog);
    frame[i + 5] = -side * t.stanceM * s + along * Math.cos(travel);
    for (const [k, at] of rest.entries())
      frame[i + 3 + k] = at + (frame[i + 3 + k]! - at) * blend;
    const missing = (x: number, y: number, z: number) =>
      Math.max(
        0,
        frame[i + 1]! -
          y -
          Math.sqrt(
            Math.max(
              0,
              (t.legLengthM * t.reachFraction) ** 2 -
                (frame[i]! - x) ** 2 -
                (frame[i + 2]! - z) ** 2,
            ),
          ),
      );
    // Ten sam podział co w Leg.plan: resztę zasięgu oddaje stopa.
    const need = missing(frame[i + 3]!, frame[i + 4]!, frame[i + 5]!);
    const { pull, descent, contact } = runSupport(phase, swing);
    const reach = (contact * stride) / scale;
    const ahead =
      descent &&
      descent *
        missing(
          side * t.stanceM * c + reach * Math.sin(travel),
          t.ankleHeightM,
          -side * t.stanceM * s + reach * Math.cos(travel),
        );
    const own = need + (Math.max(need * pull, ahead) - need) * runWeight;
    frame[i + 4] = frame[i + 4]! + need - own;
    drop = Math.max(drop, own);
  }
  frame[31]! -= drop;
  frame[37]! -= drop;
  shift[1]! -= drop;
  for (let i = 0; i < 30; i++) frame[i]! += shift[i % 3]!;
}
const motion = new MotionSample();
const buffers = new WeakMap<EnemySnapshot, number[]>();
export function sampleHitboxPose(
  def: EnemyDefinition,
  state: EnemySnapshot,
  out?: number[],
): number[] | undefined {
  const selected = motion.select(def, state);
  const size = rigSize(def);
  if (selected) {
    const shared = loadRig('enemy_motions');
    const clip = shared?.clips[selected];
    if (!shared || !clip)
      throw Error('Brak wypieku enemy_motions: ' + selected);
    const t = motion.seconds(clip.duration) * shared.hz;
    const i = Math.floor(t);
    const a = clip.frames[i]!,
      b = clip.frames[Math.min(i + 1, clip.frames.length - 1)]!;
    const fraction =
      (t - i) /
      Math.min(1, Math.max(Number.EPSILON, clip.duration * shared.hz - i));
    let frame = out ?? buffers.get(state);
    if (!frame) buffers.set(state, (frame = new Array<number>(42)));
    for (let j = 0; j < 42; j++) frame[j] = a[j]! + (b[j]! - a[j]!) * fraction;
    if (selected.endsWith('Knockdown')) {
      const k = tuning.vfx.enemyKnockdown;
      const blend = Math.min(
        1,
        state.stateTimeS / Math.max(Number.EPSILON, k.clipFadeS),
      );
      if (blend < 1)
        for (let j = 0; j < frame.length; j++)
          frame[j] =
            clip.frames[0]![j]! + (frame[j]! - clip.frames[0]![j]!) * blend;
      if (selected === 'Knockdown') {
        const offset = Math.min(0, k.clipGuardHipM - frame[13]!);
        for (let j = 1; j < 42; j += 3) frame[j]! += offset;
      }
    }
    // Po wstaniu tarczownik wraca do niskiej gardy.
    if (
      selected === 'Shield_Ready_Loop' &&
      state.state === 'chase' &&
      state.stateTimeS < tuning.enemies.enemyMotions.reactionFadeS
    ) {
      const standing = loadRig(def.model!)?.clips.Idle_Loop?.frames[0];
      const u = state.stateTimeS / tuning.enemies.enemyMotions.reactionFadeS;
      if (standing)
        for (let k = 0; k < 30; k++)
          frame[k] =
            standing[k]! / size + (frame[k]! - standing[k]! / size) * u;
    }
    if (motion.layered) walkingLegs(def, state, frame, isStance(selected));
    return enlarge(frame, size);
  }
  const rig = loadRig(
    def.model ?? (rifleman(def) ? 'enemy_gunner' : 'enemy_trooper'),
  );
  if (!rig) return;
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
          (state as GaitSnapshot).gaitPhase,
        ) * rig.hz;
      const a = clip.frames[Math.floor(t)]!,
        b = clip.frames[Math.min(Math.ceil(t), clip.frames.length - 1)]!;
      for (let j = 0; j < frame.length; j++)
        frame[j] =
          frame[j]! +
          ((a[j]! + (b[j]! - a[j]!) * (t % 1)) * weights[index]!) / size;
    }
    walkingLegs(def, state, frame);
    return enlarge(frame, size);
  }
  const selection = selectEnemyAnimation(def, state);
  const knocked =
    state.state === 'stunned' && !!state.knockdown && !!rig.clips.Knockdown;
  const clip = knocked ? rig.clips.Knockdown : rig.clips[selection.clip];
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

export function deathOrigins(
  bus: import('../core/events').EventBus,
  id: number,
  slide: number,
) {
  const actor = deathActor(bus, id);
  if (!actor) return;
  const b = actor.enemy.current;
  const chimera = actor.enemy.definition.chimera;
  const last = loadRig(
    chimera ? actor.enemy.definition.model! : 'enemy_motions',
  )?.clips[actor.clip]?.frames.at(-1);
  if (!last || !b.death) return;
  const def = actor.enemy.definition;
  const scale = (def.boss?.modelScale ?? def.modelScale ?? 1) * rigSize(def);
  const point = (k: number) => {
    const p = hitboxPoint(last, k, scale, b.bodyYaw ?? b.yaw, 0);
    p.x += b.position.x + slide * b.death!.dir.x;
    p.y += b.position.y;
    p.z += b.position.z + slide * b.death!.dir.z;
    return p;
  };
  const pelvis = point(12),
    chest = point(6);
  return {
    body: {
      x: (pelvis.x + chest.x) / 2,
      y: (pelvis.y + chest.y) / 2,
      z: (pelvis.z + chest.z) / 2,
    },
    head: point(0),
  };
}
