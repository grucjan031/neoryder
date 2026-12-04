import type { InmateDefinition } from '../world/inmateSchema';

/** Hash dekoracji, niezależny od generatora symulacji. */
export function inmatePhase(seed: string): number {
  let hash = 2166136261;
  for (const char of seed)
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) / 4294967296;
}

export function inmatePose(
  def: InmateDefinition,
  timeS: number,
  roomSeed: string,
) {
  const phase = inmatePhase(`${roomSeed}:${def.seed}:${def.id}`);
  const time =
    def.pose === 'dead' ? 0.63 : Math.max(0, timeS) * def.speed + phase * 8;
  const position = { ...def.position };
  let yaw = def.yaw;
  if (def.pose === 'pace') {
    const angle = time * 0.65;
    position.x += Math.cos(angle) * def.paceRadiusM;
    position.z += Math.sin(angle) * def.paceRadiusM;
    yaw = -angle;
  }
  const clip =
    def.pose === 'sit'
      ? 'Sitting_Idle_Loop'
      : def.pose === 'pace'
        ? 'Walk_Loop'
        : def.pose === 'exercise'
          ? 'Push_Loop'
          : 'Idle_Loop';
  return { position, yaw, time, clip, phase };
}
