import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run17')!;
const nav = new ArenaNavigation(room);
const L = -6;

const reach = (to: { x: number; y: number; z: number }) => {
  const last = nav.path(room.playerSpawn, to).at(-2);
  expect(last, JSON.stringify(to)).toBeDefined();
  expect(
    Math.hypot(last!.x - to.x, last!.y - to.y, last!.z - to.z),
    JSON.stringify(to),
  ).toBeLessThan(1);
};

it('posiłki, wyjście i wszystkie pomieszczenia są osiągalne', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const p of room.spawnPoints) reach({ ...p, y: p.y ?? 0 });
  reach({ ...exit.position, y: 0 });
  for (const [x, y, z] of [
    [22, 0, 11],
    [-22, 0, 11],
    [0, 0, -22],
    [17.5, 0, -10],
    [-17.5, 0, -10],
    [-10.5, L, 8.5],
    [10.85, L, 14],
    [-18, L, 8.5],
  ] as const)
    reach({ x, y, z });
});

it('cztery biegi schodów łączą galerię z kryptą', () => {
  for (const s of [-1, 1])
    for (const [from, to] of [
      [
        { x: s * 13.5, y: 0, z: -0.5 },
        { x: s * 13.5, y: L, z: -14.5 },
      ],
      [
        { x: s * 2, y: 0, z: -18.5 },
        { x: s * 15.6, y: L, z: -18.5 },
      ],
    ] as const) {
      const path = nav.path(from, to);
      const length = path
        .slice(1)
        .reduce(
          (sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z),
          0,
        );
      expect(length, JSON.stringify(from)).toBeGreaterThan(11);
      expect(length, JSON.stringify(from)).toBeLessThan(19);
    }
});
