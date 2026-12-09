import type { Vec3 } from '../core/math';

/**
 * Stan mechaniki specjalnej Szturmowca (wybuch, doskok, szarża). Serializowalny; widok czyta go
 * do rysowania zapowiedzi (krąg, linia, diody), symulacja do prowadzenia ruchu.
 */
export interface EnemyMoveState {
  kind:
    | 'fuse'
    | 'leap'
    | 'charge'
    | 'blink'
    | 'hop'
    | 'pull'
    | 'dodge'
    | 'burrow'
    | 'shockwave'
    | 'throw'
    | 'release';
  /**
   * `windup`: zapowiedź; `air`: lot doskoku; `run`: bieg szarży; `recover`: bezbronność po lądowaniu;
   * `gone`: Mignięcie po teleporcie, jeszcze niewidoczne. Pająk (`hop`): `windup`, `air`, `recover`.
   * B-Z19: Łańcuchowiec `windup` → `hook` (hak w locie) → `pull` (przyciąganie); Mnich `run` (zryw);
   * Szczur `dive` → `gone` (pod ziemią, znacznik włazu) → `emerge`; Miażdżyciel `windup` → `wave`.
   * B-Z20: Kolos `throw` (`windup`: unosi bryłę); Pochłaniacz `release` (`windup`: zbiornik oddaje wybuch).
   */
  phase:
    | 'windup'
    | 'air'
    | 'run'
    | 'recover'
    | 'gone'
    | 'hook'
    | 'pull'
    | 'dive'
    | 'emerge'
    | 'wave';
  /** Czas w bieżącej fazie, s. */
  t: number;
  durationS: number;
  /** Doskok: punkt startu i lądowania (stopy). Lądowanie śledzi gracza do końca zapowiedzi. */
  from?: Vec3;
  to?: Vec3;
  /** Szarża: kierunek (jednostkowy, poziomy) i przebyta droga. */
  dir?: { x: number; z: number };
  travelledM?: number;
  /** Promień strefy rysowanej na ziemi (wybuch / lądowanie). */
  radiusM?: number;
  /** Szarża: długość linii zapowiedzi. */
  lengthM?: number;
  /** Łańcuchowiec: bieżące położenie haka (koniec łańcucha) w świecie. */
  hook?: Vec3;
  /** Miażdżyciel: promień czoła fali w bieżącej chwili; `radiusM` to promień końcowy (zapowiedź). */
  waveM?: number;
}

export function cloneMove(
  move: EnemyMoveState | undefined,
): EnemyMoveState | undefined {
  if (!move) return undefined;
  return {
    ...move,
    ...(move.from ? { from: { ...move.from } } : {}),
    ...(move.to ? { to: { ...move.to } } : {}),
    ...(move.dir ? { dir: { ...move.dir } } : {}),
    ...(move.hook ? { hook: { ...move.hook } } : {}),
  };
}

/** Pozycja stóp w locie doskoku: ruch poziomy liniowy, wysokość parabolą o wierzchołku `apexM`. */
export function leapPosition(
  from: Vec3,
  to: Vec3,
  elapsedS: number,
  airS: number,
  apexM: number,
): Vec3 {
  const u = Math.max(0, Math.min(1, elapsedS / Math.max(airS, 1e-6)));
  return {
    x: from.x + (to.x - from.x) * u,
    y: from.y + (to.y - from.y) * u + 4 * apexM * u * (1 - u),
    z: from.z + (to.z - from.z) * u,
  };
}

/** Punkt lądowania doskoku: cel, ale nie dalej niż `maxRangeM` od startu. */
export function leapLanding(from: Vec3, target: Vec3, maxRangeM: number): Vec3 {
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const length = Math.hypot(dx, dz);
  const k = length > maxRangeM ? maxRangeM / length : 1;
  return { x: from.x + dx * k, y: from.y, z: from.z + dz * k };
}

/** Czy punkt leży w prostokącie przed wrogiem szarżującym w kierunku `dir`. */
export function inChargePath(
  origin: Vec3,
  dir: { x: number; z: number },
  point: Vec3,
  forwardM: number,
  halfWidthM: number,
): boolean {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const along = dx * dir.x + dz * dir.z;
  const side = Math.abs(dx * dir.z - dz * dir.x);
  return along >= -halfWidthM * 0.5 && along <= forwardM && side <= halfWidthM;
}
