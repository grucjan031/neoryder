import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';
import type { CloakSnapshot, EnemyState } from './types';

/** Kamuflaż (Cień, B-Z17): czysta logika widoczności, bez three i bez DOM. */
export type CloakDefinition = NonNullable<EnemyDefinition['cloak']>;

/** Stan widoczności Cienia: przezroczystość modelu i licznik odsłonięcia po trafieniu. */
export interface CloakState {
  alpha: number;
  hitRevealS: number;
  /** Droga przebyta od ostatniego kroku (m), do `footsteps`. */
  stepDistanceM: number;
}

export function newCloakState(): CloakState {
  return { alpha: 1, hitRevealS: 0, stepDistanceM: 0 };
}

/**
 * Czy Cień ma być widoczny: w zapowiedzi (ostatnie `revealS` przed ciosem), w ciosie, w regeneracji,
 * ogłuszony albo martwy oraz `hitRevealS` po trafieniu. W ruchu i na postoju poza atakiem jest ukryty.
 */
export function shadeVisible(
  cloak: CloakDefinition,
  state: EnemyState,
  stateTimeS: number,
  telegraphS: number,
  hitRevealS: number,
): boolean {
  if (hitRevealS > 0) return true;
  if (state === 'telegraph')
    return telegraphS - stateTimeS <= cloak.revealS + 1e-6;
  return (
    state === 'swing' ||
    state === 'recovery' ||
    state === 'stunned' ||
    state === 'dead'
  );
}

/** Płynne dojście widoczności do celu: szybkie odsłonięcie, wolniejsze znikanie. */
export function approachAlpha(
  alpha: number,
  target: number,
  dt: number,
  fadeInS: number,
  fadeOutS: number,
): number {
  if (target > alpha) return Math.min(target, alpha + dt / fadeInS);
  return Math.max(target, alpha - dt / fadeOutS);
}

/** Krok symulacji Cienia: licznik po trafieniu i przezroczystość. */
export function tickCloak(
  state: CloakState,
  cloak: CloakDefinition,
  dt: number,
  visible: boolean,
): CloakSnapshot {
  state.hitRevealS = Math.max(0, state.hitRevealS - dt);
  state.alpha = approachAlpha(
    state.alpha,
    visible ? 1 : cloak.hiddenAlpha,
    dt,
    cloak.fadeInS,
    cloak.fadeOutS,
  );
  return snapshotOf(state.alpha, 0, cloak.hiddenAlpha);
}

/** `hidden`: poniżej połowy drogi między ukrytym a widocznym (znaczniki nad głową znikają). */
export function snapshotOf(
  alpha: number,
  glitch: number,
  hiddenAlpha: number,
): CloakSnapshot {
  return {
    alpha,
    glitch,
    hidden: alpha < hiddenAlpha + (1 - hiddenAlpha) * 0.5,
  };
}

/** Ile kroków przypada na przebytą drogę; reszta zostaje w `state.stepDistanceM`. */
export function footsteps(
  state: CloakState,
  movedM: number,
  stepM: number,
): number {
  state.stepDistanceM += movedM;
  const count = Math.floor(state.stepDistanceM / stepM);
  state.stepDistanceM -= count * stepM;
  return count;
}

/** Pozycja w świecie, w której słychać krok (stopy). */
export function stepPoint(position: Vec3): Vec3 {
  return { x: position.x, y: position.y, z: position.z };
}
