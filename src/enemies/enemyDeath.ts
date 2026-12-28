import { tuning as defaults } from '../core/tuning';
import {
  executionCue,
  type ExecutionCue,
} from '../combat/melee/executionStyle';
import type { EventBus } from '../core/events';
import { normalize } from '../core/math';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { motionSet } from './animation/motionSet';
import type { EnemyDefinition } from './enemySchema';

export function deathDirection(dir?: Vec3 | null): Vec3 {
  const flat = normalize({ x: dir?.x ?? 0, y: 0, z: dir?.z ?? 0 });
  return flat.x || flat.z ? flat : { x: 0, y: 0, z: -1 };
}

export function deathDuration(
  tags: readonly string[],
  tuning: Tuning['enemies'],
  definition?: EnemyDefinition,
): number {
  if (tags.includes('#execute')) {
    if (definition?.id === 'colossus') return 0;
    const timing = defaults.melee.executeStyles.pierce;
    return timing.contactS + timing.holdS;
  }
  if (definition?.chimera) return tuning.chimeraDeathClipS;
  if (!definition || !hasDeathClip(definition)) return tuning.deathCollapseS;
  return definition.boss ? tuning.bossDeathClipS : tuning.deathCollapseClipS;
}

/** Bossowie z własnym finałem (`deathStyle`) nie używają klipu śmierci. */
export const hasDeathClip = (d: EnemyDefinition) =>
  !!motionSet(d) && !d.boss?.deathStyle;

/** Droga ciała wzdłuż trafienia. Boss klęka i pada w miejscu, ruch ma w klipie. */
export const deathSlide = (
  progress: number,
  tuning: Tuning['enemies'],
  definition?: EnemyDefinition,
) =>
  definition?.boss && hasDeathClip(definition)
    ? 0
    : progress * tuning.deathCollapseSlideM;

export function deathPose(
  progress: number,
  drone: boolean,
  tuning: Tuning['enemies'],
  definition?: EnemyDefinition,
) {
  return {
    tilt: (progress * progress * tuning.deathCollapseTiltDeg * Math.PI) / 180,
    slide: deathSlide(progress, tuning, definition),
    drop: drone ? progress * progress * tuning.deathCollapseDroneDropM : 0,
  };
}

export function heldDeath(bus: EventBus, id: number) {
  const execution = executionCue(bus, id);
  return execution && !execution.immediate
    ? { execution, durationS: execution.endS }
    : undefined;
}
export function heldCue(death?: {
  durationS: number;
}): ExecutionCue | undefined {
  return (death as { execution?: ExecutionCue } | undefined)?.execution;
}
