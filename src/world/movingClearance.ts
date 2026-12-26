import type { Vec3 } from '../core/math';

/** Pionowa kapsuła postaci: środek, promień i połowa odcinka między półkulami. */
export interface ClearanceTarget {
  position: Vec3;
  radius: number;
  halfHeight: number;
}

/** Bryła obrócona tylko wokół pionu; `at` to jej środek. */
export interface ClearanceBox {
  at: Vec3;
  half: Vec3;
  yaw?: number;
}

/** Ruch krótszy niż to jest postojem (m). */
const STILL_M = 1e-6;

/**
 * Czy bryła przesuwana o `move` ma postać na drodze. Przed czołem ruchu liczy się odstęp mniejszy niż
 * `leadM`, a na pozostałych osiach dopiero nałożenie głębsze niż `slackM`: kto stoi przy boku skrzydła,
 * nie zatrzymuje go. Stojąca bryła nikomu nie wchodzi w drogę.
 */
export function inTheWay(
  { at, half, yaw = 0 }: ClearanceBox,
  move: Vec3,
  { position: q, radius, halfHeight }: ClearanceTarget,
  slackM: number,
  leadM: number,
): boolean {
  if (Math.hypot(move.x, move.y, move.z) < STILL_M) return false;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const dx = q.x - at.x,
    dz = q.z - at.z;
  const near = (rel: number, along: number, reach: number) => {
    const ahead = Math.abs(along) > STILL_M && rel * along > 0;
    return Math.abs(rel) < reach + (ahead ? leadM : -slackM);
  };
  return (
    near(dx * c - dz * s, move.x * c - move.z * s, half.x + radius) &&
    near(dx * s + dz * c, move.x * s + move.z * c, half.z + radius) &&
    near(q.y - at.y, move.y, half.y + halfHeight + radius)
  );
}
