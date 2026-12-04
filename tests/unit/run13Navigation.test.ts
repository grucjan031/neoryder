import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run13')!;
const nav = new ArenaNavigation(room);

it('z holu można dotrzeć do wyjścia i wszystkich posiłków, odległych o min. 10 m', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  for (const { x, z } of [...room.spawnPoints, exit.position]) {
    const last = nav.path(room.playerSpawn, { x, y: 0, z }).at(-2);
    expect(last, JSON.stringify({ x, z })).toBeDefined();
    expect(Math.hypot(last!.x - x, last!.z - z)).toBeLessThan(1);
  }
  for (const p of room.spawnPoints)
    expect(
      Math.hypot(p.x - room.playerSpawn.x, p.z - room.playerSpawn.z),
    ).toBeGreaterThanOrEqual(10);
});

it('portal holu oraz naprzemienne osłony mają drożne obejścia', () => {
  for (const [x, z] of [
    [0, 12],
    [1.5, 2],
    [-1.5, -10],
    [1.5, -24],
  ]) {
    const from = { x: x!, y: 0, z: z! + 2 };
    const to = { ...from, z: z! - 2 };
    const path = nav.path(from, to);
    expect(path.length).toBeGreaterThan(1);
    expect(path.at(-1)).toEqual(to);
  }
});

it('szyby są kolizyjne, ściany drzwi pełne, a strop holu przeszklony', () => {
  for (const x of [-16, 16, -4, 4])
    expect(
      room.blocks.some(
        (b) =>
          b.material === 'glass_clear' &&
          b.position.x === x &&
          b.size.y >= 6.5 &&
          b.visible !== false,
      ),
    ).toBe(true);
  for (const z of [-40, 36]) {
    expect(
      room.blocks.some(
        (b) => b.material === 'metal' && b.position.z === z && b.size.y >= 3,
      ),
    ).toBe(true);
    expect(
      room.blocks.some(
        (b) => b.material === 'glass_clear' && b.position.z === z,
      ),
    ).toBe(false);
  }
  expect(
    room.blocks.some(
      (b) => b.ceiling && b.material === 'glass_clear' && b.position.y > 9,
    ),
  ).toBe(true);
});
