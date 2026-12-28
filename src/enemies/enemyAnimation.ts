import { tuning } from '../core/tuning';
import { SIM_DT } from '../core/loop';
import type { EnemyDefinition } from './enemySchema';
import { canKnockDown, knockdownTiming, stunDuration } from './enemyKnockdown';
import type { EnemySnapshot } from './types';
import { angleDelta } from './locomotion';

const smooth = (x: number) => x * x * (3 - 2 * x);
/** Stan w metrach i radianach świata, niezależny od obrotu korzenia widoku. */
export function stepStride(
  def: EnemyDefinition,
  jog: number,
  theta: number,
  speed?: number,
  charge = false,
) {
  const walk =
    def.animation?.clipStrideM?.Walk_Loop ??
    def.animation?.strideM ??
    def.moveSpeed;
  const t = tuning.enemies.directionalGait;
  const lateral = 1 - (1 - t.sideStride) * Math.sin(theta) ** 2;
  if (charge || def.chimera)
    return (
      (walk +
        ((def.animation?.clipStrideM?.Jog_Fwd_Loop ?? walk) - walk) * jog) *
      lateral
    );
  // Bez podanej prędkości używamy tempa wynikającego z wagi chodu.
  const threshold = Math.min(1, def.animation?.jogFromSpeedFrac ?? 0.5);
  const velocity = speed ?? def.moveSpeed * (threshold + (1 - threshold) * jog);
  const run = Math.max(
    walk,
    velocity / (def.animation?.runCadenceHz ?? t.runCadenceHz),
  );
  return walk * lateral + (run - walk * lateral) * jog;
}
export function footPhase(phase: number, jog: number, side: number) {
  const t = tuning.enemies.directionalGait;
  const mid = t.walkMidstance + (t.jogMidstance - t.walkMidstance) * jog;
  return (phase - mid + (side > 0 ? 1 : 1.5)) % 1;
}
interface Swing {
  u: number;
  jog: number;
}
export function swingHeight({ u: swing, jog }: Swing, charge: boolean) {
  const u = Math.sin(Math.PI * swing);
  if (!charge) {
    const t = tuning.enemies.directionalGait;
    const lift = 1 - (1 - u * u) ** t.runLiftPower;
    const run = lift * (1 - t.runRecovery * smooth(swing));
    return u * u + jog * (run - u * u);
  }
  // Szybkie odbicie i hamowanie przed lądowaniem, styczne poziome przy ziemi.
  return 1 - (1 - u * u) ** 4;
}
export function footTravel(
  phase: number,
  { u: swing, jog }: Swing,
  charge: boolean,
  stride?: number,
  direction = 0,
) {
  if (!charge) {
    const walk = smooth(swing) - phase;
    if (!jog || swing === 0 || swing === 1) return walk;
    // Mieszamy przemieszczenie względem podłoża, aby także w przejściu
    // zachować zerową prędkość światową na obu końcach podporu.
    const contact = tuning.enemies.directionalGait.jogContact;
    const runPhase = contact / 2 + swing * (1 - contact);
    const transfer = runTravel(runPhase, stride, direction) + runPhase;
    return walk + (transfer - smooth(swing)) * jog;
  }
  // Oba składniki przeniesienia mają zerową pochodną na końcach.
  // Zostaje -phase, czyli dokładnie prędkość podporu.
  const arc = Math.sin(2 * Math.PI * swing) * Math.sin(Math.PI * swing);
  return smooth(swing) - phase + tuning.enemies.directionalGait.chargeArc * arc;
}
export function footSwing(phase: number, jog: number, charge = false) {
  const t = tuning.enemies.directionalGait;
  const contact = charge
    ? t.chargeContact
    : 1 / ((1 - jog) / t.walkContact + jog / t.jogContact);
  return {
    u: Math.max(0, Math.min(1, (phase - contact / 2) / (1 - contact))),
    jog,
  };
}
/** Udział nogi w obniżaniu miednicy podczas biegu, ciągły przez cały cykl.
 * `pull`: część brakującego zasięgu, resztę oddaje stopa (pięta w górę albo późniejszy kontakt).
 * `descent`: część obniżenia potrzebnego przy najbliższym lądowaniu, narastająca już w locie.
 * `contact`: połowa podporu w ułamku cyklu. */
