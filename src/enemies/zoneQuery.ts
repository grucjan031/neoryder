import type { Enemy } from './types';

export interface ZoneMove {
  id: number;
  kind: 'zone';
  phase:
    | 'barrier'
    | 'barrierDown'
    | 'emitter'
    | 'laser'
    | 'lock'
    | 'nullZone'
    | 'absorb';
  t: number;
  x: number;
  z: number;
  /** Wartość pomocnicza: ładunek zbiornika 0..1, postęp blokady lasera 0..1, czas do odbudowy bariery. */
  value?: number;
}

/**
 * Zapytanie debug `enemyMoves` (B-Z20): bariera Bastionu (`barrier` stoi i blokuje, `barrierDown` zdjęta po
 * zniszczeniu emitera, `emitter` punkt emitera), laser Znacznika (`laser`, `lock` po zablokowaniu), strefa
 * Zagłuszacza (`nullZone`, gdy gracz w środku) i zbiornik Pochłaniacza (`absorb`, `value` = ładunek).
 * Rzut Kolosa i oddawanie ładunku Pochłaniacza idą jako zwykły `move` (`throw`, `release`).
 */
export function zoneMoves(
  forEach: (cb: (enemy: Enemy) => void) => void,
): ZoneMove[] {
  const moves: ZoneMove[] = [];
  forEach((enemy) => {
    const s = enemy.current;
    if (s.state === 'dead' || !s.zone) return;
    const { barrier, laser, nullZone, absorb } = s.zone;
    const base = { id: enemy.id, kind: 'zone' as const, t: s.stateTimeS };
    if (barrier) {
      moves.push({
        ...base,
        phase: barrier.downS > 0 ? 'barrierDown' : 'barrier',
        x: barrier.center.x,
        z: barrier.center.z,
        value: barrier.downS,
      });
      moves.push({
        ...base,
        phase: 'emitter',
        x: barrier.emitter.at.x,
        z: barrier.emitter.at.z,
        value: barrier.emitter.health,
      });
    }
    if (laser?.on)
      moves.push({
        ...base,
        phase: laser.progress >= 1 ? 'lock' : 'laser',
        x: laser.to.x,
        z: laser.to.z,
        value: laser.progress,
      });
    if (nullZone?.inside)
      moves.push({
        ...base,
        phase: 'nullZone',
        x: s.position.x,
        z: s.position.z,
      });
    if (absorb && absorb.charge > 0)
      moves.push({
        ...base,
        phase: 'absorb',
        x: s.position.x,
        z: s.position.z,
        value: absorb.charge,
      });
  });
  return moves;
}
