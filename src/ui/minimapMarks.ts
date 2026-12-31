import type { AllySquad } from '../allies/squad';
import { QuantumAlliesPower } from '../combat/powers/quantumAllies';
import { SpectralWolfPower } from '../combat/powers/spectralWolf';
import type { Vec3 } from '../core/math';
import type { EnemyManager } from '../enemies/manager';
import { revealed } from '../world/minimapGeometry';
import type { MissionObjectives } from '../world/missionObjectives';
import type { AddMark } from './minimap';

const between = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/** Wrogowie (bez ukrytych, reguła `revealed`) i stojący sojusznicy, z interpolacją jak w widokach. */
export function addUnitMarks(
  add: AddMark,
  enemies: Pick<EnemyManager, 'forEach'>,
  squad: Pick<AllySquad, 'forEachPose'>,
  alpha: number,
): void {
  enemies.forEach((enemy) => {
    if (!revealed(enemy)) return;
    const { boss, elite } = enemy.definition;
    add(
      boss ? 'boss' : elite || enemy.traits?.length ? 'elite' : 'enemy',
      between(enemy.previous.position, enemy.current.position, alpha),
    );
  });
  squad.forEachPose((ally, previous, current) => {
    if (!ally.down)
      add('ally', between(previous.position, current.position, alpha));
  });
}

/** Przywołańcy mocy: wilk i kwantowi pomocnicy jako sojusznicy. */
export function addSummonMarks(
  add: AddMark,
  powers: Iterable<unknown>,
  alpha: number,
): void {
  for (const power of powers) {
    const summons =
      power instanceof SpectralWolfPower
        ? power.wolves
        : power instanceof QuantumAlliesPower
          ? power.allies
          : [];
    for (const { previous, position } of summons)
      add('ally', between(previous, position, alpha));
  }
}

/** Odblokowane, nieukończone cele z pozycją. */
export function openGoals(
  model: Pick<
    MissionObjectives,
    'mission' | 'ids' | 'objectives' | 'unlocked' | 'position'
  >,
): Vec3[] {
  const result: Vec3[] = [];
  for (const objective of model.mission.objectives) {
    if (
      !model.ids.includes(objective.id) ||
      model.objectives[objective.id] === 'done' ||
      !model.unlocked(objective)
    )
      continue;
    const position = model.position(objective);
    if (position) result.push(position);
  }
  return result;
}
