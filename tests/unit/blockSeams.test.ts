import { expect, it } from 'vitest';
import { separateSeams } from '../../src/world/blockSeams';

type Block = Parameters<typeof separateSeams>[0][number];
const block = (
  position: [number, number, number],
  size: [number, number, number],
  material: Block['material'],
  extra: Partial<Block> = {},
): Block => ({
  position: { x: position[0], y: position[1], z: position[2] },
  size: { x: size[0], y: size[1], z: size[2] },
  material,
  ...extra,
});
const wall = block([0, 2, 0], [10, 4, 0.4], 'facade');

it('wysuwa mniejsze lico na wspólnej płaszczyźnie, a większe zostawia', () => {
  const trim = block([1, 1, 0.1], [1, 1, 0.2], 'trim');
  const seams = separateSeams([wall, trim]);
  expect([...seams.keys()]).toEqual([1]);
  const { size, position } = seams.get(1)!;
  expect(size).toEqual({ x: 1, y: 1, z: 0.202 });
  expect(position.z + size.z / 2).toBeCloseTo(0.202, 6);
  // Tył listwy zostaje na miejscu.
  expect(position.z - size.z / 2).toBeCloseTo(0, 6);
});

it('układa trzy lica schodkowo', () => {
  const seams = separateSeams([
    block([0, 1, 0.1], [1, 1, 0.2], 'trim'),
    wall,
    block([0, 1, 0.15], [0.4, 0.4, 0.1], 'hivis'),
  ]);
  const front = (i: number) =>
    seams.get(i)!.position.z + seams.get(i)!.size.z / 2;
  expect(front(0)).toBeCloseTo(0.202, 6);
  expect(front(2)).toBeCloseTo(0.204, 6);
});

it('pomija ten sam materiał, sam styk, modele, bryły ukryte i odległe lica', () => {
  expect(
    separateSeams([
      wall,
      block([1, 1, 0.1], [1, 1, 0.2], 'facade'),
      block([5.5, 1, 0], [1, 2, 0.4], 'trim'),
      block([1, 1, 0.1], [1, 1, 0.2], 'trim', { model: 'crate' }),
      block([1, 1, 0.1], [1, 1, 0.2], 'trim', { visible: false }),
      block([1.2, 1.2, 0.12], [0.8, 0.8, 0.2], 'trim'),
    ]).size,
  ).toBe(0);
});
