import type { Vec3 } from '../core/math';
import type { LevelDefinition } from '../world/levelSchema';
import type { BotView } from './missionBot';

export function blockingEncounter(
  level: LevelDefinition,
  view: BotView,
  goal: Vec3,
) {
  const start = view.position;
  for (const gate of level.gates) {
    if (gate.after.kind !== 'encounter' || view.openGates?.includes(gate.id))
      continue;
    const box = gate.block;
    const axis = box.size.x < box.size.z ? 'x' : 'z';
    const cross = axis === 'x' ? 'z' : 'x';
    const t = (box.position[axis] - start[axis]) / (goal[axis] - start[axis]);
    if (
      !(t >= 0 && t <= 1) ||
      Math.abs(
        start[cross] + t * (goal[cross] - start[cross]) - box.position[cross],
      ) >
        box.size[cross] / 2
    )
      continue;
    let encounter = level.encounters.find((e) => e.id === gate.after.id);
    const seen = new Set<string>();
    while (
      encounter?.after?.kind === 'encounter' &&
      !view.cleared?.includes(encounter.after.id) &&
      !seen.has(encounter.id)
    ) {
      seen.add(encounter.id);
      const previous = encounter.after.id;
      encounter = level.encounters.find((e) => e.id === previous);
    }
    if (!encounter) continue;
    if (!view.encounters?.includes(encounter.id))
      return encounter.zone.position;
    const enemies = view.encounterTargets?.[encounter.id] ?? [];
    return enemies.reduce<Vec3 | undefined>(
      (best, e) =>
        !best ||
        Math.hypot(start.x - e.x, start.z - e.z) <
          Math.hypot(start.x - best.x, start.z - best.z)
          ? e
          : best,
      undefined,
    );
  }
  return undefined;
}
