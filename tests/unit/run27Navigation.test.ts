import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run27')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście, posiłki, kryjówki i wszystkie pomieszczenia siedziby są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
  for (const p of room.hideSpots!) reach(p.x, p.y, p.z);
  // Po jednym punkcie w każdym z trzynastu pomieszczeń (z ukrytą komorą za deskami).
  for (const [x, z] of [
    [0, 15],
    [0, 6],
    [-7.75, 12],
    [7.75, 12],
    [0, -3],
    [-15, -11.5],
    [-15, -2],
    [-11.5, 8],
    [-13, 15],
    [17, -12],
    [16, -5],
    [16, 3],
    [14, 14.5],
  ] as const)
    reach(x, 0, z);
});

it('scena sanktuarium jest dostępna po schodkach z obu stron', () => {
  for (const [x, z] of [
    [-5, -15.5],
    [5, -15.5],
    [0, -18.5],
  ] as const)
    reach(x, 1, z);
});

it('siedziba ma kultystów, Starszego na scenie i przechodzi audyt geometrii', () => {
  const civ = room.civilians!;
  expect(civ.length).toBeGreaterThanOrEqual(16);
  expect(civ.some((c) => c.id === 'echoElder' && c.position.y > 0.5)).toBe(
    true,
  );
  expect(civ.filter((c) => c.id === 'echoSleeper').length).toBe(2);
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
