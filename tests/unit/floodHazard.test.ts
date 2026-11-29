import { beforeAll, it, expect } from 'vitest';
import { EventBus } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { tuning } from '../../src/core/tuning';
import { Health, DamageSystem, Hurtboxes } from '../../src/combat/damage';
import { StatusSystem } from '../../src/combat/status/statusSystem';
import { initPhysics } from '../../src/physics';
import { HazardSystem } from '../../src/world/hazards';
let physics: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  physics = await initPhysics();
});
function simulate() {
  const bus = new EventBus(),
    entities = new EntityRegistry(bus),
    damage = new DamageSystem(bus, entities);
  const world = new physics.World({ x: 0, y: 0, z: 0 });
  const player = entities.create('player', 'player'),
    enemy = entities.create('gunner', 'enemy');
  const targets = [player, enemy].map((id) => ({
    id,
    position: { x: 0, y: 1, z: 0 },
    radius: 0.4,
    halfHeight: 0.6,
  }));
  for (const { id } of targets) damage.register(id, new Health(() => 1000));
  const status = new StatusSystem(bus, damage, {
    position: () => null,
    targets: () => [],
  });
  const system = new HazardSystem({
    bus,
    entities,
    damage,
    world,
    hurtboxes: new Hurtboxes(),
    playerId: player,
    targets: () => targets,
    tuning: tuning.hazards,
    hazards: [
      {
        id: 'f',
        kind: 'flood',
        position: { x: 0, y: 0, z: 0 },
        size: { x: 4, y: 1, z: 3 },
        cycle: { offS: 22, onS: 10 },
      },
    ],
  });
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) {
      damage.step(1 / 60);
      system.step(1 / 60);
      status.step(1 / 60);
    }
    return system.state()[0]!;
  };
  try {
    expect(step(18 * 60).phase).toBe('off');
    expect(step(61)).toMatchObject({
      phase: 'warn',
      fluidDepth: 0,
      contacts: 0,
    });
    targets[0]!.position.y = 2.2;
    expect(step(197).fluidDepth).toBeCloseTo(0.5, 1);
    expect(damage.health(player)!.current).toBe(1000);
    targets[0]!.position.y = 1;
    targets[0]!.position.x = 2.01;
    expect(step(40).contacts).toBe(0);
    targets[0]!.position.x = 1.99;
    expect(step(60)).toMatchObject({ phase: 'on', fluidDepth: 1, contacts: 1 });
    expect(status.has(player, 'slowed')).toBe(true);
    expect(damage.health(player)!.current).toBeCloseTo(988, 0);
    expect(damage.health(enemy)!.current).toBeLessThan(988);
    targets[0]!.position.z = 2;
    step(30);
    expect(status.has(player, 'slowed')).toBe(false);
    targets[0]!.position.z = 0;
    expect(step(400).contacts).toBe(2);
    const falling = step(34);
    expect(falling.phase).toBe('on');
    expect(falling.fluidDepth).toBeLessThan(1);
    expect(step(60)).toMatchObject({ phase: 'off', fluidDepth: 0 });
    return [
      damage.health(player)!.current,
      damage.health(enemy)!.current,
      system.state(),
    ];
  } finally {
    system.dispose();
    status.dispose();
    world.free();
  }
}
it('fazy, zanurzenie stóp, obrys, status, dawka i liczba wejść są deterministyczne', () =>
  expect(simulate()).toEqual(simulate()));
