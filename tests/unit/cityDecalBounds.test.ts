import { describe, expect, it } from 'vitest';
import {
  decalSchema,
  wallDecalFitsBlock,
} from '../../src/world/dressingSchema';
import type { DecalDef } from '../../src/world/dressingSchema';
import { roomSchema } from '../../src/world/roomSchema';
import modelBounds from '../../src/data/render/mapModelBounds.json';

type Room = ReturnType<typeof roomSchema.parse>;
type Bounds = Record<string, { min: number[]; max: number[] }>;

/** Ściana złożona z kilku bloków albo model (tablica, ekran): każdy punkt naklejki ma podłoże tuż za sobą. */
function wallDecalBacked(def: DecalDef, room: Room): boolean {
  const nx = Math.sin(def.yaw);
  const nz = Math.cos(def.yaw);
  const solids = [
    ...room.blocks.map((b) => ({
      x: b.position.x,
      y: b.position.y - b.size.y / 2,
      z: b.position.z,
      yaw: b.rotation?.y ?? 0,
      min: [-b.size.x / 2, 0, -b.size.z / 2],
      max: [b.size.x / 2, b.size.y, b.size.z / 2],
    })),
    ...(room.decor ?? []).flatMap((d) => {
      const box = (modelBounds as Bounds)[d.model];
      if (!box) return [];
      const k = d.scale ?? 1;
      return [
        {
          x: d.position.x,
          y: d.position.y,
          z: d.position.z,
          yaw: d.yaw ?? 0,
          min: box.min.map((v) => v * k),
          max: box.max.map((v) => v * k),
        },
      ];
    }),
  ];
  const pad = 0.02;
  for (let u = -1; u <= 1; u += 0.25)
    for (let v = -1; v <= 1; v += 0.5) {
      const backed = [0.03, 0.12, 0.25].some((back) => {
        const px =
          def.position.x + nz * u * (def.size.w / 2) * 0.98 - nx * back;
        const py = def.position.y + v * (def.size.h / 2) * 0.98;
        const pz =
          def.position.z - nx * u * (def.size.w / 2) * 0.98 - nz * back;
        return solids.some((s) => {
          const dx = px - s.x;
          const dz = pz - s.z;
          const lx = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
          const lz = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw);
          const ly = py - s.y;
          return (
            lx >= s.min[0]! - pad &&
            lx <= s.max[0]! + pad &&
            ly >= s.min[1]! - pad &&
            ly <= s.max[1]! + pad &&
            lz >= s.min[2]! - pad &&
            lz <= s.max[2]! + pad
          );
        });
      });
      if (!backed) return false;
    }
  return true;
}

const files = import.meta.glob<unknown>('../../src/data/rooms/*.json', {
  eager: true,
  import: 'default',
});
const block = {
  position: { x: 0, y: 2, z: 0 },
  size: { x: 4, y: 4, z: 2 },
};
const decal: DecalDef = {
  texture: 'graffiti_resist',
  position: { x: 0, y: 2, z: 1.05 },
  size: { w: 2, h: 2 },
  yaw: 0,
  surface: 'wall',
};

describe('prostokąt naklejki na ścianie nośnej', () => {
  it('mieści się na ścianie, także równo z brzegiem, bez mutacji danych', () => {
    const input = structuredClone(decal);
    expect(wallDecalFitsBlock(decal, block)).toBe(true);
    expect(wallDecalFitsBlock({ ...decal, size: { w: 4, h: 4 } }, block)).toBe(
      true,
    );
    expect(decal).toEqual(input);
  });

  it.each([
    { position: { x: 1.01, y: 2, z: 1.05 } },
    { position: { x: -1.01, y: 2, z: 1.05 } },
    { position: { x: 0, y: 3.01, z: 1.05 } },
    { position: { x: 0, y: 0.99, z: 1.05 } },
    { size: { w: 4.01, h: 2 } },
    { size: { w: 2, h: 4.01 } },
    { position: { x: 0, y: 2, z: 1.2 } },
    { yaw: Math.PI },
    { yaw: 0.2 },
    { surface: 'floor' },
  ])('odrzuca wystawanie lub brak zgodnej ściany: %j', (patch) => {
    expect(
      wallDecalFitsBlock(decalSchema.parse({ ...decal, ...patch }), block),
    ).toBe(false);
  });

  it.each([Math.PI / 2, -Math.PI / 2, Math.PI, 1.5708])(
    'uwzględnia normalną ściany dla yaw=%s i przesunięty blok',
    (yaw) => {
      const xFace = Math.abs(Math.sin(yaw)) > 0.5;
      const axis = xFace ? 'x' : 'z';
      const sign = Math.sign(xFace ? Math.sin(yaw) : Math.cos(yaw));
      const carrier = { ...block, position: { x: 10, y: 7, z: -5 } };
      const position = { ...carrier.position };
      position[axis] += sign * (block.size[axis] / 2 + 0.05);
      const mounted = { ...decal, position, yaw };
      expect(wallDecalFitsBlock(mounted, carrier)).toBe(true);
      expect(
        wallDecalFitsBlock({ ...mounted, size: { w: 5, h: 2 } }, carrier),
      ).toBe(false);
    },
  );
});

describe('naklejki we wszystkich plikach pokoi', () => {
  it('znajduje dane pokoi', () =>
    expect(Object.keys(files).length).toBeGreaterThan(0));
  it.each(Object.entries(files))(
    '%s: każda naklejka ścienna mieści się na jednym bloku',
    (_path, raw) => {
      const room = roomSchema.parse(raw);
      for (const [index, def] of (room.decals ?? []).entries()) {
        if (def.surface !== 'wall') continue;
        expect(
          room.blocks.some((carrier) => wallDecalFitsBlock(def, carrier)) ||
            wallDecalBacked(def, room),
          `${room.id}: decals[${index}] ${def.texture}`,
        ).toBe(true);
      }
    },
  );
});
