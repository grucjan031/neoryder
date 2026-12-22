import { Box3, Euler, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import materials from '../../src/data/render/arenaMaterials.json';
import modelBounds from '../../src/data/render/mapModelBounds.json';
import { roomDefinitions } from '../../src/world/rooms';
const room = roomDefinitions.get('run9')!;
const blocks = room.blocks.filter((b) => b.visible !== false);
const transparent = new Set(
  Object.entries(materials)
    .filter(([, m]) => 'opacity' in m && m.opacity < 1)
    .map(([id]) => id),
);
const modelDefs: Record<string, { min: number[]; max: number[] }> = modelBounds;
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
function hitDistance(b: (typeof blocks)[number], ray: Ray) {
  const localRay = ray.clone().applyMatrix4(local(b));
  const hit = localRay.intersectBox(bounds(b), new Vector3());
  return hit?.distanceTo(localRay.origin) ?? Infinity;
}
it('podpiera cały prostokąt szyldu lub naklejki widoczną, pełną bryłą', () => {
  const carriers = blocks.filter(
    (b) => !b.model && !transparent.has(b.material ?? ''),
  );
  for (const s of [
    ...room.signs!,
    ...room.decals!.filter((d) => d.surface === 'wall'),
  ]) {
    const normal = new Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const tangent = new Vector3(normal.z, 0, -normal.x);
    const corners = [-1, 1].flatMap((side) =>
      [-1, 1].map((up) =>
        new Vector3()
          .copy(s.position)
          .addScaledVector(tangent, side * (s.size.w / 2 - 0.0001))
          .add(new Vector3(0, up * (s.size.h / 2 - 0.0001), 0)),
      ),
    );
    expect(
      carriers.some((b) =>
        corners.every(
          (corner) =>
            hitDistance(b, new Ray(corner, normal.clone().negate())) < 0.101,
        ),
      ),
      s.texture + ' ' + JSON.stringify(s.position),
    ).toBe(true);
  }
});
it('oddziela nakładające się naklejki i podpiera je na całej posadzce', () => {
  const decals = room
    .decals!.filter((d) => d.surface === 'floor')
    .map((d) => {
      expect(Math.sin(2 * d.yaw)).toBeCloseTo(0);
      const swap = Math.abs(Math.sin(d.yaw)) > 0.5;
      const w = swap ? d.size.h : d.size.w;
      const h = swap ? d.size.w : d.size.h;
      for (const x of [-0.5, 0, 0.5]) {
        for (const z of [-0.5, 0, 0.5]) {
          const ray = new Ray(
            new Vector3(
              d.position.x + w * x,
              d.position.y,
              d.position.z + h * z,
            ),
            new Vector3(0, -1, 0),
          );
          expect(
            floorSlabs.some((b) => hitDistance(b, ray) < 0.04),
            d.texture + ' ' + JSON.stringify(d.position),
          ).toBe(true);
        }
      }
      return { ...d.position, w, h, texture: d.texture };
    });
  for (const [i, a] of decals.entries())
    for (const b of decals.slice(i + 1))
      if (
        Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
        Math.abs(a.z - b.z) < (a.h + b.h) / 2
      )
        expect(
          Math.abs(a.y - b.y),
          a.texture + ' / ' + b.texture,
        ).toBeGreaterThanOrEqual(0.002);
});
it('zachowuje rozłączne obwiednie modeli po obrocie', () => {
  const objects = [
    ...blocks
      .filter((b) => b.model)
      .map((b) => ({
        label: b.model + ' ' + JSON.stringify(b.position),
        box: bounds(b).applyMatrix4(local(b).invert()),
      })),
    ...room.decor!.map((d) => {
      const ref = modelDefs[d.model]!;
      const scale = d.scale ?? 1;
      return {
        label: d.model + ' ' + JSON.stringify(d.position),
        box: new Box3(
          new Vector3().fromArray(ref.min).multiplyScalar(scale),
          new Vector3().fromArray(ref.max).multiplyScalar(scale),
        ).applyMatrix4(
          new Matrix4()
            .makeRotationY(d.yaw ?? 0)
            .setPosition(d.position.x, d.position.y, d.position.z),
        ),
      };
    }),
  ];
  for (const [i, a] of objects.entries())
    for (const b of objects.slice(i + 1)) {
      const overlap = a.box.clone().intersect(b.box).getSize(new Vector3());
      expect(
        Math.min(overlap.x, overlap.y, overlap.z),
        a.label + ' / ' + b.label,
      ).toBeLessThan(0.002);
    }
});
const floorSlabs = blocks.filter((b) => b.walkable && !b.model);
it('utrzymuje oprawy z dala od ścian i wyłącza plamy światła', () => {
  expect(room.lights!.length).toBeLessThanOrEqual(64);
  const walls = blocks.filter(
    (b) =>
      b.size.y > 2.6 &&
      Math.abs(Math.min(b.size.x, b.size.z) - 0.18) < 0.00001 &&
      !b.ceiling,
  );
  const lamps = blocks.filter((b) =>
    b.model?.startsWith('bw_stn_pendant_lamp'),
  );
  for (const l of room.lights!) {
    expect(l.groundGlow).toBe(false);
    expect(l.cone).not.toBe(true);
    const ray = new Ray(new Vector3().copy(l.position), new Vector3(0, -1, 0));
    const floorY =
      l.position.y - Math.min(...floorSlabs.map((b) => hitDistance(b, ray)));
    expect(l.floorY, JSON.stringify(l)).toBeCloseTo(floorY);
    expect(
      blocks.some((b) => gap(l.position, b) < 0.001),
      JSON.stringify(l),
    ).toBe(false);
    expect(
      walls.every((b) => gap(l.position, b) >= 1.6),
      JSON.stringify(l),
    ).toBe(true);
    expect(
      lamps.some(
        (d) =>
          Math.hypot(l.position.x - d.position.x, l.position.z - d.position.z) <
            0.02 &&
          Math.abs(l.position.y - (d.position.y - d.size.y / 2)) < 0.3,
      ) ||
        blocks.some(
          (b) =>
            (b.material?.startsWith('neon_') || b.material === 'light_panel') &&
            gap(l.position, b) < 0.42,
        ) ||
        // Świecące kule zegara i obręcz żurawi są częścią modeli dekoracji.
        room.decor!.some(
          (d) =>
            /^run9_(clock|cranes)$/.test(d.model) &&
            Math.hypot(
              l.position.x - d.position.x,
              l.position.z - d.position.z,
            ) < 2.7,
        ),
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
it('przepuszcza deszcz przez wybite pole, ponad pociągiem i wzdłuż szyn', () => {
  const covered = (x: number, y: number, z: number) =>
    room.rainShelters!.some(
      (s) =>
        Math.abs(s.position.x - x) < s.size.x / 2 &&
        Math.abs(s.position.z - z) < s.size.z / 2 &&
        s.position.y + s.size.y / 2 > y,
    );
  for (const x of [-2, 2]) expect(covered(x, 1, 4)).toBe(true);
  for (const z of [-6, 12]) expect(covered(0, 1, z)).toBe(true);
  expect(covered(0, 1, 4)).toBe(false);
  for (const x of [-20, 0, 20]) {
    expect(covered(x, 1, -27)).toBe(true);
    expect(covered(x, 4, -27)).toBe(false);
    for (const z of [-34, -19]) expect(covered(x, 5, z)).toBe(true);
  }
  expect(covered(10, 1, -27)).toBe(false);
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
  const generator = '../../tools/arenas/run/run9.mjs';
  const { shots }: { shots: Shot[] } = await import(generator);
  const eggs = room.decals!.filter((d) => d.texture.startsWith('stn_ee_'));
  expect(eggs).toHaveLength(12);
  expect(shots).toHaveLength(36);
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
