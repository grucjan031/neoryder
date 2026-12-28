import { Rng } from '../core/rng';

/** Tyle map zostaje do losowania w małej puli (np. bossów), choćby kolejka była dłuższa. */
const MIN_CHOICES = 2;
/** Górny limit kolejki w zapisie; z zapasem ponad wszystkie mapy walki i bossów. */
export const MAX_RECENT_ROOMS = 64;

/** Dopisuje mapę na koniec kolejki ostatnio granych; ponowna wizyta przesuwa ją na koniec. */
export function rememberRoom(
  rooms: readonly string[],
  roomId: string,
): string[] {
  return [...rooms.filter((id) => id !== roomId), roomId].slice(
    -MAX_RECENT_ROOMS,
  );
}

/**
 * Wybór pokoi dla kolejnych węzłów ścieżki runu bez powtórek w obrębie runu.
 * `candidatesFor` zwraca posortowaną po id listę kandydatów węzła (dla węzła
 * `fixed` jednoelementową). Najpierw losowane są pokoje jeszcze nieużyte na
 * ścieżce; gdy pula się wyczerpie — wszystkie poza pokojem poprzedniego węzła;
 * gdy i to nic nie zostawia — cała pula. Losowanie: ten sam fork
 * `room-layout:<nodeId>` co bez reguły. `history` to kolejka map z poprzednich runów
 * (najnowsza na końcu): ostatnie `history.window` map z puli węzła odpada, ale zawsze zostają
 * co najmniej `MIN_CHOICES` mapy. Wynik zależy wyłącznie od seeda, ścieżki i kolejki.
 */
export function pickRoomChain(
  seed: string | number,
  nodeIds: readonly string[],
  candidatesFor: (nodeId: string) => readonly string[],
  history: { rooms: readonly string[]; window: number } = {
    rooms: [],
    window: 0,
  },
): string[] {
  const rng = new Rng(seed);
  const picked: string[] = [];
  for (const [index, nodeId] of nodeIds.entries()) {
    const previous = index > 0 ? picked[index - 1] : undefined;
    const all = candidatesFor(nodeId);
    const unused = all.filter((id) => !picked.includes(id));
    const notPrevious = all.filter((id) => id !== previous);
    const base = unused.length
      ? unused
      : notPrevious.length
        ? notPrevious
        : all;
    const blocked = Math.min(history.window, all.length - MIN_CHOICES);
    const recent =
      blocked > 0
        ? [...history.rooms, ...picked]
            .reduce(rememberRoom, [] as string[])
            .filter((id) => all.includes(id))
            .slice(-blocked)
        : [];
    const fresh = base.filter((id) => !recent.includes(id));
    const room = rng
      .fork(`room-layout:${nodeId}`)
      .pick(fresh.length ? fresh : base);
    picked.push(room);
  }
  return picked;
}

/** Ścieżka do bieżącego węzła: `visited` do niego włącznie (bieżący dopisany, gdy go brak). */
export function pathToNode(
  visited: readonly string[],
  currentNodeId: string,
): string[] {
  const index = visited.indexOf(currentNodeId);
  return index >= 0 ? visited.slice(0, index + 1) : [...visited, currentNodeId];
}
