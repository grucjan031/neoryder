import { describe, expect, it } from 'vitest';
import {
  placeMark,
  revealed,
  storey,
  type MarkPlace,
} from '../../src/world/minimapGeometry';
import {
  convexHull,
  MinimapPlan,
  polygonArea,
  type PlanBlock,
} from '../../src/world/minimapPlan';
import { roomDefinitions } from '../../src/world/rooms';

const block = (
  position: [number, number, number],
  size: [number, number, number],
  extra: Partial<PlanBlock> = {},
): PlanBlock => ({
  position: { x: position[0], y: position[1], z: position[2] },
  size: { x: size[0], y: size[1], z: size[2] },
  ...extra,
});
const spawn = { x: 0, y: 0, z: 0 };
const ground = block([0, -0.1, 0], [20, 0.2, 20], { walkable: true });

describe('rzut pokoju na minimapę', () => {
  it('ściana, osłona, podest i sufit trafiają do właściwych warstw', () => {
    const plan = new MinimapPlan({
      playerSpawn: spawn,
      blocks: [
        ground,
        block([5, 1.5, 0], [0.3, 3, 8]),
        block([-4, 0.5, 0], [2, 1, 1]),
        block([0, 0.5, 6], [3, 1, 3], { walkable: true }),
        block([0, 3.1, 0], [20, 0.2, 20], { ceiling: true }),
        block([0, 2.6, 0], [1, 0.2, 1]),
      ],
    });
    expect(plan.levels).toHaveLength(1);
    const floor = plan.floor(0);
    expect(floor.walls).toHaveLength(1);
    expect(floor.covers).toHaveLength(1);
    expect(floor.floors.map((f) => f.raise)).toEqual([0, 1]);
    // Rzut powstaje raz.
    expect(plan.floor(0)).toBe(floor);
  });

  it('piętra: osobne rzuty, wybór wysokością stóp z histerezą na schodach', () => {
    const plan = new MinimapPlan({
      playerSpawn: spawn,
      blocks: [
        ground,
        block([0, 3.9, 0], [20, 0.2, 20], { walkable: true }),
        block([3, 1.5, 0], [0.3, 3, 4]),
        block([-3, 5.5, 0], [0.3, 3, 4]),
      ],
    });
    expect(plan.levels).toHaveLength(2);
    expect(plan.floor(0).walls[0]![0]).toBeGreaterThan(0);
    expect(plan.floor(1).walls[0]![0]).toBeLessThan(0);
    expect(plan.levelAt(0.1)).toBe(0);
    expect(plan.levelAt(3.9)).toBe(1);
    expect(plan.levelAt(2.2, 0)).toBe(0);
    expect(plan.levelAt(2.2, 1)).toBe(1);
  });

  it('obrócona bryła daje obrócony prostokąt o tym samym polu', () => {
    const plan = new MinimapPlan({
      playerSpawn: spawn,
      blocks: [
        ground,
        block([0, 1.5, 0], [4, 3, 1], {
          rotation: { x: 0, y: Math.PI / 5, z: 0 },
        }),
      ],
    });
    const wall = plan.floor(0).walls[0]!;
    expect(wall).toHaveLength(8);
    expect(polygonArea(wall)).toBeCloseTo(4);
    expect(
      convexHull([
        [0, 0],
        [2, 0],
        [1, 1],
        [2, 2],
        [0, 2],
      ]),
    ).toHaveLength(8);
  });

  it.each([
    'run1',
    'run9',
    'run28',
    'run30',
    'run31',
    'run32',
    'run33',
    'arenaRailYard',
    'boss1',
  ])(
    '%s: gracz startuje na podłodze rzutu, a rzut powstaje poniżej 60 ms',
    (id) => {
      const room = roomDefinitions.get(id)!;
      const build = () => {
        const start = performance.now();
        const plan = new MinimapPlan({
          ...room,
          spawnPoints: room.spawnPoints ?? [],
        });
        const floor = plan.floor(plan.levelAt(room.playerSpawn.y));
        return { floor, ms: performance.now() - start };
      };
      // Najlepszy z kilku przebiegów: pojedynczy zależy od obciążenia maszyny.
      const runs = Array.from({ length: 5 }, build);
      const { floor } = runs[0]!;
      expect(Math.min(...runs.map(({ ms }) => ms))).toBeLessThan(60);
      expect(Math.abs(floor.y - room.playerSpawn.y)).toBeLessThan(1);
      expect(floor.floors.length).toBeGreaterThan(0);
      expect(floor.walls.length).toBeGreaterThan(3);
    },
  );
});

describe('znaki minimapy', () => {
  const place = (dx: number, dz: number, yaw = 0): MarkPlace =>
    placeMark(dx, dz, yaw, 20, 0.86, {
      x: 0,
      y: 0,
      outside: false,
      angle: 0,
      distanceM: 0,
    });

  it('stała północ: −Z jest u góry; obrót stawia kierunek patrzenia u góry', () => {
    expect(place(0, -10).y).toBeCloseTo(-0.5);
    expect(place(10, 0).x).toBeCloseTo(0.5);
    // Gracz patrzy w −X (yaw 90°): punkt na −X jest na wprost.
    const ahead = place(-10, 0, Math.PI / 2);
    expect(ahead.x).toBeCloseTo(0);
    expect(ahead.y).toBeCloseTo(-0.5);
  });

  it('poza zasięgiem znak staje na krawędzi i wskazuje kierunek', () => {
    const p = place(40, 0);
    expect(p.outside).toBe(true);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(0.86);
    expect(p.angle).toBeCloseTo(Math.PI / 2);
    expect(place(3, 3).outside).toBe(false);
  });

  it('piętro względem gracza', () => {
    expect([3, 0.5, -3].map((dy) => storey(dy, 2.1))).toEqual([1, 0, -1]);
  });

  it('nie zdradza martwych, zamaskowanych, znikających ani strażników przed alarmem', () => {
    const enemy = (current: object, perception?: string, removed = false) => ({
      removed,
      current: { state: 'chase', ...current },
      ...(perception && { perception: { state: perception } }),
    });
    expect(revealed(enemy({}))).toBe(true);
    expect(revealed(enemy({}, undefined, true))).toBe(false);
    expect(revealed(enemy({ state: 'dead' }))).toBe(false);
    expect(revealed(enemy({ cloak: { hidden: true } }))).toBe(false);
    expect(revealed(enemy({ cloak: { hidden: false } }))).toBe(true);
    expect(revealed(enemy({ duel: { hidden: true } }))).toBe(false);
    for (const state of ['unaware', 'suspicious', 'searching'])
      expect(revealed(enemy({}, state))).toBe(false);
    expect(revealed(enemy({}, 'alerted'))).toBe(true);
  });
});
