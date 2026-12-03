import { Box3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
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

it('mocuje graffiti, plakaty i szyld do widocznej konstrukcji', () => {
  for (const s of [
    ...room.signs!,
    ...room.decals!.filter((d) => d.surface === 'wall'),
  ])
    expect(
      blocks.some((b) => gap(s.position, b) < 0.101),
      JSON.stringify(s),
    ).toBe(true);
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
          Math.hypot(f.position.x - b.position.x, f.position.z - b.position.z) <
          0.2,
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
  const lamps = room.decor!.filter((d) => d.model.startsWith('ab_ceiling_lamp'));
  expect(lamps.length).toBeGreaterThanOrEqual(28);
  expect(lamps.length).toBeLessThanOrEqual(36);
  expect(lamps.filter((d) => d.model.endsWith('dangling')).length).toBeGreaterThanOrEqual(6);
  expect(room.ambientFx!.filter((f) => f.kind === 'sparks')).toHaveLength(2);
  // Żadne światło punktowe nie wisi pod stropem.
  for (const l of room.lights!) expect(l.position.y).toBeLessThan(7);
});
it('ma trzy snopy zimnego światła pod dziurami w dachu z kałużą i kapaniem', () => {
  const shafts = room.setPieces!.filter((s) => s.kind === 'lightShaft');
  expect(shafts).toHaveLength(3);
  for (const s of shafts) {
    expect(s.color).toBe('#3d7bff');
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
        (f) => f.kind === 'drip' && Math.hypot(f.position.x - x, f.position.z - z) < 2,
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
  const graffiti = room.decals!.filter((d) => d.texture.startsWith('ab_graffiti_'));
  expect(graffiti.length).toBeGreaterThanOrEqual(14);
  for (const n of names)
    expect(graffiti.some((d) => d.texture === 'ab_graffiti_' + n), n).toBe(true);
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
  const shrine = graffiti.filter((d) => d.position.x > 29 && d.position.z < -24);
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
