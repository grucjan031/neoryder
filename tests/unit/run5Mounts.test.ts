import { readFile } from 'node:fs/promises';
import { Box3, Euler, Group, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import materials from '../../src/data/render/arenaMaterials.json';
import { placeBlockModel } from '../../src/scenes/staticBlocks';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';
import { roomDefinitions } from '../../src/world/rooms';
import bounds from '../../src/data/render/mapModelBounds.json';
const room = roomDefinitions.get('run5')!;
type Point = { x: number; y: number; z: number };
const blocks = room.blocks.filter((b) => b.visible !== false);
function gap(p: Point, b: (typeof blocks)[number]) {
  const r = b.rotation;
  const local = new Vector3()
    .copy(p)
    .sub(b.position)
    .applyQuaternion(
      new Quaternion().setFromEuler(new Euler(r?.x, r?.y, r?.z)).invert(),
    );
  return Math.hypot(
    ...(['x', 'y', 'z'] as const).map((a) =>
      Math.max(0, Math.abs(local[a]) - b.size[a] / 2),
    ),
  );
}
it('cały szyld lub decal ścienny leży przed widoczną, nieprzezroczystą bryłą', () => {
  const transparent = new Set(
    Object.entries(materials)
      .filter(([, m]) => 'opacity' in m && m.opacity < 1)
      .map(([id]) => id),
  );
  const carriers = blocks.filter(
    (b) => !b.model && !b.rotation && !transparent.has(b.material ?? ''),
  );
  for (const s of [
    ...(room.signs ?? []),
    ...(room.decals ?? []).filter((d) => d.surface === 'wall'),
  ]) {
    // Poświata drogowskazów w środku kliniki też mieści się na nośniku.
    const scale = s.texture.startsWith('med_sign_')
      ? tuning.city.signGlowScale
      : 1;
    const decal = {
      ...s,
      surface: 'wall' as const,
      size: { w: s.size.w * scale, h: s.size.h * scale },
    };
    const axis = Math.abs(Math.sin(s.yaw)) > 0.5 ? 'x' : 'z';
    const side = Math.sign(axis === 'x' ? Math.sin(s.yaw) : Math.cos(s.yaw));
    expect(
      carriers.some((b) => {
        const face = b.position[axis] + (side * b.size[axis]) / 2;
        const front =
          (s.position[axis] - face) * side + tuning.city.surfaceOffsetM;
        return front > 0 && wallDecalFitsBlock(decal, b, 0.045);
      }),
      JSON.stringify(s),
    ).toBe(true);
  }
});
it('każde źródło światła ma widoczną oprawę i poziom posadzki', () => {
  expect(room.lights).toHaveLength(74);
  const panels = room
    .decor!.filter((d) => d.model === 'bw_ceiling_panel')
    .map((d) => d.position);
  const diffusers = blocks.filter(
    (b) => b.material === 'light_panel' && b.size.y === 0.015,
  );
  for (const b of blocks.filter(
    (b) => b.material === 'plaster' && b.size.x === 2.4 && b.size.z === 1.2,
  )) {
    const { x, y, z } = b.position;
    const bottom = y - b.size.y / 2 - 0.014;
    for (const dx of [-0.56, 0.56])
      expect(
        diffusers.some(
          (d) =>
            Math.abs(d.position.x - x - dx) < 0.001 &&
            Math.abs(d.position.y - d.size.y / 2 - bottom) < 0.001 &&
            d.position.z === z,
        ),
      ).toBe(true);
    panels.push({ x, y: bottom, z });
  }
  const walls = blocks.filter(
    (b) =>
      !b.ceiling &&
      !b.walkable &&
      ((b.material === 'run5_wall' &&
        b.size.y >= 3.6 &&
        Math.min(b.size.x, b.size.z) <= 0.41) ||
        (b.material === 'glass_clear' && b.size.y >= 1.9)),
  );
  for (const l of room.lights!) {
    const panel = panels.find(
      (p) =>
        Math.hypot(p.x - l.position.x, p.z - l.position.z) < 0.01 &&
        Math.abs(p.y - l.position.y - 0.5) < 0.01,
    );
    if (panel) expect(l.color).toBe('#fff1d6');
    else
      expect(
        blocks.some(
          (b) =>
            (b.material === 'neon_blue' ||
              b.material === 'neon_green' ||
              b.material === 'neon_violet') &&
            gap(l.position, b) < 0.1,
        ) ||
          room.decor!.some(
            (d) =>
              // Lampiony drzewa helisy świecą w promieniu korony.
              (d.model === 'run5_helix_tree' &&
                Math.hypot(
                  l.position.x - d.position.x,
                  l.position.z - d.position.z,
                ) < 3.6) ||
              (/^run5_planter_/.test(d.model) &&
                Math.abs(l.position.y - d.position.y - 0.5) < 0.001 &&
                Math.abs(
                  Math.hypot(
                    l.position.x - d.position.x,
                    l.position.z - d.position.z,
                  ) - 1.076,
                ) < 0.04),
          ),
        JSON.stringify(l),
      ).toBe(true);
    expect(l.groundGlow).toBe(false);
    const floors = blocks.filter(
      (b) =>
        b.walkable &&
        !b.rotation &&
        b.size.y >= 0.25 &&
        Math.abs(b.position.x - l.position.x) <= b.size.x / 2 &&
        Math.abs(b.position.z - l.position.z) <= b.size.z / 2 &&
        b.position.y + b.size.y / 2 < l.position.y,
    );
    expect(l.floorY, JSON.stringify(l.position)).toBeCloseTo(
      Math.max(...floors.map((b) => b.position.y + b.size.y / 2)),
    );
    expect(l.cone).not.toBe(true);
    for (const wall of walls) {
      const clearance =
        wall.material === 'glass_clear' && wall.size.y > 9 ? 3 : 1.6;
      expect(
        gap(l.position, wall),
        JSON.stringify([l.position, wall.position]),
      ).toBeGreaterThanOrEqual(clearance);
    }
  }
  expect(panels).toHaveLength(88);
});
it('linie prowadzące i oznaczenia progów mają wymiary czytelne z posadzki', () => {
  const lines = room.decals!.filter((d) => d.texture === 'med_floor_wayline');
  expect(lines.reduce((sum, d) => sum + d.size.w, 0)).toBeGreaterThanOrEqual(
    120,
  );
  for (const d of lines) {
    expect(d.size.h).toBe(0.5);
    expect(d.size.w).toBeLessThanOrEqual(4);
  }
  const crosses = room.decals!.filter((d) => d.texture === 'med_floor_cross');
  expect(crosses).toHaveLength(28);
  expect(crosses.every((d) => d.size.w === 1.2 && d.size.h === 1.2)).toBe(true);
});
it('nadruki poziome mają podparcie, a nakładające się warstwy dzieli co najmniej 2 mm', () => {
  const decals = room
    .decals!.filter((d) => d.surface === 'floor')
    .map((d) => {
      const c = Math.abs(Math.cos(d.yaw));
      const s = Math.abs(Math.sin(d.yaw));
      return {
        d,
        hx: (c * d.size.w + s * d.size.h) / 2,
        hz: (s * d.size.w + c * d.size.h) / 2,
      };
    });
  const carriers = blocks.filter((b) => !b.rotation && !b.model);
  for (const [i, { d, hx, hz }] of decals.entries()) {
    const { x, y, z } = d.position;
    for (const dx of [-hx, 0, hx])
      for (const dz of [-hz, 0, hz])
        expect(
          carriers.some((b) => {
            const gap =
              y + tuning.city.surfaceOffsetM - b.position.y - b.size.y / 2;
            return (
              gap > 0 &&
              gap <= 0.04 &&
              Math.abs(x + dx - b.position.x) <= b.size.x / 2 + 1e-6 &&
              Math.abs(z + dz - b.position.z) <= b.size.z / 2 + 1e-6
            );
          }),
          JSON.stringify(d),
        ).toBe(true);
    for (const other of decals.slice(0, i))
      if (
        Math.abs(x - other.d.position.x) < hx + other.hx - 1e-6 &&
        Math.abs(z - other.d.position.z) < hz + other.hz - 1e-6
      )
        expect(
          Math.abs(y - other.d.position.y),
          JSON.stringify([d, other.d]),
        ).toBeGreaterThanOrEqual(0.002 - 1e-8);
  }
});

it('przewrócony wózek styka się z posadzką po zastosowaniu obrotu z mapy', async () => {
  const cart = blocks.find((b) => b.model === 'bw_med_cart' && b.rotation?.x)!;
  const raw = await readFile('public/assets/models/city/bw_med_cart.glb');
  const { scene } = await new GLTFLoader().parseAsync(
    Uint8Array.from(raw).buffer,
    '',
  );
  const pivot = new Group();
  pivot.add(scene);
  placeBlockModel(scene, 'bw_med_cart', cart.size, { x: 0, y: 0, z: 0 });
  pivot.rotation.set(cart.rotation!.x, cart.rotation!.y, cart.rotation!.z);
  pivot.position.copy(cart.position);
  expect(new Box3().setFromObject(pivot, true).min.y).toBeCloseTo(0, 3);
});

it('wypełnienie chroni oba boki czterech ramp przy spadku ponad 1,5 m', () => {
  const infill = blocks.filter(
    (b) => b.material === 'glass_clear' && b.rotation,
  );
  for (const side of [-1, 1])
    for (const edge of [-1.5, 1.5])
      for (const t of [0.35, 0.5, 0.75, 0.95, 1]) {
        const y = t * 4.4 + 0.5;
        for (const point of [
          { x: side * 26 + edge, y, z: -22 + t * 10 },
          { x: side * (22 - t * 10), y, z: -33 + edge },
        ])
          expect(
            infill.some((b) => gap(point, b) < 0.06),
            JSON.stringify(point),
          ).toBe(true);
      }
});
it('pełne moduły balustrad mają kolizję o wymiarach modelu', () => {
  const model = bounds.bw_glass_balustrade;
  const rails = blocks.filter((b) => b.model === 'bw_glass_balustrade');
  expect(rails.length).toBeGreaterThan(20);
  for (const b of rails)
    Object.values(b.size).forEach((v, i) =>
      expect(v).toBeCloseTo(model.max[i]! - model.min[i]!, 3),
    );
});
