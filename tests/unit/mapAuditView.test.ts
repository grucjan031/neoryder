import { Box3, Vector3, Ray } from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import bounds from '../../src/data/render/mapModelBounds.json';
import { auditMap, type AuditMapData } from '../../src/world/mapAudit';
import { ArenaSurfaceNavigation } from '../../src/world/arenaSurfaceNavigation';
import type { RoomDefinition } from '../../src/world/roomSchema';

const point = (x: number, y: number, z: number) => ({ x, y, z });
const floor = {
  position: point(0, -0.5, 0),
  size: point(40, 1, 40),
  walkable: true,
};
const base = { id: 'test', playerSpawn: point(-8, 0, 0), blocks: [floor] };
const vec = ({ x, y, z }: typeof base.playerSpawn) => new Vector3(x, y, z);
const full = (map: AuditMapData) => auditMap(map, { full: true });

it('30 punktów ze stałym seedem: podłoga w komponencie spawnu, dystans, celownik i promień przez bryły i GLB', () => {
  const rng = new Rng('AUDYT-Z3');
  const spawnPoints = Array.from({ length: 30 }, () =>
    point(rng.float(-15, 15), 0, rng.float(6, 15)),
  );
  const obstacle = { position: point(0, 1.5, 5), size: point(10, 3, 0.5) };
  const map = {
    ...base,
    blocks: [floor, obstacle],
    spawnPoints,
    decor: [{ model: 'city_car', position: point(0, 0, 2) }],
  };
  const nav = new ArenaSurfaceNavigation(map as unknown as RoomDefinition);
  const car = bounds.city_car;
  const offset = new Vector3(0, 0, 2);
  const boxes = [
    new Box3().setFromCenterAndSize(vec(obstacle.position), vec(obstacle.size)),
    new Box3(
      new Vector3().fromArray(car.min).add(offset),
      new Vector3().fromArray(car.max).add(offset),
    ),
  ];
  const rows = full(map).filter((f) => f.rule === 'darkCombatZone');
  expect(rows).toHaveLength(30);
  for (const f of rows) {
    expect(f.reproduce.view).toBe('clear');
    const [x, z, yaw, pitch, y] = f.reproduce.console
      .split(' ')
      .slice(1)
      .map(Number);
    const pos = point(x!, y!, z!);
    expect(pos).toEqual(f.player);
    expect(y).toBe(0);
    const route = nav.path(base.playerSpawn, pos);
    expect(route.at(-2)).toEqual(pos);
    const eye = vec(pos);
    eye.y += tuning.player.eyeHeight;
    const target = vec(f.position);
    const length = eye.distanceTo(target);
    expect(length).toBeGreaterThanOrEqual(3);
    expect(length).toBeLessThanOrEqual(7);
    const dir = target.sub(eye).normalize();
    const a = (yaw! * Math.PI) / 180,
      b = (pitch! * Math.PI) / 180;
    expect(
      dir.distanceTo(
        new Vector3(
          -Math.sin(a) * Math.cos(b),
          Math.sin(b),
          -Math.cos(a) * Math.cos(b),
        ),
      ),
    ).toBeLessThan(0.0002);
    const ray = new Ray(eye, dir);
    for (const box of boxes) {
      expect(box.containsPoint(eye)).toBe(false);
      const hit = ray.intersectBox(box, new Vector3());
      expect(hit ? eye.distanceTo(hit) : Infinity).toBeGreaterThanOrEqual(
        length,
      );
    }
  }
});

it('duży model mieści wszystkie narożniki w kadrze FPP', () => {
  const scale = 7;
  const rows = full({
    ...base,
    blocks: [{ ...floor, size: point(90, 1, 90) }],
    decor: [{ model: 'city_car', position: point(0, 0, 0), scale }],
  });
  const f = rows.find((f) => f.rule === 'noCollisionLargeProp')!;
  expect(f.reproduce.view).toBe('clear');
  const eye = vec(f.player);
  eye.y += tuning.player.eyeHeight;
  const forward = vec(f.reproduce.target!).sub(eye).normalize();
  const right = forward
    .clone()
    .cross(new Vector3(0, 1, 0))
    .normalize();
  const up = right.clone().cross(forward);
  const car = bounds.city_car;
  for (const x of [car.min[0]!, car.max[0]!])
    for (const y of [car.min[1]!, car.max[1]!])
      for (const z of [car.min[2]!, car.max[2]!]) {
        const corner = new Vector3(x, y, z).multiplyScalar(scale).sub(eye);
        const half =
          corner.dot(forward) * Math.tan((tuning.camera.fov * Math.PI) / 360);
        expect(Math.abs(corner.dot(up))).toBeLessThan(half);
        expect(Math.abs(corner.dot(right))).toBeLessThan((half * 16) / 9);
      }
});
it('pomija zrzut dla odłączonej wyspy oraz celu całkowicie otoczonego obwiednią modelu', () => {
  const map = {
    ...base,
    blocks: [floor, { ...floor, position: point(80, -0.5, 0) }],
    spawnPoints: [point(80, 0, 0), point(0, 0.5, 0)],
    decor: [{ model: 'city_car', position: point(0, 0, 0) }],
  };
  expect(
    full(map)
      .filter((f) => f.rule === 'darkCombatZone')
      .map((f) => f.reproduce),
  ).toMatchObject([
    { view: 'blind', console: '' },
    { view: 'blind', console: '' },
  ]);
});

it('stacja w zasięgu od krawędzi i cel z pozycji misji; brak pozycji, poza mapą i wewnątrz bryły', () => {
  const map = {
    ...base,
    blocks: [floor, { position: point(0, 1, 0), size: point(1, 2, 1) }],
    stations: [{ position: point(21, 0, 0) }, { position: point(26, 0, 0) }],
    objectives: [{ id: 'a', kind: 'interact', position: point(4, 0, 0) }],
    objectiveOrder: ['a', 'b', 'c', 'd'],
    objectivePositions: { c: point(25, 0, 0), d: point(0, 1, 0) },
  };
  const rows = full(map);
  expect(
    rows
      .filter((f) => f.rule === 'unreachable' && f.path.startsWith('stations'))
      .map((f) => f.path),
  ).toEqual(['stations[1]']);
  expect(
    rows.filter((f) => f.rule === 'objectiveNoMarker').map((f) => f.path),
  ).toEqual([
    'objectivePositions.b',
    'objectivePositions.c',
    'objectivePositions.d',
  ]);
});
