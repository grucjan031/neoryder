import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run30')!;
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

it('każda sala, galeria, taras i podziemie mają trasę od ulicy', () => {
  for (const [x, y, z] of [
    // Parter: przedsionek, szatnia, golibroda, hala, sale.
    [0, 0, 16],
    [-9, 0, 16],
    [12.6, 0, 13],
    [0, -1, 3.6],
    [18, 0, -5.4],
    // Zaułki, ulica i podwórze.
    [22.5, 0, 0],
    [-22.5, 0, 14],
    [0, 0, 26],
    [20, 0, -17],
    // Piętro: taras z balią, śnieżny dach, masaż.
    [16.4, 4, 7],
    [14, 4, 14.5],
    [-14, 4, 14.5],
    [-18, 4, 8],
    // Pod niecką basenu.
    [0, -4.4, 0],
  ] as const)
    reach(x, y, z);
});

it('łaźnia przechodzi audyt geometrii', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
