import type { SectorDefinition } from '../world/sectorSchema';
import type { RunState, MapNode } from '../core/runTypes';
import { bulwarSector, kuroganeSector } from '../world/sectors';
import { planTraits } from '../enemies/traits/plan';
import { trait } from '../enemies/traits/traitSchema';

/** `enemySector`: zestaw wrogów węzła, gdy run losuje go dla każdej mapy osobno. */
export function traitPreview(
  state: RunState,
  node: MapNode,
  enemySector?: SectorDefinition,
) {
  if (node.type !== 'elite' || state.missionId || state.modeId) return [];
  const sector =
    enemySector ??
    [bulwarSector, kuroganeSector].find((s) => s.id === state.sectorId);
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
