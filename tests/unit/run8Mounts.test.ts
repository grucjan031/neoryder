import { readFile } from 'node:fs/promises';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import measuredBounds from '../../src/data/render/mapModelBounds.json';
import {
  contains,
  intersects,
  modelPoint,
  orientedBox,
  surfaceDistance,
  surfaceY,
} from '../../src/world/mapAuditGeometry';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run8')!;
const blocks = room.blocks.map((block) => ({
  block,
  box: orientedBox(block.position, block.size, block.rotation),
}));
const floors = blocks.filter(({ block }) => block.walkable === true);
const bounds: Record<string, { min: number[]; max: number[] }> = measuredBounds;
const decor = (room.decor ?? []).map((item) => {
  const { min, max } = bounds[item.model]!;
  const scale = item.scale ?? 1;
  const yaw = item.yaw ?? 0;
  const size = min.map((v, i) => (max[i]! - v) * scale);
  const center = modelPoint(
    item.position,
    yaw,
    scale,
    min.map((v, i) => (max[i]! + v) / 2),
  );
  return {
    item,
    box: orientedBox(
      center,
      { x: size[0]!, y: size[1]!, z: size[2]! },
      { x: 0, y: yaw, z: 0 },
    ),
  };
});

it('mocuje całe pole każdego szyldu i decal ściennego do nieprzezroczystego lica', () => {
  const panels = [
    ...(room.signs ?? []),
    ...(room.decals ?? []).filter((decal) => decal.surface === 'wall'),
  ];
  const walls = blocks.filter(
    ({ block }) =>
      block.visible !== false &&
      !block.model &&
      !block.rotation &&
      !block.ceiling &&
      !block.walkable &&
      block.material !== 'glass_clear' &&
      block.material !== 'steel_grating',
  );
  for (const panel of panels) {
    const yaw = panel.yaw ?? 0;
    const axis = Math.abs(Math.sin(yaw)) > 0.5 ? 'x' : 'z';
    const side = Math.sign(axis === 'x' ? Math.sin(yaw) : Math.cos(yaw));
    const along = axis === 'x' ? 'z' : 'x';
    const supported = walls.some(({ box }) => {
      const face = side > 0 ? box.max[axis] : box.min[axis];
      const offset = (panel.position[axis] - face) * side;
      return (
        offset >= 0 &&
        offset <= 0.06 &&
        panel.position[along] - panel.size.w / 2 >= box.min[along] &&
        panel.position[along] + panel.size.w / 2 <= box.max[along] &&
        panel.position.y - panel.size.h / 2 >= box.min.y &&
        panel.position.y + panel.size.h / 2 <= box.max.y
      );
    });
    expect(supported, JSON.stringify(panel)).toBe(true);
  }
});

it('opiera poziome decale na posadzce lub na rzeczywistym blacie GLB', async () => {
  const desk = room.blocks.find(
    (block) => block.model === 'fus_director_desk',
  )!;
  const raw = await readFile('public/assets/models/city/fus_director_desk.glb');
  const { scene } = await new GLTFLoader().parseAsync(
    Uint8Array.from(raw).buffer,
    '',
  );
  scene.position.set(
    desk.position.x,
    desk.position.y - desk.size.y / 2,
    desk.position.z,
  );
  scene.updateMatrixWorld(true);
  const ray = new Raycaster();
  const decals = (room.decals ?? []).filter(
    (decal) => decal.surface === 'floor',
  );
  const recs = decals.map((decal) =>
    orientedBox(
      decal.position,
      { x: decal.size.w, y: 0.002, z: decal.size.h },
      { x: 0, y: decal.yaw, z: 0 },
    ),
  );
  for (const [i, decal] of decals.entries()) {
    for (const other of recs.slice(i + 1))
      expect(intersects(recs[i]!, other, -1e-8), JSON.stringify(decal)).toBe(
        false,
      );
    for (const u of [-0.5, 0, 0.5])
      for (const v of [-0.5, 0, 0.5]) {
        const point = modelPoint(decal.position, decal.yaw, 1, [
          u * decal.size.w,
          0,
          v * decal.size.h,
        ]);
        const y = point.y + tuning.city.surfaceOffsetM;
        if (
          floors.some(({ box }) => {
            const top = surfaceY(box, point, 0);
            return top !== undefined && y > top && y - top < 0.025;
          })
        )
          continue;
        ray.set(new Vector3(point.x, y + 0.02, point.z), new Vector3(0, -1, 0));
        const hit = ray.intersectObject(scene)[0];
        expect(hit?.object.name, JSON.stringify(decal)).toBe(
          'executive_worktop',
        );
        expect(y - hit!.point.y).toBeGreaterThanOrEqual(0.002);
        expect(y - hit!.point.y).toBeLessThan(0.016);
      }
  }
});

