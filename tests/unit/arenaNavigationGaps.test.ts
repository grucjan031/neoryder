import { describe, expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { ArenaSurfaceNavigation } from '../../src/world/arenaSurfaceNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import type { RoomDefinition } from '../../src/world/roomSchema';

type Block = RoomDefinition['blocks'][number];
const FLOOR: Block = {
  position: { x: 0, y: -0.5, z: 0 },
  size: { x: 12, y: 1, z: 12 },
  walkable: true,
};
const START = { x: -4, y: 0, z: -4 };

function navigate(blocks: Block[], settings = tuning) {
  return new ArenaSurfaceNavigation(
    {
      ...roomDefinitions.get('arenaOverpass')!,
      playerSpawn: START,
      blocks: [FLOOR, ...blocks],
      arena: {
        ...roomDefinitions.get('arenaOverpass')!.arena!,
        navigationCellM: 0.5,
        navigationClearanceM: 0.4,
        navigationMaxRiseM: 0.35,
        navigationHeadroomM: 2.2,
      },
    } as RoomDefinition,
    settings,
  );
}
/** Ściana w poprzek (z = 0) z jedną przerwą od x0 do x1. */
const wallWithGap = (x0: number, x1: number): Block[] => [
  {
    position: { x: (-6 + x0) / 2, y: 1.5, z: 0 },
    size: { x: x0 + 6, y: 3, z: 0.4 },
  },
  {
    position: { x: (x1 + 6) / 2, y: 1.5, z: 0 },
    size: { x: 6 - x1, y: 3, z: 0.4 },
  },
];

describe('przejścia, w które nie trafia środek komórki', () => {
  const goal = { x: 1, y: 0, z: 4 };
  it.each([0.5, 0.6, 0.7, 0.8, 0.9, 1])(
    'przechodzi przez przerwę 1 m zaczynającą się w x = %s',
    (x0) => {
      const path = navigate(wallWithGap(x0, x0 + 1)).path(START, goal);
      expect(path.length).toBeGreaterThan(0);
      for (const p of path)
        if (Math.abs(p.z) < 0.6) {
          expect(p.x).toBeGreaterThanOrEqual(x0 + 0.4 - 1e-6);
          expect(p.x).toBeLessThanOrEqual(x0 + 0.6 + 1e-6);
        }
    },
  );
  it('nie wpuszcza w przerwę węższą od kapsuły', () => {
    expect(navigate(wallWithGap(0.8, 1.5)).path(START, goal)).toEqual([]);
  });
  it('bez odsunięcia punktu ta sama przerwa jest zamknięta', () => {
    const settings = {
      ...tuning,
      arena: { ...tuning.arena, navNudgeCells: 0 },
    };
    expect(navigate(wallWithGap(0.5, 1.5), settings).path(START, goal)).toEqual(
      [],
    );
  });
  it('kolejne kroki `next` prowadzą przez odsunięty punkt bez utknięcia', () => {
    const nav = navigate(wallWithGap(0.5, 1.5));
    let at = { ...START };
    for (
      let i = 0;
      i < 400 && Math.hypot(at.x - goal.x, at.z - goal.z) > 0.2;
      i++
    ) {
      const to = nav.next(at, goal);
      const d = Math.hypot(to.x - at.x, to.z - at.z);
      const step = Math.min(0.1, d);
      at = {
        x: at.x + ((to.x - at.x) / (d || 1)) * step,
        y: 0,
        z: at.z + ((to.z - at.z) / (d || 1)) * step,
      };
    }
    expect(Math.hypot(at.x - goal.x, at.z - goal.z)).toBeLessThanOrEqual(0.2);
  });
});

it('dywan i blacha nie są przeszkodą, a próg wyższy od limitu już tak', () => {
  const strip = (height: number): Block => ({
    position: { x: 0, y: height / 2, z: 0 },
    size: { x: 12, y: height, z: 2 },
  });
  const goal = { x: 0, y: 0, z: 4 };
  const limit = tuning.arena.navIgnoredLedgeM;
  expect(limit).toBeLessThan(tuning.enemies.stepHeight);
  expect(navigate([strip(limit - 0.02)]).path(START, goal)).not.toEqual([]);
  expect(navigate([strip(limit + 0.05)]).path(START, goal)).toEqual([]);
});

it('cel na brzegu podestu wskazuje podest, a nie podłogę pod nim', () => {
  const deck: Block = {
    position: { x: 3, y: 2.9, z: 0 },
    size: { x: 4, y: 0.2, z: 4 },
    walkable: true,
  };
  const at = navigate([deck]).path(
    { x: 3, y: 3, z: 0 },
    { x: 1.1, y: 3, z: 0 },
  );
  expect(at.length).toBeGreaterThan(0);
  expect(at.every((p) => p.y > 2.9)).toBe(true);
});
