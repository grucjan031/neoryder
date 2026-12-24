import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run28')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście na ponton i wszystkie spawny są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
});

it('trzy pokłady statku mają trasę do każdego pomieszczenia', () => {
  for (const [x, y, z] of [
    // Pokład główny i pokłady otwarte.
    [-3, 0, 1],
    [-17, 0, 6],
    [-19, 0, -5],
    [14.5, 0, 3],
    [13.5, 0, -4],
    [0, 0, 10],
    [-25, 0, 5],
    [29, 0, 3],
    [4, 0, -10.5],
    // Górny pokład.
    [-6.5, 4, 1],
    [6.5, 4, -2],
    [-15, 4, 4],
    [-11, 4, -5],
    [11, 4, 0],
    [-23.5, 4, 0],
    [17.5, 4, 2],
    // Pod pokładem.
    [-12, -3.6, 0],
    [0, -3.6, 3],
    [8, -3.6, -4.5],
    [8, -3.6, 3],
  ] as const)
    reach(x, y, z);
});

it('kasyno przechodzi audyt geometrii', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
