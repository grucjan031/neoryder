import { describe, expect, it, vi } from 'vitest';
import {
  CoverMap,
  type CoverMapConfig,
  type CoverPoint,
} from '../../src/enemies/cover/coverMap';
import {
  CoverReservations,
  pickCover,
  type CoverQuery,
  type CoverWeights,
} from '../../src/enemies/cover/coverSelect';
import { Rng } from '../../src/core/rng';
import type { Vec3 } from '../../src/core/math';

const config = { peekStepM: 0.8 } as CoverMapConfig;
const weights: CoverWeights = {
  travel: 1,
  angle: 1,
  range: 0.8,
  preferredRangeM: 9,
  spacing: 1.2,
  spacingM: 3,
  approach: 1.5,
  minFacing: 0.35,
  maxRayCandidates: 3,
  crouchEyeM: 0.8,
  standEyeM: 1.55,
};
const point = (id: number, x: number, z = 0): CoverPoint => ({
  id,
  position: { x, y: 0, z },
  normal: { x: 0, z: -1 },
  height: 'low',
  peeks: ['over'],
  blockIndex: id,
});
const map = new CoverMap(
  Array.from({ length: 8 }, (_, i) => point(i, i)),
  config,
);
const query: CoverQuery = {
  from: { x: 0, y: 0, z: 0 },
  threat: { x: 0, y: 1.5, z: 9 },
  minThreatM: 3,
  maxThreatM: 20,
  radiusM: 10,
  owner: 5,
};
/** Zasłonięte są tylko oczy w przysiadzie: ukrycie działa, wychylenie ma strzał. */
const deps = {
  losBlocked: (from: Vec3) => from.y < 1,
  reachable: () => true,
};
const pick = (
  q: Partial<CoverQuery> = {},
  reservations = new CoverReservations(),
  d = deps,
) =>
  pickCover(
    map,
    reservations,
    { ...query, ...q },
    d,
    weights,
    new Rng('cover'),
  );

describe('rezerwacje osłon', () => {
  it('jeden punkt dla jednego wroga, zwolnienie po śmierci', () => {
    const r = new CoverReservations();
    expect(r.reserve(1, 10)).toBe(true);
    expect(r.reserve(1, 11)).toBe(false);
    expect(r.reserve(1, 10)).toBe(true);
    expect(r.ownerOf(1)).toBe(10);
    r.release(10);
    expect(r.ownerOf(1)).toBeUndefined();
    expect(r.reserve(1, 11)).toBe(true);
    expect(r.reserve(2, 11)).toBe(true);
    expect(r.ownerOf(1)).toBeUndefined();
  });
});

describe('wybór osłony', () => {
  it('bierze najbliższy punkt, który zasłania i daje strzał', () => {
    expect(pick()).toEqual({ point: map.points[0], side: 'over' });
  });

  it('omija cudze i unikane punkty', () => {
    const r = new CoverReservations();
    r.reserve(0, 99);
    expect(pick({}, r)!.point.id).not.toBe(0);
    expect(pick({ avoidPointId: 0 })!.point.id).toBe(1);
  });

  it('odrzuca punkt bez zasłony, bez strzału, tyłem i poza zasięgiem', () => {
    for (const losBlocked of [() => false, () => true])
      expect(pick({}, undefined, { ...deps, losBlocked })).toBeNull();
    expect(pick({ threat: { x: 0, y: 1.5, z: -9 } })).toBeNull();
    expect(pick({ maxThreatM: 4 })).toBeNull();
    expect(pick({ radiusM: 1, avoidPointId: 0 })!.point.id).toBe(1);
    expect(pick({}, undefined, { ...deps, reachable: () => false })).toBeNull();
  });

  it('wysyła promienie najwyżej dla maxRayCandidates punktów', () => {
    const losBlocked = vi.fn(() => false);
    const reachable = vi.fn(() => true);
    expect(pick({}, undefined, { losBlocked, reachable })).toBeNull();
    expect(losBlocked).toHaveBeenCalledTimes(weights.maxRayCandidates);
    expect(reachable).toHaveBeenCalledTimes(weights.maxRayCandidates);
  });

  it('remisy rozstrzyga seed', () => {
    const twins = new CoverMap([point(0, -1), point(1, 1)], config);
    const run = (seed: number) =>
      pickCover(
        twins,
        new CoverReservations(),
        query,
        deps,
        weights,
        new Rng(seed),
      )!.point.id;
    const seeds = Array.from({ length: 20 }, (_, i) => i);
    expect(seeds.map(run)).toEqual(seeds.map(run));
    expect(new Set(seeds.map(run)).size).toBe(2);
  });
});
