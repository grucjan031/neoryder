import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildCoverMap,
  peekPosition,
  type CoverMapConfig,
  type CoverPoint,
  type RoomBlock,
} from '../../src/enemies/cover/coverMap';
import { contains, orientedBox } from '../../src/world/mapAuditGeometry';
import { roomDefinitions } from '../../src/world/rooms';

const config: CoverMapConfig = {
  lowMinM: 0.85,
  lowMaxM: 1.45,
  highMinM: 1.7,
  capsuleRadiusM: 0.35,
  capsuleHeightM: 1.8,
  wallGapM: 0.1,
  spacingM: 1.2,
  cornerInsetM: 0.35,
  floorToleranceM: 0.08,
  peekStepM: 0.8,
};

const block = (
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  extra: Partial<RoomBlock> = {},
): RoomBlock => ({
  position: { x, y, z },
  size: { x: sx, y: sy, z: sz },
  ...extra,
});
/** Płyta o wierzchu na wysokości `top`. */
const floor = (size = 20, top = 0) =>
  block(0, top - 0.5, 0, size, 1, size, { walkable: true });
const crate = block(0, 0.6, 0, 2, 1.2, 2);
const wall = block(0, 1.5, 0, 4, 3, 1);

const sides = (points: readonly CoverPoint[]) =>
  new Set(
    points.map((p) => `${Math.round(p.normal.x)},${Math.round(p.normal.z)}`),
  );
const build = (...blocks: RoomBlock[]) => buildCoverMap(blocks, config);

describe('mapa osłon', () => {
  it('niska skrzynia daje punkty z czterech stron z wychyleniem górą', () => {
    const { points } = build(floor(), crate);
    expect(sides(points).size).toBe(4);
    for (const p of points) {
      expect(p.height).toBe('low');
      expect(p.peeks).toContain('over');
      expect(p.blockIndex).toBe(1);
      expect(p.position.y).toBeCloseTo(0);
      expect(Math.hypot(p.normal.x, p.normal.z)).toBeCloseTo(1);
      // Normalna prowadzi od skrzyni do wroga.
      expect(p.position.x * p.normal.x + p.position.z * p.normal.z).toBeCloseTo(
        1 + 0.45,
      );
    }
  });

  it('wysoka ściana: tylko rogi, a wychylenie wychodzi poza ścianę', () => {
    const { points } = build(floor(), wall);
    expect(sides(points).size).toBe(4);
    const front = points.filter((p) => p.normal.z > 0.9);
    expect(front).toHaveLength(2);
    for (const p of front) {
      expect(p.height).toBe('high');
      const side = p.position.x > 0 ? 'right' : 'left';
      expect(p.peeks).toEqual([side]);
      const peek = peekPosition(p, side, config);
      expect(Math.abs(peek.x)).toBeGreaterThan(2 + config.capsuleRadiusM);
      expect(peek.z).toBeCloseTo(p.position.z);
    }
  });

  it('obsługuje blok obrócony o 30 stopni', () => {
    const yaw = Math.PI / 6;
    const { points } = build(
      floor(),
      block(0, 0.6, 0, 3, 1.2, 1, { rotation: { x: 0, y: yaw, z: 0 } }),
    );
    expect(points.length).toBeGreaterThanOrEqual(4);
    for (const p of points) {
      const angle = Math.atan2(p.normal.x, p.normal.z) - yaw;
      expect(Math.sin(angle * 2)).toBeCloseTo(0);
      const depth = Math.abs(Math.cos(angle)) > 0.9 ? 0.5 : 1.5;
      expect(p.position.x * p.normal.x + p.position.z * p.normal.z).toBeCloseTo(
        depth + 0.45,
      );
    }
  });

  it('pomija bloki pochylone, przepuszczające pociski, szklane i dynamiczne', () => {
    for (const extra of [
      { rotation: { x: 0.4, y: 0, z: 0 } },
      { bullets: false },
      { material: 'glass' as const },
      { model: 'crate_small' },
      { ceiling: true },
    ])
      expect(
        build(floor(), { ...crate, ...extra }).points,
        JSON.stringify(extra),
      ).toHaveLength(0);
  });

  const front = (blocks: RoomBlock[]) =>
    build(...blocks).points.filter(
      (p) => p.normal.z > 0.9 && p.blockIndex === 1,
    );

  it('odrzuca punkt przy ścianie obok, przy krawędzi i pod niskim stropem', () => {
    expect(front([floor(), crate]).length).toBeGreaterThan(0);
    // Ściana 0,3 m przed licem.
    expect(front([floor(), crate, block(0, 1.5, 1.55, 4, 3, 0.5)])).toEqual([]);
    // Podłoga kończy się 0,2 m za licem.
    expect(
      front([block(0, -0.5, -4.4, 20, 1, 11.2, { walkable: true }), crate]),
    ).toEqual([]);
    expect(front([floor(), crate, block(0, 1.6, 1.5, 4, 0.2, 1)])).toEqual([]);
  });

  it('wychylenie w sąsiednią ścianę nie jest ważne', () => {
    // Ściana przechodzi dalej drugim blokiem: prawy róg pierwszego nie istnieje.
    const { points } = build(floor(), wall, block(4, 1.5, 0, 4, 3, 1));
    const first = points.filter((p) => p.blockIndex === 1 && p.normal.z > 0.9);
    expect(first.map((p) => p.peeks)).toEqual([['left']]);
  });

  it('bloki ułożone jeden na drugim liczą się jako jedna wysoka osłona', () => {
    const { points } = build(floor(), crate, block(0, 2.2, 0, 2, 2, 2));
    expect(points.length).toBeGreaterThan(0);
    expect(points.every((p) => p.height === 'high')).toBe(true);
  });

  it('działa na piętrze nad piętrem', () => {
    const { points } = build(
      floor(),
      crate,
      block(0, 3.8, 0, 20, 0.4, 20, { walkable: true }),
      block(0, 4.6, 0, 2, 1.2, 2),
    );
    const levels = new Set(points.map((p) => p.position.y.toFixed(2)));
    expect(levels).toEqual(new Set(['0.00', '4.00']));
  });

  it('daje stabilne id i szuka punktów w promieniu', () => {
    const map = build(floor(), crate, block(6, 1.5, 6, 4, 3, 1));
    expect(build(floor(), crate, block(6, 1.5, 6, 4, 3, 1)).points).toEqual(
      map.points,
    );
    expect(map.points.map((p) => p.id)).toEqual(map.points.map((_, i) => i));
    const at = { x: 0, y: 0, z: 2 };
    const out = [map.points[0]!];
    expect(map.near(at, 3, out)).toBe(out);
    expect(out.map((p) => p.id).sort((a, b) => a - b)).toEqual(
      map.points
        .filter(
          (p) => Math.hypot(p.position.x, p.position.y, p.position.z - 2) <= 3,
        )
        .map((p) => p.id),
    );
  });
});

