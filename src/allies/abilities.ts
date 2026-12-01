import { add, distance, dot, scale, sub, type Vec3 } from '../core/math';
import type { AllyAbility } from './allySchema';
import type { AllyHostile, AllyLeader, AllyOrder } from './ally';

export interface AbilityTarget {
  position: Vec3;
  id?: number;
}
export interface AbilitySituation {
  origin: Vec3;
  range: number;
  leader: AllyLeader;
  hostiles: readonly AllyHostile[];
  targetId: number | null;
  order: AllyOrder;
  clear(from: Vec3, to: Vec3): boolean;
}

const center = (h: AllyHostile) => ({
  ...h.position,
  y: h.position.y + h.centerM,
});
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

/** Najmniejsza kula trzech punktów opiera się na średnicy albo na okręgu opisanym. */
function cluster(
  points: Vec3[],
  radius: number,
  count: number,
  valid: (p: Vec3) => boolean,
): Vec3 | undefined {
  if (points.length < count) return;
  const fits = (p: Vec3) => {
    let hits = 0;
    for (const q of points)
      if (distance(q, p) <= radius + 1e-6 && ++hits >= count) return valid(p);
    return false;
  };
  for (const [i, a] of points.entries()) {
    if (fits(a)) return a;
    for (let j = i + 1; j < points.length; j++) {
      const b = points[j]!;
      if (distance(a, b) > 2 * radius) continue;
      const mid = scale(add(a, b), 0.5);
      if (fits(mid)) return mid;
      for (let k = j + 1; k < points.length; k++) {
        const c = points[k]!;
        if (distance(a, c) > 2 * radius || distance(b, c) > 2 * radius)
          continue;
        const u = sub(b, a),
          v = sub(c, a),
          normal = cross(u, v);
        const denom = 2 * dot(normal, normal);
        if (denom <= 1e-12) continue;
        const circle = add(
          a,
          scale(
            add(
              scale(cross(v, normal), dot(u, u)),
              scale(cross(normal, u), dot(v, v)),
            ),
            1 / denom,
          ),
        );
        if (fits(circle)) return circle;
      }
    }
  }
}

export function abilityTarget(
  ability: AllyAbility,
  s: AbilitySituation,
  force = false,
): AbilityTarget | undefined {
  const t = ability.trigger;
  if (t.kind === 'woundedLeader') {
    if (
      s.leader.alive &&
      (force ||
        ((s.leader.hpFraction ?? 1) < t.belowHp &&
          distance(s.leader.position, s.origin) <= t.radiusM))
    )
      return { position: s.leader.position };
    return;
  }
  const visible = (p: Vec3) =>
    (force || distance(s.origin, p) <= s.range) && s.clear(s.origin, p);
  if (t.kind === 'cluster') {
    const points = s.hostiles
      .map(center)
      .filter((p) => distance(p, s.origin) <= s.range + t.radiusM);
    const point =
      cluster(points, t.radiusM, t.count, visible) ??
      (force ? points.find(visible) : undefined);
    return point ? { position: point } : undefined;
  }
  const target =
    s.hostiles.find((h) => {
      const suitable =
        t.kind === 'elite'
          ? h.elite
          : h.id === s.targetId &&
            (s.order === 'focus' || (h.hpFraction ?? 1) >= t.minHp);
      return suitable && visible(center(h));
    }) ??
    (force
      ? (s.hostiles.find((h) => visible(center(h))) ?? s.hostiles[0])
      : undefined);
  return target ? { id: target.id, position: center(target) } : undefined;
}
