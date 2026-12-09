import type { Vec3 } from '../core/math';

/** Kapsuła celu: środek, wysokość całkowita i promień (jak `getTarget()` gracza). */
export interface BeamTargetBox {
  position: Vec3;
  height: number;
  radius: number;
}

/**
 * Czy pozioma wiązka (B-Z18) o początku `origin` (wysokość wiązki = `origin.y`), kierunku `yaw`,
 * długości `lengthM` i grubości `radiusM` dotyka kapsuły celu. Poziomo: odległość osi kapsuły od odcinka
 * wiązki ≤ promień kapsuły + grubość. Pionowo: wiązka musi leżeć w zakresie stopy–czubek, więc
 * kucnięcie albo ślizg (niższa kapsuła) przechodzą pod nią, a skok nad nią.
 */
export function beamHits(
  origin: Vec3,
  yaw: number,
  lengthM: number,
  radiusM: number,
  box: BeamTargetBox,
): boolean {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  const rx = box.position.x - origin.x;
  const rz = box.position.z - origin.z;
  const along = Math.max(0, Math.min(lengthM, rx * dx + rz * dz));
  const miss = Math.hypot(rx - dx * along, rz - dz * along);
  if (miss > box.radius + radiusM) return false;
  const feet = box.position.y - box.height / 2;
  const top = box.position.y + box.height / 2;
  return origin.y + radiusM >= feet && origin.y - radiusM <= top;
}
