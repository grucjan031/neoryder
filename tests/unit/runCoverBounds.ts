import mapModelBounds from '../../src/data/render/mapModelBounds.json';
import type { roomDefinitions } from '../../src/world/rooms';

type Block = NonNullable<
  ReturnType<typeof roomDefinitions.get>
>['blocks'][number];
const measured = new Map(Object.entries(mapModelBounds));

// Gęstość osłon mierzymy po widocznych modelach. Po fitBodies blok bywa
// tylko niskim rdzeniem bryły, np. podstawą słupa albo nogą mebla.
export function coverBounds(b: Block): Block {
  if (!b.model || b.rotation?.x || b.rotation?.z) return b;
  const bounds = measured.get(b.model);
  if (!bounds) return b; // Skrzynie podstawowe mają wymiary bloku.
  const { min, max } = bounds;
  const size = {
    x: max[0]! - min[0]!,
    y: max[1]! - min[1]!,
    z: max[2]! - min[2]!,
  };
  const y = b.position.y - b.size.y / 2 + min[1]! + size.y / 2;
  return { ...b, position: { ...b.position, y }, size };
}
