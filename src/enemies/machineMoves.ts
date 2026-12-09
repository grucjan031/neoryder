import type { Enemy } from './types';

export interface MachineMove {
  id: number;
  kind: 'machine';
  phase: string;
  t: number;
  x: number;
  z: number;
}

/**
 * Zapytanie debug `enemyMoves` (B-Z18): maszyny w jednym miejscu. Wieżyczka laserowa: `warning`
 * (cienka linia), `beam` (wiązka), `overheat` (przerwa), `t` = czas w fazie. Mech-strażnik: `salvo`
 * (zapowiedź i ogień rakiet), `radiators` (`t` = liczba żywych chłodnic), `overheat` (`t` = pozostały czas).
 * Kula roju: `downed` po EMP. Skok Pająka idzie jako zwykły `move` (`hop`, `windup` / `air` / `recover`).
 */
export function machineMoves(
  forEach: (cb: (enemy: Enemy) => void) => void,
): MachineMove[] {
  const moves: MachineMove[] = [];
  forEach((enemy) => {
    const s = enemy.current;
    if (s.state === 'dead' || !s.machine) return;
    const base = {
      id: enemy.id,
      kind: 'machine' as const,
      x: s.position.x,
      z: s.position.z,
    };
    const { beam, radiators, downed } = s.machine;
    if (beam)
      moves.push({
        ...base,
        phase: beam.on
          ? 'beam'
          : beam.warning
            ? 'warning'
            : s.state === 'cooldown'
              ? 'overheat'
              : 'idle',
        t: s.stateTimeS,
      });
    if (radiators)
      moves.push({
        ...base,
        phase:
          radiators.overheatS > 0
            ? 'overheat'
            : radiators.salvo
              ? 'salvo'
              : 'radiators',
        t:
          radiators.overheatS > 0
            ? radiators.overheatS
            : radiators.alive.filter(Boolean).length,
      });
    if (downed) moves.push({ ...base, phase: 'downed', t: s.stateTimeS });
  });
  return moves;
}
