import { expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { initPhysics } from '../../src/physics';
import { PlayerController } from '../../src/player/playerController';
import { ElevatorCabin } from '../../src/world/elevatorCabin';
import { elevatorSchema } from '../../src/world/elevatorSchema';
import elevatorTest from '../../src/data/scenes/elevatorTest.json';
import run4 from '../../src/data/rooms/run4.json';
import run7 from '../../src/data/rooms/run7.json';
import run9 from '../../src/data/rooms/run9.json';
import { MissionLift } from '../../src/world/missionLift';
import { SIM_DT } from '../../src/core/loop';
import { supportingPlatform } from '../../src/physics/platformMotion';

// Wzorce SHA-256 pochodzą z kabin i kontrolera gracza sprzed M19.
it.each([
  [
    elevatorTest,
    '68ac9fb9b2be377ea1f3185069210e40ca648a96185341a10c69e45a4fd29b0b',
  ],
  [run4, '34515b325a723d56502741903a68b91f38dd678b09f1e6447424c9de53f7df68'],
  [run7, '743fe9b6b82e3639389f2d6718b242ccb53c83806e13830bf1d0bb8e50cab021'],
  [run9, '3e4c0e4fa59213f62e0709b84f1acfc2f97e6ccb228e32a36b14b6050af81c3d'],
] as const)(
  'odtwarza zamkniętą kabinę i pasażera na seedzie regresji',
  async (room, expected) => {
    const physics = await initPhysics();
    const digest = createHash('sha256'),
      rng = new Rng('regresja-' + room.id);
    for (const raw of room.elevators) {
      const world = new physics.World({
        x: 0,
        y: tuning.physics.gravity,
        z: 0,
      });
      const def = elevatorSchema.parse(raw),
        car = new ElevatorCabin(def, tuning.elevator, world);
      const player = new PlayerController(
        1,
        world,
        { bus: new EventBus(), tuning },
        {
          x: def.x + rng.float(-0.25, 0.25),
          y:
            car.state.y +
            tuning.player.capsuleHeight / 2 +
            tuning.player.controllerOffset,
          z: def.z,
        },
        undefined,
        {},
        [car],
      );
      try {
        world.step();
        for (const stop of [def.stops.length - 1, 0]) {
          car.request(stop);
          for (let frame = 0; frame < 2400; frame++) {
            car.step(SIM_DT);
            player.step(SIM_DT, {
              held: new Set(),
              pressed: new Set(),
              released: new Set(),
              lookDelta: { x: 0, y: 0 },
            });
            world.step();
            const p = player.getState().position;
            digest.update(
              [car.state.y, p.x, p.y, p.z].map((v) => v.toFixed(5)).join(',') +
                '\n',
            );
            if (car.state.stop === stop && car.state.phase === 'open') break;
          }
          expect(car.state.stop).toBe(stop);
        }
      } finally {
        player.dispose();
        world.free();
      }
    }
    const got = digest.digest('hex');
    expect(got, room.id).toBe(expected);
  },
);
it('zachowuje przebytą drogę po zatrzymaniu konsoli i wymaga ciągłego restartu', () => {
  const lift = new MissionLift(0, 40, 40 / 60, false);
  lift.start();
  lift.step(15);
  expect(lift.y).toBeCloseTo(10);
  lift.damage(100);
  lift.step(10);
  expect(lift.y).toBeCloseTo(10);
  lift.restart(1.9, true);
  lift.restart(0.1, false);
  lift.restart(0.1, true);
  expect(lift.phase).toBe('stalled');
  lift.restart(1.9, true);
  expect(lift.hp).toBe(50);
  lift.speedScale = 2;
  lift.step(3);
  expect(lift.y).toBeCloseTo(14);
  lift.step(30);
  expect(lift.phase).toBe('arrived');
  expect(lift.y).toBe(40);
});
it('po połowie jazdy zrywa hamulec raz, opada 4 m, stoi i rusza z prędkością 60%', () => {
  const lift = new MissionLift(80, 130, 1, true);
  lift.start();
  lift.step(25);
  expect(lift.phase).toBe('dropping');
  lift.step(0.3);
  expect(lift.y).toBe(103);
  lift.step(0.3);
  expect(lift.y).toBe(101);
  lift.step(1.5);
  expect(lift.y).toBe(101);
  lift.step(5);
  expect(lift.y).toBe(104);
  expect(lift.snap()).toBe(false);
});
it('podział czasu nie zmienia przebiegu zerwania ani podparcia kapsuł', () => {
  const a = new MissionLift(80, 130, 1, true),
    b = new MissionLift(80, 130, 1, true);
  a.start();
  b.start();
  for (let i = 0; i < 2000; i++) {
    const previousY = a.y;
    a.step(SIM_DT);
    const platform = {
      def: { x: 0, z: 0, width: 10, depth: 10 },
      previousY,
      state: { y: a.y },
      floorHandle: 1,
    };
    for (const height of [1.5, 1.8])
      expect(
        supportingPlatform(
          [platform],
          { x: 4, y: previousY + height / 2, z: 4 },
          height,
          0.01,
          0,
        ),
      ).toBe(platform);
  }
  b.step(2000 * SIM_DT);
  expect(b.y).toBeCloseTo(a.y, 8);
});
