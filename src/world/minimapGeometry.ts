import type { Vec3 } from '../core/math';

/** Obrót punktu kwaternionem bez alokacji obiektów three. */
export function rotatePoint(
  q: { x: number; y: number; z: number; w: number },
  x: number,
  y: number,
  z: number,
): Vec3 {
  const tx = 2 * (q.y * z - q.z * y),
    ty = 2 * (q.z * x - q.x * z),
    tz = 2 * (q.x * y - q.y * x);
  return {
    x: x + q.w * tx + q.y * tz - q.z * ty,
    y: y + q.w * ty + q.z * tx - q.x * tz,
    z: z + q.w * tz + q.x * ty - q.y * tx,
  };
}

export interface MarkPlace {
  /** Położenie na tarczy w jednostkach promienia (−1..1, y w dół). */
  x: number;
  y: number;
  /** Poza zasięgiem: znak stoi na krawędzi, a `angle` (rad, 0 = góra) wskazuje kierunek. */
  outside: boolean;
  angle: number;
  distanceM: number;
}

/** Przesunięcie świata (dx, dz) na tarczę obróconą o `yaw`; poza zasięgiem na krawędź `edge`. */
export function placeMark(
  dx: number,
  dz: number,
  yaw: number,
  rangeM: number,
  edge: number,
  out: MarkPlace,
): MarkPlace {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const x = dx * cos - dz * sin,
    y = dx * sin + dz * cos;
  const distanceM = Math.hypot(x, y);
  out.distanceM = distanceM;
  out.angle = distanceM > 0 ? Math.atan2(x, -y) : 0;
  out.outside = distanceM > rangeM * edge;
  const scale = out.outside ? edge / distanceM : 1 / rangeM;
  out.x = x * scale;
  out.y = y * scale;
  return out;
}

/** Piętro względem gracza: 1 wyżej, −1 niżej, 0 to samo. */
export function storey(dy: number, gapM: number): -1 | 0 | 1 {
  return dy > gapM ? 1 : dy < -gapM ? -1 : 0;
}

interface MarkedEnemy {
  readonly removed: boolean;
  readonly perception?: { readonly state: string };
  readonly current: {
    readonly state: string;
    readonly cloak?: { readonly hidden: boolean };
    readonly duel?: { readonly hidden?: boolean };
  };
}

/**
 * Co minimapa może zdradzić: nie pokazuje martwych, ukrytych kamuflażem lub teleportem ani
 * strażników, którzy jeszcze nie podnieśli alarmu. Kopie Iluzjonisty wyglądają jak oryginał.
 */
export function revealed(enemy: MarkedEnemy): boolean {
  const { state, cloak, duel } = enemy.current;
  return (
    !enemy.removed &&
    state !== 'dead' &&
    !cloak?.hidden &&
    !duel?.hidden &&
    (!enemy.perception || enemy.perception.state === 'alerted')
  );
}
