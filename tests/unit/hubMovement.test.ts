import { expect, it } from 'vitest';
import {
  hubMovement,
  hubMovementSchema,
  movementHeadcount,
  movementStage,
} from '../../src/world/hubMovement';

const at = (playerLevel: number, hideoutLevel: number, missions: number) =>
  movementHeadcount({ playerLevel, hideoutLevel, missions });

it('stan osobowy rośnie z poziomem gracza, kryjówką i misjami', () => {
  expect(at(1, 1, 0)).toBe(hubMovement.base);
  expect(at(2, 1, 0)).toBeGreaterThan(at(1, 1, 0));
  expect(at(1, 2, 0)).toBeGreaterThan(at(1, 1, 0));
  expect(at(1, 1, 1)).toBeGreaterThan(at(1, 1, 0));
  // Koniec gry: setki ludzi zamiast kilkudziesięciu.
  expect(at(30, 10, 20)).toBeGreaterThan(6 * at(1, 1, 0));
  expect(at(0, 0, -3)).toBe(hubMovement.base);
});

it('każdy etap da się osiągnąć, a poziomy 1, 10, 20 i 30 wyglądają inaczej', () => {
  const stages = [at(1, 1, 0), at(10, 3, 7), at(20, 6, 14), at(30, 10, 20)].map(
    (n) => movementStage(n),
  );
  expect(new Set(stages).size).toBe(4);
  expect([...stages].sort()).toEqual(stages);
  expect(stages.at(-1)).toBe(hubMovement.stages.length);
  for (const [i, { from }] of hubMovement.stages.entries())
    expect(movementStage(from)).toBe(i + 1);
});

it('progi etapów muszą rosnąć od zera', () => {
  const wrong = (stages: unknown) =>
    hubMovementSchema.safeParse({ ...hubMovement, stages }).success;
  expect(wrong([{ id: 'a', from: 5 }])).toBe(false);
  expect(
    wrong([
      { id: 'a', from: 0 },
      { id: 'b', from: 0 },
    ]),
  ).toBe(false);
});
