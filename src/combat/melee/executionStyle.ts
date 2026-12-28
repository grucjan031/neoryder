import type { Tuning } from '../../core/tuning';
import type { EventBus } from '../../core/events';
import type { Vec3 } from '../../core/math';
export type ExecutionStyle = keyof Tuning['melee']['executeStyles'];
export interface ExecutionContext {
  kind: string;
  archetype?: string;
  modelScale?: number;
  down?: boolean;
  angleDeg?: number;
  stealth?: boolean;
  offhand?: boolean;
  doubleEnded?: boolean;
  previous?: ExecutionStyle;
}
export function pickExecution(c: ExecutionContext): ExecutionStyle {
  const ordinary = c.previous === 'pierce' ? 'cleave' : 'pierce';
  if ((c.modelScale ?? 1) >= 1.3) return ordinary;
  if (
    ['drone', 'hacker', 'turret', 'beamTurret', 'swarmNest'].includes(c.kind) ||
    ['crawler', 'spider', 'sentinelMech'].includes(c.archetype ?? c.kind)
  )
    return 'rip';
  if (c.down) return 'plunge';
  if (c.stealth || (c.angleDeg ?? 0) > 110) return 'behead';
  return c.offhand ? 'scissors' : c.doubleEnded ? 'whirl' : ordinary;
}
export interface ExecutionCue {
  style: ExecutionStyle;
  timeS: number;
  contactS: number;
  endS: number;
  point: Vec3;
  dir: Vec3;
  color?: string;
  immediate?: boolean;
}
const cues = new WeakMap<EventBus, Map<number, ExecutionCue>>();
export function presentations(bus: EventBus) {
  let map = cues.get(bus);
  if (!map) cues.set(bus, (map = new Map()));
  return map;
}
export function executionCue(bus: EventBus, id: number) {
  return cues.get(bus)?.get(id);
}
