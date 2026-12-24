import type { TalentPlace } from '../../progression/talentSchema';

/** Minimalny widok `MetaManager` potrzebny do wyliczenia stanu perków. */
export interface TalentView {
  readonly talents: readonly string[];
  readonly freePoints: number;
}

/**
 * `points`: poprzednik kupiony, brakuje tylko punktów; `locked`: najpierw poprzedni perk ścieżki.
 */
export type TalentNodeState = 'bought' | 'available' | 'points' | 'locked';

/** Odwzorowuje reguły `MetaManager.buyTalent`. */
export function talentNodeState(
  { node, previous }: Pick<TalentPlace, 'node' | 'previous'>,
  view: TalentView,
): TalentNodeState {
  if (view.talents.includes(node.id)) return 'bought';
  if (previous && !view.talents.includes(previous.id)) return 'locked';
  return view.freePoints < node.cost ? 'points' : 'available';
}
