import type { EnemyDefinition } from './enemySchema';

/**
 * Poziom wroga pokazywany nad głową: rośnie z Poziomem zagrożenia (który podnosi zdrowie
 * i obrażenia przez `threatModifiers`) i z siłą archetypu (`threatCost`).
 */
export function enemyLevel(
  definition: Pick<EnemyDefinition, 'threatCost'>,
  threatLevel: number,
  levelPerThreat: number,
): number {
  const threat = Number.isFinite(threatLevel) ? Math.max(0, threatLevel) : 0;
  const rank = Math.max(0, Math.round((definition.threatCost ?? 1) - 1));
  return 1 + Math.round(threat * levelPerThreat) + rank;
}
