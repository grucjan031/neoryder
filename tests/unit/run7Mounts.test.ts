import { readFile } from 'node:fs/promises';
import { Box3, Euler, Matrix4, Mesh, Ray, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import measured from '../../src/data/render/mapModelBounds.json';
import { wallDecalFitsBlock } from '../../src/world/dressingSchema';
import { roomDefinitions } from '../../src/world/rooms';

const room = roomDefinitions.get('run7')!;
type Block = (typeof room.blocks)[number];
const bounds: Record<string, { min: number[]; max: number[] }> = measured;

function boxShape(b: Block) {
  const half = new Vector3().copy(b.size).multiplyScalar(0.5);
  const { x, y, z } = b.position;
  const world = new Matrix4()
    .makeRotationFromEuler(
      new Euler(b.rotation?.x, b.rotation?.y, b.rotation?.z),
    )
    .setPosition(x, y, z);
  return {
    localBox: new Box3(half.clone().negate(), half),
    local: world.clone().invert(),
    world,
  };
}

const flatOpaque = room.blocks.filter(
  (b) =>
    b.visible !== false &&
    b.material !== 'glass_clear' &&
    !b.model &&
    !b.rotation,
);
const modelCarriers: Record<string, string> = {
  res_iskra_investigation_board: 'res_investigation_board_iskra',
  res_ee_run4_penthouse_invoice: 'res_colonel_desk',
  res_ee_helixa_akord_dossier: 'res_instrument_trolley',
  res_ee_vintage_2048_wine: 'res_tasting_island',
  res_ee_kitchen_notes: 'res_smart_fridge',
  res_ee_colonel_book_titles: 'res_coffee_table_marble',
};

it('podpiera całe szyldy i naklejki ścienne widocznymi nieprzezroczystymi płytami', () => {
  const wallDressing = [
    ...(room.signs ?? []).map((s) => ({ ...s, surface: 'wall' as const })),
    ...(room.decals ?? []).filter(
      (d) => d.surface === 'wall' && !modelCarriers[d.texture],
    ),
  ];
  for (const d of wallDressing) {
    const axis = Math.abs(Math.sin(d.yaw)) > 0.5 ? 'x' : 'z';
    const sign = Math.sign(axis === 'x' ? Math.sin(d.yaw) : Math.cos(d.yaw));
    const mounted = flatOpaque.some((b) => {
      const gap =
        sign * (d.position[axis] - b.position[axis]) - b.size[axis] / 2;
      return gap >= -0.001 && wallDecalFitsBlock(d, b, 0.035);
    });
    expect(mounted, JSON.stringify(d)).toBe(true);
  }
});

it.each(Object.entries(modelCarriers))(
  '%s jest na siatce GLB modelu %s',
  async (texture, model) => {
    const d = room.decals!.find((d) => d.texture === texture)!;
    const p = new Vector3().copy(d.position);
    const b = room.blocks
      .filter((b) => b.model === model)
      .sort(
        (a, b) =>
          p.distanceTo(new Vector3().copy(a.position)) -
          p.distanceTo(new Vector3().copy(b.position)),
      )[0]!;
    const raw = await readFile(`public/assets/models/city/${model}.glb`);
    const { scene } = await new GLTFLoader().parseAsync(
      Uint8Array.from(raw).buffer,
      '',
    );
    const m = bounds[model]!;
    scene.rotation.y = b.rotation?.y ?? 0;
    const center = new Vector3()
      .fromArray(m.min)
      .add(new Vector3().fromArray(m.max))
      .multiplyScalar(0.5)
      .applyEuler(scene.rotation);
    scene.position.copy(b.position).sub(center);
    scene.updateMatrixWorld(true);

    const sin = Math.sin(d.yaw);
    const cos = Math.cos(d.yaw);
    const floor = d.surface === 'floor';
    const normal = floor ? new Vector3(0, 1, 0) : new Vector3(sin, 0, cos);
    const horizontal = new Vector3(cos, 0, -sin);
    const vertical = floor ? new Vector3(-sin, 0, -cos) : new Vector3(0, 1, 0);
    const ray = new Raycaster();
    const probe = 0.05;
    for (const u of [-0.49, 0, 0.49])
      for (const v of [-0.49, 0, 0.49]) {
        ray.set(
          p
            .clone()
            .addScaledVector(horizontal, u * d.size.w)
            .addScaledVector(vertical, v * d.size.h)
            .addScaledVector(normal, tuning.city.surfaceOffsetM + probe),
          normal.clone().negate(),
        );
        const hit = ray.intersectObject(scene, true)[0];
        expect(
          hit?.distance ?? Infinity,
          `próbka ${u}, ${v}`,
        ).toBeGreaterThanOrEqual(probe);
        expect(hit?.distance ?? Infinity, `próbka ${u}, ${v}`).toBeLessThan(
          probe + 0.025,
        );
        expect(hit?.object).toBeInstanceOf(Mesh);
        const mesh = hit!.object as Mesh;
        const material = Array.isArray(mesh.material)
          ? mesh.material[hit?.face?.materialIndex ?? 0]!
          : mesh.material;
        expect(material.transparent).toBe(false);
      }
  },
);

it('utrzymuje decale poziome nad nośnikiem i oddziela nakładające się warstwy o 2 mm', () => {
  const floors = room.decals!.filter((d) => d.surface === 'floor');
  for (const [i, d] of floors.entries()) {
    const a = new Box3()
      .setFromCenterAndSize(new Vector3(), new Vector3(d.size.w, 0, d.size.h))
      .applyMatrix4(
        new Matrix4()
          .makeRotationY(d.yaw)
          .setPosition(d.position.x, 0, d.position.z),
      );
    if (!modelCarriers[d.texture]) {
      for (const x of [a.min.x, d.position.x, a.max.x])
        for (const z of [a.min.z, d.position.z, a.max.z])
          expect(
            [
              ...flatOpaque,
              ...room.blocks.filter((b) => b.model === 'res_floor_drain_grate'),
            ].some((b) => {
              const gap =
                d.position.y +
                tuning.city.surfaceOffsetM -
                (b.position.y + b.size.y / 2);
              return (
                Math.abs(x - b.position.x) <= b.size.x / 2 + 1e-8 &&
                Math.abs(z - b.position.z) <= b.size.z / 2 + 1e-8 &&
                gap >= -0.006 &&
                gap <= 0.06
              );
            }),
            `${d.texture} (${x}, ${z})`,
          ).toBe(true);
    }
    for (const other of floors.slice(i + 1)) {
      const b = new Box3()
        .setFromCenterAndSize(
          new Vector3(),
          new Vector3(other.size.w, 0, other.size.h),
        )
        .applyMatrix4(
          new Matrix4()
            .makeRotationY(other.yaw)
            .setPosition(other.position.x, 0, other.position.z),
        );
      if (a.intersectsBox(b)) {
        expect(
          Math.abs(d.position.y - other.position.y),
        ).toBeGreaterThanOrEqual(0.002 - 1e-8);
      }
    }
  }
});

it('oprawy sufitowe wystają spod stropu i kasetonów', () => {
  const ceiling = flatOpaque.filter(
    (b) => b.ceiling && b.material !== 'light_panel',
  );
  for (const panel of flatOpaque.filter(
    (b) => b.ceiling && b.material === 'light_panel',
  )) {
    const p = panel.position;
    const faceY = p.y - panel.size.y / 2 - 0.002;
    for (const x of [-0.45, 0, 0.45].map((t) => p.x + t * panel.size.x))
      for (const z of [-0.45, 0, 0.45].map((t) => p.z + t * panel.size.z)) {
        expect(
          ceiling.some(
            (b) =>
              Math.abs(b.position.x - x) < b.size.x / 2 - 1e-6 &&
              Math.abs(b.position.z - z) < b.size.z / 2 - 1e-6 &&
              Math.abs(b.position.y - faceY) < b.size.y / 2 - 1e-6,
          ),
          JSON.stringify(panel),
        ).toBe(false);
      }
  }
});

it('mocuje światła przy oprawie, z dala od ścian i nad właściwą posadzką', () => {
  const floors = room.blocks.filter((b) => b.walkable).map(boxShape);
  const walls = room.blocks
    .filter(
      (b) =>
        !b.model &&
        !b.walkable &&
        !b.ceiling &&
        !b.rotation &&
        b.size.y >= 2 &&
        Math.min(b.size.x, b.size.z) < 2,
    )
    .map(boxShape);
  const panels = room.blocks
    .filter((b) => b.material === 'light_panel')
    .map(boxShape);
  for (const d of room.lights!) {
    const p = new Vector3().copy(d.position);
    const label = JSON.stringify(d.position);
    expect(d.cone).toBe(false);
    expect(d.groundGlow).toBe(false);
    expect(
      walls.every(
        ({ localBox, local }) =>
          localBox.distanceToPoint(p.clone().applyMatrix4(local)) >= 1.6,
      ),
      label,
    ).toBe(true);
    const ray = new Ray(p, new Vector3(0, -1, 0));
    const heights = floors.flatMap(({ localBox, local, world }) => {
      const hit = ray
        .clone()
        .applyMatrix4(local)
        .intersectBox(localBox, new Vector3());
      return hit ? [hit.applyMatrix4(world).y] : [];
    });
    expect(d.floorY, label).toBeCloseTo(Math.max(...heights), 6);
    const model = room.decor!.some((decor) => {
      if (!/chandelier|lamp/.test(decor.model)) return false;
      const { min, max } = bounds[decor.model]!;
      const local = p
        .clone()
        .sub(decor.position)
        .applyAxisAngle(new Vector3(0, 1, 0), -(decor.yaw ?? 0));
      return (
        new Box3(
          new Vector3().fromArray(min),
          new Vector3().fromArray(max),
        ).distanceToPoint(local) <= 0.1
      );
    });
    const fireplace = room.blocks.some(
      (b) =>
        b.model === 'res_fireplace_column' &&
        Math.abs(p.x - b.position.x) < 0.8 &&
        p.y < 1.74 &&
        Math.abs(p.z - b.position.z) < 0.8,
    );
    expect(
      model ||
        fireplace ||
        panels.some(
          ({ localBox, local }) =>
            localBox.distanceToPoint(p.clone().applyMatrix4(local)) <= 0.1,
        ),
      label,
    ).toBe(true);
  }
});
