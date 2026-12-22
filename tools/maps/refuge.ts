/** Szybka powtórka sprawdzenia azylów: zapisane chody gracza kontra bieżąca nawigacja wrogów. */
import { tuning } from '../../src/core/tuning';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

type P = { x: number; y: number; z: number };

/** Miejsca, do których gracz dochodzi, a droga wroga kończy się ponad `reachM` dalej. */
export function refuges(id: string, walked: P[], reachM = 2, nudge?: number) {
  const room = roomDefinitions.get(id)!;
  const from = performance.now();
  const nav = new ArenaNavigation(
    room,
    nudge === undefined
      ? tuning
      : { ...tuning, arena: { ...tuning.arena, navNudgeCells: nudge } },
  );
  const buildMs = performance.now() - from;
  let none = 0;
  const spots = walked.filter((p) => {
    const path = nav.path(room.playerSpawn, p);
    const last = path.at(-2);
    if (!last) none++;
    return (
      !last ||
      Math.hypot(last.x - p.x, last.z - p.z) > reachM ||
      Math.abs(last.y - p.y) > 1.2
    );
  });
  const left = new Set(spots);
  const groups: P[][] = [];
  for (const first of spots) {
    if (!left.delete(first)) continue;
    const group = [first];
    for (const a of group)
      for (const b of left)
        if (Math.hypot(a.x - b.x, a.z - b.z) < 1.5 && Math.abs(a.y - b.y) < 1) {
          left.delete(b);
          group.push(b);
        }
    groups.push(group);
  }
  return {
    buildMs,
    count: spots.length,
    none,
    groups: groups.sort((a, b) => b.length - a.length),
  };
}

/** Mapa ASCII siatki: `.` komórka połączona ze startem, `x` odcięta wyspa, spacja brak komórki. */
export function navPlan(
  id: string,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
): string[] {
  const room = roomDefinitions.get(id)!;
  const nav = new ArenaNavigation(room);
  const cell = room.arena!.navigationCellM;
  const rows: string[] = [];
  for (let z = z0 + cell / 2; z < z1; z += cell) {
    let row = `${(z - cell / 2).toFixed(1).padStart(6)} `;
    for (let x = x0 + cell / 2; x < x1; x += cell) {
      const at = nav.path({ x, y, z }, { x, y, z })[0];
      const inside =
        at &&
        Math.abs(at.x - x) < cell / 2 &&
        Math.abs(at.z - z) < cell / 2 &&
        Math.abs(at.y - y) < 0.4;
      row += !inside
        ? ' '
        : nav.path(room.playerSpawn, { x, y, z }).length
          ? '.'
          : 'x';
    }
    rows.push(row);
  }
  return rows;
}
