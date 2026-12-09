import { computeStat } from '../core/stats';
import type { Stats } from '../core/stats';
import type { EnemyDefinition } from './enemySchema';

export type AuraParams = NonNullable<EnemyDefinition['aura']>;

export const auraSource = (sourceId: number): string => `aura:${sourceId}`;

/**
 * Mnożnik tempa ataków wroga z modyfikatorów `attackSpeed` (baza 1). Odnowienie dzieli się przez niego:
 * aura z `cooldownMult` 0,85 daje 1 / 0,85, czyli odnowienie krótsze o 15%.
 */
export function attackRate(stats: Stats | undefined): number {
  if (!stats) return 1;
  const mods = stats.modifiers('attackSpeed');
  return mods.length === 0 ? 1 : Math.max(0.1, computeStat(1, mods));
}

/** Nakłada aurę przez `Stats` (ruch ×`moveSpeedMult`, tempo ataków 1/`cooldownMult`); powtórzenie nic nie zmienia. */
export function applyAura(
  stats: Stats,
  sourceId: number,
  params: AuraParams,
): void {
  const source = auraSource(sourceId);
  if (stats.modifiers().some((mod) => mod.source === source)) return;
  stats.add({
    stat: 'moveSpeed',
    type: 'mult',
    value: params.moveSpeedMult,
    source,
  });
  stats.add({
    stat: 'attackSpeed',
    type: 'mult',
    value: 1 / params.cooldownMult,
    source,
  });
}

export function removeAura(stats: Stats, sourceId: number): void {
  stats.removeBySource(auraSource(sourceId));
}

/** Czy wróg ma już aurę z innego źródła (aury nie kumulują się). */
export function hasAuraFromOther(stats: Stats, sourceId: number): boolean {
  const own = auraSource(sourceId);
  return stats
    .modifiers()
    .some((mod) => mod.source.startsWith('aura:') && mod.source !== own);
}
