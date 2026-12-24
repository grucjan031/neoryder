import type { Vec3 } from '../core/math';
import type { HubLayout } from './hubSchema';

export type HubRoom = NonNullable<HubLayout['rooms']>[number];
type Rect = HubRoom['rect'];

const inside = (r: Rect, x: number, z: number): boolean =>
  x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Pomieszczenie, w którym leży punkt; `null` = hala. */
export const hubRoomAt = (
  rooms: readonly HubRoom[],
  x: number,
  z: number,
): HubRoom | null => rooms.find(({ rect }) => inside(rect, x, z)) ?? null;

/** Drzwi `next` widać przez drzwi `via` z punktu `eye` (rzut na podłogę, z zapasem). */
function seenThrough(eye: Vec3, via: HubRoom, next: HubRoom): boolean {
  const alongX = via.door.x1 - via.door.x0 > via.door.z1 - via.door.z0;
  const [lo, hi] = alongX
    ? [via.door.x0, via.door.x1]
    : [via.door.z0, via.door.z1];
  // Próg od strony hali: dalej od środka pomieszczenia.
  const middle = alongX
    ? (via.rect.z0 + via.rect.z1) / 2
    : (via.rect.x0 + via.rect.x1) / 2;
  const [near, far] = alongX
    ? [via.door.z0, via.door.z1]
    : [via.door.x0, via.door.x1];
  const plane = Math.abs(near - middle) > Math.abs(far - middle) ? near : far;
  const from = alongX ? eye.z : eye.x;
  let min = Infinity;
  let max = -Infinity;
  for (const x of [next.door.x0, next.door.x1])
    for (const z of [next.door.z0, next.door.z1]) {
      const to = alongX ? z : x;
      const t = (plane - from) / (to - from);
      // Drzwi obok, w tej samej ścianie: promień nie wraca do pomieszczenia.
      if (!(t >= 0 && t <= 1)) continue;
      const at = alongX ? eye.x + (x - eye.x) * t : eye.z + (z - eye.z) * t;
      min = Math.min(min, at);
      max = Math.max(max, at);
    }
  return min <= hi && max >= lo;
}

/**
 * Które pomieszczenia trzeba rysować: to, w którym stoi oko, oraz te, których drzwi są w kadrze
 * i nie zasłaniają ich ściany pomieszczenia, w którym stoi oko.
 */
export function visibleHubRooms(
  rooms: readonly HubRoom[],
  eye: Vec3,
  doorInView: (room: HubRoom) => boolean,
): ReadonlySet<string> {
  const here = hubRoomAt(rooms, eye.x, eye.z);
  const parentOf = (room: HubRoom): HubRoom | undefined =>
    room.parent === undefined
      ? undefined
      : rooms.find(({ id }) => id === room.parent);
  const home = here && parentOf(here);
  const seen = (room: HubRoom): boolean => {
    if (room === here) return true;
    // Z pokoju w głębi widać sąsiada przez własne drzwi, a resztę dopiero przez jego drzwi.
    if (room === home) return doorInView(here!);
    if (!doorInView(room)) return false;
    const parent = parentOf(room);
    if (parent && parent === here) return true;
    if (parent && !seen(parent)) return false;
    return [parent, home, here].every(
      (via) => !via || via === room || seenThrough(eye, via, room),
    );
  };
  return new Set(rooms.filter(seen).map(({ id }) => id));
}
