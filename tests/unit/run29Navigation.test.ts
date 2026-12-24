import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run29')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście na tory i wszystkie spawny są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
});

it('każda atrakcja, oba dachy i zaplecze mają trasę od bramy', () => {
  for (const [x, y, z] of [
    // Alejka bud, karuzela, strefa jedzenia, młyn, podwórze.
    [-21, 0, 18],
    [-22, 0, -3],
    [0, 0, 16],
    [0, 0, -5],
    [22, 0, 23.5],
    [22, 0, -5.5],
    [28, 0, -18],
    [-17, 0, -26.5],
    // Podesty 0,6 m: autodrom i wejście na młyn.
    [20, 0.6, 9],
    [28, 0.6, 16.5],
    [21, 0.6, -9],
    // Wnętrza: tunel, krypta, gabinet luster, warsztat.
    [-20, 0, -10.5],
    [-25, 0, -18.5],
    [-15.5, 0, -14.5],
    [2, 0, -25],
    // Taras tunelu i peron kolejki.
    [-25, 4.4, -12],
    [-13, 4.4, -20],
    [6, 4.4, -24.5],
    [8, 4.4, -28],
  ] as const)
    reach(x, y, z);
});

it('wesołe miasteczko przechodzi audyt geometrii', () => {
  expect(auditMap(room, { mapId: room.id })).toEqual([]);
});
