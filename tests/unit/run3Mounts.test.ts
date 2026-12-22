import { describe, expect, it } from 'vitest';
import { Box3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import room from '../../src/data/rooms/run3.json';
import { roomSchema } from '../../src/world/roomSchema';
import modelBounds from '../../src/data/render/mapModelBounds.json';

const run3 = roomSchema.parse(room);
const blocks = run3.blocks.filter((block) => block.visible !== false);
const masonry = blocks.filter(
  (block) =>
    !block.model &&
    !['glass', 'glass_clear', 'steel_grating'].includes(block.material ?? ''),
);
const floors = blocks.filter(
  (block) => block.walkable && !block.rotation?.x && !block.rotation?.z,
);
type Point = { x: number; y: number; z: number };
type Mark = { position: Point; size: { w: number; h: number }; yaw: number };

function markPoint(
  mark: Mark,
  x: number,
  y: number,
  depth: number,
  floor: boolean,
) {
  return new Vector3(x * mark.size.w, y * mark.size.h, depth)
    .applyEuler(
      floor ? new Euler(-Math.PI / 2, 0, mark.yaw) : new Euler(0, mark.yaw, 0),
    )
    .add(mark.position);
}

function floorAt(point: Point) {
  return Math.max(
    ...floors.flatMap((floor) => {
      const top = floor.position.y + floor.size.y / 2;
      return top <= point.y && gap({ ...point, y: top }, floor) < 1e-6
        ? [top]
        : [];
    }),
  );
}

function decorBounds(decor: NonNullable<typeof run3.decor>[number]) {
  const bounds = modelBounds[decor.model as keyof typeof modelBounds];
  if (!bounds) throw new Error(decor.model);
  const scale = decor.scale ?? 1;
  return new Box3(
    new Vector3(...bounds.min).multiplyScalar(scale),
    new Vector3(...bounds.max).multiplyScalar(scale),
  )
    .applyMatrix4(new Matrix4().makeRotationY(decor.yaw ?? 0))
    .translate(new Vector3().copy(decor.position));
}

function blockBounds(block: (typeof blocks)[number]) {
  const half = new Vector3().copy(block.size).multiplyScalar(0.5);
  const { x, y, z } = block.rotation ?? {};
  return new Box3(half.clone().negate(), half)
    .applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(x, y, z)))
    .translate(new Vector3().copy(block.position));
}

function gap(point: Point, block: (typeof blocks)[number]) {
  const rotation = block.rotation;
  const local = new Vector3()
    .copy(point)
    .sub(block.position)
    .applyQuaternion(
      new Quaternion()
        .setFromEuler(new Euler(rotation?.x, rotation?.y, rotation?.z))
        .invert(),
    );
  return Math.hypot(
    ...(['x', 'y', 'z'] as const).map((axis) =>
      Math.max(0, Math.abs(local[axis]) - block.size[axis] / 2),
    ),
  );
}

