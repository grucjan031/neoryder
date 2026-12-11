import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run23')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y: 0, z }).at(-2);
  expect(last, `${x} ${z}`).toBeDefined();
  expect(Math.hypot(last!.x - x, last!.y, last!.z - z), `${x} ${z}`).toBeLessThan(1);
};

it('wyjście, posiłki, kryjówki i wszystkie trzynaście pomieszczeń są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, exit.position.z + 1.5);
  for (const p of room.hideSpots!) reach(p.x, p.z);
});

it('czarny rynek ma różnorodnych ludzi', () => {
  const ids = room.civilians!.map((c) => c.id);
  expect(ids.filter((id) => id.startsWith('blm')).length).toBeGreaterThanOrEqual(12);
  expect(new Set(ids).size).toBeGreaterThanOrEqual(6);
});

it('run23 przechodzi audyt geometrii bez ostrzeżeń', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
