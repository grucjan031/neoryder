import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { Rng } from '../../core/rng';
import {
  peekPosition,
  type CoverMap,
  type CoverPoint,
  type PeekSide,
} from './coverMap';

/** Jeden punkt na wroga i jeden wróg na punkt. */
export class CoverReservations {
  private readonly owners = new Map<number, EntityId>();
  private readonly held = new Map<EntityId, number>();

  reserve(pointId: number, owner: EntityId): boolean {
    const current = this.owners.get(pointId);
    if (current !== undefined) return current === owner;
    this.release(owner);
    this.owners.set(pointId, owner);
    this.held.set(owner, pointId);
    return true;
  }

  release(owner: EntityId): void {
    const pointId = this.held.get(owner);
    if (pointId === undefined) return;
    this.held.delete(owner);
    this.owners.delete(pointId);
  }

  clear(): void {
    this.owners.clear();
    this.held.clear();
  }

  holds(owner: EntityId): boolean {
    return this.held.has(owner);
  }

  ownerOf(pointId: number): EntityId | undefined {
    return this.owners.get(pointId);
  }

  /** Zajęte punkty: (id punktu, właściciel). */
  entries(): IterableIterator<[number, EntityId]> {
    return this.owners.entries();
  }
}

export interface CoverQuery {
  from: Vec3;
  threat: Vec3;
  minThreatM: number;
  maxThreatM: number;
  radiusM: number;
  owner: EntityId;
  avoidPointId?: number;
}

export interface CoverDeps {
  fits?(feet: Vec3): boolean;
  losBlocked(from: Vec3, to: Vec3): boolean;
  reachable(from: Vec3, to: Vec3): boolean;
}

export interface CoverWeights {
  travel: number;
  angle: number;
  range: number;
  preferredRangeM: number;
  spacing: number;
  spacingM: number;
  approach: number;
  /** Najmniejszy cosinus kąta między `-normal` a kierunkiem do zagrożenia. */
  minFacing: number;
  maxRayCandidates: number;
  /** Wysokość oczu nad stopami: w ukryciu za niską osłoną i na stojąco. */
  crouchEyeM: number;
  standEyeM: number;
}

export function pickCover(
  map: CoverMap,
  reservations: CoverReservations,
  query: CoverQuery,
  deps: CoverDeps,
  weights: CoverWeights,
  rng: Rng,
): { point: CoverPoint; side: PeekSide } | null {
  const { from, threat, radiusM, owner } = query;
  const taken: CoverPoint[] = [];
  for (const [pointId, holder] of reservations.entries()) {
    const point = map.points[pointId];
    if (point && holder !== owner) taken.push(point);
  }
  const fromToThreat = Math.hypot(threat.x - from.x, threat.z - from.z) || 1;

  const ranked: { point: CoverPoint; cost: number; tie: number }[] = [];
  for (const point of map.near(from, radiusM, [])) {
    if (point.id === query.avoidPointId || !point.peeks.length) continue;
    const holder = reservations.ownerOf(point.id);
    if (holder !== undefined && holder !== owner) continue;
    const p = point.position;
    const reach = Math.hypot(threat.x - p.x, threat.z - p.z);
    if (reach < query.minThreatM || reach > query.maxThreatM || reach === 0)
      continue;
    const facing =
      -(point.normal.x * (threat.x - p.x) + point.normal.z * (threat.z - p.z)) /
      reach;
    if (facing < weights.minFacing) continue;
    const travel = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z);
    let nearest = Infinity;
    for (const other of taken)
      nearest = Math.min(
        nearest,
        Math.hypot(
          other.position.x - p.x,
          other.position.y - p.y,
          other.position.z - p.z,
        ),
      );
    // Składowa drogi w stronę gracza, w metrach.
    const approach = Math.max(
      0,
      ((p.x - from.x) * (threat.x - from.x) +
        (p.z - from.z) * (threat.z - from.z)) /
        fromToThreat,
    );
    ranked.push({
      point,
      cost:
        (weights.travel * travel) / radiusM +
        weights.angle * (1 - facing) +
        (weights.range * Math.abs(reach - weights.preferredRangeM)) /
          weights.preferredRangeM +
        weights.spacing * Math.max(0, 1 - nearest / weights.spacingM) +
        (weights.approach * approach) / radiusM,
      tie: rng.next(),
    });
  }
  ranked.sort((a, b) => a.cost - b.cost || a.tie - b.tie);

  const count = Math.min(ranked.length, weights.maxRayCandidates);
  for (let i = 0; i < count; i++) {
    const { point } = ranked[i]!;
    const p = point.position;
    if (deps.fits?.(p) === false || !deps.reachable(from, p)) continue;
    const hideM =
      point.height === 'low' ? weights.crouchEyeM : weights.standEyeM;
    if (!deps.losBlocked({ x: p.x, y: p.y + hideM, z: p.z }, threat)) continue;
    const open = point.peeks.filter((side) => {
      const peek = peekPosition(point, side, map.config);
      if (deps.fits?.(peek) === false) return false;
      peek.y += weights.standEyeM;
      return !deps.losBlocked(peek, threat);
    });
    if (open.length) return { point, side: rng.pick(open) };
  }
  return null;
}