it('utrzymuje światła przy oprawach, z dala od ścian i nad własną kondygnacją', () => {
  const walls = blocks.filter(
    ({ block }) =>
      block.visible !== false &&
      !block.model &&
      !block.ceiling &&
      !block.walkable &&
      block.size.y >= 2.6 &&
      Math.min(block.size.x, block.size.z) <= 0.45,
  );
  for (const light of room.lights ?? []) {
    const p = light.position;
    const label = JSON.stringify(p);
    expect(
      walls.every(
        ({ box }) => !contains(box, p, 0) && surfaceDistance(box, p) >= 1.6,
      ),
      label,
    ).toBe(true);
    expect(
      decor.some(
        ({ item, box }) =>
          item.model === 'fus_highbay_light_strip' &&
          box.min.y > p.y &&
          box.min.y - p.y < 0.2 &&
          contains(box, { ...p, y: box.center.y }, 0),
      ),
      label,
    ).toBe(true);
    const under = floors
      .map(({ box }) => surfaceY(box, p, 0))
      .filter((y): y is number => y !== undefined && y <= p.y);
    expect(Math.max(...under), label).toBeCloseTo(light.floorY!);
  }
});

it('nie przecina oprawami, korytami ani suwnicami stropu lub innych modeli', () => {
  const suspended = new Set([
    'fus_ceiling_coffer_bay',
    'fus_fuel_gantry_crane',
    'fus_highbay_light_strip',
    'fus_overhead_cable_tray',
  ]);
  for (const { item, box } of decor.filter(({ item }) =>
    suspended.has(item.model),
  )) {
    const label = JSON.stringify(item);
    expect(
      blocks
        .filter(
          ({ block, box: solid }) =>
            block.visible !== false &&
            (block.ceiling || block.model) &&
            intersects(box, solid, -0.025),
        )
        .map(({ block }) => block.position),
      label,
    ).toEqual([]);
    expect(
      decor
        .filter(
          (other) => other.item !== item && intersects(box, other.box, -0.025),
        )
        .map(({ item: other }) => other.position),
      label,
    ).toEqual([]);
  }
});

it('osłania oba boki wszystkich sześciu ramp na całym biegu', () => {
  const flights = floors.filter(
    ({ block }) => block.rotation?.x || block.rotation?.z,
  );
  const guards = blocks.filter(
    ({ block }) =>
      block.material === 'glass_clear' &&
      block.rotation &&
      block.visible !== false,
  );
  expect(flights).toHaveLength(6);
  for (const { block, box } of flights) {
    const along = block.rotation?.x ? 2 : 0;
    const across = along === 2 ? 0 : 2;
    for (const side of [-1, 1])
      for (const progress of [-0.95, -0.5, 0, 0.5, 0.95]) {
        const p = new Vector3().copy(box.center);
        p.addScaledVector(
          new Vector3().copy(box.axes[across]!),
          side * (box.half[across]! - 0.06),
        );
        p.addScaledVector(
          new Vector3().copy(box.axes[along]!),
          progress * box.half[along]!,
        );
        p.addScaledVector(
          new Vector3().copy(box.axes[1]!),
          box.half[1]! + 0.57,
        );
        expect(
          guards.some(({ box }) => contains(box, p, 0)),
          JSON.stringify(p),
        ).toBe(true);
      }
  }
});