export function runSupport(phase: number, { u, jog }: Swing) {
  const t = tuning.enemies.directionalGait;
  const contact = 0.5 / ((1 - jog) / t.walkContact + jog / t.jogContact);
  const landing = t.runLandingPull;
  if (phase < 0.5)
    return {
      pull: 1 - smooth(Math.min(1, phase / contact)),
      descent: 0,
      contact,
    };
  if (u < 1)
    return {
      pull: 0,
      descent:
        landing *
        smooth(Math.max(0, (u - t.runDescentFrom) / (1 - t.runDescentFrom))),
      contact,
    };
  return {
    pull: landing + (1 - landing) * smooth((phase - 1 + contact) / contact),
    descent: 0,
    contact,
  };
}
// Krzywa Hermite’a od oderwania do środka lotu. Styczna przy
// oderwaniu znosi ruch korzenia, a w locie obie stopy mijają się płynnie.
function runTravel(
  phase: number,
  stride: number | undefined,
  direction: number,
) {
  const t = tuning.enemies.directionalGait;
  const p = Math.min(phase, 1 - phase);
  const start = t.jogContact / 2;
  // Bez długości w metrach zostaje tor znormalizowany.
  const side = (1 - t.runSideArc) * Math.sin(direction) ** 2;
  const back = (1 - t.runBackArc) * Math.max(0, -Math.cos(direction));
  const peak =
    stride === undefined
      ? t.runArcFraction
      : Math.max(
          t.runMinArcM / stride,
          Math.min(t.runArcM / stride, t.runArcFraction),
        ) *
        (1 - side - back);
  let distance;
  if (p <= start) distance = p;
  else if (p < 0.25) {
    const u = (p - start) / (0.25 - start);
    distance =
      start + (peak - start) * smooth(u) + (0.25 - start) * u * (1 - u) ** 3;
  } else {
    const u = (p - 0.25) * 4;
    distance = peak * (1 - u * u * (2 - u));
  }
  return phase < 0.5 ? -distance : distance;
}

export interface GaitSnapshot extends EnemySnapshot {
  gaitPhase?: number;
  gaitDistance?: number;
  gaitStopS?: number;
  gaitWeight?: number;
  backwards?: boolean;
}

/** Faza bez zawijania, żeby interpolacja przechodziła przez granicę cyklu. */
export function advanceGait(
  def: EnemyDefinition,
  previous: GaitSnapshot,
  next: GaitSnapshot,
) {
  const delta = Math.max(0, next.distance - (previous.gaitDistance ?? 0));
  next.gaitDistance = next.distance;
  next.gaitPhase = previous.gaitPhase ?? 0;
  next.backwards = previous.backwards ?? false;
  const blend = SIM_DT / tuning.enemies.directionalGait.blendS;
  const weight = previous.gaitWeight ?? (next.speed > 0 ? 1 : 0);
  next.gaitWeight =
    next.speed > 0 ? Math.min(1, weight + blend) : Math.max(0, weight - blend);
  if (next.speed > 0) next.gaitStopS = 0;
  else if (previous.gaitStopS !== undefined)
    next.gaitStopS = previous.gaitStopS + SIM_DT;
  if (!delta || !next.speed || next.move?.kind === 'charge') return;
  const theta = angleDelta(next.yaw, next.heading ?? next.yaw);
  const degrees = (Math.abs(theta) * 180) / Math.PI;
  const t = tuning.enemies.directionalGait;
  if (degrees > t.reverseDeg) next.backwards = true;
  else if (degrees < t.reverseDeg - t.hysteresisDeg) next.backwards = false;
  const jog = gaitWeights(
    next.speed,
    def.chimera?.sprintSpeed ?? def.moveSpeed,
    def.animation?.jogFromSpeedFrac ?? 0.5,
  )[2];
  next.gaitPhase +=
    (next.backwards ? -delta : delta) / stepStride(def, jog, theta, next.speed);
}

