import { expect, it } from 'vitest';
import { roomDefinitions } from '../../src/world/rooms';
import { distanceToBlockXZ } from '../../src/world/roomSchema';
import bounds from '../../src/data/render/mapModelBounds.json';

const room = (id: string) => roomDefinitions.get(id)!;
const models = (id: string, model: string) =>
  room(id).decor!.filter((d) => d.model === model);

it('run28: pod wysięgnikiem jest przejście, a maszt zatrzymuje gracza', () => {
  const { x, z } = models('run28', 'run28_derrick')[0]!.position;
  const blocks = room('run28').blocks.filter(
    (b) =>
      b.position.y - b.size.y / 2 < 1.8 && b.position.y + b.size.y / 2 > 0.1,
  );
  expect(blocks.some((b) => distanceToBlockXZ(b, x, z) === 0)).toBe(true);
  expect(blocks.every((b) => distanceToBlockXZ(b, x + 2, z) > 0.4)).toBe(true);
});

it('run29: nad obróconym autkiem kolizję ma tylko wąski maszt', () => {
  const cars = models('run29', 'run29_bumper_b');
  expect(cars).toHaveLength(3);
  for (const { position: p, yaw } of cars) {
    const parts = room('run29').blocks.filter(
      (b) =>
        b.rotation?.y === yaw &&
        Math.hypot(b.position.x - p.x, b.position.z - p.z) < 1.3,
    );
    const high = parts.filter((b) => b.position.y + b.size.y / 2 > p.y + 1.5);
    expect(high.length).toBeGreaterThan(0);
    for (const b of high) {
      expect(b.size.x * b.size.z).toBeLessThan(0.1);
      expect(b.bullets).toBe(false);
    }
    expect(
      parts.some((b) => b.size.z > 1 && distanceToBlockXZ(b, p.x, p.z) === 0),
    ).toBe(true);
  }
});

it('run30: parawany zachowują ciągłe skrzydła, a neony kończą się pod stropem', () => {
  const screens = models('run30', 'run30_screen');
  expect(screens.length).toBeGreaterThan(0);
  for (const { position: p, yaw } of screens)
    expect(
      room('run30').blocks.some(
        (b) =>
          (b.rotation?.y ?? 0) === yaw &&
          b.size.x > 2 &&
          b.size.y > 1.9 &&
          b.position.x === p.x &&
          b.position.z === p.z,
      ),
    ).toBe(true);
  const tubes = models('run30', 'blm_neon_tube_violet');
  expect(tubes).toHaveLength(2);
  for (const tube of tubes)
    expect(tube.position.y + bounds.blm_neon_tube_violet.max[1]!).toBeLessThan(
      3.62,
    );
});

it('run31: szafy UPS w kablowni stoją poza biegiem schodów', () => {
  const cabinets = models('run31', 'run31_ups').filter((d) => d.position.y < 0);
  expect(cabinets).toHaveLength(2);
  for (const d of cabinets)
    expect(d.position.z + bounds.run31_ups.min[2]!).toBeGreaterThan(-12.07);
});

it('run32: oprawy wentylatorów nie przecinają paneli za nimi', () => {
  const frames = models('run32', 'run32_fanframe');
  expect(frames).toHaveLength(4);
  for (const { position: p, yaw = 0 } of frames) {
    let panelCount = 0;
    for (const d of room('run32').decor!) {
      if (
        !d.model.startsWith('run32_wall_dirty_') ||
        d.position.y !== p.y ||
        d.yaw !== yaw
      )
        continue;
      const dx = p.x - d.position.x,
        dz = p.z - d.position.z;
      const { max } = bounds[d.model as keyof typeof bounds];
      const reach = bounds.run32_fanframe.max[0]! + max[0]!;
      if (Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) >= reach) continue;
      panelCount++;
      expect(dx * Math.sin(yaw) + dz * Math.cos(yaw)).toBeGreaterThan(max[2]!);
    }
    expect(panelCount).toBeGreaterThan(0);
  }
});

it('run33: rolety na rampie są rozłączne i kończą się pod gzymsem', () => {
  const doors = models('run33', 'trm_shutter');
  expect(doors).toHaveLength(2);
  const { min, max } = bounds.trm_shutter;
  for (const d of doors) {
    expect(d.position.y + max[1]! * (d.scale ?? 1)).toBeLessThan(4.06);
    expect(
      room('run33').blocks.some(
        (b) =>
          b.visible === false &&
          b.size.y > 3 &&
          distanceToBlockXZ(b, d.position.x, d.position.z) === 0,
      ),
    ).toBe(true);
  }
  const width =
    ((max[0]! - min[0]!) * ((doors[0]!.scale ?? 1) + (doors[1]!.scale ?? 1))) /
    2;
  expect(Math.abs(doors[0]!.position.z - doors[1]!.position.z)).toBeGreaterThan(
    width,
  );
});
