import { Box3, Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import bounds from '../../src/data/render/mapModelBounds.json';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';
import {
  contains,
  intersects,
  modelPoint,
  orientedBox,
} from '../../src/world/mapAuditGeometry';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run4')!;
const solids = room.blocks.filter(
  (b) => b.visible !== false && !b.model && !b.rotation,
);
const opaque = solids.filter(
  (b) => b.material !== 'glass_clear' && b.material !== 'steel_grating',
);
const floors = solids.filter((b) => b.walkable);

it('podpiera cały szyld i decal ścienny od tyłu pełnym licem', () => {
  const marks = [
    ...room.signs!.map((s) => ({ ...s, surface: 'wall' as const })),
    ...room.decals!.filter((d) => d.surface === 'wall'),
  ];
  for (const mark of marks) {
    const axis = Math.abs(Math.sin(mark.yaw)) > 0.5 ? 'x' : 'z';
    const side = Math.sign(
      axis === 'x' ? Math.sin(mark.yaw) : Math.cos(mark.yaw),
    );
    const mounted = opaque.some(
      (b) =>
        wallDecalFitsBlock(mark, b, 0.04) &&
        side * (mark.position[axis] - b.position[axis]) >=
          b.size[axis] / 2 - 1e-6,
    );
    expect(mounted, JSON.stringify(mark)).toBe(true);
  }
});

it('podpiera narożniki decali podłogowych i rozdziela ich warstwy o 2 mm', () => {
  const marks = room.decals!.filter((d) => d.surface === 'floor');
  for (const [i, mark] of marks.entries()) {
    const { w, h } = mark.size;
    for (const u of [-0.5, 0, 0.5])
      for (const v of [-0.5, 0, 0.5]) {
        const p = modelPoint(mark.position, mark.yaw, 1, [u * w, 0, v * h]);
        expect(
          floors.some((b) => {
            const gap = p.y - (b.position.y + b.size.y / 2);
            return (
              gap >= -1e-6 &&
              gap <= 0.02 &&
              Math.abs(p.x - b.position.x) <= b.size.x / 2 + 1e-6 &&
              Math.abs(p.z - b.position.z) <= b.size.z / 2 + 1e-6
            );
          }),
          JSON.stringify(mark),
        ).toBe(true);
      }
    const layer = (d: typeof mark) =>
      orientedBox(
        d.position,
        { x: d.size.w, y: 0.002 - 1e-7, z: d.size.h },
        { x: 0, y: d.yaw, z: 0 },
      );
    expect(
      marks.slice(0, i).filter((d) => intersects(layer(mark), layer(d), 0)),
      JSON.stringify(mark),
    ).toEqual([]);
  }
});

it('wiąże każde źródło z dyfuzorem, właściwym piętrem i odstępem od ścian', () => {
  const fixtures = [
    ...room
      .decor!.filter(
        (d) =>
          d.model === 'off_ceiling_light_panel' ||
          d.model === 'off_linear_baffle_light',
      )
      .map((d) => d.position),
    ...solids
      .filter((b) => b.ceiling && b.material === 'light_panel')
      .map((b) => ({ ...b.position, y: b.position.y - b.size.y / 2 })),
  ];
  for (const light of room.lights!) {
    const p = light.position;
    const label = JSON.stringify(p);
    expect(
      fixtures.some(
        (f) =>
          Math.hypot(p.x - f.x, p.z - f.z) < 0.01 &&
          f.y > p.y &&
          f.y - p.y < 0.2,
      ),
      label,
    ).toBe(true);
    const floorTops = floors
      .filter(
        (b) =>
          Math.abs(p.x - b.position.x) <= b.size.x / 2 &&
          Math.abs(p.z - b.position.z) <= b.size.z / 2,
      )
      .map((b) => b.position.y + b.size.y / 2)
      .filter((y) => y < p.y);
    expect(Math.max(...floorTops), label).toBeCloseTo(light.floorY!, 6);
    for (const b of solids.filter(
      (b) =>
        !b.walkable &&
        !b.ceiling &&
        b.size.y >= 2.8 &&
        Math.abs(p.y - b.position.y) <= b.size.y / 2,
    )) {
      expect(
        Math.hypot(
          Math.max(0, Math.abs(p.x - b.position.x) - b.size.x / 2),
          Math.max(0, Math.abs(p.z - b.position.z) - b.size.z / 2),
        ),
        label,
      ).toBeGreaterThanOrEqual(1.6);
    }
  }
});

it('oddziela obwiednie opraw sufitowych od listew świetlnych', () => {
  const coves = solids
    .filter((b) => b.ceiling && b.material === 'light_panel')
    .map((b) => orientedBox(b.position, b.size));
  for (const fixture of room.decor!) {
    if (
      fixture.model !== 'off_ceiling_light_panel' &&
      fixture.model !== 'off_linear_baffle_light'
    )
      continue;
    const model = bounds[fixture.model];
    const min = new Vector3().fromArray(model.min);
    const max = new Vector3().fromArray(model.max);
    const center = modelPoint(
      fixture.position,
      fixture.yaw ?? 0,
      1,
      min.clone().lerp(max, 0.5).toArray(),
    );
    const box = orientedBox(center, max.sub(min), {
      x: 0,
      y: fixture.yaw ?? 0,
      z: 0,
    });
    expect(
      coves.some((cove) => intersects(box, cove, -0.002)),
      JSON.stringify(fixture.position),
    ).toBe(false);
  }
});

it('pokrywa obrócone panele akustyczne kolizją od tylnej ściany po przednią', () => {
  const model = bounds.off_acoustic_wall_panel;
  const proxies = room.blocks
    .filter(
      (b) =>
        b.visible === false &&
        Math.abs(b.size.z - (model.max[2]! - model.min[2]!)) < 1e-6,
    )
    .map((b) => orientedBox(b.position, b.size, b.rotation));
  const panels = room.decor!.filter(
    (d) => d.model === 'off_acoustic_wall_panel' && d.position.y === 0,
  );
  expect(panels).toHaveLength(5);
  for (const d of panels) {
    const corners = [model.min, model.max].map((p) =>
      modelPoint(d.position, d.yaw ?? 0, 1, p),
    );
    expect(
      proxies.some((box) => corners.every((p) => contains(box, p, 1e-5))),
      JSON.stringify(d.position),
    ).toBe(true);
  }
});

it('zasłania wszystkie spawny zarówno od drzwi wejściowych, jak i od startu', () => {
  const boxes = opaque.map((b) =>
    new Box3().setFromCenterAndSize(
      new Vector3().copy(b.position),
      new Vector3().copy(b.size),
    ),
  );
  const entry = room.doors.find((d) => d.role === 'entry')!;
  for (const start of [room.playerSpawn, entry.position]) {
    const eye = new Vector3(start.x, room.playerSpawn.y + 1.65, start.z);
    for (const spawn of room.spawnPoints) {
      const target = new Vector3(spawn.x, (spawn.y ?? 0) + 1.55, spawn.z);
      const ray = new Ray(eye, target.clone().sub(eye).normalize());
      expect(
        boxes.some((box) => {
          const hit = ray.intersectBox(box, new Vector3());
          return hit !== null && eye.distanceTo(hit) < eye.distanceTo(target);
        }),
        JSON.stringify(spawn),
      ).toBe(true);
    }
  }
});

it('zamyka boki spoczników i wycięć galerii na wysokości korpusu gracza', () => {
  const rails = solids
    .filter((b) => b.material === 'glass_clear' && b.size.y < 1)
    .map((b) => orientedBox(b.position, b.size));
  const guarded = (x: number, floorY: number, z: number) => {
    const body = { x, y: floorY + 0.65, z };
    expect(
      rails.some((b) => contains(b, body, 1e-4)),
      JSON.stringify(body),
    ).toBe(true);
  };
  for (const [x, y, z] of [
    [-4, 2.4, -1.5],
    [12, 2.4, 13.5],
    [-8, 7.2, -9.5],
    [8, 7.2, -9.5],
  ] as const)
    for (const side of [-1, 1])
      for (const along of [-1.35, 0, 1.35])
        guarded(x + side * 1.53, y, z + along);
  guarded(6, 4.8, -2.93);
  guarded(14.07, 4.8, 7.5);
});

it('podpiera obejście północnej ściany szybu windy na wszystkich piętrach', () => {
  const elevator = room.elevators![0]!;
  const wallZ = elevator.z - elevator.depth / 2;
  for (const { y } of elevator.stops)
    for (const x of [elevator.x - 1.5, elevator.x, elevator.x + 1.5])
      for (const z of [wallZ - 0.02, wallZ - 0.35])
        expect(
          floors.some(
            (b) =>
              Math.abs(b.position.y + b.size.y / 2 - y) < 1e-6 &&
              Math.abs(b.position.x - x) <= b.size.x / 2 &&
              Math.abs(b.position.z - z) <= b.size.z / 2,
          ),
          JSON.stringify({ x, y, z }),
        ).toBe(true);
});
