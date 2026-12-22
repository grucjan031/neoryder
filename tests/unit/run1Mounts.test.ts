import { Box3, Euler, Matrix3, Matrix4, Ray, Vector3 } from 'three';
import { OBB } from 'three/addons/math/OBB.js';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import modelBounds from '../../src/data/render/mapModelBounds.json';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run1')!;
const visible = room.blocks.filter((block) => block.visible !== false);
const down = new Vector3(0, -1, 0);

function hull(block: (typeof visible)[number]) {
  const r = block.rotation;
  return new OBB(
    new Vector3().copy(block.position),
    new Vector3().copy(block.size).multiplyScalar(0.5),
    new Matrix3().setFromMatrix4(
      new Matrix4().makeRotationFromEuler(new Euler(r?.x, r?.y, r?.z)),
    ),
  );
}

const decks = visible.filter((block) => block.walkable).map(hull);

function highestDeck(origin: Vector3) {
  const ray = new Ray(origin, down);
  return Math.max(
    ...decks.map(
      (deck) => deck.intersectRay(ray, new Vector3())?.y ?? -Infinity,
    ),
  );
}

it('przytwierdza oznakowanie ścienne do pełnych widocznych płaszczyzn', () => {
  const backings = visible.filter(
    (b) =>
      !b.rotation &&
      !b.walkable &&
      !b.ceiling &&
      b.material !== 'glass_clear' &&
      b.material !== 'steel_grating' &&
      (!b.model || b.model === 'wall_segment'),
  );
  const signs = room.signs!.filter((s) => s.kind === 'neon');
  expect(signs).toHaveLength(3);
  for (const decal of [
    ...room.decals!.filter((d) => d.surface === 'wall'),
    ...signs.map((s) => ({ ...s, surface: 'wall' as const })),
  ]) {
    expect(
      backings.some((b) => wallDecalFitsBlock(decal, b, 0.025)),
      JSON.stringify(decal),
    ).toBe(true);
  }
});

it('podpiera i rozdziela przecinające się oznaczenia posadzki', () => {
  const floor = room.decals!.filter((d) => d.surface === 'floor');
  const footprints = floor.map((d) => {
    const center = new Vector3(d.position.x, 0, d.position.z);
    const rotation = new Matrix4().makeRotationY(d.yaw);
    for (const u of [-0.499, -0.25, 0, 0.25, 0.499]) {
      for (const v of [-0.499, -0.25, 0, 0.25, 0.499]) {
        const point = new Vector3(u * d.size.w, 0, v * d.size.h)
          .applyMatrix4(rotation)
          .add(center);
        point.y = d.position.y + 0.001;
        const gap = d.position.y - highestDeck(point);
        expect(gap, JSON.stringify(d)).toBeGreaterThanOrEqual(-1e-6);
        expect(gap, JSON.stringify(d)).toBeLessThanOrEqual(0.015001);
      }
    }
    return new OBB(
      center,
      new Vector3(d.size.w / 2 - 1e-6, 0.01, d.size.h / 2 - 1e-6),
      new Matrix3().setFromMatrix4(rotation),
    );
  });
  for (const [i, d] of floor.entries()) {
    for (const [j, other] of floor.entries()) {
      if (j <= i || !footprints[i]!.intersectsOBB(footprints[j]!)) continue;
      expect(
        Math.abs(d.position.y - other.position.y),
        JSON.stringify([d, other]),
      ).toBeGreaterThanOrEqual(0.002 - 1e-8);
    }
  }
});

