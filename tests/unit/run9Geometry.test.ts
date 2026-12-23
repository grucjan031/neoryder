import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { roomDefinitions } from '../../src/world/rooms';
import { expectSeparateUndersides } from './mapReviewGeometry';

const room = roomDefinitions.get('run9')!;

it('run9: rozdziela dolne lica siatki świetlika, listew i narożników balustrad', () => {
  expectSeparateUndersides(room);
});

it('run9: zachowuje proporcje oznakowania windy, ostrzeżeń i szyldów stacji', () => {
  const markings = room.decals!.filter((d) =>
    ['off_elevator_floor_zone', 'floor_hazard'].includes(d.texture),
  );
  expect(markings).toHaveLength(3);
  for (const d of markings)
    expect(d.size.w / d.size.h, d.texture).toBeCloseTo(
      d.texture === 'floor_hazard' ? 1 : 2,
    );
  const signs = room.signs!.filter((s) =>
    ['stn_sign_stacja', 'hotel', 'implants', 'iskra_mono'].includes(s.texture),
  );
  expect(signs).toHaveLength(4);
  for (const sign of signs)
    expect(sign.size.w / sign.size.h, sign.texture).toBeCloseTo(
      sign.texture === 'stn_sign_stacja' ? 4 : 2,
    );
});

it('run9: odtwarza zapisany JSON z generatora', async () => {
  const path = '../../tools/arenas/run/run9.mjs';
  const { default: generate }: { default: () => { toRoom(): unknown } } =
    await import(path);
  expect(JSON.parse(JSON.stringify(generate().toRoom()))).toEqual(
    JSON.parse(readFileSync('src/data/rooms/run9.json', 'utf8')),
  );
});
