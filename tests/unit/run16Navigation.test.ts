import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run16')!;
const nav = new ArenaNavigation(room);
const P = room.metro!.floorY;

const reach = (to: { x: number; y: number; z: number }) => {
  const path = nav.path(room.playerSpawn, to);
  const last = path.at(-2);
  expect(last, JSON.stringify(to)).toBeDefined();
  expect(
    Math.hypot(last!.x - to.x, last!.y - to.y, last!.z - to.z),
    JSON.stringify(to),
  ).toBeLessThan(1);
};

it('posiłki, wyjście, oba perony, kładka i pomieszczenia są osiągalne', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const p of room.spawnPoints) reach({ ...p, y: p.y ?? 0 });
  for (const p of room.hideSpots!) reach(p);
  reach({ ...exit.position, y: 0 });
  reach({ x: 0, y: 0, z: 0 });
  for (const s of [-1, 1])
    for (const x of [-29, 0, 29]) reach({ x, y: P, z: s * 7.5 });
  for (const point of room.spawnPoints)
    expect(
      Math.hypot(point.x - room.playerSpawn.x, point.z - room.playerSpawn.z),
    ).toBeGreaterThanOrEqual(10);
});

it('każdy bieg schodów prowadzi z antresoli na peron', () => {
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const path = nav.path(
        { x: e * 7, y: 0, z: s * 12.8 },
        { x: e * 20, y: P, z: s * 12.8 },
      );
      const length = path
        .slice(1)
        .reduce(
          (sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z),
          0,
        );
      expect(length, `${s} ${e}`).toBeGreaterThan(10);
      expect(length, `${s} ${e}`).toBeLessThan(18);
    }
});

it('pasażerowie stoją na podłodze, poza bryłami i za żółtą linią', () => {
  expect(room.civilians?.length).toBeGreaterThanOrEqual(20);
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
    if (c.position.y === P) expect(Math.abs(c.position.z)).toBeGreaterThan(5.6);
  }
});
