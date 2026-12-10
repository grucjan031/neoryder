import { expect, it, vi } from 'vitest';
import { Civilian } from '../../src/civilians/civilian';
import { civilianDefinitions } from '../../src/civilians/civilianSchema';
import { CivilianPopulation } from '../../src/civilians/population';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { EventBus } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { SIM_DT } from '../../src/core/loop';
import { initPhysics } from '../../src/physics';
import { roomDefinitions } from '../../src/world/rooms';
import { roomSchema } from '../../src/world/roomSchema';
import type { Vec3 } from '../../src/core/math';

const def = civilianDefinitions.get('blockResident')!;
const t = tuning.civilians;
function person(state: 'dead' | 'cowering') {
  const civilian = new Civilian(1, def, { x: 0, y: 0, z: 0 }, 0, 0,
    new Health(() => def.maxHealth), new Stats({ moveSpeed: def.fleeSpeedMps }), t, {
      visible: () => true,
      reserve: () => ({ x: 0, y: 0, z: -6 }), next: (_from, to) => to,
      move: (from, d) => ({ x: from.x + d.x, y: from.y + d.y, z: from.z + d.z }),
      panicked: vi.fn(),
    }, 'flee', state);
  const run = (seconds: number, player: Vec3 | null) => {
    for (let i = 0; i < seconds / SIM_DT; i++) civilian.step(SIM_DT, player);
  };
  return { civilian, run };
}
it('martwy zaczyna dead z zerowym HP i zakończonym upadkiem', () => {
  const { civilian: c, run } = person('dead');
  expect(c.current.state).toBe('dead');
  expect(c.previous).toEqual(c.current);
  expect(c.current.hp).toBe(0);
  expect(c.current.deathS).toBe(t.fallDurationS);
  c.alarm({ x: 0, y: 0, z: 1 }, true);
  run(30, { x: 0, y: 0, z: 1 });
  expect(c.current.state).toBe('dead');
  expect(c.current.hp).toBe(0);
});
it('skulony nie wstaje przy bliskim graczu; po ciszy odchodzi do kryjówki', () => {
  const { civilian: c, run } = person('cowering');
  expect(c.motion.clip).toBe('Cower_Loop');
  run(t.residentCalmS * 2, { x: 0, y: 0, z: -2 });
  expect(c.current.state).toBe('crouching');
  expect(c.current.position.z).toBe(0);
  run(t.residentCalmS - 1, null);
  expect(c.current.state).toBe('crouching');
  run(1.3, null);
  expect(c.current.state).toBe('fleeing');
  expect(c.current.position.z).toBeLessThan(-0.5);
});
it('hałas odnawia okres spokoju nawet bez gracza', () => {
  const { civilian: c, run } = person('cowering');
  run(t.residentCalmS - 1, null);
  c.alarm({ x: 1, y: 0, z: 0 }, true);
  run(t.residentCalmS - 1, null);
  expect(c.current.state).toBe('crouching');
});
it('roomSchema odrzuca nieznany stan mieszkańca', () => {
  const room = roomDefinitions.get('run21')!;
  expect(roomSchema.safeParse({ ...room, civilians: [{ ...room.civilians![0], state: 'sleepy' }] }).success).toBe(false);
});
it('populacja tworzy nieruchome ciała przed pierwszym krokiem i nie emituje zabójstw', async () => {
  const rapier = await initPhysics();
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  const bus = new EventBus(), entities = new EntityRegistry(bus), killed = vi.fn();
  const off = bus.on('civilianKilled', killed);
  const population = new CivilianPopulation({ ctx: { bus, rng: new Rng('block'), tuning }, rapier, world, entities,
    damage: new DamageSystem(bus, entities), hurtboxes: new Hurtboxes(), playerId: entities.create('player', 'player'), navigation: () => null,
  }, roomDefinitions.get('run21')!);
  try {
    const corpses: Civilian[] = [];
    population.forEachPose(c => { if (c.current.state === 'dead') corpses.push(c); });
    expect(corpses).toHaveLength(6);
    expect(population.targets()).toHaveLength(5);
    const poses = corpses.map(c => structuredClone(c.ragdoll));
    for (const c of corpses) {
      expect(c.ragdoll?.frozen).toBe(true);
      const ys = c.ragdoll!.current.map(p => p.position.y);
      expect(Math.min(...ys)).toBeGreaterThan(0);
      expect(Math.max(...ys)).toBeLessThan(0.9);
      expect(c.ragdoll!.previous).toEqual(c.ragdoll!.current);
    }
    for (let i = 0; i < 180; i++) { population.step(SIM_DT, null); world.step(); population.captureRagdolls(SIM_DT); }
    expect(corpses.map(c => c.ragdoll)).toEqual(poses);
    expect(killed).not.toHaveBeenCalled();
  } finally { population.dispose(); off(); world.free(); }
});
