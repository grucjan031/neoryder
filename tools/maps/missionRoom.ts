/**
 * Poziom misji jako pokój dla sondy gracza: te same bryły i dekoracje, bez bramek (sonda przechodzi
 * całą trasę), skryptów i wrogów. `seeds` to miejsca, od których gracz zaczyna albo wznawia misję.
 */
import { levelDefinitions } from '../../src/world/levels';
import type { RoomDefinition } from '../../src/world/roomSchema';

type P = { x: number; y: number; z: number };

/** Id misji (`m07`) albo pełne id poziomu (`m07-nocny-dyzur`). */
export function missionRoom(
  id: string,
): { room: RoomDefinition; seeds: P[] } | null {
  const level = [...levelDefinitions.values()].find(
    (l) => l.id === id || l.id.startsWith(`${id}-`),
  );
  if (!level) return null;
  const {
    gates,
    encounters,
    checkpoints = [],
    ...rest
  } = structuredClone(level);
  void gates;
  void encounters;
  const room = {
    ...rest,
    type: 'boss',
    spawnPoints: [level.playerSpawn],
    // Drzwi wymagane przez `RoomScene`, poza poziomem.
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: { x: 0, y: -400, z: 0 },
        size: { x: 1, y: 1, z: 1 },
      },
    ],
  } as unknown as RoomDefinition;
  return { room, seeds: checkpoints.map((c) => c.position) };
}
