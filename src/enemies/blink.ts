import type { Vec3 } from '../core/math';
import { clearWorld } from './tactics';
import type { EnemyDependencies } from './types';

/**
 * Teleport Mignięcia (B-Z17): wybór punktu za plecami gracza i warunek „gracz patrzy”.
 * Walidacja punktu idzie przez świat fizyczny (nawigacji nie ma w `EnemyDependencies`): linia od gracza
 * bez ściany, podłoże pod punktem i prześwit nad głową.
 */
export interface LandingOptions {
  /** Kąty (stopnie) próbowane kolejno od kierunku „za plecami”; dodatni = w prawo od gracza. */
  anglesDeg: readonly number[];
  /** Promień drugiego przebiegu = `behindM * shrink`. */
  shrink: number;
  groundProbeM: number;
  /** Wysokość środka tułowia (promienie liczone na tej wysokości) i wysokość całego wroga. */
  centerY: number;
  heightM: number;
}

/** Kierunek, w którym patrzy gracz (poziomy, jednostkowy); brak danych daje null. */
export function playerForward(
  deps: EnemyDependencies,
  target: { yaw?: number },
): { x: number; z: number } | null {
  const forward = deps.targetForward?.();
  if (forward && Math.hypot(forward.x, forward.z) > 1e-6) {
    const length = Math.hypot(forward.x, forward.z);
    return { x: forward.x / length, z: forward.z / length };
  }
  if (target.yaw !== undefined)
    return { x: -Math.sin(target.yaw), z: -Math.cos(target.yaw) };
  return null;
}

/** Czy gracz ma wroga w stożku widzenia (`gazeDot` = cos połowy kąta). */
export function playerLooksAt(
  forward: { x: number; z: number } | null,
  player: Vec3,
  enemy: Vec3,
  gazeDot: number,
): boolean {
  if (!forward) return false;
  const dx = enemy.x - player.x,
    dz = enemy.z - player.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return true;
  return (dx * forward.x + dz * forward.z) / length >= gazeDot;
}

/** Punkt (stopy) za plecami gracza w odległości `radius`, obrócony o `angleDeg` od tyłu. */
export function behindPoint(
  player: Vec3,
  forward: { x: number; z: number },
  radius: number,
  angleDeg: number,
): Vec3 {
  const a = (angleDeg * Math.PI) / 180;
  // Tył = -forward; obrót o kąt wokół osi Y (dodatni = w prawo gracza).
  const bx = -forward.x,
    bz = -forward.z;
  const cos = Math.cos(a),
    sin = Math.sin(a);
  return {
    x: player.x + (bx * cos - bz * sin) * radius,
    y: player.y,
    z: player.z + (bx * sin + bz * cos) * radius,
  };
}

/**
 * Czy w punkcie da się stanąć: widoczny od `player` (jego stopy), z podłożem pod stopami i miejscem
 * nad głową. Punkt i `player` to pozycje stóp.
 */
export function validLanding(
  deps: EnemyDependencies,
  player: Vec3,
  point: Vec3,
  options: Pick<LandingOptions, 'groundProbeM' | 'centerY' | 'heightM'>,
): boolean {
  const lift = options.centerY;
  const from = { x: player.x, y: player.y + lift, z: player.z };
  const mid = { x: point.x, y: point.y + lift, z: point.z };
  if (!clearWorld(deps, from, mid)) return false;
  if (!clearWorld(deps, mid, { ...mid, y: point.y + options.heightM }))
    return false;
  // Pod punktem musi być podłoże: promień w dół trafia w geometrię.
  return !clearWorld(deps, mid, { ...mid, y: point.y - options.groundProbeM });
}

/** Najlepszy poprawny punkt lądowania za plecami gracza; null, gdy żaden nie przechodzi walidacji. */
export function pickLanding(
  deps: EnemyDependencies,
  player: Vec3,
  forward: { x: number; z: number },
  behindM: number,
  options: LandingOptions,
): Vec3 | null {
  for (const radius of [behindM, behindM * options.shrink])
    for (const angle of options.anglesDeg) {
      const point = behindPoint(player, forward, radius, angle);
      if (validLanding(deps, player, point, options)) return point;
    }
  return null;
}
