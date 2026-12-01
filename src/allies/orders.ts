import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';

export type SquadOrder =
  | { order: 'follow' | 'hold' | 'cover' }
  | { order: 'move'; point: Vec3 }
  | { order: 'focus'; targetId: EntityId };
export type AllyOrder = SquadOrder['order'];
export type OrderHit =
  | { kind: 'enemy'; distance: number; targetId: EntityId }
  | { kind: 'floor'; distance: number; point: Vec3; reachable: boolean }
  | null;

export function resolveSquadOrder(
  { hit, current }: { hit: OrderHit; current: AllyOrder },
  params = tuning.allies,
): SquadOrder {
  if (hit?.kind === 'enemy' && hit.distance <= params.orderRangeM)
    return { order: 'focus', targetId: hit.targetId };
  if (
    hit?.kind === 'floor' &&
    hit.reachable &&
    hit.distance <= params.orderMoveRangeM
  )
    return { order: 'move', point: hit.point };
  return { order: current === 'follow' ? 'cover' : 'follow' };
}
