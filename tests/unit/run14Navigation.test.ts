import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run14')!;
const nav = new ArenaNavigation(room);

it('wszystkie trzy kondygnacje, posiłki i wyjście są połączone', () => {
  const exit = room.doors.find((door) => door.role === 'exit')!;
  const targets = [
    ...room.spawnPoints.map((p) => ({ ...p, y: p.y ?? 0 })),
    { ...exit.position, y: 0 },
    ...[4.8, 9.6].flatMap((y) =>
      [-15, 15].flatMap((x) => [-21, 0, 21].map((z) => ({ x, y, z }))),
    ),
  ];
  expect(new Set(room.spawnPoints.map((p) => p.y ?? 0))).toEqual(
    new Set([0, 4.8, 9.6]),
  );
  for (const to of targets) {
    const path = nav.path(room.playerSpawn, to);
    const last = path.at(-2);
    expect(last, JSON.stringify(to)).toBeDefined();
    expect(
      Math.hypot(last!.x - to.x, last!.y - to.y, last!.z - to.z),
      JSON.stringify(to),
    ).toBeLessThan(1);
    expect(nav.path(to, room.playerSpawn).length).toBeGreaterThan(1);
  }
  for (const point of room.spawnPoints)
    expect(
      Math.hypot(point.x - room.playerSpawn.x, point.z - room.playerSpawn.z),
    ).toBeGreaterThanOrEqual(10);
});

it('cele mają kolizyjne szkło na trzech poziomach, ściany drzwi są pełne', () => {
  const glass = room.blocks.filter(
    (b) =>
      b.material === 'glass_clear' &&
      Math.abs(b.position.x) === 18 &&
      b.size.y > 3.9,
  );
  expect(glass).toHaveLength(36);
  for (const y of [0, 4.8, 9.6])
    expect(
      glass.filter((b) => Math.abs(b.position.y - y - 2.04) < 0.001),
    ).toHaveLength(12);
  for (const z of [-24, 24]) {
    expect(
      room.blocks.some(
        (b) =>
          b.position.z === z &&
          b.material === 'lab_bunker_concrete' &&
          b.size.y > 3,
      ),
    ).toBe(true);
    expect(
      room.blocks.some(
        (b) => b.position.z === z && b.material === 'glass_clear',
      ),
    ).toBe(false);
  }
});

it('obie klatki oferują ciągłe podejścia przez wszystkie poziomy', () => {
  for (const x of [-10.1, 10.1]) {
    for (const [y, z] of [
      [4.8, 1],
      [9.6, -11],
    ]) {
      const path = nav.path({ x, y: 0, z: 13 }, { x, y: y!, z: z! });
      expect(path.length, `${x} / ${y}`).toBeGreaterThan(1);
      expect(path.some((p) => p.y > 1 && p.y < 4)).toBe(true);
    }
  }
});
