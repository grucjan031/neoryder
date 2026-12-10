import { beforeAll, describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { initPhysics } from '../../src/physics';
import { roomDefinitions } from '../../src/world/rooms';
import { RiserField } from '../../src/world/risers';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});

describe('RiserField — wysuwane filary boss4', () => {
  it('filary wysuwają się, blokują i chowają, a zajęte pole nie rusza', () => {
    const room = roomDefinitions.get('boss4')!;
    const config = room.simulation!.risers!;
    const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
    const field = new RiserField(world, config, new Rng('risers'), 0, 1.25);
    const seen = new Set<string>();
    let maxUp = 0;
    let sank = false;
    let lastUp = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      field.step(SIM_DT, [{ x: 0, y: 1, z: 17 }]);
      world.step();
      const up = field.states.filter((s) => s.level > 0.99);
      maxUp = Math.max(maxUp, up.length);
      const now = new Set(up.map((s) => `${s.x},${s.z}`));
      for (const key of lastUp) if (!now.has(key)) sank = true;
      for (const key of now) seen.add(key);
      lastUp = now;
      if (i === 60 * 12) {
        // Wysunięty filar zatrzymuje promień tuż nad podłogą.
        const pillar = up[0]!;
        const hit = world.castRay(
          new rapier.Ray(
            { x: pillar.x - 5, y: 0.5, z: pillar.z },
            { x: 1, y: 0, z: 0 },
          ),
          10,
          true,
        );
        expect(hit?.timeOfImpact ?? 99).toBeLessThan(5);
      }
    }
    expect(maxUp).toBeGreaterThanOrEqual(5);
    expect(maxUp).toBeLessThanOrEqual(config.count);
    expect(sank).toBe(true);
    // W 40 s filary pojawiają się w wielu różnych miejscach.
    expect(seen.size).toBeGreaterThan(15);
    for (const key of seen) {
      const [x, z] = key.split(',').map(Number);
      expect(Math.hypot(x! - 0, z! - 17)).toBeGreaterThan(2);
    }
    field.dispose();
  });
});
