import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run18')!;
const nav = new ArenaNavigation(room);

const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('posiłki, wyjście i każde pomieszczenie są osiągalne', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  reach(exit.position.x, 0, exit.position.z);
  for (const [x, z] of [
    [-25, 6],
    [-19, 23],
    [-11, 22.5],
    [13, 25],
    [29, 25.5],
    [-25, -6],
    [25, 2],
    [25, -5],
    [-30, -17],
    [-18.6, -24],
    [-13, -26],
    [14, -19],
    [27, -20.5],
    [-16, 1.5],
  ] as const)
    reach(x, 0, z);
});

it('oba biegi schodów prowadzą z hali na pomost', () => {
  for (const s of [-1, 1]) {
    const path = nav.path(
      { x: s * 12.5, y: 0, z: 10.6 },
      { x: s * 12.5, y: 3.6, z: 0 },
    );
    const length = path
      .slice(1)
      .reduce(
        (sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z),
        0,
      );
    expect(length, `${s}`).toBeGreaterThan(9);
    expect(length, `${s}`).toBeLessThan(14);
  }
});
