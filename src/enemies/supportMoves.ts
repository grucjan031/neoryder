import type { Enemy } from './types';

export interface SupportMove {
  id: number;
  kind: 'support';
  phase: string;
  t: number;
  x: number;
  z: number;
}

/**
 * Zapytanie debug `enemyMoves` (B-Z15): faza wsparcia każdego żywego wroga, żeby w kilka sekund
 * trafić w klatkę zapowiedzi (`cast`, `shield`, `aura`, `summon`, `deploy`, `screen`, `screenOff`).
 * `t` to postęp 0..1 (przyzwanie, stawianie), pozostała wytrzymałość tarczy 0..1 albo liczba wzmocnionych.
 */
export function supportMoves(
  forEach: (cb: (enemy: Enemy) => void) => void,
): SupportMove[] {
  const moves: SupportMove[] = [];
  forEach((enemy) => {
    const support = enemy.current.support;
    if (!support || enemy.current.state === 'dead') return;
    const base = {
      id: enemy.id,
      kind: 'support' as const,
      x: enemy.current.position.x,
      z: enemy.current.position.z,
    };
    if (support.deploy)
      moves.push({ ...base, phase: 'deploy', t: support.deploy.progress });
    else if (support.summon)
      moves.push({ ...base, phase: 'summon', t: support.summon.progress });
    else if (support.shield)
      moves.push({
        ...base,
        phase: support.shield.hp > 0 ? 'shield' : 'cast',
        t:
          support.shield.maxHp > 0
            ? support.shield.hp / support.shield.maxHp
            : 0,
      });
    else if (support.aura)
      moves.push({ ...base, phase: 'aura', t: support.aura.targets.length });
    else if (support.screen)
      moves.push({
        ...base,
        phase: support.screen.off ? 'screenOff' : 'screen',
        t: support.screen.anchor === null ? 0 : 1,
      });
  });
  return moves;
}