export type EnemyClip =
  | 'Lost'
  | 'Death'
  | `Ready${'L' | 'R' | 'B'}`
  | `Claw${'L' | 'R' | 'B'}`
  | 'Idle_Loop'
  | 'Pistol_Idle_Loop'
  | 'Walk_Loop'
  | 'Jog_Fwd_Loop'
  | 'Sword_Idle'
  | 'Sword_Attack'
  | 'Punch_Enter'
  | 'Punch_Cross'
  | 'Pistol_Aim_Neutral'
  | 'Pistol_Shoot'
  | 'Hit_Chest'
  | 'Hit_Head';

export interface EnemyAnimation {
  clip: EnemyClip;
  once: boolean;
  /** Długość stanu dla klipów jednorazowych; nie zmienia okna obrażeń. */
  durationS?: number;
  moving: boolean;
  /**
   * Odcinek klipu (ułamki 0..1) rozciągnięty na `spanS` sekund; wymach i regeneracja
   * kontynuują akcję zapowiedzi (`continues`) bez resetu.
   */
  segment?: { from: number; to: number; spanS: number };
  continues?: boolean;
}

export function gaitWeights(
  speed: number,
  runSpeed: number,
  walkFraction: number,
  out: [number, number, number] = [0, 0, 0],
): [number, number, number] {
  const fraction = Math.max(0, Math.min(1, speed / runSpeed));
  const walk =
    walkFraction >= 1 ? 1 : Math.max(0.001, Math.min(0.999, walkFraction));
  const idle = Math.max(0, 1 - fraction / walk);
  const jog = walk === 1 ? 0 : Math.max(0, (fraction - walk) / (1 - walk));
  out[0] = idle;
  out[1] = 1 - idle - jog;
  out[2] = jog;
  return out;
}

export function gaitClipTime(
  def: EnemyDefinition,
  clip: string,
  duration: number,
  distance: number,
  elapsed: number,
  phase?: number,
): number {
  if (clip !== 'Walk_Loop' && clip !== 'Jog_Fwd_Loop')
    return elapsed % duration;
  // Chód i bieg Chimery idą jedną fazą, więc w przejściu nogi się nie mijają.
  // Cofanie zmniejsza fazę, także poniżej zera.
  if (def.chimera && phase !== undefined)
    return duration * (((phase % 1) + 1) % 1);
  const stride =
    def.animation?.clipStrideM?.[clip] ??
    def.animation?.strideM ??
    def.moveSpeed;
  return duration * ((distance / stride) % 1);
}

export function usesGait(state: EnemySnapshot): boolean {
  return (
    state.chimeraMode !== 'lost' &&
    !state.attack &&
    !state.controlled &&
    (state.state === 'idle' ||
      state.state === 'chase' ||
      state.state === 'reposition')
  );
}

export function rifleman(
  definition: Pick<EnemyDefinition, 'kind' | 'model'>,
): boolean {
  return (
    definition.kind === 'gunner' ||
    definition.kind === 'sniper' ||
    definition.model === 'enemy_sniper' ||
    definition.model === 'enemy_orbis_director' ||
    definition.model === 'enemy_orbis_lead'
  );
}

