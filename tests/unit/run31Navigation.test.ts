import { expect, it } from 'vitest';
import raw from '../../src/data/rooms/run31.json';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run31')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście przez podwórze i wszystkie spawny są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
});

it('każda sala, galeria, taras i piwnica mają trasę od bramki', () => {
  for (const [x, y, z] of [
    // Parter: hala z czterech stron rdzenia, kwartały szaf, zaplecza.
    [0, 0, 14.6],
    [0, 0, -12.6],
    [10.3, 0, 8.6],
    [8, 0, -7.5],
    [-8.2, 0, -7.5],
    [-10.3, 0, 7],
    [-22, 0, 9],
    [-22, 0, -8],
    [22.4, 0, 9.4],
    [23, 0, -11],
    [-14, 0, -20],
    // Piętro: galeria, pomost, sterownia, taśmy, socjalny, taras.
    [-14.6, 4, 9],
    [6.5, 4, 1],
    [0, 4, 19.6],
    [-21, 4, 11],
    [-18.6, 4, -5],
    [17, 4, 12],
    [20, 4, -10],
    // Dół: studnia, kablownia, pompownia.
    [0, -4.4, 7.4],
    [-20, -4.4, -9.6],
    [23.6, -4.4, 12],
  ] as const)
    reach(x, y, z);
});

it('centrum danych przechodzi audyt geometrii', () => {
  const { auditIgnore } = raw;
  expect(auditMap({ ...room, auditIgnore }, { mapId: room.id })).toEqual([]);
});