describe('mocowania oznaczeń run3', () => {
  it('każdy szyld i decal ścienny ma pełny nieprzezroczysty podkład i odsłonięte lico', () => {
    for (const sign of [
      ...(run3.signs ?? []),
      ...(run3.decals ?? []).filter((decal) => decal.surface === 'wall'),
    ]) {
      const label = `${sign.texture}: ${JSON.stringify(sign.position)}`;
      for (const x of [-0.49, 0, 0.49])
        for (const y of [-0.49, 0, 0.49]) {
          const back = markPoint(sign, x, y, -0.08, false);
          const face = markPoint(sign, x, y, 0.012, false);
          expect(
            masonry.some((block) => gap(back, block) < 1e-6),
            label,
          ).toBe(true);
          expect(
            masonry.some((block) => gap(face, block) < 1e-6),
            label,
          ).toBe(false);
        }
    }
  });

  it('kaseton CHIMERA nad spocznikiem ma dwie linki zakotwione w stropie', () => {
    const sign = run3.signs!.find(
      (s) => s.texture === 'lab_chimera_incubator' && s.position.x === 0,
    )!;
    for (const side of [-1, 1]) {
      const attachment = markPoint(sign, side * 0.36, 0.4, -0.04, false);
      const cables = blocks.filter(
        (b) =>
          b.size.x <= 0.05 &&
          b.size.z <= 0.05 &&
          b.size.y > 0.1 &&
          gap(attachment, b) < 0.01,
      );
      expect(cables).toHaveLength(1);
      const cable = cables[0]!;
      const top = { ...cable.position, y: cable.position.y + cable.size.y / 2 };
      expect(blocks.some((b) => b.ceiling && gap(top, b) < 0.01)).toBe(true);
    }
  });

  it('decale posadzki leżą nad posadzką, a nakładające się warstwy dzieli co najmniej 2 mm', () => {
    const decals = (run3.decals ?? []).filter(
      (decal) => decal.surface === 'floor',
    );
    const corners = (decal: Mark) =>
      [-0.5, 0.5].flatMap((x) =>
        [-0.5, 0.5].map((y) => markPoint(decal, x, y, 0, true)),
      );
    for (const [i, decal] of decals.entries()) {
      const label = `${decal.texture}: ${JSON.stringify(decal.position)}`;
      for (const corner of corners(decal)) {
        expect(corner.y - floorAt(corner), label).toBeGreaterThanOrEqual(0);
        expect(corner.y - floorAt(corner), label).toBeLessThan(0.03);
      }
      for (const other of decals.slice(i + 1)) {
        if (Math.abs(decal.position.y - other.position.y) >= 0.002 - 1e-6)
          continue;
        const separatingAxis = [decal, other].some(({ yaw }) =>
          [
            new Vector3(Math.cos(yaw), 0, Math.sin(yaw)),
            new Vector3(-Math.sin(yaw), 0, Math.cos(yaw)),
          ].some((axis) => {
            const a = corners(decal).map((p) => p.dot(axis));
            const b = corners(other).map((p) => p.dot(axis));
            return (
              Math.min(...a) >= Math.max(...b) ||
              Math.min(...b) >= Math.max(...a)
            );
          }),
        );
        expect(separatingAxis, `${label} / ${other.texture}`).toBe(true);
      }
    }
  });

  it('światła mają poprawną wysokość posadzki, oprawę i co najmniej 1,6 m odstępu od ścian', () => {
    const fixtures = (run3.decor ?? [])
      .filter(({ model }) =>
        ['lab_ceiling_strip', 'lab_x51_coffer'].includes(model),
      )
      .map(decorBounds);
    // Kolektor ma otwarty środek. Świecą wskaźniki na jego dwóch poprzeczkach.
    const indicators = (run3.decor ?? [])
      .filter(({ model }) => model === 'lab_ceiling_manifold')
      .flatMap((manifold) =>
        [-2.25, 2.25].map((z) =>
          new Vector3(0, 4.61, z + 0.192)
            .multiplyScalar(manifold.scale ?? 1)
            .applyEuler(new Euler(0, manifold.yaw ?? 0, 0))
            .add(manifold.position),
        ),
      );
    const walls = blocks.filter(
      (b) =>
        !b.model &&
        !b.walkable &&
        !b.rotation &&
        b.size.y >= 2 &&
        Math.min(b.size.x, b.size.z) <= 0.55,
    );
    for (const light of run3.lights ?? []) {
      const label = JSON.stringify(light.position);
      expect(light.floorY, label).toBeCloseTo(floorAt(light.position), 5);
      expect(
        Math.min(...walls.map((wall) => gap(light.position, wall))),
        label,
      ).toBeGreaterThanOrEqual(1.6 - 1e-6);
      const p = new Vector3().copy(light.position);
      // Lampa może wisieć niżej niż oprawa, byle prosto pod nią.
      const nearbyFixture =
        fixtures.some(
          ({ min, max }) =>
            p.y <= max.y &&
            p.y >= min.y - 2.7 &&
            p.x >= min.x - 0.3 &&
            p.x <= max.x + 0.3 &&
            p.z >= min.z - 0.3 &&
            p.z <= max.z + 0.3,
        ) ||
        indicators.some((center) => center.distanceTo(p) <= 0.11) ||
        blocks.some(
          (block) => block.material === 'neon_violet' && gap(p, block) <= 0.05,
        );
      expect(nearbyFixture, label).toBe(true);
    }
  });

  it('modele z uwzględnieniem obrotu i skali nie przebijają płyt, stropów ani innych modeli', () => {
    const decor = (run3.decor ?? []).map((item) => ({
      label: `${item.model} ${JSON.stringify(item.position)}`,
      bounds: decorBounds(item),
    }));
    const modelBlocks = blocks
      .filter((block) => block.model)
      .map((block) => ({
        label: `${block.model} ${JSON.stringify(block.position)}`,
        bounds: blockBounds(block),
      }));
    const slabs = [...floors, ...masonry.filter((block) => block.ceiling)].map(
      (block) => ({
        label: `${block.material} ${JSON.stringify(block.position)}`,
        bounds: blockBounds(block),
      }),
    );
    const models = [...decor, ...modelBlocks];
    for (const [i, model] of models.entries()) {
      const peers = [...models.slice(i + 1), ...slabs];
      for (const peer of peers) {
        const overlap = model.bounds
          .clone()
          .intersect(peer.bounds)
          .getSize(new Vector3());
        expect(
          Math.min(overlap.x, overlap.y, overlap.z),
          `${model.label} / ${peer.label}`,
        ).toBeLessThanOrEqual(0.02);
      }
    }
  });

  it('ekrany reklamowe i tablice śledcze mają tył przy bloku ściany', () => {
    for (const decor of run3.decor ?? []) {
      if (
        decor.model !== 'city_ad_screen' &&
        decor.model !== 'lab_corkboard_evidence'
      )
        continue;
      const bounds = modelBounds[decor.model];
      const back = new Vector3(
        0,
        (bounds.min[1]! + bounds.max[1]!) / 2,
        bounds.min[2],
      )
        .applyAxisAngle(new Vector3(0, 1, 0), decor.yaw ?? 0)
        .add(decor.position);
      expect(
        blocks.some((block) => !block.model && gap(back, block) <= 0.1),
        `${decor.model}: ${JSON.stringify(decor.position)}`,
      ).toBe(true);
    }
  });

  it('kolizje rur przyściennych podążają za modelem po obrocie i skalowaniu', () => {
    const colliders = run3.blocks.filter((block) => block.visible === false);
    for (const pipe of (run3.decor ?? []).filter(
      (item) => item.model === 'city_pipe_run',
    )) {
      const bounds = decorBounds(pipe);
      const turn = new Euler(0, pipe.yaw ?? 0, 0);
      const scale = pipe.scale ?? 1;
      const label = JSON.stringify(pipe.position);
      const nearby = colliders.filter((block) =>
        bounds.intersectsBox(blockBounds(block)),
      );
      const sample = (x: number, y: number) =>
        new Vector3(x, y, 0.22)
          .multiplyScalar(scale)
          .applyEuler(turn)
          .add(pipe.position);
      for (const [y, shift] of [
        [1, 0],
        [2.8, 0.1],
        [4, 0.2],
      ] as const) {
        for (const x of [-0.18, 0.16])
          expect(
            nearby.some((block) => gap(sample(x + shift, y), block) <= 1e-6),
            label,
          ).toBe(true);
        expect(
          nearby.some((block) => gap(sample(shift, y), block) <= 1e-6),
          label,
        ).toBe(false);
      }
    }
  });
});