/** Wybór pozy jest wyłącznie prezentacją istniejącego snapshotu AI. */
export function selectEnemyAnimation(
  definition: EnemyDefinition,
  snapshot: EnemySnapshot,
): EnemyAnimation {
  const ranged = rifleman(definition);
  const shield = definition.kind === 'shielder';
  const result = (
    clip: EnemyClip,
    once = false,
    durationS?: number,
  ): EnemyAnimation => ({
    clip,
    once,
    moving: false,
    ...(durationS !== undefined ? { durationS } : {}),
  });
  if (snapshot.state === 'stunned') {
    // Klip bojowy przejmuje kończyny w czasie prostowania po kontakcie stóp.
    if (snapshot.knockdown && canKnockDown(definition)) {
      const timing = knockdownTiming(
        stunDuration(definition, snapshot),
        tuning.vfx.enemyKnockdown,
      );
      if (snapshot.stateTimeS >= timing.landAtS)
        return result(
          ranged ? 'Pistol_Idle_Loop' : shield ? 'Idle_Loop' : 'Sword_Idle',
        );
      return result(ranged ? 'Pistol_Idle_Loop' : 'Idle_Loop');
    }
    return result('Hit_Chest', true, definition.stunOnHeavyS);
  }
  if (snapshot.controlled) return result('Hit_Head', true);
  if (definition.chimera) {
    if (snapshot.state === 'dead')
      return result('Death', true, tuning.enemies.chimeraDeathClipS);
    const claw = snapshot.claw ?? 'R';
    if (snapshot.state === 'telegraph')
      return result(`Ready${claw}`, true, definition.telegraphS);
    if (snapshot.state === 'swing' || snapshot.state === 'recovery') {
      const total = definition.swingActiveS + definition.recoveryS;
      const impact = definition.swingActiveS / total;
      const recovery = snapshot.state === 'recovery';
      return {
        clip: `Claw${claw}`,
        once: true,
        moving: false,
        continues: recovery,
        segment: {
          from: recovery ? impact : 0,
          to: recovery ? 1 : impact,
          spanS: recovery ? definition.recoveryS : definition.swingActiveS,
        },
      };
    }
    if (snapshot.chimeraMode === 'lost') return result('Lost');
  }
  const attack = bossAttack(definition, snapshot);
  if (attack) return attack;
  switch (snapshot.state) {
    case 'telegraph':
      if (ranged) return result('Pistol_Aim_Neutral');
      return result(
        shield ? 'Punch_Enter' : 'Sword_Idle',
        shield,
        definition.telegraphS,
      );
    case 'swing':
      if (ranged) return result('Pistol_Shoot', true);
      return result(
        shield ? 'Punch_Cross' : 'Sword_Attack',
        true,
        definition.swingActiveS,
      );
    case 'aim':
      if (ranged) return result('Pistol_Aim_Neutral');
      break;
    case 'burst':
      if (ranged) return result('Pistol_Shoot', true);
      break;
    case 'cooldown':
      if (ranged) return result('Pistol_Aim_Neutral');
      break;
    case 'dead':
      return result(ranged ? 'Pistol_Idle_Loop' : 'Idle_Loop');
  }
  if (
    snapshot.speed > 0 &&
    (snapshot.state === 'chase' || snapshot.state === 'reposition')
  ) {
    return {
      clip:
        snapshot.speed <=
        definition.moveSpeed * (definition.animation?.jogFromSpeedFrac ?? 0.5)
          ? 'Walk_Loop'
          : 'Jog_Fwd_Loop',
      once: false,
      moving: true,
    };
  }
  return result(ranged ? 'Pistol_Idle_Loop' : 'Idle_Loop');
}

/** Boss: zapowiedź do chwili skutku, potem wymach i regeneracja tą samą akcją (bez resetu). */
function bossAttack(
  definition: EnemyDefinition,
  snapshot: EnemySnapshot,
): EnemyAnimation | null {
  const attack = snapshot.attack;
  const spec = attack
    ? definition.boss?.attackAnimations?.[
        attack.kind as keyof NonNullable<
          NonNullable<EnemyDefinition['boss']>['attackAnimations']
        >
      ]
    : undefined;
  if (!attack || !spec || spec.impact === undefined || spec.end === undefined)
    return null;
  const common = { clip: spec.clip as EnemyClip, once: true, moving: false };
  if (snapshot.state === 'telegraph')
    return {
      ...common,
      segment: { from: 0, to: spec.impact, spanS: attack.telegraphS },
    };
  if (snapshot.state === 'swing' || snapshot.state === 'recovery')
    return {
      ...common,
      continues: true,
      segment: {
        from: spec.impact,
        to: spec.end,
        spanS: definition.swingActiveS + attack.recoveryS,
      },
    };
  return null;
}
