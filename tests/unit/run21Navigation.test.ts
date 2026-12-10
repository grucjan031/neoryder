import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run21')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y: 0, z }).at(-2);
  expect(last, `${x} ${z}`).toBeDefined();
  expect(Math.hypot(last!.x - x, last!.y, last!.z - z), `${x} ${z}`).toBeLessThan(1);
};

it('wejście, wyjście, posiłki i wszystkie dwanaście pomieszczeń są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.z);
  const exit = room.doors.find(d => d.role === 'exit')!;
  reach(exit.position.x, exit.position.z + 1.5);
  for (const x of [-8, 8]) for (const s of [-1, 1]) {
    reach(x, s * 4.5);
    reach(x - 1, s * 6.3);
    reach(x + 2, s * 7);
  }
  for (const p of room.hideSpots!) reach(p.x, p.z);
});

it('mieszkańcy mają właściwe stany, cztery wyrwane drzwi i kryjówki', () => {
  expect(room.civilians!.filter(c => c.state === 'dead')).toHaveLength(6);
  expect(room.civilians!.filter(c => c.state === 'cowering')).toHaveLength(5);
  expect(room.civilians!.filter(c => c.position.x < 0 && c.position.z < 0).every(c => c.state === 'dead')).toBe(true);
  expect(room.civilians!.filter(c => c.position.x < 0 && c.position.z > 0).every(c => c.state === 'cowering')).toBe(true);
  const doors = room.decor!.filter(d => d.model === 'blk_door_torn');
  expect(doors).toHaveLength(4);
  expect(new Set(doors.map(d => d.yaw)).size).toBe(4);
  expect(doors.every(d => d.position.y === 0)).toBe(true);
  expect(room.hideSpots).toHaveLength(8);
});

it('run21 przechodzi audyt geometrii bez ostrzeżeń', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