/** Mapy z mniej niż 10 punktami: id i powód. */
const exceptions: Record<string, string> = {
  run19:
    'wszystkie bloki są ukryte i przepuszczają pociski (kształt dają modele)',
};

describe('mapa osłon na prawdziwych mapach', () => {
  const ids = readdirSync('src/data/rooms')
    .filter((name) => /^run\d+\.json$/.test(name))
    .map((name) => name.slice(0, -'.json'.length));

  it.each(ids)('%s', (id) => {
    const { blocks } = roomDefinitions.get(id)!;
    const times: number[] = [];
    let map = buildCoverMap(blocks, config);
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      map = buildCoverMap(blocks, config);
      times.push(performance.now() - start);
    }
    const ms = times.sort((a, b) => a - b)[1]!;
    const low = map.points.filter((p) => p.height === 'low').length;
    console.log(
      `${id}: low ${low}, high ${map.points.length - low}, ${ms.toFixed(1)} ms`,
    );
    if (!exceptions[id]) expect(map.points.length).toBeGreaterThanOrEqual(10);
    expect(ms).toBeLessThan(150);

    const boxes = blocks.map((b) =>
      orientedBox(b.position, b.size, b.rotation),
    );
    const inside = map.points.filter(({ position: p }) =>
      [0.2, 0.9, 1.6].some((h) => {
        const probe = { x: p.x, y: p.y + h, z: p.z };
        return boxes.some((box) => contains(box, probe, -0.001));
      }),
    );
    expect(inside).toEqual([]);
  });
});
