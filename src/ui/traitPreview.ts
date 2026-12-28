import type { RunState, MapNode } from '../core/runTypes';
import { bulwarSector, kuroganeSector } from '../world/sectors';
import { planTraits } from '../enemies/traits/plan';
import { trait } from '../enemies/traits/traitSchema';

export function traitPreview(state: RunState, node: MapNode) {
  if (node.type !== 'elite' || state.missionId || state.modeId) return [];
  const sector = [bulwarSector, kuroganeSector].find(
    (s) => s.id === state.sectorId,
  );
  if (!sector) return [];
  const params = new URLSearchParams(
    typeof location === 'undefined' ? '' : location.search,
  );
  const forced =
    params.get('debug') === '1'
      ? (params.get('trait') ?? undefined)
      : undefined;
  return (
    planTraits(sector, node, state.seed, state.threatLevel, forced)?.traits.map(
      trait,
    ) ?? []
  );
}
