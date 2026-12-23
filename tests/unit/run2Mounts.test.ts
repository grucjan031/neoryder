import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import bounds from '../../src/data/render/mapModelBounds.json';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run2')!;
const epsilon = 1e-6;
const flats = room.blocks.filter((b) => b.visible !== false && !b.rotation);
const opaque = flats.filter(
  (b) => !b.model && b.material !== 'glass' && b.material !== 'glass_clear',
);
const box = (b: (typeof flats)[number]) =>
  new Box3().setFromCenterAndSize(
    new Vector3().copy(b.position),
    new Vector3().copy(b.size),
  );
const solidBoxes = opaque.map(box);
const floors = opaque.filter(
  (b) => b.walkable || b.material === 'mall_terrazzo_inlay',
);

it('podpiera szyldy i decale ścienne widocznymi nieprzezroczystymi powierzchniami', () => {
  const panels = [
    ...room.signs!.filter((s) => s.kind === 'neon'),
    ...room.decals!.filter((d) => d.surface === 'wall'),
  ];
  for (const { position, size, yaw, texture } of panels) {
    const tangent = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const normal = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    for (const u of [-0.5, 0, 0.5]) {
      for (const v of [-0.5, 0, 0.5]) {
        const sample = new Vector3()
          .copy(position)
          .addScaledVector(tangent, u * size.w);
        sample.y += v * size.h;
        const supported = [0.005, 0.02, 0.04, 0.06, 0.08, 0.1].some((d) => {
          const behind = sample.clone().addScaledVector(normal, -d);
          return solidBoxes.some((b) => b.containsPoint(behind));
        });
        expect(supported, `${texture} ${sample.toArray()}`).toBe(true);
      }
    }
  }
});

it('podpiera posadzką obrys decali i rozdziela nakładające się warstwy o 2 mm', () => {
  const decals = room
    .decals!.filter((d) => d.surface === 'floor')
    .map((d) => ({
      ...d,
      axes: [
        new Vector3(Math.cos(d.yaw), 0, -Math.sin(d.yaw)),
        new Vector3(Math.sin(d.yaw), 0, Math.cos(d.yaw)),
      ] as const,
    }));
  for (const [i, d] of decals.entries()) {
    const center = new Vector3().copy(d.position);
    for (const x of [-0.5, 0, 0.5]) {
      for (const z of [-0.5, 0, 0.5]) {
        const p = center
          .clone()
          .addScaledVector(d.axes[0], x * d.size.w)
          .addScaledVector(d.axes[1], z * d.size.h);
        expect(
          floors.some((b) => {
            const lift = p.y - (b.position.y + b.size.y / 2);
            return (
              lift >= -epsilon &&
              lift <= 0.025 &&
              Math.abs(p.x - b.position.x) <= b.size.x / 2 + epsilon &&
              Math.abs(p.z - b.position.z) <= b.size.z / 2 + epsilon
            );
          }),
          `${d.texture} ${p.toArray()}`,
        ).toBe(true);
      }
    }
    for (const other of decals.slice(i + 1)) {
      const offset = center.clone().sub(other.position);
      if (Math.abs(offset.y) >= 0.002 - epsilon) continue;
      const projection = (axis: Vector3, decal: typeof d) =>
        (Math.abs(axis.dot(decal.axes[0])) * decal.size.w +
          Math.abs(axis.dot(decal.axes[1])) * decal.size.h) /
        2;
      const separated = [...d.axes, ...other.axes].some(
        (axis) =>
          Math.abs(axis.dot(offset)) + epsilon >=
          projection(axis, d) + projection(axis, other),
      );
      expect(separated, JSON.stringify([d.position, other.position])).toBe(
        true,
      );
    }
  }
});

it('mocuje lampy przy źródłach i oddziela je w poziomie od ścian', () => {
  const walls = opaque
    .filter(
      (b) =>
        b.size.y >= 2.6 &&
        [
          'met_deco_wallpaper',
          'tiles_wall',
          'plaster',
          'concrete',
          'lacquer',
          'trim',
        ].includes(b.material ?? ''),
    )
    .map(box);
  const fixtures = [
    ...flats
      .filter(
        (b) =>
          b.material === 'light_panel' ||
          b.material?.startsWith('neon_'),
      )
      .map(box),
    // Bryły fontanny są ciaśniejsze od modelu, więc lampy sprawdzamy względem jego obrysu.
    ...room.blocks
      .filter((b) => b.model === 'mall_fountain')
      .map((b) => box({ ...b, size: { x: 6.4, y: 3.8, z: 6.4 } })),
    ...room
      .decor!.filter(
        (d) => d.model === 'mall_ceiling_panel' || d.model === 'mall_elevator',
      )
      .map((d) => {
        const { min, max } =
          bounds[d.model as 'mall_ceiling_panel' | 'mall_elevator'];
        const [ax, ay, az] = min as [number, number, number];
        const [bx, by, bz] = max as [number, number, number];
        const scale = d.scale ?? 1;
        const quarter = Math.abs(Math.sin(d.yaw ?? 0)) > 0.5;
        const size = new Vector3(
          quarter ? bz - az : bx - ax,
          by - ay,
          quarter ? bx - ax : bz - az,
        ).multiplyScalar(scale);
        const center = new Vector3().copy(d.position);
        center.y += ((ay + by) / 2) * scale;
        return new Box3().setFromCenterAndSize(center, size);
      }),
    // Rzeźba „Nova” świeci sama; porusza nią mechanizm, więc nie ma jej w decor.
    ...room
      .mechanisms!.flatMap((m) => m.effects)
      .flatMap((e) =>
        e.kind === 'mover' && e.model === 'mall_nova_star'
          ? [
              new Box3().setFromCenterAndSize(
                new Vector3().copy(e.from),
                new Vector3().copy(e.size),
              ),
            ]
          : [],
      ),
  ];
  for (const light of room.lights!) {
    const p = new Vector3().copy(light.position);
    const label = p.toArray().join(', ');
    expect(
      fixtures.some((b) => b.distanceToPoint(p) <= 0.2),
      label,
    ).toBe(true);
    for (const wall of walls) {
      if (p.y < wall.min.y || p.y > wall.max.y) continue;
      expect(wall.distanceToPoint(p), label).toBeGreaterThanOrEqual(
        1.6 - epsilon,
      );
    }
    expect(light.floorY, label).toBeDefined();
    if (light.groundGlow !== false) {
      expect(
        floors.some(
          (b) =>
            Math.abs(b.position.y + b.size.y / 2 - light.floorY!) < epsilon &&
            Math.abs(p.x - b.position.x) <= b.size.x / 2 &&
            Math.abs(p.z - b.position.z) <= b.size.z / 2,
        ),
        label,
      ).toBe(true);
    }
  }
});