it('wiąże każde światło z widoczną oprawą i właściwą posadzką', () => {
  const b = modelBounds.wh_ceiling_lamp;
  const fixtures = room
    .decor!.filter((d) => d.model === 'wh_ceiling_lamp')
    .map((d) =>
      new Box3(new Vector3(...b.min), new Vector3(...b.max)).translate(
        new Vector3().copy(d.position),
      ),
    );
  // Światło wisi pod oprawą (do 1,6 m), a w snopie świetlika niżej, przy hali.
  const under = (point: Vector3, model: string, maxDrop: number) =>
    room.decor!.some((d) => {
      const drop = d.position.y - point.y;
      return (
        d.model === model &&
        Math.hypot(d.position.x - point.x, d.position.z - point.z) <= 0.8 &&
        drop >= 0 &&
        drop <= maxDrop
      );
    });
  const taskLamp = (point: Vector3) =>
    room.decor!.some(
      (d) =>
        d.model === 'wh_task_lamp' &&
        Math.hypot(d.position.x + 0.75 - point.x, d.position.z - point.z) <=
          0.3 &&
        Math.abs(point.y - 3.1) <= 0.5,
    );
  const luminous = visible
    .filter((b) => /^(light_|neon_)/.test(b.material ?? ''))
    .map(hull);
  const walls = visible
    .filter(
      (b) =>
        b.model === 'wall_segment' ||
        (!b.model &&
          !b.rotation &&
          !b.ceiling &&
          !b.walkable &&
          b.size.y >= 2 &&
          Math.min(b.size.x, b.size.z) <= 1 &&
          Math.max(b.size.x, b.size.z) >= 1.15 &&
          b.material !== 'steel_grating'),
    )
    .map(hull);
  for (const light of room.lights!) {
    const point = new Vector3().copy(light.position);
    const label = JSON.stringify(light);
    expect(light.floorY, label).toBeDefined();
    expect(highestDeck(point), label).toBeCloseTo(light.floorY!, 4);
    const gap = (shape: OBB) =>
      shape.clampPoint(point, new Vector3()).distanceTo(point);
    expect(Math.min(...walls.map(gap)), label).toBeGreaterThanOrEqual(1.6);
    expect(
      fixtures.some((shape) => shape.distanceToPoint(point) <= 0.6) ||
        luminous.some((shape) => gap(shape) <= 0.6) ||
        under(point, 'wh_ceiling_lamp', 1.6) ||
        under(point, 'kz_skylight', 6.6) ||
        taskLamp(point),
      label,
    ).toBe(true);
  }
});

it('zachowuje wolne miejsce nad widłami i przy końcach przenośników', () => {
  const colliders = room.blocks.map(hull);
  const occupied = (point: Vector3) =>
    colliders.some((shape) => shape.containsPoint(point));
  for (const prop of room.decor!) {
    if (prop.model === 'wh_forklift') {
      const sample = (y: number) =>
        new Vector3(1.05, y, 0.3)
          .applyMatrix4(new Matrix4().makeRotationY(prop.yaw ?? 0))
          .add(new Vector3().copy(prop.position));
      expect(occupied(sample(0.13)), JSON.stringify(prop)).toBe(true);
      expect(occupied(sample(1.2)), JSON.stringify(prop)).toBe(false);
    }
    if (prop.model === 'wh_conveyor_scanner') {
      const end = new Vector3()
        .copy(prop.position)
        .add(new Vector3(1.2, 0.8, 0));
      expect(occupied(end), JSON.stringify(prop)).toBe(true);
      end.y = 1.4;
      expect(occupied(end), JSON.stringify(prop)).toBe(false);
    }
  }
  expect(room.decor!.filter((d) => d.model === 'wh_forklift')).toHaveLength(5);
  expect(
    room.decor!.filter((d) => d.model === 'wh_conveyor_scanner'),
  ).toHaveLength(3);
});

it('zasłania spawny przed graczem w śluzie i podpiera oba progi drzwi', () => {
  const eye = new Vector3().copy(room.playerSpawn);
  eye.y += tuning.player.eyeHeight;
  const cover = visible
    .filter((b) => !b.walkable && b.material !== 'glass_clear')
    .map(hull);
  for (const spawn of room.spawnPoints) {
    const target = new Vector3(spawn.x, (spawn.y ?? 0) + 1.2, spawn.z);
    const ray = new Ray(eye, target.clone().sub(eye).normalize());
    expect(
      cover.some((shape) => {
        const hit = shape.intersectRay(ray, new Vector3());
        return hit !== null && eye.distanceTo(hit) < eye.distanceTo(target);
      }),
      JSON.stringify(spawn),
    ).toBe(true);
  }
  for (const { position, size } of room.doors) {
    for (const side of [-1, 1]) {
      const z = position.z + side * (size.z / 2 + 0.8);
      expect(highestDeck(new Vector3(position.x, 0.2, z))).toBeCloseTo(0);
    }
  }
});
