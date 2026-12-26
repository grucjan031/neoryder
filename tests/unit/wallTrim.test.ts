import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  subtractIntervals,
  wallTrim,
  type TrimBlock,
  type TrimPiece,
  type TrimRoom,
} from '../../src/world/wallTrim';

const box = (
  min: [number, number, number],
  max: [number, number, number],
  extra: Partial<TrimBlock> = {},
): TrimBlock => ({
  position: {
    x: (min[0] + max[0]) / 2,
    y: (min[1] + max[1]) / 2,
    z: (min[2] + max[2]) / 2,
  },
  size: { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] },
  ...extra,
});
const wall = { material: 'pst_wall_plaster' };
const floor = box([-5, -0.2, 0], [5, 0, 6], { walkable: true });
const ceiling = box([-5, 3, 0], [5, 3.2, 6], { ceiling: true });
/** Ściana z drzwiami 1,2 m pośrodku i nadprożem; pokój po stronie +Z. */
const doorway = [
  box([-5, 0, -0.3], [-0.6, 3, 0], wall),
  box([0.6, 0, -0.3], [5, 3, 0], wall),
  box([-0.6, 2.2, -0.3], [0.6, 3, 0], wall),
];
const only = (pieces: TrimPiece[], kind: TrimPiece['kind']) =>
  pieces.filter((p) => p.kind === kind);
const covers = (pieces: TrimPiece[], x: number) =>
  pieces.some((p) => Math.abs(p.position.x - x) < p.size.x / 2);

describe('listwy i gzymsy ścian', () => {
  it('listwa omija drzwi, a gzyms biegnie nad nimi dalej', () => {
    const pieces = wallTrim({ blocks: [floor, ceiling, ...doorway] });
    const skirting = only(pieces, 'skirting');
    expect(covers(skirting, -3)).toBe(true);
    expect(covers(skirting, 3)).toBe(true);
    expect(covers(skirting, 0)).toBe(false);
    for (const x of [-3, 0, 3])
      expect(covers(only(pieces, 'cornice'), x)).toBe(true);
    for (const p of skirting) {
      expect(p.position.y - p.size.y / 2).toBeCloseTo(0);
      expect(p.position.z - p.size.z / 2).toBeCloseTo(0);
    }
  });

  it('pojawia się na każdej kondygnacji jednej wysokiej ściany', () => {
    const pieces = wallTrim({
      blocks: [
        floor,
        box([-5, 3, 0], [5, 3.2, 6], { walkable: true }),
        box([-5, 0, -0.3], [5, 6.4, 0], wall),
      ],
    });
    expect(
      only(pieces, 'skirting').map((p) =>
        Number((p.position.y - p.size.y / 2).toFixed(3)),
      ),
    ).toEqual([0, 3.2]);
    expect(only(pieces, 'cornice')).toHaveLength(1);
  });

  it('omija naklejkę i nie dotyka ścian bez profilu, obróconych i ukrytych', () => {
    const room: TrimRoom = {
      blocks: [floor, ceiling, box([-5, 0, -0.3], [5, 3, 0], wall)],
      decals: [
        { position: { x: 2, y: 0.5, z: 0.01 }, size: { w: 1, h: 1 }, yaw: 0 },
      ],
    };
    const skirting = only(wallTrim(room), 'skirting');
    expect(covers(skirting, 2)).toBe(false);
    expect(covers(skirting, 0)).toBe(true);
    for (const extra of [
      { material: 'glass_clear' },
      { ...wall, rotation: { x: 0, y: 0.3, z: 0 } },
      { ...wall, visible: false },
      { ...wall, model: 'wall_segment' },
    ])
      expect(
        wallTrim({
          blocks: [floor, ceiling, box([-5, 0, -0.3], [5, 3, 0], extra)],
        }),
      ).toEqual([]);
  });

  it('odejmuje zajęte odcinki i gubi okruchy', () => {
    expect(
      subtractIntervals(
        [0, 10],
        [
          [2, 3],
          [2.5, 4],
          [9.95, 12],
        ],
      ),
    ).toEqual([
      [0, 2],
      [4, 9.95],
    ]);
    expect(subtractIntervals([0, 1], [[0.05, 1]])).toEqual([]);
  });

  it.each(Array.from({ length: 27 }, (_, i) => `run${i + 1}`))(
    '%s: listwy są cienkie i nie wychodzą poza pokój',
    (id) => {
      const room = JSON.parse(
        readFileSync(`src/data/rooms/${id}.json`, 'utf8'),
      ) as TrimRoom;
      for (const { position, size } of wallTrim(room)) {
        expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0);
        // Bez kolizji, więc nie mogą wystawać na tyle, żeby gracz w nie wszedł.
        expect(Math.min(size.x, size.z)).toBeLessThanOrEqual(0.2);
        expect(Object.values(position).every(Number.isFinite)).toBe(true);
      }
    },
  );
});
