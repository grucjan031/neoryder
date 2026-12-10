import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run19')!;
const nav = new ArenaNavigation(room);

const reach = (x: number, y: number, z: number) => {
  const last = nav.path(room.playerSpawn, { x, y, z }).at(-2);
  expect(last, `${x} ${y} ${z}`).toBeDefined();
  expect(
    Math.hypot(last!.x - x, last!.y - y, last!.z - z),
    `${x} ${y} ${z}`,
  ).toBeLessThan(1);
};

it('posiłki, wyjście i oba kręgi są osiągalne', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const p of room.spawnPoints) reach(p.x, p.y ?? 0, p.z);
  reach(exit.position.x, 0, exit.position.z);
  for (const [x, z] of [
    [0, 17],
    [17, 0],
    [0, -17],
    [-17, 0],
    [18.4, 18.4],
    [-18.4, -18.4],
    [6, 1],
  ] as const)
    reach(x, 0, z);
});

it('kładka łączy oba brzegi, a każda rampa na nią prowadzi', () => {
  for (const s of [-1, 1])
    for (const z of [12, -6]) {
      const path = nav.path(
        { x: s * 21, y: 0, z },
        { x: -s * 21, y: 2.9, z: 3 },
      );
      const length = path
        .slice(1)
        .reduce(
          (sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z),
          0,
        );
      expect(length, `${s} ${z}`).toBeGreaterThan(48);
      expect(length, `${s} ${z}`).toBeLessThan(56);
    }
});

it('zwierzęta chodzą po runie w obrębie sfery', () => {
  for (const f of room.fauna ?? [])
    if ('path' in f)
      for (const p of f.path) expect(Math.hypot(p.x, p.z)).toBeLessThan(31.6);
  expect(new Set(room.fauna?.map((f) => f.kind))).toEqual(
    new Set(['snake', 'spider', 'beetle', 'butterfly', 'waterfall']),
  );
});
