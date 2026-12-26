import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { landingFeet } from './blink';
import type { EnemyDefinition } from './enemySchema';
import { clearWorld } from './tactics';
import type { EnemyDependencies } from './types';

export type BurrowConfig = NonNullable<EnemyDefinition['burrow']>;

/** Czy punkt leży w stożku ognia: poziomy dystans ≤ `rangeM` i kąt od kierunku `yaw` ≤ połowy kąta. */
export function inCone(
  origin: Vec3,
  yaw: number,
  point: Vec3,
  rangeM: number,
  angleDeg: number,
): boolean {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance > rangeM) return false;
  if (distance < 1e-6) return true;
  const dot = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / distance;
  return dot >= Math.cos((angleDeg * Math.PI) / 360);
}

/** Kąt (stopnie) między kierunkiem patrzenia gracza a kierunkiem od gracza do wroga (poziomo). */
export function aimOffsetDeg(
  forward: { x: number; z: number } | null,
  player: Vec3,
  enemy: Vec3,
): number {
  if (!forward) return 180;
  const fl = Math.hypot(forward.x, forward.z);
  const dx = enemy.x - player.x;
  const dz = enemy.z - player.z;
  const dl = Math.hypot(dx, dz);
  if (fl < 1e-6 || dl < 1e-6) return 180;
  const dot = (dx * forward.x + dz * forward.z) / (fl * dl);
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
}

/**
 * Punkt włazu Szczura: losowy z poprawnych (pierścienie `minRangeM`..`maxRangeM`, kierunki od losowego
 * przesunięcia), walidowany jak lądowanie Mignięcia: osiągalny od gracza po ciągłej podłodze, z miejscem
 * na sylwetkę. Null, gdy żaden punkt nie przechodzi.
 */
export function pickHatch(
  deps: EnemyDependencies,
  rng: Rng,
  cfg: BurrowConfig,
  playerFeet: Vec3,
  samples: number,
  rings: number,
  options: Parameters<typeof landingFeet>[3],
): Vec3 | null {
  const offset = rng.float(0, Math.PI * 2);
  const valid: Vec3[] = [];
  for (let r = 0; r < rings; r++) {
    const radius =
      rings === 1
        ? (cfg.minRangeM + cfg.maxRangeM) / 2
        : cfg.minRangeM + ((cfg.maxRangeM - cfg.minRangeM) * r) / (rings - 1);
    for (let i = 0; i < samples; i++) {
      const angle = offset + (i * Math.PI * 2) / samples;
      const point = {
        x: playerFeet.x + Math.sin(angle) * radius,
        y: playerFeet.y,
        z: playerFeet.z + Math.cos(angle) * radius,
      };
      const feet = landingFeet(deps, playerFeet, point, options);
      if (feet) valid.push(feet);
    }
  }
  return valid.length > 0 ? rng.pick(valid) : null;
}

/**
 * Kierunek uniku w bok (prostopadle do osi gracz–wróg): wolna strona losowana przez `Rng`, a gdy obie
 * wolne — losowa; null, gdy żadna nie ma `distanceM` + `probeM` prześwitu.
 */
export function pickDodgeDir(
  deps: EnemyDependencies,
  rng: Rng,
  from: Vec3,
  player: Vec3,
  distanceM: number,
  probeM: number,
  liftY: number,
): { x: number; z: number } | null {
  const ax = from.x - player.x;
  const az = from.z - player.z;
  const length = Math.hypot(ax, az) || 1;
  const side = { x: -az / length, z: ax / length };
  const sign = rng.chance(0.5) ? 1 : -1;
  for (const s of [sign, -sign]) {
    const dir = { x: side.x * s, z: side.z * s };
    const end = {
      x: from.x + dir.x * (distanceM + probeM),
      y: from.y + liftY,
      z: from.z + dir.z * (distanceM + probeM),
    };
    if (clearWorld(deps, { ...from, y: from.y + liftY }, end)) return dir;
  }
  return null;
}

/** Czy punkt stóp gracza jest w pasie fali o promieniu `waveM` i grubości `bandM` (poziomo). */
export function inWaveBand(
  origin: Vec3,
  point: Vec3,
  waveM: number,
  bandM: number,
): boolean {
  return (
    Math.abs(Math.hypot(point.x - origin.x, point.z - origin.z) - waveM) <=
    bandM / 2
  );
}
