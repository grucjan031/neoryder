import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { roomDefinitions } from '../../src/world/rooms';
import { expectSeparateUndersides } from './mapReviewGeometry';

const room = roomDefinitions.get('run10')!;

it('run10: rozdziela dolne lica belek antresoli i wsporników lamp przy kratownicach', () => {
  expectSeparateUndersides(room);
});

it('run10: mieści pełne obwiednie podłużnic antresoli po wewnętrznej stronie ścian', () => {
  const beams = room.blocks.filter(
    (b) => b.material === 'trim' && b.position.y === 3.78,
  );
  expect(beams).toHaveLength(16);
  for (const beam of beams) {
    const box = new Box3().setFromCenterAndSize(
      new Vector3().copy(beam.position),
      new Vector3().copy(beam.size),
    );
    expect(box.min.x).toBeGreaterThanOrEqual(-29.7 - 1e-6);
    expect(box.min.z).toBeGreaterThanOrEqual(-41.7 - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(-12 + 1e-6);
    expect(box.max.z).toBeLessThanOrEqual(-27 + 1e-6);
  }
});

it('run10: odtwarza zapisany JSON z generatora', async () => {
  const path = '../../tools/arenas/run/run10.mjs';
  const { default: generate }: { default: () => { toRoom(): unknown } } =
    await import(path);
  expect(JSON.parse(JSON.stringify(generate().toRoom()))).toEqual(
    JSON.parse(readFileSync('src/data/rooms/run10.json', 'utf8')),
  );
});
