import { Box3, Euler, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { roomDefinitions } from '../../src/world/rooms';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';

const room = roomDefinitions.get('run6')!;
const blocks = room.blocks.filter((b) => b.visible !== false);
type Point = { x: number; y: number; z: number };
function local(b: (typeof blocks)[number]) {
  const r = b.rotation;
  return new Matrix4()
    .compose(
      new Vector3().copy(b.position),
      new Quaternion().setFromEuler(new Euler(r?.x, r?.y, r?.z)),
      new Vector3(1, 1, 1),
    )
    .invert();
}
function bounds(b: (typeof blocks)[number]) {
  const half = new Vector3().copy(b.size).multiplyScalar(0.5);
  return new Box3(half.clone().negate(), half);
}
function gap(p: Point, b: (typeof blocks)[number]) {
  return bounds(b).distanceToPoint(
    new Vector3().copy(p).applyMatrix4(local(b)),
  );
}
it('mocuje szyldy, ekrany i plakaty do widocznej konstrukcji', () => {
  const carriers = blocks.filter(
    (b) => !b.model && !/glass|grating|fence|mesh/.test(b.material ?? ''),
  );
  for (const s of [
    ...room.signs!,
    ...room.decals!.filter((d) => d.surface === 'wall'),
  ])
    expect(
      carriers.some((b) =>
        wallDecalFitsBlock({ ...s, surface: 'wall', yaw: s.yaw ?? 0 }, b),
      ),
      s.texture,
    ).toBe(true);
});

it('podpiera całą powierzchnię naklejek podłogowych i rozdziela warstwy o 2 mm', () => {
  const decals = room.decals!.filter((d) => d.surface === 'floor');
  for (const [i, d] of decals.entries()) {
    const yaw = d.yaw ?? 0;
    const corners = [-0.5, 0.5].flatMap((side) =>
      [-0.5, 0.5].map((end) => {
        const x = side * d.size.w;
        const z = end * d.size.h;
        return new Vector3(
          d.position.x + Math.cos(yaw) * x + Math.sin(yaw) * z,
          d.position.y,
          d.position.z - Math.sin(yaw) * x + Math.cos(yaw) * z,
        );
      }),
    );
    expect(
      blocks.some(
        (b) => !b.model && corners.every((point) => gap(point, b) < 0.025),
      ),
      d.texture,
    ).toBe(true);
    for (const b of decals.slice(i + 1)) {
      const a = new Box3().setFromPoints(corners);
      if (
        a.min.x < b.position.x + b.size.w / 2 &&
        a.max.x > b.position.x - b.size.w / 2 &&
        a.min.z < b.position.z + b.size.h / 2 &&
        a.max.z > b.position.z - b.size.h / 2
      )
        expect(Math.abs(d.position.y - b.position.y)).toBeGreaterThanOrEqual(
          0.002,
        );
    }
  }
});

it('utrzymuje oprawy z dala od ścian i wyłącza plamy światła', () => {
  expect(room.lights!.length).toBeLessThanOrEqual(64);
  const walls = blocks.filter(
    (b) =>
      b.size.y > 2.6 && Math.min(b.size.x, b.size.z) === 0.18 && !b.ceiling,
  );
  const lamps = room.decor!.filter((d) =>
    d.model.startsWith('bw_targ_paper_lantern'),
  );
  const stage = room.decor!.find((d) => d.model === 'bw_targ_stage')!;
  const stageSpots = [-2.88, 2.88].map(
    (x) =>
      new Vector3(
        stage.position.x + x,
        stage.position.y + 4.5,
        stage.position.z - 1.409,
      ),
  );
  const floors = room.blocks.filter(
    (b) =>
      b.walkable ||
      (b.visible === false &&
        b.position.x === 32.6 &&
        b.position.y === 0.8 &&
        b.position.z === -26),
  );
  for (const l of room.lights!) {
    expect(l.groundGlow).toBe(false);
    expect(l.cone).not.toBe(true);
    expect(l.floorY).toBeDefined();
    expect(
      walls.every((b) => gap(l.position, b) >= 1.6),
      JSON.stringify(l),
    ).toBe(true);
    expect(
      lamps.some(
        (d) =>
          Math.hypot(l.position.x - d.position.x, l.position.z - d.position.z) <
            0.02 && Math.abs(l.position.y - d.position.y) < 0.3,
      ) ||
        // Lampiony Wielkiego Czajnika wiszą na jego słupach.
        room.decor!.some(
          (d) =>
            d.model === 'run6_kettle' &&
            Math.hypot(
              l.position.x - d.position.x,
              l.position.z - d.position.z,
            ) < 2.7,
        ) ||
        stageSpots.some(
          (p) => p.distanceTo(new Vector3().copy(l.position)) < 0.4,
        ) ||
        blocks.some(
          (b) =>
            (b.material?.startsWith('neon_') ||
              ['rubber', 'light_panel'].includes(b.material ?? '')) &&
            gap(l.position, b) < 0.42,
        ),
      JSON.stringify(l),
    ).toBe(true);
    const floor = Math.max(
      ...floors.map((b) => {
        const ray = new Ray(
          new Vector3().copy(l.position),
          new Vector3(0, -1, 0),
        ).applyMatrix4(local(b));
        const hit = ray.intersectBox(bounds(b), new Vector3());
        return hit ? l.position.y - hit.distanceTo(ray.origin) : -Infinity;
      }),
    );
    expect(l.floorY, JSON.stringify(l)).toBeCloseTo(floor, 3);
    expect(
      blocks.every((b) => {
        const point = new Vector3().copy(l.position).applyMatrix4(local(b));
        return !bounds(b).expandByScalar(-0.002).containsPoint(point);
      }),
      JSON.stringify(l),
    ).toBe(true);
    for (const slab of blocks.filter(
      (b) => (b.ceiling && Math.max(b.size.x, b.size.z) >= 4) || b.walkable,
    )) {
      const underside = slab.position.y - slab.size.y / 2;
      if (
        underside > l.position.y &&
        Math.abs(l.position.x - slab.position.x) <= slab.size.x / 2 &&
        Math.abs(l.position.z - slab.position.z) <= slab.size.z / 2 &&
        !slab.rotation
      )
        expect(
          underside - l.position.y,
          JSON.stringify(l),
        ).toBeGreaterThanOrEqual(1.2);
    }
  }
});
it('chroni pełne połacie i zostawia obie szczeliny i pas doku pod deszczem', () => {
  const sheltered = (x: number, z: number) =>
    room.rainShelters!.some(
      (s) =>
        Math.abs(s.position.x - x) < s.size.x / 2 &&
        Math.abs(s.position.z - z) < s.size.z / 2,
    );
  for (const z of [-12, 0, 19]) {
    for (const x of [-2, 2]) expect(sheltered(x, z)).toBe(false);
    for (const x of [-5, 0, 5]) expect(sheltered(x, z)).toBe(true);
  }
  for (const z of [-36, -25, -19]) {
    expect(sheltered(27, z)).toBe(false);
    expect(sheltered(20, z)).toBe(true);
  }
});
it('kadruje dwanaście pisanek z dwóch metrów bez przesłon z brył', async () => {
  type Shot = {
    name: string;
    x: number;
    z: number;
    floorY: number;
    yaw: number;
    pitch: number;
  };
  const generators = import.meta.glob<Shot[]>(
    '../../tools/arenas/run/run6.mjs',
    {
      import: 'shots',
    },
  );
  const shots = await generators['../../tools/arenas/run/run6.mjs']!();
  const eggs = room.decals!.filter((d) => d.texture.startsWith('targ_ee_'));
  expect(eggs).toHaveLength(12);
  expect(shots).toHaveLength(35);
  for (const [i, d] of eggs.entries()) {
    const s = shots.find(
      (s) => s.name === 'ee' + String(i + 1).padStart(2, '0'),
    )!;
    const eye = new Vector3(s.x, s.floorY + 1.65, s.z),
      target = new Vector3().copy(d.position);
    const direction = new Vector3(0, 0, -1).applyEuler(
      new Euler((s.pitch * Math.PI) / 180, (s.yaw * Math.PI) / 180, 0, 'YXZ'),
    );
    const ray = new Ray(eye, direction);
    expect(ray.distanceToPoint(target), d.texture).toBeLessThan(0.01);
    expect(eye.distanceTo(target)).toBeGreaterThanOrEqual(1.8);
    expect(eye.distanceTo(target)).toBeLessThanOrEqual(2.2);
    for (const b of blocks) {
      const localRay = ray.clone().applyMatrix4(local(b)),
        hit = localRay.intersectBox(bounds(b), new Vector3());
      if (hit)
        expect(
          hit.distanceTo(localRay.origin),
          d.texture + ' ' + JSON.stringify(b.position),
        ).toBeGreaterThanOrEqual(eye.distanceTo(target) - 0.023);
    }
  }
});
