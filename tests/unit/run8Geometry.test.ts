import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { roomDefinitions } from '../../src/world/rooms';
import { expectSeparateUndersides } from './mapReviewGeometry';

it('run8: rozdziela lica podłużnych żeber, gzymsów, zawiesi i narożników poręczy', () => {
  expectSeparateUndersides(roomDefinitions.get('run8')!);
});

it('run8: odtwarza zapisany JSON z generatora', async () => {
  const path = '../../tools/arenas/run/run8.mjs';
  const { default: generate }: { default: () => { toRoom(): unknown } } =
    await import(path);
  expect(JSON.parse(JSON.stringify(generate().toRoom()))).toEqual(
    JSON.parse(readFileSync('src/data/rooms/run8.json', 'utf8')),
  );
});
