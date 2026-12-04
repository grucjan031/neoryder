import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run11')!;
const nav = new ArenaNavigation(room);
const centers = [14, 2, -10, -22, -34];

it('z auli można dotrzeć do wyjścia i wszystkich stanowisk posiłków', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const { x, z } of [...room.spawnPoints, exit.position]) {
    const last = nav.path(room.playerSpawn, { x, y: 0, z }).at(-2);
    expect(last, JSON.stringify({ x, z })).toBeDefined();
    expect(Math.hypot(last!.x - x, last!.z - z)).toBeLessThan(1);
  }
});

it.each(centers)(
  'wejście z korytarza do klasy przy Z = %s ma wolny próg',
  (z) => {
    const inside = { x: 5.4, y: 0, z: z + 2.8 };
    const path = nav.path({ ...inside, x: 2.5 }, inside);
    expect(path.length).toBeGreaterThan(1);
    expect(path.every((p) => Math.abs(p.z - inside.z) < 1)).toBe(true);
    expect(path.at(-1)).toEqual(inside);
  },
);
