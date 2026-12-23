import { readFile } from 'node:fs/promises';
import { Box3, Euler, Matrix4, Quaternion, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import mapModelBounds from '../../src/data/render/mapModelBounds.json';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';
import { roomDefinitions } from '../../src/world/rooms';
const room = roomDefinitions.get('run10')!;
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
function gap(p: Point, b: (typeof blocks)[number]) {
  const half = new Vector3().copy(b.size).multiplyScalar(0.5);
  return new Box3(half.clone().negate(), half).distanceToPoint(
    new Vector3().copy(p).applyMatrix4(local(b)),
  );
}
const isFire = (b: (typeof blocks)[number]) =>
  b.model === 'ab_burn_barrel' ||
  b.model === 'ab_pallet_fire' ||
  b.model === 'ab_candle_shrine';
const measured = new Map(Object.entries(mapModelBounds));

it('oddziela obrócone obwiednie modeli i oprawy od głowic słupów', () => {
  const props = blocks.flatMap((b) => {
    if (!b.model) return [];
    const data = measured.get(b.model)!;
    const bounds = new Box3(
      new Vector3().fromArray(data.min),
      new Vector3().fromArray(data.max),
    )
      .translate(new Vector3(0, -b.size.y / 2, 0))
      .applyMatrix4(local(b).invert());
    return [{ name: b.model, bounds }];
  });
  const capitals = blocks
    .filter((b) => b.ceiling && b.position.y === 10.55 && b.size.x === 1.5)
    .map((b) =>
      new Box3().setFromCenterAndSize(
        new Vector3().copy(b.position),
        new Vector3().copy(b.size),
      ),
    );
  for (const d of room.decor!) {
    const data = measured.get(d.model)!;
    const bounds = new Box3(
      new Vector3().fromArray(data.min).multiplyScalar(d.scale ?? 1),
      new Vector3().fromArray(data.max).multiplyScalar(d.scale ?? 1),
    )
      .applyMatrix4(new Matrix4().makeRotationY(d.yaw ?? 0))
      .translate(new Vector3().copy(d.position));
    const interior = bounds.clone().expandByScalar(-0.002);
    const overlap = props.find((prop) => interior.intersectsBox(prop.bounds));
    expect(overlap?.name, JSON.stringify(d)).toBeUndefined();
    if (d.model.startsWith('ab_ceiling_lamp')) {
      expect(
        capitals.some((b) => interior.intersectsBox(b)),
        JSON.stringify(d),
      ).toBe(false);
      expect(
        blocks.some(
          (b) =>
            b.ceiling &&
            Math.abs(b.position.y - b.size.y / 2 - bounds.max.y) < 0.001 &&
            gap({ ...d.position, y: bounds.max.y }, b) < 0.001,
        ),
        JSON.stringify(d),
      ).toBe(true);
    }
    props.push({ name: d.model, bounds });
  }
});

it('mocuje szyld do widocznej konstrukcji', () => {
  for (const s of room.signs!) {
    const frame = tuning.city.signFrameM;
    const plane = new Matrix4()
      .makeRotationY(s.yaw)
      .setPosition(new Vector3().copy(s.position));
    const corners = [-1, 1].flatMap((x) =>
      [-1, 1].map((y) =>
        new Vector3(
          (x * (s.size.w + frame)) / 2,
          (y * (s.size.h + frame)) / 2,
          -frame / 2,
        ).applyMatrix4(plane),
      ),
    );
    expect(
      blocks.some(
        (b) =>
          !b.model &&
          b.material === 'machine' &&
          corners.every((p) => gap(p, b) < 0.001),
      ),
      JSON.stringify(s),
    ).toBe(true);
  }
});

it('mocuje cały decal ścienny do widocznej ściany lub płyty opartej na konstrukcji', async () => {
  const raw = await readFile('public/assets/models/city/wh_hall_column.glb');
  const { scene: column } = await new GLTFLoader().parseAsync(
    Uint8Array.from(raw).buffer,
    '',
  );
  column.updateMatrixWorld(true);
  const ray = new Raycaster();
  const opaque = blocks.filter(
    (b) => !b.model && !b.ceiling && !b.walkable && !b.rotation,
  );
  const walls = opaque.filter(
    (b) =>
      b.material === 'corrugated' ||
      b.material === 'rust' ||
      b.material === 'run10_green' ||
      b.material === 'run10_lime',
  );
  for (const d of room.decals!.filter((decal) => decal.surface === 'wall')) {
    const normal = new Vector3(Math.sin(d.yaw), 0, Math.cos(d.yaw));
    const axis = Math.abs(normal.x) > 0.5 ? 'x' : 'z';
    const along = axis === 'x' ? 'z' : 'x';
    const side = Math.sign(normal[axis]);
    const supported = opaque.some((plate) => {
      if (!wallDecalFitsBlock(d, plate)) return false;
      const front = plate.position[axis] + (side * plate.size[axis]) / 2;
      if ((d.position[axis] - front) * side < -0.001) return false;
      if (plate.size[axis] >= 0.2 - 1e-6 && walls.includes(plate)) return true;
      const back = front - side * plate.size[axis];
      // Plandeka z Ćmą wisi na linkach pod kratownicą.
      if (d.texture === 'run10_mural')
        return [1.4, 5, 8.6].every((x) =>
          blocks.some(
            (b) =>
              b.material === 'metal' &&
              Math.abs(b.position.x - x) < 0.01 &&
              gap({ x, y: plate.position.y + plate.size.y / 2, z: back }, b) <
                0.05,
          ),
        );
      // Próbki przy krawędziach płyty pozwalają oprzeć ją na sąsiednich pasach tej samej ściany.
      const againstWall = [-0.49, 0, 0.49].every((u) =>
        [-0.49, 0, 0.49].every((v) => {
          const sample = new Vector3().copy(plate.position);
          sample[axis] = back;
          sample[along] += u * plate.size[along];
          sample.y += v * plate.size.y;
          return walls.some(
            (wall) =>
              wall.size[axis] >= 0.2 - 1e-6 &&
              (wall.position[axis] - back) * side < 0 &&
              gap(sample, wall) <= 0.1,
          );
        }),
      );
      if (againstWall) return true;
      return (
        axis === 'z' &&
        blocks.some((b) => {
          if (
            b.model !== 'wh_hall_column' ||
            b.rotation ||
            Math.hypot(
              plate.position.x - b.position.x,
              plate.position.z - b.position.z,
            ) > 0.8
          )
            return false;
          // Półka słupa jest węższa od AABB. Sprawdź kontakt z siatką GLB w pasie mocowania.
          return [-0.4, 0.4].every((v) => {
            const point = new Vector3(
              plate.position.x - 0.23,
              plate.position.y + v * plate.size.y,
              back,
            ).sub(
              new Vector3(
                b.position.x,
                b.position.y - b.size.y / 2,
                b.position.z,
              ),
            );
            ray.set(
              point.addScaledVector(normal, 0.1),
              normal.clone().negate(),
            );
            return (
              (ray.intersectObject(column)[0]?.distance ?? Infinity) <= 0.2
            );
          });
        })
      );
    });
    expect(supported, JSON.stringify(d)).toBe(true);
  }
});

it('oddziela przecinające się warstwy decali posadzki', () => {
  const floor = room
    .decals!.filter((d) => d.surface === 'floor')
    .map((d) => {
      const c = Math.abs(Math.cos(d.yaw));
      const s = Math.abs(Math.sin(d.yaw));
      return {
        d,
        x: (c * d.size.w + s * d.size.h) / 2,
        z: (s * d.size.w + c * d.size.h) / 2,
      };
    });
  for (const [i, { d, x, z }] of floor.entries())
    for (const other of floor.slice(i + 1))
      if (
        Math.abs(d.position.x - other.d.position.x) < x + other.x &&
        Math.abs(d.position.z - other.d.position.z) < z + other.z
      )
        expect(
          Math.abs(d.position.y - other.d.position.y),
          JSON.stringify([d, other.d]),
        ).toBeGreaterThanOrEqual(0.002 - 1e-8);
});

it('opiera narożniki decali podłogowych i floorY świateł na płytach posadzki', () => {
  const floors = blocks.filter((b) => b.walkable && !b.rotation && !b.model);
  const onFloor = (p: Vector3, offset: number) =>
    floors.some((b) => {
      const top = b.position.y + b.size.y / 2;
      return (
        p.y >= top - 1e-8 &&
        p.y <= top + offset &&
        gap(new Vector3(p.x, top, p.z), b) < 1e-6
      );
    });
  for (const d of room.decals!.filter((d) => d.surface === 'floor')) {
    const plane = new Matrix4()
      .makeRotationY(d.yaw)
      .setPosition(new Vector3().copy(d.position));
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        expect(
          onFloor(
            new Vector3((x * d.size.w) / 2, 0, (z * d.size.h) / 2).applyMatrix4(
              plane,
            ),
            0.05,
          ),
          JSON.stringify(d),
        ).toBe(true);
  }
  for (const l of room.lights!) {
    const position = new Vector3().copy(l.position);
    expect(
      onFloor(position.clone().setY(l.floorY!), 1e-6),
      JSON.stringify(l),
    ).toBe(true);
    expect(
      blocks.every((b) => gap(position, b) > 0.001),
      JSON.stringify(l),
    ).toBe(true);
  }
});
it('zasila halę wyłącznie ogniskami: 10–15 źródeł, bez czerwieni i stożków', () => {
  expect(room.lights!.length).toBeLessThanOrEqual(64);
  const fire = room.lights!.filter((l) => l.flicker?.pattern === 'fire');
  const barrels = blocks.filter(
    (b) => b.model === 'ab_burn_barrel' || b.model === 'ab_pallet_fire',
  );
  expect(barrels.length).toBeGreaterThanOrEqual(10);
  expect(barrels.length).toBeLessThanOrEqual(15);
  expect(fire.length).toBeGreaterThanOrEqual(10);
  for (const l of fire) {
    const channel = (i: number) => parseInt(l.color.slice(i, i + 2), 16);
    // Pomarańcz–bursztyn: R wysokie, G pośrednie, B niskie.
    expect(channel(1), l.color).toBeGreaterThanOrEqual(0xff);
    expect(channel(3), l.color).toBeGreaterThan(0x90);
    expect(channel(3), l.color).toBeLessThan(0xc0);
    expect(channel(5), l.color).toBeLessThan(0x60);
  }
  const fires = room.ambientFx!.filter((f) => f.kind === 'fire');
  expect(fires.length).toBe(barrels.length);
  for (const f of fires)
    expect(
      barrels.some(
        (b) =>
          gap(f.position, b) === 0 &&
          Math.hypot(f.position.x - b.position.x, f.position.z - b.position.z) +
            tuning.city.ambientFire.flame.spreadM * (f.scale ?? 1) <=
            Math.min(b.size.x, b.size.z) / 2,
      ),
    ).toBe(true);
  for (const l of room.lights!) {
    expect(l.groundGlow).toBe(false);
    expect(l.cone).not.toBe(true);
    expect(l.floorY).toBeDefined();
    if (l.flicker?.pattern === 'fire') {
      expect(l.position.y - l.floorY!).toBeGreaterThanOrEqual(1.15);
      expect(l.position.y - l.floorY!).toBeLessThanOrEqual(1.55);
    } else {
      expect(l.flicker?.pattern).toBe('fail');
      expect(l.color, 'jedyne nie-ogniowe światło to zielony szyld').toBe(
        '#6dff4a',
      );
    }
  }
});
it('utrzymuje oprawy z dala od ścian i przy widocznym źródle', () => {
  const walls = blocks.filter(
    (b) =>
      b.size.y > 2.6 &&
      Math.min(b.size.x, b.size.z) <= 0.31 &&
      !b.ceiling &&
      !b.model &&
      !b.walkable,
  );
  for (const l of room.lights!) {
    expect(
      walls.every((b) => gap(l.position, b) >= 1.6),
      JSON.stringify(l),
    ).toBe(true);
    expect(
      blocks.some(
        (b) =>
          (isFire(b) && gap(l.position, b) < 1.2) ||
          (b.material === 'neon_green' && gap(l.position, b) < 2),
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
it('zapala wyłącznie rozbite lampy: ok. 30 opraw, osiem na kablu, dwie z iskrami', () => {
  const lamps = room.decor!.filter((d) =>
    d.model.startsWith('ab_ceiling_lamp'),
  );
  expect(lamps.length).toBeGreaterThanOrEqual(28);
  expect(lamps.length).toBeLessThanOrEqual(36);
  expect(
    lamps.filter((d) => d.model.endsWith('dangling')).length,
  ).toBeGreaterThanOrEqual(6);
  expect(room.ambientFx!.filter((f) => f.kind === 'sparks')).toHaveLength(2);
  // Żadne światło punktowe nie wisi pod stropem.
  for (const l of room.lights!) expect(l.position.y).toBeLessThan(7);
});
it('ma trzy snopy zimnego światła pod dziurami w dachu z kałużą i kapaniem', () => {
  const shafts = room.setPieces!.filter((s) => s.kind === 'lightShaft');
  expect(shafts).toHaveLength(3);
  for (const s of shafts) {
    expect(s.color).toBe('#3d7bff');
    expect(s.position.y - s.size.y).toBeCloseTo(room.playerSpawn.y, 3);
    const x = s.position.x,
      z = s.position.z;
    const roof = blocks.filter((b) => b.ceiling && b.position.y > 12);
    expect(
      roof.some(
        (b) =>
          Math.abs(x - b.position.x) < b.size.x / 2 &&
          Math.abs(z - b.position.z) < b.size.z / 2 &&
          b.size.y > 0.2,
      ),
      'otwór w dachu',
    ).toBe(false);
    expect(
      room.decals!.some(
        (d) =>
          d.surface === 'floor' &&
          d.texture.startsWith('puddle') &&
          Math.hypot(d.position.x - x, d.position.z - z) < 1,
      ),
    ).toBe(true);
    expect(
      room.ambientFx!.some(
        (f) =>
          f.kind === 'drip' &&
          Math.hypot(f.position.x - x, f.position.z - z) < 2,
      ),
    ).toBe(true);
  }
});
it('wszystkie decale są oświetlane, a graffiti i napisy nie mają jaskrawego tintu', () => {
  for (const d of room.decals!) expect(d.lit, d.texture).toBe(true);
});
it('maluje graffiti: wszystkie czternaście napisów, każda strefa co najmniej dwa, kapliczka pięć', () => {
  const names = [
    'dead_inside',
    'eyes',
    'hands',
    'hollow_face',
    'nie_schodz',
    'nie_spij',
    'nikt_nie_wraca',
    'oni_sluchaja',
    'pusto',
    'spiral',
    'tall_smile',
    'tally',
    'tymek_crossed',
    'wire_crown_skull',
  ];
  const graffiti = room.decals!.filter((d) =>
    d.texture.startsWith('ab_graffiti_'),
  );
  expect(graffiti.length).toBeGreaterThanOrEqual(14);
  for (const n of names)
    expect(
      graffiti.some((d) => d.texture === 'ab_graffiti_' + n),
      n,
    ).toBe(true);
  const zones: [string, number[]][] = [
    ['H1', [-30, 30, 18, 42]],
    ['H2', [-30, 0, -24, 18]],
    ['H3', [0, 30, -24, 18]],
    ['H4', [-12, 12, -6, 12]],
    ['H5', [-30, -8, -42, -24]],
    ['H6', [0, 30, -42, -24]],
  ];
  for (const [name, r] of zones)
    expect(
      graffiti.filter(
        (d) =>
          d.position.x >= r[0]! &&
          d.position.x <= r[1]! &&
          d.position.z >= r[2]! &&
          d.position.z <= r[3]!,
      ).length,
      name,
    ).toBeGreaterThanOrEqual(2);
  const shrine = graffiti.filter(
    (d) => d.position.x > 29 && d.position.z < -24,
  );
  expect(shrine.length).toBeGreaterThanOrEqual(4);
  const biggest = graffiti.reduce((a, b) => (b.size.w > a.size.w ? b : a));
  expect(biggest.texture).toBe('ab_graffiti_dead_inside');
  expect(biggest.size.w).toBeGreaterThanOrEqual(4.8);
  // Proporcje tekstur: poziome 3:2, „pusto” pionowa 2:3.
  for (const d of graffiti)
    expect(d.size.w / d.size.h, d.texture).toBeCloseTo(
      d.texture.endsWith('pusto') ? 2 / 3 : 3 / 2,
      1,
    );
  // Napisy mieszczą się na wysokości oczu (środek 1,2–4,6 m).
  for (const d of graffiti) {
    expect(d.position.y).toBeGreaterThanOrEqual(1.2);
    expect(d.position.y).toBeLessThanOrEqual(4.6);
  }
});
