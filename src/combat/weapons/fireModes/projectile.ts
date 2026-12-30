import { computeStat, type Stats } from '../../../core/stats';
import type { Tuning } from '../../../core/tuning';
import type { Rng } from '../../../core/rng';
import type { ProjectileSpec, ProjectileSystem } from '../projectiles';
import type { ShotBoost } from '../weapon';
import type { WeaponDefinition } from '../weaponSchema';
import { spreadDirection } from './spread';

export function blastRadius(base: number, stats?: Stats): number {
  return computeStat(base, stats?.modifiers('explosionRadius') ?? []);
}

export function blastDamageTags(tags: readonly string[]): readonly string[] {
  return tags.includes('#explosion') ? tags : [...tags, '#explosion'];
}

/** Ten sam rozrzut i zapalnik dla świata Rapier i symulatora balansu. */
export function sampleClusterCharge(
  rng: Rng,
  scatterM: number,
  weapons: Tuning['weapons'],
) {
  const lifetimeS = rng.float(
    weapons.clusterDelayMinS,
    weapons.clusterDelayMaxS,
  );
  const angle = rng.float(0, Math.PI * 2);
  const distanceM = Math.sqrt(rng.next()) * scatterM;
  return {
    lifetimeS,
    distanceM,
    dir: { x: Math.cos(angle), y: 0, z: Math.sin(angle) },
  };
}

export function fireProjectile(
  definition: Exclude<
    WeaponDefinition,
    { fireMode: 'beam' | 'arc' | 'stun' | 'emp' }
  >,
  projectiles: Pick<ProjectileSystem, 'spawn'>,
  rng: Rng,
  aim: Pick<ProjectileSpec, 'owner' | 'team' | 'origin' | 'dir'>,
  /** Mnożnik rozrzutu (celowanie zawęża stożek). */
  spreadScale = 1,
  halfAngleDeg = definition.spreadDeg * spreadScale,
  headshotMultiplier = definition.headshotMultiplier,
  boost: ShotBoost | null = null,
  extraPierce?: { targets: number; falloff: number } | null,
): void {
  const damageScale = boost?.damage ?? 1;
  const tags = boost?.critical
    ? [...definition.tags, '#critical']
    : definition.tags;
  const pierces =
    definition.fireMode === 'pierce' || definition.pierceCount > 1;
  const count = definition.fireMode === 'spread' ? definition.pellets : 1;
  for (let i = 0; i < count; i++) {
    projectiles.spawn({
      ...aim,
      weaponId: definition.id,
      ...(definition.fireMode === 'projectile' && definition.tripwire
        ? { tripwire: definition.tripwire }
        : {}),
      dir: spreadDirection(aim.dir, halfAngleDeg, rng),
      ...(definition.fireMode !== 'lob'
        ? { damageFalloff: definition.damageFalloff, headshotMultiplier }
        : {}),
      speed: definition.projectileSpeed,
      damage: definition.damage * damageScale,
      tags,
      lifetimeS: definition.projectileLifetimeS,
      ...(definition.onKillSplit ||
      (definition.fireMode === 'lob' && definition.cluster)
        ? { effectRng: rng.fork(String(rng.next())) }
        : {}),
      ...(definition.onKillSplit ? { split: definition.onKillSplit } : {}),
      ...(definition.ricochets !== undefined
        ? { ricochets: definition.ricochets }
        : {}),
      ...(definition.fireMode === 'lob'
        ? {
            gravity: definition.gravity,
            ...(definition.draw
              ? { visualScale: definition.draw.visualScale }
              : {}),
            sticky: definition.sticky,
            explode: {
              ...(definition.draw ? { wallsShield: true } : {}),
              cluster: definition.cluster,
              radiusM: definition.radiusM,
              damage:
                definition.explosionDamage * damageScale +
                (boost?.blast?.damage ?? 0),
              tags,
              ...(definition.statuses ? { statuses: definition.statuses } : {}),
            },
          }
        : {}),
      ...(definition.fireMode !== 'lob' && definition.statuses
        ? { statuses: definition.statuses }
        : {}),
      ...(definition.piercesBlockers ? { piercesBlockers: true } : {}),
      ...(definition.headKillBeam
        ? { headKillBeam: definition.headKillBeam }
        : {}),
      ...(pierces || extraPierce
        ? {
            pierce: {
              count: definition.pierceCount + (extraPierce?.targets ?? 0),
              falloff: pierces
                ? definition.pierceFalloff
                : (extraPierce?.falloff ?? 0),
            },
          }
        : {}),
      // Jeden wybuch na strzał, także ze strzelby.
      ...(definition.fireMode !== 'lob' && boost?.blast && i === 0
        ? {
            explode: {
              enemiesOnly: true,
              wallsShield: true,
              ...boost.blast,
              tags: ['#gun', '#wybuch'],
            },
          }
        : {}),
    });
  }
}
