import { expect, it } from 'vitest';
import raw from '../../src/data/rooms/run32.json';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run32')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście przez rampę i wszystkie spawny są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
});

it('każdy etap linii, piętro, dół i rampa mają trasę od szatni', () => {
  for (const [x, y, z] of [
    // Parter: linia od wlewka do ciężarówki.
    [-14.4, 0, 22],
    [-27, 0, 16],
    [8, 0, 16.6],
    [21, 0, 20],
    [28, 0, 16],
    [-3, 0, 8.4],
    [-13, 0, -2],
    [9, 0, -4.4],
    [-21, 0, -4.2],
    [-28.6, 0, 0],
    [23, 0, 6],
    [-22, 0, -11],
    [-3, 0, -11],
    [-3, 0, -18],
    [14, 0, -18],
    [28.4, 0, -12],
    // Piętro: galerie, mostek, stołówka, pralnia, linia R, wentylatornia.
    [-10, 4.4, 12.8],
    [12, 4.4, -6.8],
    [5.4, 4.4, 2],
    [-6, 4.4, 18],
    [-20, 4.4, 12.6],
    [-28.6, 4.4, -2],
    [24, 4.4, 5.6],
    // Dół: ścieki i próżnia.
    [-6, -4.4, 4],
    [10, -4.4, -4],
    // Rampa.
    [-24, 0, -25],
    [18, 0, -26],
  ] as const)
    reach(x, y, z);
});

it('fabryka chipów przechodzi audyt geometrii', () => {
  const { auditIgnore } = raw;
  expect(auditMap({ ...room, auditIgnore }, { mapId: room.id })).toEqual([]);
});
