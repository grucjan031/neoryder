import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run25')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y: 0, z }).at(-2);
  expect(last, `${x} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y, last!.z - z),
    `${x} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście, posiłki, kryjówki i wszystkie jedenaście pomieszczeń są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, exit.position.z + 1.5);
  for (const p of room.hideSpots!) reach(p.x, p.z);
});

it('na pomost sali hodowli prowadzą oba biegi schodów', () => {
  for (const from of [
    { x: 2.6, y: 0, z: -9.5 },
    { x: 26, y: 0, z: -15.4 },
  ]) {
    const path = nav.path(from, { x: 18, y: 3.2, z: -7.2 });
    const last = path.at(-1)!;
    expect(Math.hypot(last.x - 18, last.z + 7.2)).toBeLessThan(1);
    expect(last.y).toBeGreaterThan(3);
  }
});

it('mechanizmy: azot wokół organizmu matki, kapsuła z suwnicy, zapas w lodówce', () => {
  expect(room.mechanisms!.map((m) => [m.id, m.mode])).toEqual([
    ['mother-coolant', 'repeat'],
    ['culture-crane', 'once'],
    ['serum-fridge', 'once'],
  ]);
});

it('laboratorium ma naukowców, faunę i zbiornik z organizmami', () => {
  const ids = room.civilians!.map((c) => c.id);
  expect(ids.filter((id) => id === 'scientist').length).toBeGreaterThanOrEqual(
    8,
  );
  expect(room.fauna!.length).toBeGreaterThanOrEqual(8);
  expect(room.aquariums!.length).toBe(1);
});

it('run25 przechodzi audyt geometrii bez ostrzeżeń', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
