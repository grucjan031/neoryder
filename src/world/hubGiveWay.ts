import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';

/**
 * Ile metrów wolnej podłogi ma `who` od punktu `from` w kierunku (dx, dz), najwyżej `reach`. Pyta fizykę scena;
 * `who` pozwala jej pominąć własną bryłę tej osoby.
 */
export type FreeFloor<T> = (
  who: T,
  from: Readonly<Vec3>,
  dx: number,
  dz: number,
  reach: number,
) => number;

/** Odsunięcie od swojego miejsca albo od trasy (m). */
export interface Shift {
  x: number;
  z: number;
}

/** Mijanie gracza przez idącego: którą stroną (+1 = lewa) i czy przed nim stanął. Serializowalne. */
export interface Passing {
  side: -1 | 0 | 1;
  halted: boolean;
  /** Ile sekund stoi z powodu gracza: po chwili próbuje drugiej strony. */
  stuckS: number;
}

export const freshPassing = (): Passing => ({
  side: 0,
  halted: false,
  stuckS: 0,
});

/** Odchylenia od kierunku „prosto od gracza”, gdy za plecami jest ściana (rad). */
const TURNS = [0, 0.7, -0.7, 1.3, -1.3] as const;
/** Mniejsza korzyść nie jest warta zmiany strony (m). */
const SWITCH_M = 0.15;
/** Tak blisko bryły gracza i osoby już na siebie zachodzą (m). */
const INSIDE_M = 0.4;
/** Po tylu sekundach postoju przed graczem próbuje go obejść z drugiej strony. */
const PATIENCE_S = 1.2;

/** Przesuwa `shift` ku celowi z ograniczoną prędkością; zwraca przebytą drogę (m). */
export function easeShift(
  shift: Shift,
  target: Readonly<Shift>,
  maxM: number,
): number {
  const dx = target.x - shift.x;
  const dz = target.z - shift.z;
  const left = Math.hypot(dx, dz);
  if (left < 1e-4) return 0;
  const k = Math.min(1, maxM / left);
  shift.x += dx * k;
  shift.z += dz * k;
  return left * k;
}

/**
 * Stojący robi miejsce: cel odsunięcia od `home`, przy którym gracza dzieli od niego `crowdClearM`. Wraca dopiero,
 * gdy gracz odejdzie o `crowdReturnM` dalej, więc na granicy nikt nie drga.
 */
export function standAside(
  home: Readonly<Vec3>,
  shift: Readonly<Shift>,
  player: Readonly<Vec3>,
  t: Tuning['hub'],
  free: (dx: number, dz: number, reach: number) => number,
): Shift {
  let dx = home.x - player.x;
  let dz = home.z - player.z;
  const away = Math.hypot(dx, dz);
  if (away >= t.crowdClearM + t.crowdReturnM) return { x: 0, z: 0 };
  const now = Math.hypot(dx + shift.x, dz + shift.z);
  // Już zszedł z drogi: nie szuka lepszego miejsca przy każdym ruchu gracza.
  if (away >= t.crowdClearM || (now >= t.crowdClearM && now > away))
    return { ...shift };
  if (away < 0.05) {
    dx = shift.x;
    dz = shift.z || 1;
  }
  const length = Math.hypot(dx, dz);
  dx /= length;
  dz /= length;
  let best = { x: 0, z: 0 };
  let bestM = away;
  for (const turn of TURNS) {
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    const x = dx * cos + dz * sin;
    const z = dz * cos - dx * sin;
    const reach = Math.min(
      t.crowdStepMaxM,
      Math.sqrt(t.crowdClearM ** 2 - (away * sin) ** 2) - away * cos,
    );
    const step = Math.min(reach, free(x, z, reach));
    const gap = Math.hypot(
      home.x + x * step - player.x,
      home.z + z * step - player.z,
    );
    if (gap > bestM + 0.02) {
      bestM = gap;
      best = { x: x * step, z: z * step };
    }
    if (bestM >= t.crowdClearM - SWITCH_M) break;
  }
  return best;
}

export interface PassPlan {
  /** Docelowe odsunięcie w lewo od trasy (m). */
  lateral: number;
  /** Odstęp od gracza po tym odsunięciu (m, w poprzek trasy); nieskończony, gdy gracz nie stoi na drodze. */
  gapM: number;
  /** Jak daleko przed idącym jest gracz, licząc wzdłuż trasy (m). */
  aheadM: number;
}

/**
 * Idący obchodzi gracza łukiem: wybiera stronę, po której zmieści `crowdClearM`, i trzyma się jej, dopóki go nie
 * minie. (`hx`, `hz`) to jednostkowy kierunek trasy.
 */
