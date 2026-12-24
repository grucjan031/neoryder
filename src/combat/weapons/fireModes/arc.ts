import type { EntityId } from '../../../core/events';
import { ImplantSystem } from '../../../progression/implants';
import { distance, normalize, sub } from '../../../core/math';
import type { WeaponDeps, WeaponInput } from '../weapon';
import type { WeaponDefinition } from '../weaponSchema';

export function fireArc(
  def: Extract<WeaponDefinition, { fireMode: 'arc' }>,
  aim: WeaponInput,
  owner: EntityId,
  deps: WeaponDeps,
  headshotMultiplier: number,
  damageScale = 1,
) {
  const hit = deps.castBeam!(aim.origin, aim.dir, def.rangeM);
  const points = [{ ...aim.origin }, { ...hit.point }];
  if (
    hit.target === null ||
    hit.distance > def.rangeM ||
    deps.damage!.health(hit.target)?.dead ||
    !deps.damage!.canDamage(owner, hit.target)
  )
    return points;
  const visited = new Set<EntityId>();
  let id = hit.target;
  let from = aim.origin;
  let point = hit.point;
  const chain = ImplantSystem.chainStats(deps.damage?.stats?.(owner));
  const jumps = def.chainCount + (chain?.get('extraJumps') ?? 0);
  for (let jump = 0; jump <= jumps; jump++) {
    visited.add(id);
    deps.damage!.deal(id, {
      source: owner,
      amount:
        def.damage *
        damageScale *
        (!jump && hit.headshot ? headshotMultiplier : 1) *
        (1 - def.chainFalloff) ** jump *
        (jump ? (chain?.get('damage') ?? 1) : 1),
      tags: def.tags,
      weaponId: def.id,
      distanceM: distance(aim.origin, point),
      ...(jump === 0 && hit.headshot ? { headshot: true } : {}),
      point,
      dir: normalize(sub(point, from)),
      ...(def.statuses ? { statuses: def.statuses } : {}),
    });
    if (jump === jumps) break;
    const next = deps.projectiles
      .nearbyTargets?.(point, def.chainRadiusM, owner)
      .filter((candidate) => !visited.has(candidate.id))
      .sort(
        (a, b) =>
          distance(point, a.position) - distance(point, b.position) ||
          a.id - b.id,
      )
      .find(
        (candidate) =>
          deps.projectiles.wallBetween?.(point, candidate.position) === false,
      );
    if (!next) break;
    from = point;
    point = { ...next.position };
    id = next.id;
    points.push(point);
  }
  return points;
}
