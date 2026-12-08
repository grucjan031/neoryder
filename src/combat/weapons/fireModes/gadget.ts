import type { EntityId } from '../../../core/events';
import { distance, normalize, sub } from '../../../core/math';
import type { Vec3 } from '../../../core/math';
import type { WeaponDeps, WeaponInput } from '../weapon';
import type { WeaponDefinition } from '../weaponSchema';

export const STUNNED_STATUS = 'stunned';
export const JAMMED_STATUS = 'jammed';
export const SLOWED_STATUS = 'slowed';
export const BOSS_KIND = 'boss';
const NEAR_TARGET_M = 0.5;

export type StunDefinition = Extract<WeaponDefinition, { fireMode: 'stun' }>;
export type EmpDefinition = Extract<WeaponDefinition, { fireMode: 'emp' }>;

/** Pamięć paralizatora: czas broni i moment ostatniego paraliżu każdego bossa. */
export interface StunMemory {
  timeS: number;
  bossStunnedAtS: Map<EntityId, number>;
}

export interface StunResult {
  segments: { from: Vec3; to: Vec3 }[];
  /** Trafieni wrogowie: cel główny pierwszy, potem łańcuch w kolejności rażenia. */
  targets: EntityId[];
}

type Gadget = NonNullable<WeaponDeps['gadget']>;

function requireGadget(deps: WeaponDeps): Gadget {
  if (!deps.gadget || !deps.damage)
    throw new Error('Gadżet wymaga deps.gadget i damage');
  return deps.gadget;
}

/** Cele z zapytania o hurtboxy: jeden wpis na encję (najbliższy trafionemu punktowi). */
function nearestPerEntity(
  deps: WeaponDeps,
  point: Vec3,
  radiusM: number,
  owner: EntityId,
): { id: EntityId; position: Vec3; distance: number }[] {
  const best = new Map<
    EntityId,
    { id: EntityId; position: Vec3; distance: number }
  >();
  for (const target of deps.projectiles.nearbyTargets?.(
    point,
    radiusM,
    owner,
  ) ?? []) {
    const d = distance(point, target.position);
    const known = best.get(target.id);
    if (!known || d < known.distance)
      best.set(target.id, {
        id: target.id,
        position: target.position,
        distance: d,
      });
  }
  return [...best.values()].sort(
    (a, b) => a.distance - b.distance || a.id - b.id,
  );
}

function stunTarget(
  def: StunDefinition,
  owner: EntityId,
  deps: WeaponDeps,
  memory: StunMemory,
  id: EntityId,
  durationScale: number,
  info: { point: Vec3; dir: Vec3; distanceM: number },
): void {
  const gadget = requireGadget(deps);
  if (def.damage > 0)
    deps.damage!.deal(id, {
      source: owner,
      amount: def.damage,
      tags: def.tags,
      weaponId: def.id,
      point: info.point,
      dir: info.dir,
      distanceM: info.distanceM,
    });
  let durationS = def.stun.durationS * durationScale;
  if (gadget.kindOf(id) === BOSS_KIND) {
    const last = memory.bossStunnedAtS.get(id);
    if (last !== undefined && memory.timeS - last < def.stun.bossCooldownS)
      return;
    memory.bossStunnedAtS.set(id, memory.timeS);
    durationS = Math.min(durationS, def.stun.bossDurationS);
  }
  gadget.statuses.apply(id, { id: STUNNED_STATUS, durationS }, owner);
}

