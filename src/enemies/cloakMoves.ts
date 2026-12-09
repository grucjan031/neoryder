import type { Enemy } from './types';

export interface CloakMove {
  id: number;
  kind: 'cloak';
  phase: string;
  t: number;
  x: number;
  z: number;
}

/**
 * Zapytanie debug `enemyMoves` (B-Z17): ukrycie wrogów w jednym miejscu. Cień: `hidden` albo `visible`
 * (`t` = widoczność 0..1). Iluzjonista: `real` (`t` = liczba żywych kopii); kopia: `decoy`.
 * Teleport Mignięcia raportuje zwykłe `move` (`blink`, `windup` / `gone`).
 */
export function cloakMoves(
  forEach: (cb: (enemy: Enemy) => void) => void,
): CloakMove[] {
  const living: Enemy[] = [];
  forEach((enemy) => {
    if (enemy.definition.decoy && enemy.current.state !== 'dead')
      living.push(enemy);
  });
  const moves: CloakMove[] = [];
  forEach((enemy) => {
    const d = enemy.definition;
    const s = enemy.current;
    if (s.state === 'dead') return;
    const base = {
      id: enemy.id,
      kind: 'cloak' as const,
      x: s.position.x,
      z: s.position.z,
    };
    if (d.cloak && s.cloak)
      moves.push({
        ...base,
        phase: s.cloak.hidden ? 'hidden' : 'visible',
        t: s.cloak.alpha,
      });
    else if (d.decoys) moves.push({ ...base, phase: 'real', t: living.length });
    else if (d.decoy) moves.push({ ...base, phase: 'decoy', t: 1 });
  });
  return moves;
}
