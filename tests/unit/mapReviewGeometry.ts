import { Box3, Vector3 } from 'three';
import { expect } from 'vitest';
import type { RoomDefinition } from '../../src/world/roomSchema';

export function expectSeparateUndersides(room: RoomDefinition) {
  const shapes = room.blocks.flatMap((block, index) => {
    if (block.model || block.rotation || block.visible === false) return [];
    return [
      {
        block,
        index,
        box: new Box3().setFromCenterAndSize(
          new Vector3().copy(block.position),
          new Vector3().copy(block.size),
        ),
      },
    ];
  });
  const opaque = shapes.filter((s) => !s.block.material?.includes('glass'));
  const overlaps: string[] = [];
  for (const [i, a] of shapes.entries()) {
    if (a.box.min.y < 2) continue;
    for (const b of shapes.slice(i + 1)) {
      if (a.block.size.y > 0.5 && b.block.size.y > 0.5) continue;
      if (Math.abs(a.box.min.y - b.box.min.y) > 1e-6) continue;
      const overlap = a.box.clone().intersect(b.box);
      const size = overlap.getSize(new Vector3());
      if (size.x <= 1e-6 || size.z <= 1e-6) continue;
      const exposed = [0.25, 0.5, 0.75].some((u) =>
        [0.25, 0.5, 0.75].some((v) => {
          const point = new Vector3(
            overlap.min.x + size.x * u,
            overlap.min.y - 0.002,
            overlap.min.z + size.z * v,
          );
          return !opaque.some(
            (s) => s !== a && s !== b && s.box.containsPoint(point),
          );
        }),
      );
      if (exposed)
        overlaps.push(`${a.index}/${b.index} ${JSON.stringify(overlap)}`);
    }
  }
  expect(overlaps).toEqual([]);
}