/** Paralizator: łuk do `rangeM`, paraliż celu głównego i łańcuch do pobliskich wrogów. */
export function fireStun(
  def: StunDefinition,
  aim: WeaponInput,
  owner: EntityId,
  deps: WeaponDeps,
  memory: StunMemory,
): StunResult {
  requireGadget(deps);
  const hit = deps.castBeam!(aim.origin, aim.dir, def.rangeM);
  const result: StunResult = {
    segments: [{ from: { ...aim.origin }, to: { ...hit.point } }],
    targets: [],
  };
  if (
    hit.target === null ||
    hit.distance > def.rangeM ||
    deps.damage!.health(hit.target)?.dead ||
    !deps.damage!.canDamage(owner, hit.target)
  )
    return result;
  const point = { ...hit.point };
  stunTarget(def, owner, deps, memory, hit.target, 1, {
    point,
    dir: aim.dir,
    distanceM: hit.distance,
  });
  result.targets.push(hit.target);
  if (def.chain.count <= 0) return result;
  const candidates = nearestPerEntity(deps, point, def.chain.radiusM, owner)
    .filter(
      (candidate) =>
        candidate.id !== hit.target &&
        deps.projectiles.wallBetween?.(point, candidate.position) === false,
    )
    .slice(0, def.chain.count);
  candidates.forEach((candidate, index) => {
    result.segments.push({ from: point, to: { ...candidate.position } });
    stunTarget(
      def,
      owner,
      deps,
      memory,
      candidate.id,
      (1 - def.chain.durationFalloff) ** (index + 1),
      {
        point: candidate.position,
        dir: normalize(sub(candidate.position, point)),
        distanceM: distance(aim.origin, candidate.position),
      },
    );
    result.targets.push(candidate.id);
  });
  return result;
}

export interface EmpResult {
  /** Wrogowie, którzy dostali obrażenia. */
  damaged: EntityId[];
  jammed: EntityId[];
  slowed: EntityId[];
}

/** Impuls EMP: stożek od wylotu; obrażenia wg tagów celu, `jammed` i `slowed` wg `def.jam`. */
export function fireEmp(
  def: EmpDefinition,
  aim: WeaponInput,
  owner: EntityId,
  deps: WeaponDeps,
): EmpResult {
  const gadget = requireGadget(deps);
  const result: EmpResult = { damaged: [], jammed: [], slowed: [] };
  const slowReach =
    def.jam.slowS > 0 ? def.radiusM * def.jam.slowRadiusScale : 0;
  const reach = Math.max(def.radiusM, slowReach);
  const cosHalf = Math.cos((Math.min(def.coneDeg, 360) * Math.PI) / 360);
  const forward = normalize(aim.dir);
  for (const target of nearestPerEntity(deps, aim.origin, reach, owner)) {
    if (!deps.damage!.canDamage(owner, target.id)) continue;
    if (deps.damage!.health(target.id)?.dead) continue;
    if (deps.projectiles.wallBetween?.(aim.origin, target.position) !== false)
      continue;
    const offset = sub(target.position, aim.origin);
    const near = target.distance <= NEAR_TARGET_M;
    const direction = near ? forward : normalize(offset);
    const cos =
      direction.x * forward.x +
      direction.y * forward.y +
      direction.z * forward.z;
    const inZone =
      target.distance <= def.radiusM && (near || cos >= cosHalf - 1e-9);
    const tags = gadget.tagsOf(target.id);
    if (inZone) {
      if (def.jam.kinds.includes(gadget.kindOf(target.id) ?? '')) {
        gadget.statuses.apply(
          target.id,
          { id: JAMMED_STATUS, durationS: def.jam.durationS },
          owner,
        );
        result.jammed.push(target.id);
      }
      let amount = def.damage;
      for (const [tag, value] of Object.entries(def.tagDamage))
        if (tags?.has(tag)) amount = Math.max(amount, value);
      if (amount > 0) {
        deps.damage!.deal(target.id, {
          source: owner,
          amount,
          tags: def.tags,
          weaponId: def.id,
          point: { ...target.position },
          dir: direction,
          distanceM: target.distance,
        });
        result.damaged.push(target.id);
      }
    } else if (slowReach > 0 && tags?.has('#drone')) {
      if (
        gadget.statuses.apply(
          target.id,
          { id: SLOWED_STATUS, durationS: def.jam.slowS },
          owner,
        )
      )
        result.slowed.push(target.id);
    }
  }
  return result;
}
