import { expect, it } from 'vitest';
import raw from '../../src/data/rooms/run33.json';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { auditMap } from '../../src/world/mapAudit';

const room = roomDefinitions.get('run33')!;
const nav = new ArenaNavigation(room);
const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('wyjście przez rampę dostaw i wszystkie spawny są osiągalne', () => {
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  const exit = room.doors.find((d) => d.role === 'exit')!;
  reach(exit.position.x, 0, exit.position.z + 1.5);
});

it('każda sala na obu poziomach ma trasę od kasy', () => {
  for (const [x, y, z] of [
    // Parter: atrium po obu stronach rampy, sale, zaplecze.
    [0, 0, 6.6],
    [-13, 0, 0],
    [3, 0, -13],
    [14.4, 0, 21],
    [-18, 0, 5],
    [-20.6, 0, -5.8],
    [20.6, 0, 10],
    [26, 0, -12.4],
    [-22, 0, -18.8],
    [-3.6, 0, -22],
    [22.6, 0, -21],
    // Piętro: podest rampy, mostki, niebo, ogród, balkon, wystawa, gabinet.
    [-10, 4.5, 0],
    [0, 4.5, -13.4],
    [13, 4.5, 3.8],
    [-17, 4.5, 8],
    [-28.9, 4.5, -5],
    [28.8, 4.5, 8],
    [28.8, 4.5, -8],
    [17, 4.5, -22],
    [-8.6, 4.5, -22.6],
    [-11, 4.5, -17.5],
    [-10.8, 4.5, 17.8],
    [9, 4.5, 16.6],
  ] as const)
    reach(x, y, z);
});

it('muzeum przechodzi audyt geometrii', () => {
  const { auditIgnore } = raw;
  expect(auditMap({ ...room, auditIgnore }, { mapId: room.id })).toEqual([]);
});
