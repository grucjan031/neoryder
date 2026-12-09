import type { Enemy } from './types';

export interface ReachMove {
  id: number;
  kind: 'reach';
  phase: 'flame' | 'netWindup' | 'netFlight';
  t: number;
  x: number;
  z: number;
}

/**
 * Zapytanie debug `enemyMoves` (B-Z19): strzelcy zasięgowi. Miotacz — `flame` (stożek ognia aktywny),
 * Łapacz — `netWindup` (zapowiedź rzutu) i `netFlight` (sieć w locie, `x`/`z` = jej położenie).
 * Hak, unik, właz i fala idą jako zwykły `move` (`pull`, `dodge`, `burrow`, `shockwave`).
 */
export function reachMoves(
  forEach: (cb: (enemy: Enemy) => void) => void,
): ReachMove[] {
  const moves: ReachMove[] = [];
  forEach((enemy) => {
    const s = enemy.current;
    if (s.state === 'dead' || !s.reach) return;
    const { flame, net } = s.reach;
    const base = { id: enemy.id, kind: 'reach' as const, t: s.stateTimeS };
    if (flame?.on)
      moves.push({ ...base, phase: 'flame', x: s.position.x, z: s.position.z });
    if (net?.windup)
      moves.push({
        ...base,
        phase: 'netWindup',
        x: s.position.x,
        z: s.position.z,
      });
    if (net?.flight)
      moves.push({
        ...base,
        phase: 'netFlight',
        x: net.flight.x,
        z: net.flight.z,
      });
  });
  return moves;
}
