import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run15')!;
const nav = new ArenaNavigation(room);

const reach = (to: { x: number; y: number; z: number }) => {
  const path = nav.path(room.playerSpawn, to);
  const last = path.at(-2);
  expect(last, JSON.stringify(to)).toBeDefined();
  expect(
    Math.hypot(last!.x - to.x, last!.y - to.y, last!.z - to.z),
    JSON.stringify(to),
  ).toBeLessThan(1);
};

it('posiłki, wyjście, parkiet, scena, bar i trzy loże VIP są osiągalne', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const p of room.spawnPoints) reach({ ...p, y: p.y ?? 0 });
  reach({ ...exit.position, y: 0 });
  reach({ x: 0, y: 0.06, z: -4 });
  reach({ x: 0, y: 1.1, z: -14 });
  reach({ x: -17.5, y: 0, z: 0 });
  for (const z of [-10, -1, 8]) reach({ x: 15.2, y: 0.45, z });
  reach({ x: -15, y: 0, z: -23 });
  reach({ x: 15, y: 0, z: -23 });
  for (const point of room.spawnPoints)
    expect(
      Math.hypot(point.x - room.playerSpawn.x, point.z - room.playerSpawn.z),
    ).toBeGreaterThanOrEqual(10);
});

it('goście klubu stoją na podłodze, poza bryłami', () => {
  expect(room.civilians?.length).toBeGreaterThanOrEqual(15);
  for (const c of room.civilians ?? []) {
    const inside = room.blocks.filter(
      (b) =>
        b.walkable !== true &&
        Math.abs(c.position.x - b.position.x) < b.size.x / 2 + 0.25 &&
        Math.abs(c.position.z - b.position.z) < b.size.z / 2 + 0.25 &&
        c.position.y + 0.1 < b.position.y + b.size.y / 2 &&
        c.position.y + 1.7 > b.position.y - b.size.y / 2 &&
        !b.rotation,
    );
    expect(inside, JSON.stringify(c.position)).toEqual([]);
  }
});
