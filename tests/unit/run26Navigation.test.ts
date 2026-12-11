import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run26')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście, posiłki, kryjówki i pomieszczenia obu poziomów są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
  for (const p of room.hideSpots!) reach(p.x, p.y, p.z);
  // Po jednym punkcie w każdym z czternastu pomieszczeń.
  for (const [x, y, z] of [
    [0, 0, 17],
    [0, 0, 8],
    [0, 0, 2],
    [-14, 0, 16],
    [-15, 0, 2],
    [-22, 0, -10],
    [20, 0, 13],
    [20, 0, 2],
    [20, 0, -10],
    [0, -4.8, -21],
    [-20, -4.8, -15],
    [-18, -4.8, -1],
    [20, -4.8, -16],
    [14, -4.8, -2],
  ] as const)
    reach(x, y, z);
});

it('schody z galerii i wszystkie stanowiska sali dowodzenia są osiągalne', () => {
  for (const [x, y, z] of [
    [8.6, -2.4, -4.4],
    [8.6, -4.8, -12],
    [0.2, -4.35, -12],
    [0.2, -3, -2],
    [-8.4, -4.8, -8],
  ] as const)
    reach(x, y, z);
});

it('centrum ma załogę na obu poziomach i przechodzi audyt geometrii', () => {
  const civ = room.civilians!;
  expect(civ.length).toBeGreaterThanOrEqual(14);
  expect(civ.some((c) => c.position.y < -4)).toBe(true);
  expect(civ.some((c) => c.id === 'cmdCommander')).toBe(true);
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
