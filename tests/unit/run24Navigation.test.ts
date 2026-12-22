import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run24')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y: 0, z }).at(-2);
  expect(last, `${x} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y, last!.z - z),
    `${x} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście, posiłki, kryjówki i wszystkie dwanaście pomieszczeń są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, exit.position.z + 1.5);
  for (const p of room.hideSpots!) reach(p.x, p.z);
});

it('antresola klubowa nad ptaszarnią jest osiągalna schodami dla wrogów', () => {
  for (const [x, z] of [
    [4, -4.4],
    [-6.6, -1],
    [-6.4, 3],
  ] as const) {
    const last = nav.path(room.playerSpawn, { x, y: 3.7, z }).at(-1)!;
    expect(Math.hypot(last.x - x, last.z - z), `${x} ${z}`).toBeLessThan(1);
    expect(last.y, `${x} ${z}`).toBeGreaterThan(3.4);
  }
});

it('mechanizmy: żyrandol, skrytka za regałem i wyłącznik biura', () => {
  expect(room.mechanisms!.map((m) => [m.id, m.mode])).toEqual([
    ['chandelier', 'once'],
    ['founder-stash', 'once'],
    ['house-eye', 'toggle'],
  ]);
});

it('kompleks ma mieszkańców w różnych stanach', () => {
  const ids = room.civilians!.map((c) => c.id);
  expect(
    ids.filter((id) => id === 'luxResident').length,
  ).toBeGreaterThanOrEqual(8);
  expect(room.panoramaDropM).toBeGreaterThan(0);
});

it('run24 przechodzi audyt geometrii bez ostrzeżeń', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