export function passAside(
  at: Readonly<Vec3>,
  hx: number,
  hz: number,
  player: Readonly<Vec3>,
  passing: Passing,
  /** Zasięg patrzenia w przód, w tył (długość zespołu) i odcinek prosto do najbliższego zakrętu (m). */
  range: { lookM: number; behindM: number; straightM: number },
  t: Tuning['hub'],
  free: (from: Readonly<Vec3>, dx: number, dz: number, reach: number) => number,
): PassPlan {
  const px = player.x - at.x;
  const pz = player.z - at.z;
  const aheadM = px * hx + pz * hz;
  // Lewa strona idącego.
  const lx = hz;
  const lz = -hx;
  const lateral = px * lx + pz * lz;
  const none = { lateral: 0, gapM: Infinity, aheadM };
  if (
    aheadM < -range.behindM ||
    aheadM > range.lookM ||
    Math.abs(lateral) > t.crowdClearM + t.crowdAsideMaxM ||
    (passing.side === 0 && Math.abs(lateral) >= t.crowdClearM)
  ) {
    passing.side = 0;
    return none;
  }
  const next = Math.min(0.7, range.straightM);
  const option = (side: -1 | 1): PassPlan => {
    const wanted = lateral + side * t.crowdClearM;
    // Trasa sama biegnie dość daleko po tej stronie.
    if (wanted * side <= 0)
      return { lateral: 0, gapM: Math.abs(lateral), aheadM };
    const reach = Math.min(wanted * side, t.crowdAsideMaxM);
    const [x, z] = [lx * side, lz * side];
    const step = Math.min(
      reach,
      free(at, x, z, reach),
      free({ x: at.x + hx * next, y: at.y, z: at.z + hz * next }, x, z, reach),
    );
    return { lateral: step * side, gapM: step - lateral * side, aheadM };
  };
  const chosen = passing.side !== 0;
  const side = passing.side || (lateral > 0 ? -1 : 1);
  let plan = option(side);
  passing.side = side;
  // W trakcie mijania trzyma się swojej strony; zmienia ją dopiero, gdy utknął.
  if (chosen ? passing.stuckS > PATIENCE_S : plan.gapM < t.crowdNarrowM) {
    passing.stuckS = 0;
    const other = option(side === 1 ? -1 : 1);
    if (
      chosen ? other.gapM >= t.crowdTouchM : other.gapM > plan.gapM + SWITCH_M
    ) {
      plan = other;
      passing.side = side === 1 ? -1 : 1;
    }
  }
  return plan;
}

/** Czy stanąć: gracz jest tuż przed idącym, a ten jeszcze nie zszedł mu z drogi. */
export function mustHalt(
  plan: PassPlan,
  shifted: number,
  playerLateral: number,
  passing: Passing,
  reachM: number,
  t: Tuning['hub'],
): boolean {
  // W ciasnym przejściu wystarcza tyle, ile się w nim mieści.
  const enough = Math.max(
    t.crowdTouchM,
    Math.min(t.crowdNarrowM, plan.gapM - 0.03),
  );
  const gap = Math.abs(playerLateral - shifted);
  passing.halted =
    Math.hypot(gap, plan.aheadM) > INSIDE_M &&
    plan.aheadM > -0.1 &&
    plan.aheadM < reachM + t.crowdYieldM + (passing.halted ? 0.3 : 0) &&
    gap < enough;
  return passing.halted;
}

/**
 * Nikt nie wchodzi w gracza ani go nie przepycha: osoba bliżej niż `crowdKeepM` odsuwa się na ten odstęp, najwyżej
 * o `maxM` w tym kroku, ślizgając się wokół niego. Gdy nie ma dokąd, może tylko się oddalać; `false` = krok przepada.
 */
export function keepOff(
  base: Readonly<Vec3>,
  shift: Shift,
  /** Położenie osoby względem punktu na trasie razem z odsunięciem (dla zespołu: jego skrajny człowiek). */
  offset: Readonly<Shift>,
  /** Jak daleko od gracza była przed tym krokiem. */
  beforeM: number,
  player: Readonly<Vec3>,
  maxM: number,
  t: Tuning['hub'],
  free: (dx: number, dz: number, reach: number) => number,
): boolean {
  const dx = base.x + shift.x + offset.x - player.x;
  const dz = base.z + shift.z + offset.z - player.z;
  const now = Math.hypot(dx, dz);
  const wanted = Math.min(t.crowdKeepM, Math.max(now, beforeM + maxM));
  if (now >= wanted - 1e-6 || now < 1e-3) return true;
  const push = (wanted - now) / now;
  const { x, z } = shift;
  shift.x += dx * push;
  shift.z += dz * push;
  const reach = Math.hypot(shift.x, shift.z);
  if (
    reach < 1e-3 ||
    // Nie odchodzi za daleko od trasy, choćby gracz szedł za nim krok w krok.
    (reach <= t.crowdAsideMaxM + 0.4 &&
      free(shift.x / reach, shift.z / reach, reach) >= reach - 0.03)
  )
    return true;
  shift.x = x;
  shift.z = z;
  // Kto znalazł się w graczu po teleportacji, wychodzi z niego dowolną stroną.
  return now >= beforeM - 1e-4 || beforeM < INSIDE_M;
}
