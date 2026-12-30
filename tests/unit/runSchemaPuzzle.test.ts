import { expect, it } from 'vitest';
import { mapNodeSchema } from '../../src/world/runSchema';

it('zapisany run ze starym węzłem zagadki wczytuje się jako walka', () => {
  const node = { id: 'L3N1', layer: 3, index: 0, next: ['L4N1'] };
  expect(mapNodeSchema.parse({ ...node, type: 'puzzle' })).toEqual({
    ...node,
    type: 'combat',
  });
  expect(mapNodeSchema.parse({ ...node, type: 'rest' }).type).toBe('rest');
  expect(mapNodeSchema.safeParse({ ...node, type: 'inny' }).success).toBe(
    false,
  );
});
