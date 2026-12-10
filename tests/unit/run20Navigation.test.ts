import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run20')!;
const nav = new ArenaNavigation(room);

const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('posiłki, wyjście i pomieszczenia trzech kondygnacji są osiągalne', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  reach(exit.position.x, 0, exit.position.z + 1.5);
  // Po jednym punkcie w każdym skrzydle kondygnacji, także dziupla nad klatką i mieszkanie pani Haliny.
  for (const [x, y, z] of [
    [-21, 0, -5],
    [-5, 0, -9],
    [5, 0, -5],
    [21, 0, -3],
    [-7, 0, 9],
    [5, 0, 5],
    [13, 0, 9],
    [-21, 3.6, -5],
    [-1, 3.6, -5],
    [21, 3.6, -5],
    [-11, 3.6, 9],
    [13, 3.6, 5],
    [-18, 7.2, -6],
    [-19, 7.2, 7],
    [-9, 7.2, -5],
    [21, 7.2, -5],
    [13, 7.2, 5],
  ] as const)
    reach(x, y, z);
});
